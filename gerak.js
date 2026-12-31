// Gerak pemain: klip Blender dicampur menurut laju asli, telapak menapak di tanah, jari dan otot dihitung dari pose.
import * as THREE from 'three';
import { GOCEK } from './game.js';

// Gerakan sekali jalan. masuk/keluar: waktu paruh peralihan (detik); tapak: telapak dikunci ke tanah; atas: badan atas saja; ulang: berputar terus; fase: langkah saat kembali berlari;
// awal: langkah yang paling cocok saat masuk. Kalau langkahnya berlawanan, klip dicerminkan: menendang, menekel, dan melompat dengan kaki yang sedang siap.
// tangan: [detik, kiri, kanan] sikap jari mulai saat itu.
const ONCE = {
  kick: { masuk: 0.04, keluar: 0.07, tapak: true, fase: 0.55, tangan: [[0, 'mekar', 'setengah']] }, strike: { masuk: 0.03, keluar: 0.05, tapak: true, awal: 0.93, fase: 0.5, tangan: [[0, 'mekar', 'setengah']] },
  pass: { masuk: 0.045, keluar: 0.07, tapak: true, awal: 0.93, fase: 0.55, tangan: [[0, 'mekar', 'setengah'], [0.3, 'lemas', 'lemas']] }, tumit: { masuk: 0.04, keluar: 0.07, tapak: true, awal: 0.9, fase: 0.55, tangan: [[0, 'mekar', 'lemas']] },
  umpan: { masuk: 0.045, keluar: 0.08, tapak: true, awal: 0.93, fase: 0.55, tangan: [[0, 'mekar', 'setengah'], [0.5, 'lemas', 'lemas']] }, plesing: { masuk: 0.045, keluar: 0.08, tapak: true, awal: 0.93, fase: 0.55, tangan: [[0, 'mekar', 'setengah'], [0.45, 'lemas', 'lemas']] }, drive: { masuk: 0.04, keluar: 0.07, tapak: true, awal: 0.93, fase: 0.55, tangan: [[0, 'mekar', 'kepal'], [0.45, 'setengah', 'setengah']] },
  // Bertahan dan bantingan. banting & dibanting adalah sepasang klip yang waktunya sama.
  sodok: { masuk: 0.035, keluar: 0.08, tapak: true, fase: 0.5, tangan: [[0, 'mekar', 'mekar']] }, bahu: { masuk: 0.04, keluar: 0.1, atas: true, tangan: [[0, 'kepal', 'kepal']] }, dorong: { masuk: 0.03, keluar: 0.09, tapak: true, fase: 0, tangan: [[0, 'rata', 'rata'], [0.3, 'lemas', 'lemas']] },
  raih: { masuk: 0.05, keluar: 0.09, tapak: true, fase: 0.5, tangan: [[0, 'mekar', 'mekar'], [0.2, 'genggam', 'genggam']] }, banting: { masuk: 0.05, keluar: 0.1, tapak: true, fase: 0, tangan: [[0, 'genggam', 'genggam'], [0.98, 'mekar', 'mekar'], [1.3, 'lemas', 'lemas']] }, bantingb: { masuk: 0.05, keluar: 0.1, tapak: true, fase: 0, tangan: [[0, 'genggam', 'genggam'], [0.98, 'mekar', 'mekar'], [1.3, 'lemas', 'lemas']] },
  dibanting: { masuk: 0.06, keluar: 0.09, fase: 0.6, baring: [1.14, 1.42], tangan: [[0, 'mekar', 'mekar'], [0.3, 'genggam', 'genggam'], [0.72, 'mekar', 'mekar'], [0.94, 'rata', 'rata'], [1.3, 'rata', 'lemas'], [2, 'lemas', 'lemas']] }, dibantingb: { masuk: 0.06, keluar: 0.08, fase: 0.6, baring: [1.04, 1.2], tangan: [[0, 'mekar', 'mekar'], [0.88, 'rata', 'rata'], [1.7, 'lemas', 'lemas']] },
  tackle: { masuk: 0.03, keluar: 0.08, awal: 0.3, fase: 0.6, tangan: [[0, 'mekar', 'mekar'], [0.09, 'rata', 'mekar'], [0.72, 'lari', 'lari']] }, punch: { masuk: 0.03, keluar: 0.08, tapak: true, fase: 0, tangan: [[0, 'kepal', 'kepal']] },
  trip: { masuk: 0.035, keluar: 0.08, fase: 0.6, baring: [0.48, 0.6], tangan: [[0, 'mekar', 'mekar'], [0.24, 'rata', 'rata'], [1.1, 'lemas', 'lemas']] }, fall: { masuk: 0.03, keluar: 0.09, fase: 0.6, baring: [0.8, 1.1], tangan: [[0, 'mekar', 'mekar'], [0.44, 'rata', 'rata'], [0.78, 'rata', 'lemas'], [1.66, 'lemas', 'lemas']] },
  // Jurus. Pukulan sambungan memotong klip sebelumnya di tengah jalan; sambungannya diredam splice().
  jab: { masuk: 0.02, keluar: 0.07, tapak: true, fase: 0, tangan: [[0, 'kepal', 'kepal']] }, hook: { masuk: 0.035, keluar: 0.08, tapak: true, fase: 0, tangan: [[0, 'kepal', 'kepal']] }, upper: { masuk: 0.035, keluar: 0.09, tapak: true, fase: 0, tangan: [[0, 'kepal', 'kepal']] },
  lunge: { klip: 'punch', masuk: 0.04, keluar: 0.09, tapak: true, fase: 0, tangan: [[0, 'kepal', 'kepal']] }, flykick: { masuk: 0.04, keluar: 0.1, fase: 0.6, tangan: [[0, 'mekar', 'mekar'], [0.6, 'setengah', 'setengah']] },
  // Tendangan terbang (gerak_terbang.py). Telapak mengunci sendiri ke tanah begitu mendarat.
  samping: { masuk: 0.04, keluar: 0.1, tapak: true, fase: 0.6, tangan: [[0, 'kepal', 'kepal'], [0.58, 'mekar', 'mekar'], [0.86, 'lari', 'lari']] }, guntingudara: { masuk: 0.04, keluar: 0.1, tapak: true, fase: 0.6, tangan: [[0, 'setengah', 'setengah'], [0.24, 'bilah', 'bilah'], [0.6, 'mekar', 'mekar'], [0.88, 'lari', 'lari']] },
  lututterbang: { masuk: 0.035, keluar: 0.1, tapak: true, fase: 0.6, tangan: [[0, 'mekar', 'mekar'], [0.19, 'genggam', 'genggam'], [0.42, 'setengah', 'setengah']] }, putarudara: { masuk: 0.04, keluar: 0.1, fase: 0.6, tangan: [[0, 'kepal', 'kepal'], [0.36, 'bilah', 'bilah'], [0.64, 'mekar', 'mekar'], [0.98, 'lari', 'lari']] },
  salto: { masuk: 0.04, keluar: 0.1, fase: 0.6, tangan: [[0, 'mekar', 'mekar'], [0.2, 'genggam', 'genggam'], [0.38, 'mekar', 'mekar'], [0.98, 'lari', 'lari']] }, dropkick: { masuk: 0.04, keluar: 0.09, fase: 0.6, tangan: [[0, 'setengah', 'setengah'], [0.22, 'mekar', 'mekar'], [0.5, 'rata', 'rata'], [1.1, 'lemas', 'lemas']] },
  stomp: { masuk: 0.05, keluar: 0.08, tapak: true, fase: 0.5, tangan: [[0, 'setengah', 'setengah']] }, gpunch: { masuk: 0.05, keluar: 0.09, tapak: true, fase: 0, tangan: [[0, 'kepal', 'kepal'], [0.1, 'genggam', 'kepal']] },
  // Pukulan dan tendangan jarak dekat (gerak_tarung.py). Yang berputar tidak menapak: telapaknya ikut berputar bersama badan.
  badan: { masuk: 0.03, keluar: 0.08, tapak: true, fase: 0, tangan: [[0, 'kepal', 'kepal']] }, siku: { masuk: 0.03, keluar: 0.08, tapak: true, fase: 0, tangan: [[0, 'kepal', 'kepal']] }, overhand: { masuk: 0.035, keluar: 0.09, tapak: true, fase: 0, tangan: [[0, 'kepal', 'kepal']] }, balik: { masuk: 0.035, keluar: 0.09, fase: 0, tangan: [[0, 'kepal', 'kepal']] },
  betis: { masuk: 0.035, keluar: 0.09, tapak: true, fase: 0.5, tangan: [[0, 'kepal', 'setengah']] }, lutut: { masuk: 0.035, keluar: 0.09, tapak: true, fase: 0.5, tangan: [[0, 'mekar', 'mekar'], [0.12, 'genggam', 'genggam'], [0.34, 'setengah', 'setengah']] }, depan: { masuk: 0.035, keluar: 0.09, tapak: true, fase: 0.5, tangan: [[0, 'setengah', 'setengah']] },
  sabit: { masuk: 0.035, keluar: 0.09, tapak: true, fase: 0.5, tangan: [[0, 'kepal', 'setengah']] }, putar: { masuk: 0.035, keluar: 0.1, fase: 0.5, tangan: [[0, 'setengah', 'setengah']] },
  // Gerak silat (gerak_silat.py).
  tangkis: { masuk: 0.035, keluar: 0.1, tapak: true, fase: 0, tangan: [[0, 'kepal', 'kepal']] }, tangkiskena: { masuk: 0.015, keluar: 0.08, tapak: true, fase: 0, tangan: [[0, 'kepal', 'kepal']] }, tepisan: { masuk: 0.02, keluar: 0.09, tapak: true, fase: 0, tangan: [[0, 'rata', 'kepal'], [0.4, 'kepal', 'kepal']] },
  upperkiri: { masuk: 0.035, keluar: 0.09, tapak: true, fase: 0, tangan: [[0, 'kepal', 'kepal']] }, upperganda: { masuk: 0.035, keluar: 0.1, tapak: true, fase: 0, tangan: [[0, 'kepal', 'kepal']] }, upperputar: { masuk: 0.035, keluar: 0.1, fase: 0, tangan: [[0, 'kepal', 'kepal']] }, upperlompat: { masuk: 0.03, keluar: 0.1, fase: 0.6, tangan: [[0, 'kepal', 'kepal'], [0.72, 'mekar', 'mekar']] },
  sambar: { masuk: 0.05, keluar: 0.1, fase: 0.6, tangan: [[0, 'genggam', 'genggam'], [0.8, 'rata', 'mekar'], [1.2, 'lemas', 'lemas']] }, disambar: { masuk: 0.05, keluar: 0.08, fase: 0.6, baring: [1.02, 1.18], tangan: [[0, 'mekar', 'mekar'], [0.84, 'rata', 'rata'], [1.6, 'lemas', 'lemas']] },
  lututmaut: { masuk: 0.035, keluar: 0.1, tapak: true, fase: 0.6, tangan: [[0, 'mekar', 'mekar'], [0.16, 'kepal', 'kepal'], [0.6, 'mekar', 'mekar']] }, tornado: { masuk: 0.04, keluar: 0.1, fase: 0.6, tangan: [[0, 'kepal', 'kepal'], [0.4, 'bilah', 'bilah'], [0.8, 'mekar', 'mekar']] }, guntingatas: { masuk: 0.04, keluar: 0.1, fase: 0.6, tangan: [[0, 'mekar', 'mekar'], [0.2, 'bilah', 'bilah'], [0.7, 'mekar', 'mekar']] },
  // Akibatnya. baring: [dari, sampai] bagian klip saat tergeletak, diregangkan kalau korban lebih lama bangun.
  flinch: { masuk: 0.02, keluar: 0.1, atas: true, tangan: [[0, 'mekar', 'mekar']] }, stagger: { masuk: 0.03, keluar: 0.1, tapak: true, fase: 0.1, tangan: [[0, 'mekar', 'mekar'], [0.3, 'mekar', 'lemas']] },
  blown: { masuk: 0.025, keluar: 0.09, fase: 0.6, baring: [0.84, 1.1], tangan: [[0, 'mekar', 'mekar'], [0.42, 'rata', 'rata'], [0.86, 'rata', 'lemas'], [1.66, 'lemas', 'lemas']] },
  // Cara roboh menurut tendangan terbangnya (gerak_jatuh.py).
  terpelanting: { masuk: 0.025, keluar: 0.09, fase: 0.6, baring: [0.98, 1.12], tangan: [[0, 'mekar', 'mekar'], [0.4, 'rata', 'rata'], [0.86, 'rata', 'lemas'], [1.66, 'lemas', 'lemas']] }, kaku: { masuk: 0.025, keluar: 0.09, fase: 0.6, baring: [0.98, 1.12], tangan: [[0, 'mekar', 'mekar'], [0.5, 'rata', 'rata'], [0.86, 'rata', 'lemas'], [1.66, 'lemas', 'lemas']] }, terpuntir: { masuk: 0.025, keluar: 0.09, fase: 0.6, baring: [0.98, 1.12], tangan: [[0, 'mekar', 'mekar'], [0.42, 'rata', 'rata'], [0.86, 'rata', 'lemas'], [1.66, 'lemas', 'lemas']] }, terduduk: { masuk: 0.025, keluar: 0.09, fase: 0.6, baring: [0.98, 1.12], tangan: [[0, 'mekar', 'mekar'], [0.3, 'rata', 'rata'], [0.86, 'rata', 'lemas'], [1.66, 'lemas', 'lemas']] }, terguling: { masuk: 0.025, keluar: 0.09, fase: 0.6, baring: [0.98, 1.12], tangan: [[0, 'mekar', 'mekar'], [0.6, 'rata', 'rata'], [0.86, 'rata', 'lemas'], [1.66, 'lemas', 'lemas']] },
  terjungkal: { masuk: 0.025, keluar: 0.09, fase: 0.6, baring: [1.02, 1.14], tangan: [[0, 'mekar', 'mekar'], [0.9, 'rata', 'rata'], [1.8, 'lemas', 'lemas']] }, tersungkur: { masuk: 0.025, keluar: 0.09, fase: 0.6, baring: [0.98, 1.12], tangan: [[0, 'mekar', 'mekar'], [0.84, 'rata', 'rata'], [1.8, 'lemas', 'lemas']] },
  curl: { masuk: 0.04, keluar: 0.09, fase: 0.6, tangan: [[0, 'mekar', 'mekar'], [1.06, 'rata', 'lemas'], [1.66, 'lemas', 'lemas']] }, curlp: { masuk: 0.04, keluar: 0.09, fase: 0.6, tangan: [[0, 'mekar', 'mekar'], [1, 'rata', 'rata'], [1.6, 'lemas', 'lemas']] },
  // Menerima bola. Sambil berlari hanya badan atasnya yang dipakai (lari: nama gantinya, '' = tidak ada).
  trap: { masuk: 0.04, keluar: 0.09, tapak: true, lari: '', tangan: [[0, 'lemas', 'lemas']] }, thigh: { masuk: 0.03, keluar: 0.09, tapak: true, lari: '', tangan: [[0, 'mekar', 'mekar']] }, chest: { masuk: 0.03, keluar: 0.09, tapak: true, lari: 'dada', tangan: [[0, 'mekar', 'mekar']] }, dada: { klip: 'chest', masuk: 0.03, keluar: 0.09, atas: true, tangan: [[0, 'mekar', 'mekar']] },
  // batas: di atas laju ini (m/s) kaki tetap berlari dan hanya badan atasnya yang menyambut.
  sol: { masuk: 0.04, keluar: 0.09, tapak: true, lari: '', tangan: [[0, 'mekar', 'lemas'], [0.3, 'lemas', 'lemas']] }, luarkaki: { masuk: 0.04, keluar: 0.08, tapak: true, lari: 'sambut', batas: 4.4, fase: 0.05, tangan: [[0, 'mekar', 'mekar'], [0.3, 'lari', 'lari']] }, buka: { masuk: 0.04, keluar: 0.08, tapak: true, lari: 'sambut', batas: 4.4, fase: 0.05, tangan: [[0, 'mekar', 'mekar'], [0.3, 'lari', 'lari']] }, sambut: { klip: 'luarkaki', masuk: 0.04, keluar: 0.1, atas: true, tangan: [[0, 'mekar', 'mekar'], [0.3, 'lari', 'lari']] },
  jemput: { masuk: 0.035, keluar: 0.09, tapak: true, lari: 'sambut', batas: 5, tangan: [[0, 'mekar', 'mekar']] }, kura: { masuk: 0.035, keluar: 0.09, tapak: true, lari: 'sambut', batas: 3.4, tangan: [[0, 'mekar', 'mekar'], [0.34, 'lemas', 'lemas']] }, kepala: { masuk: 0.03, keluar: 0.09, tapak: true, lari: 'dahi', batas: 2.6, tangan: [[0, 'setengah', 'setengah'], [0.3, 'mekar', 'mekar']] }, dahi: { klip: 'kepala', masuk: 0.03, keluar: 0.1, atas: true, tangan: [[0, 'setengah', 'setengah']] },
  // Bangkit (gerak_bangkit.py), dipilih pilihBangkit(). Berbalik arah saat berlari tanpa bola.
  lenting: { masuk: 0.05, keluar: 0.09, fase: 0.6, tangan: [[0, 'mekar', 'mekar'], [0.12, 'rata', 'rata'], [0.42, 'mekar', 'mekar'], [0.8, 'lemas', 'lemas']] }, satulutut: { masuk: 0.06, keluar: 0.09, fase: 0.6, tangan: [[0, 'rata', 'lemas'], [0.36, 'rata', 'genggam'], [0.6, 'lemas', 'genggam'], [1, 'lemas', 'lemas']] }, dudukrusuk: { masuk: 0.07, keluar: 0.1, fase: 0.6, tangan: [[0, 'rata', 'rata'], [0.7, 'rata', 'genggam'], [1.15, 'rata', 'lemas']] },
  dorongbangkit: { masuk: 0.05, keluar: 0.09, fase: 0.6, tangan: [[0, 'rata', 'rata'], [0.46, 'mekar', 'mekar'], [0.7, 'lemas', 'lemas']] }, merangkak: { masuk: 0.07, keluar: 0.1, fase: 0.6, tangan: [[0, 'rata', 'rata'], [0.76, 'rata', 'genggam'], [1.06, 'mekar', 'lemas']] },
  putarbalik: { masuk: 0.085, keluar: 0.08, tapak: true, fase: 0.39, tangan: [[0, 'mekar', 'mekar'], [0.32, 'lari', 'lari']] },
  block: { masuk: 0.03, keluar: 0.07, atas: true, tangan: [[0, 'mekar', 'mekar']] }, hop: { masuk: 0.035, keluar: 0.05, tapak: true, awal: 0.15, fase: 0.5, tangan: [[0, 'mekar', 'mekar']] },
  // Umpan silang dan sundulan (gerak_udara.py).
  silang: { masuk: 0.045, keluar: 0.08, tapak: true, awal: 0.93, fase: 0.55, tangan: [[0, 'mekar', 'setengah'], [0.5, 'lemas', 'lemas']] }, sundultukik: { masuk: 0.035, keluar: 0.07, tapak: true, fase: 0.5, tangan: [[0, 'mekar', 'mekar'], [0.24, 'kepal', 'kepal'], [0.5, 'lemas', 'lemas']] },
  sundullirik: { masuk: 0.035, keluar: 0.07, tapak: true, fase: 0.5, tangan: [[0, 'setengah', 'mekar']] }, sundulsapu: { masuk: 0.035, keluar: 0.07, tapak: true, fase: 0.5, tangan: [[0, 'setengah', 'setengah'], [0.2, 'mekar', 'mekar']] }, sundulterbang: { masuk: 0.03, keluar: 0.09, fase: 0.6, tangan: [[0, 'mekar', 'mekar'], [0.3, 'rata', 'rata'], [1.2, 'lemas', 'lemas']] },
  // Cara menyentuh bola saat menembak, salto, dan sundulan tambahan (gerak_tembak.py).
  sontek: { masuk: 0.05, keluar: 0.08, tapak: true, awal: 0.93, fase: 0.55, tangan: [[0, 'mekar', 'setengah'], [0.4, 'lemas', 'lemas']] }, tukik: { masuk: 0.045, keluar: 0.08, tapak: true, awal: 0.93, fase: 0.55, tangan: [[0, 'mekar', 'kepal'], [0.45, 'setengah', 'setengah']] }, punggung: { masuk: 0.045, keluar: 0.08, tapak: true, awal: 0.93, fase: 0.55, tangan: [[0, 'mekar', 'setengah'], [0.4, 'lemas', 'lemas']] },
  trivela: { masuk: 0.045, keluar: 0.08, tapak: true, awal: 0.93, fase: 0.55, tangan: [[0, 'mekar', 'setengah'], [0.42, 'lemas', 'lemas']] }, colek: { masuk: 0.03, keluar: 0.07, tapak: true, awal: 0.93, fase: 0.55, tangan: [[0, 'mekar', 'setengah']] }, voli: { masuk: 0.045, keluar: 0.08, tapak: true, awal: 0.93, fase: 0.55, tangan: [[0, 'mekar', 'mekar'], [0.45, 'lemas', 'lemas']] },
  saltobola: { masuk: 0.04, keluar: 0.1, fase: 0.6, tangan: [[0, 'mekar', 'mekar'], [0.5, 'rata', 'rata'], [1.05, 'mekar', 'mekar']] }, sundulberdiri: { masuk: 0.04, keluar: 0.08, tapak: true, fase: 0.5, tangan: [[0, 'setengah', 'setengah'], [0.24, 'kepal', 'kepal'], [0.45, 'lemas', 'lemas']] },
  sundulredam: { masuk: 0.035, keluar: 0.08, tapak: true, fase: 0.5, tangan: [[0, 'mekar', 'mekar']] }, sundulmundur: { masuk: 0.035, keluar: 0.08, tapak: true, fase: 0.5, tangan: [[0, 'mekar', 'mekar']] },
  // Selingan saat berdiri jauh dari bola (gerak_diam.py).
  betulkaos: { masuk: 0.12, keluar: 0.12, tapak: true, tangan: [[0, 'lemas', 'lemas'], [0.3, 'genggam', 'genggam'], [1.4, 'lemas', 'lemas']] }, kauskaki: { masuk: 0.12, keluar: 0.12, tapak: true, tangan: [[0, 'lemas', 'lemas'], [0.5, 'genggam', 'genggam'], [1.5, 'lemas', 'lemas']] }, regangpaha: { masuk: 0.12, keluar: 0.12, tapak: true, tangan: [[0, 'mekar', 'lemas'], [0.7, 'mekar', 'genggam'], [2.2, 'lemas', 'lemas']] },
  lapkeringat: { masuk: 0.12, keluar: 0.12, atas: true, tangan: [[0, 'lemas', 'setengah'], [1.1, 'lemas', 'mekar'], [1.4, 'lemas', 'lemas']] }, tepukan: { masuk: 0.12, keluar: 0.12, atas: true, tangan: [[0, 'rata', 'rata'], [1.3, 'lemas', 'lemas']] }, loncatkecil: { masuk: 0.1, keluar: 0.1, tapak: true, tangan: [[0, 'setengah', 'setengah']] }, putarbahu: { masuk: 0.12, keluar: 0.12, tapak: true, tangan: [[0, 'setengah', 'lemas']] },
  header: { masuk: 0.035, keluar: 0.06, tapak: true, fase: 0.5, tangan: [[0, 'setengah', 'setengah']] }, throw: { masuk: 0.05, keluar: 0.09, tapak: true, siap: 0.25, tangan: [[0, 'genggam', 'genggam'], [0.55, 'mekar', 'mekar'], [0.8, 'lemas', 'lemas']] },
  catch: { masuk: 0.03, keluar: 0.1, tapak: true, tangan: [[0, 'mekar', 'mekar'], [0.2, 'genggam', 'genggam']] }, dive: { masuk: 0.03, keluar: 0.09, tangan: [[0, 'mekar', 'mekar'], [0.66, 'genggam', 'genggam']] },
  terbang: { masuk: 0.03, keluar: 0.09, tangan: [[0, 'mekar', 'mekar'], [0.84, 'genggam', 'genggam']] }, jatuh: { masuk: 0.025, keluar: 0.09, tangan: [[0, 'mekar', 'mekar'], [0.5, 'genggam', 'genggam']] }, bangun: { masuk: 0.05, keluar: 0.12, tangan: [[0, 'rata', 'lemas'], [0.36, 'mekar', 'mekar']] }, bangunbola: { masuk: 0.05, keluar: 0.12, tangan: [[0, 'genggam', 'genggam']] },
  pungut: { masuk: 0.05, keluar: 0.12, tapak: true, tangan: [[0, 'mekar', 'mekar'], [0.27, 'genggam', 'genggam']] }, lompat: { masuk: 0.04, keluar: 0.12, tangan: [[0, 'mekar', 'mekar'], [0.32, 'genggam', 'genggam']] },
  gulir: { masuk: 0.06, keluar: 0.1, tapak: true, tangan: [[0, 'genggam', 'genggam'], [0.42, 'lemas', 'mekar'], [0.7, 'lemas', 'lemas']] }, lempar: { masuk: 0.06, keluar: 0.1, tapak: true, tangan: [[0, 'genggam', 'genggam'], [0.18, 'mekar', 'genggam'], [0.42, 'setengah', 'mekar'], [0.7, 'lemas', 'lemas']] }, punt: { masuk: 0.06, keluar: 0.1, tapak: true, tangan: [[0, 'genggam', 'genggam'], [0.28, 'mekar', 'mekar'], [0.8, 'lemas', 'lemas']] },
  // Gerak tipu (gerak_giring.py). Ditulis untuk keluar ke kiri; akhiran R = dicerminkan. fase: kaki mana yang sedang mendarat saat kembali berlari.
  gunting: { masuk: 0.05, keluar: 0.08, tapak: true, fase: 0.05, tangan: [[0, 'mekar', 'setengah'], [0.3, 'mekar', 'mekar'], [0.6, 'lari', 'lari']] }, tipu: { masuk: 0.05, keluar: 0.08, tapak: true, fase: 0.03, tangan: [[0, 'mekar', 'lemas'], [0.36, 'lari', 'mekar']] },
  elastis: { masuk: 0.045, keluar: 0.08, tapak: true, fase: 0, tangan: [[0, 'mekar', 'mekar'], [0.42, 'lari', 'lari']] }, potong: { masuk: 0.05, keluar: 0.08, tapak: true, fase: 0.96, tangan: [[0, 'mekar', 'rata'], [0.34, 'lari', 'lari']] },
  tarik: { masuk: 0.085, keluar: 0.09, tapak: true, fase: 0.1, tangan: [[0, 'mekar', 'mekar'], [0.5, 'lari', 'lari']] }, dorongbola: { masuk: 0.065, keluar: 0.07, tapak: true, fase: 0.93, tangan: [[0, 'lari', 'lari'], [0.2, 'bilah', 'bilah']] },
  luar: { masuk: 0.045, keluar: 0.08, tapak: true, fase: 0.05, tangan: [[0, 'mekar', 'mekar'], [0.3, 'lari', 'lari']] },
  pelangi: { masuk: 0.05, keluar: 0.09, tapak: true, fase: 0.05, tangan: [[0, 'mekar', 'setengah'], [0.36, 'mekar', 'mekar'], [0.66, 'lari', 'lari']] },
  henti: { masuk: 0.09, keluar: 0.08, tapak: true, fase: 0.85, tangan: [[0, 'mekar', 'lemas'], [0.42, 'mekar', 'mekar'], [0.7, 'bilah', 'bilah']] }, kecoh: { masuk: 0.05, keluar: 0.09, tapak: true, fase: 0.1, tangan: [[0, 'mekar', 'mekar']] }, minta: { masuk: 0.08, keluar: 0.14, atas: true, tangan: [[0, 'rata', 'mekar'], [0.7, 'lemas', 'lemas']] },
  // Wasit.
  wtunjuk: { masuk: 0.07, keluar: 0.14, atas: true, tangan: [[0, 'lemas', 'genggam'], [0.45, 'rata', 'genggam'], [1.2, 'lemas', 'lemas']] }, watas: { masuk: 0.07, keluar: 0.14, atas: true, tangan: [[0, 'lemas', 'genggam'], [0.6, 'lemas', 'rata'], [1.7, 'lemas', 'lemas']] }, wtiup: { klip: 'wtunjuk', masuk: 0.07, keluar: 0.14, atas: true, tangan: [[0, 'lemas', 'genggam'], [0.45, 'rata', 'genggam'], [1.1, 'lemas', 'lemas']] }, wlanjut: { masuk: 0.07, keluar: 0.14, atas: true, tangan: [[0, 'rata', 'rata']] }, wbahu: { masuk: 0.08, keluar: 0.14, atas: true, tangan: [[0, 'mekar', 'mekar'], [1, 'lemas', 'lemas']] },
  wkartu: { masuk: 0.07, keluar: 0.14, atas: true, tangan: [[0, 'lemas', 'genggam'], [0.72, 'lemas', 'genggam'], [0.98, 'tunjuk', 'genggam'], [1.7, 'lemas', 'lemas']] },
  // Penonton yang mengamuk dan yang dikejarnya: badan atas saja, kakinya tetap berlari.
  joget: { masuk: 0.16, keluar: 0.16, tapak: true, ulang: true, tangan: [[0, 'jempol', 'jempol']] }, marah: { masuk: 0.12, keluar: 0.14, atas: true, ulang: true, tangan: [[0, 'kepal', 'kepal']] }, takut: { masuk: 0.1, keluar: 0.14, atas: true, ulang: true, tangan: [[0, 'mekar', 'mekar']] },
  // Menerima bola tinggi, menggesek, menjepit (gerak_dewa.py); memegang dan menahan bola.
  dadaloncat: { masuk: 0.03, keluar: 0.09, lari: 'dada', batas: 5, tangan: [[0, 'mekar', 'mekar'], [0.4, 'lemas', 'lemas']] }, kuraloncat: { masuk: 0.035, keluar: 0.09, tapak: true, lari: 'sambut', batas: 3.6, tangan: [[0, 'mekar', 'mekar'], [0.4, 'lemas', 'lemas']] },
  gesek: { masuk: 0.04, keluar: 0.09, tapak: true, lari: 'sambut', batas: 3.4, tangan: [[0, 'mekar', 'mekar'], [0.36, 'lemas', 'lemas']] }, jepit: { masuk: 0.035, keluar: 0.08, tapak: true, lari: 'sambut', batas: 4.6, fase: 0.05, tangan: [[0, 'mekar', 'mekar'], [0.3, 'lari', 'lari']] },
  atur: { masuk: 0.12, keluar: 0.14, atas: true, tangan: [[0, 'rata', 'rata'], [1.2, 'lemas', 'lemas']] }, arah: { masuk: 0.1, keluar: 0.14, atas: true, tangan: [[0, 'tunjuk', 'lemas'], [1.1, 'lemas', 'lemas']] },
  kpantul: { masuk: 0.08, keluar: 0.1, atas: true, tangan: [[0, 'genggam', 'genggam'], [0.22, 'rata', 'rata'], [0.6, 'genggam', 'genggam']] }, ktunjuk: { masuk: 0.08, keluar: 0.1, atas: true, tangan: [[0, 'genggam', 'genggam'], [0.24, 'genggam', 'rata'], [1, 'genggam', 'genggam']] },
  // Jurus pamungkas.
  ptapi: { masuk: 0.06, keluar: 0.1, fase: 0, tangan: [[0, 'mekar', 'mekar'], [0.6, 'kepal', 'kepal'], [1.15, 'mekar', 'mekar'], [1.6, 'rata', 'rata'], [2.05, 'lemas', 'lemas']] }, phapi: { masuk: 0.06, keluar: 0.1, fase: 0, tangan: [[0, 'mekar', 'mekar'], [0.7, 'kepal', 'kepal'], [1.8, 'mekar', 'kepal'], [2.2, 'lemas', 'lemas']] },
  pdewa: { masuk: 0.06, keluar: 0.12, fase: 0, tangan: [[0, 'mekar', 'mekar'], [0.56, 'genggam', 'genggam'], [2.62, 'mekar', 'mekar'], [3.5, 'rata', 'rata'], [4.2, 'bilah', 'kepal'], [5.1, 'mekar', 'kepal']] },
  ptopan: { masuk: 0.06, keluar: 0.1, fase: 0, tangan: [[0, 'mekar', 'mekar'], [0.5, 'bilah', 'bilah'], [0.9, 'kepal', 'kepal'], [1.4, 'bilah', 'bilah']] }, papi: { masuk: 0.06, keluar: 0.1, fase: 0, tangan: [[0, 'kepal', 'kepal'], [0.8, 'mekar', 'mekar'], [1.3, 'kepal', 'kepal']] }, pseribu: { masuk: 0.06, keluar: 0.1, fase: 0.5, tangan: [[0, 'mekar', 'mekar'], [1, 'bilah', 'bilah'], [1.2, 'mekar', 'mekar'], [1.7, 'lemas', 'lemas']] },
  plaser: { masuk: 0.06, keluar: 0.1, fase: 0, tangan: [[0, 'rata', 'kepal'], [1.2, 'bilah', 'kepal']] }, patom: { masuk: 0.06, keluar: 0.1, fase: 0, tangan: [[0, 'mekar', 'mekar'], [1.2, 'kepal', 'kepal'], [1.6, 'mekar', 'mekar']] }, pbadai: { masuk: 0.06, keluar: 0.12, fase: 0, tangan: [[0, 'bilah', 'bilah'], [0.86, 'rata', 'rata'], [1.4, 'lemas', 'lemas']] },
  // Jurus kiper, kesetrum, dua selebrasi (gerak_duel.py).
  ktapak: { masuk: 0.06, keluar: 0.12, fase: 0, tangan: [[0, 'mekar', 'mekar'], [0.42, 'mekar', 'rata'], [3.3, 'mekar', 'mekar']] }, kpusaran: { masuk: 0.06, keluar: 0.12, fase: 0, tangan: [[0, 'mekar', 'mekar'], [0.5, 'kepal', 'mekar'], [3.3, 'mekar', 'mekar']] },
  ktinjuapi: { masuk: 0.06, keluar: 0.12, fase: 0, tangan: [[0, 'mekar', 'mekar'], [0.14, 'kepal', 'kepal'], [3.3, 'mekar', 'mekar']] }, kseributinju: { masuk: 0.06, keluar: 0.12, fase: 0, tangan: [[0, 'mekar', 'mekar'], [0.14, 'kepal', 'kepal'], [3.3, 'mekar', 'mekar']] },
  setrum: { masuk: 0.03, keluar: 0.12, fase: 0, tangan: [[0, 'mekar', 'mekar'], [1.5, 'lemas', 'lemas']] }, luncur: { masuk: 0.1, keluar: 0.12, fase: 0, ulang: true, tangan: [[0, 'kepal', 'kepal'], [0.4, 'mekar', 'mekar'], [1.6, 'kepal', 'kepal'], [2.8, 'mekar', 'mekar']] }, jungkir: { masuk: 0.08, keluar: 0.12, fase: 0, ulang: true, tangan: [[0, 'mekar', 'mekar'], [0.36, 'genggam', 'genggam'], [0.7, 'mekar', 'mekar'], [1.2, 'kepal', 'kepal'], [1.86, 'jempol', 'jempol']] },
  celebrate: { masuk: 0.08, keluar: 0.12, ulang: true, tangan: [[0, 'kepal', 'kepal'], [1.72, 'mekar', 'mekar'], [2.45, 'mekar', 'tunjuk']] }, dejected: { masuk: 0.16, keluar: 0.12, tapak: true, ulang: true, tangan: [[0, 'lemas', 'lemas']] },
};
// Cara bangkit menurut keadaan akhir jatuhnya, rasa sakit, dan sisa waktu tergeletak: yang segar melenting, yang babak belur bangun tertatih. null = bangkit bawaan klip jatuhnya.
const TELUNGKUP = ['trip', 'terjungkal', 'tersungkur', 'curlp', 'dibantingb', 'disambar'], DEMPET = 1.2; // DEMPET: klip bangkit boleh dipercepat paling banyak sekian kali
export function pilihBangkit(jatuh, sakit, sisa, undi, lama) {
  const calon = (TELUNGKUP.includes(jatuh) ? [['dorongbangkit', 1.4 - 1.6 * sakit], ['merangkak', 0.3 + 1.6 * sakit]] : [['lenting', 1 - 1.5 * sakit], ['satulutut', 1], ['dudukrusuk', 0.2 + 1.8 * sakit]]).concat([[null, 0.5]]).filter(([n, w]) => w > 0 && (!n || lama(n) <= sisa * DEMPET));
  let r = undi * calon.reduce((a, [, w]) => a + w, 0); return calon.find(([, w]) => (r -= w) <= 0)?.[0] ?? null;
}
const { clamp, damp, lerp } = THREE.MathUtils, TAU = Math.PI * 2, RAD = Math.PI / 180, G = 9.8, { sin, cos, exp, hypot, atan2, abs, min, max } = Math;
const wrap = (a) => atan2(sin(a), cos(a)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Pose = satu larik: kuaternion lokal 21 tulang inti lalu letak panggul, dalam sumbu Blender (kiri +x, depan -y, atas +z). Badan bawah di depan, badan atas di belakang, supaya bisa dicampur terpisah.
const both = (...b) => ['L', 'R'].flatMap((s) => b.map((n) => n + s));
const CORE = ['hips', ...both('thigh', 'shin', 'foot', 'toe'), 'spine', 'chest', 'neck', 'head', ...both('clav', 'arm', 'fore', 'hand')];
const N = CORE.length, LEGS = [1, 5], UPPER = 9, HEAD = 12, ARMS = [13, 17], POS = N * 4, SIZE = POS + 3, FPS = 60; // LEGS: nomor paha; betis, telapak, ujung kaki menyusul. ARMS: belikat; lengan atas, lengan bawah, tangan menyusul
const vec = (x, y, z) => new THREE.Vector3(x, y, z), quat = () => new THREE.Quaternion();
const X = vec(1, 0, 0), Y = vec(0, 1, 0), Z = vec(0, 0, 1), UPRIGHT = quat().setFromAxisAngle(X, Math.PI / 2), LEVEL = UPRIGHT.clone().invert();
const HEEL = vec(0, 0.048, -0.086), BALL = vec(0, 0, -0.026), TIP = vec(0, -0.085, -0.022); // titik sol: dua yang terakhir terhadap ruas ujung kaki
const q1 = quat(), q2 = quat(), q3 = quat(), v1 = vec();

// Sikap jari, derajat: tekuk pangkal & tengah untuk telunjuk, tengah, manis, kelingking; bentang; jempol: menyeberangi telapak, merapat, tekuk pangkal, tekuk ujung.
const TANGAN = {
  lemas: [12, 20, 17, 25, 21, 29, 25, 31, 0, 8, 4, 8, 14], lari: [36, 54, 42, 60, 46, 63, 48, 62, -1.1, 24, 8, 16, 30], setengah: [44, 64, 49, 70, 53, 72, 55, 70, -1.3, 28, 4, 12, 36], bilah: [3, 8, 5, 10, 8, 12, 12, 16, -1.4, 8, 14, 2, 6],
  jempol: [84, 106, 86, 107, 87, 106, 86, 102, -1.9, -10, -10, -6, -10], kepal: [86, 108, 88, 109, 89, 108, 88, 104, -1.9, 44, -14, 36, 88], rata: [-9, -10, -9, -11, -9, -11, -10, -11, 0.5, -8, -6, -4, -8], mekar: [3, 12, 3, 11, 5, 13, 7, 16, 1.1, -10, -14, 0, 8], genggam: [14, 26, 15, 26, 17, 28, 20, 28, 0.9, 16, -14, 8, 12], tunjuk: [-2, 0, 86, 107, 88, 107, 87, 103, -1.5, 46, -8, 34, 84],
};
const JARI = ['index', 'middle', 'ring', 'pinky'], BUKA = [-7.5, -1.7, 4.6, 12];

// Pendaratan dan tolakan kaki di klip langkah patah dalam satu-dua bingkai; dihaluskan melingkar (tapis binomial) supaya betis dan pergelangan mengalir. Telapak tetap dikunci ke tanah oleh plant().
const LANGKAH = ['walk', 'jog', 'run', 'sprint', 'pacu', 'rem', 'giring', 'giringlari'], HALUS = 3;
function halus(data, n) {
  const from = LEGS[0] * 4, to = UPPER * 4, wide = to - from; // hanya tulang kaki
  for (let r = 0; r < HALUS; r++) {
    const lama = new Float32Array(n * wide); for (let i = 0; i < n; i++) for (let k = 0; k < wide; k++) lama[i * wide + k] = data[i * SIZE + from + k];
    for (let i = 0; i <= n; i++) {
      const a = ((i + n - 1) % n) * wide, b = (i % n) * wide, c = ((i + 1) % n) * wide;
      for (let k = 0; k < wide; k += 4) {
        const s = (j) => (lama[j + k] * lama[b + k] + lama[j + k + 1] * lama[b + k + 1] + lama[j + k + 2] * lama[b + k + 2] + lama[j + k + 3] * lama[b + k + 3] < 0 ? -1 : 1), sa = s(a), sc = s(c), o = i * SIZE + from + k;
        for (let j = k; j < k + 4; j++) data[o + j - k] = (sa * lama[a + j] + 2 * lama[b + j] + sc * lama[c + j]) / 4;
        unit(data, o);
      }
    }
  }
}
// Klip disalin menjadi bingkai rata 60 per detik supaya bisa dicampur dan disambung bebas; cukup sekali untuk semua pemain.
export function readClips(gltf) {
  if (gltf.userData.clips) return gltf.userData.clips;
  const clips = gltf.userData.clips = {};
  for (const { name, duration, tracks } of gltf.animations) {
    const n = Math.round(duration * FPS), data = new Float32Array((n + 1) * SIZE);
    for (const track of tracks) {
      const [bone, prop] = track.name.split('.'), b = CORE.indexOf(bone), rot = prop === 'quaternion';
      if (b < 0 || (!rot && !(b === 0 && prop === 'position'))) continue;
      const f = track.createInterpolant();
      for (let i = 0; i <= n; i++) {
        const at = i * SIZE + (rot ? b * 4 : POS), v = f.evaluate(min(i / FPS, duration));
        if (!rot) { data[at] = v[0]; data[at + 1] = -v[2]; data[at + 2] = v[1]; continue; }
        q1.fromArray(v); if (b === 0) q1.premultiply(UPRIGHT);
        if (i && q1.dot(q2.fromArray(data, at - SIZE)) < 0) q1.set(-q1.x, -q1.y, -q1.z, -q1.w);
        q1.toArray(data, at);
      }
    }
    if (LANGKAH.includes(name)) halus(data, n);
    clips[name] = { n, data, time: duration };
  }
  return clips;
}
const unit = (a, i) => { const k = 1 / Math.sqrt(a[i] * a[i] + a[i + 1] * a[i + 1] + a[i + 2] * a[i + 2] + a[i + 3] * a[i + 3]); a[i] *= k; a[i + 1] *= k; a[i + 2] *= k; a[i + 3] *= k; };
// Kurva Catmull-Rom antarbingkai: halus juga saat klip diregangkan. x: 0..1 sepanjang klip; from..to: tulang yang dibaca (letak panggul ikut tulang 0).
function sample(out, { n, data }, x, loop, from = 0, to = N) {
  x *= n; const i = min(Math.floor(x), loop ? n : n - 1), u = x - i, at = (k) => (loop ? (k + n) % n : clamp(k, 0, n)) * SIZE, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
  const wa = u * (u * (2 - u) - 1) / 2, wb = (u * u * (3 * u - 5) + 2) / 2, wc = u * (u * (4 - 3 * u) + 1) / 2, wd = u * u * (u - 1) / 2;
  for (let k = from * 4; k < to * 4; k++) out[k] = wa * data[a + k] + wb * data[b + k] + wc * data[c + k] + wd * data[d + k];
  for (let k = from * 4; k < to * 4; k += 4) unit(out, k);
  if (!from) for (let k = POS; k < SIZE; k++) out[k] = wa * data[a + k] + wb * data[b + k] + wc * data[c + k] + wd * data[d + k];
}
function mix(out, a, b, w, from = 0, to = N) {
  for (let k = from * 4; k < to * 4; k += 4) {
    const s = a[k] * b[k] + a[k + 1] * b[k + 1] + a[k + 2] * b[k + 2] + a[k + 3] * b[k + 3] < 0 ? -w : w;
    for (let j = k; j < k + 4; j++) out[j] = a[j] * (1 - w) + b[j] * s;
    unit(out, k);
  }
  if (!from) for (let k = POS; k < SIZE; k++) out[k] = lerp(a[k], b[k], w);
}
// Cermin kiri-kanan.
function flip(a) {
  for (let k = 0; k < POS; k += 4) { a[k + 1] *= -1; a[k + 2] *= -1; }
  for (const l of [LEGS[0], ARMS[0]]) for (let k = l * 4; k < l * 4 + 16; k++) { const t = a[k]; a[k] = a[k + 16]; a[k + 16] = t; }
  a[POS] *= -1;
}
// Vektor putar <-> kuaternion.
function toTurn(q, v) { const s = hypot(q.x, q.y, q.z), k = (q.w < 0 ? -2 : 2) * (s < 1e-6 ? 1 : atan2(s, abs(q.w)) / s); return v.set(q.x * k, q.y * k, q.z * k); }
function fromTurn(v, q) { const a = v.length(), k = a < 1e-6 ? 0.5 : sin(a / 2) / a; return q.set(v.x * k, v.y * k, v.z * k, cos(a / 2)); }
// Pegas teredam kritis: [nilai, laju] mengejar tujuan tanpa melewatinya dan tanpa patah.
function spring(s, goal, w, dt) { const j = s[0] - goal, e = exp(-w * dt), t = (s[1] + w * j) * dt; s[0] = goal + (j + t) * e; s[1] = (s[1] - w * t) * e; return s[0]; }
// Pegas yang masih berayun (redam < 1): untuk bagian badan dan kain yang menyusul, melewati tujuannya sedikit, lalu tenang.
function ayun(s, goal, w, redam, dt) { s[1] += (w * w * (goal - s[0]) - 2 * redam * w * s[1]) * dt; s[0] += s[1] * dt; return s[0]; }
// Separuh putaran; dan urai q = ayunan * puntiran terhadap sumbu: mengembalikan sudut puntiran, ayunannya ditulis ke out.
const half = (q) => { const s = q.w < 0 ? -1 : 1; return q.set(q.x * s, q.y * s, q.z * s, q.w * s + 1).normalize(); }, qt0 = quat();
function untwist(q, axis, out) {
  let t = q.x * axis.x + q.y * axis.y + q.z * axis.z, w = q.w; if (w < 0) { t = -t; w = -w; }
  const l = Math.sqrt(t * t + w * w) || 1; t /= l; w /= l; out.copy(q).multiply(qt0.set(-axis.x * t, -axis.y * t, -axis.z * t, w)); return 2 * atan2(t, w);
}

// Jari dan tulang pembantu satu pemain: semua dihitung dari pose inti, jadi benar juga saat klip dicampur atau kaki digeser ke tanah.
function createFlesh(bone, bones) {
  const sides = ['L', 'R'].map((s, i) => {
    const b = (n) => bone(n + s), leg = LEGS[i], arm = ARMS[i], dir = (n) => bones[n].position.clone().normalize(), a = dir(arm + 3), across = b('pinky1').position.clone().sub(b('index1').position), palm = vec().crossVectors(a, across).multiplyScalar(i ? -1 : 1).normalize();
    const out = vec().crossVectors(palm, a).multiplyScalar(i ? -1 : 1), bend = vec().crossVectors(a, palm); // out: ke arah kelingking; bend: sumbu menekuk ke telapak
    const fingers = JARI.map((n, k) => { const j = [1, 2, 3].map((m) => b(n + m)), axis = j[1].position.clone().normalize(); return { j, axis: vec().crossVectors(axis, palm).normalize(), spread: (BUKA[k] * RAD) * (i ? -1 : 1) }; });
    const thumb = [1, 2, 3].map((m) => b(`thumb${m}`)), face = palm.clone().multiplyScalar(0.62).addScaledVector(out, 0.78), axes = [1, 2].map((m) => vec().crossVectors(thumb[m].position, face).normalize());
    return { i, leg, arm, bend, palm, fingers, thumb, tuck: a.clone().multiplyScalar(i ? 1 : -1), thumbAxes: [axes[0], axes[1], axes[1]], now: Float32Array.from(TANGAN.lemas), shown: new Float32Array(13).fill(99),
      along: { arm: dir(arm + 2), fore: a, thigh: dir(leg + 1), shin: dir(leg + 2) }, kneecap: b('patella').position.clone(),
      ...Object.fromEntries(['delt', 'armTw', 'bicep', 'elbow', 'foreTwA', 'foreTwB', 'wrist', 'hip', 'thighTw', 'knee', 'patella', 'calf', 'shinTw', 'ankle'].map((n) => [n, b(n)])) };
  });
  // Bobot kulit berpindah lewat tulang-tulang ini: separuh tekukan di tiap sendi, puntiran yang dibagi rata sepanjang ruas, otot yang mengembang saat menekuk.
  function muscles(pose) {
    for (const s of sides) {
      const at = (b) => q1.fromArray(pose, b * 4); let a, bend;
      a = untwist(at(s.arm + 1), s.along.arm, q2); s.delt.quaternion.copy(half(q3.copy(q2))); s.armTw.quaternion.copy(q2).multiply(q3.setFromAxisAngle(s.along.arm, a * 0.45));
      half(at(s.arm + 2)); s.elbow.quaternion.copy(q1); bend = 1 - q1.w; s.bicep.scale.setScalar(1 + bend * 0.9); s.elbow.scale.setScalar(1 + bend * 0.15); // siku yang menekuk tidak menciut
      a = untwist(at(s.arm + 3), s.along.fore, q2); s.foreTwA.quaternion.setFromAxisAngle(s.along.fore, a * 0.34); s.foreTwB.quaternion.setFromAxisAngle(s.along.fore, a * 0.72); s.wrist.quaternion.copy(half(q2)).multiply(q3.setFromAxisAngle(s.along.fore, a * 0.95));
      a = untwist(at(s.leg), s.along.thigh, q2); s.hip.quaternion.copy(half(q3.copy(q2))); s.thighTw.quaternion.copy(q2).multiply(q3.setFromAxisAngle(s.along.thigh, a * 0.5));
      half(at(s.leg + 1)); s.knee.quaternion.copy(q1); s.patella.quaternion.copy(q1); bend = 1 - q1.w; // tempurung meluncur turun ke lekuk paha saat lutut menekuk
      s.patella.position.set(0, -0.05 * bend, -0.03 * bend).applyQuaternion(q1).add(s.kneecap);
      a = untwist(at(s.leg + 2), s.along.shin, q2); s.shinTw.quaternion.setFromAxisAngle(s.along.shin, a * 0.5); s.calf.scale.setScalar(1 + bend * 0.45 + 0.12 * max(0, q2.x)); s.ankle.quaternion.copy(half(q2)).multiply(q3.setFromAxisAngle(s.along.shin, a * 0.85));
    }
  }
  // goal: sikap kiri dan kanan. Jari menyusul dengan sedikit kelambatan; bounce menambah ayunan kecil yang merambat dari telunjuk ke kelingking.
  function fingers(goal, dt, beat, bounce, fine) {
    const e = 1 - exp(-21 * dt);
    for (const s of sides) {
      const g = goal[s.i], n = s.now; let far = 0;
      for (let k = 0; k < 13; k++) { n[k] += (g[k] - n[k]) * e; far = max(far, abs(n[k] - s.shown[k])); }
      if (!fine && far < 2) continue; // dari jauh jari cukup diperbarui saat sikapnya berubah
      s.shown.set(n); const wave = (k) => (fine ? bounce * (sin(2 * TAU * beat + s.i * 2.6 - 0.5 * k) + 0.5 * sin(TAU * beat + s.i * Math.PI - 0.4 * k)) : 0);
      s.fingers.forEach(({ j, axis, spread }, k) => {
        const a = n[k * 2] + wave(k), b = n[k * 2 + 1] + 1.3 * wave(k + 1);
        j[0].quaternion.setFromAxisAngle(s.bend, a * RAD).multiply(q1.setFromAxisAngle(s.palm, spread * n[8])); j[1].quaternion.setFromAxisAngle(axis, b * RAD); j[2].quaternion.setFromAxisAngle(axis, b * (0.55 + 0.0018 * max(0, b)) * RAD);
      });
      const [t1, t2, t3] = s.thumb, w = 0.5 * wave(2);
      t1.quaternion.setFromAxisAngle(s.tuck, (n[9] + w) * RAD).multiply(q1.setFromAxisAngle(s.thumbAxes[0], n[10] * RAD)); t2.quaternion.setFromAxisAngle(s.thumbAxes[1], (n[11] + w) * RAD); t3.quaternion.setFromAxisAngle(s.thumbAxes[2], (n[12] + w) * RAD);
    }
  }
  // Kain dan daging yang menyusul gerak badan, hanya dari dekat. Tiap bagian pegas yang masih berayun: ujung kaus terangkat saat badan jatuh dan berkibar ke belakang saat melaju, pipa celana tertinggal oleh paha, betis bergetar saat telapak mendarat.
  const kain = { D: bone('kaosD'), B: bone('kaosB'), napas: bone('napas') }, susul = Array.from({ length: 8 }, () => [0, 0]), [hemD, hemB, hemX, pipaL, pipaR, betisL, betisR, naik] = susul, dulu = { z: 0, v: 0, paha: [0, 0], betis: [0, 0] };
  for (const s of sides) { const n = s.i ? 'R' : 'L'; s.belikat = bone(`belikat${n}`); s.celana = bone(`celana${n}`); s.letak = s.calf.position.clone(); }
  let tarikan = 0;
  function goyang(pose, dt, laju, putar, lelah) {
    const h = min(dt, 1 / 30), z = pose[POS + 2], v = clamp((z - dulu.z) / dt, -3, 3), jatuh = clamp((v - dulu.v) / dt, -40, 40), cepat = min(1, laju / 7.5), lentur = (k) => 2 * atan2(pose[k * 4], pose[k * 4 + 3]); dulu.z = z; dulu.v = v;
    const paha = [lentur(LEGS[0]), lentur(LEGS[1])], angkat = max(0, -min(paha[0], paha[1]) - 0.5); // paha yang terangkat mendorong kain depan
    ayun(naik, jatuh, 26, 0.6, h);
    ayun(hemD, -0.05 * cepat - 0.24 * angkat - 0.007 * naik[0], 15, 0.3, h); ayun(hemB, 0.05 + 0.24 * cepat + 0.007 * naik[0], 13, 0.26, h); ayun(hemX, clamp(-putar * 0.05, -0.3, 0.3), 11, 0.3, h);
    kain.D.quaternion.setFromAxisAngle(X, clamp(hemD[0], -0.5, 0.06)).multiply(q1.setFromAxisAngle(Y, hemX[0])); kain.B.quaternion.setFromAxisAngle(X, clamp(hemB[0], -0.05, 0.55)).multiply(q1.setFromAxisAngle(Y, hemX[0]));
    tarikan += dt * (1.5 + 2.6 * lelah + 1.4 * cepat); const n = 1 + (0.011 + 0.022 * lelah) * sin(tarikan * TAU * 0.45); kain.napas.scale.set(1 + (n - 1) * 0.6, n, n);
    for (const s of sides) {
      const i = s.i, w = clamp((paha[i] - dulu.paha[i]) / dt, -16, 16), lutut = lentur(s.leg + 1), g = clamp((lutut - dulu.betis[i]) / dt, -20, 20); dulu.paha[i] = paha[i]; dulu.betis[i] = lutut;
      const pipa = i ? pipaR : pipaL, daging = i ? betisR : betisL; ayun(pipa, clamp(-w * 0.02, -0.26, 0.26), 17, 0.34, h); ayun(daging, clamp(g * 0.00032, -0.006, 0.006) - naik[0] * 0.00008, 38, 0.2, h);
      s.celana.quaternion.setFromAxisAngle(X, clamp(pipa[0], -0.32, 0.32)); s.calf.position.copy(s.letak); s.calf.position.y += clamp(daging[0], -0.008, 0.008);
      s.belikat.quaternion.copy(half(q1.fromArray(pose, s.arm * 4))); // belikat meluncur mengikuti ayunan bahu
    }
  }
  return { muscles, fingers, goyang };
}

// Menggiring. Bola digambar di sekitar letak hitungan aturan, menurut pola sentuhan yang berganti tiap beberapa langkah; saat memacu selalu
// sekali sentuh jauh dengan punggung kaki kanan. SENTUH: saat dalam langkah ketika kaki kanan mengenai bola; kiri setengah putaran kemudian.
// satu: 0 = kedua kaki bergantian, 1 = kaki kanan saja tiap langkah; zig: goyangan bola ke samping (m); geser: letak bola terhadap tengah badan; sisi: + sisi dalam kaki, - sisi luar; jinjit: ujung kaki menukik (rad).
export const POLA = {
  silih: { satu: 0, zig: 0.095, geser: 0, sisi: 1, jinjit: 0 }, punggung: { satu: 0, zig: 0.045, geser: 0, sisi: 0.15, jinjit: 0.34 },
  // dalam & luar bergantian = satu kaki mendorong ke dalam lalu mengait ke luar; seret: sol menyapu bola; ketuk: sentuhan rapat dengan ujung kaki; ayunan: bola dilempar lebar dari kaki ke kaki.
  dalam: { satu: 1, zig: 0, geser: 0.03, sisi: 1.25, jinjit: 0.02 }, seret: { satu: 0, zig: 0.13, geser: 0, sisi: 0.7, jinjit: -0.2 }, ketuk: { satu: 0, zig: 0.03, geser: -0.02, sisi: -0.35, jinjit: 0.42 }, ayunan: { satu: 0, zig: 0.2, geser: 0, sisi: 1.35, jinjit: 0.08 },
  luar: { satu: 1, zig: 0, geser: -0.13, sisi: -1.15, jinjit: 0.24 }, croq: { satu: 0, zig: 0.17, geser: 0, sisi: 1.7, jinjit: -0.06 },
};
const SENTUH = 0.38, JARI_BOLA = 0.14;
export function sentuhan(phase, speed, depan, pola = POLA.silih) {
  const pacu = smooth(5.6, 7, speed), satu = max(pacu, pola.satu), lari = (u) => { const s = u ** 0.8; return 4 * s * (1 - s); }, // lepas kencang dari kaki, lalu melambat digesek rumput
    kena = 0.55 + 0.02 * speed, u = (phase - SENTUH + 2) % 1, u2 = (2 * u) % 1, jauh = max(0, depan - kena) * 1.5;
  const dekat = (c) => { const d = abs(wrap(TAU * (phase - c))) / TAU, lewat = (phase - c + 1.5) % 1 - 0.5; return exp(-((d / 0.075) ** 2)) * (1 - smooth(0.01, 0.11, lewat)); }; // berhenti sebelum telapak menapak
  return { kena, depan: kena + jauh * ((1 - satu) * lari(u2) + satu * lari(u)), kiri: (1 - pacu) * (pola.geser - (1 - satu) * pola.zig * cos(TAU * u)) - pacu * 0.06, kaki: [dekat(SENTUH + 0.5) * (1 - satu), dekat(SENTUH)], pacu, satu };
}

export function createMotion(body, clips, strides, index) {
  const meshes = []; body.traverse((o) => { if (o.isSkinnedMesh) meshes.push(o); }); for (const m of meshes) m.skeleton = meshes[0].skeleton; // clone() memberi tiap mesh kerangka sendiri; cukup satu
  const bone = (n) => body.getObjectByName(n), bones = CORE.map(bone), flesh = createFlesh(bone, bones);
  const gaits = ['walk', 'jog', 'run', 'sprint'].map((k) => ({ clip: clips[k], ...strides[k] })), V = gaits.map((g) => g.v);
  // Tiap pemain berlari dengan caranya sendiri: ayunan & tekukan lengan, panjang langkah, condong badan, bentuk tangan saat memacu.
  const own = (k) => { const s = sin(index * 12.9898 + k * 78.233 + 1) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; }, gaya = { ayun: own(1) * 0.1, buka: own(2) * 0.06, siku: own(3) * 0.13, langkah: 1 + own(4) * 0.045, condong: own(5) * 0.035, bilah: own(6) > 0, timpang: own(7) * 0.05 };
  // Langkah khusus, dicampur di atas langkah biasa. w: bobotnya sekarang; semuanya sefase (0 = kaki kiri mendarat), jadi boleh dicampur berapa pun.
  const khusus = ['pacu', 'rem', 'giring', 'giringlari'].map((k) => ({ clip: clips[k], ...strides[k], w: 0 })), [PACU, REM, GIRING, GLARI] = khusus, BAKU = { irama: 1, lengan: 0.05, bungkuk: 0, liar: 0 }, ledak = [0, 0], kekang = [0, 0], ragam = [0, 0], ragamB = [0, 0];
  const pola = { ...POLA.silih }; let polaKini = POLA.silih, potong = null, putar = null, balik = null, ikut = 24, jeda = 0; // potong: belokan tajam yang sedang dimainkan { G, sisi, laju }
  // Arah tiap sentuhan: bola tidak selalu lurus ke depan, melainkan ke arah yang akan dituju, sedikit terpuntir oleh sisi kaki, lebih pendek saat ditempel, dan meloncat kecil di tanah bergelombang.
  const sentuh = { ke: -1, n: 0, sudut: 0, lama: 0, panjang: 1, loncat: 0 };
  let tumpu = 0.5, gayaBola = BAKU, acakLangkah = [0, 0]; // ragam: tiap langkah sedikit berbeda dari langkah sebelumnya
  const st = { phase: (index * 0.618) % 1, clock: index * 1.7, speed: 0, step: 0, id: 0, once: null, t: 0, go: 0, march: false, side: 0, jaga: [0, 0], yaw: null, look: 0, gaze: 0, mood: 0, vx: 0, vz: 0, half: 0.05, bx: 0, bz: 0, by: 0, puntir: 0, satu: 0, usia: 0, bangkit: null, ganti: false };
  const lean = [0, 0], pitch = [0, 0], crouch = [0, 0], twist = [0, 0], hurry = [0, 0], free = [1, 0], sideways = [0, 0], along = [1, 0], drive = [0, 0], carry = [0, 0], hold = [0, 0], sole = [0, 0], swerve = [0, 0], nyeri = [0, 0], seret = [0, 0], lebar = [0, 0], letih = [0, 0], belokan = [0, 0];
  // Menggiring: tiap lengan pegas yang masih berayun. angkat: terdorong naik oleh kaki seberang yang menyentuh bola; lindung: menjulur ke arah penjaga; kibas: pergelangan tertinggal di belakang ayunan lengan bawah.
  const angkat = [[0, 0], [0, 0]], lindung = [[0, 0], [0, 0]], kibas = [[0, 0], [0, 0]], tekuk = [[0, 0], [0, 0]], sikuDulu = [0, 0];
  const kejut = [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]]; // kejutan pukulan: angguk, miring, puntir untuk badan (0-2) dan kepala (3-5), pegas yang masih berayun
  const locks = LEGS.map(() => ({ on: false, fresh: true, x: 0, z: 0, yaw: 0, wx: 0, wz: 0, ox: [0, 0], oz: [0, 0], oy: [0, 0], lift: [0, 0], need: 0, air: [1, 0], k: 0, kaki: [0.8, 0], kurang: 0 })), turun = [0, 0]; // kaki: panjang pinggul ke pergelangan; kurang: sisa jarak telapak ke pijakannya; turun: panggul merendah supaya tetap sampai
  // pose: tujuan; now & old: hasil sambungan bingkai ini dan sebelumnya; off & vel: selisih sambungan yang sedang meluruh; out: pose akhir; seen: pose akhir sebelumnya (untuk pemain jauh)
  const [pose, now, old, out, soon, tmp, seen, siap] = Array.from({ length: 8 }, () => new Float32Array(SIZE)), off = new Float32Array(N * 3 + 3), vel = new Float32Array(N * 3 + 3), goal = [new Float32Array(13), new Float32Array(13)];
  // Berdiri: sikapnya berganti-ganti, sebagian dicerminkan, dan jauh dari bola diselingi gerakan kecil. Bola dekat = siap menerima.
  const diam = { a: 'idle', b: 'idle', fa: false, fb: false, w: 1, sisa: 1 + 2 * (own(41) + 1), jeda: 6 + 5 * own(43), n: 0, siap: false, selingan: false }, diri = new Float32Array(SIZE);
  const undi = (a) => a[Math.floor((own(++diam.n * 5.3 + 47) + 1) / 2 * a.length) % a.length];
  function sikap(into, nama, balik, jam) { const c = clips[nama]; sample(into, c, (jam / c.time) % 1, true); if (balik) flip(into); }
  function berdiri(into, jam) { sikap(into, diam.b, diam.fb, jam); if (diam.w < 0.999) { sikap(diri, diam.a, diam.fa, jam); mix(into, diri, into, smooth(0, 1, diam.w)); } }
  function pilihDiam(p, jauh, dt) {
    if (diam.selingan && (st.speed > 0.5 || p.action || p.siaga || p.bawa || jauh < 12)) { diam.selingan = false; st.once = null; } // bola datang: selingannya ditinggalkan
    if (diam.selingan && !st.once) diam.selingan = false;
    diam.siap = !p.bawa && !p.hold && jauh < (diam.siap ? 19 : 15); diam.w = min(1, diam.w + dt / 0.65);
    if (st.go > 0.3 || st.once) return; diam.sisa -= dt;
    const pokok = p.bawa || p.hold ? 'idle' : diam.siap ? 'diamsiap' : '';
    if (diam.w >= 1 && (pokok ? diam.b !== pokok : diam.sisa <= 0 || diam.b === 'diamsiap')) { const b = pokok || undi((p.stamina ?? 1) < 0.65 ? ['diampinggang', 'diampinggang', 'diamsantai'] : ['idle', 'diamsantai', 'diamsantai', 'diampinggang'].filter((n) => n !== diam.b)); Object.assign(diam, { a: diam.b, fa: diam.fb, b, fb: !pokok && own(diam.n * 3.1 + 5) > 0, w: 0, sisa: 5 + 2.5 * (own(diam.n * 7.9) + 1) }); }
    if (!pokok && diam.w >= 1 && !p.action && !p.siaga && !p.move && st.go < 0.05 && jauh > 20 && (diam.jeda -= dt) <= 0) { st.once = undi(['betulkaos', 'kauskaki', 'regangpaha', 'lapkeringat', 'tepukan', 'loncatkecil', 'putarbahu']); st.flip = own(diam.n * 2.3) > 0; st.t = 0; st.pace = 1; st.laju = null; diam.selingan = true; diam.jeda = 11 + 6 * own(diam.n * 9.1); }
  }
  let rate = 0, lastDt = 1 / 60, held = 0, armAxis = [vec().crossVectors(bones[ARMS[0] + 3].position, vec(0, -1, 0)).normalize(), vec().crossVectors(bones[ARMS[1] + 3].position, vec(0, -1, 0)).normalize()];

  const klip = (name) => clips[ONCE[name].klip || name];
  const gear = (v) => (v < V[1] ? 0 : v < V[2] ? 1 : 2), part = (v, i) => clamp((v - V[i]) / (V[i + 1] - V[i]), 0, 1);
  function gait(into, phase, v, from, to) {
    const i = gear(v), f = part(v, i); sample(into, gaits[i].clip, phase, true, from, to);
    if (f) { sample(tmp, gaits[i + 1].clip, phase, true, from, to); mix(into, into, tmp, f, from, to); }
    for (const k of khusus) if (k.w > 0.01) { sample(tmp, k.clip, phase, true, from, to); mix(into, into, tmp, k.w, from, to); }
  }
  const turn = (a, b, axis, angle) => q1.setFromAxisAngle(axis, angle).multiply(q2.fromArray(a, b * 4)).toArray(a, b * 4);
  // Pose tujuan sekian detik dari sekarang (ahead hanya dipakai untuk mengetahui lajunya).
  function aim(into, p, ahead) {
    const once = st.once && ONCE[st.once], clip = st.once && klip(st.once), phase = (((st.phase + rate * ahead) % 1) + 1) % 1, rest = st.clock + ahead;
    if (!once || once.atas) {
      const jaga = clamp(st.jaga[0], 0, 1);
      if (jaga < 0.999) {
        // Langkah memanjang lebih dulu; condong badan dan ayunan lengan menyusul (drive).
        gait(into, phase, st.speed, 0, UPPER); gait(into, phase, drive[0], UPPER, N);
        const brisk = smooth(1.6, 5, drive[0]), kick = carry[0] * exp(-(((phase - SENTUH) / 0.085) ** 2));
        for (let i = 0; i < 2; i++) { const w = cos(TAU * (phase + (i ? 0.19 : 0.69))); turn(into, ARMS[i] + 1, X, -((gaya.ayun + 0.13 * ragam[0] + (i ? 1 : -1) * (gaya.timpang + 0.07 * ragamB[0])) * w + gaya.buka) * brisk); turn(into, ARMS[i] + 2, armAxis[i], gaya.siku * brisk); }
        turn(into, UPPER, X, gaya.condong * brisk + (0.02 + gayaBola.bungkuk) * carry[0] + 0.02 * ragamB[0] * brisk);
        turn(into, UPPER, Y, (0.022 * ragam[0] + (0.02 + 0.12 * gayaBola.liar + 0.5 * max(0, gayaBola.irama - 1.04)) * carry[0] * sin(3.1 * (st.clock + ahead)) * (1 - smooth(5.5, 7.5, st.speed))) * brisk); // pembawa bola menjatuhkan bahu bergantian, memancing penjaganya
        for (let i = 0; i < 2; i++) { turn(into, ARMS[i] + 1, Y, (i ? 1 : -1) * lebar[0] * (belokan[0] > 0 === !i ? 0.7 : 1.15)); turn(into, ARMS[i] + 1, X, seret[0]); turn(into, ARMS[i] + 2, armAxis[i], -0.5 * lebar[0] - 0.12 * letih[0] * brisk); } // lengan di sisi luar tikungan terbuka lebih lebar
        if (letih[0] > 0.01) { turn(into, UPPER, X, 0.07 * letih[0]); turn(into, UPPER + 1, X, 0.05 * letih[0] * (1 + 0.5 * sin(TAU * 0.9 * (st.clock + ahead)))); turn(into, HEAD, X, -0.06 * letih[0]); }
        if (carry[0] > 0.01) for (let i = 0; i < 2; i++) { turn(into, ARMS[i] + 1, Y, (i ? 1 : -1) * (gayaBola.lengan + 0.18 * min(1, abs(swerve[0]) / 5) + 0.05 * ragam[0]) * carry[0]); turn(into, ARMS[i] + 2, armAxis[i], (0.05 + 0.5 * angkat[i][0] - 0.35 * lindung[i][0]) * carry[0]); turn(into, ARMS[i] + 1, X, (-0.55 * angkat[i][0] - 0.25 * lindung[i][0]) * carry[0]); turn(into, ARMS[i] + 1, Y, (i ? 1 : -1) * (0.3 * angkat[i][0] + 0.62 * lindung[i][0]) * carry[0]); turn(into, ARMS[i], Y, (i ? 1 : -1) * 0.12 * angkat[i][0] * carry[0]); } // menggiring: lengan membuka menjaga imbang, makin lebar saat berkelok
        if (kick > 0.01) { turn(into, LEGS[1] + 2, X, 0.30 * kick * smooth(4, 7, st.speed)); } // memacu: punggung kaki kanan mendorong bola
        if (st.go < 0.999) { berdiri(tmp, rest); mix(into, tmp, into, st.go); }
      }
      if (jaga > 0.001) { const s = jaga < 0.999 ? siap : into; sample(s, clips.ready, ((st.clock + ahead) / clips.ready.time) % 1, true); sample(tmp, clips.shuffle, phase, true); mix(s, s, tmp, smooth(0.15, 1.1, abs(st.side))); if (s === siap) mix(into, into, siap, jaga); }
    }
    if (hold[0] > 0.01 && (!once || once.atas)) { if (p.keeper) sample(tmp, clips.catch, 1, false, UPPER); else sample(tmp, clips.throw, ONCE.throw.siap / clips.throw.time, false, UPPER); mix(into, into, tmp, min(1, hold[0]), UPPER); if (p.keeper) { const t = st.clock + ahead; turn(into, HEAD, Z, 0.42 * hold[0] * sin(t * 1.7) * smooth(0, 0.6, abs(sin(t * 0.85)))); turn(into, UPPER + 1, Z, 0.12 * hold[0] * sin(t * 1.7 - 0.4)); } } // bola di tangan; kiper memandang ke kiri dan kanan mencari teman
    // Kesakitan: membungkuk sambil memegangi rusuk, makin jelas makin sakit; saat berlari kencang tangannya kembali mengayun.
    if (nyeri[0] > 0.01 && (!once || once.atas)) { sample(tmp, clips.nyeri, ((st.clock + ahead) / clips.nyeri.time) % 1, true, UPPER); mix(into, into, tmp, min(1, nyeri[0]), UPPER); }
    if (!once) return;
    const t = st.t + ahead * st.pace, x = once.ulang ? (t / clip.time) % 1 : min(t / clip.time, 1);
    sample(into, clip, x, once.ulang, once.atas ? UPPER : 0); if (st.flip) flip(into);
  }
  // Pindah sumber gerak: selisih letak dan laju dengan pose terakhir dicatat, lalu meluruh. Tidak pernah ada lompatan, walau dipotong di tengah.
  function splice(p, span, dt) {
    st.half = span; aim(soon, p, dt); const e = N * 3;
    for (let b = 0; b < N; b++) {
      const k = b * 4, j = b * 3; q1.fromArray(pose, k).invert(); q2.fromArray(now, k);
      toTurn(q3.fromArray(old, k).invert().premultiply(q2), v1).divideScalar(lastDt).toArray(vel, j);
      toTurn(q3.multiplyQuaternions(q2, q1), v1).toArray(off, j);
      toTurn(q3.fromArray(soon, k).multiply(q1), v1); vel[j] -= v1.x / dt; vel[j + 1] -= v1.y / dt; vel[j + 2] -= v1.z / dt;
    }
    for (let k = 0; k < 3; k++) { off[e + k] = now[POS + k] - pose[POS + k]; vel[e + k] = (now[POS + k] - old[POS + k]) / lastDt - (soon[POS + k] - pose[POS + k]) / dt; }
  }
  function settle(dt) {
    const w = 1.386 / st.half, e = exp(-w * dt); let alive = 0;
    old.set(now); now.set(pose);
    for (let j = 0; j < off.length; j++) { const t = (vel[j] + w * off[j]) * dt; off[j] = (off[j] + t) * e; vel[j] = (vel[j] - w * t) * e; alive += abs(off[j]); }
    if (alive < 1e-3) return; // sambungan sudah habis
    for (let b = 0; b < N; b++) fromTurn(v1.fromArray(off, b * 3), q1).multiply(q2.fromArray(now, b * 4)).toArray(now, b * 4);
    for (let k = 0; k < 3; k++) now[POS + k] += off[N * 3 + k];
  }

  // Satu kaki: baca telapak dari klip, kunci ke lapangan selama menapak, lalu tekuk pinggul dan lutut supaya sampai ke sana.
  const gir = { depan: 0, kiri: 0, pacu: 0, kena: 0 }; // letak bola yang digiring, dalam ruang badan
  const H = vec(), K = vec(), F = vec(), ball = vec(), heel = vec(), tip = vec(), hip = vec(), to = vec(), dir = vec(), qh = quat(), qt = quat(), qs = quat(), qf = quat(), qe = quat(), ql = quat();
  function plant(i, p, dt, tapak, ex, ey) {
    const b = LEGS[i], lock = locks[i], thigh = bones[b], shin = bones[b + 1], foot = bones[b + 2], toe = bones[b + 3], sn = sin(st.yaw), cs = cos(st.yaw);
    qh.fromArray(now, 0); H.copy(thigh.position).applyQuaternion(qh).add(v1.fromArray(now, POS));
    qt.fromArray(now, b * 4).premultiply(qh); K.copy(shin.position).applyQuaternion(qt).add(H);
    qs.fromArray(now, b * 4 + 4).premultiply(qt); F.copy(foot.position).applyQuaternion(qs).add(K);
    qf.fromArray(now, b * 4 + 8).premultiply(qs); qe.fromArray(now, b * 4 + 12).premultiply(qf);
    heel.copy(HEEL).applyQuaternion(qf).add(F); tip.copy(toe.position).applyQuaternion(qf).add(F); ball.copy(BALL).applyQuaternion(qe).add(tip); tip.add(v1.copy(TIP).applyQuaternion(qe));
    const h = min(heel.z, ball.z, tip.z) - 0.004, facing = atan2(-2 * (qf.x * qf.y - qf.w * qf.z), 1 - 2 * (qf.x * qf.x + qf.z * qf.z)); // arah ujung telapak, + ke kiri
    // Saat bertumpu di tumit atau di ujung kaki, titik acuannya bantalan kaki andai telapak sudah rata: menyambung tanpa lompatan.
    if (heel.z < ball.z) ball.set(toe.position.x, -0.175, 0).applyAxisAngle(Z, facing).add(heel); else if (tip.z < ball.z + 0.004) ball.copy(tip).add(v1.set(0, 0.085, 0).applyAxisAngle(Z, facing));
    // Langkah dipanjang-pendekkan mengikuti laju dan arah sebenarnya.
    const dx = -ball.y * ex, dy = ball.y * (ey - 1); F.x += dx; F.y += dy; ball.x += dx; ball.y += dy;
    const wx = p.x + ball.x * cs - ball.y * sn, wz = p.z - ball.x * sn - ball.y * cs;
    const u = (st.phase + i * 0.5) % 1, ayun = st.go > 0.5 && !st.once && u > tumpu + 0.015 && u < 0.985, calm = !ayun && hypot(wx - lock.wx, wz - lock.wz) < 4 * dt; // ayun: tengah ayunan, ujung sepatu yang menyerempet rumput bukan pijakan
     lock.wx = wx; lock.wz = wz; // kaki yang masih melaju (menendang, mengayun rendah) belum menapak
    if (h > 0.015 || (ayun && u > tumpu + 0.08)) { lock.fresh = true; lock.on = false; }
    if (lock.fresh && calm && h < 0.006 && tapak) { lock.fresh = false; lock.on = true; lock.x = wx + lock.ox[0]; lock.z = wz + lock.oz[0]; lock.yaw = st.yaw + facing + lock.oy[0]; }
    if (!tapak) lock.on = false;
    const pull = (s, want) => { s[1] = (want - s[0]) / dt; s[0] = want; };
    if (lock.on) {
      pull(lock.ox, lock.x - wx); pull(lock.oz, lock.z - wz);
      const a = wrap(lock.yaw - st.yaw - facing), c = clamp(a, -0.6, 0.6); pull(lock.oy, c); lock.yaw -= a - c; // lewat batas putaran pinggul, telapak berputar di bantalannya
    } else { spring(lock.ox, 0, 22, dt); spring(lock.oz, 0, 22, dt); spring(lock.oy, 0, 22, dt); }
    lock.need = max(hypot(lock.ox[0], lock.oz[0]) / 0.1, abs(lock.oy[0]) / 0.42);
    spring(lock.lift, lock.on ? -h : max(ayun ? 0.05 - h : calm ? 0 : 0.03 - h, min(0.09, hypot(lock.ox[0], lock.oz[0]) * 0.4)), 40, dt); // kaki yang sedang pindah diangkat supaya tidak menyeret
    // Letak pergelangan yang diminta, dalam ruang badan.
    const ox = lock.ox[0] * cs - lock.oz[0] * sn, oy = -(lock.ox[0] * sn + lock.oz[0] * cs);
    to.copy(F).sub(ball).applyAxisAngle(Z, lock.oy[0]).add(ball); to.x += ox; to.y += oy; to.z += max(lock.lift[0], -h);
    qf.premultiply(q1.setFromAxisAngle(Z, lock.oy[0]));
    if (!lock.on) { const air = smooth(0, 0.25, h) * lean[0]; to.applyAxisAngle(Y, air); qf.premultiply(q1.setFromAxisAngle(Y, air)); }
    // Menggiring: kaki yang sedang mengayun diarahkan ke bola. Berkelok ke kiri: kaki kanan memakai sisi dalam, kaki kiri sisi luar, dan sebaliknya.
    spring(lock.air, lock.on ? 0 : 1, 55, dt);
    const inj = i ? sole[0] : 0, k = max(min(1, lock.k * lock.air[0] * (0.92 + 0.12 * min(1, abs(swerve[0]) / 2))), inj);
    if (k > 0.005) {
      const s = i ? -1 : 1, sisi = pola.sisi * (1 - gir.pacu), putar = clamp(s * 0.26 * sisi - swerve[0] * 0.13, -0.7, 0.7) * (1 - inj), u0 = (st.phase - SENTUH - (i ? 0 : 0.5) + 2.5) % 1 - 0.5, ikut = 0.8 * clamp(u0, 0, 0.09);
      v1.set(gir.kiri + s * (0.045 - 0.03 * min(1, abs(swerve[0]) / 3)) * clamp(gir.pacu + sisi, -1, 1) * (1 - inj), -(gir.kena + ikut - lerp(0.26 - 0.025 * min(1, abs(swerve[0]) / 2), 0.13, inj)), lerp(0.14 + 0.045 * gir.pacu + 0.13 * max(0, pola.jinjit) * (1 - gir.pacu), 2 * JARI_BOLA + 0.095, inj)); to.lerp(v1, k);
      qf.premultiply(q1.setFromAxisAngle(X, (pola.jinjit * (1 - gir.pacu) + tekuk[i][0]) * (1 - inj) * k)); qf.premultiply(q1.setFromAxisAngle(Z, putar * k)); if (inj > 0.005) { q2.setFromAxisAngle(Z, facing * 0.5).multiply(q1.setFromAxisAngle(X, 0.16)); qf.slerp(q2, inj); }
      const ujung = to.z + v1.copy(TIP).applyQuaternion(q2.fromArray(now, b * 4 + 12)).add(toe.position).applyQuaternion(qf).z; to.z += max(0, 0.03 * min(1, k * 4) - ujung); // ujung sepatu yang menukik tidak menyerempet rumput
    }
    // Pinggul yang sudah condong, lalu segitiga paha-betis.
    ql.fromArray(out, 0); hip.copy(thigh.position).applyQuaternion(ql).add(v1.fromArray(out, POS)); qt.fromArray(now, b * 4).premultiply(ql);
    const la = shin.position.length(), lb = foot.position.length(), full = la + lb, was = F.copy(foot.position).applyQuaternion(q1.fromArray(now, b * 4 + 4)).add(shin.position).length(); // panjang kaki dalam klip
    dir.copy(to).sub(hip); let L = dir.length();
    if (lock.on && L > full * 1.01) lock.on = false; // tidak terjangkau lagi: telapak lepas dari tanah
    // Lutut tidak pernah terkunci lurus: di dekat ujung jangkauan panjangnya melunak, dan sesudah ujung kaki lepas dari tanah lipatannya mengalir, tidak menyentak.
    const knee = full * 0.95, mau = L; if (L > knee) L = knee + full * 0.03 * (1 - exp((knee - L) / (full * 0.03)));
    if (ayun || st.once === 'putarbalik') L = min(spring(lock.kaki, L, putar ? 90 : lerp(50, 260, max(smooth(tumpu + 0.12, 0.72, u), 1 - smooth(1.8, 3, drive[0]))), dt), full * 0.98); else { lock.kaki[1] = clamp((L - lock.kaki[0]) / dt, -3, 3); lock.kaki[0] = L; }
    lock.kurang = lock.on ? mau - L : 0;
    const hipAngle = (l) => Math.acos(clamp((la * la + l * l - lb * lb) / (2 * la * l), -1, 1)), kneeAngle = (l) => Math.acos(clamp((la * la + lb * lb - l * l) / (2 * la * lb), -1, 1));
    qt.multiply(q1.setFromAxisAngle(X, hipAngle(was) - hipAngle(L))); qs.fromArray(now, b * 4 + 4).premultiply(q1.setFromAxisAngle(X, kneeAngle(was) - kneeAngle(L)));
    F.copy(foot.position).applyQuaternion(qs).add(shin.position).applyQuaternion(qt).normalize();
    qt.premultiply(q1.setFromUnitVectors(F, dir.normalize()));
    q1.copy(ql).invert().multiply(qt).toArray(out, b * 4); qs.toArray(out, b * 4 + 4);
    q1.copy(qt).multiply(qs).invert().multiply(qf).toArray(out, b * 4 + 8);
  }

  // Sikap jari yang diinginkan: dari klip yang sedang jalan, bola di tangan, atau laju lari.
  function grip(p) {
    const fast = smooth(5.7, 7.3, drive[0]), busy = st.once && ONCE[st.once].tangan;
    if (busy) { const t = ONCE[st.once].ulang ? st.t % klip(st.once).time : st.t; let k = 0; while (k + 1 < busy.length && busy[k + 1][0] <= t) k++; goal[0].set(TANGAN[busy[k][st.flip ? 2 : 1]]); goal[1].set(TANGAN[busy[k][st.flip ? 1 : 2]]); return; }
    const a = p.hold ? TANGAN.genggam : p.siaga ? TANGAN.mekar : TANGAN.lemas, b = p.hold ? TANGAN.genggam : p.siaga ? TANGAN.mekar : TANGAN.lari, c = p.hold || p.siaga ? b : gaya.bilah ? TANGAN.bilah : TANGAN.setengah, w = smooth(0.6, 3.4, drive[0]);
    // Menggiring: jari membuka saat lengannya menyeimbangkan badan atau menahan penjaga, mengatup lagi di antara sentuhan.
    const giring = clamp(carry[0], 0, 1) * (1 - 0.7 * fast); goal.forEach((g, i) => { const m = giring * clamp(0.25 + 1.1 * angkat[i][0] + 0.5 * min(1, abs(swerve[0]) / 5), 0, 0.9), l = giring * clamp(1.3 * lindung[i][0], 0, 1); for (let k = 0; k < 13; k++) g[k] = lerp(lerp(lerp(lerp(a[k], b[k], w), c[k], fast), TANGAN.mekar[k], m), TANGAN.rata[k], l); });
  }
  function show(pose, dt, lod) {
    if (!lod) flesh.goyang(pose, dt, drive[0], belokan[0] * 18, clamp(letih[0] + 0.4 * smooth(4, 7, drive[0]), 0, 1));
    for (let b = 0; b < N; b++) bones[b].quaternion.fromArray(pose, b * 4);
    bones[0].quaternion.premultiply(LEVEL); bones[0].position.set(pose[POS], pose[POS + 2], -pose[POS + 1]);
    flesh.muscles(pose); if (lod < 2) flesh.fingers(goal, dt, st.phase - 0.12, st.once ? 0 : 5 * st.go * smooth(0.5, 5, drive[0]), !lod);
  }

  // Memindahkan body ke tempat pemain dan mengisi semua tulangnya. lod: 0 dekat, 1 kamera pertandingan, 2 jauh (dihitung tiap dua bingkai, bingkai di antaranya disisipkan).
  function update(p, ball, dt, lod = 0) {
    dt = max(dt, 1e-4);
    const jump = hypot(p.x - body.position.x, p.z - body.position.z) > 1.5; body.position.set(p.x, 0, p.z);
    if (lod > 1 && !jump && st.yaw !== null && !held) { held = dt; body.rotation.y = st.yaw + wrap(atan2(p.dx, p.dz) - st.yaw) * (1 - exp(-24 * dt)); return show(out, dt, lod); }
    seen.set(out); dt += held; const between = held > 0; held = 0;
    const yaw = atan2(p.dx, p.dz);
    if (st.yaw === null || jump) { st.yaw = yaw; off.fill(0); vel.fill(0); for (const l of locks) { l.on = false; l.fresh = true; l.ox.fill(0); l.oz.fill(0); l.oy.fill(0); } }
    const before = st.yaw; ikut = damp(ikut, potong ? (st.t < potong.G.lepas ? 3 : 17) : putar ? (st.t < putar.lepas ? 4 : 13) : balik ? 7 : 24, potong ? 200 : 14, dt); st.yaw += wrap(yaw - st.yaw) * (1 - exp(-ikut * dt)); body.rotation.y = st.yaw; // memotong: badan baru berputar sesudah kaki mengenai bola
    const speed = hypot(p.vx, p.vz), fx = sin(st.yaw), fz = cos(st.yaw), ahead = p.vx * fx + p.vz * fz, side = p.vx * fz - p.vz * fx; // side + berarti ke kiri badan
    const spin = wrap(st.yaw - before) / dt, acc = ((p.vx - st.vx) * fx + (p.vz - st.vz) * fz) / dt, bx = ball.x - p.x, bz = ball.z - p.z;
    st.vx = p.vx; st.vz = p.vz; st.speed = damp(st.speed, speed, 16, dt); st.clock += dt; spring(drive, speed, speed > drive[0] ? 7 : 11, dt);
    // Akselerasi: badan rebah dengan langkah pendek dan rapat, lalu tegak dan memanjang. Mengerem: tumit di depan. Membawa bola: langkah kecil di atas bola.
    gayaBola = p.dribel || BAKU; const letup = p.laju === 'meledak' ? 1.15 : p.laju === 'panjang' ? 0.85 : 1, tegak = 1 - smooth(5.6 + 0.5 * letup, 7.7, speed);
    spring(ledak, p.siaga ? 0 : min(1, letup * smooth(2, 7.5, acc)) * tegak * smooth(1.1, 3, speed), acc > 2 ? 11 : 4, dt); spring(kekang, p.siaga ? 0 : smooth(6, 16, -acc) * smooth(1.2, 3, speed), -acc > 6 ? 18 : 9, dt);
    PACU.w = clamp(ledak[0], 0, 1) * (1 - 0.35 * clamp(carry[0], 0, 1)); REM.w = clamp(kekang[0], 0, 1) * 0.85;
    { const s = smooth(3, 5.4, speed), g = clamp(carry[0], 0, 1) * smooth(0.3, 1.1, speed) * (1 - 0.5 * smooth(6.2, 7.6, speed)) * (1 - 0.6 * PACU.w) * (1 - 0.6 * REM.w); GLARI.w = g * s; GIRING.w = g * (1 - s) / (1 - GLARI.w + 1e-6); }
    const lepas = smooth(1.7, 3.6, speed); spring(ragam, lepas * acakLangkah[0] * (1 + 1.6 * gayaBola.liar * carry[0]), 9, dt); spring(ragamB, lepas * acakLangkah[1], 7, dt);
    spring(carry, p.bawa ? 1 : 0, p.gocek ? 24 : 10, dt); spring(swerve, spin, 14, dt); spring(hold, p.hold ? 1 : 0, 16, dt);
    spring(nyeri, p.keeper || p.move ? 0 : 0.9 * smooth(0.3, 0.8, p.sakit || 0) * (1 - 0.65 * smooth(3, 6, speed)), 6, dt);
    if (p.kena && p.kena.n !== st.kena) { // arah dan tenaga pukulan menentukan ayunannya, jadi tidak ada dua reaksi yang sama
      const { x, z, f, jurus } = p.kena, maju = x * fx + z * fz, kiri = x * fz - z * fx, acak = sin(p.kena.n * 7.3 + index * 2.1), sisi = ['jab', 'hook', 'badan', 'balik'].includes(jurus) ? -1 : 1;
      if (st.kena !== undefined || p.kena.n === 1) [maju - (jurus.startsWith('upper') ? 1.1 : 0), kiri + 0.35 * acak, sisi * (0.8 + 0.4 * acak)].forEach((a, k) => { kejut[k][1] += a * f * 5; kejut[k + 3][1] += a * f * 13; });
      st.kena = p.kena.n;
    }
    // Susulan: lengan tertinggal saat melesat dan terlempar ke depan saat mengerem, melebar di tikungan; dada dan kepala lebih dulu menoleh ke arah belokan; pemain yang letih membungkuk.
    { const h = min(dt, 1 / 30), f = smooth(1, 4, speed); ayun(seret, f * clamp(acc * 0.011, -0.24, 0.12), 10, 0.42, h); ayun(lebar, f * min(0.34, abs(spin) * speed * 0.0085), 9, 0.5, h); ayun(belokan, f * clamp(spin * 0.055, -0.3, 0.3), 12, 0.6, h); spring(letih, p.siaga ? 0 : 1 - smooth(0.2, 0.65, p.stamina ?? 1), 3, dt); }
    kejut.forEach((s, k) => { const w = k < 3 ? 13 : 17; s[1] += (-w * w * s[0] - 2 * 0.32 * w * s[1]) * min(dt, 0.02); s[0] = clamp(s[0] + s[1] * min(dt, 0.02), -0.7, 0.7); });

    // Gerakan sekali jalan dimulai, berganti, atau selesai.
    const was = st.once, id = st.id;
    st.usia += dt; st.ganti = false; if (st.laju) st.pace = st.once && st.t >= st.laju[0] && st.t < st.laju[1] ? st.laju[2] : 1;
    if (st.once) { st.t += dt * st.pace; if ((!p.action && !potong && !putar && !diam.selingan) || (potong && !p.bawa) || (!ONCE[st.once].ulang && st.t >= klip(st.once).time)) { potong = putar = null; if (ONCE[st.once].fase !== undefined && speed > 1) st.phase = ONCE[st.once].fase + (st.flip ? 0.5 : 0); st.once = null; } }
    pilihDiam(p, hypot(bx, bz), dt);
    // Berbelok tajam sambil menggiring: sisi luar untuk belokan sedang, sisi dalam untuk menyiku, sol untuk berbalik. Hanya tampilan; belokannya sendiri diatur aturan main.
    jeda = max(0, jeda - dt); const sudut = abs(p.belok || 0);
    if (p.bawa && !p.action && !st.once && !jeda && sudut > 0.7 && speed > 1.8 && carry[0] > 0.5) {
      const nama = sudut > 2.2 ? 'tarik' : sudut > 1.15 ? 'potong' : 'luar'; potong = { G: GOCEK[nama], sisi: p.belok > 0 ? -1 : 1 }; jeda = 0.75;
      st.once = nama; st.flip = p.belok > 0; st.t = 0.05; st.laju = null; st.pace = nama === 'tarik' ? 1.35 : 1.12;
    }
    // Berbalik arah tanpa bola: menunggu kaki luar hampir mendarat (paling lama sepertiga detik), baru menancap dan berputar. Selama menunggu badan belum ikut menoleh.
    if (!p.bawa && !p.action && !st.once && !jeda && !balik && sudut > 2.2 && speed > 3 && !p.siaga) balik = { flip: p.belok > 0, sisa: 0.34 };
    if (balik) {
      const u = (st.phase + (balik.flip ? 0 : 0.5)) % 1; balik.sisa -= dt;
      if (p.action || p.bawa || balik.sisa < 0 || speed < 1.6) balik = null; else if (u > 0.8 && u < 0.96) { putar = { lepas: 0.1 }; jeda = 0.8; st.once = 'putarbalik'; st.flip = balik.flip; st.t = 0; st.laju = null; st.pace = 1.1; balik = null; }
    }
    if (st.bangkit && p.action && st.usia >= st.bangkit.mulai) { st.once = st.bangkit.pilih; st.t = 0; st.laju = null; st.pace = st.bangkit.pace; st.flip = false; st.bangkit = null; st.ganti = true; }
    if (p.actionId !== st.id) {
      st.usia = 0; putar = null;
      st.id = p.actionId; potong = null;
      if (p.action) {
        const polos = p.action.replace(/[LR]$/, ''), name = polos === 'kick' && speed > 3 ? 'strike' : polos, bergerak = speed > (ONCE[name]?.batas || 2) && ONCE[name]?.lari; st.once = bergerak === '' ? null : bergerak || (ONCE[name] ? name : 'celebrate');
        st.bangkit = null; if (st.once) {
        const { awal, siap } = ONCE[st.once]; st.flip = /R$/.test(p.action) || (awal !== undefined && polos === p.action && speed > 1 && cos(TAU * (st.phase - awal)) < 0); st.t = siap && p.hold ? siap : 0; const T = klip(st.once).time, tidur = ONCE[st.once].baring, lebih = p.actionTime - T;
        st.laju = tidur && lebih > 0 ? [tidur[0], tidur[1], (tidur[1] - tidur[0]) / (tidur[1] - tidur[0] + lebih)] : null; st.pace = p.actionTime && !st.laju ? T / p.actionTime : 1;
        const rebah = p.move === 'down' || p.move === 'dibanting' ? tidur?.[0] ?? (/^curl/.test(st.once) ? 1.04 : 0) : 0, habis = p.actionTime || p.moveEnd; // rebah: detik mulai tergeletak diam
        if (rebah) { const pilih = pilihBangkit(st.once, p.sakit || 0, habis - rebah, (own(st.id * 3.7 + 5) + 1) / 2, (n) => clips[n].time); if (pilih) { const lama = min(clips[pilih].time, habis - rebah); st.bangkit = { pilih, mulai: habis - lama, pace: clips[pilih].time / lama }; } }
        }
      }
    }
    const once = st.once && ONCE[st.once], legs = !once || once.atas, loose = !once || once.tapak || once.atas;

    // Langkah: irama mengikuti laju; di tempat, kaki melangkah hanya bila telapaknya sudah terpuntir atau tertinggal.
    let ex = 0, ey = 1;
    spring(st.jaga, p.siaga && speed < 3.4 ? 1 : 0, 9, dt); st.side = damp(st.side, side, 12, dt);
    if (st.jaga[0] > 0.5) {
      st.go = smooth(0.15, 1.1, abs(st.side)); rate = st.side / strides.shuffle.stride;
    } else {
      if (st.go < 0.02 && speed > 0.25 && !once) st.phase = spin < 0 ? 0.085 : 0.585;
      const need = max(locks[0].need, locks[1].need); st.march = need > 1 || (st.march && need > 0.35);
      st.go = damp(st.go, speed > 0.25 || st.march ? 1 : 0, speed > 0.25 ? 18 : 9, dt);
      const i = gear(st.speed); let long = lerp(gaits[i].stride, gaits[i + 1].stride, part(st.speed, i)); tumpu = lerp(gaits[i].st, gaits[i + 1].st, part(st.speed, i)); for (const k of khusus) { long = lerp(long, k.stride, k.w); tumpu = lerp(tumpu, k.st, k.w); }
      rate = st.go < 0.02 ? 0 : max(speed / (long * gaya.langkah * (1 + 0.025 * ragam[0])), 1 + 0.95 * letup * PACU.w + 0.25 * GIRING.w) * (1 + (gayaBola.irama - 1) * carry[0] + 0.03 * ragamB[0] + spring(hurry, 0.3 * min(1, abs(acc) / 30 + abs(spin) / 12), 12, dt));
      if (rate) { ey = ahead / (rate * long); ex = side / (rate * long); } else ey = 0;
      if (once && !once.atas) { ex = 0; ey = 1; }
    }
    const beat = st.phase + rate * dt, count = Math.floor(beat * 2);
    if (count !== Math.floor(st.phase * 2) && legs && st.go > 0.5 && speed > 0.5) { st.step += (st.step % 2 === 0) === (count % 2 === 0) ? 1 : 2; acakLangkah = [own(st.step * 1.7 + 11), own(st.step * 2.3 + 29)]; if (st.step % 4 < 2 && gayaBola.pola) { const n = gayaBola.pola, baru = n[Math.floor((own(st.step * 3.1 + 7) + 1) / 2 * n.length) % n.length]; polaKini = POLA[baru === 'croq' && speed > 3.8 ? 'silih' : baru]; } } // ganjil: kaki kiri baru mendarat
    st.phase = ((beat % 1) + 1) % 1;

    // Bola yang digiring: titik yang dilihat (dan dikejar kaki) diturunkan dari langkah. Berhenti: ditahan di bawah sol kaki kanan sambil digulir kecil.
    spring(sole, p.bawa && speed < 0.3 && st.go < 0.3 && !once ? 1 : 0, sole[0] > 0.05 && speed > 0.3 ? 22 : 8, dt);
    const g = carry[0], bf = bx * fx + bz * fz, bl = bx * fz - bz * fx;
    if (g > 0.002) {
      for (const n in pola) pola[n] = damp(pola[n], polaKini[n] * (n === 'zig' ? 1 - 0.55 * min(1, abs(swerve[0]) / 3) : 1), 7, dt); // berkelok: goyangan ke samping dikurangi
      const t = sentuhan(st.phase, st.speed, bf, pola), jalan = smooth(0.05, 0.6, st.go), sl = max(sole[0], 0), gulir = 0.035 * sin(st.clock * 2.1);
      gir.depan = lerp(lerp(bf, t.depan, g * jalan), 0.43 + gulir, sl); gir.kiri = lerp(bl + (t.kiri + 0.09 * gayaBola.liar * ragam[0]) * g * jalan, -0.13, sl); gir.pacu = t.pacu; st.satu = t.satu; gir.kena = lerp(gir.depan, t.kena, 0.75 * (1 - sl)); // kaki menunggu di titik sentuh, bukan mengejar bola yang masih bergulir
      { const separuh = ((st.phase - SENTUH + 1) % 1) * 2, ke = pola.satu > 0.6 || gir.pacu > 0.5 ? 0 : Math.floor(separuh), u = ke || pola.satu > 0.6 || gir.pacu > 0.5 ? (pola.satu > 0.6 || gir.pacu > 0.5 ? separuh / 2 : separuh - 1) : separuh, lempang = pola.satu > 0.6 || gir.pacu > 0.5;
        if ((lempang && u < 0.3 && sentuh.u > 0.7) || (!lempang && ke !== sentuh.ke)) { // kaki baru saja mengenai bola
          const acak = own(++sentuh.n * 4.7 + 3), kaki = ke ? -1 : 1, rapat = p.jaga ? p.jaga[2] : 0; sentuh.ke = ke; sentuh.lama = sentuh.sudut;
          sentuh.sudut = clamp(0.4 * (p.belok || 0) + 0.075 * swerve[0], -0.62, 0.62) + (0.13 * pola.sisi * kaki * (1 - gir.pacu) + 0.09 * acak * (1.2 - (p.s?.giring || 0))) * (1 - 0.5 * min(1, abs(swerve[0]) / 3)); if (rapat) sentuh.sudut -= 0.3 * rapat * (p.jaga[0] * fz - p.jaga[1] * fx); // ditempel: bola digeser ke sisi yang jauh dari penjaga
          sentuh.panjang = (1 + 0.22 * own(sentuh.n * 2.9)) * (1 - 0.38 * rapat); sentuh.loncat = 0.012 + 0.05 * max(0, own(sentuh.n * 6.1)) * smooth(2, 7, speed);
        }
        sentuh.u = u; const pergi = max(0, t.depan - t.kena), a = lerp(sentuh.lama, sentuh.sudut, smooth(0, 0.16, u)), w = g * jalan * (1 - sl);
        gir.depan += (pergi * (cos(a) * sentuh.panjang - 1)) * w; gir.kiri += (pergi * sentuh.panjang * 1.25 + 0.14) * sin(a) * smooth(0, 0.22, u) * (1 - smooth(0.7, 1, u)) * w; st.by = 4 * sentuh.loncat * u * (1 - u) * w; st.puntir = a * 9 * w; }
      if (potong) { // bola mengikuti kaki yang memotongnya
        const B = potong.G.bola; let i = 0; while (i < B.length - 2 && st.t > B[i + 1][0]) i++; const a = B[i], b = B[i + 1], e = smooth(a[0], b[0], st.t); gir.depan = lerp(a[1], b[1], e); gir.kiri = lerp(a[2], b[2], e) * potong.sisi;
      }
      const df = gir.depan - bf, dl = gir.kiri - bl; st.bx = df * fx + dl * fz; st.bz = df * fz - dl * fx;
      for (let i = 0; i < 2; i++) locks[i].k = once ? 0 : t.kaki[i] * g * jalan * smooth(0.5, 1.2, speed);
    } else { st.bx = st.bz = st.by = st.puntir = 0; locks[0].k = locks[1].k = 0; }

    { // tangan saat menggiring
      const h = min(dt, 1 / 30), dekat = p.jaga ? p.jaga[2] * g : 0, kiriFoe = p.jaga ? p.jaga[0] * fz - p.jaga[1] * fx : 0;
      for (let i = 0; i < 2; i++) {
        const lawanKaki = exp(-((wrap(TAU * (st.phase - SENTUH - (i ? 0.5 : 0) - 0.04)) / TAU / 0.1) ** 2)) * (i ? 1 - st.satu : 1); // lengan kiri melawan kaki kanan, dan sebaliknya
        ayun(angkat[i], legs ? g * (1 - 0.7 * gir.pacu) * (0.55 + 0.35 * ragam[0]) * lawanKaki : 0, 17, 0.5, h); ayun(lindung[i], legs ? clamp(dekat * (0.35 + (i ? -1 : 1) * kiriFoe), 0, 1) : 0, 11, 0.62, h);
        const w = clamp((2 * now[(ARMS[i] + 2) * 4 + 3] - sikuDulu[i]) / max(dt, 1e-3), -14, 14); sikuDulu[i] = 2 * now[(ARMS[i] + 2) * 4 + 3]; ayun(kibas[i], clamp(w * 0.045, -0.3, 0.3), 19, 0.38, h);
        const u = (st.phase - SENTUH - (i ? 0 : 0.5) + 2.5) % 1 - 0.5; ayun(tekuk[i], legs ? g * (1 - gir.pacu) * (u > -0.16 && u < -0.03 ? -0.16 : u >= -0.03 && u < 0.07 ? 0.2 : 0) * (i || !st.satu ? 1 : 0) : 0, 34, 0.55, h); // pergelangan kaki dikokang lalu dijentikkan ke bola
      }
    }
    aim(pose, p, 0);
    if ((st.once || was) && (st.once !== was || st.id !== id || st.ganti)) splice(p, st.once ? ONCE[st.once].masuk : ONCE[was].keluar, dt);
    settle(dt); lastDt = dt; out.set(now);

    // Bobot badan: miring ke dalam tikungan, condong saat memacu, duduk ke belakang saat mengerem. Kaki tetap di tempatnya.
    const f = spring(free, loose ? 1 - clamp(st.jaga[0], 0, 1) : 0, 25, dt);
    spring(lean, f * clamp(Math.atan(spin * speed / G) * (0.55 + 0.15 * carry[0]), -0.46, 0.46), 13, dt); spring(pitch, f * clamp(acc * 0.016, -0.3, 0.32) * (1 - 0.8 * PACU.w - 0.6 * REM.w), 13, dt);
    spring(crouch, f * (0.05 * min(1, abs(acc) / 20) * (1 - PACU.w - REM.w) + 0.05 * min(1, abs(spin) / 8) + carry[0] * (0.03 + 0.03 * min(1, abs(swerve[0]) / 5))), 12, dt); spring(twist, f * clamp(spin * 0.045, -0.4, 0.4), 16, dt);
    q1.setFromAxisAngle(Y, lean[0]).multiply(q2.setFromAxisAngle(X, pitch[0] * 0.4)).multiply(q3.fromArray(out, 0)).toArray(out, 0);
    const tall = out[POS + 2]; out[POS] += sin(lean[0]) * tall + 0.04 * sole[0]; out[POS + 1] -= sin(pitch[0]) * tall * 0.35; out[POS + 2] = tall * cos(lean[0]) - crouch[0] - spring(turun, min(0.04, 3 * max(locks[0].kurang, locks[1].kurang)), 9, dt);
    const timbang = legs && carry[0] > 0.01 ? carry[0] * st.go * (1 - gir.pacu) * cos(TAU * (st.phase - SENTUH - 0.03)) * (1 - 0.45 * pola.satu) : 0; out[POS] += 0.026 * timbang; turn(out, 0, Y, -0.045 * timbang); turn(out, 10, Y, 0.07 * timbang); turn(out, 10, Z, -0.085 * timbang); // pinggul duduk di atas kaki tumpu, bahu melawan kaki yang menyentuh bola
    turn(out, 9, X, pitch[0] * 0.3); turn(out, 10, X, pitch[0] * 0.3); turn(out, 9, Z, twist[0] * 0.5); turn(out, 10, Z, twist[0] * 0.5); turn(out, 11, X, -pitch[0] * 0.3); turn(out, HEAD, X, -pitch[0] * 0.4); turn(out, HEAD, Y, -lean[0] * 0.6);
    if (abs(kejut[3][0]) + abs(kejut[4][0]) + abs(kejut[5][0]) > 1e-3) [X, Y, Z].forEach((axis, k) => { turn(out, 9, axis, kejut[k][0] * 0.4); turn(out, 10, axis, kejut[k][0] * 0.6); turn(out, 11, axis, kejut[k + 3][0] * 0.45); turn(out, HEAD, axis, kejut[k + 3][0] * 0.55); });
    for (let i = 0; i < 2; i++) if (abs(kibas[i][0]) > 1e-3 && legs) turn(out, ARMS[i] + 3, armAxis[i], kibas[i][0] * smooth(0.6, 3, speed));
    spring(sideways, ex, 30, dt); spring(along, ey, 30, dt);
    for (let i = 0; i < 2; i++) plant(i, p, dt, loose && !(i && sole[0] > 0.04), sideways[0], along[0]);

    // Kepala mengikuti bola: diputar terhadap sumbu tegak dunia, apa pun sikap badannya. gaze: sisa sudut untuk mata.
    const rel = wrap(atan2(bx, bz) - st.yaw), calm = loose && st.once !== 'dejected';
    st.look = damp(st.look, calm ? clamp(rel, -1, 1) * 0.8 : 0, 7, dt); st.gaze = calm ? clamp(rel - st.look, -0.42, 0.42) : 0; st.calm = calm;
    q1.fromArray(out, 0); for (let b = 9; b < HEAD; b++) q1.multiply(q2.fromArray(out, b * 4));
    q2.copy(q1).invert().multiply(q3.setFromAxisAngle(Z, st.look - twist[0] + belokan[0] * (1 - abs(st.look) / 0.8))).multiply(q1).multiply(q3.fromArray(out, HEAD * 4)).toArray(out, HEAD * 4);
    if (carry[0] > 0.01) turn(out, HEAD, X, carry[0] * (0.10 + 0.22 * smooth(-0.3, 0.5, sin(st.clock * 1.9)))); // mata turun ke bola, sesekali mendongak mencari teman
    st.mood = damp(st.mood, st.once === 'celebrate' || st.once === 'luncur' || st.once === 'jungkir' ? 1 : st.once === 'dejected' ? -0.55 : 0, 5, dt);
    grip(p);
    if (between) { mix(tmp, seen, out, 0.5); show(tmp, dt, lod); } else show(out, dt, lod);
  }
  return { update, state: st, head: bones[HEAD], feet: [bones[3], bones[7]], hands: [bones[ARMS[0] + 3], bones[ARMS[1] + 3]] };
}
