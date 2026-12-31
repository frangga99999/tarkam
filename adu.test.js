import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, attackDir, HALF_X, TUNE } from './game.js';
import { ADU, juaraAdu, mulaiAdu, mulaiLatihan } from './adu.js';
import { catatStat, jumlahTim, pemainTerbaik, peluangGol, poinAksi, statOrang } from './stat.js';
const DT = 1 / 60, benih = (n) => { let s = n; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const main = (g, rnd, tombol, detik = 400) => { let i = 0; for (; i < detik * 60 && !g.pause; i++) step(g, tombol(g, i), DT, rnd); return i / 60; };

test('pemenang adu penalti: berhenti begitu tidak terkejar, lalu satu per satu', () => {
  assert.equal(juaraAdu([[1, 1, 1], [0, 0, 0]]), 0); assert.equal(juaraAdu([[1, 1, 1], [0, 0]]), -1); assert.equal(juaraAdu([[0, 0, 0, 1], [1, 1, 1, 1]]), 1);
  assert.equal(juaraAdu([[1, 1, 1, 1, 1], [1, 1, 1, 1]]), -1); assert.equal(juaraAdu([[1, 1, 1, 1, 1], [1, 1, 1, 1, 1]]), -1);
  assert.equal(juaraAdu([[1, 1, 1, 1, 1, 1], [1, 1, 1, 1, 1]]), -1); assert.equal(juaraAdu([[1, 1, 1, 1, 1, 1], [1, 1, 1, 1, 1, 0]]), 0);
});
test('laga seri berlanjut ke adu penalti sampai ada pemenang; tanpa pilihan itu tetap seri', () => {
  for (const penalti of [true, false]) {
    const g = createGame(0, { penalti }); g.half = 2; g.clock = 2 * TUNE.half + 99; g.restart = null; Object.assign(g.ball, { x: 0, z: 0 }); step(g, { x: 0, z: 0 }, DT, () => 0.5);
    assert.equal(!!g.adu, penalti); assert.equal(!!g.pause, !penalti);
  }
  let gol = 0, n = 0;
  for (let k = 1; k <= 12; k++) {
    const g = createGame(0, { penalti: true, legenda: k % 2 ? 10 : 0 }), rnd = benih(k * 971); mulaiAdu(g, k % 2);
    main(g, rnd, (g, i) => ({ x: 0, z: Math.sin(i / 37), kick: g.adu.team === 0 && i % 60 === 0 ? 0.35 : 0 }));
    const A = g.adu; assert.equal(g.pause?.type, 'full', `macet di ${A.fase} ${JSON.stringify(A.hasil)}`); assert.ok(A.menang >= 0); assert.equal(juaraAdu(A.hasil), A.menang); assert.deepEqual(g.score, [0, 0], 'skor laga tidak berubah');
    assert.ok(Math.abs(A.hasil[0].length - A.hasil[1].length) <= 1); gol += A.hasil.flat().reduce((a, b) => a + b, 0); n += A.hasil.flat().length;
  }
  assert.ok(gol / n > 0.45 && gol / n < 0.92, `penalti masuk ${(gol / n * 100).toFixed(0)}%`);
});
test('latihan kiper: tembakan beruntun, tiga kebobolan selesai, penyelamatan memberi poin', () => {
  for (let k = 1; k <= 6; k++) {
    const g = createGame(1, { legenda: 1 }), rnd = benih(k * 313); mulaiLatihan(g, rnd); let maks = 0;
    const t = main(g, rnd, (g) => { const A = g.ancam, me = g.players[g.me]; maks = Math.max(maks, g.adu.n); return A && A.t < 0.45 && Math.abs(A.z - me.z) > 0.5 && !me.dive ? { x: 0, z: Math.sign(A.z - me.z), kick: 0.5 } : { x: 0, z: 0 }; }, 900);
    const A = g.adu; assert.equal(g.pause?.type, 'full', `macet: tembakan ${A.n}, fase ${A.fase}, ${t} detik`); assert.equal(A.nyawa, 0); assert.ok(A.n >= 3); assert.equal(A.poin > 0, A.tangkap + A.tepis2 > 0);
  }
});
test('statistik: peluang gol masuk akal, tim terjumlah, dan pemain terbaik bisa dari tim yang kalah', () => {
  const s = attackDir(0); assert.ok(peluangGol(HALF_X - 6, 0) > 0.4); assert.ok(peluangGol(HALF_X - 11, 0) > peluangGol(HALF_X - 20, 0)); assert.ok(peluangGol(HALF_X - 30, 0) < 0.04); assert.ok(peluangGol(HALF_X - 11, 0, true) < peluangGol(HALF_X - 11, 0));
  const g = createGame(), a = g.players[9], b = g.players[8], c = g.players[15]; g.restart = null; a.x = s * 40; a.z = 0;
  const T = (e) => catatStat(g, e, 0); T([{ type: 'pass', by: b, on: a }]); g.owner = a; T([]); T([{ type: 'shot', by: a }]); g.owner = null; T([{ type: 'goal', by: a }]);
  const [A, B] = [statOrang(g, a), statOrang(g, b)]; assert.deepEqual([A.gol, A.tembak, A.tepat, B.asis, B.oper, B.umpan, B.kunci], [1, 1, 1, 1, 1, 1, 1]); assert.ok(A.nilai > B.nilai && B.nilai > 6);
  T([{ type: 'pass', by: a, on: b }]); g.owner = c; T([]); assert.equal(statOrang(g, c).sela, 1); assert.equal(A.hilang, 1); assert.equal(jumlahTim(g.stat, 0).oper, 2);
  T([{ type: 'offside', by: a }]); assert.ok(poinAksi(A) >= 1000, 'poin aksi tidak pernah berkurang'); statOrang(g, a).menit = B.menit = 60; assert.equal(pemainTerbaik(g.stat, 1), A);
});
