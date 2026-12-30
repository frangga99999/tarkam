// Fisika bola: gravitasi, hambatan udara, putaran, pantulan, dan gelinding; ditambah pemecah lintasan yang memakai fisika yang sama,
// jadi umpan lambung dan tembakan benar-benar sampai di titik yang dibidik.
export const BALL_R = 0.14, GRAVITY = 9.81, ROLL = 0.36; // bola sedikit dibesarkan (asli 0,11) supaya terlihat dari kamera siaran
const DRAG = 0.009, { hypot, exp, cos, sin, abs, max, min, ceil } = Math;

// curl: belokan ke samping (radian per detik). spin: + putaran balik (mengambang, lalu tertahan saat memantul), - putaran depan (menukik, lalu melesat).
export function air(b, dt) {
  const { vx, vy, vz } = b, flat = hypot(vx, vz), k = exp(-DRAG * hypot(flat, vy) * dt);
  if (b.curl) { const c = cos(b.curl * dt), s = sin(b.curl * dt); b.vx = vx * c - vz * s; b.vz = vx * s + vz * c; }
  if (b.goyang && flat > 1) { b.umur = (b.umur || 0) + dt; const a = b.goyang * cos(7 * b.umur + (b.fase || 0)) * dt / flat; b.vx -= vz * a; b.vz += vx * a; } // bola tanpa putaran: udara mendorongnya ke kiri dan kanan bergantian
  b.vx *= k; b.vz *= k; b.vy = vy * k + ((b.spin || 0) * flat - GRAVITY) * dt;
  b.x += (vx + b.vx) / 2 * dt; b.y += (vy + b.vy) / 2 * dt; b.z += (vz + b.vz) / 2 * dt;
}

export function fly(b, dt) {
  air(b, dt);
  if (b.y > BALL_R) return;
  if (b.curl) b.curl = abs(b.curl) < 0.01 ? 0 : b.curl * exp(-2.5 * dt); // rumput menghabiskan putaran samping
  b.y = BALL_R; b.goyang = 0;
  if (b.vy < -1.2) { // putaran balik mencengkeram rumput dan mengerem bola, putaran depan membuatnya melesat
    const grip = max(0.45, min(0.95, 0.8 - 2.6 * (b.spin || 0)));
    b.vy *= -0.52; b.vx *= grip; b.vz *= grip; b.spin = (b.spin || 0) * 0.3; return;
  }
  const v = hypot(b.vx, b.vz), k = v < 0.15 ? 0 : exp(-(v < 3 ? 0.9 : ROLL) * dt);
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
