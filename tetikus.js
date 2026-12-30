// Mouse dan trackpad untuk semua kamera selain bidik legenda (itu diurus hudlegenda.js). Pemain berlari ke arah penunjuk; klik memakai tombol permainan yang sama dengan papan ketik.
import { GOAL_HALF, HALF_X, apart, attackDir, fallen } from './game.js';
const { abs, hypot, max, min } = Math, SIMPAN = 'tarkam-tetikus';
// Lari menuju titik yang ditunjuk: makin jauh makin kencang, berhenti kalau sudah dekat. dulu: keadaan sebelumnya, supaya tidak tersendat di batasnya.
export function kemudi(me, titik, dulu = {}) {
  const x = titik.x - me.x, z = titik.z - me.z, d = hypot(x, z), jalan = d > (dulu.jalan ? 0.7 : 1.3), cepat = jalan && d > (dulu.cepat ? 7 : 9.5);
  return { x: jalan ? x / d : 0, z: jalan ? z / d : 0, jalan, cepat };
}
// Tombol papan ketik yang diwakili satu klik. tombol: 0 kiri, 1 tengah, 2 kanan (dua jari di trackpad); alt: Option/Alt ditahan.
export function aksiKlik(g, me, tombol, alt, titik) {
  const bola = g.owner === me || g.pass?.to === me || (g.owner?.keeper && g.owner.team === me.team) || (!g.owner && apart(g.ball, me) < 4) || !!g.restart;
  if (bola) return tombol === 1 || (alt && !tombol) ? 'KeyB' : tombol ? (alt ? 'KeyF' : 'KeyV') : 'KeyC';
  if (titik && g.players.some((q) => q.team !== me.team && q !== g.owner && apart(q, titik) < 1.4 && apart(q, me) < 2.8)) return tombol === 2 ? 'KeyR' : alt ? 'KeyY' : 'KeyX'; // lawan yang ditunjuk ada di jangkauan
  return tombol === 2 ? 'KeyZ' : tombol ? 'KeyE' : 'KeyC';
}
// Arah bidikan ke penunjuk. Untuk tembakan: titik potongnya dengan garis gawang, 0 = tengah, +-1 = tiang.
export function bidikan(me, titik, tembak) {
  const x = titik.x - me.x, z = titik.z - me.z, d = hypot(x, z) || 1; if (!tembak) return [x / d, z / d];
  const s = attackDir(me.team), maju = max(0.05, s * x / d); return [s, max(-1, min(1, (me.z + (z / d / maju) * (HALF_X - s * me.x)) / GOAL_HALF))];
}
const TEMBAK = ['kick', 'curl', 'drive'];
export function pasangTetikus(kanvas, keyboard, game, { aktif, tanah, mac }) { // tanah(px, py): titik di lapangan di bawah penunjuk, atau null
  let nyala = false, letak = null, dulu = {}, boleh = true; try { boleh = localStorage.getItem(SIMPAN) !== '0'; } catch { /* penyimpanan ditutup */ }
  const tekan = new Map(), kini = () => performance.now(), titik = () => letak && tanah(letak[0], letak[1]), aku = () => game.players[game.me];
  const lepas = (b) => { const k = tekan.get(b); if (k) { tekan.delete(b); keyboard.up(k, k, kini()); } };
  kanvas.addEventListener('mousedown', (e) => {
    if (!aktif()) return; e.preventDefault(); letak = [e.clientX, e.clientY]; const b = mac && e.ctrlKey && !e.button ? 2 : e.button; if (b > 2) return;
    if (!nyala && boleh) { nyala = true; dulu = {}; }
    const k = aksiKlik(game, aku(), b, e.altKey, titik()); lepas(b); tekan.set(b, k); keyboard.down(k, k, false, kini(), true);
  });
  addEventListener('mouseup', (e) => { if (!e.button) { lepas(0); if (mac) lepas(2); } else lepas(e.button); });
  addEventListener('mousemove', (e) => { letak = [e.clientX, e.clientY]; });
  addEventListener('blur', () => { for (const b of [...tekan.keys()]) lepas(b); nyala = false; });
  kanvas.addEventListener('contextmenu', (e) => { if (aktif()) e.preventDefault(); });
  return {
    get nyala() { return nyala; }, get boleh() { return boleh; },
    atur(v) { boleh = v; if (!v) nyala = false; try { localStorage.setItem(SIMPAN, v ? '1' : '0'); } catch { /* penyimpanan ditutup */ } },
    // Menambahkan arah lari dan bidikan. Menekan panah mengembalikan kendali lari ke papan ketik; klik tetap membidik ke penunjuk.
    baca(input, bisa) {
      if (input.x || input.z) nyala = false;
      const T = bisa && (nyala || tekan.size) && titik(); if (!T) return input;
      const me = aku(), jenis = input.hold?.type, hasil = { ...input, tuju: bidikan(me, T, TEMBAK.includes(jenis) || TEMBAK.some((k) => input[k])), titik: T };
      if (nyala) { dulu = fallen(me) ? {} : kemudi(me, T, dulu); Object.assign(hasil, { x: dulu.x || 0, z: dulu.z || 0, sprint: input.sprint || !!dulu.cepat }); }
      return hasil;
    },
  };
}
