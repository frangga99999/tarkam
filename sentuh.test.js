import test from 'node:test';
import assert from 'node:assert/strict';
import { BAKU, TATA, bacaStik, rapikan } from './sentuh.js';
test('stik layar: diam di tengah, arah satuan, sprint hanya kalau didorong penuh', () => {
  const diam = bacaStik(0.05, 0.02, true, false); assert.equal(Math.hypot(diam.x, diam.z), 0);
  for (let a = 0; a < 6.3; a += 0.3) { const o = bacaStik(1.4 * Math.cos(a), 1.4 * Math.sin(a), true, false); assert.ok(Math.abs(Math.hypot(o.x, o.z) - 1) < 1e-9 && o.lari); assert.ok(!bacaStik(Math.cos(a), Math.sin(a), true, false).lari); }
  assert.ok(bacaStik(1.15, 0, true, true).lari, 'tetap lari sampai benar-benar ditarik'); assert.ok(!bacaStik(1.5, 0, false, false).lari);
});
test('setelan kontrol dari penyimpanan dibersihkan: isi rusak kembali ke bawaan, angka dijepit', () => {
  for (const v of [null, 5, 'x', [], { ukuran: 'besar', tombol: 7 }]) assert.deepEqual(rapikan(v), BAKU);
  const o = rapikan({ ukuran: 99, jelas: -4, kidal: true, asing: 1, tombol: { [Object.keys(TATA)[0]]: { x: 1e9, y: NaN }, __proto__x: {} } }); assert.ok(o.ukuran < 3 && o.jelas > 0 && o.kidal === true); assert.ok(!('asing' in o)); assert.ok(!('__proto__x' in o.tombol)); assert.ok(JSON.stringify(o).length < 400);
});
