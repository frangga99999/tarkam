// Bola udara: jenis umpan silang dan jenis sundulan, dengan lintasannya masing-masing. Tanpa keadaan laga supaya bisa diuji sendiri.
import { BALL_R, solve } from './bola.js';
const { abs, exp, hypot, max, min, sign } = Math, jepit = (v, a, b) => max(a, min(b, v));

// titik: [meter dari garis gawang, meter ke arah sisi pengumpan]; y: tinggi bola saat tiba; v: laju rata-rata (m/s); putar: + mengambang, - menukik; lengkung: kuatnya belokan bola.
export const SILANG = {
  dekat: { titik: [5.4, 3.3], y: 1.62, v: 21, putar: -0.03, lengkung: 0.12, klip: 'silang' },      // ditusukkan ke tiang dekat
  titik: { titik: [9.5, 0], y: 1.8, v: 18, putar: 0.02, lengkung: 0.24, klip: 'silang' },          // melengkung ke titik penalti
  jauh: { titik: [6.6, -5], y: 1.85, v: 16.5, putar: 0.05, lengkung: 0.3, klip: 'umpan' },         // mengambang ke tiang jauh
  awal: { titik: [8, -1.5], y: 1.6, v: 20, putar: -0.01, lengkung: 0.34, klip: 'silang' },         // dari jauh, sebelum bek sempat berbaris
  mendatar: { titik: [4.6, -0.8], y: 0, v: 19, klip: 'plesing' },                                  // keras menyusur tanah di mulut gawang
  tarik: { titik: [16, 1.5], y: 0, v: 15, klip: 'pass' },                                          // ditarik ke belakang untuk pelari kedua
};
// Pengumpan yang memotong ke dalam memakai kaki seberang: bola membelok ke arah gawang. Yang menyusur garis membelokkannya menjauhi kiper.
export const lintasSilang = (b, ke, t, jenis, { s, dalam = false }) => { const S = SILANG[jenis]; return solve(b, { ...ke, y: S.y }, t, { spin: S.putar, curl: s * sign(b.z) * S.lengkung * (dalam ? -0.8 : 1) }); };

// v: laju dasar (m/s); meleset: sebaran di bidang gawang per meter jarak; y: tinggi yang dituju di garis gawang.
export const SUNDUL = {
  keras: { v: 15, meleset: 0.2, y: 1.1, klip: 'header' },          // kening penuh
  tukik: { v: 14.5, meleset: 0.18, y: 0, klip: 'sundultukik' },         // dipantulkan ke tanah di depan kiper
  lirik: { v: 12, meleset: 0.18, y: 0.9, klip: 'sundullirik' },     // sentuhan pelipis, dibelokkan ke tiang jauh
  terbang: { v: 16.5, meleset: 0.19, y: 0.55, klip: 'sundulterbang' },  // menjatuhkan diri menyambut bola rendah
  lob: { v: 9.5, meleset: 0.11, y: 2, klip: 'sundullirik' },          // melambung di atas kiper yang maju
  mundur: { v: 10.5, meleset: 0.19, y: 1.4, klip: 'sundulmundur' },     // membelakangi gawang: disentil ubun-ubun
  salto: { v: 21, meleset: 0.24, y: 1, klip: 'saltobola' },             // tendangan salto
  sodor: { klip: 'sundulredam' }, lanjut: { klip: 'sundulmundur' },    // untuk teman: diturunkan ke kakinya, atau diteruskan ke depan
  sapu: { klip: 'sundulsapu' },                                       // membuang sejauh mungkin
};
// Memilih sundulan dari keadaan. d: jarak ke gawang lawan; asal: sisi datangnya bola (+1/-1, 0 = bukan umpan silang); kiperMaju: meter kiper dari garisnya; lawanDekat: m; arah: stik [maju, samping] atau null; teman: ada teman yang lebih bebas di depan gawang; bertahan: di dekat gawang sendiri.
export function pilihSundul({ d, z, asal = 0, kiperMaju = 0, searah = false, arah = null, teman = false, bertahan = false, mahir = 0, hadap = 1, tombol = null }, random) {
  if (bertahan) return 'sapu';
  if (d > 16) return teman ? (searah ? 'lanjut' : 'sodor') : 'sapu';
  if (teman && ((arah && arah[0] < -0.35) || (abs(z) > 5.5 && random() < 0.6))) return 'sodor'; // sudutnya sempit: dikembalikan ke tengah
  if (hadap < -0.35 && d < 11) return 'mundur';
  if (tombol && tombol.lama > 0.2 && tombol.tenaga < 0.75 && d < 13) return 'tukik';     // tombol ditekan lebih awal: sempat melenting, bola dihempaskan ke tanah
  if (tombol && tombol.tenaga > 0.6 && d < 14) return 'keras';
  if (kiperMaju > 4.5 && d > 6 && random() < 0.7) return 'lob';
  if (asal && z * asal > 1.2 && d < 9 && random() < 0.65) return 'lirik';                        // di tiang dekat: cukup dibelokkan
  return random() < 0.45 + 0.25 * mahir ? 'tukik' : 'keras';
}
// Lintasan sundulan ke gawang. s: arah serang; x: garis gawang; z: sasaran di garis gawang; tenaga: tambahan laju dari lari, lompatan, dan kekuatan; sulit: 0 = bebas; pas: 0..1 seberapa tepat kening bertemu bola. Bola yang diteruskan ke arah datangnya menyimpan lajunya; yang dibalik harus ditenagai leher.
export function lintasSundul(b, jenis, { s, x, z, tenaga = 0, laju = 0, sulit = 0, mahir = 0, pas = 0.7 }, bell) {
  const S = SUNDUL[jenis], jarak = max(1, hypot(x - b.x, z - b.z)), sebar = S.meleset * jarak * (1 - 0.45 * mahir) * (1 + 0.7 * sulit) * (1.28 - 0.4 * pas), searah = laju > 1 ? (b.vx * (x - b.x) + b.vz * (z - b.z)) / (laju * jarak) : 0, ke = { x, y: max(BALL_R, S.y + 0.09 * jarak * bell()), z: z + sebar * bell() };
  const v = jepit((S.v + tenaga) * (1 - 0.18 * sulit) * (0.86 + 0.2 * pas) + (jenis === 'lob' ? 0 : (0.09 + 0.16 * max(0, searah)) * laju), 7, 25), t = jarak / v;
  if (jenis !== 'tukik') return solve(b, ke, t, { spin: jenis === 'lob' ? 0.03 : 0 });
  const k = 1 - jepit(2.4 / jarak, 0.2, 0.45); // titik pantul sekitar 2,4 m sebelum garis
  return solve(b, { x: b.x + (ke.x - b.x) * k, y: BALL_R, z: b.z + (ke.z - b.z) * k }, t * k, {});
}
// Tendangan salto: bola setinggi kepala, dan gawang di belakang atau di samping badan. hadap: 1 = menghadap gawang.
export function bisaSalto(p, b, hadap, t = 0.34) {
  const x = b.x + b.vx * t - p.x - p.vx * t * 0.5, z = b.z + b.vz * t - p.z - p.vz * t * 0.5, y = b.y + b.vy * t - 4.9 * t * t;
  return hadap < 0.25 && y > 1.3 && y < 2.1 && b.vy < 3 && hypot(x, z) < 0.95;
}
// Sundulan terbang: bola rendah di depan yang tidak terjangkau kaki. Mengembalikan titik temunya sekian detik lagi, atau null.
export function bisaTerbang(p, b, t = 0.22) {
  const x = b.x + b.vx * t - p.x - p.vx * t * 0.6, z = b.z + b.vz * t - p.z - p.vz * t * 0.6, y = b.y + b.vy * t - 4.9 * t * t, d = hypot(x, z);
  return y > 0.45 && y < 1.35 && d > 0.95 && d < 2.1 && x * p.dx + z * p.dz > 0.55 * d ? { x: x / d, z: z / d, d } : null;
}
