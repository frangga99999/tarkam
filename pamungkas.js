// Jurus pamungkas. Meterannya (g.ki, 0..1 tiap tim) terisi dari permainan yang bagus dan perkelahian; jurus utama menghabiskan semuanya, jurus kedua cukup sebagian.
// Selama ancang-ancang waktu berhenti untuk orang lain; sesudah lepas tiap jurus punya fisika dan cara menghentikannya sendiri.
import { BALL_R, solve } from './bola.js';
import { sudut } from './tembak.js';
import { HALF_X, HALF_Z, GOAL_HALF, GOAL_H, act, apart, attackDir, begin, fallen, gain, goalDist, handGap, launch } from './game.js';
const { hypot, abs, sign, min, max, cos, sin, exp, atan2 } = Math, clamp = (v, lo, hi) => max(lo, min(hi, v)), lerp = (a, b, t) => a + (b - a) * t;

// lepas: detik saat kaki mengenai bola; time: lama gerakannya; bola: [detik, depan, kiri, tinggi] letak bola selama ancang-ancang; sapu: radius orang yang terpental; sebar: seberapa liar arahnya (m); tepis: peluang kiper yang sampai ke bola.
export const PAMUNGKAS = {
  topan: { nama: 'Tendangan Angin Topan', lepas: 1.3, time: 1.95, laju: 21, sapu: 2.3, sebar: 1.3, tepis: 0.42, bola: [[0, 0.6, 0, 0.14], [0.36, 0.5, 0, 0.14], [0.86, 0.45, 0, 1.75], [1.3, 0.82, 0, 1.15]] },
  api: { nama: 'Tembakan Api', lepas: 1.26, time: 1.85, laju: 38, sapu: 1.1, sebar: 1.5, tepis: 0.4, bola: [[0, 0.7, 0, 0.14], [0.9, 0.95, 0, 0.14], [1.26, 0.55, 0, 0.14]] },
  seribu: { nama: 'Bola Seribu Bayangan', lepas: 1.36, time: 1.9, laju: 23, sapu: 0, sebar: 1.2, tepis: 0.88, bola: [[0, 0.55, 0, 0.14], [0.22, 0.5, 0, 0.2], [0.42, 0.5, 0, 1.25], [0.58, 0.5, 0, 0.62], [0.74, 0.5, 0, 1.35], [0.88, 0.5, 0, 0.7], [1.06, 0.5, 0, 1.5], [1.36, 0.72, 0, 0.72]] },
  laser: { nama: 'Tendangan Laser', lepas: 1.34, time: 1.85, laju: 72, sapu: 0.8, sebar: 1.7, tepis: 0.36, bola: [[0, 0.6, 0, 0.14], [0.3, 0.7, 0, 0.14], [0.9, 0.8, 0, 0.92], [1.34, 0.8, 0, 0.92]] },
  atom: { nama: 'Tendangan Bom Atom', lepas: 1.32, time: 2, laju: 0, sapu: 0, tepis: 0, bola: [[0, 0.55, 0, 0.14], [0.3, 0.55, 0, 0.14], [0.8, 0.45, 0, 4.4], [1.32, 0.4, 0, 2.62]] },
  // Jurus kedua.
  tapi: { nama: 'Tendangan Api', kedua: true, lepas: 1.5, time: 2.3, laju: 34, sapu: 1.2, sebar: 1.4, tepis: 0.46, bola: [[0, 0.6, 0, 0.14], [0.3, 0.42, 0, 0.14], [0.5, 0.42, 0, 0.5], [1.05, 0.3, 0, 3.1], [1.5, 0.12, 0, 2.0]] },
  hapi: { nama: 'Heading Api', kedua: true, lepas: 1.56, time: 2.35, laju: 32, sapu: 1, sebar: 1.4, tepis: 0.46, bola: [[0, 0.6, 0, 0.14], [0.3, 0.42, 0, 0.14], [0.44, 0.42, 0, 0.4], [1.16, 0.34, 0, 3.7], [1.56, 0.36, 0, 2.62]] },
  dewa: { nama: 'Tendangan Dewa', kedua: true, lepas: 4.6, time: 5.5, laju: 46, sapu: 1.8, sebar: 1.6, tepis: 0.4, langit: 60, bola: [[0, 0.55, 0, 0.14], [0.3, 0.42, 0, 0.14], [0.62, 0.36, 0, 1.12], [2.55, 0.36, 0, 1.12], [3.3, 0.72, 0, 1.45], [4.1, 0.62, 0, 0.95], [4.6, 0.6, 0, 0.5]] },
  badai: { nama: 'Benteng Angin Topan', lepas: 0.95, time: 1.7, bertahan: true },
};
export const SERANGAN = ['topan', 'api', 'seribu', 'laser', 'atom', 'tapi', 'hapi', 'dewa'];
export const KEDUA = 0.6; // jurus kedua cukup dengan sebagian tenaga dalam
const JAUH = 46, PALSU = 10, LEDAK = 10.5, BADAI = { umur: 4.2, laju: 6.4, sedot: 5.5, lempar: 2.4 };
// Bar timing jurus Anda: garisnya bolak-balik selama ancang-ancang. AYUN: detik sekali menyeberang; PAS: separuh lebar zona tengah (bar = 0..1).
// Tepat di tengah: pasti gol. Meleset atau tidak ditekan: peluangnya 50:50.
export const AYUN = 0.5, PAS = 0.1, SEMPIT = 0.065, PELUANG = 0.5; // SEMPIT: jurus kedua lebih murah, jadi zona tengahnya lebih sempit
export const jarum = (t) => { const u = t / AYUN % 2; return u < 1 ? u : 2 - u; };
const ISI = { pass: 0.012, shot: 0.05, save: 0.07, hit: 0.035, stomp: 0.015, banting: 0.08, rebut: 0.045, adubahu: 0.03 };

// Tendangan Dewa: pelakunya melesat ke luar angkasa, menendang dari sana, lalu jatuh kembali. Hanya letak tampilannya; di aturan ia tetap berdiri di titiknya. t: detik sejak jurus dimulai.
const NAIK = [1.04, 1.95], TURUN = [4.72, 5.2], JATUH = 45; // JATUH: tinggi bola (m) saat lepas dari kaki, dihitung aturan
export function ketinggian(jenis, t) {
  const h = PAMUNGKAS[jenis]?.langit; if (!h || t <= NAIK[0] || t >= TURUN[1]) return 0;
  return h * (t < NAIK[1] ? ((t - NAIK[0]) / (NAIK[1] - NAIK[0])) ** 2.4 : t < TURUN[0] ? 1 : 1 - ((t - TURUN[0]) / (TURUN[1] - TURUN[0])) ** 1.5);
}
export const diAngkasa = (P) => !!P && !P.lepas && !!PAMUNGKAS[P.jenis].langit && P.t > 1.86;

// Mengisi meteran dari kejadian yang baru saja terjadi, ditambah sedikit demi sedikit menurut waktu.
export function isiKi(g, baru, dt) {
  for (const t of [0, 1]) g.ki[t] = min(1, g.ki[t] + dt / 150);
  for (const e of baru) {
    if (e.type === 'goal') g.ki[1 - e.by.team] = min(1, g.ki[1 - e.by.team] + 0.3); // yang kebobolan mendapat semangat
    else if (ISI[e.type] && e.by) g.ki[e.by.team] = min(1, g.ki[e.by.team] + ISI[e.type]);
  }
}

// Memulai jurus khas kampungnya (g.jurus). Mengembalikan false (dan alasannya) kalau belum bisa.
export function mulaiPamungkas(g, p, jenis = g.jurus[p.team]) {
  const bola = g.owner === p, gagal = (sebab) => { g.events.push({ type: 'belum', by: p, sebab }); return false; };
  if (g.pamungkas || g.badai || g.restart || p.move || p.shot || p.keeper) return false;
  const J = PAMUNGKAS[jenis], biaya = J.kedua ? KEDUA : 1;
  if (g.ki[p.team] < biaya) return gagal('ki');
  if (J.bertahan ? g.owner?.team === p.team : !bola) return gagal(J.bertahan ? 'tahan' : 'bola'); // jurus menyerang butuh bola, benteng angin hanya untuk bertahan
  if (bola && goalDist(p.team, p) > JAUH) return gagal('jauh');
  g.ki[p.team] = max(0, g.ki[p.team] - biaya);
  begin(p, 'pamungkas', 'p' + jenis, J.time);
  Object.assign(p, { vx: 0, vz: 0, spin: 0, safe: J.time + 0.5 });
  g.pamungkas = { jenis, by: p, team: p.team, t: 0, lepas: false, sudah: [], pas: J.kedua ? SEMPIT : PAS, bar: p === g.players[g.kendali[p.team]?.me] ? { x: 0, mutu: '' } : null };
  g.events.push({ type: 'pamungkas', by: p, jenis });
  return true;
}

// Ancang-ancang: hanya pelakunya yang bergerak. Mengembalikan true selama waktu masih berhenti.
export function ancang(g, dt, random, input = {}) {
  const P = g.pamungkas; if (!P || P.lepas) return false;
  const p = P.by, J = PAMUNGKAS[P.jenis], s = attackDir(p.team), mau = J.bertahan ? atan2(g.ball.z - p.z, g.ball.x - p.x) : atan2(-p.z, s * HALF_X - p.x), kini = atan2(p.dz, p.dx);
  P.t += dt; p.moveT = P.t;
  if (P.bar && !P.bar.mutu) {
    P.bar.x = jarum(input.jurus > 0 && input.jurus !== true ? clamp(input.jurus, P.t - 0.4, P.t) : P.t); // versus: saat Enter ditekan menurut layar tamu
    if ((input.jurus || input.jurus2) && P.t > 0.2) { P.bar.mutu = abs(P.bar.x - 0.5) <= P.pas ? 'sempurna' : 'biasa'; g.events.push({ type: 'jitu', by: p, sempurna: P.bar.mutu === 'sempurna' }); }
  }
  const w = kini + atan2(sin(mau - kini), cos(mau - kini)) * (1 - exp(-11 * dt)); p.dx = cos(w); p.dz = sin(w);
  if (J.bola) {
    let i = 0; while (i < J.bola.length - 2 && P.t > J.bola[i + 1][0]) i++;
    const a = J.bola[i], b = J.bola[i + 1], u = clamp((P.t - a[0]) / (b[0] - a[0]), 0, 1), naik = b[3] > a[3], v = abs(b[3] - a[3]) < 0.1 ? u * u * (3 - 2 * u) : naik ? 1 - (1 - u) ** 2 : u * u; // naik melambat, turun mencepat
    const d = a[1] + (b[1] - a[1]) * u, k = 1 - exp(-20 * dt), { ball } = g;
    ball.x += (p.x + p.dx * d - ball.x) * (P.t < 0.25 ? k : 1); ball.z += (p.z + p.dz * d - ball.z) * (P.t < 0.25 ? k : 1); ball.y = a[3] + (b[3] - a[3]) * v;
    ball.vx = ball.vy = ball.vz = 0;
  }
  if (P.t < J.lepas) return true;
  P.lepas = true; P.t = 0;
  if (J.bertahan) {
    g.badai = { x: p.x + p.dx * 1.6, z: p.z + p.dz * 1.6, team: p.team, by: p, t: 0, bola: 0, k: P.bar?.mutu === 'sempurna' ? 1.4 : 1 }; // k: timing sempurna membuat pusarannya lebih besar, cepat, dan lama
    g.pamungkas = null; g.events.push({ type: 'badai', by: p });
  } else lepaskan(g, p, P, random);
  return false;
}

function lepaskan(g, p, P, random) {
  const { ball } = g, s = attackDir(p.team), J = PAMUNGKAS[P.jenis], bell = () => random() + random() - 1;
  g.flags = [];
  P.pasti = P.bar ? P.bar.mutu === 'sempurna' || random() < PELUANG : null; // null: jurus pemain komputer, nasibnya ditentukan kiper dan sebaran
  if (J.langit) ball.y = JATUH;
  P.dari = { x: ball.x, y: ball.y, z: ball.z };
  if (P.jenis === 'atom') {
    P.ke = { x: s * (HALF_X - 6), y: BALL_R, z: 2.4 * bell() };
    const f = solve(ball, P.ke, 2.5);
    launch(g, p, f.vx, f.vy, f.vz); P.tiba = 2.5;
  } else {
    const foes = g.players.filter((q) => q.keeper && q.team !== p.team), { aimZ } = sudut(ball, s, foes, 0, 'curl', J.laju);
    P.ke = { x: s * (HALF_X + 0.3), y: 0.7 + 1.1 * random(), z: aimZ * (GOAL_HALF - 0.55) + J.sebar * bell() };
    if (P.pasti) Object.assign(P.ke, { y: 0.6 + 0.9 * random(), z: clamp(aimZ, -1, 1) * (GOAL_HALF - 1.1) });
    if (P.pasti === false) meleset(P, foes[0], ball, random);
    // Dari sudut sempit garis lurus hanya mengenai jaring samping: jurus yang pasti gol menikung lewat depan gawang.
    if (P.pasti && HALF_X - s * ball.x < 0.75 * (abs(ball.z) - 2)) P.tikung = { x: s * (HALF_X - 9), z: P.ke.z + 0.3 * (ball.z - P.ke.z) };
    if (J.langit) P.tikung = { x: s * (HALF_X - 13), y: 0.2, z: P.tikung?.z ?? lerp(ball.z, P.ke.z, 0.7) }; // menukik seperti meteor, lalu mendatar di depan gawang
    const T = P.tikung, ty = T?.y ?? ball.y, d = T ? hypot(T.x - ball.x, ty - ball.y, T.z - ball.z) + hypot(P.ke.x - T.x, P.ke.z - T.z) : hypot(P.ke.x - ball.x, P.ke.y - ball.y, P.ke.z - ball.z), f = solve(ball, P.ke, d / J.laju);
    launch(g, p, f.vx, f.vy, f.vz); P.tiba = d / J.laju;
  }
  if (P.jenis === 'seribu') {
    // Bayangan berangkat dari satu titik, mekar, lalu menuju bagian gawang yang berbeda. Kiper sering mengejar yang salah.
    P.palsu = Array.from({ length: PALSU }, (_, i) => { const a = i / PALSU * Math.PI * 2 + random(); return { ay: sin(a) * (0.8 + 1.3 * random()) + 0.7, az: cos(a) * (1.5 + 2.5 * random()), y: 0.3 + 1.8 * random() - P.ke.y, z: (random() * 2 - 1) * 3.2 - P.ke.z, putar: random() * 6 }; });
    P.salah = random() < 0.62 ? P.palsu[Math.floor(random() * PALSU) % PALSU].z : 0;
  }
  g.shotBy = p;
  g.events.push({ type: 'shot', by: p, gaya: P.jenis, voli: false, pamungkas: true });
}
// Jurus yang gagal: separuhnya tepat ke pelukan kiper, sisanya melebar atau melambung.
function meleset(P, kiper, ball, random) {
  const a = random(), sisi = abs(ball.x) > 38 && sign(ball.z) || (random() < 0.5 ? -1 : 1);
  if (a < 0.5 && kiper && !fallen(kiper)) { P.peluk = true; Object.assign(P.ke, { y: 1.15, z: clamp(kiper.z, -2.4, 2.4) }); } else if (a < 0.78) P.ke.z = sisi * (GOAL_HALF + 0.6 + random()); else P.ke.y = GOAL_H + 0.5 + 0.7 * random();
}
// Letak bayangan ke-i terhadap bola asli; u: 0 di kaki, 1 di garis gawang.
export function bayangan(P, ball, i, out) {
  const b = P.palsu[i], u = clamp((ball.x - P.dari.x) / (P.ke.x - P.dari.x), 0, 1), mekar = sin(Math.PI * min(1, u * 1.02)) ;
  out.x = ball.x - 0.5 * sin(b.putar) * mekar; out.y = max(BALL_R, ball.y + b.ay * mekar + b.y * u); out.z = ball.z + b.az * mekar + b.z * u;
  return out;
}

// Orang terpental dari titik (x, z); putar: ikut terbawa pusaran.
function pental(g, q, x, z, kuat, putar, lama, by) {
  const dx = q.x - x, dz = q.z - z, d = hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, vx = (ux - uz * putar) * kuat, vz = (uz + ux * putar) * kuat, v = hypot(vx, vz) || 1;
  if (g.owner === q) { launch(g, q, 0, 2, 0); g.touch = by; g.flags = []; }
  q.dive = 0; q.gaya = '';
  q.dx = -vx / v; q.dz = -vz / v; q.prone = false;
  begin(q, 'down', 'blown', lama); Object.assign(q, { vx, vz, spin: 0 });
  q.kena = { n: (q.kena?.n || 0) + 1, x: vx / v, z: vz / v, f: 1.2, jurus: 'pamungkas' };
  if (!q.keeper) q.sakit = min(1, q.sakit + 0.12);
  g.events.push({ type: 'pental', by, on: q });
}

const BIASA = (g, k, random) => { const s = attackDir(k.team), side = sign(g.ball.z - k.z) || 1; launch(g, k, s * (4 + 4 * random()), 3.5, side * (6 + 5 * random())); };
// Pengganti perebutan bola biasa selama jurus melayang.
export function terbang(g, dt, random) {
  const P = g.pamungkas; if (!P?.lepas) return false;
  const J = PAMUNGKAS[P.jenis], { ball } = g, B = g.badai, usai = (ev) => { g.pamungkas = null; if (ev) g.events.push(ev); };
  P.t += dt;
  if (g.owner || g.restart || P.t > P.tiba + 1.2) { usai(); return false; }
  if (B && B.team !== P.team && hypot(ball.x - B.x, ball.z - B.z) < 3 && ball.y < 6) { usai({ type: 'padam', by: B.by, on: P.by }); ball.vx *= 0.1; ball.vz *= 0.1; ball.vy = 1; return true; }
  if (P.jenis === 'atom') {
    if (P.meledak || !(P.t > P.tiba - 0.02 || (P.t > 1 && ball.y <= BALL_R + 0.02))) return true;
    P.meledak = true; P.tiba = P.t + 0.4;
    g.events.push({ type: 'ledak', by: P.by, x: ball.x, z: ball.z });
    for (const q of g.players) { const d = apart(q, ball); if (d < LEDAK && q !== P.by && !fallen(q)) pental(g, q, ball.x, ball.z, 9.5 - 0.55 * d, 0, q.keeper ? 1.7 : 2.4, P.by); }
    // Dentumannya melontarkan bola ke gawang, tidak selalu tepat.
    const s = attackDir(P.team), z = P.pasti ? (random() * 2 - 1) * 2.5 : P.pasti === false ? (random() < 0.5 ? -1 : 1) * (5 + 1.4 * random()) : (random() * 2 - 1) * (random() < 0.6 ? 3 : 5.6), f = solve(ball, { x: s * (HALF_X + 0.4), y: 0.4 + (P.pasti ? 1.1 : 1.5) * random(), z }, 0.42);
    launch(g, P.by, f.vx, f.vy, f.vz); g.shotBy = P.by; P.by.cooldown = 1;
    return true;
  }
  if (P.tikung && P.t < P.tiba) {
    const u = min(1, P.t / P.tiba), v = 1 - u, di = (k) => v * v * P.dari[k] + 2 * v * u * P.tikung[k] + u * u * P.ke[k];
    ball.vx = (di('x') - ball.x) / dt; ball.vz = (di('z') - ball.z) / dt; ball.vy = ((P.tikung.y === undefined ? P.dari.y + (P.ke.y - P.dari.y) * u + 0.8 * v * u : di('y')) - ball.y) / dt;
  }
  for (const q of g.players) {
    if (q === P.by || P.sudah.includes(q) || fallen(q)) continue;
    if (q.keeper) {
      if (q.team === P.team) continue;
      if (handGap(q, ball) < 0 && !(P.peluk && abs(ball.x) > abs(q.x) - 1 && apart(q, ball) < 3)) continue;
      P.sudah.push(q);
      if (P.pasti === null ? random() < J.tepis : !P.pasti) { g.events.push({ type: 'save', by: q, on: P.by, pamungkas: true }); BIASA(g, q, random); usai(); return true; }
      if (P.jenis !== 'seribu') { pental(g, q, ball.x, ball.z, P.jenis === 'laser' ? 2.5 : 5, 0, 1.9, P.by); }
    } else if (apart(q, ball) < J.sapu && ball.y < 2.4 && (q.team !== P.team)) { P.sudah.push(q); pental(g, q, ball.x, ball.z, P.jenis === 'topan' ? 7 : 4.5, P.jenis === 'topan' ? 0.9 : 0, 2.3, P.by); }
    else if (P.jenis === 'seribu' && q.team !== P.team && apart(q, ball) < 0.7 && ball.y < 1.9) { P.sudah.push(q); if (!P.pasti && random() < 0.25) { BIASA(g, q, random); usai({ type: 'block', by: q, on: P.by }); return true; } }
  }
  return true;
}

// Benteng angin: pusaran berjalan yang menyedot lawan dan bola, melempar orangnya, lalu menyerahkan bola ke tim yang memanggilnya.
export function badaiJalan(g, input, dt, random) {
  const B = g.badai; if (!B) return;
  const { ball, owner } = g; B.t += dt;
  if (B.t > BADAI.umur * B.k || (g.restart && B.t > 0.3)) { if (B.bola) turunkan(g, B); g.badai = null; return; }
  const arah = g.kendali[B.team] && hypot(input.x, input.z) > 0.1 && !B.bola ? [input.x, input.z] : [ball.x - B.x, ball.z - B.z], d = hypot(...arah), v = B.bola ? 0 : min(BADAI.laju * B.k, d * 4);
  if (d > 0.05) { B.x = clamp(B.x + arah[0] / d * v * dt, 3 - HALF_X, HALF_X - 3); B.z = clamp(B.z + arah[1] / d * v * dt, 2 - HALF_Z, HALF_Z - 2); }
  for (const q of g.players) {
    if (q.team === B.team || q.keeper || fallen(q)) continue;
    const x = B.x - q.x, z = B.z - q.z, r = hypot(x, z) || 1;
    if (r < 1.7) pental(g, q, B.x, B.z, 7.5, 1.2, BADAI.lempar, B.by);
    else if (r < BADAI.sedot * B.k) { const k = 16 * dt * (1 - r / (BADAI.sedot * B.k)); q.vx += (x / r - z / r * 0.8) * k; q.vz += (z / r + x / r * 0.8) * k; }
  }
  if (!B.bola && !(owner && (owner.team === B.team || owner.hold)) && hypot(ball.x - B.x, ball.z - B.z) < 2.6 && ball.y < 6) {
    if (owner) { launch(g, owner, 0, 0, 0); g.flags = []; } g.touch = B.by; g.att = B.team; g.pass = g.shotBy = null; B.bola = B.t; if (g.pamungkas) g.pamungkas = null;
  }
  if (!B.bola) return;
  const u = B.t - B.bola, a = u * 11, r = 0.9 - 0.3 * min(1, u); // bola berputar naik di dinding pusaran, lalu diturunkan ke kaki pemanggilnya
  Object.assign(ball, { x: B.x + cos(a) * r, z: B.z + sin(a) * r, y: 0.3 + 2.2 * sin(min(1, u / 1.1) * Math.PI) ** 0.7, vx: 0, vy: 0, vz: 0, curl: 0, spin: 0 });
  if (u > 1.1) { turunkan(g, B); g.badai = null; }
}
function turunkan(g, B) {
  const q = [B.by, ...g.players.filter((p) => p.team === B.team && !p.keeper && p !== B.by).sort((a, b) => apart(a, B) - apart(b, B))].find((p) => !fallen(p) && apart(p, B) < 9);
  g.ball.y = BALL_R;
  if (!q || g.restart) return;
  Object.assign(g.ball, { vx: (q.x - B.x) * 1.1, vz: (q.z - B.z) * 1.1 }); q.cooldown = 0;
  if (apart(q, g.ball) < 1.6) gain(g, q); else { launch(g, B.by, g.ball.vx, 1.5, g.ball.vz); g.pass = { to: q, by: B.by, how: '', x: q.x, z: q.z }; if (B.by === q) q.cooldown = 0; }
}
