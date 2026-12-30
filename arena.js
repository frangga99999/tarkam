// Dua lapangan yang bisa dipilih. Berkas ini hanya data, supaya layar pilihan tidak perlu memuat adegannya. Warna langit, laut, dan tanah dalam satuan linear.
export const ARENA = [
  {
    kunci: 'sawah', nama: 'Desa Karangsenja', ket: 'Siang terik di antara sawah, genteng merah, dan gunung', warna: ['#4f93d8', '#5d8a3a'],
    matahari: [-18, 17, 16], sinar: [0xffe2b8, 3.9], langit: [0xa9c9f2, 0x8f6c48, 0.75], kabut: 0xddd0bb, tebal: 0.0027, warga: [1, 1, 1],
    kubah: { bawah: [.21, .44, .80], atas: [.055, .20, .56], pijar: [.42, .20, .03], surya: [1, .70, .38], awanTerang: [1.35, 1.18, .98], awanGelap: [.60, .62, .72], tepi: [.5, .3, .12], hawa: [.34, .46, .66] },
    rumput: [1, 1, 1], tanah: null, jalur: 'pw.x',
  },
  {
    kunci: 'pantai', nama: 'Pesisir Tanjung Camar', ket: 'Senja di tepi laut, perahu nelayan, dan lampu pasar malam', warna: ['#f2894b', '#1f6f7d'], laut: true,
    matahari: [-20, 11.5, -7], sinar: [0xffbe7c, 4.6], langit: [0x9db4ee, 0xa5774a, 1.05], kabut: 0xf0a978, tebal: 0.0017, warga: [1.10, .90, .74],
    kubah: { bawah: [.30, .25, .47], atas: [.030, .085, .31], pijar: [.80, .20, -.10], surya: [1.5, .62, .20], awanTerang: [1.55, .74, .46], awanGelap: [.36, .25, .42], tepi: [.8, .28, .05], hawa: [.50, .30, .42] },
    rumput: [.84, 1.16, .74], tanah: [1.62, 1.36, .84], jalur: 'pw.y',
    spanduk: { atas: ['#0c8f9e', '#065564'], judul: 'PESTA LAUT ANTAR KAMPUNG', piala: 'PIALA CAMAR 2026', kaki: 'LAPANGAN PASIR TANJUNG CAMAR   ·   SETIAP SENJA   ·   PIALA BERGILIR + 2 KERANJANG IKAN' },
    iklan: { 2: ['KOPERASI NELAYAN CAMAR JAYA', 'Jaring · Solar · Es Balok'], 4: ['ES BALOK TANJUNG BEKU', 'Ikan Segar, Hati Dingin'], 8: ['JAGA SPORTIVITAS, DILARANG TAWURAN', 'Panitia Piala Camar 2026'], 9: ['PEMUDA OMBAK GEDE', 'Main Keras, Tetap Waras'], 11: ['PANITIA PIALA CAMAR 2026', 'Pendaftaran & Pengaduan'], 15: ['IKAN ASAP MAK SIRIP', 'Harum Sampai Dermaga'], 18: ['BENGKEL PERAHU PAK LUNAS', 'Tambal · Cat · Dempul'], 24: ['SELAMAT DATANG PARA JAGOAN', 'Dari Warga Tanjung Camar'], 25: ['GARAM KRISTAL TANJUNG', 'Asinnya Jujur'] },
  },
];
export const arenaSah = (n) => (Number.isInteger(n) && ARENA[n] ? n : 0);
