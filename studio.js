// Studio pemain (menu jeda): satu pemain di ruang foto, dengan lapisan teknis yang dipakai mesin gambar laga. Semua geseran mengubah bahan, rangka, dan lensa yang sama dengan di lapangan.
import * as THREE from 'three';
import { createFokus } from './fokus.js';
import { jangkau } from './ik.js';
import { NAMA_WAJAH, raut } from './ekspresi.js';

const LAPIS = [
  [0, 'Jadi', 'Hasil akhir: kulit meresapkan cahaya, dua lapis kilap, kain bergerak.'], [1, 'Tanah liat', 'Bentuk saja, tanpa warna. Lipatan dan otot terbaca dari cahayanya.'],
  [2, 'Kotak UV', 'Tiap kotak sama luas di tekstur. Kotak yang melar berarti teksturnya ikut melar.'], [3, 'Normal tangen', 'Arah permukaan terhadap kulitnya sendiri. Biru rata, warna lain miring: jahitan, pori, serat.'],
  [4, 'Kasar GGX', 'Ungu licin dan mengilap, kuning kasar dan pudar. Mengatur lebar sorotan cahaya.'], [5, 'Bobot tulang', 'Linear blend skinning: warna tulang tercampur sebanyak bobotnya di tiap titik.'], [6, 'Rongga', 'Cahaya langit yang tertahan lekukan.']];
const GERAK = { diam: ['Berdiri', 0], lari: ['Lari', 5.2], kencang: ['Lari cepat', 8], strikeR: ['Tendangan keras', 0], tukikR: ['Tendangan menukik', 0], trivelaR: ['Sisi luar kaki', 0], voliR: ['Voli', 0], saltobola: ['Tendangan salto', 0], sundulkerasL: ['Sundulan keras', 0], sundulterbang: ['Sundulan terbang', 0], hook: ['Pukulan hook', 0], upperkiri: ['Uppercut', 0], tornado: ['Tendangan putar', 0], celebrate: ['Selebrasi', 0], blown: ['Terpental', 0] };
const RAUT = { ikut: ['Ikut gerak', null], senyum: ['Gembira', { senyum: 1, rahang: 0.7, picing: 0.5 }], marah: ['Marah', { geram: 1, kernyit: 0.9, nyeri: 0.4, rahang: 0.15 }], kaget: ['Kaget', { kaget: 1, rahang: 0.9 }], sakit: ['Sakit', { nyeri: 1, picing: 1, kernyit: 0.6, geram: 0.5 }], sedih: ['Sedih', { sedih: 1, kulum: 0.4 }], sendiri: ['Atur sendiri', {}] };
const TULANG = { '-1': 'Semua tulang', head: 'Kepala', chest: 'Dada', armR: 'Lengan atas', foreR: 'Lengan bawah', handR: 'Telapak tangan', thighR: 'Paha', shinR: 'Betis', footR: 'Telapak kaki' };

const buat = (tag, isi = {}, ...anak) => { const e = Object.assign(document.createElement(tag), isi); e.append(...anak); return e; };
export function createStudio(renderer, laga, squad, { num, saklar, geseran, deret, kotak }) {
  const dunia = new THREE.Scene(), kam = new THREE.PerspectiveCamera(26, 1, 0.1, 60), lensa = createFokus(renderer), S = { lapis: 0, kawat: false, rangka: false, ik: false, kaku: false, bukaan: 0.35, fokus: 0, gerak: 'lari', laju: 1, raut: 'ikut', wajah: {}, yaw: 0.5, naik: 0.12, jauh: 5.1, kotakTulang: '-1' };
  dunia.background = new THREE.Color(0x2a231d); dunia.environment = laga.environment; dunia.environmentIntensity = 0.55;
  const utama = new THREE.DirectionalLight(0xfff0d8, 3.6), tepi = new THREE.DirectionalLight(0x9fc4ff, 2.0), arahU = new THREE.Vector3(2.1, 3.6, 2.8); utama.castShadow = true; utama.shadow.mapSize.set(2048, 2048); Object.assign(utama.shadow.camera, { left: -1.8, right: 1.8, top: 1.8, bottom: -1.8, near: 0.5, far: 12 }); utama.shadow.bias = -0.0006; utama.shadow.normalBias = 0.006; utama.shadow.radius = 3;
  const uPcf = { value: 12 }, bahanLantai = new THREE.MeshStandardMaterial({ color: 0x6d5c4b, roughness: 0.82, defines: { PCF_U: 1 } }); bahanLantai.onBeforeCompile = (sh) => { sh.uniforms.uPcf = uPcf; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uPcf; varying vec3 vDunia;')
    .replace('#include <map_fragment>', 'vec2 pt = vDunia.xz * 2., gp = abs(fract(pt - .5) - .5) / fwidth(pt); diffuseColor.rgb *= 1. + .35 * (1. - min(1., min(gp.x, gp.y)));').replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.165, .137, .114), smoothstep(4.5, 12., distance(vDunia.xz, cameraPosition.xz)));'); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDunia;').replace('#include <project_vertex>', '#include <project_vertex>\nvDunia = (modelMatrix * vec4(transformed, 1.)).xyz;'); };
  const lantai = new THREE.Mesh(new THREE.CircleGeometry(30, 48).rotateX(-Math.PI / 2), bahanLantai); lantai.receiveShadow = true;
  dunia.add(lantai, utama, utama.target, tepi, tepi.target, new THREE.HemisphereLight(0xdfe9ff, 0x8a6a4c, 1.5));
  const M = squad.model(num, dunia, true), { o, q, bola } = M, U = o.bahan.userData, tulang = []; o.dekat.face.parent.traverse((m) => { if (m.isSkinnedMesh) tulang.push(m); }); const urutan = tulang[0].skeleton.bones.map((b) => b.name);
  U.uPcf = uPcf; Object.assign(q, { dx: 1, dz: 0 });
  // Rangka kawat: jala, rangka, dan shader geraknya sama; hanya cara gambarnya garis.
  const bahanKawat = o.bahan.clone(); Object.assign(bahanKawat, { defines: { ...o.bahan.defines }, wireframe: true, onBeforeCompile: o.bahan.onBeforeCompile, customProgramCacheKey: o.bahan.customProgramCacheKey, fog: false }); bahanKawat.userData = { ...U, uLapis: { value: 9 } };
  const kawat = tulang.map((m) => { const k = new THREE.SkinnedMesh(m.geometry, bahanKawat); k.bind(m.skeleton, m.bindMatrix); k.frustumCulled = false; k.visible = false; if (m.morphTargetInfluences) k.morphTargetInfluences = m.morphTargetInfluences; m.parent.add(k); return k; });
  const rangka = new THREE.SkeletonHelper(o.root); rangka.material.depthTest = false; rangka.renderOrder = 5; rangka.visible = false; dunia.add(rangka);
  const anggota = [...o.tangan, ...o.kaki], pegangan = anggota.map((_, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 12), new THREE.MeshBasicMaterial({ color: i < 2 ? 0xffc61a : 0x5cd6ff, depthTest: false, transparent: true, opacity: 0.9 })); m.renderOrder = 6; m.visible = false; dunia.add(m); return m; }), sasaran = anggota.map(() => null);
  const pusat = new THREE.Vector3(), v = new THREE.Vector3(), w = new THREE.Vector3(), sinar = new THREE.Raycaster(), bidang = new THREE.Plane(), tetikus = new THREE.Vector2(), pandang = new THREE.Vector3(), lihat = new THREE.Vector3(0, 0.92, 0); let lama = 0, seret = null, waktu = 0;

  // ---- panel ----
  const ket = buat('p', { className: 'ket-lapis', textContent: LAPIS[0][2] }); ket.setAttribute('aria-live', 'polite');
  const pilih = (nama, isi, kini, ubah) => { const s = buat('select', {}, ...Object.entries(isi).map(([k, t]) => buat('option', { value: k, textContent: Array.isArray(t) ? t[0] : t, selected: k === kini }))); s.addEventListener('change', () => ubah(s.value)); return buat('label', { className: 'pilihan' }, buat('b', { textContent: nama }), s); };
  const persen = (x) => `${Math.round(x * 100)}%`, geserWajah = NAMA_WAJAH.map((n) => geseran(n[0].toUpperCase() + n.slice(1), '', 0, [0, 1, 0.02], (x) => { S.wajah[n] = x; }, persen)), mukaSendiri = buat('div', { className: 'muka-sendiri', hidden: true }, ...geserWajah);
  const pilihTulang = pilih('Tulang yang dilihat', TULANG, '-1', (n) => { U.uTulang.value = n === '-1' ? -1 : urutan.indexOf(n); }), blokBobot = buat('div', { className: 'blok', hidden: true }, pilihTulang, saklar('Tanpa pencampuran', 'Tiap titik hanya ikut satu tulang. Lihat sendi yang patah.', false, (x) => { U.uKaku.value = x ? 1 : 0; }));
  const kiri = buat('div', { className: 'panel-studio' },
    kotak('Lapisan', deret('Yang ditampilkan', LAPIS.map(([n, t]) => [n, t]), 0, (n) => { S.lapis = +n; U.uLapis.value = S.lapis; ket.textContent = LAPIS[S.lapis][2]; blokBobot.hidden = S.lapis !== 5; }), ket, blokBobot, saklar('Rangka kawat', 'Tepi segitiga di atas badan', false, (x) => { S.kawat = x; }), saklar('Tulang', '86 tulang penggerak', false, (x) => { S.rangka = x; }), saklar('Tarik tangan dan kaki', 'IK dua tulang: seret bola kuning atau biru', false, (x) => { S.ik = x; if (!x) sasaran.fill(null); })),
    kotak('Gerakan', pilih('Klip', GERAK, S.gerak, (n) => { S.gerak = n; q.action = ''; q.actionId++; sasaran.fill(null); }), geseran('Kecepatan', '', 1, [0, 1, 0.05], (x) => { S.laju = x; }, (x) => (x ? persen(x) : 'Berhenti'))));
  const kanan = buat('div', { className: 'panel-studio' },
    kotak('Wajah', pilih('Raut', RAUT, 'ikut', (n) => { S.raut = n; mukaSendiri.hidden = n !== 'sendiri'; if (n !== 'ikut') { S.jauh = Math.min(S.jauh, 1.6); } }), mukaSendiri),
    kotak('Permukaan', geseran('Kekasaran', 'Mengalikan kekasaran GGX semua bahan', 1, [0.3, 1.6, 0.05], (x) => { U.uKasar.value = x; }, (x) => `×${x.toFixed(2)}`), geseran('Peta normal', 'Kuat jahitan, serat, dan pori', 1, [0, 2, 0.05], (x) => { U.uNormal.value = x; }, persen)),
    kotak('Bayangan PCF', geseran('Sampel', 'Sedikit: berbintik. Banyak: halus.', 12, [1, 32, 1], (x) => { uPcf.value = x; }, (x) => `${x}`), geseran('Kelembutan', 'Jari-jari penyaring', 3, [0.5, 12, 0.5], (x) => { utama.shadow.radius = x; }, (x) => x.toFixed(1))),
    kotak('Lensa', geseran('Bukaan', 'Makin lebar, latar makin kabur', S.bukaan, [0, 2, 0.05], (x) => { S.bukaan = x; }, (x) => (x ? persen(x) : 'Mati')), geseran('Titik fokus', 'Geser bidang tajam ke depan atau belakang', 0, [-2, 4, 0.05], (x) => { S.fokus = x; }, (x) => (x ? `${x > 0 ? '+' : ''}${x.toFixed(2)} m` : 'Pemain'))));
  const panggung = buat('div', { className: 'panggung', tabIndex: 0, ariaLabel: 'Pemain. Seret untuk memutar, gulir untuk mendekat, panah untuk memutar lewat papan ketik.' }, buat('p', { textContent: 'Seret untuk memutar, gulir untuk mendekat' })), el = buat('div', { className: 'studio' }, kiri, panggung, kanan);
  panggung.setAttribute('role', 'application');

  const letakLayar = (i) => { v.copy(pegangan[i].position).project(kam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; };
  const layar = (e) => { tetikus.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); sinar.setFromCamera(tetikus, kam); };
  panggung.addEventListener('pointerdown', (e) => {
    panggung.setPointerCapture(e.pointerId); seret = { x: e.clientX, y: e.clientY, i: -1 }; if (!S.ik) return; let d = 46;
    pegangan.forEach((_, i) => { const [x, y] = letakLayar(i), r = Math.hypot(x - e.clientX, y - e.clientY); if (r < d) { d = r; seret.i = i; } });
    if (seret.i >= 0) bidang.setFromNormalAndCoplanarPoint(kam.getWorldDirection(v), pegangan[seret.i].position);
  });
  panggung.addEventListener('pointermove', (e) => {
    if (!seret) return; if (seret.i >= 0) { layar(e); if (sinar.ray.intersectPlane(bidang, w)) (sasaran[seret.i] ??= new THREE.Vector3()).copy(w).sub(pusat); return; }
    S.yaw -= (e.clientX - seret.x) * 0.008; S.naik = THREE.MathUtils.clamp(S.naik + (e.clientY - seret.y) * 0.005, -0.15, 1.2); seret.x = e.clientX; seret.y = e.clientY;
  });
  for (const n of ['pointerup', 'pointercancel']) panggung.addEventListener(n, () => { seret = null; });
  const dekatkan = (k) => { S.jauh = THREE.MathUtils.clamp(S.jauh * k, 0.75, 8); };
  panggung.addEventListener('wheel', (e) => { e.preventDefault(); dekatkan(Math.exp(THREE.MathUtils.clamp(e.deltaY, -60, 60) * 0.0025)); }, { passive: false });
  panggung.addEventListener('keydown', (e) => { const f = { ArrowLeft: () => { S.yaw -= 0.15; }, ArrowRight: () => { S.yaw += 0.15; }, ArrowUp: () => dekatkan(0.9), ArrowDown: () => dekatkan(1.11) }[e.key]; if (f) { e.preventDefault(); f(); } });

  function gerakkan(dt) {
    const [, laju] = GERAK[S.gerak], h = Math.min(dt, 0.05) * S.laju; waktu += h; q.stamina = 0.7;
    if (GERAK[S.gerak][1] || S.gerak === 'diam') q.action = ''; else if (!o.state.once && (lama += h) > 0.5) { lama = 0; q.action = S.gerak; q.actionId++; q.actionTime = 0; }
    q.vx = laju; q.x += laju * h; bola.x = q.x + 4; bola.z = q.z + (laju ? 0 : 1.2); bola.y = 1.3;
    if (h > 0) o.update(q, bola, h, 0, false, null, S.raut === 'ikut' ? raut(q, laju / 8, waktu) : S.raut === 'sendiri' ? S.wajah : RAUT[S.raut][1]); else o.dekat.face.morphTargetInfluences.forEach((_, i, a) => { a[i] = (S.raut === 'ikut' ? raut(q, laju / 8, waktu) : S.raut === 'sendiri' ? S.wajah : RAUT[S.raut][1])[NAMA_WAJAH[i]] || 0; if (i === 1) U.uMulut.value = a[i]; });
    pusat.set(q.x, 0, q.z);
    if (S.ik) anggota.forEach((a, i) => { if (sasaran[i]) jangkau(...a, v.copy(sasaran[i]).add(pusat), 1); a[2].updateWorldMatrix(true, false); if (seret?.i === i) pegangan[i].position.copy(sasaran[i] ?? v.setFromMatrixPosition(a[2].matrixWorld).sub(pusat)).add(pusat); else pegangan[i].position.setFromMatrixPosition(a[2].matrixWorld); });
  }
  return {
    el, S, o, layarPegangan: letakLayar,
    gambar(dt) {
      gerakkan(dt); lantai.position.set(q.x, 0, q.z); utama.target.position.set(q.x, 0.95, q.z); utama.position.copy(utama.target.position).add(arahU); tepi.target.position.copy(utama.target.position); tepi.position.set(q.x - 2.6, 2.6, q.z - 2.2);
      for (const k of kawat) k.visible = S.kawat; rangka.visible = S.rangka; for (const m of pegangan) m.visible = S.ik; o.tulang('head').children.forEach((g) => g.children?.forEach((m) => { if (m.geometry?.attributes.strand) m.visible = S.lapis === 0; }));
      kam.aspect = innerWidth / innerHeight; const muka = 1 - THREE.MathUtils.smoothstep(S.jauh, 1.6, 3.4); o.head.getWorldPosition(w); w.y += 0.05; w.sub(pusat); lihat.lerp(v.set(0, 0.92, 0).lerp(w, muka), 0.2); pandang.copy(lihat).add(pusat); kam.position.set(Math.cos(S.yaw) * Math.cos(S.naik), Math.sin(S.naik), Math.sin(S.yaw) * Math.cos(S.naik)).multiplyScalar(S.jauh).add(pandang); kam.position.y = Math.max(0.08, kam.position.y); kam.lookAt(pandang); kam.updateProjectionMatrix(); kam.updateMatrixWorld();
      lensa.gambar(dunia, kam, kam.position.distanceTo(pandang) + S.fokus, S.lapis > 1 || S.kawat || S.rangka || S.ik ? 0 : S.bukaan);
    },
  };
}
