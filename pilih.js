// Layar pembuka: beranda, pilih tim berhadapan (kandang lawan tandang), regu, lalu pengaturan laga. Selesai = { tim: [Anda, lawan], legenda: nomor punggung atau 0, babak: detik, sulit, kiper: [jurus kiper Anda, lawan] dengan '' = bawaan kampung, karier: data karier atau null, naik: status hasil latihan }.
import { KAMPUNG, JURUS_KET, nilaiKampung, regu, PERAN, latihanBagi, pindahkan, julukkan, namaKu, simpanNama, rapikanNama, pemainAsli } from './tim.js';
import { KIPER, PAMUNGKAS, kiperSah } from './pamungkas.js';
import { kartuPemain } from './kartu.js';
import { lambang3d as lambang } from './lambang3d.js';
import { ARENA, arenaSah } from './arena.js';
import { KAMERA, URUTAN, URUTAN_KIPER } from './kamera.js';
import { SULIT } from './game.js';
import { muatKarier, simpanKarier, karierBaru, pemainKarier, lawanBerikut, klasemen, peringkat, targetLaga, teksTarget, targetMusim, sebutanPercaya, tawaran, incaran, dicoret, musimBaru, kabarBursa, bisaLatih, latih, MUSIM, LEPAS } from './karier.js';
import { createLobi, rapikanId, sahId } from './versus.js';
import { mendatar } from './sentuh.js';
import { kameraTersimpan, simpanKamera, jarakTersimpan, simpanJarak } from './menu.js';

const SIMPAN = 'tarkam-pilih', TERAKHIR = 'tarkam-lawan', BARIS = { SERANG: 'Serang', TENGAH: 'Tengah', TAHAN: 'Tahan' }, LANGKAH = ['Beranda', 'Tim', 'Regu', 'Laga'];
export const BABAK = { 120: '2 menit', 240: '4 menit', 360: '6 menit', 600: '10 menit' };
const BAKU = { legenda: 0, babak: 240, sulit: 'sedang', arena: 0 }, ULANG = 'tarkam-ulang';
const buat = (tag, isi = {}, ...anak) => { const e = Object.assign(document.createElement(tag), isi); e.append(...anak); return e; };
const bintangKampung = (k) => { const n = nilaiKampung(k), rata = (n.SERANG + n.TENGAH + n.TAHAN) / 3; return Math.min(5, Math.max(1, Math.round((rata - 68) / 2.1 * 2) / 2)); };
const kaos = (k) => `<i class="kaos" style="background-image:url(${import.meta.env.BASE_URL}models/kaos${KAMPUNG[k].kit}.jpg)"></i>`;

// ?main=0-1 langsung bertanding, ?main=0-1-10 mode legenda dengan nomor 10. Dipakai untuk menguji.
// Skor terbaik latihan kiper.
const REKOR = 'tarkam-latihan';
export const rekorLatihan = () => { try { return Math.max(0, Math.floor(Number(localStorage.getItem(REKOR))) || 0); } catch { return 0; } };
export const simpanRekor = (v) => { try { localStorage.setItem(REKOR, v); } catch { /* tidak apa-apa: rekornya tidak diingat */ } };
const jenisSah = (j) => (['latihan', 'adu'].includes(j) ? j : '');
export function dariAlamat(cari = location.search) {
  const q = new URLSearchParams(cari), [a, b, n = 0] = (q.get('main') || '').split('-').map(Number);
  return KAMPUNG[a] && KAMPUNG[b] && a !== b ? { ...BAKU, tim: [a, b], legenda: n >= 1 && n <= 11 ? n : 0, arena: arenaSah(Number(q.get('arena'))), jenis: jenisSah(q.get('jenis')) } : null;
}

// Ulangi laga: pilihannya dititipkan di tab ini, halaman dimuat ulang, lalu langsung kickoff. Sekali pakai.
export function titipUlang({ versus, karier, naik, ...p }) { try { sessionStorage.setItem(ULANG, JSON.stringify({ ...p, karier: !!karier })); return true; } catch { return false; } }
export function dariUlang() {
  let p; try { p = JSON.parse(sessionStorage.getItem(ULANG)); sessionStorage.removeItem(ULANG); } catch { return null; }
  const [a, b] = Array.isArray(p?.tim) ? p.tim : []; if (!KAMPUNG[a] || !KAMPUNG[b] || a === b) return null;
  const c = p.karier ? muatKarier() : null, h = { tim: [a, b], legenda: p.legenda >= 1 && p.legenda <= 11 ? p.legenda : 0, babak: BABAK[p.babak] ? p.babak : BAKU.babak, sulit: SULIT[p.sulit] ? p.sulit : BAKU.sulit, arena: arenaSah(p.arena), kiper: [kiperSah(p.kiper?.[0]), ''], karier: c, naik: c ? c.naik : null, jenis: jenisSah(p.jenis) };
  if (p.karier && !c) return null; if (h.legenda) pindahkan(c?.susunan, julukkan(a, h.legenda, namaKu())); return h;
}

// Tautan undangan: ?undang=ID membuka layar versus dengan ID pengirimnya sudah terisi.
export const tautan = (id) => `${location.origin}${location.pathname}?undang=${id}`;
const dariTautan = () => { const id = rapikanId(new URLSearchParams(location.search).get('undang') || ''); if (location.search.includes('undang=')) history.replaceState(null, '', location.pathname); return sahId(id) ? id : ''; };

export function pilihTim(root, aset, suara, sentuh) {
  let simpan = {}; try { simpan = JSON.parse(localStorage.getItem(SIMPAN)) || {}; } catch { /* penyimpanan dimatikan atau rusak: mulai dari awal */ }
  const isi = root.querySelector('#isi'), judul = root.querySelector('h1'), kembali = root.querySelector('#kembali'), lanjut = root.querySelector('#lanjut'), langkah = root.querySelector('ol');
  const p = { kita: KAMPUNG[simpan.kita] ? simpan.kita : 0, legenda: simpan.legenda >= 1 && simpan.legenda <= 11 ? simpan.legenda : 0, babak: BABAK[simpan.babak] ? simpan.babak : BAKU.babak, sulit: SULIT[simpan.sulit] ? simpan.sulit : BAKU.sulit, arena: arenaSah(simpan.arena), kiper: kiperSah(simpan.kiper) }, diam = matchMedia('(prefers-reduced-motion: reduce)');
  const pernah = !!KAMPUNG[simpan.lawan] && simpan.lawan !== p.kita; p.lawan = pernah ? simpan.lawan : (p.kita + 1) % KAMPUNG.length;
  let tahap = 0, karier = muatKarier(), lanjutan = false, tujuan = 0, usul = 0; // usul: nomor pemain yang diusulkan ke pengurus (0 = terserah mereka); lanjutan: meneruskan karier yang tersimpan, bukan membuat yang baru; tujuan: kampung yang dipilih untuk musim depan
  const pengundang = dariTautan(); let online = !!pengundang, lobi = null, menunggu = false; // online: layar versus sedang terbuka; menunggu: undangan Anda belum dijawab
  langkah.replaceChildren(...LANGKAH.map((t) => buat('li', { textContent: t })));

  return new Promise((selesai) => {
    const warnai = (el, k) => { const T = KAMPUNG[k]; el.style.setProperty('--w', T.warna[0]); el.style.setProperty('--w2', T.warna[1]); return el; };

    // ---- Versus ----
    const deretKampung = (nama, kini, ubah, larang = -1) => buat('fieldset', { className: 'deret' }, buat('legend', { textContent: nama }), ...KAMPUNG.map((T, k) => {
      const r = buat('input', { type: 'radio', name: nama, value: k, checked: k === kini, disabled: k === larang }), l = buat('label', { title: T.desa }, r, buat('span', { className: 'tersembunyi', textContent: T.desa })); r.addEventListener('change', () => { ubah(k); suara?.klik(); });
      l.insertAdjacentHTML('beforeend', lambang(k).replace('role="img"', 'aria-hidden="true"')); return l;
    }));
    const terangkan = (el, k) => { warnai(el, k).innerHTML = `${lambang(k)}<div><h2>${KAMPUNG[k].desa}</h2><p><b>${PAMUNGKAS[KAMPUNG[k].jurus].nama}</b> dan <b>${PAMUNGKAS[KAMPUNG[k].jurus2].nama}</b></p></div>`; return el; };
    const SEBAB = { tolak: 'Undanganmu ditolak.', sibuk: 'Pemain itu sedang bertanding.', beda: 'Versi game kalian berbeda. Keduanya perlu memuat ulang halaman.', tiada: 'ID itu tidak sedang online. Minta temanmu membuka game ini dulu.', gagal: 'Tidak bisa tersambung. Periksa internet kalian, lalu coba lagi.', lama: 'Undangan tidak dijawab.', batal: 'Undangan dibatalkan.' };
    const mulaiVersus = (laga) => { lobi.sibuk = true; try { localStorage.setItem(TERAKHIR, laga.versus.lawan); } catch { /* tidak apa-apa: ID lawan tidak diingat */ } const [n0, n1] = laga.versus.nama || []; pindahkan({}, { ...julukkan(laga.tim[0], KAMPUNG[laga.tim[0]].bintang[0], n0), ...julukkan(laga.tim[1], KAMPUNG[laga.tim[1]].bintang[0], n1) }); suara?.pilih(); root.querySelector('#undangan')?.close(); mendatar(); root.close(); selesai({ ...BAKU, ...laga }); };
    const kabarId = () => { const el = root.querySelector('#idku'); if (el) el.textContent = lobi.id; root.querySelectorAll('[data-id]').forEach((e) => { e.textContent = lobi.id; }); if (online && !menunggu) kabarLobi(!lobi.siap ? 'Menghubungkan ke lobi...' : pengundang ? `${pengundang} menunggumu. Pilih kampung, lalu tekan Undang.` : ''); };
    const kabarLobi = (t) => { const el = root.querySelector('#kabarlobi'); if (el) el.textContent = t; };
    // Jurus kiper: bawaan kampungnya, sampai pemain memilih sendiri. Pilihannya ikut berpindah kampung.
    const barisKiper = (k, nama = 'Jurus kiper') => baris(nama, KIPER, p.kiper || KAMPUNG[k].kiper, (v) => { p.kiper = v === KAMPUNG[k].kiper ? '' : v; });
    // Undangan masuk: muncul di atas layar mana pun selama belum bertanding.
    function ditantang({ id, nama, k, babak, arena: a }, putus) {
      return new Promise((jawab) => {
        let aku = p.kita === k ? (k + 1) % KAMPUNG.length : p.kita; const d = buat('dialog', { id: 'undangan' }), rupa = buat('div', { className: 'kampungku' }), ya = buat('button', { type: 'button', className: 'tbl ya', textContent: 'Terima' }), tidak = buat('button', { type: 'button', className: 'tbl gelap', textContent: 'Tolak' });
        let kiper = barisKiper(aku, 'Jurus kipermu'); const segarKiper = () => { const f = barisKiper(aku, 'Jurus kipermu'); kiper.replaceWith(f); kiper = f; };
        const selesaikan = (v) => { putus.removeEventListener('abort', hilang); d.close(); d.remove(); jawab(v); }, hilang = () => selesaikan(null);
        d.setAttribute('aria-labelledby', 'penantang'); d.append(buat('h2', { id: 'penantang', textContent: `${nama || id} menantangmu!` }), buat('p', { textContent: `Ia memakai ${KAMPUNG[k].desa}, ${BABAK[babak]} per babak, di ${ARENA[a].nama}. Pilih kampungmu:` }), deretKampung('Kampungmu lawan penantang', aku, (n) => { aku = n; terangkan(rupa, n); segarKiper(); }, k), terangkan(rupa, aku), kiper, buat('div', { className: 'jawaban' }, tidak, ya));
        ya.addEventListener('click', () => selesaikan({ k: aku, kiper: p.kiper })); tidak.addEventListener('click', () => selesaikan(null)); d.addEventListener('cancel', (e) => { e.preventDefault(); selesaikan(null); }); putus.addEventListener('abort', hilang);
        root.append(d); d.showModal(); ya.focus(); suara?.pilih();
      });
    }
    // Nama pilihan pengguna, satu untuk karier legenda dan versus. Kosong = nama asli pemainnya.
    function isianNama(asli, ket, ubah) {
      const el = buat('input', { id: 'namaku', type: 'text', value: namaKu(), placeholder: asli, autocomplete: 'off', spellcheck: false, maxLength: 12 }); el.setAttribute('autocapitalize', 'characters'); el.setAttribute('aria-describedby', 'ketnama');
      el.addEventListener('input', () => { const p = el.selectionStart, v = rapikanNama(el.value); if (v !== el.value) { el.value = v; el.setSelectionRange(Math.min(p, v.length), Math.min(p, v.length)); } simpanNama(v); ubah?.(); });
      return buat('div', { className: 'namaku' }, buat('label', { htmlFor: 'namaku', textContent: 'Namamu' }), el, buat('small', { id: 'ketnama', textContent: ket }));
    }
    function arena() {
      let lawan = pengundang; if (!lawan) try { lawan = rapikanId(localStorage.getItem(TERAKHIR) || ''); } catch { /* sama seperti di atas */ }
      const rupa = terangkan(buat('div', { className: 'kampungku' }), p.kita), isian = buat('input', { id: 'idlawan', type: 'text', value: lawan, placeholder: 'ABC234', autocomplete: 'off', spellcheck: false, maxLength: 12 }), salin = buat('button', { type: 'button', className: 'tbl gelap', textContent: 'Salin ID' });
      isian.setAttribute('autocapitalize', 'characters'); isian.addEventListener('input', () => { isian.value = rapikanId(isian.value); });
      salin.addEventListener('click', async () => { try { await navigator.clipboard.writeText(lobi.id); salin.textContent = 'Tersalin'; } catch { getSelection().selectAllChildren(root.querySelector('#idku')); salin.textContent = 'Tekan salin di papan ketik'; } setTimeout(() => { salin.textContent = 'Salin ID'; }, 1800); });
      const kirim = buat('button', { type: 'button', className: 'tbl', textContent: 'Bagikan tautan' }); // HP: lembar bagikan bawaan (WhatsApp dan lainnya); komputer: disalin
      kirim.addEventListener('click', async () => { const url = tautan(lobi.id); suara?.klik(); try { if (sentuh?.aktif && navigator.share) await navigator.share({ title: 'The Liga Bakuhantam', text: 'Kutantang kau tanding antarkampung!', url }); else { await navigator.clipboard.writeText(url); kirim.textContent = 'Tautan tersalin'; setTimeout(() => { kirim.textContent = 'Bagikan tautan'; }, 1800); } } catch (e) { if (e.name !== 'AbortError') kabarLobi(url); } });
      let kiper = barisKiper(p.kita); return buat('div', { className: 'arena' },
        buat('section', {}, buat('h2', { textContent: 'ID-mu' }), buat('output', { id: 'idku', textContent: lobi.id }), buat('div', { className: 'bagikan' }, kirim, salin), buat('p', { textContent: 'Temanmu tinggal membuka tautannya, lalu menekan Undang. Biarkan halaman ini terbuka: undangannya muncul di sini.' }), isianNama('Boleh kosong', 'Dipakai bintang timmu dan terlihat oleh lawan.')),
        buat('section', {}, buat('h2', {}, buat('label', { htmlFor: 'idlawan', textContent: 'ID lawan' })), isian, buat('p', { id: 'kabarlobi', role: 'status', textContent: !lobi.siap ? 'Menghubungkan ke lobi...' : lawan && lawan === pengundang ? `${lawan} menunggumu. Pilih kampung, lalu tekan Undang.` : '' })),
        buat('section', {}, buat('h2', { textContent: 'Kampungmu' }), rupa, deretKampung('Kampungmu', p.kita, (k) => { p.kita = k; if (p.lawan === k) p.lawan = (k + 1) % KAMPUNG.length; terangkan(rupa, k); const f = barisKiper(k); kiper.replaceWith(f); kiper = f; }), kiper),
        buat('section', {}, buat('h2', { textContent: 'Aturan laga' }), lapangan(), baris('Lama babak', BABAK, p.babak, (v) => { p.babak = Number(v); }), buat('p', { textContent: 'Lawan memilih kampungnya sendiri saat menerima undangan.' })));
    }
    async function kirimUndangan() {
      if (menunggu) return lobi.batal(); const id = rapikanId(root.querySelector('#idlawan').value);
      if (!sahId(id)) return kabarLobi('ID terdiri dari 6 huruf atau angka.'); if (id === lobi.id) return kabarLobi('Itu ID-mu sendiri. Masukkan ID temanmu.');
      menunggu = true; tombolLanjut(); suara?.pilih(); kabarLobi(`Menunggu jawaban ${id}...`); const h = await lobi.undang(id, { k: p.kita, babak: p.babak, arena: p.arena, kiper: p.kiper }); menunggu = false;
      if (h.laga) return mulaiVersus(h.laga); if (online) { tombolLanjut(); kabarLobi(SEBAB[h.sebab] || SEBAB.gagal); }
    }

    function beranda() {
      lanjutan = online = false; pindahkan(); if (!karier) p.legenda = 0;
      const bintang = karier ? pemainKarier(karier) : regu(p.kita)[KAMPUNG[p.kita].bintang[0] - 1], asal = karier ? karier.k : p.kita;
      const ubin = (kelas, nama, ket, gambar, pilih) => { const b = buat('button', { type: 'button', className: `ubin ${kelas}` }); b.innerHTML = `<span class="gambar">${gambar}</span><b>${nama}</b><span>${ket}</span>`; b.addEventListener('click', pilih); return b; };
      const duel = lambang(p.kita, { hidup: true }) + lambang(p.lawan, { hidup: true });
      const semua = [
        warnai(ubin('besar', 'Laga cepat', 'Kendalikan satu tim penuh, 11 lawan 11', duel, () => { p.legenda = 0; maju(); }), p.kita),
        warnai(ubin('legenda', karier ? 'Lanjutkan karier' : 'Karier legenda', karier ? `Musim ${karier.musim}, ${karier.hasil.length ? `peringkat ${peringkat(karier)} setelah ${karier.hasil.length} laga` : 'laga pertama'}${karier.poin ? ` · ${karier.poin} poin latihan` : ''}` : 'Satu pemain, status naik dari laga ke laga', `<strong>${bintang.nilai}</strong><em>${bintang.nama}<small>${PERAN[bintang.posisi]} · ${KAMPUNG[asal].desa}</small></em>`, () => { if (karier) return teruskan(); p.legenda = KAMPUNG[p.kita].bintang[0]; maju(); }), asal),
      ];
      semua.push(warnai(ubin('versus', 'Versus', 'Lawan temanmu: masukkan ID-nya, lalu undang', `<em><small>ID-mu</small><span data-id>${lobi?.id ?? ''}</span></em>`, () => { p.legenda = 0; online = true; maju(); }), p.lawan));
      const kecil = [ubin('ulang', 'Latihan kiper', rekorLatihan() ? `Terbaik ${rekorLatihan().toLocaleString('id-ID')} poin` : 'Tembakan beruntun, tiga nyawa', '', () => langsung('latihan')), ubin('ulang', 'Adu penalti', 'Lima tendangan, lalu satu per satu', '', () => langsung('adu'))];
      if (pernah && !simpan.legenda) kecil.push(ubin('ulang', 'Ulangi laga terakhir', `${KAMPUNG[simpan.kita].desa} lawan ${KAMPUNG[simpan.lawan].desa}`, '', () => { p.legenda = 0; tutup(); }));
      semua[0].style.setProperty('--foto', `url(${import.meta.env.BASE_URL}models/arena${p.arena}.jpg)`); semua[2].style.setProperty('--foto', `url(${import.meta.env.BASE_URL}models/arena${1 - p.arena}.jpg)`);
      const el = buat('div', { className: 'beranda' }, ...semua, buat('div', { className: 'kecil' }, ...kecil)); semua.push(...kecil);
      el.addEventListener('keydown', (e) => { const n = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], i = semua.indexOf(document.activeElement); if (!n || i < 0) return; e.preventDefault(); semua[(i + n + semua.length) % semua.length].focus(); });
      return el;
    }

    // Layar karier: klasemen, pelatih atau tawaran kampung lain, dan latihan dengan poin yang didapat.
    function teruskan() { suara?.pilih(); lanjutan = true; siapkanKarier(); tahap = 2; tampil(); }
    function siapkanKarier() { pindahkan(karier.susunan, julukkan(karier.k, karier.num, namaKu())); Object.assign(p, { kita: karier.k, lawan: lawanBerikut(karier), legenda: karier.num }); }
    const koma = (v) => v.toFixed(1).replace('.', ',');
    function latihan() {
      const kiri = buat('div', { className: 'karier' }), kanan = buat('div', { className: 'karier' }); let yakin = false; tujuan = dicoret(karier) ? tawaran(karier)[0] : karier.k; usul = 0;
      const berita = (c) => `<h2>Bursa antarmusim</h2><ul class="bursa">${kabarBursa(c).map((b) => { const orang = (q, k) => `<span>${lambang(k).replace('role="img"', 'aria-hidden="true"')}<b>${q.nama}</b> ${q.nilai}<small>ke ${KAMPUNG[k].singkat}</small></span>`; return `<li class="${b.kita ? 'kita' : ''}">${orang(b.masuk, b.ke)}<i>${PERAN[b.masuk.posisi]}</i>${orang(b.keluar, b.dari)}</li>`; }).join('')}</ul>`; // siapa bertukar kampung selama jeda musim, sebelum pekan pertama dimainkan
      function segar(fokus) {
        const c = karier, q = pemainKarier(c), usai = c.hasil.length === MUSIM, tempat = peringkat(c), minta = targetMusim(c), nama = (k) => KAMPUNG[k].desa;
        const baris = klasemen(c).map((t, i) => `<tr class="${t.k === c.k ? 'kita' : ''}"><td>${i + 1}</td><th scope="row">${lambang(t.k).replace('role="img"', 'aria-hidden="true"')}${nama(t.k)}</th><td>${t.main}</td><td>${t.menang}</td><td>${t.seri}</td><td>${t.kalah}</td><td>${t.masuk}-${t.kemasukan}</td><td><b>${t.poin}</b></td></tr>`).join('');
        kiri.innerHTML = `<h2>Musim ${c.musim}${!usai ? `, pekan ${c.hasil.length + 1} dari ${MUSIM}` : tempat === 1 ? ': juara Piala Kades!' : ` selesai di peringkat ${tempat}`}</h2>
          ${!c.hasil.length && c.bursa.length ? berita(c) : ''}<table class="klasemen"><thead><tr><th></th><th scope="col">Kampung</th><th scope="col">Main</th><th scope="col">M</th><th scope="col">S</th><th scope="col">K</th><th scope="col">Gol</th><th scope="col">Poin</th></tr></thead><tbody>${baris}</tbody></table>
          ${c.hasil.length ? `<ol class="musim">${c.hasil.map(([k, a, b, gol, nilai]) => `<li class="${a > b ? 'menang' : a < b ? 'kalah' : ''}" title="${nama(k)}">${lambang(k)}<b>${a}-${b}</b><small>${koma(nilai)}${gol ? ` · ${gol} gol` : ''}</small></li>`).join('')}</ol>` : ''}`;
        const kabar = buat('section', { className: 'pelatih' }), percaya = `<label>Kepercayaan pelatih: <b>${sebutanPercaya(c.percaya)}</b><meter min="0" max="100" low="${LEPAS}" high="50" optimum="100" value="${c.percaya}"></meter></label>`;
        if (!usai) kabar.innerHTML = `<h2>Kata pelatih</h2><p>Laga berikutnya lawan ${nama(p.lawan)}: <b>${teksTarget(targetLaga(c, p.babak, p.lawan))}</b>.</p><p>Target semusim: ${minta === 1 ? 'juara Piala Kades' : `peringkat ${minta} atau lebih baik`}.</p>${percaya}`;
        else {
          const minat = tawaran(c), pilihan = [...(dicoret(c) ? [] : [c.k]), ...minat];
          kabar.innerHTML = `<h2>${dicoret(c) ? 'Pelatih mencoretmu' : minat.length ? 'Tawaran kampung lain' : 'Musim depan'}</h2><p>${tempat <= minta ? 'Target musim tercapai' : `Target musim (peringkat ${minta}) meleset`}. ${dicoret(c) ? 'Pilih kampung yang mau menampungmu.' : minat.length ? 'Nama, wajah, dan statusmu ikut pindah. Jurusnya mengikuti kampung baru.' : 'Belum ada kampung yang tertarik. Naikkan nilai rapormu.'}</p>${percaya}`;
          if (minat.length) kabar.append(buat('fieldset', { className: 'pinangan' }, buat('legend', { className: 'tersembunyi', textContent: 'Kampung musim depan' }), ...pilihan.map((k) => {
            const r = buat('input', { type: 'radio', name: 'pinangan', value: k, checked: k === tujuan }), l = buat('label', {}, r); l.insertAdjacentHTML('beforeend', `<span>${lambang(k).replace('role="img"', 'aria-hidden="true"')}<b>${k === c.k ? 'Bertahan' : nama(k)}</b><small>${PAMUNGKAS[KAMPUNG[k].jurus].nama}</small></span>`);
            r.addEventListener('change', () => { tujuan = k; usul = 0; suara?.klik(); tombolLanjut(); const f = kabar.querySelector('.usulan'); if (f) { f.hidden = k !== c.k; f.querySelector('input').checked = true; } }); return l;
          })));
          const incar = incaran(c), kotak = (n, isi) => { const r = buat('input', { type: 'radio', name: 'usulan', value: n, checked: n === usul }), l = buat('label', {}, r); l.insertAdjacentHTML('beforeend', `<span>${isi}</span>`); r.addEventListener('change', () => { usul = n; suara?.klik(); }); return l; };
          if (incar.length) kabar.append(buat('section', { className: 'usulan', hidden: tujuan !== c.k }, buat('h2', { textContent: 'Usulkan pemain baru' }), buat('p', { textContent: 'Pengurus mendatangkan satu pilihanmu. Makin dipercaya pelatih, makin bagus pemain yang bisa diusulkan.' }), buat('fieldset', { className: 'pinangan' }, buat('legend', { className: 'tersembunyi', textContent: 'Pemain yang diusulkan' }), kotak(0, '<b>Terserah pengurus</b><small>Pertukarannya diundi</small>'),
            ...incar.map((o) => kotak(o.num, `<b>${o.masuk.nama} ${o.masuk.nilai}</b><small>${PERAN[o.masuk.posisi]}, ${KAMPUNG[o.dari].singkat}</small><small>ganti ${o.keluar.nama} ${o.keluar.nilai}</small>`)))));
        }
        kiri.querySelector('h2').after(kabar); tombolLanjut();
        const deret = buat('div', { className: 'latih' }, ...Object.entries(latihanBagi(c.num)).map(([g, n]) => { const b = buat('button', { type: 'button', disabled: !bisaLatih(c, g) }); b.dataset.g = g; b.innerHTML = `<span>${n}</span><b>${q.kartu[g]}</b><i>${c.naik[g] ? `+${c.naik[g]}` : ''}</i>`; b.addEventListener('click', () => { karier = latih(karier, g); simpanKarier(karier); suara?.klik(); segar(g); }); return b; }));
        const hapus = buat('button', { type: 'button', className: 'hapus', textContent: yakin ? `Ya, ganti karier ${q.nama}` : 'Mulai karier baru' }); // yang lama baru tertimpa saat kickoff laga pertama
        hapus.addEventListener('click', () => { if (!yakin) { yakin = true; segar('hapus'); return; } karier = null; lanjutan = false; pindahkan(); p.legenda = KAMPUNG[p.kita].bintang[0]; suara?.pilih(); tahap = 1; tampil(); });
        const kartuku = buat('div', {}, kartuPemain(q)); kanan.replaceChildren(isianNama(pemainAsli(c.asal, c.num).nama, 'Dicetak di punggung kausmu.', () => { siapkanKarier(); kartuku.replaceChildren(kartuPemain(pemainKarier(karier))); }), kartuku, buat('h2', { textContent: 'Latihan' }), buat('p', { textContent: c.poin ? `${c.poin} poin latihan. Tiap poin menaikkan satu kelompok status.` : 'Poin latihan habis. Dapatkan lagi dari target pelatih, nilai rapor, gol, dan kemenangan.' }), deret,
          buat('p', { textContent: `Sepanjang karier: ${c.main} laga, ${c.gol} gol${c.main ? `, rata-rata nilai ${koma(c.jumlah / c.main)}` : ''}${c.juara ? `, ${c.juara} kali juara` : ''}.` }),
          ...(c.riwayat.length ? [buat('p', { className: 'riwayat', textContent: c.riwayat.slice(-4).map(([m, k, t, gol]) => `Musim ${m}: ${KAMPUNG[k].singkat}, peringkat ${t}, ${gol} gol`).join(' · ') })] : []), hapus);
        if (fokus) (fokus === 'hapus' ? hapus : [deret.querySelector(`[data-g="${fokus}"]:enabled`), deret.querySelector(':enabled'), lanjut].find(Boolean)).focus();
      }
      segar(); return buat('div', { className: 'cara ruang' }, kiri, kanan);
    }
    function tombolLanjut() { lanjut.textContent = online ? (menunggu ? 'Batalkan undangan' : 'Undang') : tahap === 3 ? 'Kickoff' : lanjutan && tahap === 2 && tujuan !== karier.k ? `Pindah ke ${KAMPUNG[tujuan].singkat}` : lanjutan && tahap === 2 && karier.hasil.length === MUSIM ? 'Musim baru' : 'Lanjut'; }

    // Dua sisi berhadapan. Deretan lambang kecil = tombol radio bawaan, jadi panah kiri dan kanan langsung mengganti tim; Tab pindah sisi.
    function tim() {
      const el = buat('div', { className: 'duel' }), tengah = buat('div', { className: 'tengah' }), sisi = {};
      const bandingkan = () => {
        const a = nilaiKampung(p.kita), b = nilaiKampung(p.lawan), panjang = (v) => `${Math.max(6, (v - 60) / 30 * 100)}%`;
        warnai(tengah, p.kita).style.setProperty('--l', KAMPUNG[p.lawan].warna[0]);
        tengah.innerHTML = `<b class="vs">VS</b>${Object.entries(BARIS).map(([n, t]) => `<div class="adu"><strong class="${a[n] >= b[n] ? 'unggul' : ''}">${a[n]}</strong><span>${t}</span><strong class="${b[n] >= a[n] ? 'unggul' : ''}">${b[n]}</strong><i style="width:${panjang(a[n])}"></i><i style="width:${panjang(b[n])}"></i></div>`).join('')}`;
        for (const [s, lain] of [['kita', 'lawan'], ['lawan', 'kita']]) sisi[s].querySelectorAll('input').forEach((r) => { r.disabled = Number(r.value) === p[lain]; r.checked = Number(r.value) === p[s]; });
      };
      for (const s of ['kita', 'lawan']) {
        const profil = buat('div', { className: 'profil' }), deret = buat('fieldset', { className: 'deret' }, buat('legend', { textContent: s === 'kita' ? 'Kampungmu' : 'Lawan' }));
        const segar = (arah = 0) => {
          const k = p[s], T = KAMPUNG[k], [ket, jenis] = JURUS_KET[T.jurus], n = bintangKampung(k); warnai(sisi[s], k);
          profil.innerHTML = `<div class="panji">${lambang(k, { hidup: true })}</div><h2>${T.desa}</h2><p>${T.julukan}</p><div class="bintang" role="img" aria-label="${String(n).replace('.', ',')} dari 5 bintang" style="--n:${n}"></div>
            <div class="khas">${kaos(k)}<div class="jurus ${jenis}"><small>Jurus ${jenis === 'serang' ? 'menyerang' : 'bertahan'} · formasi ${T.formasi}</small><b>${PAMUNGKAS[T.jurus].nama}</b><span>${ket}</span><small>Jurus kedua</small><b>${PAMUNGKAS[T.jurus2].nama}</b><span>${JURUS_KET[T.jurus2][0]}</span><small>Jurus kiper</small><b>${KIPER[T.kiper]}</b></div></div>`;
          if (arah && !diam.matches) profil.querySelector('.panji').animate([{ transform: `translateX(${arah * 46}px) scale(.86)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
        };
        const ganti = (k, arah) => { p[s] = k; if (s === 'kita') p.legenda &&= KAMPUNG[k].bintang[0]; segar(arah); bandingkan(); suara?.klik(); };
        const geser = (n) => { let k = p[s]; do k = (k + n + KAMPUNG.length) % KAMPUNG.length; while (k === p[s === 'kita' ? 'lawan' : 'kita']); ganti(k, n); };
        KAMPUNG.forEach((T, k) => { const r = buat('input', { type: 'radio', name: s, value: k }), l = buat('label', { title: T.desa }, r, buat('span', { className: 'tersembunyi', textContent: T.desa })); r.addEventListener('change', () => ganti(k, Math.sign(k - p[s]))); l.insertAdjacentHTML('beforeend', lambang(k).replace('role="img"', 'aria-hidden="true"')); deret.append(l); });
        const panah = (n, tanda, nama) => { const b = buat('button', { type: 'button', className: `panah ${n < 0 ? 'kiri' : 'kanan'}`, ariaLabel: nama, textContent: tanda }); b.addEventListener('click', () => geser(n)); return b; };
        sisi[s] = buat('section', { className: `sisi ${s}` }, buat('p', { className: 'peran', textContent: s === 'kita' ? 'Kandang' : 'Tandang' }), panah(-1, '‹', 'Kampung sebelumnya'), profil, panah(1, '›', 'Kampung berikutnya'), deret); segar();
      }
      const acak = buat('button', { type: 'button', id: 'acak', className: 'tbl gelap', textContent: 'Acak lawan' }); acak.addEventListener('click', () => { const sisa = KAMPUNG.map((_, k) => k).filter((k) => k !== p.lawan && k !== p.kita); const k = sisa[Math.floor(Math.random() * sisa.length)]; sisi.lawan.querySelector(`[value="${k}"]`).click(); });
      bandingkan(); el.append(sisi.kita, buat('div', { className: 'poros' }, tengah, acak), sisi.lawan); return el;
    }

    function skuad() {
      const dipakai = () => { pindahkan({}, p.legenda ? julukkan(p.kita, p.legenda, namaKu()) : {}); semua = regu(p.kita); }; let semua; dipakai(); const samping = buat('div', { className: 'rincian' }), tabel = buat('div', { className: 'regu' }); let lihat = p.legenda || KAMPUNG[p.kita].bintang[0];
      function segar() {
        tabel.replaceChildren(...semua.map((q) => {
          const b = buat('button', { type: 'button', disabled: !!p.legenda && q.num > 11 }); b.setAttribute('aria-pressed', q.num === lihat);
          b.innerHTML = `<span>${q.num}</span><b>${q.nama}${q.bintang ? ' ★' : ''}</b><span>${PERAN[q.posisi]}${q.num > 11 ? ' (cadangan)' : ''}</span><strong>${q.nilai}</strong>`;
          b.addEventListener('click', () => { lihat = q.num; if (p.legenda) { p.legenda = lihat; root.querySelector('#namaku').placeholder = pemainAsli(p.kita, lihat).nama; } dipakai(); suara?.klik(); segar(); tabel.children[q.num - 1].focus(); }); return b;
        }));
        samping.replaceChildren(kartuPemain(semua[lihat - 1]));
      }
      tabel.addEventListener('keydown', (e) => { const n = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!n) return; e.preventDefault(); let i = [...tabel.children].indexOf(document.activeElement); do i += n; while (tabel.children[i]?.disabled); tabel.children[i]?.click(); });
      segar(); return buat('div', { className: 'cara' }, p.legenda ? buat('div', {}, isianNama(pemainAsli(p.kita, p.legenda).nama, 'Pilih pemain di bawah, lalu beri nama sendiri. Dicetak di punggung kausnya.', () => { dipakai(); segar(); }), tabel) : tabel, samping);
    }

    const baris = (nama, opsi, kini, ubah) => buat('fieldset', { className: 'atur' }, buat('legend', { textContent: nama }), ...Object.entries(opsi).map(([v, t]) => { const r = buat('input', { type: 'radio', name: nama, value: v, checked: String(kini) === v }); r.addEventListener('change', () => { ubah(v); suara?.klik(); }); return buat('label', {}, r, buat('span', { textContent: t })); }));
    // Arena: kartu bergambar potret lapangannya. Hanya tampilan; aturan dan ukuran lapangannya sama.
    const lapangan = () => buat('fieldset', { className: 'lapangan' }, buat('legend', { textContent: 'Lapangan' }), ...ARENA.map((A, i) => { const r = buat('input', { type: 'radio', name: 'arena', value: i, checked: i === p.arena }), l = buat('label', {}, r); l.insertAdjacentHTML('beforeend', `<span><img src="${import.meta.env.BASE_URL}models/arena${i}.jpg" alt="" width="800" height="450"><b>${A.nama}</b><small>${A.ket}</small></span>`); r.addEventListener('change', () => { p.arena = i; suara?.klik(); root.querySelector('.siap')?.style.setProperty('--foto', `url(${import.meta.env.BASE_URL}models/arena${i}.jpg)`); }); return l; }));
    function laga() {
      const siap = warnai(buat('div', { className: 'siap' }), p.kita), [a, b] = [p.kita, p.lawan], bintang = p.legenda && (lanjutan ? pemainKarier(karier) : regu(a)[p.legenda - 1]); siap.style.setProperty('--l', KAMPUNG[b].warna[0]); siap.style.setProperty('--foto', `url(${import.meta.env.BASE_URL}models/arena${p.arena}.jpg)`);
      siap.innerHTML = `<div>${lambang(a, { hidup: true })}</div><b class="vs">VS</b><div>${lambang(b, { hidup: true })}</div><p>${bintang ? `${bintang.num} ${bintang.nama}, laga ${lanjutan ? karier.main + 1 : 1}` : 'Laga cepat'}</p>${bintang ? '<p class="pesan"></p>' : ''}`;
      const pesan = () => { if (bintang) siap.querySelector('.pesan').textContent = `Target pelatih: ${teksTarget(targetLaga(calon(), p.babak, b)).toLowerCase()}`; }; pesan(); // hitungannya mengikuti lama babak
      const jarak = { 0.7: 'Dekat', 1: 'Sedang', 1.3: 'Jauh' }, dekat = Object.keys(jarak).sort((x, y) => Math.abs(x - jarakTersimpan()) - Math.abs(y - jarakTersimpan()))[0];
      return buat('div', { className: 'laga' }, buat('div', { className: 'muka-laga' }, siap, lapangan()), buat('div', { className: 'aturan' },
        baris('Lama babak', BABAK, p.babak, (v) => { p.babak = Number(v); pesan(); }),
        baris('Kesulitan', Object.fromEntries(Object.entries(SULIT).map(([k, t]) => [k, t.nama])), p.sulit, (v) => { p.sulit = v; }), barisKiper(a),
        p.legenda ? baris('Kamera legenda', Object.fromEntries((p.legenda === 1 ? URUTAN_KIPER : URUTAN).map((k) => [k, KAMERA[k].nama])), kameraTersimpan(p.legenda === 1), (v) => simpanKamera(v, p.legenda === 1)) : baris('Jarak kamera', jarak, dekat, (v) => simpanJarak(Number(v))),
        ...(sentuh?.aktif ? [(() => { const b = buat('button', { type: 'button', className: 'tbl gelap', textContent: 'Atur tombol' }), f = buat('fieldset', { className: 'atur' }, buat('legend', { textContent: 'Kontrol sentuh' }), b); b.addEventListener('click', () => sentuh.mengatur()); return f; })()] : []),
        ...(suara ? [baris('Suara', { ya: 'Nyala', tidak: 'Mati' }, suara.senyap ? 'tidak' : 'ya', (v) => suara.atur({ senyap: v === 'tidak' })), baris('Komentator', { ya: 'Bersuara', tidak: 'Teks saja' }, suara.bicara ? 'ya' : 'tidak', (v) => suara.atur({ bicara: v === 'ya' }))] : [])));
    }

    function tampil() {
      [...langkah.children].forEach((l, i) => { if (i === tahap) l.setAttribute('aria-current', 'step'); else l.removeAttribute('aria-current'); });
      langkah.hidden = online; judul.textContent = online ? 'Versus' : ['The Liga Bakuhantam', 'Pilih tim', lanjutan ? 'Kariermu' : p.legenda ? 'Pilih pemainmu' : 'Lihat regumu', 'Siap tanding'][tahap]; root.dataset.tahap = tahap;
      kembali.hidden = lanjut.hidden = !tahap; tombolLanjut();
      const el = [beranda, online ? arena : tim, lanjutan ? latihan : skuad, laga][tahap](); isi.replaceChildren(el); isi.scrollTop = 0;
      if (!diam.matches) el.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'ease-out' });
      (tahap === 3 ? lanjut : isi.querySelector(online ? '#idlawan' : tahap === 2 ? (lanjutan ? '.pinangan :checked, .latih :enabled' : '[aria-pressed=true]') : tahap ? 'input:checked' : simpan.legenda && karier ? '.legenda' : 'button') || lanjut).focus({ preventScroll: true });
    }
    function tutup() {
      try { localStorage.setItem(SIMPAN, JSON.stringify({ kita: p.kita, lawan: p.lawan, legenda: p.legenda, babak: p.babak, sulit: p.sulit, arena: p.arena, kiper: p.kiper })); } catch { /* tidak apa-apa: pilihan berlaku untuk laga ini saja */ }
      if (p.legenda) { karier = calon(); simpanKarier(karier); }
      lobi.sibuk = true;
      mendatar(); suara?.pilih(); root.close(); selesai({ tim: [p.kita, p.lawan], legenda: p.legenda, babak: p.babak, sulit: p.sulit, arena: p.arena, kiper: [p.kiper, ''], karier: p.legenda ? karier : null, naik: p.legenda ? karier.naik : null });
    }
    // Latihan kiper dan adu penalti: langsung ke lapangan dengan kampung pilihan terakhir, tanpa menyentuh karier.
    function langsung(jenis) { const kiper = jenis === 'latihan'; pindahkan({}, kiper ? julukkan(p.kita, 1, namaKu()) : {}); lobi.sibuk = true; mendatar(); suara?.pilih(); root.close(); selesai({ ...BAKU, tim: [p.kita, p.lawan], legenda: kiper ? 1 : 0, jenis, sulit: p.sulit, arena: p.arena, kiper: [p.kiper, ''], karier: null, naik: null }); }
    // Karier yang akan dimainkan: yang tersimpan, atau yang baru dengan benih undian laga kampung lain.
    const benih = Math.floor(Math.random() * 1e6), calon = () => (lanjutan ? karier : karierBaru(p.kita, p.legenda, benih));
    function maju() {
      if (online && tahap === 1) return kirimUndangan();
      if (tahap === 3) return tutup();
      if (tahap === 2 && lanjutan && karier.hasil.length === MUSIM) { karier = musimBaru(karier, tujuan, usul); simpanKarier(karier); siapkanKarier(); suara?.pilih(); return tampil(); } // tetap di layar karier: kabar bursa dibaca dulu
      suara?.pilih(); tahap++; tampil();
    }
    const mundur = () => { if (menunggu) lobi.batal(); if (tahap) { suara?.klik(); karier ||= muatKarier(); tahap = lanjutan && tahap === 2 ? 0 : tahap - 1; tampil(); } };
    root.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); if (tahap) maju(); }); kembali.addEventListener('click', mundur);
    root.addEventListener('cancel', (e) => { e.preventDefault(); mundur(); }); // Esc = kembali selangkah
    lobi = createLobi({ saatStatus: kabarId, saatUndangan: ditantang, saatMain: mulaiVersus, babakSah: (v) => Object.hasOwn(BABAK, v) });
    if (pengundang) tahap = 1; root.showModal(); tampil();
    aset?.catch(() => root.close()); // aset gagal dimuat: pesan galat di bawahnya harus terlihat
  });
}
