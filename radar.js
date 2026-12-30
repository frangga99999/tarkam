import { HALF_X, HALF_Z, BOX_X, BOX_Z, CIRCLE } from './game.js';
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
  return (g, focus, pandang = null) => {
    const warna = g.tim.map((k) => KAMPUNG[k].warna);
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    if (pandang === null) { c.fillStyle = '#ffffff1f'; c.fillRect(X(focus - 21), 0, 42 * k, H); } else { const m = g.players[g.me]; c.fillStyle = '#ffffff30'; c.beginPath(); c.moveTo(X(m.x), Z(m.z)); c.arc(X(m.x), Z(m.z), 44, pandang - 0.75, pandang + 0.75); c.fill(); } // yang terlihat kamera siaran, atau arah pandang pemain
    c.strokeStyle = '#f6f0dfa0'; c.lineWidth = 1; c.stroke(lines);
    g.players.forEach((p, i) => { if (i !== g.me) dot(p.x, p.z, p.team ? 3 : 3.3, p.keeper ? (p.team ? '#ff9f2e' : '#2ec4b6') : warna[p.team][0], p.team ? '#111' : '#fff'); }); // tepi putih = teman, tepi hitam = lawan
    const me = g.players[g.me]; dot(me.x, me.z, 4.8, warna[0][0], '#ffd23d');
    dot(g.ball.x, g.ball.z, 2.6, '#fff', '#000');
  };
}
