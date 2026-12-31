// Semua kamera legenda: pemain selalu di dalam layar, kamera tidak masuk tanah atau keluar pagar, dan putarannya halus.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KAMERA, URUTAN, URUTAN_KIPER, kameraLegenda } from './kamera.js';
import { HALF_X, HALF_Z } from './game.js';

const titik = () => ({ x: 0, y: 0, z: 0, set(x, y, z) { Object.assign(this, { x, y, z }); } });
// Letak titik di layar (-1..1) menurut kamera dari eye ke look.
export function dilayar(eye, look, fov, layar, p) {
  const f = [look.x - eye.x, look.y - eye.y, look.z - eye.z], n = Math.hypot(...f); f.forEach((v, i) => { f[i] = v / n; });
  const h = Math.hypot(f[0], f[2]), r = [-f[2] / h, 0, f[0] / h], u = [-f[1] * r[2], h, f[1] * r[0]], d = [p.x - eye.x, p.y - eye.y, p.z - eye.z], dot = (a) => a[0] * d[0] + a[1] * d[1] + a[2] * d[2], t = Math.tan(fov * Math.PI / 360), depan = dot(f);
  return [dot(r) / depan / t / layar, dot(u) / depan / t, depan];
}
test('kamera legenda', () => {
  for (const jenis of URUTAN.filter((j) => j !== 'mata')) for (const jarak of [0.4, 1, 1.45]) {
    const st = {}, eye = titik(), look = titik(), you = { x: -40, z: 0, dx: 1, dz: 0 }, ball = { x: 0, y: 0.1, z: 0 }; let yaw = null, bola = 0, n = 0;
    for (let i = 0; i < 3600; i++) {
      const t = i / 60, bawa = Math.floor(t / 6) % 2 === 0, a = Math.sin(t * 0.7) * 3; you.dx = Math.cos(a); you.dz = Math.sin(a);
      you.x = 50 * Math.sin(t * 0.13); you.z = 33 * Math.sin(t * 0.21); if (bawa) { ball.x = you.x + you.dx * 0.7; ball.z = you.z + you.dz * 0.7; } else { ball.x += (45 * Math.sin(t * 0.3) - ball.x) * 0.02; ball.z += (30 * Math.cos(t * 0.4) - ball.z) * 0.02; }
      const fov = kameraLegenda(jenis, st, 1 / 60, you, ball, bawa, jarak, 16 / 9, eye, look), ket = `${jenis} x${jarak} t=${t.toFixed(1)}`;
      assert.ok(eye.y > 1 && Number.isFinite(eye.x + eye.z + fov), ket);
      if (KAMERA[jenis].ikut) assert.ok(Math.abs(eye.x) < HALF_X + 9.1 && Math.abs(eye.z) < HALF_Z + 2.7, ket);
      if (yaw !== null) assert.ok(Math.abs(Math.atan2(Math.sin(st.yaw - yaw), Math.cos(st.yaw - yaw))) < 4.1 / 60, `${ket} berputar terlalu cepat`); yaw = st.yaw;
      if (i < 30) continue;
      const [x, y, d] = dilayar(eye, look, fov, 16 / 9, { ...you, y: 1 }); assert.ok(d > 0.5 && Math.abs(x) < 1 && Math.abs(y) < 1, `${ket}: pemain di luar layar ${x.toFixed(2)} ${y.toFixed(2)} ${d.toFixed(1)}`);
      const [bx, by, bd] = dilayar(eye, look, fov, 16 / 9, ball); n++; if (bd > 0 && Math.abs(bx) < 1 && Math.abs(by) < 1) bola++;
    }
    if (process.env.SHOW) console.log(jenis, jarak, 'bola terlihat', (bola / n).toFixed(2));
    assert.ok(bola / n > (jarak < 0.5 || jenis === 'tele' ? 0.5 : 0.7), `${jenis} x${jarak}: bola terlihat ${(bola / n).toFixed(2)}`);
  }
});
test('kamera mistar: kiper dan bola terlihat dari mana pun bola datang, tanpa menembus pagar', () => {
  assert.equal(URUTAN_KIPER[0], 'gawang'); assert.ok(!URUTAN.includes('gawang'));
  for (const jarak of [0.4, 1, 1.45]) { const st = {}, eye = titik(), look = titik(); let lihat = 0, n = 0;
    for (let i = 0; i < 3000; i++) { const t = i / 60, ball = { x: -20 + 26 * Math.sin(t * 0.5), y: 0.1, z: 28 * Math.sin(t * 0.37) }, d = Math.hypot(ball.x + HALF_X, ball.z), you = { x: -HALF_X + (ball.x + HALF_X) / d * 1.6, z: ball.z / d * 1.6, dx: 1, dz: 0 };
      const fov = kameraLegenda('gawang', st, 1 / 60, you, ball, false, jarak, 16 / 9, eye, look); assert.ok(Math.abs(eye.x) < HALF_X + 2.9 && eye.y > 1); if (i < 60) continue; n++;
      const [x, y, k] = dilayar(eye, look, fov, 16 / 9, { ...you, y: 1 }), [bx, by, bk] = dilayar(eye, look, fov, 16 / 9, ball); assert.ok(k > 0.5 && Math.abs(x) < 1 && Math.abs(y) < 1, `kiper di luar layar ${x} ${y}`); if (bk > 0 && Math.abs(bx) < 1 && Math.abs(by) < 1) lihat++; }
    assert.ok(lihat / n > 0.95, `x${jarak}: bola terlihat ${lihat / n}`); }
});
