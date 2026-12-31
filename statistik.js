// Layar statistik: pemain terbaik, rincian tiap pemain, perbandingan tim, dan tabel semua pemain. Dipakai di akhir laga dan di menu jeda. Hitungannya di stat.js.
import { TUNE } from './game.js';
import { KAMPUNG } from './tim.js';
import { PETAK, POIN, jumlahTim, pemainTerbaik, persen, poinAksi } from './stat.js';
import { lambang3d as lambang } from './lambang3d.js';

const buat = (tag, isi = {}, ...anak) => { const e = Object.assign(document.createElement(tag), isi); e.append(...anak); return e; };
const koma = (v, n = 1) => v.toFixed(n).replace('.', ','), ribu = (v) => Math.round(v).toLocaleString('id-ID'), dari = (a, b) => `${a} dari ${b}`, mutu = (v) => (v >= 7.95 ? 'jago' : v >= 6.95 ? 'bagus' : v >= 5.45 ? 'biasa' : 'buruk');
const SEBAB = { gol: 'gol', asis: 'asis', tangkap: 'penyelamatan', kunci: 'umpan kunci', sela: 'operan dipotong', rebut: 'bola direbut', tepat: 'tembakan tepat', kecoh: 'lawan terkecoh', tembak: 'tembakan', umpan: 'operan sampai', banting: 'bantingan', pukul: 'pukulan' };
const menitLaga = (o) => Math.max(1, Math.min(90, Math.round(o.menit / (2 * TUNE.half) * 90))), km = (v) => `${koma(v / 1000)} km`;

export function createStatistik(game, squad, foto, { deret, usai, kabar }) {
  let lihat = 'mvp', orang = null; const saya = () => game.players[game.bintang >= 0 ? game.bintang : game.me];
  const nama = (o) => squad.nama(o.team, o.num), desa = (t) => KAMPUNG[game.tim[t]], warnai = (el, t) => { el.style.setProperty('--w', desa(t).warna[0]); el.style.setProperty('--w2', desa(t).warna[1]); return el; };
  const nilai = (o) => buat('b', { className: `angka-nilai ${mutu(o.nilai)}`, textContent: koma(o.nilai), title: 'Nilai laga' });
  const main = () => game.stat.filter((o) => o.menit > 0), menang = () => { const [a, b] = game.score; return game.adu?.menang >= 0 ? game.adu.menang : a > b ? 0 : b > a ? 1 : -1; };

  const HALAMAN = {
    mvp() {
      const o = pemainTerbaik(game.stat, usai() ? menang() : -1); if (!o) return buat('p', { className: 'catatan', textContent: 'Statistik muncul setelah laga berjalan.' });
      const muka = buat('div', { className: 'mvp-muka' }), pasang = (g) => { if (g) muka.style.backgroundImage = `url(${g})`; }; pasang(foto(o.num, pasang, o.team)); muka.insertAdjacentHTML('beforeend', lambang(game.tim[o.team]).replace('role="img"', 'aria-hidden="true"'));
      const jasa = Object.entries(POIN).map(([k, v]) => [k, v * o[k]]).filter(([, v]) => v).sort((a, b) => b[1] - a[1]).slice(0, 4), skor = main().sort((a, b) => b.nilai - a.nilai || poinAksi(b) - poinAksi(a));
      const A = game.adu, catatan = usai() ? kabar() : '';
      return buat('div', { className: 'mvp' },
        warnai(buat('article', { className: 'mvp-kartu' }, muka, buat('div', {}, buat('small', { textContent: usai() ? 'Pemain terbaik' : 'Terbaik sejauh ini' }), buat('h3', { textContent: nama(o) }), buat('p', { textContent: `${o.num} · ${desa(o.team).desa}` }), buat('p', { className: 'mvp-angka' }, nilai(o), buat('span', {}, buat('b', { textContent: ribu(poinAksi(o)) }), ' poin aksi')), buat('ul', {}, ...jasa.map(([k, v]) => buat('li', {}, buat('b', { textContent: o[k] }), ` ${SEBAB[k]}`, buat('i', { textContent: `+${ribu(v)}` })))))), o.team),
        buat('section', { className: 'mvp-sisi' }, ...(A?.jenis === 'penalti' ? [buat('p', { className: 'catatan', textContent: `Adu penalti ${A.hasil.map((h) => h.reduce((a, b) => a + b, 0)).join('-')}` })] : []), ...(catatan ? [buat('p', { className: 'kabar-karier', textContent: catatan })] : []), ...[0, 1].map((t) => buat('div', {}, buat('h3', { textContent: `Terbaik ${desa(t).desa}` }), buat('ol', { className: 'unggul' }, ...skor.filter((q) => q.team === t).slice(0, 3).map(baris))))));
    },
    pemain() {
      const semua = main(); orang = semua.find((o) => orang && o.team === orang.team && o.num === orang.num) || semua.find((o) => o.team === 0 && o.num === saya().num) || semua[0]; if (!orang) return HALAMAN.mvp();
      const o = orang, pilih = buat('select', { ariaLabel: 'Pilih pemain' }, ...[0, 1].map((t) => buat('optgroup', { label: desa(t).desa }, ...semua.filter((q) => q.team === t).sort((a, b) => a.num - b.num).map((q) => buat('option', { value: `${q.team}-${q.num}`, textContent: `${q.num} ${nama(q)}`, selected: q === o }))))); pilih.addEventListener('change', () => { const [t, n] = pilih.value.split('-').map(Number); orang = { team: t, num: n }; segar('select'); });
      const d = (judul, ...isi) => buat('section', {}, buat('h3', { textContent: judul }), buat('dl', {}, ...isi.map(([n, v]) => buat('div', {}, buat('dt', { textContent: n }), buat('dd', { textContent: v }))))), hadang = o.tangkap + o.bobol;
      return buat('div', { className: 'rincian-stat' }, warnai(buat('div', { className: 'kepala-stat' }, pilih, buat('p', {}, nilai(o), buat('span', {}, buat('b', { textContent: ribu(poinAksi(o)) }), ' poin aksi')), peta(o)), o.team), buat('div', { className: 'kelompok' },
        ...(o.kiper ? [d('Kiper', ['Penyelamatan', o.tangkap], ['Kebobolan', o.bobol], ['Tembakan digagalkan', `${persen(o.tangkap, hadang)}%`])] : []),
        d('Serangan', ['Gol', o.gol], ['Asis', o.asis], ['Tembakan', o.tembak], ['Tepat sasaran', dari(Math.min(o.tepat, o.tembak), o.tembak)], ['Peluang gol (xG)', koma(o.xg, 2)], ['Lawan terkecoh', dari(o.kecoh, o.coba)]),
        d('Umpan', ['Operan sampai', dari(o.umpan, o.oper)], ['Akurasi', `${persen(o.umpan, o.oper)}%`], ['Umpan kunci', o.kunci], ['Umpan silang', o.silang], ['Kehilangan bola', o.hilang]),
        d('Bertahan', ['Bola direbut', o.rebut], ['Operan dipotong', o.sela], ['Pelanggaran', o.langgar], ['Kartu kuning', o.kartu], ['Offside', o.offside]),
        d('Tarkam', ['Pukulan dan tendangan', o.pukul], ['Bantingan', o.banting], ['Lawan pingsan', o.roboh], ['Jurus', o.jurus]),
        d('Fisik', ['Bermain', `${menitLaga(o)} menit`], ['Jarak tempuh', km(o.jarak)], ['Lari cepat', km(o.sprint)], ['Menguasai bola', `${Math.round(o.kuasa)} detik`])));
    },
    tim() {
      const [a, b] = [0, 1].map((t) => jumlahTim(game.stat, t)), P = Math.round(a.bola);
      const adu = (n, x, y, tulis = (v) => v) => { const el = buat('div', {}, buat('b', { textContent: tulis(x), className: x > y ? 'unggul' : '' }), buat('span', { textContent: n }), buat('b', { textContent: tulis(y), className: y > x ? 'unggul' : '' }), buat('i')); el.style.setProperty('--n', `${x + y ? x / (x + y) * 100 : 50}%`); return el; };
      const el = buat('div', { className: 'banding' }, adu('Penguasaan bola', P, 100 - P, (v) => `${v}%`), adu('Tembakan', a.tembak, b.tembak), adu('Tepat sasaran', Math.min(a.tepat, a.tembak), Math.min(b.tepat, b.tembak)), adu('Peluang gol (xG)', a.xg, b.xg, koma), adu('Operan sampai', a.umpan, b.umpan), adu('Akurasi operan', persen(a.umpan, a.oper), persen(b.umpan, b.oper), (v) => `${v}%`), adu('Umpan kunci', a.kunci, b.kunci), adu('Umpan silang', a.silang, b.silang), adu('Lawan terkecoh', a.kecoh, b.kecoh), adu('Bola direbut', a.rebut, b.rebut), adu('Operan dipotong', a.sela, b.sela), adu('Penyelamatan', a.tangkap, b.tangkap),
        adu('Sepak pojok', a.pojok, b.pojok), adu('Lemparan ke dalam', a.lempar, b.lempar), adu('Offside', a.offside, b.offside), adu('Pelanggaran', a.langgar, b.langgar), adu('Kartu kuning', a.kartu, b.kartu), adu('Pukulan dan tendangan', a.pukul, b.pukul), adu('Bantingan', a.banting, b.banting), adu('Jarak tempuh', a.jarak, b.jarak, km));
      el.style.setProperty('--w', desa(0).warna[0]); el.style.setProperty('--l', desa(1).warna[0]); return el;
    },
    semua() {
      const terbaik = pemainTerbaik(game.stat, usai() ? menang() : -1), KOLOM = [['Gol', (o) => o.gol], ['Asis', (o) => o.asis], ['Tembak', (o) => o.tembak], ['Operan', (o) => `${persen(o.umpan, o.oper)}%`], ['Rebut', (o) => o.rebut + o.sela], ['Selamat', (o) => o.tangkap], ['Pukul', (o) => o.pukul + o.banting], ['Poin', (o) => ribu(poinAksi(o))]];
      return buat('div', { className: 'dua-tabel' }, ...[0, 1].map((t) => { const el = buat('table', { className: 'klasemen tabel-stat' }), aku = saya().num; el.append(buat('caption', { textContent: desa(t).desa }), buat('thead', {}, buat('tr', {}, buat('th', { textContent: 'Pemain', scope: 'col' }), ...KOLOM.map(([n]) => buat('th', { textContent: n, scope: 'col' })), buat('th', { textContent: 'Nilai', scope: 'col' }))), buat('tbody', {}, ...main().filter((o) => o.team === t).sort((x, y) => y.nilai - x.nilai).map((o) => buat('tr', { className: !t && o.num === aku ? 'kita' : '' }, buat('th', { scope: 'row', textContent: `${o.num} ${nama(o)}${o === terbaik ? ' ★' : ''}` }), ...KOLOM.map(([, f]) => buat('td', { textContent: f(o) })), buat('td', {}, nilai(o)))))); return el; }));
    },
  };
  function baris(o) { const li = buat('li', {}, buat('span', { textContent: `${o.num} ${nama(o)}` }), buat('small', { textContent: `${ribu(poinAksi(o))} poin` }), nilai(o)); return li; }
  // Peta posisi: makin terang, makin lama pemain di sana. Arah serang selalu ke kanan.
  function peta(o) {
    const [L, T] = PETAK, puncak = Math.max(...o.petak) || 1, el = buat('figure', { className: 'peta-panas' });
    el.innerHTML = `<svg viewBox="0 0 105 68" role="img" aria-label="Peta posisi pemain"><rect width="105" height="68" class="tanah"/><g class="panas">${o.petak.map((v, i) => (v / puncak > 0.03 ? `<circle cx="${((i % L) + 0.5) * 105 / L}" cy="${(Math.floor(i / L) + 0.5) * 68 / T}" r="${7 + 5 * Math.sqrt(v / puncak)}" fill="${v / puncak > 0.55 ? '#e0311f' : v / puncak > 0.22 ? '#ffc61a' : '#fff3a8'}" opacity="${(0.25 + 0.7 * Math.sqrt(v / puncak)).toFixed(2)}"/>` : '')).join('')}</g><path class="kapur" d="M.5 .5h104v67h-104zM52.500 .5v67M.5 13.800h16.500v40.400H.5M104.500 13.800H88v40.400h16.500"/><circle class="kapur" cx="52.500" cy="34" r="9.150"/></svg><figcaption>Menyerang ke kanan →</figcaption>`; return el;
  }
  let akar = null; const PILIH = [['mvp', 'Pemain terbaik'], ['pemain', 'Tiap pemain'], ['tim', 'Tim'], ['semua', 'Semua pemain']];
  function segar(fokus) {
    const [a, b] = game.score, kepala = buat('header', { className: 'skor-stat' }); kepala.innerHTML = `${lambang(game.tim[0])}<b></b><strong>${a}-${b}</strong>${game.adu?.jenis === 'penalti' ? `<small>pen ${game.adu.hasil.map((h) => h.reduce((x, y) => x + y, 0)).join('-')}</small>` : ''}<b></b>${lambang(game.tim[1])}`; kepala.querySelectorAll('b').forEach((e, t) => { e.textContent = desa(t).desa; });
    akar.replaceChildren(buat('div', { className: 'atas-stat' }, kepala, deret('Statistik', PILIH, lihat, (v) => { lihat = v; segar('input:checked'); })), HALAMAN[lihat]()); if (fokus) akar.querySelector(fokus)?.focus({ preventScroll: true });
  }
  return () => { akar = buat('div', { className: 'statistik' }); segar(); return akar; };
}
