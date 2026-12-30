import test from 'node:test'; import assert from 'node:assert/strict'; import { aksiKlik, bacaSetelan, bidikan, ditunjuk, kemudi, temanDitunjuk } from './tetikus.js'; import { createInput, PENUH } from './input.js'; import { createGame } from './game.js';
test('mouse: berlari ke penunjuk, sprint kalau jauh, berhenti kalau sampai', () => {
  const me = { x: 0, z: 0 }; let k = kemudi(me, { x: 20, z: 0 }); assert.deepEqual([k.x, k.z, k.cepat], [1, 0, true]); k = kemudi(me, { x: 0, z: 4 }); assert.deepEqual([k.x, k.z, k.cepat], [0, 1, false]);
  assert.equal(kemudi(me, { x: 1, z: 0 }).jalan, false); assert.equal(kemudi(me, { x: 1, z: 0 }, { jalan: true }).jalan, true);
});
test('mouse: arti klik mengikuti keadaan, dan tembakan dibidik ke titik di garis gawang', () => {
  const g = createGame(); g.restart = null; g.owner = null; const me = g.players[9], foe = g.players[20]; g.players.forEach((p, i) => Object.assign(p, { x: -40 + i, z: 30 })); Object.assign(me, { x: 0, z: 0 }); Object.assign(foe, { x: 1.5, z: 0 }); Object.assign(g.ball, { x: 30, z: 0 });
  assert.equal(aksiKlik(g, me, 0, false, { x: 1.5, z: 0 }), 'KeyX'); assert.equal(aksiKlik(g, me, 2, false, { x: 1.5, z: 0 }), 'KeyR'); assert.equal(aksiKlik(g, me, 2, false, { x: 9, z: 9 }), 'KeyZ');
  g.owner = me; assert.deepEqual([[0, false], [2, false], [1, false], [0, true], [2, true]].map(([b, a]) => aksiKlik(g, me, b, a, null)), ['KeyC', 'KeyV', 'KeyB', 'KeyB', 'KeyF']);
  assert.ok(Math.abs(bidikan({ team: 0, x: 40, z: 5 }, { x: 52.5, z: 0 }, true)[1]) < 0.01); assert.equal(bidikan({ team: 0, x: 40, z: 0 }, { x: 45, z: 20 }, true)[1], 1);
});
test('mouse sambil Command: tenaga tidak dilepas sendiri di Mac', () => {
  const k = createInput(true); k.down('', 'Meta', false, 0); k.down('KeyV', 'KeyV', false, 10, true); assert.equal(k.read(10 + PENUH * 0.8).kick, undefined); k.up('KeyV', 'KeyV', 10 + PENUH * 0.8); const v = k.read(900).kick; assert.ok(v > 0.7 && v < 0.9, `${v}`);
});
test('mouse: setelan lama tetap terbaca, yang rusak kembali ke bawaan', () => {
  assert.equal(bacaSetelan('0').boleh, false); assert.deepEqual(bacaSetelan('1'), bacaSetelan(null)); assert.deepEqual(bacaSetelan('{rusak'), bacaSetelan(null)); const s = bacaSetelan('{"peka":99,"tukar":true,"magnet":false}'); assert.deepEqual([s.peka, s.tukar, s.magnet, s.boleh], [1.6, true, false, true]);
});
test('mouse: melambat di dekat penunjuk, teman dan lawan dikenali dari kaki maupun badannya', () => {
  const me = { x: 0, z: 0 }; assert.ok(kemudi(me, { x: 1.5, z: 0 }).kadar < 0.6); assert.equal(kemudi(me, { x: 8, z: 0 }).kadar, 1); assert.equal(kemudi(me, { x: 7, z: 0 }, {}, 1.6).cepat, true); assert.equal(kemudi(me, { x: 7, z: 0 }, {}, 0.7).cepat, false);
  const g = createGame(), aku = g.players[9]; g.players.forEach((p, i) => Object.assign(p, { x: -40 + i, z: 30 })); Object.assign(aku, me); Object.assign(g.players[7], { x: 12, z: 0 }); Object.assign(g.players[20], { x: 2, z: 0 });
  assert.equal(temanDitunjuk(g, aku, { x: 12, z: -9, badan: { x: 12.4, z: 0.5 } }), g.players[7]); assert.equal(temanDitunjuk(g, aku, { x: 12, z: -9 }), undefined); assert.equal(ditunjuk(g, aku, { x: 2, z: -3, badan: { x: 2, z: 0.4 } }), g.players[20]);
});
