// Karier legenda yang tersimpan di browser: satu pemain, musim lima laga dengan klasemen enam kampung, target pelatih, poin latihan, pindah kampung, dan bursa pemain antarmusim.
// Hitungannya murni, supaya bisa diuji. Laga kampung lain diundi dari benih karier, jadi klasemen selalu sama tanpa perlu disimpan.
import { KAMPUNG, latihanBagi, pemainAsli, naikkan, namaKu } from './tim.js';
const SIMPAN = 'tarkam-karier', { min, max, round } = Math;
export const MUSIM = 5, BATAS = 15, LEPAS = 25, ANDALAN = 75, BURSA = 4; // laga per musim; kenaikan terbesar tiap kelompok status; kepercayaan pelatih: di bawah LEPAS dicoret di akhir musim, mulai ANDALAN dapat poin latihan tambahan; pertukaran pemain tiap jeda musim
const jepit = (v, lo, hi) => min(hi, max(lo, v)), bulat = (v, lo, hi, baku = lo) => (Number.isFinite(v) ? jepit(round(v), lo, hi) : baku);
// Angka 0..1 yang selalu sama untuk masukan yang sama.
function undi(...n) { let h = 2166136261; for (const v of n) { h = Math.imul(h ^ v, 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15; } return (h >>> 0) / 4294967296; }

// asal: kampung tempat ia mulai (menentukan rupa dan status dasarnya); k: kampung yang dibela sekarang. Nomor punggungnya tetap.
// susunan: siapa memakai nomor apa di mana (lihat pindahkan di tim.js); bursa: pertukaran sebelum musim ini, [nomor, kampung, kampung].
export const karierBaru = (k, num, benih = 0) => ({ k, asal: k, num, benih, naik: {}, poin: 0, percaya: 50, musim: 1, hasil: [], susunan: {}, bursa: [], riwayat: [], juara: 0, main: 0, gol: 0, jumlah: 0 });
export const pemainKarier = (c) => ({ ...naikkan(pemainAsli(c.asal, c.num), c.naik), k: c.k, ...(namaKu() && { nama: namaKu() }) });
const usai = (c) => c.hasil.length === MUSIM, lain = (c) => KAMPUNG.map((_, k) => k).filter((k) => k !== c.k);
// Lawan berikutnya: kampung yang belum ditemui musim ini; urutannya bergeser tiap musim.
export function lawanBerikut(c) { const geser = (c.musim + (usai(c) ? 1 : 0) - 1) * 2, L = lain(c); return L.map((_, i) => L[(i + geser) % L.length]).find((k) => usai(c) || !c.hasil.some(([h]) => h === k)); }

// ---- klasemen ----
const kekuatan = (c, k) => Array.from({ length: 11 }, (_, i) => pemainAsli(c.susunan[i + 1]?.[k] ?? k, i + 1).nilai).reduce((a, b) => a + b, 0) / 11; // sebelas pertama musim ini
export const unggulan = (c) => { const n = KAMPUNG.map((_, k) => kekuatan(c, k)); return KAMPUNG.map((_, k) => k).sort((a, b) => n[b] - n[a]); }; // dari yang terkuat
// Lima pekan yang membuat semua kampung bertemu tepat sekali; pekan mana yang dipakai mengikuti siapa lawan Anda.
const PEKAN = Array.from({ length: 5 }, (_, r) => [[5, r], [(r + 1) % 5, (r + 4) % 5], [(r + 2) % 5, (r + 3) % 5]]);
function golUndian(lambda, u) { let n = 0, p = Math.exp(-lambda), s = p; while (u > s && n < 7) { n++; p *= lambda / n; s += p; } return n; }
export const skorLain = (c, a, b) => { const beda = (kekuatan(c, a) - kekuatan(c, b)) * 0.09; return [golUndian(1.5 * Math.exp(beda), undi(c.benih, c.musim, a, b, 1)), golUndian(1.5 * Math.exp(-beda), undi(c.benih, c.musim, a, b, 2))]; };
export function klasemen(c) {
  const T = KAMPUNG.map((_, k) => ({ k, main: 0, menang: 0, seri: 0, kalah: 0, masuk: 0, kemasukan: 0, poin: 0 }));
  const catatSkor = (a, b, x, y) => { for (const [t, m, n] of [[T[a], x, y], [T[b], y, x]]) { t.main++; t.masuk += m; t.kemasukan += n; if (m > n) { t.menang++; t.poin += 3; } else if (m === n) { t.seri++; t.poin++; } else t.kalah++; } };
  for (const [lawan, x, y] of c.hasil) {
    catatSkor(c.k, lawan, x, y);
    for (const [a, b] of PEKAN.find((p) => p.some((q) => q.includes(c.k) && q.includes(lawan)))) if (a !== c.k && b !== c.k) catatSkor(a, b, ...skorLain(c, a, b));
  }
  return T.sort((a, b) => b.poin - a.poin || (b.masuk - b.kemasukan) - (a.masuk - a.kemasukan) || b.masuk - a.masuk || a.k - b.k);
}
export const peringkat = (c) => klasemen(c).findIndex((t) => t.k === c.k) + 1;
export const juaraMusim = (c) => usai(c) && peringkat(c) === 1;

// ---- pelatih ----
// Target satu laga, menurut posisi dan kuatnya lawan. Yang dihitung (operan, tembakan, rebutan) mengikuti lama babak.
const TUGAS = { KP: ['tangkap', 'umpan', 'tangkap', 'hasil', 'rapat', 'nilai'], BK: ['rebut', 'umpan', 'rapat', 'hasil'], BT: ['rebut', 'rapat', 'umpan', 'hasil'], GL: ['umpan', 'rebut', 'nilai', 'hasil'], GS: ['asis', 'umpan', 'gol', 'nilai'], SY: ['kecoh', 'tembak', 'gol', 'nilai'], PY: ['gol', 'tembak', 'nilai', 'hasil'] };
const DASAR = { rebut: 2, umpan: 10, tembak: 3, kecoh: 1, tangkap: 3 }, DASAR_KIPER = { ...DASAR, umpan: 3 };
export function targetLaga(c, babak = 240, lawan = lawanBerikut(c)) {
  const musim = c.musim + (usai(c) ? 1 : 0), kiper = c.num === 1, dasar = kiper ? DASAR_KIPER : DASAR, pilihan = TUGAS[pemainAsli(c.asal, c.num).posisi], jenis = pilihan[Math.floor(undi(c.benih, musim, c.hasil.length % MUSIM, 7) * pilihan.length)], lama = babak >= 600;
  if (jenis === 'hasil') return { jenis: kekuatan(c, c.k) >= kekuatan(c, lawan) ? 'menang' : 'takKalah', n: 0 };
  return { jenis, n: jenis === 'nilai' ? 7 : jenis === 'rapat' ? (kiper ? max(1, round(3 * babak / 240)) : lama ? 2 : 1) : dasar[jenis] ? max(1, round(dasar[jenis] * babak / 240)) : lama ? 2 : 1 };
}
export const teksTarget = ({ jenis, n }) => ({ gol: `Cetak ${n} gol`, asis: `Beri ${n} umpan matang yang jadi gol`, tembak: `Lepaskan ${n} tembakan`, rebut: `Rebut bola ${n} kali`, tangkap: `Tangkap atau tepis ${n} tembakan`, umpan: `${n} operan sampai ke teman`, kecoh: `Kecoh lawan ${n} kali dengan gerak tipu`, nilai: `Nilai rapor minimal ${n},0`, rapat: `Kebobolan paling banyak ${n} gol`, menang: 'Menangkan laga ini', takKalah: 'Jangan sampai kalah' }[jenis]);
export const tercapai = ({ jenis, n }, { skor: [a, b], nilai, stat }) => ({ nilai: round(nilai * 10) / 10 >= n, rapat: b <= n, menang: a > b, takKalah: a >= b }[jenis] ?? stat[jenis] >= n);
export const kemajuan = ({ jenis, n }, stat) => (jenis in stat ? `${min(n, stat[jenis])}/${n}` : '');
// Target semusim: kampung kuat dituntut lebih tinggi; yang terlemah cukup tidak jadi juru kunci.
export const targetMusim = (c) => min(5, unggulan(c).indexOf(c.k) + 1);
export const sebutanPercaya = (v) => (v < LEPAS ? 'Terancam dicoret' : v < 50 ? 'Diawasi' : v < ANDALAN ? 'Dipercaya' : 'Andalan pelatih');
// Poin latihan dari satu laga: nilai rapor, gol (paling banyak 2), dan kemenangan. Target dan kepercayaan pelatih menambahnya di catat().
export const upah = ({ skor: [a, b], stat, nilai }) => (nilai >= 8 ? 3 : nilai >= 7 ? 2 : nilai >= 6 ? 1 : 0) + min(2, stat.gol) + (a > b ? 1 : 0);

// laga: { lawan, skor, nilai, stat, babak }. Hasil: [karier baru, laporan untuk layar akhir laga].
export function catat(c, laga) {
  if (usai(c)) c = musimBaru(c);
  const { skor, nilai, stat, babak, lawan = lawanBerikut(c) } = laga, target = targetLaga(c, babak, lawan), kena = tercapai(target, laga);
  const n = { ...c, hasil: [...c.hasil, [lawan, ...skor, stat.gol, round(nilai * 10) / 10]], main: c.main + 1, gol: c.gol + stat.gol, jumlah: c.jumlah + nilai };
  let poin = upah(laga) + (kena ? 2 : 0) + (c.percaya >= ANDALAN ? 1 : 0), percaya = c.percaya + (kena ? 10 : -8) + jepit(round((nilai - 6.5) * 3), -6, 6), akhir = null;
  if (usai(n)) {
    const tempat = peringkat(n), penuh = tempat <= targetMusim(n); akhir = { tempat, penuh }; percaya += penuh ? 15 : -15; if (penuh) poin += 3; if (tempat === 1) n.juara++;
    n.riwayat = [...c.riwayat, [n.musim, n.k, tempat, n.hasil.reduce((s, h) => s + h[3], 0)]].slice(-20);
  }
  n.percaya = jepit(percaya, 0, 100); n.poin = c.poin + poin; return [n, { poin, target, kena, akhir }];
}

// ---- latihan ----
export const bisaLatih = (c, g) => c.poin > 0 && (c.naik[g] || 0) < BATAS && pemainKarier(c).kartu[g] < 97;
export const latih = (c, g) => (bisaLatih(c, g) ? { ...c, poin: c.poin - 1, naik: { ...c.naik, [g]: (c.naik[g] || 0) + 1 } } : c);

// ---- pindah kampung, hanya di antara dua musim ----
export const dicoret = (c) => usai(c) && c.percaya < LEPAS;
// Kampung kuat menuntut nilai rapor lebih tinggi. Yang dicoret selalu punya setidaknya satu kampung yang mau menampung.
export function tawaran(c) {
  if (!usai(c)) return [];
  const rata = c.hasil.reduce((s, h) => s + h[4], 0) / MUSIM, urut = unggulan(c), calon = urut.filter((k) => k !== c.k), minat = calon.filter((k) => rata + undi(c.benih, c.musim, k, 11) * 0.8 - 0.4 >= 7.3 - 0.3 * urut.indexOf(k)).slice(0, 3);
  return minat.length || !dicoret(c) ? minat : [calon.at(-1)];
}
const bertukar = (s, num, a, b) => { const isi = [...(s[num] || KAMPUNG.map((_, k) => k))]; [isi[a], isi[b]] = [isi[b], isi[a]]; return { ...s, [num]: isi }; };
// Pemain kampung lain yang bisa Anda usulkan menjelang musim depan: lebih baik dari pemakai nomor yang sama di kampung Anda. Makin dipercaya pelatih, makin besar lompatan mutunya. Paling banyak tiga, dari yang paling menguntungkan.
export function incaran(c) {
  if (!usai(c) || dicoret(c)) return [];
  const isi = (n, k) => pemainAsli(c.susunan[n]?.[k] ?? k, n), batas = 2 + c.percaya / 12;
  return Array.from({ length: 11 }, (_, i) => i + 1).filter((n) => n !== c.num).flatMap((num) => {
    const keluar = isi(num, c.k), [b] = lain(c).map((dari) => ({ num, dari, masuk: isi(num, dari), keluar })).filter((o) => o.masuk.nilai > keluar.nilai && o.masuk.nilai <= keluar.nilai + batas).sort((x, y) => y.masuk.nilai - x.masuk.nilai);
    return b ? [b] : [];
  }).sort((x, y) => (y.masuk.nilai - y.keluar.nilai) - (x.masuk.nilai - x.keluar.nilai) || x.num - y.num).slice(0, 3);
}
// Jeda musim: beberapa pemain dari sebelas pertama bertukar kampung, satu di antaranya selalu melibatkan kampung Anda: yang Anda usulkan (usul: nomor punggung dari incaran), atau pilihan pengurus. Lalu Anda sendiri pindah ke k, kalau ada tawarannya.
export function musimBaru(c, k = c.k, usul = 0) {
  if (!usai(c) || (k !== c.k && !tawaran(c).includes(k))) return c;
  const pilihan = k === c.k ? incaran(c).find((o) => o.num === usul) : null, u = (...n) => undi(c.benih, c.musim, 23, ...n), nomor = Array.from({ length: 11 }, (_, i) => i + 1).filter((n) => n !== c.num).sort((a, b) => (b === pilihan?.num) - (a === pilihan?.num) || u(a) - u(b)).slice(0, BURSA);
  let susunan = c.susunan; const bursa = nomor.map((num, i) => { const a = i ? Math.floor(u(num, 1) * 6) : k, b = !i && pilihan ? pilihan.dari : (a + 1 + Math.floor(u(num, 2) * 5)) % 6; susunan = bertukar(susunan, num, a, b); return [num, a, b]; });
  if (k !== c.k) susunan = bertukar(susunan, c.num, c.k, k);
  return { ...c, k, susunan, bursa, musim: c.musim + 1, hasil: [], percaya: k === c.k ? c.percaya : 50 };
}
// Berita bursa untuk layar karier: siapa pindah dari mana ke mana, ditulis dari sisi kampung Anda kalau terlibat.
export const kabarBursa = (c) => c.bursa.map(([num, a, b]) => { if (b === c.k) [a, b] = [b, a]; const orang = (k) => pemainAsli(c.susunan[num]?.[k] ?? k, num); return { num, kita: a === c.k, ke: a, masuk: orang(a), dari: b, keluar: orang(b) }; });

// Isi penyimpanan bisa rusak atau diubah orang: setiap angka diperiksa, yang tidak masuk akal dianggap tidak ada karier. Simpanan lama (tanpa asal, percaya, dan riwayat) tetap terbaca.
export function periksa(c) {
  if (!c || !KAMPUNG[c.k] || !(c.num >= 1 && c.num <= 11) || !Number.isInteger(c.num)) return null;
  const angka = (v) => bulat(Number(v), 0, 1e6), deret = (a, panjang) => (Array.isArray(a) ? a : []).filter((h) => Array.isArray(h) && h.length === panjang && h.every(Number.isFinite));
  const k = Number(c.k), asal = KAMPUNG[c.asal] ? Number(c.asal) : k; let susunan = Object.fromEntries(Object.entries(c.susunan || {}).filter(([n, s]) => n >= 1 && n <= 16 && Array.isArray(s) && s.length === KAMPUNG.length && KAMPUNG.every((_, i) => s.includes(i))));
  const kini = susunan[c.num]?.indexOf(asal) ?? asal; if (kini !== k) susunan = bertukar(susunan, c.num, kini, k); // Anda selalu ada di kampung yang Anda bela
  return { k, asal, num: c.num, susunan, bursa: deret(c.bursa, 3).filter(([n, a, b]) => n >= 1 && n <= 11 && KAMPUNG[a] && KAMPUNG[b] && a !== b).slice(0, BURSA), benih: angka(c.benih), naik: Object.fromEntries(Object.keys(latihanBagi(c.num)).map((g) => [g, bulat(Number(c.naik?.[g]), 0, BATAS)])), poin: angka(c.poin), percaya: bulat(c.percaya, 0, 100, 50), musim: max(1, angka(c.musim)), juara: angka(c.juara), main: angka(c.main), gol: angka(c.gol), jumlah: max(0, Number(c.jumlah) || 0),
    hasil: deret(c.hasil, 5).filter((h, i, a) => KAMPUNG[h[0]] && h[0] !== k && a.findIndex((q) => q[0] === h[0]) === i), riwayat: deret(c.riwayat, 4).filter((h) => KAMPUNG[h[1]]).slice(-20) };
}
export function muatKarier() { try { return periksa(JSON.parse(localStorage.getItem(SIMPAN))); } catch { return null; } }
export function simpanKarier(c) { try { localStorage.setItem(SIMPAN, JSON.stringify(c)); return true; } catch { return false; } }
