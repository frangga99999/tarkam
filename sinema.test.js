import test from 'node:test';
import assert from 'node:assert/strict';
import { PAMUNGKAS, ketinggian } from './pamungkas.js';
import { BIDIK, bidik, bidikDuel, bidikGempar, bidikRicuh, kejar } from './sinema.js';
const sah = (o) => Object.values(o).every((v) => typeof v !== 'number' || Number.isFinite(v)) && o.fov > 5 && o.fov < 110;
test('kamera sinematik: tiap jurus punya bidikan sendiri, selalu sah, dan tidak pernah di bawah tanah', () => {
  for (const jenis of Object.keys(PAMUNGKAS)) { assert.ok(BIDIK[jenis], jenis); for (const tenang of [false, true]) for (let t = 0; t < 8; t += 0.05) for (const s of [-1, 1]) {
    const by = { x: 25 * s, z: 6, dx: s, dz: 0, team: s > 0 ? 0 : 1 }, bola = { x: 26 * s, y: 1 + ketinggian(jenis, t), z: 6 }, P = { jenis, t, by, s, gz: 0, bar: null, lepas: false, x0: 25 * s, z0: 6 }, o = {}; bidik(P, by, bola, tenang, o); assert.ok(sah(o), `${jenis} ${t}: ${JSON.stringify(o)}`); assert.ok(o.ey > 0.05, `${jenis} ${t.toFixed(2)} tinggi ${o.ey}`);
    const k = {}; if (kejar({ ...P, lepas: true, t: t / 3, tikung: { x: 40 * s, y: 0.2, z: 1 } }, bola, tenang, k)) assert.ok(sah(k), `kejar ${jenis} ${t}`);
  } }
});
test('kamera kartu dan amukan: sah selama adegannya, lalu kembali ke kamera biasa', () => {
  const w = { x: 3, z: -4, dx: 0, dz: 1 }, warga = Array.from({ length: 6 }, (_, i) => ({ x: i, z: -30 })), R = { jenis: 'pemain', sisi: -1 };
  for (let t = 0; t < 3.8; t += 0.05) { const o = bidikRicuh({ ...R, t }, w, warga, false, {}); assert.ok(o && sah(o), `${t}`); }
  assert.equal(bidikRicuh({ ...R, t: 5 }, w, warga, false, {}), null); assert.equal(bidikRicuh({ jenis: 'kartu', t: 2.4 }, w, warga, false, {}), null);
});
test('kamera adu tenaga dan gawang terlempar: sah, di atas tanah, dan kiper selalu di depan lensa', () => {
  for (const s of [-1, 1]) for (const tenang of [false, true]) for (let t = 0; t < 2.6; t += 0.05) for (const menang of [false, true]) {
    const k = { x: s * 51.2, z: 1.5 }, bola = { x: s * 50.2, y: 1.32, z: 1.5 }, o = bidikDuel({ duel: { k, t, menang } }, bola, tenang, {}); assert.ok(sah(o) && o.ey > 0.05, JSON.stringify(o));
    const v = [o.lx - o.ex, o.lz - o.ez], w = [k.x - o.ex, k.z - o.ez], sudut = Math.acos((v[0] * w[0] + v[1] * w[1]) / Math.hypot(...v) / Math.hypot(...w)); assert.ok(sudut < 0.55, `${t.toFixed(2)} sudut ${sudut}`);
    const g = bidikGempar(s * 53, 1, t, tenang, {}); assert.ok(sah(g) && g.ey > 0.5 && Math.abs(g.ex) < 52.5);
  }
});
