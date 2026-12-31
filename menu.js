// Menu jeda (Esc): ringkasan laga, taktik, kamera, kendali, dan suara dalam bagian terpisah, ditambah mengulang dan keluar. Memakai <dialog> bawaan browser; permainan berhenti selama terbuka, kecuali versus.
import { angin } from './bola.js';
import { KAMPUNG } from './tim.js';
import { SULIT } from './game.js';
import { ARENA, arenaSah } from './arena.js';
import { KAMERA, URUTAN, URUTAN_KIPER } from './kamera.js';
import { RINGAN, simpanRingan } from './ringan.js';
import { lambang3d as lambang } from './lambang3d.js';
import { createPapan } from './papan.js';
import { PEKA } from './tetikus.js';
import { createStatistik } from './statistik.js';

const $ = (s) => document.querySelector(s), SIMPAN = 'tarkam-kamera', LEGENDA = 'tarkam-kamera-legenda', BIDIK = 'tarkam-bidik', BEBAS = 'tarkam-bebas', PAGAR = 'tarkam-pagar', FOKUS = 'tarkam-fokus', KIPERKU = 'tarkam-kamera-kiper';
export const jarakTersimpan = () => { try { return batasJarak(Number(localStorage.getItem(SIMPAN))); } catch { return 1; } };
export const simpanJarak = (v) => { try { localStorage.setItem(SIMPAN, v.toFixed(3)); } catch { /* tidak apa-apa: berlaku sampai halaman ditutup */ } };
export const kameraTersimpan = (kiper) => { try { if (kiper) return KAMERA[localStorage.getItem(KIPERKU)] ? localStorage.getItem(KIPERKU) : 'gawang'; const k = localStorage.getItem(LEGENDA); return URUTAN.includes(k) && localStorage.getItem(BIDIK) ? k : 'bebas'; } catch { return kiper ? 'gawang' : 'bebas'; } }; // BIDIK: tanda pemain sudah memilih sendiri sejak kamera bidik ada
export const bebasTersimpan = () => { try { return localStorage.getItem(BEBAS) !== '0'; } catch { return true; } };
export const pagarTersimpan = () => { try { return localStorage.getItem(PAGAR) === '1'; } catch { return false; } };
export const simpanKamera = (k, kiper) => { try { if (kiper) return localStorage.setItem(KIPERKU, k); localStorage.setItem(LEGENDA, k); localStorage.setItem(BIDIK, '1'); } catch { /* tidak apa-apa: berlaku sampai halaman ditutup */ } };
export const JARAK = { min: 0.4, max: 1.45 };
export function batasJarak(v) { return Math.min(JARAK.max, Math.max(JARAK.min, v || 1)); }

const buat = (tag, isi = {}, ...anak) => { const e = Object.assign(document.createElement(tag), isi); e.append(...anak); return e; };
const BAGIAN = { jeda: 'Jeda', statistik: 'Statistik', taktik: 'Taktik', kamera: 'Kamera', kendali: 'Kendali', suara: 'Suara', ...(!RINGAN && { studio: 'Studio' }) };
const TOMBOL = [['Lari', '← ↑ ↓ →'], ['Lari cepat', 'tahan Command / Ctrl / Shift'], ['Tendang', 'V atau Spasi'], ['Plesing, drive', 'F, G'], ['Oper, lambung, terobosan', 'C, B, E'], ['Gerak tipu', 'Q atau 2'], ['Tekel, tangkis', 'Z, 4'], ['Pukul, tendang lawan, banting', 'X, R, Y'], ['Jurus utama', 'Enter'], ['Jurus kedua', '3 atau H'], ['Ganti kamera, matikan suara', 'N, M'], ['Taktik, menu, layar penuh', 'T, Esc, 0']];

// kabari: mode versus, perubahan taktik tamu diteruskan ke tuan rumah. aksi: { pilihan, foto, tikus, usai, ulang, keluar }.
export function createMenu(game, squad, suara, tutup, kabari = () => {}, sentuh = null, aksi = {}) {
  const menu = $('#menu'), isi = $('#isiMenu'), tab = $('#tabMenu'), { pilihan = {} } = aksi, arena = arenaSah(pilihan.arena), papan = createPapan(game, squad, kabari, aksi.foto ?? (() => ''), arena);
  const kiper = game.kunci && game.players[game.me].keeper, URUT = kiper ? URUTAN_KIPER : URUTAN; let jarak = jarakTersimpan(), kamera = kameraTersimpan(kiper), bagian = 'jeda', yakin = '', studio = null, fokus = (() => { try { return localStorage.getItem(FOKUS) !== '0'; } catch { return true; } })();
  const saklar = (nama, ket, nilai, ubah) => { const c = buat('input', { type: 'checkbox', checked: nilai }); c.setAttribute('role', 'switch'); c.addEventListener('change', () => { ubah(c.checked, c); suara?.klik?.(); }); return buat('label', { className: 'saklar' }, buat('span', {}, buat('b', { textContent: nama }), buat('small', { textContent: ket })), c); };
  const geseran = (nama, ket, nilai, [min, max, step], ubah, tulis) => { const g = buat('input', { type: 'range', min, max, step, value: nilai }), o = buat('output', { textContent: tulis(nilai) }); g.addEventListener('input', () => { ubah(Number(g.value)); o.textContent = tulis(Number(g.value)); }); return buat('label', { className: 'geseran' }, buat('span', {}, buat('b', { textContent: nama }), ket ? buat('small', { textContent: ket }) : ''), o, g); };
  const deret = (nama, opsi, kini, ubah) => buat('fieldset', { className: 'atur' }, buat('legend', { textContent: nama }), ...opsi.map(([v, t, k]) => { const r = buat('input', { type: 'radio', name: nama, value: v, checked: String(kini) === String(v) }); r.addEventListener('change', () => { ubah(v); suara?.klik?.(); }); return buat('label', {}, r, buat('span', {}, buat('b', { textContent: t }), k ? buat('small', { textContent: k }) : '')); }));
  const kotak = (judul, ...anak) => buat('section', { className: 'kotak' }, buat('h3', { textContent: judul }), ...anak), persen = (v) => `${Math.round(v * 100)}%`;

  const statistik = createStatistik(game, squad, aksi.foto ?? (() => ''), { deret, usai: () => !!aksi.usai?.(), kabar: () => aksi.kabar?.() ?? '' });
  const HALAMAN = {
    jeda() {
      const [a, b] = game.tim, usai = !!aksi.usai?.(), versus = !!pilihan.versus, kartu = buat('div', { className: 'papan-laga' }), embus = Math.hypot(angin.x, angin.z), menit = Math.floor((game.half - 1) * 45 + Math.min(45, game.clock / pilihan.babak * 45));
      kartu.style.cssText = `--w:${KAMPUNG[a].warna[0]};--l:${KAMPUNG[b].warna[0]};--foto:url(${import.meta.env.BASE_URL}models/arena${arena}.jpg)`;
      kartu.innerHTML = `<div>${lambang(a, { hidup: true })}<b>${KAMPUNG[a].desa}</b></div><strong>${game.score[0]}<i>-</i>${game.score[1]}</strong><div>${lambang(b, { hidup: true })}<b>${KAMPUNG[b].desa}</b></div><p>${usai ? 'Laga selesai' : `Babak ${game.half}, menit ${menit}`} · ${ARENA[arena].nama} · ${versus ? 'Versus' : SULIT[pilihan.sulit]?.nama ?? ''}${embus > 0.6 ? ` · Angin ${embus.toFixed(1).replace('.', ',')} m/s ke ${Math.abs(angin.x) > Math.abs(angin.z) ? (angin.x > 0 ? 'kanan' : 'kiri') : angin.z > 0 ? 'bawah' : 'atas'}` : ''}</p>`;
      const butir = (n, ket, f, kelas = '') => { const t = buat('button', { type: 'button', className: `butir ${kelas}` }, buat('b', { textContent: n }), buat('span', { textContent: ket })); t.addEventListener('click', f); return t; };
      const tanya = (k, teks, ya, f) => { const y = buat('button', { type: 'button', className: 'tbl bahaya', textContent: ya }), t = buat('button', { type: 'button', className: 'tbl gelap', textContent: 'Batal' }); y.addEventListener('click', f); t.addEventListener('click', () => { yakin = ''; tampilkan('jeda'); }); return buat('div', { className: 'yakin', role: 'alertdialog', ariaLabel: teks }, buat('p', { textContent: teks }), t, y); };
      const minta = (k, langsung) => () => { suara?.klik?.(); if (usai) return langsung(); yakin = k; tampilkan('jeda'); isi.querySelector('.yakin .gelap').focus(); }, daftar = buat('div', { className: 'daftar' }, butir('Lanjut main', 'Kembali ke lapangan', () => menu.close(), 'utama'), butir('Statistik', 'Nilai pemain, peta posisi, perbandingan tim', () => tampilkan('statistik')), butir('Taktik dan pergantian', 'Seret pemain, ubah formasi dan gaya', () => tampilkan('taktik')), butir('Kamera', 'Jarak, sudut, dan grafis', () => tampilkan('kamera')), butir('Kendali', 'Papan ketik, mouse, dan sentuhan', () => tampilkan('kendali')), butir('Suara', 'Penonton, lapangan, komentator', () => tampilkan('suara')), ...(RINGAN ? [] : [butir('Studio pemain', 'Lihat rangka, kulit, wajah, dan cahaya dari dekat', () => tampilkan('studio'))]));
      const skor = `${game.score[0]}-${game.score[1]}`;
      if (!versus && !(usai && pilihan.karier)) daftar.append(yakin === 'ulang' ? tanya('ulang', `Ulangi dari kickoff? Skor ${skor} dihapus.`, 'Ulangi', aksi.ulang) : butir('Ulangi laga', 'Mulai lagi dari kickoff', minta('ulang', aksi.ulang)));
      daftar.append(yakin === 'keluar' ? tanya('keluar', versus ? 'Tinggalkan laga? Lawanmu akan terputus.' : `Keluar ke beranda? ${pilihan.karier ? 'Laga ini tidak dihitung di kariermu.' : `Skor ${skor} tidak disimpan.`}`, 'Keluar', aksi.keluar) : butir('Keluar', 'Tinggalkan laga, kembali ke beranda', minta('keluar', aksi.keluar), 'akhir'));
      return buat('div', { className: 'jeda' }, daftar, buat('div', { className: 'sisi-jeda' }, kartu, ...(game.kunci ? [saklar('Laga tanpa henti', 'Tanpa offside dan pelanggaran', game.bebas, (v) => { game.bebas = v; try { localStorage.setItem(BEBAS, v ? '1' : '0'); } catch { /* berlaku sampai halaman ditutup */ } }), saklar('Pagar memantulkan bola', 'Bola tidak keluar: tanpa sepak pojok dan lemparan ke dalam', game.pagar, (v) => { game.pagar = v; try { localStorage.setItem(PAGAR, v ? '1' : '0'); } catch { /* sama */ } })] : [])));
    },
    statistik: () => statistik(),
    taktik() { papan.buka(); return papan.el; },
    kamera() {
      const j = geseran('Jarak kamera', 'Roda mouse, geser dua jari, atau cubit juga mengubahnya saat bermain', jarak, [JARAK.min, JARAK.max, 0.01], atur, (v) => (v < 0.75 ? 'Dekat' : v < 1.15 ? 'Sedang' : 'Jauh')), catatan = buat('p', { className: 'catatan', textContent: 'Berlaku setelah laga dimuat ulang.', hidden: true });
      return buat('div', { className: 'panel tembus' }, kotak('Kamera', j, ...(game.kunci ? [deret('Sudut kamera legenda', URUT.map((n) => [n, KAMERA[n].nama, KAMERA[n].ket]), kamera, (v) => { kamera = v; simpanKamera(v, kiper); aksi.kamera?.(); })] : [])), kotak('Grafis', ...(RINGAN ? [] : [saklar('Fokus lensa', 'Latar mengabur saat selebrasi dan jurus', fokus, (v) => { fokus = v; try { localStorage.setItem(FOKUS, v ? '1' : '0'); } catch { /* berlaku sampai halaman ditutup */ } })]), saklar('Ultra ringan', 'Paling hemat; menyala sendiri di HP dan tablet', RINGAN, (v) => { simpanRingan(v); catatan.hidden = v === RINGAN; }), catatan));
    },
    kendali() {
      const T = aksi.tikus?.(), S = T?.setelan ?? { boleh: true, peka: 1, magnet: true, tukar: false }, set = (k) => (v) => T?.atur({ [k]: v });
      return buat('div', { className: 'panel lebar' }, kotak('Mouse dan trackpad', saklar('Pakai mouse', 'Klik lapangan, lalu pemain berlari ke penunjuk. Panah mengambil alih lagi.', S.boleh, set('boleh')), geseran('Kepekaan', 'Tinggi: langsung berlari kencang. Rendah: lebih halus di dekat penunjuk.', S.peka, [PEKA.min, PEKA.max, 0.05], set('peka'), persen), saklar('Bantuan operan', 'Operan mengunci teman yang kamu tunjuk', S.magnet, set('magnet')), saklar('Tukar klik kiri dan kanan', 'Kiri menembak, kanan mengoper', S.tukar, set('tukar'))),
        kotak('Papan ketik', buat('dl', { className: 'tuts', innerHTML: TOMBOL.map(([n, k]) => `<div><dt>${n}</dt><dd>${k}</dd></div>`).join('') })), ...(sentuh ? [kotak('Kontrol sentuh', buat('p', { textContent: 'Atur letak, ukuran, kejelasan, dan sisi tangan tombol di layar.' }), (() => { const b = buat('button', { type: 'button', className: 'tbl gelap', textContent: 'Atur tombol layar' }); b.addEventListener('click', () => sentuh.mengatur()); return b; })())] : []));
    },
    studio() { studio ??= aksi.studio({ saklar, geseran, deret, kotak }); return studio.el; },
    suara() { const s = (n, t) => geseran(t, '', suara.isi[n], [0, 1, 0.05], (v) => suara.atur({ [n]: v }), persen); return buat('div', { className: 'panel' }, kotak('Suara', saklar('Matikan semua suara', 'Tombol M saat bermain', suara.senyap, (v) => suara.atur({ senyap: v })), s('warga', 'Penonton'), s('lapangan', 'Lapangan'), s('komentar', 'Komentator'))); },
  };
  function tampilkan(n, fokus = true) {
    if (n !== 'jeda') yakin = ''; bagian = n; menu.dataset.bagian = n; const U = !!aksi.usai?.(); menu.classList.toggle('usai', U); $('#judul').textContent = U ? 'Hasil laga' : 'Menu laga'; if (U) $('#tutup').textContent = aksi.lagiTeks(); const el = HALAMAN[n](); isi.replaceChildren(el); isi.scrollTop = 0; for (const b of tab.children) b.setAttribute('aria-selected', b.dataset.n === n);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) el.animate([{ opacity: 0, transform: 'translateX(18px)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.2,.8,.2,1)' });
    if (fokus) (isi.querySelector('.utama, input:checked, input, .biji, button') ?? isi).focus({ preventScroll: true });
  }
  tab.replaceChildren(...Object.entries(BAGIAN).map(([n, t]) => { const b = buat('button', { type: 'button', textContent: t }); b.dataset.n = n; b.setAttribute('role', 'tab'); b.addEventListener('click', () => { suara?.klik?.(); tampilkan(n, false); }); return b; }));
  menu.addEventListener('keydown', (e) => {
    const urut = Object.keys(BAGIAN), n = { BracketLeft: -1, BracketRight: 1, PageUp: -1, PageDown: 1 }[e.code]; if (n) { e.preventDefault(); return tampilkan(urut[(urut.indexOf(bagian) + n + urut.length) % urut.length]); }
    const l = [...isi.querySelectorAll('.daftar button')], i = l.indexOf(document.activeElement), g = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (g && i >= 0) { e.preventDefault(); l[(i + g + l.length) % l.length].focus(); }
  });
  $('#tutup').addEventListener('click', () => (aksi.usai?.() ? aksi.lagi() : menu.close())); menu.addEventListener('close', () => { yakin = ''; tutup(); });
  function atur(v) { jarak = batasJarak(v); simpanJarak(jarak); }
  return { get jarak() { return jarak; }, get kamera() { return kamera; }, gantiKamera(n) { kamera = URUT[(URUT.indexOf(kamera) + n + URUT.length) % URUT.length]; simpanKamera(kamera, kiper); }, atur, get fokus() { return fokus; }, get studio() { return menu.open && bagian === 'studio' ? studio : null; }, get buka() { return menu.open; }, get tembus() { return menu.open && bagian === 'kamera'; }, tampil(n = 'jeda') { if (!menu.open) { menu.showModal(); tampilkan(n); } } };
}
