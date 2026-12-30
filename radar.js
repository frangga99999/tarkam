import { HALF_X, HALF_Z, BOX_X, BOX_Z, CIRCLE, attackDir } from './game.js';
import { KAMPUNG } from './tim.js';

// Peta kecil di pojok layar: letak 22 pemain, bola, dan bagian lapangan yang sedang terlihat kamera.
export function createRadar(canvas) {
  const W = 232, H = Math.round(W * HALF_Z / HALF_X), PAD = 8, dpr = Math.min(devicePixelRatio, 2), c = canvas.getContext('2d'), k = (W - PAD * 2) / (HALF_X * 2);
  canvas.width = W * dpr; canvas.height = H * dpr; canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
  const X = (x) => W / 2 + x * k, Z = (z) => H / 2 + z * k;
  const lines = new Path2D(); // garis lapangan tidak berubah, cukup dibuat sekali
  lines.rect(X(-HALF_X), Z(-HALF_Z), HALF_X * 2 * k, HALF_Z * 2 * k);
  lines.moveTo(X(0), Z(-HALF_Z)); lines.lineTo(X(0), Z(HALF_Z)); lines.moveTo(X(CIRCLE), Z(0)); lines.arc(X(0), Z(0), CIRCLE * k, 0, 7);
  for (const s of [-1, 1]) lines.rect(X(s > 0 ? HALF_X - BOX_X : -HALF_X), Z(-BOX_Z), BOX_X * k, BOX_Z * 2 * k);
  const dot = (x, z, r, fill, edge) => { c.beginPath(); c.arc(X(x), Z(z), r, 0, 7); c.fillStyle = fill; c.fill(); if (edge) { c.strokeStyle = edge; c.lineWidth = 1.6; c.stroke(); } };
  // Mode legenda: bundar, berpusat di Anda, dan berputar mengikuti kamera. Yang di luar jangkauan menempel di tepi.
  const R = H / 2, JAUH = 31, kb = R / JAUH;
  function bundar(g, pandang) {
    const me = g.players[g.me], warna = g.tim.map((n) => KAMPUNG[n].warna), a = -pandang - Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a); if (!canvas.classList.contains('bundar')) { canvas.classList.add('bundar'); canvas.width = canvas.height = H * dpr; canvas.style.width = canvas.style.height = `${H}px`; }
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, H, H); c.save(); c.beginPath(); c.arc(R, R, R - 1, 0, 7); c.fillStyle = '#17301fd9'; c.fill(); c.clip();
    c.translate(R, R); c.rotate(a); c.scale(kb, kb); c.translate(-me.x, -me.z); c.strokeStyle = '#f6f0dfb0'; c.lineWidth = 1.1 / kb; c.fillStyle = '#6a8f4a66'; c.fillRect(-HALF_X, -HALF_Z, HALF_X * 2, HALF_Z * 2);
    c.strokeRect(-HALF_X, -HALF_Z, HALF_X * 2, HALF_Z * 2); c.beginPath(); c.moveTo(0, -HALF_Z); c.lineTo(0, HALF_Z); c.moveTo(CIRCLE, 0); c.arc(0, 0, CIRCLE, 0, 7); for (const s of [-1, 1]) c.rect(s > 0 ? HALF_X - BOX_X : -HALF_X, -BOX_Z, BOX_X, BOX_Z * 2); c.stroke();
    const d = attackDir(0); for (const s of [-1, 1]) { c.fillStyle = s === d ? '#ffd23d' : '#f6f0df90'; c.fillRect(s > 0 ? HALF_X : -HALF_X - 2.4, -4, 2.4, 8); } c.restore();
    const titik = (o, r, isi, tepi, lawan) => { let x = (o.x - me.x) * kb, z = (o.z - me.z) * kb; const n = Math.hypot(x, z), m = R - 6; if (n > m) { x *= m / n; z *= m / n; r *= 0.72; } const px = R + x * ca - z * sa, py = R + x * sa + z * ca; c.beginPath(); if (lawan) { c.moveTo(px, py - r * 1.25); c.lineTo(px + r * 1.25, py); c.lineTo(px, py + r * 1.25); c.lineTo(px - r * 1.25, py); c.closePath(); } else c.arc(px, py, r, 0, 7); c.fillStyle = isi; c.fill(); if (tepi) { c.strokeStyle = tepi; c.lineWidth = 1.5; c.stroke(); } };
    g.players.forEach((p, i) => { if (i !== g.me) titik(p, 4, p.keeper ? (p.team ? '#ff9f2e' : '#2ec4b6') : warna[p.team][0], p.team ? '#111' : '#fff', p.team); }); titik(g.ball, 3.4, '#fff', '#ffc61a');
    const h = Math.atan2(me.dz, me.dx) + a; c.save(); c.translate(R, R); c.rotate(h); c.beginPath(); c.moveTo(8.5, 0); c.lineTo(-5.5, 5.6); c.lineTo(-2.6, 0); c.lineTo(-5.5, -5.6); c.closePath(); c.fillStyle = '#ffd23d'; c.fill(); c.strokeStyle = '#141210'; c.lineWidth = 1.4; c.stroke(); c.restore();
  }
  return (g, focus, pandang = null) => {
    if (g.kunci && pandang !== null) return bundar(g, pandang); if (canvas.classList.contains('bundar')) { canvas.classList.remove('bundar'); canvas.width = W * dpr; canvas.height = H * dpr; canvas.style.width = `${W}px`; canvas.style.height = `${H}px`; }
    const warna = g.tim.map((k) => KAMPUNG[k].warna);
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    if (pandang === null) { c.fillStyle = '#ffffff1f'; c.fillRect(X(focus - 21), 0, 42 * k, H); } else { const m = g.players[g.me]; c.fillStyle = '#ffffff30'; c.beginPath(); c.moveTo(X(m.x), Z(m.z)); c.arc(X(m.x), Z(m.z), 44, pandang - 0.75, pandang + 0.75); c.fill(); } // yang terlihat kamera siaran, atau arah pandang pemain
    c.strokeStyle = '#f6f0dfa0'; c.lineWidth = 1; c.stroke(lines);
    g.players.forEach((p, i) => { if (i !== g.me) dot(p.x, p.z, p.team ? 3 : 3.3, p.keeper ? (p.team ? '#ff9f2e' : '#2ec4b6') : warna[p.team][0], p.team ? '#111' : '#fff'); }); // tepi putih = teman, tepi hitam = lawan
    const me = g.players[g.me]; dot(me.x, me.z, 4.8, warna[0][0], '#ffd23d');
    dot(g.ball.x, g.ball.z, 2.6, '#fff', '#000');
  };
}
