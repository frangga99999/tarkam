// Papan taktik: lapangan berperspektif dengan kartu pemain yang bisa diseret. Seret ke pemain lain = bertukar tempat, ke tempat kosong = bergeser, dari atau ke bangku = pergantian.
// Ketuk dua kartu berurutan melakukan hal yang sama, dan kartu terpilih bisa digeser dengan tombol panah.
import { FORMASI, TUNE, gantiPemain, geserPemain, pakaiFormasi, tukarTempat } from './game.js';
import { KAMPUNG, PERAN, pemain } from './tim.js';
import { kartuPemain } from './kartu.js';
import { ASPEK, balik, cocok, dariPapan, kePapan, proyeksi, ringkasTaktik } from './taktik.js';

const buat = (tag, isi = {}, ...anak) => { const e = Object.assign(document.createElement(tag), isi); e.append(...anak); return e; }, { min, max, round, hypot } = Math;
const SERANG_KET = { sabar: ['Sabar', 'Kuasai bola, lebar'], seimbang: ['Seimbang', 'Baca keadaan'], langsung: ['Langsung', 'Cepat ke depan'] }, TAHAN_KET = { rendah: ['Rendah', 'Bertahan dalam'], seimbang: ['Seimbang', 'Garis tengah'], tinggi: ['Tinggi', 'Menekan naik'], agresif: ['Agresif', 'Menekan terus, cepat lelah'] };
const SIMPAN = 'tarkam-racikan', LUAS = [68, 105], PX = 12; // PX: titik per meter pada gambar lapangan dari atas

// Lapangan dari atas dengan rumput, pola potong, tanah gundul, dan garis kapur, lalu dimiringkan baris demi baris.
function lukisLapangan(kanvas, rumput, arena) {
  const r = min(devicePixelRatio, 2), W = round(kanvas.clientWidth * r), H = round(kanvas.clientHeight * r); if (!W || !H) return; kanvas.width = W; kanvas.height = H;
  const c = kanvas.getContext('2d'), T = 4, TX = 26, fw = (LUAS[0] + 2 * TX) * PX, fh = (LUAS[1] + 2 * T) * PX, datar = buat('canvas', { width: fw, height: fh }), g = datar.getContext('2d'), m = (x, y) => [(x + TX) * PX, (y + T) * PX];
  if (rumput) { g.fillStyle = g.createPattern(rumput, 'repeat'); g.save(); g.scale(0.36, 0.36); g.fillRect(0, 0, fw / 0.36, fh / 0.36); g.restore(); } else { g.fillStyle = '#4c7a34'; g.fillRect(0, 0, fw, fh); }
  g.globalCompositeOperation = 'overlay'; for (let i = 0; i < 20; i++) { g.fillStyle = i % 2 ? '#ffffff26' : '#0000003d'; g.fillRect(0, (i * fh) / 20, fw, fh / 20); } g.globalCompositeOperation = 'source-over';
  for (const [x, y, a, b, k] of [[34, 1, 10, 5, 0.75], [34, 104, 10, 5, 0.75], [34, 52, 8, 8, 0.6], [34, 11, 2.4, 2.4, 0.6], [34, 94, 2.4, 2.4, 0.6], [30, 34, 13, 7, 0.28], [38, 72, 13, 7, 0.28], [2, 40, 2.5, 20, 0.4], [66, 64, 2.5, 20, 0.4], [-15, 52, 12, 74, 0.9], [83, 52, 12, 74, 0.9]]) { const [px, py] = m(x, y), l = g.createRadialGradient(0, 0, 0, 0, 0, 1); l.addColorStop(0, `rgba(172,132,84,${k})`); l.addColorStop(0.55, `rgba(160,124,76,${k * 0.6})`); l.addColorStop(1, 'rgba(150,120,70,0)'); g.save(); g.translate(px, py); g.scale(a * PX, b * PX); g.fillStyle = l; g.fillRect(-1, -1, 2, 2); g.restore(); }
  g.strokeStyle = g.fillStyle = '#fbf6e6'; g.lineWidth = 0.28 * PX; const kotak = (x, y, w, h) => { const [a, b] = m(x, y); g.strokeRect(a, b, w * PX, h * PX); }, busur = (x, y, rr, a = 0, b = 6.2832) => { const [p, q] = m(x, y); g.beginPath(); g.arc(p, q, rr * PX, a, b); g.stroke(); }, bintik = (x, y) => { const [p, q] = m(x, y); g.beginPath(); g.arc(p, q, 0.4 * PX, 0, 7); g.fill(); };
  kotak(0, 0, 68, 105); g.beginPath(); g.moveTo(...m(0, 52.5)); g.lineTo(...m(68, 52.5)); g.stroke(); busur(34, 52.5, 9.15); bintik(34, 52.5); for (const s of [0, 1]) { const y = (v) => (s ? 105 - v : v); kotak(13.84, min(y(0), y(16.5)), 40.32, 16.5); kotak(24.84, min(y(0), y(5.5)), 18.32, 5.5); bintik(34, y(11)); busur(34, y(11), 9.15, s ? 3.785 : 0.643, s ? 5.64 : 2.498); }
  // Latar: potret arenanya di atas garis gawang lawan.
  const atas = proyeksi(1 + T / 105, 0).y * H; c.fillStyle = '#1a1512'; c.fillRect(0, 0, W, H);
  if (arena) { const iw = arena.naturalWidth, ih = arena.naturalHeight, k = max(W / iw, (atas + 2) / (ih * 0.5)), sw = W / k, sh = (atas + 2) / k; c.drawImage(arena, (iw - sw) / 2, ih * 0.64 - sh, sw, sh, 0, 0, W, atas + 2); }
  for (let y = Math.floor(atas); y < H; y++) { const { v } = balik(0.5, (y + 0.5) / H), b = balik(0.5, (y + 1.5) / H).v, kiri = proyeksi(v, -1 - (2 * TX) / 68).x * W, kanan = proyeksi(v, 1 + (2 * TX) / 68).x * W, sy = (1 - v) * LUAS[1] * PX + T * PX; if (v < -T / 105) { c.drawImage(datar, 0, fh - 2, fw, 1, kiri, y, kanan - kiri, 1); continue; } c.drawImage(datar, 0, min(fh - 1, max(0, sy)), fw, max(1, (v - b) * LUAS[1] * PX), kiri, y, kanan - kiri, 1.5); }
  // Tanah di luar garis, gawang, lalu cahaya dan bayangan tepi.
  c.globalCompositeOperation = 'destination-over'; c.fillStyle = '#6d5a3c'; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over';
  const gawang = (v, tinggi) => { const a = proyeksi(v, -7.32 / 68), b = proyeksi(v, 7.32 / 68), h = tinggi * a.skala * W / 68; c.strokeStyle = '#fffaf0'; c.lineWidth = max(2, 0.22 * a.skala * W / 68); c.fillStyle = '#ffffff30'; c.fillRect(a.x * W, a.y * H - h, (b.x - a.x) * W, h); c.beginPath(); c.moveTo(a.x * W, a.y * H); c.lineTo(a.x * W, a.y * H - h); c.lineTo(b.x * W, a.y * H - h); c.lineTo(b.x * W, a.y * H); c.stroke(); }; gawang(1, 3.4);
  let l = c.createLinearGradient(0, 0, 0, H); l.addColorStop(0, '#14121066'); l.addColorStop(atas / H, '#14121000'); l.addColorStop(0.7, '#14121000'); l.addColorStop(1, '#141210b0'); c.fillStyle = l; c.fillRect(0, 0, W, H); l = c.createRadialGradient(W / 2, H * 0.55, H * 0.2, W / 2, H * 0.55, max(W, H) * 0.72); l.addColorStop(0, '#fff3c91f'); l.addColorStop(1, '#14121099'); c.fillStyle = l; c.fillRect(0, 0, W, H);
}

export function createPapan(game, squad, kabari, foto, arena) {
  const tim = game.tim[0], [w1, w2] = KAMPUNG[tim].warna, dasar = import.meta.env.BASE_URL;
  const kanvas = buat('canvas', { className: 'rumput' }), letak = buat('div', { className: 'biji-biji' }), papan = buat('div', { className: 'lapang' }, kanvas, letak), bangku = buat('div', { className: 'bangku', role: 'group', ariaLabel: 'Bangku cadangan' }), pesan = buat('p', { className: 'pesan', role: 'status' }), rinci = buat('div', { className: 'rinci-kartu' }), ukur = buat('div', { className: 'ukur' }), kiri = buat('div', { className: 'setelan' });
  const el = buat('div', { className: 'taktik' }, kiri, buat('div', { className: 'tengah-papan' }, papan, buat('div', { className: 'bawah-papan' }, pesan, bangku)), buat('div', { className: 'kanan-papan' }, ukur, rinci)); el.style.setProperty('--w', w1); el.style.setProperty('--w2', w2);
  const gambar = {}, muat = (n, src) => { const i = new Image(); i.onload = () => { gambar[n] = i; lukis(); }; i.src = src; }; muat('rumput', `${dasar}models/rumput_color.webp`); muat('arena', `${dasar}models/arena${arena}.jpg`);
  const kita = () => game.players.filter((p) => p.team === 0), data = (num) => (game.profil?.num === num ? game.profil : pemain(tim, num)), orang = (num) => kita().find((p) => p.num === num), antre = () => kita().filter((p) => p.masuk);
  let terpilih = 0, sorot = 0, seret = null, bisu = 0; const lukis = () => lukisLapangan(kanvas, gambar.rumput, gambar.arena), kata = (t) => { pesan.textContent = t; };
  new ResizeObserver(() => { lukis(); }).observe(papan);

  // ---- Perintah ----
  const PETUNJUK = 'Seret pemain untuk bergeser, bertukar tempat, atau diganti. Bisa juga ketuk dua kartu berurutan.';
  function ganti(p, num) {
    if (gantiPemain(game, p, num)) { kabari({ ganti: [p.num, num] }); kata(num ? `${squad.nama(0, p.num)} diganti ${squad.nama(0, num)} ${p.keeper ? 'saat kickoff berikutnya' : 'saat bola mati'}.` : 'Pergantian dibatalkan.'); return true; }
    kata((num === 12) !== p.keeper ? 'Kiper hanya bisa bertukar dengan kiper cadangan.' : game.kunci && p === game.players[game.me] ? 'Pemain yang kamu mainkan tidak bisa diganti.' : game.jatah[0] - antre().length < 1 ? 'Jatah pergantian sudah habis.' : 'Pergantian itu tidak bisa dilakukan.'); return false;
  }
  function pasangkan(a, b) { // dua nomor: sama-sama di lapangan, atau satu di bangku
    const p = orang(a), q = orang(b); if (p && q) { if (tukarTempat(game, 0, a, b)) { kabari({ tempat: [a, b] }); kata(`${squad.nama(0, a)} bertukar tempat dengan ${squad.nama(0, b)}.`); return true; } kata('Kiper tidak bisa bertukar tempat dengan pemain lapangan.'); return false; }
    return p || q ? ganti(p || q, p ? b : a) : (kata('Pilih satu pemain di lapangan.'), false);
  }
  function geser(num, d, s) { if (!geserPemain(game, 0, num, d, s)) { kata('Kiper tetap di gawang.'); return; } const p = orang(num); kabari({ geser: [num, p.depth, p.side] }); }

  // ---- Kartu pemain ----
  function biji(num, p) {
    const d = data(num), b = buat('button', { type: 'button', className: 'biji' }), masuk = p?.masuk, peran = p ? (p.keeper ? 'KP' : p.role) : d.posisi, pas = p ? cocok(d.posisi, peran) : 1; b.dataset.num = num; b.classList.toggle('ragu', pas === 0.5); b.classList.toggle('asing', !pas); b.classList.toggle('aku', !!game.kunci && p === game.players[game.me]); b.setAttribute('aria-pressed', num === terpilih);
    const s = p ? p.stamina : 1; b.style.setProperty('--s', s.toFixed(2)); b.classList.toggle('lelah', s < 0.45);
    b.innerHTML = `<span class="muka"></span><b>${d.nilai}</b><i>${peran}</i><span class="papan-nama">${d.nama}</span><span class="napas"></span>${masuk ? `<em>${squad.nama(0, masuk)} masuk</em>` : ''}`; b.ariaLabel = `${num} ${d.nama}, ${PERAN[peran]}, nilai ${d.nilai}, stamina ${round(s * 100)}%${pas ? '' : ', bukan posisinya'}${masuk ? `, diganti ${squad.nama(0, masuk)}` : ''}`;
    if (p) { const t = p.keeper ? proyeksi(0.045, 0) : kePapan(p.depth, p.side); Object.assign(b.style, { left: `${t.x * 100}%`, top: `${t.y * 100}%`, zIndex: round(t.y * 100) }); b.style.setProperty('--k', (0.72 + 0.28 * t.skala).toFixed(3)); }
    const isi = foto(num, (src) => { b.querySelector('.muka').style.backgroundImage = `url(${src})`; }); if (isi) b.querySelector('.muka').style.backgroundImage = `url(${isi})`; return b;
  }
  function tampil(fokus) {
    const p = kita(), a = antre(), cad = game.bangku[0]; letak.replaceChildren(...p.map((q) => biji(q.num, q)));
    bangku.replaceChildren(buat('b', { className: 'jatah', innerHTML: `Cadangan<small>${max(0, game.jatah[0] - a.length)} dari ${TUNE.subs} pergantian</small>` }), ...cad.map((n) => { const b = biji(n), q = a.find((o) => o.masuk === n); b.classList.toggle('siap-masuk', !!q); if (q) b.insertAdjacentHTML('beforeend', `<em>ganti ${squad.nama(0, q.num)}</em>`); return b; }));
    kiri.querySelectorAll('[name=formasi]').forEach((r) => { r.checked = r.value === game.formasi[0]; }); for (const n of ['serang', 'tahan']) { const r = kiri.querySelector(`[name=${n}][value=${game.taktik[0][n]}]`); if (r) r.checked = true; }
    kiri.querySelector('.racikan').textContent = game.formasi[0] === 'Racikan' ? 'Susunan racikanmu sendiri' : `Formasi ${game.formasi[0]}`; pakai.disabled = !tersimpan();
    ringkas(); kartu(); if (fokus) el.querySelector(`[data-num="${fokus}"]`)?.focus();
  }
  function ringkas() {
    const R = ringkasTaktik(kita().filter((p) => !p.keeper).map((p) => ({ role: p.role, depth: p.depth, side: p.side, stamina: p.stamina, kartu: data(p.num).kartu })), game.taktik[0]);
    ukur.innerHTML = `<h3>Kekuatan susunan</h3><ul>${Object.entries(ASPEK).map(([k, t]) => `<li class="${k === R.kuat ? 'kuat' : k === R.lemah ? 'lemah' : ''}"><span>${t}</span><i style="--n:${R.nilai[k]}%"></i><b>${R.nilai[k]}</b></li>`).join('')}</ul><p><b>Terlemah: ${ASPEK[R.lemah].toLowerCase()}.</b> ${R.saran}</p>`;
  }
  function kartu() { const ini = sorot || terpilih || game.players[game.me]?.num; if (rinci.dataset.num === `${ini}`) return; rinci.dataset.num = ini; rinci.replaceChildren(kartuPemain(data(ini))); }

  // ---- Ketuk, seret, dan papan ketik ----
  function pilih(num) {
    if (Date.now() < bisu) return; const p = orang(num);
    if (terpilih && terpilih !== num) { const a = terpilih; terpilih = 0; pasangkan(a, num); return tampil(num); }
    const q = !p && antre().find((o) => o.masuk === num); if (q) { ganti(q, 0); return tampil(num); } if (p?.masuk) { ganti(p, 0); return tampil(num); }
    terpilih = terpilih === num ? 0 : num; kata(terpilih ? `${data(num).nama} dipilih. Pilih pemain lain untuk bertukar${p && !p.keeper ? ', atau geser dengan panah' : ''}.` : PETUNJUK); tampil(num);
  }
  el.addEventListener('click', (e) => { const b = e.target.closest('.biji'); if (b) pilih(Number(b.dataset.num)); });
  el.addEventListener('pointerover', (e) => { const b = e.target.closest?.('.biji'); if (b && !seret) { sorot = Number(b.dataset.num); kartu(); } }); el.addEventListener('focusin', (e) => { const b = e.target.closest('.biji'); sorot = b ? Number(b.dataset.num) : 0; kartu(); });
  el.addEventListener('keydown', (e) => {
    const b = e.target.closest('.biji'), n = { ArrowUp: [0.05, 0], ArrowDown: [-0.05, 0], ArrowLeft: [0, -0.08], ArrowRight: [0, 0.08] }[e.key]; if (!b || !n) return; e.preventDefault(); e.stopPropagation(); const num = Number(b.dataset.num), p = orang(num);
    if (terpilih === num && p && !p.keeper) { geser(num, p.depth + n[0], p.side + n[1]); return tampil(num); }
    const kini = b.getBoundingClientRect(), arah = [n[1], -n[0]]; let baik = null, jarak = Infinity; for (const o of el.querySelectorAll('.biji')) { if (o === b) continue; const r = o.getBoundingClientRect(), x = r.x - kini.x, y = r.y - kini.y, maju = x * Math.sign(arah[0]) + y * Math.sign(arah[1]); if (maju < 8) continue; const d = maju + 2.2 * Math.abs(arah[0] ? y : x); if (d < jarak) { jarak = d; baik = o; } } baik?.focus(); // panah tanpa pilihan: pindah ke kartu terdekat di arah itu
  });
  const sasaran = (x, y) => { let baik = null, d = Infinity; for (const o of el.querySelectorAll('.biji:not(.melayang)')) { if (o === seret.b) continue; const r = o.getBoundingClientRect(), j = hypot(x - r.x - r.width / 2, y - r.y - r.height * 0.45); if (j < d && j < r.width * 0.62) { d = j; baik = o; } } return baik; };
  el.addEventListener('pointerdown', (e) => { const b = e.target.closest('.biji'); if (!b || e.button) return; const r = b.getBoundingClientRect(); seret = { b, id: e.pointerId, x: e.clientX, y: e.clientY, dx: e.clientX - r.x - r.width / 2, dy: e.clientY - r.y - r.height / 2, bayang: null, kena: null }; });
  addEventListener('pointermove', (e) => {
    if (!seret || e.pointerId !== seret.id) return; const { b } = seret;
    if (!seret.bayang) { if (hypot(e.clientX - seret.x, e.clientY - seret.y) < 7) return; const r = b.getBoundingClientRect(); seret.bayang = b.cloneNode(true); seret.bayang.classList.add('melayang'); seret.bayang.style.width = `${b.offsetWidth}px`; seret.bayang.style.setProperty('--k', r.width / b.offsetWidth * 1.12); el.append(seret.bayang); b.classList.add('diseret'); el.classList.add('menyeret'); sorot = Number(b.dataset.num); kartu(); }
    const x = e.clientX - seret.dx, y = e.clientY - seret.dy; Object.assign(seret.bayang.style, { left: `${x}px`, top: `${y}px` }); const t = sasaran(x, y); if (t !== seret.kena) { seret.kena?.classList.remove('kena'); t?.classList.add('kena'); seret.kena = t; }
  });
  const lepas = (e, batal) => {
    if (!seret || e.pointerId !== seret.id) return; const { b, bayang, kena, dx, dy } = seret, num = Number(b.dataset.num); seret = null; if (!bayang) return;
    bayang.remove(); el.classList.remove('menyeret'); kena?.classList.remove('kena'); b.classList.remove('diseret'); bisu = Date.now() + 60; terpilih = 0; // klik yang menyusul lepasnya jari diabaikan
    if (batal) return; if (kena) pasangkan(num, Number(kena.dataset.num));
    else { const r = papan.getBoundingClientRect(), x = (e.clientX - dx - r.x) / r.width, y = (e.clientY - dy - r.y) / r.height, p = orang(num); if (x > 0 && x < 1 && y > 0 && y < 1) { if (p) { const t = dariPapan(x, y); geser(num, t.depth, t.side); if (!p.keeper) kata(`${data(num).nama} kini ${PERAN[p.role].toLowerCase()}${cocok(data(num).posisi, p.role) ? '' : ', bukan posisi aslinya'}.`); } else kata('Lepas pemain cadangan tepat di atas pemain yang mau diganti.'); } }
    tampil(num);
  }; addEventListener('pointerup', (e) => lepas(e, false)); addEventListener('pointercancel', (e) => lepas(e, true));

  // ---- Formasi, gaya, dan racikan tersimpan (satu per kampung) ----
  const denah = (n) => `<svg viewBox="0 0 34 44" aria-hidden="true"><rect x="1" y="1" width="32" height="42"/><path d="M1 22h32M10 1v6h14V1M10 43v-6h14v6"/>${[['KP', -0.16, 0], ...FORMASI[n]].map(([, d, s]) => `<circle cx="${17 + s * 13}" cy="${34 - d * 27}" r="1.9"/>`).join('')}</svg>`;
  const pilihan = (nama, judul, isi, ubah, kelas = '') => buat('fieldset', { className: `gaya-main ${kelas}` }, buat('legend', { textContent: judul }), ...isi.map(([v, html]) => { const r = buat('input', { type: 'radio', name: nama, value: v }), l = buat('label', {}, r); l.insertAdjacentHTML('beforeend', `<span>${html}</span>`); r.addEventListener('change', () => { ubah(v); tampil(); }); return l; }));
  const gaya = (n) => (v) => { game.taktik[0][n] = v; kabari({ [n]: v }); };
  const semua = () => { try { return JSON.parse(localStorage.getItem(SIMPAN)) || {}; } catch { return {}; } }, tersimpan = () => { const s = semua()[tim]; return Array.isArray(s?.letak) ? s : null; };
  const simpan = buat('button', { type: 'button', className: 'tbl gelap', textContent: 'Simpan susunan' }), pakai = buat('button', { type: 'button', className: 'tbl gelap', textContent: 'Pakai simpanan' });
  simpan.addEventListener('click', () => { try { localStorage.setItem(SIMPAN, JSON.stringify({ ...semua(), [tim]: { ...game.taktik[0], letak: kita().filter((p) => !p.keeper).map((p) => [p.num, p.depth, p.side]) } })); kata(`Susunan ${KAMPUNG[tim].singkat} tersimpan di browser ini.`); } catch { kata('Browser menolak menyimpan susunan.'); } pakai.disabled = !tersimpan(); });
  pakai.addEventListener('click', () => { const s = tersimpan(); if (!s) return; for (const [num, d, w] of s.letak) if (orang(num)) geser(num, d, w); for (const [n, K] of [['serang', SERANG_KET], ['tahan', TAHAN_KET]]) if (Object.hasOwn(K, s[n])) gaya(n)(s[n]); kata('Susunan tersimpan dipakai.'); tampil(); });
  kiri.append(buat('p', { className: 'racikan' }), pilihan('formasi', 'Formasi', Object.keys(FORMASI).map((n) => [n, `${denah(n)}<b>${n}</b>`]), (v) => { pakaiFormasi(game, 0, v); kabari({ formasi: v }); }, 'bentuk'),
    pilihan('serang', 'Menyerang', Object.entries(SERANG_KET).map(([v, [n, k]]) => [v, `<b>${n}</b><small>${k}</small>`]), gaya('serang')), pilihan('tahan', 'Bertahan', Object.entries(TAHAN_KET).map(([v, [n, k]]) => [v, `<b>${n}</b><small>${k}</small>`]), gaya('tahan')), buat('div', { className: 'simpanan' }, simpan, pakai));
  return { el, buka() { terpilih = sorot = 0; rinci.dataset.num = ''; kata(PETUNJUK); tampil(); requestAnimationFrame(lukis); } };
}
