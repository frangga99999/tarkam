// 22 pemain dari aset yang sama: kostum per tim, wajah, rambut, tinggi, sepatu, nama, dan kotoran per orang. Gerak badannya ada di gerak.js.
// Dekat: jala penuh, mata, dan helai rambut (paling banyak 3 orang). Jauh: satu jala dan satu bahan per pemain.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createMotion, readClips } from './gerak.js';
import { bahanPemain, ACUAN } from './bahan.js';
import { RINGAN } from './ringan.js';
import { KAMPUNG, WASIT, rupaPemain } from './tim.js';
import { createEyes, reshape, strandGeometry, strandMaterial } from './face.js';

export const TEXTURES = [...(RINGAN ? [] : ['player_normal', 'face_normal']), 'player_data', 'face_data', 'face0', 'face1', 'face2', 'face3', 'face4'];
const TINGGI = 1.83, MAKS_DEKAT = 3;
// Kostum satu laga: dua kampung, dua kiper, wasit. Yang diunduh hanya lima gambar ini.
const KIPER = [{ kit: 2, tinta: ['#f2f0e4', '#053c3a'], manset: '#0c9385' }, { kit: 3, tinta: ['#17171b', '#f7c98a'], manset: '#e2790f' }];
export const kostum = (tim) => { const d = tim.map((k) => KAMPUNG[k]); return [...d, ...KIPER.map((q, i) => ({ ...d[i], ...q })), tim.includes(4) ? { ...WASIT, terang: '#a8386a' } : WASIT]; }; // LEMBAH DUREN juga hitam: wasitnya memakai merah muda
const KULIT = ['#b8967a', '#a68368', '#94725a', '#856551', '#755845', '#654b3b']; // kuning langsat sampai sawo matang tua
const RAMBUT = ['#2e2520', '#241d1a', '#3a2c22', '#1d1917', '#b98a45'], SEPATU = ['#e8630f', '#cfe03a', '#e9e9e4', '#1b66c9', '#d5265a', '#26262b', '#f0b414', '#13a07c'];
const IRIS = [['#2e1a0e', '#5c3a20'], ['#20120a', '#432a18'], ['#352012', '#6b4425']];
// Dorongan bentuk wajah, lihat reshape() di face.js; tiap pemain memakai dua.
const BENTUK = [
  [[[0.05, 1.632, 0.02], [0.02, 0.022, 0.04], [0.0015, 0, 0]]],
  [[[0.0155, 1.6655, 0.1], [0.009, 0.011, 0.016], [0.0028, 0, 0.0008]], [[0, 1.692, 0.1], [0.011, 0.014, 0.018], [0, 0, -0.003]], [[0, 1.6364, 0.1], [0.022, 0.011, 0.02], [0, 0, 0.0026]]], // hidung dan bibir tebal
  [[[0.056, 1.634, 0.005], [0.022, 0.022, 0.04], [0.0055, 0, 0]], [[0.022, 1.727, 0.095], [0.022, 0.009, 0.02], [0, 0, 0.0024]]], // rahang lebar, alis menonjol
  [[[0.048, 1.643, 0.045], [0.02, 0.024, 0.035], [0.0055, -0.001, 0.0025]], [[0, 1.59, 0.06], [0.035, 0.014, 0.035], [0, -0.0045, 0]]], // pipi dan dagu berisi
  [[[0.052, 1.64, 0.03], [0.022, 0.024, 0.045], [-0.0032, 0, 0]], [[0, 1.67, 0.112], [0.013, 0.014, 0.018], [0, 0.0012, -0.003]], [[0, 1.6, 0.09], [0.02, 0.014, 0.02], [0, 0.003, -0.001]]], // tirus, hidung kecil
  [[[0.048, 1.684, 0.055], [0.018, 0.013, 0.026], [0.0034, 0, 0.0018]], [[0, 1.601, 0.09], [0.02, 0.013, 0.022], [0, -0.002, 0.0032]]], // tulang pipi tinggi, dagu maju
];
// Nomor 1..16 tiap tim (12 kiper cadangan, 13-16 cadangan), lalu wasit: nama, tinggi, badan (lebar), kulit, wajah, gaya rambut (-1 = cepak tanpa jala), warna rambut, dua bentuk wajah, sepatu, tinggi kaus kaki, manset (m dari bahu, 0 = tidak ada), balutan pergelangan
const linear = (hex) => new THREE.Color(hex), HURUF = 'Impact, "Arial Narrow", system-ui, sans-serif';

// Sablon yang sama untuk satu tim: nama kampung di punggung bawah, iklan usaha setempat dan lambang di dada.
function kitTexture(image, { desa, sponsor, terang }, [ink, edge], anisotropy, panji) {
  const c = document.createElement('canvas'); c.width = c.height = image.width / (RINGAN ? 2 : 1); image = { gambar: image, width: c.width };
  const g = c.getContext('2d'), k = image.width / 2048, at = (u, z) => [u * image.width, (0.5 - (z - 0.83) / 1.46) * image.width];
  g.drawImage(image.gambar, 0, 0, c.width, c.height); if (terang) { g.globalCompositeOperation = 'lighten'; g.fillStyle = terang; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'source-over'; } g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.globalAlpha = 0.95;
  const text = (s, size, u, z, max, line = 0.1) => {
    g.font = `900 ${size * k}px ${HURUF}`; g.strokeStyle = edge; g.fillStyle = ink; g.lineWidth = size * line * k;
    if (line) g.strokeText(s, ...at(u, z), max * k); g.fillText(s, ...at(u, z), max * k);
  };
  text(desa, 58, 0.75, 1.035, 330); text(sponsor[0], 40, 0.25, 1.278, 200, 0); text(sponsor[1], 78, 0.25, 1.232, 310); text(sponsor[2], 21, 0.25, 1.191, 290, 0);
  if (panji) { const [x, y] = at(0.297, 1.362), h = 86 * k, w = h * panji.width / panji.height; g.globalAlpha = 1; g.drawImage(panji, x - w / 2, y - h / 2, w, h); } // lambang di dada kiri; wasit tidak punya
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anisotropy;
  return t;
}

// Nama dan nomor 32 pemain dalam satu atlas 6 x 6 petak (wasit polos): merah = tinta, hijau = garis tepi; warnanya diisi shader menurut tim.
const sel = (team, num) => { const i = team * 16 + num - 1; return [i % 6, Math.floor(i / 6)]; };
function atlasNomor(anisotropy, tim) {
  const c = document.createElement('canvas'); const S = RINGAN ? 0.5 : 1; c.width = 2048 * S; c.height = 2304 * S;
  const g = c.getContext('2d'), W = 2048 / 6, H = 2304 / 6; g.scale(S, S); g.fillRect(0, 0, 2048, 2304); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const text = (s, size, x, y, max, line) => { g.font = `900 ${size}px ${HURUF}`; g.lineWidth = line; g.strokeStyle = '#0f0'; g.fillStyle = '#f00'; g.strokeText(s, x, y, max); g.fillText(s, x, y, max); };
  tim.forEach((k, team) => Array.from({ length: 16 }, (_, i) => rupaPemain(k, i + 1)).forEach(([nama], i) => { const [a, b] = sel(team, i + 1), x = (a + 0.5) * W, y = b * H; text(nama, 58, x, y + H * 0.13, W * 0.84, 7); text(String(i + 1), 262, x, y + H * 0.59, W * 0.8, 18); }));
  const t = new THREE.CanvasTexture(c); t.anisotropy = anisotropy; // baris pertama ada di atas (flipY bawaan), dibalik lagi di uSel
  return t;
}

// Rangka jauh: hanya tulang inti. Jari dan tulang puntir digabung ke induk intinya, jadi berapa pun tulang baru, biayanya tetap.
const INTI = new Set(['hips', 'spine', 'chest', 'neck', 'head', ...['L', 'R'].flatMap((s) => ['clav', 'arm', 'fore', 'hand', 'thigh', 'shin', 'foot', 'toe'].map((b) => b + s))]);
function rangkaJauh(skeleton) {
  const bones = skeleton.bones, at = bones.map((b) => { while (!INTI.has(b.name) && b.parent?.isBone) b = b.parent; return bones.indexOf(b); }), pakai = [...new Set(at)];
  return { peta: at.map((i) => pakai.indexOf(i)), nama: pakai.map((i) => bones[i].name), balik: pakai.map((i) => skeleton.boneInverses[i]) };
}
function petakan(geometry, peta) {
  const g = geometry.clone(), a = g.attributes.skinIndex, baru = new Uint8Array(a.count * 4);
  for (let i = 0; i < a.count; i++) for (let k = 0; k < 4; k++) baru[i * 4 + k] = peta[a.getComponent(i, k)];
  g.setAttribute('skinIndex', new THREE.BufferAttribute(baru, 4)); return g;
}

const GAIB = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); // kepala sendiri di kamera mata: tidak terlihat, bayangannya tetap jatuh

// Perawakan: [dada dan bahu, perut, tebal anggota badan]. atletis, kekar, gempal, kurus, buncit (wasit dan bapak-bapak).
const PERAWAKAN = [[0.35, 0, 0.1], [1, 0.08, 1], [0.3, 0.75, 0.9], [-0.7, -0.12, -1], [0.1, 1, 0.3]];
const diamkan = () => {};
export function createSquad(gltf, tex, strides, players, anisotropy, tim) {
  const root = new THREE.Group(), rig = gltf.scene, jala = {}, clips = readClips(gltf);
  rig.traverse((o) => { if (o.isSkinnedMesh) jala[o.name] = o; });
  for (const o of Object.values(jala)) o.removeFromParent(); // tinggal kerangkanya yang disalin per pemain
  for (const name of TEXTURES) { const t = tex[name]; t.flipY = false; t.anisotropy = anisotropy; if (name.startsWith('face') && !name.includes('_')) t.colorSpace = THREE.SRGBColorSpace; }
  const { skeleton } = jala.Body, inti = rangkaJauh(skeleton), baju = kostum(tim), kits = baju.map((b, i) => kitTexture(tex[`kit${b.kit}`].image, b, b.tinta, anisotropy, i < 4 && tex.lambang[i % 2])), nomor = atlasNomor(anisotropy, tim);
  const polos = petakan(jala.Jauh.geometry, inti.peta), jauh = { '-1': polos }, helai = [], bola = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 2.2);
  for (let s = 0; s < 5; s++) { // helai dibuat sekarang juga: 25 ms per gaya akan terasa sebagai sentakan di awal selebrasi
    jauh[s] = mergeGeometries([polos, petakan(jala[`jauh_hair${s}`].geometry, inti.peta)]); if (!RINGAN) helai[s] = strandGeometry(jala[`hair${s}`], s);
  }

  function createPlayer({ team, keeper, num }, index) {
    const [nama, tinggi, lebar, kulit, wajah, gaya, warna, b1, b2, sepatu, kaus, manset, balut] = rupaPemain(team === 2 ? -1 : team === 3 ? (tim[1] + 1 + num % 4) % 6 : tim[team], team === 3 ? num * 2 + 1 : num), k = tinggi / TINGGI, kit = team === 2 ? 4 : team === 3 ? [1, 3, 0, 2][num % 4] : team + (keeper ? 2 : 0); // tim 3: warga, berbaju kampung tanpa nomor
    // Skala dipasang di luar gerak: gerak bekerja dalam ukuran badan baku, jadi telapak tetap menapak tepat setelah diperkecil.
    const ukuran = new THREE.Group(), body = rig.clone(); ukuran.scale.set(k * lebar, k, k * lebar); ukuran.add(body); root.add(ukuran);
    const tint = linear(KULIT[kulit]), hair = linear(RAMBUT[warna]), [u, v] = team === 3 ? sel(2, 1) : sel(team, num), acak = ((index * 7919) % 101) / 101;
    const uKulit = new THREE.Vector3(tint.r / ACUAN.kulit.r, tint.g / ACUAN.kulit.g, tint.b / ACUAN.kulit.b), pirang = warna === 4;
    const bahan = bahanPemain(tex, nomor, { kit: kits[kit], wajah: tex[`face${wajah}`], sarung: keeper, uKulit, uSel: new THREE.Vector2(u, 5 - v), uDebu: new THREE.Vector2(0.6 + 0.9 * acak, 0.6 + 1.2 * ((acak * 3.7) % 1)),
      uRambut: new THREE.Vector3(hair.r / ACUAN.rambut.r, hair.g / ACUAN.rambut.g, hair.b / ACUAN.rambut.b), uSepatu: linear(SEPATU[sepatu]), uTinta: linear(baju[kit].tinta[0]), uTepi: linear(baju[kit].tinta[1]), uManset: linear(baju[kit].manset), uGaya: new THREE.Vector4(manset, kaus, balut, 0), uKain: new THREE.Vector4(0, 0, acak * 6, 0), uAyun: new THREE.Vector3(), uBadan: new THREE.Vector3(...PERAWAKAN[team === 2 ? 4 : team === 3 ? [2, 0, 4, 3, 1, 2][num - 1] : keeper ? 1 : lebar > 1.025 ? (acak > 0.5 ? 1 : 2) : lebar < 0.975 ? 3 : (index * 7) % 5 === 0 ? 1 : 0]) });
    const motion = createMotion(body, clips, strides, index), tulang = (nama) => body.getObjectByName(nama), rangka = new THREE.Skeleton(inti.nama.map(tulang), inti.balik);
    const pasang = (geometry, material, sk, induk = body) => { const m = new THREE.SkinnedMesh(geometry, material); m.bind(sk, new THREE.Matrix4()); m.boundingSphere = bola; m.castShadow = m.receiveShadow = true; induk.add(m); return m; };
    // 79 tulang per pemain tidak punya gambar: disembunyikan supaya Three.js tidak menelusurinya di setiap lintasan (gerak tetap dihitung). Kepala rinci menempel di tulang, jadi dibuka saat dekat.
    const akar = tulang('hips'); akar.visible = false;
    // Dari jauh hanya rangka inti yang tergambar: jari, ujung kain, dan ototnya tidak perlu dihitung letaknya di dunia.
    const perlu = new Set(); for (const o of [...rangka.bones, motion.head, ...motion.feet, ...motion.hands]) for (let b = o; b && b !== body; b = b.parent) perlu.add(b);
    const rantingan = []; akar.traverse((b) => { if (b.isBone && !perlu.has(b) && perlu.has(b.parent)) rantingan.push(b); }); const hemat = (ya) => { for (const b of rantingan) if (ya) b.updateMatrixWorld = diamkan; else delete b.updateMatrixWorld; }; hemat(true);
    const far = pasang(jauh[gaya], bahan, rangka), p = {}, bolaKaki = {}; let near = null, dekat = false, mood = 0;

    // Jala penuh, mata, dan helai rambut dibuat saat pertama kali didekati.
    function rinci() {
      const g = new THREE.Group(), sk = new THREE.Skeleton(skeleton.bones.map((b) => tulang(b.name)), skeleton.boneInverses); body.add(g);
      pasang(jala.Body.geometry, bahan, sk, g); const kepalaku = [], face = pasang(reshape(jala.Face.geometry, [...BENTUK[b1], ...BENTUK[b2]]), bahan, sk, g);
      const eyes = createEyes(IRIS[index % 3], tint.clone().multiplyScalar(0.85)), kepala = new THREE.Group(), i = skeleton.bones.findIndex((b) => b.name === 'head'); kepala.add(eyes.group);
      kepalaku.push(face); if (gaya >= 0) { const r = pasang(jala[`hair${gaya}`].geometry, bahan, sk, g); r.castShadow = false; kepalaku.push(r); if (!RINGAN) kepala.add(new THREE.Mesh(helai[gaya], strandMaterial(pirang ? '#c99a52' : RAMBUT[warna]))); }
      for (const o of [g, kepala]) o.traverse((m) => { m.frustumCulled = false; }); // hanya tampil saat dekat, jadi tidak perlu disaring
      kepala.matrixAutoUpdate = false; kepala.matrix.copy(skeleton.boneInverses[i]); tulang('head').add(kepala);
      return { face, eyes, mata(on) { for (const m of kepalaku) m.material = on ? GAIB : bahan; kepala.children.forEach((m) => { m.visible = !on; }); }, show(on) { g.visible = kepala.visible = on; } };
    }
    // Ayunan kain: pegas yang ditarik angin, kelembaman, dan gravitasi, dihitung di ruang dada; jadi kaus ikut menggantung saat badan miring, terbang, atau terbalik.
    const iDada = skeleton.bones.findIndex((b) => b.name === 'chest'), B = tulang('chest'), dada = { m: new THREE.Matrix4(), lalu: null, v: new THREE.Vector3(), a: new THREE.Vector3(), laju: new THREE.Vector3() };
    function ayunkan(ayun, K, dt) {
      const e = dada.m.multiplyMatrices(B.matrixWorld, skeleton.boneInverses[iDada]).elements, x = e[4] + e[12], y = e[5] + e[13], z = e[6] + e[14]; // titik setinggi 1 m di sumbu badan
      if (dada.lalu && dt > 1e-4) {
        const h = Math.min(dt, 0.05), f = Math.min(1, 14 * h), L = dada.lalu, v = dada.v, lama = [v.x, v.y, v.z]; if (Math.hypot(x - L[0], y - L[1], z - L[2]) < 0.8) { v.x += ((x - L[0]) / dt - v.x) * f; v.y += ((y - L[1]) / dt - v.y) * f; v.z += ((z - L[2]) / dt - v.z) * f; }
        const a = dada.a, tarik = (i, g) => -0.0034 * v.getComponent(i) - 0.0011 * Math.max(-40, Math.min(40, (v.getComponent(i) - lama[i]) / h)) + g; a.set(tarik(0, 0), tarik(1, -0.034), tarik(2, 0));
        const s = Math.hypot(e[0], e[1], e[2]) || 1, ke = (k) => (a.x * e[k] + a.y * e[k + 1] + a.z * e[k + 2]) / s, tuju = [ke(0) + 0.006 * K.y, ke(4) + 0.034, ke(8)], batas = [0.042, 0.012, 0.050];
        for (let i = 0; i < 3; i++) { const p0 = ayun.getComponent(i), t = Math.max(-batas[i], Math.min(batas[i], tuju[i])); let w = dada.laju.getComponent(i); w += ((t - p0) * 150 - w * 13) * h; dada.laju.setComponent(i, w); ayun.setComponent(i, Math.max(-batas[i] * 1.3, Math.min(batas[i] * 1.3, p0 + w * h))); }
      }
      dada.lalu = [x, y, z];
    }
    return {
      nama, root: body, state: motion.state, head: motion.head, feet: motion.feet, hands: motion.hands, scale: k,
      siapkan() { if (near) return false; near = rinci(); near.show(false); return true; }, // dicicil di sela laga, supaya selebrasi tidak tersentak
      mata(on) { this.pov = on; if (on || near) { if (!near) { near = rinci(); near.show(dekat); } near.mata(on); } }, // melihat dari mata pemain ini
      show(on) { if (on === dekat) return; dekat = on; if (on) near ??= rinci(); near.show(on); far.visible = !on; akar.visible = on; hemat(!on); },
      geser: { x: 0, y: 0, z: 0, puntir: 0 }, // selisih letak bola yang digiring dari letak hitungan aturan
      geserkan(q, dt) { const s = k * lebar; body.position.x += q.vx / s * dt; body.position.z += q.vz / s * dt; },
      update(q, ball, dt, lod, bawa) {
        const s = k * lebar; Object.assign(p, q); p.jaga = bawa ? jaga : null; p.bawa = bawa && !(q.gocek && ball.y > 0.6); p.x = q.x / s; p.z = q.z / s; p.vx = q.vx / s; p.vz = q.vz / s; bolaKaki.x = ball.x / s; bolaKaki.y = ball.y / k; bolaKaki.z = ball.z / s;
        motion.update(p, bolaKaki, dt, dekat ? 0 : lod); this.geser.x = motion.state.bx * s; this.geser.z = motion.state.bz * s; this.geser.y = motion.state.by * k; this.geser.puntir = motion.state.puntir;
        const K = bahan.userData.uKain.value, cepat = Math.min(1, Math.hypot(q.vx, q.vz) / 7.5); K.x = THREE.MathUtils.damp(K.x, q.move ? Math.max(cepat, 0.7) : cepat, 6, dt); K.y = THREE.MathUtils.damp(K.y, Math.sin(motion.state.phase * 2 * Math.PI) * K.x, 14, dt); K.z = (K.z + dt * (0.8 + 11 * K.x)) % 628.3; K.w = Math.min(1, Math.max(0, (1 - (q.stamina ?? 1)) * 1.8)); // kain: laju, ayunan, angin, keringat
        ayunkan(bahan.userData.uAyun.value, K, dt);
        mood = THREE.MathUtils.damp(mood, q.action === 'celebrate' ? 1 : q.action === 'dejected' ? -0.55 : -0.7 * (q.sakit || 0), 5, dt);
        if (!dekat) return;
        // Mata menutup sisa sudut yang tidak dicapai leher.
        const st = motion.state, rel = Math.atan2(ball.x - q.x, ball.z - q.z) - st.yaw, sisa = Math.atan2(Math.sin(rel), Math.cos(rel)) - st.look, calm = q.action !== 'dejected';
        near.eyes.update(dt, calm ? THREE.MathUtils.clamp(sisa, -0.42, 0.42) : 0, calm ? 0.03 : 0.12); near.face.morphTargetInfluences[0] = mood;
      },
    };
  }
  const list = players.map(createPlayer), jarak = players.map(() => 0), titik = new THREE.Vector3(), urut = players.map((_, i) => i); let fokus = -1, jaga = null, hangat = true, bingkai = 0; const tunda = players.map(() => 0);

  return {
    root, list, nama: (team, num) => rupaPemain(tim[team], num)[0],
    focus(index) { fokus = index; },
    // Pergantian pemain: orang baru masuk di tempat yang sama dengan rupa, nama, dan nomornya sendiri.
    ganti(i) { const lama = list[i]; root.remove(lama.root.parent); lama.root.traverse((m) => { if (m.isSkinnedMesh) { m.skeleton.dispose(); m.material.dispose(); } }); list[i] = createPlayer(players[i], i); },
    update(game, dt, camera) {
      players.forEach((p, i) => { if (p.aktif === false) { jarak[i] = 999; list[i].root.parent.visible = hangat; return; } if (p.aktif) list[i].root.parent.visible = true; jarak[i] = i === fokus ? -1 : Math.hypot(p.x - camera.position.x, camera.position.y - 1, p.z - camera.position.z) - (list[i].root.userData.dekat ? 0.8 : 0); });
      urut.sort((a, b) => jarak[a] - jarak[b]); const giring = game.owner && !game.owner.keeper && !game.owner.hold && !game.restart && !game.owner.sisa ? game.owner : null; // sisa: bola baru diterima, masih bergerak menurut fisikanya
      jaga = null; if (giring) { let d = 3.2; for (const q of players) if (q.team !== giring.team && q.move !== 'down') { const x = q.x - giring.x, z = q.z - giring.z, r = Math.hypot(x, z); if (r < d) { d = r; jaga = [x / (r || 1), z / (r || 1), 1 - Math.max(0, r - 1) / 2.2]; } } } // penjaga terdekat, ditahan dengan lengan
      urut.forEach((i, n) => { if (players[i].aktif === false) return;
        const on = RINGAN ? !!list[i].pov : hangat ? i < 2 : fokus >= 0 && n < MAKS_DEKAT && jarak[i] < 5.5; list[i].root.userData.dekat = on; list[i].show(on); // sedikit lengket supaya tidak bolak-balik di batasnya
        titik.set(players[i].x, 1, players[i].z).project(camera);
        const tampak = Math.abs(titik.x) < 1.15 && Math.abs(titik.y) < 1.3 && titik.z < 1; tunda[i] += dt;
        if (!on && ((!tampak && (bingkai + i) % 2) || (RINGAN && n > 7 && (bingkai + i) % (n > 15 ? 3 : 2)))) { if (tampak) list[i].geserkan(players[i], dt); return; } // di luar layar, atau jauh di mode ringan: gerak tidak dihitung setiap bingkai, badannya tetap melaju
        list[i].update(players[i], game.ball, tunda[i], tampak ? 1 : 2, players[i] === giring); tunda[i] = 0;
      });
      if (!RINGAN && bingkai > 90 && bingkai % 24 === 0 && fokus < 0) { const i = urut.find((j) => list[j].siapkan()); if (i !== undefined) list[i].root.userData.dekat = false; }
      bingkai++; hangat = false; // bingkai pertama menggambar kiper dan satu pemain secara rinci, supaya shadernya dikompilasi saat memuat dan bukan di tengah selebrasi
    },
  };
}
