// Dua belas bentuk wajah (blend shape) yang dicampur menurut kejadian di lapangan. Tiap bentuk adalah medan geser di sekitar kepala;
// normalnya diturunkan dari medan yang sama, jadi lipatan pipi dan alis ikut menangkap cahaya. Dihitung sekali, dipakai semua pemain.
import * as THREE from 'three';

const { smoothstep: S, clamp, damp } = THREE.MathUtils, BIBIR = (x) => 1.6362 - 0.0011 * Math.exp(-((x / 0.005) ** 2)) + 0.0005 * (x / 0.0245) ** 2; // garis katup bibir, sama dengan lips() di blender/body.py
const g = (p, c, r) => Math.exp(-(((p[0] - c[0]) / r[0]) ** 2 + ((p[1] - c[1]) / r[1]) ** 2 + ((p[2] - c[2]) / r[2]) ** 2));
// Dorongan halus: [pusat, jari-jari, geser] dalam meter; x dicerminkan. satu: hanya sisi kanan wajah.
const kuas = (kuat, ...K) => (p) => { const d = [0, 0, 0]; for (const [c, r, m] of K) { const w = kuat * g(p, c, r); for (let k = 0; k < 3; k++) d[k] += m[k] * w; } return d; };
// Rahang: bibir bawah lepas dari bibir atas tepat di garis katup, dagu berputar turun, sudut bibir hanya ikut sedikit.
function rahang(p) {
  const [x, y, z] = p, depan = S(z, 0.035, 0.075), katup = S(BIBIR(x) - y, -0.0002, 0.0020), luar = S(BIBIR(x) - y, -0.006, 0.022), tepi = S(Math.abs(x), 0.014, 0.026);
  const w = (katup * (1 - tepi) + luar * tepi) * S(y, 1.555, 1.60) * (1 - S(Math.abs(x), 0.03, 0.066)) * depan; return [0, -0.0135 * w, -0.0035 * w];
}
export const BENTUK_WAJAH = {
  senyum: null, // dari Blender, tetap di urutan pertama
  rahang,
  geram: kuas(1.45, [[0.014, 1.7230, 0.098], [0.012, 0.009, 0.022], [-0.0030, -0.0052, 0.0020]], [[0.034, 1.7270, 0.088], [0.014, 0.008, 0.022], [-0.0008, -0.0030, 0.0008]]),
  kaget: kuas(1.25, [[0.028, 1.7280, 0.090], [0.024, 0.011, 0.026], [0, 0.0062, 0]], [[0.030, 1.7110, 0.085], [0.015, 0.0045, 0.018], [0, 0.0016, 0]], [[0.02, 1.752, 0.088], [0.03, 0.012, 0.03], [0, 0.0024, 0.0008]]),
  sedih: kuas(1.4, [[0.0265, 1.6345, 0.088], [0.0115, 0.010, 0.022], [0.0004, -0.0052, -0.0008]], [[0.012, 1.7260, 0.097], [0.011, 0.010, 0.022], [-0.0010, 0.0044, 0.0008]], [[0.036, 1.7260, 0.086], [0.012, 0.009, 0.022], [0, -0.0020, 0]]),
  kernyit: kuas(1.4, [[0.0145, 1.6720, 0.098], [0.0085, 0.010, 0.020], [0.0008, 0.0036, 0.0020]], [[0.012, 1.6425, 0.098], [0.012, 0.0050, 0.018], [0.0006, 0.0034, 0.0010]], [[0, 1.700, 0.105], [0.010, 0.010, 0.018], [0, 0.0012, 0.0014]]),
  picing: kuas(1.35, [[0.032, 1.6900, 0.085], [0.016, 0.0075, 0.022], [0, 0.0040, 0.0012]], [[0.032, 1.7130, 0.087], [0.017, 0.0055, 0.020], [0, -0.0026, 0]], [[0.041, 1.672, 0.074], [0.016, 0.012, 0.024], [0.0008, 0.0030, 0.0020]]),
  monyong: kuas(1.15, [[0.0255, 1.6362, 0.088], [0.011, 0.012, 0.022], [-0.0068, 0, 0.0030]], [[0, 1.6362, 0.102], [0.014, 0.010, 0.020], [0, 0, 0.0062]]),
  gembung: kuas(1.35, [[0.043, 1.6430, 0.065], [0.020, 0.020, 0.030], [0.0072, 0, 0.0046]], [[0.024, 1.636, 0.088], [0.012, 0.010, 0.02], [-0.0010, 0, 0.0014]]),
  sengir: kuas(1.25, [[0.0265, 1.6355, 0.088], [0.0115, 0.010, 0.022], [0.0046, 0.0062, -0.0004]], [[0.041, 1.6610, 0.070], [0.0155, 0.013, 0.024], [0.0014, 0.0036, 0.0028]]),
  nyeri: kuas(1.3, [[0.0265, 1.6350, 0.088], [0.012, 0.012, 0.022], [0.0062, -0.0012, -0.0022]], [[0.012, 1.6290, 0.096], [0.016, 0.0055, 0.018], [0, -0.0026, 0]], [[0.012, 1.6425, 0.097], [0.014, 0.0045, 0.018], [0, 0.0022, 0]], [[0.048, 1.640, 0.045], [0.014, 0.020, 0.030], [0.0022, 0, 0]]),
  kulum: kuas(1.3, [[0.010, 1.6310, 0.100], [0.018, 0.0060, 0.018], [0, 0.0020, -0.0044]], [[0.010, 1.6415, 0.100], [0.018, 0.0050, 0.018], [0, -0.0014, -0.0030]]),
};
export const NAMA_WAJAH = Object.keys(BENTUK_WAJAH), SEBELAH = new Set(['sengir']);

// Geseran letak dan normal satu titik: n' = n - (turunan medan) · n.
export function geser(nama, P, N) {
  const f = BENTUK_WAJAH[nama], s = Math.sign(P[0]) || 1; if (SEBELAH.has(nama) && s < 0) return null;
  const p = [P[0] * s, P[1], P[2]], n = [N[0] * s, N[1], N[2]], d = f(p); if (Math.abs(d[0]) + Math.abs(d[1]) + Math.abs(d[2]) < 1e-6) return null;
  const h = 4e-4, m = [0, 1, 2].map((k) => { const q = [...p]; q[k] += h; const e = f(q); return n[k] - ((e[0] - d[0]) * n[0] + (e[1] - d[1]) * n[1] + (e[2] - d[2]) * n[2]) / h; }), l = Math.hypot(...m) || 1;
  return [[d[0] * s, d[1], d[2]], [(m[0] / l - n[0]) * s, m[1] / l - n[1], m[2] / l - n[2]]];
}
let jadi = null;
export function pasangEkspresi(geometry, asli) {
  jadi ??= (() => {
    const { position: p, normal: n } = asli.attributes, senyum = asli.morphAttributes, hasil = { position: [senyum.position[0]], normal: [senyum.normal?.[0] ?? new THREE.BufferAttribute(new Float32Array(p.count * 3), 3)] };
    for (const nama of NAMA_WAJAH.slice(1)) {
      const a = new Float32Array(p.count * 3), b = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) { const z = p.getZ(i); if (z < 0.01) continue; const r = geser(nama, [p.getX(i), p.getY(i), z], [n.getX(i), n.getY(i), n.getZ(i)]); if (r) { a.set(r[0], i * 3); b.set(r[1], i * 3); } }
      hasil.position.push(new THREE.BufferAttribute(a, 3)); hasil.normal.push(new THREE.BufferAttribute(b, 3));
    }
    return hasil;
  })();
  geometry.morphAttributes = jadi; geometry.morphTargetsRelative = true; return geometry;
}

// Raut yang diminta keadaan: selebrasi, kecewa, kesakitan, memukul, menendang, berlari habis-habisan, berteriak minta bola.
const PUKUL = /^(jab|hook|upper|badan|siku|palu|balik|punch|gpunch|lunge|stomp|betis|lutut|sabit|putar|dorong|sambar|banting|tornado|guntingatas|lututmaut|flykick|samping|salto$)/, TENDANG = /^(strike|kick|plesing|drive|tukik|punggung|trivela|voli|saltobola|silang)/;
export function raut(q, laju, waktu = 0) {
  const r = {}, a = q.action || '', lelah = 1 - (q.stamina ?? 1), sakit = q.sakit || 0;
  if (a === 'celebrate') { const teriak = 0.5 + 0.5 * Math.sin(waktu * 5.3) * Math.sin(waktu * 1.7); return { senyum: 0.95, rahang: 0.35 + 0.6 * teriak, picing: 0.55, kaget: 0.35 * teriak }; }
  if (a === 'dejected') return { sedih: 1, kulum: 0.4, geram: 0.15 };
  if (PUKUL.test(a) || q.move === 'punch' || q.move === 'fly') return { geram: 1, kernyit: 0.75, nyeri: 0.45, rahang: 0.22, picing: 0.3 };
  if (/^(flinch|stagger|blown|trip|curl|dibanting|disambar|fall|ter)/.test(a) || q.move === 'down') return { nyeri: 0.9, picing: 0.95, kernyit: 0.6, geram: 0.45, rahang: 0.35 };
  if (TENDANG.test(a)) return { kulum: 0.7, geram: 0.55, picing: 0.3 };
  if (/^(sundul|header)/.test(a)) return { picing: 0.8, geram: 0.6, kulum: 0.5 };
  if (/^(dive|terbang|catch)/.test(a)) return { kaget: 0.6, rahang: 0.55 };
  if (/^(minta|tunjuk|protes|marah|ktunjuk|wtunjuk)/.test(a)) return { rahang: 0.6 + 0.3 * Math.sin(waktu * 9), geram: 0.5, monyong: 0.2 };
  r.rahang = clamp(0.10 * laju + 0.42 * lelah * (0.6 + 0.4 * Math.sin(waktu * (4 + 4 * laju))), 0, 0.6); r.geram = 0.35 * laju; r.picing = 0.25 * laju + 0.5 * sakit; r.nyeri = 0.7 * sakit; r.sedih = 0.25 * sakit;
  return r;
}
export function campur(isi, mau, dt) { NAMA_WAJAH.forEach((n, i) => { isi[i] = damp(isi[i], mau[n] || 0, 11, dt); }); }
