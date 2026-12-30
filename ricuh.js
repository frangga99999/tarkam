// Kartu kuning dan kejutan langka sesudahnya: penonton turun ke lapangan, mengejar wasit, atau mengeroyok pemain Anda. Selama itu jam laga dan bola mati menunggu.
// Kartu hanya untuk tekel yang ditiup wasit; berkelahi tetap tidak dihukum. Tidak pernah terjadi di mode versus.
import { HALF_X, HALF_Z, act, apart, begin, control, fallen, flyKick, guling, isyarat, punch, run, separate, setMe, shuffle, updateMove } from './game.js';
import { KEJUTAN, kejutanJalan } from './kejutan.js';
const { hypot, max, min, sign, cos, sin, abs, PI } = Math, clamp = (v, lo, hi) => max(lo, min(hi, v));

// kartu: detik wasit mengangkat kartu; lama: paling lama amukan (detik); jatuh: roboh sekian kali, warga puas dan pulang.
export const RICUH = { orang: 6, kartu: 2.3, lama: 14, jatuh: 2, sekaligus: 2, peluang: { kartu: 0.4, belakang: 0.3, merah: 0.6, wasit: 0.3, pemain: 0.6 } };
// Dua golongan kejadian dengan peluang tetap; yang muncul diundi dari daftarnya. pemain: kartunya pantas merah dan pelakunya Anda.
export const PILIHAN = { pemain: ['pemain', 'sandal'], wasit: ['wasit', 'ayam', 'kambing', 'joget'] };
export const mengamuk = (g) => !!g.ricuh && g.ricuh.jenis !== 'kartu' && g.ricuh.t > RICUH.kartu;

// Dipanggil saat tekel ditiup. f: { by, on, belakang }.
export function kartuKuning(g, f, random) {
  const { by, on, belakang } = f, U = RICUH.peluang; if (random() > U.kartu + (belakang ? U.belakang : 0)) return;
  const merah = !!belakang && random() < U.merah, bisa = by.team === 0 && !by.keeper && (!g.kunci || by === g.players[g.me]); let jenis = 'kartu'; // merah: pantasnya kartu merah
  if (!g.versus) { if (merah && bisa && !g.amuk.pemain && random() < U.pemain) jenis = 'pemain'; else if (!g.amuk.wasit && random() < U.wasit) jenis = 'wasit'; }
  const jatah = jenis; if (jenis !== 'kartu') jenis = PILIHAN[jenis][Math.floor(random() * PILIHAN[jenis].length)];
  by.kartu = (by.kartu || 0) + 1; g.ricuh = { jenis, t: 0, korban: jenis === 'pemain' ? by : g.wasit, by, jatuh: 0, bubar: 0 };
  if (jenis === 'sandal') g.ricuh.korban = by; if (jatah !== 'kartu') g.amuk[jatah] = true; // tiap golongan paling banyak sekali per laga
  isyarat(g, 'kartu', 0, RICUH.kartu); g.events.push({ type: 'kartu', by, on, merah });
}

// Satu warga melompati pagar di x, sisi s.
export const masuk = (w, x, s, i) => Object.assign(w, { aktif: true, pulang: false, kapok: 0, giliran: 0.6 * i, x: clamp(x, 3 - HALF_X, HALF_X - 3), z: s * ((HALF_Z + 2.4) - 0.4 * (i % 2)), dx: 0, dz: -s, vx: 0, vz: 0, spin: 0, move: '', moveT: 0, action: '', sakit: 0.62, darah: 1, luka: 0, energy: 1, stamina: 1, tired: false, wait: 0, safe: 0, guard: 0, injak: 0, oleh: null, target: null, laju: 4.7 + 0.24 * i });
function turun(g, R) {
  const k = R.korban, s = sign(k.z) || 1; R.sisi = s; if (R.jenis === 'pemain') setMe(g, k);
  g.warga.forEach((w, i) => masuk(w, k.x + (i - 2.5) * 4.2, s, i));
  g.events.push({ type: 'amuk', by: k, jenis: R.jenis });
}

// Perkelahiannya memakai aturan yang sama dengan laga biasa, di "laga kecil" yang hanya berisi pemain Anda (isi[0]), korbannya, dan warga. lain(p, f): pemain di luar itu; f dijalankan kalau ia sedang bebas.
export function arena(g, isi, input, dt, random) {
  const r = Object.assign(Object.create(g), { players: isi, owner: null, restart: null, goal: null, pass: null, foul: null, flags: [], ball: JAUH, kendali: [{ team: 0, me: 0, was: -1, meT: 9, hajar: 0, maju: 0 }], lain(p, f) { updateMove(g, p, dt, random); if (!p.move) p.dive > 0 ? guling(g, p, dt) : f(); } });
  for (const p of isi) updateMove(r, p, dt, random);
  const { x, z, punch: pukul, fly, slam, tackle } = input; control(r, r.kendali[0], { x, z, sprint: input.sprint && hypot(x, z) > 0.1, punch: pukul, fly, slam, tackle }, dt, random); return r;
}
export const pulangkan = (w, R, dt) => { if (w.action) act(w, ''); const s = sign(w.z) || R.sisi; if (abs(w.z) > (HALF_Z + 2.4) - 0.7) { w.aktif = false; return; } run(w, 0, s * (HALF_Z + 2.4) - w.z, 6.8, dt); }; // kembali ke balik pagar
export function tutup(g, k, me) { const { wasit } = g; for (const w of g.warga) w.aktif = false; for (const p of [k, me]) { p.sakit *= 0.4; p.kena = null; } if (me.action === 'celebrate') act(me, ''); if (wasit.move) Object.assign(wasit, { move: '', oleh: null }); act(wasit, ''); wasit.wait = 0; g.ricuh = null; g.events.push({ type: 'whistle', by: wasit }); }
export const pisahkan = (isi, dt) => { for (let i = 0; i < isi.length; i++) for (let j = i + 1; j < isi.length; j++) separate(isi[i], isi[j], dt); };
const JAUH = { x: 900, y: 0, z: 900, vx: 0, vy: 0, vz: 0 };
export function ricuhJalan(g, input, dt, random) {
  const R = g.ricuh, { wasit, players } = g, k = R.korban, tonton = (p, q) => shuffle(p, 0, 0, 0, q.x - p.x, q.z - p.z, dt); R.t += dt;
  const amuk = mengamuk(g); if (amuk && !R.sisi && !KEJUTAN[R.jenis]) turun(g, R);
  if (!amuk) {
    for (const p of players) { updateMove(g, p, dt, random); if (p.move) continue; if (p.dive > 0) guling(g, p, dt); else tonton(p, wasit); }
    tonton(wasit, R.by); pisahkan(players, dt); if (R.t >= RICUH.kartu) { g.ricuh = null; wasit.wait = 0; } return;
  }
  if (KEJUTAN[R.jenis]) return kejutanJalan(g, R, input, dt, random);
  const me = players[g.me], warga = g.warga.filter((w) => w.aktif), isi = [...new Set([me, k, ...warga])], awal = g.events.length;
  const r = arena(g, isi, input, dt, random);
  for (const p of players) if (!isi.includes(p)) r.lain(p, () => { if (apart(p, k) < 4.5) shuffle(p, p.x - k.x, p.z - k.z, 2.6, k.x - p.x, k.z - p.z, dt); else tonton(p, k); });
  if (k === wasit && !k.move) kabur(k, warga, R.bubar, max(0.62, 1 - (R.t - RICUH.kartu) * 0.05), dt);
  let menyerang = warga.filter((w) => w.move === 'punch' || w.move === 'fly').length;
  for (const [i, w] of warga.entries()) {
    w.giliran -= dt; if (w.move) continue;
    if (w.pulang || R.bubar) { pulangkan(w, R, dt); continue; }
    const d = apart(w, k), giliran = w.giliran <= 0 && menyerang < RICUH.sekaligus && !(k.move === 'down' && k.injak > 1);
    if (d > 3 && w.action !== 'marah') act(w, 'marah'); else if (d < 2.2 && w.action === 'marah') act(w, '');
    // Berlari kencang lalu dikecoh: terpeleset sandalnya sendiri.
    if (d < 3.2 && hypot(w.vx, w.vz) > 4.6 && (k.x - w.x) * w.dx + (k.z - w.z) * w.dz < -0.1 * d && random() < 9 * dt) { begin(w, 'down', 'trip', 1.5); Object.assign(w, { prone: true, spin: 0 }); g.events.push({ type: 'selip', by: w, on: k }); continue; }
    if (giliran && d < 1.55) { w.giliran = 1.5 + 1.8 * random(); menyerang++; if (random() < 0.3) flyKick(r, w, random); else punch(r, w); continue; }
    // Yang menunggu giliran mengepung dari segala arah, tidak bergerombol di satu titik.
    const a = i / warga.length * 2 * PI + R.t * 0.35, jarak = giliran ? 0.7 : 2.3, tx = k.x + k.vx * 0.35 + cos(a) * jarak - w.x, tz = k.z + k.vz * 0.35 + sin(a) * jarak - w.z, t = hypot(tx, tz);
    if (d > 3.4 || t > 2.6) run(w, tx, tz, giliran ? w.laju : min(w.laju, t * 2.4 + 1), dt); else shuffle(w, tx, tz, min(2.4, t * 1.8), k.x - w.x, k.z - w.z, dt);
  }
  pisahkan([...new Set([...players, wasit, ...warga])], dt);
  for (const e of g.events.slice(awal)) if ((e.type === 'hit' && e.kuat === 'jatuh') || e.type === 'trip' || e.type === 'banting') {
    if (e.on === k) R.jatuh++; else if (e.on.aktif && (++e.on.kapok > 1 || random() < 0.55)) e.on.pulang = true; // kapok: sesudah bangun langsung pulang
  }
  if (!R.bubar) {
    const habis = warga.every((w) => w.pulang), hasil = habis ? 'menang' : R.jatuh >= RICUH.jatuh ? 'roboh' : R.t > RICUH.kartu + RICUH.lama ? 'lolos' : '';
    if (hasil) { R.bubar = dt; g.events.push({ type: 'bubar', by: k, hasil, jenis: R.jenis }); }
  } else if ((R.bubar += dt) > 8 || (warga.every((w) => !w.aktif) && !fallen(k))) {
    tutup(g, k, me);
  }
}

// Wasit lari menjauhi kerumunan sambil melindungi kepala, dan membelok sebelum terpojok di pagar.
export function kabur(w, warga, aman, napas, dt) {
  let x = 0, z = 0, dekat = 99; for (const q of warga) { const d = max(0.5, apart(w, q)); dekat = min(dekat, d); x += (w.x - q.x) / d ** 2.4; z += (w.z - q.z) / d ** 2.4; }
  const n = hypot(x, z) || 1, px = -((w.x / HALF_X) ** 5) * 1.6, pz = -((w.z / HALF_Z) ** 5) * 1.6; x = x / n + px; z = z / n + pz;
  if (aman || dekat > 13) { if (w.action === 'takut') act(w, ''); return run(w, 0, 0, 0, dt); }
  if (w.action !== 'takut' && dekat < 7) act(w, 'takut'); run(w, x, z, (dekat < 3.5 ? 4.8 : 4.3) * napas, dt);
}
