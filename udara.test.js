import test from 'node:test'; import assert from 'node:assert/strict';
import { BALL_R, fly } from './bola.js'; import { SILANG, SUNDUL, bisaTerbang, lintasSilang, lintasSundul, pilihSundul } from './udara.js';
const terbang = (b, t) => { for (let i = 0; i < Math.round(t * 240); i++) fly(b, 1 / 240); return b; };
test('umpan silang: tiap jenis tiba setinggi yang diminta, dan yang memotong ke dalam membelok ke sisi lain', () => {
  const b = { x: 44, y: BALL_R, z: 27 }; for (const [jenis, S] of Object.entries(SILANG)) { if (!S.y) continue; const ke = { x: 52.5 - S.titik[0], z: S.titik[1] }, t = Math.hypot(ke.x - b.x, ke.z - b.z) / S.v, akhir = terbang({ ...b, ...lintasSilang(b, ke, t, jenis, { s: 1 }) }, t); assert.ok(Math.hypot(akhir.x - ke.x, akhir.z - ke.z) < 0.5 && Math.abs(akhir.y - S.y) < 0.4, `${jenis} ${JSON.stringify(akhir)}`); }
  const tengah = (dalam) => { const ke = { x: 43, z: 0 }; return terbang({ ...b, ...lintasSilang(b, ke, 1.5, 'titik', { s: 1, dalam }) }, 0.75).x; }; assert.ok(Math.abs(tengah(true) - tengah(false)) > 0.4);
});
test('sundulan: jenisnya mengikuti keadaan dan bolanya menuju gawang', () => {
  const r = (v) => () => v; assert.equal(pilihSundul({ d: 60, z: 0, bertahan: true }, r(0.5)), 'sapu'); assert.equal(pilihSundul({ d: 10, z: 0, kiperMaju: 6 }, r(0.5)), 'lob'); assert.equal(pilihSundul({ d: 6, z: 3, asal: 1 }, r(0.3)), 'lirik');
  assert.equal(pilihSundul({ d: 8, z: -7, teman: true }, r(0.3)), 'sodor'); assert.equal(pilihSundul({ d: 25, z: 0, teman: true, searah: true }, r(0.3)), 'lanjut'); assert.equal(pilihSundul({ d: 9, z: 0 }, r(0.2)), 'tukik'); assert.equal(pilihSundul({ d: 9, z: 0 }, r(0.9)), 'keras');
  for (const [jenis, S] of Object.entries(SUNDUL)) { if (!S.v) continue; const b = { x: 43, y: 1.8, z: 1 }, f = lintasSundul(b, jenis, { s: 1, x: 52.5, z: 2.5 }, () => 0), q = { ...b, ...f }; let pantul = false; for (let i = 0; i < 700 && q.x < 52.5; i++) { fly(q, 1 / 240); pantul ||= q.y < BALL_R + 0.02; } assert.ok(q.x >= 52.5 && Math.abs(q.z - 2.5) < 0.7 && q.y < 2.4, `${jenis} ${q.x} ${q.y} ${q.z}`); assert.equal(pantul, jenis === 'tukik', jenis); }
  assert.ok(bisaTerbang({ x: 0, z: 0, vx: 0, vz: 0, dx: 1, dz: 0 }, { x: 1.5, y: 1.1, z: 0, vx: 0, vy: 0, vz: 0 })); assert.equal(bisaTerbang({ x: 0, z: 0, vx: 0, vz: 0, dx: 1, dz: 0 }, { x: 0.5, y: 1.1, z: 0, vx: 0, vy: 0, vz: 0 }), null);
});
test('kontak bola: kaki dan sentuhan dipilih dari keadaan', async () => {
  const { pilihKontak: P, KONTAK, tendang } = await import('./tembak.js'), { fly } = await import('./bola.js'), dasar = { d: 12, tenaga: 0.5, gaya: '' };
  assert.deepEqual(P(dasar), { kaki: 1, kontak: 'sisi' }); assert.equal(P({ ...dasar, kuat: -1 }).kaki, -1); assert.equal(P({ ...dasar, tekan: 1 }).kontak, 'colek'); assert.equal(P({ ...dasar, y: 0.8 }).kontak, 'voli');
  assert.equal(P({ ...dasar, d: 24, tenaga: 0.9, acak: 0.9 }).kontak, 'tukik'); assert.equal(P({ ...dasar, d: 24, tenaga: 0.6, jauh: 0.3 }).kontak, 'goyang'); assert.equal(P({ ...dasar, arah: 0.8, lengkung: 0.6 }).kontak, 'luar'); assert.equal(P({ ...dasar, arah: 0.8, lengkung: -0.5 }).kaki, -1);
  const tiba = (o) => { const b = { x: 30, y: 0.14, z: 0, vx: 0, vy: 0, vz: 0 }; Object.assign(b, tendang(b, 1, { aimZ: 0.5, power: 0.6, ...o }, 0, 0, false, () => 0)); let top = 0; while (b.x < 52.8) { fly(b, 1 / 240); top = Math.max(top, b.y); } return [b.y, b.z, top]; };
  for (const kontak of Object.keys(KONTAK)) if (kontak !== 'goyang') { const [y, z] = tiba({ kontak }); assert.ok(y > 0.3 && y < 2.4 && Math.abs(z - 1.53) < 0.25, `${kontak} ${y} ${z}`); }
  assert.ok(tiba({ kontak: 'tukik' })[2] > tiba({ kontak: 'kura' })[2] + 0.2, 'menukik: naik dulu, lalu jatuh'); assert.ok(tiba({ rendah: true })[0] < 0.5); assert.ok(Math.abs(tiba({ kontak: 'goyang' })[1] - 1.53) > 0.02);
});
