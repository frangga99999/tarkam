// Menu taktik (Esc): formasi, gaya menyerang dan bertahan, pergantian pemain, jarak kamera. Memakai <dialog> bawaan browser; permainan berhenti selama terbuka.
import { FORMASI, TUNE, gantiPemain, pakaiFormasi } from './game.js';
import { pemain } from './tim.js';
import { kartuPemain } from './kartu.js';
import { KAMERA, URUTAN } from './kamera.js';
import { RINGAN, simpanRingan } from './ringan.js';

const $ = (s) => document.querySelector(s), SIMPAN = 'tarkam-kamera', LEGENDA = 'tarkam-kamera-legenda', BIDIK = 'tarkam-bidik', BEBAS = 'tarkam-bebas';
export const jarakTersimpan = () => { try { return batasJarak(Number(localStorage.getItem(SIMPAN))); } catch { return 1; } };
export const simpanJarak = (v) => { try { localStorage.setItem(SIMPAN, v.toFixed(3)); } catch { /* tidak apa-apa: berlaku sampai halaman ditutup */ } };
export const kameraTersimpan = () => { try { const k = localStorage.getItem(LEGENDA); return KAMERA[k] && localStorage.getItem(BIDIK) ? k : 'bebas'; } catch { return 'bebas'; } }; // BIDIK: tanda pemain sudah memilih sendiri sejak kamera bidik ada
export const bebasTersimpan = () => { try { return localStorage.getItem(BEBAS) !== '0'; } catch { return true; } };
export const simpanKamera = (k) => { try { localStorage.setItem(LEGENDA, k); localStorage.setItem(BIDIK, '1'); } catch { /* tidak apa-apa: berlaku sampai halaman ditutup */ } };
export const JARAK = { min: 0.4, max: 1.45 };
export function batasJarak(v) { return Math.min(JARAK.max, Math.max(JARAK.min, v || 1)); }

export function createMenu(game, squad, suara, tutup, kabari = () => {}, sentuh = null) { // kabari: mode versus, perubahan taktik tamu diteruskan ke tuan rumah
  const menu = $('#menu'), form = $('#taktik'), geser = $('#jarak'), daftar = $('#cadangan'), keluar = $('#keluar'), masuk = $('#masuk');
  let jarak = jarakTersimpan();
  const opsi = (el, isi) => el.replaceChildren(...isi.map(([value, text]) => Object.assign(document.createElement('option'), { value, textContent: text }))), kita = () => game.players.filter((p) => p.team === 0);
  const nama = (num) => `${num} ${squad.nama(0, num)}`;
  const kamera = $('#kamera'); kamera.closest('label').hidden = !game.kunci; opsi(kamera, URUTAN.map((n) => [n, KAMERA[n].nama])); kamera.value = kameraTersimpan(); kamera.addEventListener('change', () => simpanKamera(kamera.value)); let bandingan = '';
  const bebas = $('#bebas'); bebas.closest('label').hidden = !game.kunci; bebas.checked = game.bebas || bebasTersimpan(); bebas.addEventListener('change', () => { game.bebas = bebas.checked; try { localStorage.setItem(BEBAS, bebas.checked ? '1' : '0'); } catch { /* tidak apa-apa: berlaku sampai halaman ditutup */ } });
  const ringan = $('#ringan'); ringan.checked = RINGAN; ringan.addEventListener('change', () => { simpanRingan(ringan.checked); $('#ringanCatatan').hidden = ringan.checked === RINGAN; });
  opsi(form.formasi, Object.keys(FORMASI).map((n) => [n, n])); geser.min = JARAK.min; geser.max = JARAK.max;

  // Profil pemain keluar dan masuk berdampingan.
  function banding() { const id = `${keluar.value}-${masuk.value}`; if (id === bandingan) return; bandingan = id; $('#banding').replaceChildren(...[keluar.value, masuk.value].filter(Boolean).map((n) => kartuPemain(game.profil?.num === Number(n) ? game.profil : pemain(game.tim[0], Number(n))))); }
  function isi() {
    form.formasi.value = game.formasi[0]; form.serang.value = game.taktik[0].serang; form.tahan.value = game.taktik[0].tahan; geser.value = jarak; $('#s-senyap').checked = suara.senyap;
    const pilih = keluar.value, urut = kita().sort((a, b) => a.stamina - b.stamina);
    opsi(keluar, urut.map((p) => [p.num, `${nama(p.num)} (${p.nilai ?? pemain(game.tim[0], p.num).nilai}, stamina ${Math.round(p.stamina * 100)}%)`])); if (urut.some((p) => String(p.num) === pilih)) keluar.value = pilih;
    const p = kita().find((q) => q.num === Number(keluar.value)), antre = kita().filter((q) => q.masuk), sisa = game.jatah[0] - antre.length;
    opsi(masuk, game.bangku[0].filter((n) => (n === 12) === p.keeper && !antre.some((q) => q.masuk === n)).map((n) => [n, `${nama(n)} (${pemain(game.tim[0], n).nilai})`]));
    $('#tukar').disabled = !sisa || !masuk.value || !!p.masuk || (game.kunci && p === game.players[game.me]);
    $('#jatah').textContent = `Sisa jatah: ${sisa} dari ${TUNE.subs}. ${game.kunci && p === game.players[game.me] ? 'Pemain yang Anda mainkan tidak bisa diganti. ' : ''}${p.keeper ? 'Kiper baru masuk saat kickoff berikutnya.' : 'Pemain baru masuk saat bola mati.'}`;
    banding(); daftar.replaceChildren(...antre.map((q) => { const li = document.createElement('li'), b = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Batalkan' }); li.append(`${nama(q.num)} diganti ${nama(q.masuk)} `, b); b.addEventListener('click', () => { gantiPemain(game, q, 0); kabari({ ganti: [q.num, 0] }); isi(); }); return li; }));
  }
  form.addEventListener('change', (e) => {
    if (e.target === form.formasi) { pakaiFormasi(game, 0, form.formasi.value); kabari({ formasi: form.formasi.value }); }
    if (e.target === form.serang || e.target === form.tahan) { game.taktik[0][e.target.name] = e.target.value; kabari({ [e.target.name]: e.target.value }); }
    if (e.target === keluar) isi(); if (e.target === masuk) banding();
  });
  $('#tukar').addEventListener('click', () => { const p = kita().find((q) => q.num === Number(keluar.value)); if (p && gantiPemain(game, p, Number(masuk.value))) kabari({ ganti: [p.num, p.masuk] }); isi(); });
  const atur = (v) => { jarak = batasJarak(v); geser.value = jarak; simpanJarak(jarak); };
  geser.addEventListener('input', () => atur(Number(geser.value)));
  for (const n of ['warga', 'lapangan', 'komentar']) { const g = $(`#s-${n}`); g.value = suara.isi[n]; g.addEventListener('input', () => suara.atur({ [n]: Number(g.value) })); }
  const senyap = $('#s-senyap'); senyap.addEventListener('change', () => suara.atur({ senyap: senyap.checked }));
  $('#aturKontrol').addEventListener('click', () => sentuh?.mengatur()); $('#menu').addEventListener('click', (e) => { if (e.target === menu) menu.close(); }); // ketuk di luar panel = tutup
  menu.addEventListener('close', tutup);
  return { get jarak() { return jarak; }, get kamera() { return kamera.value; }, gantiKamera(n) { kamera.value = URUTAN[(URUTAN.indexOf(kamera.value) + n + URUTAN.length) % URUTAN.length]; simpanKamera(kamera.value); }, atur, get buka() { return menu.open; }, tampil() { if (!menu.open) { isi(); menu.showModal(); } } };
}
