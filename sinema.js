// Kamera sinematik jurus pamungkas. Tiap jurus punya urutan bidikan sendiri; hitungan murni tanpa Three.js supaya bisa diuji. main.js memasangnya ke kamera.
import { DUEL, PAMUNGKAS, dorongan, ketinggian } from './pamungkas.js';
import { GOAL_H, HALF_X, HALF_Z } from './game.js';
const { hypot, atan2, cos, sin, exp, min, max, abs, PI } = Math, clamp = (v, lo, hi) => max(lo, min(hi, v)), lerp = (a, b, t) => a + (b - a) * t, RAD = PI / 180;

// Satu bidikan: [sampai detik, sasaran, sudut, jarak, tinggi kamera, tinggi sasaran, lensa, rebah]. Angka berpasangan = bergerak dari yang pertama ke yang kedua.
// sudut: 0 = tepat di depan wajahnya, 90 = dari samping (sisi kamera siaran), 180 = dari belakang. Tinggi sasaran 'bola' mengikuti bola.
export const BIDIK = {
  topan: [[0.42, 'kaki', [22, 40], [2.6, 2.1], [0.22, 0.3], [0.35, 0.6], 44, [6, 2]], [0.86, 'badan', [70, 150], [5.2, 4.3], [3.6, 2.2], [1, 1.1], 42, [0, -6]], [1.3, 'badan', [128, 96], [4.8, 3.9], [0.3, 0.7], [1.5, 1.75], [48, 40], [-8, 4]]],
  api: [[0.58, 'wajah', [20, 6], [2.0, 1.5], [1.25, 1.35], [1.42, 1.38], [34, 28], [0, 3]], [1.02, 'badan', [104, 82], [4.4, 3.5], [0.45, 0.6], [1.05, 1.15], 40, 0], [1.26, 'kaki', [14, 5], [3.4, 2.3], [0.24, 0.18], [0.5, 0.35], [56, 50], [-9, -14]]],
  seribu: [[0.5, 'kaki', [60, 74], [2.4, 2.2], [0.5, 0.8], [0.6, 0.9], 40, 0], [0.98, 'badan', [80, 200], [4.6, 4.2], [2.9, 1.6], [1.1, 1.1], 42, [5, -5]], [1.36, 'wajah', [28, 8], [2.3, 3.1], [1.1, 0.9], [1.3, 1.05], [32, 44], [0, 6]]],
  laser: [[0.46, 'kaki', [40, 26], [2.1, 1.8], [0.5, 0.7], [0.55, 0.85], 38, 0], [0.98, 'badan', [60, 118], [5.6, 4.6], [0.5, 0.9], [1.1, 1.1], [46, 38], [10, 0]], [1.34, 'bola', [186, 178], [4.2, 3.0], [1.9, 1.45], [1.1, 1.0], [58, 46], 0]],
  atom: [[0.4, 'badan', [12, 30], [3.2, 3.6], [1.1, 0.5], [1, 1.1], 40, 0], [0.84, 'bola', [38, 60], [3.6, 4.0], [0.16, 0.2], 'bola', [56, 62], [-6, -12]], [1.32, 'badan', [100, 70], [4.6, 3.8], [6.8, 4.4], [2.2, 2.5], [48, 44], [14, 4]]],
  badai: [[0.44, 'badan', [16, 34], [3.4, 3.0], [0.3, 0.4], [0.9, 1], 44, [4, 0]], [0.95, 'badan', [150, 30], [5.4, 4.2], [2.6, 0.8], [1.1, 1.1], [44, 50], [-6, 6]]],
  tapi: [[0.46, 'kaki', [48, 34], [2.6, 2.3], [0.3, 0.5], [0.5, 0.9], 42, [0, 4]], [1.04, 'badan', [30, 122], [4.4, 5.2], [1.5, 0.35], [1.1, 1.5], 44, [0, -7]], [1.32, 'badan', [96, 88], [4.6, 4.0], [0.4, 1.0], [1.4, 1.7], [50, 42], [-10, -4]], [1.5, 'bola', [88, 84], [2.9, 2.5], [1.7, 1.9], 'bola', [46, 40], [8, 14]]],
  hapi: [[0.46, 'kaki', [40, 28], [2.5, 2.2], [0.35, 0.45], [0.5, 0.8], 42, 0], [1.0, 'wajah', [8, 24], [1.8, 2.3], [0.5, 0.7], [0.95, 1.05], [38, 34], [4, 0]], [1.36, 'badan', [120, 70], [5.2, 4.4], [0.2, 0.5], [1.2, 2.3], [54, 48], [-12, 0]], [1.56, 'bola', [52, 40], [2.9, 2.3], [2.9, 2.75], 'bola', [44, 34], [6, 12]]],
  listrik: [[0.44, 'kaki', [30, 52], [2.4, 2.0], [0.2, 0.35], [0.3, 0.6], [50, 42], [-6, 0]], [0.8, 'bola', [70, 110], [2.2, 1.7], [0.9, 1.25], 'bola', [40, 34], [0, 8]], [1.16, 'badan', [172, 128], [5.6, 4.4], [3.2, 1.4], [1.1, 1.2], [50, 44], [-14, -4]], [1.42, 'badan', [66, 80], [4.2, 3.2], [0.25, 0.4], [1.0, 0.9], [54, 44], [10, 16]]],
  dewa: [[0.62, 'badan', [64, 44], [3.4, 2.7], [0.5, 0.9], [0.8, 1], 40, 0], [1.02, 'badan', [10, 2], [2.4, 1.7], [0.3, 0.35], [0.9, 0.7], [44, 36], [0, 5]], [1.42, 'badan', [30, 60], [5, 7.5], [-0.6, -5], [1.4, 1.6], [62, 70], [-10, 4]], [1.9, 'badan', [150, 210], [6.5, 5], [5, 2.6], [1, 0.2], [58, 52], [6, -8]],
    [2.75, 'badan', [118, 60], [10, 5.4], [3.4, 1.8], [0.9, 1.0], [46, 40], [16, 2]], [3.4, 'wajah', [30, 8], [2.7, 1.9], [1.5, 1.45], [1.35, 1.45], [34, 30], [-4, 2]], [4.12, 'badan', [196, 150], [6.6, 5.2], [-1.6, 2.2], [1.1, 0.9], [54, 48], [-14, 0]], [4.6, 'bola', [74, 40], [4.2, 2.4], [1.7, 0.6], 'bola', [50, 38], [6, -10]]],
};
// Sesudah lepas: tiap jurus mengikuti bolanya dari sudut yang berbeda, lalu pindah ke gawang menjelang bola tiba. [bagian terakhir untuk kamera gawang, gaya kejar]
const KEJAR = { topan: [0.42, 'samping'], api: [0.4, 'belakang'], seribu: [0.55, 'depan'], laser: [0, 'belakang'], atom: [0, 'tinggi'], tapi: [0.45, 'samping'], hapi: [0.42, 'depan'], dewa: [0.3, 'meteor'], listrik: [0.4, 'samping'] };
const halus = (u) => u * u * (3 - 2 * u), angka = (v, u) => (Array.isArray(v) ? lerp(v[0], v[1], u) : v);

// Mengisi out { ex, ey, ez, lx, ly, lz, fov, rebah, potong }. potong: nomor bidikan; berganti berarti kamera melompat, bukan menyapu.
export function bidik(P, by, bola, tenang, out) {
  const J = PAMUNGKAS[P.jenis], daftar = BIDIK[P.jenis], h = ketinggian(P.jenis, P.t); let i = 0; while (i < daftar.length - 1 && P.t >= daftar[i][0]) i++;
  if (tenang && !J.langit) i = daftar.findIndex((b) => b[1] === 'badan'); // gerak dikurangi: satu bidikan badan yang nyaris diam
  const [sampai, sasaran, sudut, jauh, mata, tuju, lensa, rebah] = daftar[i], mulai = i && !(tenang && !J.langit) ? daftar[i - 1][0] : 0, u = tenang ? 0.5 : halus(clamp((P.t - mulai) / (sampai - mulai), 0, 1));
  const hadap = atan2(by.dz, by.dx), sisi = sin(hadap + 1.2) >= sin(hadap - 1.2) ? 1 : -1, a = hadap + sisi * angka(sudut, u) * RAD, d = angka(jauh, u), depan = sasaran === 'kaki' ? 0.4 : sasaran === 'wajah' ? 0.1 : 0.2;
  const lx = sasaran === 'bola' ? lerp(by.x, bola.x, 0.7) : by.x + by.dx * depan, lz = sasaran === 'bola' ? lerp(by.z, bola.z, 0.7) : by.z + by.dz * depan;
  let ex = lx + cos(a) * d, ez = lz + sin(a) * d;
  if (h < 1) { // di lapangan: tidak menembus pagar, gawang, atau tanah
    if (abs(ez) > HALF_Z + 2) ez = 2 * lz - ez; if (abs(ex) > HALF_X - 0.8) ex = 2 * lx - ex;
  }
  return Object.assign(out, { ex, ey: max(0.14, angka(mata, u) + h), ez, lx, ly: (tuju === 'bola' ? bola.y - (h > 1 ? h : 0) : angka(tuju, u)) + h, lz, fov: angka(lensa, u), rebah: tenang ? 0 : angka(rebah, u) * RAD * sisi, potong: i });
}

// Wasit mengangkat kartu, lalu (kalau ricuh) warga melompati pagar. null = kamera biasa.
export function bidikRicuh(R, wasit, warga, tenang, out) {
  const t = tenang ? 1.2 : R.t, a = atan2(wasit.dz, wasit.dx), s = wasit.z > 0 ? -1 : 1; // dari sisi yang lapang
  if (R.t < 2.3) {
    const dekat = t > 0.66, u = halus(clamp(dekat ? (t - 0.66) / 1.6 : t / 0.66, 0, 1)), sudut = a + s * (dekat ? lerp(0.42, 0.16, u) : lerp(0.95, 0.7, u)), d = dekat ? lerp(2.5, 2.1, u) : lerp(5, 4.2, u);
    return Object.assign(out, { ex: wasit.x + cos(sudut) * d, ey: dekat ? 0.95 : 1.5, ez: wasit.z + sin(sudut) * d, lx: wasit.x, ly: dekat ? lerp(1.62, 1.76, u) : 1.2, lz: wasit.z, fov: dekat ? 42 : 38, rebah: tenang || !dekat ? 0 : 0.07 * s, potong: dekat ? 31 : 30 });
  }
  if (R.jenis === 'kartu' || R.t > 3.9 || !R.sisi) return null;
  const h = R.hewan?.[0]; if (h && (h.jenis === 'ayam' || h.jenis === 'kambing')) { // rendah di depan hewannya, mundur bersama larinya
    const u = halus(clamp((R.t - 2.3) / 1.6, 0, 1)), besar = h.jenis === 'kambing' ? 1.5 : 1; return Object.assign(out, { ex: h.x + (1.5 - 0.7 * u) * besar, ey: 0.4 * besar + 0.35 * u, ez: h.z - R.sisi * lerp(3.1, 2.3, u) * besar, lx: h.x, ly: 0.48 * besar, lz: h.z, fov: 46, rebah: tenang ? 0 : 0.05 * sin(R.t * 8), potong: 33 });
  }
  const w = warga[2], u = halus(clamp((R.t - 2.3) / 1.6, 0, 1)); // rendah di depan rombongan, mundur bersama larinya
  return Object.assign(out, { ex: w.x + 3.2 - 1.5 * u, ey: 0.7 + 0.5 * u, ez: w.z - R.sisi * lerp(5.5, 4.6, u), lx: w.x, ly: 1.15, lz: w.z, fov: lerp(46, 52, u), rebah: tenang ? 0 : 0.05 * sin(R.t * 9), potong: 32 });
}

// Mengikuti bola yang sudah lepas. null kalau jurus itu tidak punya bidikan lagi.
export function kejar(P, bola, tenang, out) {
  if (!P.lepas || !P.dari || !P.ke || !(P.tiba > 0)) return null;
  const [akhir, gaya] = KEJAR[P.jenis] || [0.4, 'belakang'], s = Math.sign(P.ke.x - P.dari.x) || 1, u = clamp(P.t / P.tiba, 0, 1.2), dx = P.ke.x - P.dari.x, dz = P.ke.z - P.dari.z, n = hypot(dx, dz) || 1, ux = dx / n, uz = dz / n, luar = uz * s + 1 > 0 ? 1 : -1;
  if (!tenang && u > 1 - akhir) { // dari samping gawang: bola datang membesar ke arah kamera
    const k = clamp((u - 1 + akhir) / akhir, 0, 1);
    return Object.assign(out, { ex: s * (HALF_X - 1.1), ey: 0.7 + 0.5 * k, ez: P.ke.z > 0 ? -5.6 : 5.6, lx: lerp(bola.x, s * HALF_X, 0.25 * k), ly: lerp(max(0.4, bola.y), GOAL_H / 2, 0.5 * k), lz: lerp(bola.z, P.ke.z, 0.3 * k), fov: lerp(34, 58, k), rebah: 0.06 * s, potong: 21 });
  }
  const besar = tenang ? 1.6 : 1, j = { belakang: 5.2, samping: 1.2, depan: -6.4, tinggi: 11, meteor: 7 }[gaya] * besar, y = { belakang: 1.7, samping: 1.5, depan: 1.1, tinggi: 7.5, meteor: 3.6 }[gaya] * besar, w = { belakang: 1.3, samping: 7.2, depan: 2.4, tinggi: 5, meteor: 2.8 }[gaya] * besar;
  const ex = clamp(bola.x - ux * j - uz * w * luar, 1 - HALF_X, HALF_X - 1), ez = clamp(bola.z - uz * j + ux * w * luar * (ux > 0 ? 1 : -1), -HALF_Z - 1, HALF_Z + 1.5);
  return Object.assign(out, { ex, ey: max(0.35, bola.y * (gaya === 'tinggi' ? 0.6 : 0.9) + y), ez, lx: bola.x + ux * 2.4, ly: max(0.3, bola.y * 0.94 + (gaya === 'meteor' ? -1.4 : 0)), lz: bola.z + uz * 2.4, fov: lerp(62, 50, min(1, u)), rebah: tenang ? 0 : 0.09 * sin(u * 5) * s, potong: 20 });
}

// Adu tenaga di depan gawang: wajah kiper di balik bola, mengitari keduanya, benturan dari dekat, lalu rendah dari belakang gawang saat salah satunya menyerah.
// [sampai detik, sudut terhadap arah ke gawang, jarak, tinggi kamera, tinggi sasaran, sasaran (0 = bola, 1 = kiper), lensa, rebah]
const ADU = [[0.55, [126, 116], [3.1, 2.5], [0.9, 1.05], [1.32, 1.42], 0.7, [44, 36], [0, 5]], [1.25, [96, 40], [4.9, 3.9], [0.35, 0.8], [1.15, 1.2], 0.4, [48, 42], [-9, -3]], [1.85, [92, 80], [2.7, 2.2], [0.75, 0.95], [1.3, 1.34], 0.35, [46, 38], [6, 15]], [DUEL, [34, 14], [4.4, 5.2], [0.4, 0.55], [1.15, 1.3], 0.45, [50, 60], [-6, 0]]];
export function bidikDuel(P, bola, tenang, out) {
  const { k, t } = P.duel, s = k.x > 0 ? 1 : -1; let i = 0; while (i < ADU.length - 1 && t >= ADU[i][0]) i++; if (tenang) i = 1;
  const [sampai, sudut, jauh, mata, tuju, kiper, lensa, rebah] = ADU[i], mulai = i && !tenang ? ADU[i - 1][0] : 0, u = tenang ? 0.5 : halus(clamp((t - mulai) / (sampai - mulai), 0, 1)), sisi = bola.z > 0 ? -1 : 1, a = angka(sudut, u) * RAD, d = angka(jauh, u), getar = tenang ? 0 : 0.012 + 0.02 * u * (i === 2);
  const lx = lerp(bola.x, k.x, kiper), lz = lerp(bola.z, k.z, kiper), ex = clamp(lx + s * cos(a) * d, -HALF_X - 1.6, HALF_X + 1.6);
  return Object.assign(out, { ex: ex + getar * sin(t * 83), ey: angka(mata, u) + getar * sin(t * 71), ez: lz + sisi * sin(a) * d, lx: lx + 0.12 * s * dorongan(P.duel), ly: angka(tuju, u), lz, fov: angka(lensa, u), rebah: tenang ? 0 : angka(rebah, u) * RAD * sisi, potong: 40 + i });
}
// Gol dari jurus: gawangnya terlempar dan orang di sekitarnya terhempas, dilihat dari kotak penalti.
export function bidikGempar(x, z, t, tenang, out) {
  const s = x > 0 ? 1 : -1, sisi = z > 0 ? -1 : 1, u = tenang ? 0.4 : halus(clamp(t / 2.4, 0, 1));
  return Object.assign(out, { ex: s * (HALF_X - lerp(8, 11, u)), ey: lerp(1.0, 2.6, u), ez: sisi * lerp(5, 7.6, u), lx: s * (HALF_X + lerp(0.4, 2.6, u)), ly: lerp(1.3, 2.2, u), lz: 0.4 * z, fov: lerp(46, 56, u), rebah: tenang ? 0 : 0.05 * sisi * (1 - u), potong: 50 });
}
