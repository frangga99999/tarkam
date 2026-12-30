// Mesin tembakan, terpisah dari mesin operan. Operan (aim, bestPass, planPass di game.js) mencari teman; tembakan selalu mencari gawang lawan,
// ke mana pun badan atau tombol arah menghadap. Tombol arah hanya memilih sudutnya.
import { BALL_R, solve } from './bola.js';
import { HALF_X, GOAL_HALF } from './game.js';
const { hypot, abs, sign, min, max } = Math, clamp = (v, lo, hi) => max(lo, min(hi, v)), lerp = (a, b, t) => a + (b - a) * t;

// siap: ancang-ancang (detik). laju (m/s) dan tinggi di garis gawang (m) pada tenaga 0 dan 1. sebar: kali sebaran dasar, tegak: bagiannya yang ke atas-bawah. tepi: jarak bidikan dari tiang (m).
// putar: + putaran balik, - menukik. merah: lewat tenaga ini bola melambung di atas mistar.
export const GAYA = {
  '': { siap: 0.14, laju: [18, 33], tinggi: [0.3, 2.2], sebar: 1, tegak: 0.45, tepi: 0.6, putar: 0, merah: 0.82, klip: 'kick' },
  curl: { siap: 0.16, laju: [18.5, 27], tinggi: [0.5, 2], sebar: 0.72, tegak: 0.45, tepi: 0.42, putar: 0, merah: 0.82, klip: 'plesing' }, // plesing: pelan, akurat, melengkung ke sudut
  drive: { siap: 0.17, laju: [23, 35], tinggi: [0.25, 0.5], sebar: 1.1, tegak: 0.12, tepi: 0.5, putar: -0.09, merah: 1, klip: 'drive' }, // kencang dan rendah, menukik
  chip: { siap: 0.2, laju: [18, 18], tinggi: [1.5, 1.5], sebar: 1, tegak: 0.45, tepi: 0.6, putar: 0.1, merah: 1, klip: 'umpan' }, // mencungkil bola melewati kiper
};
const KOLOM = [-1, -0.72, -0.4, 0, 0.4, 0.72, 1];

// Bagian gawang yang paling terbuka. Tiap kolom dinilai dari kiper, yang masih sempat menjangkau selama bola terbang, dan dari badan lain di jalurnya.
// mau: sudut yang diminta tombol (-1..1); di bawah 0,25 berarti bebas memilih. Hasil: aimZ dan buka (0..1).
export function sudut(ball, s, foes, mau = 0, gaya = '', laju = 25) {
  let best = null;
  for (const k of KOLOM) {
    const x = s * HALF_X - ball.x, z = k * (GOAL_HALF - GAYA[gaya].tepi) - ball.z, d = hypot(x, z) || 1, ux = x / d, uz = z / d;
    let buka = 1;
    for (const f of foes) {
      const fx = f.x - ball.x, fz = f.z - ball.z, along = fx * ux + fz * uz, jauh = abs(fx * uz - fz * ux);
      if (along < 0.3 || along > d + 0.5) continue;
      if (f.keeper) buka *= clamp((jauh - 0.4) / (0.8 + 4.2 * min(along / laju, 0.6)), 0.12, 1); else if (jauh < 0.75) buka *= 0.4;
    }
    const nilai = buka - (abs(mau) > 0.25 ? 1.2 * abs(k - sign(mau) * max(0.72, abs(mau))) : 0.12 * (1 - abs(k)));
    if (!best || nilai > best.nilai) best = { aimZ: k, buka, nilai };
  }
  return best;
}

export const tenagaOtomatis = (d) => clamp(0.32 + d * 0.013, 0.35, 0.72);

// Kecepatan awal bola. sulit: 0 = nyaman. dasar: sebaran dasar penendangnya (radian). pagar: ada pagar betis yang harus dilewati.
// kuat: pengali laju dari status tenaga tembakan.
export function tendang(ball, s, { aimZ, power = 0, gaya = '', kuat = 1, tinggi }, sulit, dasar, pagar, bell) {
  const G = GAYA[gaya], x = s * (HALF_X + 0.3), z = aimZ * (GOAL_HALF - G.tepi), d = hypot(x - ball.x, z - ball.z), pw = power || tenagaOtomatis(d);
  const lebih = max(0, pw - G.merah) / 0.18, v = kuat * (power || gaya ? lerp(...G.laju, pw) : clamp(19 + d * 0.4, 21, 29)), loose = d * dasar * G.sebar * (tinggi ? 0.7 : 1) * (1 + 0.8 * (sulit + 1.4 * lebih));
  const high = (tinggi ?? (power || gaya ? lerp(...G.tinggi, pw) : 0.4 + 0.8 * abs(aimZ))) + 1.7 * lebih;
  const t = gaya === 'chip' ? 0.75 + d / 22 : d / v * (1 + 0.0045 * d) * (pagar && gaya !== 'drive' ? 1.3 : 1), curl = gaya === 'curl' ? -(sign(aimZ) || 1) * s * 0.42 * clamp(d / 20, 0.45, 1) / t : 0;
  return { ...solve(ball, { x, y: max(BALL_R + 0.03, high + loose * G.tegak * bell()), z: z + loose * bell() }, t, { curl, spin: G.putar }), curl, spin: G.putar };
}

// Terlalu jauh untuk menembak: bola dihantam ke depan gawang lawan, sejauh tenaganya. arah (-1..1) memilih sisinya.
export function hantam(ball, s, arah, power, sulit, bell) {
  const x = s * (HALF_X - 9) - ball.x, z = arah * 13 - ball.z, d = hypot(x, z) || 1, r = min(d, 34 + 22 * (power || 0.45)), t = 0.95 + r / 25, meleset = r * 0.05 * (1 + sulit);
  const to = { x: ball.x + x / d * r + meleset * bell(), y: BALL_R, z: ball.z + z / d * r + meleset * bell() };
  return { ...solve(ball, to, t, { spin: 0.05 }), curl: 0, spin: 0.05, to };
}
