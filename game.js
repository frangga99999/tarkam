import { BALL_R, GRAVITY, ROLL, fly, solve, roll } from './bola.js';
import { SILANG, SUNDUL, bisaSalto, bisaTerbang, lintasSilang, lintasSundul, pilihSundul } from './udara.js';
import { GAYA, KONTAK, pilihKontak, tenagaOtomatis, sudut, tendang, hantam } from './tembak.js';
import { KEDUA, PAMUNGKAS, kiperSah, isiKi, mulaiPamungkas, ancang, duelJalan, hempasGol, terbang, badaiJalan } from './pamungkas.js';
import { RICUH, kartuKuning, ricuhJalan } from './ricuh.js';
import { KAMPUNG, KUNCI, DRIBEL, naikkan, pemain } from './tim.js';
import { aduJalan, gerakAdu, mulaiAdu, nilaiAdu, saring, selesaikan } from './adu.js';
import { catatStat, createCatatan, statOrang } from './stat.js';

// Aturan permainan 11 lawan 11, tanpa Three.js supaya bisa diuji di Node.
// Tim 0 (Anda) menyerang ke +x di babak pertama, tim 1 (lawan) ke -x. Mode versus: tim 1 juga dimainkan manusia (g.kendali[1]).
// Kartu (hanya kuning) hanya untuk tekel, lihat ricuh.js. Memukul, menendang, dan membanting orang tidak pernah ditiup; wasit hanya mengurus offside, tekel yang tidak mengenai bola, dan bola mati.
// Kedua tim bertukar gawang sesudah turun minum: arah serang selalu lewat attackDir(), tidak pernah dari tanda x mentah.
// Ukuran resmi: 105 x 68 m, gawang 7,32 x 2,44 m (Law 1).
export { BALL_R };
const segar = (p) => 0.3 + 0.7 * p.stamina; // batas atas tenaga sprint: makin lelah makin pendek
export const HALF_X = 52.5, HALF_Z = 34;
export const GOAL_HALF = 3.66, GOAL_H = 2.44, GOAL_DEPTH = 2;
export const BOX_X = 16.5, BOX_Z = 20.16, SIX_X = 5.5, SIX_Z = 9.16, SPOT = 11, CIRCLE = 9.15; // kotak penalti, kotak gawang, titik penalti, lingkaran

// Angka-angka ini yang diubah untuk mengatur tingkat kesulitan.
export const TUNE = {
  run: 5.2, sprint: 7.8, dribble: 0.97, // m/s; pembawa bola sedikit lebih lambat daripada pengejarnya
  foeSpeed: 0.95,                  // laju lawan dibanding tim Anda: tuas utama tingkat kesulitan
  accel: 17, brake: 20, turnRate: 11, sprintTurn: 4.6, // rad/s; makin kencang makin lebar beloknya
  drain: 9.5, rest: 15,            // detik sampai tenaga sprint habis, dan sampai penuh lagi
  // Stamina selama laga, berkurang per detik saat jalan, lari, dan sprint. Yang lelah: sprintnya pendek, larinya pelan, sentuhannya kasar, pukulannya lemah, dan mudah dibanting.
  lelah: [0.0003, 0.0011, 0.0042], minum: 0.25, // minum: yang pulih saat turun minum
  subs: 3,                         // jatah pergantian tiap tim
  tipu: 0.5, tipuAhli: 0.45, bosan: 0.3, // gerak tipu: peluang dasar mengecoh penjaga, pengaruh selisih status, dan berkurangnya kalau diulang-ulang
  aiTipu: 0.7,                     // sesering apa pembawa bola komputer menipu penjaga di depannya (per detik)
  shotRange: 42, shotScatter: 0.055, aiScatter: 0.14, // lebih jauh dari ini bola dihantam ke depan gawang; sebaran dalam radian, bertambah kalau ditempel. Mesin tembakannya di tembak.js
  passTrue: 0.9, passHard: 0.22, passNear: 0.45, passWide: 2.4, // peluang operan tepat di kaki (dalam 45 cm) saat bebas, dan pengurangannya saat keadaan sulit; sisanya meleset sampai 2,4 m
  passPace: 7.6, passRise: 0.17,   // laju bola mendatar saat sampai (m/s): umpan pendek pelan dan enak dikontrol, umpan jauh kencang supaya tidak terpotong
  chipOver: 0.3,                   // jalur operan setertutup ini: bola dicungkil melewati lawan
  passSafe: 2,                     // makin besar makin memilih teman yang bebas di sekitar arah tombol
  block: 0.18,                     // peluang lawan yang menempel memblok bola tepat saat ditendang
  touch: 0.3,                      // peluang sentuhan pertama yang sulit gagal, bola memantul lepas dari kaki
  cut: 0.5, cutFast: 0.42,          // jangkauan kaki lawan memotong operan yang pelan dan yang kencang (m)
  passHelp: 0.6,                   // bantuan tenaga: 1 = selalu pas untuk penerima, 0 = murni dari lamanya tombol ditahan
  reach: 0.9, shield: 0.4, steal: 1, mySteal: 3, // jangkauan kaki; lama bola aman sesudah dikuasai; peluang per detik mencungkil bola yang digiring; Anda lebih jitu
  // Tekel: meluncur, lalu bangkit. Kalau meleset, Anda tertinggal selama bangkit.
  tackleSpeed: 10.5, tackleTime: 0.5, tackleRise: 0.55, tackleReach: 0.8,
  luka: 0.2, sembuh: 0.05, pingsan: 2.5, nyawa: 3, // darah yang hilang tiap pukulan (dikali tenaganya), pulihnya per detik sesudah 5 detik tidak dipukul, lama pingsan dari roboh sampai tegak, dan nyawa tiap pemain di mode versus
  tangkis: 0.6, tepat: 0.26,       // lama satu tangkisan; pukulan yang datang secepat ini sesudah tombolnya ditekan ditepis sempurna
  jeda: 0.3,                       // pukulan dan tendangan orang dimainkan sampai selesai, lalu berhenti sejenak sebelum yang berikutnya
  waitTackle: 1.2, waitPunch: 0.35, waitFly: 1.3, waitSlam: 1.6, // jeda sebelum bisa menekel, memukul, atau menendang terbang lagi
  downTackle: 1.4, downPunch: 2, downKO: 4.5, // lama tergeletak (detik); KO kalau sakitnya sudah penuh
  hurt: 0.32, heal: 0.015,         // rasa sakit yang ditambahkan tiap pukulan (dikali tenaganya), dan pulihnya per detik
  stompMax: 4,                     // setelah diinjak atau dipukuli sekian kali di tanah, korban berguling lolos
  safe: 1,                         // kebal sejenak sesudah bangkit
  guard: 12, guardUp: 0.4,         // sesudah kena pukul, waspada selama ini; peluang menangkis tiap pukulan dari depan
  alert: 7,                        // teman korban di sekitarnya waspada selama ini
  revenge: 0.6,                    // peluang korban mengejar balik pemukulnya setelah bangkit
  slamReach: 1.15, slamWall: 0.12, slamGuard: 0.34, slamDeny: 0.55, // bantingan: jarak cengkeraman (m), peluang lepas saat lengah, saat waspada, dan tambahannya kalau Anda menekan tombol tepat saat dicengkeram
  refTackle: 0.85,                 // peluang wasit meniup tekel yang mengenai kaki tanpa menyentuh bola
  poke: 0.7, charge: 0.55,         // bertahan: peluang sodokan kaki merebut bola, dan peluang adu bahu membuat pembawa bola kehilangan imbang
  half: 240,                       // detik nyata per babak
  aiDodge: 0.45,                   // peluang pemain komputer melompati tekel
  aiTackle: 0.35, mateTackle: 0.4, aiPunch: 0.12, aiRevenge: 3, aiSlam: 0.25, aiPamungkas: 0.25, jituJurus: 0.42, jituKiper: 0.3, // peluang per detik saat menempel; lebih galak sesudah dipukul; aiSlam: bagian serangan jarak dekat yang berupa bantingan
  aiBite: 0.5,                     // penekan menjaga jarak, lalu menyambar bola sesering ini (per detik)
  read: 1, readLob: 1.6, readYou: 0.4,          // detik sampai tim lawan membaca arah operan mendatar dan umpan lambung
  aiThink: 0.45,                   // jeda antara keputusan pembawa bola komputer
  aiPatient: 1.2,                  // makin besar makin lama menggiring sebelum mengoper
  aiThrough: 0.4,                  // peluang pembawa bola komputer mencari celah untuk umpan terobosan
  aiMark: 0.5, mateMark: 0.65,     // seketat apa lawan dan teman menjaga orang
  aiRuns: 3, mateRuns: 4,        // sesering apa lawan dan teman menusuk ke belakang garis
  aiCare: 1.1,                     // makin besar makin takut operannya terpotong
  lofty: 0.22,                     // keengganan mengoper melambung
  aiEager: 2.1,                    // makin besar makin suka menembak
  penalty: 0.4,                    // peluang kiper menebak arah penalti
  save: 0.98, saveHard: 0.2, react: 0.13, keeperSpeed: 4.4, // peluang dasar menepis, berkurangnya untuk bola kencang dan di ujung jangkauan, waktu reaksi, laju geser
};
const { hypot, abs, sign, min, max, exp, cos, sin, atan2, PI } = Math;
// Tingkat kesulitan: seberapa kencang lawan berlari, sejitu apa tembakannya, dan segalak apa ia menjaga dan menyambar bola.
export const SULIT = {
  mudah: { nama: 'Mudah', foeSpeed: 0.89, aiScatter: 0.21, aiBite: 0.3, aiMark: 0.35, steal: 0.7, jituJurus: 0.28, jituKiper: 0.18 }, sedang: { nama: 'Sedang' },
  sulit: { nama: 'Sulit', foeSpeed: 0.99, aiScatter: 0.1, aiBite: 0.9, aiMark: 0.68, steal: 1.5, jituJurus: 0.55, jituKiper: 0.42 }, ganas: { nama: 'Ganas', foeSpeed: 1.04, aiScatter: 0.065, aiBite: 1.5, aiMark: 0.85, steal: 2.2, jituJurus: 0.7, jituKiper: 0.55 },
};
export const pasangSulit = (nama) => { const { nama: _, ...ubah } = SULIT[nama] || SULIT.sedang; Object.assign(TUNE, ubah); };
const GOAL_PAUSE = 4.6, WALK = 1.5, JOG = 3.2, OUT_X = HALF_X + 4, OUT_Z = HALF_Z + 3.4; // OUT: pagar bambu

const clamp = (v, lo, hi) => max(lo, min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;
const wrap = (a) => atan2(sin(a), cos(a));
// Arah serang laga yang sedang dihitung; step() memasangnya dari g.sisi, jadi beberapa laga boleh dihitung bergantian.
let sisi = 1;
export const arahkan = (g) => { sisi = g.sisi; };
export const attackDir = (team) => (team === 0 ? sisi : -sisi);
const manusia = (g, p) => p === g.players[g.kendali[p.team]?.me]; // pemain yang sedang dikendalikan orang
export const apart = (a, b) => hypot(a.x - b.x, a.z - b.z);

// Formasi: sepuluh tempat berisi peran, kedalaman dalam blok (0 = garis belakang, 1 = ujung tombak), dan sisi (-1 kiri .. 1 kanan menurut arah serang).
// KP kiper, BT bek tengah, BK bek sayap, GL gelandang, SY sayap, PY penyerang.
export const FORMASI = {
  '4-3-3': [['BK', 0.12, 0.95], ['BT', 0, 0.32], ['BT', 0, -0.32], ['BK', 0.12, -0.95], ['GL', 0.33, 0.04], ['GL', 0.55, 0.45], ['GL', 0.62, -0.42], ['SY', 0.9, 0.88], ['PY', 1, 0], ['SY', 0.9, -0.88]],
  '4-4-2': [['BK', 0.1, 0.92], ['BT', 0, 0.3], ['BT', 0, -0.3], ['BK', 0.1, -0.92], ['SY', 0.55, 0.9], ['GL', 0.4, 0.28], ['GL', 0.52, -0.26], ['SY', 0.55, -0.9], ['PY', 1, 0.24], ['PY', 0.88, -0.26]],
  '4-2-3-1': [['BK', 0.12, 0.95], ['BT', 0, 0.3], ['BT', 0, -0.3], ['BK', 0.12, -0.95], ['GL', 0.34, 0.3], ['GL', 0.34, -0.3], ['GL', 0.7, 0], ['SY', 0.74, 0.88], ['PY', 1, 0], ['SY', 0.74, -0.88]],
  '3-5-2': [['BK', 0.4, 0.97], ['BT', 0, 0.5], ['BT', 0, -0.5], ['BK', 0.4, -0.97], ['BT', -0.03, 0], ['GL', 0.36, 0.3], ['GL', 0.36, -0.3], ['GL', 0.68, 0], ['PY', 1, 0.26], ['PY', 0.94, -0.26]],
  '5-3-2': [['BK', 0.14, 0.97], ['BT', 0, 0.46], ['BT', 0, -0.46], ['BK', 0.14, -0.97], ['BT', -0.03, 0], ['GL', 0.42, 0.5], ['GL', 0.36, 0], ['GL', 0.42, -0.5], ['PY', 1, 0.24], ['PY', 0.9, -0.24]],
  '3-4-3': [['BK', 0.44, 0.95], ['BT', 0, 0.5], ['BT', 0, -0.5], ['BK', 0.44, -0.95], ['BT', -0.03, 0], ['GL', 0.42, 0.26], ['GL', 0.42, -0.26], ['SY', 0.9, 0.8], ['PY', 1, 0], ['SY', 0.9, -0.8]],
};
// Mesin menyerang dan mesin bertahan punya pengaturannya sendiri. dorong/garis: blok lebih maju (m); lebar/rapat: rentang ke samping; lari: seberapa sering menusuk; langsung: selera mengoper ke depan; tekan: seberapa galak menekan.
export const SERANG = { sabar: { dorong: -2, lebar: 1.06, lari: 0.6, sabar: 1.35 }, seimbang: { dorong: 0, lebar: 1, lari: 1, sabar: 1 }, langsung: { dorong: 4, lebar: 0.94, lari: 1.7, sabar: 0.6 } };
export const TAHAN = { rendah: { garis: -8, rapat: 0.86, tekan: 0.65 }, seimbang: { garis: 0, rapat: 1, tekan: 1 }, tinggi: { garis: 8, rapat: 1.04, tekan: 1.6 }, agresif: { garis: 12, rapat: 1.08, tekan: 2.1 } };
const NOMOR = [[1, 2, 4, 5, 3, 6, 8, 10, 7, 9, 11], [1, 2, 4, 5, 3, 7, 6, 8, 11, 9, 10]], CADANGAN = [12, 13, 14, 15, 16]; // 12 kiper cadangan
// Tempat saat sepak pojok: jarak dari garis gawang, lalu z (+ = sisi bendera). Dibagikan menurut urutan peran: yang menyerang penyerang dan bek tengah dulu, yang bertahan bek dulu.
const CORNER = [[[6, 0], [7, 4.5], [7, -3], [9.5, 1], [9, -6], [12, 6], [18, 2], [21, -7], [43, 9], [43, -9]], [[5, 0.5], [5.5, -3], [4, 4.5], [7, -6.5], [8, 2.5], [9, -2], [14, 6], [13, -5], [21, 1], [33, 0]]];
const URUT = ['PY BT SY GL BK', 'BT BK GL SY PY'];

// Status pemain di luar bola dan di kaki: p.s berisi -1..1 dengan 0 = angka di TUNE. Dipasang ulang saat pergantian pemain.
const DATAR = Object.fromEntries(KUNCI.map((k) => [k, 0]));
export const pasang = (p, k) => { const { s, dribel, laju, kaki, lemah, tinggi } = pemain(k, p.num); return Object.assign(p, { s, kaki, lemah, tinggi, dribel: DRIBEL[dribel], laju }); };
const makePlayer = (team, num, role, depth, side) => ({
  s: DATAR, kaki: 1, lemah: 0.5, tinggi: 1.75, dribel: DRIBEL.lengkap, laju: 'rata', gocek: null, letus: 0, ekstra: 0, sergap: null, bosan: 0, // ekstra: sisa tenaga ekstra; sergap: terjangan samping (keduanya hanya mode legenda); letus: sisa ledakan lari sesudah gerak tipu; bosan: lawan mulai hafal
  team, num, role, depth, side, cpu: team > 0, keeper: role === 'KP', x: 0, z: 0, dx: attackDir(team), dz: 0, vx: 0, vz: 0, spin: 0, sprint: false, energy: 1, stamina: 1, tired: false,
  cooldown: 0, jump: 0, loncat: null, shot: null, queue: null, hold: false, held: 0, trap: 0, terima: null, sisa: null, mau: null, dive: 0, diveT: 0, diveSide: 0, gaya: '', lompat: 0, siaga: false, diam: 0, move: '', moveT: 0, moveEnd: 0, struck: false, dodger: null, target: null,
  wait: 0, safe: 0, guard: 0, angry: 0, sakit: 0, darah: 1, luka: 0, nyawa: TUNE.nyawa, pingsan: false, celah: 0, alibi: 0, combo: false, jurus: '', injak: 0, dekati: 0, prone: false, oleh: null, tahan: 0, balas: null, balasT: 0, kena: null, mood: '', action: '', actionId: 0, actionTime: 0, arah: 0,
  think: 0, tx: 0, tz: 0, pace: 0, still: false, runT: 0, bite: 0, mark: null, eta: 9, ex: 0, ez: 0, pojok: [20, 0], masuk: 0, tepi: 0, // rencana pemain komputer, dan nomor pengganti yang menunggu
});

// Mengganti formasi: tiap orang mengambil tempat baru yang paling dekat dengan tempat lamanya.
export function pakaiFormasi(g, team, nama) {
  const sisa = g.players.filter((p) => p.team === team && !p.keeper), baru = FORMASI[nama].map((f) => ({ f }));
  const pasangan = sisa.flatMap((p) => baru.map((b) => ({ p, b, jauh: hypot((p.depth - b.f[1]) * 1.5, p.side - b.f[2]) }))).sort((a, b) => a.jauh - b.jauh);
  const sudah = new Set();
  for (const { p, b } of pasangan) if (!sudah.has(p) && !sudah.has(b)) { sudah.add(p).add(b); [p.role, p.depth, p.side] = b.f; p.think = 0; }
  g.formasi[team] = nama;
}

// Papan taktik: pemain digeser bebas (depth 0 = garis bek, 1 = ujung tombak; side -1..1) atau bertukar tempat. Perannya mengikuti tempat berdirinya.
export const peranDi = (depth, side) => (abs(side) > 0.68 ? (depth < 0.5 ? 'BK' : 'SY') : depth < 0.2 ? 'BT' : depth < 0.82 ? 'GL' : 'PY');
const dariNomor = (g, team, num) => g.players.find((p) => p.team === team && p.num === num && !p.keeper);
export function geserPemain(g, team, num, depth, side) {
  const p = dariNomor(g, team, num); if (!p || !Number.isFinite(depth) || !Number.isFinite(side)) return false;
  p.depth = clamp(depth, -0.05, 1); p.side = clamp(side, -1, 1); p.role = peranDi(p.depth, p.side); p.think = 0; g.formasi[team] = 'Racikan'; return true;
}
export function tukarTempat(g, team, a, b) {
  const p = dariNomor(g, team, a), q = dariNomor(g, team, b); if (!p || !q || p === q) return false;
  for (const k of ['role', 'depth', 'side']) [p[k], q[k]] = [q[k], p[k]]; p.think = q.think = 0; return true;
}

// Pergantian: dicatat dulu, lalu pemainnya berlari ke garis tepi terdekat saat bola mati dan penggantinya masuk dari sana. num 0 membatalkan. Mengembalikan false kalau tidak boleh.
export function gantiPemain(g, p, num) {
  if (!num) { p.masuk = 0; return true; }
  const antre = g.players.filter((q) => q.team === p.team && q !== p && q.masuk);
  if (g.kunci && p === g.players[g.me]) return false; // mode legenda: Anda tidak ditarik keluar
  if (!g.bangku[p.team].includes(num) || (num === 12) !== p.keeper || antre.some((q) => q.masuk === num) || g.jatah[p.team] - antre.length < 1 || p.move === 'ganti') return false;
  p.masuk = num; return true;
}
function tukar(g, p) {
  const keluar = p.num;
  g.bangku[p.team] = g.bangku[p.team].filter((n) => n !== p.masuk); g.jatah[p.team]--;
  if (p.nyawa <= 0) g.jatah[p.team]++; // penggantian karena K.O. tidak memakan jatah
  Object.assign(p, { num: p.masuk, masuk: 0, stamina: 1, energy: 1, tired: false, sakit: 0, darah: 1, luka: 0, nyawa: TUNE.nyawa, pingsan: false, kena: null, balas: null, guard: 0, angry: 0, bosan: 0 });
  pasang(p, g.tim[p.team]);
  g.events.push({ type: 'ganti', by: p, keluar });
}

// Memberi tahu tampilan animasi sekali-jalan yang harus diputar. time: lamanya (0 = sepanjang klip aslinya).
export function act(p, name, time = 0) { p.action = name; p.actionId++; p.actionTime = time; }

// tim: nomor kampung [Anda, lawan]. legenda: nomor punggung satu pemain yang Anda mainkan sepanjang laga (0 = kendali berpindah-pindah).
// versus: tim lawan juga dikendalikan manusia; tidak ada tim yang memakai angka khusus komputer.
const kendali = (team) => ({ team, me: team * 11 + 9, was: -1, meT: 0, hajar: 0, press: false, armed: false, skip: false, maju: 0 });
export function createGame(first = 0, { tim = [0, 1], legenda = 0, naik = null, versus = false, kiper = [], penalti = false } = {}) { // penalti: laga seri dilanjutkan adu penalti
  sisi = 1;
  const desa = tim.map((k) => KAMPUNG[k]);
  const g = {
    tim, jurus: desa.map((d) => d.jurus), jurus2: desa.map((d) => d.jurus2), jurusKiper: desa.map((d, i) => kiperSah(kiper[i]) || d.kiper), kunci: false, bebas: false, pagar: false, penalti, adu: null, bintang: -1, stat: [], catatan: createCatatan(), simpan: 1, voli: null, kejut: 0, panggil: null, panggilT: 3, minta: 0, nilai: 6, // kejut: detik tambahan sebelum kiper membaca voli buatan sendiri; bebas: tanpa offside dan pelanggaran; pagar: pagar bambu memantulkan bola, tidak ada bola keluar; simpan: isi tenaga ekstra 0..1; voli: yang mengangkat bola untuk dirinya sendiri; panggil: teman yang sedang meminta bola
   
    kendali: [kendali(0), versus ? kendali(1) : null], versus, sisi: 1, score: [0, 0], owner: null, goal: null, restart: null,
    clock: 0, half: 1, pause: null, foul: null, flags: [], wall: [], // jam, babak, jeda babak, pelanggaran yang menunggu ditiup, yang berdiri offside saat bola ditendang, pagar betis
    events: [], // kejadian untuk tampilan (debu, komentar); dikosongkan oleh main.js
    ball: { x: 0, y: BALL_R, z: 0, vx: 0, vy: 0, vz: 0, curl: 0, spin: 0 },
    players: desa.flatMap(({ formasi }, team) => { const dua = formasi === '4-4-2'; return [['KP', 0, 0], ...FORMASI[dua ? '4-4-2' : '4-3-3']].map((f, i) => pasang(makePlayer(team, NOMOR[+dua][i], ...f), tim[team])); }),
    formasi: ['', ''], taktik: desa.map(({ taktik: [serang, tahan] }) => ({ serang, tahan })), balik: 0, ki: [0, 0], pamungkas: null, badai: null, // ki: meteran jurus pamungkas
    bangku: [[...CADANGAN], [...CADANGAN]], jatah: [TUNE.subs, TUNE.subs], wasit: Object.assign(makePlayer(0, 0, 'WASIT', 0, 0), { team: 2, cpu: true, num: 1, x: -4, z: -10, dz: 1, dx: 0, tanda: null }),
    ricuh: null, amuk: { pemain: false, wasit: false }, warga: Array.from({ length: RICUH.orang }, (_, i) => Object.assign(makePlayer(0, i + 1, 'WARGA', 0, 0), { team: 3, aktif: false })), // warga: penonton yang bisa turun ke lapangan
    ancam: null, touch: null, pass: null, shotBy: null, since: 9, loose: 0, // sentuhan terakhir, operan yang sedang berjalan, umur tendangan, lama bola lepas
    att: 0, tilt: [1, 0], focus: { x: 0, z: 0 }, tick: 0, line: [0, 0], chaser: [null, null], cover: [null, null], corner: null,
  };
  // Singkatan untuk kendali tim 0: g.me, g.maju, dan seterusnya.
  for (const k of ['me', 'was', 'meT', 'hajar', 'press', 'armed', 'skip', 'maju']) Object.defineProperty(g, k, { get: () => g.kendali[0][k], set: (v) => { g.kendali[0][k] = v; } });
  if (versus) for (const p of g.players) p.cpu = false;
  desa.forEach((d, team) => pakaiFormasi(g, team, d.formasi));
  if (legenda) { const i = g.players.findIndex((p) => p.team === 0 && p.num === legenda); if (i >= 0) { g.me = g.bintang = i; g.kunci = true; g.statku = statOrang(g, g.players[i]); if (naik) { g.profil = naikkan(pemain(tim[0], legenda), naik); g.players[i].s = g.profil.s; } } } // naik: status yang sudah dilatih dalam karier
  g.first = first;
  kickoff(g, first);
  return g;
}

// Menaruh satu pemain di (x, z) menghadap (dx, dz) dan mengakhiri semua gerakannya; penggantinya masuk kalau sedang ditunggu.
export function rapikan(g, p, x, z, dx, dz) {
  if (p.masuk) tukar(g, p); const d = hypot(dx, dz) || 1;
  Object.assign(p, {
    x, z, dx: dx / d, dz: dz / d, vx: 0, vz: 0, spin: 0, cooldown: 0, terima: null, sisa: null, shot: null, queue: null, hold: false, dive: 0, diam: 0, move: '', target: null, oleh: null, wait: 0, safe: 0, mood: '', action: '', gocek: null, letus: 0, runT: 0, bite: 0, mark: null, balas: null, injak: 0, still: true, think: 0, energy: max(p.energy, min(0.7, segar(p))),
  });
  p.tx = p.x; p.tz = p.z;
}

// Kedua tim di paruhnya sendiri; pengambil berdiri di belakang bola.
function kickoff(g, team) {
  g.goal = g.owner = g.corner = g.foul = g.pamungkas = g.badai = null;
  for (const p of g.players) { const s = attackDir(p.team); rapikan(g, p, s * (p.keeper ? 1.5 - HALF_X : lerp(-33, p.team === team ? -1.5 : -10.5, p.depth)), s * p.side * (p.role === 'PY' ? 14 : 25), s, 0); }
  const by = [9, 10, 6, 7, 5].map((i) => g.players[team * 11 + i]).find((p) => !fallen(p));
  Object.assign(by, { x: attackDir(team) * -0.75, z: 0 });
  beginRestart(g, 'kickoff', team, 0, 0, by);
  Object.assign(g.ball, { x: 0, y: BALL_R, z: 0, vx: 0, vy: 0, vz: 0 });
  Object.assign(g.focus, { x: 0, z: 0 });
}

// ---- bola ----
export function launch(g, p, vx, vy, vz, curl = 0, spin = 0) {
  g.owner = g.restart = g.pass = g.shotBy = null;
  g.touch = p; g.since = 0;
  g.tick = 0; // semua orang membaca bola yang baru ini pada langkah berikutnya
  Object.assign(p, { cooldown: 0.45, hold: false, shot: null, trap: 0, sisa: null });
  Object.assign(g.ball, { vx, vy, vz, curl, spin, goyang: 0, slip: 0 });
}

// Membuang bola melewati garis gawang sendiri di luar tiang: titik lewatnya dihitung dulu, jadi tidak pernah menjadi gol bunuh diri. Hasilnya sepak pojok.
function kebelakang(g, p, random, t = 0.55 + 0.3 * random()) {
  const f = solve(g.ball, { x: -attackDir(p.team) * (HALF_X + 0.3), y: 0.3 + 1.6 * random(), z: (sign(g.ball.z) || 1) * max(abs(g.ball.z) + 1, GOAL_HALF + 1.2 + 4 * random()) }, t);
  launch(g, p, f.vx, f.vy, f.vz);
}
// Merebut bola di dekat garis samping: sering kali hanya tercungkil keluar, kadang terakhir menyentuh kaki yang direbut.
function rampas(g, p, random) {
  const { ball, owner } = g, tepi = HALF_Z - abs(ball.z);
  if (p.keeper || g.pagar || tepi > 14 || random() > (manusia(g, p) ? 0.45 : 1) * (1 - tepi / 24)) return gain(g, p);
  if (owner) Object.assign(owner, { cooldown: 0.8, shot: null, sisa: null });
  launch(g, p, ball.vx * 0.3 + (random() - 0.5) * 7, 0.6 + 1.6 * random(), sign(ball.z) * (6 + 0.7 * tepi + 2 * random()));
  if (owner && random() < 0.35) g.touch = owner;
}

export function gain(g, p) {
  if (g.owner) Object.assign(g.owner, { cooldown: 0.8, shot: null, sisa: null });
  g.owner = g.touch = p;
  g.pass = g.shotBy = g.corner = null; g.flags = [];
  g.att = p.team;
  Object.assign(p, { held: 0, runT: 0, think: 0.4, hold: p.keeper && inBox(p) });
  if (p.queue && manusia(g, p)) { const q = p.queue; p.queue = null; play(g, p, q); }
}

export const goalDist = (team, o) => hypot(attackDir(team) * HALF_X - o.x, o.z); // jarak ke gawang yang diserang tim ini
const inBox = (p) => -attackDir(p.team) * p.x > HALF_X - BOX_X && abs(p.z) < BOX_Z;
const nearFoe = (g, p) => { let d = 99; for (const q of g.players) if (q.team !== p.team && !fallen(q)) d = min(d, apart(p, q)); return d; };

// Lama umpan lambung di udara; dinaikkan kalau ada lawan berdiri di bawah lintasannya yang masih rendah. Jalur bersih: bola lebih datar dan cepat.
function hang(g, team, x, z, d) {
  const { ball } = g, ux = (x - ball.x) / d, uz = (z - ball.z) / d; let t = 0.88 + d / 34;
  for (const f of g.players) {
    const s = (f.x - ball.x) * ux + (f.z - ball.z) * uz, u = s / d;
    if (f.team === team || fallen(f) || s < 1.2 || u > 0.8 || abs((f.x - ball.x) * uz - (f.z - ball.z) * ux) > 1.3) continue;
    t = max(t, min(1.05 + d / 25, Math.sqrt(2.4 / (GRAVITY / 2 * u * (1 - u))))); // tinggi di atas kepalanya = g/2 t^2 u (1-u)
  }
  return t;
}
const pace = (d) => TUNE.passPace + TUNE.passRise * min(d, 20);

// Ke mana dan sekencang apa bola dikirim supaya bertemu penerima yang sedang berlari. how: '' mendatar, 'lob' melambung, 'throw' dari tangan.
function aim(g, q, how, team = q.team) {
  const { ball } = g, lead = q.keeper ? 0 : 0.85;
  let x = q.x, z = q.z, t = 0, v = 0, d = 0;
  for (let i = 0; i < 3; i++) {
    x = clamp(q.x + clamp(q.vx * t * lead, -11, 11), 1.5 - HALF_X, HALF_X - 1.5); z = clamp(q.z + clamp(q.vz * t * lead, -11, 11), 1.5 - HALF_Z, HALF_Z - 1.5);
    d = hypot(x - ball.x, z - ball.z) || 0.1;
    if (how) { t = how === 'throw' ? 0.4 + d / 22 : hang(g, team, x, z, d); v = d / t; } else { v = pace(d) + ROLL * d; t = Math.log(v / pace(d)) / ROLL; }
  }
  return { x, z, d, t, v };
}

// Peluang bola sampai: lawan yang sempat memotong jalurnya, atau (bola lambung) yang lebih dekat ke tempat jatuhnya.
function chance(g, team, q, a, how, gap = false) { // gap: umpan ke ruang kosong; lawan sempat berlari menutup jalurnya, bukan cuma menjulurkan kaki
  const { ball } = g, ux = (a.x - ball.x) / a.d, uz = (a.z - ball.z) / a.d, mine = max(0, hypot(q.x - a.x, q.z - a.z) - hypot(q.vx, q.vz) * a.t), late = 5 * max(0, a.t - (how ? TUNE.readLob : TUNE.read)); // late: yang sempat ditempuh lawan sebelum bola tiba
  let worst = 9;
  for (const f of g.players) {
    if (f.team === team || fallen(f)) continue;
    const end = hypot(f.x - a.x, f.z - a.z) - mine - late;
    if (how) { worst = min(worst, end * 0.5); continue; }
    const s = clamp((f.x - ball.x) * ux + (f.z - ball.z) * uz, 0, a.d), t = gap ? -Math.log(max(0.05, 1 - s * ROLL / a.v)) / ROLL : s / (a.v * 0.8);
    worst = min(worst, hypot(ball.x + ux * s - f.x, ball.z + uz * s - f.z) - 0.8 - (gap ? 6 * max(0, t - TUNE.read) : min(3 * max(0, t - 0.3), 2.2)), end * 0.5 + 0.9);
  }
  return how ? clamp(0.4 + worst * 0.13, 0.04, 0.8) : clamp(0.5 + worst * 0.26, 0.04, 0.95);
}

// Garis offside tim penyerang: bola, lawan kedua dari belakang, atau garis tengah, mana yang paling dekat ke gawang lawan.
function lastLine(g, team) {
  let one = -99, two = -99;
  for (const p of g.players) if (p.team !== team && p.move !== 'ganti') { const u = attackDir(team) * p.x; if (u > one) { two = one; one = u; } else if (u > two) two = u; }
  return max(two, attackDir(team) * g.ball.x, 0);
}
const late = (g, p) => g.bebas ? [] : g.players.filter((q) => q.team === p.team && q !== p && q.move !== 'ganti' && offside(g, q));
const offside = (g, q) => !g.bebas && attackDir(q.team) * q.x > lastLine(g, q.team) + 0.2;

// Nilai sebuah tempat: makin dekat gawang yang diserang makin berharga.
const worth = (team, x, z) => exp(-hypot(attackDir(team) * HALF_X - x, z * 0.9) / 24);

// dir: arah tombol Anda. want: jarak yang diminta tenaga tombol (0 = otomatis). lob: harus melambung.
// Untuk Anda, arah tombol yang utama: teman 25 derajat di samping hanya dipilih kalau yang lurus tertutup, dan di luar 45 derajat hampir tidak pernah.
function bestPass(g, p, { hands = false, least = 7, most = 48, dir = null, want = 0, lob = false, cone = 0.45 } = {}) {
  const here = worth(p.team, p.x, p.z);
  let best = null;
  for (const q of g.players) {
    if (q.team !== p.team || q === p || grounded(q) || (q.keeper && !dir)) continue;
    const gap = apart(q, g.ball), turn = dir ? ((q.x - g.ball.x) * dir[0] + (q.z - g.ball.z) * dir[1]) / (gap || 1) : 1;
    if (gap < (dir ? 3 : least) || gap > (hands ? 26 : most) || turn < cone) continue;
    const off = !hands && offside(g, q);
    if (off && !dir) continue;
    for (const how of hands ? ['throw'] : lob ? ['lob'] : dir ? [''] : gap > 32 ? ['lob'] : gap > 14 ? ['', 'lob'] : ['']) {
      const a = aim(g, q, how), ok = chance(g, p.team, q, a, how) - (how === 'lob' && !dir ? TUNE.lofty : 0);
      const score = dir ? TUNE.passSafe * ok - 1.6 * (Math.acos(min(1, turn)) / 0.45) ** 2 - (want ? 0.8 * ((gap - want) / 9) ** 2 : gap / 45) - (off ? 1.5 : 0) : ok * worth(p.team, a.x, a.z) - (1 - ok) * (worth(1 - p.team, a.x, a.z) * 0.9 + TUNE.aiCare * here);
      if (!best || score > best.score) best = { q, how, ok, score, gap };
    }
  }
  return best;
}

// Umpan terobosan: bola digulirkan ke ruang di depan teman lewat celah antarlawan, dan tiba bersamaan dengan larinya.
function bestThrough(g, p, { dir = null, want = 0 } = {}) {
  const { ball } = g, s = attackDir(p.team), here = worth(p.team, p.x, p.z);
  let best = null;
  for (const q of g.players) {
    if (q.team !== p.team || q === p || q.keeper || grounded(q) || offside(g, q)) continue;
    for (const lead of [5, 8, 11.5, 15]) for (const veer of [0, 0.5, -0.5]) for (const rush of [1, 0.8, 0.64]) { // rush: bola lebih kencang, pelari menyongsongnya lebih jauh
      const x = q.x + s * cos(veer) * lead, z = q.z + sin(veer) * lead, d = hypot(x - ball.x, z - ball.z);
      if (s * x > HALF_X - 4 || abs(z) > HALF_Z - 2 || d < 7 || d > 44) continue;
      const turn = dir ? ((x - ball.x) * dir[0] + (z - ball.z) * dir[1]) / d : 1;
      if (turn < 0.6) continue;
      const need = 0.3 + lead / (0.5 * clamp(q.vx * s * cos(veer) + q.vz * sin(veer), 0, 7) + 3.7), v = clamp(roll(d, need * rush), 5 + ROLL * d, 24), t = -Math.log(1 - d * ROLL / v) / ROLL;
      if (!(t < 4)) continue;
      const a = { x, z, d, t, v }, ok = chance(g, p.team, { x, z, vx: 0, vz: 0 }, a, '', true) - 0.16 * abs(t - need);
      const score = dir ? 2.2 * ok + 1.4 * worth(p.team, x, z) - 1.6 * (Math.acos(min(1, turn)) / 0.5) ** 2 - (want ? 0.7 * ((d - want) / 9) ** 2 : 0) : ok * worth(p.team, x, z) - (1 - ok) * (worth(1 - p.team, x, z) * 0.9 + TUNE.aiCare * here);
      if (!best || score > best.score) best = { q, how: 'terobos', ok, score, gap: d, at: { x, z, v, t } };
    }
  }
  return best;
}

// Ancang-ancang: bola baru lepas saat kaki mengenainya, dan batal kalau bola direbut. TIBA: detik sampai kaki atau tangan mengenai bola dalam tiap klip operan.
const TIBA = { pass: 0.14, tumit: 0.14, umpan: 0.2, silang: 0.2, plesing: 0.16, throw: 0.3, gulir: 0.42, lempar: 0.42, punt: 0.46 };
function windUp(p, plan, clip, t = TIBA[clip]) {
  if (p.shot) return;
  p.shot = { first: p.held < 0.2 && !p.hold, ...plan, t }; // first: langsung dimainkan pada sentuhan pertama
  const to = tuju(p);
  p.arah = to ? wrap(atan2(to.z - p.z, to.x - p.x) - atan2(p.dz, p.dx)) : 0; // tampilan memilih kaki dan bukaan pinggul dari sini
  act(p, clip);
}
// Titik yang dibidik tendangan yang sedang diayun: gawang, atau tempat operannya.
const tuju = (p) => (!p.shot ? null : p.shot.to ? p.shot.at || p.shot.to : { x: attackDir(p.team) * HALF_X, z: (p.shot.aimZ ?? 0) * GOAL_HALF });

// Mesin tembakan: selalu ke gawang lawan. Badan yang membelakangi gawang berputar dulu, jadi ancang-ancangnya lebih lama.
export function tembak(g, p, z, power, gaya, bidik) { // bidik: { z, y } titik di bidang gawang yang ditunjuk kamera; bisa juga di luar tiang
  const type = g.restart?.type, s = attackDir(p.team), boleh = !type || type === 'penalty' || (type === 'freekick' && !g.restart.indirect), d = goalDist(p.team, p);
  if (type === 'corner') return passTo(g, p, cornerTarget(g, p, 0.5));
  if (type === 'throw') return passTo(g, p, planPass(g, p, 'pass', power, s, z));
  if (p.keeper || !boleh || d > TUNE.shotRange) return windUp(p, { jauh: true, z, power }, p.hold ? 'punt' : 'umpan');
  const foes = g.players.filter((q) => q.team !== p.team && !fallen(q)), { aimZ } = bidik ? { aimZ: bidik.z / (GOAL_HALF - GAYA[gaya].tepi) } : type === 'penalty' ? { aimZ: z } : sudut(g.ball, s, foes, z, gaya, 25), putar = abs(wrap(atan2(-p.z, s * HALF_X - p.x) - atan2(p.dz, p.dx)));
  const { ball } = g, G = GAYA[gaya], arah = wrap(atan2(aimZ * GOAL_HALF - ball.z, s * HALF_X - ball.x) - atan2(p.dz, p.dx)), acak = abs(sin(ball.x * 12.9 + ball.z * 78.2) * 43758) % 1;
  const { kaki, kontak } = pilihKontak({ d, tenaga: power || tenagaOtomatis(d), gaya, y: ball.y, tekan: clamp(2.2 - nearFoe(g, p), 0, 1), arah: abs(arah) < 2.2 ? arah : 0, kuat: p.kaki, lemah: p.lemah, jauh: p.s.jauh, lengkung: p.s.lengkung, acak, penalti: type === 'penalty' }), K = KONTAK[kontak] || G;
  windUp(p, { aimZ, power, gaya, kaki, kontak, tinggi: bidik && (gaya === 'drive' ? min(0.8, bidik.y) : bidik.y) }, K.klip + (kaki < 0 ? 'R' : 'L'), K.siap + 0.05 * max(0, putar - 1)); // klip mengayunkan kaki kanan; akhiran R mencerminkannya ke kaki kiri
}

export function passTo(g, p, { q, how, gap, want = 0, at = null, ok, chip, z = 0, silang: jenis, t }) {
  if (jenis) return windUp(p, { to: q, how, at, ok, silang: jenis, lama: t, dalam: p.dz * p.z < -0.35 * abs(p.z) }, SILANG[jenis].klip);
  if (chip) return windUp(p, { aimZ: clamp(z, -1, 1), gaya: 'chip' }, 'umpan', GAYA.chip.siap);
  if (!q) return windUp(p, { jauh: true, z: -sign(p.z) * 0.4 }, 'umpan'); // semua teman tergeletak: buang ke depan
  if (p.keeper && p.hold) { // dari tangan kiper: digulirkan ke yang dekat dan bebas, dilempar dari atas kepala ke yang agak jauh, selebihnya ditendang voli
    const gulir = how === 'throw' && gap < 17 && chance(g, p.team, q, aim(g, q, ''), '') > 0.72;
    return windUp(p, { to: q, how: gulir ? '' : how || 'throw', want, at, ok, gulir }, gulir ? 'gulir' : how === 'lob' ? 'punt' : 'lempar');
  }
  const to = at || q, putar = abs(wrap(atan2(to.z - p.z, to.x - p.x) - atan2(p.dz, p.dx)));
  windUp(p, { to: q, how, want, at, ok }, how === 'throw' ? 'throw' : gap > 26 || how === 'lob' ? 'umpan' : putar > 2.3 && gap < 15 && !g.restart ? 'tumit' : 'pass');
}

function updateShot(g, p, dt, random) {
  if (!p.shot) return;
  if (g.owner !== p) { p.shot = null; return; }
  p.shot.t -= dt;
  if (p.shot.t <= 0) { const plan = p.shot; release(g, p, plan, random); }
}

// Seberapa sulit bola ini ditendang ke arah w: ditempel lawan, badan tidak menghadap sasaran, berlari kencang, tanpa dikontrol dulu, lelah, atau kesakitan. 0 = nyaman.
function strain(g, p, w, first) {
  const body = clamp((1 - cos(wrap(w - atan2(p.dz, p.dx)))) / 1.6, 0, 1);
  return 0.55 * clamp(2 - nearFoe(g, p), 0, 1) * (1 - 0.4 * p.s.tenang) + 0.6 * body * (first ? 1.8 : 1) + 0.25 * clamp((hypot(p.vx, p.vz) - 5.4) / 2.4, 0, 1) + (first ? 0.25 : 0) + (p.tired ? 0.2 : 0) + 0.5 * p.sakit + 0.45 * (1 - p.stamina) ** 2;
}
const bell = (random) => random() + random() - 1; // -1..1, paling sering di sekitar 0

// Meleset berapa meter dari titik yang dibidik.
function stray(hard, random, ahli = 0) {
  const r = random(), side = random() < 0.5 ? -1 : 1, good = clamp(TUNE.passTrue + 0.09 * ahli - TUNE.passHard * hard, 0.45, 0.98);
  return side * (r < good ? TUNE.passNear * r / good : lerp(TUNE.passNear, TUNE.passWide, (r - good) / (1 - good) * min(1, 0.45 + 0.4 * hard)));
}

// Status yang dipakai tendangan ini.
const ahliOper = (p, how, d) => (p.keeper ? p.s.KIC : how === 'throw' ? 0 : how === 'terobos' ? (p.s.pendek + p.s.visi) / 2 : how === 'lob' ? (abs(p.z) > 17 && goalDist(p.team, p) < 40 ? p.s.silang : p.s.panjang) : d > 24 ? (p.s.pendek + p.s.panjang) / 2 : p.s.pendek);
const ahliTembak = (g, p, gaya, voli) => { const t = g.restart?.type, s = p.s, dasar = t === 'penalty' ? s.penalti : t === 'freekick' ? s.bebas : voli ? s.voli : goalDist(p.team, p) > 18 ? s.jauh : s.fin; return gaya === 'curl' ? (dasar + s.lengkung) / 2 : dasar; };
// Bola meninggalkan kaki penembak.
function shoot(g, p, plan, random) {
  const { ball } = g, s = attackDir(p.team), voli = ball.y > 0.5, lemah = plan.kaki && plan.kaki !== p.kaki ? 1 - p.lemah : 0, sulit = strain(g, p, atan2(plan.aimZ * 3 - ball.z, s * HALF_X - ball.x), plan.first) + (voli ? 0.35 : 0) + 0.5 * lemah; // kaki yang bukan andalannya: kurang teliti dan kurang bertenaga
  const penalti = g.restart?.type === 'penalty', sendiri = voli && g.voli === p; g.voli = null; g.kejut = sendiri ? 0.1 : 0; // bola yang diangkat sendiri lalu dihajar di udara: kencang dan bersih
  const f = tendang(ball, s, { ...plan, kuat: (1 + 0.09 * p.s.tenaga) * (1 - 0.1 * lemah) * (sendiri ? 1.12 : 1) }, sendiri ? max(0, sulit - 0.55) : sulit, (p.cpu ? TUNE.aiScatter : TUNE.shotScatter) * (1 - 0.4 * ahliTembak(g, p, plan.gaya, voli)), g.wall.length > 0, () => bell(random));
  launch(g, p, f.vx, f.vy, f.vz, f.curl, f.spin); Object.assign(ball, { goyang: f.goyang * (random() < 0.5 ? -1 : 1), umur: 0, fase: random() * 2 - 1 });
  g.shotBy = p;
  // Badan di antara bola dan kiper menutup pandangannya: ia terlambat bereaksi.
  const k = g.players[p.team ? 0 : 11], kx = k.x - ball.x, kz = k.z - ball.z, L = hypot(kx, kz) || 1; let tutup = 0;
  for (const q of g.players) if (q !== p && q !== k && !fallen(q)) { const a = ((q.x - ball.x) * kx + (q.z - ball.z) * kz) / L; if (a > 0.6 && a < L - 1 && abs((q.x - ball.x) * kz - (q.z - ball.z) * kx) / L < 0.45) tutup++; }
  g.kejut += min(0.1, 0.04 * tutup);
  g.events.push({ type: 'shot', by: p, gaya: plan.gaya || '', ...(penalti && { penalti }), voli, kontak: plan.kontak || '', rendah: !!plan.rendah, lemah: lemah > 0 });
}

function release(g, p, shot, random) {
  const { to, how, aimZ, want, at, first } = shot, { ball } = g, from = g.restart?.type;
  if (from === 'kickoff') { g.events.push({ type: 'whistle', by: p }); isyarat(g, 'tiup', 0, 1.1); }
  if (shot.gulir) Object.assign(ball, { x: p.x + p.dx * 0.6, y: BALL_R, z: p.z + p.dz * 0.6 }); // dilepas dari tangan serendah rumput
  const flags = from === 'goalkick' || from === 'throw' || from === 'corner' ? [] : late(g, p); // offside dinilai tepat saat bola ditendang
  if (to) {
    let a = at ? { ...aim(g, { ...at, vx: 0, vz: 0 }, how === 'terobos' ? '' : how, p.team), ...at } : aim(g, to, how), v = a.v;
    // Ke kaki yang jauh dari penjaganya.
    const foe = at ? null : g.players.filter((q) => q.team !== p.team && !fallen(q)).sort((q, r) => apart(q, a) - apart(r, a))[0], near = foe ? apart(foe, a) : 9;
    if (near < 4 && near > 0.1 && how !== 'throw') { a.x += (a.x - foe.x) / near * 0.5; a.z += (a.z - foe.z) / near * 0.5; }
    const w = atan2(a.z - ball.z, a.x - ball.x), hard = strain(g, p, w, first && !from) * (how === 'throw' ? 0.4 : 1) + 0.35 * clamp((a.d - 24) / 24, 0, 1), off = stray(hard, random, shot.silang ? p.s.silang : ahliOper(p, how, a.d));
    // Tenaga tombol: sebagian dibantu supaya sampai, sebagian mengikuti tahanan Anda. Terlalu kuat berarti lebih kencang dan lebih sulit dikontrol.
    const push = want && !at ? clamp(1 + (1 - TUNE.passHelp) * (want - a.d) / a.d, 0.92, 1.3) : 1;
    if (how === '' || how === 'terobos') { const dir = w + Math.atan(off / a.d); v *= push; launch(g, p, cos(dir) * v, 0, sin(dir) * v); } else {
      const ke = { x: a.x - sin(w) * off + cos(w) * off * 0.5, y: BALL_R, z: a.z + cos(w) * off + sin(w) * off * 0.5 };
      const f = shot.silang ? lintasSilang(ball, ke, shot.lama, shot.silang, { s: attackDir(p.team), dalam: shot.dalam }) : solve(ball, ke, a.t, { spin: how === 'lob' ? 0.09 : 0 }); // putaran balik: bola mengambang lalu mati di kaki penerima
      launch(g, p, f.vx, f.vy, f.vz, f.curl, f.spin);
    }
    g.pass = { to, by: p, how, x: a.x, z: a.z, ...(shot.silang && { silang: shot.silang }) }; if (shot.silang) g.events.push({ type: 'silang', by: p, on: to, jenis: shot.silang });
    p.cooldown = 0.8; // tidak mengejar operannya sendiri
    if (how === 'terobos') to.runT = max(to.runT, a.t);
    g.events.push({ type: 'pass', by: p, on: to, how, ok: shot.ok });
    if (g.kendali[p.team] && (manusia(g, p) || !brawling(g, p.team))) setMe(g, to);
  } else if (aimZ !== undefined) shoot(g, p, shot, random);
  else {
    const s = attackDir(p.team), f = hantam(ball, s, shot.z || 0, shot.power, strain(g, p, atan2(0, s), first), () => bell(random));
    launch(g, p, f.vx, f.vy, f.vz, 0, f.spin);
  }
  g.flags = flags; g.wall = [];
  if (from === 'penalty' && aimZ !== undefined) {
    const side = random() < TUNE.penalty ? (abs(aimZ) < 0.25 ? 0 : sign(ball.vz)) : Math.floor(random() * 3) - 1;
    if (side && !manusia(g, g.players[p.team ? 0 : 11])) jatuh(g.players[p.team ? 0 : 11], side, random() < 0.5 ? 'dive' : 'terbang', 2.8);
  }
  // Lawan yang menempel hanya sempat memblok sesekali; selebihnya ia salah langkah sesaat, jadi bola tidak direbut tepat di kaki penendang.
  for (const q of g.players) if (q.team !== p.team && !q.keeper && apart(q, ball) < 2.2 && random() > TUNE.block) q.cooldown = max(q.cooldown, 0.35);
}

// ---- menerima bola ----
// Bagian tubuh yang dipakai mengikuti tinggi, laju, dan arah datangnya bola, arah yang diinginkan, dan tekanan lawan.
// redam: sisa laju bola (terhadap badan) sesudah disentuh; dorong: laju bola ke arah yang diinginkan (m/s); lama: detik sampai bola tenang; sulit: tambahan kesulitan; naik: laju bola ke atas.
export const TERIMA = {
  trap: { redam: 0.2, dorong: 1.2, lama: 0.1, sulit: 0 }, sol: { redam: 0.06, dorong: 0.4, lama: 0.12, sulit: 0 }, luarkaki: { redam: 0.26, dorong: 2.4, lama: 0.08, sulit: 0.08 },
  buka: { redam: 0.34, dorong: 2.8, lama: 0.04, sulit: 0.1 }, jemput: { redam: 0.36, dorong: 0.3, lama: 0.2, sulit: 0.14 }, kura: { redam: 0.16, dorong: 0.8, lama: 0.2, sulit: 0.12, naik: 0.5 },
  thigh: { redam: 0.24, dorong: 0.7, lama: 0.24, sulit: 0.12, naik: 1.1 }, chest: { redam: 0.2, dorong: 0.6, lama: 0.28, sulit: 0.1, naik: 1.3 }, kepala: { redam: 0.3, dorong: 1.4, lama: 0.34, sulit: 0.24, naik: 1.2 },
  // Dada sambil melompat, kaki terangkat menyamping, sol menyeret bola ke balik badan, dan kaki dalam yang menjepit bola pantul.
  dadaloncat: { redam: 0.18, dorong: 0.5, lama: 0.36, sulit: 0.14, naik: 0.8 }, kuraloncat: { redam: 0.14, dorong: 0.7, lama: 0.26, sulit: 0.15, naik: 0.3 }, gesek: { redam: 0.05, dorong: 1.5, lama: 0.16, sulit: 0.03 }, jepit: { redam: 0.2, dorong: 1.9, lama: 0.08, sulit: 0.08 },
};
const SIAP = 0.12; // detik sebelum bola tiba: gerakan menyambut dimulai, supaya kaki atau dada sampai tepat waktu
// Arah yang ingin dituju sesudah sentuhan pertama: tombol Anda, atau untuk pemain komputer menjauhi penjaga dan menuju gawang.
function niat(g, p) {
  if (manusia(g, p)) return p.mau;
  const s = attackDir(p.team), foe = g.players.filter((q) => q.team !== p.team && !fallen(q)).sort((a, b) => apart(a, p) - apart(b, p))[0], d = foe ? apart(foe, p) : 9;
  if (d > 6) return [s, 0];
  const x = s * 0.5 + (p.x - foe.x) / d, z = (p.z - foe.z) / d, n = hypot(x, z) || 1; return [x / n, z / n];
}
export function teknik(g, p, b) {
  const { x, y, z } = b, laju = hypot(b.vx - p.vx, b.vz - p.vz), hadap = atan2(p.dz, p.dx), mau = niat(g, p), belok = mau ? wrap(atan2(mau[1], mau[0]) - hadap) : 0, acak = (p.actionId + p.num) % 3;
  const samping = abs((z - p.z) * p.dx - (x - p.x) * p.dz), sepi = nearFoe(g, p), pelan = hypot(p.vx, p.vz) < 3.6;
  if (y > 1.42) return y < 1.62 && acak && sepi > 2.2 ? 'dadaloncat' : 'kepala';
  if (y > 0.95) return y > 1.25 && !acak ? 'dadaloncat' : 'chest';
  if (y > 0.45 && y < 0.95 && samping > 0.36 && pelan) return 'kuraloncat';
  if (y > 0.62) return 'thigh';
  if (y > 0.3) return b.vy < -1.2 && laju > 5 && y < 0.5 ? 'jepit' : 'kura';
  if (b.vy < -1.5 || (y > 0.18 && abs(b.vy) > 1)) return 'jepit'; // baru memantul: dijepit sebelum naik lagi
  const datang = hypot(b.vx, b.vz) > 2 ? atan2(b.vz, b.vx) : hadap + PI;
  if (samping > 0.55 && laju > 4) return 'jemput';
  if (sepi < 2.6 && laju < 14 && pelan) return 'gesek'; // ditempel: bola diseret ke sisi yang jauh dari penjaga
  if (mau && nearFoe(g, p) > 1.6 && abs(wrap(atan2(mau[1], mau[0]) - datang)) < 1.05 && abs(belok) > 1.2) return 'buka'; // bola dibiarkan lewat di depan badan sambil berputar
  if (mau && abs(belok) > 0.45 && abs(belok) < 1.9) return acak || laju > 14 ? 'luarkaki' : 'trap';
  if ((!mau || (acak === 0 && nearFoe(g, p) > 5)) && laju < 11 && hypot(p.vx, p.vz) < 1.5 && acak !== 1) return 'sol';
  return 'trap';
}
// Gerakan menyambut dimulai sebelum bola tiba.
function bersiap(g, dt) {
  const p = g.pass?.to, { ball } = g; for (const q of g.players) if (q.terima && (q.terima.t -= dt) < 0) q.terima = null;
  if (!p || g.owner || p.move || p.shot || p.queue || p.terima || p.cooldown > 0 || (p.keeper && inBox(p))) return;
  const b = { x: ball.x + ball.vx * SIAP, y: max(BALL_R, ball.y + ball.vy * SIAP - GRAVITY * SIAP * SIAP / 2), z: ball.z + ball.vz * SIAP, vx: ball.vx, vz: ball.vz }, jauh = hypot(b.x - p.x - p.vx * SIAP, b.z - p.z - p.vz * SIAP);
  if (jauh > TUNE.reach || b.y > 1.65 || (b.y > 1.3 && duel(g, p))) return;
  sambut(p, teknik(g, p, b), b);
}
function sambut(p, jenis, b) { const kanan = (b.z - p.z) * p.dx - (b.x - p.x) * p.dz > 0; p.terima = { jenis, t: 0.4 }; act(p, jenis + (jenis === 'chest' || jenis === 'kepala' || kanan ? 'L' : 'R')); }

// Sentuhan pertama. Kesulitannya: laju bola terhadap badan, tinggi, putaran, arah datang di luar pandangan, tekanan, lari kencang, dan rasa sakit. Status kontrol dan reaksi meredamnya.
// Berhasil: bola masih membawa sisa lajunya, lalu ditarik ke kaki seperti pegas (p.sisa). Gagal: bola memantul dari badan menurut fisikanya.
function receive(g, p, random) {
  if (flagged(g, p)) return;
  const { ball } = g, y = ball.y, rx = ball.vx - p.vx, rz = ball.vz - p.vz, rel = hypot(rx, rz, ball.vy * 0.6), meant = g.pass?.to === p;
  if (!p.queue) {
    if (!p.terima) sambut(p, teknik(g, p, ball), ball);
    const { jenis } = p.terima, T = TERIMA[jenis], mau = niat(g, p), datang = atan2(-rz, -rx), buta = rel > 3 ? clamp((abs(wrap(datang - atan2(p.dz, p.dx))) - 1.4) / 1.7, 0, 1) : 0;
    const hard = 0.7 * clamp((rel - 10) / 12, 0, 1) + T.sulit + 0.15 * buta * (1 - 0.5 * p.s.reaksi) + 0.6 * min(0.25, abs(ball.curl || 0) + abs(ball.spin || 0)) + 0.45 * clamp(1.8 - nearFoe(g, p), 0, 1) + (p.sprint ? 0.2 : 0) + (meant ? 0 : 0.15) + 0.4 * p.sakit - 0.12 * p.s.kontrol;
    if (random() < TUNE.touch * hard * (1 - 0.6 * p.s.kontrol)) {
      // Bola memantul dari badan, tidak menembusnya: bagian laju yang menuju badan dibalik sedikit.
      const nx = p.x - ball.x, nz = p.z - ball.z, n = hypot(nx, nz) || 1, into = 1.25 * max(0, (ball.vx * nx + ball.vz * nz) / n), bx = ball.vx - into * nx / n, bz = ball.vz - into * nz / n;
      const v = 2.2 + rel * 0.17, w = atan2(bz * 0.6 + p.dz * 4, bx * 0.6 + p.dx * 4) + bell(random) * 0.7;
      launch(g, p, cos(w) * v, T.naik ? 1.5 : 0.4, sin(w) * v);
      p.cooldown = 0.3; g.att = p.team; g.flags = late(g, p); p.terima = null;
      return g.events.push({ type: 'lepas', by: p });
    }
    p.trap = max(0.04, T.lama + 0.03 - 0.05 * p.s.kontrol + 0.2 * clamp(hard, 0, 1));
    // Sisa laju: yang tidak teredam ditambah dorongan ke arah tujuan. Sentuhan yang sulit meninggalkan bola lebih jauh.
    const sisa = T.redam * (0.6 + 0.9 * clamp(hard, 0, 1)) * (1 - 0.35 * p.s.kontrol), dorong = mau ? T.dorong * (0.8 + 0.2 * p.s.giring) : 0, [mx, mz] = mau || [0, 0], arah = bell(random) * 0.5 * clamp(hard, 0, 1);
    p.sisa = { x: 0, z: 0, vx: rx * sisa + mx * dorong - mz * arah, vz: rz * sisa + mz * dorong + mx * arah, vy: T.naik ? T.naik + 0.06 * max(0, -ball.vy) : 0, baru: true };
    g.events.push({ type: 'kontrol', by: p, jenis, laju: rel });
  }
  p.terima = null;
  gain(g, p);
}

// ---- lari ----
function advance(p, dt) {
  const x = p.x;
  p.x = clamp(p.x + p.vx * dt, 0.8 - OUT_X, OUT_X - 0.8);
  p.z = clamp(p.z + p.vz * dt, 0.8 - OUT_Z, OUT_Z - 0.8);
  // Tiang dan jaring tidak bisa ditembus badan, dari depan maupun dari samping.
  if (abs(p.z) < GOAL_HALF + 0.4 && abs(p.x) > HALF_X - 0.1 && abs(p.x) < HALF_X + GOAL_DEPTH + 0.4) {
    if (abs(x) <= HALF_X - 0.1) p.x = sign(p.x) * (HALF_X - 0.1); else p.z = (sign(p.z) || 1) * (GOAL_HALF + 0.4);
  }
}

function turnTo(p, diff, rate, dt) {
  const ease = TUNE.turnRate * 14 * dt;
  p.spin += clamp(clamp(diff * 13, -rate, rate) - p.spin, -ease, ease);
  const a = atan2(p.dz, p.dx) + p.spin * dt;
  p.dx = cos(a); p.dz = sin(a);
}

// Laju yang diizinkan tenaganya; sprint menguras, selebihnya memulihkan. Yang kehabisan harus pulih dulu sedikit.
function gait(p, want, dt) {
  p.sprint = want > TUNE.run * 1.05 && !p.tired;
  const v = hypot(p.vx, p.vz);
  p.stamina = max(0, p.stamina - dt * TUNE.lelah[v < 2.5 ? 0 : v < 5.8 ? 1 : 2] * (p.keeper ? 0.5 : 1 - 0.45 * p.s.stamina));
  p.energy = clamp(p.energy + dt * (p.sprint ? -(1 - 0.3 * p.s.stamina) * (p.kejar ? 0.65 : 1) / TUNE.drain : 1 / TUNE.rest), 0, max(segar(p), p.energy - dt * 0.2));
  if (p.energy === 0) p.tired = true; else if (p.energy > 0.2) p.tired = false;
  const laju = p.keeper ? p.s.SPD : p.s.kec;
  return (p.sprint ? want * (1 + 0.1 * laju + (p.letus > 0 ? 0.05 : 0) + (p.ekstra > 0 ? 0.09 : 0)) : min(want, TUNE.run) * (1 + 0.04 * laju)) * (1 - 0.3 * max(0, p.sakit - 0.2)) * (1 - 0.3 * max(0, 0.45 - p.stamina)); // yang kesakitan atau kelelahan lebih lambat
}

// Berlari: badan berputar ke arah tujuan dan laju mengikuti arah badan, jadi belokan melengkung.
// Berbalik arah berarti mengerem dulu, lalu berlari lagi.
export function run(p, x, z, speed, dt) {
  const moving = hypot(x, z) > 0.01 && speed > 0, diff = moving ? wrap(atan2(z, x) - atan2(p.dz, p.dx)) : 0;
  p.belok = diff; speed = gait(p, moving ? speed : 0, dt) * (p.cpu ? TUNE.foeSpeed : 1);
  let ahead = p.vx * p.dx + p.vz * p.dz, side = p.vz * p.dx - p.vx * p.dz;
  turnTo(p, diff, lerp(TUNE.turnRate, TUNE.sprintTurn, clamp((ahead - TUNE.run) / (TUNE.sprint - TUNE.run), 0, 1)) * (1 + 0.25 * p.s.lincah) * (p.letus > 0 ? 1.35 : 1), dt);
  const goal = moving ? speed * max(0.12, 0.35 + 0.65 * cos(diff)) : 0;
  // Tenaga terbesar saat mulai, lalu melandai mendekati laju puncak; di atas lari biasa memacunya bertahap.
  // Yang meledak cepat di langkah pertama, yang berkaki panjang lambat mulai tetapi terus bertambah kencang.
  const tarik = (1 + 0.35 * p.s.aks) * (p.letus > 0 ? 1.7 : 1) * (p.laju === 'meledak' ? (ahead < TUNE.run ? 1.12 : 0.9) : p.laju === 'panjang' ? (ahead < TUNE.run ? 0.92 : 1.3) : 1);
  if (goal > ahead) ahead = min(goal, ahead + TUNE.accel * tarik * (ahead < TUNE.run ? 1 - 0.65 * clamp(ahead / TUNE.run, 0, 1) : 0.27) * dt);
  else ahead = max(goal, ahead - TUNE.brake * dt);
  side *= exp(-15 * dt);
  p.vx = p.dx * ahead - p.dz * side;
  p.vz = p.dz * ahead + p.dx * side;
  advance(p, dt);
}

// Menggeser kaki sambil tetap menghadap (lx, lz): menjaga lawan, mundur, membetulkan posisi.
export function shuffle(p, x, z, speed, lx, lz, dt) {
  const d = hypot(x, z), k = d > 0.01 ? gait(p, speed, dt) / d : gait(p, 0, dt), ease = 11 * dt, diff = wrap(atan2(lz, lx) - atan2(p.dz, p.dx));
  turnTo(p, k > 0 || abs(diff) > 0.35 || abs(p.spin) > 0.3 ? diff : 0, 7, dt);
  p.vx += clamp(x * k - p.vx, -ease, ease);
  p.vz += clamp(z * k - p.vz, -ease, ease);
  advance(p, dt);
}

// Menuju tempat rencananya (tx, tz). Baru bergeser lagi kalau sudah cukup jauh, supaya tidak gelisah.
function go(g, p, dt) {
  const { ball } = g, x = p.tx - p.x, z = p.tz - p.z, d = hypot(x, z), lx = ball.x - p.x, lz = ball.z - p.z;
  p.still = d < (p.still ? 1.5 : 0.35);
  if (p.still) shuffle(p, 0, 0, 0, lx, lz, dt);
  else if (p.pace <= WALK) shuffle(p, x, z, min(p.pace, d * 1.5 + 0.2), lx, lz, dt);
  else run(p, x, z, min(p.pace, d * 1.7 + 0.4), dt);
}

// ---- tekel, pukulan, dan jatuh ----
export const fallen = (p) => p.move === 'down' || p.move === 'dibanting' || p.move === 'ganti'; // tergeletak, sedang diangkat lawan, atau berjalan keluar untuk diganti
const grounded = (p) => p.move === 'tackle' || p.move === 'sundul' || p.move === 'fly' || p.move === 'slam' || p.dive > 0 || fallen(p); // tidak bisa berlari atau menguasai bola

export function begin(p, move, clip, time) {
  Object.assign(p, { move, moveT: 0, moveEnd: time, struck: false, shot: null, queue: null });
  act(p, clip, time);
}

function nearestFoe(g, p, range, cone) {
  let best = null, near = range;
  for (const q of g.players) {
    const x = q.x - p.x, z = q.z - p.z, d = hypot(x, z);
    if (q.team !== p.team && !fallen(q) && d < near && x * p.dx + z * p.dz > cone * d) { best = q; near = d; }
  }
  return best;
}
// Dada orang yang tergeletak: telentang di belakang pinggulnya, telungkup di depannya.
const chestOf = (q) => ({ x: q.x + q.dx * (q.prone ? 0.65 : -0.65), z: q.z + q.dz * (q.prone ? 0.65 : -0.65) });
export function nearestDown(g, p, range = 3) {
  let best = null, near = range;
  for (const q of g.players) if (q.team !== p.team && q.move === 'down' && q.moveT > 0.5 && q.injak < TUNE.stompMax) { const d = apart(p, chestOf(q)); if (d < near) { best = q; near = d; } }
  return best;
}

// Jurus. hit: detik mengenai (last: sampai kapan masih bisa mengenai), time: lamanya, force: tenaga dasar, push: dorongan,
// next: sambungan (dipilih acak) kalau tombol pukul ditekan lagi, kaki: sambungan kalau yang ditekan tombol tendang, ground: untuk lawan yang tergeletak.
export const JURUS = {
  jab: { hit: 0.11, time: 0.38, reach: 1.4, force: 0.27, push: 1.1, next: ['badan', 'punch'], kaki: ['depan', 'betis'] },
  punch: { hit: 0.16, time: 0.55, reach: 1.45, force: 0.43, push: 1.8, next: ['siku', 'hook'], kaki: ['lutut', 'sabit'] },
  hook: { hit: 0.17, time: 0.52, reach: 1.35, force: 0.5, push: 1.5, next: ['overhand', 'balik', 'upper'], kaki: ['betis', 'sabit'] },
  // Lima uppercut; 'upper' di daftar sambungan diundi menjadi salah satunya (UPPER).
  upper: { hit: 0.2, time: 0.66, reach: 1.3, force: 0.88, push: 2.6 },
  upperkiri: { hit: 0.19, time: 0.66, reach: 1.3, force: 0.86, push: 2.2 }, // dari pinggang kiri
  upperganda: { hit: 0.16, hit2: 0.42, time: 0.9, reach: 1.35, force: 0.3, force2: 0.95, push: 1.6 }, // kiri ke ulu hati, kanan ke dagu
  upperputar: { hit: 0.38, time: 0.9, reach: 1.45, force: 1, push: 3, jatuh: ['terpuntir', 'trip'] }, // sesudah berputar penuh
  upperlompat: { hit: 0.22, time: 1.08, reach: 1.3, force: 1.12, push: 3.2, jatuh: ['blown', 'trip'] }, // melesat ke atas sambil berpilin
  badan: { hit: 0.17, time: 0.52, reach: 1.3, force: 0.46, push: 1.2, next: ['overhand', 'siku', 'upper'], kaki: ['lutut'] }, // hook ke rusuk
  siku: { hit: 0.15, time: 0.5, reach: 1.2, force: 0.62, push: 1.6, next: ['balik', 'upper'], kaki: ['lutut', 'depan'] },
  overhand: { hit: 0.22, time: 0.7, reach: 1.5, force: 0.84, push: 2.6, kaki: ['putar'] },
  balik: { hit: 0.31, time: 0.8, reach: 1.5, force: 0.82, push: 2.4 }, // berputar, punggung tangan
  betis: { hit: 0.18, time: 0.56, reach: 1.5, force: 0.4, push: 0.6, next: ['jab', 'punch'], kaki: ['depan', 'sabit'] },
  lutut: { hit: 0.2, time: 0.6, reach: 1.2, force: 0.64, push: 1, next: ['siku', 'upper'], kaki: ['putar', 'sabit'] },
  depan: { hit: 0.23, time: 0.68, reach: 1.65, force: 0.52, push: 5, next: ['overhand'], kaki: ['putar', 'sabit'] }, // telapak mendorong dada
  sabit: { hit: 0.25, time: 0.78, reach: 1.6, force: 0.82, push: 2.8, next: ['balik'], kaki: ['putar'] },
  putar: { hit: 0.36, time: 0.96, reach: 1.7, force: 1.02, push: 5.5 }, // tendangan belakang berputar
  lunge: { hit: 0.2, time: 0.7, reach: 1.6, force: 0.72, push: 3.2 }, // sambil berlari
  // Tendangan terbang. reach: jarak ke dada lawan saat kaki benar-benar menyentuhnya; turun: detik mendarat. Jenisnya diundi, tidak pernah sama dua kali berturut-turut. jatuh: cara korban roboh saat dihantam dari depan dan dari belakang.
  flykick: { hit: 0.18, last: 0.56, turun: 0.62, time: 1.1, reach: 1.1, force: 1.3, push: 8, jatuh: ['blown', 'terguling'] }, // tumit lurus ke depan
  samping: { hit: 0.2, last: 0.56, turun: 0.62, time: 1.1, reach: 1.15, force: 1.32, push: 8.5, jatuh: ['terpelanting', 'trip'] }, // sisi telapak, badan rebah menyamping
  dropkick: { hit: 0.24, last: 0.5, turun: 0.62, time: 1.5, reach: 1.05, force: 1.5, push: 10, jatuh: ['terjungkal', 'terguling'] }, // dua kaki sekaligus; paling keras, tetapi penendangnya ikut jatuh telentang
  guntingudara: { hit: 0.25, last: 0.54, turun: 0.6, time: 1.1, reach: 1.1, force: 1.3, push: 7.5, jatuh: ['kaku', 'trip'] }, // kaki kiri memancing, kaki kanan menyambar
  lututterbang: { hit: 0.16, last: 0.46, turun: 0.54, time: 0.95, reach: 0.8, force: 1.25, push: 6, jatuh: ['tersungkur', 'trip'] }, // paling cepat
  putarudara: { hit: 0.33, last: 0.52, turun: 0.64, time: 1.2, reach: 1.1, force: 1.4, push: 9, jatuh: ['terpuntir', 'terguling'] }, // tumit menyapu sambil berputar penuh
  salto: { hit: 0.4, last: 0.6, turun: 0.68, time: 1.25, reach: 1.05, force: 1.45, push: 3.5, jatuh: ['terduduk', 'trip'] }, // tumit dihunjamkan dari atas, jadi korban roboh di tempat
  // Tendangan sambil lari cepat (tombol tendang saat bertahan).
  lututmaut: { hit: 0.28, last: 0.52, turun: 0.8, time: 1.2, reach: 0.85, force: 1.55, push: 7, jatuh: ['blown', 'terguling'] }, // lutut ke dagu, lalu kedua siku ke ubun-ubun
  tornado: { hit: 0.42, last: 0.62, turun: 0.84, time: 1.35, reach: 1.1, force: 1.6, push: 9.5, jatuh: ['terpuntir', 'terguling'] }, // dua putaran di udara
  guntingatas: { hit: 0.24, last: 0.42, turun: 0.76, time: 1.22, reach: 0.95, force: 1.55, push: 4, naik: true, jatuh: ['terjungkal', 'trip'] }, // salto ke belakang, kedua kaki menyapu dari bawah ke atas
  stomp: { hit: 0.34, time: 0.74, reach: 1.1, force: 0.42, push: 0.5, ground: true },
  gpunch: { hit: 0.27, time: 0.66, reach: 1.1, force: 0.34, push: 0.2, ground: true, next: ['gpunch'] },
};
export const TERBANG = ['flykick', 'samping', 'dropkick', 'guntingudara', 'lututterbang', 'putarudara', 'salto'];
export const LARI = ['lututmaut', 'tornado', 'guntingatas'], UPPER = ['upper', 'upperkiri', 'upperganda', 'upperputar', 'upperlompat'];
const MELAYANG = [...TERBANG, ...LARI];
export const KAKI = ['betis', 'lutut', 'depan', 'sabit', 'putar', ...MELAYANG]; // jurus yang memakai kaki
const TELUNGKUP = ['trip', 'terjungkal', 'tersungkur']; // cara roboh yang berakhir menelungkup
const salahSatu = (a, random) => a[Math.floor(random() * a.length) % a.length];
const habis = (p, e) => { p.energy = max(0, p.energy - e); p.stamina = max(0, p.stamina - e * 0.08); }; // berkelahi menguras tenaga
function attack(g, p, name, target = null) {
  const fly = MELAYANG.includes(name); begin(p, fly ? 'fly' : 'punch', name, JURUS[name].time); habis(p, fly ? 0.12 : 0.04);
  Object.assign(p, { jurus: name, target, combo: false, struck: false, kedua: false, dekati: JURUS[name].ground ? 0.8 : 0 });
  if (p.dekati) act(p, ''); // berjalan ke samping dada korban dulu, gerakannya baru dimulai di sana
  g.events.push({ type: fly ? 'fly' : 'punch', by: p, jurus: name });
}

function tackle(g, p, random) {
  if (p.move || p.wait > 0 || g.owner === p) return;
  // Bantuan bidik: meluncur ke tempat bola akan berada, asalkan masih di depan badan.
  const { ball } = g, v = g.owner || ball, x = ball.x + v.vx * 0.2 - p.x, z = ball.z + v.vz * 0.2 - p.z, d = hypot(x, z);
  if (d > 0.01 && d < 4.5 && x * p.dx + z * p.dz > 0.4 * d) { p.dx = x / d; p.dz = z / d; }
  begin(p, 'tackle', 'tackle', TUNE.tackleTime + TUNE.tackleRise);
  const foe = nearestFoe(g, p, 5, 0.3);
  p.dodger = foe && !foe.keeper && !manusia(g, foe) && random() < TUNE.aiDodge ? foe : null; // lawan sudah membaca tekel ini
  g.events.push({ type: 'tackle', by: p });
}

// Tombol pukul: lawan yang tergeletak dipukuli, sambil berlari jadi pukulan terjang, selain itu jab yang bisa disambung sampai uppercut.
const susul = (g, p) => (manusia(g, p) ? 0 : 1); // pemain manusia selalu menunggu jedanya; komputer: jeda yang masih boleh tersisa untuk menghajar lawan yang tergeletak: bisa menyusul 0,3 detik sesudah tendangan terbang
export function punch(g, p) {
  if (p.move === 'punch') { p.combo = true; return; }
  const foe = nearestFoe(g, p, 2.4, -0.3), low = foe && apart(foe, p) < 1.5 ? null : nearestDown(g, p);
  if (p.move || p.wait > (low ? susul(g, p) : 0) || p.shot || p.hold) return;
  if (p.celah > 0 && foe) { p.celah = 0; return attack(g, p, salahSatu(UPPER, Math.random), foe); } // baru saja menepis: dibalas dengan uppercut
  if (low) return attack(g, p, 'gpunch', low);
  attack(g, p, hypot(p.vx, p.vz) > 5.6 ? 'lunge' : 'jab', foe);
}

// Tombol tendang orang: menginjak yang tergeletak, menendang yang di depan badan (lutut kalau menempel), selain itu tendangan terbang.
export function flyKick(g, p, random) {
  const foe = nearestFoe(g, p, 5.5, 0.3), low = foe && apart(foe, p) < 1.5 ? null : nearestDown(g, p);
  if (p.move || p.wait > (low ? susul(g, p) : 0) || p.shot || g.owner === p) return;
  if (low) return attack(g, p, 'stomp', low);
  if (foe && apart(foe, p) < 1.7 && hypot(p.vx, p.vz) < 5.6) return attack(g, p, apart(foe, p) < 1 ? 'lutut' : salahSatu(['betis', 'depan', 'sabit'], random), foe);
  if (foe) { const x = foe.x + foe.vx * 0.3 - p.x, z = foe.z + foe.vz * 0.3 - p.z, d = hypot(x, z) || 1; p.dx = x / d; p.dz = z / d; } // bantuan bidik
  p.terbang = salahSatu(TERBANG.filter((n) => n !== p.terbang), random);
  attack(g, p, p.terbang, foe);
}

// Tendangan sambil lari cepat: tiga macam, tidak pernah sama dua kali berturut-turut.
export function tendangLari(g, p, random) {
  if (p.move || p.wait > 0 || p.shot || g.owner === p) return;
  const foe = nearestFoe(g, p, 6.5, 0.2); if (foe) { const x = foe.x + foe.vx * 0.35 - p.x, z = foe.z + foe.vz * 0.35 - p.z, d = hypot(x, z) || 1; p.dx = x / d; p.dz = z / d; }
  p.terbang = salahSatu(LARI.filter((n) => n !== p.terbang), random); attack(g, p, p.terbang, foe);
}

// ---- menangkis ----
// Lengan diangkat selama tombolnya ditahan. Pukulan dari depan hampir tidak terasa; yang datang tepat sesudah tombol ditekan ditepis, penyerangnya terhuyung, dan pukulan berikutnya menjadi uppercut. Cengkeraman tidak bisa ditangkis.
export function tangkis(g, p) {
  if (p.move === 'tangkis') { p.moveEnd = max(p.moveEnd, p.moveT + 0.4); return; }
  if (p.move || p.shot || p.hold || g.owner === p) return;
  begin(p, 'tangkis', 'tangkis', TUNE.tangkis); p.actionTime = 0;
}
// Darah berkurang; habis berarti pingsan. Di mode versus tiap pingsan memakan satu nyawa, dan yang kehabisan nyawa K.O.: digotong keluar, cadangan masuk.
function lukai(g, p, q, f, dibanting = false) {
  if (q.keeper || q.pingsan) return; q.darah = max(0, q.darah - f * TUNE.luka); q.luka = 5;
  if (q.darah > 0 || q.team > 1) return;
  if (q.move !== 'down' && q.move !== 'dibanting') { const s = q.dx * p.dx + q.dz * p.dz > 0 ? 1 : -1; q.dx = p.dx * s; q.dz = p.dz * s; q.prone = s > 0; begin(q, 'down', q.prone ? 'trip' : 'fall', TUNE.pingsan); Object.assign(q, { spin: 0, runT: 0 }); }
  q.pingsan = true; if (g.versus) q.nyawa--; const ko = q.nyawa <= 0; if (!dibanting && q.move === 'down') q.actionTime = q.moveEnd = ko ? TUNE.downKO : TUNE.pingsan; // sesudah dibanting, lama tergeletaknya sudah ditentukan bantingannya
  g.events.push({ type: ko ? 'ko' : 'pingsan', by: p, on: q });
}
function siuman(g, q) { // bangun dari pingsan
  q.pingsan = false; q.darah = 1; q.sakit *= 0.4; q.safe = 1.6; if (q.nyawa > 0) return;
  const cadangan = g.bangku[q.team].find((n) => n !== 12 && !g.players.some((p) => p.team === q.team && p.masuk === n));
  if (!cadangan) { q.nyawa = 1; return; } // ponytail: bangku kosong, jadi ia bertahan dengan satu nyawa; bermain dengan sepuluh orang butuh formasi yang bisa berkurang
  q.masuk = cadangan; begin(q, 'ganti', '', Infinity); const teman = manusia(g, q) && g.players.filter((p) => p.team === q.team && !p.keeper && !fallen(p)).sort((a, b) => apart(a, g.ball) - apart(b, g.ball))[0]; if (teman) setMe(g, teman);
}

// Satu serangan mengenai q. Tenaganya: jurus, stamina dan laju pemukul, dari depan atau belakang. Akibatnya: makin sakit korban, makin mudah roboh.
function strike(g, p, q, name, random) {
  const j = JURUS[name], back = q.dx * p.dx + q.dz * p.dz, low = q.move === 'down', melayang = MELAYANG.includes(name);
  if (q.move === 'tangkis' && back < 0.3) { // tombol tangkis: ditepis sempurna atau ditahan dengan lengan
    const tepat = q.moveT < TUNE.tepat, f = j.force * (melayang ? 0.4 : 0.15); q.dx = -p.dx; q.dz = -p.dz; q.angry = 6;
    if (tepat) { q.move = ''; q.wait = 0; q.celah = 1; act(q, 'tepisan'); if (melayang) { begin(p, 'down', 'fall', 1.7); p.prone = false; } else begin(p, 'stun', 'stagger', 0.95); Object.assign(p, { spin: 0, vx: -p.dx * 2.6, vz: -p.dz * 2.6 }); } else { q.moveEnd = max(q.moveEnd, q.moveT + 0.42); act(q, 'tangkiskena'); q.tahanT = 0.4; q.vx += p.dx * j.push * 0.5; q.vz += p.dz * j.push * 0.5; lukai(g, p, q, f); }
    return g.events.push({ type: 'tangkis', by: q, on: p, tepat, keras: melayang });
  }
  let f = (p.kedua ? j.force2 : j.force) * (0.62 + 0.2 * p.energy + 0.18 * p.stamina) * (1 + 0.06 * max(0, hypot(p.vx, p.vz) - 2.6)) * (0.88 + 0.24 * random()) * (back > 0.3 ? 1.2 : 1) * (1 - 0.3 * p.sakit) * (1 + 0.22 * p.s.kuat);
  const block = !low && (q.keeper || q.safe > 0 || (q.guard > 0 && back < 0.2 && q.move !== 'stun' && !melayang && random() < TUNE.guardUp));
  if (block) f *= 0.2;
  const r = f / (1 - 0.55 * q.sakit) * (1 - 0.16 * q.s.kuat - 0.08 * q.s.imbang), kuat = low ? 'injak' : r > 0.72 ? 'jatuh' : r > 0.36 ? 'berat' : 'ringan';
  if (!q.keeper) { q.sakit = min(1, q.sakit + f * TUNE.hurt); q.stamina = max(0, q.stamina - f * 0.012); }
  q.kena = { n: (q.kena?.n || 0) + 1, x: p.dx, z: p.dz, f: min(1.4, f), jurus: name };
  if (block) {
    if (!q.move && !q.dive) act(q, q.keeper || random() < 0.4 ? 'block' : 'tangkiskena');
    if (q.guard > 0) lukai(g, p, q, f);
    if (!q.keeper) { q.vx += p.dx * j.push; q.vz += p.dz * j.push; }
    return g.events.push({ type: 'block', by: q, on: p });
  }
  p.combo ||= !manusia(g, p) && random() < 0.55; // pemain komputer menyambung pukulannya
  q.angry = 6; q.guard = max(q.guard, TUNE.guard);
  if (random() < TUNE.revenge) { q.balas = p; q.balasT = 7; }
  if (g.owner === q && (kuat !== 'ringan' || random() < 0.3)) { launch(g, q, p.dx * 3.5, 1.2, p.dz * 3.5); g.touch = p; g.flags = []; }
  if (kuat === 'ringan') { q.vx += p.dx * j.push; q.vz += p.dz * j.push; q.trap = max(q.trap, 0.3); if (!q.move && !q.shot) act(q, 'flinch'); } else {
    if (!low) { const s = back > 0 ? 1 : -1; q.dx = p.dx * s; q.dz = p.dz * s; q.prone = s > 0; } // dari depan terjengkang ke belakang, dari belakang tersungkur ke depan
    if (kuat === 'berat') begin(q, 'stun', 'stagger', 0.75 + 0.35 * q.sakit);
    else if (low) { q.injak++; begin(q, 'down', q.prone ? 'curlp' : 'curl', 1.96); } else { const cara = (j.jatuh || ['fall', 'trip'])[q.prone ? 1 : 0]; begin(q, 'down', cara, TUNE.downPunch + 0.5 * q.sakit); q.prone = TELUNGKUP.includes(cara); }
    Object.assign(q, { spin: 0, runT: 0, vx: p.dx * j.push, vz: p.dz * j.push });
    for (const m of g.players) if (m.team === q.team && apart(m, q) < 20) m.guard = max(m.guard, TUNE.alert); // teman-temannya ikut waspada
  }
  g.events.push({ type: low ? 'stomp' : 'hit', by: p, on: q, kuat, jurus: name }); lukai(g, p, q, f);
}

// Tersandung kaki yang menekel.
function knock(g, p, q, time, random) {
  if (fallen(q) || q.safe > 0 || q.keeper) return; // kiper tidak bisa dijatuhkan, supaya gawang tidak kosong
  if (g.owner === q) { launch(g, q, p.dx * 3.5, 1.2, p.dz * 3.5); g.touch = p; g.flags = []; }
  begin(q, 'down', 'trip', time * (1 - 0.2 * q.s.imbang));
  Object.assign(q, { prone: true, spin: 0, angry: 5, runT: 0, vx: p.dx * 3, vz: p.dz * 3 });
  g.events.push({ type: 'trip', by: p, on: q });
  if (!p.struck) foul(g, p, q, random); // bola tidak tersentuh lebih dulu
}

// ---- bantingan ----
// Menyergap satu langkah, mencengkeram kedua paha (atau pinggang dari belakang), mengangkat lawan ke bahu, lalu membantingnya ke tanah.
// Hanya untuk lawan yang benar-benar terjangkau tangan. uji: saat korban bisa melepaskan diri; jatuh: saat punggungnya menghantam tanah.
export const BANTING = { raih: 0.24, uji: 0.3, angkat: 0.52, jatuh: 0.96, time: 1.62 };
// Bantingan sambar, hanya dari belakang: kepala lawan dikait sambil dilompati, lalu keduanya jatuh bersama dan mukanya menghantam tanah. jarak: letak lawan terhadap penyerang (m) di sepanjang arah hadapnya, dan geser ke kanannya.
export const SAMBAR = { raih: 0.24, uji: 0.2, angkat: 0.4, jatuh: 0.86, time: 1.84 };
function slam(g, p) {
  if (p.move || p.wait > 0 || p.shot || g.owner === p) return;
  begin(p, 'slam', 'raih', 0.62); p.sambar = false; habis(p, 0.14);
  p.target = nearestFoe(g, p, 2, 0.3);
}
function updateSlam(g, p, dt, random) {
  const q = p.target, t = p.moveT, B = p.sambar ? SAMBAR : BANTING;
  if (!q || q.oleh !== p) { // belum tercengkeram
    const x = q ? q.x - p.x : p.dx, z = q ? q.z - p.z : p.dz, d = hypot(x, z) || 1;
    run(p, x, z, t < B.raih && d > 0.7 ? 4.8 : 0, dt);
    if (!q || p.struck || t > B.raih + 0.08 || d > TUNE.slamReach || grounded(q)) return;
    p.struck = true;
    if (q.keeper || q.safe > 0 || q.move === 'slam') return lepas(g, p, q);
    if (g.owner === q) { launch(g, q, p.dx * 2, 1, p.dz * 2); g.touch = p; g.flags = []; }
    q.prone = q.dx * p.dx + q.dz * p.dz > 0.25; // dipeluk dari belakang: jatuh tersungkur
    p.sambar = q.prone && (manusia(g, p) || random() < 0.5); const S = p.sambar ? SAMBAR : BANTING; begin(p, 'slam', p.sambar ? 'sambar' : q.prone ? 'bantingb' : 'banting', S.time); begin(q, 'dibanting', p.sambar ? 'disambar' : q.prone ? 'dibantingb' : 'dibanting', S.jatuh + 1.94);
    Object.assign(p, { target: q, spin: 0, cengkeram: [q.x - p.x, q.z - p.z] }); Object.assign(q, { oleh: p, tahan: 0, spin: 0 }); q.actionTime = 0;
    g.events.push({ type: 'raih', by: p, on: q, sambar: p.sambar });
    return;
  }
  const a = atan2(q.dz, q.dx), to = atan2(p.dz, p.dx) + (q.prone ? 0 : PI), w = a + wrap(to - a) * (1 - exp(-16 * dt)); q.dx = cos(w); q.dz = sin(w);
  if (!p.struck && t >= B.uji) { // tenaga, stamina, kewaspadaan, dan rasa sakit menentukan siapa yang menang
    p.struck = true;
    const kuat = (q.guard > 0 ? TUNE.slamGuard : TUNE.slamWall) + 0.4 * (q.stamina + 0.4 * q.energy - p.stamina - 0.4 * p.energy) + (q.tahan ? TUNE.slamDeny : 0) - 0.3 * q.sakit + 0.3 * (q.s.kuat - p.s.kuat);
    if (random() < clamp(kuat, 0.03, 0.9)) return lepas(g, p, q);
  }
  const k = clamp((t - 0.15) / 0.65, 0, 1), lewat = k * k * (3 - 2 * k), geser = p.sambar ? 0.36 * sin(PI * clamp((t - 0.1) / 0.45, 0, 1)) + 0.16 * lewat : 0;
  const v = p.sambar ? (t < 0.15 ? 1.2 : t < B.jatuh ? 3 : 0) : t < B.uji ? 1.6 : t < B.angkat ? 0.5 : t < B.jatuh ? 1.3 : 0, gap = p.sambar ? lerp(0.5, -1.25, lewat) : t < B.angkat ? lerp(0.62, 0.36, clamp(t / B.angkat, 0, 1)) : lerp(0.36, 0.82, clamp((t - B.angkat) / (B.jatuh - B.angkat), 0, 1) ** 1.5);
  p.vx = p.dx * v; p.vz = p.dz * v; p.spin = 0; advance(p, dt);
  const tarik = clamp(t / 0.16, 0, 1), [ax, az] = p.cengkeram; // ditarik mulus dari tempatnya dicengkeram
  q.x = clamp(p.x + lerp(ax, p.dx * gap - p.dz * geser, tarik), 0.8 - OUT_X, OUT_X - 0.8); q.z = clamp(p.z + lerp(az, p.dz * gap + p.dx * geser, tarik), 0.8 - OUT_Z, OUT_Z - 0.8); q.vx = p.vx; q.vz = p.vz;
  if (t < B.jatuh) return;
  const f = (p.sambar ? 1.4 : 0.95) * (0.6 + 0.4 * p.stamina);
  q.sakit = min(1, q.sakit + f * TUNE.hurt); q.angry = 6; q.guard = max(q.guard, TUNE.guard); q.stamina = max(0, q.stamina - 0.03);
  if (random() < TUNE.revenge) { q.balas = p; q.balasT = 8; }
  Object.assign(q, { move: 'down', moveT: 0, moveEnd: 1.94 + 0.9 * q.sakit, oleh: null, vx: p.dx * 0.8, vz: p.dz * 0.8, injak: 0 }); p.target = null;
  q.actionTime = B.jatuh + q.moveEnd;
  g.events.push({ type: 'banting', by: p, on: q, sambar: p.sambar }); lukai(g, p, q, f, true);
}
// Cengkeraman terlepas: penyerangnya terdorong mundur dan terhuyung.
function lepas(g, p, q) {
  if (q.move === 'dibanting') { q.move = ''; q.oleh = null; }
  if (!q.move && !q.dive) act(q, 'dorong', 0.5);
  q.safe = max(q.safe, 0.7);
  begin(p, 'stun', 'stagger', 0.8); Object.assign(p, { target: null, vx: -p.dx * 3, vz: -p.dz * 3 }); p.wait = TUNE.waitSlam;
  g.events.push({ type: 'tepis', by: q, on: p });
}

// ---- bertahan: merebut bola tanpa menjatuhkan orang ----
// Sodokan kaki: cepat dan aman, tetapi jangkauannya pendek dan yang meleset tertinggal selangkah.
function sodok(g, p) {
  if (p.move || p.wait > 0 || g.owner === p) return;
  const { ball } = g, x = ball.x - p.x, z = ball.z - p.z, d = hypot(x, z);
  if (d < 2.6 && d > 0.05) { p.dx = x / d; p.dz = z / d; }
  begin(p, 'sodok', 'sodok', 0.5);
}
// Adu bahu: menggeser pembawa bola dari samping. Yang lebih segar lebih kuat.
function bahu(g, p) {
  if (p.move || p.wait > 0 || g.owner === p) return;
  begin(p, 'bahu', 'bahu', 0.55); p.target = nearestFoe(g, p, 1.9, -0.5); habis(p, 0.06);
}

// ---- wasit ----
// Satu-satunya pelanggaran: tekel yang mengenai kaki tanpa menyentuh bola. Dicatat dulu: kalau tim korban tetap menguasai bola, permainan diteruskan (advantage).
function foul(g, by, on, random) {
  if (g.bebas || g.adu || by.alibi > 0 || g.restart || g.goal || g.foul) return;
  by.alibi = 5;
  if (random() > TUNE.refTackle * (1 - 0.25 * by.s.sapu)) return;
  g.foul = { by, on, t: 0, belakang: by.dx * on.dx + by.dz * on.dz > 0.3, x: clamp(on.x, 1 - HALF_X, HALF_X - 1), z: clamp(on.z, 1 - HALF_Z, HALF_Z - 1) };
}
function judge(g, dt, random = Math.random) {
  const f = g.foul; f.t += dt;
  if (f.t < 0.35) return;
  if (!g.owner && f.t < 1.1) { // bola lepas tetapi teman korban paling dekat: tunggu sebentar
    let us = 9, them = 9; for (const q of g.players) if (!fallen(q)) { if (q.team === f.on.team) us = min(us, q.eta); else them = min(them, q.eta); }
    if (us < 0.9 && us < them - 0.2) return;
  }
  if (g.owner && g.owner !== f.on && g.owner.team === f.on.team) {
    if (f.t < 1.8) return;
    g.foul = null; g.events.push({ type: 'advantage', by: f.on }); isyarat(g, 'lanjut', attackDir(f.on.team), 1.3);
    return;
  }
  g.foul = null;
  const s = attackDir(f.on.team), box = s * f.x > HALF_X - BOX_X && abs(f.z) < BOX_Z;
  g.events.push({ type: 'foul', by: f.by, on: f.on, penalty: box });
  if (box) beginRestart(g, 'penalty', f.on.team, s * (HALF_X - SPOT), 0); else beginRestart(g, 'freekick', f.on.team, f.x, f.z);
  kartuKuning(g, f, random);
}
// Isyarat tangan wasit. tiup: meniup peluit; tunjuk: menunjuk arah tim yang mendapat bola; atas: lengan lurus ke atas (offside, tidak langsung); lanjut: kedua lengan menyapu ke depan; bahu: mengangkat bahu.
export function isyarat(g, jenis, arah = 0, time = 1.5) {
  const w = g.wasit;
  Object.assign(w, { tanda: { jenis, arah }, wait: time }); act(w, 'w' + jenis + (arah < 0 ? 'R' : 'L'), 0); // berakhiran R: klipnya dicerminkan
}
// Wasit mengikuti permainan dari belakang serangan, sekitar 12 m dari bola, di sisi yang tidak memotong jalur operan.
function wasitJalan(g, dt) {
  const w = g.wasit, { focus, ball, restart } = g, a = g.tilt[1] - g.tilt[0]; // a: -1 tim 0 menyerang ke kanan, jadi wasit di kirinya
  w.wait = max(0, w.wait - dt); w.heran = max(0, (w.heran || 0) - dt);
  if (!w.wait && !w.heran && !g.pamungkas && g.events.some((e) => e.type === 'banting' || (e.type === 'hit' && e.kuat !== 'ringan'))) { isyarat(g, 'bahu', 0, 1.3); w.heran = 14; } // berkelahi dibiarkan: ini tarkam
  let x = focus.x + a * 9, z = focus.z - (focus.z > 0 ? 1 : -1) * clamp(6 + abs(focus.z) * 0.12, 6, 10) * min(1, abs(focus.z) / 4 + 0.35);
  if (restart?.type === 'penalty') { x = restart.x - sign(restart.x) * 1; z = 8; } else if (restart?.type === 'corner') { x = sign(restart.x) * (HALF_X - 14); z = -sign(restart.z) * 7; } else if (restart?.type === 'goalkick') x = sign(restart.x) * 16;
  if (g.goal) { x = 0; z = -4; }
  x = clamp(x, 4 - HALF_X, HALF_X - 4); z = clamp(z, 3 - HALF_Z, HALF_Z - 3);
  // Menyingkir dari bola dan orang di dekatnya.
  for (const p of [ball, ...g.players]) { const dx = w.x - p.x, dz = w.z - p.z, d = hypot(dx, dz) || 1, r = p === ball ? 4.5 : 1.3; if (d < r) { x += dx / d * (r - d) * 2.5; z += dz / d * (r - d) * 2.5; } }
  const dx = x - w.x, dz = z - w.z, d = hypot(dx, dz), arah = w.wait && w.tanda?.jenis !== 'tiup' && w.tanda?.arah;
  w.energy = w.stamina = 1; w.tired = false;
  w.still = d < (w.still ? 2.6 : 0.6);
  if (w.wait || w.still) shuffle(w, 0, 0, 0, arah ? arah * 0.5 : ball.x - w.x, arah ? 0.8 : ball.z - w.z, dt);
  else if (d < 6 && hypot(ball.vx, ball.vz) < 12) shuffle(w, dx, dz, min(2.4, d), ball.x - w.x, ball.z - w.z, dt); else run(w, dx, dz, min(d > 13 ? 6.6 : 4.6, d * 1.6), dt);
}
// Pemain yang berdiri offside saat bola ditendang temannya menyentuh bola: tendangan bebas tidak langsung.
function flagged(g, p) {
  if (!g.flags.includes(p)) return false;
  g.events.push({ type: 'offside', by: p });
  isyarat(g, 'atas', 0, 2);
  beginRestart(g, 'freekick', 1 - p.team, clamp(p.x, 1 - HALF_X, HALF_X - 1), clamp(p.z, 1 - HALF_Z, HALF_Z - 1));
  g.restart.indirect = true;
  return true;
}

// ---- gerak tipu ----
// Sepuluh gaya menggiring dipecah menjadi tujuh gerakan. time: lamanya; uji: saat penjaga termakan atau tidak; lepas: saat meledak ke arah baru; belok: sudut keluarnya; laju: sisa kecepatan selama menipu.
// bola: [detik, depan, samping] letak bola terhadap badan, + = sisi keluar. Kakinya di blender/gerak_giring.py mengikuti titik-titik ini.
export const GOCEK = {
  gunting: { nama: 'Gunting', time: 0.72, uji: 0.42, lepas: 0.48, belok: 0.6, laju: 0.55, bola: [[0, 0.52, 0], [0.48, 0.5, 0], [0.62, 0.62, 0.12], [0.72, 0.7, 0]] },
  tipu: { nama: 'Tipu badan', time: 0.56, uji: 0.28, lepas: 0.32, belok: 0.85, laju: 0.62, bola: [[0, 0.5, 0], [0.3, 0.46, 0], [0.42, 0.56, 0.18], [0.56, 0.7, 0]] },
  elastis: { nama: 'Elastis', time: 0.54, uji: 0.27, lepas: 0.3, belok: 1, laju: 0.6, bola: [[0, 0.5, 0], [0.1, 0.5, -0.06], [0.21, 0.52, -0.34], [0.32, 0.5, 0.16], [0.42, 0.58, 0.2], [0.54, 0.7, 0]] },
  potong: { nama: 'Potong ke dalam', time: 0.5, uji: 0.2, lepas: 0.22, belok: 1.55, laju: 0.42, bola: [[0, 0.62, 0], [0.16, 0.66, 0], [0.3, 0.42, 0.3], [0.5, 0.68, 0]] },
  tarik: { nama: 'Tarik balik', time: 0.7, uji: 0.34, lepas: 0.36, belok: PI, laju: 0.12, bola: [[0, 0.6, 0], [0.14, 0.52, 0], [0.34, 0.08, 0.16], [0.5, 0.3, 0.16], [0.7, 0.66, 0]] },
  luar: { nama: 'Kait luar', time: 0.42, uji: 0.16, lepas: 0.13, belok: 0.9, laju: 0.75, bola: [[0, 0.6, 0], [0.12, 0.55, 0], [0.24, 0.5, 0.26], [0.42, 0.7, 0]] }, // dipakai juga gerak.js untuk belokan biasa sambil menggiring
  dorong: { klip: 'dorongbola', nama: 'Dorong lari', time: 0.5, uji: 0.2, lepas: 0.14, belok: 0.12, laju: 1, bola: [[0, 0.55, 0], [0.12, 0.5, 0], [0.34, 1.75, 0.1], [0.5, 1.9, 0]] },
  // Rainbow flick: bola dijepit, digulung naik di betis, disentil tumit melewati kepala. terbang: [lepas dari tumit, mendarat] dalam detik; klip: lama gerakan kakinya, sisanya mengejar bola.
  pelangi: { nama: 'Rainbow flick', time: 1.85, gerak: 0.86, uji: 0.72, lepas: 0.52, belok: 0.24, laju: 0.55, mudah: 0.14, terbang: [0.5, 1.8], bola: [[0, 0.5, 0, 0.11], [0.2, 0.14, 0, 0.11], [0.36, -0.16, 0.04, 0.3], [0.5, -0.32, 0.04, 0.46], [1.1, 1.15, 0, 0], [1.8, 0.75, 0, 0], [1.85, 0.75, 0, 0]] },
  henti: { nama: 'Jeda lalu ledak', time: 0.96, uji: 0.58, lepas: 0.62, belok: 0.35, laju: 0, bola: [[0, 0.6, 0], [0.16, 0.42, -0.1], [0.58, 0.42, -0.1], [0.74, 0.9, 0], [0.96, 1.25, 0]] },
};
// Memilih gerakan dari arah tombol: berbalik = tarik, menyamping = potong, lurus sambil sprint = dorong, selain itu gerakan kesukaan pemainnya.
export function gocek(g, p, x = 0, z = 0, sprint = false, random = Math.random, minta = '') {
  if (p.move || p.shot || p.wait > 0 || g.owner !== p || p.hold || p.trap > 0.15 || g.restart) return false;
  const kini = atan2(p.dz, p.dx), arah = hypot(x, z) > 0.1 ? wrap(atan2(z, x) - kini) : 0, foe = nearestFoe(g, p, 4, 0), suka = p.dribel.gocek, laju = hypot(p.vx, p.vz);
  let jenis = suka[Math.floor(random() * suka.length) % suka.length];
  if (minta) jenis = minta; else if (abs(arah) > 2.2) jenis = 'tarik'; else if (abs(arah) > 1) jenis = 'potong'; else if (sprint && laju > 4.5) jenis = 'dorong'; else if (jenis === 'tarik' || (jenis === 'potong' && !arah) || (jenis === 'dorong' && laju < 3)) jenis = 'gunting';
  // sisi: + berarti keluar ke arah sudut positif (kanan pemain). Tanpa arah tombol: sisi yang menjauhi penjaga.
  const sisi = abs(arah) > 0.12 ? sign(arah) : foe ? -sign(wrap(atan2(foe.z - p.z, foe.x - p.x) - kini)) || 1 : random() < 0.5 ? -1 : 1;
  begin(p, 'gocek', (GOCEK[jenis].klip || jenis) + (sisi > 0 ? 'R' : 'L'), GOCEK[jenis].time); if (GOCEK[jenis].gerak) p.actionTime = GOCEK[jenis].gerak; habis(p, 0.05);
  p.gocek = { jenis, sisi, w: kini, v: laju, uji: false, gagal: false, x, z };
  return true;
}
function updateGocek(g, p, dt, random) {
  const k = p.gocek, G = GOCEK[k.jenis], t = p.moveT;
  if (g.owner !== p || p.shot) { p.move = ''; p.gocek = null; return; }
  if (!k.uji && t >= G.uji) {
    k.uji = true; let on = null;
    const bisa = 0.6 * p.s.giring + 0.4 * p.s.lincah;
    for (const q of g.players) {
      const d = apart(p, q);
      if (q.team === p.team || q.keeper || q.move || d > 3 || (q.x - p.x) * cos(k.w) + (q.z - p.z) * sin(k.w) < -0.3 * d) continue;
      if (random() < clamp(TUNE.tipu + (G.mudah || 0) + TUNE.tipuAhli * (bisa - 0.5 * q.s.jaga - 0.5 * q.s.reaksi) - TUNE.bosan * p.bosan, 0.08, 0.9)) {
        // Penjaga menumpu ke sisi yang salah: badannya terbawa, kakinya menyilang, dan ia tertinggal selangkah.
        on = q; const salah = k.w - k.sisi * 1.4; begin(q, 'kecoh', 'kecoh' + (k.sisi > 0 ? 'R' : 'L'), manusia(g, q) ? 0.45 : 0.62);
        q.cooldown = 0.8; q.bite = 0; q.vx = 0.4 * q.vx + 2.2 * cos(salah); q.vz = 0.4 * q.vz + 2.2 * sin(salah);
      } else { k.gagal = true; q.bite = 0.8; }
    }
    p.bosan = min(2, p.bosan + 1);
    g.events.push({ type: 'gocek', by: p, on, jenis: k.jenis });
  }
  if (t < G.lepas) { const v = k.v * lerp(1, G.laju, clamp(t / 0.15, 0, 1)); p.vx += (cos(k.w) * v - p.vx) * min(1, 14 * dt); p.vz += (sin(k.w) * v - p.vz) * min(1, 14 * dt); p.spin = 0; advance(p, dt); return; }
  if (!k.lepas) { k.lepas = true; p.letus = 0.9; }
  const w = k.w + k.sisi * G.belok; run(p, cos(w), sin(w), p.tired || G.terbang ? TUNE.run : TUNE.sprint, dt);
}
// Letak bola terhadap badan selama gerak tipu: [depan, kanan, tinggi].
function bolaGocek(p) {
  const { bola, terbang: T } = GOCEK[p.gocek.jenis], t = p.moveT; let i = 0; while (i < bola.length - 2 && t > bola[i + 1][0]) i++;
  const a = bola[i], b = bola[i + 1], u = clamp((t - a[0]) / (b[0] - a[0]), 0, 1), e = u * u * (3 - 2 * u); const lama = T && T[1] - T[0], s = T && clamp(t - T[0], 0, lama), y0 = 0.46, tinggi = T && t > T[0] ? y0 + ((BALL_R - y0) / lama + 4.9 * lama) * s - 4.9 * s * s : lerp(a[3] ?? BALL_R, b[3] ?? BALL_R, e);
  return [lerp(a[1], b[1], e), lerp(a[2], b[2], e) * p.gocek.sisi, tinggi];
}

export function updateMove(g, p, dt, random) {
  p.letus = max(0, p.letus - dt); p.ekstra = max(0, p.ekstra - dt); p.bosan = max(0, p.bosan - dt * 0.12);
  for (const k of ['cooldown', 'jump', 'trap', 'wait', 'safe', 'guard', 'angry', 'alibi', 'balasT', 'diam', 'luka', 'celah']) p[k] = max(0, p[k] - dt);
  if (p.loncat) { const L = p.loncat, h = min(dt, L.sisa); if (p.move || h <= 0) p.loncat = null; else { const k = h / L.sisa; p.x += clamp((L.x - p.x) * k - p.vx * h, -5 * h, 5 * h); p.z += clamp((L.z - p.z) * k - p.vz * h, -5 * h, 5 * h); L.sisa -= h; } }
  if (p.pingsan && !p.oleh && p.move !== 'down') siuman(g, p);
  if (!p.luka && p.darah < 1 && !p.pingsan) p.darah = min(1, p.darah + TUNE.sembuh * dt);
  p.sakit = max(0, p.sakit - TUNE.heal * dt);
  if (p.masuk && !p.move && g.restart && !p.keeper && g.players[g.restart.by] !== p) { begin(p, 'ganti', '', Infinity); if (manusia(g, p)) setMe(g, g.players.filter((q) => q.team === p.team && !q.keeper && !fallen(q)).sort((a, b) => apart(a, g.ball) - apart(b, g.ball))[0]); }
  if (!p.move) return;
  p.moveT += dt;
  p.sprint = false;
  if (p.move === 'tackle') {
    const left = 1 - p.moveT / TUNE.tackleTime, v = left > 0 ? TUNE.tackleSpeed * left ** 0.6 : 0;
    p.vx = p.dx * v; p.vz = p.dz * v; p.spin = 0;
    advance(p, dt);
    if (left > 0.1 && !g.restart && !g.goal) {
      const { ball } = g, tip = { x: p.x + p.dx * 0.8, z: p.z + p.dz * 0.8 }, foe = p.dodger; // ujung kaki yang menjulur
      if (foe && !foe.move && apart(foe, tip) < TUNE.tackleReach + 0.7) {
        p.dodger = null;
        foe.safe = max(foe.safe, 0.7);
        if (g.owner === foe) p.struck = true; // bola ikut dicungkil melewati kaki
        act(foe, 'hop');
        g.events.push({ type: 'dodge', by: foe, on: p });
      }
      if (!p.struck && ball.y < 0.7 && apart(ball, tip) < TUNE.tackleReach * (1 + 0.15 * p.s.sapu) && !g.owner?.hold) {
        const was = g.owner;
        p.struck = true;
        launch(g, p, p.dx * (v * 0.45 + 1.5), 1, p.dz * (v * 0.45 + 1.5) + (random() * 2 - 1)); g.flags = [];
        if (was) Object.assign(was, { cooldown: 0.7, shot: null });
      }
      for (const q of g.players) if (q.team !== p.team && apart(q, tip) < TUNE.tackleReach) knock(g, p, q, TUNE.downTackle, random);
    }
  } else if (p.move === 'punch') {
    const j = JURUS[p.jurus], q = p.target;
    if (j.ground && q) { // mengambil tempat di samping dada korban
      const c = chestOf(q), x = c.x - p.x, z = c.z - p.z, d = hypot(x, z) || 1;
      if (p.dekati > 0) {
        p.dekati -= dt; p.moveT = 0;
        if (d < 0.8 || p.dekati <= 0) { p.dekati = 0; act(p, p.jurus, j.time); } else return run(p, x, z, 4.6, dt);
      }
      shuffle(p, x, z, p.moveT < j.hit && d > 0.52 ? min(4, (d - 0.52) * 9) : 0, x, z, dt);
    } else run(p, q ? q.x - p.x : p.dx, q ? q.z - p.z : p.dz, p.jurus === 'lunge' && p.moveT < j.hit ? 5 : 2.6, dt); // melangkah ke arah sasaran sambil memukul
    if (j.hit2 && p.struck && !p.kedua && p.moveT >= j.hit2) { p.kedua = true; p.struck = false; } // pukulan kedua dari jurus ganda
    if (!p.struck && p.moveT >= j.hit) {
      p.struck = true;
      const hit = !j.ground ? nearestFoe(g, p, j.reach, 0.45) : q && q.move === 'down' && apart(p, chestOf(q)) < j.reach ? q : null;
      if (hit) strike(g, p, hit, p.jurus, random);
    }
    let lanjut = p.combo && (p.combo === 'kaki' ? j.kaki : j.next);
    if (lanjut) { p.moveEnd = j.time + TUNE.jeda + 0.05; if (p.moveT < j.time + TUNE.jeda) lanjut = null; } // sambungan menunggu gerakan ini selesai dan jedanya lewat
    let berikut = lanjut && salahSatu(lanjut, random); if (berikut === 'upper') berikut = salahSatu(UPPER, random);
    if (lanjut) return attack(g, p, berikut, j.ground ? (q?.move === 'down' && q.injak < TUNE.stompMax ? q : null) : nearestFoe(g, p, 2.4, -0.3));
  } else if (p.move === 'fly') {
    // Melayang lurus ke depan dengan kaki terjulur, lalu mendarat dan terhuyung.
    const j = JURUS[p.jurus], q = p.target, t = p.moveT, rem = t - j.turun + 0.04, sisa = q ? (q.x - p.x) * p.dx + (q.z - p.z) * p.dz - 0.75 * j.reach : 9; // lompatannya diukur supaya kaki sampai tepat saat terjulur
    const v = (t < j.hit ? clamp(sisa / (j.hit - t + dt), 0, t < 0.1 ? 4.5 : 7) : j.naik ? 1.6 * exp(-3 * (t - j.hit)) : rem < 0 ? 7 : 7 * exp(-7 * rem)) * (p.struck ? 0.25 : 1); // tenaganya pindah ke korban
    p.vx = p.dx * v; p.vz = p.dz * v; p.spin = 0;
    advance(p, dt);
    if (!p.struck && t >= j.hit && t < j.last) for (const q of g.players) if (q.team !== p.team && !fallen(q) && (q.x - p.x) * p.dx + (q.z - p.z) * p.dz < j.reach && apart(q, { x: p.x + p.dx * 0.6, z: p.z + p.dz * 0.6 }) < 1) { p.struck = true; strike(g, p, q, p.jurus, random); break; }
  } else if (p.move === 'sundul' && p.action === 'saltobola') { // melayang di bawah bola; kaki bertemu bola 0,34 detik sesudah menolak, lalu jatuh di punggung dan melenting bangun
    const t = p.moveT, { ball } = g; if (t < 0.36 && p.sundul) { const v = 5 * clamp(hypot(ball.x - p.x, ball.z - p.z), 0, 0.9), a = atan2(ball.z - p.z, ball.x - p.x); p.vx = cos(a) * v; p.vz = sin(a) * v; } else { p.vx *= exp(-6 * dt); p.vz *= exp(-6 * dt); } p.spin = 0; advance(p, dt);
    if (p.sundul && t > 0.3 && t < 0.46 && !g.owner && ball.y > 1.05 && ball.y < 2.3 && apart(ball, p) < 0.95) head(g, p, random);
    if (t > 0.5) p.sundul = '';
  } else if (p.move === 'sundul') { // menjatuhkan diri ke depan; kening bertemu bola sekitar 0,22 detik sesudah lepas landas, lalu meluncur di rumput
    const t = p.moveT, v = t < 0.26 ? clamp((p.lesat - 0.75) / 0.2, 1.5, 6) : 4.4 * exp(-5 * (t - 0.26)), { ball } = g; p.vx = p.dx * v; p.vz = p.dz * v; p.spin = 0; advance(p, dt);
    if (!p.struck && t > 0.12 && t < 0.34 && !g.owner && !g.restart && ball.y > 0.35 && ball.y < 1.5 && apart(ball, { x: p.x + p.dx * 0.75, z: p.z + p.dz * 0.75 }) < 0.6 && !(t < 0.31 && ball.y + ball.vy * dt > 0.4 && menghampiri({ ...ball, y: 9 }, { x: p.x + p.dx * 0.75, z: p.z + p.dz * 0.75, vx: p.vx, vz: p.vz }, dt))) { p.struck = true; head(g, p, random); }
  } else if (p.move === 'tangkis') { // menghadap lawan terdekat, boleh bergeser pelan
    const foe = g.players.filter((q) => q.team !== p.team && !fallen(q)).sort((a, b) => apart(a, p) - apart(b, p))[0], m = p.mau || [0, 0]; shuffle(p, m[0], m[1], p.tahanT > 0 ? 0 : 1.4 * hypot(...m), foe && apart(foe, p) < 4 ? foe.x - p.x : p.dx, foe && apart(foe, p) < 4 ? foe.z - p.z : p.dz, dt);
    if (p.tahanT > 0 && (p.tahanT -= dt) <= 0) act(p, 'tangkis');
  } else if (p.move === 'gocek') {
    updateGocek(g, p, dt, random);
    if (!p.move) return;
  } else if (p.move === 'slam') {
    updateSlam(g, p, dt, random);
  } else if (p.move === 'dibanting') {
    if (p.oleh?.move !== 'slam' || p.oleh.target !== p) { p.oleh = null; begin(p, 'down', p.prone ? 'trip' : 'fall', TUNE.downPunch); } // pengangkatnya sendiri dirobohkan orang lain
    return;
  } else if (p.move === 'sodok') {
    run(p, p.dx, p.dz, p.moveT < 0.16 ? 4 : 1.2, dt);
    const { ball, owner } = g, tip = { x: p.x + p.dx * 0.7, z: p.z + p.dz * 0.7 };
    if (!p.struck && p.moveT > 0.1 && p.moveT < 0.24 && ball.y < 0.6 && !owner?.hold && !g.restart && apart(ball, tip) < 0.8) {
      p.struck = true;
      if (!owner || random() < TUNE.poke * (0.7 + 0.3 * p.stamina) * (1 + 0.3 * (p.s.rebut - owner.s.giring)) / owner.dribel.tubuh ** 0.5) { if (owner) owner.cooldown = 0.9; p.cooldown = 0; g.events.push({ type: 'rebut', by: p, on: owner }); if (!flagged(g, p)) rampas(g, p, random); }
    }
  } else if (p.move === 'bahu') {
    const q = p.target; run(p, q ? q.x - p.x : p.dx, q ? q.z - p.z : p.dz, p.moveT < 0.2 ? 5.4 : 3, dt);
    if (q && !p.struck && p.moveT > 0.14 && p.moveT < 0.34 && !grounded(q) && apart(p, q) < 1.1) {
      p.struck = true;
      const x = (q.x - p.x) / (apart(p, q) || 1), z = (q.z - p.z) / (apart(p, q) || 1), menang = !q.keeper && random() < TUNE.charge / q.dribel.tubuh ** 0.4 + 0.35 * (p.s.kuat - q.s.kuat) - 0.1 * q.s.imbang + 0.5 * (p.stamina - q.stamina) + 0.04 * (hypot(p.vx, p.vz) - 4);
      q.vx += x * (menang ? 3.4 : 1.2); q.vz += z * (menang ? 3.4 : 1.2);
      if (menang) { if (g.owner === q) { launch(g, q, q.vx * 0.8 + x * 1.5, 0.3, q.vz * 0.8 + z * 1.5); g.touch = p; g.flags = []; } begin(q, 'stun', 'stagger', 0.55); }
      g.events.push({ type: 'adubahu', by: p, on: q, menang });
    }
  } else if (p.move === 'ganti') {
    // Berlari ke garis tepi terdekat; penggantinya masuk dari sana.
    const z = (sign(p.z) || 1) * (HALF_Z + 1.5) - p.z;
    if (!p.masuk) p.move = ''; else if (abs(z) > 0.3) run(p, 0, z, p.nyawa <= 0 ? 3.4 : TUNE.run * 1.1, dt); else { tukar(g, p); p.move = ''; p.think = 0; }
    return;
  } else { // tergeletak atau terhuyung
    const drag = exp(-5 * dt);
    p.vx *= drag; p.vz *= drag;
    advance(p, dt);
  }
  if (p.moveT >= p.moveEnd) {
    if (p.move === 'down') { p.safe = TUNE.safe; p.injak = 0; if (p.keeper) p.cooldown = 0; } else if (p.move !== 'stun') p.wait = manusia(g, p) && (p.move === 'punch' || p.move === 'fly') ? TUNE.jeda : { punch: TUNE.waitPunch, fly: TUNE.waitFly, sundul: 0.2, slam: TUNE.waitSlam, sodok: 0.45, bahu: 0.5, gocek: 0.25, kecoh: 0, tangkis: 0 }[p.move] ?? TUNE.waitTackle;
    Object.assign(p, { move: '', gocek: null, target: null, dodger: null, combo: false, think: 0 });
  }
}

// ---- pemain Anda ----
// Sedang berkelahi: kendali tidak pindah ke teman pembawa bola selama jurus berjalan, dan sebentar sesudahnya selama lawan masih tergeletak di dekat Anda.
function brawling(g, team = 0) {
  const K = g.kendali[team], me = g.players[K.me];
  return ['tackle', 'punch', 'fly', 'slam', 'tangkis', 'dibanting', 'sodok', 'bahu'].includes(me.move) || (K.hajar > 0 && !!nearestDown(g, me, 3.5));
}

export function setMe(g, p) {
  const i = g.players.indexOf(p), K = g.kendali[p.team];
  if (!K || p.keeper || i === K.me || g.kunci) return;
  const old = g.players[K.me];
  p.wait = max(p.wait, old.wait); // berganti pemain tidak menghapus jeda tekel dan pukulan
  Object.assign(old, { queue: null, think: 0, siaga: false }); // yang ditinggalkan langsung meneruskan geraknya sendiri
  K.was = K.me; K.me = i; K.meT = 0;
}

// Aksi bola pemain Anda. power: 0..1 dari lamanya tombol ditahan, atau true = ketukan singkat (tenaga otomatis).
const AKSI = ['kick', 'curl', 'drive', 'pass', 'lob', 'through'], UMPAN = ['pass', 'lob', 'through'];
function play(g, p, { type, power, x, z, bidik }) {
  power = power === true ? 0 : clamp(power, 0.05, 1);
  if (UMPAN.includes(type)) passTo(g, p, planPass(g, p, type, power, x, z)); else tembak(g, p, clamp(z, -1, 1), power, type === 'kick' ? '' : type, bidik);
}

// Jarak yang diminta tenaga tombol: mendatar 5-42 m, melambung 12-58 m.
export const reachOf = (type, power) => (type === 'lob' ? 12 + 46 * power : 5 + 37 * power);
// Memilih penerima dan jenis umpan; dipakai saat tombol dilepas dan untuk penanda sasaran selagi tombol ditahan.
// Umpan silang. Dari sisi lapangan di sepertiga lawan, umpan lambung berubah mesin: bukan lagi ke kaki teman di arah itu, melainkan ke titik serang di depan gawang.
// Tenaga memilih titiknya (pelan = tiang dekat, sedang = titik penalti, kuat = tiang jauh), ketukan memilih yang paling berpeluang, stik ke belakang = tarikan mendatar ke luar kotak.
// Dari 31-42 m bola dikirim lebih awal ke belakang garis bek; di dekat garis gawang tombol terobosan menjadi umpan keras menyusur mulut gawang.
export const disayap = (p, jauh = 31) => attackDir(p.team) * p.x > HALF_X - jauh && abs(p.z) > 13;
export function silang(g, p, power = 0, x = 0, z = 0, datar = false) {
  if (g.restart || p.keeper || p.hold || !disayap(p, datar ? 15 : 42)) return null;
  const s = attackDir(p.team), sisi = sign(p.z), tarik = s * x < -0.35, calon = [];
  const awal = !disayap(p); if (awal && s * x < 0.2 && abs(x) + abs(z) > 0.1 && sisi * z > -0.4) return null; // dari jauh hanya kalau memang diarahkan ke depan gawang
  for (const nama of tarik ? ['tarik'] : datar ? ['mendatar'] : awal ? ['awal'] : ['dekat', 'titik', 'jauh']) {
    const S = SILANG[nama], rendah = !S.y, pusat = { x: s * (HALF_X - S.titik[0]), z: sisi * S.titik[1] };
    for (const q of g.players) {
      if (q.team !== p.team || q === p || q.keeper || grounded(q) || offside(g, q)) continue;
      // Bola dikirim ke ujung lari penyundulnya: tepat di titik serang kalau ia sempat, selebihnya sejauh yang terkejar.
      const qx = q.x + q.vx * 0.3, qz = q.z + q.vz * 0.3, lari = hypot(qx - pusat.x, qz - pusat.z), t = rendah ? hypot(pusat.x - g.ball.x, pusat.z - g.ball.z) / S.v : clamp(hypot(pusat.x - g.ball.x, pusat.z - g.ball.z) / S.v, 0.75, 1.9), k = min(1, (hypot(q.vx, q.vz) * 0.35 + 4.6) * t / (lari || 1)), telat = lari * (1 - k) / 6;
      const at = { x: qx + (pusat.x - qx) * k, z: qz + (pusat.z - qz) * k }, d = hypot(at.x - g.ball.x, at.z - g.ball.z); if (telat > 1.1 || d < 7) continue;
      const mau = !power || rendah || awal ? 0 : -1.4 * abs(power - { dekat: 0.2, titik: 0.55, jauh: 0.9 }[nama]);
      calon.push({ q, how: rendah ? '' : 'lob', gap: d, at, t, ok: chance(g, p.team, q, { ...at, d, t, v: d / t }, rendah ? '' : 'lob'), silang: nama, nilai: mau - 0.35 * max(0, telat) - 0.012 * lari + 0.25 * q.s.sundul });
    }
  }
  return calon.sort((a, b) => b.nilai + b.ok - a.nilai - a.ok)[0] || null;
}
// Selama bola di sayap, tiga penyerang mengisi tiang dekat, titik penalti, dan tiang jauh; yang keempat menunggu tarikan di luar kotak.
function isiKotak(g, p) {
  const o = g.owner || (g.pass?.silang && g.pass.by); if (!o || o.team !== p.team || o === p || p.role === 'BT' || p.role === 'BK' || !disayap(o)) return null;
  const s = attackDir(p.team), sisi = sign(s * o.z) || 1, isi = g.players.filter((q) => q.team === p.team && q !== o && !fallen(q) && (q.role === 'PY' || q.role === 'SY' || q.role === 'GL')).sort((a, b) => goalDist(a.team, a) - goalDist(b.team, b)), i = isi.indexOf(p);
  if (i > 3 || i < 0) return null; if (i === 3) return [HALF_X - SILANG.tarik.titik[0], sisi * SILANG.tarik.titik[1]];
  const urut = isi.slice(0, 3).sort((a, b) => sisi * s * (b.z - a.z)).indexOf(p), [u, w] = SILANG[['dekat', 'titik', 'jauh'][urut]].titik; return [HALF_X - u - (g.owner && s * o.x < HALF_X - 12 ? 3.5 : 0), sisi * w]; // menahan lari sampai pengumpannya hampir di garis
}

function planPass(g, p, type, power, x, z) {
  if (type === 'lob' || type === 'through') { const c = silang(g, p, power, x, z, type === 'through'); if (c) return c; }
  const d = hypot(x, z), dir = d < 0.1 ? [p.dx, p.dz] : [x / d, z / d], hands = p.hold && !p.keeper, want = power && reachOf(type, power), lob = type === 'lob' && !hands;
  if (type === 'through' && !hands) { const plan = bestThrough(g, p, { dir, want }); if (plan) return plan; } // tidak ada celah: umpan biasa
  if (lob && !g.restart && !p.keeper && goalDist(p.team, p) < 24 && dir[0] * attackDir(p.team) > 0.7 && !bestPass(g, p, { dir, lob, cone: 0.8 })) return { chip: true, z }; // tidak ada teman di depan: cungkil ke gawang
  const opt = { dir, hands, want, lob, most: lob ? 62 : 55, cone: lob && want ? 0.8 : 0.6 };
  let best = bestPass(g, p, opt) || (lob && want ? null : bestPass(g, p, { ...opt, cone: 0 }) || bestPass(g, p, { ...opt, cone: -1 })); // tidak ada teman di arah itu: teman yang paling mendekati arahnya
  // Umpan lambung ke ruang kosong: kalau tidak ada teman di sekitar titik jatuhnya, bola tetap jatuh di sana dan teman terdekat mengejarnya.
  const spot = { x: clamp(g.ball.x + dir[0] * (want || 13), 2 - HALF_X, HALF_X - 2), z: clamp(g.ball.z + dir[1] * (want || 13), 2 - HALF_Z, HALF_Z - 2) };
  if (best && !(lob && want && abs(best.gap - want) > 12)) {
    if (p.hold && p.keeper && best.gap < 26 && !lob) return { ...best, how: 'throw' };
    // Jalur mendatar tertutup: bola dicungkil melewati kaki lawan ke teman yang sama.
    if (!lob && !hands && best.ok < TUNE.chipOver && best.gap > 9) { const up = chance(g, p.team, best.q, aim(g, best.q, 'lob'), 'lob'); if (up > best.ok + 0.12) return { ...best, how: 'lob', ok: up, want }; }
    return { ...best, want };
  }
  // Tetap tidak ada: bola disodorkan ke arah itu, ke teman yang paling dekat dengan titiknya.
  let mate = null;
  for (const q of g.players) if (q.team === p.team && q !== p && !q.keeper && !grounded(q) && (!mate || apart(q, spot) < apart(mate, spot))) mate = q;
  return { q: mate, how: hands ? 'throw' : lob ? 'lob' : '', gap: want || 13, at: spot };
}
// Ke mana umpan akan pergi kalau tombolnya dilepas sekarang, atau null.
export function preview(g, input) {
  const { hold } = input, p = g.owner, [ax, az] = input.tuju || [input.x, input.z];
  if (!hold || !p || p.team || p.shot || !UMPAN.includes(hold.type) || (p !== g.players[g.me] && !p.keeper)) return null;
  const plan = planPass(g, p, hold.type, clamp(hold.power, 0.05, 1), ax, az);
  if (plan.chip || !plan.q) return null;
  const a = plan.at || aim(g, plan.q, plan.how);
  return { x: a.x, z: a.z, to: plan.q };
}

export function control(g, K, input, dt, random) {
  if (g.players[K.me].keeper && !(input = kiperku(g, K, input, dt, random))) return;
  const { team } = K, me = g.players[K.me], { ball, owner, restart } = g, steer = hypot(input.x, input.z) > 0.1, mine = owner === me;
  if (me.queue && (me.queue.t -= dt) < 0) me.queue = null;
  if (input.lagi && holder?.shot?.kaki && !holder.shot.rendah) { holder.shot.rendah = true; holder.shot.t = max(holder.shot.t, 0.04); } // tombol tembak ditekan sekali lagi saat kaki mengayun: bola ditahan rendah
  const type = AKSI.find((k) => input[k]), keeper = !g.kunci && owner?.keeper && owner.team === team ? owner : null, holder = mine ? me : keeper;
  const coming = g.pass?.to === me || (!owner && apart(ball, me) < 4);
  K.press = !holder && !input.sprint && input.hold?.type === 'kick'; // tahan tendang tanpa bola: teman terdekat ikut menekan
  K.armed = !!(holder || coming) && !(K.lompat > 0); // tenaga tombol hanya berarti kalau ada bola untuk ditendang
  if (type) {
    const [ax, az] = input.tuju || [input.x, input.z], order = { type, power: input[type], x: ax, z: az, bidik: input.bidik }; // tuju: arah kamera bidik
    if (type === 'pass' && K.skip) K.skip = false; // tombol yang sama baru saja dipakai berganti pemain
    else if (holder) play(g, holder, order);
    else if (coming) me.queue = { ...order, t: g.voli === me ? 1.4 : 0.45, sejak: g.since }; // dilepas sebelum bola sampai: langsung dimainkan pada sentuhan pertama
    else if (g.kunci && type === 'pass' && owner?.team === team) minta(g, me);
    else if (type === 'kick') { if (input.sprint && owner?.team !== team && !restart) tendangLari(g, me, random); } else if (type === 'curl') sodok(g, me); else if (type === 'drive') bahu(g, me); else if (type === 'through') K.maju = 2.2; // bertahan: tombol yang sama merebut bola
  }
  if (input.ganti) {
    K.skip = false;
    if (!g.kunci && !holder && !coming && !restart && !me.move) {
      let best = null;
      for (const p of g.players) if (p.team === team && !p.keeper && p !== me && !grounded(p) && !(K.meT < 1.5 && g.players[K.was] === p) && (!best || p.eta < best.eta)) best = p;
      if (best) { setMe(g, best); K.meT = -1.2; K.skip = true; return; }
    }
  }
  if (g.kunci) jalanan(g, me, input, steer, mine, holder);
  if ((input.gocek || input.pelangi) && mine) gocek(g, me, input.x, input.z, input.sprint, random, input.pelangi ? 'pelangi' : '');
  if ((input.punch || input.fly) && me.move === 'punch') me.combo = input.fly ? 'kaki' : 'tangan'; // ditekan lagi sebelum selesai: disambung, tangan dan kaki boleh dicampur
  if (input.tangkis && !holder) tangkis(g, me);
  if (me.move === 'tangkis') { me.mau = steer ? [input.x, input.z] : null; if (input.punch && me.moveT > 0.1 && !me.wait) { me.move = ''; me.wait = 0; me.celah = 0.1; punch(g, me); } else if (input.slam) { me.move = ''; me.wait = 0; } }
  me.siaga = false; me.kejar = owner?.team === 1 - team; // mengejar pembawa bola lebih hemat tenaga
  if ((input.jurus && mulaiPamungkas(g, me)) || (input.jurus2 && mulaiPamungkas(g, me, g.jurus2[team]))) return;
  if (me.move === 'dibanting' && me.moveT < BANTING.uji && (input.slam || input.punch || input.tackle || input.fly)) me.tahan = 1; // meronta tepat waktu
  if (me.move || (restart && g.players[restart.by] === me)) return;
  me.mau = steer ? [input.x / hypot(input.x, input.z), input.z / hypot(input.x, input.z)] : null;
  const speed = (input.sprint ? TUNE.sprint : TUNE.run) * (mine ? TUNE.dribble + 0.04 * me.s.giring : 1);
  // Penerima operan menjemput bolanya sendiri sampai bola di kaki; arah tombol Anda berlaku mulai sentuhan pertama.
  const x = me.ex - me.x, z = me.ez - me.z, d = hypot(x, z), S = me.sergap;
  if (S) { S.t -= dt; me.vx = S.x * 8.6; me.vz = S.z * 8.6; shuffle(me, S.x, S.z, 8.6, ball.x - me.x, ball.z - me.z, dt); if (S.t <= 0) me.sergap = null; } else if (g.pass?.to === me && !owner && g.since < 4) {
    if (d < 0.5) shuffle(me, 0, 0, 0, ball.x - me.x, ball.z - me.z, dt); else run(me, x, z, min(input.sprint || g.pass.silang || g.pass.how === 'terobos' || me.eta < 0.4 && d > 1.5 ? TUNE.sprint : TUNE.run * 1.04, d * 2.5 + 1), dt);
  } else if (owner?.team === 1 - team && !restart) bertahan(g, me, input, steer, dt);
  else if (!owner && !restart && !steer && input.sprint) kejar(g, me, dt);
  else if (mine && !steer && me.trap <= 0 && !me.shot && nearFoe(g, me) < 2) { // diam saat ditempel: badan membelakangi lawan, melindungi bola
    const foe = g.players.filter((q) => q.team !== team && !fallen(q)).sort((a, b) => apart(a, me) - apart(b, me))[0];
    shuffle(me, 0, 0, 0, me.x - foe.x, me.z - foe.z, dt);
  } else run(me, input.x, input.z, steer ? speed * (me.trap > 0 ? 0.6 : 1) * (input.sprint ? 1 : input.kadar ?? 1) : 0, dt); // kadar: mouse, melambat di dekat penunjuk
  if (input.tackle) tackle(g, me, random);
  if (input.punch) punch(g, me);
  if (input.fly) flyKick(g, me, random);
  if (input.slam) slam(g, me);
}

// Gerak khas mode legenda. Tenaga ekstra: lari cepat ditekan dua kali, ledakan pendek yang juga menang saat berebut bola. Sergap: gerak tipu saat bertahan = terjangan ke samping. Angkat: bola dicungkil ke udara untuk dihajar sendiri.
export const EKSTRA = { lama: 1.3, isi: 9 }, SERGAP = 0.24;
function jalanan(g, me, input, steer, mine, holder) {
  if (g.owner && g.owner !== me) g.voli = null;
  if (me.move || me.shot || fallen(me)) { me.sergap = null; return; }
  if (input.ekstra && g.simpan >= 1 && steer && !g.restart) { g.simpan = 0; me.ekstra = me.letus = EKSTRA.lama; me.tired = false; me.energy = max(me.energy, 0.35); g.events.push({ type: 'ekstra', by: me }); }
  if (input.gocek && !holder && !me.sergap && me.energy > 0.14 && !me.tired) {
    const d = apart(me, g.ball) || 1, [x, z] = steer ? [input.x / hypot(input.x, input.z), input.z / hypot(input.x, input.z)] : [(g.ball.x - me.x) / d, (g.ball.z - me.z) / d];
    me.sergap = { x, z, t: SERGAP }; habis(me, 0.12); act(me, 'sodok'); g.events.push({ type: 'sergap', by: me });
  }
  if (input.angkat && mine && !g.restart && !me.hold && me.trap <= 0) {
    act(me, 'kuraR'); launch(g, me, me.vx + me.dx * 1.1, 6.2, me.vz + me.dz * 1.1, 0, 0.02);
    g.voli = me; g.att = me.team; me.cooldown = 0.4; g.pass = { to: me, by: me, how: 'lob', x: g.ball.x + g.ball.vx * 1.1, z: g.ball.z + g.ball.vz * 1.1 }; g.events.push({ type: 'angkat', by: me });
  }
}
// Teman yang paling siap menerima memanggil bola selagi Anda membawanya.
function memanggil(g, dt, random) {
  const me = g.players[g.me]; if (g.panggil && ((g.panggil.t -= dt) <= 0 || g.owner !== me)) g.panggil = null;
  if (g.owner !== me || g.restart || (g.panggilT -= dt) > 0) return;
  g.panggilT = 2.6 + 2 * random(); const plan = bestPass(g, me, { cone: -1 }); if (!plan?.q || plan.ok < 0.5) return;
  const q = plan.q, kata = silang(g, me) ? 'Umpan silang!' : goalDist(0, q) < 24 ? 'Depan gawang!' : nearFoe(g, q) > 7 ? 'Kosong, Mas!' : 'Sini, sini!';
  g.panggil = { by: q, t: 2.2 }; if (!q.move && hypot(q.vx, q.vz) < 4) act(q, 'minta'); g.events.push({ type: 'panggil', by: q, kata });
}

// Tombol lari cepat tanpa arah: mengejar bola sendiri. Pembawa bola dipotong di titik temu, bukan dibuntuti dari belakang.
function kejar(g, me, dt) {
  const { owner, ball } = g; let x = me.ex, z = me.ez;
  if (owner) for (let t = 0; t <= 2.4; t += 0.15) { x = clamp(ball.x + owner.vx * t, 0.5 - HALF_X, HALF_X - 0.5); z = clamp(ball.z + owner.vz * t, 0.5 - HALF_Z, HALF_Z - 0.5); if (hypot(x - me.x, z - me.z) < 0.4 + 7.4 * t) break; }
  run(me, x - me.x, z - me.z, owner?.hold ? TUNE.run : TUNE.sprint, dt);
}

// Mesin bertahan pemain Anda. Tahan operan: menempel, selalu di antara pembawa bola dan gawang. Tahan lambung: menghadang dengan badan rendah. Selain itu lari biasa.
function bertahan(g, me, input, steer, dt) {
  const { owner } = g, tahan = input.hold?.type, s = attackDir(me.team), gx = -s * HALF_X - owner.x, d = hypot(gx, owner.z) || 1, hadang = input.sprint ? 6.4 : 4.2; // menghadang sambil lari cepat: tetap menghadap bola
  if (input.sprint && !steer && tahan !== 'pass' && tahan !== 'lob') return kejar(g, me, dt);
  if (tahan === 'pass') {
    const x = owner.x + owner.vx * 0.3 + gx / d * 1.45 - me.x, z = owner.z + owner.vz * 0.3 - owner.z / d * 1.45 - me.z, jauh = hypot(x, z);
    if (jauh < 2 && hypot(owner.vx, owner.vz) < 4 && !input.sprint) return shuffle(me, x, z, min(4.4, jauh * 3.5), owner.x - me.x, owner.z - me.z, dt);
    return run(me, x, z, jauh > 1.5 || input.sprint ? TUNE.sprint : max(hypot(owner.vx, owner.vz) * 1.03, jauh * 2.5), dt);
  }
  if (tahan === 'lob') me.siaga = true; // badan rendah, tangan terbuka
  if (tahan === 'lob') return shuffle(me, steer ? input.x : owner.x - me.x - s * 1.8 - 0.1 * owner.x / HALF_X, steer ? input.z : owner.z - me.z, steer ? hadang : clamp(apart(me, owner) * 2 - 3, 0, hadang), owner.x - me.x, owner.z - me.z, dt);
  run(me, input.x, input.z, steer ? (input.sprint ? TUNE.sprint : TUNE.run * (input.kadar ?? 1)) : 0, dt);
}

// Mode legenda: mengangkat tangan meminta bola.
function minta(g, me) { if (g.minta <= 0) { act(me, 'minta'); g.events.push({ type: 'minta', by: me }); } g.minta = 2.5; if (g.owner) g.owner.think = min(g.owner.think, 0.15); }

// ---- otak tim, 10 kali per detik ----
// Untuk tiap pemain: berapa detik lagi ia sampai ke bola (eta) dan di mana (ex, ez).
const path = Array.from({ length: 36 }, () => ({ x: 0, y: 0, z: 0 })), ghost = {};
function brain(g) {
  const { owner, ball, players } = g;
  if (!owner) {
    Object.assign(ghost, ball);
    for (const s of path) { s.x = ghost.x; s.y = ghost.y; s.z = ghost.z; fly(ghost, 0.05); fly(ghost, 0.05); dinding(ghost, g.pagar); }
  }
  for (const p of players) {
    const late = (p.move && p.move !== 'gocek' ? p.moveEnd - p.moveT : 0) + (p.team === g.att ? 0 : (1 - 0.3 * p.s.reaksi) * max(0, (g.pass?.how === 'lob' ? TUNE.readLob : TUNE.read) + (p.cpu ? TUNE.readYou : 0) - g.since)), v = 6.2; // lawan pengoper terlambat membaca arah bola
    if (owner) {
      const s = attackDir(p.team);
      p.ex = ball.x + owner.vx * 0.4; p.ez = ball.z + owner.vz * 0.4;
      p.eta = hypot(p.ex - p.x, p.ez - p.z) / v + late + ((p.x - ball.x) * s > 1 ? 0.45 : 0); // yang sudah dilewati bola kurang berguna
      continue;
    }
    let i = 0, d = 0;
    for (; i < path.length; i++) {
      const s = path[i];
      d = hypot(s.x - p.x, s.z - p.z) - 0.6;
      if (s.y < 1.3 && d <= v * (i * 0.1 - late) + 0.15) break;
    }
    // Umpan terobosan disongsong ke depan, bukan dijemput mundur, selama tidak ada lawan yang lebih dulu sampai.
    if (p === g.pass?.to && g.pass.how === 'terobos') {
      const s = attackDir(p.team), rival = min(...players.filter((q) => q.team !== p.team && !fallen(q)).map((q) => q.eta));
      while (i + 1 < path.length && s * path[i].x < s * g.pass.x - 1 && (i + 1) * 0.1 < rival - 0.25) i++;
    }
    // Umpan silang disambut di udara: titik temu diambil saat bola turun setinggi kening, bukan menunggu jatuh ke tanah.
    if (g.pass?.silang && g.pass.how && p.team === g.pass.by.team && !p.keeper && hypot(p.x - g.pass.x, p.z - g.pass.z) < 14) { let j = 1; while (j < path.length - 1 && (path[j].y > 2.05 || path[j].y > path[j - 1].y)) j++; if (hypot(path[j].x - p.x, path[j].z - p.z) - 0.6 < TUNE.sprint * (j * 0.1 + 0.25)) { i = j; d = hypot(path[j].x - p.x, path[j].z - p.z) - 0.6; } }
    const s = path[min(i, path.length - 1)];
    const bx = g.pagar ? OUT_X - 0.9 : HALF_X - 0.4, bz = g.pagar ? OUT_Z - 0.9 : HALF_Z - 0.2; p.ex = clamp(s.x, -bx, bx); p.ez = clamp(s.z, -bz, bz);
    p.eta = i < path.length ? i * 0.1 + max(0, d) * 0.02 : 3.5 + d / v + late;
  }
  for (const team of [0, 1]) {
    g.line[team] = lastLine(g, team); // penyerang menunggu di garis ini, bukan di belakangnya
    // Satu orang mengejar bola, satu menutup di belakangnya; sisanya menjaga bentuk.
    let a = null, b = null; const me = players[g.kendali[team]?.me];
    if (!g.restart && owner?.team !== team && !owner?.hold) for (const p of players) {
      if (p.team !== team || p.keeper || p === me || fallen(p) || g.flags.includes(p)) continue; // yang offside tidak mengejar bola
      const eta = p.eta - (p === g.chaser[team] ? 0.35 : 0) - (p === g.pass?.to ? 0.6 : 0);
      if (!a || eta < a.eta) { b = a; a = { p, eta }; } else if (!b || eta < b.eta) b = { p, eta };
    }
    if (a && me && (owner ? me.eta < a.eta + 0.1 && apart(me, ball) < 4 : me.eta < a.eta + 0.35) && !fallen(me) && g.loose < 2.5) { b = a; a = null; } // Anda sendiri yang paling dekat
    g.chaser[team] = a?.p || null;
    g.cover[team] = owner && b && b.eta < 5 ? b.p : null;
  }
  for (const K of g.kendali) if (K) pindah(g, K);
}
// Pindah kendali otomatis: hanya kalau ada yang jelas lebih dekat ke bola, dan tidak terlalu sering.
function pindah(g, { team, me: i, meT }) {
  const { owner, players } = g, me = players[i];
  if (g.adu || g.restart || me.shot || (me.move && !fallen(me)) || brawling(g, team) || meT < 1.5 || (owner && (owner.team === team || owner.hold)) || (!owner && g.pass?.to.team === team)) return;
  let best = me;
  for (const p of players) if (p.team === team && !p.keeper && p.eta < best.eta) best = p;
  if (best.eta < me.eta - 1) setMe(g, best);
}

// ---- pemain komputer tanpa bola ----
// Tempat dalam formasi: blok bergeser dan merapat mengikuti bola, melebar saat menyerang.
function slot(g, p) {
  const s = attackDir(p.team), a = g.tilt[p.team], u = s * g.focus.x, w = s * g.focus.z;
  const S = SERANG[g.taktik[p.team].serang], T = TAHAN[g.taktik[p.team].tahan], back = lerp(clamp(-24 + 0.55 * u + T.garis, -46, 2), clamp(-13 + 0.6 * u + S.dorong, -37, 9), a);
  return [clamp(back + lerp(29 * T.rapat, 41, a) * p.depth, -47, 46), clamp(lerp(0.48, 0.2, a) * w + lerp(18 * T.rapat, 28.5 * S.lebar, a) * p.side, -31, 31)];
}

const urgent = (d, back) => (d > (back ? 10 : 18) ? TUNE.sprint : d > (back ? 5 : 7.5) ? TUNE.run : d > 2.6 ? JOG : WALK);

// Mesin menyerang: menusuk ke belakang garis, tumpang tindih di sayap, dan menawarkan sudut operan.
function planSerang(g, p, u, w, random) {
  const s = attackDir(p.team), { owner, ball, restart } = g, near = apart(p, ball), wide = p.role === 'BK', cepat = g.balik > 0 ? 1.7 : 1; // cepat: serangan balik sesaat sesudah merebut bola
  const runs = (p.role === 'PY' ? 0.32 : p.role === 'SY' ? 0.28 : p.role === 'GL' ? 0.08 * cepat : 0) * SERANG[g.taktik[p.team].serang].lari * cepat * (1 + 0.5 * p.s.posisi);
  const kotak = isiKotak(g, p); if (kotak) return [min(kotak[0], g.line[p.team] - 0.4), kotak[1]];
  u = min(u, g.line[p.team] - 0.6);
  if (owner && !owner.hold && !restart && near < 38 && p.energy > 0.35) {
    const overlap = wide && s * ball.x > -5 && w * s * ball.z > 0 && u < s * ball.x + 3 && near < 24;
    if (random() < (overlap ? 0.12 : near > 8 && s * p.x > g.line[p.team] - 14 ? runs * (p.cpu ? TUNE.aiRuns : TUNE.mateRuns) : 0)) {
      Object.assign(p, { runT: 1.6 + random() * 1.2, runZ: p.role === 'SY' ? -sign(w) * random() * 9 : p.role === 'BK' ? sign(w) * 5 : (random() * 2 - 1) * 9 });
    }
  }
  // Menawarkan sudut operan: pilih titik di sekitar tempatnya yang jalurnya terbuka dan jauh dari lawan.
  if (p.role !== 'BT' && near < 36) {
    if (owner && near < 30 && p.role === 'GL') { u = lerp(u, s * ball.x, 0.22); w = lerp(w, s * ball.z, 0.22); }
    let best = -9, bu = u, bw = w;
    for (const [du, dw] of [[0, 0], [5, 0], [-5, 0], [0, 5.5], [0, -5.5], [4, 4], [-4, -4]]) {
      const q = { x: s * (u + du), z: s * clamp(w + dw, -31.5, 31.5), vx: 0, vz: 0 }, score = chance(g, p.team, q, aim(g, q, ''), '') + 0.05 * min(nearFoe(g, { ...q, team: p.team }), 7) - 0.03 * hypot(du, dw) - 0.02 * hypot(q.x - p.tx, q.z - p.tz) + (du > 0 ? 0.03 : 0);
      if (score > best) { best = score; bu = s * q.x; bw = s * q.z; }
    }
    u = bu; w = bw;
  }
  return [u, w];
}

// Mesin bertahan: menjaga daerah, menempel lawan terdekat di wilayahnya dari sisi gawang; makin dekat gawang makin rapat.
function planTahan(g, p, u, w) {
  const s = attackDir(p.team), { owner } = g;
  let near = p.role === 'PY' ? 0 : p.role === 'BT' ? 11 : 9;
  p.mark = null;
  for (const q of g.players) {
    if (q.team === p.team || q.keeper || q === owner) continue;
    const d = hypot(s * q.x - u, s * q.z - w);
    if (d < near && !g.players.some((m) => m.team === p.team && m !== p && m.mark === q)) { near = d; p.mark = q; }
  }
  if (p.mark) {
    const q = p.mark, home = HALF_X + s * q.x, tight = clamp((p.cpu ? TUNE.aiMark : TUNE.mateMark) * TAHAN[g.taktik[p.team].tahan].tekan ** 0.5 * (1 + 0.3 * p.s.jaga), 0, 0.9) * clamp((62 - home) / 40, 0.3, 1), d = hypot(home, q.z) || 1;
    u = lerp(u, s * q.x - home / d * 1.7, tight); w = lerp(w, s * (q.z - q.z / d * 1.7), tight);
  }
  return [u, w];
}

function plan(g, p, random) {
  const s = attackDir(p.team), { owner, ball, restart } = g, attacking = g.att === p.team;
  let [u, w] = slot(g, p), pace = 0;
  if (restart?.type === 'kickoff') { u = clamp(s * p.x, -52, -1); w = s * p.z; } else if (g.corner) {
    const own = g.corner.team === p.team, [far, side] = p.pojok;
    u = (own ? 1 : -1) * (HALF_X - far); w = side * g.corner.side * s;
  } else if (p.runT > 0) {
    // Lari ke ruang di belakang garis lawan: menyongsong umpan terobosan.
    u = min(g.line[p.team] + (g.pass?.to === p || (!owner && g.pass) ? 9 : 0.1), 47); w = clamp(s * p.z + p.runZ, -29, 29); pace = TUNE.sprint; // menunggu di garis sampai bola ditendang
  } else [u, w] = attacking ? planSerang(g, p, u, w, random) : planTahan(g, p, u, w);
  if (g.cover[p.team] === p && owner) {
    // Pelapis: di antara pembawa bola dan gawang, sedikit ke tengah.
    const hx = s * ball.x + HALF_X, d = hypot(hx, ball.z) || 1, T = TAHAN[g.taktik[p.team].tahan].tekan * (g.balik > 0 ? 1.4 : 1), k = min((g.chaser[p.team] ? 6 : 4.5) / T ** 0.6, d * 0.5); // Anda sendiri yang menekan: pelapis lebih rapat
    u = s * ball.x - hx / d * k; w = s * (ball.z - ball.z / d * k * 1.3);
    pace = TUNE.run * 1.02;
  }
  let x = s * u, z = s * w;
  if (g.wall.includes(p)) { // berjajar 9,15 m di depan bola, di jalur ke gawang
    const gx = -s * HALF_X - restart.x, d = hypot(gx, restart.z), ux = gx / d, uz = -restart.z / d, k = (g.wall.indexOf(p) - (g.wall.length - 1) / 2) * 0.62;
    p.tx = restart.x + ux * CIRCLE - uz * k; p.tz = restart.z + uz * CIRCLE + ux * k; p.pace = TUNE.run; return;
  }
  if (restart?.type === 'penalty') x = clamp(x, BOX_X + 1.2 - HALF_X, HALF_X - BOX_X - 1.2); // semua menunggu di luar kotak
  // Memberi jarak pada bola mati atau kiper yang sedang memegang bola.
  const spot = restart && restart.type !== 'kickoff' ? restart : owner?.hold ? owner : null;
  if (spot && (spot.team !== p.team || restart?.type === 'penalty')) {
    const room = restart?.type === 'throw' ? 4 : 9.5, d = hypot(x - spot.x, z - spot.z) || 1;
    if (d < room) { x = spot.x + (x - spot.x) / d * room; z = spot.z + (z - spot.z) / d * room; }
    if (restart?.type === 'goalkick' && abs(z) < BOX_Z + 1) x = sign(spot.x) * min(sign(spot.x) * x, HALF_X - BOX_X - 1.5);
  }
  p.tx = clamp(x, 1.2 - HALF_X, HALF_X - 1.2); p.tz = clamp(z, 1 - HALF_Z, HALF_Z - 1);
  const d = hypot(p.tx - p.x, p.tz - p.z);
  p.pace = pace || (restart ? min(urgent(d, true), TUNE.run) : urgent(d, !attacking && (p.tx - p.x) * s < 0));
}

// Mengejar bola lepas, atau menekan pembawa bola: menjaga jarak di sisi gawang, lalu menyambar.
export function chase(g, p, dt, random) {
  const { owner, ball } = g;
  if (!owner) {
    const x = p.ex - p.x, z = p.ez - p.z, d = hypot(x, z);
    if (d < 0.5) return shuffle(p, 0, 0, 0, ball.x - p.x, ball.z - p.z, dt);
    return run(p, x, z, min(g.pass?.to === p && !g.pass.silang && d < 3 ? TUNE.run : TUNE.sprint, d * 2.5 + 1), dt);
  }
  if (p.cpu && g.ki[1] >= 1 && g.jurus[1] === 'badai' && goalDist(0, owner) < 26 && !owner.hold && apart(p, owner) < 9 && random() < 0.3 * dt && mulaiPamungkas(g, p)) return;
  const gx = -attackDir(p.team) * HALF_X - owner.x, d = hypot(gx, owner.z) || 1, gap = apart(p, owner), fast = hypot(owner.vx, owner.vz);
  p.bite -= dt;
  if (gap < 3 && p.bite < -0.5 && random() < TUNE.aiBite * TAHAN[g.taktik[p.team].tahan].tekan * (1 + 0.5 * p.s.galak) * dt) p.bite = 0.8;
  if (p.bite > 0) return run(p, ball.x + owner.vx * 0.15 - p.x, ball.z + owner.vz * 0.15 - p.z, gap > 2 ? TUNE.sprint : TUNE.run, dt);
  const room = gap > 6 ? 0.8 : 1.7, x = owner.x + owner.vx * 0.35 + gx / d * room - p.x, z = owner.z + owner.vz * 0.35 - owner.z / d * room - p.z, far = hypot(x, z);
  if (gap < 3.2 && fast < 3.4) shuffle(p, x, z, min(3.6, far * 3), owner.x - p.x, owner.z - p.z, dt);
  else run(p, x, z, far > 2.2 ? TUNE.sprint : max(fast * 1.03, far * 2.5), dt);
}

function roam(g, p, dt, random) {
  const { owner, ball } = g;
  p.runT -= dt;
  if (g.owner === p) return carry(g, p, dt, random);
  if (!g.restart && owner && owner.team !== p.team && !owner.hold && !owner.keeper) {
    const gap = apart(p, owner), soft = owner.move === 'down' || owner.safe > 0;
    if (!soft && gap > 1.2 && gap < 2.8 && random() < (p.cpu ? TUNE.aiTackle : TUNE.mateTackle) * (1 + 0.6 * p.s.galak) * dt) tackle(g, p, random);
  }
  // Pukulan hanya dari lawan, dan hanya di sekitar bola. Tarkam.
  if (p.cpu && !g.restart && !p.wait && apart(p, ball) < 4 && random() < TUNE.aiPunch * (p.angry ? TUNE.aiRevenge : 1) * (1 + 0.8 * p.s.galak) * dt) {
    const foe = nearestFoe(g, p, 1.5, 0);
    if (foe && !foe.keeper && !foe.safe) { if (random() < TUNE.aiSlam) slam(g, p); else punch(g, p); }
  }
  if (p.move) return;
  const q = p.balas;
  if (q && (p.balasT <= 0 || q.keeper || apart(p, q) > 15)) p.balas = null; else if (q && !g.restart && g.chaser[p.team] !== p && !g.flags.includes(p)) {
    const d = apart(p, q);
    if (fallen(q)) { if (d < 1.8 && random() < 0.8 * dt) flyKick(g, p, random); } else if (!p.wait) {
      if (d < 1.4) { p.balasT -= 2; const r = random(); return r < TUNE.aiSlam ? slam(g, p) : r < 0.55 ? flyKick(g, p, random) : punch(g, p); }
      if (d > 2.4 && d < 4 && random() < 0.7 * dt) return random() < 0.4 ? tendangLari(g, p, random) : flyKick(g, p, random);
      return run(p, q.x - p.x, q.z - p.z, TUNE.run * 1.1, dt);
    }
  }
  if (g.chaser[p.team] === p || (g.kendali[p.team]?.press && owner && g.cover[p.team] === p)) return chase(g, p, dt, random);
  if ((p.think -= dt) <= 0) { p.think = 0.25 + random() * 0.25; plan(g, p, random); }
  go(g, p, dt);
}

// ---- pembawa bola komputer ----
const HEADINGS = [0, 0.45, -0.45, 0.95, -0.95, 1.55, -1.55, 2.4, -2.4];
function decide(g, p, random) {
  const s = attackDir(p.team), here = worth(p.team, p.x, p.z), risk = worth(1 - p.team, p.x, p.z), near = nearFoe(g, p);
  // Menggiring ke arah yang paling lapang dan paling menguntungkan.
  let best = -9;
  const toGoal = atan2(-p.z * 0.7, s * HALF_X - p.x);
  for (const turn of HEADINGS) {
    const ux = cos(toGoal + turn), uz = sin(toGoal + turn), x = p.x + ux * 7, z = p.z + uz * 7;
    if (abs(x) > HALF_X - 1 || abs(z) > HALF_Z - 1) continue;
    let clear = 5;
    for (const f of g.players) {
      if (f.team === p.team || fallen(f)) continue;
      const rx = f.x - p.x, rz = f.z - p.z, along = clamp(rx * ux + rz * uz, 0, 7);
      clear = min(clear, hypot(rx - ux * along, rz - uz * along) + along * 0.22);
    }
    const ok = clamp((clear - 0.4) / 3.6, 0.04, 0.95), score = ok * worth(p.team, x, z) - (1 - ok) * risk * 0.8 - 0.07 * here * (1 - ux * p.dx - uz * p.dz);
    if (score > best) { best = score; p.tx = x; p.tz = z; p.pace = clear > 3.2 && p.energy > 0.3 ? TUNE.sprint : TUNE.run; }
  }
  best += TUNE.aiPatient * SERANG[g.taktik[p.team].serang].sabar * here * max(0, 1 - p.held / 2.5); // jangan langsung dioper terus: bola dibawa dulu sebentar
  if (p.cpu && g.ki[1] >= 1 && !PAMUNGKAS[g.jurus[1]].bertahan && goalDist(1, p) < 32 && random() < TUNE.aiPamungkas && mulaiPamungkas(g, p)) return;
  if (p.cpu && g.ki[1] >= KEDUA && g.ki[1] < 1 && goalDist(1, p) < 28 && random() < TUNE.aiPamungkas * 0.16 && mulaiPamungkas(g, p, g.jurus2[1])) return; // komputer lebih suka menabung untuk jurus utamanya
  // Menembak: peluang turun dengan jarak, sudut sempit, dan badan yang menghalangi.
  const d = goalDist(p.team, p), open = abs(HALF_X - s * p.x) / (d || 1);
  if (d < 27 && open > 0.35) {
    const keeper = g.players[p.team ? 0 : 11], side = (keeper.z > p.z * 0.1 ? -1 : 1) * (random() < 0.75 ? 1 : -1), gx = s * HALF_X - p.x, gz = side * 2.6 - p.z, len = hypot(gx, gz);
    let block = 1;
    for (const f of g.players) {
      const along = (f.x - p.x) * gx / len + (f.z - p.z) * gz / len;
      if (f.team !== p.team && !f.keeper && along > 0.3 && along < len && hypot(p.x + gx / len * along - f.x, p.z + gz / len * along - f.z) < 0.7) block *= 0.5;
    }
    if (TUNE.aiEager * exp(-d / 12) * open * block > best) {
      const luck = random(), gaya = d > 15 && luck < 0.4 ? 'curl' : d < 17 && luck > 0.65 ? 'drive' : '';
      return tembak(g, p, 0, 0, gaya);
    }
  }
  if (p.team === 0 && g.minta > 0 && !offside(g, g.players[g.me])) { // mode legenda: Anda meminta bola
    const q = g.players[g.me], gap = apart(p, q), plan = ['', 'lob'].map((how) => ({ q, how, gap, ok: chance(g, 0, q, aim(g, q, how), how) })).sort((a, b) => b.ok - a.ok)[0];
    if (gap > 3 && gap < 45 && plan.ok > 0.3) { g.minta = 0; return passTo(g, p, plan); }
  }
  if (disayap(p) && p.held > 0.35 && random() < 0.3 * (1 + 0.8 * p.s.silang)) { const c = (disayap(p, 15) && random() < 0.35 && silang(g, p, 0, 0, 0, true)) || silang(g, p); if (c && c.ok > 0.34) return passTo(g, p, c); }
  else if (disayap(p, 42) && p.held > 0.5 && random() < 0.05 * (1 + p.s.silang)) { const c = silang(g, p, 0, s, 0); if (c && c.ok > 0.5) return passTo(g, p, c); }
  let pass = bestPass(g, p);
  if (random() < TUNE.aiThrough * (1 + 0.7 * p.s.visi)) { const gap = bestThrough(g, p); if (gap && gap.ok > 0.68 && (!pass || gap.score > pass.score)) pass = gap; }
  if (pass && pass.score + random() * 0.02 > best) return passTo(g, p, pass);
  // Terjepit di sayap sendiri: disapu keluar lapangan.
  if (near < 2.4 && s * p.x < 12 && abs(p.z) > 11 && !g.pagar && (!pass || pass.ok < 0.75) && random() < 0.6) return windUp(p, { jauh: true, z: sign(p.z) * 3.2 }, 'umpan');
  // Terjepit di dekat gawang sendiri tanpa teman bebas: buang jauh ke depan.
  if (near < 2 && goalDist(1 - p.team, p) < 28 && (!pass || pass.ok < 0.5)) windUp(p, { jauh: true, z: sign(p.z) * 0.6 }, 'umpan');
}

function carry(g, p, dt, random) {
  if (g.restart) return;
  if (!p.shot && (p.think -= dt) <= 0) { p.think = TUNE.aiThink * (0.8 + 0.4 * random()); decide(g, p, random); }
  // Penjaga tepat di depan: menipu ke sisi yang lebih kosong, sesering selera dan kemampuannya.
  const jaga = !p.shot && !p.wait && nearestFoe(g, p, 2.8, 0.45);
  if (jaga && apart(p, jaga) > 1.1 && !jaga.move && random() < TUNE.aiTipu * (1 + 1.2 * p.s.giring) * dt) {
    const kiri = abs(p.z) > HALF_Z - 5 ? -sign(p.z) * attackDir(p.team) : 0, w = atan2(p.dz, p.dx) + (kiri * 0.6 || 0);
    if (gocek(g, p, kiri ? cos(w) : 0, kiri ? sin(w) : 0, p.pace > TUNE.run, random)) { const a = p.gocek.w + p.gocek.sisi * GOCEK[p.gocek.jenis].belok; p.tx = clamp(p.x + 7 * cos(a), 1 - HALF_X, HALF_X - 1); p.tz = clamp(p.z + 7 * sin(a), 1 - HALF_Z, HALF_Z - 1); p.think = 0.9; return; }
  }
  const to = tuju(p); // badan menghadap sasaran selama ancang-ancang
  run(p, (to ? to.x : p.tx) - p.x, (to ? to.z : p.tz) - p.z, (to ? TUNE.run * 0.7 : p.pace || TUNE.run) * (TUNE.dribble + 0.04 * p.s.giring) * (p.trap > 0 ? 0.6 : 1), dt);
}

// ---- kiper ----
function distribute(g, k, random) {
  const near = bestPass(g, k, { least: 9, most: 32 });
  if (near && near.ok > 0.66 && random() < 0.75) return passTo(g, k, k.hold && near.gap < 26 ? { ...near, how: 'throw' } : near);
  // Tendangan jauh ke salah satu orang depan.
  const front = g.players.filter((q) => q.team === k.team && q.depth > 0.5 && !grounded(q));
  if (front.length) passTo(g, k, { q: front[Math.floor(random() * front.length) % front.length], how: 'lob', gap: 50 });
}

// Di mana dan kapan bola melewati bidang tempat kiper berdiri, dengan fisika bola yang sama: lengkungan, putaran, dan pantulannya ikut terbaca.
const bayang = {};
function ramal(g, k) {
  const { ball } = g, s = attackDir(k.team);
  if (ball.vx * -s < 5) return null;
  Object.assign(bayang, ball, { goyang: 0 }); // bola goyang tidak bisa dibaca kiper
  for (let t = 0; t < 1.7; t += 0.025) {
    if (s * (bayang.x - k.x) < 0.3) { const u = clamp((-s * HALF_X - bayang.x) / (bayang.vx || 1), 0, 0.6); return { t, z: bayang.z + (g.pamungkas?.salah || 0), y: bayang.y, masuk: abs(bayang.z + bayang.vz * u) < GOAL_HALF + 0.5 }; }
    fly(bayang, 0.025);
  }
  return null;
}

// Menjatuhkan diri. gaya: 'jatuh' roboh di tempat, 'dive' meluncur rendah, 'terbang' melayang ke sudut atas. miss: jarak bola dari badan; pinggul berpindah sejauh yang perlu, tangan menjangkau sisanya.
const RAIH = 1.35, UDARA = 0.4;
function jatuh(k, side, gaya, miss) {
  Object.assign(k, { dive: 1, diveT: 0, diveSide: side, gaya, lompat: clamp(miss - 0.95, 0.15, 1.95 + 0.25 * k.s.DIV), vx: 0, spin: 0, shot: null, diam: 0 });
  act(k, gaya + (side * attackDir(k.team) > 0 ? 'R' : 'L'));
}
// Selama menjatuhkan diri, berbaring, lalu bangkit. Yang mendekap bola berguling ke lutut dulu; yang tidak, melompat bangun.
export function guling(g, k, dt) {
  const t = k.diveT += dt, s = attackDir(k.team);
  k.dive = max(0, k.dive - dt); k.vx = 0; k.spin = 0;
  const w = atan2(k.dz, k.dx) + wrap((s > 0 ? 0 : PI) - atan2(k.dz, k.dx)) * (1 - exp(-14 * dt)); k.dx = cos(w); k.dz = sin(w);
  k.vz = k.gaya === 'bangun' ? 0 : k.diveSide * k.lompat / 0.47 * (t < 0.05 ? 0.4 : t < UDARA ? 1 : exp(-9 * (t - UDARA)));
  advance(k, dt);
  if (k.dive > 0) return;
  if (k.gaya === 'bangun') { k.gaya = ''; if (g.owner === k) k.held = 0; return; }
  const bola = g.owner === k; Object.assign(k, { gaya: 'bangun', diveT: 0, dive: bola ? 1.05 : 0.7 });
  act(k, (bola ? 'bangunbola' : 'bangun') + (k.diveSide * s > 0 ? 'R' : 'L'));
}

const SAMBUT = { lompat: 0.32, catch: 0.17, pungut: 0.28 }; // detik sejak gerakan mulai sampai tangan di bola
// Memegang bola dengan tenang: kiper memantulkan bola atau menyuruh temannya maju, pemain yang berdiri menahan bola menenangkan tempo atau menunjuk ruang kosong. Hanya gerak tangan.
function santai(g, p, dt) {
  const tangan = p.keeper && p.hold; p.tenang = (p.tenang || 0) + dt;
  if (g.restart || p.move || p.shot || p.queue || p.dive > 0 || (tangan ? p.held < 0.35 : p.hold || p.sisa || hypot(p.vx, p.vz) > 0.5 || nearFoe(g, p) < 4)) { p.tenang = min(p.tenang, 0); return; }
  if (p.tenang < (tangan ? 0 : 1.1)) return;
  act(p, (tangan ? ['kpantul', 'ktunjuk'] : ['atur', 'arah'])[(p.actionId + p.num) % 2]); p.tenang = tangan ? -1.7 : -2.6;
}
function runKeeper(g, k, dt, random) {
  const { ball, owner } = g, s = attackDir(k.team), gx = -s * HALF_X, jauh = hypot(ball.x - gx, ball.z), foe = owner && owner.team !== k.team ? owner : null;
  k.siaga = jauh < 34;
  if (k.dive > 0) return guling(g, k, dt);
  if (g.restart?.type === 'penalty' && g.restart.team !== k.team) return shuffle(k, gx + s * 0.4 - k.x, 0.5 * sin(g.restart.t * 2.6) - k.z, min(4, hypot(gx + s * 0.4 - k.x, k.z) * 4 + 0.6), ball.x - k.x, ball.z - k.z, dt); // menari di garis untuk mengganggu penendang
  if (owner === k) {
    if (g.restart) return;
    if (!k.shot && k.held > (k.hold ? 1.9 : 0.3) && !(k.action === 'kpantul' && k.tenang < -0.55)) distribute(g, k, random);
    const to = tuju(k), maju = k.hold && HALF_X - abs(k.x) < 13;
    if (k.hold && !k.shot && maju && k.held > 0.6) return run(k, s, 0, 2.6, dt); // membawa bola ke tepi kotak sambil mencari teman
    return shuffle(k, 0, 0, 0, to ? to.x - k.x : s, to ? to.z - k.z : 0, dt);
  }
  const r = owner ? null : ramal(g, k);
  if (r && r.masuk && (g.since > (TUNE.react + g.kejut) * (1 - 0.6 * k.s.REF) || g.pamungkas)) { // ancang-ancang jurus sudah dibaca, jadi tidak perlu waktu bereaksi
    const miss = r.z - k.z, a = abs(miss), c = r.y > 1.75 ? 'lompat' : r.y < 0.55 ? 'pungut' : 'catch';
    if (a > 0.7 && a < 3.7 && r.t < min(0.47, 0.2 + 0.13 * a) + (g.pamungkas ? 0.1 : 0)) return jatuh(k, sign(miss), a < 1.15 && r.y < 1.2 ? 'jatuh' : r.y > 0.95 ? 'terbang' : 'dive', a);
    if (a < 0.7 && !k.diam && r.t < SAMBUT[c]) { k.diam = c === 'pungut' ? 0.9 : 0.6; act(k, c); }
    return shuffle(k, 0, k.diam ? miss * 0.5 : miss, min(TUNE.keeperSpeed * (1 + 0.12 * k.s.POS), a * 7), ball.x - k.x, ball.z - k.z, dt);
  }
  if (k.diam > 0) return shuffle(k, 0, 0, 0, ball.x - k.x, ball.z - k.z, dt);
  // Penyerang membawa bola sampai di depan kaki kiper: menerkam bolanya.
  if (foe && !foe.shot && inBox(k) && apart(k, ball) < 1.9 && foe.held > 0.25 && random() < 4.5 * dt) { const m = ball.z - k.z; return jatuh(k, sign(m) || 1, 'jatuh', max(0.9, abs(m))); }
  // Bola terobosan yang pasti lebih dulu ia capai: keluar dan ambil.
  if (!owner && !g.restart && inBox({ team: k.team, x: k.ex, z: k.ez }) && k.eta < 2.4) {
    let near = 9;
    for (const q of g.players) if (q.team !== k.team) near = min(near, q.eta);
    if (k.eta < near - 0.12 && (g.pass?.to.team !== k.team || k.eta < 0.6)) return run(k, k.ex - k.x, k.ez - k.z, 6.8, dt);
  }
  tutupSudut(g, k, dt);
}
// Menutup sudut: berdiri di garis antara bola dan tengah gawang; maju kalau penyerang tinggal sendirian, dan berhenti menapak saat ia menendang.
function tutupSudut(g, k, dt) {
  const { ball, owner } = g, s = attackDir(k.team), gx = -s * HALF_X, d = hypot(ball.x - gx, ball.z) || 1, foe = owner && owner.team !== k.team ? owner : null, alone = foe && d < 20 && !g.players.some((q) => q.team === k.team && !q.keeper && !fallen(q) && hypot(q.x - gx, q.z) < d && apart(q, owner) < 6), keluar = g.kendali[k.team]?.maju > 0 && foe;
  const rr = keluar ? min(d - 1, 14) : alone ? clamp(d * 0.46, 1, 7) : clamp(0.6 + d * 0.1, 0.8, 5.5), x = gx + (ball.x - gx) / d * rr - k.x, z = clamp(ball.z / d * rr, keluar ? -12 : -3.1, keluar ? 12 : 3.1) - k.z, off = hypot(x, z);
  if (foe?.shot && !keluar) return shuffle(k, 0, clamp(z, -0.4, 0.4), min(1.6, off * 4), ball.x - k.x, ball.z - k.z, dt);
  if (off > 3.5 || keluar) return run(k, x, z, min(keluar ? 6.8 : TUNE.run, off * 2), dt);
  shuffle(k, x, z, off < 0.15 ? 0 : min(k.siaga ? TUNE.keeperSpeed : 1.5, off * 4), ball.x - k.x, ball.z - k.z, dt);
}

// ---- mode legenda sebagai kiper ----
// Mengembalikan masukan yang diteruskan ke control() (bola di kaki, atau sedang berkelahi), atau null kalau sudah ditangani di sini.
// Panah menggeser badan yang selalu menghadap bola; tombol tendang menjatuhkan diri ke arah panah; menahan tombol oper menutup sudut sendiri. Bola yang datang ke badan ditangkap tanpa tombol.
const PEGANG = 8, KOTAK = 0.6; // detik boleh mendekap bola; jarak yang diperiksa supaya kiper tidak membawa bola keluar kotak
function kiperku(g, K, input, dt, random) {
  const { ball, owner, restart } = g, k = g.players[K.me], s = attackDir(k.team), gx = -s * HALF_X, steer = hypot(input.x, input.z) > 0.1, mine = owner === k, r = owner ? null : ramal(g, k), tekan = input.hold?.type === 'kick';
  g.ancam = r?.masuk ? r : null; k.siaga = hypot(ball.x - gx, ball.z) < 34; let loncat = !!input.gocek && !mine;
  // Terjangan dimulai saat tombol ditekan; melepasnya tidak ikut menendang bola yang baru didekap.
  if (K.lompat > 0) { K.lompat = input.kick ? 0 : tekan ? 0.2 : K.lompat - dt; input = { ...input, kick: false, hold: tekan ? undefined : input.hold }; } else if (!mine && (tekan || input.kick)) { loncat = true; K.lompat = tekan ? 0.2 : 0; input = { ...input, kick: false, hold: undefined }; }
  const type = AKSI.find((n) => input[n]), [ax, az] = input.tuju || [input.x, input.z]; if (type && mine && k.hold) k.antre = { type, power: input[type], x: ax, z: az, bidik: input.bidik }; else if (!mine) k.antre = null;
  if (k.dive > 0) { if (!loncat || mine || k.gaya !== 'bangun' || k.diveT < 0.35) { guling(g, k, dt); return null; } k.dive = 0; k.gaya = ''; } // bola muntah: boleh menerjang lagi sebelum berdiri penuh
  if (k.move || (mine && !k.hold) || (restart && g.players[restart.by] === k)) return { ...input, gocek: mine && input.gocek }; // tendangan gawang diurus runRestart()
  if (mine) {
    const to = tuju(k); K.press = false; K.armed = !k.shot && !(K.lompat > 0);
    if (k.shot) shuffle(k, 0, 0, 0, to ? to.x - k.x : s, to ? to.z - k.z : 0, dt);
    else if (k.antre) { const o = k.antre; k.antre = null; play(g, k, o); } else if (input.gocek) { k.hold = false; k.held = 0; } // diturunkan ke kaki: digiring seperti pemain lain
    else if (k.held > PEGANG) distribute(g, k, random);
    else if (steer && abs(k.x + input.x * KOTAK) < HALF_X - 0.4 && inBox({ team: k.team, x: k.x + input.x * KOTAK, z: k.z + input.z * KOTAK })) run(k, input.x, input.z, input.sprint ? 5 : 3.4, dt);
    else shuffle(k, 0, 0, 0, steer ? input.x : s, steer ? input.z : 0, dt);
    return null;
  }
  K.press = K.armed = false; const bx = ball.x - k.x, bz = ball.z - k.z, kawan = owner?.team === k.team;
  if (kawan && input.pass) minta(g, k);
  const wakil = kawan ? owner : owner && PAMUNGKAS[g.jurus[k.team]].bertahan ? nearestMate(g, { team: k.team, x: ball.x, z: ball.z }) : null; // kiper memberi aba-aba, temannya yang mengeluarkan jurus: pembawa bola, atau yang terdekat untuk jurus bertahan
  if (wakil && ((input.jurus && mulaiPamungkas(g, wakil)) || (kawan && input.jurus2 && mulaiPamungkas(g, wakil, g.jurus2[k.team])))) return null;
  if (loncat) { terjang(k, input, r, ball); return null; }
  if (input.tangkis) { tangkis(g, k); return null; }
  if (input.tackle && !kawan && !restart) k.terkam = 0.7;
  if (k.terkam > 0) { // berlari ke bola lalu menjatuhkan badan di atasnya
    k.terkam -= dt; if (abs(bx) < 0.85 && abs(bz) < 1.7 && ball.y < 1.2) { k.terkam = 0; jatuh(k, sign(bz) || 1, 'jatuh', max(0.9, abs(bz))); } else run(k, bx, bz, TUNE.sprint, dt); return null;
  }
  const miss = r?.masuk ? r.z - k.z : 9, c = !r ? '' : r.y > 1.75 ? 'lompat' : r.y < 0.55 ? 'pungut' : 'catch';
  if (abs(miss) < 0.7 && !k.diam && r.t < SAMBUT[c]) { k.diam = c === 'pungut' ? 0.9 : 0.6; act(k, c); }
  if (restart?.type === 'penalty' && restart.team !== k.team) shuffle(k, gx + s * 0.4 - k.x, steer ? clamp(k.z + input.z, -3, 3) - k.z : 0, steer ? 3 : min(3, abs(gx + s * 0.4 - k.x) * 4), bx, bz, dt); // tetap di garis sampai bola ditendang
  else if (!steer && abs(miss) < 1.1) shuffle(k, 0, miss, min(TUNE.keeperSpeed, abs(miss) * 7), bx, bz, dt);
  else if (input.hold?.type === 'pass' || (!steer && !k.siaga && !input.sprint)) tutupSudut(g, k, dt); // bola jauh: kembali ke tempatnya sendiri
  else if (!steer && g.pass?.to === k && !owner) run(k, k.ex - k.x, k.ez - k.z, TUNE.run, dt);
  else if (!steer && input.sprint && !kawan && !restart) kejar(g, k, dt);
  else if (steer && input.sprint) run(k, input.x, input.z, TUNE.sprint, dt);
  else if (miss < 9 && abs(input.z) > 0.35 && (sign(miss) === sign(input.z) || abs(miss) < 0.3)) shuffle(k, 0, miss, min(TUNE.keeperSpeed, abs(miss) * 7), bx, bz, dt); // bergeser ke sisi yang benar berhenti di jalur bola, tidak kebablasan
  else shuffle(k, input.x, input.z, steer ? TUNE.keeperSpeed * (1 + 0.12 * k.s.POS) * (input.kadar ?? 1) : 0, bx, bz, dt);
  if (input.punch) punch(g, k); if (input.fly) flyKick(g, k, random); if (input.slam) slam(g, k);
  return null;
}
// Arah dari panah; tanpa panah ke sisi datangnya bola. Salah arah berarti gawang terbuka. Panjang dan tingginya mengikuti bola kalau arahnya benar.
function terjang(k, input, r, ball) {
  const m = (r ? r.z : ball.z) - k.z, arah = abs(input.z) > 0.35 ? sign(input.z) : sign(m) || 1, benar = sign(m) === arah, a = benar && (r || abs(ball.x - k.x) < 4) ? clamp(abs(m), 0.8, r ? 3.7 : 2.1) : 2.1, y = r ? r.y : 0.8;
  jatuh(k, arah, a < 1.15 && y < 1.2 ? 'jatuh' : y > 0.95 ? 'terbang' : 'dive', a);
}

// Seberapa jauh tangan kiper dari bola; -1 kalau di luar jangkauan.
export function handGap(k, ball) {
  const x = abs(ball.x - k.x);
  if (k.gaya === 'bangun' && k.dive > 0) return -1;
  if (k.dive > 0) {
    const out = (ball.z - k.z) * k.diveSide, t = k.diveT, atas = k.gaya === 'terbang' && t < 0.62 ? 2.5 : t < 0.5 ? 1.45 : 0.8;
    return x < 0.95 && out > -0.45 && out < 0.5 + (RAIH - 0.5) * clamp(t / 0.28, 0, 1) && ball.y < atas ? max(0, out) : -1;
  }
  const d = hypot(x, ball.z - k.z);
  return d < 1 && ball.y < 2.65 ? d : -1;
}

function save(g, k, gap, random) {
  const { ball } = g, s = attackDir(k.team), v = hypot(ball.vx, ball.vz), shot = v > 11, side = sign(ball.z - k.z) || 1, miss = k.dive > 0 ? k.lompat + 0.5 : gap;
  const hard = 0.5 * clamp((v - 16) / 16, 0, 1) + 0.4 * clamp(miss / 2.6, 0, 1) + (ball.y > 1.9 ? 0.1 : 0);
  if (shot && random() > TUNE.save - hard * TUNE.saveHard * (1 - 0.6 * k.s.REF)) { k.cooldown = 0.8; return; } // lewat di sela tangan
  if (shot) g.events.push({ type: 'save', by: k, on: g.shotBy || g.touch });
  if (!k.dive && !k.diam) { act(k, ball.y > 1.75 ? 'lompat' : ball.y < 0.55 ? 'pungut' : 'catch'); k.diam = 0.5; }
  // Bola yang terlalu kencang untuk ditangkap ditepis ke samping, menjauhi muka gawang.
  const tepis = shot && random() < 0.08 + 0.95 * hard * (1 - 0.5 * k.s.HAN);
  if (tepis && k.dive > 0 && !g.pagar && !g.adu && HALF_X - abs(ball.x) > 0.3 && random() < 0.55) kebelakang(g, k, random); // ujung jari: berbelok ke luar tiang
  else if (tepis) launch(g, k, s * (k.dive ? 1.5 + 4 * random() : 5 + 4 * random()), 2.2 + 2.4 * random(), side * (k.dive ? 7 + 5 * random() : 4 + 5 * random()));
  else gain(g, k);
}

// ---- perebutan bola ----
function contest(g, dt, random) {
  if (g.pamungkas && terbang(g, dt, random)) return;
  if (g.badai?.bola) return;
  const { ball, owner } = g;
  if (owner) {
    if (owner.hold || owner.held < TUNE.shield || (owner.gocek && ball.y > 1.2)) return; // bola di atas kepala tidak terjangkau kaki
    // Bola yang lebih dekat ke kaki lawan daripada ke pembawanya mudah tercungkil; saat sprint bolanya lebih jauh.
    const mine = apart(ball, owner);
    for (const q of g.players) {
      if (q.team === owner.team || q.cooldown > 0 || q.move) continue;
      const d = q.keeper && q.dive > 0 ? (handGap(q, ball) >= 0 ? 0 : 9) : apart(ball, q);
      if (d > TUNE.reach) continue;
      const rate = (q.keeper ? 6 : TUNE.steal) * (d < mine ? 1.6 : 0.5) * (owner.sprint ? 1.4 : 1) * (manusia(g, q) ? TUNE.mySteal : 1) * (q.sergap || q.ekstra > 0 ? 2 : 1) * (q.keeper ? 1 : max(0.3, 1 + 0.6 * q.s.rebut - 0.55 * owner.s.giring) / owner.dribel.tubuh) * (owner.gocek ? (owner.gocek.gagal ? 1.4 : 0.3) : 1);
      if (random() < rate * dt) { g.events.push({ type: 'rebut', by: q, on: owner }); if (!q.keeper) act(q, 'sodok'); else if (!q.dive) jatuh(q, sign(ball.z - q.z) || 1, 'jatuh', 0.8); return rampas(g, q, random); }
    }
    return;
  }
  bersiap(g, dt);
  const v = hypot(ball.vx, ball.vz), fast = v > 13.5, T = 0.28, sx = ball.x + ball.vx * T, sz = ball.z + ball.vz * T, sy = ball.y + ball.vy * T - GRAVITY * T * T / 2; // T: detik dari menolak sampai dahi memukul bola di klip sundulan
  let who = null, near = 9;
  for (const q of g.players) {
    if (q.cooldown > 0 || q.move) continue;
    if (q.keeper && inBox(q)) { const d = handGap(q, ball); if (d >= 0 && d < near) { who = q; near = d; } continue; }
    // Bola lambung sebentar lagi setinggi kepala: melompat lebih dulu supaya keningnya tepat waktu.
    if (sy > 1.45 && sy < 2.12 && ball.vy < 3 && !q.jump && hypot(sx - q.x - q.vx * T, sz - q.z - q.vz * T) < 0.95 && duel(g, q)) { lompatSundul(g, q, random); q.loncat = { x: sx - q.dx * 0.15, z: sz - q.dz * 0.15, sisa: T }; } // sisa jarak ke titik temu ditempuh selagi melompat
    if (g.since > 0.15 && ball.y < 2 && !q.keeper && goalDist(q.team, q) < 13 && (manusia(g, q) ? q.queue?.type === 'kick' : g.pass?.to === q && g.pass.silang)) { const T = bisaTerbang(q, ball); if (T) { begin(q, 'sundul', 'sundulterbang', 1.46); Object.assign(q, { dx: T.x, dz: T.z, sundul: 'terbang', lesat: T.d }); continue; } }
    // Membelakangi gawang dan bolanya setinggi kepala: tendangan salto. Komputer hanya mencobanya kalau pandai voli.
    if (g.since > 0.15 && !q.keeper && goalDist(q.team, q) < 15 && (manusia(g, q) ? q.queue?.type === 'kick' : g.pass?.to === q && q.s.voli > 0.2 && nearFoe(g, q) > 0.9)) { const s = attackDir(q.team), a = atan2(-q.z, s * HALF_X - q.x); if (bisaSalto(q, ball, q.dx * cos(a) + q.dz * sin(a))) { begin(q, 'sundul', 'saltobola', 1.75); Object.assign(q, { dx: -cos(a), dz: -sin(a), sundul: 'salto', lesat: 0, ke: { x: sx, z: sz } }); continue; } }
    const d = apart(ball, q);
    if (ball.y > 2.2 || d > (ball.y > 1.3 ? 0.8 * (1 + 0.15 * q.s.lompat) : fast ? TUNE.cutFast * (1 + 0.3 * q.s.potong) : q.team === g.att ? TUNE.reach : g.pass ? TUNE.cut * (1 + 0.3 * q.s.potong) : 0.75) || (fast && g.touch.team === q.team && g.pass?.to !== q)) continue;
    if (ball.y > 1.3 && d > 0.22 && menghampiri(ball, q, dt) && duel(g, q)) continue; // bola masih mendekat: dahi menunggu sampai benar-benar bertemu
    if (g.voli === q && q.queue && ball.y > 1.15) continue; // menunggu bola turun ke ketinggian voli
    if (ball.y > 1.3 && !duel(g, q) && (ball.y > 1.65 || g.pass?.to !== q)) continue; // tidak ditempel: bola ditunggu turun ke dada
    const first = d - (g.pass?.to === q ? 0.35 : 0) - (ball.y > 1.3 ? 0.25 * q.s.lompat + 0.1 * q.s.kuat : 0) - (q.ekstra > 0 ? 0.5 : 0); // penerima yang dituju sudah siap: menang tipis kalau berebut
    if (first < near) { who = q; near = first; }
  }
  if (!who) return;
  if (who.keeper && inBox(who)) return save(g, who, near, random);
  if (ball.y > 1.3 && duel(g, who) && !(g.pass?.to === who && !who.queue && goalDist(who.team, who) > 15 && nearFoe(g, who) > 1.1)) return head(g, who, random);
  if (fast && g.pass?.to !== who && random() < 0.6) { // membentur badan
    const team = g.att;
    if (g.shotBy && g.shotBy.team !== who.team && !g.pagar && goalDist(1 - who.team, who) < 20 && random() < 0.5) kebelakang(g, who, random, 0.7 + 0.4 * random()); else launch(g, who, -ball.vx * 0.2 + (random() - 0.5) * 6, 1 + random() * 3, ball.vz * 0.3 + (random() - 0.5) * 8);
    g.att = team;
    return;
  }
  if (g.pass && g.pass.to.team !== who.team && ball.y < 1.2 && abs(ball.z) > HALF_Z - 12 && random() < 0.8) return rampas(g, who, random); // memotong operan di pinggir: sering hanya sempat menyodoknya keluar
  receive(g, who, random);
}

// Menyundul hanya kalau berebut di udara, di depan gawang, atau tombol tendang sudah ditekan.
const duel = (g, p) => goalDist(p.team, p) < 15 || p.queue?.type === 'kick' || nearFoe(g, p) < 2.5;

// Sundulan. Jenisnya dipilih sejak melompat supaya badan sudah bergerak sesuai arah bolanya.
const menghampiri = (b, p, dt) => hypot(b.x + b.vx * dt - p.x - p.vx * dt, b.z + b.vz * dt - p.z - p.vz * dt) < hypot(b.x - p.x, b.z - p.z) && b.y + b.vy * dt > 1.3;
const temanSundul = (g, p) => bestPass(g, p, { least: 3.5, most: 17 });
function lompatSundul(g, p, random) {
  const s = attackDir(p.team), { ball } = g, d = goalDist(p.team, p), k = g.players[p.team ? 0 : 11], q = manusia(g, p) && p.queue?.type === 'kick' ? p.queue : null, dariTim = g.pass?.silang && g.pass.by.team === p.team, mau = manusia(g, p) && p.mau;
  p.sundul = pilihSundul({ d, z: p.z, asal: dariTim ? sign(g.pass.by.z) : 0, kiperMaju: HALF_X - abs(k.x), searah: s * ball.vx > 3, arah: mau ? [s * mau[0], mau[1]] : null, teman: !!temanSundul(g, p), bertahan: goalDist(1 - p.team, p) < 30, mahir: p.s.sundul, hadap: (p.dx * (s * HALF_X - p.x) - p.dz * p.z) / (d || 1), tombol: q && { lama: 0.45 - q.t, tenaga: q.power === true ? 0.5 : q.power } }, random);
  const T = p.sundul === 'lirik' ? { x: s * HALF_X, z: dariTim ? -sign(g.pass.by.z) * 3 : 0 } : p.sundul === 'sodor' || p.sundul === 'lanjut' ? temanSundul(g, p)?.q : { x: s * HALF_X, z: 0 }, kanan = T && (T.x - p.x) * p.dz - (T.z - p.z) * p.dx < 0; // kepala menoleh ke sisi bola akan dikirim
  const berdiri = (p.sundul === 'keras' || p.sundul === 'tukik') && ball.y + ball.vy * 0.28 - 0.385 < 1.66 + 0.6 * (p.tinggi - 1.72); // bola sudah setinggi kening: tidak perlu melompat
  act(p, (berdiri ? 'sundulberdiri' : SUNDUL[p.sundul].klip) + (kanan ? 'R' : 'L')); p.jump = 0.6;
}
function head(g, p, random) {
  if (flagged(g, p)) return;
  if (!(p.jump > 0) && p.move !== 'sundul') lompatSundul(g, p, random);
  const s = attackDir(p.team), { ball } = g, bola = { ...ball }, k = g.players[p.team ? 0 : 11], dariTim = g.pass?.silang && g.pass.by.team === p.team, asal = dariTim ? sign(g.pass.by.z) : 0;
  const lari = max(0, p.vx * s), laju = hypot(ball.vx, ball.vz), badan = (q) => 0.5 * q.s.kuat + 0.4 * q.s.lompat + 0.06 * hypot(q.vx, q.vz), pas = clamp(1.15 - 0.55 * apart(ball, p) - 1.1 * abs(ball.y - 1.82) + 0.25 * p.s.sundul, 0, 1); let sulit = clamp(1.6 - nearFoe(g, p), 0, 1) * (1 - 0.4 * p.s.kuat);
  // Duel udara: badan yang lebih kuat, lebih tinggi lompatannya, dan datang dengan lari menggeser lawannya dan menyundul lebih bersih.
  for (const q of g.players) if (q.team !== p.team && !q.keeper && !q.move && apart(q, p) < 1.1) { const beda = clamp(badan(p) - badan(q), -1, 1); sulit = clamp(sulit - 0.3 * beda, 0, 1); q.cooldown = max(q.cooldown, 0.5); if (beda > 0.1) { const a = atan2(q.z - p.z, q.x - p.x); q.vx += cos(a) * 1.6 * beda; q.vz += sin(a) * 1.6 * beda; if (!q.shot && !(q.jump > 0)) act(q, 'flinch'); } g.events.push({ type: 'dueludara', by: p, on: q }); }
  const teman = p.sundul === 'sodor' || p.sundul === 'lanjut' ? temanSundul(g, p) : null;
  let jenis = p.sundul || 'keras'; if ((jenis === 'sodor' || jenis === 'lanjut') && !teman) jenis = goalDist(p.team, p) < 16 ? 'keras' : 'sapu'; // temannya sudah tertutup
  g.att = p.team; g.flags = late(g, p); p.queue = null; p.sundul = '';
  g.events.push({ type: 'sundul', by: p, jenis });
  if (SUNDUL[jenis].v) {
    const mau = manusia(g, p) && p.mau, tepi = GOAL_HALF - 0.55, jauhKiper = -sign(k.z - 0.12 * p.z || 1);
    const z = mau && abs(mau[1]) > 0.2 ? clamp(mau[1] * 3, -tepi, tepi) : jenis === 'lirik' ? -asal * tepi : jauhKiper * tepi * (0.4 + 0.55 * random());
    const f = lintasSundul(bola, jenis, { s, x: s * HALF_X, z, tenaga: 1.8 * p.s.sundul + 0.8 * p.s.kuat + 0.6 * p.s.lompat + 0.35 * lari + (dariTim ? 1 : 0), laju, sulit, mahir: jenis === 'salto' ? p.s.voli : p.s.sundul, pas }, () => bell(random));
    launch(g, p, f.vx, f.vy, f.vz, 0, f.spin); g.shotBy = p;
    return g.events.push({ type: 'shot', by: p, sundul: jenis, pas });
  }
  if (teman) {
    const a = aim(g, teman.q, ''), t = clamp(a.d / (jenis === 'lanjut' ? 13 : 10), 0.4, 1.3), off = 0.09 * a.d * (1 + sulit) * bell(random), f = solve(bola, { x: a.x, y: jenis === 'lanjut' ? 0.9 : BALL_R + 0.1, z: a.z + off }, t);
    launch(g, p, f.vx, f.vy, f.vz);
    g.pass = { to: teman.q, by: p, x: a.x, z: a.z }; p.cooldown = 0.5;
    return setMe(g, teman.q);
  }
  if (goalDist(1 - p.team, p) < 13 && abs(ball.z) > 2 && !g.pagar && random() < 0.35 + 0.4 * sulit) return kebelakang(g, p, random, 0.8 + 0.4 * random()); // terdesak di muka gawang: yang penting keluar
  launch(g, p, s * (10 + 3 * random() + 2 * p.s.kuat), 5.5 + 1.5 * p.s.sundul, (random() - 0.5) * 8 + sign(ball.z || random() - 0.5) * (abs(ball.z) > 12 ? 11 : 4)); // dibuang tinggi dan ke tepi
}

// ---- bola bergerak ----
// Tiang tegak dan mistar: silinder; bola dipantulkan menurut arah tumbukannya.
function frame(b) {
  const gx = sign(b.x) * HALF_X, r = BALL_R + 0.06, pz = GOAL_HALF + 0.06, py = GOAL_H + 0.06;
  const bounce = (ax, az, d, u, w) => {
    const nx = ax / d, nz = az / d, into = b[u] * nx + b[w] * nz;
    if (into < 0) { b[u] -= 1.65 * into * nx; b[w] -= 1.65 * into * nz; }
    return (r - d) / d;
  };
  const x = b.x - gx, z = b.z - (sign(b.z) || 1) * pz, dz = hypot(x, z), dy = hypot(x, b.y - py);
  if (b.y < py && dz < r && dz > 0) { const k = bounce(x, z, dz, 'vx', 'vz'); b.x += x * k; b.z += z * k; } else if (abs(b.z) < pz && dy < r && dy > 0) { const k = bounce(x, b.y - py, dy, 'vx', 'vy'); b.x += x * k; b.y += (b.y - py) * k; }
}

function moveBall(g, dt) {
  const { ball, owner } = g;
  if (owner) {
    ball.vx = ball.vy = ball.vz = ball.curl = ball.goyang = 0;
    owner.held += dt; santai(g, owner, dt);
    if (g.restart && !owner.hold) return; // bola mati tetap di titiknya
    ball.x += owner.vx * dt; ball.z += owner.vz * dt;
    // Bola ikut melaju bersama pemain, dan makin jauh di depan kaki saat berlari kencang; di tangan kalau dipegang.
    const lying = owner.hold && owner.dive > 0 && !(owner.gaya === 'bangun' && owner.diveT > 0.5), t = 1 - exp(-(owner.hold ? 14 : owner.gocek ? 34 : 18) * dt), tipu = owner.gocek && !owner.hold ? bolaGocek(owner) : null, gap = owner.hold ? 0.36 : tipu ? tipu[0] : (0.6 + 0.04 * hypot(owner.vx, owner.vz) + (owner.sprint ? 0.3 : 0)) * owner.dribel.rapat * (1 - 0.12 * owner.s.giring), kanan = tipu ? tipu[1] : 0;
    const x = owner.x + owner.dx * gap - owner.dz * kanan, z = owner.z + owner.dz * gap + owner.dx * kanan + (lying ? owner.diveSide * 0.9 : 0);
    const S = owner.hold || owner.gocek || owner.shot ? null : owner.sisa;
    if (S) {
      // Bola yang baru diterima: selisihnya dari kaki adalah pegas teredam kritis yang berangkat dengan sisa laju sentuhan, dan ketinggiannya jatuh lalu memantul rendah.
      if (S.baru) { S.baru = false; S.x = ball.x - x; S.z = ball.z - z; }
      const w = 9 + 2.5 * owner.s.kontrol, e = exp(-w * dt), px = (S.vx + w * S.x) * dt, pz = (S.vz + w * S.z) * dt;
      S.x = (S.x + px) * e; S.vx = (S.vx - w * px) * e; S.z = (S.z + pz) * e; S.vz = (S.vz - w * pz) * e;
      S.vy -= GRAVITY * dt; ball.y += S.vy * dt; if (ball.y < BALL_R) { ball.y = BALL_R; S.vy = S.vy < -1.6 ? -0.32 * S.vy : 0; }
      ball.x = x + S.x; ball.z = z + S.z;
      if (hypot(S.x, S.z) < 0.03 && ball.y < BALL_R + 0.01) owner.sisa = null;
      return;
    }
    owner.sisa = null;
    const dulu = ball.x; ball.x += (x - ball.x) * t; ball.z += (z - ball.z) * t;
    if (!owner.hold && !g.restart && !g.goal && abs(ball.x) > HALF_X + BALL_R && abs(dulu) < HALF_X + BALL_R + 0.1 && abs(ball.z) < GOAL_HALF - BALL_R) return score(g, ball.x * sisi > 0 ? 0 : 1); // digiring melewati garis gawang
    if (owner.hold) ball.y += ((lying ? 0.3 : owner.keeper ? 1.15 : 2.05) - ball.y) * t; else ball.y = max(BALL_R, tipu ? tipu[2] : ball.y - (2 + 9 * owner.held) * dt); // yang diredam dada atau paha jatuh ke kaki
    if (owner.hold && owner.keeper) ball.x = clamp(ball.x, 0.4 - HALF_X, HALF_X - 0.4);
    return;
  }
  const near = abs(ball.x) > HALF_X - 2 && abs(ball.z) < 6, n = near ? Math.ceil(hypot(ball.vx, ball.vy, ball.vz) * dt / 0.08) || 1 : 1; // langkah halus supaya tiang tidak tertembus
  for (let i = 0; i < n; i++) {
    const was = { x: ball.x, y: ball.y, z: ball.z };
    fly(ball, dt / n);
    if (!near) break;
    const deep = abs(ball.x) - HALF_X, side = GOAL_HALF - BALL_R;
    if (g.goal || g.adu?.gol) {
      // Di dalam jaring: ditahan lembut.
      if (deep > GOAL_DEPTH - BALL_R) { ball.x = sign(ball.x) * (HALF_X + GOAL_DEPTH - BALL_R); ball.vx *= -0.03; }
      if (deep > 0 && abs(ball.z) > side) { ball.z = sign(ball.z) * side; ball.vz *= -0.1; }
      if (deep > 0 && ball.y > GOAL_H - BALL_R) { ball.y = GOAL_H - BALL_R; ball.vy = min(0, ball.vy); }
      continue;
    }
    frame(ball);
    if (deep > BALL_R && abs(ball.z) < GOAL_HALF && ball.y < GOAL_H) {
      if (abs(was.x) < HALF_X + BALL_R + 0.1 && !g.restart) return score(g, ball.x * sisi > 0 ? 0 : 1);
      Object.assign(ball, was, { vx: ball.vx * -0.2, vy: 0, vz: ball.vz * -0.2 }); // jaring dari luar
    }
  }
  const v = hypot(ball.vx, ball.vz); if (dinding(ball, g.pagar) && g.pagar && v > 4) g.events.push({ type: 'pantul', x: ball.x, y: ball.y, z: ball.z, v });
  // Pagar pemantul: bola yang mati di luar garis (atap gawang, sudut pagar) dilempar warga kembali ke lapangan.
  g.macet = g.pagar && !g.goal && v < 0.4 && (abs(ball.x) > HALF_X || abs(ball.z) > HALF_Z) ? (g.macet || 0) + dt : 0;
  if (g.macet > 1.5) { g.macet = 0; const sx = abs(ball.x) > HALF_X ? sign(ball.x) : 0; if (sx && abs(ball.z) < GOAL_HALF + 1) Object.assign(ball, { x: sx * (HALF_X + 0.8), z: (sign(ball.z) || 1) * (GOAL_HALF + 1.4) }); Object.assign(ball, { y: 1, vx: -sx * 7, vy: 4, vz: sx ? 0 : -sign(ball.z) * 7, curl: 0 }); g.pass = null; }
}
// Pagar bambu di luar garis. Kalau g.pagar menyala, pantulannya hidup dan bisa dipakai mengoper ke diri sendiri.
function dinding(b, hidup) {
  const k = hidup ? -0.68 : -0.45, X = OUT_X - BALL_R, Z = OUT_Z - BALL_R; let kena = false;
  if (abs(b.x) > X) { b.x = sign(b.x) * X; b.vx *= k; kena = true; } if (abs(b.z) > Z) { b.z = sign(b.z) * Z; b.vz *= k; kena = true; }
  if (kena) b.curl = 0; return kena;
}

function score(g, team) {
  if (g.adu) return selesaikan(g, 'gol');
  const P = g.pamungkas, jurus = P?.lepas && P.team === team ? P.jenis : ''; g.pamungkas = g.badai = null;
  const { players, ball } = g, hit = g.shotBy?.team === team ? g.shotBy : g.touch?.team === team ? g.touch : null;
  const by = hit || players.filter((p) => p.team === team && !p.keeper).sort((a, b) => apart(a, ball) - apart(b, ball))[0]; // gol bunuh diri: penyerang terdekat
  g.score[team]++;
  g.owner = g.pass = null;
  g.foul = null; g.flags = [];
  g.goal = { team, by: players.indexOf(by), t: 0, jurus };
  g.events.push({ type: 'goal', by, jurus }); if (jurus) hempasGol(g, jurus, by);
  // Teman terdekat berlari memeluk pencetak gol, yang jauh bersorak di tempat, yang kebobolan menunduk.
  const near = players.filter((p) => p.team === team && p !== by && !p.keeper).sort((a, b) => apart(a, by) - apart(b, by)).slice(0, 5);
  for (const p of players) Object.assign(p, { mood: p.team !== team ? 'dejected' : near.includes(p) ? 'peluk' : 'celebrate', shot: null, queue: null, hold: false, hug: near.indexOf(p) });
}

// Gaya selebrasi pencetak gol: diundi, tidak pernah sama dua kali berturut-turut. Gol dari jurus: kamera memperlihatkan gawangnya dulu, jadi selebrasinya menunggu.
export const SELEBRASI = ['celebrate', 'luncur', 'jungkir'], mulaiSelebrasi = (goal) => (goal.jurus ? 2.4 : 0.75);
function celebrate(g, dt, random) {
  const { goal, players } = g, by = players[goal.by], s = attackDir(goal.team);
  if (!goal.gaya) { const sisa = SELEBRASI.filter((n) => n !== g.selebrasi); goal.gaya = g.selebrasi = sisa[Math.floor(random() * sisa.length)]; }
  goal.t += dt;
  moveBall(g, dt);
  for (const p of players) {
    updateMove(g, p, dt, random);
    if (p.move) continue; // yang masih tergeletak bangkit dulu
    if (p.dive > 0) { guling(g, p, dt); continue; }
    if (p.mood === 'peluk') {
      // Berkumpul di belakang pencetak gol, supaya kamera selebrasi tidak tertutup.
      const a = PI * (1.12 + 0.19 * p.hug), r = 1.5 + 0.45 * (p.hug % 2), x = by.x + s * cos(a) * r - p.x, z = by.z + sin(a) * r - p.z, d = hypot(x, z);
      if (d > 0.6 && goal.t < 3.6) { run(p, x, z, min(TUNE.sprint * 0.85, d * 2 + 0.6), dt); continue; }
      p.mood = 'celebrate';
    }
    if (p === by) {
      const lama = goal.t - mulaiSelebrasi(goal), lapang = abs(p.x) < HALF_X - 5 && abs(p.z) < HALF_Z - 5;
      if (lama < 0) { if (lapang) run(p, s * 0.8, 0.6, TUNE.sprint * 0.8, dt); else shuffle(p, 0, 0, 0, s * 0.8, 0.6, dt); continue; } // berlari ke arah kamera dulu
      if (p.mood) { act(p, goal.gaya); p.mood = ''; } else if (lama > 3.05 && p.action !== 'celebrate') act(p, 'celebrate'); // gayanya sekali saja, lalu bersorak
      if (goal.gaya === 'luncur' && lama < 1.6) { const laju = 5.2 * clamp((1.6 - lama) / 1.2, 0, 1); shuffle(p, s * 0.8, 0.6, lapang ? laju : 0, s * 0.8, 0.6, dt); continue; } // meluncur di atas lutut, makin pelan
    }
    if (p.mood && (p.team !== goal.team || goal.t > 0.15 + 0.05 * p.num)) { act(p, p.mood); p.mood = ''; }
    // Pencetak gol menghadap kamera selebrasi, teman-temannya menghadap dia.
    if (p.team !== goal.team) run(p, 0, 0, 0, dt); else if (p === by) shuffle(p, 0, 0, 0, s * 0.8, 0.6, dt); else shuffle(p, 0, 0, 0, by.x - p.x, by.z - p.z, dt);
  }
  for (let i = 0; i < players.length; i++) for (let j = i + 1; j < players.length; j++) separate(players[i], players[j], dt);
  wasitJalan(g, dt);
  if (goal.t > GOAL_PAUSE + mulaiSelebrasi(goal)) kickoff(g, 1 - goal.team);
}

// ---- bola mati ----
function checkOut(g) {
  if (g.pagar || g.adu || g.badai?.bola) return; // pagar: bola tidak pernah keluar. Adu penalti dan latihan menilai bolanya sendiri (adu.js)
  if (g.foul && (abs(g.ball.z) > HALF_Z + BALL_R || abs(g.ball.x) > HALF_X + BALL_R)) { g.foul.t = 9; g.owner = null; return judge(g, 0); }
  const { ball } = g, last = g.owner || g.touch, foe = 1 - last.team;
  if (abs(ball.z) > HALF_Z + BALL_R) {
    beginRestart(g, 'throw', foe, clamp(ball.x, 1 - HALF_X, HALF_X - 1), sign(ball.z) * HALF_Z);
  } else if (abs(ball.x) > HALF_X + BALL_R) {
    const side = sign(ball.x), at = sign(ball.z) || 1, defender = side * sisi > 0 ? 1 : 0;
    if (last.team === defender) beginRestart(g, 'corner', foe, side * (HALF_X - 0.35), at * (HALF_Z - 0.35));
    else beginRestart(g, 'goalkick', defender, side * (HALF_X - SIX_X), at * 4);
  } else return;
  g.events.push({ type: 'out', by: last, restart: g.restart.type });
}

export function beginRestart(g, type, team, x, z, by) {
  g.pamungkas = g.badai = null;
  if (!by) {
    const at = { x, z }, list = g.players.filter((p) => p.team === team && (type === 'goalkick' ? p.keeper : !p.keeper && !fallen(p) && p.role !== 'BT'));
    by = list.sort((a, b) => apart(a, at) - apart(b, at))[0];
    if (type === 'penalty') by = [9, 10, 8, 6].map((i) => g.players[team * 11 + i]).find((p) => !fallen(p));
    const saya = g.players[g.me]; if (g.kunci && team === 0 && !saya.keeper && !fallen(saya) && (type === 'penalty' || (type === 'freekick' && apart(saya, at) < 30) || (type === 'throw' && apart(saya, at) < 14) || (type === 'corner' && saya.role !== 'BT' && saya.role !== 'PY' && apart(saya, at) < 45))) by = saya; // bintangnya mengambil sendiri; bek tengah dan penyerang tengah menunggu sepak pojok di kotak
    by ||= g.players.find((p) => p.team === team && !p.keeper); // semua sedang tergeletak: tunggu ia bangun
  }
  if (g.owner) { g.owner.shot = null; g.owner.hold = false; }
  g.owner = g.pass = g.shotBy = null;
  g.att = team;
  g.corner = type === 'corner' ? { team, side: sign(z), t: 0 } : null;
  g.restart = { type, team, by: g.players.indexOf(by), x, z, t: 0, ready: 0, back: type === 'kickoff' };
  g.flags = []; g.foul = null; g.wall = [];
  for (const p of g.players) p.runT = p.think = 0;
  // Pagar betis untuk tendangan bebas di dekat gawang.
  const far = hypot(attackDir(team) * HALF_X - x, z);
  if (type === 'freekick' && far < 32) g.wall = g.players.filter((p) => p.team !== team && !p.keeper && !fallen(p)).sort((a, b) => apart(a, { x, z }) - apart(b, { x, z })).slice(0, far < 24 ? 4 : 3);
  if (type === 'corner') for (const t of [0, 1]) { // tempat di kotak penalti dibagikan menurut peran
    const urut = URUT[t].split(' '); g.players.filter((p) => p.team === (t ? 1 - team : team) && !p.keeper && p !== by).sort((a, b) => urut.indexOf(a.role) - urut.indexOf(b.role) || a.num - b.num).forEach((p, i) => { p.pojok = CORNER[t][i]; });
  }
  if (type !== 'kickoff' && !(type === 'freekick' && g.wasit.tanda?.jenis === 'atas' && g.wasit.wait > 1.9)) isyarat(g, 'tunjuk', attackDir(team), 1.6);
  // Pelatih komputer mengganti yang paling lelah; di mode versus kedua tim, karena tidak ada yang bisa membuka menu taktik.
  for (const t of g.versus ? [0, 1] : [1]) {
  const lelah = g.players.filter((p) => p.team === t && !p.keeper && p !== by && p.stamina < 0.42).sort((a, b) => a.stamina - b.stamina)[0];
  if (lelah && g.bangku[t].length > 1) gantiPemain(g, lelah, g.bangku[t].find((n) => n !== 12 && !g.players.some((q) => q.team === t && q.masuk === n)));
  }
  setMe(g, by);
}

// Sepak pojok diarahkan ke salah satu teman yang menunggu di kotak penalti.
function cornerTarget(g, p, r) {
  const list = g.players.filter((q) => q.team === p.team && q !== p && !q.keeper && q.pojok[0] < 13 && !grounded(q)).slice(0, 5);
  if (!list.length) return { q: nearestMate(g, p), how: 'lob', gap: 30 };
  return { q: list[Math.floor(r * list.length) % list.length], how: 'lob', gap: 40 };
}

function runRestart(g, inputs, dt, random) {
  const r = g.restart, p = g.players[r.by], { ball } = g, s = attackDir(r.team);
  r.t += dt;
  // Bola menggelinding ke pagar dulu, lalu dilempar penonton kembali ke tempatnya.
  if (!r.back && r.t > 0.9) {
    const t = 0.35 + hypot(r.x - ball.x, r.z - ball.z) / 26;
    r.back = true; r.land = r.t + t;
    Object.assign(ball, { vx: (r.x - ball.x) / t, vy: (BALL_R - ball.y) / t + GRAVITY * t / 2, vz: (r.z - ball.z) / t });
  }
  const set = r.back && !(r.t < r.land);
  if (set && !g.owner) Object.assign(ball, { x: r.x, y: BALL_R, z: r.z, vx: 0, vy: 0, vz: 0 });
  if (p.move) return;
  // Pengambil berdiri selangkah di belakang bola, menghadap ke dalam lapangan.
  const face = r.type === 'throw' ? [0, -sign(r.z)] : r.type === 'corner' ? [-sign(r.x) * 0.45, -sign(r.z) * 0.9] : [s, 0], back = r.type === 'throw' ? 0.3 : 0.75;
  const input = inputs[r.team] || DIAM, mine = !!g.kendali[r.team] && (!g.kunci || p === g.players[g.me]), steer = hypot(input.x, input.z), to = tuju(p);
  if (r.ready && to) { const d = apart(to, p); face[0] = (to.x - p.x) / d; face[1] = (to.z - p.z) / d; } else if (r.ready && mine && steer > 0.1 && r.type !== 'kickoff') { face[0] = input.x / steer; face[1] = input.z / steer; }
  const x = r.x - face[0] * back - p.x, z = r.z - face[1] * back - p.z, d = hypot(x, z);
  if (d > 0.3 && !r.ready) return run(p, x, z, min(d > 14 ? TUNE.sprint : TUNE.run, d * 2.2 + 0.5), dt);
  shuffle(p, x, z, d > 0.05 ? min(1.6, d * 4) : 0, face[0], face[1], dt);
  if (!set) return;
  if (!r.ready) { g.owner = g.touch = p; p.hold = r.type === 'throw'; p.held = 0; }
  r.ready += dt;
  if (p.shot) return;
  // Pengambil tidak boleh menyentuh bola dua kali, jadi menekan arah saat kickoff berarti mengoper pendek ke arah itu.
  if (r.type === 'kickoff' && mine && steer > 0.1 && r.ready > 0.5) return passTo(g, p, planPass(g, p, 'pass', 0, input.x, input.z));
  if (r.ready < (mine && (!p.keeper || g.kunci) ? (g.adu ? 8 : 5) : r.type === 'penalty' || g.wall.length ? 2.4 : 0.9)) return;
  if (r.type === 'penalty') return tembak(g, p, (random() < 0.5 ? -1 : 1) * (0.45 + 0.55 * random()), 0, random() < 0.4 ? 'drive' : '');
  if (r.type === 'freekick') {
    if (!r.indirect && goalDist(p.team, p) < 28) return tembak(g, p, (random() < 0.5 ? -1 : 1) * (0.6 + 0.4 * random()), 0.5 + 0.2 * random(), 'curl');
    const best = bestPass(g, p); if (best) return passTo(g, p, best);
    return distribute(g, p, random);
  }
  if (r.type === 'corner') passTo(g, p, cornerTarget(g, p, random()));
  else if (r.type === 'goalkick') distribute(g, p, random);
  else if (r.type === 'throw') passTo(g, p, bestPass(g, p, { hands: true, least: 4 }) || { q: nearestMate(g, p), how: 'throw', gap: 10 });
  else passTo(g, p, { q: nearestMate(g, p, 'GL'), how: '', gap: 12 });
}
const nearestMate = (g, p, role) => g.players.filter((q) => q.team === p.team && q !== p && !q.keeper && (!role || q.role === role)).sort((a, b) => apart(a, p) - apart(b, p))[0];

export function separate(a, b, dt) {
  const x = b.x - a.x, z = b.z - a.z;
  if (x > 0.9 || x < -0.9 || z > 0.9 || z < -0.9) return;
  const d = hypot(x, z);
  if (d >= 0.9 || d === 0 || grounded(a) || grounded(b)) return;
  const push = min((0.9 - d) / 2, 5 * dt) / d; // didorong bertahap, tidak melompat
  a.x -= x * push; a.z -= z * push;
  b.x += x * push; b.z += z * push;
}

// ---- babak ----
function whistleOff(g) {
  const full = g.half === 2, d = g.score[0] - g.score[1];
  if (full && !d && g.penalti) { g.owner = g.restart = g.pass = g.shotBy = g.corner = null; g.wall = []; g.flags = []; return mulaiAdu(g, 1 - g.first); }
  g.pause = { type: full ? 'full' : 'half', t: 0 };
  g.restart = g.pass = g.shotBy = g.corner = null; g.wall = []; g.flags = [];
  if (g.owner) Object.assign(g.owner, { hold: false, shot: null }); g.owner = null;
  g.events.push({ type: g.pause.type });
  for (const p of g.players) { Object.assign(p, { shot: null, queue: null, balas: null }); if (full && d && !p.move) act(p, (d > 0) === (p.team === 0) ? 'celebrate' : 'dejected'); }
}
// Bola dan gerakan yang sedang berjalan diselesaikan, selebihnya semua berdiri.
export function tenang(g, dt, random) {
  moveBall(g, dt);
  for (const p of g.players) { updateMove(g, p, dt, random); if (!p.move) { if (p.dive > 0) guling(g, p, dt); else run(p, 0, 0, 0, dt); } }
  wasitJalan(g, dt);
}
// Turun minum: tenaga pulih, sakit berkurang, lalu tim yang tadi tidak kickoff memulai babak kedua. Sesudah babak kedua layar menunggu pemain.
function rest(g, dt, random) {
  g.pause.t += dt; tenang(g, dt, random);
  if (g.pause.type === 'full' || g.pause.t < 6) return;
  Object.assign(g, { pause: null, half: 2, clock: TUNE.half, sisi: -g.sisi }); arahkan(g); // bertukar gawang
  for (const p of g.players) { p.stamina = min(1, p.stamina + TUNE.minum); p.energy = segar(p); p.tired = false; p.sakit *= 0.4; p.darah = min(1, p.darah + 0.5); }
  kickoff(g, 1 - g.first);
}

// input: { x, z, sprint, tackle, punch, fly, slam, ganti, hold } dan satu aksi bola saat tombolnya dilepas: kick, curl (plesing), drive, pass, lob, atau through (terobosan),
// berisi tenaga 0..1 atau true (tenaga otomatis). x/z di rentang -1..1; tombol aksi hanya untuk satu langkah.
// inputB: masukan pemain kedua (tim 1) di mode versus.
const DIAM = { x: 0, z: 0 };
export function step(g, input, dt, random = Math.random, inputB = DIAM) {
  if (!(dt > 0)) return;
  arahkan(g); const inputs = [input, inputB];
  if (g.goal) return celebrate(g, dt, random);
  if (g.pause) return rest(g, dt, random);
  if (g.adu) { if (aduJalan(g, dt, random)) return; if (g.adu.jenis === 'penalti') inputs.forEach((n, i) => { inputs[i] = saring(n); }); }
  if (g.ricuh) return ricuhJalan(g, input, dt, random);
  if (ancang(g, dt, random, inputs[g.pamungkas?.team], inputs[1 - g.pamungkas?.team]) || duelJalan(g, dt, random)) return;
  const awal = g.events.length;
  g.clock += dt;
  const end = TUNE.half * g.half; // babak berakhir saat bola tidak sedang mengancam gawang, paling lama 12 detik tambahan
  if (!g.adu && g.clock > end && !g.foul && !g.pamungkas && !g.badai && (g.restart ? g.restart.type !== 'penalty' : (!g.shotBy && abs(g.ball.x) < 30) || g.clock > end + 12)) return whistleOff(g);
  if (g.foul) judge(g, dt, random);
  const { players, ball } = g;
  for (const K of g.kendali) if (K) { K.meT += dt; K.maju = max(0, K.maju - dt); }
  g.since += dt; g.minta = max(0, g.minta - dt);
  if (g.att !== g.dulu) { if (g.dulu !== undefined) g.balik = 3.5; g.dulu = g.att; } g.balik = max(0, g.balik - dt); // peralihan: yang merebut menyerang balik, yang kehilangan langsung menekan
  g.loose = g.owner || g.restart ? 0 : g.loose + dt;
  // Bentuk tim menyusul bola dan pergantian penguasaan dengan halus.
  const k = 1 - exp(-1.9 * dt), t = 1 - exp(-1.2 * dt);
  g.focus.x += (ball.x - g.focus.x) * k; g.focus.z += (ball.z - g.focus.z) * k;
  g.tilt[0] += ((g.att === 0 ? 1 : 0) - g.tilt[0]) * t; g.tilt[1] = 1 - g.tilt[0];
  if (g.corner && !g.restart && (g.corner.t += dt) > 2.4) g.corner = null;
  for (const K of g.kendali) if (K) K.hajar = ['punch', 'fly', 'slam'].includes(players[K.me].move) ? 1.6 : K.hajar - dt;
  if (g.owner && g.kendali[g.owner.team] && !brawling(g, g.owner.team)) setMe(g, g.owner);
  if ((g.tick -= dt) <= 0) { g.tick = 0.1; brain(g); }

  for (const p of players) updateMove(g, p, dt, random);
  if (g.restart) runRestart(g, inputs, dt, random);
  for (const K of g.kendali) if (K) control(g, K, inputs[K.team], dt, random);
  const orang = g.kendali.map((K) => K && players[K.me]), taker = g.restart && players[g.restart.by];
  for (const p of players) {
    if (p !== taker && !p.move) { if (p.keeper && p !== orang[p.team]) { if (!g.adu || p.team !== g.adu.team) runKeeper(g, p, dt, random); } else if (p !== orang[p.team]) { if (g.adu) gerakAdu(g, p, dt, random); else roam(g, p, dt, random); } }
    updateShot(g, p, dt, random);
  }
  for (let i = 0; i < players.length; i++) for (let j = i + 1; j < players.length; j++) separate(players[i], players[j], dt);
  badaiJalan(g, inputs[g.badai?.team] || DIAM, dt, random);
  wasitJalan(g, dt);
  if (!g.restart) contest(g, dt, random);
  moveBall(g, dt);
  if (!g.restart && !g.goal) checkOut(g);
  const baru = g.events.slice(awal); if (g.adu) return nilaiAdu(g, baru, dt); isiKi(g, baru, dt); catatStat(g, baru, dt); if (g.kunci) { g.nilai = g.statku.nilai; memanggil(g, dt, random); g.simpan = min(1, g.simpan + dt / EKSTRA.isi); }
}
