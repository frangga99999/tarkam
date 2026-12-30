"""Atlas penonton: warga kampung dipahat sebagai volume, diposekan memakai sendi pemain, lalu dirender dari depan.
Hasil: public/models/penonton.webp dan penonton.json (letak tiap pose di atlas).
blender -b --python blender/penonton.py -- [nomor warga, pisah koma | kemas]     tanpa argumen: render semua lalu kemas"""
import bpy, json, math, os, sys
import numpy as np
from mathutils import Matrix
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); ROOT = os.path.join(HERE, '..'); CACHE = os.path.join(HERE, '.cache'); os.makedirs(CACHE, exist_ok=True)
import body
from body import A, ARM, noise, torso_sdf, arm_sdf, leg_sdf, scalp
from sdf import Vol, cone, ell, tube, smin, smax
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
V = lambda *c: np.array(c, np.float32)
PPM, CELL, TALL, NAIK, POSE, MUTU = 164, 2.4, 2.7, math.radians(6), 4, 82      # piksel per meter, ukuran petak render (m), kamera sedikit menunduk, mutu WebP

# ================= BUSANA (pose diam, tangan terentang 45 derajat) =================
def ridge(n): return (1 - np.abs(n) * 2.2).clip(0, 1) ** 2
def lengan_pos(P): t = (P - A['shoulder']) @ ARM; return t, np.linalg.norm(P - A['shoulder'] - t[..., None] * ARM, axis=-1)
def sudut(P): return np.arctan2(P[..., 0], -P[..., 1])
def badan():
    v = Vol((-.62, -.24, 0), (.62, .20, 1.58), .005); P = v.P; z = P[..., 2]
    d = np.maximum(smin(torso_sdf(P) + .016 + .04 * ss(1.455, 1.53, z), ell(P, (.055, -.092, 1.315), (.062, .022, .042)), .03), .86 - z)
    d = smin(d, tube(P, [.78, .86, .95, 1.05], [.146, .160, .158, .148], [.104, .116, .112, .098], [.012] * 4) + 20 * (np.abs(z - .93) - .13).clip(0), .05)
    d = smin(smin(smin(d, arm_sdf(P), .035), leg_sdf(P), .02), cone(P, (0, .030, 1.42), (0, .017, 1.57), .080, .050), .06)      # pangkal leher landai ke pundak
    kaki = smin(cone(P, (.112, .040, .036), (.118, -.075, .036), .033, .033), ell(P, (.120, -.110, .022), (.045, .046, .021)), .02)
    kaki = smin(kaki, cone(P, (.112, .0, .085), (.117, -.08, .045), .030, .022), .02)
    for x, y, r in ((.092, -.178, .0125), (.112, -.182, .0088), (.128, -.176, .0085), (.142, -.166, .008), (.155, -.154, .0078)): kaki = smin(kaki, cone(P, (x, -.12, .017), (x, y, .012), r * 1.1, r), .006)
    v.add(smin(d, kaki, .02), 0); v.keep(P[..., 2] - 1.56); v.cut(ell(P * (0, 1, 1), (0, -.112, 1.055), (.006, .014, .007)), .006); return v
def lipat(Q, z, seed, kuat):
    """Lipatan kain: miring dari ketiak ke pinggang, melintang di lengan."""
    w = Q + np.stack([noise(Q, (7,) * 3, seed) * .05, noise(Q, (7,) * 3, seed + 1) * .02, noise(Q, (6,) * 3, seed + 2) * .05], -1); D = w.copy(); D[..., 0] += np.tanh(Q[..., 0] / .06) * (z - 1.1) * .45
    turun = np.clip((1.30 - z) / .28, .15, 1); luar = np.clip((np.abs(Q[..., 0]) - .10) / .08, 0, 1) * np.clip((z - 1.0) / .1, 0, 1)
    return kuat * (ridge(noise(D, (17, 11, 5), seed + 3)) * .011 * turun + noise(D, (9, 9, 4), seed + 4) * .008 * turun + ridge(noise(w @ np.array([[.7, 0, .7], [0, 1, 0], [-.7, 0, .7]], np.float32), (11, 12, 26), seed + 5)) * .010 * luar)
def potong_leher(v, r):
    P = v.P; y = P[..., 1] - .012; v.keep(P[..., 2] - 1.516 - y * .28 - 8 * (np.hypot(P[..., 0], y) - r - .022).clip(0), .003); v.cut(np.maximum((np.hypot(P[..., 0] / r, y / (r + .004)) - 1) * r, 1.40 - P[..., 2]), .002)
def atasan(lengan=.24, hem=.80, longgar=.010, leher=.067, seed=1, kerah=0, buka=0, jatuh=.022):
    x_ = .33 + max(lengan, 0) * .72; v = Vol((-x_, -.24, hem - .03), (x_, .26, 1.56), .005); P, Q = v.P, v.P0; z = P[..., 2]; t, r = lengan_pos(P)
    f = torso_sdf(P) - longgar - jatuh * ss(1.20, hem, z)
    if lengan > 0: f = smin(f, smax(smax(r - np.interp(t, [-.1, .18, .54], [.062, .076, .052]), -.09 - t, .06), t - lengan, .004), .045)
    f = f - lipat(Q, z, seed, 1.)
    v.add(f, 0); v.keep(hem + .010 * noise(Q, (6, 6, 0), seed + 7) - z, .004);
    if lengan <= 0: v.cut(np.maximum(.010 - t, r - .100), .004); v.cut(ell(P, (0, -.10, 1.47), (.082, .10, .13)), .006); v.cut(ell(P, (0, .12, 1.52), (.080, .08, .09)), .006)
    potong_leher(v, leher)
    if buka: v.cut(np.maximum(np.maximum(np.abs(P[..., 0]) - .012 - buka * ss(1.18, 1.50, z) - .03 * ss(1.0, .80, z), P[..., 1] + .02), hem - z), .004)      # kemeja tidak dikancing
    if kerah: v.add(np.maximum(np.abs(cone(P, (0, .026, 1.44), (0, .014, 1.62), .073, .066) - .006) - .005, np.abs(z - (1.505 + (P[..., 1] - .02) * .5)) - .018), .004)
    v.cut(np.maximum(f + .008, np.minimum(z - hem - .05, np.maximum(lengan - .05 - t, r - .10) if lengan > 0 else 9.)), 0); return v
def celana(hem=.55, lebar=1., seed=31):
    v = Vol((-.28, -.21, hem - .03), (.28, .23, 1.03), .005); P, Q = v.P, v.P0; z = P[..., 2]
    pel = smin(tube(P, [.74, .84, .92, 1.02], [.150, .176, .174, .162], [.105, .128, .124, .110], [.012, .014, .010, .002]), ell(P, (.075, .085, .90), (.085, .062, .085)), .04)
    kaki = tube(P, [.05, .30, .50, .60, .75, .86, .95], V(.078, .088, .092, .100, .106, .092, .070) * lebar, V(.090, .094, .098, .108, .112, .105, .09) * lebar, [.018, .012, .0, .0, .004, .008, .01], 2.1, V(.118, .118, .114, .114, .108, .095, .085))
    d = smin(np.maximum(pel, .80 - z), np.maximum(kaki, z - .93), .035); w = Q + np.stack([noise(Q, (8,) * 3, seed) * .04] * 3, -1)
    f = ridge(noise(w, (13, 12, 9), seed + 1)) * .010 * np.clip((.92 - z) / .15, 0, 1) + noise(w, (10, 10, 6), seed + 2) * .007 + ridge(noise(w, (6, 6, 24), seed + 3)) * .010 * ss(.30, .10, z)
    v.add(d - f * np.clip((.90 - z) / .06, 0, 1), 0); v.keep(hem + .006 * noise(Q, (9, 9, 0), seed + 4) - z, .004); v.keep(z - 1.0); v.cut(np.maximum(kaki - f + .008, z - hem - .07), 0); return v
def rok(P, Q, zs, a, b, seed, lebar):
    """Kain yang menggantung: lipatan tegak makin dalam ke bawah."""
    s = sudut(Q); z = P[..., 2]; n = noise(np.stack([np.cos(s), np.sin(s), z * .35], -1), (3.2, 3.2, 1.2), seed); m = noise(np.stack([np.cos(s), np.sin(s), z * .3], -1), (7, 7, 1), seed + 1)
    return tube(P, zs, a, b, [.01] * len(zs)) - lebar * ss(1.05, .15, z) * (ridge(n) * .034 + ridge(m) * .018 - .012)
def sarung(seed=51):
    v = Vol((-.30, -.26, .08), (.30, .28, 1.06), .005); P, Q = v.P, v.P0; z = P[..., 2]
    d = rok(P, Q, [.10, .5, .8, .92, 1.03], [.200, .200, .192, .184, .172], [.165, .165, .160, .150, .128], seed, .8)
    lipatan = ss(-.02, .10, Q[..., 0]) * ss(.02, -.05, Q[..., 1]) * .016                                   # tumpangan kain di depan
    d = smin(d - lipatan, tube(P, [.98, 1.04], [.178, .172], [.138, .130], [.008] * 2) + 40 * (z - 1.012) ** 2 - .012, .008)   # gulungan di pinggang
    v.add(d, 0); v.keep(.115 + .012 * noise(Q, (5, 5, 0), seed + 3) - z, .004); v.keep(z - 1.045); return v
def gamis(hem=.05, lengan=.52, seed=61, lebar=1.):
    x_ = .36 + lengan * .72; v = Vol((-x_, -.30, hem - .02), (x_, .32, 1.55), .0055); P, Q = v.P, v.P0; z = P[..., 2]; t, r = lengan_pos(P)
    d = smin(np.maximum(torso_sdf(P) - .014, 1.20 - z), np.maximum(rok(P, Q, [.03, .4, .8, 1.0, 1.15, 1.32], V(.265, .245, .214, .190, .166, .15) * V(lebar, lebar, 1, 1, 1, 1), [.215, .195, .165, .142, .118, .10], seed, 1.), z - 1.30), .035)
    d = smin(d, smax(smax(r - np.interp(t, [-.1, .18, .54], [.064, .078, .068]), -.09 - t, .06), t - lengan, .004), .05) - lipat(Q, z, seed + 5, .6) * ss(.75, 1.30, z)
    v.add(d, 0); v.keep(hem + .008 * noise(Q, (6, 6, 0), seed + 9) - z, .004); potong_leher(v, .074); v.cut(np.maximum(np.maximum(d + .008, lengan - .06 - t), r - .10), 0); return v
def jilbab(panjang=1.20, seed=71):
    v = Vol((-.30, -.26, 1.05), (.30, .28, 1.87), .004); P, Q = v.P, v.P0; z = P[..., 2]; s = sudut(Q)
    kepala = smin(ell(P, (0, .020, 1.735), (.090, .110, .104)), cone(P, (0, .004, 1.70), (0, .016, 1.57), .086, .074), .05)
    jatuh = tube(P, [1.05, 1.25, 1.36, 1.44, 1.50, 1.56], [.240, .232, .226, .200, .152, .090], [.186, .176, .164, .148, .122, .086], [.0, .0, .004, .010, .014, .016], 2.1)
    d = smin(kepala, np.maximum(jatuh, z - 1.60), .05) - (ridge(noise(np.stack([np.cos(s), np.sin(s), z * .8], -1), (4, 4, 5), seed)) * .013 + noise(Q, (16, 16, 9), seed + 1) * .005) * ss(1.66, 1.45, z) - ridge(noise(Q, (8, 10, 22), seed + 2)) * .0018
    v.add(d, 0); v.keep(panjang - .07 * ss(.16, .0, P[..., 0]) * ss(.05, -.05, P[..., 1]) + .012 * noise(Q, (7, 7, 0), seed + 3) - z, .004)
    wajah = ell(P, (0, -.115, 1.688), (.056, .085, .083)); v.add(np.maximum(np.abs(wajah) - .006, kepala - .006), .004); v.cut(np.maximum(wajah, P[..., 1] + .035), .004); return v
def caping():
    v = Vol((-.27, -.27, 1.74), (.27, .29, 1.99), .004, mirror=False); P = v.P; r = np.hypot(P[..., 0], P[..., 1] - .012); atap = 1.965 - .78 * r + .20 * np.maximum(r - .10, 0)
    v.add(np.maximum(np.abs(P[..., 2] - atap) * .8 - .005, r - .245 - .003 * noise(P, (30, 30, 0), 5)), 0); v.add(np.maximum(np.abs(r - .092) - .004, np.abs(P[..., 2] - 1.815) - .03), .002); return v
def peci():
    v = Vol((-.12, -.12, 1.74), (.12, .15, 1.91), .003, mirror=False); P = v.P; z = P[..., 2]
    v.add(np.maximum(tube(P, [1.74, 1.89], [.0905, .0830], [.1130, .1060], [.018] * 2, 2.) - .002, np.abs(z - 1.812) - .048), 0); v.keep(z - 1.860 + .010 * np.exp(-(P[..., 0] / .028) ** 2), .004); return v
def topi():
    v = Vol((-.12, -.24, 1.72), (.12, .15, 1.87), .003); P = v.P; z = P[..., 2]; y = P[..., 1]; r = np.maximum(scalp(P) - .017, 1.768 - z + (y + .02) * .14)
    v.add(r, 0); lid = np.maximum(np.abs(z - 1.776 + (-y - .09).clip(0) * .32 + P[..., 0] ** 2 * 3.2) * .9 - .003, np.hypot(P[..., 0] / .078, (y + .085) / .112) * .078 - .078); v.add(np.maximum(lid, y + .06), .004); v.add(ell(P, (0, .02, 1.846), (.008, .008, .006)), .003); return v
def handuk():
    v = Vol((-.20, -.24, 1.08), (.20, .18, 1.56), .004); P, Q = v.P, v.P0; q = [(.0, .122, 1.500), (.075, .080, 1.512), (.106, .010, 1.500), (.094, -.070, 1.435), (.080, -.135, 1.340), (.076, -.158, 1.18)]
    d = 9.
    for a, b in zip(q, q[1:]): d = smin(d, cone(P, a, b, .026, .026), .02)
    v.add(d - noise(Q, (22, 22, 9), 81) * .008, 0); v.keep(1.17 + .05 * (Q[..., 0] > 0) - P[..., 2], .004); return v
def panjang_rambut(ikat):
    """Rambut perempuan tanpa jilbab: dikuncir dua atau disanggul."""
    v = Vol((-.16, -.13, 1.55), (.16, .20, 1.88), .003); P, Q = v.P, v.P0; z, y = P[..., 2], P[..., 1]; helai = noise(Q, (150, 40, 40), 91)
    v.add(scalp(P) - .012 - helai * .002, 0); v.keep((body.hairline(P[..., 0], y) - .01 * ss(.0, .05, y) - z) * .7, .004)
    if ikat: v.add(smin(ell(P, (.096, .040, 1.742), (.024, .024, .022)), cone(P, (.106, .042, 1.725), (.128, .030, 1.585), .021, .009), .012) - helai * .003, .004)
    else: v.add(ell(P, (0, .130, 1.700), (.052, .042, .046)) - helai * .004, .012)
    v.cut(ell(P, (.0820, .012, 1.688), (.016, .023, .034)), .004); v.cut(scalp(P) + .008, 0); return v
BUSANA = dict(badan=badan, kepala=lambda: body.head(.0024), tangan=body.arms, rambut0=lambda: body.hair(0), rambut1=lambda: body.hair(1), kuncir=lambda: panjang_rambut(1), sanggul=lambda: panjang_rambut(0),
    kaus=atasan, kaus_b=lambda: atasan(.22, .84, .006, .070, 101), kemeja=lambda: atasan(.25, .78, .012, .074, 121, 1), kemeja_buka=lambda: atasan(.25, .80, .016, .078, 131, 1, .035), koko=lambda: atasan(.53, .74, .012, .072, 141, 1, 0, .060), kutang=lambda: atasan(0, .84, .004, .07, 151),
    kolor=celana, panjang=lambda: celana(.07, .96, 41), longgar=lambda: celana(.45, 1.12, 45), sarung=sarung, gamis=gamis, daster=lambda: gamis(.30, .25, 161, .92), jilbab=jilbab, jilbab_b=lambda: jilbab(1.10, 171), caping=caping, peci=peci, topi=topi, handuk=handuk)
def muat(nama, _c={}):
    """Mesh busana sebagai larik (titik, sisi), disimpan di cache supaya penyuntingan pose cepat."""
    if nama not in _c:
        f = os.path.join(CACHE, f'busana_{nama}.npz')
        if not os.path.exists(f):
            o = BUSANA[nama]().mesh(nama); P = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', P); F = np.empty(len(o.data.loops), np.int32); o.data.loops.foreach_get('vertex_index', F)
            assert len(F) == 4 * len(o.data.polygons); np.savez(f'{f}.{os.getpid()}.npz', P=P.reshape(-1, 3), F=F.reshape(-1, 4)); os.replace(f'{f}.{os.getpid()}.npz', f); bpy.data.objects.remove(o)      # beberapa proses boleh jalan bersamaan
        d = np.load(f); _c[nama] = d['P'], d['F']
    return _c[nama]

# ================= RANGKA =================
TULANG = dict(hips=(None, 'hips'), spine=('hips', 'spine'), chest=('spine', 'chest'), neck=('chest', 'neck'), head=('neck', 'head'))
for s in 'LR': TULANG |= {'clav' + s: ('chest', 'clav'), 'arm' + s: ('clav' + s, 'shoulder'), 'fore' + s: ('arm' + s, 'elbow'), 'hand' + s: ('fore' + s, 'wrist'), 'thigh' + s: ('hips', 'thigh'), 'shin' + s: ('thigh' + s, 'knee'), 'foot' + s: ('shin' + s, 'ankle'), 'toe' + s: ('foot' + s, 'ball')}
B = list(TULANG); HEAD = {b: A[j].astype(float) * (-1 if b[-1] == 'R' else 1, 1, 1) for b, (_, j) in TULANG.items()}
R = lambda ax, d: np.array(Matrix.Rotation(math.radians(d), 3, ax if isinstance(ax, str) else np.asarray(ax, float).tolist()))
def bobot(P, kaki=1., rok=False):
    """Bobot kulit analitik untuk semua bagian; rok: kain menyambung di antara kedua kaki."""
    x, y, z = P.T; ax = np.abs(x); M = np.c_[ax, y, z]; t, r = lengan_pos(M); W = np.zeros((len(P), len(B)), np.float32); g = np.clip(t / .3, 0, 1)
    def put(b, w): W[:, B.index(b)] += w
    def lr(b, w, m): L = ss(-m, m, x); put(b + 'L', w * L); put(b + 'R', w * (1 - L))
    a = ss(-.055, .075, t) * ss(.135 + .06 * g, .080 + .05 * g, r); e = np.linalg.norm(A['elbow'] - A['shoulder']); w = np.linalg.norm(A['wrist'] - A['shoulder']); f, h = ss(e - .045, e + .045, t), ss(w - .03, w + .03, t)
    lr('arm', a * (1 - f), .02); lr('fore', a * f * (1 - h), .02); lr('hand', a * f * h, .02); s = 1 - a
    n = ss(1.545, 1.625, z); c = ss(1.53, 1.475, z); put('head', s * n); put('neck', s * (1 - n) * (1 - c)); s = s * (1 - n) * c
    c = ss(.05, .14, ax) * ss(1.34, 1.44, z) * .75; lr('clav', s * c, .05); s = s * (1 - c); up, lo = ss(1.12, 1.27, z), ss(1.09, .97, z); put('chest', s * up); put('spine', s * (1 - up) * (1 - lo)); s = s * (1 - up) * lo
    m = .17 if rok else .02; k = (ss(1.0, .66, z) if rok else ss(.95, .78, z)) * kaki; put('hips', s * (1 - k)); s = s * k; q = ss(A['knee'][2] + .055, A['knee'][2] - .055, z) * (1 if not rok else ss(1.2, .2, z)); f = ss(.125, .075, z) * (not rok); u = ss(-.09, -.13, y) * f
    lr('thigh', s * (1 - q), m); lr('shin', s * q * (1 - f), m); lr('foot', s * q * (f - u), m); lr('toe', s * q * u, m); return W
def bingkai(v, f): v = v / np.linalg.norm(v); f = f - v * (f @ v); f = f / np.linalg.norm(f); return np.stack([v, f, np.cross(v, f)], 1)
class Tubuh:
    """Rotasi dunia dan skala tiap tulang. Skala membentuk perawakan: anak berkepala besar dan bertungkai pendek."""
    def __init__(s, w, pos=(0, 0, .96), hips=np.eye(3)):
        g, k = w.get('gemuk', 1), w.get('kepala', 1.07); s.S = {b: np.eye(3) for b in B}
        for b in ('hips', 'spine', 'chest'): s.S[b] = np.diag([g * w.get('bahu', 1) if b == 'chest' else g, g, 1])
        s.S['neck'] = np.diag([.5 + .5 * k * g, .5 + .5 * k * g, 1]); s.S['head'] = np.eye(3) * k
        for b in B:
            j = {'thigh': 'knee', 'shin': 'ankle', 'arm': 'elbow', 'fore': 'wrist'}.get(b[:-1])
            if j: d = HEAD[{'thigh': 'shin', 'shin': 'foot', 'arm': 'fore', 'fore': 'hand'}[b[:-1]] + b[-1]] - HEAD[b]; d /= np.linalg.norm(d); q = w.get('kurus', .5 + .5 * g); s.S[b] = np.eye(3) * q + (w.get('kaki' if j in ('knee', 'ankle') else 'lengan', 1) - q) * np.outer(d, d)
        s.w = w; s.G = {'hips': hips}; s.X = {'hips': np.array(pos, float)}
    def rot(s, b): return s.G[b] if b in s.G else s.rot(TULANG[b][0])
    def joint(s, b):
        if b not in s.X: s.X[b] = s.at(TULANG[b][0], HEAD[b])
        return s.X[b]
    def at(s, b, p): return s.joint(b) + s.rot(b) @ s.S[b] @ (np.array(p, float) - HEAD[b])      # titik pose diam yang menempel di tulang b
    def fk(s, b, m): s.G[b] = s.rot(TULANG[b][0]) @ m; return s
    def torso(s, spine=(0, 0, 0), chest=(0, 0, 0), neck=(0, 0, 0), head=(0, 0, 0)):                 # (menunduk, miring, menoleh) derajat
        for b, e in (('spine', spine), ('chest', chest), ('neck', neck), ('head', head)): s.fk(b, R('Z', e[2]) @ R('Y', e[1]) @ R('X', e[0]))
        return s
    def ik(s, a, b, c, to, pole, ref):
        H = s.joint(a); la, lb = np.linalg.norm(s.S[a] @ (HEAD[b] - HEAD[a])), np.linalg.norm(s.S[b] @ (HEAD[c] - HEAD[b])); v = np.array(to, float) - H; L = np.clip(np.linalg.norm(v), abs(la - lb) + .02, (la + lb) * .998); u = v / np.linalg.norm(v); p = np.array(pole, float); p -= u * (p @ u); p /= np.linalg.norm(p)
        ca = (la * la + L * L - lb * lb) / (2 * la * L); K = H + u * la * ca + p * la * math.sqrt(max(0, 1 - ca * ca)); E = H + u * L
        s.G[a] = bingkai(K - H, p) @ bingkai(HEAD[b] - HEAD[a], ref).T; s.G[b] = bingkai(E - K, p) @ bingkai(HEAD[c] - HEAD[b], ref).T; s.X[b], s.X[c] = K, E; return E - K
    def tangan(s, d, to, siku=(.6, .5, -.6), putar=0, tekuk=0):
        """Pergelangan di `to` (dunia); siku: arah siku untuk sisi kiri, relatif dada. Bahu ikut naik kalau tangan terangkat."""
        k = 1 if d == 'L' else -1; naik = np.clip((np.array(to)[2] - s.joint('chest')[2] - .15) / .5, 0, 1); s.fk('clav' + d, R('Y', -24 * naik * k)); s.X.pop('arm' + d, None)
        f = s.ik('arm' + d, 'fore' + d, 'hand' + d, to, s.rot('chest') @ (np.array(siku, float) * (k, 1, 1)), np.array([0, 1., 0])); s.G['hand' + d] = R(f / np.linalg.norm(f), putar * k) @ s.G['fore' + d] @ R(np.cross(ARM * (k, 1, 1), (0, 1., 0)), tekuk); return s
    def kaki(s, d, to, yaw=12, pitch=0, lutut=None, toe=0):
        k = 1 if d == 'L' else -1; s.ik('thigh' + d, 'shin' + d, 'foot' + d, to, s.G['hips'] @ (R('Z', yaw * k) @ (0, -1., 0) if lutut is None else np.array(lutut, float) * (k, 1, 1)), np.array([0, -1., 0])); s.G['foot' + d] = s.G['hips'] @ R('Z', yaw * k) @ R('X', -pitch); return s.fk('toe' + d, R('X', -toe))
    def kulit(s, P, W):
        out = np.zeros(P.shape, float)
        for i, b in enumerate(B):
            w = W[:, i]; m = w > .001
            if m.any(): out[m] += w[m, None] * (s.joint(b) + (P[m] - HEAD[b]) @ (s.rot(b) @ s.S[b]).T)
        return out / W.sum(1)[:, None]

# ================= POSE: tiap fungsi menerima warga dan menghasilkan Tubuh =================
def berdiri(w, geser=.03, buka=.12, yaw=0, tunduk=0, noleh=0, dz=0, jinjit=0):
    s = Tubuh(w, (geser, 0, 0), R('Y', geser * 90)); s.X['hips'][2] = .955 * w.get('kaki', 1) + .04 - .02 - dz
    s.torso((3 + tunduk * .4, -geser * 60, 0), (2 + tunduk * .6, -geser * 40, noleh * .15), (4 - tunduk * .3, 0, noleh * .35), (-3 - tunduk * .5, geser * 40, noleh * .5))
    s.kaki('L', (buka + .01, -.02, .09 + jinjit), 14, jinjit * 300, None, -jinjit * 300); s.kaki('R', (-buka, .05, .09 + jinjit), 18, jinjit * 300, None, -jinjit * 300); return s
def gantung(s, d, depan=.0, buka=.05): q = s.at('chest', (.255 * (1 if d == 'L' else -1), .0, 1.40)); return s.tangan(d, q + ((buka) * (1 if d == 'L' else -1), -.04 - depan, -.50 * s.w.get('lengan', 1)), (.35, 1, -.1), 25)
def pinggang(s, d): k = 1 if d == 'L' else -1; return s.tangan(d, s.at('hips', (.196 * k, -.045, 1.035)), (1, .55, -.1), 60, 30)
def santai(w, **k): s = berdiri(w, **k); return gantung(gantung(s, 'L'), 'R', .05)
def silang(w, **k): s = berdiri(w, **k); s.tangan('R', s.at('chest', (.070, -.205, 1.245)), (.9, -.05, -.6), 10); return s.tangan('L', s.at('chest', (-.075, -.215, 1.215)), (.9, -.05, -.6), 10)
def berkacak(w, **k): s = berdiri(w, **k); return pinggang(pinggang(s, 'L'), 'R')
def belakang(w, **k): s = berdiri(w, **k); return s.tangan('L', s.at('hips', (.03, .20, .96)), (1, .5, 0), 0).tangan('R', s.at('hips', (-.02, .20, .98)), (1, .5, 0), 0)
def tunjuk(w, **k): s = berdiri(w, **k); s.tangan('R', s.at('chest', (-.42, -.44, 1.43)), (.3, .3, -1), 70); return pinggang(s, 'L')
def usap(w, **k): s = berdiri(w, **k); s.tangan('R', s.at('head', (-.060, -.135, 1.490)), (.5, -.3, -1), 40); return s.tangan('L', s.at('chest', (-.06, -.205, 1.16)), (.9, -.05, -.6), 10)      # tangan di dagu
def teriak(w, **k): s = berdiri(w, tunduk=8, **k); return [s.tangan(d, s.at('head', (.125 * (1 if d == 'L' else -1), -.150, 1.545)), (1, .1, -.6), 60) for d in 'LR'][0]
def pegang_kepala(w, **k): s = berdiri(w, tunduk=-4, **k); return [s.tangan(d, s.at('head', (.135 * (1 if d == 'L' else -1), .0, 1.80)), (1, .1, .1), 0, 40) for d in 'LR'][0]
def lompat(w, lebar=.20, kepal=0, **k):
    s = berdiri(w, geser=.0, buka=.10, dz=-.05, tunduk=-8, **k); H = s.X['hips'][2]
    s.kaki('L', (.13, .02, H - .83 * w.get('kaki', 1)), 10, -30, None, -10); s.kaki('R', (-.12, .10, H - .76 * w.get('kaki', 1)), 14, -36, None, -14)
    return [s.tangan(d, s.at('chest', (.185 * (1 if d == 'L' else -1), 0, 1.435)) + (np.array([lebar * (1 if d == 'L' else -.8), -.07, .50 if d == 'L' else .46]) * w.get('lengan', 1)), (.8, .4, .2), 90) for d in 'LR'][0]
def jongkok_kecil(w, **k):      # ancang-ancang lompatan: lutut menekuk, kepalan di depan dada
    s = berdiri(w, geser=.0, buka=.15, dz=.16, tunduk=16, **k); return [s.tangan(d, s.at('chest', (.20 * (1 if d == 'L' else -1), -.30, 1.40 + (.05 if d == 'L' else 0))), (.9, .2, -.8), 60, 20) for d in 'LR'][0]
def tepuk(w, tinggi=1.36, jarak=.04, **k): s = berdiri(w, **k); return [s.tangan(d, s.at('chest', (jarak * (1 if d == 'L' else -1), -.27, tinggi)), (1, .1, -.7), 80, 0) for d in 'LR'][0]
def jongkok(w, noleh=0, tangan=0):      # orang bersarung merapatkan lutut
    b = w.get('buka', 1)
    s = Tubuh(w, (0, .10, .36 * w.get('kaki', 1) + .02), R('X', 18)); s.torso((22, 0, 0), (16, 0, noleh * .2), (-16, 0, noleh * .3), (-24, 0, noleh * .5))
    s.kaki('L', (.17 * b, -.10, .09), 24 * b, 0, (.75 * b, -1, .5)); s.kaki('R', (-.17 * b, -.06, .09), 26 * b, 0, (.75 * b, -1, .5)); lutut = {d: s.joint('shin' + d) for d in 'LR'}
    if tangan == 0: s.tangan('L', lutut['L'] + (-.10, -.20, .03), (.8, .2, -.6), 20); s.tangan('R', lutut['R'] + (.12, -.17, .02), (.8, .2, -.6), 20)      # lengan bertumpu di lutut
    elif tangan == 1: s.tangan('L', lutut['L'] + (-.16, -.16, .04), (.8, .2, -.6), 20); s.tangan('R', s.at('head', (-.050, -.125, 1.490)), (.6, -.3, -1), 40)          # bertopang dagu
    elif tangan == 2: s.tangan('L', lutut['L'] + (-.10, -.18, .03), (.8, .2, -.6), 20); s.tangan('R', s.at('chest', (-.34, -.46, 1.50)), (.3, .3, -1), 70)
    else: [s.tangan(d, s.at('chest', (.185 * (1 if d == 'L' else -1), 0, 1.435)) + np.array([.16 * (1 if d == 'L' else -1), -.12, (.46 if tangan == 3 else .22)]) * w.get('lengan', 1), (.8, .4, 0), 90) for d in 'LR']
    return s
def bersimpuh(w, noleh=0, tangan=0):      # duduk di atas tumit, rok menutup lutut
    s = Tubuh(w, (0, .14, .27), R('X', 4)); s.torso((6, 0, 0), (6, 0, noleh * .2), (-4, 0, noleh * .3), (-6, 0, noleh * .5)); s.kaki('L', (.10, .22, .10), 0, -60, (.12, -1, -.1)); s.kaki('R', (-.10, .22, .10), 0, -60, (-.12, -1, -.1))
    if tangan < 2: s.tangan('L', (.07, -.24, .36), (.9, .4, -.3), 20); return s.tangan('R', s.at('chest', (-.38, -.42, 1.42)) if tangan else (-.05, -.27, .37), (.9, .4, -.3), 40)
    if tangan == 2: return [s.tangan(d, s.at('chest', (.05 * (1 if d == 'L' else -1), -.27, 1.38)), (1, .1, -.7), 80) for d in 'LR'][0]
    return [s.tangan(d, s.at('chest', (.185 * (1 if d == 'L' else -1), 0, 1.435)) + np.array([.18 * (1 if d == 'L' else -1), -.12, .47]), (.8, .4, 0), 90) for d in 'LR'][0]
def peluk_lutut(w, noleh=0):
    s = Tubuh(w, (0, .12, .15)); s.torso((18, 0, 0), (22, 0, 0), (-14, 0, noleh * .4), (-20, 0, noleh * .6)); g = w.get('kaki', 1); s.kaki('L', (.10, -.40 * g, .09), 8, 0, (.25, -.3, 1)); s.kaki('R', (-.11, -.36 * g, .09), 10, 0, (.25, -.3, 1))
    s.tangan('L', s.joint('shinL') + (-.10, -.08, -.10), (1, .2, -.3), 0); return s.tangan('R', s.joint('shinR') + (.09, -.10, -.08), (1, .2, -.3), 0)

# ================= CAT =================
def lin(c): c = np.asarray(c, np.float32); return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
KUNCI = (0, 1, 0)      # kain hijau murni diganti warna lain di game (lihat penonton.js), jadi satu orang bisa berbaju macam-macam
def campur(C, c, w): return C * (1 - w[:, None]) + V(*c) * w[:, None]
def petak(P, R_=.19):
    """Koordinat kain dalam meter: keliling badan x tinggi, dan di lengan keliling lengan x panjangnya."""
    M = P * np.where(P[:, :1] < 0, V(-1, 1, 1), V(1, 1, 1)); t, r = lengan_pos(M); q = M - A['shoulder'] - t[:, None] * ARM; l = (t > .02) & (r < .11); return np.where(l, np.arctan2(q[:, 1], q @ V(.7071, 0, .7071)) * .075, sudut(P) * R_), np.where(l, -t, P[:, 2])
def polos(c, serat=.06): return lambda P: V(*c) * (1 + serat * noise(P, (40, 40, 40), 3))[:, None]
def garis(a, b, n=28, isi=0.): return lambda P: campur(np.tile(V(*a), (len(P), 1)), b, ss(isi - .1, isi + .1, np.sin(P[:, 2] * n * 2 * math.pi / 2)))
def kotak(a, b, c, d=(.95, .92, .85)):      # sarung palekat
    def f(P):
        u, z = petak(P, .185); s = lambda x, p, w, o=0: ss(w + .003, w - .002, np.abs((x + o) % p - p / 2)); C = np.tile(V(*a), (len(P), 1))
        for x in (u, z): C = campur(C, b, s(x, .115, .026) * .75)
        for x in (u, z): C = campur(C, c, s(x, .115, .0050, .045) * .7); C = campur(C, d, s(x, .115, .0025, .0) * .7)
        return C
    return f
def kawung(a, b, c, p=.075):      # batik: empat kelopak lonjong berulang
    def f(P):
        u, z = np.array(petak(P)) / p; q = np.stack([u + z, u - z], -1) * .7071; m = q - np.round(q); k = np.minimum(np.hypot(m[:, 0] / .44, m[:, 1] / .20), np.hypot(m[:, 0] / .20, m[:, 1] / .44)); C = campur(np.tile(V(*a), (len(P), 1)), b, ss(1.08, .92, k)); return campur(C, c, ss(.45, .30, k))
    return f
def bunga(a, warna, p=.085, seed=5):
    def f(P):
        u, z = np.array(petak(P)) / p; i, j = np.floor(u), np.floor(z); h = lambda k: np.modf(np.abs(np.sin(i * 127.1 + j * 311.7 + k * 74.7 + seed)) * 4375.85)[0]
        x, y = u - i - .3 - .4 * h(1), z - j - .3 - .4 * h(2); r, t = np.hypot(x, y), np.arctan2(y, x); k = ss(.02, -.02, r - (.19 + .11 * h(3)) * (.84 + .16 * np.cos(5 * t + h(4) * 6))); C = np.tile(V(*a), (len(P), 1)); W = V(*warna)[np.minimum((h(5) * len(warna)).astype(int), len(warna) - 1)]
        return campur(C * (1 - k[:, None]) + W * k[:, None], (.98, .90, .45), ss(.07, .04, r))
    return f
def denim(c): return lambda P: V(*c) * (1 + .10 * noise(P, (25, 25, 60), 3) + .55 * np.exp(-((np.abs(P[:, 0]) - .108) / .035) ** 2) * ss(.02, -.06, P[:, 1]) * ss(.30, .55, P[:, 2]) * ss(.95, .75, P[:, 2]))[:, None]
def seragam(P): C = np.tile(V(.20, .27, .15), (len(P), 1)); x, z = np.abs(P[:, 0]), P[:, 2]; depan = P[:, 1] < 0; C = campur(C, (.13, .18, .10), depan * ((np.abs(x - .085) < .045) & (np.abs(z - 1.285) < .045)) * .55); return campur(C, (.92, .80, .25), depan * (np.abs(x - .085) < .035) * (np.abs(z - 1.345) < .010))
dua = lambda atas, bawah, z: lambda P: np.where(((P[:, 2] > z) | (np.abs(P[:, 0]) - .32 > (1.0 - P[:, 2]) * .4))[:, None], atas(P), bawah(P))      # blus di atas rok
def tambah(dasar, *hias):      # kancing, sablon, setrip di atas kain dasar
    def f(P):
        C = dasar(P)
        for h in hias: C = h(P, C)
        return C
    return f
kancing = lambda c: lambda P, C: campur(campur(C, V(*c) * .55, (P[:, 1] < 0) * ss(.0045, .002, np.abs(P[:, 0] - .012)) * .8), (.95, .95, .9), (P[:, 1] < 0) * (np.hypot(P[:, 0], (P[:, 2] + .03) % .085 - .042) < .006))
def sablon(c, jenis=0):
    def f(P, C):
        x, z, dep = P[:, 0], P[:, 2] - 1.25, P[:, 1] < 0
        if jenis == 0: k = (np.hypot(x, z * 1.1) < .075) * (np.sin(x * 160) * np.sin(z * 130 + x * 40) > -.35)                               # gambar bulat
        elif jenis == 1: k = (np.abs(x) < .115) * (np.abs((z + .02) % .05 - .025) < .015) * (np.abs(z) < .055) * (np.sin(x * 210 + np.floor(z / .05) * 2) > -.55)   # dua baris huruf
        elif jenis == 2: k = np.abs(x * .8 + z + .02) < .030                                                                                       # selempang tim
        else: k = np.abs(z - .06) < .035
        return campur(C, c, k * (dep | (jenis > 1)) * .92)
    return f
def cat_kulit(w, sandal=None):
    k = V(*w['kulit'])
    def f(P):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; C = k * (1 + .05 * noise(P, (12,) * 3, 7) + .03 * noise(P, (50,) * 3, 8))[:, None]; g = lambda c, r: np.exp(-(((x - c[0]) / r) ** 2 + ((y - c[1]) / r) ** 2 + ((z - c[2]) / r) ** 2)); gelap = k * V(.62, .52, .50)
        C = campur(C, gelap, np.clip(g((.085, -.115, 1.300), .011) * 1.6 + .35 * g((.108, -.05, .50), .05) + .35 * g((.39, .06, 1.23), .04) + .5 * g((0, -.11, 1.055), .010), 0, 1)); C = campur(C, k * V(.80, .70, .66), ss(.10, .0, z) * .5)
        if sandal: C = campur(C, sandal, (np.abs(np.abs(x - .117) - (y + .135) * .36) < .0065) & (y > -.135) & (y < .0) & (z > .024) & (z < .10))
        return C
    return f
def cat_wajah(w):
    k = V(*w['kulit']); r = V(*w.get('rambut_warna', (.055, .045, .04))); per = w.get('perempuan', 0)
    def f(P):
        X = P[:, 0]; x, y, z = np.abs(X), P[:, 1], P[:, 2]; n = noise(P, (60,) * 3, 9); C = k * (1 + .04 * n)[:, None]; g = lambda c, q: np.exp(-(((x - c[0]) / q[0]) ** 2 + ((y - c[1]) / q[1]) ** 2 + ((z - c[2]) / q[2]) ** 2)); dep = y < -.03
        C = campur(C, k * V(1.02, .74, .70), .35 * g((.043, -.066, 1.664), (.02, .03, .017)) + .4 * g((0, -.115, 1.668), (.013, .014, .011))); up, dn = body.lids(x); dekat = dep & (np.abs(x - .0315) < .0165)
        C = campur(C, k * V(.62, .50, .48), dep * (.55 * g((.029, -.088, 1.6925), (.013, .02, .005)) + .5 * g((.0175, -.088, 1.706), (.007, .02, .007)))); C = campur(C, r, dekat * np.exp(-((z - up - .001) / (.0016 + .0006 * per)) ** 2) * .9)
        lu, lm, ld = body.lips(x); bib = dep * (y < -.075) * ss(-.001, .001, lu - z) * ss(-.001, .001, z - ld) * ss(.0275, .0235, x); C = campur(C, (.62, .20, .20) if per > 1 else k * V(.86, .56, .54), bib * .75); C = campur(C, k * .22, dep * (y < -.075) * np.exp(-((z - lm) / .0014) ** 2) * ss(.028, .024, x) * .9)
        C = campur(C, k * .25, dep * g((.007, -.1035, 1.6588), (.004, .006, .003)) * .8); t = np.clip((x - .0125) / .0345, 0, 1); alis = 1.7245 + .0046 * np.sin(np.clip(t * 1.15, 0, 1.3) * 1.75) - .0034 * np.clip(t - .62, 0, 1) / .38
        C = campur(C, r, dep * np.exp(-((z - alis) / (.0040 - .0010 * bool(per)) / (1 - .4 * t)) ** 2) * ss(.009, .014, x) * ss(.052, .044, x) * .9)
        kumis = dep * (y < -.075) * ss(.030, .024, x) * ss(1.6590, 1.6545, z) * ss(-.0004, .0016, z - lu); dagu = ss(1.672, 1.630, z) * ss(1.565, 1.590, z) * ss(.018, -.020, y) * (1 - bib) * (1 - g((.040, -.08, 1.66), (.018, .04, .016)))
        C = campur(C, r, np.clip(kumis * w.get('kumis', 0) + dagu * w.get('jenggot', 0), 0, 1)); batas = body.hairline(x, y) - .012 * ss(-.045, -.005, y) + n * .004
        return campur(C, r * .8 + k * .12, ss(-.006, .014, z - batas) * ~body.on_ear(x, y, z) if hasattr(body, 'on_ear') else ss(-.006, .014, z - batas) * ~((x > .0705) & (((y - .016) / .026) ** 2 + ((z - 1.689) / .038) ** 2 < 1)))
    return f
def anyam(P): r = np.hypot(P[:, 0], P[:, 1] - .012); C = V(.80, .64, .38) * (1 + .12 * np.sin(r * 420) + .06 * np.sin(np.arctan2(P[:, 0], P[:, 1]) * 60))[:, None]; return campur(C, (.42, .27, .13), ((np.abs(r - .235) < .008) | (np.abs(r - .12) < .004)) * 1.)
def rambut(c): return lambda P: V(*c) * (1 + .35 * noise(P, (200, 40, 70), 44))[:, None]

# ================= PERAGA: bidang sederhana di luar tubuh =================
def pipa(a, b, r1, r2=None, n=10):
    a, b = np.array(a, float), np.array(b, float); d = b - a; f = bingkai(d, np.array([.3, .9, .2])); r2 = r1 if r2 is None else r2; t = np.arange(n) * 2 * math.pi / n; c = f[:, 1:2] * np.cos(t) + f[:, 2:3] * np.sin(t)
    P = np.r_[(a[:, None] + c * r1).T, (b[:, None] + c * r2).T, [a], [b]]; i = np.arange(n); j = (i + 1) % n; return P, np.r_[np.c_[i, j, j + n, i + n], np.c_[j, i, i * 0 + 2 * n, i * 0 + 2 * n], np.c_[i + n, j + n, i * 0 + 2 * n + 1, i * 0 + 2 * n + 1]]
def bendera(a, b, lebar, fase, u=16, v=10):      # kain berkibar dari tiang a-b
    a, b = np.array(a, float), np.array(b, float); s, t = np.meshgrid(np.linspace(0, 1, u), np.linspace(0, 1, v)); P = a + (b - a) * t[..., None] + np.stack([s * lebar, .06 * s * np.sin(s * 7 + fase + t * 1.5), -.10 * s * s * lebar + .015 * np.sin(s * 9 + fase)], -1); i = np.arange(u * v).reshape(v, u); return P.reshape(-1, 3), np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
def tabung(a, b, r, warna, kulit_=(.93, .90, .80)):      # genderang: badan berwarna, selaput terang
    P, F = pipa(a, b, r, n=28); m = len(P); C = np.tile(V(*warna), (m, 1)); Q, G = [P], [F]; C = [C]
    for q, d in ((a, -1), (b, 1)): u = (np.array(b, float) - a) * d; u /= np.linalg.norm(u); p, f = pipa(np.array(q) + u * -.02, np.array(q) + u * .012, r * 1.03, n=28); G.append(f + sum(map(len, Q))); Q.append(p); c = np.tile(V(.75, .72, .66), (len(p), 1)); c[-1] = kulit_; C.append(c)
    return np.concatenate(Q), np.concatenate(G), np.concatenate(C)
def bola_mata():
    P, F = pipa((0, 0, 0), (0, 1, 0), 1, n=20); th = np.linspace(0, 2.0, 12); ph = np.arange(20) * 2 * math.pi / 20; q = np.stack([np.sin(th)[:, None] * np.cos(ph), -np.cos(th)[:, None] * np.ones(20), np.sin(th)[:, None] * np.sin(ph)], -1).reshape(-1, 3) * .0121
    i = np.arange(12 * 20).reshape(12, 20); j = np.roll(i, -1, 1); F = np.stack([i[:-1], i[1:], j[1:], j[:-1]], -1).reshape(-1, 4); r = np.hypot(q[:, 0], q[:, 2]); C = campur(np.tile(V(.66, .60, .56), (len(q), 1)), (.06, .035, .025), ss(.0076, .0066, r) * (q[:, 1] < 0))
    return np.r_[q + body.EYE, q + np.array(body.EYE) * (-1, 1, 1)], np.r_[F, F + len(q)], np.r_[C, C]
def mulut():      # mulut terbuka saat bersorak
    th, ph = np.meshgrid(np.linspace(0, math.pi, 12), np.arange(20) * 2 * math.pi / 20, indexing='ij'); q = np.stack([np.sin(th) * np.cos(ph) * .0170, -np.sin(th) * np.sin(ph) * .0060, np.cos(th) * .0170], -1).reshape(-1, 3); i = np.arange(240).reshape(12, 20); j = np.roll(i, -1, 1)
    C = campur(np.tile(V(.16, .03, .03), (240, 1)), (.80, .76, .70), ss(.0085, .0100, q[:, 2])); C = campur(C, (.55, .26, .22), ss(.80, .97, np.hypot(q[:, 0] / .0170, q[:, 2] / .0170))); return q + (0, -.0975, 1.6290), np.stack([i[:-1], j[:-1], j[1:], i[1:]], -1).reshape(-1, 4), C

def bagian_motor(P):
    """Motor bebek menghadap +X: daftar (jarak, warna); warna tiap titik diambil dari bagian terdekat."""
    x, y, z = P[..., 0], np.abs(P[..., 1]), P[..., 2]; M = np.stack([x, y, z], -1); roda = lambda cx, R_, r: np.hypot(np.hypot(x - cx, z - .285) - R_, y) - r; cat, hitam_, besi = KUNCI, (.045, .045, .05), (.62, .62, .64)
    gepeng = lambda a, b, r1, r2, k: cone(M * V(1, k, 1), V(*a) * V(1, k, 1), V(*b) * V(1, k, 1), r1, r2) / max(k, 1)
    return [(np.minimum(roda(-.60, .235, .040), roda(.63, .235, .036)), hitam_), (np.minimum(np.minimum(roda(-.60, .185, .012), roda(.63, .185, .012)), np.minimum(np.hypot(x + .60, z - .285), np.hypot(x - .63, z - .285)) - .045 + 5 * (y - .06).clip(0)), besi),
        (np.minimum(np.minimum(cone(M, (.44, .05, .80), (.63, .065, .285), .026, .020), cone(M, (-.1, .14, .235), (-.80, .16, .33), .030, .042)), np.maximum(np.abs(x + .02) - .15, np.maximum(np.abs(z - .34) - .10, y - .10)) - .01), besi),
        (np.minimum(np.minimum(gepeng((-.78, 0, .74), (-.10, 0, .63), .065, .125, .85), gepeng((.05, 0, .52), (.44, 0, .84), .085, .10, .9)), np.minimum(gepeng((.27, .15, .33), (.47, .13, .80), .030, .040, .45), np.maximum(np.hypot(np.hypot(x - .63, z - .285) - .290, y * .5) - .022, .36 - z - (x - .63) * .2))), cat),
        (np.minimum(gepeng((-.62, 0, .835), (-.02, 0, .80), .050, .055, .42), np.minimum(cone(M, (.41, .05, 1.0), (.36, .33, 1.02), .017, .019), np.minimum(cone(M, (.36, .22, 1.03), (.35, .27, 1.17), .007, .007), ell(M, (.35, .28, 1.20), (.016, .055, .038))))), hitam_),
        (ell(M, (.46, 0, .965), (.105, .125, .085)), cat), (ell(M, (.545, 0, .965), (.030, .070, .050)), (.93, .92, .84)), (cone(M, (-.80, .035, .72), (-.80, .0, .72), .035, .035), (.85, .30, .08))]
def motor():
    v = Vol((-.90, -.36, 0), (.86, .36, 1.27), .006, mirror=False); v.add(np.min([d for d, _ in bagian_motor(v.P)], 0), 0); return v
BUSANA['motor'] = motor
def cat_motor(P): b = bagian_motor(P); return V(*[c for _, c in b])[np.argmin([d for d, _ in b], 0)]
def motor_bebek(s, i): P, F = muat('motor'); return [(P * 1.06 + (.12, .10, 0), F, cat_motor(P))]
def duduk_motor(w, tangan=0, noleh=0):
    s = Tubuh(w, (-.10, .02, .98), R('X', 4)); s.torso((8, 0, 0), (8, 0, noleh * .2), (-4, 0, noleh * .3), (-8, 0, noleh * .5)); s.kaki('L', (.06, -.44, .09), 12); s.kaki('R', (-.30, -.36, .09), 16)
    if tangan == 0: s.tangan('R', s.at('chest', (.070, -.205, 1.245)), (.9, -.05, -.6), 10); return s.tangan('L', s.at('chest', (-.075, -.215, 1.215)), (.9, -.05, -.6), 10)
    if tangan == 1: s.tangan('L', s.joint('shinL') + (0, -.02, .10), (.9, .5, -.2), 20); return s.tangan('R', s.at('chest', (-.38, -.44, 1.43)), (.3, .3, -1), 70)
    return [s.tangan(d, s.at('chest', (.185 * (1 if d == 'L' else -1), 0, 1.435)) + np.array([.18 * (1 if d == 'L' else -1), -.10, .47 if tangan == 2 else .20]), (.8, .4, 0), 90) for d in 'LR'][0]

# ================= WARGA =================
SAWO, GELAP, TERANG, LEGAM = (.68, .50, .385), (.575, .41, .31), (.75, .565, .44), (.48, .335, .255)
UBAN = (.55, .54, .52)
ANAK = dict(tinggi=.735, kepala=1.24, kaki=.93, lengan=.92, gemuk=.90, bahu=.90, kurus=.92)
def dada_tim(c=(.96, .96, .94), j=2): return tambah(polos(KUNCI), sablon(c, j))
def jalan(w, p, ayun=1.):
    s = Tubuh(w, (0, 0, .945 * w.get('kaki', 1) + .02), R('X', 3)); a = 2 * math.pi * p; s.torso((2, 0, 5 * math.sin(a)), (2, 0, 8 * math.sin(a)), (0, 0, 0), (-4, 0, -6 * math.sin(a)))
    for d, o in (('L', 0), ('R', math.pi)):
        q = math.sin(a + o); angkat = max(0, math.cos(a + o)); k = 1 if d == 'L' else -1; s.kaki(d, (.09 * k, -.30 * q * w.get('kaki', 1), .09 + .10 * angkat + .05 * max(0, -q)), 6, -26 * max(0, -q) + 14 * max(0, q)); s.tangan(d, s.at('chest', (.235 * k, .20 * q * ayun - .05, .94 + .05 * abs(q))), (.35, 1, -.1), 25)
    return s
def bersandar(w, noleh=0, tangan=0):      # lengan bertumpu di pagar bambu setinggi 1 m
    s = berdiri(w, geser=.02, buka=.11, tunduk=26); s.fk('head', R('X', -30) @ R('Z', noleh))
    if tangan: return s.tangan('L', (.10, -.44, 1.04), (.9, .1, -.5), 20).tangan('R', s.at('chest', (-.30, -.50, 1.50)), (.3, .3, -1), 70)
    return s.tangan('L', (-.02, -.44, 1.12), (.9, -.1, -.3), 10).tangan('R', (.03, -.48, 1.13), (.9, -.1, -.3), 10)
def bertongkat(w, **k): s = berdiri(w, tunduk=18, dz=.02, **k); s.tangan('R', (-.10, -.34, .86), (.8, .5, -.4), 20); return s.tangan('L', (-.04, -.345, .90), (.8, .5, -.4), 20)
def menggendong(w, bersorak=0, **k): s = berdiri(w, geser=.05, **k); s.tangan('L', s.at('hips', (.08, -.27, 1.10)), (1, .4, -.5), 10); return s.tangan('R', s.at('chest', (-.30, -.10, 1.90 if bersorak == 1 else 1.62)), (.8, .4, 0), 90) if bersorak else s.tangan('R', s.at('hips', (.03, -.24, 1.02)), (1, .4, -.5), 0)
def menabuh(w, p):
    s = berdiri(w, geser=.02 * p, buka=.15, tunduk=8); return s.tangan('R', s.at('chest', (-.20, -.36, 1.24 if p > 0 else 1.46)), (.9, .3, -.3), 60).tangan('L', s.at('chest', (.22, -.36, 1.46 if p > 0 else 1.24)), (.9, .3, -.3), 60)
def berbendera(w, p, **k):
    s = berdiri(w, **k); s.tangan('R', s.at('chest', (-.36 + .06 * p, -.20, 1.70)), (.8, .3, -.4), 90); return s.tangan('L', s.at('chest', (.34, -.10, 1.90)), (.8, .4, 0), 90) if p else gantung(s, 'L')
def ujung(s, d, jarak=.075): return s.at('hand' + d, HEAD['hand' + d] + ARM * (1 if d == 'L' else -1, 1, 1) * jarak + (0, -.02, 0))
def tongkat_bendera(c, miring=(.0, .0, .0, .0)):
    def f(s, i): h = ujung(s, 'R'); m = miring[i]; b = h + (m, -.10, .80); return [(*pipa(h - (b - h) * .22, b, .008), (.72, .58, .34)), (*bendera(h + (b - h) * .48, b, .46 if m <= .1 else -.46, i * 2.1), c)]
    return f
def genderang(c):
    def f(s, i):
        o = s.at('hips', (0, -.33, 1.04)); al = [tabung(o + (-.16, .07, .0), o + (.16, -.07, .0), .185, c)]
        for d in 'LR': h = ujung(s, d); al.append((*pipa(h - (0, -.03, .02), h + (.02 if d == 'L' else -.02, -.17, .10 if s.joint('hand' + d)[2] > 1.40 else -.06), .009), (.80, .66, .42)))
        return al + [(*pipa(s.at('chest', (.11, -.13, 1.36)), o + (.19, .05, .16), .016), (.15, .14, .13)), (*pipa(s.at('chest', (-.11, -.13, 1.36)), o + (-.19, .05, .16), .016), (.15, .14, .13))]
    return f
def tongkat(s, i): h = ujung(s, 'R', .05); return [(*pipa((h[0], h[1] - .02, 0), h + (0, 0, .08), .012, .014), (.36, .22, .12))]
def pentungan(s, i): h = ujung(s, 'R'); return [(*pipa(h - (.0, .0, .10), h + (.02, -.12, .34), .016), (.12, .09, .07))] if i > 1 else [(*pipa(s.at('hips', (.20, -.06, 1.02)), s.at('hips', (.23, -.04, .62)), .016), (.12, .09, .07))]
def balita(s, i):
    w = dict(tinggi=.50, kepala=1.45, kaki=.80, lengan=.85, gemuk=1.05, kulit=TERANG, busana=[('kaus', polos((.96, .80, .25))), ('kolor', polos((.30, .52, .78)))], rambut='rambut0'); t = Tubuh(w, (0, 0, .96)); t.torso((6, 0, 0), (4, 0, -14), (0, 0, -14), (0, 0, -20))
    t.kaki('L', (.42, -.28, .62), 20); t.kaki('R', (-.34, -.30, .64), 20); a = i > 1; t.tangan('L', t.at('chest', (.42, -.20, 1.72 if a else 1.12)), (.8, .4, 0)); t.tangan('R', t.at('chest', (-.40, -.22, 1.40)), (.8, .4, 0)); q = R('Z', 52); o = s.at('hips', (.205, -.050, 1.075))
    return [(((P * .50 - (0, 0, .46)) @ q.T + o) , F, C) for P, F, C in bagian(w, t, a)]
sandal = (.10, .10, .12)
batik, palekat1, palekat2, palekat3 = kawung((.30, .15, .08), (.86, .70, .44), (.30, .15, .08)), kotak((.36, .08, .10), (.16, .05, .09), (.88, .72, .30)), kotak((.14, .20, .38), (.07, .10, .20), (.80, .84, .90)), kotak((.60, .55, .46), (.34, .22, .16), (.45, .12, .10))
WARGA = [      # pose: santai, santai kedua, bersorak, ancang-ancang/tepuk; arah: badan menoleh (derajat) tiap pose
    # pemuda
    dict(kulit=SAWO, busana=[('kaus', polos(KUNCI)), ('panjang', denim((.20, .28, .42)))], rambut='rambut0', sandal=sandal, arah=(16, 10, 0, 6), pose=[lambda w: silang(w, noleh=20), lambda w: tunjuk(w, noleh=-16), lompat, jongkok_kecil]),
    dict(kulit=GELAP, busana=[('kaus_b', tambah(polos(KUNCI), sablon((.95, .93, .86), 0))), ('kolor', polos((.16, .17, .20)))], rambut='rambut1', sandal=(.75, .16, .12), tinggi=.91, arah=(20, 4, -8, 10), pose=[lambda w: berkacak(w, noleh=22), lambda w: usap(w, noleh=12), lambda w: lompat(w, lebar=.28), lambda w: tepuk(w, buka=.15, dz=.07)]),
    dict(kulit=SAWO, busana=[('kaus_b', dada_tim()), ('kolor', polos((.90, .90, .92)))], rambut='rambut0', sandal=sandal, tinggi=.92, arah=(12, 0, 0, 0), alat=tongkat_bendera(KUNCI, (.10, .02, -.16, .30)), pose=[lambda w: berbendera(w, 0, noleh=14), lambda w: berbendera(w, 0, noleh=-10, geser=-.03), lambda w: berbendera(w, 1.6, jinjit=.05), lambda w: berbendera(w, -.8, dz=.08)]),
    dict(kulit=LEGAM, busana=[('kaus', dada_tim(j=3)), ('panjang', denim((.13, .15, .20)))], rambut='rambut1', sandal=sandal, tinggi=.94, arah=(14, 8, 0, 0), alat=genderang((.72, .13, .10)), pose=[lambda w: menabuh(w, 1), lambda w: menabuh(w, -1), lambda w: menabuh(w, 1), lambda w: menabuh(w, -1)]),
    dict(kulit=SAWO, busana=[('kemeja_buka', kotak((.62, .12, .10), (.14, .10, .14), (.90, .86, .76))), ('kutang', polos((.86, .85, .82))), ('panjang', denim((.32, .38, .48)))], rambut='rambut1', sandal=(.30, .20, .12), arah=(-14, 12, 0, 0), pose=[lambda w: usap(w, noleh=-10), lambda w: silang(w, noleh=18), teriak, lambda w: lompat(w, lebar=.12)]),
    dict(kulit=GELAP, busana=[('kaus_b', dada_tim()), ('longgar', polos((.24, .23, .20)))], rambut='rambut0', sandal=sandal, arah=(10, 18, 0, 0), pose=[bersandar, lambda w: bersandar(w, -14, 1), lompat, lambda w: tepuk(w, 1.62, .06, buka=.14)]),
    dict(kulit=SAWO, busana=[('kaus', tambah(polos(KUNCI), sablon((.10, .10, .12), 1))), ('kolor', polos((.32, .33, .28)))], rambut='rambut0', topi=1, sandal=(.10, .25, .55), arah=(18, -10, 0, 0), pose=[jongkok, lambda w: jongkok(w, -14, 2), lambda w: lompat(w, lebar=.24), lambda w: jongkok(w, 0, 4)]),
    # bapak-bapak
    dict(kulit=SAWO, busana=[('koko', tambah(polos((.90, .90, .86)), kancing((.8, .8, .75)))), ('sarung', palekat1), ('peci', polos((.07, .065, .075), .15))], rambut='rambut0', kumis=.8, perut=.03, gemuk=1.04, sandal=(.32, .20, .12), arah=(14, -10, 0, 0), pose=[lambda w: belakang(w, noleh=14), lambda w: silang(w, noleh=-10), teriak, lambda w: tepuk(w, buka=.13)]),
    dict(kulit=GELAP, busana=[('kutang', polos((.88, .88, .84))), ('sarung', palekat2)], rambut='rambut0', kumis=.6, perut=.085, gemuk=1.14, kurus=1.05, sandal=sandal, tinggi=.92, arah=(-16, 14, 0, 6), pose=[lambda w: berkacak(w, noleh=-14), lambda w: gantung(tunjuk(w, noleh=16), 'L'), pegang_kepala, lambda w: lompat(w, lebar=.20)]),
    dict(kulit=LEGAM, busana=[('kutang', polos((.80, .78, .70))), ('longgar', polos((.22, .20, .19))), ('caping', anyam), ('handuk', garis((.86, .84, .78), (.70, .30, .26), 9, .7))], rambut='rambut0', kumis=.5, gemuk=.93, tinggi=.91, arah=(12, -14, 0, 0), pose=[lambda w: berkacak(w, noleh=10), santai, lambda w: lompat(w, lebar=.26), lambda w: tepuk(w, buka=.13, dz=.05)]),
    dict(kulit=GELAP, busana=[('kemeja', tambah(batik, kancing((.4, .25, .12)))), ('panjang', polos((.15, .14, .15))), ('peci', polos((.07, .065, .075), .15))], rambut='rambut0', kumis=.9, perut=.06, gemuk=1.08, sandal=(.22, .13, .08), arah=(10, 16, 0, 0), pose=[lambda w: silang(w, noleh=12), lambda w: tunjuk(w, noleh=6), lambda w: lompat(w, lebar=.16), lambda w: tepuk(w, 1.34, .05)]),
    dict(kulit=SAWO, busana=[('kemeja', seragam), ('panjang', polos((.19, .25, .14))), ('topi', polos((.17, .23, .13)))], rambut='rambut0', kumis=1., perut=.04, gemuk=1.05, sandal=(.05, .05, .05), arah=(0, 16, 0, 0), alat=pentungan, pose=[lambda w: belakang(w), lambda w: berkacak(w, noleh=18), lambda w: pinggang(berbendera(w, .5, noleh=-8), 'L'), lambda w: tunjuk(w, noleh=-8)]),
    dict(kulit=SAWO, busana=[('koko', tambah(polos((.78, .76, .66)), kancing((.6, .55, .45)))), ('sarung', palekat3), ('peci', polos((.09, .08, .09), .15))], rambut='rambut0', rambut_warna=UBAN, kumis=.7, jenggot=.7, gemuk=.90, tinggi=.88, sandal=(.32, .20, .12), arah=(12, -6, 0, 0), alat=tongkat, pose=[lambda w: bertongkat(w, noleh=10), lambda w: bertongkat(w, noleh=-14, geser=-.03), lambda w: bertongkat(w).tangan('L', (.36, -.20, 1.72), (.8, .4, 0), 90), lambda w: bertongkat(w).tangan('L', (.42, -.34, 1.45), (.8, .4, 0), 90)]),
    dict(kulit=LEGAM, busana=[('kaus', garis((.20, .24, .34), (.74, .74, .70), 13)), ('sarung', palekat1)], rambut='rambut1', rambut_warna=(.20, .19, .185), kumis=.7, sandal=sandal, perut=.03, buka=.4, arah=(-18, 12, 0, 0), pose=[jongkok, lambda w: jongkok(w, 12, 1), lambda w: jongkok(w, 0, 3), lambda w: jongkok(w, 0, 4)]),
    # ibu-ibu
    dict(kulit=TERANG, busana=[('gamis', polos(KUNCI)), ('jilbab', polos((.93, .90, .84)))], perempuan=1, dada=.02, tinggi=.875, bahu=.93, arah=(14, -12, 0, 0), sandal=(.55, .20, .25), pose=[lambda w: silang(w, noleh=14), lambda w: usap(w, noleh=-12), lambda w: tepuk(w, 1.47, .04, jinjit=.04), lambda w: tepuk(w, 1.33, .12, dz=.03)]),
    dict(kulit=SAWO, busana=[('daster', bunga((.45, .12, .30), ((.96, .80, .30), (.95, .60, .66), (.92, .92, .88)))), ('jilbab_b', polos((.24, .16, .30)))], perempuan=1, dada=.02, gemuk=1.06, tinggi=.87, arah=(-6, 4, 0, 0), sandal=(.80, .70, .20), alat=balita, pose=[lambda w: menggendong(w, noleh=-8), lambda w: menggendong(w, noleh=16), lambda w: menggendong(w, 1), lambda w: menggendong(w, 2)]),
    dict(kulit=GELAP, busana=[('daster', kawung(KUNCI, (.86, .82, .70), (.55, .25, .14), .095))], rambut='sanggul', perempuan=1, dada=.03, perut=.05, gemuk=1.14, tinggi=.86, arah=(16, 6, 0, 0), sandal=(.75, .16, .12), pose=[lambda w: berkacak(w, noleh=12), lambda w: tunjuk(w, noleh=-10), lambda w: lompat(w, lebar=.22), lambda w: tepuk(w, 1.34, .07, dz=.05)]),
    dict(kulit=TERANG, busana=[('gamis', dua(bunga((.90, .86, .80), ((.80, .25, .30), (.30, .40, .60)), .07, 9), polos((.24, .25, .34)), .93)), ('jilbab', polos(KUNCI))], perempuan=1, dada=.015, gemuk=.92, tinggi=.86, bahu=.90, arah=(-14, 12, 0, 0), sandal=(.85, .80, .75), pose=[lambda w: usap(w, noleh=-12), lambda w: silang(w, noleh=14), lambda w: lompat(w, lebar=.10), teriak]),
    dict(kulit=SAWO, busana=[('gamis', bunga(KUNCI, ((.90, .86, .74), (.86, .50, .30)), .10, 3)), ('jilbab_b', polos((.72, .42, .30)))], perempuan=1, dada=.03, gemuk=1.08, tinggi=.87, arah=(16, -14, 0, 0), pose=[lambda w: bersimpuh(w, 10), lambda w: bersimpuh(w, -14, 1), lambda w: bersimpuh(w, 0, 3), lambda w: bersimpuh(w, 0, 2)]),
    dict(kulit=GELAP, busana=[('koko', polos(KUNCI)), ('sarung', kawung((.40, .22, .12), (.88, .76, .54), (.18, .09, .06), .065)), ('jilbab_b', polos((.80, .78, .74)))], perempuan=1, gemuk=.95, tinggi=.83, arah=(10, -10, 0, 0), sandal=(.32, .20, .12), pose=[lambda w: usap(w, tunduk=10, noleh=8), lambda w: belakang(w, tunduk=14, noleh=-8), lambda w: tepuk(w, 1.42, .04), lambda w: tepuk(w, 1.32, .11, tunduk=8)]),
    # anak-anak
    dict(kulit=LEGAM, busana=[('kolor', polos(KUNCI))], rambut='rambut0', arah=(14, -10, 0, 0), pose=[lambda w: berkacak(w, noleh=16), lambda w: pegang_kepala(w, noleh=-10), lambda w: lompat(w, lebar=.26), jongkok_kecil]) | ANAK,
    dict(kulit=SAWO, busana=[('kaus', tambah(polos(KUNCI), sablon((.96, .94, .86), 0))), ('kolor', polos((.20, .24, .40)))], rambut='rambut1', arah=(-16, 14, 0, 0), sandal=(.10, .35, .60), pose=[jongkok, lambda w: jongkok(w, 10, 1), lambda w: lompat(w, lebar=.24), lambda w: jongkok(w, 0, 4)]) | ANAK | dict(tinggi=.70),
    dict(kulit=GELAP, busana=[('kolor', polos(KUNCI))], rambut='rambut0', arah=(16, 8, 0, 0), pose=[lambda w: peluk_lutut(w, 14), lambda w: peluk_lutut(w, -12), lambda w: lompat(w, lebar=.20), lambda w: jongkok(w, 0, 4)]) | ANAK | dict(tinggi=.72),
    dict(kulit=TERANG, busana=[('daster', bunga(KUNCI, ((.90, .30, .36), (.98, .96, .90)), .09, 2))], rambut='kuncir', perempuan=1, arah=(12, -14, 0, 0), sandal=(.90, .45, .60), pose=[lambda w: silang(w, noleh=10), lambda w: belakang(w, noleh=-12), lambda w: lompat(w, lebar=.18), lambda w: tepuk(w, 1.36, .07, dz=.05)]) | ANAK | dict(tinggi=.74),
    dict(kulit=SAWO, busana=[('kaus_b', garis((.92, .90, .84), KUNCI, 11)), ('kolor', polos((.42, .30, .20))), ('topi', polos(KUNCI))], rambut='rambut0', arah=(-12, 16, 0, 0), pose=[lambda w: silang(w, noleh=-10), lambda w: tunjuk(w, noleh=10), lambda w: lompat(w, lebar=.22), jongkok_kecil]) | ANAK | dict(tinggi=.78, kepala=1.18),
    dict(kulit=SAWO, busana=[('kaus_b', garis((.84, .82, .76), (.22, .24, .30), 13)), ('panjang', denim((.16, .22, .34)))], rambut='rambut1', sandal=sandal, tinggi=.92, arah=(8,) * 4, alat=motor_bebek, pose=[lambda w: duduk_motor(w, 0, 14), lambda w: duduk_motor(w, 1, -12), lambda w: duduk_motor(w, 2), lambda w: duduk_motor(w, 3)]),
    # yang berjalan di belakang: empat pose menjadi empat langkah
    dict(kulit=GELAP, busana=[('kaus', polos(KUNCI)), ('kolor', polos((.25, .24, .22))), ('caping', anyam)], rambut='rambut0', kumis=.5, sandal=sandal, jalan=1, arah=(68,) * 4, pose=[lambda w, p=p: jalan(w, p / 4) for p in range(4)]),
    dict(kulit=SAWO, busana=[('gamis', polos(KUNCI)), ('jilbab', polos((.30, .24, .30)))], perempuan=1, tinggi=.87, sandal=sandal, jalan=1, arah=(64,) * 4, pose=[lambda w, p=p: jalan(w, p / 4, .7) for p in range(4)]),
]
def bentuk(P, w):
    """Perut dan dada menggeser semua lapisan bersama-sama, jadi baju tetap di luar kulit."""
    Q = P.copy(); x, y, z = P.T; dep = ss(.04, -.08, y) * ss(.26, .12, np.abs(x)); Q[:, 1] -= dep * (w.get('perut', 0) * np.exp(-((z - 1.06) / .13) ** 2) + w.get('dada', 0) * np.exp(-((z - 1.29) / .07) ** 2) * np.exp(-((np.abs(x) - .075) / .06) ** 2)); return Q
def bagian(w, s, bersorak):
    """Semua lapisan satu orang dalam pose s: [(titik, sisi, warna)]."""
    out = []; nama = [b for b, _ in w['busana']]; jil = any(n.startswith('jilbab') for n in nama); topi_ = next((n for n in nama if n in ('peci', 'topi')), None)
    def pasang(n, cat, saring=None):
        P, F = muat(n); kunci = (n, w.get('perut', 0), w.get('dada', 0)); C = cat(P)
        if saring is not None: F = F[saring(P[F].mean(1))]
        if kunci not in BOBOT: BOBOT[kunci] = bobot(P, .3 if n.startswith(('kaus', 'kem', 'koko', 'kut')) else 1., n[:5] in ('sarun', 'gamis', 'daste')) if n not in ('caping', 'peci', 'topi') and not n.startswith('rambut') else np.eye(len(B), dtype=np.float32)[[B.index('head')] * len(P)]
        out.append((s.kulit(bentuk(P, w), BOBOT[kunci]), F, C))
    tertutup = any(n in ('gamis',) for n in nama); lengan_panjang = any(n in ('gamis', 'koko') for n in nama)
    pasang('badan', cat_kulit(w, w.get('sandal'))); pasang('kepala', cat_wajah(w), (lambda c: ~((np.abs(c[:, 0]) > .069) & (c[:, 1] > -.03))) if jil else None); pasang('tangan', cat_kulit(w))
    if w.get('rambut') and not jil: pasang(w['rambut'], rambut(w.get('rambut_warna', (.055, .045, .04))), (lambda c: c[:, 2] < 1.780 - .1 * (c[:, 1] + .02).clip(-.1, 0)) if topi_ else None)
    for n, c in w['busana']: pasang(n, c)
    kepala = np.eye(len(B))[B.index('head')]; mt = [bola_mata()] + ([mulut()] if bersorak else [])
    for P, F, C in mt: out.append((s.kulit(P, np.tile(kepala, (len(P), 1))), F, C))
    return out
BOBOT = {}
def rakit(w, i):
    s = w['pose'][i](w); L = bagian(w, s, i > 1 and not w.get('jalan'))
    for P, F, C in w.get('alat', lambda s, i: [])(s, i): L.append((P, F, np.tile(V(*C), (len(P), 1)) if np.ndim(C) == 1 else C))
    n = np.cumsum([0] + [len(p) for p, _, _ in L]); P = np.concatenate([p for p, _, _ in L]) @ R('Z', w.get('arah', (0,) * 4)[i]).T * w.get('tinggi', .93); P[:, 2] -= P[:, 2].min()
    return P, np.concatenate([f + k for (_, f, _), k in zip(L, n)]), np.concatenate([c for _, _, c in L])

# ================= RENDER =================
def adegan():
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles; c.device = 'CPU'; c.samples = 48; c.use_denoising = True; c.max_bounces = c.diffuse_bounces = 0      # tanpa pantulan: hijau kunci tidak menulari kulit
    s.render.film_transparent = True; s.view_settings.view_transform = 'Standard'; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'; s.render.filter_size = 1.2
    l = bpy.data.lights.new('m', 'SUN'); l.energy = 3.3; l.color = lin((1, .886, .722)); l.angle = .02; o = bpy.data.objects.new('m', l); o.rotation_euler = Matrix(bingkai(-np.array([18, 16, -17.]), np.array([0, 0, 1.]))[:, [1, 2, 0]].tolist()).to_euler(); s.collection.objects.link(o)
    # langit biru lembut dari atas, pantulan tanah hangat dari bawah
    w = s.world = bpy.data.worlds.new('w'); w.use_nodes = True; n = w.node_tree; g, x, r = [n.nodes.new('ShaderNode' + k) for k in ('TexCoord', 'SeparateXYZ', 'ValToRGB')]; bg = n.nodes['Background']; n.links.new(g.outputs['Generated'], x.inputs[0]); m = n.nodes.new('ShaderNodeMapRange'); m.inputs[1].default_value = -1; n.links.new(x.outputs[2], m.inputs[0]); n.links.new(m.outputs[0], r.inputs[0]); n.links.new(r.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = .8
    e = r.color_ramp.elements; e[0].position, e[0].color = .40, (.46, .33, .22, 1); e[1].position, e[1].color = 1, (.50, .68, 1, 1); q = e.new(.56); q.color = (1, .90, .78, 1)
    k = bpy.data.cameras.new('k'); k.type = 'ORTHO'; k.clip_end = 900; k.ortho_scale = CELL * POSE; o = s.camera = bpy.data.objects.new('k', k); o.rotation_euler = (math.pi / 2 - NAIK, 0, 0); s.collection.objects.link(o)
    s.render.resolution_x, s.render.resolution_y = round(CELL * PPM) * POSE, round(TALL * PPM); m = bpy.data.materials.new('kain'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .8; b.inputs['Specular IOR Level'].default_value = .25; a = m.node_tree.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'C'; m.node_tree.links.new(a.outputs[0], b.inputs['Base Color'])
    return s, m
def potret(nomor):
    s, mat = adegan(); w = WARGA[nomor]; maju = np.array([0, math.cos(NAIK), -math.sin(NAIK)]); atas = np.array([0, math.sin(NAIK), math.cos(NAIK)])
    s.camera.location = (atas * (TALL / 2 - .12) - maju * 20).tolist()
    for i in range(POSE):
        P, F, C = rakit(w, i); P = P + (np.array([(i + .5 - POSE / 2) * CELL, 0, 0]) + maju * 60 * i); me = bpy.data.meshes.new('o'); me.vertices.add(len(P)); me.vertices.foreach_set('co', P.astype(np.float32).ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.astype(np.int32).ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, 4, dtype=np.int32)); me.polygons.foreach_set('use_smooth', np.ones(len(F), bool))
        me.update(calc_edges=True); me.validate(); a = me.attributes.new('C', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[lin(np.clip(C, 0, 1)), np.ones(len(C))].astype(np.float32).ravel()); me.materials.append(mat); s.collection.objects.link(bpy.data.objects.new('o', me))
    s.render.filepath = os.path.join(CACHE, f'warga_{nomor:02d}.png'); bpy.ops.render.render(write_still=True)

def kemas():
    """Potong tiap pose, susun rapat ke satu atlas, dan lebarkan warna ke balik alpha supaya tepi tidak berhalo."""
    N, SELA, kotak_ = 2048, 4, []
    for n in range(len(WARGA)):
        im = bpy.data.images.load(os.path.join(CACHE, f'warga_{n:02d}.png')); w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(h, w, 4)
        for i in range(POSE): c = a[:, i * w // POSE:(i + 1) * w // POSE]; y, x = np.nonzero(c[..., 3] > .1); kotak_.append((n, i, c[y.min():y.max() + 1, x.min():x.max() + 1], w / POSE / 2 - x.min()))
    atlas = np.zeros((N, N, 4), np.float32); puncak = np.zeros(N, int); letak = [[None] * POSE for _ in WARGA]
    for n, i, c, ax in sorted(kotak_, key=lambda k: -k[2].shape[0] - k[2].shape[1]):      # taruh di celah terendah
        h, w = c.shape[0] + SELA, c.shape[1] + SELA; atas = np.lib.stride_tricks.sliding_window_view(puncak, w).max(1); x = int(np.argmin(atas)); y = int(atas[x]); assert y + h <= N, f'atlas penuh di warga {n}: kecilkan PPM'
        puncak[x:x + w] = y + h; atlas[y:y + h - SELA, x:x + w - SELA] = c; letak[n][i] = [x, y, w - SELA, h - SELA, round(ax)]
    print('LOG tinggi terpakai', puncak.max(), 'rata-rata', puncak.mean()); isi, tingkat = np.dstack([atlas[..., :3] * atlas[..., 3:], atlas[..., 3:]]), []
    while len(isi) > 1: tingkat.append(isi); isi = (isi[::2, ::2] + isi[1::2, ::2] + isi[::2, 1::2] + isi[1::2, 1::2]) / 4
    warna = isi[..., :3] / isi[..., 3:]
    for t in tingkat[::-1]: warna = warna.repeat(2, 0).repeat(2, 1); k = np.minimum(t[..., 3:] * 4, 1); warna = warna * (1 - k) + t[..., :3] / np.maximum(t[..., 3:], 1e-6) * k
    atlas[..., :3] = np.where(atlas[..., 3:] > .5, atlas[..., :3], warna); atlas[..., 3] = np.maximum(atlas[..., 3], 1 / 255)      # alpha tidak pernah nol: penyimpan WebP membuang warna di piksel kosong
    im = bpy.data.images.new('penonton', N, N, alpha=True); im.pixels.foreach_set(atlas.ravel()); im.filepath_raw = os.path.join(ROOT, 'public', 'models', 'penonton.webp'); im.file_format = 'WEBP'; im.save(quality=MUTU)
    json.dump(dict(ppm=PPM, ukuran=N, pose=letak), open(os.path.join(ROOT, 'penonton.json'), 'w'), separators=(',', ':')); print('LOG', os.path.getsize(im.filepath_raw) // 1024, 'KB', len(WARGA), 'warga')

pilih = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else ''
for n in [int(k) for k in pilih.split(',')] if pilih and pilih != 'kemas' else [] if pilih else range(len(WARGA)): potret(n)
if pilih in ('', 'kemas'): kemas()
