import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, preview, HALF_X, HALF_Z, BALL_R, GOAL_HALF, GOAL_H, SIX_X, SPOT, BOX_X, BOX_Z, TUNE, FORMASI, BANTING, SAMBAR, UPPER, LARI, GOCEK, pakaiFormasi, gantiPemain, JURUS, TERBANG, attackDir, arahkan, gain, teknik, TERIMA, SELEBRASI } from './game.js';
import { KAMPUNG, STATUS, DRIBEL, regu, pemain } from './tim.js';
import { jarum, KEDUA, SEMPIT, PAMUNGKAS, SERANGAN, mulaiPamungkas } from './pamungkas.js';
import { solve, fly } from './bola.js';

const DT = 1 / 60, idle = { x: 0, z: 0 };
const half = () => 0.5, calm = () => 0.99; // 0,5: tendangan tanpa sebaran; 0,99: pemain komputer tidak pernah menekel, memukul, atau mencungkil
const speed = (p) => Math.hypot(p.vx, p.vz), gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const wait = (g, seconds, input = idle, random = calm) => { for (let i = 0; i < seconds * 60; i++) step(g, input, DT, random); };
const until = (g, done, seconds, input = idle, random = calm) => { for (let i = 0; i < seconds * 60; i++) { if (done()) return true; step(g, input, DT, random); } return done(); };

// Bola hidup, semua orang kecuali yang disebut berbaring jauh di pinggir (lawan di dekat garis gawangnya, jadi tidak ada yang offside). keep: { nomor pemain: letak }.
const NOL = new Proxy({}, { get: () => 0 }), RATA = { ...DRIBEL.lengkap, tubuh: 1, rapat: 1 }; // semua orang berstatus 70: yang diuji aturannya, bukan pemainnya
function scene(keep, ball) {
  const g = createGame();
  g.restart = null;
  g.players.forEach((p, i) => Object.assign(p, { s: NOL, dribel: RATA, laju: 'rata', x: i < 11 ? -48 + i : 62 - i, z: 33, vx: 0, vz: 0, move: 'down', moveT: 0, moveEnd: 999 }));
  for (const i in keep) Object.assign(g.players[i], { z: 0, move: '', ...keep[i] });
  g.me = 9;
  Object.assign(g.ball, { x: 0, y: BALL_R, z: 0, vx: 0, vy: 0, vz: 0 }, ball);
  g.touch = g.players[9];
  return g;
}
const own = (g, i) => { g.owner = g.touch = g.players[i]; g.att = g.owner.team; g.owner.held = 1; };

test('22 pemain: nomor, peran, kiper di 0 dan 11, tiap tim di paruhnya sendiri saat kickoff', () => {
  const g = createGame();
  assert.equal(g.players.length, 22);
  g.players.forEach((p, i) => { assert.equal(p.team, i < 11 ? 0 : 1); assert.equal(p.keeper, i % 11 === 0); assert.ok(p.team ? p.x > 0 : p.x < 0); });
  for (const t of [0, 11]) assert.deepEqual(g.players.slice(t, t + 11).map((p) => p.num).sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  assert.equal(g.restart.type, 'kickoff');
  assert.ok(!g.players[g.me].keeper);
});

test('bidikan ke kedua sudut masuk dari berbagai posisi, lalu selebrasi dan kickoff untuk yang kebobolan', () => {
  for (const x of [28, 36, 44]) for (const z of [-9, 0, 9]) for (const dz of [-1, 0, 1]) {
    const g = scene({ 9: { x, z, dx: 1, dz: 0 } }, { x: x + 0.6, z });
    own(g, 9);
    step(g, { x: 1, z: dz, kick: true }, DT, half);
    assert.ok(until(g, () => g.goal, 2, idle, half), `dari x=${x} z=${z} arah=${dz}`);
    assert.deepEqual([g.score, g.goal.team, g.goal.by], [[1, 0], 0, 9]);
    if (dz) assert.equal(Math.sign(g.ball.z), dz);
  }
  const g = scene({ 9: { x: 40, dx: 1 }, 8: { x: 30 }, 20: { x: 30, z: 6 } }, { x: 40.6 });
  own(g, 9);
  step(g, { x: 1, z: 0, kick: true }, DT, half);
  until(g, () => g.goal, 2); wait(g, 3);
  assert.ok(SELEBRASI.includes(g.players[9].action)); assert.equal(g.players[20].action, 'dejected');
  assert.ok(gap(g.players[8], g.players[9]) < 3, 'teman datang memeluk');
  wait(g, 2.4);
  assert.equal(g.goal, null); assert.deepEqual([g.restart.type, g.restart.team], ['kickoff', 1]); assert.deepEqual(g.score, [1, 0]);
});

test('tiang dan mistar memantulkan bola; di luar mulut gawang bukan gol', () => {
  for (const at of [{ z: GOAL_HALF + 0.06, y: 1 }, { z: -GOAL_HALF - 0.06, y: 1 }, { z: 0, y: GOAL_H + 0.06, vy: 0.6 }]) {
    const g = scene({}, { x: 49, vx: 28, ...at });
    assert.ok(until(g, () => g.ball.vx < 0, 0.3), JSON.stringify(at));
    assert.ok(g.ball.x < HALF_X + BALL_R); assert.deepEqual(g.score, [0, 0]);
  }
  for (const at of [{ z: 5 }, { y: 4, vy: 1 }]) { const g = scene({ 11: { x: 50, z: 20 } }, { x: 49, vx: 28, ...at }); wait(g, 0.4); assert.deepEqual(g.score, [0, 0]); assert.ok(g.restart); }
});

test('lari biasa 5,2 m/s; sprint lebih kencang, belok lebih lebar, dan tenaganya habis lalu pulih', () => {
  const g = scene({ 9: { x: -40, dx: 1 } }, { x: 40, z: 30 }), me = g.players[9];
  me.energy = 1;
  wait(g, 2, { x: 1, z: 0 });
  assert.ok(Math.abs(speed(me) - TUNE.run) < 0.05); assert.equal(me.sprint, false);
  const circle = (sprint) => { let w = 0; for (let i = 0; i < 60; i++) { const a = Math.atan2(me.dz, me.dx); me.x = -20; me.z = 0; step(g, { x: Math.cos(a + 1.5), z: Math.sin(a + 1.5), sprint }, DT, calm); if (i > 30) w = Math.max(w, speed(me) / Math.abs(me.spin)); } return w; };
  assert.ok(circle(true) > circle(false) * 1.15, 'belok sprint lebih lebar');
  me.energy = 1; me.x = -40; me.z = 0;
  let v = speed(me), out = 0;
  for (let i = 0; i < 720; i++) { me.x = -20; step(g, { x: 1, z: 0, sprint: true }, DT, calm); assert.ok(speed(me) - v < 0.4, 'laju naik bertahap'); v = speed(me); if (i === 180) assert.ok(v > 7.7 && me.sprint); if (!out && me.tired) out = i / 60; }
  assert.ok(out > 8.5 && out < 10.5, `habis setelah ${out} detik`);
  wait(g, 1, { x: 1, z: 0 }); assert.ok(speed(me) < 5.4);
  const low = me.energy; wait(g, 3); assert.ok(me.energy > low + 0.15);
});

test('lari halus: laju dan arah berubah bertahap, kaki tidak hanyut ke samping', () => {
  const g = scene({ 9: { x: 0 } }, { x: 40, z: 30 }), you = g.players[9];
  let v = 0, a = 0, spin = 0, drift = 0, n = 0;
  for (const [x, z] of [[1, 0], [1, 1], [0, 1], [-1, 0], [-1, -1], [1, 0], [0, 0]]) for (let i = 0; i < 45; i++) {
    you.x = you.z = 0;
    step(g, { x, z }, DT, calm);
    const now = Math.atan2(you.dz, you.dx), rate = Math.atan2(Math.sin(now - a), Math.cos(now - a)) / DT;
    assert.ok(Math.abs(speed(you) - v) < 0.9, `laju melompat ${(speed(you) - v).toFixed(2)}`);
    if (n) assert.ok(Math.abs(rate - spin) < TUNE.turnRate * 14 * DT + 0.01, `putaran menyentak ${(rate - spin).toFixed(1)}`);
    drift = Math.max(drift, i > 20 ? Math.abs(you.vz * you.dx - you.vx * you.dz) : 0);
    v = speed(you); a = now; spin = rate; n++;
  }
  assert.ok(drift < 0.6, `hanyut ${drift.toFixed(2)} m/s`);
});

test('operan memilih teman di arah tombol, sampai, dan kendali berpindah ke penerima', () => {
  for (const [dir, to] of [[[1, 0], 7], [[0, 1], 8], [[0, -1], 6], [[-1, 0], 5]]) {
    const at = { 7: { x: 16 }, 8: { x: 0, z: 14 }, 6: { x: 0, z: -14 }, 5: { x: -35 } }, g = scene({ 9: { x: 0, dx: 1 }, ...at }, { x: 0.6 });
    own(g, 9);
    step(g, { x: dir[0], z: dir[1], pass: true }, DT, half);
    assert.equal(g.players[9].action, to === 5 ? 'umpan' : 'pass');
    wait(g, 0.2);
    assert.equal(g.me, to); assert.ok(g.events.some((e) => e.type === 'pass' && e.by === g.players[9] && e.on === g.players[to]));
    assert.ok(until(g, () => g.owner, 4)); assert.equal(g.owner, g.players[to]);
  }
});

test('tenaga operan memilih jaraknya: sebentar ke yang dekat, lama ke yang jauh', () => {
  for (const type of ['pass', 'lob']) for (const [power, to] of [[0.1, 7], [0.75, 8]]) {
    const g = scene({ 9: { x: -10, dx: 1 }, 7: { x: 4, z: 1 }, 8: { x: type === 'lob' ? 36 : 23, z: -1 } }, { x: -9.4 });
    own(g, 9);
    step(g, { x: 1, z: 0, [type]: power }, DT, half); wait(g, 0.2, idle, half);
    assert.equal(g.me, to, `${type} ${power}`);
    let top = 0; assert.ok(until(g, () => { top = Math.max(top, g.ball.y); return g.owner; }, 5)); assert.equal(g.owner, g.players[to]);
    assert.ok(type === 'lob' ? top > 2 : top < 0.5, `${type} setinggi ${top.toFixed(1)}`);
  }
});

test('tanpa tekanan paling sedikit 80% operan jatuh tepat di penerima', () => {
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const type of ['pass', 'lob']) {
    let ok = 0; const n = 400;
    for (let i = 0; i < n; i++) {
      const d = 9 + 24 * rnd(), a = (rnd() - 0.5) * 1.2, g = scene({ 9: { x: -10, dx: 1 }, 7: { x: -10 + d * Math.cos(a), z: d * Math.sin(a) } }, { x: -9.4 }), to = g.players[7], at = { x: to.x, z: to.z };
      own(g, 9); step(g, { x: 1, z: a, [type]: true }, DT, rnd);
      for (let near = 9, k = 0; k < 300; k++) { Object.assign(to, at, { vx: 0, vz: 0, cooldown: 9, think: 9, tx: at.x, tz: at.z, still: true }); step(g, idle, DT, rnd); if (g.pass) near = Math.min(near, gap(g.ball, at)); if (g.ball.x > at.x + 1 || k === 299) { ok += near < 0.6; break; } }
    }
    assert.ok(ok / n > 0.8 && ok / n < 0.97, `${type} tepat ${ok / n}`);
  }
});

test('umpan lambung ke ruang kosong jatuh sejauh tenaganya, dan melewati lawan di jalurnya', () => {
  const g = scene({ 9: { x: -20, dx: 1 }, 7: { x: -5, z: 25 }, 20: { x: -10 } }, { x: -19.4 });
  own(g, 9); step(g, { x: 1, z: 0, lob: 0.5 }, DT, half);
  assert.ok(until(g, () => !g.owner, 1, idle, half));
  assert.ok(until(g, () => g.ball.y <= BALL_R + 0.01, 4, idle, half)); assert.ok(Math.abs(g.ball.x + 19.4 - 35) < 3, `jatuh di x=${g.ball.x.toFixed(1)}`);
});

test('plesing melengkung ke sudut, drive tetap rendah, tenaga berlebih melambung di atas mistar', () => {
  const tembak = (type, power, z = 1, from = 32) => {
    const g = scene({ 9: { x: from, z: 0, dx: 1, dz: 0 } }, { x: from + 0.6, z: 0 }); let top = 0, out = 0;
    own(g, 9); step(g, { x: 1, z, [type]: power }, DT, half);
    until(g, () => { top = Math.max(top, g.ball.y); out = Math.max(out, g.ball.z - (g.ball.x - from) / (HALF_X - from) * 3); return g.goal || g.restart; }, 3, idle, half);
    return { g, top, out };
  };
  for (const power of [true, 0.3, 0.5, 0.75]) for (const type of ['kick', 'curl', 'drive']) for (const z of [-1, 1]) assert.ok(tembak(type, power, z).g.goal, `${type} ${power} ${z}`);
  assert.ok(tembak('curl', 0.5).out > 0.5, `lengkung ${tembak('curl', 0.5).out}`); assert.ok(tembak('kick', 0.5).out < 0.4);
  assert.ok(tembak('drive', 1).top < 1.2); assert.ok(tembak('drive', 1).g.goal);
  assert.ok(!tembak('kick', 1).g.goal, 'tenaga penuh melambung');
});

test('operan menghindari jalur yang tertutup lawan', () => {
  const g = scene({ 9: { x: 0, dx: 1 }, 7: { x: 15, z: 4 }, 8: { x: 15, z: -6 }, 20: { x: 8, z: 2.2 }, 18: { x: 12, z: 3.5 } }, { x: 0.6 });
  own(g, 9);
  step(g, { x: 1, z: 0, pass: true }, DT, half); wait(g, 0.2);
  assert.equal(g.me, 8);
});

test('tanpa bola, tombol oper memindahkan kendali ke yang paling dekat bola; tidak berkedip', () => {
  const g = scene({ 9: { x: 30 }, 5: { x: 2 }, 6: { x: 8 }, 20: { x: 0 } }, { x: 0.6 });
  own(g, 20); g.players[20].safe = 9;
  g.meT = -9; wait(g, 0.2);
  assert.equal(g.me, 9);
  step(g, { ...idle, ganti: true }, DT, calm);
  assert.equal(g.me, 5);
  step(g, { ...idle, pass: true }, DT, calm); assert.equal(g.me, 5, 'melepas tombol yang sama tidak berganti lagi');
  const seen = [];
  for (let i = 0; i < 60; i++) { step(g, idle, DT, calm); if (seen.at(-1) !== g.me) seen.push(g.me); }
  assert.deepEqual(seen, [5]);
});

test('kiper menahan tembakan lurus, menjatuhkan diri ke tembakan sudut, lalu membagikan bola', () => {
  let g = scene({ 11: { x: 51 } }, { x: 38, vx: 22 });
  wait(g, 1.2, idle, half);
  assert.deepEqual(g.score, [0, 0]); assert.ok(g.events.some((e) => e.type === 'save' && e.by === g.players[11]));
  g = scene({ 11: { x: 51 } }, { x: 38, vx: 25, vz: 5.2, y: 0.4, vy: 2 });
  g.since = 0;
  assert.ok(until(g, () => g.players[11].dive, 1, idle, half)); assert.match(g.players[11].action, /^(dive|terbang)L$/); assert.ok(until(g, () => g.players[11].action.startsWith('bangun'), 2, idle, half)); assert.ok(until(g, () => !g.players[11].dive, 2, idle, half)); assert.ok(g.players[11].z > 0.5, 'pinggulnya ikut berpindah');
  g = scene({ 11: { x: 50 }, 13: { x: 30, z: 8 } });
  own(g, 11); g.players[11].hold = true;
  assert.ok(until(g, () => g.owner === g.players[13], 6, idle, half));
  assert.match(g.players[11].action, /gulir|lempar/);
});

test('lemparan ke dalam, sepak pojok, tendangan gawang: tim dan titik yang benar, lawan memberi jarak, bola dimainkan lagi', () => {
  for (const [ball, last, type, team, x, z] of [
    [{ x: 10, z: 33, vz: 9 }, 9, 'throw', 1, 10, HALF_Z], [{ x: 10, z: -33, vz: -9 }, 20, 'throw', 0, 10, -HALF_Z],
    [{ x: 50, z: 12, vx: 12 }, 13, 'corner', 0, HALF_X, HALF_Z], [{ x: 50, z: 12, vx: 12 }, 9, 'goalkick', 1, HALF_X - SIX_X, 4], [{ x: -50, z: -12, vx: -12 }, 20, 'goalkick', 0, SIX_X - HALF_X, -4],
  ]) {
    const g = createGame();
    g.restart = null; g.me = 9; wait(g, 0.1);
    Object.assign(g.ball, { y: BALL_R, vx: 0, vy: 0, vz: 0 }, ball); g.owner = null; g.touch = g.players[last]; g.touch.cooldown = 1;
    assert.ok(until(g, () => g.restart, 1), type);
    const r = g.restart, by = g.players[r.by];
    assert.deepEqual([r.type, r.team, by.team], [type, team, team]); assert.ok(Math.abs(r.x - x) < 1 && Math.abs(r.z - z) < 1);
    assert.ok(g.events.some((e) => e.type === 'out' && e.restart === type));
    if (team === 0 && type !== 'goalkick') assert.equal(g.me, r.by); else assert.ok(!g.players[g.me].keeper);
    assert.ok(until(g, () => r.ready > 0.3, 9), `${type} siap`);
    if (type === 'throw') { assert.ok(g.ball.y > 1.5, 'bola di atas kepala'); assert.equal(g.owner, by); }
    const room = Math.min(...g.players.filter((p, i) => p.team !== team && i !== g.me).map((p) => gap(p, r)));
    assert.ok(room > (type === 'throw' ? 2 : 6), `${type}: lawan ${room.toFixed(1)} m`);
    assert.ok(until(g, () => !g.restart, 6), `${type} diambil`);
    if (type === 'throw') assert.equal(by.action, 'throw');
  }
});

test('bola mati milik Anda diambil dengan tombol ke arah yang ditekan', () => {
  const g = createGame();
  wait(g, 1);
  assert.equal(g.restart.type, 'kickoff');
  step(g, { x: -1, z: 0, pass: true }, DT, half); wait(g, 0.2, idle, half);
  assert.equal(g.restart, null); assert.notEqual(g.me, 9); assert.ok(g.events.some((e) => e.type === 'whistle'));
});

// Anda di x=0 menghadap kanan, lawan (20) di posisi yang diminta, bola jauh di pinggir.
function duel(foeAt, ball = { x: -30, z: -30 }) {
  const g = scene({ 9: { x: 0, dx: 1, dz: 0 }, 20: { x: 0, dx: -1, dz: 0, cooldown: 99, ...foeAt } }, ball);
  return { g, you: g.players[9], foe: g.players[20] };
}

test('tekel: bola lepas, lawan jatuh, lalu keduanya bangkit', () => {
  const { g, you, foe } = duel({ x: 2.6 }, { x: 1.9 });
  foe.cooldown = 0; own(g, 20);
  step(g, { ...idle, tackle: true }, DT, calm);
  assert.equal(you.move, 'tackle');
  for (let i = 0; i < 30; i++) { step(g, idle, DT, calm); assert.notEqual(g.owner, you, 'tidak menguasai bola sambil meluncur'); }
  assert.equal(foe.move, 'down'); assert.equal(g.owner, null); assert.ok(g.ball.x > 1.9, 'bola terdorong ke depan');
  assert.ok(g.events.some((e) => e.type === 'trip' && e.by === you && e.on === foe));
  wait(g, TUNE.downTackle + 0.2);
  assert.equal(you.move, ''); assert.equal(foe.move, '');
});

test('tekel meleset: terlambat bangkit dan tidak bisa langsung menekel lagi, juga lewat ganti pemain', () => {
  const { g, you, foe } = duel({ z: 12 });
  g.meT = -9;
  step(g, { ...idle, tackle: true }, DT, calm);
  wait(g, TUNE.tackleTime, { x: -1, z: 0 });
  assert.ok(you.x > 2.5 && you.x < 4, `meluncur ${you.x} m`); assert.equal(you.dx, 1, 'arah tidak bisa dibelokkan'); assert.equal(foe.move, '');
  wait(g, TUNE.tackleRise + 0.05);
  assert.equal(you.move, '');
  step(g, { ...idle, tackle: true }, DT, calm);
  assert.equal(you.move, '', 'masih jeda');
  Object.assign(g.players[5], { x: 5, z: 5, move: '' });
  step(g, { ...idle, ganti: true }, DT, calm);
  assert.equal(g.me, 5); assert.ok(g.players[5].wait > 0.5);
});

test('lawan yang membaca tekel melompatinya dan tetap membawa bola', () => {
  const { g, foe } = duel({ x: 2.6 }, { x: 1.9 });
  foe.cooldown = 0; own(g, 20);
  let first = true;
  step(g, { ...idle, tackle: true }, DT, () => { const r = first ? 0.01 : 0.99; first = false; return r; }); // angka acak pertama: lawan membaca tekel ini
  wait(g, 0.4);
  assert.equal(foe.action, 'hop'); assert.equal(foe.move, ''); assert.equal(g.owner, foe);
});

const hits = (g) => g.events.filter((e) => e.type === 'hit').map((e) => e.kuat);
// Lawan dipaku di depan Anda selama ia masih berdiri.
const pin = (g, foe, at, seconds, input = () => idle, random = half) => { for (let i = 0; i < seconds * 60; i++) { if (!foe.move) Object.assign(foe, at, { vx: 0, vz: 0 }); step(g, input(i), DT, random); } };

test('pukulan kena hanya di depan dan dalam jangkauan', () => {
  for (const [at, kena] of [[{ x: 1.1, z: 0 }, 1], [{ x: -1.3, z: 0 }, 0], [{ x: 3.4, z: 0 }, 0]]) {
    const { g, foe } = duel(at);
    step(g, { ...idle, punch: true }, DT, half); pin(g, foe, at, 0.3);
    assert.equal(hits(g).length, kena, `lawan di x=${at.x}`); assert.equal(foe.move, '');
  }
});

test('satu jab hanya membuat meringis; pukulan beruntun menyambung, makin sakit, sampai roboh', () => {
  const { g, you, foe } = duel({ x: 1.1 }), jurus = [];
  pin(g, foe, { x: 1.1, z: 0 }, 3.3, (i) => ({ ...idle, punch: i % 12 === 0 }), calm);
  g.events.forEach((e) => { if (e.type === 'punch') jurus.push(e.jurus); });
  assert.deepEqual(jurus.slice(0, 3), ['jab', 'punch', 'hook']); assert.ok(UPPER.includes(jurus[3]), jurus[3]);
  const kuat = hits(g); assert.equal(kuat[0], 'ringan'); assert.equal(kuat.at(-1), 'jatuh'); assert.equal(foe.move, 'down'); assert.ok(foe.sakit > 0.4, `sakit ${foe.sakit}`);
  const parah = foe.sakit; wait(g, 5); assert.equal(foe.move, ''); assert.ok(foe.sakit < parah && foe.sakit > 0.2, 'pulih perlahan'); assert.equal(you.move, '');
});

test('makin sakit korban, makin mudah roboh; sambil berlari pukulannya lebih kuat', () => {
  const satu = (sakit, vx) => { const { g, you, foe } = duel({ x: 1.6 }); foe.sakit = sakit; you.vx = vx; step(g, { x: vx ? 1 : 0, z: 0, punch: true }, DT, half); pin(g, foe, { x: vx ? 2.2 : 1.2, z: 0 }, 0.35, () => ({ x: vx ? 1 : 0, z: 0 })); return hits(g)[0]; };
  assert.equal(satu(0, 0), 'ringan'); assert.equal(satu(1, 0), 'berat'); assert.equal(satu(0, 7), 'jatuh');
});

test('korban pukulan berat melepas bola; ia dan temannya waspada dan kadang menangkis', () => {
  const { g, you, foe } = duel({ x: 1.2 }, { x: 0.7 }), mate = g.players[18];
  foe.cooldown = 0; own(g, 20); you.cooldown = 9; foe.sakit = 0.9; Object.assign(mate, { x: 9, z: 5, move: '' });
  step(g, { ...idle, punch: true }, DT, half); wait(g, 0.2, idle, half);
  assert.notEqual(g.owner, foe); assert.ok(mate.guard > 0 && foe.guard > 0);
  Object.assign(foe, { x: you.x + 1, z: you.z, vx: 0, vz: 0, move: '', dx: -1, dz: 0, balas: null, think: 9 }); Object.assign(you, { move: '', wait: 0, dx: 1, dz: 0 }); g.me = 9;
  step(g, { ...idle, punch: true }, DT, () => 0.1); pin(g, foe, { x: you.x + 1, z: you.z }, 0.2, () => idle, () => 0.1);
  assert.ok(g.events.some((e) => e.type === 'block' && e.by === foe));
});

test('tendangan terbang merobohkan lawan di depan; yang meleset tertinggal; tidak bisa sambil membawa bola', () => {
  let { g, you, foe } = duel({ x: 3 });
  step(g, { ...idle, fly: true }, DT, half); assert.equal(you.move, 'fly'); wait(g, 0.6, idle, half);
  assert.equal(foe.move, 'down'); assert.equal(foe.action, JURUS[you.jurus].jatuh[0]); assert.ok(foe.x > 3.5, 'terpental'); assert.equal(hits(g)[0], 'jatuh');
  ({ g, you, foe } = duel({ z: 12 }));
  step(g, { ...idle, fly: true }, DT, half); wait(g, 0.7, idle, half); assert.ok(you.x > 3 && you.x < 5.5, `melayang ${you.x}`); assert.equal(you.move, 'fly');
  assert.ok(until(g, () => !you.move, 1.5)); step(g, { ...idle, fly: true }, DT, half); assert.equal(you.move, '', 'masih jeda'); wait(g, 0.32, idle, half); step(g, { ...idle, fly: true }, DT, half); assert.equal(you.move, 'fly', 'jedanya 0,30 detik');
  ({ g, you } = duel({ x: 3 })); own(g, 9); step(g, { ...idle, fly: true }, DT, half); assert.equal(you.move, '');
});

test('tujuh tendangan terbang muncul acak tanpa berulang, dan tiap jenis menyentuh serta merobohkan lawan', () => {
  for (const n of TERBANG) { const j = JURUS[n]; assert.ok(j.hit < j.last && j.last < j.turun && j.turun < j.time, n); }
  let s = 5; const acak = () => { s = (s * 48271) % 2147483647; return s / 2147483647; }, muncul = {}; let lalu = null;
  for (let i = 0; i < 280; i++) {
    const { g, you, foe } = duel({ x: 1.9 + (i % 6) * 0.45 }); you.terbang = lalu; step(g, { ...idle, fly: true }, DT, acak); if (you.move !== 'fly') continue; // yang menempel ditendang biasa
    assert.notEqual(you.jurus, lalu); lalu = you.jurus; const m = (muncul[lalu] ??= { n: 0, kena: 0 }); m.n++;
    for (let k = 0; k < 60 && !you.struck; k++) step(g, idle, DT, acak); if (!you.struck) continue;
    assert.ok(Math.hypot(foe.x - you.x, foe.z - you.z) < JURUS[lalu].reach + 0.3, `${lalu} belum sampai`); if (foe.move === 'down') m.kena++;
  }
  assert.deepEqual(Object.keys(muncul).sort(), [...TERBANG].sort()); for (const [n, m] of Object.entries(muncul)) assert.ok(m.n > 20 && m.kena / m.n > 0.85, `${n} ${JSON.stringify(m)}`);
});
test('lawan yang ambruk bisa diinjak dan dipukuli, menambah sakit dan lama tergeletak, tetapi ada batasnya', () => {
  for (const [tombol, jurus] of [['fly', 'stomp'], ['punch', 'gpunch']]) {
    const { g, you, foe } = duel({ x: 1 }); Object.assign(foe, { move: 'down', moveT: 0.8, moveEnd: 2 });
    let bangun = 0;
    for (let i = 0; i < 1200; i++) { step(g, { ...idle, [tombol]: i % 20 === 0 && !you.move && !bangun && foe.move === 'down' }, DT, half); if (!bangun && foe.move !== 'down') bangun = i / 60; }
    const n = g.events.filter((e) => e.type === 'stomp' && e.jurus === jurus).length;
    assert.equal(n, TUNE.stompMax, `${jurus} ${n} kali`); assert.ok(bangun > 3 && bangun < 9, `bangun setelah ${bangun} detik`);
  }
});

test('sesudah menjatuhkan lawan kendali tetap pada Anda untuk menginjaknya, lalu pindah ke teman pembawa bola', () => {
  const g = scene({ 9: { x: 0, dx: 1, dz: 0 }, 7: { x: -20, z: 20, dx: 1, dz: 0 }, 20: { x: 2.6, dx: -1, dz: 0, cooldown: 99 } }, { x: -19.4, z: 20 }), you = g.players[9];
  step(g, { ...idle, fly: true }, DT, half); g.owner = g.touch = g.players[7]; g.att = 0; // teman mendapat bola saat Anda masih melayang
  assert.ok(until(g, () => !you.move, 2, idle, half)); assert.equal(g.players[20].move, 'down'); assert.equal(g.players[g.me], you);
  wait(g, 0.35, idle, half); step(g, { ...idle, fly: true }, DT, half);
  assert.ok(until(g, () => g.events.some((e) => e.type === 'stomp' && e.by === you), 2, idle, half), 'injakan sampai');
  assert.ok(until(g, () => g.players[g.me] !== you, 3.5, idle, half), 'kendali kembali ke bola');
});

test('kiper menangkis pukulan dan tidak pernah tergeletak', () => {
  for (const tombol of ['punch', 'fly']) {
    const g = scene({ 9: { x: 48.9, dx: 1, dz: 0 }, 11: { x: 50, dx: -1 } }, { x: 20, z: -20 });
    step(g, { ...idle, [tombol]: true }, DT, calm); wait(g, 0.4);
    assert.equal(g.players[11].move, ''); assert.ok(g.events.some((e) => e.type === 'block' && e.by === g.players[11]));
  }
});

// ---- mesin bola ----
test('lintasan yang dipecahkan jatuh tepat di titik bidik, dengan hambatan udara, lengkungan, dan putaran', () => {
  for (const d of [8, 25, 50]) for (const curl of [0, 0.4, -0.3]) for (const spin of [0, 0.1, -0.09]) {
    const t = 0.7 + d / 28, b = { x: 0, y: BALL_R, z: 0, ...solve({ x: 0, y: BALL_R, z: 0 }, { x: d, y: 0.5, z: 3 }, t, { curl, spin }) };
    for (let i = 0; i < Math.round(t * 240); i++) fly(b, t / Math.round(t * 240));
    assert.ok(Math.hypot(b.x - d, b.y - 0.5, b.z - 3) < 0.12, `d=${d} curl=${curl} spin=${spin}: ${[b.x, b.y, b.z].map((v) => v.toFixed(2))}`);
  }
});

test('putaran balik mematikan bola lambung saat memantul, putaran depan membuatnya melesat', () => {
  const sisa = (spin) => { const b = { x: 0, y: 3, z: 0, vx: 15, vy: 0, vz: 0, curl: 0, spin }; while (b.vy <= 0) fly(b, DT); return b.vx; };
  assert.ok(sisa(0.1) < sisa(0) * 0.8 && sisa(-0.09) > sisa(0) * 1.1);
});

test('sentuhan pertama: umpan pelan saat bebas hampir selalu lengket, bola kencang saat ditempel sering lepas', () => {
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const lepas = (vx, foe) => { let n = 0; for (let i = 0; i < 200; i++) { const g = scene({ 9: { x: 0, dx: -1 }, ...(foe && { 20: { x: 1, dx: -1, cooldown: 9 } }) }, { x: -1.2, vx }); g.touch = g.players[8]; g.pass = { to: g.players[9], by: g.players[8], how: '' }; wait(g, 0.2, idle, rnd); n += g.events.some((e) => e.type === 'lepas'); } return n / 200; };
  assert.ok(lepas(9, false) < 0.03, `${lepas(9, false)}`); assert.ok(lepas(20, true) > 0.18, `${lepas(20, true)}`);
});

test('lawan yang menempel tidak merebut umpan tepat di kaki Anda', () => {
  let seed = 3, ok = 0; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 200; i++) { const g = scene({ 9: { x: 0, dx: 1 }, 7: { x: 15 }, 20: { x: 1.1, dx: -1, z: 0.3 } }, { x: 0.6 }); own(g, 9); step(g, { x: 1, z: 0, lob: true }, DT, rnd); wait(g, 0.5, idle, rnd); ok += g.touch === g.players[9]; }
  assert.ok(ok / 200 > 0.65, `${ok / 200}`);
});

test('terobosan jatuh di ruang di depan teman, di antara bek, dan ia sampai lebih dulu', () => {
  const g = scene({ 9: { x: 0, dx: 1 }, 7: { x: 14, z: 3, vx: 3 }, 13: { x: 17, z: -8 }, 14: { x: 17, z: 13 }, 11: { x: 51 } }, { x: 0.6 });
  own(g, 9); step(g, { x: 1, z: 0, through: true }, DT, half); wait(g, 0.2, idle, half);
  assert.ok(until(g, () => g.owner, 5, idle, half)); assert.equal(g.owner, g.players[7]); assert.ok(g.owner.x > 19, `diterima di x=${g.owner.x.toFixed(1)}`);
});

test('penanda sasaran menunjuk penerima yang benar-benar dikirimi bola', () => {
  for (const type of ['pass', 'lob', 'through']) {
    const g = scene({ 9: { x: 0, dx: 1 }, 7: { x: 16, z: 3 }, 8: { x: 10, z: -12 } }, { x: 0.6 }); own(g, 9);
    const at = preview(g, { ...idle, x: 1, hold: { type, power: 0.35 } }); assert.ok(at);
    step(g, { x: 1, z: 0, [type]: 0.35 }, DT, half); wait(g, 0.2, idle, half); assert.equal(g.pass.to, at.to, type);
  }
});

// ---- wasit dan babak ----
test('offside: teman di belakang bek terakhir saat bola ditendang, lawan mendapat tendangan bebas tidak langsung', () => {
  const main = (x) => { const g = scene({ 9: { x: 0, dx: 1 }, 7: { x, z: 0 } }, { x: 0.6 }); for (const i of [12, 13, 14, 15, 16, 17, 18, 19, 20, 21]) g.players[i].x = 20; g.players[11].x = 51; own(g, 9); step(g, { x: 1, z: 0, pass: true }, DT, half); wait(g, 0.2, idle, half); until(g, () => g.owner || g.restart, 4, idle, half); return g; };
  let g = main(24); assert.equal(g.restart?.type, 'freekick'); assert.equal(g.restart.team, 1); assert.ok(g.restart.indirect); assert.ok(g.events.some((e) => e.type === 'offside' && e.by === g.players[7]));
  g = main(18); assert.equal(g.restart, null); assert.equal(g.owner, g.players[7]);
});

// Lawan (20) menekel Anda dari belakang tanpa menyentuh bola.
const dilanggar = (at, mate) => { const g = scene({ 9: { x: at.x, z: at.z || 0, dx: 1 }, 20: { x: at.x - 1.9, z: at.z || 0, dx: 1, move: '' }, ...mate }, { x: at.x + 0.7, z: at.z || 0 }), foe = g.players[20]; own(g, 9); Object.assign(foe, { move: 'tackle', moveT: 0, moveEnd: 1.05, struck: false, action: 'tackle' }); g.ball.x += 0.5; return g; };
test('tekel dari belakang ditiup: tendangan bebas di tempat jatuh, penalti di dalam kotak', () => {
  for (const [x, type] of [[10, 'freekick'], [42, 'penalty']]) {
    const g = dilanggar({ x }); assert.ok(until(g, () => g.restart, 1.5, idle, half), type);
    assert.equal(g.restart.type, type); assert.equal(g.restart.team, 0); assert.ok(g.events.some((e) => e.type === 'foul' && e.by === g.players[20]));
    if (type === 'penalty') assert.deepEqual([g.restart.x, g.restart.z], [HALF_X - SPOT, 0]);
  }
});

test('advantage: teman tetap menguasai bola, permainan diteruskan', () => {
  const g = dilanggar({ x: 10 }, { 7: { x: 12.5, z: 2.6, dz: -1, dx: 0 } });
  wait(g, 3, idle, half); assert.ok(g.events.some((e) => e.type === 'advantage')); assert.ok(!g.events.some((e) => e.type === 'foul'));
});

test('penalti: semua di luar kotak, tombol tendang menembak, sebagian ditepis', () => {
  let seed = 9, gol = 0; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, n = 60;
  for (let i = 0; i < n; i++) {
    const g = dilanggar({ x: 42 }); until(g, () => g.restart, 1.5, idle, half); g.players.forEach((p) => { if (p.move === 'down') p.moveEnd = 0; });
    until(g, () => g.restart.ready > 1.5, 25);
    const dalam = g.players.filter((p, k) => k !== g.restart.by && !p.keeper && p.x > HALF_X - BOX_X + 0.3 && Math.abs(p.z) < BOX_Z); assert.equal(dalam.length, 0);
    step(g, { x: 0, z: i % 2 ? 1 : -1, kick: 0.5 }, DT, rnd); until(g, () => g.goal || (g.owner && !g.restart), 2.5, idle, rnd); gol += !!g.goal;
  }
  assert.ok(gol / n > 0.5 && gol / n < 0.95, `gol ${gol / n}`);
});

test('memukul, menendang, menginjak, dan membanting orang tidak pernah ditiup', () => {
  for (const tombol of ['punch', 'fly', 'slam']) {
    const { g, foe } = duel({ x: tombol === 'fly' ? 3 : 1.1 }, { x: 5, z: 5 });
    pin(g, foe, { x: tombol === 'fly' ? 3 : 1.1, z: 0 }, 4, (i) => ({ ...idle, [tombol]: i % 30 === 0 }));
    assert.ok(foe.sakit > 0.05, tombol); assert.equal(g.restart, null); assert.ok(!g.events.some((e) => ['foul', 'card'].includes(e.type)));
  }
});

// ---- bantingan ----
test('bantingan: hanya yang terjangkau tangan; korban terangkat, jatuh di depan, lalu keduanya bangkit', () => {
  for (const [x, kena] of [[1.3, 1], [1.9, 1], [3.2, 0], [-1.4, 0]]) {
    const { g, you, foe } = duel({ x }); step(g, { ...idle, slam: true }, DT, half); let rapat = 0;
    for (let i = 0; i < 80; i++) { step(g, idle, DT, half); if (foe.move === 'dibanting') rapat = Math.max(rapat, gap(you, foe)); }
    assert.equal(g.events.some((e) => e.type === 'banting'), !!kena, `lawan di x=${x}`);
    if (kena) { assert.ok(rapat < TUNE.slamReach + 0.05, `terpisah ${rapat}`); assert.equal(foe.move, 'down'); assert.ok(foe.x > you.x + 0.5); }
    assert.ok(until(g, () => !you.move, 2, idle, half)); assert.ok(until(g, () => !foe.move, 4, idle, half));
  }
});
test('korban bantingan bisa melepaskan diri: yang meronta dan segar lebih sering lolos', () => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const lolos = (meronta, stamina) => { let n = 0; for (let i = 0; i < 300; i++) { const { g, you, foe } = duel({ x: 1.2 }); you.stamina = stamina; step(g, { ...idle, slam: true }, DT, half); until(g, () => foe.move === 'dibanting', 0.5, idle, half); foe.tahan = meronta; until(g, () => you.move !== 'slam' || you.moveT > BANTING.uji + 0.05, 1, idle, rnd); n += g.events.some((e) => e.type === 'tepis'); } return n / 300; };
  const diam = lolos(0, 1), ronta = lolos(1, 1), lelah = lolos(0, 0.3); assert.ok(diam < 0.25 && ronta > 0.5 && lelah > diam + 0.15, `${diam} ${ronta} ${lelah}`);
});

// ---- menembak dan mengoper ----
test('tombol tembak selalu ke gawang lawan, ke mana pun arah dan jaraknya; umpan tidak pernah', () => {
  for (const x of [-40, -10, 20, 45]) for (const [dx, dz] of [[-1, 0], [0, 1], [1, -1], [0, 0]]) for (const type of ['kick', 'curl', 'drive']) {
    const g = scene({ 9: { x, z: 6, dx: 1, dz: 0 }, 7: { x: x - 8, z: 0 } }, { x: x + 0.6, z: 6 }); own(g, 9);
    step(g, { x: dx, z: dz, [type]: 0.5 }, DT, half); assert.ok(until(g, () => !g.owner, 1, idle, half));
    assert.ok(g.ball.vx > 8, `${type} dari ${x} arah ${dx},${dz}: ${g.ball.vx.toFixed(1)}`);
    const z = g.ball.z + g.ball.vz / g.ball.vx * (HALF_X - g.ball.x); if (x > 20) assert.ok(Math.abs(z) < 6, `mengarah ke z=${z.toFixed(1)}`);
  }
});

// ---- bertahan ----
test('bertahan: menempel tetap di antara bola dan gawang; sodokan merebut bola; adu bahu melepaskannya', () => {
  let g = scene({ 9: { x: -10, z: 8, dx: 1 }, 20: { x: 0, z: 0, dx: -1 } }, { x: -0.6 }); g.players[9].cooldown = 99; own(g, 20); g.players[20].safe = 99;
  wait(g, 2, { ...idle, hold: { type: 'pass', power: 0 } }, calm);
  const me = g.players[9], foe = g.players[20], d = gap(me, foe); assert.ok(me.x < foe.x && d > 0.8 && d < 3.2, `jarak ${d.toFixed(1)}`);
  const coba = (type, acara) => { g = scene({ 9: { x: 0, dx: 1, dz: 0 }, 20: { x: 1.5, dx: -1, dz: 0 } }, { x: 0.9 }); own(g, 20); g.players[9].cooldown = type === 'curl' ? 0 : 9; g.players[20].safe = 0; step(g, { ...idle, [type]: 0.2 }, DT, half); wait(g, 0.4, idle, () => 0.3); return g.events.some((e) => e.type === acara); };
  assert.ok(coba('curl', 'rebut')); assert.ok(coba('drive', 'adubahu')); assert.notEqual(g.owner, g.players[20]);
});

// ---- stamina, formasi, pergantian ----
test('stamina turun lebih cepat saat sprint, pulih sebagian di turun minum, dan yang lelah lebih lambat', () => {
  const habis = (sprint) => { const g = scene({ 9: { x: 0 } }, { x: 40, z: 30 }), me = g.players[9]; for (let i = 0; i < 1200; i++) { me.x = 0; me.energy = 1; step(g, { x: 1, z: 0, sprint }, DT, calm); } return 1 - me.stamina; };
  assert.ok(habis(true) > habis(false) * 2.5 && habis(true) < 0.15);
  const laju = (stamina) => { const g = scene({ 9: { x: -30, dx: 1 } }, { x: 40, z: 30 }), me = g.players[9]; me.stamina = stamina; wait(g, 2, { x: 1, z: 0, sprint: true }); return speed(me); };
  assert.ok(laju(0) < laju(1) * 0.95);
});
test('formasi: semua susunan berisi 10 pemain dan memindahkan perannya; pergantian terjadi saat bola mati, paling banyak tiga', () => {
  for (const [nama, susunan] of Object.entries(FORMASI)) { assert.equal(susunan.length, 10, nama); const g = createGame(); pakaiFormasi(g, 0, nama); assert.deepEqual(g.players.slice(1, 11).map((p) => p.role).sort(), susunan.map((f) => f[0]).sort()); assert.ok(g.players[0].keeper); }
  const g = createGame(); wait(g, 1); const p = g.players[4], lama = p.num;
  p.stamina = 0.2; gantiPemain(g, p, 14); assert.equal(p.num, lama, 'belum sebelum bola mati berikutnya');
  g.restart = null; g.owner = null; Object.assign(g.ball, { x: 10, z: 33, vz: 9 }); g.touch = g.players[20];
  assert.ok(until(g, () => p.num === 14, 15, idle, half)); assert.ok(p.stamina > 0.98); assert.ok(g.events.some((e) => e.type === 'ganti' && e.keluar === lama));
  assert.equal(TUNE.subs, 3); assert.equal(g.jatah[0], 2); assert.ok(until(g, () => !g.restart && !p.move, 15, idle, half)); assert.equal(new Set(g.players.slice(0, 11).map((q) => q.num)).size, 11);
});

// ---- jurus pamungkas ----
const jurus = (jenis, keep = {}, seed = 3) => { const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, g = scene({ 9: { x: 28, z: 2, dx: 1, dz: 0 }, 11: { x: 51 }, ...keep }, { x: 28.6, z: 2 }); own(g, 9); g.ki[0] = 1; g.jurus[0] = jenis; step(g, { ...idle, jurus: jenis }, DT, rnd); return { g, rnd }; };
test('jurus pamungkas butuh meteran penuh; selama ancang-ancang waktu berhenti; bola lalu melesat ke gawang', () => {
  const kosong = scene({ 9: { x: 28, dx: 1 } }, { x: 28.6 }); own(kosong, 9); step(kosong, { ...idle, jurus: 'api' }, DT, half); assert.equal(kosong.pamungkas, null); assert.ok(kosong.events.some((e) => e.type === 'belum'));
  for (const jenis of SERANGAN) {
    const { g, rnd } = jurus(jenis, { 20: { x: 33, z: 8 } }), clock = g.clock, x = g.players[20].x; assert.equal(g.pamungkas.jenis, jenis); assert.ok(Math.abs(g.ki[0] - (PAMUNGKAS[jenis].kedua ? 1 - KEDUA : 0)) < 0.01, 'jurus kedua lebih murah');
    wait(g, PAMUNGKAS[jenis].lepas - 0.1, idle, rnd); assert.equal(g.clock, clock); assert.equal(g.players[20].x, x);
    assert.ok(until(g, () => g.ball.vx > 5, 0.4, idle, rnd), jenis);
    assert.ok(until(g, () => !g.pamungkas, 5, idle, rnd), `${jenis} selesai`);
  }
});
test('bar timing jurus: tepat di tengah pasti gol kalau kipernya meleset; sama-sama meleset 50:50; seribu bayangan pun hanya satu gol', () => {
  const lama = TUNE.jituKiper; TUNE.jituKiper = 0; try {
  const coba = (jenis, i, tekan) => { let s = i * 7919 + 1; const rnd = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; const { g } = jurus(jenis, {}, 11 + i * 97), P = g.pamungkas; let ditekan = false;
    for (let t = 0; t < 640 && !(g.goal || (P.lepas && !g.pamungkas && (g.owner || g.restart))); t++) { const x = jarum(P.t + DT), kini = !P.lepas && P.t > 0.3 && !ditekan && (tekan === 'pas' ? Math.abs(x - 0.5) < SEMPIT * 0.9 : tekan === 'luput' && x < 0.2); ditekan ||= kini; step(g, kini ? { ...idle, jurus: true } : idle, DT, rnd); }
    assert.ok(g.score[0] <= 1); if (tekan) assert.equal(P.bar.mutu, tekan === 'pas' ? 'sempurna' : 'biasa'); return !!g.goal; };
  for (const jenis of SERANGAN) {
    for (let i = 0; i < 40; i++) assert.ok(coba(jenis, i, 'pas'), `${jenis} ${i} timing sempurna harus gol`);
    for (const cara of ['luput', '']) { let gol = 0; for (let i = 0; i < 120; i++) gol += coba(jenis, i, cara); assert.ok(gol / 120 > 0.36 && gol / 120 < 0.66, `${jenis} ${cara} ${gol / 120}`); }
  }
  } finally { TUNE.jituKiper = lama; }
});
// Komputer (tim 1) melepas jurus, pemain menjawab dengan bar kiper. pas: apakah tiap pihak tepat.
const adu = (jenis, seed, serang, tahan, x = -28) => {
  const lama = [TUNE.jituJurus, TUNE.jituKiper]; Object.assign(TUNE, { jituJurus: serang ? 1 : 0, jituKiper: tahan ? 1 : 0 }); const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), seed | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  try {
    const g = scene({ 20: { x, z: 2, dx: -1, dz: 0 }, 0: { x: -51 }, 9: { x: x + 2, z: 4, dx: -1 }, 5: { x: -48, z: 3 } }, { x: x - 0.6, z: 2 }); own(g, 20); assert.ok(mulaiPamungkas((g.ki[1] = 1, g), g.players[20], jenis)); const P = g.pamungkas; assert.equal(P.bar, null); let tekan = false;
    for (let t = 0; t < 700 && !(g.goal && g.goal.t > 0.3) && !(P.lepas && !g.pamungkas && !g.goal); t++) { const kini = tahan === 'saya' && !tekan && P.t > 0.3 && Math.abs(jarum(P.t + DT) - 0.5) < SEMPIT * 0.9; tekan ||= kini; step(g, kini ? { ...idle, jurus: true } : idle, DT, rnd); }
    return { g, P, ev: g.events.map((e) => e.type) };
  } finally { [TUNE.jituJurus, TUNE.jituKiper] = lama; }
};
test('duel kiper: bar yang tepat mengalahkan yang meleset, ke dua arah, untuk semua jurus', () => {
  for (const jenis of SERANGAN) for (let i = 1; i < 9; i++) {
    const a = adu(jenis, i, false, 'saya'); assert.equal(a.P.tahan.mutu, 'sempurna'); assert.equal(a.g.goal, null, `${jenis} ${i}: kiper tepat, penendang meleset`); assert.ok(a.ev.includes('duel') && a.ev.includes('save'), jenis); assert.ok(!a.ev.includes('ledak'));
    const b = adu(jenis, i, true, ''); assert.ok(b.g.goal, `${jenis} ${i}: penendang tepat, kiper meleset`); assert.ok(b.ev.includes('tembus')); assert.equal(b.g.goal.jurus, jenis);
  }
});
test('jurus dari daerah sendiri boleh, tetapi jarang gol dan sering melambung', () => {
  let gol = 0, atas = 0; const n = 90; for (let i = 0; i < n; i++) { const { g, P } = adu(SERANGAN[i % SERANGAN.length], i * 13 + 1, true, '', 30); assert.ok(P.jauh); gol += !!g.goal; atas += P.ke.y > GOAL_H || P.pasti === false; }
  assert.ok(gol / n < 0.5 && gol > 0 && atas / n > 0.4, `gol ${gol} melambung ${atas} dari ${n}`);
});
test('jurus menghempaskan lawan menurut jenisnya: di kaki penendang, di jalur bola, dan di gawang sesudah gol; listrik menyetrum', () => {
  for (const jenis of SERANGAN) { const { g, ev } = adu(jenis, 5, true, ''), q = g.events.filter((e) => e.type === 'pental' || e.type === 'setrum').map((e) => g.players.indexOf(e.on)); assert.ok(q.includes(9), `${jenis}: yang di dekat penendang`); assert.ok(q.includes(5), `${jenis}: yang di jalur atau dekat gawang`); assert.ok(!q.some((i) => i > 10), 'teman sendiri aman'); assert.equal(ev.includes('setrum'), jenis === 'listrik'); }
  const { g } = jurus('listrik', { 20: { x: 30.5, z: 4 } }); until(g, () => g.pamungkas?.lepas, 3, idle, half); assert.equal(g.players[20].action, 'setrum'); wait(g, 1, idle, half); assert.equal(g.players[20].action, 'setrum'); assert.ok(until(g, () => !g.players[20].move, 6, idle, half));
});
test('lari cepat tanpa panah saat bertahan: mengejar pembawa bola di titik temu, juga bola liar, dan tetap menurut kalau panah ditekan', () => {
  let g = scene({ 9: { x: -8, z: 14, dx: 1 }, 20: { x: 0, z: 0, dx: -1, vx: -4 } }, { x: -0.6 }); g.players[9].cooldown = 99; own(g, 20); g.players[20].safe = 99; const awal = gap(g.players[9], g.players[20]);
  let dekat = awal; for (let i = 0; i < 180; i++) { step(g, { ...idle, sprint: true }, DT, calm); dekat = Math.min(dekat, gap(g.players[9], g.ball)); } assert.ok(dekat < 1.6, `terdekat ${dekat.toFixed(1)} dari ${awal.toFixed(1)}`);
  g = scene({ 9: { x: 0, dx: 1 } }, { x: 14, z: 6 }); assert.ok(until(g, () => g.owner === g.players[9], 4, { ...idle, sprint: true }, calm), 'bola liar');
  g = scene({ 9: { x: 0, dx: 1 }, 20: { x: 12, dx: -1 } }, { x: 11.4 }); own(g, 20); g.players[20].safe = 99; wait(g, 1, { x: -1, z: 0, sprint: true }, calm); assert.ok(g.players[9].x < -2, `${g.players[9].x}`);
});
test('tombol tendang dari dekat memakai kaki yang berganti-ganti; tangan dan kaki bisa disambung', () => {
  const pakai = new Set(); let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 90; i++) { const { g, foe } = duel({ x: 1.3 }); pin(g, foe, { x: i % 5 ? 1.3 : 0.8, z: 0 }, 1.6, (k) => ({ ...idle, [i % 2 ? 'fly' : 'punch']: k % 14 === 0, ...(i % 3 === 0 && { fly: k % 28 === 14 }) }), rnd); for (const e of g.events) if (e.type === 'punch') pakai.add(e.jurus); }
  for (const j of ['jab', 'badan', 'siku', 'overhand', 'betis', 'depan', 'sabit', 'putar', 'lutut']) assert.ok(pakai.has(j), `${j} tidak pernah keluar: ${[...pakai]}`);
});
test('rainbow flick: bola naik melewati kepala lalu turun lagi di kaki, dan tidak bisa direbut selagi tinggi', () => {
  const g = scene({ 9: { x: 0, dx: 1, dz: 0, vx: 3 } }, { x: 0.6 }), p = g.players[9]; own(g, 9); step(g, { ...idle, pelangi: true }, DT, half); assert.equal(p.gocek.jenis, 'pelangi'); let puncak = 0, belakang = 9, loncat = 0, y = g.ball.y;
  for (let i = 0; i < GOCEK.pelangi.time * 60 + 3; i++) { step(g, { x: 1, z: 0 }, DT, calm); puncak = Math.max(puncak, g.ball.y); belakang = Math.min(belakang, g.ball.x - p.x); loncat = Math.max(loncat, Math.abs(g.ball.y - y)); y = g.ball.y; }
  assert.ok(puncak > 2.1 && puncak < 3.4, `puncak ${puncak}`); assert.ok(belakang < -0.1, `belakang ${belakang}`); assert.ok(loncat < 0.16, `lompat ${loncat}`); assert.equal(g.owner, p); assert.ok(g.ball.y < 0.2 && gap(p, g.ball) < 1.3); assert.equal(p.move, '');
});
test('benteng angin melempar pembawa bola dan menyerahkan bola ke pemanggilnya; bom atom merobohkan yang dekat ledakan', () => {
  const g = scene({ 9: { x: -5, dx: 1 }, 20: { x: 0, dx: -1 } }, { x: -0.6 }); own(g, 20); g.players[9].cooldown = 3; g.ki[0] = 1; g.jurus[0] = 'badai'; step(g, { ...idle, jurus: true }, DT, half); assert.equal(g.pamungkas.jenis, 'badai');
  assert.ok(until(g, () => g.players[20].move === 'down', 4, idle, half)); assert.ok(until(g, () => g.owner?.team === 0, 5, idle, half));
  const { g: h, rnd } = jurus('atom', { 20: { x: 44, z: 1 }, 14: { x: 20, z: -10 } }, 5); until(h, () => h.events.some((e) => e.type === 'ledak'), 6, idle, rnd); wait(h, 0.1, idle, rnd); assert.equal(h.players[20].action, 'blown'); assert.equal(h.players[14].move, '');
});

test('tiap tendangan terbang merobohkan lawan dengan cara sendiri, dari depan maupun dari belakang', () => {
  const depan = new Set(); for (const [i, nama] of TERBANG.entries()) for (const dx of [-1, 1]) {
    const { g, you, foe } = duel({ x: 3 }); foe.dx = dx; step(g, { ...idle, fly: true }, DT, () => (i + 0.5) / TERBANG.length); assert.equal(you.jurus, nama);
    for (let k = 0; k < 50 && foe.move !== 'down'; k++) { Object.assign(foe, { vx: 0, vz: 0, dx, dz: 0 }); step(g, idle, DT, half); }
    const cara = JURUS[nama].jatuh[dx > 0 ? 1 : 0]; assert.equal(foe.move, 'down', nama); assert.equal(foe.action, cara); assert.equal(foe.prone, ['trip', 'terjungkal', 'tersungkur'].includes(cara), `${nama} ${cara}`); if (dx < 0) depan.add(cara);
  }
  assert.equal(depan.size, TERBANG.length);
});
test('wasit mengikuti permainan tanpa menghalangi bola', () => {
  const g = createGame(); let dekat = 99, jauh = 0, n = 0, seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 7200; i++) { step(g, idle, DT, rnd); if (!g.restart && !g.goal) { const d = gap(g.wasit, g.ball); jauh += d; n++; dekat = Math.min(dekat, d); } }
  assert.ok(jauh / n > 7 && jauh / n < 22, `rata-rata ${(jauh / n).toFixed(1)} m`);
});

test('babak: turun minum, babak kedua dimulai tim yang tadi tidak kickoff, lalu selesai', () => {
  const lama = TUNE.half; TUNE.half = 5;
  try {
    const g = createGame(); assert.ok(until(g, () => g.pause, 20, idle, half)); assert.equal(g.pause.type, 'half');
    assert.ok(until(g, () => !g.pause, 7, idle, half)); assert.equal(g.half, 2); assert.deepEqual([g.restart.type, g.restart.team], ['kickoff', 1]);
    assert.ok(until(g, () => g.pause, 22, idle, half)); assert.equal(g.pause.type, 'full'); wait(g, 10); assert.equal(g.pause.type, 'full');
  } finally { TUNE.half = lama; }
});

// ---- kampung, status, gerak tipu, legenda ----
test('enam kampung, enam jurus utama berbeda dan empat jurus kedua; tiap regu 16 orang dengan status 25..94 dan kartu dari status kecilnya', () => {
  assert.equal(KAMPUNG.length, 6); assert.deepEqual([...new Set(KAMPUNG.flatMap((d) => [d.jurus, d.jurus2]))].sort(), Object.keys(PAMUNGKAS).sort()); assert.equal(new Set(KAMPUNG.map((d) => d.jurus)).size, 6); assert.ok(KAMPUNG.every((d) => PAMUNGKAS[d.jurus2].kedua));
  KAMPUNG.forEach((d, k) => {
    const r = regu(k); assert.equal(new Set(r.map((p) => p.nama)).size, 16, d.desa); assert.ok(FORMASI[d.formasi]);
    for (const p of r) {
      for (const v of [...Object.values(p.kecil), ...Object.values(p.kartu), p.nilai]) assert.ok(v >= 25 && v <= 94, `${p.nama} ${v}`);
      if (p.posisi !== 'KP') assert.equal(p.kartu.PAC, Math.round(p.kecil.aks * STATUS.PAC.isi.aks + p.kecil.kec * STATUS.PAC.isi.kec)); assert.ok(DRIBEL[p.dribel]);
    }
    const rata = r.slice(0, 11).reduce((a, p) => a + p.nilai, 0) / 11; assert.ok(rata > 73 && rata < 77, `${d.desa} ${rata}`);
  });
});
test('jurus mengikuti kampung, bukan pilihan: penyerang butuh bola, benteng angin hanya saat bertahan', () => {
  for (const k of KAMPUNG.keys()) {
    const g = createGame(0, { tim: [k, (k + 1) % 6] }), me = g.players[9]; g.restart = null; g.ki = [1, 1]; g.me = 9; const punya = PAMUNGKAS[KAMPUNG[k].jurus].bertahan;
    Object.assign(me, { x: 28, z: 0 }); Object.assign(g.ball, { x: 28.6, z: 0 }); g.owner = g.touch = me;
    step(g, { ...idle, jurus: true }, DT, half); assert.equal(g.pamungkas?.jenis, punya ? undefined : KAMPUNG[k].jurus, KAMPUNG[k].desa);
    if (punya) { g.owner = g.players[20]; step(g, { ...idle, jurus: true }, DT, half); assert.equal(g.pamungkas.jenis, 'badai'); }
  }
});
test('status mengubah permainan: laju, akselerasi, belokan, operan, tembakan, dan ketahanan', () => {
  const S = (v) => new Proxy({}, { get: () => v }), lari = (v) => { const g = scene({ 9: { x: -40, dx: 1, s: S(v) } }, { x: 40, z: 30 }), p = g.players[9]; p.energy = 1; let t = 0; while (speed(p) < 5 && t < 3) { step(g, { x: 1, z: 0, sprint: true }, DT, calm); t += DT; } wait(g, 2.5, { x: 1, z: 0, sprint: true }); const v2 = speed(p); return { t, v: v2, tenaga: p.energy }; };
  const pelan = lari(-0.7), cepat = lari(0.7); assert.ok(cepat.t < pelan.t * 0.75, `${cepat.t} ${pelan.t}`); assert.ok(cepat.v > pelan.v + 0.8); assert.ok(cepat.tenaga > pelan.tenaga);
  const putar = (v) => { const g = scene({ 9: { x: 0, dx: 1, s: S(v) } }, { x: 40, z: 30 }), p = g.players[9]; let t = 0; while (p.dx > -0.9 && t < 2) { step(g, { x: -1, z: 0.05 }, DT, calm); t += DT; } return t; }; assert.ok(putar(0.7) < putar(-0.7));
  const tembak = (v) => { let seed = 5, jauh = 0; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 80; i++) { const g = scene({ 9: { x: 30, dx: 1, s: S(v) } }, { x: 30.6 }); own(g, 9); step(g, { x: 1, z: 1, kick: 0.5 }, DT, rnd); until(g, () => g.shotBy, 1, idle, rnd); const a = Math.atan2(g.ball.vz, g.ball.vx); jauh += Math.abs(a - 0.134); } return jauh / 80; }; assert.ok(tembak(0.7) < tembak(-0.7) * 0.8, `${tembak(0.7)} ${tembak(-0.7)}`);
});
test('gerak tipu: arah tombol memilih gerakannya, bola tetap di kaki, badan keluar ke arah itu, lebih cepat sesudahnya', () => {
  const coba = (x, z, sprint, v = 3) => { const g = scene({ 9: { x: 0, dx: 1, dz: 0, vx: v } }, { x: 0.6 }), p = g.players[9]; own(g, 9); step(g, { x, z, sprint, gocek: true }, DT, half); const { jenis } = p.gocek, w0 = 0; let far = 0; for (let i = 0; i < GOCEK[jenis].time * 60 + 3; i++) { step(g, { x: 0, z: 0 }, DT, calm); far = Math.max(far, gap(p, g.ball)); } assert.equal(g.owner, p, jenis); assert.equal(p.move, ''); return { jenis, w: Math.atan2(p.dz, p.dx) - w0, far, letus: p.letus }; };
  const balik = coba(-1, 0.1); assert.equal(balik.jenis, 'tarik'); assert.ok(Math.abs(balik.w) > 2.4, `${balik.w}`);
  const kanan = coba(0, 1), kiri = coba(0, -1); assert.equal(kanan.jenis, 'potong'); assert.ok(kanan.w > 1.1 && kiri.w < -1.1, `${kanan.w} ${kiri.w}`);
  const lurus = coba(1, 0, true, 6); assert.equal(lurus.jenis, 'dorong'); assert.ok(lurus.far > 1.3 && lurus.far < 2.4, `${lurus.far}`); for (const o of [balik, kanan]) assert.ok(o.far < 1.3 && o.letus > 0);
});
test('gerak tipu mengecoh penjaga sesuai kemampuan, dan makin hafal kalau diulang', () => {
  const S = (v) => new Proxy({}, { get: () => v }), kena = (a, b, bosan = 0) => { let n = 0, seed = 9; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 120; i++) { const g = scene({ 9: { x: 0, dx: 1, dz: 0, vx: 3, s: S(a), bosan }, 20: { x: 2.4, dx: -1, dz: 0, s: S(b), cooldown: 9 } }, { x: 0.6 }); own(g, 9); step(g, { ...idle, gocek: true }, DT, rnd); if (until(g, () => g.players[20].move === 'kecoh', 0.8, idle, rnd)) n++; } return n / 120; };
  const imbang = kena(0, 0), jago = kena(0.7, -0.3), kaku = kena(-0.7, 0.5); assert.ok(imbang > 0.35 && imbang < 0.65, `${imbang}`); assert.ok(jago > imbang + 0.15 && kaku < imbang - 0.15, `${jago} ${kaku}`); assert.ok(kena(0, 0, 1.5) < imbang - 0.15);
});
test('mode legenda: kendali terkunci pada satu orang, teman bermain sendiri, bola bisa diminta, dan Anda tidak diganti', () => {
  const g = createGame(0, { tim: [2, 3], legenda: 10 }), me = g.me; assert.equal(g.players[me].num, 10); let seed = 4, oper = 0, sampai = 0; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 60 * 150; i++) { const p = g.players[me], x = g.ball.x - p.x, z = g.ball.z - p.z; step(g, g.owner === p ? { x: 1, z: 0 } : { x: x * 0.3, z: z * 0.3, pass: g.owner?.team === 0 && i % 60 === 0 ? true : undefined }, DT, rnd); assert.equal(g.me, me); for (const e of g.events.splice(0)) if (e.type === 'pass' && e.by.team === 0) { oper++; if (e.on === g.players[me]) sampai++; } }
  assert.ok(oper > 8, `teman mengoper ${oper} kali`); assert.ok(sampai > 1, `ke Anda ${sampai} kali`); assert.equal(gantiPemain(g, g.players[me], 14), false); assert.ok(g.nilai >= 1 && g.nilai <= 10 && g.nilai !== 6);
});

test('tukar sisi: sesudah turun minum kedua tim menyerang ke arah sebaliknya dan gol dihitung untuk tim yang benar', () => {
  const lama = TUNE.half; TUNE.half = 3; try {
    const g = createGame(0); assert.equal(attackDir(0), 1); assert.ok(until(g, () => g.half === 2 && !g.pause, 40)); assert.equal(g.sisi, -1); assert.equal(attackDir(0), -1);
    assert.ok(g.players[0].x > 40 && g.players[11].x < -40, 'kiper berpindah gawang'); g.restart = null; g.owner = null; g.touch = g.players[9]; Object.assign(g.ball, { x: -HALF_X + 0.5, y: 1, z: 0, vx: -25, vy: 0, vz: 0 }); g.players.forEach((p) => Object.assign(p, { z: 30 })); assert.ok(until(g, () => g.goal, 1)); assert.equal(g.goal.team, 0); assert.deepEqual(g.score, [1, 0]);
  } finally { TUNE.half = lama; arahkan({ sisi: 1 }); }
});

test('dua manusia: masing-masing mengendalikan satu orang di timnya sendiri, tanpa bantuan khusus komputer', () => {
  const g = createGame(0, { versus: true }); g.restart = null; const [a, b] = [g.players[g.kendali[0].me], g.players[g.kendali[1].me]]; assert.equal(a.team, 0); assert.equal(b.team, 1); assert.ok(g.players.every((p) => !p.cpu));
  g.players.forEach((p, i) => { if (p !== a && p !== b) Object.assign(p, { x: i < 11 ? -48 + i : 62 - i, z: 33, move: 'down', moveT: 0, moveEnd: 999 }); }); Object.assign(a, { x: -10, z: -8 }); Object.assign(b, { x: 10, z: 8 }); Object.assign(g.ball, { x: 0, z: -30 }); g.owner = null; g.touch = a;
  const ax = a.x, bz = b.z; for (let i = 0; i < 40; i++) step(g, { x: 1, z: 0 }, DT, calm, { x: 0, z: 1 }); assert.ok(a.x > ax + 1.5 && b.z > bz + 1.5); assert.ok(Math.abs(a.z + 8) < 1 && Math.abs(b.x - 10) < 1);
});

test('menerima bola: tinggi dan arah bola menentukan bagian badan, dan bola yang diterima tetap dekat', () => {
  const coba = (bola) => { const g = scene({ 9: { x: 0, dx: 1, dz: 0 } }, { x: 8, z: 0, vx: -13, vy: 0, vz: 0, ...bola }); g.touch = g.players[8]; g.pass = { to: g.players[9], by: g.players[8], how: 'lob', x: 0, z: 0 }; let e = null; until(g, () => (e = g.events.find((k) => k.type === 'kontrol')), 2); wait(g, 0.4); return [e?.jenis, gap(g.players[9], g.ball)]; };
  const [rendah, jauh] = coba({}), [dada] = coba({ y: 1.35, vy: 2.2, vx: -13 }), [kepala] = coba({ y: 1.9, vy: 2.3, vx: -14 }); assert.ok(['trap', 'sol', 'buka', 'luarkaki', 'jemput'].includes(rendah), rendah); assert.ok(jauh < 1.6, `${jauh}`); assert.ok(['chest', 'thigh', 'kura', 'kepala'].includes(dada), dada); assert.ok(['kepala', 'chest'].includes(kepala), kepala); assert.notEqual(rendah, dada);
});

test('sentuhan pertama: bola setinggi dada saat bebas, bola di samping, bola pantul, dan saat ditempel memakai gerakan berbeda', () => {
  const pilih = (bola, penjaga = 30) => { const g = scene({ 9: { x: 0, z: 0, dx: 1, dz: 0 }, 13: { x: -penjaga, z: 0 } }, { x: 8, z: 0 }), p = g.players[9]; p.mau = null; return teknik(g, p, { x: 0.5, y: 0.11, z: 0, vx: -9, vy: 0, vz: 0, ...bola }); };
  assert.equal(pilih({ y: 0.7, z: 0.5 }), 'kuraloncat'); assert.equal(pilih({ y: 0.7 }), 'thigh'); assert.equal(pilih({ y: 0.25, vy: -4 }), 'jepit'); assert.equal(pilih({}, 1.2), 'gesek'); assert.ok(['trap', 'sol'].includes(pilih({})));
  for (const jenis of ['dadaloncat', 'kuraloncat', 'gesek', 'jepit']) assert.ok(TERIMA[jenis], jenis);
});
test('memegang bola: kiper memantulkan atau menunjuk sebelum membagikan, dan bolanya tidak tertahan lama', () => {
  const g = scene({ 11: { x: 45, z: 0 }, 15: { x: 24, z: 6 }, 20: { x: 0, z: 0 } }, { x: 45, z: 0 }), k = g.players[11]; gain(g, k); assert.ok(k.hold); const gerak = new Set(); let t = 0; for (; g.owner === k && t < 6; t += DT) { step(g, { x: 0, z: 0 }, DT, () => 0.5); gerak.add(k.action); }
  assert.ok(gerak.has('kpantul') || gerak.has('ktunjuk'), [...gerak].join()); assert.ok(t > 1.4 && t < 4.5, `${t}`);
});
test('umpan silang: dari sayap dekat gawang lawan tombol lambung mengirim bola ke kotak penalti', () => {
  const g = scene({ 7: { x: 43, z: 27, dx: 1, dz: 0 }, 9: { x: 38, z: 2 }, 10: { x: 36, z: -4 } }, { x: 43.5, z: 27 }); g.me = g.kendali[0].me = 7; gain(g, g.players[7]); g.players[7].held = 1; step(g, { x: 0, z: 0, lob: 0.5 }, DT, () => 0.5); let e, dekat = 99;
  for (let i = 0; i < 180; i++) { step(g, { x: 0, z: 0 }, DT, () => 0.5); e ||= g.events.find((k) => k.type === 'silang'); if (e) dekat = Math.min(dekat, Math.hypot(HALF_X - 9 - g.ball.x, g.ball.z)); }
  assert.ok(e, 'umpan silang tercatat'); assert.ok(dekat < 9, `bola melewati depan gawang ${dekat}`);
});
test('langkah 0 detik tidak mengubah apa pun', () => {
  const g = createGame(); wait(g, 3, { x: 1, z: 0 }, half);
  const before = JSON.stringify([g.ball, g.players.map((p) => [p.x, p.z, p.vx, p.vz, p.dx])]);
  step(g, { x: 1, z: 1, kick: true }, 0, half);
  assert.equal(JSON.stringify([g.ball, g.players.map((p) => [p.x, p.z, p.vx, p.vz, p.dx])]), before);
});

// ---- darah, tangkisan, sambar, dan tendangan sambil lari ----
const acakan = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
test('darah berkurang saat dipukul, pulih perlahan, dan habis berarti pingsan sekitar 2 detik lalu bangun lagi', () => {
  const { g, foe } = duel({ x: 1.1 }); pin(g, foe, { x: 1.1, z: 0 }, 0.4, (i) => ({ ...idle, punch: i === 0 }), calm);
  assert.ok(foe.darah < 1 && foe.darah > 0.85, `darah ${foe.darah}`); const luka = foe.darah; wait(g, 4); assert.equal(foe.darah, luka); wait(g, 3); assert.ok(foe.darah > luka);
  foe.darah = 0.02; Object.assign(foe, { move: '', safe: 0, wait: 0 }); Object.assign(g.players[9], { move: '', wait: 0, x: foe.x - 1.1, z: foe.z, dx: 1, dz: 0 }); foe.dx = -1; foe.dz = 0; step(g, { ...idle, punch: true }, DT, calm); assert.ok(until(g, () => foe.pingsan, 0.5));
  assert.equal(foe.move, 'down'); assert.equal(foe.nyawa, TUNE.nyawa, 'di luar versus tidak ada nyawa yang hilang'); let t = 0; while (foe.pingsan && t < 6) { step(g, idle, DT, calm); t += DT; }
  assert.ok(t > 1.7 && t < 3, `pingsan ${t}`); assert.ok(foe.darah > 0.99); assert.equal(foe.move, '');
});
test('versus: tiga kali pingsan menghabiskan nyawa, lalu cadangan masuk tanpa memakan jatah; kiper tidak kehilangan darah', () => {
  const g = createGame(0, { versus: true }); g.restart = null; g.players.forEach((p, i) => Object.assign(p, { x: -40 + i * 3, z: 30, move: 'down', moveEnd: 1e9, cooldown: 99 })); const foe = g.players[20], you = g.players[9], num = foe.num, jatah = g.jatah[1]; g.touch = you; Object.assign(g.ball, { x: -30, z: -30 });
  for (let k = 1; k <= 3; k++) {
    Object.assign(you, { x: 0, z: 0, dx: 1, dz: 0, move: '', wait: 0, moveEnd: 0 }); Object.assign(foe, { x: 1.1, z: 0, dx: -1, dz: 0, move: '', safe: 0, darah: 0.01, guard: 0 }); g.me = 9; step(g, { ...idle, punch: true }, DT, calm, idle);
    for (let i = 0; i < 40 && !foe.pingsan; i++) step(g, idle, DT, calm, idle); assert.equal(foe.nyawa, 3 - k); for (let i = 0; i < 400 && foe.pingsan; i++) step(g, idle, DT, calm, idle);
  }
  assert.ok(g.events.some((e) => e.type === 'ko')); assert.equal(foe.move, 'ganti'); for (let i = 0; i < 60 * 25 && foe.num === num; i++) step(g, idle, DT, calm, idle);
  assert.notEqual(foe.num, num); assert.equal(foe.nyawa, 3); assert.equal(g.jatah[1], jatah);
  const { g: h } = duel({ x: 30 }), kiper = h.players[11]; Object.assign(kiper, { x: 1.1, z: 0, move: '', dx: -1 }); step(h, { ...idle, punch: true }, DT, calm); wait(h, 0.3); assert.equal(kiper.darah, 1);
});
test('menangkis: tepat waktu menepis dan membuka uppercut, terlambat tetap menahan sebagian besar; dari belakang tidak tertangkis', () => {
  const coba = (jeda, hadap) => { const { g, you, foe } = duel({ x: 1.1 }); foe.dx = -1; you.dx = hadap; for (let i = 0; i < jeda; i++) { step(g, { ...idle, tangkis: i % 12 === 0 }, DT, calm); Object.assign(foe, { x: 1.1, z: 0, vx: 0, vz: 0, dx: -1, dz: 0, move: '', think: 9 }); if (hadap < 0) Object.assign(you, { dx: -1, dz: 0 }); }
    foe.move = 'punch'; foe.jurus = 'hook'; Object.assign(foe, { moveT: JURUS.hook.hit - DT, moveEnd: JURUS.hook.time, struck: false, action: 'hook', target: you }); if (hadap < 0) Object.assign(you, { dx: -1, dz: 0 }); step(g, idle, DT, calm); step(g, idle, DT, calm); return { g, you, foe, e: g.events.find((e) => e.type === 'tangkis') }; };
  const tepat = coba(6, 1); assert.ok(tepat.e?.tepat); assert.equal(tepat.foe.move, 'stun'); assert.equal(tepat.you.darah, 1); step(tepat.g, { ...idle, punch: true }, DT, calm); assert.ok(UPPER.includes(tepat.you.jurus), tepat.you.jurus);
  const telat = coba(40, 1); assert.ok(telat.e && !telat.e.tepat); assert.ok(telat.you.darah > 0.95 && telat.you.darah < 1); assert.equal(telat.you.move, 'tangkis');
  const belakang = coba(40, -1); assert.ok(!belakang.e || belakang.you.dx > 0, 'pukulan dari belakang tidak tertangkis');
});
test('membanting dari belakang selalu menjadi sambar: korban tersungkur dan kehilangan banyak darah', () => {
  const { g, you, foe } = duel({ x: 0.8 }); foe.dx = 1; const cal = () => 0.95; step(g, { ...idle, slam: true }, DT, cal); assert.ok(until(g, () => foe.move === 'dibanting', 0.5, idle, cal)); assert.equal(you.action, 'sambar'); assert.equal(foe.action, 'disambar');
  let loncat = 0, x = foe.x, z = foe.z; while (foe.move === 'dibanting') { step(g, idle, DT, cal); loncat = Math.max(loncat, Math.hypot(foe.x - x, foe.z - z)); x = foe.x; z = foe.z; } assert.ok(loncat < 0.12, `lompat ${loncat}`);
  assert.equal(foe.move, 'down'); assert.ok(foe.prone); assert.ok(foe.darah < 0.8, `darah ${foe.darah}`); assert.ok(g.events.some((e) => e.type === 'banting' && e.sambar)); assert.ok(until(g, () => !foe.move && !you.move, 4)); assert.ok(SAMBAR.jatuh < SAMBAR.time);
});
test('lari cepat lalu tombol tendang saat bertahan: tiga jurus bergantian dan kena; tanpa lari cepat tetap menyuruh teman menekan', () => {
  const rnd = acakan(5), kena = {}, coba = {}; let lalu = '';
  const { g, you, foe } = duel({ x: 3 });
  for (let i = 0; i < 60; i++) { Object.assign(you, { x: 0, z: 0, dx: 1, dz: 0, vx: 7, vz: 0, move: '', wait: 0 }); Object.assign(foe, { x: 2 + rnd() * 1.4, z: 0.4 * (rnd() - 0.5), dx: -1, dz: 0, vx: 0, vz: 0, move: '', safe: 0, darah: 1, sakit: 0, balas: null, think: 9 }); g.me = 9; g.owner = null; g.events.length = 0;
    step(g, { x: 1, z: 0, sprint: true, kick: 0.2 }, DT, rnd); assert.equal(you.move, 'fly'); assert.ok(LARI.includes(you.jurus)); assert.notEqual(you.jurus, lalu); lalu = you.jurus; coba[lalu] = (coba[lalu] || 0) + 1; for (let k = 0; k < 80; k++) { if (!foe.move) foe.vx = foe.vz = 0; step(g, idle, DT, rnd); } if (g.events.some((e) => e.type === 'hit')) kena[lalu] = (kena[lalu] || 0) + 1; }
  for (const n of LARI) assert.ok(kena[n] / coba[n] > 0.6, `${n} kena ${kena[n]}/${coba[n]}`);
  const b = duel({ x: 3 }); step(b.g, { x: 1, z: 0, kick: 0.2 }, DT, half); assert.notEqual(b.you.move, 'fly');
});

// ---- mode legenda tanpa henti ----
const legenda = () => { const g = createGame(0, { tim: [2, 3], legenda: 10 }); g.bebas = g.pagar = true; g.restart = null; g.touch = g.players[g.me]; return g; };
test('laga tanpa henti: pagar memantulkan bola, tidak ada bola keluar, offside, atau pelanggaran; mode lain tidak berubah', () => {
  for (const bebas of [true, false]) {
    const g = legenda(); g.bebas = g.pagar = bebas; for (const p of g.players) Object.assign(p, { x: -20, z: -20 + p.num }); Object.assign(g.ball, { x: 5, y: BALL_R, z: 30, vx: 0, vy: 0, vz: 24 });
    let pantul = 0; for (let i = 0; i < 40; i++) { step(g, { x: 0, z: 0 }, DT, half); pantul += g.events.splice(0).filter((e) => e.type === 'pantul').length; }
    assert.equal(!!g.restart, !bebas); assert.equal(pantul > 0, bebas); if (bebas) assert.ok(g.ball.vz < 0 && Math.abs(g.ball.z) < HALF_Z + 3.4);
  }
  let seed = 11, gol = 0, terlama = 0, diam = 0; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, g = createGame(0, { tim: [0, 1], legenda: 10 }); g.bebas = g.pagar = true;
  for (let i = 0; i < 60 * 200; i++) { step(g, { x: 1, z: Math.sin(i / 90), sprint: i % 200 < 80, pass: i % 140 === 0, kick: i % 333 === 0 }, DT, rnd); const E = g.events.splice(0); assert.ok(!E.some((e) => ['offside', 'foul', 'out', 'kartu'].includes(e.type))); gol += E.filter((e) => e.type === 'goal').length; diam = !g.owner && !g.goal && !g.restart && !g.pause && Math.hypot(g.ball.vx, g.ball.vz) < 0.3 ? diam + DT : 0; terlama = Math.max(terlama, diam); assert.ok(Number.isFinite(g.ball.x)); }
  assert.ok(terlama < 6, `bola menganggur ${terlama.toFixed(1)} detik`);
});
test('tenaga ekstra, terjangan samping, dan angkat bola lalu voli', () => {
  const lari = (ekstra) => { const g = legenda(), me = g.players[g.me]; for (const p of g.players) if (p !== me) Object.assign(p, { x: -40, z: -30 + p.num }); Object.assign(me, { x: -20, z: 0, dx: 1, dz: 0 }); Object.assign(g.ball, { x: 40, z: 30, y: BALL_R, vx: 0, vz: 0 }); g.owner = null; for (let i = 0; i < 72; i++) step(g, { x: 1, z: 0, sprint: true, ekstra: ekstra && i === 2 }, DT, half); return [me.x, g.simpan]; };
  const [a, b] = [lari(true), lari(false)]; assert.ok(a[0] > b[0] + 0.5, `${a[0]} ${b[0]}`); assert.ok(a[1] < 0.2 && b[1] === 1);
  { const g = legenda(), me = g.players[g.me], q = g.players[20]; for (const p of g.players) if (p !== me && p !== q) Object.assign(p, { x: -40, z: -30 + p.num }); Object.assign(me, { x: 0, z: 0, dx: 1, dz: 0 }); Object.assign(q, { x: 8, z: 0 }); g.owner = q; g.touch = q; g.att = 1; step(g, { x: 0, z: 1, gocek: true }, DT, half); for (let i = 0; i < 16; i++) step(g, { x: 0, z: 1 }, DT, half); assert.ok(me.z > 1.5, `terjang ${me.z}`); assert.equal(me.sergap, null); }
  let voli = 0, gol = 0; for (let n = 0; n < 30; n++) { let seed = 77 + n * 13; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, g = legenda(), me = g.players[g.me], s = attackDir(0); for (const p of g.players) if (p !== me) Object.assign(p, { x: p.num === 1 && p.team ? s * 51 : -s * 40, z: p.num === 1 && p.team ? 0 : -30 + p.num }); Object.assign(me, { x: s * 34, z: 2, dx: s, dz: 0 }); g.owner = me; g.touch = me; me.held = 1; g.ball.x = me.x + s * 0.6; g.ball.z = 2; step(g, { x: 0, z: 0, angkat: true }, DT, rnd); assert.equal(g.voli, me); for (let i = 0; i < 160; i++) { step(g, { x: 0, z: 0, kick: i === 20, tuju: [s, 0], bidik: { z: 2.6, y: 1.4 } }, DT, rnd); for (const e of g.events.splice(0)) { if (e.type === 'shot' && e.voli) voli++; if (e.type === 'goal') gol++; } } }
  assert.ok(voli >= 26, `voli ${voli}/30`); assert.ok(gol >= 4 && gol < 26, `gol ${gol}/30`);
});
test('bidikan kamera menentukan letak tembakan', () => {
  for (const [z, y] of [[3, 1.8], [-3, 0.4], [6, 1]]) { let rata = 0, masuk = 0; for (let n = 0; n < 24; n++) { let seed = 5 + n * 31; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, g = legenda(), me = g.players[g.me], s = attackDir(0); for (const p of g.players) if (p !== me) Object.assign(p, { x: -s * 40, z: -30 + p.num }); Object.assign(me, { x: s * 36, z: 0, dx: s, dz: 0 }); g.owner = me; g.touch = me; me.held = 1; g.ball.x = me.x + s * 0.6; g.ball.z = 0; let kena = null; for (let i = 0; i < 90 && kena === null; i++) { step(g, { x: 0, z: 0, ...(i === 0 && { kick: 0.5, tuju: [s, 0], bidik: { z, y } }) }, DT, rnd); if (g.goal) masuk++; if (g.goal || s * g.ball.x > HALF_X) kena = g.ball.z; } rata += kena / 24; } assert.ok(Math.abs(rata - z) < 0.5, `bidik ${z}, kena ${rata.toFixed(2)}`); assert.ok(z === 6 ? masuk < 3 : masuk > 14, `${z}: ${masuk}`); }
});

test('sundulan terbang: bola rendah di depan gawang disambut dengan menjatuhkan diri', () => {
  const g = scene({ 9: { x: 44, z: 0, dx: 1, dz: 0 } }, { x: 45.6, z: 0 }), me = g.players[9]; Object.assign(g.ball, { y: 1.35, vx: 0, vy: 0, vz: 0 }); g.since = 1; g.touch = g.players[7]; g.att = 0; step(g, { x: 1, z: 0, kick: 0.5 }, DT, () => 0.5); let e; for (let i = 0; i < 40 && !e; i++) { e = g.events.find((k) => k.type === 'sundul'); step(g, { x: 1, z: 0 }, DT, () => 0.5); }
  assert.equal(e?.jenis, 'terbang'); assert.ok(g.ball.vx > 8 || g.goal, `laju ${g.ball.vx}`); wait(g, 1.6); assert.equal(me.move, '');
});
test('jeda: pukulan dimainkan sampai selesai, lalu sekitar 0,30 detik kemudian baru yang berikutnya', () => {
  for (const tombol of ['punch', 'fly']) { const { g, you: me, foe } = duel({ x: 1.1 }); foe.safe = 9; const mulai = []; let t = 0, id = -1;
    for (; t < 3 && mulai.length < 3; t += DT) { step(g, { x: 0, z: 0, [tombol]: true }, DT, calm); foe.x = me.x + 1.1; foe.z = me.z; foe.move = ''; if (me.move && me.actionId !== id && me.jurus) { id = me.actionId; mulai.push([t, JURUS[me.jurus].time]); } }
    assert.ok(mulai.length >= 2, `${tombol} ${mulai.length}`); const jeda = mulai[1][0] - mulai[0][0] - mulai[0][1]; assert.ok(jeda > 0.27 && jeda < 0.4, `${tombol}: jeda ${jeda}`); }
});
test('jeda pukulan tidak bisa diakali: lawan yang sudah roboh pun menunggu 0,30 detik, juga dari tangkisan', () => {
  const { g, you, foe } = duel({ x: 1.1 }); Object.assign(you, { wait: TUNE.jeda }); Object.assign(foe, { move: 'down', moveT: 0.8, moveEnd: 9, injak: 0, prone: false }); step(g, { ...idle, punch: true }, DT, half); assert.equal(you.move, ''); wait(g, 0.32, idle, half); step(g, { ...idle, punch: true }, DT, half); assert.equal(you.move, 'punch');
  const d = duel({ x: 1.1 }), me = d.you; Object.assign(me, { wait: TUNE.jeda }); step(d.g, { ...idle, tangkis: true }, DT, half); for (let i = 0; i < 9; i++) step(d.g, { ...idle, tangkis: true, punch: i === 8 }, DT, half); assert.notEqual(me.move, 'punch');
});
test('digiring melewati garis gawang = gol; tanpa henti, bola mati di atap gawang dilempar kembali', () => {
  const g = legenda(), me = g.players[g.me], s = attackDir(0); g.bebas = true; for (const p of g.players) if (p !== me) Object.assign(p, { x: -s * 40, z: -30 + p.num }); Object.assign(me, { x: s * 50, z: 0.5, dx: s, dz: 0 }); g.owner = me; g.touch = me; me.held = 1; Object.assign(g.ball, { x: s * 50.6, z: 0.5, y: BALL_R }); for (let i = 0; i < 90 && !g.goal; i++) step(g, { x: 1, z: 0 }, DT, half); assert.equal(g.goal?.team, 0);
  const h = legenda(); h.bebas = true; for (const p of h.players) Object.assign(p, { x: -s * 30, z: -30 + p.num }); Object.assign(h.ball, { x: s * 53.6, y: 2.56, z: -1, vx: 0, vy: 0, vz: 0 }); h.owner = null; for (let i = 0; i < 60 * 8 && !(h.owner || s * h.ball.x < HALF_X - 1); i++) step(h, { x: 0, z: 0 }, DT, half); assert.ok(h.owner || s * h.ball.x < HALF_X, `bola ${h.ball.x.toFixed(1)}`);
});

// ---- bola keluar ----
test('bola keluar: digiring melewati garis, membentur bek, dan disapu; bintang legenda mengambil sepak pojok dan lemparan yang dekat', () => {
  const g = scene({ 9: { x: 0, z: 32, dx: 0, dz: 1 } }, { x: 0, z: 32.6 }); g.owner = g.touch = g.players[9]; g.att = 0; let e; for (let i = 0; i < 200 && !e; i++) { step(g, { x: 0, z: 1 }, DT, calm); e = g.events.splice(0).find((k) => k.type === 'out'); }
  assert.equal(e?.restart, 'throw'); assert.equal(g.restart.team, 1);
  for (const [x, z, jenis] of [[30, 34.6, 'throw'], [53, 12, 'corner']]) {
    const L = createGame(0, { tim: [0, 1], legenda: 10 }), me = L.players[L.me]; L.restart = null; L.owner = null; L.touch = L.players[15]; Object.assign(me, { x: jenis === 'throw' ? 26 : 38, z: jenis === 'throw' ? 28 : 6 }); Object.assign(L.ball, { x, z, y: BALL_R, vx: 0, vz: 0, vy: 0 }); step(L, idle, DT, half); assert.equal(L.restart?.type, jenis); assert.equal(L.restart.by, L.me);
  }
  let pojok = 0, lempar = 0, bunuhdiri = 0; for (let k = 1; k <= 3; k++) { let s = k * 7717; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, m = createGame(k % 2, { tim: [k, k + 1] }); for (let i = 0; i < 60 * 240; i++) { const me = m.players[m.me], b = m.owner === me; step(m, { x: b ? attackDir(0) : m.ball.x - me.x, z: b ? Math.sin(i / 90) : m.ball.z - me.z, pass: b && i % 80 === 0, kick: b && attackDir(0) * me.x > 26 && i % 25 === 0 ? 0.5 : 0, sprint: i % 200 < 90 }, DT, r); for (const v of m.events.splice(0)) { if (v.restart === 'corner') pojok++; if (v.restart === 'throw') lempar++; if (v.type === 'goal' && attackDir(v.by.team) * m.ball.x < 0) bunuhdiri++; } } }
  assert.ok(pojok >= 1 && lempar >= 1, `pojok ${pojok}, lempar ${lempar}`); assert.equal(bunuhdiri, 0);
});
