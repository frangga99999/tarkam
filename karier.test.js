// Karier: klasemen, target pelatih, latihan, pindah kampung, dan simpanan lama atau rusak tidak merusak permainan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { karierBaru, catat, latih, bisaLatih, lawanBerikut, pemainKarier, periksa, klasemen, peringkat, targetLaga, teksTarget, tercapai, kemajuan, targetMusim, tawaran, incaran, musimBaru, kabarBursa, dicoret, unggulan, BATAS, BURSA } from './karier.js';
import { KAMPUNG, pemain, rupaPemain, pindahkan, julukkan, rapikanNama } from './tim.js';
import { createGame } from './game.js';

const stat = (o) => ({ gol: 0, asis: 0, tembak: 0, rebut: 0, umpan: 0, kecoh: 0, tangkap: 0, ...o });
const laga = (o) => ({ skor: [2, 1], nilai: 7.4, babak: 240, ...o, stat: stat(o?.stat ?? { gol: 1 }) });
const musim = (c, o) => { for (let i = 0; i < 5; i++) [c] = catat(c, laga(o)); return c; };

test('satu musim bertemu kelima kampung lain, lalu musim baru dimulai', () => {
  let c = karierBaru(2, 10); const lawan = new Set([4]); [c] = catat(c, laga({ lawan: 4 })); // laga pertama: lawan pilihan sendiri
  for (let i = 0; i < 4; i++) { lawan.add(lawanBerikut(c)); [c] = catat(c, laga()); }
  assert.equal(lawan.size, 5); assert.ok(!lawan.has(2)); assert.equal(c.juara, 1, 'lima kali menang pasti juara'); assert.equal(c.musim, 1); assert.deepEqual(c.riwayat, [[1, 2, 1, 5]]);
  const berikut = lawanBerikut(c); [c] = catat(c, laga({ skor: [0, 3], stat: {}, nilai: 5 })); assert.equal(c.hasil[0][0], berikut); assert.equal(c.musim, 2); assert.equal(c.hasil.length, 1); assert.equal(c.juara, 1); assert.equal(c.main, 6); assert.equal(c.gol, 5);
});
test('klasemen: semua kampung bermain sama banyak, tiap pasangan bertemu sekali, dan hasilnya tetap', () => {
  for (let k = 0; k < 6; k++) for (let benih = 0; benih < 20; benih++) {
    let c = karierBaru(k, 9, benih); assert.ok(klasemen(c).every((t) => t.main === 0));
    for (let i = 1; i <= 5; i++) { [c] = catat(c, laga({ skor: [i % 3, 1] })); const T = klasemen(c); assert.ok(T.every((t) => t.main === i && t.menang + t.seri + t.kalah === i && t.poin === t.menang * 3 + t.seri)); assert.equal(T.reduce((s, t) => s + t.masuk - t.kemasukan, 0), 0); for (let j = 1; j < 6; j++) assert.ok(T[j - 1].poin >= T[j].poin); }
    assert.deepEqual(klasemen(periksa(JSON.parse(JSON.stringify(c)))), klasemen(c));
  }
  const juara = new Set(); for (let b = 0; b < 60; b++) juara.add(klasemen(musim(karierBaru(0, 9, b), { skor: [0, 3] }))[0].k); assert.ok(juara.size >= 3, 'juaranya tidak selalu kampung yang sama');
});
test('target pelatih sesuai posisi, bisa dicapai, dan mengubah kepercayaan serta poin latihan', () => {
  const jenis = new Set(); for (let num = 2; num <= 11; num++) for (let b = 0; b < 40; b++) { const t = targetLaga(karierBaru(b % 6, num, b)); jenis.add(t.jenis); assert.ok(teksTarget(t), t.jenis); assert.ok(tercapai(t, laga({ skor: [5, 0], nilai: 9, stat: { gol: 3, asis: 3, tembak: 9, rebut: 9, umpan: 40, kecoh: 9 } })), t.jenis); assert.ok(!tercapai(t, laga({ skor: [0, 5], nilai: 4, stat: {} })), t.jenis); assert.ok(!(num <= 5 && ['gol', 'asis', 'kecoh'].includes(t.jenis))); }
  assert.equal(jenis.size, 10); assert.equal(kemajuan({ jenis: 'umpan', n: 10 }, stat({ umpan: 14 })), '10/10'); assert.equal(kemajuan({ jenis: 'menang', n: 0 }, stat()), '');
  const c = karierBaru(0, 6, 3); assert.ok(targetLaga({ ...c, benih: 1 }, 120).n <= targetLaga({ ...c, benih: 1 }, 600).n);
  const bagus = laga({ skor: [5, 0], nilai: 9, stat: { gol: 1, umpan: 40, rebut: 9 } }), [a, la] = catat(c, bagus), [b, lb] = catat(c, laga({ skor: [0, 5], nilai: 4, stat: {} })); assert.ok(la.kena && !lb.kena); assert.equal(la.poin, 3 + 1 + 1 + 2); assert.equal(lb.poin, 0); assert.ok(a.percaya > 60 && b.percaya < 40);
  assert.equal(catat({ ...c, percaya: 80 }, bagus)[1].poin, la.poin + 1, 'andalan pelatih dapat satu poin lagi');
});
test('latihan menaikkan status, ada batasnya, dan dipakai di lapangan', () => {
  let c = { ...karierBaru(0, 9), poin: 4 }; const awal = pemain(0, 9); c = latih(latih(c, 'PAC'), 'PAC'); assert.equal(c.poin, 2); const p = pemainKarier(c); assert.ok(p.kartu.PAC >= awal.kartu.PAC + 1 && p.s.aks > awal.s.aks); assert.equal(pemain(0, 9).kartu.PAC, awal.kartu.PAC, 'kartu asli tidak berubah');
  const g = createGame(0, { tim: [0, 1], legenda: 9, naik: c.naik }); assert.equal(g.players[g.me].s.aks, p.s.aks); for (const n of Object.keys(stat())) assert.equal(g.statku[n], 0);
  c = { ...c, poin: 99 }; for (let i = 0; i < 40; i++) c = latih(c, 'DEF'); assert.equal(c.naik.DEF, BATAS); assert.equal(bisaLatih(c, 'DEF'), false); assert.equal(bisaLatih({ ...c, poin: 0 }, 'SHO'), false);
});
test('tawaran kampung lain datang di akhir musim, dan yang dicoret selalu punya tujuan', () => {
  let c = karierBaru(3, 8, 5); assert.deepEqual(tawaran(catat(c, laga())[0]), []); assert.equal(musimBaru(c, 1), c, 'tidak bisa pindah di tengah musim');
  assert.equal(tawaran(musim(c, { nilai: 9 })).length, 3); assert.ok(!tawaran(musim(c, { nilai: 9 })).includes(3)); const urut = unggulan(c); assert.equal(targetMusim(karierBaru(urut[0], 8)), 1); assert.equal(targetMusim(karierBaru(urut[5], 8)), 5);
  const buruk = musim(c, { skor: [0, 4], nilai: 4, stat: {} }); assert.ok(dicoret(buruk)); assert.equal(tawaran(buruk).length, 1); assert.notEqual(tawaran(buruk)[0], 3);
});
test('pindah kampung: rupa, nama, nomor, dan status ikut; pemain yang digantikan pindah ke kampung lama', () => {
  let c = { ...musim(karierBaru(0, 10, 2), { nilai: 9 }), naik: { SHO: 6 } }; const ke = tawaran(c)[0], sebelum = pemainKarier(c), penghuni = pemain(ke, 10); c = musimBaru(c, ke);
  assert.equal(c.k, ke); assert.equal(c.asal, 0); assert.equal(c.musim, 2); assert.equal(c.hasil.length, 0); assert.equal(c.percaya, 50); assert.notEqual(lawanBerikut(c), ke);
  const p = pemainKarier(c); assert.equal(p.nama, sebelum.nama); assert.deepEqual(p.kartu, sebelum.kartu); assert.equal(p.k, ke);
  try {
    pindahkan(c.susunan); assert.equal(pemain(ke, 10).nama, sebelum.nama); assert.equal(rupaPemain(ke, 10)[0], sebelum.nama); assert.equal(pemain(0, 10).nama, penghuni.nama); assert.equal(rupaPemain(0, 10)[0], penghuni.nama);
    const g = createGame(0, { tim: [ke, 0], legenda: 10, naik: c.naik }); assert.equal(g.players[g.me].s.fin, p.s.fin); assert.equal(g.profil.nama, sebelum.nama);
  } finally { pindahkan(); }
  assert.equal(pemain(0, 10).nama, sebelum.nama); assert.equal(pemain(ke, 10), penghuni);
});
test('bursa: tiap jeda musim pemain bertukar kampung, regu tetap lengkap, Anda tidak ikut terseret', () => {
  let c = karierBaru(1, 9, 31); const semula = unggulan(c), geser = new Set();
  for (let m = 2; m < 22; m++) {
    const lalu = c = musim(c, { nilai: 5 }), T = klasemen(c); c = musimBaru(c); assert.equal(c.musim, m); assert.equal(c.k, 1); assert.deepEqual(klasemen(lalu), T); assert.equal(c.percaya, lalu.percaya);
    assert.equal(c.bursa.length, BURSA); assert.equal(new Set(c.bursa.map(([n]) => n)).size, BURSA); assert.ok(c.bursa.every(([n, a, b]) => n !== 9 && a !== b)); assert.equal(kabarBursa(c).filter((b) => b.kita).length >= 1, true);
    for (const b of kabarBursa(c)) { assert.notEqual(b.masuk.nama, b.keluar.nama); assert.equal(b.masuk.posisi, b.keluar.posisi); }
    pindahkan(c.susunan); try { for (let n = 1; n <= 16; n++) assert.equal(new Set(KAMPUNG.map((_, k) => pemain(k, n).nama + rupaPemain(k, n)[0])).size, new Set(KAMPUNG.map((_, k) => rupaPemain(k, n)[0])).size); assert.equal(pemain(1, 9).nama, pemainKarier(c).nama); } finally { pindahkan(); }
    assert.deepEqual(periksa(JSON.parse(JSON.stringify(c))).susunan, c.susunan); geser.add(unggulan(c).join());
  }
  assert.ok(geser.size > 5 && !geser.has(undefined) && semula.length === 6, 'peta kekuatan berubah');
});
test('usulan pemain: pilihan Anda yang datang, mutunya dibatasi kepercayaan pelatih, yang tidak sah diabaikan', () => {
  let ada = 0; for (let k = 0; k < 6; k++) for (const nilai of [6, 9]) {
    const c = musim(karierBaru(k, 9, 40 + k), { nilai }), L = incaran(c); assert.ok(L.length <= 3); assert.deepEqual(incaran({ ...c, hasil: [] }), []); ada += L.length;
    for (const o of L) {
      assert.ok(o.num !== 9 && o.masuk.nilai > o.keluar.nilai && o.masuk.nilai - o.keluar.nilai <= 2 + c.percaya / 12); const n = musimBaru(c, k, o.num), b = kabarBursa(n)[0];
      assert.deepEqual([b.kita, b.num, b.masuk.nama, b.keluar.nama, b.dari], [true, o.num, o.masuk.nama, o.keluar.nama, o.dari]); assert.equal(n.bursa.length, BURSA); assert.equal(new Set(n.bursa.map(([x]) => x)).size, BURSA); assert.deepEqual(periksa(JSON.parse(JSON.stringify(n))).susunan, n.susunan);
    }
    assert.deepEqual(musimBaru(c, k, 9), musimBaru(c)); assert.deepEqual(musimBaru(c, k, 99), musimBaru(c)); for (const ke of tawaran(c)) assert.deepEqual(musimBaru(c, ke, L[0]?.num), musimBaru(c, ke), 'yang pindah tidak ikut mengusulkan');
  }
  assert.ok(ada > 12, `usulan ${ada}`);
});
test('simpanan lama tetap terbaca; yang rusak ditolak atau dirapikan', () => {
  for (const x of [null, {}, { k: 9, num: 9 }, { k: 0, num: 0 }, { k: 0, num: 12 }, { k: 0, num: 'a' }]) assert.equal(periksa(x), null);
  const c = periksa({ k: 1, num: 7, naik: { PAC: 999, SHO: 'x' }, poin: -4, percaya: 900, hasil: [[0, 1, 2, 0, 6], [0, 5, 5, 5, 5], [1, 1, 1, 1, 1], 'rusak', [77, 0, 0, 0, 0]], riwayat: [[1, 9, 1, 1], 4] }); assert.equal(c.naik.PAC, BATAS); assert.equal(c.naik.SHO, 0); assert.equal(c.poin, 0); assert.equal(c.musim, 1); assert.equal(c.percaya, 100); assert.equal(c.hasil.length, 1); assert.deepEqual(c.riwayat, []);
  const lama = periksa({ k: 0, num: 10, naik: { PAC: 2 }, poin: 6, musim: 1, hasil: [[1, 2, 1, 2, 8.1]], juara: 0, main: 1, gol: 2, jumlah: 8.1 }); assert.equal(lama.asal, 0); assert.equal(lama.percaya, 50); assert.equal(lama.poin, 6); assert.equal(lama.naik.PAC, 2); assert.equal(klasemen(lama).find((t) => t.k === 0).poin, 3); assert.deepEqual(lama.susunan, {});
  const pernahPindah = periksa({ k: 5, asal: 0, num: 10, musim: 2 }); assert.deepEqual(pernahPindah.susunan[10], [5, 1, 2, 3, 4, 0]); assert.deepEqual(periksa({ k: 1, num: 7, susunan: { 3: [0, 0, 2, 3, 4, 5], 99: [1, 0, 2, 3, 4, 5], 4: [1, 0, 2, 3, 4, 5] }, bursa: [[4, 0, 1], [4, 0, 0], 'x'] }).bursa, [[4, 0, 1]]);
  const d = musim(karierBaru(3, 5, 77)); assert.deepEqual(periksa(JSON.parse(JSON.stringify(d))), { ...d, naik: { PAC: 0, SHO: 0, PAS: 0, DRI: 0, DEF: 0, PHY: 0 } });
});

test('nama pilihan: dibersihkan, dipakai di kartu dan punggung kaus, dan tidak menempel ke pemain lain', () => {
  assert.equal(rapikanNama('<img src=x onerror=1>'), 'IMG SRCX ONE'); assert.equal(rapikanNama('  José   "Bom"  '), 'JOSE BOM '); for (const v of [null, 5, {}, ['A'], undefined]) assert.equal(rapikanNama(v), '');
  const asli = pemain(2, 9).nama; try { pindahkan({}, julukkan(2, 9, 'si petir')); assert.equal(pemain(2, 9).nama, 'SI PETIR'); assert.equal(rupaPemain(2, 9)[0], 'SI PETIR'); assert.notEqual(pemain(2, 10).nama, 'SI PETIR'); assert.notEqual(pemain(1, 9).nama, 'SI PETIR'); assert.deepEqual(julukkan(2, 9, ' <> '), {}); } finally { pindahkan(); }
  assert.equal(pemain(2, 9).nama, asli);
});
test('karier sebagai kiper: target, latihan status kiper, dan simpanannya', () => {
  let c = karierBaru(1, 1); const jenis = new Set(); for (let i = 0; i < 60; i++) { const t = targetLaga({ ...c, benih: i }); jenis.add(t.jenis); assert.ok(teksTarget(t) && t.n >= 0); }
  assert.ok(jenis.has('tangkap') && jenis.has('rapat') && !jenis.has('gol')); assert.ok(tercapai({ jenis: 'tangkap', n: 3 }, laga({ stat: { tangkap: 3 } })));
  c = { ...c, poin: 2 }; const awal = pemainKarier(c); c = latih(c, 'REF'); const p = pemainKarier(c); assert.equal(p.kartu.REF, awal.kartu.REF + 1); assert.ok(p.s.REF > awal.s.REF && p.nilai >= awal.nilai); assert.equal(c.poin, 1);
  const q = periksa(JSON.parse(JSON.stringify(c))); assert.equal(q.num, 1); assert.equal(q.naik.REF, 1); assert.ok(!('PAC' in q.naik));
  const g = createGame(0, { tim: [1, 0], legenda: 1, naik: c.naik }); assert.equal(g.me, 0); assert.ok(g.kunci && g.players[0].keeper); assert.equal(g.players[0].s.REF, p.s.REF);
  c = musimBaru(musim(c, { stat: { tangkap: 4 } })); assert.equal(c.musim, 2); assert.equal(pemainKarier(c).num, 1);
});
