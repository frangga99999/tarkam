// Telapak yang menapak tidak meluncur dan tidak ada tulang yang tersentak, dari diam sampai memacu.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { createMotion, readClips, POLA, pilihBangkit } from './gerak.js';
import { JURUS, createGame, step } from './game.js';
import { bongkar } from './bongkar.js';

globalThis.self ??= globalThis;
const dir = new URL('./public/models/', import.meta.url), glb = gunzipSync(readFileSync(new URL('player.bin', dir))), strides = JSON.parse(readFileSync(new URL('strides.json', dir)));
const gltf = await new Promise((ok, no) => new GLTFLoader().parse(bongkar(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength)), '', ok, no)), clips = readClips(gltf);
export const orang = (index = 0) => {
  const body = clone(gltf.scene), m = createMotion(body, clips, strides, index), p = { x: 0, z: 0, dx: 1, dz: 0, vx: 0, vz: 0, action: '', actionId: 0, actionTime: 0 };
  return { body, m, p, maju(v, dt, lod = 1, ball = { x: 99, y: 0, z: 0 }) { p.vx = v; p.x += v * dt; m.update(p, ball, dt, lod); body.updateMatrixWorld(true); } };
};
export { clips };
const DT = 1 / 60, at = new THREE.Vector3(), q = new THREE.Quaternion(), inti = ['hips', 'spine', 'chest', 'neck', 'head', ...['L', 'R'].flatMap((s) => ['clav', 'arm', 'fore', 'hand', 'thigh', 'shin', 'foot', 'toe'].map((b) => b + s))];
const sol = (o, s) => [['foot', 0, 0.048, -0.086], ['toe', 0, 0, -0.026], ['toe', 0, -0.085, -0.022]].map(([b, x, y, z]) => o.body.getObjectByName(b + s).localToWorld(at.set(x, y, z)).clone());
// Geseran telapak terhadap tanah selama menapak: titik terendah (tumit, bantalan, ujung) diikuti selama ia tetap yang terendah.
export function geser(v, index = 0) {
  const o = orang(index); let most = 0, low = 1; const seen = {};
  for (let i = 0; i < 420; i++) {
    o.maju(v, DT); if (i < 120) continue;
    for (const s of 'LR') { const pts = sol(o, s), k = pts.reduce((a, b, j) => (b.y < pts[a].y ? j : a), 0), h = pts[k].y - (k === 2 ? 0.004 : 0); low = Math.min(low, h); if (h > 0.0075) { seen[s] = null; continue; } if (seen[s]?.k !== k) seen[s] = { k, x: pts[k].x, z: pts[k].z }; most = Math.max(most, Math.hypot(pts[k].x - seen[s].x, pts[k].z - seen[s].z)); }
  }
  return { geser: most, terendah: low };
}
// Loncatan kecepatan sudut terbesar antarbingkai (rad/s) per tulang; laju(t) = kecepatan pemain, aksi: [detik, nama].
export function sentak(laju, lama, index = 0, aksi = []) {
  const o = orang(index), last = {}, spin = {}, top = {}; let t = 0;
  for (let i = 0; i < lama / DT; i++, t += DT) {
    for (const [a, name, time = 0] of aksi) if (Math.abs(t - a) < DT / 2) Object.assign(o.p, { action: name, actionId: o.p.actionId + 1, actionTime: time });
    o.maju(laju(t), DT); if (o.p.action && o.m.state.once === null) o.p.action = '';
    for (const b of inti) { const now = o.body.getObjectByName(b).quaternion.clone(); if (last[b]) { q.copy(last[b]).invert().premultiply(now); const k = (q.w < 0 ? -2 : 2) / DT, w = new THREE.Vector3(q.x * k, q.y * k, q.z * k); if (spin[b] && i > 20) { const d = w.distanceTo(spin[b]); if (d > (top[b]?.d ?? 0)) top[b] = { d: +d.toFixed(1), t: +t.toFixed(2), f: +o.m.state.phase.toFixed(2) }; } spin[b] = w; } last[b] = now; }
  }
  return top;
}
const terbesar = (top) => Math.max(...Object.values(top).map((e) => e.d));

test('telapak tidak meluncur', () => { for (const v of [1.6, 3.2, 5.2, 7.8]) { const g = geser(v); assert.ok(g.geser < 0.02 && g.terendah > -0.012, `${v} m/s ${JSON.stringify(g)}`); } });
test('tidak ada sentakan', () => { for (const v of [1.6, 3.2, 5.2, 7.8]) { assert.ok(terbesar(sentak(() => v, 4)) < 20, `${v} m/s`); assert.ok(terbesar(sentak((t) => Math.min(v, 8 * t), 4)) < 28, `start ke ${v} m/s`); } });

// Lutut tidak menyentak saat ujung kaki lepas dari tanah: berbelok 90 derajat dan zigzag sambil berlari (dulu 22,5 dan 21,1).
test('berbelok: langkah tetap mengalir', () => {
  for (const [nama, arah] of [['siku', (t) => Math.min(1.57, Math.max(0, (t - 1.5) * 6))], ['zigzag', (t) => 0.9 * Math.sin(t * 2.4)]]) for (const idx of [0, 4]) {
    const o = orang(idx), p = o.p, last = {}, spin = {}; let top = 0;
    for (let i = 0; i < 200; i++) {
      const a = arah(i * DT); Object.assign(p, { dx: Math.cos(a), dz: Math.sin(a), vx: 5.5 * Math.cos(a), vz: 5.5 * Math.sin(a) }); p.x += p.vx * DT; p.z += p.vz * DT; o.m.update(p, { x: 99, y: 0, z: 0 }, DT, 1);
      for (const b of ['thighL', 'thighR', 'shinL', 'shinR']) { const now = o.body.getObjectByName(b).quaternion.clone(); if (last[b]) { q.copy(last[b]).invert().premultiply(now); const k = (q.w < 0 ? -2 : 2) / DT, w = new THREE.Vector3(q.x * k, q.y * k, q.z * k); if (spin[b] && i > 40) top = Math.max(top, w.distanceTo(spin[b])); spin[b] = w; } last[b] = now; }
    }
    assert.ok(top < 14, `${nama} ${idx}: ${top.toFixed(1)}`);
  }
});

// Menggiring lurus atau berkelok (belok: rad/s); bola aturan 0,6-1,2 m di depan badan, seperti di game.js.
function giring(v, belok = 0, lama = 5, pola = null) {
  const o = orang(), p = o.p, b = { x: 0, y: 0.14, z: 0 }, seen = {}, last = {}, spin = {}; let slide = 0, jerk = 0, near = 9, tepat = 0, sentuh = 0, a = 0;
  for (let i = 0; i < lama * 60; i++) {
    a += belok * Math.sin(i / 25) * DT; p.dx = Math.cos(a); p.dz = Math.sin(a); p.vx = p.dx * v; p.vz = p.dz * v; p.x += p.vx * DT; p.z += p.vz * DT; p.bawa = true; if (pola) p.dribel = { irama: 1, lengan: 0.05, bungkuk: 0, liar: 0, pola: [pola] };
    const gap = 0.6 + 0.04 * v + (v > 5.5 ? 0.3 : 0); b.x = p.x + p.dx * gap; b.z = p.z + p.dz * gap;
    o.m.update(p, b, DT, 1); o.body.updateMatrixWorld(true); if (i < 90) continue;
    const st = o.m.state, bola = new THREE.Vector3(b.x + st.bx, 0.14, b.z + st.bz);
    for (const s of 'LR') {
      const pts = sol(o, s), k = pts.reduce((x, q, j) => (q.y < pts[x].y ? j : x), 0), h = pts[k].y - (k === 2 ? 0.004 : 0);
      if (h > 0.0075) seen[s] = null; else { if (seen[s]?.k !== k) seen[s] = { k, x: pts[k].x, z: pts[k].z }; slide = Math.max(slide, Math.hypot(pts[k].x - seen[s].x, pts[k].z - seen[s].z)); }
      const c = s === 'R' ? 0.38 : 0.88; if (Math.abs(st.phase - c) < 0.02 && (s === 'R' || (v < 5.6 && !(st.satu > 0.3)))) { sentuh++; near = Math.min(...pts.map((q) => q.distanceTo(bola)), o.body.getObjectByName(`foot${s}`).getWorldPosition(at).distanceTo(bola)); if (near < 0.21) tepat++; if (process.env.RINCI && belok) console.log('N', s, st.phase.toFixed(2), near.toFixed(3), 'spin', (belok * Math.sin(i / 25)).toFixed(1)); }
    }
    for (const n of inti) { const now = o.body.getObjectByName(n).quaternion.clone(); if (last[n]) { q.copy(last[n]).invert().premultiply(now); const k = (q.w < 0 ? -2 : 2) / DT, w = new THREE.Vector3(q.x * k, q.y * k, q.z * k); if (spin[n]) jerk = Math.max(jerk, w.distanceTo(spin[n])); spin[n] = w; } last[n] = now; }
  }
  return { slide: +slide.toFixed(3), jerk: +jerk.toFixed(1), kena: +(tepat / sentuh).toFixed(2), sentuh, tinggi: Math.max(...['L', 'R'].map((s) => sol(o, s)[1].y)) };
}
test('menggiring: kaki mengenai bola, telapak tidak meluncur, tidak tersentak', () => {
  for (const [v, belok, pola] of [[1.8, 0], [3.2, 0], [5, 0], [7.5, 0], [3.2, 3], [5, 2.5], ...Object.keys(POLA).flatMap((n) => [[3.2, 0, n], [4.8, 1.5, n]])]) {
    const g = giring(v, belok, 5, pola); if (process.env.SHOW) console.log(v, belok, pola || '', JSON.stringify(g));
    if (!process.env.LIHAT) assert.ok(g.kena > 0.8, `${v} m/s belok ${belok}: kena ${g.kena}`); assert.ok(g.slide < 0.03 && g.jerk < 32, `${v} m/s belok ${belok}: ${JSON.stringify(g)}`);
  }
  const diam = giring(0); assert.ok(diam.tinggi > 0.24 && diam.tinggi < 0.4, `sol di atas bola ${diam.tinggi}`);
});

// Semua aksi dari aturan main: diam, berlari, dan saling memotong, dengan kejutan pukulan dan rasa sakit. Badan tidak boleh rusak (NaN) atau menembus tanah.
test('lama klip sama dengan aturan mainnya', () => { for (const [n, j] of Object.entries(JURUS)) if (clips[n]) assert.ok(Math.abs(clips[n].time - j.time) < 0.02, `${n}: klip ${clips[n].time}, aturan ${j.time}`); });
test('setiap jurus dan reaksi bisa dimulai kapan saja', () => {
  const aksi = ['jab', 'punch', 'hook', 'upper', 'lunge', 'flykick', 'samping', 'dropkick', 'guntingudara', 'lututterbang', 'putarudara', 'salto', 'stomp', 'gpunch', 'flinch', 'stagger', 'fall', 'blown', 'terpelanting', 'terjungkal', 'kaku', 'tersungkur', 'terpuntir', 'terduduk', 'terguling', 'curl', 'curlp', 'trip', 'trap', 'thigh', 'chest', '', 'block', 'header', 'pass', 'dadaloncatL', 'kuraloncatR', 'gesekL', 'jepitR', 'atur', 'arah', 'marah', 'takut', 'kpantul', 'ktunjuk', 'wkartu', 'ptapi', 'phapi'];
  for (const v of [0, 5]) {
    const o = orang(); let n = 0, low = 9;
    for (const [k, name] of aksi.entries()) for (const lama of [0.12, 0.9]) {
      Object.assign(o.p, { action: name, actionId: ++n, actionTime: name === 'fall' ? 4.5 : 0, sakit: (k % 5) / 4, kena: { n, x: Math.cos(k), z: Math.sin(k), f: 1.2, jurus: name } });
      for (let i = 0; i < lama * 60; i++) { o.maju(v, DT); for (const b of ['head', 'handL', 'handR', 'footL', 'footR']) { const y = o.body.getObjectByName(b).getWorldPosition(at).y; assert.ok(Number.isFinite(y), `${name} ${b}`); low = Math.min(low, y); } }
    }
    assert.ok(low > -0.08, `terendah ${low}`);
  }
});
test('gerak tipu, terkecoh, dan meminta bola: tanpa sentakan, badan tidak menembus tanah', () => {
  for (const nama of ['gunting', 'tipu', 'elastis', 'potong', 'tarik', 'dorongbola', 'henti', 'kecoh']) for (const [v, sisi] of [[2, 'L'], [4.5, 'R']]) {
    const top = sentak(() => v, 3, 3, [[1, nama + sisi], [1.4, 'minta']]); if (process.env.SHOW) console.log(nama + sisi, v, terbesar(top), JSON.stringify(Object.entries(top).sort((a, b) => b[1].d - a[1].d).slice(0, 2)));
    assert.ok(terbesar(top) < 42, `${nama}${sisi} ${v}: ${JSON.stringify(top)}`);
  }
});
test('akselerasi: badan rebah dan langkah rapat di awal, lalu tegak; mengerem duduk ke belakang', () => {
  const o = orang(2), condong = () => { const a = o.body.getObjectByName('hips').getWorldPosition(new THREE.Vector3()), b = o.body.getObjectByName('neck').getWorldPosition(new THREE.Vector3()); return Math.atan2(b.x - a.x, b.y - a.y) * 57.3; }, m = {}; let v = 0, langkah = 0;
  for (let i = 0; i < 300; i++) { const t = i * DT; v = t < 0.3 ? 0 : t < 3.4 ? Math.min(7.8, v + (v < 5.2 ? 8 : 3) * DT) : Math.max(0, v - 16 * DT); o.maju(v, DT); if (Math.abs(t - 0.75) < DT / 2) m.awal = condong(); if (Math.abs(t - 0.95) < DT / 2) langkah = o.m.state.step; if (Math.abs(t - 3.3) < DT / 2) m.puncak = condong(); if (Math.abs(t - 3.65) < DT / 2) m.rem = condong(); }
  if (process.env.SHOW) console.log(m, langkah); assert.ok(m.awal > m.puncak + 6 && m.rem < m.puncak - 12, JSON.stringify(m)); assert.ok(langkah >= 2);
});
test('kain, napas, dan otot menyusul gerak badan, tetap dalam batas, dan tenang lagi saat berhenti', () => {
  const o = orang(1), sudut = (n) => 2 * Math.atan2(o.body.getObjectByName(n).quaternion.x, o.body.getObjectByName(n).quaternion.w); let kibar = 0, pipa = 0;
  for (let i = 0; i < 300; i++) { o.maju(7.8, DT, 0); kibar = Math.max(kibar, sudut('kaosB')); pipa = Math.max(pipa, Math.abs(sudut('celanaL'))); assert.ok(Math.abs(sudut('kaosD')) <= 0.51 && Number.isFinite(sudut('belikatR'))); }
  assert.ok(kibar > 0.2 && kibar <= 0.56 && pipa > 0.08 && pipa < 0.33, `${kibar} ${pipa}`);
  for (let i = 0; i < 240; i++) o.maju(0, DT, 0); assert.ok(Math.abs(sudut('kaosB')) < 0.09 && Math.abs(sudut('celanaL')) < 0.05, `${sudut('kaosB')} ${sudut('celanaL')}`);
});
test('yang tergeletak lama tetap terbaring, tidak jatuh dalam gerak lambat', () => {
  const o = orang(); Object.assign(o.p, { action: 'fall', actionId: 1, actionTime: 4.5 }); const kepala = [];
  for (let i = 0; i < 4.5 * 60; i++) { o.maju(0, DT); if (i % 30 === 0) kepala.push(o.body.getObjectByName('head').getWorldPosition(at).y); }
  assert.ok(kepala[2] < 0.35 && kepala[6] < 0.35 && kepala[8] > 0.6, kepala.map((y) => y.toFixed(2)).join(' '));
});

// Belokan tajam sambil menggiring memakai langkah memotong: sisi luar, sisi dalam, atau sol, tanpa tersentak, lalu kembali menggiring.
test('memotong arah: kaki yang tepat dipakai dan badan tidak tersentak', () => {
  for (const [sudut, nama] of [[0.9, 'luar'], [1.6, 'potong'], [3, 'tarik']]) for (const sisi of [1, -1]) {
    const o = orang(), p = o.p, b = { x: 0, y: 0.14, z: 0 }, last = {}, spin = {}; let a = 0, v = 4.4, jerk = 0, low = 9; const pakai = new Set();
    for (let i = 0; i < 240; i++) {
      const mau = i > 90 ? sudut * sisi : 0, sisa = Math.atan2(Math.sin(mau - a), Math.cos(mau - a)); p.belok = sisa; a += Math.max(-9, Math.min(9, sisa * 13)) * DT; p.dx = Math.cos(a); p.dz = Math.sin(a); const ingin = 4.4 * Math.max(0.12, 0.35 + 0.65 * Math.cos(sisa)); v += Math.max(-20 * DT, Math.min(14 * DT, ingin - v)); p.vx = p.dx * v; p.vz = p.dz * v; p.x += p.vx * DT; p.z += p.vz * DT; p.bawa = true; b.x = p.x + p.dx * 0.75; b.z = p.z + p.dz * 0.75;
      o.m.update(p, b, DT, 1); o.body.updateMatrixWorld(true); if (o.m.state.once) pakai.add(o.m.state.once); for (const s of 'LR') low = Math.min(low, ...sol(o, s).map((q) => q.y));
      for (const n of inti) { const now = o.body.getObjectByName(n).quaternion.clone(); if (last[n]) { q.copy(last[n]).invert().premultiply(now); const k = (q.w < 0 ? -2 : 2) / DT, w = new THREE.Vector3(q.x * k, q.y * k, q.z * k); if (spin[n] && i > 60) jerk = Math.max(jerk, w.distanceTo(spin[n])); spin[n] = w; } last[n] = now; }
    }
    if (process.env.SHOW) console.log(nama, sisi, [...pakai], jerk.toFixed(1), low.toFixed(3));
    assert.deepEqual([...pakai], [nama]); assert.equal(o.m.state.once, null); assert.ok(jerk < 48 && low > -0.03, `${nama} ${sisi}: sentakan ${jerk.toFixed(1)}, terendah ${low.toFixed(3)}`);
  }
});

test('bangkit mengikuti cara jatuh dan rasa sakit, dan tidak dipaksakan kalau waktunya sempit', () => {
  const lama = (n) => clips[n].time, semua = (jatuh, sakit, sisa = 2) => new Set(Array.from({ length: 60 }, (_, i) => pilihBangkit(jatuh, sakit, sisa, i / 60, lama)));
  const lentang = semua('jatuh', 0), telungkup = semua('trip', 0.2); assert.ok(lentang.has('lenting') && lentang.has('satulutut')); assert.ok(telungkup.has('dorongbangkit') && telungkup.has('merangkak')); assert.ok(![...lentang].some((n) => telungkup.has(n) && n));
  assert.ok(!semua('jatuh', 0.9).has('lenting'), 'yang kesakitan tidak melompat bangun'); assert.deepEqual([...semua('jatuh', 0, 0.2)], [null]);
});

test('satu menit laga: tidak ada tulang yang kehilangan letaknya, juga bagi yang berlari sebelum pertama kali menggiring', () => {
  const g = createGame(0), semua = g.players.map((_, i) => orang(i)); let a = 9, giring = 0; const acak = () => (a = (a * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 3600; i++) {
    step(g, { x: Math.sin(i / 50), z: Math.cos(i / 70), sprint: i % 400 < 200, kick: i % 170 === 0 }, DT, acak); g.events.length = 0;
    if (i % 2) continue; g.players.forEach((p, k) => { p.bawa = g.owner === p && !p.keeper; if (p.bawa) giring++; p.jaga = p.bawa ? [1, 0, 0.6] : null; semua[k].m.update(p, g.ball, DT * 2, 0); });
    if (i % 60 === 0) semua.forEach((o, k) => o.body.traverse((b) => { if (b.isBone) assert.ok([...b.quaternion, b.position.x, b.position.y, b.position.z].every(Number.isFinite), `pemain ${k} ${b.name} detik ${i / 60}`); }));
  }
  assert.ok(giring > 200);
});
