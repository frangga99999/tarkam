"""Kain jersey & celana dijatuhkan sungguhan di atas badan (simulasi kain CPU), jadi lipatan tarik di ketiak, pinggang, dan lengan lahir dari gravitasi, bukan dari derau."""
import numpy as np, bpy, bmesh
from sdf import Vol, lerp_noise

def _obj(name, me): o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o
def _apply(o, kind, **k):
    m = o.modifiers.new('m', kind)
    for a, b in k.items(): setattr(m, a, b)
    bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='m')
def coords(me): c = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', c); return c.reshape(-1, 3)

def drape(name, shell, planes, bodies, pin, grow, frames=60, bend=.06, seed=1, tilt=(0, 0), stiff=12., hole=None, snug=None, calm=None):
    """shell: Vol padat; planes: [titik, normal, daerah(P)] bidang potong bukaan (yang searah normal dibuang); hole(P): titik yang dibuang (lubang leher); bodies: Vol badan penahan; pin(P): bobot jahitan yang menempel di badan;
    grow: kelebihan kain (0.05 = 5%), snug(P): 1 = tanpa kelebihan; calm(P): 1 = kembali ke bentuk awal (sekitar kerah kain rata dijahit). Letak sebelum jatuh disimpan di atribut 'awal' supaya motif, jahitan, dan UV mengikuti kain."""
    o = shell.mesh(name, smooth=3); bm = bmesh.new(); bm.from_mesh(o.data)
    if hole: w = hole(coords(o.data)); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.nonzero(w)[0]], context='VERTS')
    for p, n, *near in planes:
        w = near[0](np.array([q.co for q in bm.verts])) if near else np.ones(len(bm.verts)); V = {q for q, i in zip(bm.verts, w) if i}
        bmesh.ops.bisect_plane(bm, geom=list(V) + [e for e in bm.edges if V.issuperset(e.verts)] + [f for f in bm.faces if V.issuperset(f.verts)], dist=1e-5, plane_co=p, plane_no=n, clear_outer=True)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=shell.h * .3); bm.to_mesh(o.data); bm.free(); P = coords(o.data)
    a = o.data.attributes.new('awal', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', P.ravel())
    for b in bodies:
        c = b.mesh(name + '_badan', smooth=5); c.modifiers.new('c', 'COLLISION'); s = c.collision; s.thickness_outer = .002; s.cloth_friction = 6; s.damping = .6
    R = P; P = P + np.stack([lerp_noise(P * 22 + 3, seed + k) for k in range(3)], -1) * .004; o.data.vertices.foreach_set('co', P.ravel())      # pecahkan simetri
    g = o.vertex_groups.new(name='pin'); w = pin(P)
    for i in np.nonzero(w > .01)[0]: g.add([int(i)], float(w[i]), 'REPLACE')
    g = o.vertex_groups.new(name='pas')
    for i, a in enumerate(snug(P)): g.add([i], float(a), 'REPLACE')
    sc = bpy.context.scene; sc.frame_start = 1; sc.frame_end = frames; sc.gravity = (tilt[0], tilt[1], -9.8); sc.render.fps = 24
    m = o.modifiers.new('kain', 'CLOTH'); s = m.settings; s.quality = 7; s.mass = .12; s.air_damping = 2; s.bending_model = 'ANGULAR'
    s.tension_stiffness = s.compression_stiffness = stiff; s.shear_stiffness = stiff * .4; s.bending_stiffness = bend; s.tension_damping = s.compression_damping = 8; s.shear_damping = 8; s.bending_damping = .5
    s.vertex_group_mass = 'pin'; s.pin_stiffness = 1; s.shrink_min = -grow; s.shrink_max = 0; s.vertex_group_shrink = 'pas'; c = m.collision_settings; c.use_collision = True; c.collision_quality = 3; c.distance_min = .002; c.use_self_collision = False
    m.point_cache.frame_start = 1; m.point_cache.frame_end = frames
    for f in range(1, frames + 1): sc.frame_set(f)
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    for q in [q for q in bpy.data.objects if q.name.startswith(name)]: bpy.data.objects.remove(q)
    o = _obj(name, me); _apply(o, 'SMOOTH', factor=.5, iterations=3); Q = coords(me)
    if calm: w = calm(P)[:, None]; w = w * w * (3 - 2 * w); me.vertices.foreach_set('co', (Q + (R - Q) * w).ravel()); me.update()
    print('LOG kain', name, len(me.vertices), 'geser', float(np.linalg.norm(coords(me) - P, axis=1).max()), flush=True); _apply(o, 'SUBSURF', levels=1); return o

def lining(o, planes, thick=.0016, deep=.010):
    """Kelim: tepi kain dilipat ke dalam, jadi ujung lengan dan celana punya tebal dan bagian dalam. planes: [titik, normal] letak kelim pada bentuk awal;
    bentuk awal bagian dalam diteruskan melewati tepi, jadi ia punya tempat sendiri di UV."""
    bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update(); lay = bm.verts.layers.float_vector['awal']
    for p, n, *_ in planes:
        p, n = np.array(p), np.array(n) / np.linalg.norm(n); E = [e for e in bm.edges if e.is_boundary and all(abs((np.array(v[lay]) - p) @ n) < .006 for v in e.verts)]; N = {v: v.normal.copy() for e in E for v in e.verts}
        for inward, back in ((thick, 0), (.0012, deep)):
            r = bmesh.ops.extrude_edge_only(bm, edges=E)['geom']; new = [v for v in r if isinstance(v, bmesh.types.BMVert)]; E = [e for e in r if isinstance(e, bmesh.types.BMEdge) and e.is_boundary]; M = {}
            for v in new:
                k = next(q for e in v.link_edges if (q := e.other_vert(v)) in N); M[v] = N[k]; v[lay] = v[lay] + type(v.co)(n * (.002 + back)); v.co -= N[k] * inward; v.co -= type(v.co)(n * back)
            N = M
    bm.normal_update(); bm.to_mesh(o.data); bm.free()

def ring(name, P, UV):
    """Jala keliling dari titik (n+1, m, 3) yang ujungnya bertemu; UV per sudut."""
    n, m = P.shape[0] - 1, P.shape[1]; at = lambda i, k: (i % n) * m + k; F = [(at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)) for i in range(n) for k in range(m - 1)]
    me = bpy.data.meshes.new(name); me.from_pydata(P[:n].reshape(-1, 3).tolist(), [], F); uv = me.uv_layers.new(name='UVMap')
    uv.data.foreach_set('uv', np.array([[UV[i, k], UV[i + 1, k], UV[i + 1, k + 1], UV[i, k + 1]] for i in range(n) for k in range(m - 1)], np.float32).ravel()); me.polygons.foreach_set('use_smooth', [True] * len(F)); me.update(); return _obj(name, me)
