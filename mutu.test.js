import test from 'node:test'; import assert from 'node:assert/strict'; import { createLaju, createMutu } from './mutu.js';
test('resolusi turun saat berat, naik saat longgar, dan tidak bolak-balik', () => {
  const m = createMutu(1.5, 0.75, 2); let ubah = 0; for (let t = 0; t < 120; t++) for (let i = 0; i < 60; i++) if (m.ukur(m.ratio > 1.1 ? 1 / 40 : 1 / 60)) ubah++;
  assert.ok(m.ratio <= 1.1 && m.ratio >= 0.75, `ratio ${m.ratio}`); assert.ok(ubah < 9, `berubah ${ubah} kali`);
  const n = createMutu(1, 0.6, 1.25); for (let i = 0; i < 3000; i++) n.ukur(1 / 60); assert.equal(n.ratio, 1.25);
});
test('selang yang dihaluskan lebih rata tetapi tetap sesuai jam', () => {
  const l = createLaju(); let jam = 0, laga = 0, kasar = 0, halus = 0, a0 = 1 / 60, b0 = 1 / 60; for (let i = 0; i < 3000; i++) { const dt = 1 / 60 + (i % 2 ? 0.004 : -0.004), h = l(dt); jam += dt; laga += h; if (i > 50) { kasar += Math.abs(dt - a0); halus += Math.abs(h - b0); } a0 = dt; b0 = h; }
  assert.ok(Math.abs(jam - laga) < 0.05); assert.ok(halus < kasar * 0.3, `${halus} vs ${kasar}`);
});
