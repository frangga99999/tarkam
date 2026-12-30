import test from 'node:test';
import assert from 'node:assert/strict';
import { HALF_Z, createGame, step } from './game.js';
import { RICUH, kartuKuning, mengamuk } from './ricuh.js';
const DT = 1 / 60, diam = { x: 0, z: 0 }, acak = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// Laga dengan kartu yang dipaksa berujung amukan; mainkan(g, t) = masukan pemain.
function laga(jenis, mainkan = () => diam, benih = 5, opsi = {}) {
  const g = createGame(0, opsi), rnd = acak(benih), by = g.players[jenis === 'pemain' ? 9 : 14]; for (let i = 0; i < 30; i++) step(g, diam, DT, rnd);
  kartuKuning(g, { by, on: g.players[jenis === 'pemain' ? 20 : 5], belakang: jenis === 'pemain' }, () => 0); const jam = g.clock, R = g.ricuh; let t = 0, terdekat = 99, keluar = false;
  for (; g.ricuh && t < 60; t += DT) { step(g, mainkan(g, t), DT, rnd); if (g.ricuh && mengamuk(g)) for (const w of g.warga) if (w.aktif) terdekat = Math.min(terdekat, Math.hypot(w.x - R.korban.x, w.z - R.korban.z)); for (const p of [...g.players, g.wasit, ...g.warga]) if (!Number.isFinite(p.x + p.z) || Math.abs(p.z) > HALF_Z + 3.4) keluar = true; }
  return { g, R, t, terdekat, keluar, jam, ada: (type, f = () => true) => g.events.filter((e) => e.type === type && f(e)).length };
}
test('penonton mengamuk: mengejar dan memukul korbannya, jam laga berhenti, lalu bubar dan laga berlanjut', () => {
  for (const jenis of ['wasit', 'pemain']) for (let benih = 1; benih <= 6; benih++) {
    const { g, R, t, terdekat, keluar, jam, ada } = laga(jenis, undefined, benih); assert.equal(R.jenis, jenis); assert.equal(g.ricuh, null, `${jenis} ${benih} tidak selesai`);
    assert.ok(t < RICUH.kartu + RICUH.lama + 8, `lama ${t.toFixed(1)}`); assert.ok(terdekat < 1.5); assert.ok(!keluar); assert.equal(ada('amuk'), 1); assert.equal(ada('bubar'), 1);
    assert.ok(Math.abs(g.clock - jam) < 0.1, 'jam berhenti'); assert.ok(g.warga.every((w) => !w.aktif)); assert.ok(ada('hit', (e) => e.on === R.korban) > 0, `${jenis} ${benih} kena pukul`);
    const kini = g.clock; for (let i = 0; i < 600; i++) step(g, diam, DT, acak(3)); assert.ok(g.clock > kini + 5);
  }
});
// Lari menjauhi warga terdekat sambil menghindari pagar.
const menjauh = (g) => { const me = g.players[9]; let x = -me.x / 30, z = -me.z / 18; for (const w of g.warga) if (w.aktif) { const d = Math.hypot(me.x - w.x, me.z - w.z) || 1; x += (me.x - w.x) / d ** 2 * 3; z += (me.z - w.z) / d ** 2 * 3; } const n = Math.hypot(x, z) || 1; return { x: x / n, z: z / n, sprint: true }; };
test('dikeroyok: berlari menjauh mengurangi pukulan yang kena, dan memukul balik membuat warga kapok', () => {
  let diamKena = 0, lariKena = 0, roboh = 0; const kena = (h) => h.ada('hit', (e) => e.on === h.R.korban);
  for (let b = 1; b <= 8; b++) {
    diamKena += kena(laga('pemain', undefined, b)); lariKena += kena(laga('pemain', menjauh, b));
    roboh += laga('pemain', (g, t) => { const me = g.players[9], w = g.warga.filter((q) => q.aktif && q.move !== 'down').sort((p, q) => Math.hypot(p.x - me.x, p.z - me.z) - Math.hypot(q.x - me.x, q.z - me.z))[0], d = w ? Math.hypot(w.x - me.x, w.z - me.z) : 9; return w && d < 4 ? { x: (w.x - me.x) / d * 0.5, z: (w.z - me.z) / d * 0.5, punch: d < 1.6 && Math.floor(t * 60) % 8 === 0, fly: d > 2.2 && Math.floor(t * 60) % 50 === 0 } : diam; }, b).ada('hit', (e) => e.on.team === 3 && e.kuat === 'jatuh');
  }
  assert.ok(lariKena < diamKena * 0.7, `lari ${lariKena} diam ${diamKena}`); assert.ok(roboh >= 8, `warga roboh ${roboh}`);
});
test('kartu tidak selalu berujung ricuh, dan tidak pernah di mode versus', () => {
  let kartu = 0, ricuh = 0; for (let i = 0; i < 400; i++) { const g = createGame(), r = acak(i); kartuKuning(g, { by: g.players[9], on: g.players[20], belakang: i % 2 === 0 }, r); if (g.ricuh) { kartu++; if (g.ricuh.jenis !== 'kartu') ricuh++; } }
  assert.ok(kartu > 150 && kartu < 290, `kartu ${kartu}`); assert.ok(ricuh / kartu > 0.15 && ricuh / kartu < 0.6, `ricuh ${ricuh}/${kartu}`);
  assert.equal(laga('pemain', undefined, 1, { versus: true }).ada('amuk'), 0);
});
// Kejutan lain memakai undian kedua: urutan acaknya diatur supaya jenis tertentu yang keluar.
import { KEJUTAN } from './kejutan.js';
import { PILIHAN } from './ricuh.js';
function kejutan(jenis, mainkan = () => diam, benih = 5) {
  const gol = PILIHAN.pemain.includes(jenis) ? 'pemain' : 'wasit', g = createGame(0), rnd = acak(benih), by = g.players[gol === 'pemain' ? 9 : 14]; for (let i = 0; i < 30; i++) step(g, diam, DT, rnd); g.ki[0] = 0;
  const undi = PILIHAN[gol].indexOf(jenis) / PILIHAN[gol].length + 0.01, urut = gol === 'pemain' ? [0, 0, 0, undi] : [0, 0, undi]; let n = 0; kartuKuning(g, { by, on: g.players[gol === 'pemain' ? 20 : 5], belakang: gol === 'pemain' }, () => urut[n++] ?? 0);
  const R = g.ricuh, jam = g.clock; let t = 0, rusak = false; for (; g.ricuh && t < 60; t += DT) { step(g, mainkan(g, R, t), DT, rnd); for (const p of [...g.players, g.wasit, ...g.warga, ...(R.hewan || [])]) if (!Number.isFinite(p.x + p.z)) rusak = true; }
  const B = g.events.find((e) => e.type === 'bubar'); return { g, R, t, rusak, jam, hasil: B?.hasil, ada: (type) => g.events.filter((e) => e.type === type).length };
}
const kejar = (g, R) => { const me = g.players[g.me], h = R.hewan?.[0]; if (!h) return diam; const x = h.x + h.dx * h.v * 0.3 - me.x, z = h.z + h.dz * h.v * 0.3 - me.z, d = Math.hypot(x, z) || 1; return { x: x / d, z: z / d, sprint: true }; };
test('kejutan lain: selesai sendiri, tidak merusak laga, dan jam tetap berhenti', () => {
  for (const jenis of Object.keys(KEJUTAN)) for (let b = 1; b <= 5; b++) {
    const { g, R, t, rusak, jam, hasil, ada } = kejutan(jenis, undefined, b); assert.equal(R.jenis, jenis); assert.equal(g.ricuh, null, `${jenis} ${b} tidak selesai`); assert.ok(!rusak && hasil, `${jenis} ${hasil}`); assert.ok(t < 36, `${jenis} ${t.toFixed(1)} detik`);
    assert.equal(ada('amuk'), 1); assert.ok(Math.abs(g.clock - jam) < 0.1); assert.ok(g.warga.every((w) => !w.aktif)); assert.ok([...g.players, g.wasit].every((p) => p.action !== 'joget' && p.action !== 'takut')); for (let i = 0; i < 600; i++) step(g, diam, DT, acak(3)); assert.ok(g.clock > jam + 5, `${jenis} laga berlanjut`);
  }
});
test('kejutan lain: bisa dimenangkan dengan bermain, dan hadiahnya masuk ke Ki', () => {
  const N = 10, menang = (jenis, hasil, mainkan) => { let n = 0; for (let b = 1; b <= N; b++) { const r = kejutan(jenis, mainkan, b); if (r.hasil === hasil) { n++; assert.ok(r.g.ki[0] > 0); } } return n; };
  const ayam = menang('ayam', 'tangkap', kejar), ayamDiam = menang('ayam', 'tangkap'), elak = menang('kambing', 'luput', (g, R) => { const h = R.hewan?.[0], me = g.players[g.me]; if (!h || h.ke !== me || (h.fase !== 'seruduk' && !(h.fase === 'ancang' && h.t > 0.55))) return diam; if (h.uji !== h.kali) { h.uji = h.kali; h.arahUji = h.dz * me.x - h.dx * me.z > 0 ? 1 : -1; } const k = h.arahUji; // satu arah tiap serudukan, menuju tengah lapangan
    return { x: -h.dz * k, z: h.dx * k, sprint: true }; }), kambingDiam = menang('kambing', 'luput');
  const goyang = menang('joget', 'goyang', (g, R) => { const me = g.players[g.me], p = R.pusat; if (!p) return diam; const x = p.x - me.x, z = p.z - me.z, d = Math.hypot(x, z); return d > 5 ? { x: x / d, z: z / d, sprint: true } : diam; }), sandalDiam = menang('sandal', 'bersih'), lari = [0, 0]; for (let b = 1; b <= N; b++) { lari[0] += kejutan('sandal', undefined, b).R.kena; lari[1] += kejutan('sandal', (g, R, t) => { const a = Math.floor(t / 0.55) % 2 ? 1 : -1; return { x: a, z: 0, sprint: true }; }, b).R.kena; }
  const teks = JSON.stringify({ ayam, ayamDiam, elak, kambingDiam, goyang, sandalDiam, kenaSandal: lari }); if (process.env.SHOW) console.log(teks);
  assert.ok(ayam >= 5 && ayamDiam <= 2, teks); assert.ok(elak >= 5 && elak > kambingDiam, teks); assert.equal(goyang, N, teks); assert.ok(sandalDiam <= 2 && lari[1] < lari[0] * 0.75, teks);
});
test('jenis kejutan bertambah tanpa membuatnya lebih sering', () => {
  const lihat = {}, N = 20000; let n = 0; const r = acak(9); for (let i = 0; i < N; i++) { const g = { versus: false, kunci: false, me: 9, players: [], amuk: {}, wasit: {}, events: [], flags: [] }, by = { team: i % 2 }; g.players[9] = by; kartuKuning(g, { by, on: {}, belakang: i % 3 === 0 }, r); if (g.ricuh && g.ricuh.jenis !== 'kartu') { n++; lihat[g.ricuh.jenis] = (lihat[g.ricuh.jenis] || 0) + 1; } }
  // Peluang tetap: kartu dari samping 0,4 x 0,3; dari belakang 0,7 x 0,3, dan untuk tim Anda 0,7 x (0,36 + 0,64 x 0,3).
  const harap = (2 / 3 * 0.12 + 1 / 3 * (0.5 * 0.21 + 0.5 * 0.7 * (0.36 + 0.64 * 0.3))); assert.ok(Math.abs(n / N - harap) < 0.01, `${n / N} harusnya ${harap}`); assert.equal(Object.keys(lihat).length, 6, JSON.stringify(lihat));
});
