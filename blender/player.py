"""Pemain: mesh detail -> low-poly + peta normal, rangka 21 tulang inti + tulang jari dan pembantu, klip animasi, 4 kostum.
Jalankan lewat blender/build.sh"""
import bmesh, bpy, json, math, os, sys, time
import numpy as np
from mathutils import Matrix, Quaternion
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); OUT = os.path.join(HERE, '..', 'public', 'models')
from concurrent.futures import ThreadPoolExecutor
T0 = time.time(); log = lambda *a: print('LOG', round(time.time() - T0, 1), *a, flush=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
import body
from body import A, ARM, SLEEVE
from sdf import lowpoly, lerp_noise
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
only_head = '--head' in sys.argv      # kepala saja: pahat/cat ulang tanpa mem-bake kostum
only_anim = '--anim' in sys.argv      # pakai mesh yang sudah jadi, ekspor ulang animasi saja
BLEND = os.path.join(HERE, 'player.blend'); CACHE = os.path.join(HERE, '.cache'); os.makedirs(CACHE, exist_ok=True)
MESH = os.path.join(CACHE, 'mesh.blend')   # hapus .cache untuk membangun ulang

BONES = [('hips', None, 'hips'), ('spine', 'hips', 'spine'), ('chest', 'spine', 'chest'), ('neck', 'chest', 'neck'), ('head', 'neck', 'head')]
for s in 'LR': BONES += [('clav' + s, 'chest', 'clav'), ('arm' + s, 'clav' + s, 'shoulder'), ('fore' + s, 'arm' + s, 'elbow'), ('hand' + s, 'fore' + s, 'wrist'), ('thigh' + s, 'hips', 'thigh'), ('shin' + s, 'thigh' + s, 'knee'), ('foot' + s, 'shin' + s, 'ankle'), ('toe' + s, 'foot' + s, 'ball')]
# Tulang pembantu, menyusul di belakang supaya 21 tulang inti tetap urutannya. Tidak dianimasikan di sini: gerak.js menghitungnya dari pose (separuh tekukan, sebagian puntiran, otot yang mengembang).
CORE = len(BONES); FINGERS = ('thumb', 'index', 'middle', 'ring', 'pinky')
for s in 'LR':
    BONES += [(b + s, p + s, j) for b, p, j in (('delt', 'clav', 'shoulder'), ('armTw', 'clav', 'shoulder'), ('bicep', 'arm', 'bicep'), ('elbow', 'arm', 'elbow'), ('foreTwA', 'fore', 'fore1'), ('foreTwB', 'fore', 'fore2'), ('wrist', 'fore', 'wrist'),
              ('knee', 'thigh', 'knee'), ('patella', 'thigh', 'knee'), ('calf', 'shin', 'calf'), ('shinTw', 'shin', 'shin2'), ('ankle', 'shin', 'ankle'))] + [('hip' + s, 'hips', 'thigh'), ('thighTw' + s, 'hips', 'thigh')]
    BONES += [(f'{f}{i}{s}', f'{f}{i - 1}{s}' if i > 1 else 'hand' + s, f'{f}{i}') for f in FINGERS for i in (1, 2, 3)]
# Kain dan badan yang ikut bergoyang saat berlari: ujung kaus depan & belakang, pipa celana, belikat, dan rongga dada yang bernapas. Hanya terlihat dari dekat; untuk pemain jauh digabung ke induknya.
body.A.update({k: np.array(v, np.float32) for k, v in dict(kaosD=(0, -.095, 1.02), kaosB=(0, .085, 1.02), napas=(0, -.02, 1.29), belikat=(.085, .06, 1.38), celana=(.105, 0, .76)).items()}); A = body.A
BONES += [('kaosD', 'hips', 'kaosD'), ('kaosB', 'hips', 'kaosB'), ('napas', 'chest', 'napas')] + [(b + s, p + s if p == 'thigh' else p, b) for s in 'LR' for b, p in (('belikat', 'chest'), ('celana', 'thigh'))]
PARENT = {b: p for b, p, _ in BONES}
side = lambda v, s: np.array([v[0] * (1 if s != 'R' else -1), v[1], v[2]], float)
HEAD = {b: side(A[j], b[-1]) for b, _, j in BONES}
HAIRS = [f'hair{i}' for i in range(5)]
PARTS = dict(head=(body.head, 9000), **{h: (lambda i=i: body.hair(i), 1500) for i, h in enumerate(HAIRS)}, arms=(body.arms, 14000), legs=(body.legs, 2000), socks=(body.socks, 1800), jersey=(body.jersey, 6400), kerah=(None, 0), shorts=(body.shorts, 3000), boots=(body.boots, 3000))
ID = {n: i for i, n in enumerate(PARTS)}
KAIN = ('jersey', 'shorts')      # hasil simulasi: atribut 'awal' menyimpan letak kain sebelum jatuh
FAR = dict(head=700, arms=900, legs=170, socks=300, boots=340, jersey=1500, kerah=130, shorts=600, **{h: 320 for h in HAIRS})      # segitiga tiap bagian untuk kamera pertandingan
ZONE = dict(arms=0, jersey=1, kerah=1, shorts=2, socks=3, boots=4, head=5, legs=7)      # nomor bahan di shader (players.js); rambut 6
def zone(part, P):
    """Satu angka per titik: 2 x nomor bahan + letak sepanjang anggota badan (0..1), dipakai shader untuk manset, balutan, dan kaus kaki turun."""
    t = (np.c_[np.abs(P[:, 0]), P[:, 1:]] - A['shoulder']) @ ARM / .65 if part == 'arms' else P[:, 2] / .8 if part in ('legs', 'socks', 'boots') else P[:, 2] / 1.05 if part == 'shorts' else P[:, 2] * 0
    return (2 * ZONE.get(part, 6) + np.clip(t, 0, .98)).astype(np.float32)

def weights(part, P):
    """Bobot kulit analitik: tiap sendi melewati tulang separuh-tekuk supaya tidak kempis, tiap ruas melewati tulang puntir. Paling banyak 4 tulang per titik."""
    x, y, z = P.T; W = {}; ax = np.abs(x); L = ss(-.012, .012, x); one = np.ones(len(P))
    def put(b, w): W[b] = W.get(b, 0) + w * one
    def lr(b, w): put(b + 'L', w * L); put(b + 'R', w * (1 - L))
    def chain(at, *knots, w=1.):      # berpindah halus dari satu tulang ke tulang berikutnya; knots: (letak, tulang)
        rest = w * one
        for (a, b), (c, _) in zip(knots, knots[1:]): go = rest * ss(a, c, at); lr(b, rest - go); rest = go
        lr(knots[-1][1], rest)
    def bulge(b, c, r, most):      # gumpalan otot atau tempurung mengambil sebagian bobot yang sudah ada
        w = most * np.exp(-(((M - c) / r) ** 2).sum(1))
        for k in W: W[k] = W[k] * (1 - w)
        lr(b, w)
    def lepas(baru, kiri=None):      # sebagian bobot kain pindah ke tulang yang bergoyang
        for k in W: W[k] = W[k] * (1 - sum(baru.values()))
        for b, w in baru.items(): put(b, w) if kiri is None else (put(b + 'L', w * kiri), put(b + 'R', w * (1 - kiri)))
    M = np.c_[ax, y, z]; t = (M - A['shoulder']) @ ARM; low = z - .8 * np.clip(-.012 - y, 0, .1)      # punggung kaki ikut telapak walau setinggi mata kaki
    shin = ((.300, 'shin'), (.165, 'shinTw'), (.108, 'ankle'), (.070, 'foot'))
    if part == 'head': n = ss(1.545, 1.625, z); c = ss(1.53, 1.475, z); put('head', n); put('neck', (1 - n) * (1 - c)); put('chest', (1 - n) * c)
    elif part.startswith('hair'): put('head', one)
    elif part == 'arms':
        e, w = (A['elbow'] - A['shoulder']) @ ARM, (A['wrist'] - A['shoulder']) @ ARM; Q = (M - A['wrist']) @ body.HAND.T
        # jari: tiap titik ikut jari terdekat; di selaput antarjari dua jari berbagi
        near, along = [], []
        for f in FINGERS:
            p, rad = body.FINGER[f]; S = [body.seg(Q.astype(np.float32), p[i], p[i + 1])[1] - rad[i + 1] for i in range(3)]; near.append(np.min(S, 0)); along.append([(Q - p[i]) @ ((p[i + 1] - p[i]) / np.linalg.norm(p[i + 1] - p[i])) for i in range(3)])
        near = np.array(near); near[0] = np.where(Q[:, 0] > .082, near[0], np.minimum(near[0], near[1:].min(0) + .001 + 9 * (near[0] > .010))); own = np.exp(-(near - near.min(0)) / .0016); own /= own.sum(0); hand = one.copy()
        for f, o, (s1, s2, s3) in zip(FINGERS, own, along):
            if f == 'thumb': a = o * ss(-.004, .030, s1) * ss(.019, .004, near[0]); b, c = ss(-.009, .009, s2), ss(-.007, .007, s3)
            else: a = o * ss(-.009, .012, s1); b, c = ss(-.0075, .0075, s2), ss(-.0060, .0060, s3)
            lr(f + '1', a * (1 - b)); lr(f + '2', a * b * (1 - c)); lr(f + '3', a * b * c); hand = hand - a
        chain(t, (.10, 'armTw'), (e - .072, 'arm'), (e, 'elbow'), (e + .070, 'fore'), (e + .125, 'foreTwA'), (e + .190, 'foreTwB'), (w - .006, 'wrist'), (w + .030, 'hand'), w=np.clip(hand, 0, 1))
        bulge('bicep', A['bicep'] + (-.008, -.026, -.008), (.052, .028, .052), .55)
    elif part == 'legs': chain(-z, (-.70, 'thighTw'), (-.548, 'thigh'), (-.500, 'knee'), (-.448, 'shin')); bulge('patella', A['knee'] + (0, -.047, .006), (.030, .026, .034), .85)
    elif part == 'socks': chain(-low, (-.500, 'knee'), (-.448, 'shin'), *[(-a, b) for a, b in shin[1:]]); bulge('calf', A['calf'], (.060, .035, .075), .8)
    elif part == 'boots': t_ = ss(-.085, -.128, y); chain(-low, *[(-a, b) for a, b in shin[1:]], w=1 - t_); lr('toe', t_)
    elif part == 'shorts': L = ss(-.022, .022, x); k = ss(.985, .900, z); put('hips', 1 - k); chain(-z, (-.900, 'hip'), (-.800, 'thighTw'), (-.640, 'thigh'), w=k); lepas({'celana': .62 * ss(.74, .60, z)}, L)
    elif part == 'jersey':
        r = np.linalg.norm(M - A['shoulder'] - t[:, None] * ARM, axis=1); pit = ss(1.36, 1.27, z) * ss(.12, .04, t); a = ss(-.075, .045, t) * ss(.135 - .03 * pit, .080 - .018 * pit, r);      # sisi badan di bawah ketiak lepas dari lengan, kalau tidak kaus melebar seperti sayap saat lengan terangkat
        L = ss(-.05, .05, x); chain(t, (-.005, 'delt'), (.075, 'armTw'), (.20, 'arm'), w=a)
        c = ss(.05, .14, ax) * ss(1.34, 1.44, z) * .75; rest = (1 - a)
        up = ss(1.12, 1.27, z); lo = ss(1.09, .97, z); hem = ss(.98, .87, z) * .44
        lr('clav', rest * c); rest = rest * (1 - c); put('chest', rest * up); put('spine', rest * (1 - up) * (1 - lo)); lr('hip', rest * (1 - up) * lo * hem); put('hips', rest * (1 - up) * lo * (1 - hem))
        g = ss(1.00, .87, z) * .62 * (1 - a); lepas({'kaosD': g * ss(.05, -.05, y), 'kaosB': g * ss(-.05, .05, y), 'napas': .55 * (1 - a) * np.exp(-(((P - (0, -.10, 1.28)) / (.13, .07, .12)) ** 2).sum(1))}); lepas({'belikat': .6 * (1 - a) * np.exp(-(((M - (.085, .10, 1.36)) / (.065, .06, .085)) ** 2).sum(1))}, L)
    names = list(W); T = np.array([W[b] for b in names]); T[T < np.sort(T, 0)[-4:][0]] = 0; T /= T.sum(0)
    return dict(zip(names, T))

def select(*o):
    for q in bpy.context.selected_objects: q.select_set(False)
    for q in o: q.select_set(True)
    bpy.context.view_layer.objects.active = o[0]
def coords(o): c = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', c); return c.reshape(-1, 3)
def rest(o): a = o.data.attributes.get('awal'); c = coords(o); return c if a is None else (a.data.foreach_get('vector', r := c.ravel()), r.reshape(-1, 3))[1]
def emit_mat(build):
    m = bpy.data.materials.new('e'); m.use_nodes = True; n = m.node_tree; e = n.nodes.new('ShaderNodeEmission'); build(n, e); n.links.new(e.outputs[0], n.nodes['Material Output'].inputs[0]); return m

def bobot(l, part):
    P = rest(l); l.vertex_groups.clear()
    for b, w in weights('jersey' if part == 'kerah' else part, P).items():
        g = l.vertex_groups.new(name=b); w = np.broadcast_to(w, len(P))
        for i in np.nonzero(w > .004)[0]: g.add([int(i)], float(w[i]), 'REPLACE')
def build_part(part):
        fn, tris = PARTS[part]
        h = body.collar('hi_kerah', 240, 26) if part == 'kerah' else fn('hi_' + part) if part in KAIN else fn().mesh('hi_' + part)
        if part == 'boots':
            m = h.modifiers.new('m', 'MIRROR'); select(h); bpy.ops.object.modifier_apply(modifier='m')
        if part.startswith('hair'):      # sisi dalam tidak pernah terlihat
            select(h); q = coords(h); q[:, 0] = abs(q[:, 0]); under = body.skull(q) < -.0012; h.data.vertices.foreach_set('select', under); h.data.edges.foreach_set('select', [False] * len(h.data.edges)); h.data.polygons.foreach_set('select', [False] * len(h.data.polygons))
            bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.delete(type='VERT'); bpy.ops.object.mode_set(mode='OBJECT')
        l = body.collar('kerah', 52, 9) if part == 'kerah' else lowpoly(h, tris, part); P = coords(l)
        if part == 'arms':      # kulit di dalam lengan baju dikecilkan supaya tidak menembus kain saat bahu berputar, juga setelah disederhanakan untuk jarak jauh
            s = np.where(P[:, :1] < 0, -1, 1) * (1, 0, 0) + (0, 1, 1); q = P * s - A['shoulder']; t = q @ ARM; axis = t[:, None] * ARM; P = ((axis + (q - axis) * (1 - .12 * ss(SLEEVE + .004, SLEEVE - .050, t))[:, None] + A['shoulder']) * s).astype(np.float32); l.data.vertices.foreach_set('co', P.ravel()); l.data.update()
        l.data.calc_loop_triangles(); tr = np.array([t.vertices for t in l.data.loop_triangles]); assert np.einsum('ij,ij->i', P[tr[:, 0]], np.cross(P[tr[:, 1]], P[tr[:, 2]])).sum() > 0, part + ' terbalik'
        l.data.attributes.new('_zona', 'FLOAT', 'POINT').data.foreach_set('value', zone(part, P))
        bobot(l, part)
        if part in KAIN: l.data.set_sharp_from_angle(angle=math.radians(80))      # lipatan kelim tetap tegas
        l.data.materials.clear(); log(part, len(h.data.polygons), len(l.data.polygons))
        bpy.data.libraries.write(os.path.join(CACHE, part + '.blend'), {h, l}, compress=False)
def load_part(part):
    with bpy.data.libraries.load(os.path.join(CACHE, part + '.blend')) as (src, dst): dst.objects = ['hi_' + part, part]
    for o in dst.objects: bpy.context.collection.objects.link(o); o['pid'] = ID[part]
DARK = (.945, .9955)
def head_uv():
    """Kepala punya tekstur sendiri: satu bentangan silinder, texel lebih rapat di wajah; r ikut menggeser v agar bawah hidung & dagu tidak menumpuk.
    Yang tidak bisa dibentang silinder punya pulau sendiri: telinga (luar/dalam) dari samping dan alas hidung dari bawah. Warna dilukis dari posisi, jadi sambungannya tidak terlihat."""
    h = bpy.data.objects['head']; ears = on_ear(np.array([p.center for p in h.data.polygons])); uv = h.data.uv_layers.new(name='UVMap'); P = coords(h); th = np.arctan2(P[:, 0], .02 - P[:, 1]); v = P[:, 2] + .3 * np.hypot(P[:, 0], P[:, 1] - .02); v = (v - v.min()) / (v.max() - v.min())
    fit = lambda a, lo, hi: np.clip((a - lo) / (hi - lo), 0, 1)
    for p in h.data.polygons:
        c, n = np.array(p.center), np.array(p.normal); side = 1 if c[0] > 0 else -1; m = c * (side, 1, 1); Q = P[list(p.vertices)]; nose = (m - body.NOSTRIL) / (.0050, .0072, .0060)
        if np.linalg.norm(m - body.EYE) < body.EYE_R + .0007: q = [DARK] * 3                      # rongga di balik bola mata
        elif ears[p.index]: row = [.012, .262][side < 0] if n[0] * side > .1 else [.512, .642][side < 0]; q = np.c_[.898 + .094 * fit(Q[:, 1], -.014, .050), row + (.236 if row < .5 else .116) * fit(Q[:, 2], 1.648, 1.736)]
        elif nose @ nose < 1 or (n[2] < -.45 and m[0] < .0225 and m[1] < -.0925 and 1.6535 < m[2] < 1.668): q = np.c_[.898 + .094 * fit(Q[:, 0], -.0235, .0235), .780 + .070 * fit(Q[:, 1], -.121, -.086)]
        else: t = th[list(p.vertices)]; t = np.where(t - t[0] > np.pi, t - 2 * np.pi, np.where(t - t[0] < -np.pi, t + 2 * np.pi, t)); q = np.c_[.006 + .878 * np.clip((t + .60 * np.sin(t)) / (2 * np.pi) + .5, 0, 1), .006 + .988 * v[list(p.vertices)]]
        for li, a in zip(p.loop_indices, q): uv.data[li].uv = a
def build_mesh():
    for part in PARTS: load_part(part)
    hi, lo = [bpy.data.objects['hi_' + n] for n in PARTS], [bpy.data.objects[n] for n in PARTS]
    # ---- UV: jersey dibentang depan/belakang (agar nomor punggung lurus), celana per kaki seperti tabung, rambut seperti payung dari ubun-ubun, sisanya otomatis
    others = [o for o in lo if o.name not in ('jersey', 'kerah', 'head')]; own = [o for o in others if o.name == 'shorts' or o.name in HAIRS]; select(*[o for o in others if o not in own]); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=.0); bpy.ops.object.mode_set(mode='OBJECT'); name = others[-1].data.uv_layers.active.name
    def lay(o, uv): o.data.uv_layers.new(name=name).data.foreach_set('uv', uv.ravel().astype(np.float32))      # uv per sudut poligon
    def corners(o): v = np.empty(len(o.data.loops), int); o.data.loops.foreach_get('vertex_index', v); return v, np.repeat(np.arange(len(o.data.polygons)), [len(p.vertices) for p in o.data.polygons])
    def centre(o): R = rest(o); T = np.array([R[list(p.vertices)[:3]] for p in o.data.polygons]); return R, T.mean(1), np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])
    for o in own:
        v, f = corners(o); R, C, _ = centre(o)
        if o.name == 'shorts':
            s = np.where(C[f, 0] > 0, 1, -1); Q = R[v] * np.c_[s, s * 0 + 1, s * 0 + 1]; ax = np.interp(Q[:, 2], [.60, .75, .86, .95], [.119, .112, .09, .07]); wrap = lambda q, ax: np.arctan2(ax - q[:, 0] - .02, .005 - q[:, 1])      # sambungan di sisi dalam paha
            t = np.arctan2(Q[:, 0] - ax, .005 - Q[:, 1]); c = C[f] * np.c_[s, s * 0 + 1, s * 0 + 1]; tc = np.arctan2(c[:, 0] - np.interp(c[:, 2], [.60, .75, .86, .95], [.119, .112, .09, .07]), .005 - c[:, 1])
            mid = np.pi / 2; t = mid + (t - mid + np.pi) % (2 * np.pi) - np.pi; tc = mid + (tc - mid + np.pi) % (2 * np.pi) - np.pi; t = np.where(t - tc > np.pi, t - 2 * np.pi, np.where(t - tc < -np.pi, t + 2 * np.pi, t)); lay(o, np.c_[s * (t * .115 + .8), Q[:, 2]])
        else: d = coords(o) - (0, .012, 1.70); th = np.arctan2(np.hypot(d[:, 0], d[:, 1]), d[:, 2]) / np.maximum(np.hypot(d[:, 0], d[:, 1]), 1e-6); lay(o, (d[:, :2] * th[:, None])[v])
    select(*others); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
    def scaled(o, f): u = o.data.uv_layers.active.data; a = np.empty(len(u) * 2, np.float32); u.foreach_get('uv', a); u.foreach_set('uv', (a.reshape(-1, 2) * f).ravel())
    for o in others: scaled(o, np.array({'arms': 1.15, 'boots': 1.35, 'shorts': 1.1}.get(o.name, .5 if o in own else 1.)) * (.5, 1))      # gepeng dulu: atlas bagian ini dua kali lebih lebar daripada tinggi
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.pack_islands(margin=.004, rotate=False, scale=True); bpy.ops.object.mode_set(mode='OBJECT')
    for o in others: scaled(o, (1, .5))
    head_uv()
    j = next(o for o in lo if o.name == 'jersey'); v, f = corners(j); R, C, n = centre(j); Q, c = R[v], C[f]; s = np.sign(c[:, 0]); s[s == 0] = 1
    M, m = Q * np.c_[s, s * 0 + 1, s * 0 + 1], c * np.c_[s, s * 0 + 1, s * 0 + 1]; t, tm = (M - A['shoulder']) @ ARM, (m - A['shoulder']) @ ARM; arm = (tm > 0) & (np.linalg.norm(m - A['shoulder'] - tm[:, None] * ARM, axis=1) < .11)
    # badan: lebar mengikuti panjang keliling, jadi motif dan rajutan tidak tertarik di sisi; bahu yang mendatar diberi ruang dengan menggeser v
    z = M[:, 2]; a = np.interp(z, [.86, 1.04, 1.12, 1.22, 1.32], [.186, .180, .176, .186, .200]); arc = .245 * 2 / np.pi * np.arctan2(M[:, 0] / a, np.maximum(np.abs(M[:, 1] - .01) / .125, 1e-3)); w = ss(1.32, 1.25, z); x = M[:, 0] * (1 - w) + arc * w; y = z - .45 * np.abs(M[:, 1] - .015) * ss(1.36, 1.46, z)
    # lengan: diameter dibentang merata menurut sudut
    q = M - A['shoulder'] - t[:, None] * ARM; across = np.array((-ARM[2], 0, ARM[0])); h = q @ across; r = np.linalg.norm(q, axis=1); h = r * 2 / np.pi * np.arctan2(h, np.abs(q[:, 1])); U = A['shoulder'] + t[:, None] * ARM + h[:, None] * across; k = ss(.0, .06, t) * arm; x = x * (1 - k) + U[:, 0] * k; y = y * (1 - k) + U[:, 2] * k
    front = np.where(arm, m[:, 1] < A['shoulder'][1], c[:, 1] < .012); uv = np.c_[np.where(front, .25 + x * s / 1.76, .75 - x * s / 1.76), .5 + (y - .83) / 1.46]
    lay(j, uv)
    return hi, lo

def bake(hi, lo, names, N):
    """Panggang kelompok bagian ke satu atlas N x N; bagian lain tetap ikut membayangi AO."""
    part = [(h, l) for h, l in zip(hi, lo) if l.name in names]
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.use_denoising = False
    def run(kind, samples, **k):
        img = bpy.data.images.new(kind, N, N, float_buffer=True, is_data=True); img.colorspace_settings.name = 'Non-Color'; sc.cycles.samples = samples; first = True
        for h, l in part:
            m = MATS[kind](l); l.data.materials.clear(); l.data.materials.append(m); t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = img; m.node_tree.nodes.active = t
        for h, l in part:
            if kind == 'ao':
                for o in lo: o.hide_render = o.name.startswith('hair') and o is not l or (l.name, o.name) == ('jersey', 'shorts')   # satu kepala, lima pilihan rambut
            if kind == 'normal': select(h, l); bpy.context.view_layer.objects.active = l; bpy.ops.object.bake(type='NORMAL', use_selected_to_active=True, cage_extrusion=.006, max_ray_distance=.014, margin=6, use_clear=first)
            else: select(l); bpy.ops.object.bake(type='AO' if kind == 'ao' else 'EMIT', margin=6, use_clear=first)
            first = False
        a = np.empty(N * N * 4, np.float32); img.pixels.foreach_get(a); log('bake', kind); return a.reshape(N, N, 4)
    def plain(l): m = bpy.data.materials.new('p'); m.use_nodes = True; return m
    def pos(l):
        def b(n, e):
            if 'awal' not in l.data.attributes: g = n.nodes.new('ShaderNodeNewGeometry'); n.links.new(g.outputs['Position'], e.inputs[0]); return
            g = n.nodes.new('ShaderNodeAttribute'); g.attribute_name = 'awal'; a = n.nodes.new('ShaderNodeVectorMath'); a.inputs[1].default_value = (2, 2, 0); n.links.new(g.outputs['Vector'], a.inputs[0]); n.links.new(a.outputs[0], e.inputs[0])
        return emit_mat(b)
    def pid(l): return emit_mat(lambda n, e: setattr(e.inputs[0], 'default_value', ((l['pid'] + 1) / 16,) * 3 + (1,)))
    MATS = dict(normal=plain, pos=pos, pid=pid, ao=plain)
    # posisi negatif: geser agar tidak terpotong
    for o in lo: o.location = (2, 2, 0)
    bpy.context.view_layer.update(); P = run('pos', 1)[..., :3] - (2, 2, 0); I = np.rint(run('pid', 1)[..., 0] * 16).astype(int) - 1
    for o in lo: o.location = (0, 0, 0)
    for h in hi: h.hide_render = True
    bpy.context.view_layer.update(); bpy.context.scene.world = bpy.data.worlds.new('w'); ao = run('ao', 36)[..., 0]
    for h in hi + lo: h.hide_render = False
    return run('normal', 1)[..., :3], P, I, ao

def save(name, rgb, q=84, size=None):
    h, w = rgb.shape[:2]; img = bpy.data.images.new(name, w, h); a = np.ones((h, w, 4), np.float32); a[..., :3] = np.clip(rgb, 0, 1); img.pixels.foreach_set(a.ravel())
    if size: img.scale(size, size)
    s = bpy.context.scene.render.image_settings; s.file_format = 'WEBP'; s.quality = q; s.color_mode = 'RGB'; bpy.context.scene.view_settings.view_transform = 'Standard'
    img.filepath_raw = os.path.join(OUT, name + '.webp'); img.file_format = 'WEBP'; img.save(quality=q)

KITS = [  # utama, sekunder, aksen, celana, kaus kaki, motif, sarung tangan  (sRGB). Kulit, rambut, sepatu, dan kotoran diwarnai shader per pemain.
    dict(a=(.07, .19, .62), b=(.03, .09, .38), c=(.96, .94, .88), short=(.90, .90, .88), sock=(.07, .19, .62), pat='kilat', glove=0),
    dict(a=(.76, .08, .09), b=(.44, .03, .06), c=(.96, .82, .22), short=(.13, .05, .06), sock=(.76, .08, .09), pat='panah', glove=0),
    dict(a=(.05, .60, .53), b=(.03, .38, .37), c=(.94, .94, .88), short=(.05, .30, .30), sock=(.05, .60, .53), pat='titik', glove=1),
    dict(a=(.94, .50, .07), b=(.70, .27, .03), c=(.10, .10, .12), short=(.13, .13, .15), sock=(.94, .50, .07), pat='titik', glove=1),
    dict(a=(.085, .085, .10), b=(.045, .045, .055), c=(.95, .80, .12), short=(.05, .05, .06), sock=(.07, .07, .085), pat='titik', glove=0),      # wasit
    dict(a=(.95, .76, .06), b=(.62, .36, .02), c=(.10, .10, .13), short=(.09, .09, .12), sock=(.95, .76, .06), pat='lorek', glove=0),      # 5: kuning hitam
    dict(a=(.90, .90, .88), b=(.02, .36, .44), c=(.03, .42, .50), short=(.03, .34, .42), sock=(.90, .90, .88), pat='ombak', glove=0),      # 6: putih biru laut
    dict(a=(.075, .085, .09), b=(.30, .62, .05), c=(.62, .92, .12), short=(.06, .07, .075), sock=(.30, .62, .05), pat='duri', glove=0),      # 7: hitam hijau
    dict(a=(.34, .10, .50), b=(.16, .04, .28), c=(.97, .72, .30), short=(.93, .90, .86), sock=(.34, .10, .50), pat='belah', glove=0)]      # 8: ungu emas
SKIN, HAIR = (.600, .448, .335), (.075, .062, .055)      # warna acuan lukisan; shader mengalikannya ke warna kulit tiap pemain
FACES = [  # alis, kumis, janggut dagu, bekas cukur, umur
    dict(brow=1., must=0., goat=0., beard=.12, age=0.), dict(brow=1.1, must=.35, goat=.75, beard=.30, age=.15), dict(brow=1.15, must=1., goat=0., beard=.50, age=1.),
    dict(brow=1.2, must=.75, goat=1., beard=1., age=.35), dict(brow=.85, must=.12, goat=0., beard=.06, age=0.)]
def on_ear(P):
    """Daun telinga saja: di sekitar telinga dan terangkat dari kulit kepala."""
    x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]; q = ((y - .016 - (1.69 - z) * .18) / .026) ** 2 + ((z - 1.689) / .040) ** 2; m = (x > .058) & (q < 1); m[m] = (body.skull(np.stack([x, y, z], -1)[m]) > .0014) | ((q < .45) & (y < .018))[m]; return m
def strokes(Q, roots, dirs, lens, width, rng):
    """Helai rambut satu per satu: garis menipis dari akar ke ujung. Q: posisi texel (N,3) terurut menurut z."""
    acc = np.zeros(len(Q), np.float32); hi = np.maximum(roots[:, 2], roots[:, 2] + dirs[:, 2] * lens) + 3 * width; lo = np.minimum(roots[:, 2], roots[:, 2] + dirs[:, 2] * lens) - 3 * width
    for o, d, ln, a, b in zip(roots, dirs, lens, np.searchsorted(Q[:, 2], lo), np.searchsorted(Q[:, 2], hi)):
        q = Q[a:b] - o; s = np.clip(q @ d, 0, ln); acc[a:b] = np.maximum(acc[a:b], np.exp(-((q - s[:, None] * d) ** 2).sum(1) / (width * (1.15 - .7 * s / ln)) ** 2) * rng.uniform(.6, 1))
    return acc
def paint_face(P, ao, i, k):
    """Warna, kekasaran, dan tinggi mikro (pori, helai alis, janggut, tepi rambut) kulit kepala."""
    X = P[..., 0]; x, y, z = np.abs(X), P[..., 1], P[..., 2]; v = lambda c: np.array(c, np.float32); C = np.empty(P.shape, np.float32); C[:] = skin = v(SKIN); hair = v(HAIR); rng = np.random.default_rng(7 + i)
    def mix(c, w): nonlocal C; w = np.clip(w, 0, 1)[..., None]; C = C * (1 - w) + v(c) * w
    g = lambda c, r: np.exp(-(((x - c[0]) / r[0]) ** 2 + ((y - c[1]) / r[1]) ** 2 + ((z - c[2]) / r[2]) ** 2)); n = lambda f, s: lerp_noise(P * v(f) + 9, s)
    n1, n2, n3, pore = n(60, 41), n(300, 42), n(16, 43), n(1300, 45); front = y < -.03; ears = on_ear(P)
    C *= (1 + (n1 * .030 + n2 * .035 + n3 * .040 + pore * .030)[..., None] * v((.8, 1., 1.25)))      # bercak kulit: lebih terasa di hijau-biru daripada di merah
    def draw(region, roots, dirs, lens, width, flat=1):      # flat=0: jarak dihitung dari depan saja
        d = v(dirs) * v((1, flat, 1)); d /= np.linalg.norm(d, axis=1, keepdims=True); i = np.flatnonzero(region); q = P.reshape(-1, 3)[i] * v((1, flat, 1)); o = np.argsort(q[:, 2]); out = np.zeros(region.size, np.float32); out[i[o]] = strokes(q[o], v(roots) * v((1, flat, 1)), d, v(np.broadcast_to(lens, len(d))), width, rng); return out.reshape(region.shape)
    def pick(w, m): i = rng.choice(w.size, m, p=np.asarray(w, np.float64).ravel() / w.sum(dtype=np.float64)); return P.reshape(-1, 3)[i]
    # aliran darah: pipi, hidung, telinga, dagu; dahi sedikit lebih kuning; kulit terbakar matahari di tulang pipi dan batang hidung
    red = skin * v((1.01, .82, .76)); mix(red, g((.043, -.066, 1.668), (.024, .04, .016)) * .14 * (1 + n1 * .5) + g((0, -.110, 1.668), (.016, .014, .011)) * .26 + ears * .16 + g((0, -.09, 1.602), (.016, .02, .010)) * .12)
    mix(skin * v((1.03, 1.0, .90)), g((0, -.08, 1.762), (.045, .04, .020)) * .35); mix(skin * v((.84, .79, .75)), (g((.046, -.068, 1.688), (.020, .03, .010)) + g((0, -.100, 1.690), (.012, .02, .012))) * .30)
    up, dn = body.lids(x); ex = np.abs(x - body.EYE[0]); r = np.linalg.norm(np.stack([x, y, z], -1) - v(body.EYE), axis=-1); near = front & (r < .022)
    mix(skin * v((.72, .67, .68)), front * (g((.0290, -.088, 1.6925), (.0125, .02, .0045)) * (.05 + .40 * k['age']) + g((.0175, -.088, 1.7060), (.006, .02, .007)) * .35))
    mix(skin * v((.56, .46, .43)), near * np.exp(-((z - up - .0034) / .0008) ** 2) * ss(.0165, .0120, ex) * .40)                                        # lipatan kelopak
    mix(skin * v((.86, .66, .63)), near * (r < .0150) * np.maximum(np.exp(-((z - dn + .0004) / .0007) ** 2), np.exp(-((z - up) / .0005) ** 2)) * ss(.0162, .0150, ex) * .7)   # tepi basah
    mix(hair * .4 + skin * .1, near * np.exp(-((z - up - .0007) / .0005) ** 2) * ss(.0156, .0130, ex) * .75); mix(hair * .5 + skin * .3, near * np.exp(-((z - dn + .0012) / .0005) ** 2) * ss(.0150, .0110, ex) * .22)
    # bibir: batas lembut, kerut tegak, garis katup
    lu, lm, ld = body.lips(x); M = body.MOUTH; lip = front * (y < -.075) * ss(-.0008, .0010, lu - z) * ss(-.0010, .0012, z - ld) * ss(M + .0015, M - .0025, x); crease = lerp_noise(np.stack([X * 900, y * 60, z * 60], -1) + 9, 46)
    mix(skin * v((.82, .63, .65)), lip * (.70 + .14 * crease)); mix(skin * v((.62, .48, .49)), lip * (z > lm) * .34); mix(skin * v((.26, .15, .14)), front * (y < -.075) * np.exp(-((z - lm) / .0008) ** 2) * ss(M + .002, M - .003, x) * .80)
    mix(skin * v((.13, .065, .06)), front * ss(1.25, .75, np.sqrt((((np.stack([x, y, z], -1) - v(body.NOSTRIL)) / v((.0036, .0056, .0042))) ** 2).sum(-1))) * .92)                    # lubang hidung
    # kerut usia: lipatan senyum, dahi, sudut mata
    old = front * k['age'] * (np.exp(-((x - .0225 - (1.667 - z) * .42) / .0010) ** 2) * ss(1.638, 1.646, z) * ss(1.672, 1.664, z) + sum(np.exp(-((z - h - .0015 * np.sin(X * 60 + h * 900) - .02 * x) / .0008) ** 2) for h in (1.744, 1.752, 1.7605)) * ss(.040, .020, x) * .7 + sum(np.exp(-((z - 1.7030 - t * (x - .046)) / .0007) ** 2) for t in (-.5, .1, .7)) * ss(.0475, .051, x) * ss(.062, .055, x) * .7)
    mix(skin * v((.55, .42, .38)), old * .42)
    # janggut: bayangan bekas cukur + titik akar; kumis dan janggut dagu dari helai
    jaw = ss(1.660, 1.632, z) * ss(1.568, 1.590, z) * ss(.016, -.020, y) * (1 - lip) * ss(-.002, .003, np.abs(z - 1.6215) + np.maximum(x - .006, 0)); lipside = front * (y < -.075) * ss(.0275, .020, x) * ss(1.6575, 1.6525, z) * ss(-.0002, .0014, z - lu); beard = np.maximum(jaw, lipside) * k['beard']
    dots = ss(.15, .85, n(1500, 47)); mix(hair * .6 + skin * .4, beard * (.42 + .10 * n1)); mix(hair * .8, beard * dots * .40); hairs = np.zeros(x.shape, np.float32)
    mustache = lipside * ss(.0008, .004, x + .0006); goatee = (y < -.072) * (1 - lip) * (ss(.0165, .0115, x) * ss(1.590, 1.598, z) * ss(1.6125, 1.6085, z) + ss(.0042, .0025, x) * ss(1.606, 1.609, z) * ss(1.6245, 1.6205, z))
    for w, s, m, d, ln in ((mustache, k['must'], 900, lambda q: np.c_[np.sign(q[:, 0]) * (.55 + 22 * abs(q[:, 0])), q[:, 0] * 0 - .15, q[:, 0] * 0 - 1], .0055), (goatee, k['goat'], 900, lambda q: np.c_[q[:, 0] * 12, q[:, 0] * 0 - .1, q[:, 0] * 0 - 1], .0070)):
        if s: q = pick(w, int(m * min(1, .25 + s))); mix(hair * .6 + skin * .4, w * s * .55); hairs = np.maximum(hairs, draw((y < -.06) & (z > 1.575) & (z < 1.665) & (x < .036), q, d(q) + rng.normal(0, .18, (len(q), 3)), rng.uniform(.6, 1.2, len(q)) * ln, .00034, 0) * min(1, .35 + s))
    # alis: rebah ke luar, tebal di pangkal
    t = np.sort(rng.uniform(0, 1, int(230 * k['brow']))); arch = 1.7236 + .0044 * np.sin(np.clip(t * 1.15, 0, 1.3) * 1.75) - .0040 * np.clip(t - .62, 0, 1) / .38; half = .0047 * k['brow'] * (1 - .58 * t ** 1.6) * np.minimum(1, .55 + t * 3)
    a0 = np.radians(62 * (1 - t) ** 1.6 + 4 - 22 * t); o = rng.uniform(-1, 1, len(t)); region = front & (x > .005) & (x < .058) & (np.abs(z - 1.727) < .015); brow = np.zeros(x.shape, np.float32)
    for s in (-1, 1):
        root = np.c_[s * (.0120 + .0360 * t), t * 0, arch + o * half - .0015]
        brow = np.maximum(brow, draw(region & (X * s > 0), root, np.c_[s * np.cos(a0 - o * .35), t * 0, np.sin(a0 - o * .35)], rng.uniform(.0050, .0085, len(t)) * (1 - .3 * t), .00038, 0))
    soft = region * np.exp(-((z - 1.7236 - .0044 * np.sin(np.clip((x - .012) / .036 * 1.15, 0, 1.3) * 1.75) + .0040 * np.clip((x - .012) / .036 - .62, 0, 1) / .38) / (.0040 * k['brow'])) ** 2) * ss(.009, .018, x) * ss(.050, .037, x)
    mix(hair * .7 + skin * .3, soft * .50); mix(hair * .8 + skin * .05, np.maximum(brow, hairs) * .78)
    # tepi rambut: bidang pendek yang memudar ke kulit, dengan helai satu per satu di garisnya
    e = body.hairedge(x, y, z) + n(140, 51) * .0022 - k['age'] * (.002 + .012 * np.exp(-((x - .045) / .020) ** 2) * ss(-.030, -.050, y)); fuzz = n((420, 420, 150), 48); shaved = ss(1.625, 1.690, z)
    cover = ss(-.001, .011, e) * (.30 + .70 * shaved) * ~ears; mix(hair * .85 + skin * .15, cover * (.86 + .14 * fuzz)); edge = np.exp(-((e - .002) / .0045) ** 2) * ~ears * (y < .1); q = pick(edge * (P[..., 2] > 1.6), 2600)
    side = ss(-.075, -.050, q[:, 1])[:, None]; flow = np.c_[-.35 * np.sign(q[:, 0]), .75 + 0 * q[:, 1], 1 + 0 * q[:, 1]] * (1 - side) + np.c_[q[:, 0] * 0, .55 + 0 * q[:, 1], -.85 + 0 * q[:, 1]] * side      # dahi menyapu ke belakang, sisi turun ke belakang
    tip = draw((np.abs(e) < .016) & ~ears & (z > 1.59), q, flow + rng.normal(0, .35, flow.shape), rng.uniform(.0030, .0065, len(q)), .00030); mix(hair * .8, tip * ss(-.006, .003, e) * (.35 + .6 * shaved))
    # tinggi mikro dipakai bersama lima wajah: hanya bentuk kulit, bukan helai alis dan janggut
    neckline = sum(np.exp(-((z - h - .10 * y - .004 * np.sin(X * 40 + h * 700)) / .0009) ** 2) for h in (1.545, 1.566)) * ss(.062, .03, x) * (y < .01); folds = front * (np.exp(-((x - .0225 - (1.667 - z) * .42) / .0010) ** 2) * ss(1.640, 1.648, z) * ss(1.672, 1.664, z) + .5 * sum(np.exp(-((z - 1.7030 - t * (x - .046)) / .0006) ** 2) for t in (-.5, .1, .7)) * ss(.0475, .051, x) * ss(.060, .054, x))
    height = pore * .00008 * (1 - cover) + n(520, 49) * .00005 + lip * crease * .00026 + cover * fuzz * .00016 - folds * .00030 - neckline * .00035
    rough = .56 + .05 * n1 + .06 * pore - .10 * (g((0, -.11, 1.680), (.016, .03, .035)) + .8 * g((0, -.08, 1.760), (.040, .04, .018)) + .6 * g((.043, -.066, 1.684), (.018, .04, .010))) - .16 * lip + .12 * beard + .25 * cover + .12 * np.maximum(brow, hairs)
    C = np.clip(C, 0, 1); N = len(C); C[int(.989 * N):, int(.90 * N):int(.99 * N)] = skin * v((.16, .07, .06))   # petak DARK
    return C, rough, height, cover

def add_micro(nrm, P, height):
    """Gabungkan tinggi mikro ke peta normal tangent-space lewat turunan sepanjang u dan v."""
    out = nrm * 2 - 1
    for i, ax in ((0, 1), (1, 0)):
        step = np.linalg.norm(np.gradient(P, axis=ax), axis=-1); slope = np.gradient(height, axis=ax) / np.maximum(step, 1e-5); out[..., i] -= np.where(step < .003, np.clip(slope, -.6, .6), 0)
    out /= np.linalg.norm(out, axis=-1, keepdims=True) + 1e-9; return out * .5 + .5

def layers(P, I):
    """Dipakai bersama empat kostum: debu, lumpur (0..1), dan tinggi jahitan (meter). P kain = letak sebelum jatuh, jadi jahitan mengikuti lipatan."""
    x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]; at = np.stack([x, y, z], -1); g = lambda c, r: np.exp(-(((x - c[0]) / r[0]) ** 2 + ((y - c[1]) / r[1]) ** 2 + ((z - c[2]) / r[2]) ** 2)); is_ = lambda *n: np.isin(I, [ID[q] for q in n])
    blot = lerp_noise(P * 23 + 9, 50) + .6 * lerp_noise(P * 70 + 9, 60) + .3 * lerp_noise(P * 240 + 9, 70); dirt = lambda w: ss(.30, 1.05, w * 1.15 + blot * .42); t = (at - A['shoulder']) @ ARM; r = np.linalg.norm(at - A['shoulder'] - t[..., None] * ARM, axis=-1)
    arm, leg, jersey, shorts, knit = is_('arms'), is_('legs'), is_('jersey'), is_('shorts'), is_('kerah')
    dust = (leg * dirt(g((.108, -.060, .495), (.065, .060, .070)) * 1.25 + ss(.50, .42, z) * .40) * .85 + is_('socks') * dirt(ss(.36, .07, z) * .75 + g((.108, -.07, .27), (.05, .05, .11)) * .45) * .72 + is_('boots') * dirt(ss(.085, .012, z) * .95) * .80
        + shorts * dirt(g((.17, .02, .78), (.07, .09, .12)) * .75 + g((.09, .13, .84), (.08, .06, .08)) * .7) * .55 + jersey * dirt(g((.17, .03, .92), (.07, .10, .10)) * .60 + g((.06, .13, 1.30), (.10, .05, .12)) * .42) * .45 + arm * dirt(g((.385, .055, 1.235), (.05, .05, .05)) * .9) * .45)
    mud = leg * dirt(g((.108, -.058, .490), (.040, .05, .042)) * .95) + is_('boots') * dirt(ss(.045, .008, z) * .75) + is_('socks') * dirt(ss(.20, .07, z) * .55)
    line = lambda d, w: np.exp(-(d / w) ** 2); thread = lambda d, s: line(d, .0007) * (.5 + .5 * np.sin(s * 2 * np.pi / .0032)); far = r > .095; body_ = jersey & ((t < -.02) | far); sleeve = jersey & (t > .05) & ~far
    hole = t - .028 - .10 * (z - 1.40) * (z < 1.40)      # jahitan pangkal lengan
    h = body_ * (thread(z - .879, X := P[..., 0]) + thread(z - .884, X)) * -.00045 + body_ * (z < 1.36) * line(y - .010, .0012) * -.0007 + jersey * (z > 1.34) * (r < .13) * line(hole, .0013) * -.0008 + sleeve * (thread(t - SLEEVE + .017, y) + thread(t - SLEEVE + .022, y)) * -.00045 + jersey * (z > 1.42) * (t < .02) * line(y - .012, .0012) * -.0006
    ax = np.interp(z, [.60, .75, .86, .95], [.119, .112, .09, .07]); h += shorts * ((thread(z - .606, X) + thread(z - .611, X)) * -.00045 + (line(y - .021, .0012) + line(y + .005, .0012)) * (x > ax + .03) * -.0007 + line(x, .0012) * (z > .74) * -.0008 + np.sin(np.arctan2(X, y) * 95) * ss(.93, .95, z) * .0007)
    return dust, mud, h + knit * np.sin(np.arctan2(X, .022 - y) * 128) * .00050
def paint(P, I, k):
    """Warna kain polos tanpa bayangan. Kulit dan rambut dilukis netral; sepatu: R = bagian berwarna, G = terang bagian netral, B = terang bagian berwarna."""
    x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]; X = P[..., 0]; C = np.zeros(P.shape, np.float32); v = lambda c: np.array(c, np.float32); at = np.stack([x, y, z], -1)
    def mix(c, w): nonlocal C; w = np.clip(w, 0, 1)[..., None]; C = C * (1 - w) + v(c) * w
    g = lambda c, r: np.exp(-(((x - c[0]) / r[0]) ** 2 + ((y - c[1]) / r[1]) ** 2 + ((z - c[2]) / r[2]) ** 2)); is_ = lambda *n: np.isin(I, [ID[q] for q in n]); far = lambda j: np.linalg.norm(at - A[j], axis=-1)
    n1, n2, n3 = lerp_noise(P * 60 + 9, 41), lerp_noise(P * 260 + 9, 42), lerp_noise(P * 14 + 9, 43)
    skin = v(SKIN); C[:] = skin; C *= (1 + (n1 * .04 + n2 * .05 + n3 * .05)[..., None] * v((.8, 1., 1.25))); red = skin * v((1.0, .84, .80)); arm, leg = is_('arms'), is_('legs')
    mix(red, leg * g((.108, -.05, .50), (.05, .04, .05)) * .35 + arm * ss(.105, .0, far('hand')) * .25)
    if k['glove']: reach = (at - A['wrist']) @ ARM; q = arm & (far('wrist') < .5) & (reach > -.035); mix((.90, .90, .87), q); mix(k['c'], q & (reach < 0))
    a, b, c = v(k['a']), v(k['b']), v(k['c']); t = (at - A['shoulder']) @ ARM; sleeve = (np.linalg.norm(at - A['shoulder'] - t[..., None] * ARM, axis=-1) < .10) & (t > .05); jersey = is_('jersey')
    # motif sablon: kilat (serpihan miring), panah (garis menukik), titik (raster yang mengecil ke atas)
    if k['pat'] == 'kilat': d = X * .75 + z; f = ss(.13, .19, lerp_noise(np.stack([d * 24, (X - z) * 2.2, z * 0], -1) + 5, 80)) * ss(.98, 1.30, z + X * .5)
    elif k['pat'] == 'panah': f = ss(-.05, .05, np.sin((z + x * .75) * 74)) * ss(1.02, 1.36, z)
    elif k['pat'] == 'lorek': f = ss(-.10, .10, np.sin(X * 2 * np.pi / .092) + .25 * n3)      # garis tegak
    elif k['pat'] == 'ombak': f = ss(-.08, .08, np.sin((z + .012 * np.sin(X * 34)) * 2 * np.pi / .088) - .55) * ss(1.42, 1.28, z)      # ombak mendatar, polos di bahu
    elif k['pat'] == 'duri': f = ss(.0, .10, np.abs(((X + .25 * z) * 16) % 1 - .5) + np.abs(((z - .25 * X) * 13) % 1 - .5) - .72) * ss(1.44, 1.02, z)      # kulit durian: belah ketupat yang memadat ke bawah
    elif k['pat'] == 'belah': f = ss(-.004, .004, X + .42 * (z - 1.18)) * (.75 + .25 * ss(-.2, .2, np.sin((X + z) * 130)))      # selempang serong
    else: f = ss(-.12, .12, np.sin((X + z) * 210) * np.sin((X - z) * 210) + 1.05 - 2.3 * ss(.86, 1.40, z))
    hem, low = ss(SLEEVE - .0235, SLEEVE - .0225, t) * sleeve, ss(1.30, .88, z); J = a * (1 + .10 * low[..., None]) * (1 - f[..., None] * .8) + b * f[..., None] * .8
    J = J * (1 - low[..., None] * .35) + b * low[..., None] * .35 if k['pat'] != 'titik' else J; C[jersey] = J[jersey]
    mix(c, jersey * hem); q = is_('kerah'); band = body.across(np.stack([X, y, z], -1))[0]; mix(c, q); mix(b, q & (np.abs(band - .42) < .13))
    q = is_('shorts'); mix(k['short'], q); mix(a, q * np.maximum(ss(.0137, .0128, np.abs(y - .008)) * (x > .12), ss(.6015, .6005, z)))
    q = is_('socks'); mix(k['sock'], q); mix(c, q * np.maximum(ss(.4248, .4252, z), ss(.3918, .3922, z) * ss(.4052, .4048, z)))
    cloth = is_('jersey', 'shorts', 'socks'); mix((.80, .76, .70), cloth * (.07 + .04 * n3 + .05 * ss(1.36, 1.50, z)))      # pudar dimakan matahari
    q = is_('boots'); w = np.where(z > .112, .45, 1.) * np.where((np.abs(x - .116) < .018) & (y < -.02) & (y > -.10) & (z > .055), .30, 1.); C[q] = np.stack([w * 0 + 1, w * 0, w], -1)[q]
    mix((0, .92, 0), q & (np.abs(y + .03 + (z - .05) * .9) < .009) & (z < .085)); mix((0, .10, 0), q & (z < .0235))
    h = is_(*HAIRS); wisp = lerp_noise((P * v((230, 40, 60)) + 9), 44) + .5 * lerp_noise(P * v((420, 90, 130)) + 9, 45); C[h] = (v(HAIR) * (1 + .55 * wisp + .1 * n3)[..., None])[h]
    return np.clip(C, 0, 1)

# ================= RANGKA & ANIMASI =================
# Sumbu: menghadap -Y, kiri = +X, atas = +Z. Sudut dalam derajat.
R = lambda ax, d: np.array(Matrix.Rotation(math.radians(d), 3, ax))
E = lambda pitch=0, roll=0, yaw=0: R('Z', yaw) @ R('Y', roll) @ R('X', pitch)   # + = membungkuk, miring ke kiri, bahu kanan maju
def frame(v, f): v = v / np.linalg.norm(v); f = f - v * (f @ v); f = f / np.linalg.norm(f); return np.stack([v, f, np.cross(v, f)], 1)
FWD = np.array([0, -1., 0]); REACH = np.linalg.norm(A['elbow'] - A['shoulder']) + np.linalg.norm(A['wrist'] - A['elbow'])
class Pose:
    """Rotasi global tiap tulang (selisih dari pose diam) + posisi sendi."""
    def __init__(s, pos=(0, 0, 0), hips=np.eye(3)): s.G = {'hips': hips}; s.X = {'hips': HEAD['hips'] + pos}
    def joint(s, b):
        if b not in s.X: p = PARENT[b]; s.X[b] = s.joint(p) + s.rot(p) @ (HEAD[b] - HEAD[p])
        return s.X[b]
    def rot(s, b): return s.G[b] if b in s.G else s.rot(PARENT[b])
    def fk(s, b, m): s.G[b] = s.rot(PARENT[b]) @ m; s.joint(b); return s
    def aim(s, **g):   # arah global, tidak tergantung induknya
        s.G.update(g); return s
    def torso(s, spine=(0, 0, 0), chest=(0, 0, 0), neck=(0, 0, 0), head=(0, 0, 0)):
        for b, e in (('spine', spine), ('chest', chest), ('neck', neck), ('head', head)): s.fk(b, E(*e))
        return s
    def girdle(s, d, v, shrug=0):
        """Tulang belikat ikut terangkat dan maju bersama lengan (v: arah lengan terhadap dada), sehingga bahu tidak patah saat lengan naik."""
        k = 1 if d == 'L' else -1; up = max(0, math.degrees(math.acos(np.clip(-v[2] / np.linalg.norm(v), -1, 1))) - 35); return s.fk('clav' + d, R('Z', 13 * k * v[1] / np.linalg.norm(v)) @ R('Y', -k * (shrug + .24 * up)))
    def arm(s, d, flex=0, abd=8, elbow=20, twist=0, shrug=0, wrist=0, sup=0):
        """sup: putaran lengan bawah, + = telapak tangan menengadah."""
        k = 1 if d == 'L' else -1; ad = ARM * (k, 1, 1); ax = np.cross(ad, FWD); ax /= np.linalg.norm(ax); about = lambda v, a: np.array(Matrix.Rotation(math.radians(a), 3, v.tolist()))
        m = R('X', -flex) @ R('Y', k * (45 - abd)) @ about(ad, twist * k); s.girdle(d, m @ ad, shrug); s.G['arm' + d] = s.rot('chest') @ m; s.joint('arm' + d)
        s.fk('fore' + d, about(ax, elbow)); s.fk('hand' + d, about(ad, sup * k) @ about(ax, wrist)); return s
    def leg(s, d, hip, knee, ankle, abd=0, toe=0, yaw=0):
        k = 1 if d == 'L' else -1; s.fk('thigh' + d, R('Z', yaw * k) @ R('X', -hip) @ R('Y', -abd * k)); s.fk('shin' + d, R('X', knee)); s.fk('foot' + d, R('X', -ankle)); s.fk('toe' + d, R('X', -toe)); return s
    def ik(s, t, sh, f, at, pole, bend):
        """Dua tulang ke satu titik; siku atau lutut menekuk ke arah pole."""
        H = s.joint(t); a, b = HEAD[sh] - HEAD[t], HEAD[f] - HEAD[sh]; la, lb = np.linalg.norm(a), np.linalg.norm(b)
        v = np.array(at, float) - H; L = min(np.linalg.norm(v), (la + lb) * .9985); u = v / np.linalg.norm(v); pf = pole - u * (pole @ u); pf /= np.linalg.norm(pf)
        ca = np.clip((la * la + L * L - lb * lb) / (2 * la * L), -1, 1); K = H + u * la * ca + pf * la * math.sqrt(1 - ca * ca); An = H + u * L; w = An - K
        s.G[t] = frame(K - H, pf) @ frame(a, bend).T; s.G[sh] = frame(w, pf * (w @ u) - u * (w @ pf)) @ frame(b, bend).T; s.X[sh], s.X[f] = K, An; return s
    def foot(s, d, at, pitch=0, yaw=0, pole=0, toe=0, loose=0, roll=0, tries=3, lemas=28):
        """Telapak dikunci ke titik di lapangan; loose: 0 = kemiringan telapak terhadap tanah, 1 = lemas mengikuti betis; roll: + = bertumpu di tepi luar; pole: arah lutut, derajat terhadap pinggul atau vektor lapangan."""
        k = 1 if d == 'L' else -1; f, sh, th = 'foot' + d, 'shin' + d, 'thigh' + d; way = pole if np.ndim(pole) else s.G['hips'] @ R('Z', (yaw + pole) * k) @ FWD; s.X.pop('toe' + d, None); s.ik(th, sh, f, at, way, FWD)
        if s.X[sh][2] < .062:      # lutut akan masuk ke tanah: paha membuka ke luar sampai lutut berbaring di atasnya
            H, K = s.joint(th), s.X[sh]; u = s.X[f] - H; u /= np.linalg.norm(u); c = H + u * (u @ (K - H)); p = K - c; o = np.cross(u, p); o *= 1 if o[2] + .5 * k * o[0] > 0 else -1; a = np.radians(np.linspace(0, 110, 441)); z = c[2] + p[2] * np.cos(a) + o[2] * np.sin(a)
            a = a[np.argmax(z >= .062) if z.max() >= .062 else z.argmax()] * ss(0, .06, .062 - K[2]); s.ik(th, sh, f, at, p * math.cos(a) + o * math.sin(a), FWD)
        g = R('Z', yaw * k) @ R('Y', roll * k) @ R('X', -pitch)
        if loose: a, b = (Matrix(m.tolist()).to_quaternion() for m in (g, s.G[sh] @ R('X', lemas))); g = np.array(a.slerp(b, float(loose)).to_matrix())
        s.G[f] = g; s.fk('toe' + d, R('X', -toe)); s.joint('toe' + d); deep = s.low(d); return s if deep > -.002 or not tries else s.foot(d, np.array(at, float) - (0, 0, deep), pitch, yaw, pole, toe, loose, roll, tries - 1, lemas)      # sol tidak menembus tanah
    def hand(s, d, at, pole=(0, 1, 0), palm=(0, -1, 0), flat=0, face=(0, 0, -1), sup=0):
        """Pergelangan tangan ke satu titik; flat: 0 = jari searah lengan bawah, 1 = jari searah palm dan telapak menghadap face (menapak di tanah, memegang bola atau wajah)."""
        k = 1 if d == 'L' else -1; h, f = 'hand' + d, 'fore' + d; m = np.array((k, 1, 1)); [s.X.pop(b + d, None) for b in ('clav', 'arm')]; s.G.pop('clav' + d, None); s.girdle(d, s.rot('chest').T @ (np.array(at, float) - s.joint('arm' + d))); s.X.pop('arm' + d, None)
        v = np.array(at, float) - s.joint('arm' + d); L = np.linalg.norm(v); a, b = .93 * REACH, .065 * REACH; at = s.joint('arm' + d) + v * (1 if L < a else (a + b * (1 - math.exp((a - L) / b))) / L)      # lengan tidak pernah terkunci lurus: siku melunak di ujung jangkauan
        s.ik('arm' + d, f, h, at, np.array(pole, float) * m, -FWD); a, b = (Matrix(m_.tolist()).to_quaternion() for m_ in (s.G[f] @ np.array(Matrix.Rotation(math.radians(sup * k), 3, (ARM * m).tolist())), frame(np.array(palm, float) * m, np.array(face, float) * m) @ frame(ARM * m, body.PALM * m).T))
        s.G[h] = np.array(a.slerp(b, float(flat)).to_matrix()); return s
    def low(s, sides='LR'):   # titik terendah sol
        return min((s.joint(b + d) + s.rot(b + d) @ (np.array([HEAD[b + d][0], y, z]) - HEAD[b + d]))[2] for d in sides for b, y, z in (('foot', .07, .004), ('toe', -.10, .004), ('toe', -.19, .008)))

def hermite(t, v, m):
    def f(x):
        i = int(np.clip(np.searchsorted(t, x, 'right') - 1, 0, len(t) - 2)); h = t[i + 1] - t[i]; u = np.clip((x - t[i]) / h, 0, 1)
        return (2 * u**3 - 3 * u**2 + 1) * v[i] + (u**3 - 2 * u**2 + u) * h * m[i] + (-2 * u**3 + 3 * u**2) * v[i + 1] + (u**3 - u**2) * h * m[i + 1]
    return f
def spline(keys):
    """Kubik monoton (tidak melewati kuncinya) atas [(t, nilai atau vektor)...]; berangkat dan tiba tanpa sentakan."""
    t = np.array([k[0] for k in keys], float); v = np.array([k[1] for k in keys], float); d = (np.diff(v, axis=0).T / np.diff(t)).T; z = np.zeros_like(v[:1])
    s = d[1:] + d[:-1]; return hermite(t, v, np.concatenate([z, np.where(d[1:] * d[:-1] > 0, 2 * d[1:] * d[:-1] / np.where(s == 0, 1, s), 0), z]))
def smooth_spline(keys, m0, m1):
    """Kubik C2: kecepatan sudut mengalir tanpa patah; kemiringan kedua ujung ditentukan."""
    t, v = np.array(keys, float).T; h = np.diff(t); d = np.diff(v) / h; n = len(t); M = np.eye(n); r = np.zeros(n); r[0], r[-1] = m0, m1
    for i in range(1, n - 1): M[i, i - 1:i + 2] = h[i], 2 * (h[i - 1] + h[i]), h[i - 1]; r[i] = 3 * (h[i] * d[i - 1] + h[i - 1] * d[i])
    return hermite(t, v, np.linalg.solve(M, r))
S = lambda p, o=0: math.sin(2 * math.pi * (p + o)); C = lambda p, o=0: math.cos(2 * math.pi * (p + o))

LA, LB = (np.linalg.norm(A[b] - A[a]) for a, b in (('thigh', 'knee'), ('knee', 'ankle')))
def leg_angles(H, F):   # sudut paha dan lutut dari letak pinggul & pergelangan kaki (bidang samping)
    v = F - H; L = min(np.hypot(*v), (LA + LB) * .9985); al = math.acos((LA**2 + L**2 - LB**2) / (2 * LA * L)); return np.array([math.atan2(-v[0], -v[1]) + al, math.pi - math.acos((LA**2 + LB**2 - L**2) / (2 * LA * LB))])
def leg_reach(H, th, kn): return H - LA * np.array([math.sin(th), math.cos(th)]) - LB * np.array([math.sin(th - kn), math.cos(th - kn)])

# Gaya langkah menurut laju. stride = meter per siklus, st = bagian siklus saat telapak menapak, reach = bantalan kaki di depan pinggul saat mendarat, strike: + mendarat di tumit, - di bantalan.
# swing: (fase, paha, lutut, pergelangan) selama kaki mengayun; lead = seberapa awal paha memuncak sebelum tumit mendarat; flex/elbow/wrist/sup: (tengah, ayunan) lengan.
GAIT = dict(
    walk=dict(v=1.6, stride=1.46, st=.585, reach=.420, drop=.034, bob=.014, peak=.30, strike=20, push=50, width=.075, lean=3, lead=.03, yaw=6, sway=.022, hike=4, chest=5, flex=(0, 17), abd=11, elbow=(26, 9, 0), wrist=(6, 9), sup=(-14, 5),
              swing=[(.72, 14, 61, 8), (.82, 31, 53, 18), (.92, 35, 24, 9)]),
    jog=dict(v=3.2, stride=2.30, st=.345, reach=.385, drop=.060, bob=.030, peak=.42, strike=12, push=54, width=.055, lean=8, lead=.12, yaw=7, sway=.014, hike=5, chest=13, flex=(-6, 32), abd=13, elbow=(83, 14, 5), wrist=(8, 18), sup=(-8, 14),
             swing=[(.47, -10, 66, -14), (.60, 16, 90, 2), (.74, 37, 78, 9), (.89, 36, 30, 8)]),
    run=dict(v=5.2, stride=3.36, st=.262, reach=.410, drop=.066, bob=.034, peak=.38, strike=7, push=56, width=.042, lean=13, lead=.18, yaw=10, sway=.009, hike=5.5, chest=18, flex=(-8, 43), abd=13, elbow=(89, 17, 7), wrist=(7, 18), sup=(-6, 17),
             swing=[(.37, -17, 54, -18), (.50, 8, 96, -5), (.63, 36, 99, 7), (.77, 51, 68, 11), (.90, 43, 30, 6)]),
    sprint=dict(v=7.8, stride=3.92, st=.212, reach=.375, drop=.074, bob=.030, peak=.356, strike=-3, push=54, width=.028, lean=23, lead=.23, yaw=12, sway=.006, hike=4.5, chest=23, flex=(-2, 61), abd=8, elbow=(92, 20, 10), wrist=(1, 9), sup=(2, 16),
                swing=[(.33, -16, 66, -22), (.46, 13, 118, -7), (.59, 50, 124, 8), (.73, 79, 95, 12), (.87, 57, 45, 6)]),
    # Akselerasi: badan rebah ke depan, telapak mendarat di bawah pinggul dengan bantalan, lutut menerjang rendah, lengan memompa lebar.
    pacu=dict(v=4.4, stride=2.50, st=.330, reach=.215, drop=.112, bob=.020, peak=.42, strike=-12, push=60, width=.078, lean=36, lead=.20, yaw=13, sway=.018, hike=4, chest=23, flex=(4, 62), abd=13, elbow=(90, 20, 9), wrist=(2, 8), sup=(0, 15),
              swing=[(.45, -18, 58, -18), (.57, 15, 99, -1), (.70, 54, 108, 11), (.82, 72, 86, 14), (.93, 56, 54, 5)]),
    # Menggiring: langkah pendek dan rapat, pusat badan rendah, lengan terbuka menjaga imbang, dada di atas bola.
    giring=dict(v=3.2, stride=1.84, st=.375, reach=.300, drop=.104, bob=.022, peak=.44, strike=4, push=46, width=.085, lean=16, lead=.10, yaw=7, sway=.022, hike=4, chest=9, flex=(-3, 20), abd=31, elbow=(68, 9, 4), wrist=(16, 13), sup=(-18, 11),
                swing=[(.51, -5, 68, -6), (.63, 24, 95, 12), (.77, 45, 84, 16), (.90, 31, 32, 6)]),
    giringlari=dict(v=5.6, stride=3.02, st=.285, reach=.350, drop=.094, bob=.026, peak=.39, strike=-2, push=52, width=.060, lean=20, lead=.17, yaw=10, sway=.014, hike=4, chest=14, flex=(-6, 34), abd=25, elbow=(82, 12, 6), wrist=(10, 12), sup=(-8, 14),
                    swing=[(.39, -14, 62, -14), (.52, 13, 100, 0), (.65, 42, 103, 11), (.79, 53, 69, 12), (.91, 42, 34, 6)]),
    # Mengerem: tumit jauh di depan pinggul, duduk ke belakang, lengan melebar.
    rem=dict(v=4.2, stride=1.92, st=.400, reach=.470, drop=.128, bob=.018, peak=.34, strike=22, push=30, width=.100, lean=-5, lead=.05, yaw=8, sway=.022, hike=4, chest=8, flex=(12, 18), abd=37, elbow=(62, 11, 4), wrist=(14, 12), sup=(-18, 10),
             swing=[(.52, 7, 64, 8), (.64, 29, 88, 14), (.78, 47, 66, 17), (.91, 43, 26, 17)]))
BEND = 32      # ujung kaki melipat paling jauh kira-kira sekian derajat; sisanya sepatu berguling di ujungnya
def gait(v, stride, st, reach, drop, bob, peak, strike, push, width, lean, lead, yaw, sway, hike, chest, flex, abd, elbow, wrist, sup, swing):
    """Siklus langkah dari lintasan telapak: bantalan kaki mundur persis selaju badan maju, jadi tidak meluncur (0 = kaki kiri mendarat)."""
    flat, lift, mid = st * (.32 if strike > 0 else .46), st * .46, st / 2; fold = lambda up: BEND * (1 - math.exp(-max(0, up) / BEND))
    def pelvis(p): return (sway * C(p, -mid), 0, -drop + bob * C(2 * (p - peak))), E(lean * .55 + 1.5 * C(2 * (p - mid)), -hike * C(p, -mid), -yaw * C(p, lead * .8))
    def plant(u):   # mendarat -> rata -> bertumpu di bantalan -> berguling di ujung: letak pergelangan dan kemiringan telapak
        y = -reach + stride * u; roll = lambda th, b: (R('X', -th) @ (0, *b))[1:]
        if u < flat and strike > 0: th = strike * (1 - u / flat) ** 2; return np.array([y + .175, .004]) + roll(th, (-.048, .086)), th
        w = max(0, u - lift) / (st - lift); th = strike * (1 - u / flat) ** 2 if u < flat else -push * (.4 * w * w * (3 - 2 * w) + .6 * w ** 1.7); return np.array([y - .085, .008]) + roll(th + fold(-th), (.085, .022)) + roll(th, (.127, .06)), th
    def angles(u): F, th = plant(u); a = np.degrees(leg_angles(Pose(*pelvis(u)).joint('thighL')[1:], F)); return np.r_[a, th - a[0] + a[1]]
    e = 1e-3; a, b = angles(st), angles(0); ma, mb = (a - angles(st - e)) / e, (angles(e) - b) / e
    sw = [smooth_spline([(st, a[i])] + [(k[0], k[i + 1]) for k in swing] + [(1, b[i])], ma[i], mb[i]) for i in range(3)]; end = fold(push)
    toe_up = smooth_spline([(st, end), (st + .13, 9), (st + .32, -4), (.90, -6), (1, fold(-strike))], (end - fold(-plant(st - e)[1])) / e, 0)
    def leg(q, d, p):
        u = p % 1; k = 1 if d == 'L' else -1; w = max(0, (u - st) / (1 - st)); land, off = 7, -5      # mendarat di tepi luar, menolak lewat jempol
        if u < st: F, th = plant(u); toe = fold(-th); tilt = land * max(0, 1 - u / flat) ** 2 + off * ss(lift, st, u)
        else:
            t, kn, an = (f(u) for f in sw); H = Pose(*pelvis(u)).joint('thighL')[1:]; F = leg_reach(H, *np.radians((t, kn))); th = t - kn + an; toe = toe_up(u); tilt = off + (land - off) * ss(0, 1, w)
        q.foot(d, (k * (width + .02 * math.sin(math.pi * w)), F[0], F[1] + .03 * abs(math.sin(math.radians(tilt))) * (u < st)), th, 5, 0, toe, 0, tilt, 0); return q
    def f(p):
        q = Pose(*pelvis(p)); tw = chest * C(p, lead * .8 - .02); dip = C(2 * (p - mid - .04))
        q.aim(spine=E(lean * .8 + 1.3 * dip, hike * .1 * C(p, -mid), tw * .15 - yaw * .4 * C(p, lead * .8)), chest=E(lean + 2.3 * C(2 * (p - mid - .07)), hike * .65 * C(p, -mid - .02), tw), neck=E(lean * .55 + dip * .5, hike * .15 * C(p, -mid - .05), tw * .3), head=E(lean * .12 - 2 + .7 * C(2 * (p - mid - .11)), 0, 0))      # getaran pendaratan merambat naik: pinggang, dada, leher, kepala
        for d, o, big in (('L', .5, 1.04), ('R', 0, .96)):   # lengan melawan kaki; siku, putaran lengan bawah, lalu tangan menyusul bahu; kiri dan kanan tidak persis sama
            w, g, j, h = (C(p, o + lead - lag) for lag in (.02, .07, .12, .17)); both = C(2 * (p + o + lead - .05))
            q.arm(d, flex[0] + flex[1] * big * w, abd + 3 * abs(w), elbow[0] + elbow[1] * g + elbow[2] * both + (d == 'L') * 2, 6 + 9 * w * (v > 2), 2 + 1.5 * dip + 3 * max(0, -w), wrist[0] + wrist[1] * h, sup[0] + sup[1] * j)
        return leg(leg(q, 'L', p), 'R', p + .5)
    return f
K = lambda t, *keys: spline(keys)(t)
def idle(p):          # berat badan pindah dari kaki ke kaki, sambil bernapas
    w = math.tanh(2.2 * S(p)) / .976; b = S(3 * p, .1); q = Pose((.042 * w, .004 * S(2 * p), -.030 + .010 * abs(w) + .003 * b), E(2, -3.4 * w, 3 * S(p, .06)))
    q.torso((2, 2.4 * w, 0), (2 - 1.4 * b, 2.2 * S(p, -.03), -3 * S(p, .02)), (4, -.8 * w, 0), (-4 + 1.5 * S(p, .3), 0, 7 * S(p, .17)))
    q.foot('L', (.135, -.015, .09), 0, 10); q.foot('R', (-.135, .045, .09), 0, 14)
    for d, o in (('L', 0), ('R', .45)): q.arm(d, 3 + 4 * S(p, o - .08), 13 + 1.5 * b + 2 * S(p, o), 26 + 6 * S(p, o - .16), 14, 1.4 * b, 8 + 4 * S(p, o - .22), -16 + 5 * S(p, o - .3))
    return q
def ready(p, dx=0., step=None):
    b = S(2 * p); q = Pose((dx, .05, -.17 + .014 * b), R('X', 14)); q.torso((12, 0, 0), (9 - b, 0, 0), (-10, 0, 0), (-17, 0, 0))
    fl, fr = step or ((.27, -.02, .09), (-.27, -.02, .09)); q.foot('L', fl, -4, 18); q.foot('R', fr, -4, 18)
    for d in 'LR': q.arm(d, 38 + 2 * b, 26, 66 + 4 * b, 24, 3, -24, -28)
    return q
def shuffle(p):       # melangkah ke kiri (+X); siklus 0,9 m
    def ft(u, c):
        u %= 1; st = .5
        if u < st: return c + .225 - .45 * (u / st), .09
        w = (u - st) / (1 - st); return c - .225 + .45 * (w * w * (3 - 2 * w)), .09 + .07 * math.sin(math.pi * w)
    (xl, zl), (xr, zr) = ft(p, .28), ft(p + .5, -.28); return ready(p, 0, ((xl, -.02, zl), (xr, -.02, zr)))
def kick(t):          # menendang dari diam; kontak di t = 0.15 s
    f = lambda *k: spline(k)(t)
    q = Pose((0, 0, f((0, -.04), (.15, -.075), (.32, -.02), (.75, -.022))), R('Z', f((0, -24), (.15, 6), (.32, 24), (.75, 0))) @ R('Y', f((0, 4), (.15, 9), (.32, 5), (.75, 0))) @ R('X', f((0, 4), (.15, -5), (.32, -8), (.75, 2))))
    tw = f((0, 26), (.15, -6), (.32, -30), (.75, 0)); q.torso((f((0, -4), (.15, 10), (.32, 14), (.75, 3)), 0, tw * .5), (f((0, -6), (.15, 8), (.32, 12), (.75, 2)), 0, tw * .7), (6, 0, -tw * .4), (f((0, 10), (.15, 12), (.4, -4), (.75, -4)), 0, -tw * .5))
    q.leg('R', f((0, -30), (.05, -28), (.15, 26), (.30, 84), (.45, 58), (.75, 3)), f((0, 78), (.06, 100), (.15, 22), (.28, 10), (.45, 42), (.75, 8)), f((0, -10), (.15, -34), (.30, -26), (.75, 0)), 6, 0, 8)
    q.leg('L', f((0, 22), (.15, 8), (.32, -4), (.75, 3)), f((0, 28), (.15, 30), (.32, 14), (.75, 8)), 8, 2); h = (q.joint('footL') + q.rot('footL') @ (np.array([HEAD['footL'][0], -.05, .004]) - HEAD['footL']))[2]; q.X = {'hips': q.X['hips'] + (0, 0, -h)}
    q.arm('L', f((0, -28), (.15, 38), (.32, 62), (.75, 6)), f((0, 72), (.15, 58), (.32, 28), (.75, 13)), f((0, 30), (.15, 42), (.75, 30)), 0, 6, 6); q.arm('R', f((0, 40), (.15, -18), (.32, -42), (.75, 6)), f((0, 24), (.15, 40), (.32, 38), (.75, 13)), f((0, 60), (.15, 38), (.75, 30)), 0, 3, 6); return q
def strike(t):        # menendang sambil berlari: kaki kiri menumpu 0.03-0.16 s, kontak 0.13 s, lalu melayang dan mendarat di kaki kanan
    f = lambda *k: spline(k)(t); yaw = f((0, -20), (.05, -22), (.13, 4), (.22, 26), (.42, -4)); tw = f((0, 22), (.05, 26), (.13, 2), (.22, -26), (.42, 8))
    q = Pose(K(t, (0, (.01, .02, -.03)), (.08, (.03, .0, -.09)), (.16, (.02, -.03, -.02)), (.26, (0, -.03, .05)), (.42, (0, 0, -.05))), E(f((0, 2), (.13, -7), (.24, -10), (.42, 6)), f((0, 2), (.13, 9), (.42, 0)), yaw))
    q.aim(spine=E(f((0, 2), (.13, 8), (.24, 12), (.42, 9)), f((0, 2), (.13, 8), (.42, 0)), (yaw + tw) / 2), chest=E(f((0, -4), (.13, 14), (.24, 20), (.42, 12)), f((0, 3), (.13, 8), (.42, 0)), tw), neck=E(10, 2, tw * .4), head=E(f((0, 14), (.16, 16), (.42, 0)), 0, 0))
    q.leg('R', f((0, -30), (.05, -24), (.13, 26), (.20, 66), (.27, 82), (.42, 34)), f((0, 88), (.05, 112), (.13, 34), (.19, 6), (.28, 14), (.36, 40), (.42, 26)), f((0, -20), (.13, -32), (.24, -24), (.42, 2)), 5, 0, 6)
    roll = f((0, 4), (.03, 2), (.08, 0), (.16, -48), (.24, -60), (.42, -50)); lax = f((0, 0), (.15, 0), (.24, 1))
    q.foot('L', K(t, (0, (.10, -.34, .13)), (.03, (.10, -.40, .092)), (.08, (.10, -.10, .09)), (.12, (.10, .15, .115)), (.16, (.10, .41, .18)), (.23, (.10, .60, .36)), (.32, (.09, .50, .50)), (.42, (.07, .22, .44))), roll, 8, 0, f((0, 0), (.08, 0), (.16, 48), (.26, 0)), lax)
    q.arm('L', f((0, -34), (.13, 34), (.22, 56), (.42, 30)), f((0, 68), (.13, 62), (.24, 34), (.42, 14)), f((0, 36), (.13, 34), (.26, 60), (.42, 92)), 0, 6, 6); q.arm('R', f((0, 46), (.13, -20), (.24, -50), (.42, -40)), f((0, 22), (.13, 44), (.24, 40), (.42, 14)), f((0, 84), (.13, 48), (.42, 80)), 0, 4, 6); return q
def tackle(t):        # meluncur di pinggul kiri dengan kaki kanan menjulur, lalu bangkit lewat lutut kiri dan dorongan tangan
    f = lambda *k: spline(k)(t); buzz = .006 * math.sin(75 * t) * (.06 < t < .45)
    q = Pose(K(t, (0, (0, -.02, .74)), (.07, (.01, .06, .46)), (.15, (.03, .12, .235)), (.40, (.03, .10, .205)), (.49, (.03, .04, .33)), (.57, (.03, -.04, .435)), (.67, (.02, -.12, .49)), (.80, (.02, -.14, .63)), (.94, (.01, -.10, .82)), (1.05, (0, -.07, .885))) - HEAD['hips'] + (0, 0, buzz),
             E(f((0, -8), (.10, -34), (.40, -40), (.54, -16), (.68, 16), (.85, 22), (1.05, 10)), f((0, 6), (.12, 24), (.40, 26), (.60, 8), (.80, 0)), f((0, 10), (.12, 24), (.42, 22), (.66, 4), (1.05, 6))))
    q.aim(spine=E(f((0, -8), (.12, -40), (.40, -42), (.56, -6), (.70, 28), (.86, 30), (1.05, 15)), f((0, 6), (.14, 22), (.42, 20), (.64, 8), (.85, 0)), f((0, 8), (.14, 16), (.5, 14), (1.05, 0))),
          chest=E(f((0, -6), (.14, -44), (.40, -42), (.56, 2), (.70, 40), (.86, 36), (1.05, 18)), f((0, 6), (.16, 20), (.42, 16), (.62, 12), (.85, 0)), f((0, 0), (.16, 6), (.5, 14), (.8, -6), (1.05, -8))),
          neck=E(f((0, 0), (.16, -18), (.44, -14), (.66, 26), (1.05, 10)), f((0, 2), (.16, 10), (.6, 4), (.85, 0)), 4), head=E(f((0, 0), (.16, 6), (.44, 4), (.64, 14), (.85, 4), (1.05, -1)), f((0, 0), (.2, 4), (.6, 0)), 0))
    q.foot('R', K(t, (0, (-.08, -.42, .22)), (.07, (-.07, -.62, .15)), (.14, (-.06, -.70, .125)), (.40, (-.06, -.69, .115)), (.52, (-.09, -.46, .10)), (.60, (-.10, -.40, .09)), (1.05, (-.10, -.34, .09))), f((0, 12), (.12, 44), (.40, 48), (.58, 0)), f((0, 2), (.14, 10), (.6, 6)), 0, 0)
    fold = f((0, 0), (.14, 1), (.42, 1), (.66, 0)); w = ss(.30, .42, t); knee = (1 - w) * (q.G['hips'] @ R('Z', 6 + 76 * fold) @ FWD) + w * K(t, (.30, (.75, -.65, -.1)), (.42, (.75, -.65, -.1)), (.56, (.8, -.6, -.35)), (.68, (.45, -.9, -.3)), (.84, (.15, -1, -.1)), (1.05, (.1, -1, 0)))      # lutut kiri tetap di rumput selagi pinggul berputar di atasnya
    q.foot('L', K(t, (0, (.10, .22, .22)), (.08, (.10, .02, .16)), (.16, (.00, -.24, .11)), (.40, (.00, -.24, .11)), (.49, (.01, -.07, .115)), (.58, (.05, .14, .15)), (.68, (.11, .34, .175)), (.80, (.11, .42, .175)), (.92, (.10, .36, .18)), (1.05, (.09, .26, .135))), f((0, -30), (.16, -20), (.50, -20), (.68, -62), (.85, -58), (1.05, -34)), 6 - 66 * fold, knee, f((0, 0), (.5, 0), (.64, 55), (.86, 55), (1.05, 32)))
    up = f((0, 0), (.60, 0), (.86, 1)); g = K(t, (0, (.52, .10, .70)), (.10, (.50, .42, .22)), (.16, (.46, .52, .038)), (.40, (.44, .50, .036)), (.52, (.40, .26, .036)), (.66, (.34, -.06, .036)), (.76, (.31, -.10, .20)), (.90, (.27, -.30, .72)), (1.05, (.26, -.36, .98)))
    q.hand('L', g, (.8, .7, .25), (.5, .75, -.1), f((0, 0), (.14, 1), (.66, 1), (.84, 0))); q.arm('R', f((0, 30), (.14, 62), (.40, 48), (.58, 20), (.72, -8), (1.05, -38)), f((0, 60), (.14, 92), (.40, 84), (.60, 46), (.80, 22), (1.05, 15)), f((0, 40), (.16, 30), (.45, 42), (.8, 62), (1.05, 78)), 0, 6 * (1 - up), 6); return q
def punch(t):         # kontak di t = 0.16 s; kaki kiri melangkah masuk, badan berputar dari pinggul, lalu dua langkah pendek untuk seimbang
    f = lambda *k: spline(k)(t); go = lambda t0: 2.6 * (t - t0); yaw = f((0, 0), (.07, -24), (.16, 34), (.23, 38), (.40, 8), (.55, -4)); tw = f((0, 0), (.08, -42), (.16, 44), (.22, 56), (.36, 26), (.55, 6)); lean = f((0, 5), (.08, 3), (.16, 17), (.24, 21), (.40, 13), (.55, 9))
    q = Pose(K(t, (0, (0, 0, -.05)), (.07, (-.02, .05, -.10)), (.16, (.03, -.15, -.125)), (.24, (.03, -.18, -.12)), (.40, (0, -.06, -.08)), (.55, (0, 0, -.055))), E(lean * .4, f((0, 0), (.08, -3), (.16, 5), (.4, 0)), yaw))
    q.aim(spine=E(lean * .8, 0, yaw * .5 + tw * .5), chest=E(lean, f((0, 0), (.08, -5), (.16, 8), (.24, 9), (.45, 0)), tw), neck=E(lean * .8, 0, tw * .35), head=E(f((0, 0), (.16, 8), (.3, 6), (.55, 0)), 0, 0))
    q.foot('L', K(t, (0, (.11, -.01, .09)), (.06, (.11, -.16, .17)), (.13, (.11, -.42, .095)), (.18, (.11, -.29, .09)), (.24, (.11, -.13, .09)), (.30, (.11, .03, .115)), (.35, (.11, .14, .16)), (.44, (.10, .02, .21)), (.55, (.09, -.24, .09))), f((0, -8), (.05, -10), (.13, 8), (.17, 0), (.24, 0), (.34, -28), (.44, -22), (.55, 3)), 8, 0, f((0, 0), (.24, 0), (.34, 28), (.43, 0)))
    q.foot('R', K(t, (0, (-.12, .05, .09)), (.05, (-.12, .06, .10)), (.10, (-.12, .17, .14)), (.17, (-.12, .34, .18)), (.21, (-.12, .39, .21)), (.27, (-.12, .14, .23)), (.34, (-.12, -.22, .095)), (.39, (-.12, -.09, .09)), (.46, (-.12, .09, .10)), (.55, (-.12, .32, .15))), f((0, 0), (.04, -5), (.16, -48), (.21, -46), (.28, -26), (.34, 4), (.38, 0), (.45, -4), (.55, -32)), f((0, 14), (.16, -16), (.34, 8)), 0, f((0, 0), (.04, 5), (.16, 48), (.27, 4), (.38, 0), (.45, 4), (.55, 32)))
    q.hand('R', K(t, (0, (-.27, -.14, 1.05)), (.07, (-.33, .02, 1.36)), (.11, (-.24, -.32, 1.47)), (.16, (-.03, -.78, 1.585)), (.205, (.06, -.83, 1.565)), (.33, (-.16, -.48, 1.34)), (.55, (-.27, -.24, 1.08))), K(t, (0, (.6, .6, -.6)), (.08, (.9, .5, -.1)), (.16, (.9, .3, -.5)), (.3, (.7, .6, -.7)), (.55, (.5, .8, -.6))), sup=f((0, 0), (.09, 15), (.16, -78), (.23, -78), (.42, -10), (.55, 0)))      # kepalan berputar telungkup saat mengenai
    q.hand('L', K(t, (0, (.27, -.16, 1.05)), (.08, (.13, -.40, 1.44)), (.16, (.17, -.36, 1.45)), (.28, (.15, -.40, 1.40)), (.55, (.25, -.30, 1.12))), (.7, .5, -.8)); return q
def trip(t):          # kaki disapu: terjerembap ke depan, tangan menahan, meluncur, berguling ke samping, bangkit lewat satu lutut
    f = lambda *k: spline(k)(t); roll = R('Z', f((0, 0), (.46, 0), (.62, 22), (.80, 62), (.98, 14), (1.14, 0)))
    q = Pose(K(t, (0, (0, 0, .90)), (.09, (0, -.10, .87)), (.22, (0, -.22, .66)), (.36, (0, -.28, .27)), (.44, (0, -.28, .165)), (.52, (0, -.27, .185)), (.62, (0, -.25, .15)), (.78, (.03, -.16, .23)), (.90, (.04, -.08, .41)), (1.0, (.03, -.04, .49)), (1.16, (.02, -.06, .66)), (1.40, (0, -.02, .905))) - HEAD['hips'], E(f((0, 8), (.10, 22), (.22, 50), (.36, 82), (.46, 94), (.62, 90), (.80, 70), (.98, 52), (1.16, 28), (1.40, 5))) @ roll)
    q.aim(spine=E(f((0, 6), (.10, 24), (.22, 48), (.36, 74), (.46, 86), (.62, 84), (.80, 64), (.98, 56), (1.16, 34), (1.40, 6))) @ roll, chest=E(f((0, 2), (.10, 26), (.22, 46), (.36, 66), (.46, 80), (.62, 78), (.80, 58), (.98, 58), (1.16, 38), (1.40, 6))) @ roll,
          neck=E(f((0, -8), (.12, 10), (.36, 46), (.46, 66), (.62, 64), (.80, 46), (.98, 44), (1.16, 28), (1.40, 6))) @ roll, head=E(f((0, -14), (.12, -6), (.30, 18), (.46, 52), (.56, 40), (.66, 56), (.80, 40), (.98, 26), (1.16, 12), (1.40, 0)), 0, f((0, 0), (.46, 0), (.7, 18), (1, 0))))
    lie = f((0, 0), (.08, .6), (.2, 1), (.84, 1), (.98, 0))
    q.foot('L', K(t, (0, (.11, .04, .11)), (.08, (.13, .26, .22)), (.22, (.14, .46, .50)), (.36, (.12, .34, .56)), (.46, (.12, .36, .50)), (.58, (.12, .50, .17)), (.68, (.13, .50, .12)), (.82, (.15, .38, .15)), (.98, (.12, .42, .175)), (1.16, (.12, .40, .175)), (1.28, (.12, .24, .20)), (1.40, (.12, .04, .09))), f((0, -20), (.98, -62), (1.16, -58), (1.40, 0)), 8, 0, f((0, 0), (.9, 0), (1, 52), (1.16, 50), (1.32, 0)), lie)
    w = ss(.60, .78, t); knee = (1 - w) * (q.G['hips'] @ R('Z', -8) @ FWD) + w * K(t, (.6, (-.9, .1, -.4)), (.72, (-.95, -.05, -.3)), (.84, (-1, -.4, .1)), (.94, (-.6, -.9, .35)), (1.06, (-.25, -1, .4)), (1.4, (-.05, -1, 0)))      # lutut kanan menyapu lewat luar, tidak menyeberangi kaki kiri
    q.foot('R', K(t, (0, (-.11, .0, .09)), (.10, (-.12, .18, .16)), (.22, (-.14, .42, .34)), (.36, (-.13, .46, .40)), (.46, (-.13, .47, .34)), (.60, (-.13, .54, .12)), (.74, (-.14, .44, .12)), (.88, (-.29, .12, .15)), (1.0, (-.14, -.26, .10)), (1.05, (-.13, -.28, .09)), (1.40, (-.13, -.24, .09))), f((0, -10), (.8, -30), (.98, 0)), 8, knee, 0, lie)
    q.hand('L', K(t, (0, (.32, -.10, 1.0)), (.10, (.42, -.46, 1.20)), (.22, (.32, -.84, .62)), (.32, (.30, -1.02, .10)), (.44, (.36, -.88, .036)), (.62, (.40, -.80, .036)), (.80, (.42, -.52, .036)), (.98, (.30, -.50, .036)), (1.10, (.26, -.40, .22)), (1.26, (.27, -.24, .70)), (1.40, (.28, -.10, .93))), (.9, .5, .4), (.15, -1, .15), f((0, 0), (.14, 0), (.30, 1), (1.0, 1), (1.18, 0)))
    q.hand('R', K(t, (0, (-.32, -.06, .98)), (.10, (-.46, -.40, 1.12)), (.22, (-.36, -.80, .60)), (.34, (-.30, -1.00, .09)), (.46, (-.34, -.86, .036)), (.62, (-.34, -.80, .06)), (.80, (-.22, -.66, .09)), (.98, (-.26, -.52, .036)), (1.08, (-.24, -.44, .28)), (1.18, (-.19, -.36, .56)), (1.30, (-.24, -.24, .74)), (1.40, (-.28, -.08, .93))), (.9, .5, .4), (.15, -1, .15), f((0, 0), (.14, 0), (.32, 1), (1.0, 1), (1.14, 0))); return q
def fall(t):          # dipukul di wajah: kepala tersentak, terhuyung selangkah, jatuh terduduk lalu telentang, pening sambil memegang rahang, bangkit
    f = lambda *k: spline(k)(t); shake = math.sin(17 * (t - 1.22)) * f((0, 0), (1.2, 0), (1.32, 1), (1.62, .8), (1.8, 0))
    q = Pose(K(t, (0, (0, 0, .915)), (.10, (0, .02, .90)), (.27, (-.02, .15, .82)), (.42, (-.02, .24, .48)), (.52, (0, .27, .16)), (.60, (0, .27, .19)), (.70, (0, .26, .145)), (1.14, (0, .25, .145)), (1.34, (0, .22, .15)), (1.54, (0, .12, .21)), (1.70, (0, .0, .48)), (1.84, (0, -.02, .74)), (2.0, (0, -.02, .91))) - HEAD['hips'],
             E(f((0, 0), (.08, 6), (.27, -10), (.42, -26), (.53, -44), (.66, -78), (.74, -86), (1.14, -84), (1.34, -34), (1.54, -14), (1.70, 24), (1.84, 26), (2.0, 4)), f((0, 0), (.27, -6), (.5, 2), (.7, 0)), f((0, 0), (.08, 10), (.3, -8), (.6, 0))))
    q.aim(spine=E(f((0, 0), (.07, -10), (.27, -12), (.42, -16), (.53, -30), (.68, -80), (.74, -88), (1.14, -84), (1.34, -20), (1.54, 6), (1.70, 38), (1.84, 34), (2.0, 5)), 0, f((0, 0), (.08, 14), (.4, 0))),
          chest=E(f((0, 0), (.07, -26), (.20, -22), (.40, -8), (.53, -18), (.68, -80), (.75, -92), (1.12, -86), (1.34, -8), (1.54, 18), (1.70, 44), (1.84, 36), (2.0, 5)), 0, f((0, 0), (.07, 20), (.24, -10), (.45, 0))),
          neck=E(f((0, 0), (.06, -40), (.18, -30), (.40, 6), (.54, -8), (.70, -76), (.76, -94), (1.10, -86), (1.34, 4), (1.70, 36), (2.0, 4)), 0, 0), head=E(f((0, 0), (.05, -56), (.16, -46), (.34, 2), (.46, 12), (.58, -10), (.70, -72), (.76, -98), (.84, -90), (1.08, -84), (1.32, 6), (1.60, 12), (1.80, 14), (2.0, 0)), 0, f((0, 0), (.05, 26), (.2, 8), (.4, 0)) + 26 * shake))
    q.foot('L', K(t, (0, (.12, -.01, .09)), (.30, (.12, -.02, .09)), (.42, (.13, -.22, .12)), (.56, (.14, -.44, .36)), (.68, (.15, -.40, .74)), (.80, (.15, -.52, .44)), (.92, (.15, -.60, .10)), (1.16, (.15, -.58, .09)), (1.34, (.15, -.50, .09)), (1.52, (.14, -.24, .10)), (1.60, (.14, -.20, .09)), (2.0, (.13, -.12, .09))), f((0, 0), (.30, 10), (.56, 20), (.70, 10), (.92, 14), (1.2, 6), (1.5, 0)), 10, 6)
    q.foot('R', K(t, (0, (-.12, .01, .09)), (.08, (-.12, .03, .10)), (.17, (-.14, .26, .17)), (.26, (-.15, .42, .10)), (.32, (-.15, .42, .09)), (.44, (-.16, .06, .15)), (.58, (-.16, -.36, .26)), (.71, (-.16, -.48, .62)), (.84, (-.16, -.54, .36)), (.96, (-.16, -.48, .10)), (1.16, (-.16, -.44, .09)), (1.38, (-.15, -.36, .09)), (1.52, (-.14, -.20, .11)), (1.60, (-.14, -.17, .09)), (1.78, (-.14, -.17, .09)), (1.90, (-.13, -.04, .15)), (2.0, (-.13, .05, .09))), f((0, 0), (.17, -20), (.28, -12), (.46, -6), (.58, 16), (.72, 6), (.96, 10), (1.2, 4), (1.5, 0)), 12, 8)
    q.hand('L', K(t, (0, (.28, -.10, .95)), (.09, (.52, -.36, 1.40)), (.22, (.66, -.02, 1.62)), (.34, (.62, .26, 1.24)), (.46, (.46, .56, .50)), (.54, (.42, .64, .10)), (.66, (.56, .62, .038)), (.80, (.70, .66, .038)), (1.12, (.66, .62, .038)), (1.32, (.36, .52, .038)), (1.52, (.32, .38, .038)), (1.66, (.30, .18, .30)), (1.80, (.21, -.20, .56)), (1.90, (.25, -.16, .74)), (2.0, (.28, -.10, .93))), K(t, (0, (.6, .6, -.4)), (.5, (.6, .8, .2)), (1.5, (.6, .8, .2)), (2.0, (.6, .7, -.4))), (.6, .8, 0), f((0, 0), (.36, 0), (.54, 1), (1.5, 1), (1.7, 0)))
    jaw = q.joint('head') + q.rot('head') @ np.array((-.055, -.13, .0)); g = f((0, 0), (.78, 0), (1.04, 1), (1.62, 1), (1.92, 0)); at = K(t, (0, (-.28, -.10, .95)), (.09, (-.48, -.40, 1.30)), (.20, (-.68, -.12, 1.52)), (.32, (-.66, .16, 1.42)), (.46, (-.50, .52, .60)), (.55, (-.42, .62, .10)), (.68, (-.58, .60, .038)), (.80, (-.62, .62, .038)), (1.76, (-.26, -.44, .58)), (1.88, (-.29, -.30, .70)), (2.0, (-.28, -.10, .93)))
    arc = 4 * g * (1 - g) * np.array((-.12, -.08, .20)) if t < 1.2 else 0      # melengkung menjauhi bahu; jalur lurus lewat terlalu dekat dan siku tersentak
    q.hand('R', at * (1 - g) + jaw * g + arc, K(t, (0, (.6, .6, -.4)), (.5, (.6, .8, .2)), (.68, (.2, .2, 1)), (.95, (.4, -.9, .5)), (1.3, (.8, -.5, -.6)), (1.6, (.9, .1, -.2)), (1.8, (.9, .6, 0)), (2.0, (.6, .7, -.4))), (.6, .8, 0) if t < .84 else (-.6, .3, .8), f((0, 0), (.36, 0), (.54, 1), (.72, 1), (.84, 0), (1.02, 1), (1.6, 1), (1.8, 0)), (0, 0, -1) if t < .84 else (-1, .35, .2)); return q
def block(t):         # hanya badan atas: kedua lengan melindungi wajah
    g = K(t, (0, 0), (.09, 1), (.28, 1), (.45, 0)); jolt = K(t, (0, 0), (.07, 0), (.12, 1), (.26, 0)); q = Pose((0, 0, -.03)); q.torso((-4 * g - 4 * jolt, 0, 0), (4 * g - 8 * jolt, 0, 0), (8 * g, 0, 0), (12 * g - 6 * jolt, 0, 0))
    q.foot('L', (.12, 0, .09)); q.foot('R', (-.12, 0, .09))
    for d, x in (('L', .085), ('R', .06)): k = 1 if d == 'L' else -1; at = np.array((.28 * k, -.14, 1.02)) * (1 - g) + np.array((x * k, -.27 + .05 * jolt - (d == 'L') * .06, 1.60)) * g; q.hand(d, at, (.7, .5 - .9 * g, -.8))
    return q
def throw(t):         # lemparan ke dalam dengan dua tangan; bola lepas 0,55 s, kedua kaki tetap di tanah
    f = lambda *k: spline(k)(t); bow = f((0, 4), (.20, 2), (.42, -17), (.55, 8), (.68, 25), (1.1, 4))
    q = Pose((0, f((0, .03), (.40, .09), (.60, -.05), (1.1, 0)), f((0, -.05), (.34, -.09), (.54, -.035), (.70, -.075), (1.1, -.03))), E(bow * .35)); q.torso((bow * .5, 0, 0), (bow * .55, 0, 0), (-bow * .3 + 4, 0, 0), (-bow * .5 + f((0, 8), (.4, 4), (1.1, 0)), 0, 0))
    q.foot('L', (.12, -.17, .09), 0, 8); heel = f((0, -14), (.40, -6), (.58, -40), (1.1, -10)); q.foot('R', (-.12, .24 - .127 + .127 * math.cos(math.radians(heel)), .09 - .127 * math.sin(math.radians(heel)) * .97), heel, 10, 0, -heel)
    g = f((0, 1), (.55, 1), (.72, 0))
    for d in 'LR': q.hand(d, K(t, (0, (.125, -.36, 1.22)), (.22, (.125, -.24, 1.76)), (.42, (.120, .17, 1.79)), (.55, (.120, -.30, 1.92)), (.68, (.150, -.56, 1.52)), (1.1, (.29, -.10, .98))) * ((1 if d == 'L' else -1), 1, 1), K(t, (0, (.7, .6, -.6)), (.3, (.9, -.3, -.2)), (.55, (.9, -.2, -.3)), (.75, (.7, .6, -.4)), (1.1, (.4, .9, -.3))), K(t, (0, (-.1, -.75, .6)), (.22, (-.1, .1, 1)), (.42, (-.1, .75, .6)), (.55, (-.1, -.2, 1)), (.7, (-.1, -1, -.2)), (1.1, (0, -.4, -1))), g, (-1, 0, .12))
    return q
def header(t):        # melompat kecil lalu menyundul; kontak 0,28 s
    f = lambda *k: spline(k)(t); up = .27 * max(0, 1 - ((t - .285) / .165) ** 2); bow = f((0, 10), (.12, 6), (.22, -20), (.285, 14), (.36, 28), (.7, 8))
    q = Pose((0, f((0, 0), (.22, .05), (.32, -.05), (.7, 0)), up + f((0, -.06), (.07, -.13), (.125, .01), (.44, .0), (.53, -.13), (.7, -.045))), E(bow * .3)); q.torso((bow * .5, 0, 0), (bow * .55, 0, f((0, 0), (.2, 10), (.32, -6), (.7, 0))), (f((0, 0), (.22, -14), (.285, 14), (.4, 16), (.7, 2)), 0, 0), (f((0, -8), (.22, -10), (.285, 18), (.4, 10), (.7, 0)), 0, 0))
    air = f((0, 0), (.10, 0), (.24, 1), (.34, .8), (.45, 0)); point = f((0, 0), (.06, -4), (.13, -46), (.26, -36), (.42, -14), (.48, 0))
    for d, a, b in (('L', .02, .20), ('R', -.03, .26)): q.foot(d, ((.13 if d == 'L' else -.13), a + b * air, .09 + up * (1 + .55 * air) + .05 * abs(math.sin(math.radians(point))) * 1.6), point, 9, 6, max(0, -point) * .6 * (1 - air), .5 * air)
    q.arm('L', f((0, -20), (.13, 30), (.22, 62), (.34, 6), (.7, 4)), f((0, 22), (.2, 62), (.36, 40), (.7, 14)), f((0, 60), (.2, 84), (.34, 70), (.7, 34)), 0, 6, 6, -20); q.arm('R', f((0, -20), (.13, 24), (.22, 52), (.34, -4), (.7, 0)), f((0, 22), (.2, 68), (.36, 46), (.7, 14)), f((0, 60), (.2, 78), (.34, 74), (.7, 34)), 0, 6, 6, -20); return q
def catch(t):         # kiper menyambut bola lalu mendekapnya di dada
    f = lambda *k: spline(k)(t); q = Pose((0, f((0, .05), (.16, -.02), (.38, .04), (.8, .02)), f((0, -.17), (.16, -.12), (.36, -.15), (.8, -.07))), R('X', f((0, 14), (.16, 10), (.38, 16), (.8, 6)))); hug = f((0, 0), (.18, 0), (.40, 1))
    q.torso((f((0, 12), (.16, 6), (.40, 16), (.8, 8)), 0, 0), (f((0, 9), (.16, 2), (.40, 16), (.8, 8)), 0, 0), (-6 + 8 * hug, 0, 0), (-12 + 16 * hug, 0, 0)); q.foot('L', (.24, -.05, .09), -2, 16); q.foot('R', (-.24, .0, .09), -2, 16)
    for d in 'LR': k = 1 if d == 'L' else -1; q.hand(d, K(t, (0, (.30, -.42, 1.02)), (.16, (.125, -.60, 1.24)), (.40, (.150 + .02 * k, -.335, 1.13 + .06 * k)), (.8, (.150 + .02 * k, -.30, 1.18 + .06 * k))) * (k, 1, 1), (.8, .5, -.6), K(t, (0, (0, -.6, .8)), (.16, (-.1, -.35, 1)), (.40, (-.95, -.75, .15)), (.8, (-.95, -.75, .15))), 1, K(t, (0, (-.3, -1, 0)), (.16, (-1, -.35, 0)), (.40, (-.6, .8, 0)), (.8, (-.6, .8, 0))))
    return q
def hop(t):           # melompati kaki yang meluncur: tolakan kaki kiri, lutut kanan memimpin, mendarat di kaki kanan
    f = lambda *k: spline(k)(t); lean = f((0, 10), (.10, 14), (.24, 30), (.36, 22), (.5, 11))
    q = Pose(K(t, (0, (0, 0, -.09)), (.07, (0, -.02, -.02)), (.24, (0, 0, .26)), (.40, (0, 0, .04)), (.5, (0, 0, -.06))), E(lean * .4, f((0, 0), (.2, 8), (.5, -3)), f((0, 8), (.22, 14), (.5, -6))))
    q.aim(spine=E(lean * .8, 0, 0), chest=E(lean, 0, f((0, -10), (.22, -20), (.5, 12))), neck=E(lean * .6, 0, 0), head=E(f((0, 4), (.18, 20), (.34, 14), (.5, 0)), 0, 0))
    q.foot('L', K(t, (0, (.05, .12, .09)), (.06, (.06, .40, .16)), (.13, (.10, .44, .42)), (.24, (.26, .16, .72)), (.34, (.18, .02, .70)), (.42, (.09, .10, .60)), (.5, (.05, .22, .52))), -40, f((0, 4), (.24, 40), (.42, 6)), f((0, 0), (.24, 30), (.42, 0)), 0, f((0, 0), (.07, .2), (.14, 1)))
    q.foot('R', K(t, (0, (-.06, .20, .44)), (.10, (-.08, -.20, .52)), (.22, (-.10, -.46, .70)), (.30, (-.10, -.54, .66)), (.40, (-.06, -.48, .30)), (.5, (-.04, -.28, .10))), f((0, -40), (.12, -8), (.26, 18), (.5, 6)), 4)
    q.arm('L', f((0, 30), (.2, 78), (.36, 40), (.5, 20)), f((0, 14), (.2, 52), (.36, 48), (.5, 14)), f((0, 84), (.2, 46), (.5, 88)), 0, 6, 6); q.arm('R', f((0, -40), (.2, 24), (.36, 10), (.5, -30)), f((0, 14), (.2, 78), (.36, 62), (.5, 14)), f((0, 84), (.2, 44), (.5, 84)), 0, 6, 6); return q
def celebrate(t):     # lompat meninju langit, dua hentakan kepalan, lompat berputar, lalu berteriak dengan tangan terbuka
    f = lambda *k: spline(k)(t); jump = lambda a, b, h: h * max(0, 1 - ((t - (a + b) / 2) / ((b - a) / 2)) ** 2); j1, j2 = jump(.26, .74, .46), jump(1.84, 2.32, .42); air = min(1, (j1 + j2) / .2); spin = f((0, 0), (1.70, 0), (1.80, -14), (2.34, 372), (2.46, 360), (3.2, 360))
    dip = f((0, .05), (.18, .20), (.27, .02), (.72, .02), (.84, .18), (.98, .07), (1.10, .15), (1.20, .07), (1.32, .07), (1.42, .15), (1.54, .07), (1.74, .20), (1.85, .02), (2.30, .02), (2.42, .16), (2.60, .03), (2.75, .06), (2.9, .03), (3.05, .06), (3.2, .05))
    back = f((0, 0), (.18, 16), (.45, -14), (.72, -4), (.84, 14), (1.0, -4), (1.10, 16), (1.24, -4), (1.42, 18), (1.56, 0), (1.74, 14), (2.08, -8), (2.42, 10), (2.64, -16), (3.0, -15), (3.2, 0))
    q = Pose((0, 0, j1 + j2 - dip), E(back * .35, 0, f((0, 0), (.18, 14), (.45, -8), (.84, 0)))); q.torso((back * .35, 0, 0), (back * .35, 0, f((0, 0), (.18, 14), (.45, -10), (.84, 0), (1.10, 12), (1.42, 12), (1.6, 0))), (back * .2, 0, 0), (back * .5 - 6 * air, f((0, 0), (2.6, 0), (2.72, 7), (2.86, -7), (3.0, 6), (3.2, 0)), 0))
    for d in 'LR': k = 1 if d == 'L' else -1; tuck = (.34 if (d == 'R') == (t < 1) else .16) * air; q.foot(d, (.14 * k, .02 - .04 * k + tuck * .8, .09 + (j1 + j2) * .9 + tuck * .75), -45 * air, 9)
    pump = max(f((0, 0), (.98, 0), (1.10, 1), (1.22, 0)), f((0, 0), (1.30, 0), (1.42, 1), (1.54, 0))); wide = f((0, 0), (1.72, 0), (1.95, 1), (3.0, 1), (3.2, 0)); up = f((0, 0), (.18, -.2), (.36, 1), (.66, 1), (.86, .1), (3.2, 0))
    fist = f((0, 0), (.9, 0), (1.0, 1), (1.56, 1), (1.72, 0)); roar = f((0, 0), (2.4, 0), (2.62, 1), (3.0, 1), (3.2, 0))
    q.arm('R', 8 + 156 * up + fist * (24 - 60 * pump) + wide * 14, 14 + 6 * up + 16 * fist + 74 * wide + 14 * roar, 34 - 14 * up + fist * (72 - 10 * pump) - 14 * wide, 14 * fist, 16 * up + 6 * wide + 5 * roar, 6)
    q.arm('L', 8 + 40 * up + fist * (24 - 60 * pump) + wide * 14, 16 + 44 * max(0, up) + 16 * fist + 74 * wide + 14 * roar, 34 + 44 * max(0, up) + fist * (72 - 10 * pump) - 14 * wide, 14 * fist, 6 * wide + 5 * roar, 6)
    G = R('Z', spin); q.G = {b: G @ m for b, m in q.G.items()}; q.X = {'hips': G @ q.X['hips']}; return q
def dejected(p):
    b = S(2 * p); q = Pose((.02 * S(p), .02, -.035), R('X', 3) @ R('Y', 1.5 * S(p))); q.torso((12, 0, 0), (13 - b, 0, 2 * S(p)), (13, 0, 0), (17 + b, 0, 13 * S(2 * p, .1))); q.foot('L', (.13, -.03, .09), 0, 12); q.foot('R', (-.14, .05, .09), 0, 16)
    q.arm('L', 34, 40, 96, 42, -3, 20); q.arm('R', 34, 40, 96, 42, -3, 20); return q
# lama klip (detik) dan geraknya; tackle, punch, trip, fall mengikuti TUNE di game.js
# ---- jurus ----
LIN = lambda t, t0, a, b, T: a + (b - a) * ss(t0, t0 + T, t)
def stance(q, t, L, Rr, yawL=8, yawR=14, pL=0, pR=0, tL=0, tR=0): q.foot('L', L, pL, yawL, 0, tL); q.foot('R', Rr, pR, yawR, 0, tR); return q
GUARD = dict(L=((.14, -.36, 1.43), (.7, .5, -.8)), R=((-.13, -.27, 1.40), (.7, .5, -.8)))      # kepalan di depan dagu, siku turun
def jab(t):           # pukulan lurus tangan kiri yang cepat; kontak 0,11 s, langsung ditarik lagi
    f = lambda *k: spline(k)(t); yaw = f((0, 0), (.05, 8), (.11, -20), (.17, -22), (.38, 0)); tw = f((0, 0), (.05, 14), (.11, -30), (.17, -32), (.38, 0)); lean = f((0, 6), (.05, 4), (.12, 13), (.2, 12), (.38, 6))
    q = Pose(K(t, (0, (0, 0, -.06)), (.05, (0, .03, -.085)), (.12, (.01, -.13, -.10)), (.22, (.01, -.10, -.09)), (.38, (0, 0, -.06))), E(lean * .4, 0, yaw)); q.aim(spine=E(lean * .8, 0, yaw * .5 + tw * .5), chest=E(lean, f((0, 0), (.11, -5), (.38, 0)), tw), neck=E(lean * .8, 0, tw * .3), head=E(4, 0, 0))
    stance(q, t, K(t, (0, (.12, -.06, .09)), (.05, (.12, -.16, .13)), (.12, (.12, -.33, .09)), (.24, (.12, -.24, .09)), (.38, (.12, -.06, .10))), K(t, (0, (-.13, .10, .09)), (.12, (-.13, .16, .11)), (.24, (-.13, .10, .10)), (.38, (-.13, .10, .09))), pL=f((0, 0), (.09, 6), (.13, 0)), pR=f((0, 0), (.12, -24), (.26, -8), (.38, 0)), tR=f((0, 0), (.12, 24), (.26, 8), (.38, 0)))
    q.hand('L', K(t, (0, (.20, -.26, 1.28)), (.05, (.17, -.26, 1.42)), (.11, (.02, -.86, 1.585)), (.145, (.0, -.87, 1.58)), (.23, (.13, -.46, 1.46)), (.38, (.20, -.26, 1.28))), K(t, (0, (.6, .6, -.7)), (.11, (.8, .2, -.6)), (.38, (.6, .6, -.7))), sup=f((0, 0), (.11, -72), (.15, -72), (.3, 0))); q.hand('R', K(t, (0, (-.18, -.24, 1.28)), (.08, GUARD['R'][0]), (.24, GUARD['R'][0]), (.38, (-.18, -.24, 1.28))), GUARD['R'][1]); return q
def hook(t):          # ayunan kiri dari samping, siku setinggi bahu, tenaga dari putaran pinggul; kontak 0,17 s
    f = lambda *k: spline(k)(t); yaw = f((0, 0), (.09, 30), (.17, -26), (.25, -44), (.38, -18), (.52, 0)); tw = f((0, 0), (.09, 48), (.17, -30), (.25, -66), (.38, -26), (.52, 0)); lean = f((0, 7), (.09, 11), (.17, 12), (.26, 15), (.52, 7))
    q = Pose(K(t, (0, (0, 0, -.06)), (.09, (.05, -.02, -.13)), (.17, (.02, -.10, -.10)), (.28, (-.03, -.11, -.10)), (.52, (0, 0, -.06))), E(lean * .4, f((0, 0), (.09, 6), (.2, -5), (.52, 0)), yaw)); q.aim(spine=E(lean * .8, 0, (yaw + tw) * .5), chest=E(lean, f((0, 0), (.09, 9), (.17, -4), (.26, -10), (.52, 0)), tw), neck=E(lean * .8, 0, tw * .3), head=E(5, 0, f((0, 0), (.25, -8), (.52, 0))))
    stance(q, t, K(t, (0, (.13, -.12, .09)), (.09, (.13, -.12, .09)), (.18, (.13, -.13, .115)), (.36, (.13, -.12, .10)), (.52, (.13, -.10, .09))), K(t, (0, (-.13, .10, .09)), (.09, (-.14, .11, .09)), (.18, (-.15, .06, .09)), (.52, (-.13, .10, .09))), yawL=f((0, 8), (.09, 12), (.20, -44), (.34, -38), (.52, 8)), pL=f((0, 0), (.09, 0), (.18, -30), (.34, -16), (.5, 0)), tL=f((0, 0), (.09, 0), (.18, 30), (.34, 16), (.5, 0)))
    q.hand('L', K(t, (0, (.20, -.26, 1.28)), (.09, (.52, -.10, 1.46)), (.13, (.46, -.44, 1.56)), (.17, (.08, -.60, 1.60)), (.22, (-.20, -.50, 1.58)), (.32, (-.12, -.36, 1.44)), (.52, (.20, -.26, 1.28))), K(t, (0, (.6, .6, -.7)), (.09, (.7, .8, .0)), (.17, (1, .2, .1)), (.24, (1, -.2, .0)), (.52, (.6, .6, -.7))), sup=f((0, 0), (.17, -60), (.24, -60), (.45, 0))); q.hand('R', K(t, (0, (-.18, -.24, 1.28)), (.08, GUARD['R'][0]), (.36, GUARD['R'][0]), (.52, (-.18, -.24, 1.28))), GUARD['R'][1]); return q
def upper(t):         # merendah, lalu lutut dan pinggul melontarkan kepalan kanan ke dagu; kontak 0,2 s, ikut terangkat sampai berjinjit
    f = lambda *k: spline(k)(t); yaw = f((0, 0), (.11, -34), (.20, 24), (.30, 40), (.46, 14), (.66, 0)); tw = f((0, 0), (.11, -46), (.20, 30), (.30, 56), (.46, 18), (.66, 0)); lean = f((0, 7), (.11, 24), (.20, 4), (.29, -9), (.44, 2), (.66, 7))
    q = Pose(K(t, (0, (0, 0, -.06)), (.11, (-.05, -.02, -.24)), (.20, (.0, -.13, -.05)), (.28, (.02, -.16, .035)), (.40, (.01, -.12, -.03)), (.50, (0, -.06, -.09)), (.66, (0, 0, -.06))), E(lean * .4, f((0, 0), (.11, -7), (.24, 5), (.66, 0)), yaw)); q.aim(spine=E(lean * .8, 0, (yaw + tw) * .5), chest=E(lean, f((0, 0), (.11, -12), (.22, 9), (.66, 0)), tw), neck=E(lean * .7, 0, tw * .3), head=E(f((0, 4), (.11, -4), (.29, -6), (.66, 2)), 0, 0))
    stance(q, t, K(t, (0, (.13, -.12, .09)), (.20, (.13, -.12, .09)), (.28, (.13, -.13, .115)), (.42, (.13, -.12, .09)), (.66, (.13, -.08, .09))), K(t, (0, (-.13, .12, .09)), (.11, (-.13, .13, .10)), (.20, (-.13, .06, .13)), (.28, (-.12, -.02, .17)), (.42, (-.13, .04, .10)), (.66, (-.13, .10, .09))), pL=f((0, 0), (.2, 0), (.28, -26), (.42, 0)), tL=f((0, 0), (.2, 0), (.28, 26), (.42, 0)), pR=f((0, 0), (.11, -10), (.20, -44), (.28, -52), (.44, -6), (.66, 0)), tR=f((0, 0), (.11, 10), (.20, 44), (.28, 40), (.44, 6), (.66, 0)))
    q.hand('R', K(t, (0, (-.18, -.24, 1.28)), (.06, (-.28, -.12, 1.16)), (.11, (-.28, -.12, .92)), (.155, (-.18, -.42, 1.10)), (.20, (-.03, -.60, 1.56)), (.255, (.05, -.44, 1.90)), (.32, (.06, -.34, 1.92)), (.46, (-.10, -.32, 1.50)), (.66, (-.18, -.24, 1.28))), K(t, (0, (.6, .6, -.7)), (.11, (.4, 1, .1)), (.20, (.35, .3, -1)), (.28, (.4, -.4, -1)), (.66, (.6, .6, -.7))), sup=f((0, 0), (.10, 40), (.28, 66), (.5, 0))); q.hand('L', K(t, (0, (.20, -.26, 1.28)), (.10, GUARD['L'][0]), (.22, (.18, -.28, 1.36)), (.66, (.20, -.26, 1.28))), GUARD['L'][1]); return q
def flykick(t):       # lepas landas dari kaki kiri, lutut kiri dilipat, tumit kanan menghunjam ke depan 0,18-0,56 s; mendarat 0,62 s, terhuyung lalu tegak
    f = lambda *k: spline(k)(t); lean = f((0, 14), (.08, 8), (.20, -24), (.40, -36), (.54, -20), (.66, 16), (.80, 24), (1.1, 6)); side = f((0, 0), (.20, 16), (.42, 20), (.60, 6), (.8, 0)); yaw = f((0, 0), (.08, -12), (.22, 40), (.44, 46), (.62, 12), (.8, -6), (1.1, 0))
    q = Pose(K(t, (0, (0, 0, -.05)), (.07, (0, .02, -.16)), (.18, (0, -.06, .16)), (.32, (0, -.08, .34)), (.46, (0, -.06, .26)), (.60, (0, -.02, -.08)), (.70, (0, .02, -.26)), (.84, (0, .02, -.16)), (1.1, (0, 0, -.05))), E(lean * .8, side * .5, yaw)); q.aim(spine=E(lean * .8, side * .4, yaw * .8), chest=E(lean * .6, side * .2, yaw * .5 + f((0, 0), (.1, 16), (.3, -14), (.6, 0))), neck=E(lean * .15 + 4, 0, yaw * .2), head=E(f((0, 0), (.3, 10), (.6, 4), (1.1, 0)), 0, 0))
    air = f((0, 0), (.10, 0), (.17, 1), (.50, 1), (.60, 0)); h = q.joint('hips')
    if air > .5: q.leg('R', f((.10, 60), (.18, 92), (.30, 104), (.46, 98), (.56, 40)), f((.10, 88), (.18, 22), (.26, 5), (.48, 12), (.56, 40)), f((.10, 0), (.24, 16), (.5, 10)), 4); q.leg('L', f((.10, -8), (.20, 26), (.32, 66), (.48, 52), (.56, 14)), f((.10, 26), (.20, 82), (.32, 122), (.48, 88), (.56, 24)), f((.10, -30), (.24, -22), (.5, 0)), 14)
    a = Pose(tuple(h - HEAD['hips']), q.G['hips']); a.G.update({b: q.G[b] for b in ('spine', 'chest', 'neck', 'head')})
    a.foot('L', K(t, (0, (.10, -.12, .09)), (.08, (.10, .04, .10)), (.16, (.10, .30, .20)), (.50, (.11, .06, .34)), (.62, (.13, -.10, .09)), (.86, (.13, -.08, .09)), (1.1, (.12, -.04, .09))), f((0, 0), (.08, -16), (.16, -56), (.5, -10), (.62, 0)), 10, 0, f((0, 0), (.08, 16), (.14, 40), (.4, 0)))
    a.foot('R', K(t, (0, (-.11, .20, .12)), (.08, (-.11, -.14, .42)), (.16, (-.11, -.46, .74)), (.50, (-.13, -.50, .40)), (.60, (-.15, -.38, .10)), (.66, (-.15, -.34, .09)), (.90, (-.15, -.28, .09)), (1.0, (-.13, -.12, .13)), (1.1, (-.12, .05, .09))), f((0, -30), (.08, 0), (.16, 20), (.5, 14), (.64, 0), (1.0, -10), (1.1, 0)), 10)
    if air > .5:      # peralihan halus antara kaki yang menapak dan kaki yang melayang
        w = float(ss(.5, 1, air)); [a.G.__setitem__(b, np.array(Matrix(a.rot(b).tolist()).to_quaternion().slerp(Matrix(q.rot(b).tolist()).to_quaternion(), w).to_matrix())) for d in 'LR' for b in ('thigh' + d, 'shin' + d, 'foot' + d, 'toe' + d)]; [a.X.pop(b + d, None) for d in 'LR' for b in ('thigh', 'shin', 'foot', 'toe')]
    a.arm('L', f((0, 10), (.08, -30), (.22, 66), (.44, 48), (.64, 20), (.8, 36), (1.1, 6)), f((0, 16), (.22, 74), (.44, 82), (.66, 58), (1.1, 13)), f((0, 60), (.22, 34), (.66, 30), (1.1, 26)), 0, 5); a.arm('R', f((0, -10), (.08, 40), (.22, -38), (.44, -30), (.64, 34), (.8, 20), (1.1, 6)), f((0, 16), (.22, 52), (.44, 66), (.66, 56), (1.1, 13)), f((0, 60), (.22, 46), (.66, 36), (1.1, 26)), 0, 5); return a
def stomp(t):         # lutut kanan diangkat tinggi lalu tumit menghunjam; kontak 0,34 s di depan badan, badan ikut menekan
    f = lambda *k: spline(k)(t); lean = f((0, 6), (.18, -6), (.34, 24), (.42, 27), (.74, 6)); q = Pose(K(t, (0, (0, 0, -.05)), (.18, (.05, .05, -.02)), (.34, (.03, -.08, -.12)), (.42, (.03, -.09, -.13)), (.74, (0, 0, -.05))), E(lean * .4, f((0, 0), (.18, 7), (.34, 2), (.74, 0)), f((0, 0), (.18, -10), (.34, 10), (.74, 0))))
    q.aim(spine=E(lean * .8, 0, 0), chest=E(lean, f((0, 0), (.18, 6), (.34, -4), (.74, 0)), f((0, 0), (.18, 12), (.34, -14), (.74, 0))), neck=E(lean + 8, 0, 0), head=E(f((0, 10), (.18, 22), (.4, 40), (.74, 8)), 0, 0))
    q.foot('L', (.12, .02, .09), 0, 10); q.foot('R', K(t, (0, (-.12, .05, .09)), (.09, (-.13, .04, .36)), (.19, (-.13, -.22, .74)), (.25, (-.12, -.38, .66)), (.34, (-.10, -.46, .27)), (.40, (-.10, -.46, .27)), (.54, (-.12, -.20, .38)), (.66, (-.12, .02, .15)), (.74, (-.12, .05, .09))), f((0, 0), (.09, -24), (.19, 16), (.34, 8), (.42, 6), (.60, -12), (.74, 0)), 10)
    for d, o in (('L', 1), ('R', -1)): q.arm(d, f((0, 5), (.18, 34 + 14 * o), (.34, -22 + 10 * o), (.44, -24), (.74, 5)), f((0, 13), (.18, 62), (.34, 38), (.74, 13)), f((0, 28), (.18, 62), (.34, 34), (.74, 26)), 0, 4)
    return q
def gpunch(t):        # berlutut satu kaki di samping korban, menghunjamkan tinju kanan ke bawah; kontak 0,27 s, tangan kiri mencengkeram baju
    f = lambda *k: spline(k)(t); d = f((0, 0), (.13, .85), (.27, 1), (.42, .96), (.66, 0)); tw = f((0, 0), (.14, -38), (.27, 30), (.34, 34), (.66, 0)); lean = f((0, 6), (.14, 26), (.27, 52), (.36, 54), (.66, 6))
    q = Pose((0, -.10 * d, -.05 - .40 * d), E(lean * .42, 0, tw * .3)); q.aim(spine=E(lean * .8, 0, tw * .5), chest=E(lean, f((0, 0), (.14, -8), (.27, 8), (.66, 0)), tw), neck=E(lean * .9, 0, tw * .3), head=E(lean * .8 + 6, 0, 0))
    q.foot('L', K(t, (0, (.12, -.02, .09)), (.12, (.17, -.30, .11)), (.5, (.17, -.30, .09)), (.66, (.12, -.02, .09))), 0, 16); q.foot('R', K(t, (0, (-.12, .05, .09)), (.12, (-.15, .30, .15)), (.5, (-.15, .30, .15)), (.66, (-.12, .05, .09))), f((0, 0), (.12, -52), (.5, -52), (.66, 0)), 10, 0, f((0, 0), (.12, 50), (.5, 50), (.66, 0)))
    q.hand('R', K(t, (0, (-.24, -.18, 1.12)), (.07, (-.34, .02, 1.22)), (.14, (-.33, -.02, 1.30)), (.21, (-.20, -.46, .86)), (.27, (-.03, -.60, .30)), (.32, (-.02, -.60, .30)), (.44, (-.20, -.34, .80)), (.66, (-.24, -.18, 1.08))), K(t, (0, (.6, .7, -.4)), (.14, (.7, .7, .3)), (.27, (.8, .5, .4)), (.66, (.6, .7, -.4))), sup=f((0, 0), (.27, -70), (.34, -70), (.6, 0))); q.hand('L', K(t, (0, (.25, -.18, 1.08)), (.13, (.13, -.54, .42)), (.46, (.13, -.52, .42)), (.66, (.25, -.18, 1.08))), (.9, .5, .2)); return q
# ---- kena pukul ----
def flinch(t):        # hanya badan atas: kepala tersentak, bahu naik, satu tangan menyentuh pipi
    f = lambda *k: spline(k)(t); g = f((0, 0), (.06, 1), (.20, .7), (.42, 0)); q = Pose((0, 0, -.03)); q.torso((-6 * g, 3 * g, 6 * g), (-8 * g, 4 * g, 10 * g), (-10 * g, 0, 8 * g), (f((0, 0), (.05, -24), (.16, 12), (.42, 0)), 6 * g, f((0, 0), (.05, 26), (.2, 8), (.42, 0)))); stance(q, t, (.12, 0, .09), (-.12, 0, .09))
    h = f((0, 0), (.14, 1), (.26, 1), (.42, 0)); q.hand('R', np.array((-.27, -.14, 1.03)) * (1 - h) + np.array((-.10, -.24, 1.60)) * h, (.8, .5 - .6 * h, -.7), (.6, -.2, .8), .5 * h, (.5, 1, 0)); q.arm('L', f((0, 5), (.08, 34), (.42, 5)), f((0, 13), (.08, 42), (.42, 13)), f((0, 30), (.08, 66), (.42, 30)), 0, 10 * g); return q
def stagger(t):       # terhuyung mundur tiga langkah, badan goyah, memegangi muka, lalu mendapat keseimbangan
    f = lambda *k: spline(k)(t); lean = f((0, 0), (.08, -20), (.24, -14), (.42, 16), (.62, 20), (.95, 6)); roll = f((0, 0), (.1, 7), (.32, -11), (.54, 9), (.76, -4), (.95, 0)); yaw = f((0, 0), (.08, 26), (.28, -14), (.52, 12), (.95, 0))
    q = Pose(K(t, (0, (0, 0, -.03)), (.12, (.02, .10, -.08)), (.30, (-.05, .10, -.13)), (.52, (.05, .06, -.15)), (.74, (-.02, .02, -.10)), (.95, (0, 0, -.045))), E(lean * .5, roll * .5, yaw * .5)); q.aim(spine=E(lean * .8, roll * .8, yaw * .7), chest=E(lean * 1.1, roll, yaw), neck=E(lean, roll * .6, yaw), head=E(f((0, 0), (.06, -44), (.20, -8), (.42, 34), (.66, 26), (.95, 2)), roll, f((0, 0), (.06, 38), (.24, -16), (.44, 14), (.6, -8), (.95, 0))))
    q.foot('L', K(t, (0, (.12, -.02, .09)), (.07, (.13, -.14, .10)), (.16, (.17, .06, .19)), (.26, (.19, .24, .10)), (.32, (.19, .20, .09)), (.50, (.18, -.10, .09)), (.60, (.16, .06, .17)), (.70, (.13, .12, .09)), (.95, (.12, -.02, .09))), f((0, 0), (.1, -14), (.24, -18), (.32, 0), (.54, -14), (.68, 0)), 12); q.foot('R', K(t, (0, (-.12, .03, .09)), (.20, (-.13, -.14, .09)), (.30, (-.18, -.02, .18)), (.42, (-.20, .22, .10)), (.48, (-.20, .20, .09)), (.70, (-.17, -.02, .09)), (.80, (-.13, .02, .13)), (.95, (-.12, .04, .09))), f((0, 0), (.22, -12), (.40, -20), (.48, 0), (.76, -14), (.9, 0)), 14)
    q.arm('L', f((0, 5), (.10, 58), (.26, 20), (.46, 62), (.70, 30), (.95, 6)), f((0, 13), (.10, 78), (.30, 62), (.50, 58), (.72, 30), (.95, 13)), f((0, 30), (.10, 26), (.34, 52), (.6, 44), (.95, 28)), 0, 6); face = q.joint('head') + q.rot('head') @ np.array((-.05, -.145, .02)); g = f((0, 0), (.16, 0), (.34, 1), (.66, 1), (.92, 0)); q.hand('R', K(t, (0, (-.27, -.14, 1.02)), (.10, (-.62, -.10, 1.46)), (.24, (-.56, -.16, 1.36)), (.70, (-.34, -.30, 1.30)), (.95, (-.27, -.14, 1.02))) * (1 - g) + face * g, K(t, (0, (.6, .7, -.5)), (.3, (.9, -.1, -.6)), (.66, (.9, -.1, -.7)), (.95, (.6, .7, -.5))), (.75, .1, .7), g, (.3, 1, 0)); return q
def blown(t):         # terpental oleh tendangan terbang: melipat di perut, terangkat, jatuh telentang, terguling kecil, lalu ikut bangkit seperti fall
    if t > 1.14: return fall(t)
    f = lambda *k: spline(k)(t); w = float(ss(.62, .86, t)); u = f((0, 0), (.06, 1), (.16, 1), (.30, .2), (.40, 0))
    q = Pose(K(t, (0, (0, 0, .915)), (.06, (0, .10, .93)), (.16, (0, .18, .98)), (.28, (0, .23, .72)), (.38, (0, .26, .30)), (.44, (0, .26, .15)), (.52, (0, .26, .20)), (.60, (0, .26, .145)), (1.14, (0, .25, .145))) - HEAD['hips'], E(f((0, 0), (.06, 10), (.16, -16), (.28, -52), (.40, -78), (.50, -92), (.62, -85), (1.14, -84)), f((0, 0), (.2, 8), (.5, -5), (.7, 0)), f((0, 0), (.1, 12), (.4, -8), (.7, 0))))
    q.aim(spine=E(f((0, 0), (.05, 30), (.14, 18), (.28, -36), (.40, -72), (.50, -92), (.62, -86), (1.14, -84)), 0, 0), chest=E(f((0, 0), (.05, 48), (.14, 40), (.28, -14), (.40, -56), (.48, -96), (.60, -84), (.72, -88), (1.14, -86)), 0, f((0, 0), (.1, 14), (.4, -6), (.7, 0))), neck=E(f((0, 0), (.05, 44), (.14, 52), (.28, 4), (.40, -40), (.48, -84), (.56, -72), (.68, -92), (1.14, -86)), 0, 0), head=E(f((0, 0), (.05, 30), (.14, 62), (.28, 26), (.40, -18), (.49, -96), (.57, -64), (.70, -96), (1.14, -84)), 0, f((0, 0), (.4, 0), (.56, 22), (.74, -14), (.94, 10), (1.14, 0))))
    q.foot('L', K(t, (0, (.12, -.01, .09)), (.07, (.13, -.18, .16)), (.18, (.15, -.52, .50)), (.30, (.16, -.62, .74)), (.42, (.17, -.62, .62)), (.54, (.17, -.62, .74)), (.70, (.16, -.70, .26)), (.80, (.15, -.62, .11)), (1.14, (.15, -.58, .09))), f((0, 0), (.1, -20), (.3, 16), (.6, 20), (.80, 14), (1.14, 6)), 10, 6, 0, .7 * (1 - w)); q.foot('R', K(t, (0, (-.12, .01, .09)), (.07, (-.13, -.10, .14)), (.18, (-.16, -.40, .40)), (.30, (-.17, -.58, .60)), (.42, (-.18, -.52, .80)), (.54, (-.18, -.50, .84)), (.72, (-.17, -.56, .40)), (.86, (-.16, -.48, .11)), (1.14, (-.16, -.44, .09))), f((0, 0), (.1, -20), (.3, 14), (.6, 22), (.86, 12), (1.14, 4)), 12, 8, 0, .7 * (1 - w))
    q.hand('L', K(t, (0, (.28, -.10, .95)), (.07, (.24, -.46, 1.16)), (.17, (.42, -.52, 1.26)), (.30, (.70, -.02, 1.10)), (.40, (.74, .40, .46)), (.47, (.70, .52, .06)), (.62, (.72, .62, .038)), (1.14, (.66, .62, .038))), K(t, (0, (.6, .6, -.4)), (.45, (.6, .8, .2)), (1.14, (.6, .8, .2))), (.6, .8, 0), f((0, 0), (.32, 0), (.46, 1)))
    at = fall(1.139); g = float(ss(.80, 1.08, t)); arc = 4 * g * (1 - g) * np.array((-.12, -.08, .22)); q.hand('R', K(t, (0, (-.28, -.10, .95)), (.07, (-.22, -.48, 1.12)), (.17, (-.40, -.54, 1.22)), (.30, (-.70, .0, 1.12)), (.40, (-.72, .42, .50)), (.48, (-.68, .54, .06)), (.62, (-.62, .62, .038)), (.82, (-.62, .62, .038)), (1.14, (-.62, .62, .038))) * (1 - g) + at.X['handR'] * g + arc, K(t, (0, (.6, .6, -.4)), (.45, (.6, .8, .2)), (.80, (.3, .3, 1)), (1.0, (.5, -.8, .3)), (1.14, (.62, -.72, -.05))), (.6, .8, 0) if t < .86 else (-.6, .3, .8), f((0, 0), (.32, 0), (.46, 1), (.78, 1), (.88, 0), (1.08, 1)), (0, 0, -1) if t < .86 else (-1, .35, .2)); return q
def curl(t):          # telentang lalu dihantam: badan melipat, lutut ditarik ke perut, kedua lengan melindungi muka, lalu telentang lagi dan bangkit
    if t > 1.10: return fall(t + .04)
    f = lambda *k: spline(k)(t); g = f((0, 0), (.08, 1), (.30, .92), (.62, .8), (1.10, 0)); hit = f((0, 0), (.05, 1), (.16, .2), (.3, 0)); roll = 26 * f((0, 0), (.16, 1), (.6, .8), (1.1, 0)); a = fall(1.14); q = Pose((.02 * g, .25, .145 - HEAD['hips'][2] + .03 * hit), R('Y', roll * .7) @ E(-84 + 6 * g))
    q.aim(spine=R('Y', roll) @ E(-84 + 14 * g + 8 * hit), chest=R('Y', roll) @ E(-86 + 26 * g + 12 * hit), neck=R('Y', roll) @ E(-86 + 42 * g + 10 * hit), head=R('Y', roll) @ E(-84 + 56 * g + 10 * hit, 0, 10 * math.sin(9 * t) * g))
    q.foot('L', np.array((.15, -.58, .09)) * (1 - g) + np.array((.16, -.34, .44)) * g, 6 + 6 * g, 10, 6, 0, .7 * g); q.foot('R', np.array((-.16, -.44, .09)) * (1 - g) + np.array((-.02, -.30, .34)) * g, 4, 12, 8, 0, .7 * g)
    h = q.joint('head'); r = q.rot('head')
    for d, k, base in (('L', 1, a.X['handL']), ('R', -1, a.X['handR'])): c = f((0, 0), (.10 if d == 'L' else .06, 1), (.66, 1), (1.02, 0)); up = 4 * c * (1 - c) * np.array((.08 * k, -.10, .16)); q.hand(d, base * (1 - c) + (h + r @ np.array((.07 * k, -.21, .06 if d == 'L' else -.02))) * c + up, (.8, -.7, .3), (-.5, .2, .8), .6 * c if d == 'L' else 1 - .4 * c, (0, 1, 0) if d == 'L' else (-1, .35, .2))
    return q
def curlp(t):         # telungkup lalu dihantam: punggung melengkung, tangan menutup tengkuk, meringkuk, lalu bangkit seperti trip
    if t > 1.06: return trip(min(1.4, .56 + (t - 1.06) * .84 / .90))
    f = lambda *k: spline(k)(t); g = f((0, 0), (.10, 1), (.66, .9), (1.06, 0)); hit = f((0, 0), (.05, 1), (.18, 0)); b = trip(.56); q = Pose(tuple(b.X['hips'] - HEAD['hips'] + (0, .02 * g, .035 * g)), b.G['hips'] @ E(-10 * g))
    q.aim(spine=E(8 * g - 16 * hit) @ b.G['spine'], chest=E(5 * g - 22 * hit) @ b.G['chest'], neck=E(10 * g - 20 * hit) @ b.G['neck'], head=E(16 * g - 16 * hit, 0, 8 * math.sin(10 * t) * g) @ b.G['head'])
    q.foot('L', b.X['footL'] + g * np.array((.02, -.16, .10)), -50, 8, 0, 0, 1); q.foot('R', b.X['footR'] + g * np.array((-.03, -.26, .06)), -40, 8, b.G['hips'] @ R('Z', -8) @ FWD, 0, 1); h = q.joint('head')
    for d, k in (('L', 1), ('R', -1)): c = f((0, 0), (.14 if d == 'L' else .10, 1), (.70, 1), (1.02, 0)); q.hand(d, b.X['hand' + d] * (1 - c) + (h + (.06 * k, .10, .13)) * c + 4 * c * (1 - c) * np.array((.16 * k, -.02, .08)), (.9, -.3, .5 - .3 * c), (.15 - .8 * c, -1 + .9 * c, .15), 1 - .3 * c)
    return q
# ---- menerima bola ----
def trap(t):          # sisi dalam kaki kanan menyambut lalu ditarik mundur bersama bola; kontak 0,1 s
    f = lambda *k: spline(k)(t); q = Pose(K(t, (0, (.02, 0, -.05)), (.10, (.05, .01, -.09)), (.22, (.05, .03, -.10)), (.40, (0, 0, -.045))), E(f((0, 6), (.1, 4), (.22, 12), (.4, 6)), 3, f((0, 0), (.1, -10), (.4, 0)))); q.torso((4, -2, 0), (f((0, 4), (.2, 10), (.4, 4)), -2, f((0, 0), (.1, 10), (.4, 0))), (10, 0, 0), (12, 0, 0)); q.foot('L', (.10, 0, .09), 0, 10)
    q.foot('R', K(t, (0, (-.12, .02, .09)), (.10, (-.08, -.30, .15)), (.22, (-.10, -.08, .13)), (.40, (-.12, .04, .09))), f((0, 0), (.1, 10), (.4, 0)), f((0, 14), (.09, 58), (.22, 48), (.40, 14)), 16)
    q.arm('L', f((0, 5), (.12, 24), (.4, 5)), f((0, 14), (.12, 46), (.4, 14)), 34); q.arm('R', f((0, 5), (.12, -16), (.4, 5)), f((0, 14), (.12, 40), (.4, 14)), 34); return q
def chest(t):         # dada membusung menyambut, lalu mengempis meredam bola; kontak 0,14 s
    f = lambda *k: spline(k)(t); a = f((0, 4), (.14, -26), (.26, 6), (.5, 5)); q = Pose(K(t, (0, (0, 0, -.05)), (.14, (0, -.09, -.10)), (.26, (0, .02, -.13)), (.5, (0, 0, -.05))), E(f((0, 2), (.14, 8), (.5, 2)))); q.torso((a * .4, 0, 0), (a * .7, 0, 0), (f((0, 2), (.14, 18), (.5, 6)), 0, 0), (f((0, 0), (.14, 16), (.3, 26), (.5, 6)), 0, 0)); stance(q, t, (.16, -.05, .09), (-.16, .12, .10), pR=-10, tR=10)
    for d in 'LR': q.arm(d, f((0, 5), (.14, -14), (.28, 30), (.5, 5)), f((0, 14), (.14, 62), (.28, 46), (.5, 14)), f((0, 30), (.14, 48), (.28, 56), (.5, 28)), 0, 5)
    return q
def thigh(t):         # paha kanan diangkat menyambut lalu turun bersama bola; kontak 0,14 s
    f = lambda *k: spline(k)(t); q = Pose(K(t, (0, (.02, 0, -.045)), (.14, (.06, .02, -.05)), (.28, (.05, .02, -.08)), (.46, (0, 0, -.045))), E(f((0, 2), (.14, -6), (.3, 6), (.46, 2)), 4, 0)); q.torso((2, -3, 0), (f((0, 3), (.14, 8), (.46, 3)), -3, 0), (12, 0, 0), (16, 0, 0)); q.foot('L', (.10, 0, .09), 0, 10)
    q.foot('R', K(t, (0, (-.12, .03, .09)), (.14, (-.13, -.22, .46)), (.26, (-.13, -.14, .26)), (.46, (-.12, .02, .09))), f((0, 0), (.14, -26), (.3, -8), (.46, 0)), 10)
    for d, o in (('L', 1), ('R', -1)): q.arm(d, f((0, 5), (.14, 22 * o), (.46, 5)), f((0, 14), (.14, 58), (.46, 14)), f((0, 30), (.14, 40), (.46, 28)), 0, 4)
    return q
def nyeri(p):         # kesakitan: sedikit membungkuk, tangan kanan memegangi rusuk kiri, napas berat (hanya badan atas, dicampur menurut rasa sakit)
    b = S(p); q = Pose((0, 0, -.04), E(4)); q.torso((10, -5, 4), (16 + 3 * b, -6, 8), (6, 0, -4), (8 - 2 * b, 3, -6)); stance(q, 0, (.12, 0, .09), (-.12, .04, .09)); r = q.joint('chest') + q.rot('chest') @ np.array((.10, -.17, -.02 + .008 * b)); q.hand('R', r, (.9, -.2, -.6), (.9, .2, -.1), .9, (0, 1, 0)); q.arm('L', 12 + 3 * b, 12, 40, 14, 4 + 2 * b, 12, -10); return q
ONCE = dict(jab=(.38, jab), hook=(.52, hook), upper=(.66, upper), flykick=(1.1, flykick), stomp=(.74, stomp), gpunch=(.66, gpunch), flinch=(.42, flinch), stagger=(.95, stagger), blown=(2., blown), curl=(1.96, curl), curlp=(1.96, curlp), trap=(.4, trap), chest=(.5, chest), thigh=(.46, thigh), nyeri=(2.6, lambda t: nyeri(t / 2.6)), kick=(.75, kick), strike=(.42, strike), tackle=(1.05, tackle), punch=(.55, punch), trip=(1.4, trip), fall=(2., fall), block=(.45, block), throw=(1.1, throw), header=(.7, header), catch=(.8, catch), hop=(.5, hop), celebrate=(3.2, celebrate), dejected=(4., lambda t: dejected(t / 4)))
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'gerak_jurus.py')).read())      # operan, bantingan, bertahan, kiper, wasit, jurus pamungkas

def build_rig():
    arm = bpy.data.armatures.new('Rig'); rig = bpy.data.objects.new('Rig', arm); bpy.context.collection.objects.link(rig); select(rig); bpy.ops.object.mode_set(mode='EDIT')
    for b, p, _ in BONES:
        e = arm.edit_bones.new(b); e.head = HEAD[b].tolist(); e.tail = (HEAD[b] + (0, .05, 0)).tolist(); e.roll = 0
        if p: e.parent = arm.edit_bones[p]
    bpy.ops.object.mode_set(mode='OBJECT')
    for b in rig.pose.bones: b.rotation_mode = 'QUATERNION'
    return rig
def grounded(f):
    """Tidak ada yang menembus tanah: badan terangkat, tangan yang jatuh lebih rendah ditapakkan di rumput."""
    rad = dict(hips=.13, chest=.15, head=.10, armL=.09, armR=.09, shinL=.06, shinR=.06)
    def g(t):
        q = f(t); m = min([q.low()] + [q.joint(b)[2] - r for b, r in rad.items()])
        if m < 0: q.X = {'hips': q.X['hips'] + (0, 0, -m)}
        for d, k in (('L', 1), ('R', -1)):
            h, e, a = (q.joint(b + d) for b in ('hand', 'fore', 'arm')); w = float(ss(-.03, .20, .036 - h[2]))
            if w:
                way = q.rot('fore' + d) @ (ARM * (k, 1, 1)); out = e - (h + a) / 2; m = np.array((k, 1, 1)); was = q.rot('hand' + d); q.hand(d, (h[0], h[1], max(h[2], .036)), (out / (np.linalg.norm(out) + .02) + (0, 0, .7 * w)) * m, (way * (1, 1, .1)) * m, 1)
                a, b = (Matrix(m_.tolist()).to_quaternion() for m_ in (was, q.rot('hand' + d))); q.G['hand' + d] = np.array(a.slerp(b, w).to_matrix())
        return q
    return g
def clips():      # langkah disimpan sebagai satu siklus = 1 detik (60 bingkai); lajunya diatur strides.json
    n = lambda f, T: (T, grounded(lambda t: f(t / T)))
    return dict(idle=n(idle, 4.), diamsantai=n(diamsantai, 7.), diampinggang=n(diampinggang, 6.), diamsiap=n(diamsiap, 1.1), **{k: (1., gait(**g)) for k, g in GAIT.items()}, ready=n(ready, 1.3), shuffle=n(shuffle, 17 / 30), **{k: (T, grounded(f)) for k, (T, f) in ONCE.items()})
def animate(rig):
    fps = 60; bpy.context.scene.render.fps = fps; bpy.context.scene.frame_start = 0; rig.animation_data_create()
    for tr in list(rig.animation_data.nla_tracks): rig.animation_data.nla_tracks.remove(tr)
    for a in list(bpy.data.actions): bpy.data.actions.remove(a)
    for name, (T, f) in clips().items():
        act = bpy.data.actions.new(name); rig.animation_data.action = act; n = round(T * fps); prev = {}
        for i in range(n + 1):
            q = f(T * i / n)
            for b, p, _ in BONES[:CORE]:
                m = (q.rot(p).T if p else np.eye(3)) @ q.rot(b); w = Matrix(m.tolist()).to_quaternion()
                if b in prev and w.dot(prev[b]) < 0: w.negate()
                prev[b] = w; pb = rig.pose.bones[b]; pb.rotation_quaternion = w; pb.keyframe_insert('rotation_quaternion', frame=i)
            pb = rig.pose.bones['hips']; pb.location = (q.X['hips'] - HEAD['hips']).tolist(); pb.keyframe_insert('location', frame=i)
        tr = rig.animation_data.nla_tracks.new(); tr.name = name; st = tr.strips.new(name, 0, act); st.name = name
        if hasattr(st, 'action_slot') and act.slots: st.action_slot = act.slots[0]
    rig.animation_data.action = None
    for pb in rig.pose.bones: pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)
    gaits = {k: dict(v=g['v'], stride=g['stride'], st=g['st']) for k, g in GAIT.items()}; json.dump(dict(gaits, shuffle=dict(v=2, stride=.9)), open(os.path.join(OUT, 'strides.json'), 'w')); log('klip selesai')

if '--part' in sys.argv:
    for q in sys.argv[sys.argv.index('--part') + 1].split(','): build_part(q)
    sys.exit()
if only_anim: bpy.ops.wm.open_mainfile(filepath=BLEND); rig = bpy.data.objects['Rig']
else:
    if os.path.exists(MESH):
        bpy.ops.wm.open_mainfile(filepath=MESH); hi, lo = [bpy.data.objects['hi_' + n] for n in PARTS], [bpy.data.objects[n] for n in PARTS]
    else: hi, lo = build_mesh(); bpy.ops.wm.save_as_mainfile(filepath=MESH)
    for n in ('jersey', 'kerah', 'shorts'): bobot(bpy.data.objects[n], n)      # bobot kain murah dihitung, jadi selalu diperbarui tanpa memahat ulang
    if only_head:      # ganti kepala saja; kostum dan bake badan dipakai ulang
        for n in ('hi_head', 'head'): bpy.data.objects.remove(bpy.data.objects[n])
        load_part('head'); head_uv(); hi, lo = [bpy.data.objects['hi_' + n] for n in PARTS], [bpy.data.objects[n] for n in PARTS]; bpy.ops.wm.save_as_mainfile(filepath=MESH)
    def baked(tag, names, N, fresh=False):
        f = os.path.join(CACHE, f'bake_{tag}.npz')
        if fresh or not os.path.exists(f): np.savez(f, **dict(zip(('nrm', 'P', 'I', 'ao'), bake(hi, lo, names, N))))
        d = np.load(f); return [d[k] for k in ('nrm', 'P', 'I', 'ao')]
    if '--kit' in sys.argv:      # cat ulang kostum tertentu saja: --kit 4,5
        nrm, P, I, ao = baked('body', [n for n in PARTS if n != 'head'], 2048)
        for i in map(int, sys.argv[sys.argv.index('--kit') + 1].split(',')): save(f'kit{i}', paint(P, I, KITS[i]), 82)
        sys.exit()
    grey = lambda *c: np.stack([np.clip(q, 0, 1) for q in c], -1)[::2, ::2]
    with ThreadPoolExecutor(2) as pool:
        nrm, P, I, ao = baked('head', ('head',), 2048, only_head)
        for i, (rgb, rough, height, cover) in enumerate(pool.map(lambda q: paint_face(P, ao, *q), enumerate(FACES))):
            save(f'face{i}', rgb, 88, 1536); log('wajah', i)
            if i == 0: save('face_normal', add_micro(nrm, P, height), 88); save('face_data', grey(ao, rough, cover), 84)
        if not only_head:
            nrm, P, I, ao = baked('body', [n for n in PARTS if n != 'head'], 2048); dust, mud, seam = layers(P, I); save('player_normal', add_micro(nrm, P, seam), 90); save('player_data', grey(np.maximum(ao, .30), dust, mud), 84)
            for i, rgb in enumerate(pool.map(lambda k: paint(P, I, k), KITS)): save(f'kit{i}', rgb, 86); log('kit', i)
    for h in hi: bpy.data.objects.remove(h)
    m = bpy.data.materials.new('Player'); m.use_nodes = True
    m2 = m.copy(); m2.name = 'Face'
    for o in lo: o.data.materials.clear(); o.data.materials.append(m2 if o.name == 'head' else m)
    far = {}      # versi jauh diturunkan otomatis dari bagian apa pun yang ada
    for o in lo:
        c = o.copy(); c.data = o.data.copy(); bpy.context.collection.objects.link(c)
        if o.name in KAIN:      # kelim bagian dalam dibuang: setelah disederhanakan UV-nya bocor ke luar sebagai pita gelap; tepi leher tertutup kerah, dibiarkan
            bm = bmesh.new(); bm.from_mesh(c.data); tepi = {v for e in bm.edges if e.is_boundary for v in e.verts if not (abs(v.co.x) < .12 and v.co.z > 1.38)}
            bmesh.ops.delete(bm, geom=[f for f in bm.faces if tepi.intersection(f.verts)], context='FACES'); bm.to_mesh(c.data); bm.free()
        far[o.name] = lowpoly(c, FAR[o.name], 'jauh_' + o.name); bpy.data.objects.remove(c)
    for o in far.values(): o.data.materials.clear(); o.data.materials.append(m)
    solid = [o for n, o in far.items() if n not in HAIRS]; select(*solid); bpy.ops.object.join(); solid[0].name = 'Jauh'; far = [solid[0]] + [far[h] for h in HAIRS]; log('jauh', len(solid[0].data.polygons))
    hairs = [o for o in lo if o.name.startswith('hair')]; face = next(o for o in lo if o.name == 'head'); face.name = 'Face'; torso = [o for o in lo if o not in hairs + [face]]; select(*torso); bpy.ops.object.join(); torso[0].name = 'Body'; rig = build_rig()
    # ekspresi: senyum (bobot negatif = murung)
    face.shape_key_add(name='Basis'); key = face.shape_key_add(name='smile', from_mix=False); Q = coords(face); sx, ax = np.sign(Q[:, 0]), np.abs(Q[:, 0]); M = np.c_[ax, Q[:, 1:]]; D = np.zeros_like(Q)
    for c, r, d in (((.0270, -.089, 1.6355), .0125, (.0052, .0040, .0058)), ((.0140, -.097, 1.6365), .0110, (.0020, .0015, .0004)), ((.0410, -.068, 1.6610), .0155, (.0016, -.0030, .0040)), ((.0320, -.086, 1.6930), .0080, (0, 0, .0011))):
        D += np.exp(-(((M - c) / r) ** 2).sum(1))[:, None] * np.array(d, np.float32)
    D[:, 0] *= sx; key.data.foreach_set('co', (Q + D * ss(-.03, -.06, Q[:, 1])[:, None]).ravel())
    for o in [torso[0], face] + hairs + far: o.hide_render = False; o.parent = rig; md = o.modifiers.new('a', 'ARMATURE'); md.object = rig
animate(rig)
if not only_anim: bpy.ops.wm.save_as_mainfile(filepath=BLEND, compress=True)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'player.glb'), export_format='GLB', export_animation_mode='NLA_TRACKS', export_materials='PLACEHOLDER', export_tangents=False, export_attributes=True, export_optimize_animation_size=True, export_force_sampling=True)
log('done', os.path.getsize(os.path.join(OUT, 'player.glb')) // 1024, 'KB')
