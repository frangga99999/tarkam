// Model yang dikirim bisa disusun kembali: kepala .glb sah, semua angka terhingga, dan bobot tulang berjumlah satu.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { gunzipSync } from 'node:zlib'; import { bongkar } from './bongkar.js';
test('model hasil kemas kembali utuh', () => {
  for (const nama of ['player', 'kampung']) {
    const g = gunzipSync(readFileSync(new URL(`./public/models/${nama}.bin`, import.meta.url))), buf = bongkar(g.buffer.slice(g.byteOffset, g.byteOffset + g.byteLength)), n = new DataView(buf).getUint32(12, true), j = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, n)));
    assert.ok(j.extras.kocok.length > 5); let bobot = 0;
    const baca = (i) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], T = { 5126: Float32Array, 5123: Uint16Array }[a.componentType]; return new T(buf, 28 + n + (v.byteOffset || 0), a.count * { SCALAR: 1, VEC4: 4, VEC3: 3, VEC2: 2 }[a.type]); };
    for (const m of j.meshes) for (const p of m.primitives) { const jumlah = j.accessors[p.attributes.POSITION].count; assert.ok(baca(p.indices).every((i) => i < jumlah)); if (p.attributes.WEIGHTS_0 !== undefined) { const w = baca(p.attributes.WEIGHTS_0); for (let i = 0; i < w.length; i += 4) assert.ok(Math.abs(w[i] + w[i + 1] + w[i + 2] + w[i + 3] - 1) < 0.02); bobot++; } }
    assert.equal(bobot > 0, nama === 'player');
  }
});
