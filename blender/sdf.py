"""Pemodelan volume (signed distance field) -> mesh lewat OpenVDB bawaan Blender."""
import numpy as np, openvdb, bpy

def lerp_noise(p, seed=0):
    """Value noise 3D halus, rentang kira-kira -1..1. p: (...,3)"""
    rnd = np.random.default_rng(seed).uniform(-1, 1, (32, 32, 32)).astype(np.float32)
    i = np.floor(p).astype(np.int32); f = p - i; f = f * f * (3 - 2 * f)
    out = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = (f[..., 0] if a else 1 - f[..., 0]) * (f[..., 1] if b else 1 - f[..., 1]) * (f[..., 2] if c else 1 - f[..., 2])
                out = out + w * rnd[(i[..., 0] + a) % 32, (i[..., 1] + b) % 32, (i[..., 2] + c) % 32]
    return out

def smin(a, b, k):
    if k <= 0: return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25
def smax(a, b, k): return -smin(-a, -b, k)

def cone(P, a, b, r1, r2):
    a = np.array(a, np.float32); b = np.array(b, np.float32); d = b - a
    t = np.clip(((P - a) @ d) / (d @ d), 0, 1)
    return np.linalg.norm(P - a - t[..., None] * d, axis=-1) - (r1 + (r2 - r1) * t)
def ell(P, c, r, rot=None):
    q = P - np.array(c, np.float32)
    if rot is not None: q = q @ np.array(rot, np.float32)
    r = np.array(r, np.float32)
    k0 = np.linalg.norm(q / r, axis=-1); k1 = np.linalg.norm(q / (r * r), axis=-1) + 1e-6
    return k0 * (k0 - 1) / k1
def tube(P, zs, a, b, cy, n=2.3, cx=0):
    """Badan dengan penampang superelips yang berubah menurut z."""
    z = P[..., 2]; A = np.interp(z, zs, a); B = np.interp(z, zs, b); C = np.interp(z, zs, cy)
    X = np.interp(z, zs, cx) if np.ndim(cx) else cx
    q = (np.abs((P[..., 0] - X) / A) ** n + np.abs((P[..., 1] - C) / B) ** n) ** (1 / n)
    return (q - 1) * np.minimum(A, B)

class Vol:
    def __init__(s, lo, hi, h, mirror=True):
        s.lo, s.h = np.array(lo, np.float32), h
        n = np.ceil((np.array(hi) - lo) / h).astype(int) + 1
        ax = [s.lo[i] + np.arange(n[i], dtype=np.float32) * h for i in range(3)]
        s.P0 = np.stack(np.meshgrid(*ax, indexing='ij'), -1)
        s.P = s.P0.copy()
        if mirror: s.P[..., 0] = np.abs(s.P[..., 0])
        s.d = np.full(s.P.shape[:3], 1.0, np.float32)
    def add(s, f, k=0.01): s.d = smin(s.d, f.astype(np.float32), k); return s
    def cut(s, f, k=0.004): s.d = smax(s.d, -f.astype(np.float32), k); return s
    def keep(s, f, k=0.002): s.d = smax(s.d, f.astype(np.float32), k); return s
    def mesh(s, name, tris=None, smooth=1):
        band = 4 * s.h
        g = openvdb.FloatGrid(band); g.copyFromArray(np.clip(s.d, -band, band))
        g.transform = openvdb.createLinearTransform(voxelSize=s.h)
        pts, quads = g.convertToQuads(isovalue=0.0)
        me = bpy.data.meshes.new(name)
        me.from_pydata((pts + s.lo).tolist(), [], quads.tolist()); me.update()
        ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
        bpy.context.view_layer.objects.active = ob
        for o in bpy.context.selected_objects: o.select_set(False)
        ob.select_set(True)
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
        if smooth:
            m = ob.modifiers.new('s', 'SMOOTH'); m.factor = 0.5; m.iterations = smooth
            bpy.ops.object.modifier_apply(modifier='s')
        return ob

def lowpoly(ob, tris, name):
    lo = ob.copy(); lo.data = ob.data.copy(); lo.name = name
    bpy.context.collection.objects.link(lo)
    bpy.context.view_layer.objects.active = lo
    n = sum(len(p.vertices) - 2 for p in lo.data.polygons)
    m = lo.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris / n)
    m.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier='d')
    return lo
