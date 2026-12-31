// Kontrol sentuh: stik melayang di satu sisi, tombol aksi di sisi lain. Semuanya diteruskan ke input.js sebagai tombol papan ketik, jadi aturannya sama persis.
// Letak, ukuran, kejelasan, dan sisi tangannya bisa diatur dan disimpan di perangkat.
import { ikon } from './ikon.js';
const SIMPAN = 'tarkam-sentuh', { hypot, min, max, round } = Math, clamp = (v, a, b) => min(b, max(a, v));
// x, y, r: persen satuan layar, dihitung dari pojok bawah sisi tombolnya (kiri: 1 = pojok seberangnya, tempat stik). s dan t: tindakannya saat menyerang dan bertahan ('' = disembunyikan); ikonnya dicari dengan nama itu.
// Tata letak: tembakan dan operan melingkari tombol tendang di bawah ibu jari, jurus di busur luar atasnya, dan tombol tambahan berjejer di tepi kanan.
export const TATA = {
  stik: { kiri: 1, x: 25, y: 27, r: 17, s: 'Stik', t: 'Stik' }, lari: { kiri: 1, x: 53, y: 13, r: 7.2, kode: 'Shift', s: 'Lari', t: 'Kejar' },
  tendang: { x: 28.5, y: 16.5, r: 11, kode: 'KeyV', s: 'Tendang', t: 'Tekan' }, oper: { x: 52, y: 13.5, r: 9, kode: 'KeyC', s: 'Oper', t: 'Ganti' },
  terobos: { x: 46.8, y: 32, r: 7.6, kode: 'KeyE', s: 'Terobos', t: 'Kiper' }, lambung: { x: 30, y: 39.5, r: 7.6, kode: 'KeyB', s: 'Lambung', t: 'Tutup' },
  plesing: { x: 68.5, y: 11, r: 6.3, kode: 'KeyF', s: 'Plesing', t: 'Sodok' }, drive: { x: 64.5, y: 26, r: 6.3, kode: 'KeyG', s: 'Drive', t: 'Bahu' },
  jurus: { x: 31, y: 58.5, r: 9, kode: 'Enter', s: 'Jurus 1', t: 'Jurus 1' }, jurus2: { kiri: 1, x: 53, y: 45.5, r: 6.6, kode: 'KeyH', s: 'Jurus 2', t: 'Jurus 2' }, // dua jurus di dua sisi layar: utama di bawah ibu jari tombol, kedua di dekat stik
  tipu: { x: 8, y: 9, r: 5.9, kode: 'KeyQ', s: 'Tipu', t: '' }, tekel: { x: 8, y: 9, r: 5.9, kode: 'KeyZ', s: '', t: 'Tekel' }, pukul: { x: 8, y: 22.4, r: 5.9, kode: 'KeyX', s: 'Pukul', t: 'Pukul' }, sepak: { x: 8, y: 35.8, r: 5.9, kode: 'KeyR', s: 'Sepak', t: 'Sepak' },
  tangkis: { x: 8, y: 62.6, r: 5.9, kode: 'Digit4', s: '', t: 'Tangkis' }, banting: { x: 8, y: 49.2, r: 5.9, kode: 'KeyY', s: 'Banting', t: 'Banting' }, pelangi: { x: 8, y: 62.6, r: 5.9, kode: 'Digit1', s: 'Pelangi', t: '' },
  angkat: { kiri: 1, x: 53, y: 28.5, r: 5.9, kode: 'Digit5', s: 'Angkat', t: '' }, sergap: { kiri: 1, x: 53, y: 28.5, r: 5.9, kode: 'KeyQ', s: '', t: 'Sergap' }, // hanya di mode legenda (gaya.css)
};
const SUSUNAN = 3; // naik satu setiap tata letak bawaan berubah: letak yang pernah digeser pemain dihitung dari susunan lama, jadi dimulai lagi
export const BAKU = { ukuran: 1, jelas: 0.85, melayang: true, dorong: true, kidal: false, getar: true, susunan: SUSUNAN, tombol: {} };
// Isi simpanan diperiksa: angka dibatasi, tombol yang tidak dikenal dibuang.
export function rapikan(v) {
  const a = v && typeof v === 'object' ? v : {}, angka = (n, lo, hi, baku) => (Number.isFinite(n) ? clamp(n, lo, hi) : baku), h = { ukuran: angka(a.ukuran, 0.7, 1.5, 1), jelas: angka(a.jelas, 0.2, 1, BAKU.jelas), susunan: SUSUNAN, tombol: {} };
  for (const k of ['melayang', 'dorong', 'kidal', 'getar']) h[k] = typeof a[k] === 'boolean' ? a[k] : BAKU[k];
  if (a.susunan === SUSUNAN || a.susunan === 2) for (const n of Object.keys(TATA)) { if (n === 'jurus2' && a.susunan === 2) continue; // susunan 2: jurus kedua masih di sisi seberang
    const b = a.tombol?.[n]; if (b && typeof b === 'object') h.tombol[n] = { x: angka(b.x, 4, 250, TATA[n].x), y: angka(b.y, 4, 120, TATA[n].y), besar: angka(b.besar, 0.6, 2, 1), sembunyi: b.sembunyi === true && n !== 'stik' }; }
  return h;
}
// Stik: geseran jari (dibagi jari-jari stik) -> arah dan lari cepat. Sprint lepas lebih lambat daripada menyala supaya tidak berkedip di batasnya.
export function bacaStik(dx, dy, dorong, lari) {
  const d = hypot(dx, dy); if (d < 0.18) return { x: 0, z: 0, lari: false }; const k = min(1, d) / d;
  return { x: dx * k, z: dy * k, lari: dorong && d > (lari ? 1.05 : 1.3) };
}

const buat = (tag, isi = {}, ...anak) => { const e = Object.assign(document.createElement(tag), isi); e.append(...anak); return e; };
export function createSentuh(keyboard) {
  let atur; try { atur = rapikan(JSON.parse(localStorage.getItem(SIMPAN))); } catch { atur = rapikan(); }
  const simpan = () => { try { localStorage.setItem(SIMPAN, JSON.stringify(atur)); } catch { /* tidak apa-apa: berlaku sampai halaman ditutup */ } };
  const akar = buat('div', { id: 'sentuh', className: 'serang' }), ketuk = buat('button', { id: 'ketuk', type: 'button', hidden: true, ariaLabel: 'Hentikan garis di tengah bar' }), el = {}, html = document.documentElement;
  const lencana = document.querySelector('script[data-nf-variant]') ? 50 : 0; html.classList.toggle('lencana', !!lencana); // lencana penyedia situs di pojok kanan bawah: tombol duduk di atasnya
  let aktif = matchMedia('(pointer: coarse)').matches, edit = null, u = 4, stik = null, lari = false;
  const letak = (n) => ({ besar: 1, sembunyi: false, x: TATA[n].x, y: TATA[n].y, ...atur.tombol[n] }), diKiri = (n) => !!TATA[n].kiri !== atur.kidal;
  for (const [n, T] of Object.entries(TATA)) {
    const b = el[n] = buat(n === 'stik' ? 'div' : 'button', { className: `t-${n}` }); b.dataset.n = n; if (n !== 'stik') b.type = 'button'; if (n === 'stik') b.append(buat('i')); b.ariaLabel = T.s || T.t; if (!T.s) b.classList.add('t'); if (!T.t) b.classList.add('s'); akar.append(b);
  }
  function tata() {
    u = clamp(min(innerHeight - lencana, innerWidth * 0.56) / 100, 2.6, 4.7);
    akar.style.setProperty('--jelas', atur.jelas); akar.classList.toggle('kidal', atur.kidal);
    for (const n in TATA) { const L = letak(n), d = max(44, TATA[n].r * 2 * u * L.besar * atur.ukuran), s = el[n].style; s.width = s.height = `${d}px`; s.bottom = `calc(${L.y * u - d / 2 + (diKiri(n) ? 0 : lencana)}px + var(--sb))`; s.left = s.right = 'auto'; s[diKiri(n) ? 'left' : 'right'] = `calc(${L.x * u - d / 2}px + var(--s${diKiri(n) ? 'l' : 'k'}))`; s.translate = ''; el[n].classList.toggle('sembunyi', L.sembunyi); }
  }
  const nyala = (v) => { aktif = v; html.classList.toggle('sentuh', v); if (!v) lepas(); };
  let menangkis = 0;
  const tekan = (n, turun) => { const { kode } = TATA[n]; if (n === 'tangkis') { clearInterval(menangkis); if (turun) menangkis = setInterval(() => keyboard.down(kode, kode, true, performance.now()), 200); } // ditahan: diulang seperti papan ketik
    el[n].classList.toggle('tekan', turun); if (turun) { keyboard.down(kode, kode, false, performance.now()); if (atur.getar) navigator.vibrate?.(9); } else keyboard.up(kode, kode, performance.now()); };
  function lepas() { stik = null; lari = false; el.stik.classList.remove('tekan', 'cepat'); el.stik.style.translate = ''; el.stik.firstChild.style.translate = ''; keyboard.stik(0, 0, false); }

  // ---- Bermain ----
  for (const n of Object.keys(TATA)) if (n !== 'stik') {
    const b = el[n], jari = new Set();
    b.addEventListener('pointerdown', (e) => { if (edit) return; e.preventDefault(); b.setPointerCapture(e.pointerId); if (!jari.size) tekan(n, true); jari.add(e.pointerId); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, (e) => { if (jari.delete(e.pointerId) && !jari.size) tekan(n, false); });
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  // Setengah layar sisi stik adalah daerahnya. Melayang: stiknya pindah ke tempat jari mendarat.
  const daerah = buat('div', { className: 'daerah' }); akar.prepend(daerah);
  const mulai = (e) => {
    if (edit || stik) return; e.preventDefault(); const r = el.stik.getBoundingClientRect(), cx = r.x + r.width / 2, cy = r.y + r.height / 2; stik = { id: e.pointerId, x: cx, y: cy, r: r.width / 2 };
    if (atur.melayang) { stik.x = e.clientX; stik.y = e.clientY; el.stik.style.translate = `${e.clientX - cx}px ${e.clientY - cy}px`; }
    el.stik.classList.add('tekan'); e.currentTarget.setPointerCapture(e.pointerId); gerak(e);
  };
  const gerak = (e) => {
    if (stik?.id !== e.pointerId) return; const dx = (e.clientX - stik.x) / (stik.r * 0.8), dy = (e.clientY - stik.y) / (stik.r * 0.8), v = bacaStik(dx, dy, atur.dorong, lari); lari = v.lari;
    el.stik.classList.toggle('cepat', lari); el.stik.firstChild.style.translate = `${v.x * stik.r * 0.62}px ${v.z * stik.r * 0.62}px`; keyboard.stik(v.x, v.z, lari);
  };
  for (const d of [daerah, el.stik]) { d.addEventListener('pointerdown', mulai); d.addEventListener('pointermove', gerak); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) d.addEventListener(t, (e) => { if (stik?.id === e.pointerId) lepas(); }); }
  ketuk.addEventListener('pointerdown', (e) => { e.preventDefault(); keyboard.down('Enter', 'Enter', false, performance.now()); });
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && !aktif) nyala(true); }, true);
  addEventListener('keydown', (e) => { if (aktif && !edit && /^(Arrow|Key|Space)/.test(e.code) && !/^(INPUT|SELECT)$/.test(e.target.tagName)) nyala(false); }); // papan ketik dipakai: tombol di layar menyingkir
  addEventListener('blur', lepas); addEventListener('resize', tata);
  const tulisan = {}; let sisi = 'serang';

  // ---- Mengatur letak ----
  function mengatur() {
    const induk = akar.parentNode, setelah = akar.nextSibling, d = buat('dialog', { id: 'aturSentuh' }), pilihan = buat('p', { className: 'pilihan', textContent: 'Geser tombol ke tempat yang nyaman. Ketuk satu tombol untuk mengatur ukurannya.' }); let kini = null, pindah = null;
    d.setAttribute('aria-label', 'Atur kontrol sentuh');
    const geser = (nama, lo, hi, nilai, ubah) => { const i = buat('input', { type: 'range', min: lo, max: hi, step: 0.01 }); i.value = nilai; i.addEventListener('input', () => { ubah(Number(i.value)); tata(); simpan(); }); return [i, buat('label', {}, buat('span', { textContent: nama }), i)]; };
    const centang = (nama, k) => { const i = buat('input', { type: 'checkbox', checked: atur[k] }); i.addEventListener('change', () => { atur[k] = i.checked; tata(); simpan(); }); return [i, buat('label', {}, i, buat('span', { textContent: nama }))]; };
    const [besar, lBesar] = geser('Ukuran semua', 0.7, 1.5, atur.ukuran, (v) => { if (kini) atur.tombol[kini] = { ...letak(kini), besar: v }; else atur.ukuran = v; }), [jelas, lJelas] = geser('Kejelasan', 0.2, 1, atur.jelas, (v) => { atur.jelas = v; });
    const cek = [['Stik mengikuti jari', 'melayang'], ['Dorong stik jauh = lari cepat', 'dorong'], ['Kidal: tukar sisi', 'kidal'], ['Getar', 'getar']].map(([n, k]) => [k, ...centang(n, k)]);
    const tampil = buat('button', { type: 'button', hidden: true }), ulang = buat('button', { type: 'button', textContent: 'Kembalikan semula' }), tutup = buat('button', { type: 'button', className: 'ya', textContent: 'Selesai' }), balik = buat('button', { type: 'button', textContent: 'Tukar tampilan bertahan' });
    function pilih(n) {
      kini = n; for (const k in el) el[k].classList.toggle('terpilih', k === n); const L = n && letak(n), T = n && TATA[n]; lBesar.firstChild.textContent = n ? `Ukuran ${(T.s || T.t).toLowerCase()}` : 'Ukuran semua'; besar.min = n ? 0.6 : 0.7; besar.max = n ? 2 : 1.5; besar.value = n ? L.besar : atur.ukuran;
      tampil.hidden = !n || n === 'stik'; tampil.textContent = L?.sembunyi ? 'Tampilkan tombol ini' : 'Sembunyikan tombol ini';
    }
    tampil.addEventListener('click', () => { atur.tombol[kini] = { ...letak(kini), sembunyi: !letak(kini).sembunyi }; tata(); simpan(); pilih(kini); });
    ulang.addEventListener('click', () => { atur = rapikan(); tata(); simpan(); jelas.value = atur.jelas; for (const [k, i] of cek) i.checked = atur[k]; pilih(null); });
    balik.addEventListener('click', () => { const t = akar.className.includes('serang'); akar.classList.toggle('serang', !t); akar.classList.toggle('tahan', t); balik.textContent = t ? 'Tukar tampilan menyerang' : 'Tukar tampilan bertahan'; tulis(t ? 't' : 's'); });
    tutup.addEventListener('click', () => d.close());
    const turun = (e) => { const b = e.target.closest('[data-n]'); if (!b) return e.target === daerah && pilih(null); e.preventDefault(); pilih(b.dataset.n); b.setPointerCapture(e.pointerId); pindah = { n: b.dataset.n, id: e.pointerId, x: e.clientX, y: e.clientY, L: letak(b.dataset.n) }; };
    const jalan = (e) => { if (pindah?.id !== e.pointerId) return; const { n, L } = pindah, k = diKiri(n) ? 1 : -1; atur.tombol[n] = { ...L, x: clamp(L.x + k * (e.clientX - pindah.x) / u, 5, innerWidth / u - 5), y: clamp(L.y - (e.clientY - pindah.y) / u, 5, innerHeight / u - 5) }; tata(); };
    const angkat = (e) => { if (pindah?.id === e.pointerId) { pindah = null; simpan(); } };
    // Tanpa sentuhan: tombol terpilih digeser dengan panah.
    const panah = (e) => { const v = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key], n = e.target.dataset?.n; if (!v || !n) return; e.preventDefault(); const L = letak(n); atur.tombol[n] = { ...L, x: clamp(L.x + v[0] * (diKiri(n) ? 1 : -1), 5, innerWidth / u - 5), y: clamp(L.y + v[1], 5, innerHeight / u - 5) }; tata(); simpan(); };
    akar.addEventListener('pointerdown', turun); akar.addEventListener('pointermove', jalan); akar.addEventListener('pointerup', angkat); akar.addEventListener('pointercancel', angkat); akar.addEventListener('keydown', panah);
    d.append(akar, buat('div', { className: 'papan' }, pilihan, buat('div', { className: 'geseran' }, lBesar, lJelas), buat('div', { className: 'centang' }, ...cek.map((c) => c[2])), buat('div', { className: 'aksi' }, tampil, balik, ulang, tutup)));
    edit = d; document.body.append(d); lepas(); tata(); d.showModal(); tutup.focus();
    return new Promise((ok) => d.addEventListener('close', () => {
      akar.removeEventListener('pointerdown', turun); akar.removeEventListener('pointermove', jalan); akar.removeEventListener('pointerup', angkat); akar.removeEventListener('pointercancel', angkat); akar.removeEventListener('keydown', panah);
      pilih(null); akar.className = sisi; tulis(sisi.startsWith('serang') ? 's' : 't'); edit = null; simpan(); induk.insertBefore(akar, setelah); tata(); d.remove(); ok();
    }));
  }
  const tulis = (k, ganti = {}) => { for (const n in TATA) if (n !== 'stik') { const t = ganti[n] || TATA[n][k] || TATA[n].s || TATA[n].t; if (tulisan[n] !== t) { tulisan[n] = t; el[n].ariaLabel = t; el[n].innerHTML = ikon(t); } } };
  tulis('s'); document.querySelector('#hud').append(akar, ketuk); nyala(aktif); tata();
  return {
    get aktif() { return aktif; }, mengatur,
    // Tiap bingkai: tulisan tombol mengikuti keadaan; cincin jurus menunjukkan tenaga dalamnya; selama bar timing berjalan seluruh layar menjadi tombolnya.
    konteks({ serang, kiper, ki, ki2, ganti, bar, jeda }) {
      if (edit) return; sisi = `${serang ? 'serang' : 'tahan'}${kiper ? ' kiper' : ''}`; if (akar.className !== sisi) akar.className = sisi; tulis(serang ? 's' : 't', ganti);
      for (const [n, v] of [['jurus', ki], ['jurus2', ki2]]) { const t = min(1, v).toFixed(2); if (el[n].dataset.isi !== t) { el[n].dataset.isi = t; el[n].style.setProperty('--isi', t); el[n].classList.toggle('penuh', v >= 1); } }
      if (jeda !== akar.jeda) { akar.jeda = jeda; for (const n of ['pukul', 'sepak', 'banting', 'tekel']) el[n].classList.toggle('jeda', jeda); }
      if (ketuk.hidden === (aktif && bar)) ketuk.hidden = !(aktif && bar);
    },
  };
}
// Layar penuh atas permintaan pemain (tombol di pojok atau angka 0). Esc dititipkan ke game selama layar penuh supaya tetap membuka menu taktik; menahannya tetap keluar dari layar penuh.
const luar = () => { try { if (parent.document) return parent; } catch { /* ditanam di situs lain */ } return self; };
export const bisaPenuh = () => luar().document.fullscreenEnabled === true, sedangPenuh = () => !!luar().document.fullscreenElement;
export const layarPenuh = () => {
  const w = luar(), d = w.document; if (d.fullscreenElement) return d.exitFullscreen();
  return d.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => { w.navigator.keyboard?.lock?.(['Escape'])?.catch(() => {}); if (matchMedia('(pointer: coarse)').matches) return w.screen.orientation?.lock?.('landscape'); }).catch(() => {});
};
export function tombolPenuh(...tombol) {
  if (!bisaPenuh()) { for (const b of tombol) b.hidden = true; return; } // iPhone: tidak ada layar penuh untuk halaman web
  const segar = () => { for (const b of tombol) { b.innerHTML = ikon(sedangPenuh() ? 'kecilkan' : 'penuh'); b.ariaLabel = b.title = sedangPenuh() ? 'Keluar dari layar penuh (0)' : 'Layar penuh (0)'; } };
  for (const b of tombol) b.addEventListener('click', () => { layarPenuh(); b.blur(); }); luar().document.addEventListener('fullscreenchange', segar); segar();
  addEventListener('keydown', (e) => { if (e.code === 'Digit0' && !e.repeat && !e.metaKey && !e.ctrlKey && !/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) { e.preventDefault(); layarPenuh(); } });
}
// Layar penuh dan terkunci mendatar kalau browsernya mengizinkan (Android). Di iPhone tidak bisa; bingkai di mulai.js yang memutar gambarnya.
export const mendatar = () => {
  if (matchMedia('(pointer: coarse)').matches && bisaPenuh() && !sedangPenuh()) layarPenuh();
};
