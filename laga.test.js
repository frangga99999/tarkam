// Laga utuh melawan bot berkemampuan sedang. SHOW=1 mencetak angkanya; dipakai saat menyetel TUNE.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, HALF_X, HALF_Z } from './game.js';

const DT = 1 / 60, MINUTES = 4, SEEDS = [1, 2, 3, 4, 5, 6];
const rng = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// Melihat keadaan 0,25 detik yang lalu dan memutuskan 10 kali per detik: menggiring, mengoper saat ditempel, menembak dari dekat.
function createBot(random) {
  const memory = [];
  let input = { x: 0, z: 0 }, wait = 0, cool = 0, had = false;
  return (g) => {
    memory.push({ owner: g.owner && g.players.indexOf(g.owner), ball: { ...g.ball }, p: g.players.map(({ x, z, team, keeper, move }) => ({ x, z, team, keeper, move })) });
    if (memory.length > 15) memory.shift();
    if (--wait > 0) return input;
    wait = 6; cool -= 0.1;
    const { owner, ball, p } = memory[0], me = g.players[g.me], mine = g.owner === me, foes = p.filter((q) => q.team === 1 && q.move !== 'down'), far = (q) => Math.hypot(q.x - me.x, q.z - me.z);
    if (mine && !had) cool = Math.max(cool, 0.5); // sentuhan pertama dulu
    had = mine;
    const press = {};
    input = { x: 0, z: 0 };
    if (g.restart) {
      if (g.restart.team || g.restart.ready < 0.8 || cool > 0) return input;
      cool = 0.4;
      return { x: 0.6, z: g.restart.type === 'kickoff' ? 0 : -Math.sign(g.ball.z) * 0.8, [g.restart.type === 'corner' ? 'kick' : 'pass']: true };
    }
    if (mine) {
      if (g.ki[0] >= 1 && g.jurus[0] !== 'badai' && me.x > 24 && random() < 0.1) return { x: 1, z: 0, jurus: true };
      if (random() < 0.03 && foes.some((q) => far(q) < 2.6)) return { ...input, gocek: true };
      const field = foes.filter((q) => !q.keeper), near = Math.min(...field.map(far)), ahead = field.find((q) => q.x > me.x && far(q) < 5);
      input = { x: 1, z: Math.abs(me.z) > 30 ? -Math.sign(me.z) * 0.6 : me.x > 30 ? -me.z / 14 : ahead ? (me.z < ahead.z ? -0.7 : 0.7) : 0, sprint: near > 4 };
      if (cool <= 0 && Math.hypot(HALF_X - me.x, me.z) < 25) { press[['kick', 'curl', 'drive'][Math.floor(random() * 3)]] = 0.35 + random() * 0.45; input.z = random() * 2 - 1; cool = 0.5; } else if (cool <= 0 && (near < 2.2 || random() < 0.03)) {
        let best = null, top = -9;
        p.forEach((q, i) => {
          const l = far(q), ux = (q.x - me.x) / l, uz = (q.z - me.z) / l;
          if (q.team || q.keeper || i === g.me || l < 5 || l > 35) return;
          const open = Math.min(...foes.map((f) => { const a = Math.max(0, Math.min(l, (f.x - me.x) * ux + (f.z - me.z) * uz)); return Math.hypot(f.x - me.x - ux * a, f.z - me.z - uz * a) - a * 0.08; }));
          const score = Math.min(open, 4) * 1.6 + (q.x - me.x) * 0.25 - l * 0.05 + random() * 1.5;
          if (score > top) { top = score; best = q; }
        });
        if (best) { const a = Math.atan2(best.z - me.z, best.x - me.x) + (random() - 0.5) * 0.35; input = { x: Math.cos(a), z: Math.sin(a) }; const l = far(best), lob = l > 20 && random() < 0.35; press[lob ? 'lob' : 'pass'] = Math.max(0.05, Math.min(1, (lob ? (l - 12) / 46 : (l - 5) / 37) + (random() - 0.5) * 0.24)); cool = 0.5; }
      }
    } else if (owner === null) input = { x: ball.x + ball.vx * 0.4 - me.x, z: ball.z + ball.vz * 0.4 - me.z, sprint: true };
    else if (p[owner].team === 1 && !p[owner].keeper) {
      const foe = p[owner], d = far(foe);
      input = { x: foe.x - 1 - me.x, z: foe.z * 0.97 - me.z, sprint: d > 4 };
      if (d > 9 && cool <= 0 && random() < 0.1) { press.ganti = true; cool = 1; }
      press.tackle = d < 2.4 && random() < 0.03; press.punch = d < 1.6 && random() < 0.01;
      press.slam = d < 1.6 && random() < 0.01; if (g.ki[0] >= 1 && g.jurus[0] === 'badai' && me.x < -20 && random() < 0.05) press.jurus = true;
    }
    return { ...input, ...press };
  };
}

const PASANG = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]]; // tiap kampung sekali jadi tim Anda, sekali jadi lawan
function play(seed) {
  const g = createGame(0, { tim: PASANG[seed % 6] }), random = rng(seed * 997), bot = createBot(rng(seed * 997 + 77)), s = { goals: g.score, held: [0, 0], pass: [0, 0], ok: [0, 0], tepat: [0, 0], shots: {}, gol: {}, types: {}, restart: 0, still: 0, clump: 0, flicker: 0, long: 0, wide: 0, crowd: 0, n: 0, ms: 0 };
  const close = new Map();
  let last = null, sent = null, ke = null, jenis = '', px = 0, pz = 0, still = 0, me = g.me, was = -1, at = -9;
  for (let i = 0; i < MINUTES * 3600; i++) {
    const input = bot(g), t0 = performance.now();
    step(g, input, DT, random);
    s.ms += performance.now() - t0;
    const { ball, players } = g;
    assert.ok([ball.x, ball.y, ball.z, ...players.flatMap((p) => [p.x, p.z, p.vx, p.dx, p.energy])].every(Number.isFinite), `NaN di detik ${i * DT}`);
    assert.ok(Math.abs(ball.x) <= HALF_X + 4 && Math.abs(ball.z) <= HALF_Z + 3.4 && players.every((p) => Math.abs(p.x) < HALF_X + 4 && Math.abs(p.z) < HALF_Z + 3.4), 'keluar pagar');
    assert.ok(!players[g.me].keeper);
    for (const e of g.events.splice(0)) { s.types[e.restart || e.type] = (s.types[e.restart || e.type] || 0) + 1; if (e.type === 'shot') { jenis = `${e.by.team}${e.gaya || 'biasa'}`; s.shots[jenis] = (s.shots[jenis] || 0) + 1; } else if (e.type === 'goal') s.gol[jenis] = (s.gol[jenis] || 0) + 1; if (e.type === 'pass') { sent = e.by.team; ke = e.on; s.pass[sent]++; } else if (e.type === 'out') sent = null; }
    if (g.owner && g.owner !== last && sent !== null) { if (g.owner.team === sent) s.ok[sent]++; if (g.owner === ke) s.tepat[sent]++; sent = null; }
    last = g.owner;
    if (g.me !== me) { if (g.me === was && i * DT - at < 0.5) s.flicker++; was = me; me = g.me; at = i * DT; }
    if (g.restart) s.restart++; else if (!g.goal) s.held[g.att]++;
    still = g.ricuh ? 0 : Math.hypot(ball.x - px, ball.z - pz) < 0.5 ? still + DT : 0;
    if (!still) { px = ball.x; pz = ball.z; }
    s.still = Math.max(s.still, still);
    if (i % 6 || g.goal) continue;
    s.n++;
    for (const t of [0, 11]) { const xs = players.slice(t + 1, t + 11).map((p) => p.x), zs = players.slice(t + 1, t + 11).map((p) => p.z); s.long += (Math.max(...xs) - Math.min(...xs)) / 2; s.wide += (Math.max(...zs) - Math.min(...zs)) / 2; }
    s.crowd += players.filter((p) => Math.hypot(p.x - ball.x, p.z - ball.z) < 6).length;
    for (let a = 0; a < 22; a++) for (let b = a + 1; b < 22; b++) {
      const p = players[a], q = players[b], k = a * 22 + b;
      if (Math.hypot(p.x - q.x, p.z - q.z) > 0.55 || [p, q].some((o) => ['down', 'dibanting', 'slam', 'ganti'].includes(o.move))) { close.delete(k); continue; }
      close.set(k, (close.get(k) || 0) + 0.1); s.clump = Math.max(s.clump, close.get(k));
    }
  }
  return s;
}

test('laga utuh: tidak macet, berbentuk, seimbang, dan ringan', () => {
  const all = SEEDS.map(play), total = (f) => all.reduce((n, s) => n + f(s), 0);
  for (const [i, s] of all.entries()) {
    assert.ok(s.still < 8, `bola diam ${s.still.toFixed(1)} detik (laga ${i + 1})`);
    assert.ok(s.clump < 1.6, `dua pemain bertumpuk ${s.clump.toFixed(1)} detik (laga ${i + 1})`);
    assert.ok(s.flicker <= 3, `kendali berkedip ${s.flicker} kali (laga ${i + 1})`);
  }
  const goals = [0, 1].map((t) => total((s) => s.goals[t]) / all.length), held = total((s) => s.held[0]) / total((s) => s.held[0] + s.held[1]), pass = [0, 1].map((t) => total((s) => s.ok[t]) / total((s) => s.pass[t]));
  const long = total((s) => s.long / s.n) / all.length, wide = total((s) => s.wide / s.n) / all.length, crowd = total((s) => s.crowd / s.n) / all.length, ms = total((s) => s.ms) / (all.length * MINUTES * 3600);
  const jumlah = (k) => all.reduce((o, s) => { for (const n in s[k]) o[n] = (o[n] || 0) + s[k][n]; return o; }, {});
  if (process.env.SHOW) console.log({ goals, held, pass, tepat: [0, 1].map((t) => total((s) => s.tepat[t]) / total((s) => s.pass[t])), operan: all[0].pass, tembakan: jumlah('shots'), gol: jumlah('gol'), long, wide, crowd, ms, scores: all.map((s) => s.goals.join('-')), types: all[0].types });
  assert.ok(goals[0] > 0 && goals[1] > 0 && goals[0] + goals[1] > 1.2 && goals[0] + goals[1] < 6, `gol per laga ${goals}`);
  assert.ok(held > 0.4 && held < 0.6, `penguasaan ${held}`);
  assert.ok(pass.every((v) => v > 0.7 && v < 0.95), `operan sampai ${pass}`);
  assert.ok(long > 25 && long < 45 && wide > 34 && wide < 55, `bentuk tim ${long} x ${wide}`);
  assert.ok(crowd < 5, `berkerumun: ${crowd} orang di sekitar bola`);
  assert.ok(ms < 0.5, `step ${ms} ms`); // batas longgar untuk mesin sibuk; di M4 yang tenang sekitar 0,04 ms
});
