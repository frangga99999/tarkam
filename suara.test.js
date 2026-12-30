// Bunyi bola dibaca dari gerakannya, dan setiap nama suara yang dipanggil memang ada di berkasnya.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bunyiBola, tegang } from './suara.js';
import { HALF_X } from './game.js';

const b = (o) => ({ x: 0, y: 0.11, z: 0, vx: 0, vy: 0, vz: 0, owner: -1, kiper: false, ...o });
test('bunyi bola', () => {
  assert.equal(bunyiBola(b({ owner: 3 }), b({ vx: 28 }))[0], 'tembak'); assert.equal(bunyiBola(b({ owner: 3 }), b({ vx: 11 }))[0], 'oper');
  assert.equal(bunyiBola(b({ vx: 14 }), b({ owner: 5 }))[0], 'sentuh'); assert.equal(bunyiBola(b({ vx: 20 }), b({ owner: 0, kiper: true }))[0], 'sarung');
  assert.equal(bunyiBola(b({ vx: 9, vy: -5 }), b({ vx: 8, vy: 3 }))[0], 'pantul'); assert.equal(bunyiBola(b({ x: HALF_X, z: 3.6, vx: 22 }), b({ x: HALF_X - 0.1, z: 3.6, vx: -12 }))[0], 'bambu');
  assert.equal(bunyiBola(b({ vx: 12 }), b({ vx: 11.9 })), null); assert.equal(bunyiBola(b({ owner: 3 }), b({ owner: 3 })), null);
  assert.ok(tegang({ x: 48, z: 0 }, true) > 0.9 && tegang({ x: 0, z: 0 }, true) === 0);
});
test('semua contoh suara tersedia', () => {
  const letak = JSON.parse(readFileSync(new URL('./public/suara/suara.json', import.meta.url))), kode = readFileSync(new URL('./suara.js', import.meta.url), 'utf8');
  const dipakai = new Set([...kode.matchAll(/(?:main|di|orang|ulang|ui)\('(\w+)'/g), ...kode.matchAll(/satu\(\[([^\]]+)\]\)/g)].flatMap((m) => m[1].split(',').map((s) => s.replace(/['\s]/g, ''))));
  assert.ok(dipakai.size > 20); for (const n of dipakai) assert.ok(letak[n], `suara ${n} tidak ada`);
});
