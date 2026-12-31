// Mode versus: keadaan yang diterima tamu adalah lapangan yang sama, diputar 180 derajat dengan tim ditukar; isi pesan yang aneh tidak merusak apa pun.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, attackDir, preview, HALF_X } from './game.js';
import { mulaiAdu } from './adu.js';
import { bersihkanStat, jumlahTim } from './stat.js';
import { createPengemas, createCermin, createMasukan, kirimMasukan, terapkanTaktik, rapikanId, sahId } from './versus.js';

const undi = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647, DT = 1 / 60;
const kirim = (m) => { const j = JSON.stringify(m); return { m: JSON.parse(j), n: j.length }; };

test('tamu melihat laga yang sama dari sisi timnya sendiri, melewati jurus, gol, dan tukar sisi', () => {
  const r = undi(5), tuan = createGame(0, { tim: [0, 3], versus: true }), tamu = createGame(0, { tim: [3, 0], versus: true }), P = createPengemas(tuan), C = createCermin(tamu); let besar = 0, total = 0, n = 0, gol = 0, meleset = 0; const jenis = new Set();
  const acak = () => { const i = { x: Math.round(r() * 2 - 1), z: Math.round(r() * 2 - 1), sprint: r() < 0.5 }; for (const k of ['kick', 'pass', 'lob', 'through', 'tackle', 'punch', 'jurus']) if (r() < 0.02) i[k] = true; return i; };
  let a = acak(), b = acak();
  for (let i = 0; i < 60 * 60 * 9; i++) {
    if (i % 12 === 0) { a = acak(); b = acak(); } if (i % 1500 === 0) tuan.ki = [1, 1];
    step(tuan, a, DT, r, b); P.catat(tuan.events.splice(0));
    if (i % 2 === 0) { const { m, n: byte } = kirim(P.pesan()); if (i) besar = Math.max(besar, byte); total += byte; n++; C.terima(m); for (const e of tamu.events.splice(0)) { jenis.add(e.type); if (e.type === 'goal') gol++; if (e.by) assert.ok(tamu.players.includes(e.by) || e.by === tamu.wasit); } }
    C.maju(DT);
    if (i % 60 === 0) {
      assert.deepEqual(tamu.score, [tuan.score[1], tuan.score[0]]); assert.equal(tamu.owner ? tamu.players.indexOf(tamu.owner) : -1, tuan.owner ? (tuan.players.indexOf(tuan.owner) + 11) % 22 : -1);
      assert.equal(tamu.me, tuan.kendali[1].me - 11); tuan.players.forEach((p, k) => { const q = tamu.players[(k + 11) % 22]; if (Math.hypot(p.x + q.x, p.z + q.z) > 0.5) meleset++; });
      assert.equal(tamu.sisi, tuan.sisi); preview(tamu, { x: 1, z: 0, hold: { type: 'pass', power: 0.5 } });
    }
  }
  assert.ok(tuan.sisi === -1 && attackDir(0) === -1, 'babak kedua bertukar sisi'); assert.ok(jenis.has('pamungkas') && jenis.has('pass') && jenis.has('half'), [...jenis].join()); assert.equal(gol, tuan.score[0] + tuan.score[1]);
  assert.ok(meleset < 60, `letak meleset ${meleset}`); assert.ok(besar < 16000, `pesan terbesar ${besar}`); assert.ok(total / n < 2200, `rata-rata ${total / n} byte`);
});

test('masukan tamu diputar, tekanan tombol tidak hilang atau berulang, dan yang aneh dibuang', () => {
  const M = createMasukan(); M.terima(kirimMasukan({ x: 1, z: -1, sprint: true, kick: 0.6 }, null)); M.terima(kirimMasukan({ x: 1, z: 0, sprint: true }, null));
  assert.deepEqual(M.baca(), { x: -1, z: 0, sprint: true, kadar: 1, kick: 0.6 }); assert.deepEqual(M.baca(), { x: -1, z: 0, sprint: true, kadar: 1 });
  M.terima({ x: 1e9, z: 'a', sprint: 1, kick: 99, pass: 'x', __proto__: { slam: true }, hold: { type: 'constructor', power: 3 }, jurus: -5 }); assert.deepEqual(M.baca(), { x: 1, z: 0, sprint: false, kadar: 1, kick: 1, pass: 0.01, slam: true, jurus: 0.01 }); M.terima(null); M.terima('x');
  const T = createMasukan(); T.terima(kirimMasukan({ x: 0, z: 0, tuju: [0.6, -9], titik: { x: 3, z: 4 }, pass: true }, null)); assert.deepEqual(T.baca().tuju, [-0.6, 1]); // bidikan mouse dicerminkan dan dibatasi
  assert.equal(kirimMasukan({ x: 0, z: 0, jurus: true }, { t: 0.61, lepas: false }).jurus, 0.61);
});

test('pesan rusak dari lawan tidak memasukkan angka gila, nama asing, atau taktik palsu', () => {
  const g = createGame(0, { tim: [3, 0], versus: true }), C = createCermin(g);
  C.terima({ t: 's', o: { 0: { x: 1e300, vx: 'a', action: '<img src=x>', jahat: 1 }, 99: { num: 1 } }, l: { score: [2, 1], ki: [0.5, 1], jahat: 1 }, b: [null, 'x'], k: [9e9, 1], e: [] }); C.maju(DT);
  assert.ok(g.players.every((p) => Math.abs(p.x) <= 80 && Number.isFinite(p.vx) && p.jahat === undefined)); assert.equal(g.players[11].action, ''); assert.deepEqual(g.score, [1, 2]); assert.equal(g.jahat, undefined); assert.ok(g.players[g.me] && Number.isFinite(g.ball.x) && Math.abs(g.ball.x) < HALF_X * 2);
  const h = createGame(0, { tim: [0, 3], versus: true }), lama = h.formasi[1]; terapkanTaktik(h, { formasi: 'toString', serang: '__proto__', ganti: [9, 99] }); assert.equal(h.formasi[1], lama); assert.ok(!h.players.some((p) => p.masuk));
  terapkanTaktik(h, { formasi: '3-5-2', serang: 'langsung', ganti: [9, 14] }); assert.equal(h.formasi[0], '4-3-3'); assert.equal(h.taktik[1].serang, 'langsung'); assert.equal(h.players.find((p) => p.masuk)?.team, 1);
});

test('ID: enam huruf tanpa yang mudah tertukar', () => { assert.equal(rapikanId(' ab-c 234\n'), 'ABC234'); assert.ok(sahId('ABC234')); assert.ok(!sahId('ABC10O') && !sahId('ABC23') && !sahId(null)); });

test('tamu melihat adu penalti dari sisi timnya, dan statistik kiriman tuan rumah disaring lalu ditukar', () => {
  const r = undi(9), tuan = createGame(0, { tim: [0, 3], versus: true, penalti: true }), tamu = createGame(0, { tim: [3, 0], versus: true, penalti: true }), P = createPengemas(tuan), C = createCermin(tamu); mulaiAdu(tuan, 0);
  const i = (K) => ({ x: 0, z: r() * 2 - 1, kick: r() < 0.03 && tuan.players[K.me].keeper === false ? 0.4 : 0 }); let kiper = 0;
  for (let n = 0; n < 60 * 200 && !tuan.pause; n++) { step(tuan, i(tuan.kendali[0]), DT, r, i(tuan.kendali[1])); P.catat(tuan.events.splice(0)); if (n % 2) continue; C.terima(kirim(P.pesan()).m); tamu.events.length = 0; C.maju(DT); assert.deepEqual(tamu.adu.hasil, [tuan.adu.hasil[1], tuan.adu.hasil[0]]); assert.equal(tamu.adu.team, 1 - tuan.adu.team); assert.equal(tamu.me, tuan.kendali[1].me - 11); kiper += tamu.me === 0; }
  C.terima(kirim(P.pesan()).m); assert.ok(tuan.adu.menang >= 0); assert.equal(tamu.adu.menang, 1 - tuan.adu.menang); assert.equal(tamu.pause?.type, 'full'); assert.ok(kiper > 100, 'tamu menjaga gawang saat tuan rumah menendang');
  const g = createGame(); for (let n = 0; n < 900; n++) step(g, { x: 1, z: 0, pass: n % 80 === 0 }, DT, r); const S = bersihkanStat(kirim(g.stat).m); assert.equal(S.length, 22); assert.equal(jumlahTim(S, 0).oper, jumlahTim(g.stat, 1).oper);
  const aneh = bersihkanStat([null, 5, { team: 0, num: 99 }, { team: 1, num: 3, gol: 'x', __proto__: { a: 1 }, petak: 'zz', nama: '<b>' }]); assert.equal(aneh.length, 1); assert.equal(aneh[0].gol, 0); assert.equal(aneh[0].nama, undefined); assert.equal(aneh[0].petak.length, 40); assert.deepEqual(bersihkanStat('x'), []);
});
