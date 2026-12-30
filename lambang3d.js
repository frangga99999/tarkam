// Lambang logam timbul. Gambar SVG di lambang.js dibaca lapis demi lapis: tiap lapisan sedikit lebih tinggi dari yang di bawahnya, jadi reliefnya mengikuti gambarnya sendiri.
// lambang3d() mengembalikan <canvas data-k>; pengamat halaman mengisinya. Yang besar berputar pelan, yang kecil memakai gambar jadi. Satu penggambar kecil dipakai bersama.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { lambang } from './lambang.js';
import { KAMPUNG } from './tim.js';

const W = 400, H = 472, TEBAL = 13, diam = matchMedia('(prefers-reduced-motion: reduce)'), jadi = new Map(), kanvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
export const lambang3d = (k, { hidup = false } = {}) => `<canvas class="lambang" width="${hidup ? W : 160}" height="${hidup ? H : 188}" data-k="${k}"${hidup ? ' data-hidup' : ''} role="img" aria-label="Lambang ${KAMPUNG[k].desa}"></canvas>`;

// Peta tinggi: tiap anak langsung <svg> digambar sendirian; di mana ia menutupi, permukaannya naik.
async function lapisan(k) {
  const svg = new DOMParser().parseFromString(lambang(k), 'image/svg+xml').documentElement, anak = [...svg.children].filter((e) => e.tagName !== 'clipPath'), klip = [...svg.querySelectorAll('clipPath')].map((e) => e.outerHTML).join(''), tulis = new XMLSerializer(), g = kanvas(W, H).getContext('2d', { willReadFrequently: true });
  const gambar = async (isi) => { const i = new Image(); i.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 236" width="${W}" height="${H}">${isi}</svg>`)}`; await i.decode(); return i; };
  const semua = await Promise.all([gambar(anak.map((e) => tulis.serializeToString(e)).join('') + klip), ...anak.map((e) => gambar(klip + tulis.serializeToString(e)))]), tinggi = new Float32Array(W * H); let naik = 0.3; const beda = 0.7 / anak.length;
  for (const i of semua.slice(1)) { naik += beda; g.clearRect(0, 0, W, H); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, W, H).data; for (let p = 0; p < W * H; p++) if (d[p * 4 + 3] > 110) tinggi[p] = naik; }
  for (let r = 0; r < 4; r++) for (const s of [1, W]) { const a = tinggi.slice(); for (let p = s; p < W * H - s; p++) tinggi[p] = (a[p - s] + 2 * a[p] + a[p + s]) / 4; } // tepi lapisan jadi miring, bukan tegak
  const warna = kanvas(W, H), c = warna.getContext('2d'); c.drawImage(semua[0], 0, 0);
  const normal = kanvas(W, H), n = normal.getContext('2d'), N = n.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const p = y * W + x, h = (q) => tinggi[Math.max(0, Math.min(W * H - 1, q))], dx = (h(p - 1) - h(p + 1)) * 9, dy = (h(p + W) - h(p - W)) * 9, l = Math.hypot(dx, dy, 1); N.data.set([(dx / l * 0.5 + 0.5) * 255, (dy / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255, 255], p * 4); }
  n.putImageData(N, 0, 0); return { warna, normal, tinggi };
}
let pentas = null;
function siapkanPentas() {
  if (pentas !== null) return pentas;
  try {
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, W / H, 1, 20), lampu = new THREE.DirectionalLight(0xfff0d8, 2.6), pm = new THREE.PMREMGenerator(renderer);
    renderer.setSize(W, H, false); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.25; scene.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture; scene.environmentIntensity = 0.75; pm.dispose(); lampu.position.set(-2, 3, 4); scene.add(lampu); camera.position.z = 6.1;
    pentas = { renderer, scene, camera, benda: new Map() };
  } catch { pentas = false; } // tanpa WebGL kedua: lambang datar
  return pentas;
}
const antre = new Map();
const buatBenda = (k) => { if (!antre.has(k)) antre.set(k, bangun(k)); return antre.get(k); };
async function bangun(k) {
  const P = siapkanPentas(); if (!P) { const i = new Image(); i.src = `data:image/svg+xml,${encodeURIComponent(lambang(k))}`; await i.decode(); jadi.set(k, i); return null; }
  const { warna, normal, tinggi } = await lapisan(k), t = (c, srgb) => { const x = new THREE.CanvasTexture(c); if (srgb) x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; return x; }, map = t(warna, true), g = new THREE.Group();
  const muka = new THREE.PlaneGeometry(2, 2 * H / W, 100, 118), p = muka.attributes.position, uv = muka.attributes.uv;
  for (let i = 0; i < p.count; i++) p.setZ(i, 0.17 * tinggi[Math.min(H - 1, Math.round((1 - uv.getY(i)) * (H - 1))) * W + Math.min(W - 1, Math.round(uv.getX(i) * (W - 1)))]);
  muka.computeVertexNormals(); g.add(new THREE.Mesh(muka, new THREE.MeshPhysicalMaterial({ map, normalMap: t(normal), normalScale: new THREE.Vector2(0.9, 0.9), metalness: 0.42, roughness: 0.36, clearcoat: 0.7, clearcoatRoughness: 0.18, alphaTest: 0.5 })));
  // Tebalnya: siluet yang ditumpuk rapat ke belakang, sewarna logam tuangan.
  const sisi = new THREE.MeshStandardMaterial({ alphaMap: null, map, color: 0x6d5a34, metalness: 0.9, roughness: 0.34, alphaTest: 0.5, side: THREE.DoubleSide }), datar = new THREE.PlaneGeometry(2, 2 * H / W);
  sisi.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.a = texture2D(map, vMapUv).a;'); };
  const tumpuk = new THREE.InstancedMesh(datar, sisi, TEBAL), m = new THREE.Matrix4(); for (let i = 0; i < TEBAL; i++) tumpuk.setMatrixAt(i, m.makeTranslation(0, 0, 0.04 - i * 0.02)); g.add(tumpuk);
  g.visible = false; P.scene.add(g); P.benda.set(k, g); const c = kanvas(200, 236); lukis(k, c, -0.32, 0.1); jadi.set(k, c); return g;
}
function lukis(k, tujuan, y, x) {
  const { renderer, scene, camera, benda } = pentas; for (const [n, g] of benda) g.visible = n === k; benda.get(k).rotation.set(x, y, 0); renderer.render(scene, camera);
  const c = tujuan.getContext('2d'); c.clearRect(0, 0, tujuan.width, tujuan.height); c.drawImage(renderer.domElement, 0, 0, tujuan.width, tujuan.height);
}
let jalan = false; const lahir = new WeakMap();
function putar(now) {
  const hidup = pentas ? [...document.querySelectorAll('canvas[data-hidup]')] : []; jalan = hidup.length > 0; if (!jalan) return;
  for (const c of hidup) { // baru muncul: berputar sekali penuh, lalu mengayun
    const k = Number(c.dataset.k); if (!pentas.benda.get(k)) continue; if (!lahir.has(c)) lahir.set(c, now); const t = (now - lahir.get(c)) / 1000; if (diam.matches) { if (!c.dataset.jadi) { c.dataset.jadi = 1; lukis(k, c, -0.3, 0.08); } continue; }
    lukis(k, c, Math.sin(t * 0.9) * 0.55 - Math.PI * 2 * Math.exp(-4.2 * t) * (t < 1.6 ? 1 : 0), 0.07 * Math.sin(t * 0.6 + 1));
  }
  requestAnimationFrame(putar);
}
function isi() {
  for (const c of document.querySelectorAll('canvas[data-k]:not([data-antre])')) {
    c.dataset.antre = 1; const k = Number(c.dataset.k);
    buatBenda(k).then((g) => { if (g && pentas && 'hidup' in c.dataset) { if (!jalan) { jalan = true; requestAnimationFrame(putar); } } else c.getContext('2d').drawImage(jadi.get(k), 0, 0, c.width, c.height); }).catch((e) => console.error('lambang', e));
  }
}
new MutationObserver(isi).observe(document.body, { childList: true, subtree: true });
// Laga dimulai: penggambar kecilnya dilepas, gambar jadinya tetap.
export async function lepasPentas() { await Promise.all(KAMPUNG.map((_, k) => buatBenda(k))); if (!pentas) return; const { renderer, benda } = pentas; for (const g of benda.values()) g.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); }); renderer.dispose(); renderer.forceContextLoss(); pentas = false; }
