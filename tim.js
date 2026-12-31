// Enam kampung peserta: satu jurus pamungkas per kampung, dan 16 pemain dengan status bergaya kartu FC 26. Data murni, tanpa Three.js, supaya bisa diuji di Node.
// Tiap status kecil dipakai satu bagian aturan di game.js (lihat p.s); 70 berarti sama dengan angka di TUNE.

// Enam angka di kartu dan status kecil penyusunnya dengan bobotnya.
export const STATUS = {
  PAC: { nama: 'Laju', isi: { aks: 0.45, kec: 0.55 } },
  SHO: { nama: 'Tembakan', isi: { fin: 0.45, jauh: 0.2, tenaga: 0.2, voli: 0.05, penalti: 0.05, posisi: 0.05 } },
  PAS: { nama: 'Operan', isi: { pendek: 0.35, visi: 0.2, silang: 0.2, panjang: 0.15, lengkung: 0.05, bebas: 0.05 } },
  DRI: { nama: 'Dribel', isi: { giring: 0.5, kontrol: 0.35, lincah: 0.1, imbang: 0.05 } },
  DEF: { nama: 'Bertahan', isi: { rebut: 0.3, jaga: 0.3, potong: 0.2, sapu: 0.1, sundul: 0.1 } },
  PHY: { nama: 'Fisik', isi: { kuat: 0.5, stamina: 0.25, galak: 0.2, lompat: 0.05 } },
};
export const STATUS_KIPER = { DIV: 'Terbang', HAN: 'Tangkapan', KIC: 'Tendangan', REF: 'Refleks', SPD: 'Kecepatan', POS: 'Penempatan' };
export const LABEL = {
  aks: 'Akselerasi', kec: 'Kecepatan lari', fin: 'Penyelesaian', jauh: 'Tembakan jauh', tenaga: 'Tenaga tembakan', voli: 'Voli', penalti: 'Penalti', posisi: 'Mencari ruang',
  pendek: 'Operan pendek', visi: 'Visi', silang: 'Umpan silang', panjang: 'Operan panjang', lengkung: 'Lengkungan', bebas: 'Tendangan bebas', giring: 'Menggiring', kontrol: 'Kontrol bola', lincah: 'Kelincahan', imbang: 'Keseimbangan',
  tenang: 'Ketenangan', reaksi: 'Reaksi', rebut: 'Tekel berdiri', jaga: 'Penjagaan', potong: 'Memotong operan', sapu: 'Tekel meluncur', sundul: 'Sundulan', kuat: 'Kekuatan', stamina: 'Stamina', galak: 'Kegarangan', lompat: 'Lompatan',
};
export const KUNCI = Object.keys(LABEL);

// Sepuluh cara menggiring. rapat: jarak bola dari kaki; irama: kerapatan langkah; lengan: bukaan lengan; bungkuk: badan condong ke bola; liar: sentuhan yang tidak rata; tubuh: melindungi bola dengan badan; gocek: gerak tipu kesukaannya; pola: cara kakinya menyentuh bola (POLA di gerak.js).
export const DRIBEL = {
  pesulap: { nama: 'Pesulap', ket: 'Sentuhan mikro, bahu menipu', rapat: 0.86, irama: 1.12, lengan: 0.06, bungkuk: 0.04, liar: 0.1, tubuh: 1, gocek: ['tipu', 'elastis'], pola: ['silih', 'croq', 'luar', 'ketuk', 'dalam'] },
  pelari: { nama: 'Pelari', ket: 'Sentuh, dorong, tancap gas', rapat: 1.16, irama: 0.96, lengan: -0.03, bungkuk: 0.03, liar: 0, tubuh: 1, gocek: ['dorong', 'potong'], pola: ['luar', 'punggung', 'ketuk'] },
  penari: { nama: 'Penari', ket: 'Gunting, jeda, pindah tumpuan', rapat: 0.92, irama: 1.08, lengan: 0.12, bungkuk: 0, liar: 0.05, tubuh: 1, gocek: ['gunting', 'tipu'], pola: ['silih', 'luar', 'croq', 'ayunan', 'seret'] },
  buldoser: { nama: 'Buldoser', ket: 'Badan rendah, lengan menahan lawan', rapat: 0.96, irama: 0.96, lengan: 0.2, bungkuk: 0.09, liar: 0, tubuh: 1.7, gocek: ['dorong', 'tarik'], pola: ['punggung', 'luar', 'seret'] },
  hantu: { nama: 'Hantu', ket: 'Satu sentuhan, hilang di celah', rapat: 1.02, irama: 1, lengan: 0, bungkuk: 0.02, liar: 0, tubuh: 0.9, gocek: ['tipu', 'dorong'], pola: ['luar', 'silih', 'dalam'] },
  pamer: { nama: 'Tukang Pamer', ket: 'Elastis, gunting, apa saja', rapat: 0.94, irama: 1.05, lengan: 0.16, bungkuk: -0.02, liar: 0.15, tubuh: 0.85, gocek: ['elastis', 'gunting', 'tipu'], pola: ['croq', 'silih', 'luar', 'ayunan', 'dalam', 'seret'] },
  efisien: { nama: 'Mesin Efisien', ket: 'Dua sentuhan, potong ke dalam', rapat: 0.96, irama: 1, lengan: 0, bungkuk: 0.01, liar: 0, tubuh: 1, gocek: ['potong'], pola: ['silih', 'punggung', 'dalam'] },
  kacau: { nama: 'Biang Kacau', ket: 'Sentuhan acak, sulit ditebak', rapat: 1.05, irama: 1.04, lengan: 0.09, bungkuk: 0.03, liar: 0.55, tubuh: 0.95, gocek: ['tarik', 'elastis', 'dorong', 'potong'], pola: ['croq', 'luar', 'punggung', 'silih', 'ketuk', 'ayunan', 'dalam', 'seret'] },
  jeda: { nama: 'Penguasa Jeda', ket: 'Berhenti, menunggu, lalu meledak', rapat: 0.9, irama: 0.92, lengan: 0.05, bungkuk: -0.03, liar: 0, tubuh: 1.25, gocek: ['henti', 'potong'], pola: ['silih', 'croq', 'seret', 'dalam'] },
  lengkap: { nama: 'Serbabisa', ket: 'Campuran semua gaya', rapat: 0.95, irama: 1.03, lengan: 0.05, bungkuk: 0.02, liar: 0.05, tubuh: 1.1, gocek: ['gunting', 'potong', 'tipu', 'henti'], pola: ['silih', 'luar', 'punggung', 'dalam', 'ketuk', 'seret'] },
};

// kit: nomor gambar kostum; tinta & tepi: sablon; manset: kaus dalam; warna: untuk papan skor dan peta. bias: kekuatan khas kampung (ditambahkan ke status kecil dalam kelompok itu).
export const KAMPUNG = [
  { desa: 'SUMBER LELE', singkat: 'LELE', julukan: 'Operan licin seperti lele', sponsor: ['BENGKEL', 'JAYA MOTOR', 'SERVIS · OLI · TAMBAL BAN'], kit: 0, warna: ['#2b57d6', '#f4efe2'], tinta: ['#f4efe2', '#0b1c56'], manset: '#e9e6de',
    jurus: 'laser', jurus2: 'dewa', kiper: 'pusaran', formasi: '4-3-3', taktik: ['sabar', 'seimbang'], bias: { PAS: 4, DRI: 1, PHY: -2 }, bintang: [10, 'efisien'] },
  { desa: 'RAWA JENGKOL', singkat: 'JENGKOL', julukan: 'Tembakannya bikin panas', sponsor: ['WARUNG', 'BU TINI', 'NASI RAMES · ES TEH · KOPI'], kit: 1, warna: ['#d8232f', '#f6d23c'], tinta: ['#f6d23c', '#4d070d'], manset: '#1a1416',
    jurus: 'api', jurus2: 'hapi', kiper: 'tinjuapi', formasi: '4-4-2', taktik: ['seimbang', 'seimbang'], bias: { SHO: 5, DEF: -1 }, bintang: [9, 'buldoser'] },
  { desa: 'KEBON TAWON', singkat: 'TAWON', julukan: 'Mengerubung dari segala arah', sponsor: ['MADU', 'BANG KUMIS', 'ASLI · TANPA GULA · BISA COD'], kit: 5, warna: ['#f2c211', '#17171b'], tinta: ['#17171b', '#fbe9a0'], manset: '#17171b',
    jurus: 'seribu', jurus2: 'tapi', kiper: 'seributinju', formasi: '4-2-3-1', taktik: ['seimbang', 'tinggi'], bias: { DRI: 5, PAC: 1, PHY: -5 }, bintang: [7, 'pamer'] },
  { desa: 'MUARA BANDENG', singkat: 'BANDENG', julukan: 'Tembok pantai yang susah roboh', sponsor: ['TAMBAK', 'PAK HAJI', 'BANDENG PRESTO · OTAK-OTAK'], kit: 6, warna: ['#e8e8e2', '#0b7486'], tinta: ['#07505e', '#f4f4ee'], manset: '#0b7486',
    jurus: 'badai', jurus2: 'dewa', kiper: 'tapak', formasi: '5-3-2', taktik: ['seimbang', 'seimbang'], bias: { DEF: 6, KP: 3, PHY: 2, SHO: 1 }, bintang: [4, 'jeda'] },
  { desa: 'LEMBAH DUREN', singkat: 'DUREN', julukan: 'Kulitnya keras, isinya bom', sponsor: ['LAPAK', 'DUREN MANG UJE', 'MATANG POHON · BOLEH ICIP'], kit: 7, warna: ['#6fc21d', '#15181a'], tinta: ['#c8f56a', '#10160c'], manset: '#8fdc22',
    jurus: 'atom', jurus2: 'hapi', kiper: 'tapak', formasi: '3-5-2', taktik: ['langsung', 'seimbang'], bias: { PHY: 7, SHO: 1, PAC: -3, DRI: -2 }, bintang: [8, 'buldoser'] },
  { desa: 'PUNCAK ANGIN', singkat: 'ANGIN', julukan: 'Lari duluan, mikir belakangan', sponsor: ['SEWA', 'TENDA & SOUND', 'HAJATAN · SUNATAN · 17-AN'], kit: 8, warna: ['#7a2fb8', '#f7b84d'], tinta: ['#f9c566', '#260a3c'], manset: '#f7b84d',
    jurus: 'topan', jurus2: 'listrik', kiper: 'pusaran', formasi: '3-4-3', taktik: ['langsung', 'tinggi'], bias: { PAC: 6, DRI: 1, DEF: -4 }, bintang: [11, 'pelari'] },
];
export const JURUS_KET = {
  topan: ['Bola berputar dalam pusaran dan menyapu siapa pun di jalurnya', 'serang'], api: ['Tembakan menyala, kencang, dan sulit ditangkap', 'serang'], seribu: ['Bola memecah jadi belasan bayangan; satu saja yang asli', 'serang'],
  laser: ['Lurus dan secepat kilat, tetapi paling mudah melenceng', 'serang'], atom: ['Bola jatuh di kotak penalti lalu meledak', 'serang'], badai: ['Pusaran angin yang merebut bola dan melempar lawan', 'tahan'],
  tapi: ['Salto di udara, bola dihantam terbalik dan pulang sebagai naga api', 'serang'], hapi: ['Bola dicungkil tinggi lalu disundul menukik seperti meteor', 'serang'], listrik: ['Bola bermuatan petir: yang di dekatnya kesetrum beberapa detik, yang tertabrak terpental', 'serang'], dewa: ['Terbang ke luar angkasa sambil memeluk bola, lalu menendangnya dari sana', 'serang'],
};
export const WASIT = { desa: 'KARANG TARUNA', sponsor: ['', 'WASIT', 'JUJUR · ADIL · KADANG LUPA'], kit: 4, tinta: ['#f2cf2e', '#1a1a1e'], manset: '#1a1a1e' };

// Nomor 1..16 tiap kampung (12 kiper cadangan, 13-16 cadangan): nama, tinggi, badan (lebar), kulit, wajah, gaya rambut (-1 = cepak tanpa jala), warna rambut, dua bentuk wajah, sepatu, tinggi kaus kaki, manset (m dari bahu, 0 = tidak ada), balutan pergelangan
const LAMA = [[
  ['PAIJO', 1.84, 1.03, 3, 2, 2, 1, 3, 1, 2, 0.47, 0.5, 0], ['SAPTO', 1.72, 0.98, 2, 0, 4, 0, 0, 4, 0, 0.47, 0, 0], ['GITO', 1.8, 1.04, 4, 3, -1, 3, 2, 1, 5, 0.47, 0, 1], ['WARNO', 1.82, 1.02, 3, 1, 1, 1, 5, 2, 1, 0.47, 0, 0],
  ['TRIMO', 1.7, 0.97, 1, 4, 3, 2, 4, 0, 6, 0.33, 0, 0], ['DARTO', 1.76, 1.03, 5, 2, 1, 3, 1, 5, 2, 0.47, 0.46, 0], ['JUMADI', 1.68, 0.96, 2, 4, 2, 0, 4, 5, 4, 0.26, 0, 0], ['KASNO', 1.74, 1, 3, 3, 3, 1, 5, 0, 3, 0.47, 0, 1],
  ['SLAMET', 1.79, 1.01, 4, 0, 1, 3, 2, 4, 7, 0.47, 0, 0], ['BEJO', 1.73, 0.99, 1, 0, 0, 0, 0, 5, 0, 0.47, 0, 0], ['TUGIMIN', 1.65, 0.96, 3, 1, 4, 4, 4, 1, 1, 0.3, 0, 1], ['NGADI', 1.82, 1.02, 2, 3, 0, 0, 1, 4, 4, 0.47, 0.5, 0],
  ['PARTO', 1.77, 1, 4, 1, -1, 3, 3, 0, 6, 0.47, 0, 0], ['SUKIR', 1.71, 0.97, 1, 4, 1, 2, 5, 1, 0, 0.32, 0, 1], ['WAGIMAN', 1.75, 1.05, 5, 2, 4, 3, 0, 2, 5, 0.47, 0, 0], ['JOKO', 1.7, 0.96, 0, 0, 3, 4, 4, 2, 3, 0.28, 0, 0]], [
  ['MULYO', 1.86, 1.02, 0, 1, 0, 2, 0, 3, 3, 0.47, 0.5, 0], ['ASEP', 1.69, 0.97, 2, 4, 3, 0, 4, 2, 2, 0.47, 0, 0], ['UJANG', 1.81, 1.05, 3, 2, 0, 1, 3, 2, 5, 0.47, 0, 0], ['DADANG', 1.83, 1.03, 4, 3, 1, 3, 1, 2, 0, 0.47, 0, 1],
  ['KOSIM', 1.71, 0.98, 5, 0, -1, 3, 5, 1, 1, 0.31, 0, 0], ['ENTIS', 1.75, 1, 1, 1, 2, 2, 0, 4, 6, 0.47, 0, 0], ['JAJANG', 1.67, 0.96, 3, 4, 4, 0, 4, 1, 4, 0.47, 0.44, 0], ['OTONG', 1.78, 1.04, 2, 3, 2, 1, 3, 5, 2, 0.27, 0, 0],
  ['CECEP', 1.77, 1.01, 5, 1, 1, 3, 1, 2, 1, 0.47, 0, 1], ['ODED', 1.7, 0.98, 1, 0, 3, 0, 5, 4, 3, 0.47, 0, 0], ['TATANG', 1.64, 0.96, 4, 4, 0, 1, 0, 1, 7, 0.29, 0, 0], ['ENGKOS', 1.84, 1.03, 3, 0, 2, 1, 2, 5, 6, 0.47, 0.5, 0],
  ['NANANG', 1.8, 1.02, 2, 1, 4, 0, 4, 3, 4, 0.47, 0, 0], ['DUDUNG', 1.72, 1.05, 4, 2, -1, 3, 1, 0, 1, 0.3, 0, 1], ['JAJA', 1.74, 0.98, 1, 3, 1, 2, 3, 4, 2, 0.47, 0, 0], ['ADENG', 1.66, 0.96, 5, 4, 3, 3, 5, 2, 0, 0.27, 0, 0]]];
const NAMA = {
  2: 'MAT_RAI HASAN BUDIN SAMSUL RIDOI TOHIR FAISOL MARZUKI JUNAEDI SAHRUL ZAINI MUNIR HALIM ROFIQ ANWAR SUBUR',
  3: 'DAENG BASO RUSLI TAJUDDIN ILHAM ARSYAD NASIR HAMZAH LATIF SYAMSU AKBAR JUFRI MANSUR KADIR YUNUS FIRMAN',
  4: 'BONAR TOGAR SAHAT PARLIN MARULI HOTMA POLTAK TIGOR RAMLAN JONTI SABAR GANDA LAMHOT MARTUA UCOK BINSAR',
  5: 'KETUT WAYAN GEDE NYOMAN PUTU KADEK KOMANG DARMA SURYA BAGUS AGUNG MANGKU RAI DEWA ARYA SUDANA',
};
const ORANG_WASIT = ['PAK RT', 1.74, 1.06, 3, 2, 0, 1, 2, 5, 5, 0.47, 0, 0];

const acak = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }; // 0..1, selalu sama untuk angka yang sama
const POSISI = ['', 'KP', 'BK', 'BK', 'BT', 'BT', 'GL', 'SY', 'GL', 'PY', 'GS', 'SY', 'KP', 'BT', 'GL', 'SY', 'PY'];
export const PERAN = { KP: 'Kiper', BK: 'Bek sayap', BT: 'Bek tengah', GL: 'Gelandang', GS: 'Gelandang serang', SY: 'Sayap', PY: 'Penyerang' };
function rupa(k, num) {
  if (LAMA[k]) return LAMA[k][num - 1];
  const r = (n) => acak(k * 97 + num * 13 + n * 5.3), pilih = (n, a) => a[Math.floor(r(n) * a.length) % a.length], pos = POSISI[num], besar = pos === 'KP' || pos === 'BT' || pos === 'PY', a = pilih(6, [0, 1, 2, 3, 4, 5]);
  return [NAMA[k].split(' ')[num - 1].replace('_', ' '), +((besar ? 1.78 : 1.66) + r(1) * 0.1).toFixed(2), +((besar ? 1.0 : 0.95) + r(2) * 0.06).toFixed(2), pilih(3, [[0, 1, 2, 3], [2, 3, 4, 5], [0, 1, 2, 3], [1, 2, 3, 4]][k - 2]), pilih(4, [0, 1, 2, 3, 4]),
    pilih(5, [-1, 0, 1, 2, 3, 4]), pilih(7, [0, 1, 2, 3, 3, 0, 4]), a, (a + 1 + Math.floor(r(8) * 5)) % 6, pilih(9, [0, 1, 2, 3, 4, 5, 6, 7]), pilih(10, [0.47, 0.47, 0.47, 0.32, 0.27]), pos === 'KP' ? 0.5 : pilih(11, [0, 0, 0, 0.46]), pilih(12, [0, 0, 0, 1])];
}

// Status dasar tiap posisi, urut seperti KUNCI.
const DASAR = {
  KP: [54, 54, 30, 32, 52, 30, 34, 30, 60, 56, 38, 64, 40, 34, 42, 52, 52, 56, 70, 76, 34, 36, 40, 32, 40, 72, 58, 48, 76],
  BK: [76, 75, 50, 54, 62, 48, 50, 58, 71, 65, 74, 68, 62, 54, 69, 71, 74, 71, 67, 71, 72, 71, 71, 72, 63, 68, 79, 70, 70],
  BT: [63, 65, 44, 44, 62, 42, 45, 45, 69, 58, 54, 67, 46, 42, 59, 66, 59, 64, 69, 72, 76, 76, 74, 75, 76, 79, 72, 77, 76],
  GL: [68, 68, 63, 69, 71, 61, 62, 67, 77, 76, 70, 76, 70, 66, 73, 76, 72, 74, 75, 74, 70, 70, 72, 65, 61, 71, 80, 71, 66],
  GS: [73, 72, 73, 74, 73, 70, 72, 76, 78, 80, 75, 75, 77, 74, 79, 80, 79, 75, 75, 75, 50, 50, 54, 44, 52, 61, 73, 55, 61],
  SY: [81, 80, 70, 69, 72, 66, 64, 74, 72, 72, 76, 68, 74, 66, 79, 77, 82, 74, 70, 72, 48, 49, 51, 45, 50, 61, 75, 57, 64],
  PY: [75, 76, 80, 71, 79, 76, 76, 81, 69, 67, 58, 58, 68, 62, 74, 76, 73, 73, 75, 76, 38, 38, 40, 34, 76, 76, 73, 67, 78],
};
const NILAI = { BK: [0.2, 0.02, 0.15, 0.1, 0.4, 0.13], BT: [0.05, 0, 0.1, 0.02, 0.6, 0.23], GL: [0.05, 0.1, 0.4, 0.25, 0.1, 0.1], GS: [0.1, 0.2, 0.35, 0.35, 0, 0], SY: [0.25, 0.2, 0.2, 0.35, 0, 0], PY: [0.15, 0.5, 0.05, 0.15, 0, 0.15] }; // bobot kartu menurut posisi, urut PAC..PHY
const GAYA_POSISI = { KP: ['efisien'], BK: ['pelari', 'efisien', 'hantu', 'lengkap'], BT: ['buldoser', 'efisien', 'jeda'], GL: ['lengkap', 'jeda', 'pesulap', 'buldoser', 'efisien'], GS: ['pesulap', 'penari', 'lengkap', 'jeda'], SY: ['pelari', 'penari', 'pamer', 'kacau', 'pesulap'], PY: ['hantu', 'kacau', 'efisien', 'buldoser'] };
const jepit = (v) => Math.max(25, Math.min(94, Math.round(v)));
const kelompok = Object.fromEntries(Object.entries(STATUS).flatMap(([k, { isi }]) => Object.keys(isi).map((n) => [n, k])));

const enamAngka = (kecil) => Object.fromEntries(Object.entries(STATUS).map(([n, { isi }]) => [n, Math.round(Object.entries(isi).reduce((a, [m, w]) => a + kecil[m] * w, 0))]));
// Pemain yang sama sesudah berlatih: naik = { PAC: 3, ... } menambah semua status kecil dalam kelompok itu, paling tinggi 97.
const nilaiKiper = (v) => Math.round(v.DIV * 0.22 + v.HAN * 0.2 + v.KIC * 0.06 + v.REF * 0.24 + v.SPD * 0.04 + v.POS * 0.24);
export const latihanBagi = (num) => (num === 1 ? STATUS_KIPER : Object.fromEntries(Object.entries(STATUS).map(([g, { nama }]) => [g, nama]))); // yang bisa dilatih dalam karier: enam kelompok status, atau enam status kiper
export function naikkan(p, naik) {
  if (p.posisi === 'KP') { const kartu = Object.fromEntries(Object.entries(p.kartu).map(([g, v]) => [g, Math.max(v, Math.min(97, v + (naik[g] || 0)))])); return { ...p, kartu, kiper: kartu, nilai: nilaiKiper(kartu), s: { ...p.s, ...Object.fromEntries(Object.entries(kartu).map(([g, v]) => [g, (v - 70) / 30])) } }; }
  const kecil = { ...p.kecil }; for (const [g, { isi }] of Object.entries(STATUS)) for (const n in isi) kecil[n] = Math.max(kecil[n], Math.min(97, kecil[n] + (naik[g] || 0)));
  const kartu = enamAngka(kecil); return { ...p, kecil, kartu, nilai: Math.round(Object.values(kartu).reduce((a, v, i) => a + v * NILAI[p.posisi][i], 0)), s: { ...p.s, ...Object.fromEntries(Object.entries(kecil).map(([n, v]) => [n, (v - 70) / 30])) } };
}

// Kartu satu pemain. s: status kecil (dan enam status kiper) dipusatkan pada 0 = 70 dan dibagi 30: itulah yang dibaca aturan permainan.
const orangKidal = (id, num) => num === 3 || num === 11 || acak(id * 9.7 + 4) < 0.16; // bek kiri dan sayap kiri kidal, selebihnya sesekali
const kartu = new Map();
export function pemainAsli(k, num) {
  const id = k * 16 + num; if (kartu.has(id)) return kartu.get(id);
  const T = KAMPUNG[k], pos = POSISI[num], r = (n) => acak(id * 31 + n * 7.7) * 2 - 1, bintang = T.bintang[0] === num, mutu = 3 * r(0) + (num > 11 ? -3 : 0), kecil = {}, kiper = {};
  KUNCI.forEach((n, i) => { const dasar = DASAR[pos][i], g = kelompok[n]; kecil[n] = jepit(dasar + mutu + 5 * r(i + 1) + (T.bias[g] || 0) + (bintang && dasar >= 66 ? 8 : 0)); });
  const kartuKiper = pos === 'KP';
  Object.keys(STATUS_KIPER).forEach((n, i) => { kiper[n] = kartuKiper ? jepit((n === 'SPD' ? 60 : n === 'KIC' ? 70 : 74) + mutu + 5 * r(40 + i) + (T.bias.KP || 0)) : jepit(30 + 5 * r(40 + i)); });
  const enam = enamAngka(kecil), w = NILAI[pos];
  const orang = rupa(k, num), beda = kecil.aks - kecil.kuat;
  const p = {
    k, num, nama: orang[0], tinggi: orang[1], posisi: pos, bintang, kecil, kiper, kartu: kartuKiper ? kiper : enam,
    nilai: kartuKiper ? nilaiKiper(kiper) : Math.round(Object.values(enam).reduce((a, v, i) => a + v * w[i], 0)),
    dribel: bintang ? T.bintang[1] : GAYA_POSISI[pos][Math.floor(acak(id * 3.1) * GAYA_POSISI[pos].length)],
    kaki: orangKidal(id, num) ? -1 : 1, lemah: Math.round((0.15 + 0.7 * acak(id * 5.3 + 2) + (bintang ? 0.15 : 0)) * 5) / 5, // kaki terkuat (1 kanan, -1 kiri) dan mutu kaki satunya
    laju: beda >= 8 && orang[1] < 1.77 ? 'meledak' : beda <= -8 && orang[1] > 1.77 ? 'panjang' : 'rata', // cara berakselerasi
    s: Object.fromEntries([...Object.entries(kecil), ...Object.entries(kiper)].map(([n, v]) => [n, (v - 70) / 30])),
  };
  kartu.set(id, p); return p;
}
// Perpindahan pemain dalam karier. Orang selalu bertukar dengan pemakai nomor yang sama (nomor = posisi), jadi tiap regu tetap lengkap.
// susunan: { nomor: [kampung asal pemakai nomor itu di kampung 0..5] }; nomor yang tidak ditulis masih di kampungnya. Berlaku untuk seluruh halaman; tanpa argumen = susunan asli.
// julukan: { 'kampung-nomor': nama pilihan pengguna }, dipakai pemain legenda dan bintang tim di versus. Selalu lewat rapikanNama: teksnya masuk ke HTML dan bisa datang dari pemain lain.
let susunan = {}, julukan = {};
export function pindahkan(baru = {}, sebutan = {}) { susunan = baru; julukan = sebutan; }
export const rapikanNama = (s) => (typeof s === 'string' ? s : '').slice(0, 60).normalize('NFD').toUpperCase().replace(/[^A-Z0-9 ]/g, '').replace(/ +/g, ' ').trimStart().slice(0, 12);
export const julukkan = (k, num, nama) => { nama = rapikanNama(nama).trim(); return nama ? { [`${k}-${num}`]: nama } : {}; };
const NAMAKU = 'tarkam-nama';
export function namaKu() { try { return rapikanNama(localStorage.getItem(NAMAKU)).trim(); } catch { return ''; } }
export function simpanNama(s) { try { localStorage.setItem(NAMAKU, rapikanNama(s).trim()); } catch { /* tidak apa-apa: namanya berlaku untuk kunjungan ini saja */ } }
const milik = (k, num) => susunan[num]?.[k] ?? k;
export const pemain = (k, num) => { const a = milik(k, num); const p = a === k ? pemainAsli(k, num) : { ...pemainAsli(a, num), k }, nama = julukan[`${k}-${num}`]; return nama ? { ...p, nama } : p; };
export const LAJU = { meledak: 'Meledak', panjang: 'Langkah panjang', rata: 'Rata' };
export const regu = (k) => Array.from({ length: 16 }, (_, i) => pemain(k, i + 1));
export const rupaPemain = (k, num) => { if (k < 0) return ORANG_WASIT; const r = rupa(milik(k, num), num), nama = julukan[`${k}-${num}`]; return nama ? [nama, ...r.slice(1)] : r; };
// Nilai kampung di layar pilih tim: serang, tengah, tahan, dari sebelas pertama.
export function nilaiKampung(k) {
  const rata = (nums) => Math.round(nums.reduce((a, n) => a + pemain(k, n).nilai, 0) / nums.length);
  return { SERANG: rata([7, 9, 11]), TENGAH: rata([6, 8, 10]), TAHAN: rata([1, 2, 3, 4, 5]) };
}
