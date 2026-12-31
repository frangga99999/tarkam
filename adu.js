// Adu penalti dan latihan kiper. Keduanya menumpang aturan laga biasa (tendangan, kiper, fisika bola); berkas ini hanya mengatur giliran, tempat berdiri, dan hasil tiap tendangan.
// g.adu.fase: 'buka' = pengumuman, 'main' = tendangan berlangsung (langkah laga biasa), 'hasil' = jeda melihat hasilnya.
import { BALL_R, HALF_X, HALF_Z, SPOT, act, arahkan, attackDir, beginRestart, chase, isyarat, passTo, rapikan, run, shuffle, tembak, tenang } from './game.js';
import { PAMUNGKAS, mulaiPamungkas } from './pamungkas.js';
const { min, max, abs, floor, hypot } = Math;

export const ADU = { wajib: 5, buka: 3.2, jeda: 2.2, jedaLatihan: 1.5, nyawa: 3, poin: { tepis: 100, tangkap: 150, jurus: 300, runtun: 10 } }; // runtun: tambahan tiap penyelamatan beruntun, paling banyak 10 kali
const jurusTembak = () => Object.keys(PAMUNGKAS).filter((j) => !PAMUNGKAS[j].bertahan), TERLARANG = ['sprint', 'tackle', 'punch', 'fly', 'slam', 'ganti', 'pass', 'lob', 'through', 'pelangi', 'tangkis', 'jurus', 'jurus2', 'ekstra', 'angkat'];

// Pemenang adu penalti dari daftar 1 (gol) dan 0 per tim, atau -1 kalau belum ada. Berhenti begitu yang tertinggal tidak mungkin mengejar; sesudah lima kali, satu per satu.
export function juaraAdu([a, b]) {
  const ga = a.reduce((x, y) => x + y, 0), gb = b.reduce((x, y) => x + y, 0), sa = max(0, ADU.wajib - a.length), sb = max(0, ADU.wajib - b.length);
  if (!sa && !sb) return a.length === b.length && ga !== gb ? (ga > gb ? 0 : 1) : -1;
  return ga > gb + sb ? 0 : gb > ga + sa ? 1 : -1;
}
// Adu penalti: hanya arah dan tombol tembak; selebihnya tidak berlaku.
export function saring(input) { const i = { ...input }; for (const k of TERLARANG) delete i[k]; if (!['kick', 'curl', 'drive'].includes(i.hold?.type)) delete i.hold; return i; }

export function mulaiAdu(g, pertama = 0) {
  g.adu = { jenis: 'penalti', fase: 'buka', t: 0, lepas: 0, team: pertama, pertama, hasil: [[], []], menang: -1, akhir: '', gol: false, tepis: false };
  g.events.push({ type: 'aduMulai' });
}
export function mulaiLatihan(g, random = Math.random) {
  g.adu = { jenis: 'latihan', fase: 'main', t: 0, lepas: 0, team: 1, n: 0, nyawa: ADU.nyawa, poin: 0, runtun: 0, terpanjang: 0, tangkap: 0, tepis2: 0, jurus: 0, akhir: '', gol: false, tepis: false, rencana: null };
  pasangTembakan(g, random);
}

const siapkan = (g) => Object.assign(g.adu, { fase: 'main', t: 0, lepas: 0, lama: 0, akhir: '', gol: false, tepis: false });
const bersih = (g) => { g.owner = g.pass = g.shotBy = g.corner = g.foul = g.pamungkas = g.badai = g.voli = g.ancam = g.restart = null; g.flags = []; g.wall = []; };
const diam = (g, x, z) => { Object.assign(g.ball, { x, y: BALL_R, z, vx: 0, vy: 0, vz: 0, curl: 0, spin: 0, goyang: 0 }); Object.assign(g.focus, { x, z }); };
// Yang tidak ikut menunggu di garis tengah, tiap tim berderet sendiri.
function deretkan(g, kecuali, s) { const n = [0, 0]; for (const p of g.players) if (!kecuali.includes(p)) { const i = n[p.team]++; rapikan(g, p, s * 1.5, (p.team ? 1 : -1) * (2.2 + 1.15 * i), s, 0); } }

// Kamera dan gawangnya sama untuk kedua tim: arah serang dibalik tiap giliran.
function pasangPenalti(g) {
  const A = g.adu, { team } = A; g.sisi = team ? -1 : 1; arahkan(g); bersih(g);
  const X = HALF_X - SPOT, bintang = g.kunci && team === 0 ? g.players[g.bintang] : null, kiper = g.players.find((p) => p.team !== team && p.keeper);
  const urut = g.players.filter((p) => p.team === team && !p.keeper).sort((a, b) => (b === bintang) - (a === bintang) || b.s.penalti - a.s.penalti || a.num - b.num), by = urut[A.hasil[team].length % urut.length];
  deretkan(g, [by, kiper], 1); rapikan(g, by, X - 3.4, by.kaki * -0.9, 1, 0); rapikan(g, kiper, HALF_X - 0.4, 0, -1, 0); diam(g, X, 0);
  beginRestart(g, 'penalty', team, X, 0, by); Object.assign(g.restart, { back: true, land: 0 });
  for (const K of g.kendali) if (K) Object.assign(K, { me: g.players.indexOf(K.team === team ? by : kiper), was: -1, meT: 0, hajar: 0, lompat: 0, press: false, armed: false, skip: false });
  siapkan(g); A.by = g.players.indexOf(by); isyarat(g, 'tiup', 0, 1); g.events.push({ type: 'whistle', by });
}

// Latihan: tiap lima tembakan makin dekat, makin cepat, dan makin sering dioper dulu; tembakan keenam, kedua belas, dan seterusnya memakai jurus.
export function pasangTembakan(g, random) {
  const JURUS = jurusTembak();
  const A = g.adu, s = attackDir(1), k = g.players[g.me]; bersih(g); A.n++;
  const L = min(5, floor((A.n - 1) / 5)), jurus = A.n % 6 === 0, tim = [9, 10, 8].map((i) => g.players[11 + i]), z = (random() * 2 - 1) * (9 + L), d = jurus ? 23 : 24 - 1.6 * L + 4 * (random() - 0.5);
  deretkan(g, [k, ...tim], s); rapikan(g, k, s * (HALF_X - 1.2), 0, -s, 0);
  const [by] = tim, x = s * (HALF_X - d); rapikan(g, by, x, z, s, -z / d);
  tim.slice(1).forEach((q, i) => rapikan(g, q, x + s * (2 + 3 * random()), z + (i ? -1 : 1) * (7 + 3 * random()), s, 0));
  diam(g, x + s * 0.7, z); g.owner = g.touch = by; g.att = 1; by.held = 0; g.tick = 0;
  siapkan(g); A.by = 11 + 9; A.rencana = { t: 1.5 - 0.17 * L, sasar: random() < 0.5 ? -1 : 1, pojok: 0.2 + 0.12 * L + 0.2 * random(), gaya: ['', 'curl', 'drive'][floor(random() * 3)], tenaga: 0.3 + 0.09 * L + 0.15 * random(), umpan: !jurus && random() < 0.12 * L ? 1 + floor(random() * 2) : 0, jurus: jurus ? JURUS[floor(random() * JURUS.length)] : '' };
}

// Gerak pemain komputer selama 'main': penembak latihan menggiring lalu menembak atau mengoper, yang lain menonton.
export function gerakAdu(g, p, dt, random) {
  const A = g.adu, R = A.rencana, s = attackDir(p.team);
  if (A.jenis === 'latihan' && p.team === 1 && R) {
    if (g.owner === p) {
      if (p.shot) return shuffle(p, 0, 0, 0, s, -p.z / 20, dt);
      if ((R.t -= dt) > 0) return run(p, s, -p.z * 0.03, 3.6, dt);
      if (R.jurus) { const j = R.jurus; R.jurus = ''; g.ki[1] = 1; if (mulaiPamungkas(g, p, j)) return; }
      if (R.umpan) { const q = g.players[11 + [9, 10, 8][R.umpan]]; R.umpan = 0; R.t = 0.12; return passTo(g, p, { q, how: '', gap: hypot(q.x - p.x, q.z - p.z) }); }
      return tembak(g, p, R.sasar * R.pojok, min(1, R.tenaga), R.gaya);
    }
    if (g.pass?.to === p) return chase(g, p, dt, random);
  }
  shuffle(p, 0, 0, 0, g.ball.x - p.x, g.ball.z - p.z, dt);
}

// Satu langkah. true = langkah laga biasa dilewati.
export function aduJalan(g, dt, random) {
  const A = g.adu; A.t += dt;
  if (A.fase === 'main') return false;
  tenang(g, dt, random);
  if (A.t < (A.fase === 'buka' ? ADU.buka : A.jenis === 'latihan' ? ADU.jedaLatihan : ADU.jeda)) return true;
  if (A.jenis === 'latihan') { if (A.nyawa > 0) pasangTembakan(g, random); else tamat(g); return true; }
  if (A.fase === 'hasil') { if (A.menang >= 0) { tamat(g); return true; } A.team = 1 - A.team; }
  pasangPenalti(g); return true;
}
function tamat(g) {
  bersih(g); g.pause = { type: 'full', t: 0 }; g.events.push({ type: 'full' });
  if (g.adu.jenis === 'penalti') for (const p of g.players) if (!p.move && !(p.dive > 0)) act(p, p.team === g.adu.menang ? 'celebrate' : 'dejected');
}

// Akhir tiap langkah 'main': apakah bolanya sudah ditangkap, ditepis, melebar, atau mati. Gol dilaporkan score() di game.js.
export function nilaiAdu(g, baru, dt) {
  const A = g.adu, b = g.ball, P = g.pamungkas; if (A.fase !== 'main') return;
  if (baru.some((e) => e.type === 'save')) A.tepis = true;
  if (g.owner?.keeper) return selesaikan(g, 'tangkap');
  A.lama += dt; if (g.restart || g.owner || g.pass || (P && (!P.lepas || P.duel))) { A.lepas = 0; if (A.lama > 16) selesaikan(g, 'lebar'); return; }
  A.lepas += dt; const s = attackDir(A.team);
  if (abs(b.x) > HALF_X + BALL_R || abs(b.z) > HALF_Z || A.lepas > 3.2 || (A.lepas > 0.35 && s * b.vx < 1.5 && s * b.x < HALF_X - 0.6 && (A.tepis || s * b.vx < -1) && A.t > 0.6)) selesaikan(g, A.tepis ? 'tepis' : 'lebar');
}

// akhir: 'gol', 'tangkap', 'tepis', atau 'lebar'.
export function selesaikan(g, akhir) {
  const A = g.adu; if (A.fase !== 'main') return;
  const by = g.touch?.team === A.team ? g.touch : g.players[A.by], k = g.players.find((p) => p.keeper && p.team !== A.team), gol = akhir === 'gol', jurus = !!g.pamungkas || !!A.rencana && A.n % 6 === 0;
  Object.assign(A, { fase: 'hasil', t: 0, akhir, gol }); g.restart = null; g.pass = null; if (g.pamungkas) g.pamungkas = null;
  if (A.jenis === 'penalti') { A.hasil[A.team].push(+gol); A.menang = juaraAdu(A.hasil); } else if (gol) { A.nyawa--; A.runtun = 0; } else if (akhir !== 'lebar') {
    const tangkap = akhir === 'tangkap'; A[tangkap ? 'tangkap' : 'tepis2']++; if (jurus) A.jurus++;
    A.runtun++; A.terpanjang = max(A.terpanjang, A.runtun); A.poin += (jurus ? ADU.poin.jurus : tangkap ? ADU.poin.tangkap : ADU.poin.tepis) + ADU.poin.runtun * min(10, A.runtun - 1);
  }
  if (!by.move) act(by, gol ? 'celebrate' : 'dejected'); if (k && !k.move && !(k.dive > 0) && !g.owner) act(k, gol ? 'dejected' : 'celebrate');
  if (gol) g.events.push({ type: 'goal', by, jurus: '', adu: true });
  g.events.push({ type: 'adu', by, on: k, akhir });
}
