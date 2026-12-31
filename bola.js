// Fisika bola: gravitasi, hambatan udara, putaran, pantulan, dan gelinding; ditambah pemecah lintasan yang memakai fisika yang sama,
// jadi umpan lambung dan tembakan benar-benar sampai di titik yang dibidik.
export const BALL_R = 0.14, GRAVITY = 9.81, ROLL = 0.36; // bola sedikit dibesarkan (asli 0,11) supaya terlihat dari kamera siaran
const { hypot, exp, cos, abs, max, min, ceil, sign } = Math, clamp = (v, lo, hi) => max(lo, min(hi, v));
// Bola sungguhan: 0,43 kg, jari-jari 0,11 m, udara 1,2 kg/m3. UDARA = setengah rapat udara x luas / massa.
// PUTAR: rad/s putaran bola menjadi rad/s belokan lintasan (gaya Magnus). JENUH: di atas koefisien angkat 0,35 putaran tidak menambah apa-apa.
const UDARA = 0.053, R = 0.11, GESEK = 0.75, JENUH = 0.35 * UDARA, HABIS = 9; // HABIS: detik sampai putaran tinggal sepertiganya
export const PUTAR = 0.38 * UDARA * R; // koefisien angkat terukur sekitar 0,38 x r.w/v
export const angin = { x: 0, z: 0 }; // m/s, tetap selama satu laga; pemecah lintasan memakainya juga, jadi penendang sudah memperhitungkannya
// Krisis hambatan: di bawah sekitar 12 m/s aliran udaranya mulus dan hambatannya lebih dari dua kali lipat, jadi bola yang melambat seperti direm.
export const hambat = (v) => 0.17 + 0.22 / (1 + exp((v - 12) / 1.6));

// curl: belokan ke samping (radian per detik). spin: + putaran balik (mengambang, lalu tertahan saat memantul), - putaran depan (menukik, lalu melesat).
const G = { x: 0, y: 0, z: 0 };
function gaya(b, vx, vy, vz) {
  const wx = vx - angin.x, wz = vz - angin.z, flat = hypot(wx, wz), v = hypot(flat, vy), k = UDARA * hambat(v) * v, batas = JENUH * v;
  const c = b.curl ? clamp(b.curl, -batas, batas) : 0, s = b.spin ? clamp(b.spin, -batas, batas) : 0, naik = flat > 0.1 ? s * vy / flat : 0; // gaya Magnus selalu tegak lurus arah bola
  G.x = -k * wx - c * wz - naik * wx; G.z = -k * wz + c * wx - naik * wz; G.y = s * flat - k * vy - GRAVITY;
  if (b.goyang && flat > 1) { const a = b.goyang * cos(7 * (b.umur || 0) + (b.fase || 0)) / flat; G.x -= vz * a; G.z += vx * a; } // bola tanpa putaran: udara mendorongnya ke kiri dan kanan bergantian
}
export function air(b, dt) { // gaya dihitung di tengah langkah, jadi hasilnya sama di 40 maupun 240 langkah per detik
  const { vx, vy, vz } = b, h = dt / 2; if (b.goyang) b.umur = (b.umur || 0) + dt;
  gaya(b, vx, vy, vz); gaya(b, vx + G.x * h, vy + G.y * h, vz + G.z * h);
  b.vx += G.x * dt; b.vy += G.y * dt; b.vz += G.z * dt;
  if (b.curl) b.curl -= b.curl * dt / HABIS; if (b.spin) b.spin -= b.spin * dt / HABIS;
  b.x += (vx + b.vx) * h; b.y += (vy + b.vy) * h; b.z += (vz + b.vz) * h;
}

export function fly(b, dt) {
  air(b, dt);
  if (b.y > BALL_R) return;
  if (b.curl) b.curl = abs(b.curl) < 0.01 ? 0 : b.curl * exp(-2.5 * dt); // rumput menghabiskan putaran samping
  b.y = BALL_R; b.goyang = 0;
  const v = hypot(b.vx, b.vz);
  if (b.vy < -1.2) {
    // Tumbukan dengan rumput: makin keras jatuhnya makin banyak tenaga hilang. Titik sentuhnya bergesek sampai bola menggelinding, jadi putaran dan laju saling bertukar
    // (bola berongga: 2/5 selip hilang kalau sempat mencengkeram, kalau tidak sebesar gaya geseknya).
    const e = max(0.42, 0.6 - 0.01 * -b.vy), rw = (b.spin || 0) / PUTAR * R, u = v + rw, dv = sign(u) * min(0.4 * abs(u), GESEK * (1 + e) * -b.vy), n = v > 0.01 ? max(0, v - dv) / v : 1;
    b.vx *= n; b.vz *= n; b.vy *= -e; b.spin = (rw - 1.5 * dv) * PUTAR / R; b.slip = u - 2.5 * dv; return;
  }
  let k = v < 0.15 ? 0 : exp(-(v < 3 ? 0.9 : ROLL) * dt);
  if (b.slip && k) { const dv = sign(b.slip) * min(0.4 * abs(b.slip), GESEK * GRAVITY * dt); k *= max(0, 1 - dv / v); b.slip -= 2.5 * dv; if (abs(b.slip) < 0.05) b.slip = 0; } // masih tergelincir sesudah pantulan terakhir: direm sampai menggelinding
  b.vy = b.spin = 0; b.vx *= k; b.vz *= k;
}

// Kecepatan awal supaya bola b berada di titik to tepat t detik lagi. Lintasannya dicoba, dan selisihnya dikoreksi.
export function solve(b, to, t, { curl = 0, spin = 0 } = {}) { // goyangan sengaja tidak ikut dihitung: tidak ada yang bisa membidiknya
  const v = { vx: (to.x - b.x) / t, vy: (to.y - b.y) / t + GRAVITY * t / 2, vz: (to.z - b.z) / t, curl, spin }, n = ceil(t * 40);
  for (let i = 0; i < 12; i++) {
    const s = { x: b.x, y: b.y, z: b.z, ...v };
    for (let j = 0; j < n; j++) air(s, t / n);
    v.vx += (to.x - s.x) / t; v.vy += (to.y - s.y) / t; v.vz += (to.z - s.z) / t;
  }
  return v;
}
// Bola mendatar: laju awal supaya menempuh d meter dalam t detik.
export const roll = (d, t) => d * ROLL / (1 - exp(-ROLL * t));
