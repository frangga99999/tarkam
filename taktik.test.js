import test from 'node:test'; import assert from 'node:assert/strict';
import { createGame, step, geserPemain, tukarTempat, peranDi, FORMASI, SERANG, TAHAN } from './game.js';
import { pemain } from './tim.js'; import { terapkanTaktik } from './versus.js';
import { cocok, dariPapan, kePapan, ringkasTaktik } from './taktik.js';

const lini = (g, t = 0) => g.players.filter((p) => p.team === t && !p.keeper), data = (g) => lini(g).map((p) => ({ ...p, kartu: pemain(g.tim[0], p.num).kartu }));
test('papan taktik: geser, bertukar tempat, dan menolak isi yang tidak sah', () => {
  const g = createGame(0, { tim: [0, 1] }), [a, b] = lini(g), awal = [a.role, a.depth, a.side], lain = [b.role, b.depth, b.side];
  assert.ok(tukarTempat(g, 0, a.num, b.num)); assert.deepEqual([[a.role, a.depth, a.side], [b.role, b.depth, b.side]], [lain, awal]);
  assert.ok(geserPemain(g, 0, a.num, 9, -9)); assert.deepEqual([a.depth, a.side, a.role], [1, -1, 'SY']); assert.equal(g.formasi[0], 'Racikan');
  assert.ok(!geserPemain(g, 0, a.num, NaN, 0)); assert.ok(!geserPemain(g, 0, 1, 0.5, 0), 'kiper tetap di gawang'); assert.ok(!tukarTempat(g, 0, a.num, 99)); assert.ok(!tukarTempat(g, 0, a.num, a.num));
  const h = createGame(0, { tim: [0, 3], versus: true }), q = lini(h, 1)[0], d = lini(h).map((p) => p.depth); terapkanTaktik(h, { geser: [q.num, 0.5, 0.1] }); assert.equal(q.role, 'GL'); terapkanTaktik(h, { geser: [q.num, '1', {}], tempat: ['x', null], tahan: 'agresif' }); assert.equal(q.depth, 0.5); assert.equal(h.taktik[1].tahan, 'agresif'); assert.deepEqual(lini(h).map((p) => p.depth), d);
  for (let i = 0; i < 900; i++) step(g, 1 / 60, { x: 0, z: 0 }); assert.ok(g.players.every((p) => Number.isFinite(p.x)));
});
test('papan taktik: letak di papan bolak-balik sama, peran sesuai formasi baku, ringkasan masuk akal', () => {
  for (const [d, s] of [[0, 0], [1, -0.9], [0.4, 0.5]]) { const p = kePapan(d, s), k = dariPapan(p.x, p.y); assert.ok(Math.abs(k.depth - d) < 1e-9 && Math.abs(k.side - s) < 1e-9); }
  for (const [n, f] of Object.entries(FORMASI)) for (const [r, d, s] of f) assert.equal(peranDi(d, s), r, `${n} ${r} ${d} ${s}`);
  assert.equal(cocok('PY', 'BT'), 0); assert.equal(cocok('GS', 'GL'), 1);
  const g = createGame(0, { tim: [0, 1] }), R = (serang, tahan) => ringkasTaktik(data(g), { serang, tahan }); for (const s in SERANG) for (const t in TAHAN) for (const v of Object.values(R(s, t).nilai)) assert.ok(v >= 5 && v <= 99);
  assert.ok(R('langsung', 'seimbang').nilai.serang > R('sabar', 'seimbang').nilai.serang); assert.ok(R('seimbang', 'agresif').nilai.tenaga < R('seimbang', 'rendah').nilai.tenaga);
  const lebar = R('seimbang', 'seimbang').nilai.lebar; for (const p of lini(g)) geserPemain(g, 0, p.num, p.depth, p.side * 0.4); assert.ok(R('seimbang', 'seimbang').nilai.lebar < lebar);
});
