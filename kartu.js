// Kartu profil pemain: segi enam, enam angka, dan status kecil penyusunnya. Dipakai layar pilih tim dan menu taktik. Isinya hanya data dari tim.js.
import { STATUS, STATUS_KIPER, LABEL, DRIBEL, LAJU, PERAN, KAMPUNG } from './tim.js';
import { GOCEK } from './game.js';
import { lambang3d as lambang } from './lambang3d.js';

const mutu = (v) => (v >= 80 ? 'jago' : v >= 70 ? 'bagus' : v >= 58 ? 'lumayan' : 'lemah');
const terang = (h) => [0.3, 0.59, 0.11].reduce((a, w, i) => a + w * parseInt(h.slice(1 + i * 2, 3 + i * 2), 16), 0);
const titik = (i, r) => { const a = (i / 6 - 0.25) * Math.PI * 2; return `${(50 + Math.cos(a) * r).toFixed(1)},${(50 + Math.sin(a) * r).toFixed(1)}`; };
const jala = (r) => Array.from({ length: 6 }, (_, i) => titik(i, r)).join(' ');

export function kartuPemain(p) {
  const kiper = p.posisi === 'KP', enam = Object.entries(p.kartu), D = DRIBEL[p.dribel], [warna, warna2] = KAMPUNG[p.k].warna, tulisan = [...KAMPUNG[p.k].tinta].sort((a, b) => Math.abs(terang(b) - terang(warna)) - Math.abs(terang(a) - terang(warna)))[0], el = document.createElement('article');
  el.className = 'kartu'; el.style.setProperty('--w', warna); el.style.setProperty('--w2', warna2); el.style.setProperty('--t', tulisan);
  const bar = (nama, v) => `<li class="${mutu(v)}"><span>${nama}</span><meter min="0" max="100" value="${v}"></meter><b>${v}</b></li>`;
  el.innerHTML = `<header><strong>${p.nilai}</strong><div><h3>${p.nama}${p.bintang ? ' <i title="Bintang kampung">★</i>' : ''}</h3><p>${p.num} · ${PERAN[p.posisi]} · ${p.tinggi.toFixed(2).replace('.', ',')} m</p></div>${lambang(p.k)}</header>
    <svg viewBox="-24 -10 148 120" role="img" aria-label="${enam.map(([n, v]) => `${n} ${v}`).join(', ')}"><polygon points="${jala(42)}"/><polygon points="${jala(28)}"/><polygon points="${jala(14)}"/>
      <polygon class="isi" points="${enam.map(([, v], i) => titik(i, 42 * Math.max(0.08, (v - 30) / 65))).join(' ')}"/>${enam.map(([n, v], i) => { const [x, y] = titik(i, 55).split(','); return `<text x="${x}" y="${y}">${n} <tspan>${v}</tspan></text>`; }).join('')}</svg>
    ${kiper ? '' : `<p class="gaya"><b>${D.nama}.</b> ${D.ket}. Gerak tipu: ${D.gocek.map((g) => GOCEK[g].nama.toLowerCase()).join(', ')}. Akselerasi: ${LAJU[p.laju].toLowerCase()}. Kaki terkuat: ${p.kaki < 0 ? 'kiri' : 'kanan'}, kaki satunya ${Math.max(1, Math.round(p.lemah * 5))} dari 5.</p>`}
    <div class="rinci">${kiper ? `<section><ul>${enam.map(([n, v]) => bar(STATUS_KIPER[n], v)).join('')}</ul></section>`
    : Object.entries(STATUS).map(([n, { nama, isi }]) => `<section><h4 class="${mutu(p.kartu[n])}">${nama} <b>${p.kartu[n]}</b></h4><ul>${Object.keys(isi).map((k) => bar(LABEL[k], p.kecil[k])).join('')}</ul></section>`).join('')}</div>`;
  return el;
}
