// Wujud kejutan di lapangan (kejutan.js): ayam jago, kambing, sandal jepit, dan salon musik. Semuanya dibentuk dari bola lonjong dan kerucut berwarna titik; satu bahan untuk semua.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const { sin, cos, abs, max, min, PI, atan2 } = Math, damp = THREE.MathUtils.damp;

// Warna boleh fungsi (x, y, z) supaya bulu dan belang tidak rata.
function cat(g, warna) { const p = g.attributes.position, c = new Float32Array(p.count * 3), w = new THREE.Color(); for (let i = 0; i < p.count; i++) { w.set(typeof warna === 'function' ? warna(p.getX(i), p.getY(i), p.getZ(i)) : warna); c.set([w.r, w.g, w.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; }
const lonjong = (x, y, z, a, b, c, warna, rx = 0, rz = 0, n = 14) => cat(new THREE.SphereGeometry(1, n, n * 0.7 | 0).scale(a, b, c).rotateX(rx).rotateZ(rz).translate(x, y, z), warna);
const batang = (a, b, r0, r1, warna, n = 8) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r1, r0, d.length(), n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); return cat(g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2), warna); };
const kotak = (x, y, z, a, b, c, warna) => cat(new THREE.BoxGeometry(a, b, c).translate(x, y, z), warna);
const lengkung = (titik, r, warna, n = 14) => cat(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(titik.map((t) => new THREE.Vector3(...t))), n, r, 7), warna);
const derau = (x, y, z) => sin(x * 41 + z * 23) * sin(y * 37 - z * 31);
const campur = (a, b) => { const A = new THREE.Color(a), B = new THREE.Color(b), C = new THREE.Color(); return (k) => C.copy(A).lerp(B, max(0, min(1, k))); };

const bahan = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 });
const jala = (...g) => { const m = new THREE.Mesh(mergeGeometries(g), bahan); m.castShadow = m.receiveShadow = true; return m; };
const di = (m, x, y, z, induk) => { m.position.set(x, y, z); induk.add(m); return m; };

// Menghadap +z. Ukuran sedikit lebih besar dari aslinya supaya terbaca dari kamera siaran.
function ayam() {
  const akar = new THREE.Group(), bulu = campur('#7a2a0c', '#d9761e'), leher = campur('#e0851d', '#ffc43a'), hitam = campur('#0c1a16', '#1f5a48');
  const badan = di(jala(lonjong(0, 0.36, 0, 0.125, 0.135, 0.19, (x, y, z) => bulu((y - 0.3) * 4 + 0.35 * derau(x, y, z)), -0.25, 0, 18), lonjong(0, 0.35, 0.1, 0.1, 0.115, 0.1, (x, y, z) => hitam(0.4 + 0.5 * derau(x, y, z))),
    ...[-0.09, -0.045, 0, 0.045, 0.09].flatMap((x, i) => [0, 1].map((k) => lengkung([[x * 0.4, 0.42, -0.14], [x * 0.9, 0.62 + 0.05 * k - abs(i - 2) * 0.02, -0.22 - 0.03 * k], [x * 1.5, 0.66 + 0.06 * k - abs(i - 2) * 0.03, -0.34 - 0.04 * k], [x * 1.9, 0.5 + 0.08 * k, -0.46 - 0.03 * k]], 0.02 - 0.004 * k, (a, b, c) => hitam(0.5 + 0.6 * derau(a, b, c)))))), 0, 0, 0, akar);
  const kepala = di(jala(batang([0, 0, 0], [0, 0.19, 0.06], 0.085, 0.045, (x, y) => leher(y * 4 + 0.3 * derau(x, y, 0)), 12), lonjong(0, 0.22, 0.075, 0.046, 0.05, 0.056, '#e39a2a'), batang([0, 0.215, 0.12], [0, 0.205, 0.175], 0.019, 0.002, '#e8c65a'),
    ...[-0.03, 0.0, 0.03, 0.06].map((z, i) => lonjong(0, 0.275 - abs(i - 1.5) * 0.008, 0.05 + z, 0.009, 0.03, 0.017, '#d3141b')), lonjong(0.014, 0.165, 0.125, 0.011, 0.028, 0.013, '#c81219'), lonjong(-0.014, 0.165, 0.125, 0.011, 0.028, 0.013, '#c81219'), ...[-1, 1].map((s) => lonjong(s * 0.04, 0.23, 0.095, 0.009, 0.011, 0.011, '#120a04'))), 0, 0.42, 0.12, badan);
  const sayap = [-1, 1].map((s) => di(jala(lonjong(s * 0.02, -0.035, -0.03, 0.022, 0.085, 0.14, (x, y, z) => (z < -0.09 ? hitam(0.6) : bulu(0.55 + 0.5 * derau(x, y, z))), 0.15)), s * 0.105, 0.42, 0.02, badan));
  const kaki = [-1, 1].map((s) => di(jala(lonjong(0, -0.02, 0, 0.042, 0.075, 0.05, '#8a3410'), batang([0, -0.06, 0], [0, -0.23, 0.01], 0.013, 0.01, '#e6b53a'), ...[-0.6, 0, 0.6].map((a) => batang([0, -0.23, 0.01], [sin(a) * 0.06, -0.24, 0.01 + cos(a) * 0.07], 0.009, 0.004, '#e6b53a')), batang([0, -0.23, 0.01], [0, -0.24, -0.04], 0.008, 0.003, '#e6b53a')), s * 0.055, 0.245, 0, akar));
  let kepak = 0; akar.scale.setScalar(1.35);
  return { akar, gerak(h, dt, t) {
    const f = h.langkah * 7.5, laju = min(1, h.v / 4); kaki.forEach((k, i) => { k.rotation.x = sin(f + i * PI) * 0.95 * laju; }); kepak = damp(kepak, h.dipegang ? 1 : h.v > 4.5 ? 0.75 : 0, 9, dt);
    sayap.forEach((s, i) => { s.rotation.z = (i ? 1 : -1) * kepak * (0.9 + 0.75 * sin(t * 34)); }); badan.position.y = 0.025 * abs(sin(f)) * laju; badan.rotation.x = 0.28 * laju; badan.rotation.z = 0.08 * sin(f) * laju;
    kepala.position.z = 0.12 + 0.03 * sin(f * 2) * laju; kepala.rotation.x = -0.28 * laju + (h.v < 1.2 && !h.dipegang ? max(0, sin(t * 2.3)) ** 3 * 1.5 : 0); // diam: mematuk tanah
  } };
}
function kambing() {
  const akar = new THREE.Group(), bulu = (x, y, z) => (sin(z * 7 + 1.2) + sin(y * 9 + x * 6) * 0.8 > 0.55 ? '#5b3a22' : derau(x, y, z) > 0.4 ? '#e2d8c6' : '#f0e8d8');
  const badan = di(jala(lonjong(0, 0, 0, 0.19, 0.215, 0.42, bulu, 0, 0, 22), lonjong(0, 0.03, 0.27, 0.17, 0.2, 0.17, bulu), lonjong(0, 0.02, -0.29, 0.175, 0.19, 0.16, bulu), lonjong(0, -0.1, 0.02, 0.16, 0.15, 0.3, '#efe6d4'), batang([0, 0.12, -0.42], [0, 0.23, -0.5], 0.04, 0.012, '#5b3a22'), ...[-1, 1].flatMap((s) => [lonjong(s * 0.12, -0.12, 0.27, 0.075, 0.16, 0.09, bulu), lonjong(s * 0.125, -0.1, -0.28, 0.085, 0.18, 0.12, bulu)])), 0, 0.68, 0, akar);
  const leher = di(jala(batang([0, -0.06, -0.06], [0, 0.27, 0.14], 0.135, 0.085, bulu, 14), batang([0, 0.05, 0.08], [0, 0.02, 0.12], 0.02, 0.02, '#d9a520'), cat(new THREE.TorusGeometry(0.115, 0.012, 7, 18).rotateX(1.05).translate(0, 0.08, 0.03), '#b3201a'), lonjong(0, -0.01, 0.15, 0.028, 0.034, 0.028, '#d8a62a')), 0, 0.1, 0.32, badan);
  const kepala = di(jala(lonjong(0, 0.02, 0.03, 0.075, 0.085, 0.11, bulu), batang([0, 0.01, 0.06], [0, -0.065, 0.225], 0.066, 0.042, '#f0e8d8', 12), lonjong(0, -0.07, 0.225, 0.043, 0.036, 0.032, '#3b2a22'), batang([0, -0.09, 0.16], [0, -0.22, 0.15], 0.026, 0.004, '#d8ccb6'),
    ...[-1, 1].flatMap((s) => [lonjong(s * 0.125, 0.02, -0.01, 0.07, 0.022, 0.036, '#5b3a22', 0, s * -0.45), lonjong(s * 0.066, 0.045, 0.085, 0.012, 0.015, 0.018, '#e0a424'), lonjong(s * 0.074, 0.045, 0.09, 0.006, 0.005, 0.013, '#0a0604'), lengkung([[s * 0.035, 0.09, 0.02], [s * 0.05, 0.2, -0.02], [s * 0.075, 0.25, -0.12], [s * 0.1, 0.2, -0.2]], 0.021, (x, y) => (sin(y * 160) > 0 ? '#4a4038' : '#6b5f52'), 18)])), 0, 0.3, 0.17, leher);
  const kaki = [[1, 0.28], [-1, 0.28], [1, -0.3], [-1, -0.3]].map(([s, z]) => { const a = di(jala(batang([0, 0.02, 0], [0, -0.24, z > 0 ? 0.01 : 0.03], 0.055, 0.032, bulu, 10)), s * 0.115, -0.16, z, badan), b = di(jala(batang([0, 0, 0], [0, -0.24, -0.01], 0.031, 0.022, '#e9dfcc'), batang([0, -0.235, -0.01], [0, -0.285, 0.0], 0.026, 0.034, '#2a211b')), 0, -0.24, z > 0 ? 0.01 : 0.03, a); return [a, b, z > 0]; });
  let tunduk = 0; akar.scale.setScalar(1.15);
  return { akar, gerak(h, dt, t) {
    const lari = min(1, h.v / 5), f = h.langkah * 2.6; tunduk = damp(tunduk, h.fase === 'seruduk' ? 1 : h.fase === 'ancang' ? 0.8 : 0, 9, dt);
    kaki.forEach(([a, b, depan], i) => { const p = f + (depan ? 0 : 2.5) + (i % 2) * 0.55; a.rotation.x = sin(p) * 0.85 * lari; b.rotation.x = max(0, cos(p)) * (depan ? 1.1 : 0.9) * lari; });
    if (h.fase === 'ancang') { const [a, b] = kaki[0], k = sin(h.t * 17); a.rotation.x = 0.5 * k; b.rotation.x = max(0, k) * 1.2; } // mengais tanah
    badan.position.y = 0.68 + 0.05 * sin(f * 1) * lari; badan.rotation.x = 0.1 * sin(f + 0.8) * lari + 0.1 * tunduk; leher.rotation.x = 1.15 * tunduk + 0.1 * sin(f) * lari; kepala.rotation.x = 0.35 * tunduk + (h.fase === 'henti' ? 0.25 * sin(t * 18) : 0); kepala.rotation.z = h.fase === 'henti' ? 0.2 * sin(t * 13) : 0;
  } };
}
const WARNA = ['#1f7fd0', '#d23a2e', '#2e9b4a', '#e0a21e'], tapak = new THREE.Shape(); tapak.moveTo(0, -0.15); tapak.bezierCurveTo(0.055, -0.15, 0.05, -0.03, 0.045, 0); tapak.bezierCurveTo(0.05, 0.06, 0.065, 0.15, 0.005, 0.15); tapak.bezierCurveTo(-0.06, 0.15, -0.05, 0.05, -0.042, 0); tapak.bezierCurveTo(-0.045, -0.04, -0.055, -0.15, 0, -0.15);
const solSandal = (t, y, w) => cat(new THREE.ExtrudeGeometry(tapak, { depth: t, bevelEnabled: false, curveSegments: 8 }).rotateX(-PI / 2).translate(0, y, 0), w);
const cetakSandal = WARNA.map((w) => mergeGeometries([solSandal(0.012, 0, w), solSandal(0.01, 0.012, '#f2ede0'), ...[-1, 1].map((s) => lengkung([[0, 0.022, -0.085], [s * 0.025, 0.05, -0.04], [s * 0.045, 0.022, 0.03]], 0.0065, w, 8))].map((g) => { g.computeVertexNormals(); return g; })));
function sandal(h) { const akar = new THREE.Group(), m = new THREE.Mesh(cetakSandal[h.warna], bahan); m.castShadow = true; m.scale.setScalar(1.5); akar.add(m); return { akar, gerak() { m.rotation.set(h.diam ? 0 : h.putar, h.diam ? h.putar : 0, 0); } }; }
function salon() {
  const akar = new THREE.Group(), kon = [], rangka = [kotak(0, 0.12, 0, 2.5, 0.1, 0.8, '#7a5230')];
  for (const s of [-1, 1]) { rangka.push(kotak(s * 0.62, 0.92, 0, 1.0, 1.5, 0.7, '#17181b'), kotak(s * 0.62, 0.92, 0.352, 0.94, 1.44, 0.01, '#26282d'), batang([s * 0.9, 0.12, 0.42], [s * 0.9, 0.12, 0.5], 0.2, 0.2, '#111')); for (const [y, r] of [[0.62, 0.33], [1.32, 0.22]]) { const k = jala(cat(new THREE.TorusGeometry(r, 0.03, 8, 26), '#c23a2c'), cat(new THREE.ConeGeometry(r, 0.12, 26, 1, true).rotateX(-PI / 2), '#3a3d45'), lonjong(0, 0, 0.0, r * 0.3, r * 0.3, 0.05, '#d9b13a')); kon.push([di(k, s * 0.62, y, 0.37, akar), r]); } }
  akar.add(jala(...rangka)); return { akar, gerak(h, dt, t) { const k = exp109(t); for (const [m, r] of kon) m.position.z = 0.37 + (r > 0.3 ? 0.05 : 0.02) * k; } };
}
const exp109 = (t) => Math.exp(-((t / 0.55) % 1) * 6); // dentum tiap ketukan musik
const BUAT = { ayam, kambing, sandal, salon };

export function createKejutan(scene) {
  const ada = new Map(), akar = new THREE.Group(); scene.add(akar);
  return { akar, update(R, dt, t) {
    const isi = R?.hewan || []; for (const [h, m] of ada) if (!isi.includes(h)) { akar.remove(m.akar); if (h.jenis !== 'sandal') m.akar.traverse((o) => o.geometry?.dispose()); ada.delete(h); }
    for (const h of isi) { let m = ada.get(h); if (!m) { m = BUAT[h.jenis](h); ada.set(h, m); akar.add(m.akar); } m.akar.position.set(h.x, h.y || 0, h.z); m.akar.rotation.y = atan2(h.dx, h.dz); m.gerak(h, dt, t); }
  } };
}
