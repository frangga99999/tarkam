// Hitungan papan taktik tanpa tampilan: kecocokan posisi, ringkasan kekuatan susunan, dan perspektif lapangan. Dipakai papan.js dan diuji di Node.
import { SERANG, TAHAN } from './game.js';
const { min, max, abs, round } = Math, clamp = (v, a, b) => min(b, max(a, v)), rata = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0), berat = (l, w) => l.reduce((a, v, i) => a + v * w[i], 0) / (w.reduce((a, b) => a + b, 0) || 1);

// 1 = posisi aslinya, 0,5 = masih bisa, 0 = salah tempat.
const COCOK = { KP: { KP: 1 }, BK: { BK: 1, BT: 0.5, SY: 0.5 }, BT: { BT: 1, BK: 0.5, GL: 0.5 }, GL: { GL: 1, BT: 0.5, SY: 0.5 }, GS: { GL: 1, SY: 0.5, PY: 0.5 }, SY: { SY: 1, GL: 0.5, PY: 0.5, BK: 0.5 }, PY: { PY: 1, SY: 0.5, GL: 0.5 } };
export const cocok = (posisi, peran) => COCOK[posisi]?.[peran] ?? 0;

export const ASPEK = { serang: 'Serangan', tahan: 'Pertahanan', lebar: 'Lebar', tenaga: 'Tenaga', rapat: 'Kerapatan', alur: 'Alur bola' };
const SARAN = { serang: 'Majukan satu gelandang atau pasang penyerang dengan tembakan bagus.', tahan: 'Tambah bek, atau turunkan garis pertahanan.', lebar: 'Tarik satu pemain ke tepi supaya lawan melebar.', tenaga: 'Ganti pemain yang lelah, atau kurangi tekanan.', rapat: 'Jarak antarlini terlalu renggang; dekatkan gelandang.', alur: 'Isi lini tengah dengan pengumpan yang baik.' };
// daftar: [{ role, depth, side, kartu, stamina }] tanpa kiper. Hasil: enam nilai 0-100, yang terkuat, yang terlemah, dan sarannya.
export function ringkasTaktik(daftar, { serang, tahan }) {
  const S = SERANG[serang], T = TAHAN[tahan], d = daftar.map((p) => clamp(p.depth, 0, 1)), k = (n) => daftar.map((p) => p.kartu[n]), tengah = d.map((v) => max(0.05, 1 - abs(v - 0.5) * 2)), lini = [...d].sort((a, b) => a - b), renggang = max(...lini.slice(1).map((v, i) => v - lini[i]));
  const maju = d.filter((v) => v > 0.6).length, mundur = d.filter((v) => v < 0.25).length, kiri = min(...daftar.map((p) => p.side)), kanan = max(...daftar.map((p) => p.side));
  const n = {
    serang: berat(k('SHO').map((v, i) => (v + k('PAC')[i]) / 2), d.map((v) => v ** 2 + 0.02)) + (maju - 3) * 5 + (S.dorong * 1.2), tahan: berat(k('DEF'), d.map((v) => (1 - v) ** 2 + 0.02)) + (mundur - 4) * 5 - abs(T.garis) * 0.25 + (T.tekan - 1) * 3,
    lebar: 26 * (kanan - kiri) * S.lebar + 14 * min(1, daftar.filter((p) => abs(p.side) > 0.68).length / 4) + 6, tenaga: rata(k('PHY')) * 0.45 + 55 * rata(daftar.map((p) => p.stamina)) - (T.tekan - 1) * 12 - (S.lari - 1) * 6,
    rapat: 96 - 95 * max(0, renggang - 0.12) - (T.rapat - 0.86) * 40, alur: berat(k('PAS').map((v, i) => v * 0.65 + k('DRI')[i] * 0.35), tengah) + (daftar.filter((p) => p.role === 'GL').length - 3) * 4 + (S.sabar - 1) * 8,
  };
  for (const a in n) n[a] = round(clamp(n[a], 5, 99)); const urut = Object.keys(n).sort((a, b) => n[b] - n[a]); return { nilai: n, kuat: urut[0], lemah: urut.at(-1), saran: SARAN[urut.at(-1)] };
}

// Lapangan dilihat dari belakang gawang sendiri. v: 0 garis gawang sendiri, 1 garis gawang lawan; s: -1..1 kiri ke kanan. Hasil dalam pecahan kotak papan.
const K = 0.62, UJUNG = 1 / (1 + K), ATAS = 0.17, BAWAH = 0.985, LEBAR = 0.94;
export const skala = (v) => 1 / (1 + K * v);
export const proyeksi = (v, s) => ({ x: 0.5 + (s * LEBAR / 2) * skala(v), y: BAWAH - (BAWAH - ATAS) * (1 - skala(v)) / (1 - UJUNG), skala: skala(v) });
export function balik(x, y) { const q = 1 - (BAWAH - y) / (BAWAH - ATAS) * (1 - UJUNG); return { v: (1 / q - 1) / K, s: (x - 0.5) / (LEBAR / 2 * q) }; }
// Tempat dalam formasi (depth, side) ke letak di papan, dan sebaliknya.
export const kePapan = (depth, side) => proyeksi(0.2 + 0.64 * depth, side * 0.84);
export const dariPapan = (x, y) => { const { v, s } = balik(x, y); return { depth: clamp((v - 0.2) / 0.64, -0.05, 1), side: clamp(s / 0.84, -1, 1) }; };
