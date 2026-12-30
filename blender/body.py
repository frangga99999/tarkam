"""Anatomi dan perlengkapan pemain. Menghadap -Y, tinggi +-1,83 m, pose A. Sisi kiri = +X."""
import bpy
import numpy as np
from sdf import Vol, cone, ell, tube, lerp_noise, smin, smax
from kain import drape, lining, ring

J = dict(  # posisi sendi sisi kiri
    hips=(0, 0, .96), spine=(0, .005, 1.07), chest=(0, .012, 1.24), neck=(0, .022, 1.50), head=(0, .008, 1.60), top=(0, .008, 1.83),
    clav=(.03, .0, 1.455), shoulder=(.185, .012, 1.435), elbow=(.385, .022, 1.235), wrist=(.565, -.005, 1.055), hand=(.68, -.012, .94),
    thigh=(.095, .0, .92), knee=(.108, -.008, .50), ankle=(.112, .022, .09), ball=(.120, -.105, .03), toe=(.122, -.185, .025),
    bicep=(.300, -.004, 1.318), fore1=(.445, .013, 1.175), fore2=(.505, .004, 1.115), calf=(.108, .040, .365), shin2=(.111, .015, .18))
A = {k: np.array(v, np.float32) for k, v in J.items()}
ARM = (A['wrist'] - A['shoulder']); ARM /= np.linalg.norm(ARM)
SLEEVE = .185
# Kerangka tangan, titik nol di pergelangan: a searah lengan, b ke arah kelingking (belakang), c ke arah telapak.
PALM = np.array((-.707, 0, -.707), np.float32); PALM -= ARM * (PALM @ ARM); PALM /= np.linalg.norm(PALM)
HAND = np.stack([ARM, np.cross(PALM, ARM), PALM]).astype(np.float32)
def finger(base, turn, bones, curl):
    """Letak sendi satu jari dari pangkal ke ujung; turn: arah melebar, curl: tekukan tiap ruas saat diam (radian)."""
    p = [np.array(base)]; c = 0
    for l, k in zip(bones, curl): c += k; p.append(p[-1] + l * np.array([np.cos(c) * np.cos(turn), np.sin(turn) * np.cos(c), np.sin(c)]))
    return p
CURL = (.12, .20, .12)
FINGER = dict(  # sendi (kerangka tangan) dan jari-jari penampang di tiap sendi
    thumb=(np.array([(.018, -.0200, .0090), (.0500, -.0470, .0220), (.0780, -.0640, .0300), (.1030, -.0745, .0345)]), (.0171, .0135, .0121, .0091)),
    index=(finger((.0900, -.0325, .0010), -.13, (.0430, .0250, .0215), CURL), (.0115, .0103, .0090, .0071)),
    middle=(finger((.0945, -.0108, -.0020), -.03, (.0480, .0290, .0225), CURL), (.0116, .0105, .0092, .0073)),
    ring=(finger((.0890, .0113, -.0010), .08, (.0445, .0270, .0220), CURL), (.0111, .0098, .0088, .0070)),
    pinky=(finger((.0795, .0322, .0030), .21, (.0340, .0200, .0190), CURL), (.0100, .0087, .0078, .0060)))
for _n, (_p, _) in FINGER.items(): A.update({f'{_n}{i + 1}': (A['wrist'] + np.asarray(q, np.float32) @ HAND).astype(np.float32) for i, q in enumerate(_p)})

def noise(P, scale, seed): return lerp_noise(P * np.array(scale, np.float32) + 7.3, seed).astype(np.float32)

def curve(zs, vs, s=.0035):
    """Kurva profil menurut z dari titik-titik kasar, dihaluskan supaya tidak ada rusuk mendatar."""
    t = np.arange(1.42, 1.88, .0005); k = np.exp(-(np.arange(-40, 41) * .0005 / s) ** 2 / 2); v = np.convolve(np.pad(np.interp(t, zs, vs), 40, 'edge'), k / k.sum(), 'valid')
    return lambda z: np.interp(z, t, v).astype(np.float32)
EYE, EYE_R = (.0315, -.0768, 1.7030), .0120      # sama dengan face.js
MOUTH, NOSTRIL = .0245, (.0076, -.1032, 1.6592)   # setengah lebar bibir; letak lubang hidung
def lids(x):
    """Tepi kelopak atas & bawah menurut x (bentuk almon, sudut luar sedikit lebih tinggi)."""
    dx = x - EYE[0]; t = np.clip(1 - (dx / .0152) ** 2, 0, 1); mid = EYE[2] - .0004 + .07 * dx
    return mid + .0041 * t ** .58, mid - .0042 * t ** .75
def lips(x):
    """Batas atas (busur dengan lekuk tengah), garis tengah, dan batas bawah bibir."""
    t = np.clip(1 - (x / MOUTH) ** 2, 0, 1); m = 1.6364 - .0011 * np.exp(-(x / .0050) ** 2) + .0005 * (x / MOUTH) ** 2
    return m + t ** .75 * (.0082 - .0010 * np.exp(-(x / .0030) ** 2)), m, m - .0098 * t ** .62

def ear(v):
    f, t = .42, .20; a = np.array([np.sin(f), np.cos(f), 0]); c = np.array([np.cos(f), -np.sin(f), 0]); b = np.array([0, 0, 1.])
    a, b = a * np.cos(t) - b * np.sin(t), b * np.cos(t) + a * np.sin(t); b, c = b * np.cos(.17) + c * np.sin(.17), c * np.cos(.17) - b * np.sin(.17)     # daun telinga condong keluar ke atas, cuping merapat ke rahang
    Q = (v.P - np.array((.0750, .0150, 1.6900), np.float32)) @ np.stack([a, b, c], 1).astype(np.float32)
    A_, B, C = Q[..., 0], Q[..., 1], Q[..., 2]; k = np.hypot(A_ / .0155, B / .0290); th = np.arctan2(B / .0290, A_ / .0155)      # th 0 = belakang, pi/2 = atas
    v.add(ell(Q, (0, 0, -.0010), (.0165, .0300, .0040)), .006)
    v.add(ell(Q, (-.0030, -.0275, .0004), (.0078, .0085, .0040)), .006)                                   # cuping
    rim = np.clip(np.cos((th - 1.05) / 2.15 * np.pi / 2), 0, 1) ** .5
    v.add(np.hypot((k - .96) * .021, C - .0030) - .0030 * rim + (rim <= 0) * .01, .0025)                   # heliks
    v.cut(np.hypot((k - .76) * .021, C - .0042) - .0021 * rim + (rim <= 0) * .01, .0030)                    # alur skafa
    v.cut(ell(Q, (-.0035, -.0040, .0052), (.0078, .0120, .0062)), .0035)                                   # konka
    v.add(ell(Q, (-.0128, -.0045, .0030), (.0030, .0052, .0034)), .003)                                     # tragus
    v.add(ell(Q, (.0010, -.0175, .0026), (.0050, .0030, .0026)), .003)

def relief(x, z):
    """Tonjolan wajah ke depan (meter) sebagai fungsi letak: satu permukaan menerus, jadi hidung menyatu ke pipi dan alis."""
    g = lambda cx, cz, rx, rz, h, p=1: h * np.exp(-(((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2) ** p)
    # hidung: punggung, ujung, cuping, sekat
    ridge = curve([1.650, 1.6545, 1.6575, 1.6605, 1.6635, 1.668, 1.673, 1.680, 1.690, 1.699, 1.707, 1.716, 1.724], [0, .0024, .0074, .0136, .0172, .0186, .0176, .0142, .0096, .0064, .0042, .0022, 0], .0012)(z)
    wide = curve([1.655, 1.662, 1.668, 1.676, 1.688, 1.700, 1.712], [.0090, .0118, .0128, .0114, .0100, .0100, .0130], .002)(z)
    R = ridge * np.exp(-(x / wide) ** 2.7) + g(.0156, 1.6652, .0068, .0068, .0086, 1.5) + g(.0230, 1.6930, .0085, .012, -.0022)
    # bibir: tebal di dekat garis tengah lalu melandai ke batasnya; filtrum di atasnya
    up, mid, dn = lips(x); T = np.clip(1 - (x / (MOUTH + .0040)) ** 2, 0, 1) ** 1.1; a = (z - mid) / np.maximum(up - mid, 6e-4); b = (mid - z) / np.maximum(mid - dn, 6e-4)
    R += np.where(z > mid, .0060 * T * (1 - np.exp(-np.maximum(a, 0) * 5)) * np.where(a < 1, 1 - .50 * a ** 1.5, .50 * np.exp(-(a - 1) * 1.1)), .0062 * T * (1 - np.exp(-np.maximum(b, 0) * 4.5)) * np.where(b < 1, 1 - .45 * b ** 2, .55 * np.exp(-(b - 1) * 1.6)))
    R += g(0, 1.6505, .0030, .0045, -.0011) + g(.0060, 1.6500, .0025, .005, .0006)
    R -= .0011 * np.exp(-((z - mid) / .0012) ** 2) * T ** .5 + g(MOUTH + .0010, 1.6352, .0040, .0045, .0016)      # garis katup dan sudut bibir
    # dagu, alis, lengkung mata, lipatan pipi
    R += g(0, 1.6010, .0185, .0100, .0026) + g(0, 1.6185, .0170, .0050, -.0012) + g(.0230, 1.7245, .0200, .0080, .0042) + g(.0315, 1.7030, .0190, .0135, .0036) + g(.0168, 1.7030, .0058, .0080, -.0034)
    return R + g(.0390, 1.6740, .0150, .0120, .0026) - .0017 * np.exp(-((x - (.0225 + (1.667 - z) * .42)) / .0036) ** 2) * np.clip((z - 1.638) / .006, 0, 1) * np.clip((1.672 - z) / .006, 0, 1)

# scalp dan hairline: kepala sederhana untuk penonton (penonton.py)
def scalp(P):
    d = smin(ell(P, (0, .020, 1.737), (.0745, .094, .088)), ell(P, (0, -.024, 1.684), (.0570, .0655, .084)), .035)
    return smin(d, ell(P, (0, -.058, 1.754), (.046, .026, .030)), .030)
def hairline(x, y):
    """Tinggi garis rambut: dahi, lekuk pelipis, cambang di depan telinga, lalu tengkuk."""
    return np.interp(y, [-.10, -.07, -.050, -.036, -.024, -.012, .002, .016, .034, .060, .12], [1.780, 1.777, 1.768, 1.738, 1.712, 1.690, 1.680, 1.684, 1.660, 1.612, 1.597]) + .006 * np.clip((x - .014) / .030, 0, 1) * np.clip((-y - .045) / .02, 0, 1)
def skull(P):
    """Kepala tanpa mata, telinga, dan leher; rambut tumbuh dari permukaan yang sama."""
    x, y, z = P[..., 0], P[..., 1], P[..., 2]
    push = lambda c, r, h: h * np.exp(-(((x - c[0]) / r[0]) ** 2 + ((y - c[1]) / r[1]) ** 2 + ((z - c[2]) / r[2]) ** 2))      # kuas pahat: + menonjol, - cekung
    # penampang mendatar (superelips) yang berubah menurut tinggi, lalu relief hidung-bibir-dagu
    zs = [1.585, 1.595, 1.605, 1.617, 1.630, 1.645, 1.657, 1.670, 1.685, 1.700, 1.722, 1.745, 1.765, 1.780, 1.795, 1.810]
    F, W, C, N = [curve(zs, q)(z) for q in ([-.0800, -.0905, -.0925, -.0910, -.0925, -.0945, -.0930, -.0910, -.0900, -.0890, -.0945, -.0940, -.0880, -.0785, -.0600, -.0300],
        [.034, .040, .0455, .0510, .0550, .0585, .0620, .0665, .0695, .0695, .0685, .0695, .0690, .0640, .0520, .0300], [-.040, -.032, -.022, -.012, -.005, -.002, -.003, -.006, -.008, -.003, 0, .005, .010, .010, .010, .010], [1.9, 1.85, 1.8, 1.8, 1.78, 1.78, 1.85, 1.9, 1.95, 2.1, 2.2, 2.2, 2.2, 2.1, 2, 2])]
    t = np.clip((-.030 - y) / .035, 0, 1); q = ((x / W) ** N + (np.maximum(C - y - relief(x, z) * t * t * (3 - 2 * t), 0) / (C - F)) ** N) ** (1 / N)
    jaw = np.interp(y, [-.110, -.088, -.060, -.030, -.008, .004, .014, .024], [1.5865, 1.5885, 1.5945, 1.6060, 1.6190, 1.6330, 1.6600, 1.6900]).astype(np.float32)
    d = smax(smax(smax((1 - 1 / np.maximum(q, .05)) * np.hypot(x, np.maximum(C - y, 0)), (jaw - z) * .85, .016), y - .030, .02), z - 1.800, .01)
    d = smin(d, ell(P, (0, .010, 1.735), (.0745, .091, .087)), .022)
    # tulang pipi, pipi cekung, pelipis, sudut rahang
    return d - push((.0480, -.055, 1.6840), (.018, .024, .0110), .0034) + push((.0500, -.045, 1.6530), (.016, .030, .0150), .0030) + push((.0690, -.040, 1.7300), (.020, .024, .018), .0030) - push((.0560, .002, 1.6290), (.014, .018, .0130), .0024)
def head(h=.0012):
    v = Vol((-.108, -.135, 1.455), (.108, .126, 1.834), h); P = v.P; x, y, z = P[..., 0], P[..., 1], P[..., 2]; v.d = skull(P)
    # leher: silinder, trapezius, otot sternomastoid dari belakang telinga ke tulang dada, jakun, lekuk dada
    v.add(cone(P, (0, .026, 1.47), (0, .018, 1.63), .0610, .0535), .018)
    v.add(cone(P, (.022, .046, 1.590), (.070, .032, 1.470), .033, .040), .05)
    v.add(cone(P, (.0130, -.0325, 1.468), (.0540, .015, 1.655), .0088, .0125), .006)
    for c, w, h_ in ((1.5520, .0105, .0055), (1.4830, .0120, -.0060)): v.d -= h_ * np.exp(-((x / .0085) ** 2 + ((y + .040) / .022) ** 2 + ((z - c) / w) ** 2))
    v.cut(ell(P, NOSTRIL, (.0036, .0056, .0042), [[.94, -.34, 0], [.34, .94, 0], [0, 0, 1]]), .0025)
    v.d = smax(v.d, np.hypot(x, y - .022) - .0690 - .85 * np.clip(z - 1.550, 0, 1), .014)      # di dalam kerah leher tidak boleh lebih besar daripada lubangnya
    # mata: kelopak menyelimuti rongga bola mata
    e = np.array(EYE, np.float32); r = np.linalg.norm(P - e, axis=-1); front = y < EYE[1] + .002; up, dn = lids(x); dx = np.abs(x - EYE[0])
    v.add(r - .0142, .010)
    for at, w, h_, L in ((up + .0034, .0009, .0014, .0165), (dn - .0062, .0020, .0010, .0150)): v.d += h_ * np.exp(-((z - at) / w) ** 2) * np.clip(1 - (dx / L) ** 2, 0, 1) * (y < EYE[1])     # lipatan kelopak, kantung mata
    gap = np.maximum(np.maximum(z - up, dn - z), dx - .0152)
    v.cut(np.maximum(np.maximum(gap, r - .0230), y - EYE[1]), .0010)
    v.cut(ell(P, (.0165, -.0905, 1.7015), (.0022, .0050, .0014)), .0015)                                         # sudut dalam
    v.cut(r - EYE_R - .0002, 0)
    ear(v)
    v.keep(1.462 - z); v.keep(np.maximum(np.hypot(x, y - .024) - .076, -9.) - (z - 1.50).clip(0, 1) * 9)
    return v

def hairedge(x, y, z):
    """Jarak (kira-kira meter) dari garis rambut, + di dalam rambut: dahi dan lekuk pelipis, titik pelipis, cambang, belakang telinga, tengkuk."""
    front = y - np.interp(z + .007 * np.clip(1 - (x / .042) ** 2, 0, 1), [1.670, 1.680, 1.698, 1.714, 1.726, 1.737, 1.748, 1.760, 1.769, 1.775, 1.781], [-.006, -.015, -.020, -.027, -.039, -.047, -.047, -.051, -.062, -.080, -.110])
    return np.minimum(front, z - np.interp(y, [-.03, -.008, .024, .034, .044, .058, .076, .110], [1.671, 1.669, 1.672, 1.664, 1.648, 1.626, 1.610, 1.603])).astype(np.float32)
def hair(style):
    """0: belah samping, 1: ikal pendek, 2: pendek disisir ke depan, 3: sisi tipis dengan atas disapu ke belakang, 4: jabrik. Tepinya menipis sampai nol; pudaran ke kulit dilukis di kulit kepala."""
    v = Vol((-.12, -.13, 1.59), (.12, .14, 1.87), .002); P, Q = v.P, v.P0; ss = lambda a, b, t: (lambda q: q * q * (3 - 2 * q))(np.clip((t - a) / (b - a), 0, 1))
    X, y, z = Q[..., 0], P[..., 1], P[..., 2]; inside = hairedge(P[..., 0], y, z) + noise(Q, (130,) * 3, 6) * .003 + noise(Q, (45,) * 3, 7) * .0025; front = np.clip(-y / .085, 0, 1); top = ss(1.705, 1.785, z)
    lock = lambda a, l: noise(np.stack([a * 220, l * 28, z * 40], -1), (1, 1, 1), 3) + .5 * noise(np.stack([a * 410, l * 45, z * 70], -1), (1, 1, 1), 4)      # gumpalan helai memanjang: a melintang, l searah helai
    down = lock(.85 * y + .55 * z, .85 * z - .55 * y)
    if style == 0:
        part = np.exp(-((X - .031 - .02 * y) / .0030) ** 2) * ss(.045, .0, y) * ss(1.76, 1.785, z); inside = np.minimum(inside, z - 1.690)
        thick = .0022 + top * (.0070 + .0025 * front + .0030 * ss(.035, -.030, X)) * (1 - .80 * part) + lock(.80 * X + .60 * y, .8 * y - .6 * X) * .0022 * top + down * .0005 * (1 - top)
    elif style == 1: thick = .0036 + top * .0100 + noise(Q, (60,) * 3, 8) * .0024 * top + np.abs(noise(Q, (140,) * 3, 9)) * .0030
    elif style == 2: thick = .0026 + top * .0055 + front * top * .0025 + lock(X, y) * .0018 * top + down * .0006 * (1 - top)
    elif style == 3: inside = np.minimum(inside, z - 1.748 + .10 * np.clip(y - .03, 0, 1)); thick = .0030 + ss(1.750, 1.800, z) * (.0110 + .0085 * front) + lock(X, y) * .0026 * top
    else: tuft = np.abs(noise(Q, (62,) * 3, 21)) * (1 - .4 * front) + .5 * np.abs(noise(Q, (120,) * 3, 22)); inside = np.minimum(inside, z - 1.700); thick = .0030 + top * (.0060 + .0120 * tuft) + down * .0006 * (1 - top)
    v.add(skull(P) - thick * ss(-.002, .014 + .034 * top, inside), 0)
    v.keep(.0015 - inside, .003); v.cut(ell(P, (.0800, .013, 1.688), (.016, .023, .034)), .004)
    return v

class Limb(Vol):
    """Volume miring mengikuti lengan (P0 = kerangka tangan, P = letak sebenarnya); hasilnya dicerminkan."""
    def __init__(s, lo, hi, h): super().__init__(lo, hi, h, mirror=False); s.P = s.P0 @ HAND + A['wrist']
    def mesh(s, name):
        ob = super().mesh(name); c = np.empty(len(ob.data.vertices) * 3, np.float32); ob.data.vertices.foreach_get('co', c); ob.data.vertices.foreach_set('co', (c.reshape(-1, 3) @ HAND + A['wrist']).ravel())
        ob.modifiers.new('m', 'MIRROR'); bpy.ops.object.modifier_apply(modifier='m'); return ob
gauss = lambda *q: np.exp(-sum((d / r) ** 2 for d, r in q))
def seg(Q, a, b):
    """Letak sepanjang ruas (0..1) dan jarak ke ruas."""
    a, d = np.asarray(a, np.float32), np.asarray(b, np.float32) - np.asarray(a, np.float32); t = np.clip((Q - a) @ d / (d @ d), 0, 1); return t, np.linalg.norm(Q - a - t[..., None] * d, axis=-1)
def line(X, Y, pts):
    """Jarak ke garis patah di bidang (X, Y)."""
    d = np.full(X.shape, 9., np.float32); q = np.stack([X, Y], -1)
    for a, b in zip(pts[:-1], pts[1:]): d = np.minimum(d, seg(q, a, b)[1])
    return d

def upper_arm(P):
    """Deltoid menyempit ke lekuk di atas siku; bisep di depan, trisep berbentuk tapal kuda di belakang. Lingkar bawahnya sama dengan pangkal lengan bawah supaya siku tidak menggelembung."""
    s, e = A['shoulder'], A['elbow']; d = cone(P, s, e, .0500, .0335)
    d = smin(d, ell(P, s + (.012, 0, -.018), (.058, .055, .066)), .03)
    d = smin(d, cone(P, s * .66 + e * .34 + (-.006, -.0185, -.006), s * .28 + e * .72 + (-.002, -.0125, -.002), .0365, .0255), .024)      # bisep
    d = smin(d, cone(P, s * .70 + e * .30 + (.010, .0185, .006), s * .36 + e * .64 + (.006, .0150, .004), .0330, .0205), .018)       # trisep kepala panjang
    return smin(d, cone(P, s * .60 + e * .40 + (-.010, .0160, -.008), s * .34 + e * .66 + (-.006, .0130, -.005), .0300, .0205), .018)   # trisep kepala samping
def forearm(P, Q):
    """Penampang lonjong yang mengalir dari siku ke pergelangan: paling tebal sepertiga pertama, lalu menipis menjadi urat dan tulang."""
    a, b, c = Q[..., 0], Q[..., 1], Q[..., 2]; at = [-.302, -.278, -.254, -.212, -.170, -.120, -.070, -.030, .000, .034]; f = lambda v: np.interp(a, at, v).astype(np.float32)
    mid = f([.0060, .0070, .0075, .0070, .0055, .0045, .0015, 0, 0, 0]); d = (np.sqrt(((b - mid) / f([.0170, .0275, .0318, .0362, .0362, .0314, .0286, .0272, .0276, .0190])) ** 2 + (c / f([.0165, .0270, .0308, .0332, .0314, .0264, .0224, .0200, .0190, .0085])) ** 2) - 1) * f([.017, .032, .035, .036, .034, .029, .025, .022, .021, .012])
    d = np.maximum(np.maximum(d, -.302 - a), a - .034)
    d = smin(d, cone(Q, (-.290, -.004, -.0120), (-.165, -.0130, -.0095), .0110, .0145), .022)      # brakioradialis, berpangkal di lengan atas
    d = smin(d, cone(Q, (-.222, .003, .0130), (-.125, .004, .0085), .0160, .0120), .022)           # penekuk jari
    d = smin(d, cone(Q, (-.215, .0215, -.0095), (-.110, .0160, -.0110), .0110, .0080), .018)       # pengulur jari
    d = smin(d, cone(Q, (-.250, .0290, .0010), (-.050, .0190, -.0050), .0070, .0050), .012)        # tepi tulang hasta
    d = smin(d, ell(Q, (-.257, .0315, .000), (.0140, .0085, .0110)), .014)                         # ujung siku
    for y, z, r in ((-.0060, .0178, .0026), (.0030, .0184, .0022)): d = smin(d, cone(Q, (-.085, y * 1.2, z + .0040), (-.008, y, z), r, r), .006)      # dua urat di sisi dalam pergelangan
    for p in (((-.205, -.020, -.0265), (-.150, -.004, -.0285), (-.095, .004, -.0235), (-.030, .000, -.0190)), ((-.150, -.004, -.0285), (-.110, -.016, -.0215), (-.050, -.018, -.0165))):      # pembuluh balik di punggung lengan
        for u, w in zip(p[:-1], p[1:]): d = smin(d, cone(Q, u, w, .0021, .0019), .0045)
    return smin(d, ell(Q, (-.012, .0205, -.0115), (.0095, .0075, .0075)), .012)                    # tonjolan pergelangan sisi kelingking
def arms():
    v = Limb((-.405, -.092, -.074), (.208, .086, .074), .00105); P, Q = v.P, v.P0; a, b, c = Q[..., 0], Q[..., 1], Q[..., 2]
    # Tebal otot: ditambah dari luar supaya bentuk dan uratnya tetap. Lengan bawah paling berisi di dekat siku, pergelangan bertambah sedikit.
    v.add(upper_arm(P) - .0090, 0); v.add(forearm(P, Q) - np.interp(a, [-.302, -.254, -.212, -.170, -.120, -.070, -.030, 0, .034], [.0090, .0092, .0096, .0092, .0078, .0056, .0042, .0036, .0024]).astype(np.float32), .026)
    # telapak: empat tulang telapak, bantalan pangkal jempol dan kelingking, bantalan di pangkal jari
    palm = np.full(a.shape, 1., np.float32); joint = {n: [np.asarray(q, np.float32) for q in p] for n, (p, _) in FINGER.items()}
    for n, y in (('index', -.0142), ('middle', -.0050), ('ring', .0046), ('pinky', .0138)): palm = smin(palm, cone(Q, (.004, y, .000), joint[n][0] + (0, 0, .0010), .0156, .0124), .012)
    palm = smin(palm, ell(Q, (.0400, -.0222, .0136), (.0325, .0188, .0144), [[.86, .51, 0], [-.51, .86, 0], [0, 0, 1]]), .012)
    palm = smin(palm, ell(Q, (.0420, .0224, .0112), (.0340, .0156, .0136)), .012); palm = smin(palm, ell(Q, (.0790, .0011, .0080), (.0118, .0385, .0098)), .010)
    palm += .0030 * gauss((a - .055, .020), (b - .003, .012), (c - .016, .009))
    v.add(palm, .014)
    # jari: ruas mengecil, buku jari, bantalan tiap ruas, lipatan, kuku
    for n, (p, r) in FINGER.items():
        p = joint[n]; thumb = n == 'thumb'; d = np.full(a.shape, 1., np.float32); up = np.array((-.0, -.72, -.69) if thumb else (0, 0, -1.), np.float32)
        for i in range(3): d = smin(d, cone(Q, p[i], p[i + 1], r[i] * (.98 if i else 1), r[i + 1]), .003)
        for i in range(3):
            u = p[i + 1] - p[i]; L = np.linalg.norm(u); u = u / L; w = up - u * (up @ u); w /= np.linalg.norm(w); x = np.cross(u, w); q = Q - p[i]; s, h, m = q @ u, q @ w, q @ x
            if i or not thumb: d = smin(d, ell(np.stack([s, m, h], -1), (L * .52, 0, -r[i + 1] * .34), (L * .34, r[i + 1] * .86, r[i + 1] * .92)), .004)      # bantalan
            if i: palmar = np.clip(-h / (.6 * r[i]), 0, 1); d += .0009 * gauss((s - .0004, .0011)) * palmar * (np.abs(m) < r[i] * 1.2) + .0005 * gauss((s - .0040, .0009)) * palmar * (np.abs(m) < r[i] * 1.2)      # lipatan sisi telapak
            if i: d -= .0011 * gauss((s, .0062), (m, r[i] * .75)) * np.clip(h / r[i], 0, 1); d += sum(.00055 * gauss((s - o, .0008), (m, r[i] * .7)) for o in (-.0034, -.0008, .0018, .0042)) * np.clip(h / (.6 * r[i]), 0, 1)      # kerutan buku jari
            if i == 2:      # kuku: parit lipatan kulit, lalu lempeng melengkung yang menjorok ke ujung
                n_ = np.stack([s - L * .82, m, h - r[3] * (.62 if thumb else .70) + .10 * (s - L * .82)], -1); d = smax(d, -ell(n_, (0, 0, .0012), (L * .47, r[3] * 1.08, .0040)), .0008); d = smin(d, ell(n_, (.0006, 0, 0), (L * .43, r[3] * .93, .0024)), .0003)
        v.add(d, .0075 if thumb else .0042)
    # selaput jempol, buku kepalan, urat pengulur dan pembuluh di punggung tangan, garis telapak
    t, web = seg(Q, joint['thumb'][1] + (-.006, .004, -.002), joint['index'][0] + (-.012, .002, .002)); v.add(web - .0080 + .0022 * np.sin(np.pi * t), .012)
    back, inner = np.clip(-c / .006, 0, 1), np.clip((c - .004) / .005, 0, 1)
    for n, y in (('index', -.0060), ('middle', -.0015), ('ring', .0030), ('pinky', .0075)):
        k = joint[n][0]; v.add(ell(Q, k + (.0005, 0, -.0042), (.0100, .0088, .0094)), .005); t, _ = seg(Q[..., :2], (.010, y), k[:2]); v.d -= .0010 * gauss((line(a, b, [(.006, y), tuple(k[:2])]), .0026)) * back * (a < k[0]) * np.clip((a - .008) / .02, 0, 1)
    v.d -= .0006 * gauss((line(a, b, [(-.170, -.020), (-.110, -.006), (-.055, -.014), (.012, -.002), (.040, .008), (.062, .0005)]), .0019)) * back + .0005 * gauss((line(a, b, [(-.120, .012), (-.050, .006), (.018, .014), (.040, .008), (.066, .020)]), .0018)) * back
    for path in ([(.074, .038), (.0745, .012), (.081, -.010), (.090, -.018)], [(.050, .034), (.058, .010), (.066, -.014), (.068, -.036)], [(.068, -.036), (.052, -.013), (.030, -.004), (.008, -.004)], [(.001, -.03), (.002, .03)], [(-.006, -.03), (-.005, .03)]): v.d += .0010 * gauss((line(a, b, path), .0014)) * inner
    v.keep(SLEEVE - .05 - (P - A['shoulder']) @ ARM)
    return v

def leg_sdf(P):
    h, k, a = A['thigh'], A['knee'], A['ankle']
    d = cone(P, h, k, .086, .051)
    d = smin(d, cone(P, h * .6 + k * .4 + (.012, -.030, 0), h * .16 + k * .84 + (.020, -.019, 0), .048, .027), .026)      # paha depan luar
    d = smin(d, cone(P, h * .5 + k * .5 + (-.022, -.022, 0), h * .10 + k * .90 + (-.028, -.017, 0), .042, .025), .024)     # tetesan paha dalam
    d = smin(d, cone(P, h * .6 + k * .4 + (0, .032, 0), h * .16 + k * .84 + (0, .020, 0), .048, .030), .03)
    for x in (-.030, .030): d = smin(d, cone(P, h * .25 + k * .75 + (x, .034, 0), k + (x * 1.1, .031, -.045), .0125, .0085), .018)      # urat belakang lutut
    d = smin(d, ell(P, k + (0, -.002, -.002), (.0545, .045, .040)), .025)                                               # bonggol sendi
    d = smin(d, cone(P, k + (0, -.02, -.05), a + (0, -.006, .03), .040, .030), .02)
    d = smin(d, ell(P, (.084, .034, .365), (.036, .041, .098)), .028)       # betis dalam lebih rendah dan lebih besar
    d = smin(d, ell(P, (.132, .032, .380), (.034, .038, .086)), .028)
    d = smin(d, cone(P, (.108, .036, .345), (.110, .024, .190), .040, .025), .03); d = smin(d, cone(P, (.110, .034, .22), a + (0, .026, 0), .018, .0125), .022)      # betis menirus ke urat tumit
    d = smin(d, cone(P, k + (.001, -.041, -.030), (.1085, -.0420, .425), .0105, .0125), .014)      # urat tempurung ke tulang kering
    d = smin(d, ell(P, k + (.001, -.046, .006), (.0235, .0125, .0265)), .012)                       # tempurung
    x, y, z = P[..., 0], P[..., 1], P[..., 2]
    for sx in (-1, 1): d = d + .0042 * gauss((x - k[0] - sx * .029, .011), (y + .047, .020), (z - .497, .017))      # lekuk di kiri-kanan tempurung
    d = d + .0030 * gauss((x - k[0], .022), (y + .050, .020), (z - .547, .012))
    for c, r in (((.0785, .021, .100), (.013, .015, .015)), ((.1445, .026, .090), (.012, .014, .016))): d = smin(d, ell(P, c, r), .014)      # mata kaki
    return smin(d, ell(P, a + (0, 0, 0), (.035, .036, .030)), .02)
def legs():
    v = Vol((-.21, -.12, .40), (.21, .12, .74), .0022); P = v.P
    v.add(leg_sdf(P), 0)
    v.keep(.415 - P[..., 2]); v.keep(P[..., 2] - .725)
    return v
def socks():
    v = Vol((-.19, -.11, .07), (.19, .12, .475), .0017); P = v.P; x, y, z = P[..., 0], P[..., 1], P[..., 2]; turn = np.arctan2(x - .108, -(y - .012)); leg = leg_sdf(P)
    cuff = np.clip((z - .4235) / .0015, 0, 1); rib = cuff * (np.sin(turn * 46) * .0009 + .0024) + (1 - cuff) * np.sin(turn * 34) * .00042
    fold = noise(v.P0, (16, 16, 70), 21) * np.clip((.21 - z) / .12, 0, 1) * .0040 + .0016 * np.sin(z * 300 + 3 * np.sin(turn)) * np.clip((.150 - z) / .03, 0, 1); inside = np.clip((.126 - z) / .012, 0, 1); fold = fold * (1 - inside) - .0085 * inside      # di dalam sepatu kaus kaki mengecil supaya tidak menyembul saat pergelangan menekuk
    pad = np.clip((.95 + .10 * np.clip((z - .28) / .1, 0, 1) - np.abs(turn)) / .10, 0, 1) * np.clip((z - .165) / .008, 0, 1) * np.clip((.392 - .020 * turn ** 2 - z) / .006, 0, 1)      # pelindung tulang kering: tepinya membekas di kaus kaki
    v.add(leg - .0042 - rib - fold - .0050 * pad - .0022 * gauss((z - .418, .004)), 0)
    v.keep(z - .462, .004); v.keep(.088 - z)
    v.cut(smax(leg + .0005, .440 - z, .001), 0)
    return v

def torso_sdf(P):
    """Badan atlet: rongga dada, pinggang yang meramping, lalu otot satu per satu (dada, punggung lebar, trapezius, belikat, bahu, perut, otot miring, tulang belakang)."""
    x, y, z = P[..., 0], P[..., 1], P[..., 2]; g = lambda c, r: gauss((x - c[0], r[0]), (y - c[1], r[1]), (z - c[2], r[2]))
    at = [.80, .88, .96, 1.04, 1.11, 1.18, 1.25, 1.32, 1.39, 1.445, 1.50, 1.56]
    d = tube(P, at, [.160, .166, .161, .144, .135, .142, .158, .170, .166, .130, .078, .066], [.116, .118, .110, .099, .094, .098, .106, .112, .106, .092, .080, .072], [.012, .013, .010, .002, -.002, -.001, .002, .006, .013, .019, .024, .024], 2.15)
    # punggung lebar: dari ketiak menyempit ke pinggang, inilah yang membentuk huruf V
    d = smin(d, cone(P, (.144, .034, 1.350), (.098, .050, 1.130), .062, .028), .040)
    # dada: dua lempeng miring dengan tepi bawah yang tegas, serat atasnya naik ke tulang selangka
    pec = smin(smax(ell(P, (.078, -.046, 1.372), (.104, .0440, .086), [[.95, .30, .06], [-.30, .95, 0], [-.06, -.02, 1]]), 1.312 + .10 * np.clip(x - .07, 0, 1) - z, .020), cone(P, (.050, -.058, 1.395), (.165, -.022, 1.402), .034, .040), .035)
    d = smin(d, pec, .034)
    # perut enam kotak dan otot miring di atas tulang panggul
    for h, r in ((1.225, .030), (1.165, .029), (1.100, .034)): d = smin(d, ell(P, (.034, -.088 + .10 * (1.225 - h) ** 2, h), (.031, .016, r)), .014)
    d = smin(d, cone(P, (.112, -.020, 1.190), (.126, -.004, 1.000), .028, .034), .050)
    for k in range(4): d = smin(d, cone(P, (.134 - .006 * k, -.046 - .004 * k, 1.284 - .032 * k), (.144 - .006 * k, -.004, 1.306 - .032 * k), .0070, .0100), .020)      # serratus: jari-jari otot di sisi rusuk
    # punggung: belikat dan otot yang menutupnya, otot tegak di kiri-kanan tulang belakang
    d = smin(d, ell(P, (.092, .088, 1.375), (.062, .030, .070), [[.94, .20, .28], [-.18, .98, -.05], [-.28, 0, .96]]), .026)
    d = smin(d, cone(P, (.034, .080, 1.280), (.040, .088, 1.000), .030, .030), .022)
    # trapezius: dari tengkuk melandai ke ujung bahu, lalu bongkahan bahu tiga serat
    d = smin(d, cone(P, (.024, .040, 1.555), (.146, .020, 1.455), .034, .032), .034); d = smin(d, cone(P, (.020, .070, 1.500), (.030, .095, 1.300), .030, .020), .030)
    s = A['shoulder']; d = smin(d, ell(P, s + (.006, .000, -.012), (.064, .063, .074)), .046)
    for q in (-.026, .026): d = smin(d, ell(P, s + (.008, q, -.030), (.043, .034, .064)), .022)
    # alur: tulang dada, tulang belakang, garis putih perut, bawah dada, cekungan bawah selangka
    d = d + .0060 * gauss((x, .012)) * np.clip((-y - .03) / .03, 0, 1) * np.clip((z - 1.02) / .06, 0, 1) * np.clip((1.43 - z) / .04, 0, 1) + .0120 * gauss((x, .016)) * np.clip((y - .03) / .03, 0, 1) * np.clip((z - .98) / .06, 0, 1) * np.clip((1.47 - z) / .05, 0, 1)
    return d - .0045 * g((.075, -.055, 1.452), (.060, .030, .008)) + .0040 * g((.110, -.060, 1.425), (.030, .030, .012))
TILT = .26      # kemiringan lubang leher: depan lebih rendah
NECK = (.0905, -.010), (.0735, .0095)      # penampang kerah: (jari-jari, tinggi terhadap bidang leher) tepi bawah dan bibir atas
rise = lambda P: P[..., 2] - 1.514 - (P[..., 1] - .02) * TILT - .020 * P[..., 0] ** 2 / (P[..., 0] ** 2 + (P[..., 1] - .022) ** 2 + 1e-9)      # tinggi terhadap bidang leher: condong ke depan, naik di pundak
def across(P):
    """Letak melintang kerah: 0 tepi bawah, 1 bibir atas; dan jaraknya dari sumbu penampang itu."""
    a, b = np.array(NECK, np.float32); q = np.stack([np.hypot(P[..., 0], P[..., 1] - .022), rise(P)], -1) - a; d = b - a; t = np.clip(q @ d / (d @ d), 0, 1); return t, np.linalg.norm(q - t[..., None] * d, axis=-1)
def yoke(P):
    """Batas atas badan jersey: turun dari tepi kerah, curam ke dada, landai ke bahu."""
    rho = np.hypot(P[..., 0], P[..., 1] - .022) + 1e-6; s = np.where(P[..., 1] < .022, .95, .60) + (.36 - np.where(P[..., 1] < .022, .95, .60)) * (P[..., 0] / rho) ** 2
    return (rise(P) + .010 + s * (rho - NECK[0][0])) / np.sqrt(1 + s * s)
def jersey(name):
    v = Vol((-.44, -.20, .80), (.44, .22, 1.56), .0062); P = v.P; z = P[..., 2]; t = (P - A['shoulder']) @ ARM
    r = np.linalg.norm(P - A['shoulder'] - t[..., None] * ARM, axis=-1); sleeve = smax(r - np.interp(t, [0, .08, .185], [.056, .064, .071]), -.09 - t, .06)
    chest = lambda P: smin(torso_sdf(P), ell(P, (0, -.040, 1.32), (.085, .058, .11)), .04)      # kain membentang di antara otot dada
    v.add(smin(smax(chest(P) - .0065 - .015 * np.clip((1.16 - z) / .26, 0, 1), yoke(P), .02), smax(sleeve, t - SLEEVE - .02, 0), .05), 0)
    b = Vol((-.60, -.20, .72), (.60, .22, 1.56), .009); Q = b.P; b.add(smax(chest(Q), yoke(Q) + .008, .02), 0); b.add(cone(Q, A['shoulder'], A['elbow'], .046, .056), .02); b.add(tube(Q, [.70, .84, .92, 1.00], [.160, .176, .172, .160], [.112, .130, .124, .108], [.012, .014, .010, .002]), .03)
    hem = [(0, 0, .862), (0, 0, -1)]; cuffs = [[A['shoulder'] * (s, 1, 1) + ARM * (s, 1, 1) * SLEEVE, ARM * (s, 1, 1), lambda p, s=s: np.linalg.norm(p - A['shoulder'] * (s, 1, 1) - ARM * (s, 1, 1) * SLEEVE, axis=1) < .115] for s in (1, -1)]
    hole = lambda p: (np.hypot(p[:, 0], p[:, 1] - .022) < .0810) & (rise(p) > -.06)
    pin = lambda p: np.clip((.112 - np.hypot(p[:, 0], p[:, 1] - .022)) / .02, 0, 1) * (p[:, 2] > 1.40); snug = lambda p: np.clip((p[:, 2] - 1.16) / .24, 0, 1) * np.clip((.24 - np.hypot(p[:, 0], p[:, 1])) / .08, 0, 1)      # kain lebih di pinggang dan lengan, pas di bahu
    o = drape(name, v, [hem, *cuffs], [b], pin, .042, frames=48, bend=.10, seed=11, tilt=(1.6, .9), hole=hole, snug=snug, calm=lambda p: np.clip((.190 - np.sqrt((p[:, 0] * .82) ** 2 + (p[:, 1] - .022) ** 2 + (p[:, 2] - 1.50) ** 2)) / .085, 0, 1)); lining(o, [hem, *cuffs])
    return o
def collar(name, n, m):
    """Kerah rajut: pita tipis yang menyandar di leher, keliling n ruas dan penampang m titik, dengan UV sendiri di atlas jersey."""
    a, b = np.array(NECK); u = np.linspace(-np.pi, np.pi, n + 1); w = np.linspace(0, 1, m); d = (b - a) / np.linalg.norm(b - a); out = np.array((-d[1], d[0])) * (-1 if -d[1] < 0 else 1)
    side = np.where(w < .5, 1, -1); q = np.clip(np.where(w < .5, w * 2.1, (1 - w) * 2.1), 0, 1); prof = a + q[:, None] * (b - a) + (side * .0017 * np.sqrt(np.clip(1 - (2 * q - 1) ** 8, 0, 1)) + .0008 * np.sin(q * np.pi))[:, None] * out      # luar naik, bibir, dalam turun
    U, _ = np.meshgrid(u, w, indexing='ij'); R, H = np.broadcast_to(prof[:, 0], U.shape), np.broadcast_to(prof[:, 1], U.shape); x, y = R * np.sin(U), .022 - R * np.cos(U); z = H + 1.514 + (y - .02) * TILT + .020 * np.sin(U) ** 2
    return ring(name, np.stack([x, y, z], -1), np.stack([.5 + .098 * U / np.pi, np.broadcast_to(.508 + .050 * w, U.shape)], -1))
def shorts(name):
    v = Vol((-.28, -.21, .54), (.28, .23, 1.05), .0062); P = v.P; z = P[..., 2]
    pel = smin(tube(P, [.74, .84, .92, 1.05], [.150, .176, .172, .160], [.108, .130, .124, .108], [.012, .014, .010, .002]), ell(P, (.075, .085, .90), (.085, .064, .085)), .04)
    leg = tube(P, [.52, .60, .75, .86, .95], [.108, .107, .101, .090, .070], [.124, .122, .116, .108, .09], [0, 0, .004, .008, .01], 2.1, np.array([.120, .119, .112, .099, .085]))
    v.add(smin(np.maximum(pel, .80 - z), np.maximum(leg, z - .93), .035), 0)
    b = Vol((-.26, -.20, .44), (.26, .22, 1.04), .008); Q = b.P; b.add(smax(leg_sdf(Q) - .005 + .020 * np.clip((Q[..., 2] - .74) / .10, 0, 1), .028 - Q[..., 0], .03), 0); b.add(np.maximum(tube(Q, [.80, .86, .92, 1.04], [.120, .160, .160, .150], [.09, .112, .112, .100], [.012, .012, .010, .002]), .81 - Q[..., 2]), .03)
    hem = [(0, 0, .588), (0, 0, -1)]
    o = drape(name, v, [[(0, 0, .985), (0, 0, 1)], hem], [b], lambda p: np.clip((p[:, 2] - .875) / .04, 0, 1), .05, frames=40, bend=.25, seed=31, tilt=(-.4, .5), snug=lambda p: np.clip((p[:, 2] - .72) / .14, 0, 1)); lining(o, [hem], .0018); return o

def boots():
    v = Vol((.05, -.215, -.004), (.18, .09, .146), .0013, mirror=False); P = v.P; x, y, z = P[..., 0], P[..., 1], P[..., 2]
    up = cone(P, (.112, .040, .046), (.119, -.10, .036), .039, .036)
    up = smin(up, cone(P, (.113, -.100, .034), (.1115, -.162, .029), .035, .0255), .018)      # ujung kaki condong ke jempol
    up = smin(up, cone(P, (.132, -.085, .030), (.1330, -.135, .0265), .024, .0195), .018)
    up = smin(up, cone(P, (.112, .018, .10), (.115, -.05, .062), .032, .030), .028)
    up = smin(up, cone(P, (.112, .024, .12), (.112, .034, .06), .041, .041), .02)
    up = smin(up, ell(P, (.112, .062, .050), (.026, .018, .030)), .014) + .0030 * gauss((y - .076, .012), (z - .086, .014))      # cangkang tumit, lekuk di atasnya
    up = up + .0045 * gauss((np.abs(x - .113) - .040, .012), (y + .030, .028), (z - .028, .014))                                  # pinggang telapak
    mid = .116 - .02 * np.clip((y + .02) / .06, -1, 1) * .1; w = np.abs(x - mid); on = np.clip((-.012 - y) / .006, 0, 1) * np.clip((y + .108) / .006, 0, 1) * np.clip((z - .045) / .01, 0, 1)
    up = up + .0016 * on * np.clip((.0145 - w) / .002, 0, 1) - .0012 * on * gauss((w - .0170, .0022))                             # lidah sepatu di antara dua baris lubang tali
    s = (y + .100) / .0145; zig = np.abs((s % 2) - 1); row = np.abs(w / .0155 - zig); row2 = np.abs(w / .0155 - (1 - zig))
    lace = np.exp(-(np.minimum(row, row2) * .0145 / .0024) ** 2) * (w < .0175); v.add(up - .0021 * lace * on, 0)
    for k in (-1, 1):      # simpul tali
        v.add(np.abs(np.linalg.norm((P - np.array((mid.mean() + k * .0105, -.020, .0930 - .001 * k), np.float32)) * (1, 1.5, 1.2), axis=-1) - .0082) - .0016, .001); v.add(cone(P, (.116, -.018, .091), (.116 + k * .020, -.046, .080), .0017, .0013), .001)
    v.d += .0009 * gauss((np.abs(y + .126 + .9 * (x - .116) ** 2 / .04) , .0012)) * (z > .026) + .0008 * gauss((np.abs(y - .030 - .35 * (z - .05)), .0012)) * (z > .026) * (z < .105)      # jahitan ujung dan tumit
    v.keep(z - (.112 + .016 * np.clip((y - .0) / .05, -1, 1)), .004)
    v.cut(cone(P, (.112, .022, .18), (.112, .024, .095), .034, .030), .003)
    v.keep(.0165 - z, .004)
    v.add(np.maximum(up - .0026, np.abs(z - .0185) - .0042), .0008)
    for cx, cy in ((.094, .055), (.130, .055), (.092, .018), (.132, .018), (.088, -.075), (.146, -.072), (.086, -.112), (.150, -.108), (.096, -.152), (.132, -.152)):
        v.add(cone(P, (cx, cy, .016), (cx, cy, .004), .0062, .0040), .003)
    return v
