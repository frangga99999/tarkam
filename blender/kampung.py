"""Lapangan kampung: gawang bambu, jaring, bola, rumah, warung, motor, pohon, dan tekstur tanah.
Jalankan: blender -b --python blender/kampung.py [-- --tanah]   (--tanah: tekstur rumput & tanah saja)
Koordinat ditulis seperti Three.js (y ke atas) lalu diubah ke Blender saat mesh dibuat."""
import bpy, math, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'public', 'models')
bpy.ops.wm.read_factory_settings(use_empty=True)
rng = np.random.default_rng(4)
GH, GW, GD = 2.44, 3.66, 2.      # gawang: tinggi, setengah lebar, dalam; sama dengan game.js

# ---------- tekstur tanah: dua ubin tanpa sambungan. *_nh: normal di RG, ketinggian di B ----------
def tanah():
    N = 1024; f = np.fft.fftfreq(N) * N; fr = np.hypot(*np.meshgrid(f, f)); fr[0, 0] = 1
    def noise(beta, lo=1, hi=N, seed=0):
        """Derau berulang di tepi ubin; lo..hi: jumlah gelombang per ubin."""
        r = np.random.default_rng(seed).normal(size=(N, N)); s = np.fft.fft2(r) * fr ** -beta * (fr >= lo) * (fr <= hi)
        n = np.real(np.fft.ifft2(s)); return (n - n.mean()) / n.std()
    blur = lambda a, px: np.real(np.fft.ifft2(np.fft.fft2(a) * np.exp(-2 * (np.pi * fr * px / N) ** 2)))
    def save(name, rgb, q=80):
        im = bpy.data.images.new(name, N, N); im.colorspace_settings.name = 'Non-Color'
        im.pixels.foreach_set(np.dstack([np.clip(rgb, 0, 1), np.ones((N, N))])[::-1].astype(np.float32).ravel())
        s = bpy.context.scene.render.image_settings; s.file_format = 'WEBP'; s.quality = q; s.color_mode = 'RGB'
        bpy.context.scene.view_settings.view_transform = 'Raw'; im.save_render(os.path.join(OUT, name + '.webp'), quality=q)
    srgb = lambda c: np.where(c < .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - .055)
    yy, xx = np.mgrid[0:N, 0:N].astype(float)
    r = np.random.default_rng(5)

    # Tanah liat kering, ubin 2,4 m: gumpalan, retak halus, kerikil, bekas pul sepatu, dan serpih rumput kering.
    px = N / 2.4; h = noise(1.5, 5, 60, 1) * .0026 + noise(1.1, 40, 400, 2) * .0011
    crack = np.abs(noise(1.5, 6, 70, 3)); h -= np.exp(-(crack / .035) ** 2) * .0022 * (blur(noise(1, 1, 8, 4), 6) > .1)
    tone = noise(1.2, 5, 40, 6) * .5 + noise(.7, 60, 500, 7) * .5
    C = np.array([.330, .178, .098]) * (1 + .16 * tone)[..., None]
    C = C + (np.array([.47, .315, .20]) - C) * np.clip(blur(h, 3) / .007 + .22, 0, .6)[..., None]   # puncak gumpalan berdebu pucat
    def stamp(x, y, R):
        i = np.arange(int(y - R) - 1, int(y + R) + 2); j = np.arange(int(x - R) - 1, int(x + R) + 2)
        return np.ix_(i % N, j % N), (j[None] - x), (i[:, None] - y)
    for _ in range(520):  # bekas pul: cekungan kecil bergerombol
        cx, cy = r.uniform(0, N, 2); a = r.uniform(0, 6.3)
        for k in range(r.integers(1, 5)):
            x, y = cx + math.cos(a) * k * 9, cy + math.sin(a) * k * 9; ix, dx, dy = stamp(x, y, 8); h[ix] -= .0024 * np.exp(-(dx ** 2 + dy ** 2) / 7) - .0011 * np.exp(-((np.hypot(dx, dy) - 5) / 1.6) ** 2)
    for _ in range(2600):  # kerikil
        R = min(1 + r.exponential(.9), 6) if r.random() < .97 else r.uniform(4, 8); x, y = r.uniform(0, N, 2); a = r.uniform(0, 3.2); e = r.uniform(.6, 1)
        ix, dx, dy = stamp(x, y, R + 1); u, v = dx * math.cos(a) + dy * math.sin(a), (dy * math.cos(a) - dx * math.sin(a)) / e
        d = 1 - (u * u + v * v) / R ** 2; m = np.clip(d * R * .5, 0, 1); top = h[ix] + np.sqrt(np.clip(d, 0, 1)) * R / px * .55
        h[ix] = np.where(d > 0, top, h[ix]); g = r.uniform(.13, .33); c = np.array([g * 1.2, g * r.uniform(.8, .95), g * r.uniform(.5, .8)]); C[ix] = C[ix] * (1 - m[..., None]) + c * m[..., None]
    for _ in range(1500):  # serpih rumput kering
        x, y = r.uniform(0, N, 2); a = r.uniform(0, 3.2); L = r.uniform(5, 20); ix, dx, dy = stamp(x, y, L)
        u, v = dx * math.cos(a) + dy * math.sin(a), dy * math.cos(a) - dx * math.sin(a) + (dx * dx) * r.uniform(-.004, .004)
        m = np.clip(1.25 - np.abs(v), 0, 1) * (np.abs(u) < L * .9); h[ix] += m * .0014; C[ix] = C[ix] * (1 - m[..., None] * .8) + np.array([.50, .40, .20]) * r.uniform(.5, 1.1) * m[..., None] * .8
    ao = np.clip(1 + (h - blur(h, 5)) / .0045 * .32 + (h - blur(h, 22)) / .008 * .18, .3, 1.35)
    gx, gy = [(np.roll(h, -1, a) - np.roll(h, 1, a)) * px / 2 for a in (1, 0)]
    nrm = np.stack([-gx, gy, np.ones_like(h)], -1); nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True)
    hh = np.clip((h - np.percentile(h, 1)) / (np.percentile(h, 99) - np.percentile(h, 1)), 0, 1)
    save('tanah_color', srgb(np.clip(C * ao[..., None], 0, 1)), 78); save('tanah_nh', np.dstack([nrm[..., :2] * .5 + .5, hh]), 58)

    # Rumput kampung, ubin 1,6 m: helai asli dirender dari atas, bergerombol, campur hijau, zaitun, dan jerami.
    T = 1.6; M = 66000; x, z = r.uniform(0, T, (2, M)); at = lambda n: n[(z / T * N).astype(int) % N, (x / T * N).astype(int) % N]
    clump = at(noise(1.0, 5, 30, 11)); keep = r.uniform(0, 1, M) < np.clip(.70 + clump * .26, .12, 1); tn = at(noise(1.0, 3, 14, 12))
    x, z, clump, tn = x[keep], z[keep], clump[keep], tn[keep]; M = len(x)
    a = r.uniform(0, 6.283, M); H = r.uniform(.014, .040, M) * np.clip(1 + clump * .28, .5, 1.6); wd = r.uniform(.0013, .0032, M); lean = r.uniform(.5, 1.7, M) * H
    mix = np.clip(r.normal(.42, .26, M) + tn * .17, 0, 1)[:, None]; flat = r.uniform(0, 1, M) < .16; H[flat] = .004; lean[flat] = r.uniform(.03, .07, flat.sum()); mix[flat] = r.uniform(.75, 1, (flat.sum(), 1))
    pal = np.array([[.070, .110, .018], [.170, .185, .038], [.345, .285, .095], [.500, .390, .180]]); k = np.clip(mix * 3, 0, 2.999); ki = k[:, 0].astype(int); tipc = pal[ki] + (pal[ki + 1] - pal[ki]) * (k - ki[:, None])
    tipc *= r.uniform(.75, 1.2, (M, 1)); VV, CC = [], []
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            q = (x + i * T > -.09) & (x + i * T < T + .09) & (z + j * T > -.09) & (z + j * T < T + .09)
            X, Z, A, HH, W, L = x[q] + i * T, z[q] + j * T, a[q], H[q], wd[q], lean[q]; dx, dz = np.cos(A), np.sin(A); rows, cs = [], []
            for s, ww in ((0, .8), (.4, 1), (.75, .7), (1, .05)):
                cx, cz, cy = X + dx * L * s * s, Z + dz * L * s * s, HH * s * (1 - .3 * s) + .001
                rows += [np.stack([cx + dz * W * ww * k_, cz - dx * W * ww * k_, cy], -1) for k_ in (1, -1)]; cs += [np.c_[tipc[q] * (.30 + .70 * min(s * 1.5, 1)), np.ones(q.sum())]] * 2
            VV.append(np.stack(rows, 1)); CC.append(np.stack(cs, 1))
    VV, CC = np.concatenate(VV).reshape(-1, 3), np.concatenate(CC).reshape(-1, 4); b = np.arange(len(VV) // 8)[:, None] * 8
    me = bpy.data.meshes.new('h'); me.from_pydata(VV.tolist(), [], np.concatenate([b + [[2 * s, 2 * s + 1, 2 * s + 3, 2 * s + 2]] for s in range(3)]).tolist())
    me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', CC.astype(np.float32).ravel())
    o = bpy.data.objects.new('h', me); bpy.context.collection.objects.link(o)
    bpy.ops.mesh.primitive_plane_add(size=T * 1.3, location=(T / 2, T / 2, 0)); soil = bpy.context.object
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 28; sc.render.resolution_x = sc.render.resolution_y = N; sc.view_settings.view_transform = 'Raw'
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = T; co = bpy.data.objects.new('c', cam); co.location = (T / 2, T / 2, 1); bpy.context.collection.objects.link(co); sc.camera = co
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1.35
    def shade(ob, build):
        m = bpy.data.materials.new('m'); m.use_nodes = True; build(m.node_tree); ob.data.materials.clear(); ob.data.materials.append(m)
    def warna(nt):
        c = nt.nodes.new('ShaderNodeVertexColor'); c.layer_name = 'Color'; nt.links.new(c.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color']); nt.nodes['Principled BSDF'].inputs['Roughness'].default_value = .8
    def polos(nt): nt.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.17, .10, .055, 1)
    def bidang(nt):  # normal ke RG, ketinggian ke B
        g = nt.nodes.new('ShaderNodeNewGeometry'); s, p = nt.nodes.new('ShaderNodeSeparateXYZ'), nt.nodes.new('ShaderNodeSeparateXYZ'); c = nt.nodes.new('ShaderNodeCombineXYZ'); e = nt.nodes.new('ShaderNodeEmission')
        nt.links.new(g.outputs['Normal'], s.inputs[0]); nt.links.new(g.outputs['Position'], p.inputs[0])
        for i, (src, mul, add) in enumerate(((s.outputs[0], .5, .5), (s.outputs[1], .5, .5), (p.outputs[2], 26, 0))):
            q = nt.nodes.new('ShaderNodeMath'); q.operation = 'MULTIPLY_ADD'; q.inputs[1].default_value = mul; q.inputs[2].default_value = add; nt.links.new(src, q.inputs[0]); nt.links.new(q.outputs[0], c.inputs[i])
        nt.links.new(c.outputs[0], e.inputs[0]); nt.links.new(e.outputs[0], nt.nodes['Material Output'].inputs[0])
    def render():
        sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_mode = 'RGB'; p = os.path.join(HERE, '.cache', 'rumput.exr'); os.makedirs(os.path.dirname(p), exist_ok=True)
        sc.render.filepath = p; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(p, check_existing=False); im.colorspace_settings.name = 'Non-Color'
        px_ = np.empty(N * N * 4, np.float32); im.pixels.foreach_get(px_); os.remove(p); return px_.reshape(N, N, 4)[::-1, :, :3]
    shade(o, warna); shade(soil, polos); save('rumput_color', srgb(np.clip(render() * 1.15, 0, 1)), 76)
    sc.cycles.samples = 12; sc.cycles.use_denoising = False; shade(o, bidang); shade(soil, bidang); save('rumput_nh', render(), 55)

if '--tanah' in sys.argv: tanah(); sys.exit()

# ---------- kantong mesh: semua bentuk dikumpulkan sebagai larik, bayangan sudut dipanggang ke warna titik ----------
# Petak atlas (satuan 256 px dari 2048, x y w h, dari kiri atas). Harus sama dengan PETAK di lukis.js
PETAK = dict(bambu=(0, 0, 1, 2), cat=(1, 0, 1, 2), papan=(2, 0, 2, 2), genteng=(4, 0, 2, 2), tembok=(6, 0, 2, 2), daun=(0, 2, 2, 2), pisang=(2, 2, 1, 2), bilah=(3, 2, 1, 1), liar=(3, 3, 1, 1),
             pintu=(4, 2, 1, 2), jendela=(5, 2, 1, 1), seng=(5, 3, 1, 1), terpal=(6, 2, 2, 2), kelapa=(0, 4, 1, 1), kulit=(1, 4, 1, 1), polos=(2, 4, 1, 1), beton=(3, 4, 1, 1), roda=(4, 4, 1, 1), mesin=(5, 4, 1, 1),
             jajan=(6, 4, 2, 1), jemuran=(0, 5, 2, 1), kering=(2, 5, 1, 1), anyam=(3, 5, 1, 1), etalase=(4, 5, 2, 1), toples=(6, 5, 1, 1), kardus=(7, 5, 1, 1))
pp = lambda t: 1 - np.abs(np.mod(t, 2) - 1)      # bolak-balik, supaya petak atlas bisa diulang tanpa sambungan
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def uvat(reg, u, v, m=.02):
    x, y, w, h = PETAK[reg]; u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
    return np.stack([(x + m + u * (w - 2 * m)) / 8, 1 - (y + h - m - v * (h - 2 * m)) / 8], -1).reshape(-1, 2)
def lin(h): c = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255; return np.where(c < .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
W = np.ones(3)
class Kantong:
    def __init__(s): s.v, s.f, s.uv, s.c, s.a, s.nr, s.n = [], [], [], [], [], [], 0
    def add(s, P, F, uv, c=W, angin=(0, 0), nr=None):
        P = np.asarray(P, float).reshape(-1, 3); m = len(P); F = np.asarray(F, int)
        s.v.append(P); s.f += (F + s.n).tolist(); s.uv.append(uv); s.c.append(np.broadcast_to(c, (m, 3)) * 1.); s.a.append(np.broadcast_to(np.asarray(angin, float), (m, 2)) * 1.)
        s.nr.append(np.full((m, 3), np.nan) if nr is None else np.broadcast_to(nr, (m, 3))); s.n += m; return s
    def all(s): return [np.concatenate(x) for x in (s.v, s.uv, s.c, s.a, s.nr)]
    def put(s, o, p=(0, 0, 0), ry=0, k=1., c=W, rx=0, rz=0):
        """Tempel kantong lain: putar (z, x, lalu y), skala, geser."""
        cy, sy, cx, sx, cz, sz = math.cos(ry), math.sin(ry), math.cos(rx), math.sin(rx), math.cos(rz), math.sin(rz)
        R = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]) @ np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
        v, uv, col, a, nr = o.all(); s.v.append((v * k) @ R.T + np.asarray(p, float)); s.f += [[i + s.n for i in f] for f in o.f]; s.uv.append(uv); s.c.append(col * c); s.a.append(a); s.nr.append(nr @ R.T); s.n += len(v); return s
    def normals(s, v, nr):
        n = np.zeros_like(v)
        for k in (3, 4):
            F = np.array([f for f in s.f if len(f) == k], int).reshape(-1, k)
            if len(F): fn = np.cross(v[F[:, 2]] - v[F[:, 0]], v[F[:, k - 1]] - v[F[:, 1]]) if k == 4 else np.cross(v[F[:, 1]] - v[F[:, 0]], v[F[:, 2]] - v[F[:, 0]]); [np.add.at(n, F[:, i], fn) for i in range(k)]
        return np.where(np.isnan(nr), unit(n), nr)
    def build(s, name, ao=1.2, kuat=.75, lantai=True, naungan=None):      # naungan: kantong lain yang ikut menghalangi cahaya
        v, uv, c, a, nr = s.all(); n = s.normals(v, nr)
        if ao:
            from mathutils.bvhtree import BVHTree
            vv, ff = v.tolist(), list(s.f)
            if naungan: ff += [[i + len(vv) for i in f] for f in naungan.f]; vv += naungan.all()[0].tolist()
            if lantai: ff.append([len(vv) + i for i in range(4)]); vv += [[-300, 0, -300], [-300, 0, 300], [300, 0, 300], [300, 0, -300]]
            t = BVHTree.FromPolygons(vv, ff); K = 24; i = np.arange(K) + .5; ph = i * 2.39996; r = np.sqrt(i / K); D = np.stack([r * np.cos(ph), r * np.sin(ph), np.sqrt(1 - r * r)], -1)
            up = np.where(np.abs(n[:, 1:2]) < .9, [[0, 1., 0]], [[1., 0, 0]]); tx = unit(np.cross(up, n)); ty = np.cross(n, tx); dark = np.zeros(len(v))
            for q in range(len(v)):
                o = v[q] + n[q] * .012; dirs = D @ np.stack([tx[q], ty[q], n[q]])
                for d in dirs:
                    h = t.ray_cast(o, d, ao)
                    if h[0] is not None: dark[q] += 1 - (h[3] / ao) ** 1.5
            c = c * (1 - kuat * dark / K)[:, None]
        me = bpy.data.meshes.new(name); me.from_pydata(np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1).tolist(), [], s.f); me.update()
        idx = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', idx)
        me.uv_layers.new(name='UVMap').data.foreach_set('uv', uv[idx].astype(np.float32).ravel())
        if a.any(): me.uv_layers.new(name='Angin').data.foreach_set('uv', np.stack([a[:, 0], 1 - a[:, 1]], 1)[idx].astype(np.float32).ravel())
        me.color_attributes.new('Color', 'BYTE_COLOR', 'POINT').data.foreach_set('color', np.c_[np.clip(c, 0, 1), np.ones(len(c))].astype(np.float32).ravel())
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.normals_split_custom_set_from_vertices(np.stack([n[:, 0], -n[:, 2], n[:, 1]], 1).tolist())
        o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); print('SEGITIGA', name, sum(len(f) - 2 for f in s.f), 'titik', len(v), flush=True); return o

def grid(b, P, uv, c=W, angin=(0, 0), flip=False, nr=None):
    n, m = P.shape[:2]; i = np.arange(n * m).reshape(n, m); f = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
    c, angin = [q.reshape(-1, k) if np.ndim(q) == 3 else q for q, k in ((np.asarray(c), 3), (np.asarray(angin), 2))]
    return b.add(P, f[:, ::-1] if flip else f, uv, c, angin, nr)
def pipe(b, pts, r, reg='polos', n=8, c=W, per=1., tutup=False, u0=None, angin=(0, 0)):
    """Pipa mengikuti titik-titik dengan kerangka paralel; per: panjang (meter) satu petak tekstur."""
    p = np.asarray(pts, float); t = unit(np.gradient(p, axis=0)); u = np.cross(t[0], (0, 0, 1.) if abs(t[0][2]) < .9 else (0, 1., 0)); r = np.broadcast_to(r, len(p)); rings = []
    a = np.linspace(0, 2 * np.pi, n + 1) + (rng.uniform(0, 6.3) if u0 is None else u0)
    for q, d, k in zip(p, t, r): u = u - d * (u @ d); u /= np.linalg.norm(u); w = np.cross(d, u); rings.append(q + k * (np.cos(a)[:, None] * u + np.sin(a)[:, None] * w))
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; P = np.array(rings); c = np.asarray(c)
    grid(b, P, uvat(reg, pp(np.linspace(0, 2, n + 1))[None], pp(L / per)[:, None]), np.repeat(c[:, None], n + 1, 1) if c.ndim == 2 else c, angin, flip=True)
    for e, s in (((0, 1), (-1, -1)) if tutup else ()):
        b.add(np.r_[P[s if e else 0][:-1], [p[s if e else 0]]], [((i + 1) % n, i, n) if not e else (i, (i + 1) % n, n) for i in range(n)], uvat(reg, np.full(n + 1, .5), .5), np.r_[np.repeat([(c[s] if e else c[0]) if c.ndim == 2 else c], n, 0) * .95, [np.array([.25, .2, .14])]], angin)
    return b
def box(b, c, s, reg='polos', col=W, ry=0, m=1.5, rx=0, rz=0, angin=(0, 0)):
    """Kotak; m: meter per petak, jadi serat kayu dan noda berukuran wajar."""
    h = np.array(s) / 2; t = Kantong(); o = rng.uniform(0, .5, 2)
    for ax in range(3):
        for sg in (-1, 1):
            i, j = [(2, 1), (0, 2), (0, 1)][ax]; e = np.zeros((4, 3)); e[:, ax] = sg * h[ax]; e[:, i] = h[i] * np.array([-1, 1, 1, -1]); e[:, j] = h[j] * np.array([-1, -1, 1, 1])
            uv = np.array([[0, 0], [1, 0], [1, 1], [0, 1]]) * (np.minimum(np.array([s[i], s[j]]) / m, 1) if m else 1)
            if m and s[j] < s[i]: uv = uv[:, ::-1]
            f = [0, 1, 2, 3]; nn = np.cross(e[1] - e[0], e[2] - e[0])[ax] * sg; t.add(e, [f if nn > 0 else f[::-1]], uvat(reg, *(uv + (np.minimum(o, 1 - uv.max(0)) if m else 0)).T), col, angin)
    return b.put(t, c, ry, rx=rx, rz=rz)
def lathe(b, prof, c=W, reg='polos', n=12, p=(0, 0, 0), per=.5):
    a = np.linspace(0, 2 * np.pi, n + 1); q = np.asarray(prof, float); P = np.stack([q[:, :1] * np.cos(a), np.repeat(q[:, 1:2], n + 1, 1), q[:, :1] * np.sin(a)], -1) + np.asarray(p, float); c = np.asarray(c)
    return grid(b, P, uvat(reg, pp(np.linspace(0, 2, n + 1))[None], pp(np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))] / per)[:, None]), np.repeat(c[:, None], n + 1, 1) if c.ndim == 2 else c, flip=np.sum((q[1:, 0] + q[:-1, 0]) ** 2 * np.diff(q[:, 1])) < 0)   # muka selalu ke luar, ke mana pun arah profilnya
def loft(b, sec, c=W, n=10, reg='polos', e=2.6):
    """Selubung dari penampang superelips: (x, y, z, setengah lebar z, setengah tinggi y)."""
    a = np.linspace(0, 2 * np.pi, n + 1); s, k = np.sin(a), np.cos(a); f = lambda v: np.sign(v) * np.abs(v) ** (2 / e); q = np.asarray(sec, float)
    P = np.stack([np.repeat(q[:, :1], n + 1, 1), q[:, 1:2] + f(s) * q[:, 4:5], q[:, 2:3] + f(k) * q[:, 3:4]], -1); grid(b, P, uvat(reg, pp(np.linspace(0, 2, n + 1))[None], np.linspace(0, 1, len(q))[:, None]), c)
    for i, r in ((0, (0, 1)), (-1, (1, 0))): b.add(np.r_[P[i][:-1], [P[i][:-1].mean(0)]], [((j + r[0]) % n, (j + r[1]) % n, n) for j in range(n)], uvat(reg, np.full(n + 1, .5), .5), c)
    return b
def card(b, P, reg, c=W, angin=0., nr=None, uv=None):
    """Lembar segi empat (kiri bawah, kanan bawah, kanan atas, kiri atas); angin: kekuatan goyang per titik."""
    a = np.stack([np.broadcast_to(angin, 4), np.full(4, rng.uniform(0, 1))], -1); u = np.array([[0, 0], [1, 0], [1, 1], [0, 1.]]) if uv is None else np.asarray(uv, float)
    return b.add(P, [(0, 1, 2, 3)], uvat(reg, u[:, 0], u[:, 1]), c, a, nr)

PX, PZ = 56.5, -37.4      # pagar: |x| di belakang gawang, z di sisi jauh
BAMBU, TUA = lin('#c9b27c'), lin('#a08a5c'); RAFIA = [lin(h) for h in ('#d8d2c2', '#c9463a', '#2f63b8', '#d9cda6')]; KARET = lin('#1b1a1a')
def bambu(b, p0, p1, r0, r1=None, reg='bambu', c=None, n=8, halus=0, lengkung=0., tutup=True):
    """Batang bambu berbuku-buku; halus 2 untuk gawang (dilihat dari 3 m), 1 untuk pagar, 0 untuk latar."""
    p0, p1 = np.asarray(p0, float), np.asarray(p1, float); r1 = r0 * .85 if r1 is None else r1; L = np.linalg.norm(p1 - p0); c = (TUA + (BAMBU - TUA) * rng.uniform(.3, 1)) * rng.uniform(.85, 1.1) if c is None else c
    s = np.cumsum(rng.uniform(.24, .36, int(L / .22) + 2)); s = s[s < L - .04]; k, rr = [0.], [1.]
    for q in s:
        for d, g in ((-.025, 1.), (-.006, 1.11), (.006, 1.07), (.03, 1.)) if halus == 2 else ((0, 1.12),) if halus else (): k.append(q + d); rr.append(g)
    if not halus: k += [L * .5]; rr += [1.]
    k, rr = np.array(k + [L]), np.array(rr + [1.]); t = k / L; side = unit(np.cross(p1 - p0, (.3, 1, .2)) + 1e-6); pts = p0 + (p1 - p0) * t[:, None] + side * (np.sin(t * np.pi) * lengkung)[:, None]
    if halus == 2: pts += np.cumsum(rng.normal(0, .0012, pts.shape), 0)
    return pipe(b, pts, (r0 + (r1 - r0) * t) * rr, reg, n, c, .62, tutup)
def lilit(b, p, arah, r, n=5, w=.012, c=None, tebal=.006, seg=9, sisi=4):
    """Lilitan tali pada batang: beberapa gelang berdempetan yang agak miring."""
    d = unit(np.asarray(arah, float)); u = unit(np.cross(d, (.3, .2, 1) if abs(d[2]) < .9 else (0, 1, 0))); v = np.cross(d, u); a = np.linspace(0, 2 * np.pi, seg + 1)
    for i in range(n):
        m = rng.normal(0, .25); q = np.asarray(p, float) + d * ((i - n / 2) * w) + (r + tebal * .7 + rng.uniform(0, .003)) * (np.cos(a)[:, None] * u + np.sin(a)[:, None] * v) + np.outer(np.cos(a) * m * w * 1.5, d)
        pipe(b, q, tebal, 'polos', sisi, (RAFIA[0] if c is None else c) * rng.uniform(.7, 1.05), u0=0)
    return b
def tali(b, p0, p1, sag=.1, r=.006, c=RAFIA[3], n=7, seg=4):
    t = np.linspace(0, 1, n)[:, None]; p = np.asarray(p0, float) * (1 - t) + np.asarray(p1, float) * t; p[:, 1] -= sag * 4 * (t * (1 - t))[:, 0]; pipe(b, p, r, 'polos', seg, c, u0=0); return p

# ---------- gawang bambu (mulut di x=0 menghadap -x, jaring ke +x) ----------
def gawang():
    b = Kantong(); putih = lambda k: W * k; GA = .62 * GD      # GA: dalamnya rangka di ketinggian palang
    def ikat(p, arah, r, silang=None):   # tali rafia, lalu karet ban di sebagian sambungan
        lilit(b, p, arah, r, 6, .012, RAFIA[0]); lilit(b, np.asarray(p) + unit(np.asarray(arah, float)) * .055, arah, r, 2, .02, KARET, tebal=.009)
        if silang is not None:
            for i in range(4):
                for s in (-1, 1): lilit(b, p, unit(np.asarray(arah, float) * .8 + s * np.asarray(silang, float)) , r * 1.38, 1, .01, RAFIA[0] * rng.uniform(.8, 1), seg=10, sisi=3)
    for s in (-1, 1):
        z = s * (GW + .055); kotor = lin('#a9774f')
        bambu(b, (0, -.05, z), (rng.uniform(-.015, .015), GH + .30, z + s * .012), .058, .050, 'cat', putih(1.), 12, 2, .012)
        ikat((-.045, GH + .02, z), (0, 1, 0), .062, (0, 0, 1))
        # rangka belakang: tiang miring, palang samping, dan penyangga
        bambu(b, (GD + .03, -.05, z * 1.01), (GA, GH - .02, z), .030, .024, n=9, halus=1); bambu(b, (.02, GH - .06, z + s * .05), (GA + .19, GH - .10, z + s * .03), .026, .021, n=9, halus=1)
        bambu(b, (.03, .06, z + s * .04), (GD + .16, .05, z + s * .05), .024, .02, n=8, halus=1); bambu(b, (.05, 1.15, z + s * .06), (GD + .32, -.03, z + s * .30), .022, .018, n=8, halus=1)
        lilit(b, (GA + .015, GH - .09, z + s * .01), (0, 1, 0), .034, 6, .011, RAFIA[1]); lilit(b, (.05, GH - .07, z), (0, 1, 0), .064, 5, .012, KARET, tebal=.008); lilit(b, (GD, .06, z + s * .02), (0, 1, 0), .034, 5, .011, RAFIA[0])
        lilit(b, (.05, 1.12, z + s * .01), (0, 1, 0), .062, 6, .011, RAFIA[2])
        for q in ((-.06, 1.52, .04), (.05, .35, -.06)): tali(b, (q[0], q[1], z), (q[0] - .02, q[1] - .13, z + q[2]), .0, .004, RAFIA[0], 4, 3)  # sisa simpul terjuntai
        for x, r in ((.10, .07), (-.09, .05), (GD + .05, .08)): lathe(b, [(0, .75 * r), (r * .7, .6 * r), (r, .1 * r), (r * .9, -.02)], W * .32, 'beton', 7, (x, 0, z + s * rng.uniform(-.05, .08)))  # batu pengganjal
    bambu(b, (-.055, GH + .02, -GW - .34), (-.055, GH + .035, GW + .30), .054, .047, 'cat', putih(1.), 12, 2, -.02)
    bambu(b, (GA + .025, GH - .07, -GW - .22), (GA + .015, GH - .075, GW + .26), .027, .022, n=9, halus=1); bambu(b, (GD + .05, .035, -GW - .2), (GD + .04, .035, GW + .15), .025, .021, n=8, halus=1, lengkung=.02)
    # cat luntur kena lumpur di kaki tiang
    for P, c in zip(b.v, b.c): m = np.clip(1 - P[:, 1:2] / .34, 0, 1) ** 1.3 * .62; c[:] = c * (1 - m) + lin('#8f6746') * m
    b.build('Goal', .5, .7)

    # Jaring ikan tua: digantung di palang, disampirkan di rangka belakang, melorot, ujungnya tergeletak di tanah.
    j = Kantong(); back = lambda y: np.interp(y, [0, .06, .55, 1.22, 2., GH], np.array([.987, .98, .913, .80, .68, .62]) * GD)
    prof = np.array([(x, GH - .015 - .17 * math.sin(math.pi * x / GA) ** 1.0 - .04 * x) for x in np.linspace(.0, GA, 10)] + [(float(back(y)), y) for y in np.linspace(GH - .16, .02, 18)]); K = len(prof)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(prof, axis=0), axis=1))]; Z, k = np.meshgrid(np.linspace(-GW, GW, 59), np.arange(K), indexing='ij'); P = np.stack([prof[k, 0], prof[k, 1], Z], -1)
    kait = np.abs(np.sin((Z + .13 * np.sin(Z * 2.1)) * math.pi / .62)); mid = 1 - np.abs(Z / GW) ** 4; atas = k < 10; t = np.clip((k - 9) / 17, 0, 1)
    P[..., 1] -= np.where(atas, mid * (.05 + .035 * np.sin(Z * 2.3 + 1)) * np.sin(np.pi * k / 9) + kait * .045 * np.exp(-k * .9), kait * .05 * np.exp(-t * 14))
    P[..., 0] += np.where(~atas, mid * (.13 * np.sin(np.pi * t) + .028 * np.sin(Z * 4.1 + k * .5) * np.sin(np.pi * t)) + .05 * np.sin(Z * 7 + 1) * t ** 6, 0); P[..., 1] = np.maximum(P[..., 1], .012 + .01 * np.sin(Z * 9))
    lapuk = lambda P: .80 + .16 * np.sin(P[..., 2] * 1.7 + P[..., 1] * 2.2)[..., None] - .22 * np.clip(1 - P[..., 1:2] / .45, 0, 1)
    def warna(P, tambal):  # tambalan: potongan jaring lain, warnanya beda
        c = lapuk(P) * lin('#e9e4d2')
        for (a, y, w, h, col) in tambal: m = (np.abs(P[..., 2] - a) < w) & (np.abs(P[..., 1] - y) < h) & (P[..., 0] > .3); c = np.where(m[..., None], lin(col) * lapuk(P), c)
        return c
    grid(j, P, np.stack([Z, s[k]], -1).reshape(-1, 2), warna(P, [(-2.1, 1.25, .46, .38, '#5f9fd0'), (1.55, .60, .55, .36, '#d98a4a'), (.45, 1.80, .26, .24, '#7fb48a')]), flip=True)
    for sd in (-1, 1):
        T, Y = np.meshgrid(np.linspace(0, 1, 13), np.linspace(.015, GH - .10, 18), indexing='ij'); X = T * back(Y); bow = np.sin(np.pi * T) * np.sin(np.pi * np.clip(Y / GH, 0, 1))
        Q = np.stack([X, Y - .13 * np.sin(np.pi * T) * (Y / GH) ** 3 + .02 * (Y < .05) * np.abs(np.sin(X * 9)), sd * (GW + .02 + .07 * bow + .02 * np.sin(X * 6 + Y * 3) * bow)], -1)
        grid(j, Q, np.stack([X, Y], -1).reshape(-1, 2), warna(Q, []), flip=sd > 0)
    j.build('Net', 0)

def bola():
    """Bola 32 panel: tiap panel punya tepi sendiri yang turun ke alur jahitan, jadi garisnya tajam tanpa mesh rapat."""
    f = (1 + 5 ** .5) / 2; V = unit(np.array([(s1 * a, s2 * b, 0) for a, b in ((1, f),) for s1 in (-1, 1) for s2 in (-1, 1)] + [(0, s1, s2 * f) for s1 in (-1, 1) for s2 in (-1, 1)] + [(s2 * f, 0, s1) for s1 in (-1, 1) for s2 in (-1, 1)])); b = Kantong()
    dekat_ = lambda i: [j for j in range(12) if j != i and V[i] @ V[j] > .4]; r = np.random.default_rng(8); D = unit(r.normal(size=(26, 3)))
    segi = [(V[i], [V[i] * 2 / 3 + V[j] / 3 for j in dekat_(i)], W * .03) for i in range(12)]
    segi += [(V[i] + V[j] + V[k], [V[a] * 2 / 3 + V[c] / 3 for a, c in ((i, j), (j, i), (j, k), (k, j), (k, i), (i, k))], np.array([.80, .79, .74])) for i in range(12) for j in dekat_(i) for k in dekat_(j) if i < j < k and k in dekat_(i)]
    for c, sudut, w in segi:
        c = unit(c); u = unit(sudut[0] - c * (sudut[0] @ c)); v = np.cross(c, u); sudut.sort(key=lambda q: math.atan2(q @ v, q @ u)); n = len(sudut); tepi = np.array([sudut[i // 4] * (1 - i % 4 / 4) + sudut[(i // 4 + 1) % n] * (i % 4 / 4) for i in range(n * 4)] + [sudut[0]]); m = tepi.mean(0)
        t = np.array([0, .35, .70, .93, .97, 1.])[:, None, None]; P = unit(m * (1 - t) + tepi * t); noda = np.clip((np.max(P @ D.T, -1) - .93) / .07, 0, 1)[..., None] * .5 + .12 * (np.sin(P @ [9, 4, 7]) > .2)[..., None]
        C = (w * (1 - noda) + lin('#a8784f') * noda) * np.array([1, 1, 1, 1, .8, .22])[:, None, None]; grid(b, P * np.array([1, 1, 1, .998, .992, .976])[:, None, None] * .3, uvat('polos', .5, np.zeros(P.shape[:2])), C)
    b.build('Ball', 0)

# ---------- kendaraan & perabot (menghadap +x; yang dicat memakai warna per salinan) ----------
def motor():
    b, k = Kantong(), Kantong(); hitam, abu, krom = W * .035, W * .16, W * .55; R = .285
    for x in (-.62, .64):   # roda: ban tebal + pelek jari-jari dari atlas
        a = np.linspace(0, 2 * np.pi, 19); t = np.linspace(0, 2 * np.pi, 7); r = R - .042 + .042 * np.cos(t)[:, None]
        grid(b, np.stack([x + r * np.cos(a), R + r * np.sin(a), np.broadcast_to(.04 * np.sin(t)[:, None], (7, 19))], -1), uvat('polos', pp(a / 1.5)[None], (t / 6.3)[:, None]), hitam, flip=True)
        for s in (-1, 1): h = R * .86; b.add([(x - h * s, R - h, .012 * s), (x + h * s, R - h, .012 * s), (x + h * s, R + h, .012 * s), (x - h * s, R + h, .012 * s)], [(0, 1, 2, 3)], uvat('roda', [0, 1, 1, 0], [0, 0, 1, 1]), W * .9)
        pipe(b, [(x, R, -.09), (x, R, .09)], .035, 'polos', 7, krom * .7)
    # mesin, knalpot, rangka bawah
    box(b, (.03, .36, 0), (.36, .22, .17), 'mesin', W, m=0); box(b, (.24, .42, 0), (.16, .13, .13), 'mesin', W * .9, m=0); box(b, (.02, .235, 0), (.5, .03, .40), 'polos', hitam)
    pipe(b, [(.26, .36, .09), (.2, .24, .13), (-.1, .22, .15), (-.42, .27, .155), (-.86, .36, .16)], [.018, .018, .02, .042, .036], 'polos', 7, krom, tutup=True); pipe(b, [(-.62, R, -.09), (-.3, .30, -.09), (-.1, .32, -.08)], .02, 'polos', 5, abu)
    for s in (-1, 1):
        pipe(b, [(-.60, .32, s * .105), (-.50, .62, s * .115)], .023, 'polos', 6, krom); pipe(b, [(.655, R, s * .085), (.53, .62, s * .08), (.44, .86, s * .06)], .02, 'polos', 6, abu)
        pipe(b, [(.40, .985, s * .05), (.36, 1.0, s * .20), (.29, .985, s * .33)], [.012, .012, .017], 'polos', 5, hitam); pipe(b, [(.36, 1.0, s * .22), (.38, 1.13, s * .27)], .005, 'polos', 3, hitam); loft(b, [(.375, 1.17, s * .29, .055, .038), (.405, 1.17, s * .29, .05, .034)], hitam, 7)
        loft(b, [(.40, .80, s * .15, .035, .025), (.50, .79, s * .135, .03, .02)], lin('#e0761c'), 6)
    pipe(b, [(-.12, .24, -.1), (-.16, .02, -.24)], .012, 'polos', 5, abu)  # standar samping
    loft(b, [(-.86, .80, 0, .07, .015), (-.78, .825, 0, .12, .035), (-.42, .80, 0, .135, .05), (-.12, .745, 0, .11, .05), (.04, .735, 0, .06, .03)], W * .045, 10)  # jok
    pipe(b, [(-.62, .80, .15), (-.84, .84, .13), (-.90, .85, 0), (-.84, .84, -.13), (-.62, .80, -.15)], .012, 'polos', 5, krom)
    loft(b, [(.52, .88, 0, .085, .06), (.565, .875, 0, .06, .045)], W * .75, 9); loft(b, [(-.935, .69, 0, .05, .022), (-.90, .70, 0, .07, .03)], lin('#b0150f'), 8)
    box(b, (-.93, .54, 0), (.01, .10, .22), 'polos', W * .05, rz=.25); box(b, (-.938, .54, 0), (.004, .035, .17), 'polos', W * .7, rz=.25)
    # bagian bercat
    loft(k, [(-.88, .73, 0, .055, .045), (-.70, .70, 0, .115, .085), (-.40, .64, 0, .125, .13), (-.10, .56, 0, .10, .16), (.06, .47, 0, .075, .11), (.20, .50, 0, .07, .085), (.34, .66, 0, .07, .11), (.44, .80, 0, .06, .09)], W * .92, 12)
    loft(k, [(.36, .92, 0, .10, .06), (.44, .93, 0, .115, .085), (.53, .90, 0, .085, .07)], W * .95, 12)
    for s in (-1, 1):   # sayap pelindung kaki
        u = np.linspace(0, 1, 6)[:, None]; v = np.linspace(0, 1, 4)[None]; y = .30 + .52 * u; w = (.07 + .13 * np.sin(np.pi * np.clip(u * .9 + .12, 0, 1)) * v + .10 * v * (1 - u))
        grid(k, np.stack([.40 - .10 * v ** 1.6 + .06 * u, y * np.ones_like(v), s * w], -1), uvat('polos', v, u), W * .9, flip=s < 0); grid(k, np.stack([.385 - .10 * v ** 1.6 + .06 * u, y * np.ones_like(v), s * w], -1), uvat('polos', v, u), W * .5, flip=s > 0)
    for x, a0, a1 in ((.64, .35, 2.5), (-.62, .9, 2.9)):
        a = np.linspace(a0, a1, 8)[:, None]; v = np.linspace(-1, 1, 5)[None]; r = R + .035 - .02 * v ** 2; grid(k if x > 0 else b, np.stack([x + r * np.cos(a), R + r * np.sin(a), .062 * v * np.ones_like(a)], -1), uvat('polos', (v + 1) / 2, pp(a)), W * .9 if x > 0 else hitam)
    b.build('Motor', .5, .8); k.build('MotorCat', 0)

def sepeda():
    b = Kantong(); h, kr = W * .05, W * .5; R = .33; P = dict(d=(.55, R, 0), b=(-.52, R, 0), p=(-.05, .30, 0), s=(-.20, .80, 0), k=(.36, .86, 0))
    for x in (-.52, .55):
        pipe(b, [(x + R * math.cos(t), R + R * math.sin(t), 0) for t in np.linspace(0, 2 * np.pi, 21)], .017, 'polos', 5, h, u0=0)
        for s in (-1, 1): h_ = R * .95; b.add([(x - h_ * s, R - h_, .004 * s), (x + h_ * s, R - h_, .004 * s), (x + h_ * s, R + h_, .004 * s), (x - h_ * s, R + h_, .004 * s)], [(0, 1, 2, 3)], uvat('roda', [0, 1, 1, 0], [0, 0, 1, 1], .13), W)
        pipe(b, [(x + (R + .035) * math.cos(t), R + (R + .035) * math.sin(t), 0) for t in np.linspace(.5, 2.9, 9)], .014, 'polos', 4, lin('#24483a'), u0=0)
    for a, c in (('p', 's'), ('p', 'k'), ('s', 'k'), ('b', 'p'), ('b', 's'), ('k', 'd')): pipe(b, [P[a], P[c]], .016, 'polos', 6, lin('#24483a'))
    pipe(b, [P['k'], (.33, 1.02, 0)], .013, 'polos', 5, kr); pipe(b, [(.18, 1.0, -.28), (.30, 1.03, -.18), (.34, 1.03, 0), (.30, 1.03, .18), (.18, 1.0, .28)], .012, 'polos', 5, kr); pipe(b, [P['s'], (-.23, .90, 0)], .012, 'polos', 5, kr)
    loft(b, [(-.36, .93, 0, .10, .025), (-.24, .935, 0, .07, .03), (-.10, .93, 0, .025, .02)], W * .06, 8); box(b, (-.52, .74, 0), (.40, .015, .15), 'polos', h); lathe(b, [(0, -.01), (.085, -.01), (.085, .01), (0, .01)], kr * .6, n=9, p=(-.05, .30, .02)); b.build('Sepeda', 0)

def kursi():
    b = Kantong(); u, v = np.linspace(-1, 1, 5), np.linspace(-1, 1, 5); U, V = np.meshgrid(u, v, indexing='ij'); grid(b, np.stack([U * .20, .44 - .02 * (1 - U ** 2) * (1 - V ** 2), V * .21], -1), uvat('polos', (V + 1) / 2, (U + 1) / 2), flip=True); grid(b, np.stack([U * .20, .425 - .02 * (1 - U ** 2) * (1 - V ** 2), V * .21], -1), uvat('polos', (V + 1) / 2, (U + 1) / 2), W * .5)
    for sx in (-1, 1):
        for sz in (-1, 1): box(b, (sx * .20, .22, sz * .21), (.045, .44, .045), rz=sx * .10, rx=-sz * .08, m=0)
    for i in range(5): z = (i - 2) * .085; box(b, (-.245, .64, z), (.014, .34, .045), rz=.16, m=0)
    pipe(b, [(-.20, .44, -.21), (-.26, .72, -.215), (-.28, .85, -.15), (-.285, .875, 0), (-.28, .85, .15), (-.26, .72, .215), (-.20, .44, .21)], .02, 'polos', 5, u0=0)
    for s in (-1, 1): pipe(b, [(.19, .44, s * .215), (.17, .62, s * .23), (-.24, .66, s * .22)], .016, 'polos', 5, u0=0)
    b.build('Kursi', .35, .6)

# ---------- tanaman ----------
def kelapa():
    b, d = Kantong(), Kantong(); H = 8.4; t = np.linspace(0, 1, 15); xy = np.stack([1.75 * t ** 1.8 - .25 * np.sin(t * 3), H * t, .25 * np.sin(t * 2.4)], -1); xy[0, 1] = -.1
    pipe(b, xy, .115 + .05 * (1 - t) + .13 * np.exp(-t * 16), 'kelapa', 9, W * .95, .55); pu = xy[-1]
    for i in range(7): a = i * 2.4; p = pu + [.21 * math.cos(a), -.10 - .12 * (i % 3) * .6, .21 * math.sin(a)]; lathe(b, [(0, .13), (.09, .09), (.115, 0), (.08, -.09), (0, -.12)], lin('#8c8a35') * rng.uniform(.6, 1.2), n=7, p=p)
    for i in range(20):
        kering = i > 17; e = 1.25 - 1.75 * (i / 18) ** .85 if not kering else -1.15; az = i * 2.39996 + rng.uniform(-.15, .15); L = (3.0 + 1.1 * math.sin(min(i / 14, 1) * 1.6)) * rng.uniform(.92, 1.08); L = 2.3 if kering else L
        n = 11; q = [np.array([.05, .02])]; g = e
        for k in range(n): q.append(q[-1] + np.array([math.cos(g), math.sin(g)]) * L / n); g -= (.073 + .066 * k / n) * 15 / n * (1.15 if e > .2 else .8) * max(math.cos(g), .15)
        q = np.array(q); s = np.linspace(0, 1, n + 1); f = np.array([math.cos(az), 0, math.sin(az)]); sd = np.array([-math.sin(az), 0, math.cos(az)]); tang = unit(np.gradient(q, axis=0)); R = pu + np.outer(q[:, 0], f) + np.outer(q[:, 1], (0, 1, 0)); Tn = tang[:, :1] * f + tang[:, 1:] * [0, 1, 0]
        Up = np.cross(sd, Tn); Up *= np.sign(Up[:, 1:2] + 1e-9); tw = rng.uniform(-.35, .35); base = lin('#6f7f2c') * rng.uniform(.8, 1.15) if not kering else lin('#8a6a3c'); sway = (s ** 1.6) * .55; ph = rng.uniform(0, 1)
        w = .035 * (1 - s * .85) + .004; d.add(np.concatenate([R + sd * w[:, None], R - sd * w[:, None]])[:, :], [(k, k + n + 1, k + n + 2, k + 1) for k in range(n)], uvat('polos', .5, np.tile(s, 2)), lin('#a49a4c') if not kering else base, np.stack([np.tile(sway, 2), np.full(2 * n + 2, ph)], -1), np.tile(Up, (2, 1)))
        for k in range(2, n + 1):
            x = s[k]; ll = (.80 * math.sin(math.pi * min(.18 + x * .80, 1)) ** .7 + .10) * L / 4 * 1.0 * rng.uniform(.85, 1.1)
            for sg in (-1, 1):
                D = unit(sd * sg * math.cos(tw * sg) + Up[k] * (.28 + .3 * (e > .6)) * (1 - x * .4) + Tn[k] * (.55 + .5 * x) - np.array([0, .30 + .25 * (e < 0), 0])); ww = Tn[k] * .082 * (1.2 - x * .5)
                m1 = R[k] + D * ll * .42; tp = R[k] + D * ll + np.array([0, -.26 * ll, 0]); c = base * rng.uniform(.78, 1.22) * (1 if sg > 0 else .92); nr = unit(Up[k] * 1.0 + np.array([0, .5, 0]) + D * .3)
                d.add([R[k] - ww * .4, m1 - ww, tp, m1 + ww], [(0, 1, 2), (0, 2, 3)], uvat('polos', .5, [.2, .5, .9, .5]), np.stack([c * .7, c, c * 1.12, c]), np.stack([[sway[k], sway[k] + .03, sway[k] + .10, sway[k] + .03], np.full(4, ph)], -1), nr)
    b.build('Kelapa', .6, .5); d.build('KelapaDaun', 0)

def pisang():
    d = Kantong(); rp = np.random.default_rng(3)
    for tx, tz, hh in ((0, 0, 1.), (.75, .35, .78), (-.55, .6, .62)):
        H = 2.1 * hh; pipe(d, [(tx, -.05, tz), (tx + .02, H * .5, tz), (tx + .05, H, tz + .03)], [.15 * hh + .02, .12 * hh, .07 * hh], 'polos', 7, lin('#9c9a5c'), 3)
        for i in range(8):
            az = i * 2.4 + tx * 3; e = 1.35 - i * .17; L = 2.15 * hh * rp.uniform(.85, 1.1); n = 7; g = e; q = [np.array([0., 0])]
            for k in range(n): q.append(q[-1] + np.array([math.cos(g), math.sin(g)]) * L / n); g -= .20 + .06 * k
            q = np.array(q); s = np.linspace(0, 1, n + 1); f, sd = np.array([math.cos(az), 0, math.sin(az)]), np.array([-math.sin(az), 0, math.cos(az)]); C = np.array([tx + .05, H - .05, tz + .03]) + np.outer(q[:, 0], f) + np.outer(q[:, 1], (0, 1, 0)); w = .33 * hh * np.sin(np.pi * np.clip(.10 + s * .88, 0, 1)) ** .55 * (s > .1) + .03
            tg = unit(np.gradient(C, axis=0)); up = np.cross(sd, tg); up *= np.sign(up[:, 1:2] + 1e-6); P = np.stack([C + sd * w[:, None] - up * (w * .35)[:, None], C, C - sd * w[:, None] - up * (w * .35)[:, None]], 1); ph = rp.uniform(0, 1)
            col = (lin('#8fae3e') if i < 6 else lin('#a08a45')) * rp.uniform(.8, 1.1); A = np.stack([np.repeat((s ** 1.5 * .30)[:, None], 3, 1), np.full((n + 1, 3), ph)], -1)
            grid(d, P, uvat('pisang', np.array([0, .5, 1.])[None], np.clip(s, .0, 1)[:, None]), np.repeat((col * (.65 + .45 * s[:, None]))[:, None], 3, 1), A, nr=np.repeat(unit(up + [0, .6, 0]), 3, 0))
    d.build('Pisang', 0)

def pohon(nama, H, R, n, cabang, kartu, warna, seed, tinggi=.42, tajuk=.72):
    """Pohon rindang: batang bercabang + kelompok daun; normal membulat supaya cahayanya lembut."""
    b, d = Kantong(), Kantong(); rp = np.random.default_rng(seed); bark = lin('#7d6a55'); pusat = np.array([0, H * tajuk, 0]); pucuk = []
    r0 = H * .035; pipe(b, [(0, -.1, 0), (.05, H * .06, .03), (.02, H * .2, -.05), (.1, H * .36, .05)], [r0 * 2.1, r0 * 1.35, r0, r0 * .9], 'kulit', 10 if cabang > 6 else 6, bark, 1.2)
    for i in range(cabang):
        a = i * 2.4 + rp.uniform(-.3, .3); u = .35 + .65 * ((i + .5) / cabang) ** .5; e = pusat + np.array([math.cos(a) * R * u * .72, rp.uniform(-.10, .25) * H * (1.2 - u), math.sin(a) * R * u * .72]); s = np.array([.08, H * rp.uniform(.22, .36), .02]); m = (s + e) / 2 + [0, H * .05, 0]
        pipe(b, [s, m, e], [r0 * .55, r0 * .32, r0 * .10], 'kulit', 6 if cabang > 6 else 4, bark, 1.2); pucuk.append(e)
    for i in range(n):
        p = rp.normal(size=3); p /= np.linalg.norm(p); p[1] = abs(p[1]) * 1.0 - .32; q = pusat + p * [R, H * tinggi, R] * rp.uniform(.55, 1) ** .5; q = q * .82 + pucuk[i % len(pucuk)] * .18
        nr = unit((q - pusat) / [R, H * tinggi, R] + [0, .35, 0]); t = unit(np.cross(nr + rp.normal(0, .55, 3), rp.normal(size=3))); v = unit(np.cross(nr + rp.normal(0, .5, 3), t)); s = kartu * rp.uniform(.75, 1.2); dalam = np.clip(np.linalg.norm((q - pusat) / [R, H * tinggi, R]), 0, 1); bawah = np.clip((q[1] - pusat[1]) / (H * tinggi) * .5 + .62, .25, 1)
        card(d, [q - t * s - v * s, q + t * s - v * s, q + t * s + v * s, q - t * s + v * s], 'daun', lin(warna) * (.35 + .65 * dalam ** 2) * bawah * rp.uniform(.8, 1.2) * [rp.uniform(.9, 1.15), 1, rp.uniform(.8, 1)], [.06, .06, .12, .12], nr)
    b.build(nama, .8, .5); d.build(nama + 'Daun', 0)

def rumpun():
    b, d = Kantong(), Kantong(); rp = np.random.default_rng(6)
    for i in range(24):
        a = i * 2.4; r = .16 * math.sqrt(i) + .05; L = rp.uniform(6.5, 9.5); out = np.array([math.cos(a), 0, math.sin(a)]); t = np.linspace(0, 1, 7)[:, None]; P = out * r + out * (t ** 2.4) * rp.uniform(1.0, 2.8) + np.array([0, 1, 0]) * L * (t - .16 * t ** 3); c = [lin('#8a9a45'), lin('#b3a45a'), lin('#73863a')][i % 3] * rp.uniform(.7, 1.05)
        pipe(b, P, .048 - .034 * t[:, 0], 'bambu', 5, c, .7)
        for k in range(9):
            q = P[-1 - k % 4] + rp.normal(0, .35, 3) + out * .2; h = unit(rp.normal(size=3) * [1, .2, 1]); s = rp.uniform(.5, .85); dn = np.array([0, -1, 0]) + out * .35
            card(d, [q - h * s * .5 + dn * s, q + h * s * .5 + dn * s, q + h * s * .5, q - h * s * .5], 'bilah', lin('#8fa04a') * rp.uniform(.55, 1.1), [.32, .32, .22, .22], unit(out + [0, .9, 0]))
    b.build('Rumpun', .6, .5); d.build('RumpunDaun', 0)

def semak():
    d = Kantong(); rp = np.random.default_rng(7)
    for i in range(15): a = i * 2.4; q = np.array([math.cos(a) * .36 * (i / 15) ** .5, .34 + .22 * rp.uniform(-1, 1), math.sin(a) * .36 * (i / 15) ** .5]); nr = unit(q - [0, .1, 0]); t = unit(np.cross(nr + rp.normal(0, .4, 3), (0, 1, .1))); v = unit(np.cross(nr, t)); s = rp.uniform(.28, .42); card(d, [q - t * s - v * s, q + t * s - v * s, q + t * s + v * s, q - t * s + v * s], 'daun', W * (.45 + q[1]) * rp.uniform(.8, 1.1), .03, nr)
    d.build('Semak', 0); d = Kantong()
    for i in range(3): a = i * 1.05; h = np.array([math.cos(a), 0, math.sin(a)]) * .24; card(d, [-h, h, h * 1.15 + [0, .34, 0], -h * 1.15 + [0, .34, 0]], 'liar', W, [0, 0, .07, .07], (0, 1, 0))
    d.build('Liar', 0); d = Kantong()   # daun kering melengkung
    P = np.array([[(x * .055, .012 + .018 * x * x + .010 * z, z * .035) for z in (-1, 1)] for x in (-1, 0, 1)]); grid(d, P, uvat('kering', np.array([0, 1])[None], np.array([0, .5, 1])[:, None]), W, nr=(0, 1, 0)); d.build('Kering', 0)

# ---------- bangunan dan isi kampung (padat: b, kain dan plastik yang bergoyang: k) ----------
def terpal(k, P00, P10, P11, P01, c, sag=.25, nu=12, nv=8, garis=None, goyang=.05):
    """Lembar terpal melorot di antara empat pojok; garis: warna kedua untuk terpal belang."""
    U, V = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1), indexing='ij'); A = [np.asarray(q, float) for q in (P00, P10, P11, P01)]; w = [(1 - U) * (1 - V), U * (1 - V), U * V, (1 - U) * V]
    P = sum(q[..., None] * a for q, a in zip(w, A)); lentur = 4 * np.maximum(U * (1 - U), V * (1 - V) * .8); P[..., 1] -= sag * (4 * U * (1 - U)) ** .8 * (4 * V * (1 - V)) ** .8 + .03 * np.sin(U * 17 + V * 3) * lentur
    C = np.broadcast_to(c, P.shape).copy()
    if garis is not None: C[(np.floor(U * nu + .01) % 2).astype(bool)] = garis
    grid(k, P, uvat('terpal', V, U), C, np.stack([goyang * lentur, np.full_like(U, .3)], -1), flip=(np.cross(A[1] - A[0], A[3] - A[0])[1] > 0))
def rumah(nama, w, d, h, teras=1.9, atap=.52, seng=False, pintu=0):
    """Atap, kusen, dan lantai di satu mesh; tembok di mesh lain supaya tiap salinan punya warna cat sendiri."""
    t, k = Kantong(), Kantong(); cat, bawah = W * .97, np.array([.50, .44, .42]); reg = 'seng' if seng else 'genteng'; G = W
    def dinding(p, q, y0, y1, c, n=None):
        p, q = np.array(p, float), np.array(q, float); L = np.linalg.norm(q - p); n = n or max(2, int(L / .9)); u = np.linspace(0, 1, n + 1); v = np.linspace(0, 1, 5)
        P = np.array([[(*(p + (q - p) * i)[:1], y0 + (y1 - y0) * j, (p + (q - p) * i)[1]) for i in u] for j in v]); grid(k, P, uvat('tembok', pp(u * L / 3)[None], v[:, None]), c, flip=True)
    a = [(-w / 2, d / 2), (w / 2, d / 2), (w / 2, -d / 2), (-w / 2, -d / 2)]
    for i in range(4): dinding(a[i], a[(i + 1) % 4], .85, h, cat); dinding(a[i], a[(i + 1) % 4], 0, .85, bawah)
    box(t, (0, .06, d / 2 + teras / 2), (w + .3, .24, teras + .2), 'beton', W * .8)
    # atap pelana: bubungan sejajar jalan, dipotong tiap 1,5 m supaya genteng tidak tertarik
    def lereng(p, q, r, s, c=G):
        p, q, r, s = [np.array(o, float) for o in (p, q, r, s)]; L, S_ = np.linalg.norm(q - p), np.linalg.norm(s - p); nu, nv = max(1, round(L / 1.5)), max(1, round(S_ / 1.5)); u, v = np.linspace(0, 1, nu + 1)[None, :, None], np.linspace(0, 1, nv + 1)[:, None, None]
        P = (p * (1 - u) + q * u) * (1 - v) + (s * (1 - u) + r * u) * v; P[..., 1] += .02 * np.sin(P[..., 0] * 2.1) - .05 * np.sin(np.pi * v[..., 0]) ; uv = uvat(reg, pp(np.arange(nu + 1))[None], pp(np.arange(nv + 1))[:, None])
        grid(t, P, uv, c * rng.uniform(.9, 1.05), flip=True); grid(t, P[::nv, ::nu] - [0, .08, 0], uvat('papan', [[0, 1]], [[0], [1]]), W * .35); pipe(t, [P[0, 0] - [0, .03, 0], P[0, -1] - [0, .03, 0]], .05, 'papan', 4, W * .6)
    o, hr = .65, h + d / 2 * atap + .25; ya = h - o * atap * .6
    lereng((-w / 2 - o, ya, d / 2 + o), (w / 2 + o, ya, d / 2 + o), (w / 2 + o, hr, 0), (-w / 2 - o, hr, 0)); lereng((w / 2 + o, ya, -d / 2 - o), (-w / 2 - o, ya, -d / 2 - o), (-w / 2 - o, hr, 0), (w / 2 + o, hr, 0))
    pipe(t, [(i, hr + .03 + .03 * math.sin(i * 9), 0) for i in np.linspace(-w / 2 - o, w / 2 + o, 9)], .11, reg, 6, G * .85, 1.5)
    for s in (-1, 1): X = s * (w / 2); tri = [(X, h - .05, d / 2), (X, h - .05, -d / 2), (X, hr - .15, 0)]; k.add(tri, [(0, 1, 2) if s > 0 else (1, 0, 2)], uvat('tembok', [0, 1, .5], [.3, .3, .9]), cat * .95)
    if teras:
        tb = h - .25; lereng((-w / 2 - .3, tb - .62, d / 2 + teras + .35), (w / 2 + .3, tb - .62, d / 2 + teras + .35), (w / 2 + .3, tb, d / 2 + .05), (-w / 2 - .3, tb, d / 2 + .05), G * .95)
        for i in range(4): X = -w / 2 + .15 + (w - .3) * i / 3; box(k, (X, (tb - .55) / 2, d / 2 + teras), (.16, tb - .55, .16), 'tembok', cat); box(k, (X, .5, d / 2 + teras), (.26, .8, .26), 'tembok', bawah)
    f = d / 2 + .03; px = pintu * w * .28
    def tempel(X, y, ww, hh, reg, c=W): t.add([(X - ww / 2, y, f), (X + ww / 2, y, f), (X + ww / 2, y + hh, f), (X - ww / 2, y + hh, f)], [(0, 1, 2, 3)], uvat(reg, [0, 1, 1, 0], [0, 0, 1, 1]), c)
    tempel(px, .18, 1.0, 2.1, 'pintu')
    for X in (-w * .33, w * .33, 0 if abs(px) > .9 else w): 
        if abs(X) < w / 2 - .5 and abs(X - px) > 1.1: tempel(X, .95, 1.45, 1.25, 'jendela')
    t.build(nama, 1.4, .8, naungan=k); k.build(nama + 'Cat', 1.4, .8, naungan=t)
def bangunan(b, k):
    # musala kecil: atap tumpang, kubah seng, dan corong
    m = Kantong(); hj, pt = lin('#3f9a68'), lin('#f4f1e4')
    for a, c, y0, y1 in ((3.3, pt, .3, 3.1), (3.36, hj, .3, 1.0)):
        for i in range(4): t = i * np.pi / 2; u = np.linspace(-1, 1, 8); P = np.array([[(a * (math.cos(t) - q * math.sin(t)), y, a * (math.sin(t) + q * math.cos(t))) for q in u] for y in np.linspace(y0, y1, 4)]); grid(m, P, uvat('tembok', pp(u)[None], np.linspace(0, 1, 4)[:, None]), c)
    box(m, (0, .15, 0), (7.6, .3, 7.6), 'beton', W)
    for y, a, hh, c in ((3.0, 4.2, 1.5, '#ffffff'), (4.9, 2.2, 1.35, '#ffffff')):
        for i in range(4):
            t = i * np.pi / 2; v = np.linspace(0, 1, 4)[:, None]; r = a * (1 - v * .72); q = np.linspace(-1, 1, 5)[None]; X, Zz = r * np.ones_like(q), r * q; grid(m, np.stack([X * math.cos(t) - Zz * math.sin(t), y + hh * (v * .8 + .2 * v * v) * np.ones_like(q), X * math.sin(t) + Zz * math.cos(t)], -1), uvat('genteng', pp(q * a / 1.5), v), lin(c))
    box(m, (0, 4.75, 0), (2.3, .55, 2.3), 'tembok', pt); lathe(m, [(.55, 6.2), (.62, 6.4), (.66, 6.65), (.55, 6.95), (.28, 7.2), (.06, 7.4), (.03, 7.75), (.0, 7.8)], W * .75, n=14); lathe(m, [(0, 7.75), (.09, 7.82), (.09, 7.92), (0, 8.0)], lin('#d9b23a'), n=8)
    for i in (-1, 0, 1):   # lengkung jendela depan
        a = np.linspace(0, np.pi, 9); ww, y = (.42, 2.0) if i else (.55, 2.1); P = np.array([(i * 2.1 - ww, .9 if i else .35, 3.42), (i * 2.1 + ww, .9 if i else .35, 3.42)] + [(i * 2.1 + ww * math.cos(t), y + ww * math.sin(t) * 1.2, 3.42) for t in a]); m.add(P, [(0, 1, 2)] + [(0, j, j + 1) for j in range(2, 10)], uvat('jendela', (P[:, 0] - i * 2.1) / ww / 2 + .5, (P[:, 1] - .3) / 2.6), lin('#7fae8c'))
    b.put(m, (60, 0, -64), -.35)
    # tandon air, antena parabola, tiang listrik + kabel
    for x, z in ((-31.5, -66), (20.5, -67), (46, -66.5)):
        for sx in (-1, 1):
            for sz in (-1, 1): box(b, (x + sx * .55, 1.7, z + sz * .55), (.09, 3.4, .09), 'beton', W * .6)
        box(b, (x, 3.4, z), (1.4, .08, 1.4), 'beton', W * .6); lathe(b, [(0, 3.44), (.58, 3.44), (.60, 3.7), (.57, 3.75), (.60, 4.0), (.57, 4.05), (.60, 4.35), (.45, 4.62), (.16, 4.70), (.16, 4.78), (0, 4.78)], lin('#e2762a'), n=14, p=(x, 0, z))
    q = Kantong(); a = np.linspace(0, 2 * np.pi, 17); r = np.linspace(0, 1, 5)[:, None]; grid(q, np.stack([r * np.cos(a) * 1.0, r * np.sin(a) * 1.0, .30 * r ** 2 * np.ones_like(a)], -1), uvat('polos', pp(a / 3)[None], r), W * .5); grid(q, np.stack([r * np.cos(a) * 1.0, r * np.sin(a) * 1.0, .30 * r ** 2 * np.ones_like(a) - .01], -1), uvat('polos', pp(a / 3)[None], r), W * .35, flip=True)
    for i in range(3): pipe(q, [(.9 * math.cos(i * 2.1), .9 * math.sin(i * 2.1), .26), (0, 0, .75)], .015, 'polos', 3, W * .3)
    b.put(q, (-8.2, 5.1, -61), .5, rx=-.8); pipe(b, [(-8.2, 3.4, -61.1), (-8.2, 5.1, -61.1)], .04, 'polos', 6, W * .4)
    T = [(-104, -56), (-78, -55.7), (-52.5, -56), (-26.5, -55.8), (.5, -56.1), (27, -55.8), (53, -56), (79, -55.7), (105, -56)]
    for x, z in T:
        pipe(b, [(x, -.1, z), (x + .04, 8.6, z)], [.15, .10], 'beton', 8, W * .8, 1.5); box(b, (x + .04, 8.0, z), (.08, .09, 1.5), 'papan', W * .5)
        for s in (-.65, 0, .65): lathe(b, [(0, 8.05), (.035, 8.06), (.05, 8.12), (.02, 8.2), (0, 8.2)], W * .6, n=6, p=(x + .04, 0, z + s))
    for (x0, z0), (x1, z1) in zip(T, T[1:]):
        for s, y in ((-.65, 8.18), (0, 8.18), (.65, 8.18), (0, 7.1)): tali(b, (x0, y, z0 + s), (x1, y, z1 + s), .55 + abs(s) * .2, .014, W * .03, 11, 3)
    # jemuran
    for x, z, n in ((-46, -57.4, 5), (8, -57.6, 5), (33.5, -57.4, 5)):
        for s in (0, n): bambu(b, (x + s, 0, z), (x + s, 1.95, z), .03)
        tali(b, (x, 1.9, z), (x + n, 1.9, z), .06, .008, W * .1)
        for i in range(n * 2 - 1): u = [0, .25, .5, .75][i % 4]; X = x + .35 + i * .5; card(k, [(X, 1.0, z), (X + .46, 1.0, z), (X + .46, 1.84, z), (X, 1.84, z)], 'jemuran', lin(['#d8483a', '#f0ede2', '#3f6fb0', '#e8b840', '#7a4a8a', '#3f8f6a'][(i * 5 + int(x)) % 6]), [.10, .10, 0, 0], uv=[(u, 0), (u + .25, 0), (u + .25, 1), (u, 1)])
def toa(b, x, y, z, ry, s=1.):
    q = Kantong(); lathe(q, [(0, -.30), (.055, -.30), (.055, -.18), (.03, -.16), (.05, 0), (.10, .12), (.19, .22), (.24, .25), (.235, .26), (.17, .20), (.07, .06), (.0, .05)], W * .72, n=14); lathe(q, [(0, -.03), (.10, -.03), (.115, .04), (.09, .04), (0, .02)], W * .5, n=10, p=(0, .10, 0)); b.put(q, (x, y, z), ry, s, rx=math.pi / 2 - .12)
def tenda(B_, K_):      # disusun dengan pagar di z = -10.35, lalu digeser ke pagar sebenarnya
    b, k = Kantong(), Kantong(); biru = lin('#2f7fd0'); xs, z0, z1 = (-3.3, 0, 3.3), -11.35, -14.75
    for x in xs:
        bambu(b, (x, -.05, z0), (x + rng.uniform(-.04, .04), 2.66, z0), .04, halus=1, n=7); bambu(b, (x, -.05, z1), (x, 2.36, z1), .038, halus=1, n=6); bambu(b, (x, 2.60, z0 + .25), (x, 2.28, z1 - .25), .028); lilit(b, (x, 2.55, z0), (0, 1, 0), .042, 5, .013, RAFIA[1], tebal=.007)
    bambu(b, (-3.6, 2.58, z0), (3.6, 2.60, z0), .032, halus=1); bambu(b, (-3.6, 2.30, z1), (3.6, 2.30, z1), .03)
    terpal(k, (-3.75, 2.60, z0 + .45), (3.75, 2.60, z0 + .45), (3.75, 2.30, z1 - .35), (-3.75, 2.30, z1 - .35), biru, .16, 18, 9, goyang=.035)
    u = np.linspace(0, 1, 31); P = np.array([[(-3.75 + 7.5 * i, 2.60 - j * (.26 + .05 * abs(math.sin(i * 47))), z0 + .45 + .03 * math.sin(i * 60) * j) for i in u] for j in (1, .5, 0)]); grid(k, P, uvat('terpal', pp(u * 4)[None], np.array([0, .5, 1])[:, None]), biru * 1.05, np.stack([np.repeat([[.06], [.03], [0]], 31, 1), np.full((3, 31), .3)], -1))
    for s in (-1, 1): tali(b, (s * 3.75, 2.6, z0 + .45), (s * 4.3, 0, z0 + .75), 0, .007, RAFIA[0]); pipe(b, [(s * 4.3, .18, z0 + .75), (s * 4.27, -.1, z0 + .7)], .02, 'papan', 5, W * .7)
    # meja panitia bertaplak, piala, kardus air, bangku
    X, zc = -.55, -12.4; box(b, (X, .75, zc), (3.6, .04, .75), 'papan', W * .7)
    u = np.linspace(0, 1, 41); per = [(X - 1.84, zc - .4), (X - 1.84, zc + .4), (X + 1.84, zc + .4), (X + 1.84, zc - .4)]; L = np.r_[0, np.cumsum([math.dist(per[i], per[i + 1]) for i in range(3)])]; px, pz = [np.interp(u * L[-1], L, [q[i] for q in per]) for i in (0, 1)]
    P = np.array([[(px[i] + (px[i] - X) * .03 * j * abs(math.sin(i * 1.3)), .78 - .62 * j, pz[i] + .05 * j * math.sin(i * 1.7)) for i in range(41)] for j in (1, .5, 0)]); hijau = lin('#1f7a4a'); grid(k, P, uvat('terpal', pp(u * 4)[None], np.array([0, .5, 1])[:, None]), np.repeat(np.array([hijau * 1.1, hijau, hijau])[:, None], 41, 1)); card(k, [(X - 1.84, .785, zc + .4), (X + 1.84, .785, zc + .4), (X + 1.84, .785, zc - .4), (X - 1.84, .785, zc - .4)], 'terpal', hijau, nr=(0, 1, 0))
    emas, perak = lin('#e8b53a'), W * .62
    for dx, s, c in ((0, 1.25, emas), (-.48, 1., perak), (.46, .9, lin('#c07a3a')), (.85, .62, emas), (-.86, .62, emas)):
        q = Kantong(); box(q, (0, .05, 0), (.17, .10, .17), 'papan', W * .2, m=0); lathe(q, [(.06, .10), (.07, .12), (.02, .16), (.018, .24), (.035, .26), (.02, .28), (.05, .32), (.10, .40), (.115, .52), (.12, .54), (.11, .54), (.09, .42), (0, .36)], np.array([c * i for i in (.7, 1, .8, 1, 1.1, .8, .9, 1.05, 1.1, 1.2, .5, .3, .2)]), n=12)
        for g in (-1, 1): pipe(q, [(g * .10, .50, 0), (g * .17, .50, 0), (g * .17, .42, 0), (g * .07, .36, 0)], .009, 'polos', 4, c)
        lathe(q, [(0, .54), (.02, .56), (.03, .60), (.012, .63), (.025, .67), (0, .70)], c, n=7); b.put(q, (X + dx, .78, zc - .05), rng.uniform(-.5, .5), s)
    for i, (dx, y, dz) in enumerate(((2.55, 0, .2), (2.55, .28, .22), (3.02, 0, .1), (2.6, 0, -.3), (2.95, .28, .05))): box(b, (X + dx, y + .14, zc + dz), (.42, .27, .30), 'kardus', W, ry=rng.uniform(-.2, .2), m=0)
    box(b, (X - 1.2, .82, zc + .1), (.30, .07, .22), 'polos', W * .1); lathe(b, [(0, .78), (.045, .78), (.045, .98), (.02, 1.02), (.02, 1.05), (0, 1.05)], lin('#7fb8d8'), n=8, p=(X + 1.25, 0, zc)); lathe(b, [(0, .78), (.045, .78), (.045, .98), (.02, 1.02), (.02, 1.05), (0, 1.05)], lin('#7fb8d8'), n=8, p=(X + 1.42, 0, zc + .1))
    box(b, (2.6, .55, -14.0), (.7, 1.1, .5), 'polos', W * .06)   # pengeras suara
    for y, r in ((.36, .27), (.84, .15)): q = Kantong(); lathe(q, [(r * 1.12, 0), (r, .02), (r * .9, .0), (r * .35, -.05), (r * .3, -.01), (0, .01)], np.array([W * i for i in (.25, .3, .09, .06, .16, .2)]), n=14); b.put(q, (2.6, y, -13.74), rx=math.pi / 2)
    bambu(b, (4.7, -.05, -14.6), (4.78, 4.0, -14.65), .05, .04, halus=1, n=9); toa(b, 4.95, 3.75, -14.5, .35, 1.5); toa(b, 4.5, 3.35, -14.5, -.5, 1.5); tali(b, (4.75, 3.4, -14.65), (2.7, 1.1, -14.1), .2, .008, W * .03, 9, 3)
    for s in (-1, 1): bambu(b, (s * 7.75, -.05, -15.45), (s * 7.8, 6.75, -15.5), .075, .055, halus=1, n=9)   # tiang spanduk besar
    B_.put(b, (0, 0, PZ + 10.35)); K_.put(k, (0, 0, PZ + 10.35))
def warung():
    q, r = Kantong(), Kantong()
    for x in (-2, 2):
        for z, h in ((1.1, 2.35), (-1.1, 2.0)): box(q, (x, h / 2, z), (.09, h, .09), 'papan', W * .8)
    for z, y in ((1.1, 2.30), (-1.1, 1.97)): box(q, (0, y, z), (4.4, .08, .06), 'papan', W * .7)
    for s in (-1, 1): box(q, (s * 2.0, .95, 0), (.03, 1.9, 2.2), 'anyam', lin('#d9c08a'), m=1.0)
    for i in range(4): box(q, (-1.5 + i, .95, -1.1), (.98, 1.9, .03), 'anyam', lin('#d9c08a'), m=1.0)
    for i in range(5): box(q, (-1.6 + i * .8, .45, .95), (.79, .9, .04), 'papan', [lin('#4f9ac0'), lin('#5aa2c6')][i % 2], m=.9)
    box(q, (0, .92, .78), (4.1, .05, .62), 'papan', W * .85); box(q, (0, 1.45, -.75), (3.7, .04, .4), 'papan', W * .6); box(q, (0, .45, 2.15), (3.2, .05, .30), 'papan', W * .8)
    for x in (-1.4, 1.4): box(q, (x, .22, 2.15), (.07, .44, .26), 'papan', W * .7)
    for i in range(7): x = -1.7 + i * .42; lathe(q, [(.095, .95), (.105, 1.0), (.105, 1.16), (.08, 1.20)], W, 'toples', 7, (x, 0, .82), .22); lathe(q, [(.088, 1.19), (.088, 1.235), (0, 1.24)], lin(['#d83a34', '#2f6fc0', '#e8b030'][i % 3]), n=7, p=(x, 0, .82))
    for x in (1.35, 1.72): box(q, (x, 1.13, .75), (.30, .36, .30), 'etalase', lin('#ffe0b0'), m=0)   # blek kerupuk
    for i in range(9): box(q, (-1.6 + i * .4, 1.60, -.75), (.26, .26 + .05 * (i % 3), .2), 'kardus' if i % 2 else 'jajan', W, m=0)
    for i in range(15):   # renteng jajan
        x = -1.85 + i * .265; L = rng.uniform(.55, .85); u = rng.integers(0, 6) / 8; card(r, [(x - .06, 2.2 - L, 1.12), (x + .06, 2.2 - L, 1.12), (x + .06, 2.22, 1.12), (x - .06, 2.22, 1.12)], 'jajan', W, [.05, .05, 0, 0], uv=[(u, 0), (u + .125, 0), (u + .125, 1), (u, 1)])
    for j, x in enumerate((-.9, -.55, .7)):  # pisang gantung
        for i in range(12): a = i * .55; p = np.array([x + .07 * math.cos(a), 1.96 - .035 * (i // 2), 1.3 + .07 * math.sin(a)]); pipe(q, [p, p + [.035 * math.cos(a), -.05, .035 * math.sin(a)], p + [.03 * math.cos(a), -.12, .03 * math.sin(a)]], [.012, .018, .008], 'polos', 5, lin('#e2b53a' if j else '#9fae3a'))
    terpal(r, (-2.6, 1.98, 2.7), (2.6, 1.98, 2.7), (2.6, 2.22, -1.5), (-2.6, 2.22, -1.5), lin('#e8762c'), -.18, 14, 8, garis=lin('#efe6d2'), goyang=.05)
    for s in (-1, 1): bambu(q, (s * 2.45, 0, 2.6), (s * 2.5, 2.05, 2.62), .032, halus=1)
    q.build('Warung', 1.2, .8); r.build('WarungKain', 0)
def gerobak():
    q, r = Kantong(), Kantong(); biru, putih = lin('#2a62b8'), lin('#efe9da')
    box(q, (0, .80, 0), (1.5, .55, .62), 'papan', biru, m=1.2); box(q, (0, .80, .315), (1.36, .40, .01), 'polos', putih, m=0); box(q, (0, 1.09, 0), (1.56, .04, .70), 'papan', putih)
    box(q, (-.32, 1.36, 0), (.82, .50, .56), 'etalase', W, m=0)
    for x in (-.74, .74):
        for z in (-.30, .30): box(q, (x, 1.52, z), (.035, .86, .035), 'papan', biru)
    box(q, (0, 1.98, 0), (1.75, .05, .92), 'seng', W * .95); box(q, (0, 1.88, .34), (1.5, .16, .02), 'polos', lin('#c8352c'), m=0)
    lathe(q, [(0, 1.11), (.20, 1.11), (.21, 1.40), (.215, 1.42), (.12, 1.47), (.03, 1.49), (.03, 1.53), (0, 1.53)], W * .62, n=14, p=(.42, 0, 0))
    for z in (-.37, .37):
        c = (-.35, .34); pipe(q, [(c[0] + .33 * math.cos(t), c[1] + .33 * math.sin(t), z) for t in np.linspace(0, 2 * np.pi, 19)], .02, 'polos', 5, W * .05, u0=0)
        for s in (-1, 1): h_ = .32; q.add([(c[0] - h_ * s, c[1] - h_, z + .004 * s), (c[0] + h_ * s, c[1] - h_, z + .004 * s), (c[0] + h_ * s, c[1] + h_, z + .004 * s), (c[0] - h_ * s, c[1] + h_, z + .004 * s)], [(0, 1, 2, 3)], uvat('roda', [0, 1, 1, 0], [0, 0, 1, 1], .13), W)
        pipe(q, [(.7, .92, z * .8), (1.25, .95, z * .8)], .02, 'papan', 6, W * .7); box(q, (.62, .27, z * .75), (.05, .54, .05), 'papan', biru)
    a = np.linspace(0, 2 * np.pi, 17); rr = np.array([0, .35, .75, 1.15, 1.17])[:, None]; yy = np.array([.46, .40, .24, 0, -.14])[:, None]; C = np.where((np.floor(np.arange(17) / 2) % 2)[None, :, None] > 0, lin('#d8342c'), lin('#f2d24a')); P = np.stack([rr * np.cos(a), 2.05 + yy * np.ones_like(a), rr * np.sin(a)], -1); grid(r, P, uvat('terpal', pp(a / 1.5)[None], rr / 1.2), np.repeat(C, 5, 0), np.stack([np.repeat([[0], [0], [.01], [.02], [.04]], 17, 1), np.full((5, 17), .6)], -1))
    pipe(q, [(1.35, 0, .55), (1.35, 2.5, .55)], .02, 'polos', 6, W * .7); K = Kantong(); K.put(r, (1.35, 0, .55))
    box(q, (1.3, .42, 1.25), (1.7, .05, .28), 'papan', W * .8); [box(q, (x, .2, 1.25), (.06, .4, .24), 'papan', W * .6) for x in (.6, 2.0)]
    lathe(q, [(0, 0), (.17, 0), (.20, .30), (.21, .30), (.19, .28), (0, .26)], lin('#3f8fd0'), n=12, p=(.1, 0, .75)); q.build('Gerobak', 1., .7); K.build('GerobakKain', 0)

def pagar():
    """Satu ruas pagar bambu 8,6 m di sepanjang sumbu x; kampung.js menyambungnya mengelilingi lapangan."""
    b = Kantong(); L, n = 8.6, 4; tegak = []
    for i in range(n + 1):
        x, z = -L / 2 + L * i / n, rng.normal(0, .02) if 0 < i < n else 0; h = rng.uniform(.98, 1.08); tegak.append((x, z, h))
        if i == n: break      # tiang ujung milik ruas berikutnya
        m, c = Kantong(), TUA + (BAMBU - TUA) * rng.uniform(.2, 1); bambu(m, (x, -.05, z), (x + rng.normal(0, .03), h, z + rng.normal(0, .02)), .04, .034, n=6, halus=1, c=c)
        for P, C in zip(m.v, m.c): C[:] = np.where(P[:, 1:2] > .74, lin('#c22a22') if i % 2 else lin('#efeadd'), C) * (1 - .35 * np.clip(1 - P[:, 1:2] / .2, 0, 1))
        b.put(m); lilit(b, (x, .86, z), (0, 1, 0), .042, 2, .02, RAFIA[i % 4], tebal=.010, seg=6, sisi=3)
    for y, r in ((.86, .028), (.40, .024)):
        for a, e in ((-L / 2 - .2, -.1), (-.3, L / 2 + .15)): bambu(b, (a, y + rng.normal(0, .015), .045), (e, y + rng.normal(0, .02), .045), r, n=5)
    for (x0, z0, _), (x1, z1, _) in zip(tegak, tegak[1:]): tali(b, (x0, .63, z0), (x1, .63, z1), rng.uniform(.03, .10), .008, RAFIA[3], 5, 3)
    b.build('Pagar', .5, .6)
def tribun():
    """Tribun bambu selebar 10 m, lima undakan naik ke arah -z; tepi depannya di z = 0."""
    b = Kantong(); X = np.linspace(-5, 5, 6); U, D = .42, .8
    for i in range(5):
        y, z = U * (i + 1), -D * i
        for x in X: bambu(b, (x, -.05, z - .06), (x + rng.normal(0, .02), y + .02, z - .06), .045, n=5)
        for d in (.22, .52): box(b, (0, y, z - d), (10.3, .035, .26), 'papan', W * rng.uniform(.62, .85), rz=rng.normal(0, .002))
        bambu(b, (-5.25, y - .05, z - .03), (5.25, y - .05, z - .03), .035, n=5)
    zb = -D * 5
    for x in X: bambu(b, (x, -.05, zb), (x + rng.normal(0, .03), 3.15, zb), .05, n=5); bambu(b, (x, .1, zb + .02), (x, U, 0), .032, n=4)
    for y in (2.55, 3.05): bambu(b, (-5.3, y, zb), (5.3, y + .03, zb), .035, n=5)
    for a, e in zip(X[:-1:2], X[1::2]): bambu(b, (a, .1, zb - .05), (e, 2.5, zb - .05), .03, n=4)
    for s in (-1, 1): bambu(b, (s * 5.05, .1, -.05), (s * 5.05, 2.95, zb), .04, n=5)
    b.build('Tribun', 1.3, .85)
def tenda_kecil():
    """Tenda lipat 3,4 m; warna terpalnya diatur per salinan."""
    b, k = Kantong(), Kantong()
    for sx in (-1, 1):
        for sz in (-1, 1): bambu(b, (sx * 1.6, -.05, sz * 1.6), (sx * 1.62, 2.25, sz * 1.6), .035, n=5)
    box(b, (0, .74, .9), (2.6, .05, .6), 'papan', W * .75); [box(b, (x, .36, .9), (.06, .72, .5), 'papan', W * .6) for x in (-1.2, 1.2)]; box(b, (.5, .92, .9), (.42, .30, .34), 'kardus', W, m=0); box(b, (-.6, .90, .9), (.40, .26, .30), 'polos', lin('#d8d8d0'), m=0)
    a = np.linspace(0, 2 * np.pi, 5) + np.pi / 4; q = np.linspace(0, 1, 5)
    for i in range(4):
        P0, P1 = [np.array([math.cos(t) * 2.5, 2.22, math.sin(t) * 2.5]) for t in (a[i], a[i + 1])]; tepi = P0 * (1 - q[:, None]) + P1 * q[:, None]; v = np.array([0, .5, 1])[:, None, None]; P = tepi[None] * (1 - v) + np.array([0, 3.05, 0]) * v; P[1, :, 1] -= .12
        grid(k, P, uvat('terpal', pp(q)[None], v[..., 0]), W * [.92, 1, .85, .95][i], np.full((3, 5, 2), .0) + np.array([.02, .3])); J = np.stack([tepi - [0, .28 + .06 * (e % 2), 0] * np.ones((5, 1)) if e else tepi for e in (1, 0)]); grid(k, J, uvat('terpal', pp(q)[None], np.array([[0], [.15]])), W * .8, np.stack([np.repeat([[.05], [0]], 5, 1), np.full((2, 5), .3)], -1))
    b.build('TendaKecil', .8, .6); k.build('TendaKecilKain', 0)
def pojok():
    """Bendera pojok: bilah bambu 1,6 m dan kain segitiga."""
    b, k = Kantong(), Kantong(); bambu(b, (0, -.05, 0), (.02, 1.62, .01), .022, .016, n=6, halus=1)
    u = np.linspace(0, 1, 5); P = np.stack([np.stack([.02 + .46 * u, 1.58 - .17 * u - (.34 * (1 - u)) * j, 0 * u], -1) for j in (1, 0)]); grid(k, P, uvat('polos', u[None], np.array([[0], [1]])), W, np.stack([np.broadcast_to(.16 * u, (2, 5)), np.full((2, 5), .2)], -1)); b.build('Pojok', 0); k.build('PojokKain', 0)
def hiasan(b, k):
    """Rentang bendera kecil merah putih, tiangnya, dan rangka papan klasemen."""
    z0 = PZ - 8.2; T = [(x, 6.2 + .3 * (i % 2), z0 + .4 * (i % 3)) for i, x in enumerate((-61, -48.5, -36.5, -24.5, -12.8))]; T = T + [(-x, y, z) for x, y, z in T[::-1]]; sudut = [(s * 62.5, 5.6, z) for s in (-1, 1) for z in (-32, -19, -6, 7, 20, 33)]
    J = [(T[i], T[i + 1]) for i in range(9) if i != 4] + [(T[4], (-7.8, 6.7, PZ - 5.15)), (T[5], (7.8, 6.7, PZ - 5.15))] + [(sudut[i], sudut[i + 1]) for i in range(11) if i != 5] + [(T[0], sudut[0]), (T[9], sudut[6])]
    J += [((x, 7.1, -56), T[i]) for x, i in ((-52.5, 0), (-52.5, 2), (-26.5, 2), (-26.5, 4), (.5, 4), (.5, 5), (27, 5), (27, 7), (53, 7), (53, 9))]
    for x, y, z in T + sudut: bambu(b, (x, -.05, z), (x, y + .1, z), .05, .035, n=6)
    M, P_ = lin('#d02420'), lin('#f2efe6')
    for a, e in J:
        a, e = np.array(a, float), np.array(e, float); L = np.linalg.norm(e - a); p = tali(b, a, e, L * .05, .009, W * .7, 9, 3); n = int(L / .56); d = unit((e - a) * [1, 0, 1])
        for i in range(1, n):
            t = i / n; q = np.array([np.interp(t, np.linspace(0, 1, 9), p[:, j]) for j in range(3)]); w, ph = d * .17, rng.uniform(0, 1)
            for y0, y1, w0, w1, c, g0, g1 in ((0, .19, 1, .95, M, 0, .07), (.19, .38, .95, .9, P_, .07, .16)): k.add([q - w * w0 - [0, y0, 0], q + w * w0 - [0, y0, 0], q + w * w1 - [0, y1, 0], q - w * w1 - [0, y1, 0]], [(3, 2, 1, 0)], uvat('polos', [0, 1, 1, 0], [1, 1, 0, 0]), c, [[g0, ph], [g0, ph], [g1, ph], [g1, ph]])
    for x in (-10.4, 10.4):   # papan klasemen dan jadwal, dicat tangan di tripleks
        box(b, (x, 3.05, PZ - 5.2), (4.7, 2.36, .05), 'papan', W * .55); [box(b, (x, 3.05 + s * 1.2, PZ - 5.16), (4.8, .09, .09), 'papan', lin('#a9713a')) for s in (-1, 1)]; [bambu(b, (x + s * 2.0, -.05, PZ - 5.28), (x + s * 2.0, 4.45, PZ - 5.28), .06, n=6, halus=1) for s in (-1, 1)]
def umbul():
    b, k = Kantong(), Kantong(); t = np.linspace(0, 1, 11); P = np.stack([.0 + .85 * t ** 5, 6.1 * t - .35 * t ** 6, 0 * t], -1); P[0, 1] = -.1; pipe(b, P, .036 - .026 * t, 'bambu', 7, BAMBU, .7); b.build('UmbulTiang', 0)
    v = np.linspace(0, 1, 19); y = 1.35 + 4.35 * v; x0 = np.interp(y, P[:, 1], P[:, 0]) + .03; w = .62 * (1 - .82 * v ** 2.2); U = np.linspace(0, 1, 6)
    C = np.ones((19, 6, 3)); C[:, 4:] = .92; C[:, 1:2] = [.95, .95, .95]; grid(k, np.stack([x0[:, None] + w[:, None] * U, y[:, None] - .22 * U * (1 - v[:, None] * .5), 0 * U + 0 * v[:, None]], -1), uvat('terpal', U[None], pp(v * 3)[:, None]), C, np.stack([np.broadcast_to(U ** 1.3 * .34, (19, 6)), np.full((19, 6), .5)], -1)); k.build('Umbul', 0)

gawang(); bola(); motor(); sepeda(); kursi(); kelapa(); pisang(); rumpun(); semak(); umbul()
pohon('Pohon', 11.5, 6.2, 210, 9, 1.05, '#7a8f3c', 5); pohon('Jauh', 9, 4.6, 50, 4, 1.8, '#6f8a44', 9, .50, .50)
rumah('RumahA', 9, 6.5, 2.9, pintu=1); rumah('RumahB', 7.5, 6, 2.7, teras=1.4, atap=.42, seng=True, pintu=-1); warung(); gerobak(); pagar(); tribun(); tenda_kecil(); pojok()
B, KN = Kantong(), Kantong(); bangunan(B, KN); tenda(B, KN); hiasan(B, KN); B.build('Statis', 1.4, .8); KN.build('StatisKain', 0)
os.makedirs(OUT, exist_ok=True)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'kampung.glb'), export_format='GLB', export_yup=True, export_apply=True, export_materials='NONE', export_vertex_color='ACTIVE', export_all_vertex_colors=False)

def ringkas(path):
    """Simpan titik dalam 16 bit, normal, uv, dan warna dalam 4 byte: ukuran unduhan separuhnya. kampung.js mengembalikan titik ke meter."""
    import json, struct
    d = open(path, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; g = json.loads(d[20:20 + n]); raw = d[28 + n:]; out, views = b'', []
    T = {5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; K = dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4); nama = {i: k for m in g['meshes'] for q in m['primitives'] for k, i in q['attributes'].items()}
    for i, a in enumerate(g['accessors']):
        v = g['bufferViews'][a['bufferView']]; x = np.frombuffer(raw, T[a['componentType']], a['count'] * K[a['type']], v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(a['count'], -1); k = nama.get(i, ''); skala = np.iinfo(x.dtype).max if a.get('normalized') else 1
        if k == 'POSITION':
            t, sk = (x.max(0) + x.min(0)) / 2, float((x.max(0) - x.min(0)).max() / 2); x = np.c_[np.round((x - t) / sk * 32767), np.zeros(len(x))].astype('<i2'); a.update(componentType=5122, normalized=True, min=x[:, :3].min(0).tolist(), max=x[:, :3].max(0).tolist())
            m = next(j for j, m in enumerate(g['meshes']) if m['primitives'][0]['attributes']['POSITION'] == i); next(o for o in g['nodes'] if o.get('mesh') == m).update(translation=t.tolist(), scale=[sk] * 3)
        elif k == 'NORMAL': x = np.c_[np.round(x * 127), np.zeros(len(x))].astype('i1'); a.update(componentType=5120, normalized=True)
        elif k == 'COLOR_0': x = np.round(x / skala * 255).astype('u1'); a.update(componentType=5121, normalized=True)
        elif k.startswith('TEXCOORD') and x.min() >= 0 and x.max() <= 1: x = np.round(x * 65535).astype('<u2'); a.update(componentType=5123, normalized=True)
        if a['type'] != 'SCALAR': views.append(dict(buffer=0, byteOffset=len(out), byteLength=x.nbytes, byteStride=x.strides[0], target=34962))
        else: views.append(dict(buffer=0, byteOffset=len(out), byteLength=x.nbytes, target=34963))
        a.pop('byteOffset', None); a['bufferView'] = i; out += x.tobytes(); out += bytes(-len(out) % 4)
    g.update(bufferViews=views, buffers=[dict(byteLength=len(out))], extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization']); j = json.dumps(g, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    open(path, 'wb').write(struct.pack('<4sIIII', b'glTF', 2, 28 + len(j) + len(out), len(j), 0x4E4F534A) + j + struct.pack('<II', len(out), 0x004E4942) + out)
ringkas(os.path.join(OUT, 'kampung.glb'))
