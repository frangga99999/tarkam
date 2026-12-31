// Celetukan komentator lewat corong TOA. Kunci: jenis kejadian, lalu siapa pelakunya (0 = Anda, 1 = lawan).
const KATA = {
  mulai: [['Cek, cek... satu dua. Selamat sore, warga! Bola digulirkan!', 'Yang parkir motor di depan gawang, tolong dipindah!']],
  trip: [
    ['Disapu bersih! Bolanya dapat, orangnya juga dapat.', 'Tekel keras! Wasit lagi minum es teh.', 'Aduh, itu tekel apa bajak sawah?'],
    ['Kena tekel! Bangun, Mas, bangun!', 'Digebrak dari samping! Sandal penonton sampai lepas.', 'Waduh, terguling! Rumputnya ikut kecabut.'],
  ],
  hit: [
    ['Lho, kok malah mukul?!', 'Ini bola apa tinju, Pak?', 'Wasit pura-pura tidak lihat, saudara-saudara!', 'Satu bogem mentah! Jangan ditiru, adik-adik.'],
    ['Dibalas! Waduh, dibalas!', 'Kena bogem! Tolong Pak Hansip bersiap.', 'Sabar, Mas, sabar... ini cuma tarkam.'],
  ],
  stomp: [
    ['Sudah jatuh, diinjak pula!', 'Aduh! Itu orang, Mas, bukan keset!', 'Ibu-ibu, tutup mata anaknya dulu!'],
    ['Pemain kita diinjak! Mana hansipnya?!', 'Keroyokan itu namanya!'],
  ],
  fly: [
    ['Ciaaat! Tendangan terbang!', 'Ini kungfu apa sepak bola, Pak?', 'Terbang, saudara-saudara! Tiketnya beli di mana?', 'Akrobat! Rombongan sirkus lewat!'],
    ['Awas! Kampung sebelah terbang!', 'Tendangan melayang! Dari padepokan mana itu?', 'Jurus apa lagi itu? Menunduk, Mas!'],
  ],
  lepas: [
    ['Yah, kontrolnya kejauhan!', 'Bolanya mental. Sepatunya pinjaman, mungkin.'],
    ['Lepas! Ayo, disambar!', 'Kampung sebelah salah kontrol!'],
  ],
  offside: [
    ['Offside! Kecepatan start, Mas!', 'Bendera naik. Eh, itu sapu ijuk, tapi tetap offside!'],
    ['Offside! Mereka mencuri start!', 'Tidak sah! Hakim garisnya masih melek.'],
  ],
  foul: [
    ['Priiit! Pelanggaran kita. Jangan protes, Mas.', 'Wasit meniup peluit. Tumben dia lihat.'],
    ['Priiit! Pelanggaran kampung sebelah!', 'Nah, itu baru wasit! Bola untuk kita.'],
  ],
  lolos: [
    ['Wasit sedang mengikat tali sepatu. Aman!', 'Tidak ada peluit! Wasitnya lihat ke warung.'],
    ['Wasit! Lihat ke sini, Wasit!', 'Dibiarkan! Dibayar berapa itu wasitnya?'],
  ],
  advantage: [['Main terus! Wasit memberi keuntungan.'], ['Lanjut! Bola masih di kampung sebelah.']],
  silang: [
    ['Umpan silang! Kotak penalti ramai seperti pasar!', 'Dikirim ke tengah! Siapa yang nyundul?'],
    ['Awas, umpan silang! Kiper, buka mata!', 'Bola dikirim dari sayap! Jaga orangnya!'],
  ],
  silangawal: [['Dikirim dari jauh! Beknya belum sempat berbaris!', 'Umpan silang lebih awal, langsung ke jantung pertahanan!'], ['Awas, dikirim dari jauh! Mundur, mundur!']],
  silangmendatar: [['Bola keras menyusur mulut gawang! Tinggal sontek!', 'Mendatar ke depan gawang! Ada yang menyambut?'], ['Bola liar di depan gawang kita! Buang!']],
  silangtarik: [['Ditarik ke belakang! Ada yang menunggu!'], ['Ditarik mundur, awas pelari kedua!']],
  sundulterbang: [['Sundulan terbang! Giginya masih utuh?', 'Menjatuhkan diri demi bola! Laundry siap-siap!'], ['Sundulan terbang kampung sebelah! Nekat betul!']],
  sundultukik: [['Disundul menukik ke tanah!', 'Dipantulkan! Kiper paling benci bola begini!'], ['Sundulan menukik! Awas, Kiper!']],
  sundullirik: [['Cuma dilirik pakai pelipis!', 'Dibelokkan tipis ke tiang jauh!'], ['Dibelokkan tipis! Licin betul kepalanya!']],
  sundullob: [['Disundul melambung! Kipernya kejauhan jajan!'], ['Kiper kita maju kejauhan, bolanya lewat atas!']],
  sundulsalto: [['SALTO! Pinggangnya terbuat dari apa itu?', 'Tendangan salto! Tukang urut, siap-siap!'], ['Salto dari kampung sebelah! Gila betul!']],
  sundulmundur: [['Disentil ubun-ubun! Matanya di belakang kepala!'], ['Disundul ke belakang! Licik!']],
  sundulsapu: [['Disapu pakai kepala! Aman!', 'Buang! Jidatnya jidat besi!'], ['Dibuang jauh pakai kepala.']],
  kartu: [
    ['Kartu kuning untuk pemain kita! Kuningnya bekas bungkus nasi.', 'Kuning! Jangan melawan, Mas, nanti panjang.'],
    ['Kartu kuning kampung sebelah! Rasakan!', 'Kuning! Cuma kuning? Ya sudahlah.'],
  ],
  merah: [['Lho, cuma kuning? Itu harusnya merah! Penonton mulai berdiri!'], ['Cuma kuning?! Itu merah, Wasit! Merah!']],
  amukpemain: [['Penonton turun! Mereka mengejar pemain kita! Lari, Mas!', 'Waduh, warga masuk lapangan! Sandal beterbangan!']],
  amukwasit: [['Penonton tidak terima! Wasitnya dikejar! Hansip, tolong hansip!', 'Lari, Pak Wasit! Warga turun semua!']],
  amukayam: [['Lho, ayam siapa itu? Tangkap, Mas, itu punya Bu RT!', 'Ada ayam masuk lapangan! Bukan pemain pengganti!']], bubartangkap: [['Dapat! Malam ini Bu RT batal masak opor!']], bubarlepas: [['Ayamnya kabur ke kebun. Sudahlah, main bola lagi!']],
  amukkambing: [['Awas! Hadiah juara satunya lepas! Menyingkir!', 'Kambing panitia mengamuk! Jangan pakai rompi merah!']], bubarluput: [['Kambingnya kehabisan tenaga. Lincah betul!']], bubardiseruduk: [['Kambing satu, pemain kosong!']], seruduk: [['Diseruduk! Tandukannya lebih bagus dari penyerang kita!']],
  amukjoget: [['Tarik, Mang! Semua joget dulu!', 'Siapa yang menyetel dangdut? Ya sudah, sekalian goyang!']], bubargoyang: [['Asyik! Badan segar lagi, lanjut main!']], bubarsepi: [['Lagunya habis. Kurang goyang, Mas!']],
  amuksandal: [['Hujan sandal! Menunduk, Mas!', 'Sandal beterbangan! Yang merasa kehilangan, ambil di pos ronda!']], bubarbersih: [['Tidak satu pun kena! Belut kalah licin!']], sandal: [['Kena sandal! Ukuran empat puluh dua!', 'Pletak! Itu sandal Pak Lurah!']],
  bubarmenang: [['Warganya kapok semua! Jagoan kampung betul!']], bubarroboh: [['Sudah, sudah! Hansip datang, warga dibubarkan!']], bubarlolos: [['Lolos! Warganya kehabisan napas, kembali ke warung.']],
  selip: [['Terpeleset sandalnya sendiri!', 'Dikecoh! Warga mencium rumput!']],
  aduMulai: [['Adu penalti! Yang jantungan silakan ke warung dulu!', 'Penalti! Kipernya sudah baca doa!']],
  half: [['Turun minum! Es teh dan gorengan sudah siap.', 'Babak pertama selesai. Silakan jajan dulu, warga.']],
  full: [['Selesai! Terima kasih, warga. Sampahnya jangan ditinggal.', 'Bubar! Yang kalah mencuci rompi.']],
  save: [
    ['Ditepis! Kiper kita sarapannya nasi uduk dua bungkus.', 'Aman! Kiper kita bangun juga akhirnya.'],
    ['Aduh, ditepis kiper sebelah!', 'Sudah pas di pojok, masih kena juga!'],
  ],
  out: [
    ['Bolanya masuk kebun singkong!', 'Keluar! Tolong, Dik, bolanya dilempar balik.'],
    ['Bola keluar. Awas kena gerobak bakso!', 'Keluar lagi, untung tidak masuk sumur.'],
  ],
  banting: [
    ['Dibanting! Ini lapangan bola, bukan sasana gulat!', 'Gedebuk! Tanahnya sampai retak, saudara-saudara!', 'Diangkat, dibanting! Tukang angkut beras, rupanya.'],
    ['Pemain kita dibanting! Panggil tukang urut!', 'Waduh, terbang sebentar lalu mendarat.'],
  ],
  sambar: [['Kepalanya disambar dari belakang! Mukanya mencium lapangan!', 'Jebret! Dari belakang, tanpa permisi!'], ['Pemain kita disambar dari belakang! Curang, tapi indah.', 'Aduh, giginya cek dulu, Mas!']],
  tangkis: [['Ditepis! Sekarang giliran dia yang kaget!', 'Tangkisan rapi, murid pencak silat ini!'], ['Pukulan kita ditepis! Awas balasannya!']],
  pingsan: [['Pingsan! Kipasi pakai koran!', 'Matanya berputar! Minyak kayu putih, cepat!'], ['Pemain kita pingsan! Siapa bawa teh manis?', 'Bangun, Mas, masih babak ini juga!']],
  ko: [['K.O.! Habis nyawanya! Panggil gerobak!'], ['Pemain kita K.O.! Cadangan, copot sarungmu, masuk!']],
  juruslari: [['Terbang! Anginnya sampai ke warung!', 'Jurus apa itu?! Topi Pak RT ikut terbang!'], ['Awas, lawannya terbang!', 'Merunduk! Merunduk!']],
  tepis: [
    ['Lolos dari cengkeraman! Licin seperti belut.'],
    ['Gagal membanting! Lawannya makan singkong dua piring.'],
  ],
  rebut: [
    ['Dicuri! Halus sekali.', 'Bolanya disodok, dapat!'],
    ['Aduh, dicopet bolanya!', 'Hati-hati, Mas, dompetnya juga.'],
  ],
  ganti: [
    ['Pergantian pemain! Yang keluar langsung ke warung.', 'Tenaga baru masuk, baru selesai panen.'],
    ['Kampung sebelah mengganti pemain.'],
  ],
  pamungkas: [
    ['Dia mengumpulkan tenaga dalam!', 'Mundur semua! Jurus rahasia keluar!'],
    ['Awas! Kampung sebelah punya jurus!', 'Lindungi gawang! Pegangan tiang!'],
  ],
  duel: [['Ditahan kipernya! Adu tenaga di depan gawang!', 'Dorong terus! Jangan mau kalah!'], ['Kiper kita menahan jurusnya! Tahan, tahan!', 'Adu tenaga! Lampu balai desa sampai kedip-kedip!']],
  tembus: [['Kipernya terpental! Jebol!', 'Tidak kuat dia menahan!'], ['Aduh, kiper kita terpental!']],
  tangkisjurus: [['Ditangkis! Jurus lawan mentah di tangan kiper kita!', 'Kiper kita sarapan apa tadi pagi?!'], ['Kipernya menepis jurus itu! Luar biasa!']],
  setrum: [['Kesetrum! Jangan dipegang, nanti ikut nempel!', 'Rambutnya sampai berdiri!'], ['Pemain kita kesetrum! Matikan sekringnya!']],
  jurusjauh: [['Dari daerah sendiri?! Nekat betul!', 'Jauh sekali! Bisa terbang ke sawah itu!'], ['Mereka menembak dari sana? Tenang, masih jauh!']],
  ledak: [['Duaaar! Kaca warung Bu Tini pecah semua!'], ['Duaaar! Ada yang bawa petasan?!']],
  badai: [
    ['Angin puting beliung! Jemuran, jemuran!'],
    ['Pusaran angin! Pegangan pohon pisang!'],
  ],
  padam: [
    ['Jurusnya ditelan angin!'],
    ['Yah, jurus kita dihisap pusaran!'],
  ],
  gocek: [
    ['Aduhai, digocek! Pinggangnya karet.', 'Ditipu mentah-mentah! Bannya bocor alus.', 'Lawannya masih mencari bola di saku celana!', 'Kanan apa kiri? Ternyata lewat!'],
    ['Wah, pemain kita dikibuli!', 'Digocek! Ayo bangun, jangan bengong.'],
  ],
  pelangi: [
    ['Pelangi! Bolanya lewat atas kepala!', 'Astaga, dicungkil pakai tumit! Sirkus dari mana ini?', 'Bola terbang, bek kita cuma bisa menatap langit!'],
    ['Lawan main pelangi! Kepala kita dilewati!', 'Dilangkahi lewat udara! Jangan melongo!'],
  ],
  jitu: [['Pas di tengah! Ini pasti jadi!', 'Timing-nya sempurna, seperti tukang bakso lewat!'], ['Pas!']],
  angkat: [['Bolanya diangkat sendiri! Mau dihajar di udara!', 'Dicungkil! Awas, bakal ada voli!']],
  minta: [['Dia minta bola! Oper, Mas, jangan pelit!', 'Angkat tangan, tanda kosong. Atau mau izin pulang?']],
  block: [
    ['Dia menangkis! Rupanya rajin latihan silat.', 'Ditangkis! Sudah hafal sama jurus kampung kita.'],
    ['Ditangkis! Belajar silat di mana itu?', 'Tidak mempan, saudara-saudara!'],
  ],
  dodge: [
    ['Dilompati! Lincah seperti belalang.', 'Tekelnya lewat di bawah kaki. Kotor semua celananya!'],
    ['Dilompati! Lincah seperti belalang.'],
  ],
  goal: [
    ['Goool! Kampung kita meledak!', 'Masuk! Warung Bu RT gratis es teh... katanya.', 'Goool! Gawang bambunya sampai bergoyang!'],
    ['Kebobolan! Kipernya habis begadang ronda.', 'Kampung sebelah mencetak gol. Tenang, masih sore.'],
  ],
};
const PENTING = { aduMulai: 5, duel: 5, tembus: 5, tangkisjurus: 5, setrum: 3, jurusjauh: 5, amukayam: 5, amukkambing: 5, amukjoget: 5, amuksandal: 5, bubartangkap: 5, bubarlepas: 5, bubarluput: 5, bubardiseruduk: 5, bubargoyang: 5, bubarsepi: 5, bubarbersih: 5, seruduk: 3, sandal: 2, merah: 5, amukpemain: 5, amukwasit: 5, bubarmenang: 5, bubarroboh: 5, bubarlolos: 5, kartu: 4, silang: 2, silangawal: 2, silangmendatar: 2, silangtarik: 2, sundulterbang: 3, sundultukik: 2, sundullirik: 2, sundullob: 3, selip: 3, goal: 4, full: 4, half: 4, ledak: 4, pamungkas: 4, jitu: 4, badai: 3, padam: 3, ganti: 3, banting: 3, offside: 3, foul: 3, hit: 2, trip: 2, stomp: 2, fly: 2 };

// say(kejadian, pelaku): kalimat acak yang tidak mengulang kalimat terakhir. Kejadian biasa tidak memotong kalimat penting.
export function createCommentator(el, random = Math.random, ucap = null) { // ucap(teks, penting): dibacakan juga kalau ada
  let left = 0, level = 0;
  const last = {};
  return {
    say(type, who = 0) {
      const lines = KATA[type]?.[who], rank = PENTING[type] || 1;
      if (!lines || (left > 1.6 && rank <= level)) return;
      let i = Math.floor(random() * lines.length);
      if (lines.length > 1 && i === last[type + who]) i = (i + 1) % lines.length;
      last[type + who] = i; left = 3.4; level = rank;
      el.textContent = lines[i]; el.parentNode.classList.add('on'); ucap?.(lines[i], rank);
    },
    update(dt) { if (left > 0 && (left -= dt) <= 0) { level = 0; el.parentNode.classList.remove('on'); } },
  };
}
