// Semua gambar 2D kampung dilukis di canvas saat mulai: atlas bahan, spanduk, dan anyaman jaring.
import * as THREE from 'three';

let bibit = 5;
export const acak = (a = 1, b = 0) => b + ((bibit = (bibit * 16807) % 2147483647) / 2147483647) * (a - b);
// Petak atlas (satuan 256 px): x, y, lebar, tinggi. Harus sama dengan PETAK di blender/kampung.py
export const PETAK = {
  bambu: [0, 0, 1, 2], cat: [1, 0, 1, 2], papan: [2, 0, 2, 2], genteng: [4, 0, 2, 2], tembok: [6, 0, 2, 2], daun: [0, 2, 2, 2], pisang: [2, 2, 1, 2], bilah: [3, 2, 1, 1], liar: [3, 3, 1, 1],
  pintu: [4, 2, 1, 2], jendela: [5, 2, 1, 1], seng: [5, 3, 1, 1], terpal: [6, 2, 2, 2], kelapa: [0, 4, 1, 1], kulit: [1, 4, 1, 1], polos: [2, 4, 1, 1], beton: [3, 4, 1, 1], roda: [4, 4, 1, 1], mesin: [5, 4, 1, 1],
  jajan: [6, 4, 2, 1], jemuran: [0, 5, 2, 1], kering: [2, 5, 1, 1], anyam: [3, 5, 1, 1], etalase: [4, 5, 2, 1], toples: [6, 5, 1, 1], kardus: [7, 5, 1, 1],
};
const DAUN = ['daun', 'pisang', 'bilah', 'liar', 'jemuran', 'kering', 'roda']; // petak berlubang (alfa)

const LUKIS = { // tiap fungsi menerima konteks dengan titik asal di kiri atas petak, lebar w dan tinggi h piksel
  bambu(g, w, h) { serat(g, w, h, '#efe4c6', ['#8a7440', '#fff6dc', '#b79a5a', '#5d4c2c'], 420, 0.16); bercak(g, w, h, 60, '#4d412b', 0.12, 9); retak(g, w, h, 5); buku(g, w, h); },
  cat(g, w, h) {
    serat(g, w, h, '#efeee8', ['#c9c6ba', '#ffffff', '#a9a392'], 200, 0.14);
    for (let i = 0; i < 46; i++) kelupas(g, acak(w), acak(h), acak(26, 5), acak(80, 10), ['#a98a55', '#8d7145', '#bfa069'][i % 3]); // bambu tampak di tempat cat terkelupas
    bercak(g, w, h, 40, '#7a5a3c', 0.13, 14); retak(g, w, h, 8); buku(g, w, h);
  },
  papan(g, w, h) {
    for (let i = 0; i < 4; i++) { const x = (i * w) / 4, c = acak(18, -18); g.save(); g.beginPath(); g.rect(x, 0, w / 4, h); g.clip(); g.translate(x, 0); serat(g, w / 4, h, `rgb(${196 + c},${170 + c},${136 + c})`, ['#5a4632', '#f3e2c4', '#7d6244'], 190, 0.2); for (let k = 0; k < 2; k++) mata(g, acak(w / 4), acak(h)); g.restore(); g.fillStyle = '#2b2018'; g.fillRect(x, 0, 3, h); }
    bercak(g, w, h, 30, '#3a3026', 0.1, 40);
  },
  genteng(g, w, h) {
    const n = 6, a = w / n, b = h / n; g.fillStyle = '#7d3a26'; g.fillRect(0, 0, w, h);
    for (let j = -1; j <= n; j++) for (let i = 0; i < n; i++) {
      const x = i * a, y = j * b, k = acak(1.16, 0.74), l = g.createLinearGradient(x, 0, x + a, 0), c = (m) => `rgb(${188 * k * m},${98 * k * m},${66 * k * m})`;
      l.addColorStop(0, c(0.55)); l.addColorStop(0.18, c(0.95)); l.addColorStop(0.45, c(1.22)); l.addColorStop(0.8, c(0.8)); l.addColorStop(1, c(0.5)); g.fillStyle = l;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + a, y); g.lineTo(x + a, y + b * 1.06); g.quadraticCurveTo(x + a * 0.5, y + b * 1.22, x, y + b * 1.06); g.fill();
      const s = g.createLinearGradient(0, y + b, 0, y + b * 1.42); s.addColorStop(0, 'rgba(20,6,2,.62)'); s.addColorStop(1, 'rgba(20,6,2,0)'); g.globalCompositeOperation = 'source-over'; g.fillStyle = s; if (j < n) g.fillRect(x, y + b * 1.13, a, b * 0.3);
    }
    bercak(g, w, h, 70, '#2d2a1c', 0.12, 34); bercak(g, w, h, 24, '#d79a72', 0.14, 20);
  },
  tembok(g, w, h) {
    g.fillStyle = '#f2efe8'; g.fillRect(0, 0, w, h); bercak(g, w, h, 90, '#8d8576', 0.06, 60); bercak(g, w, h, 50, '#ffffff', 0.1, 40);
    for (let i = 0; i < 40; i++) { const x = acak(w), l = acak(200, 30), s = g.createLinearGradient(0, 0, 0, l); s.addColorStop(0, 'rgba(70,62,48,.22)'); s.addColorStop(1, 'rgba(70,62,48,0)'); g.fillStyle = s; g.fillRect(x, 0, acak(9, 2), l); } // lelehan air hujan
    const s = g.createLinearGradient(0, h, 0, h * 0.72); s.addColorStop(0, 'rgba(110,74,46,.62)'); s.addColorStop(1, 'rgba(110,74,46,0)'); g.fillStyle = s; g.fillRect(0, h * 0.7, w, h * 0.3);
    for (let i = 0; i < 7; i++) kelupas(g, acak(w), acak(h, h * 0.6), acak(30, 8), acak(22, 8), ['#a9a294', '#b06a4c'][i % 2]); retak(g, w, h, 5);
  },
  daun(g, w, h) {
    g.strokeStyle = '#6b5a3c'; g.lineWidth = 5; for (let i = 0; i < 9; i++) { const a = i * 0.7; g.beginPath(); g.moveTo(w / 2, h / 2); g.quadraticCurveTo(w / 2 + Math.cos(a) * 90, h / 2 + Math.sin(a) * 60, w / 2 + Math.cos(a + 0.3) * 190, h / 2 + Math.sin(a + 0.3) * 190); g.stroke(); }
    for (let i = 0; i < 190; i++) { const a = acak(6.283), r = Math.sqrt(acak()) * w * 0.42, k = i / 190; helai(g, w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r, a + acak(1, -1), acak(66, 42), acak(26, 17), `hsl(${acak(88, 66)},${acak(52, 34)}%,${acak(34, 22) + k * 34}%)`); }
  },
  pisang(g, w, h) {
    const l = g.createLinearGradient(0, 0, w, 0); l.addColorStop(0, '#93b24c'); l.addColorStop(0.48, '#c3dc78'); l.addColorStop(0.52, '#a9c65e'); l.addColorStop(1, '#84a340'); g.fillStyle = l; g.fillRect(0, 0, w, h);
    for (let y = -60; y < h + 60; y += 5) { g.strokeStyle = y % 2 ? 'rgba(50,80,20,.22)' : 'rgba(235,250,180,.20)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, y - 34); g.quadraticCurveTo(w * 0.3, y, w / 2, y + 14); g.quadraticCurveTo(w * 0.7, y, w, y - 34); g.stroke(); }
    g.fillStyle = '#dfe9a4'; g.fillRect(w / 2 - 6, 0, 12, h); bercak(g, w, h, 26, '#7a5a26', 0.3, 12);
    g.globalCompositeOperation = 'destination-out'; // robekan angin dari tepi ke tulang daun
    for (let i = 0; i < 17; i++) { const s = i % 2, y = (i + acak(0.8)) * (h / 17), d = acak(w * 0.44, w * 0.2), x = s ? w : 0, e = s ? w - d : d; g.beginPath(); g.moveTo(x, y - 34 - acak(9, 3)); g.lineTo(e, y); g.lineTo(x, y - 34 + acak(9, 3)); g.fill(); }
  },
  bilah(g, w, h) { for (let i = 0; i < 46; i++) { const x = acak(w * 0.86, w * 0.14), y = acak(h * 0.66, 0); helai(g, x, y, Math.PI / 2 + acak(0.7, -0.7), acak(92, 52), acak(12, 7), `hsl(${acak(80, 58)},${acak(50, 32)}%,${acak(66, 38)}%)`); } },
  liar(g, w, h) { for (let i = 0; i < 60; i++) { const x = w / 2 + acak(70, -70), l = acak(h * 0.92, h * 0.3), d = acak(90, -90), k = acak(5, 2.2); g.fillStyle = `hsl(${acak(80, 44)},${acak(48, 28)}%,${acak(52, 24)}%)`; g.beginPath(); g.moveTo(x - k, h); g.quadraticCurveTo(x + d * 0.2, h - l * 0.6, x + d, h - l); g.quadraticCurveTo(x + d * 0.2 + k * 2, h - l * 0.55, x + k, h); g.fill(); } },
  pintu(g, w, h) {
    serat(g, w, h, '#8d5c34', ['#4a2c16', '#b98350', '#6b4324'], 260, 0.2); g.strokeStyle = '#3a2413'; g.lineWidth = 12; g.strokeRect(6, 6, w - 12, h - 6); g.lineWidth = 5; g.beginPath(); g.moveTo(w / 2, 12); g.lineTo(w / 2, h); g.stroke();
    for (const x of [28, w / 2 + 14]) for (const [y, t] of [[34, 150], [208, 110], [342, 140]]) { g.fillStyle = 'rgba(30,14,4,.45)'; g.fillRect(x, y, w / 2 - 44, t); g.fillStyle = 'rgba(190,130,80,.55)'; g.fillRect(x + 6, y + 8, w / 2 - 54, t - 12); if (y < 100) for (let k = 0; k < 8; k++) { g.fillStyle = 'rgba(30,14,4,.55)'; g.fillRect(x + 6, y + 12 + k * 17, w / 2 - 54, 5); } }
    g.fillStyle = '#d9b75c'; g.fillRect(w / 2 + 6, h * 0.55, 6, 22);
  },
  jendela(g, w, h) {
    g.fillStyle = '#f3ead6'; g.fillRect(0, 0, w, h);
    for (const x of [14, w / 2 + 5]) { const a = w / 2 - 19, l = g.createLinearGradient(x, 12, x + a, h); l.addColorStop(0, '#4b6a78'); l.addColorStop(0.5, '#1c2a30'); l.addColorStop(1, '#27363a'); g.fillStyle = l; g.fillRect(x, 14, a, h - 28); g.fillStyle = 'rgba(236,214,170,.75)'; g.beginPath(); g.moveTo(x, 14); g.lineTo(x + a, 14); g.quadraticCurveTo(x + a * 0.55, 80, x + a * 0.3, h - 14); g.lineTo(x, h - 14); g.fill(); g.strokeStyle = '#d8d2c0'; g.lineWidth = 4; for (let k = 1; k < 5; k++) { g.beginPath(); g.moveTo(x + (a * k) / 5, 14); g.lineTo(x + (a * k) / 5, h - 14); g.stroke(); } g.beginPath(); g.moveTo(x, h / 2); g.lineTo(x + a, h / 2); g.stroke(); }
    g.strokeStyle = 'rgba(60,40,20,.5)'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4);
  },
  seng(g, w, h) { for (let x = 0; x < w; x++) { const s = 0.72 + 0.28 * Math.sin((x / w) * Math.PI * 24); g.fillStyle = `rgb(${200 * s},${202 * s},${200 * s})`; g.fillRect(x, 0, 1, h); } for (let i = 0; i < 26; i++) { const x = acak(w), y = acak(h); kelupas(g, x, y, acak(20, 4), acak(60, 8), `rgba(${acak(170, 120)},${acak(90, 60)},40,.55)`); } g.fillStyle = 'rgba(40,30,20,.4)'; g.fillRect(0, h * 0.48, w, 3); },
  terpal(g, w, h) {
    g.fillStyle = '#efefef'; g.fillRect(0, 0, w, h); g.globalAlpha = 0.05; for (let i = 0; i < w; i += 4) { g.fillStyle = i % 8 ? '#000' : '#fff'; g.fillRect(i, 0, 2, h); g.fillRect(0, i, w, 2); } g.globalAlpha = 1;
    for (let i = 1; i < 4; i++) for (const v of [0, 1]) { const p = (i * w) / 4, l = v ? g.createLinearGradient(0, p - 9, 0, p + 9) : g.createLinearGradient(p - 9, 0, p + 9, 0); l.addColorStop(0, 'rgba(0,0,0,0)'); l.addColorStop(0.45, 'rgba(0,0,0,.16)'); l.addColorStop(0.55, 'rgba(255,255,255,.45)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; if (v) g.fillRect(0, p - 9, w, 18); else g.fillRect(p - 9, 0, 18, h); } // bekas lipatan
    bercak(g, w, h, 40, '#6b5a48', 0.06, 50); g.lineCap = 'round'; for (let i = 0; i < 60; i++) { g.strokeStyle = i % 2 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.12)'; g.lineWidth = acak(9, 2); const x = acak(w), y = acak(h); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + acak(60, -60), y + acak(60, -60), x + acak(140, -140), y + acak(140, -140)); g.stroke(); }
  },
  kelapa(g, w, h) { serat(g, w, h, '#a5968a', ['#5e5248', '#d2c6b8'], 200, 0.16); for (let y = 0; y < h; y += acak(26, 15)) { g.fillStyle = 'rgba(38,28,20,.62)'; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + acak(4, -4)); for (let x = w; x >= 0; x -= 16) g.lineTo(x, y + acak(9, 4)); g.fill(); g.fillStyle = 'rgba(230,220,205,.22)'; g.fillRect(0, y + 9, w, 4); } bercak(g, w, h, 30, '#cfd3c2', 0.16, 14); },
  kulit(g, w, h) { serat(g, w, h, '#c4b6a4', ['#4c4034', '#eadfce', '#7b6c5a'], 420, 0.26); bercak(g, w, h, 40, '#8e9a78', 0.16, 18); retak(g, w, h, 16); },
  polos(g, w, h) { g.fillStyle = '#f6f6f6'; g.fillRect(0, 0, w, h); bercak(g, w, h, 60, '#5b4a3a', 0.035, 30); },
  beton(g, w, h) { g.fillStyle = '#c9c4ba'; g.fillRect(0, 0, w, h); bercak(g, w, h, 140, '#6d665a', 0.08, 22); bercak(g, w, h, 60, '#f3efe6', 0.12, 16); for (let i = 0; i < 700; i++) { g.fillStyle = i % 2 ? 'rgba(40,34,28,.3)' : 'rgba(255,255,255,.3)'; g.fillRect(acak(w), acak(h), 2, 2); } retak(g, w, h, 4); },
  roda(g, w, h) { g.translate(w / 2, h / 2); const r = w * 0.47; g.strokeStyle = '#8f9296'; g.lineWidth = 2.6; for (let i = 0; i < 28; i++) { const a = (i / 28) * 6.283, b = a + (i % 2 ? 0.75 : -0.75); g.beginPath(); g.moveTo(Math.cos(b) * 18, Math.sin(b) * 18); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); g.stroke(); } g.strokeStyle = '#c3c6c9'; g.lineWidth = 12; g.beginPath(); g.arc(0, 0, r - 6, 0, 7); g.stroke(); g.fillStyle = '#6d7073'; g.beginPath(); g.arc(0, 0, 24, 0, 7); g.fill(); },
  mesin(g, w, h) { g.fillStyle = '#6f7275'; g.fillRect(0, 0, w, h); for (let y = 8; y < h * 0.5; y += 15) { g.fillStyle = '#2a2c2e'; g.fillRect(0, y, w, 7); g.fillStyle = '#b9bcbe'; g.fillRect(0, y + 7, w, 2); } g.fillStyle = '#8d9093'; g.beginPath(); g.arc(w * 0.62, h * 0.7, 56, 0, 7); g.fill(); g.strokeStyle = '#3b3d3f'; g.lineWidth = 5; g.stroke(); for (let i = 0; i < 6; i++) { g.fillStyle = '#d5d7d8'; g.beginPath(); g.arc(w * 0.62 + Math.cos(i) * 44, h * 0.7 + Math.sin(i) * 44, 5, 0, 7); g.fill(); } bercak(g, w, h, 40, '#4a3422', 0.18, 20); },
  jajan(g, w, h) { // renteng bungkus jajan: delapan jenis, merek rekaan
    const jenis = [['#d8281f', '#ffd23a', 'KRIUK'], ['#1f63c4', '#fff', 'SEGAR'], ['#f0a81c', '#7a1c10', 'GURIH'], ['#1f9a53', '#fff06a', 'PEDAS'], ['#7a2fa0', '#ffd7f0', 'MANIS'], ['#ef6a1c', '#fff', 'KOPI'], ['#e8e4da', '#c02a20', 'BALADO'], ['#0f8ea0', '#fff', 'MINT']];
    jenis.forEach(([a, b, t], i) => { const x = (i * w) / 8, s = w / 8, n = 5, k = h / n; for (let j = 0; j < n; j++) { const l = g.createLinearGradient(x, 0, x + s, 0); l.addColorStop(0, a); l.addColorStop(0.3, '#ffffff'); l.addColorStop(0.42, a); l.addColorStop(1, a); g.fillStyle = l; g.fillRect(x + 1, j * k + 1, s - 2, k - 2); g.fillStyle = b; g.beginPath(); g.ellipse(x + s / 2, j * k + k * 0.5, s * 0.40, k * 0.24, 0, 0, 7); g.fill(); g.fillStyle = a; g.font = `900 ${s * 0.21}px Impact, "Arial Black", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x + s / 2, j * k + k * 0.52, s * 0.72); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, j * k + k - 3, s, 3); } });
  },
  jemuran(g, w, h) {
    const s = w / 4, kaus = (x) => { g.beginPath(); g.moveTo(x + s * 0.34, 6); g.quadraticCurveTo(x + s * 0.5, 30, x + s * 0.66, 6); g.lineTo(x + s * 0.98, 44); g.lineTo(x + s * 0.84, 88); g.lineTo(x + s * 0.76, 76); g.lineTo(x + s * 0.78, h - 20); g.lineTo(x + s * 0.22, h - 14); g.lineTo(x + s * 0.24, 76); g.lineTo(x + s * 0.16, 88); g.lineTo(x + s * 0.02, 44); g.fill(); };
    g.fillStyle = '#fff'; kaus(0); kaus(s); g.fillRect(s * 2 + 6, 4, s - 12, h - 24); g.beginPath(); g.moveTo(s * 3 + 22, 4); g.lineTo(s * 4 - 22, 4); g.lineTo(s * 4 - 12, h - 24); g.lineTo(s * 3.56, h - 20); g.lineTo(s * 3.5, 70); g.lineTo(s * 3.44, h - 20); g.lineTo(s * 3 + 12, h - 24); g.fill();
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(0,0,0,.35)'; for (let k = 0; k < 6; k++) { g.fillRect(s * 2, 20 + k * 38, s, 9); g.fillRect(s * 2 + 10 + k * 20, 0, 5, h); } g.fillRect(s, 96, s, 22); for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(acak(w), 0, acak(7, 2), h); }
  },
  kering(g, w, h) { helai(g, 14, h / 2, 0, w - 26, h * 0.62, '#b98a4c'); bercak(g, w, h, 20, '#5d3a18', 0.25, 26, true); },
  anyam(g, w, h) { const n = 16, a = w / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const d = ((i + j) >> 1) % 2, k = acak(1.1, 0.78); g.fillStyle = `rgb(${226 * k},${200 * k},${150 * k})`; g.fillRect(i * a, j * a, a, a); g.fillStyle = 'rgba(60,38,14,.42)'; if (d) g.fillRect(i * a, j * a, a, 2.5); else g.fillRect(i * a, j * a, 2.5, a); } bercak(g, w, h, 30, '#4a3520', 0.12, 30); },
  etalase(g, w, h) {
    const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#f7e9c4'); l.addColorStop(1, '#b98f58'); g.fillStyle = l; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { const x = acak(w * 0.5, 14), y = h - 18 - acak(70), r = acak(17, 11), c = g.createRadialGradient(x - 4, y - 5, 2, x, y, r); c.addColorStop(0, '#e6d2ba'); c.addColorStop(1, '#8c725c'); g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } // bakso
    g.lineWidth = 4; for (let i = 0; i < 70; i++) { g.strokeStyle = i % 3 ? '#f2d778' : '#e0b84c'; g.beginPath(); const x = acak(w * 0.74, w * 0.53), y = h - acak(80, 16); g.arc(x, y, acak(26, 8), acak(6), acak(6)); g.stroke(); } // mi
    for (let i = 0; i < 26; i++) { g.fillStyle = ['#3f8a35', '#d8362a', '#e8b62f'][i % 3]; g.beginPath(); g.arc(acak(w - 18, w * 0.78), h - acak(70, 16), acak(13, 7), 0, 7); g.fill(); }
    g.fillStyle = '#fff'; g.fillRect(0, h * 0.42, w, 7); for (let i = 0; i < 8; i++) { g.fillStyle = ['#c22a20', '#2f7a3a', '#f0efe8'][i % 3]; g.fillRect(30 + i * 60, h * 0.42 - 62, 24, 62); g.fillStyle = '#fff'; g.fillRect(34 + i * 60, h * 0.42 - 70, 16, 10); g.fillRect(30 + i * 60, h * 0.42 - 40, 24, 16); }
    g.fillStyle = 'rgba(255,255,255,.26)'; g.beginPath(); g.moveTo(w * 0.12, 0); g.lineTo(w * 0.3, 0); g.lineTo(w * 0.1, h); g.lineTo(-w * 0.08, h); g.fill(); g.strokeStyle = '#2f5a96'; g.lineWidth = 12; g.strokeRect(6, 6, w - 12, h - 12);
  },
  toples(g, w, h) { g.fillStyle = '#e9efe9'; g.fillRect(0, 0, w, h); for (let i = 0; i < 380; i++) { g.fillStyle = `hsl(${[8, 42, 120, 200, 330, 28][i % 6]},${acak(85, 55)}%,${acak(66, 42)}%)`; g.save(); g.translate(acak(w), acak(h, h * 0.16)); g.rotate(acak(3)); g.fillRect(-9, -6, 18, 12); g.restore(); } g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(w * 0.2, 0, 16, h); g.fillRect(w * 0.7, 0, 8, h); },
  kardus(g, w, h) { serat(g, w, h, '#c79a62', ['#a87b45', '#ddb47c'], 60, 0.16); g.fillStyle = '#1d6fb8'; g.fillRect(0, h * 0.2, w, h * 0.5); g.fillStyle = '#7cc6ee'; g.beginPath(); g.moveTo(0, h * 0.6); g.bezierCurveTo(w * 0.3, h * 0.45, w * 0.6, h * 0.75, w, h * 0.55); g.lineTo(w, h * 0.7); g.lineTo(0, h * 0.7); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `900 ${h * 0.17}px Impact, "Arial Black", sans-serif`; g.fillText('TIRTA DESA', w / 2, h * 0.41, w * 0.86); g.font = `700 ${h * 0.075}px sans-serif`; g.fillText('AIR MINERAL · 48 GELAS', w / 2, h * 0.52, w * 0.84); g.fillStyle = 'rgba(230,210,160,.8)'; g.fillRect(w * 0.44, 0, w * 0.12, h * 0.2); },
};
function serat(g, w, h, dasar, warna, n, kuat) { g.fillStyle = dasar; g.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { g.globalAlpha = acak(kuat, kuat * 0.2); g.fillStyle = warna[i % warna.length]; const l = acak(h, h * 0.1); g.fillRect(acak(w), acak(h, -l), acak(3.4, 0.6), l); } g.globalAlpha = 1; }
function bercak(g, w, h, n, warna, kuat, r, diAtas) { g.save(); if (diAtas) g.globalCompositeOperation = 'source-atop'; for (let i = 0; i < n; i++) { const x = acak(w), y = acak(h), q = acak(r, r * 0.25), c = g.createRadialGradient(x, y, 0, x, y, q), a = Math.round(acak(kuat * 2, kuat * 0.4) * 255).toString(16).padStart(2, '0'); c.addColorStop(0, warna + a); c.addColorStop(0.6, warna + a); c.addColorStop(1, `${warna}00`); g.fillStyle = c; g.fillRect(x - q, y - q, q * 2, q * 2); } g.restore(); }
function retak(g, w, h, n) { for (let i = 0; i < n; i++) { let x = acak(w), y = acak(h); g.strokeStyle = `rgba(38,26,16,${acak(0.75, 0.35)})`; g.lineWidth = acak(2.2, 0.8); g.beginPath(); g.moveTo(x, y); for (let k = acak(14, 5); k > 0; k--) g.lineTo((x += acak(3, -3)), (y += acak(22, 8))); g.stroke(); } }
function kelupas(g, x, y, a, b, warna) { g.fillStyle = warna; g.beginPath(); for (let i = 0; i <= 14; i++) { const t = (i / 14) * 6.283, r = acak(1.15, 0.55); g.lineTo(x + Math.cos(t) * a * r, y + Math.sin(t) * b * r); } g.fill(); g.strokeStyle = 'rgba(40,28,16,.28)'; g.lineWidth = 1.5; g.stroke(); }
function mata(g, x, y) { for (let r = 18; r > 2; r -= 3) { g.strokeStyle = `rgba(66,42,22,${0.6 - r * 0.02})`; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, r * 0.55, r * 1.3, 0, 0, 7); g.stroke(); } }
function buku(g, w, h) { for (const y of [0, h / 2, h]) { const l = g.createLinearGradient(0, y - 20, 0, y + 20); l.addColorStop(0, 'rgba(60,44,22,0)'); l.addColorStop(0.42, 'rgba(60,44,22,.55)'); l.addColorStop(0.5, 'rgba(30,20,10,.9)'); l.addColorStop(0.54, 'rgba(250,240,214,.7)'); l.addColorStop(0.7, 'rgba(90,70,40,.25)'); l.addColorStop(1, 'rgba(60,44,22,0)'); g.fillStyle = l; g.fillRect(0, y - 20, w, 40); } }
function helai(g, x, y, a, l, w, warna) { // daun lonjong berujung runcing dengan tulang tengah
  g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = warna; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(l * 0.25, -w * 0.7, l * 0.7, -w * 0.5, l, 0); g.bezierCurveTo(l * 0.7, w * 0.5, l * 0.25, w * 0.7, 0, 0); g.fill();
  g.fillStyle = 'rgba(20,30,0,.16)'; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(l * 0.25, w * 0.7, l * 0.7, w * 0.5, l, 0); g.fill(); g.strokeStyle = 'rgba(245,250,190,.42)'; g.lineWidth = Math.max(1, w * 0.06); g.beginPath(); g.moveTo(0, 0); g.lineTo(l * 0.95, 0); g.stroke(); g.restore();
}

export function atlas(anisotropy) {
  const N = 2048, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#fff'; g.fillRect(0, 0, N, N);
  for (const [nama, [x, y, w, h]] of Object.entries(PETAK)) { g.save(); g.beginPath(); g.rect(x * 256, y * 256, w * 256, h * 256); g.clip(); g.translate(x * 256, y * 256); if (DAUN.includes(nama)) g.clearRect(0, 0, w * 256, h * 256); LUKIS[nama](g, w * 256, h * 256); g.restore(); }
  // Titik bening diberi warna rata-rata petaknya supaya tepi daun tidak menghitam di kejauhan.
  const d = g.getImageData(0, 0, N, N).data;
  for (const nama of DAUN) {
    const [x, y, w, h] = PETAK[nama].map((v) => v * 256), s = [0, 0, 0, 0], tiap = (f) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) f((j * N + i) * 4); };
    tiap((k) => { if (d[k + 3] > 200) { s[0] += d[k]; s[1] += d[k + 1]; s[2] += d[k + 2]; s[3]++; } });
    tiap((k) => { if (d[k + 3] < 200) for (let q = 0; q < 3; q++) d[k + q] = s[q] / s[3]; });
  }
  const t = new THREE.DataTexture(new Uint8Array(d.buffer), N, N);
  return Object.assign(t, { colorSpace: THREE.SRGBColorSpace, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy, needsUpdate: true });
}

// ---- spanduk: spanduk utama, iklan warga, lalu dua papan tripleks. SPANDUK[i] = [x, y, w, h] dalam piksel ----
const ISI = [ // latar atas, latar bawah, warna huruf, tepi huruf, tulisan besar, tulisan kecil
  ['#0b7a3b', '#064a26', '#ffe45c', '#7a1010', 'KOPI CAP KENTONGAN', 'Melek Sampai Peluit Panjang'], ['#d81f26', '#8e0d14', '#fff', '#2a0406', 'BENGKEL MOTOR GASPOL JAYA', 'Tambal Ban · Ganti Oli · Setel Rantai'], ['#1565c8', '#0a2f78', '#fff', '#081c4a', 'KARANG TARUNA TUNAS KARANGSENJA', 'Bersatu · Berkarya · Bermain Bola'],
  ['#ffd21f', '#f09a0a', '#c3141b', '#fff', 'WARUNG MBOK JUMPUT', 'Soto · Gorengan · Es Teh Jumbo'], ['#f4f1e6', '#d9d2bd', '#12612f', '#fff', 'PUPUK SEMI LESTARI', 'Padi Subur, Hati Makmur'], ['#5b1b8c', '#2a0a4a', '#ffe14a', '#14041f', 'SOUND SYSTEM GELEGAR 88', 'Hajatan · Dangdut · Turnamen'], ['#0c97a6', '#045460', '#fff', '#02323a', 'TERNAK LELE BANYU WESI', 'Terima Pesanan Partai Besar'],
  ['#e8590f', '#a83204', '#fff', '#4a1400', 'ES DAWET LEREN SIK', 'Segar Tanpa Bikin Kembung'], ['#ffffff', '#e6e2d6', '#c3141b', '#ffd21f', 'JAGA SPORTIVITAS, DILARANG TAWURAN', 'Panitia Kades Cup 2026'], ['#12612f', '#083a1a', '#fff', '#04200e', 'PEMUDA WATUGEMBUL', 'Main Keras, Tetap Waras'], ['#c3141b', '#7c0a10', '#ffe14a', '#2c0204', 'WARUNG LEK PAIT', 'Kopi · Mi Rebus · Pulsa'], ['#1565c8', '#0b3f94', '#ffe14a', '#081c4a', 'PANITIA KADES CUP 2026', 'Pendaftaran & Pengaduan'],
  ['#f4f1e6', '#d8cfb4', '#b3121d', '#fff', 'BAKSO PAK KUMIS TEBAL', 'Kuah Panas, Mangkuk Penuh'], ['#31363f', '#14171c', '#ffd21f', '#000', 'PANGKAS RAMBUT CAK GUNDUL', 'Rapi Lima Menit'], ['#f09a0a', '#c26a04', '#fff', '#5a2a00', 'TOKO BANGUNAN MAJU TERUS', 'Semen · Paku · Utang Boleh'],
  ['#1c8a5a', '#0b4f34', '#fff', '#04281a', 'KUD SUMBER PANEN', 'Beras · Jagung · Kedelai'], ['#d6336c', '#8a1540', '#fff', '#3a0418', 'TAHU BULAT MBAH DAR', 'Goreng Dulu Baru Teriak'], ['#ffffff', '#e2e6ee', '#1546a0', '#fff', 'RT 03 PASTI DATANG', 'Suporter Garis Pinggir'], ['#7a4a1c', '#4a2a0c', '#ffe9b0', '#241202', 'JAMU GENDONG YU SRI', 'Pegal Linu Minggir Dulu'],
  ['#1b9ac8', '#0a5a80', '#fff', '#04303f', 'RENTAL TENDA PAK LURAH', 'Kursi · Terop · Panggung'], ['#c8d62a', '#8f9c10', '#1c2a08', '#f4f8c8', 'FOTOKOPI & ATK MURAH', 'Jilid · Cetak · Pas Foto'], ['#e8590f', '#a02c04', '#ffe9b0', '#3a0e00', 'KERUPUK UDANG BU NUNUNG', 'Renyah Sampai Remah'], ['#8a5ad0', '#4a2a88', '#fff', '#1c0a40', 'LAUNDRY KILAT WANGI', 'Jersi Lumpur Kami Terima'],
  ['#23382c', '#0e1a14', '#b8ffcf', '#04100a', 'TUKANG PIJAT MBAH URUT', 'Keseleo · Terkilir · Masuk Angin'], ['#c3141b', '#7c0a10', '#fff', '#2c0204', 'SELAMAT DATANG PARA JAGOAN', 'Dari Warga Desa Karangsenja'], ['#ffd21f', '#e0a80a', '#12401f', '#fff8d0', 'BIBIT TANAMAN HIJAU ROYO', 'Mangga · Durian · Cabai'],
];
const PAPAN = [ // papan tripleks bercat hijau: judul, lalu baris-baris berkolom
  ['KLASEMEN GRUP A', [0.06, 0.62, 0.74, 0.88], [['KAMPUNG', 'M', 'SG', 'P'], ['KARANGSENJA', '3', '+5', '7'], ['WATUGEMBUL', '3', '+3', '7'], ['TEGALKOPI', '3', '-2', '3'], ['SUKAGORENG', '3', '-6', '0']]],
  ['JADWAL SORE INI', [0.06, 0.24], [['JAM', 'TANDING'], ['14.00', 'IBU PKK  x  IBU ARISAN'], ['15.30', 'KAMPUNG KITA  x  SEBELAH'], ['17.00', 'BAGI HADIAH KAMBING'], ['19.30', 'DANGDUTAN SAMPAI SUBUH']]],
];
export const SPANDUK = [[0, 0, 2048, 330], ...ISI.map((_, i) => [(i % 2) * 1024, 330 + (i >> 1) * 150, 1024, 150]), ...PAPAN.map((_, i) => [i * 1024, 2280, 1024, 500])], SPANDUK_UKURAN = [2048, 2780];
export function spanduk(anisotropy, tema = {}) {
  const c = document.createElement('canvas'); [c.width, c.height] = SPANDUK_UKURAN; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
  const F = 'Impact, "Arial Narrow Bold", "Arial Black", system-ui, sans-serif';
  const tulis = (s, x, y, px, isi, tepi, maks, t = 0.16) => { g.font = `900 ${px}px ${F}`; g.lineJoin = 'round'; g.lineWidth = px * t; g.strokeStyle = 'rgba(0,0,0,.35)'; g.strokeText(s, x + px * 0.05, y + px * 0.07, maks); g.strokeStyle = tepi; g.strokeText(s, x, y, maks); g.fillStyle = isi; g.fillText(s, x, y, maks); };
  const latar = (x, y, w, h, a, b) => { const l = g.createLinearGradient(0, y, 0, y + h); l.addColorStop(0, a); l.addColorStop(1, b); g.fillStyle = l; g.fillRect(x, y, w, h); };
  const bola = (x, y, r) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.lineWidth = r * 0.06; g.strokeStyle = g.fillStyle = '#16181c'; g.stroke(); const s = (cx, cy, q, o) => { g.beginPath(); for (let i = 0; i < 5; i++) g.lineTo(cx + Math.cos(o + i * 1.2566) * q, cy + Math.sin(o + i * 1.2566) * q); g.closePath(); g.fill(); }; g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip(); s(x, y, r * 0.36, -1.57); for (let i = 0; i < 5; i++) { const a = -1.57 + i * 1.2566; s(x + Math.cos(a) * r * 0.98, y + Math.sin(a) * r * 0.98, r * 0.36, a + 3.1416); g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.3); g.lineTo(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7); g.stroke(); } g.restore(); };
  // Spanduk utama
  const S = tema.spanduk ?? { atas: ['#e31b23', '#b00d14'], judul: 'TURNAMEN SEPAK BOLA ANTAR KAMPUNG', piala: 'KADES CUP 2026', kaki: 'LAPANGAN DESA KARANGSENJA   ·   SETIAP SORE   ·   PIALA BERGILIR + 2 EKOR KAMBING' }; latar(0, 0, 2048, 330, ...S.atas); g.fillStyle = '#f7f3e8'; g.fillRect(0, 264, 2048, 66); g.fillStyle = '#ffd21f'; g.fillRect(0, 256, 2048, 9);
  tulis(S.judul, 1024, 74, 108, '#fff', '#5a0508', 1520); tulis(S.piala, 1024, 188, 112, '#ffd21f', '#7a0a0e', 900); g.fillStyle = '#7a0a0e'; g.font = `700 42px ${F}`; g.fillText(S.kaki, 1024, 299, 1900); bola(132, 128, 96); bola(1916, 128, 96);
  ISI.forEach(([a, b, isi, tepi, besar, kecil], i) => {
    [besar, kecil] = tema.iklan?.[i] ?? [besar, kecil];
    const [x, y, w, h] = SPANDUK[i + 1]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); latar(x, y, w, h, a, b); g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.moveTo(x, y + h); g.quadraticCurveTo(x + w * 0.5, y + h * 0.3, x + w, y + h); g.fill();
    g.strokeStyle = isi; g.lineWidth = 4; g.strokeRect(x + 9, y + 9, w - 18, h - 18); tulis(besar, x + w / 2, y + 56, 72, isi, tepi, w - 70, 0.12); g.fillStyle = isi; g.font = `700 30px ${F}`; g.fillText(kecil, x + w / 2, y + 119, w - 120); g.restore();
  });
  PAPAN.forEach(([judul, kolom, baris], i) => {
    const [x, y, w, h] = SPANDUK[ISI.length + 1 + i]; latar(x, y, w, h, '#1f5a41', '#143d2c'); g.fillStyle = '#c3141b'; g.fillRect(x, y, w, 100); tulis(judul, x + w / 2, y + 54, 76, '#fff', '#5a0508', w - 80, 0.1);
    g.save(); g.textAlign = 'left'; baris.forEach((isi, b) => { const yy = y + 144 + b * 78; g.fillStyle = b ? '#f3efe2' : '#ffd21f'; g.font = `700 ${b ? 56 : 44}px ${F}`; isi.forEach((t, k) => g.fillText(t, x + kolom[k] * w, yy, ((kolom[k + 1] ?? 0.97) - kolom[k]) * w - 14)); g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 30, yy + 38); g.lineTo(x + w - 30, yy + 36); g.stroke(); }); g.restore();
  });
  // Kain pudar kena matahari, kotor di tepi bawah.
  for (const [x, y, w, h] of SPANDUK) { g.fillStyle = 'rgba(236,222,190,.15)'; g.fillRect(x, y, w, h); const l = g.createLinearGradient(0, y + h * 0.6, 0, y + h); l.addColorStop(0, 'rgba(120,84,50,0)'); l.addColorStop(1, 'rgba(120,84,50,.3)'); g.fillStyle = l; g.fillRect(x, y, w, h); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); bercak(g, w, h, 14, '#e8dcc0', 0.08, 90); g.restore(); }
  const t = new THREE.CanvasTexture(c); return Object.assign(t, { colorSpace: THREE.SRGBColorSpace, anisotropy, flipY: false });
}

export function jaring() { // anyaman belah ketupat bersimpul; ubin 1 lubang = 11 cm
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 6;
  g.beginPath(); g.moveTo(-8, -8); g.lineTo(136, 136); g.moveTo(136, -8); g.lineTo(-8, 136); g.stroke(); for (const [x, y] of [[64, 64], [0, 0], [128, 0], [0, 128], [128, 128]]) { g.beginPath(); g.ellipse(x, y, 6, 9, 0, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 0.11, 1 / 0.14); t.anisotropy = 8; return t;
}
