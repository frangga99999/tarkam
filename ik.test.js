import test from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three';
import { jangkau, lunak } from './ik.js'; import { NAMA_WAJAH, geser, raut } from './ekspresi.js';
const lengan = () => { const r = new THREE.Group(), [a, b, c] = [0, 1, 2].map(() => new THREE.Bone()); r.add(a); a.add(b); b.add(c); b.position.set(0.28, 0, 0.02); c.position.set(0.26, 0, 0); a.position.set(0.18, 1.4, 0); r.rotation.y = 0.7; r.updateMatrixWorld(true); return [r, a, b, c]; };
test('IK dua tulang sampai ke sasaran, mempertahankan telapak, dan melunak di ujung jangkauan', () => {
  let n = 7; const acak = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 200; i++) {
    const [, a, b, c] = lengan(), A = a.getWorldPosition(new THREE.Vector3()), t = A.clone().add(new THREE.Vector3(acak() - 0.5, acak() - 0.5, acak() - 0.5).normalize().multiplyScalar(0.12 + 0.36 * acak())), w0 = c.getWorldQuaternion(new THREE.Quaternion());
    assert.ok(jangkau(a, b, c, t) < 2e-3, `sasaran ${i}`); assert.ok(c.getWorldQuaternion(new THREE.Quaternion()).angleTo(w0) < 1e-3); assert.ok(Math.abs(b.getWorldPosition(new THREE.Vector3()).distanceTo(A) - Math.hypot(0.28, 0.02)) < 1e-4, 'tulang tidak memanjang');
  }
  const [, a, b, c] = lengan(), jauh = jangkau(a, b, c, new THREE.Vector3(9, 1, 0)); assert.ok(jauh > 8 && !c.quaternion.toArray().some(Number.isNaN)); assert.ok(lunak(5, 1) < 1 && lunak(0.5, 1) === 0.5);
});
test('bentuk wajah: hanya bagian depan yang bergerak, rahang membuka tepat di garis katup, normal tetap satuan', () => {
  for (const nama of NAMA_WAJAH.slice(1)) { let besar = 0; for (let y = 1.56; y < 1.78; y += 0.004) for (let x = -0.07; x <= 0.07; x += 0.005) { const r = geser(nama, [x, y, 0.09], [0, 0, 1]); if (!r) continue; besar = Math.max(besar, Math.hypot(...r[0])); assert.ok(Math.abs(Math.hypot(r[1][0], r[1][1], 1 + r[1][2]) - 1) < 1e-6); } assert.ok(besar > 0.002 && besar < 0.018, `${nama} ${besar}`); assert.equal(geser(nama, [0, 1.65, -0.08], [0, 0, -1]), null); }
  assert.equal(geser('rahang', [0, 1.6372, 0.1], [0, 0, 1]), null); assert.ok(geser('rahang', [0, 1.632, 0.1], [0, 0, 1])[0][1] < -0.011); assert.equal(geser('sengir', [-0.026, 1.6355, 0.088], [0, 0, 1]), null);
  assert.ok(raut({ action: 'hook' }, 0).geram === 1 && raut({ action: 'celebrate' }, 0).senyum > 0.9 && raut({ action: 'blown' }, 0).nyeri > 0.5);
});
