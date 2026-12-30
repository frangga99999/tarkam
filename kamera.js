// Pilihan kamera Karier Legenda. Hitungan murni tanpa Three.js; main.js memasangnya ke kamera. Kamera mata ada di main.js karena menempel di kepala model.
import { HALF_X, HALF_Z, GOAL_HALF, attackDir } from './game.js';
const { hypot, atan2, cos, sin, exp, min, max, abs, PI } = Math, clamp = (v, lo, hi) => max(lo, min(hi, v)), wrap = (a) => atan2(sin(a), cos(a));

// ikut: kamera di belakang pemain, jadi tombol arah dibaca terhadap arah pandang. Yang lain memandang dari sisi lapangan: tombol atas selalu ke seberang.
export const KAMERA = {
  mata: { nama: 'Mata pemain', ket: 'Dari matanya sendiri', ikut: true },
  pundak: { nama: 'Pundak', ket: 'Dekat di belakang bahu', ikut: true, jauh: 3.5, tinggi: 2.05, samping: 0.62, depan: 7, tuju: 0.95, fov: 60, putar: 4 },
  pro: { nama: 'Pro', ket: 'Di belakang pemain, menghadap serangan', ikut: true, jauh: 8.4, tinggi: 4, samping: 0, depan: 5, tuju: 0.7, fov: 50, putar: 2.4 },
  ujung: { nama: 'Ujung ke ujung', ket: 'Dari belakang gawang sendiri, lapangan memanjang', ikut: true, jauh: 17, tinggi: 9.5, samping: 0, depan: 8, tuju: 0, fov: 46, putar: 2 },
  taktis: { nama: 'Fokus taktis', ket: 'Tinggi, melebar sendiri agar Anda dan bola selalu terlihat' },
  tele: { nama: 'Siaran terkunci', ket: 'Sudut siaran TV yang mengikuti Anda' },
};
export const URUTAN = Object.keys(KAMERA);

// Arah pandang yang diinginkan: campuran arah badan, arah bola, dan arah gawang lawan.
function pandang(jenis, you, ball, bawa, kini) {
  if (jenis === 'ujung') return attackDir(0) > 0 ? 0 : PI;
  const dx = ball.x - you.x, dz = ball.z - you.z, d = hypot(dx, dz) || 1, gx = attackDir(0) * (HALF_X + 8) - you.x, gd = hypot(gx, you.z), dekat = clamp((d - 1) / 5, 0, 1);
  const [badan, bola, gawang] = jenis === 'pundak' ? (bawa ? [1, 0, 0.2] : [0.35 + 0.65 * (1 - dekat), dekat, 0]) : bawa ? [0.6, 0, 0.8] : [0.2, dekat, 0.45];
  const x = you.dx * badan + dx / d * bola + gx / gd * gawang, z = you.dz * badan + dz / d * bola - you.z / gd * gawang;
  return hypot(x, z) < 0.15 ? kini : atan2(z, x);
}

// st: { on, jenis, yaw, x, z } diingat antarbingkai. Mengisi eye dan look (punya .set), mengembalikan sudut lensa.
export function kameraLegenda(jenis, st, dt, you, ball, bawa, jarak, layar, eye, look) {
  const K = KAMERA[jenis], baru = !st.on || st.jenis !== jenis, lembut = (a, b, laju) => (baru ? b : b + (a - b) * exp(-laju * dt));
  if (!K.ikut) {
    // Dari sisi lapangan. Taktis membidik di antara Anda dan bola dan menjauh saat keduanya berpisah.
    const pisah = hypot(ball.x - you.x, (ball.z - you.z) * 1.5), taktis = jenis === 'taktis', lebar = taktis ? clamp(0.62 + pisah / 42, 0.62, 1.65) : 0.62, w = min(taktis ? 0.45 : 0.18, (taktis ? 9.5 : 6) * lebar * jarak / (pisah || 1)); // bola yang sangat jauh tidak menyeret Anda keluar layar
    st.x = lembut(st.x, you.x + (ball.x - you.x) * w, 3.4); st.z = lembut(st.z, you.z + (ball.z - you.z) * w, 3.2); st.lebar = lembut(st.lebar, lebar, 1.8);
    Object.assign(st, { on: true, jenis, yaw: 0 });
    const m = st.lebar * jarak * max(1, 1.5 / layar);
    look.set(st.x, 0.8, st.z); eye.set(st.x * 0.96, 0.8 + (taktis ? 27 : 15) * m, st.z + (taktis ? 31 : 40) * m); return 32;
  }
  const mau = pandang(jenis, you, ball, bawa, baru ? atan2(you.dz, you.dx) : st.yaw), belok = baru ? wrap(mau - (st.yaw || 0)) : clamp(wrap(mau - st.yaw) * (1 - exp(-4.5 * dt)), -K.putar * dt, K.putar * dt);
  Object.assign(st, { yaw: wrap((st.yaw || 0) + belok), x: lembut(st.x, you.x, 11), z: lembut(st.z, jenis === 'ujung' ? clamp(you.z * 0.75 + ball.z * 0.15, you.z - 5 * jarak, you.z + 5 * jarak) : you.z, 9), on: true, jenis });
  const c = cos(st.yaw), s = sin(st.yaw), jauh = K.jauh * jarak, geser = K.samping * min(1, jarak);
  let x = st.x - c * jauh - s * geser, z = st.z - s * jauh + c * geser;
  // Tidak keluar pagar, dan tidak masuk ke dalam jaring. Kamera yang terdesak naik supaya pemain tetap terlihat utuh.
  const bx = abs(z) < GOAL_HALF + 1 && jenis !== 'ujung' ? HALF_X - 0.4 : HALF_X + (jenis === 'ujung' ? 9 : 2.8), px = clamp(x, -bx, bx), pz = clamp(z, -HALF_Z - 2.6, HALF_Z + 2.6), desak = hypot(px - x, pz - z);
  st.desak = lembut(st.desak, desak, 8); x = px; z = pz;
  eye.set(x, max(1.2, K.tinggi * (0.35 + 0.65 * jarak)) + st.desak * 0.42, z); const depan = K.depan * (1 - 0.75 * min(1, st.desak / jauh)); look.set(st.x + c * depan, K.tuju, st.z + s * depan);
  return K.fov * min(1.25, max(1, 1.2 / layar)) + (you.sprint ? 3 : 0);
}
