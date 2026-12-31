// Bermain sebagai kiper (mode legenda) dan memilih jurus kiper.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, attackDir, HALF_X, BOX_X, BOX_Z } from './game.js';
import { KIPER, kiperSah } from './pamungkas.js';
import { KAMPUNG } from './tim.js';

const DT = 1 / 60, acak = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
// Lapangan kosong: hanya kiper dan bola yang ditembakkan ke z, dari 20 m.
function tembakan(vz, vy = 4, vx = 24) {
  const g = createGame(0, { tim: [0, 1], legenda: 1 }), k = g.players[0], s = attackDir(0); g.bebas = true; g.restart = g.pass = null;
  g.players.forEach((p, i) => { if (i) Object.assign(p, { x: s * 40, z: -30 + 2.5 * i, move: 'down', moveEnd: 1e9, cooldown: 99 }); });
  Object.assign(k, { x: -s * 51.3, z: 0 }); g.owner = null; g.touch = g.shotBy = g.players[20]; g.att = 1; g.since = 0; Object.assign(g.ball, { x: -s * 32, y: 0.2, z: 0, vx: -s * vx, vy, vz, curl: 0, spin: 0 }); return g;
}
// Terjang ke arah z saat bola tinggal t detik lagi; tombolnya terus ditahan setelah itu, lalu dilepas.
function terjang(g, arah, saat, rnd) {
  const jenis = []; let turun = false; for (let i = 0; i < 150; i++) {
    if (!turun && g.ancam && g.ancam.t < saat) turun = true; const lepas = i === 140;
    step(g, turun ? { x: 0, z: arah, sprint: false, ...(lepas ? { kick: 0.9 } : i < 140 && { hold: { type: 'kick', power: 0.5 } }) } : { x: 0, z: 0, sprint: false }, DT, rnd); for (const e of g.events.splice(0)) jenis.push(e.type);
  } return jenis;
}
test('kiper pemain: arah yang benar menyelamatkan gawang, salah arah atau diam kebobolan', () => {
  let benar = 0, salah = 0, diam = 0; const N = 30;
  for (let n = 0; n < N; n++) { const vz = (n % 2 ? 1 : -1) * 2.9, r = acak(n * 31 + 5);
    benar += terjang(tembakan(vz), Math.sign(vz), 0.45, r).includes('save'); salah += terjang(tembakan(vz), -Math.sign(vz), 0.45, r).includes('save'); diam += terjang(tembakan(vz), 0, -1, r).includes('save'); }
  assert.ok(benar > N * 0.85, `benar ${benar}/${N}`); assert.equal(salah, 0); assert.equal(diam, 0);
});
test('kiper pemain: bola ke badan ditangkap sendiri, dan melepas tombol terjang tidak membuang bola', () => {
  const g = tembakan(0, 4, 22), jenis = terjang(g, 0, -1, acak(3)); assert.ok(jenis.includes('save')); assert.equal(g.owner, g.players[0]); assert.ok(g.owner.hold); assert.equal(g.statku.tangkap, 1); assert.ok(g.nilai > 6);
  let didekap = 0; for (let n = 0; n < 12; n++) { const h = tembakan(1.7, 3, 19); terjang(h, 1, 0.4, acak(n + 9)); if (h.players[0].hold) { didekap++; assert.equal(h.owner, h.players[0]); assert.ok(!h.players[0].shot); } } assert.ok(didekap > 4, `didekap ${didekap}`);
});
test('kiper pemain: membawa bola hanya di dalam kotak, lalu mengoper, menurunkan bola, atau membuangnya setelah 8 detik', () => {
  const pegang = () => { const g = tembakan(0), k = g.players[0]; Object.assign(k, { hold: true, held: 0 }); g.owner = g.touch = k; g.shotBy = null; Object.assign(g.ball, { x: k.x, y: 1.1, z: 0, vx: 0, vy: 0, vz: 0 }); for (const i of [2, 5, 8]) Object.assign(g.players[i], { x: k.x + attackDir(0) * 20, z: (i - 5) * 5, move: '', moveEnd: 0, cooldown: 0 }); return [g, k]; };
  const jalan = (g, n, i) => { for (let j = 0; j < n; j++) step(g, { x: 0, z: 0, sprint: false, ...(typeof i === 'function' ? i(j) : i) }, DT, acak(5)); };
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const [g, k] = pegang(); jalan(g, 400, { x, z }); assert.equal(g.owner, k); assert.ok(HALF_X - Math.abs(k.x) < BOX_X && Math.abs(k.x) < HALF_X && Math.abs(k.z) < BOX_Z, `${k.x} ${k.z}`); }
  let [g, k] = pegang(); jalan(g, 60, (j) => (j === 5 ? { x: attackDir(0), pass: true } : {})); assert.notEqual(g.owner, k); assert.ok(g.pass || g.owner);
  [g, k] = pegang(); jalan(g, 20, (j) => (j === 5 ? { gocek: true } : {})); assert.equal(g.owner, k); assert.ok(!k.hold);
  [g, k] = pegang(); jalan(g, 60 * 7); assert.ok(k.hold); jalan(g, 60 * 2); assert.notEqual(g.owner, k);
});
test('jurus kiper: pilihan yang sah dipakai, yang lain kembali ke bawaan kampung', () => {
  for (const k of Object.keys(KIPER)) assert.deepEqual(createGame(0, { tim: [0, 3], kiper: [k, ''] }).jurusKiper, [k, KAMPUNG[3].kiper]);
  for (const v of ['toString', '__proto__', 'x', 5, null, undefined, {}]) { assert.equal(kiperSah(v), ''); assert.equal(createGame(0, { tim: [0, 3], kiper: [v, v] }).jurusKiper[0], KAMPUNG[0].kiper); }
});
