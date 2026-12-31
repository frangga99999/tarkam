// Mouse dan trackpad untuk semua kamera selain bidik legenda (itu diurus hudlegenda.js). Pemain berlari ke arah penunjuk; klik memakai tombol permainan yang sama dengan papan ketik.
import { GOAL_HALF, HALF_X, apart, attackDir, fallen } from './game.js';
const { abs, exp, hypot, max, min } = Math, SIMPAN = 'tarkam-tetikus', TEMBAK = ['kick', 'curl', 'drive'], OPER = ['pass', 'lob', 'through'];
export const PEKA = { min: 0.6, max: 1.6 }, BAKU = { boleh: true, peka: 1, magnet: true, tukar: false };
// Setelan tersimpan. Versi lama hanya menyimpan '0' atau '1'.
export function bacaSetelan(teks) {
  if (teks === '0') return { ...BAKU, boleh: false }; let s; try { s = JSON.parse(teks); } catch { /* rusak: pakai bawaan */ }
  if (!s || typeof s !== 'object') return { ...BAKU };
  return { boleh: s.boleh !== false, magnet: s.magnet !== false, tukar: s.tukar === true, peka: max(PEKA.min, min(PEKA.max, Number(s.peka) || 1)) };
}
// Lari menuju titik yang ditunjuk: melangkah pelan di dekatnya, makin jauh makin kencang. dulu: keadaan sebelumnya, supaya tidak tersendat di batasnya. peka: makin besar, makin pendek jarak penunjuk yang dibutuhkan.
export function kemudi(me, titik, dulu = {}, peka = 1) {
  const x = titik.x - me.x, z = titik.z - me.z, d = hypot(x, z), jauh = d * peka, jalan = jauh > (dulu.jalan ? 0.6 : 1.2), cepat = jalan && jauh > (dulu.cepat ? 7 : 9.5);
  return { x: jalan ? x / d : 0, z: jalan ? z / d : 0, jalan, cepat, kadar: max(0.4, min(1, (jauh + 0.4) / 4)) };
}
// Penunjuk mengenai badan atau kaki? Badan yang tegak tergambar di atas titik tanahnya, jadi keduanya dihitung.
const kena = (q, T, r) => min(apart(q, T), T.badan ? apart(q, T.badan) : 9e9) < r;
const terdekat = (g, T, r, boleh) => g.players.filter((q) => boleh(q) && kena(q, T, r)).sort((a, b) => apart(a, T.badan || T) - apart(b, T.badan || T))[0];
export const ditunjuk = (g, me, T, r = 1.4) => (T ? terdekat(g, T, r, (q) => q.team !== me.team && q !== g.owner && q.team < 2 && apart(q, me) < 2.8) : undefined);
export const temanDitunjuk = (g, me, T, r = 2.4) => (T ? terdekat(g, T, r, (q) => q.team === me.team && q !== me) : undefined);
export const berbola = (g, me) => g.owner === me || g.pass?.to === me || (!!g.owner?.keeper && g.owner.team === me.team) || (!g.owner && apart(g.ball, me) < 4) || !!g.restart;
// Tombol papan ketik yang diwakili satu klik. tombol: 0 kiri, 1 tengah, 2 kanan (dua jari di trackpad); alt: Option/Alt ditahan.
export function aksiKlik(g, me, tombol, alt, titik) {
  if (g.kunci && me.keeper && g.owner !== me && !(ditunjuk(g, me, titik) && !g.ancam)) return tombol === 2 ? 'KeyV' : tombol ? 'KeyZ' : 'KeyC'; // kiper: kanan menerjang, kiri menutup sudut, tengah menerkam
  if (berbola(g, me)) return tombol === 1 || (alt && !tombol) ? 'KeyB' : tombol ? (alt ? 'KeyF' : 'KeyV') : 'KeyC';
  if (ditunjuk(g, me, titik)) return tombol === 2 ? 'KeyR' : alt ? 'KeyY' : 'KeyX'; // lawan yang ditunjuk ada di jangkauan
  return tombol === 2 ? 'KeyZ' : tombol ? 'KeyE' : 'KeyC';
}
// Arah bidikan ke penunjuk. Untuk tembakan: titik potongnya dengan garis gawang, 0 = tengah, +-1 = tiang.
export function bidikan(me, titik, tembak) {
  const x = titik.x - me.x, z = titik.z - me.z, d = hypot(x, z) || 1; if (!tembak) return [x / d, z / d];
  const s = attackDir(me.team), maju = max(0.05, s * x / d); return [s, max(-1, min(1, (me.z + (z / d / maju) * (HALF_X - s * me.x)) / GOAL_HALF))];
}
export function pasangTetikus(kanvas, keyboard, game, { aktif, tanah, mac }) { // tanah(px, py): titik di lapangan di bawah penunjuk (badan: titiknya setinggi dada), atau null
  let nyala = false, bangun = false, letak = null, halus = null, waktu = 0, dulu = {}, S = { ...BAKU }; try { S = bacaSetelan(localStorage.getItem(SIMPAN)); } catch { /* penyimpanan ditutup */ }
  const tekan = new Map(), kini = () => performance.now(), titik = () => letak && tanah(letak[0], letak[1]), aku = () => game.players[game.me], ubah = (v) => { nyala = v; if (v) dulu = {}; kanvas.style.cursor = v ? 'crosshair' : ''; };
  const lepas = (b) => { const k = tekan.get(b); if (k) { tekan.delete(b); keyboard.up(k, k, kini()); } };
  kanvas.addEventListener('mousedown', (e) => {
    if (!aktif()) return; e.preventDefault(); letak = [e.clientX, e.clientY]; let b = mac && e.ctrlKey && !e.button ? 2 : e.button; if (b > 2) return;
    if (S.tukar && b !== 1) b = 2 - b;
    if (!nyala && S.boleh) { ubah(true); if (!bangun) { bangun = true; return; } } // klik pertama hanya mengambil kendali: bola tidak terbuang
    const k = aksiKlik(game, aku(), b, e.altKey, titik()); lepas(b); tekan.set(b, k); keyboard.down(k, k, false, kini(), true);
  });
  addEventListener('mouseup', (e) => { if (e.button > 2) return; const b = S.tukar && e.button !== 1 ? 2 - e.button : e.button; lepas(b); if (mac && !e.button) lepas(2 - b); }); // Ctrl+klik di Mac dilepas sebagai tombol kiri
  addEventListener('mousemove', (e) => { letak = [e.clientX, e.clientY]; });
  addEventListener('blur', () => { for (const b of [...tekan.keys()]) lepas(b); ubah(false); bangun = false; });
  kanvas.addEventListener('contextmenu', (e) => { if (aktif()) e.preventDefault(); });
  return {
    get nyala() { return nyala; }, get setelan() { return { ...S }; },
    atur(v) { Object.assign(S, v); if (!S.boleh) ubah(false); try { localStorage.setItem(SIMPAN, JSON.stringify(S)); } catch { /* penyimpanan ditutup */ } },
    // Menambahkan arah lari dan bidikan. Menekan panah mengembalikan kendali lari ke papan ketik; klik tetap membidik ke penunjuk.
    baca(input, bisa) {
      if (nyala && (input.x || input.z)) ubah(false);
      const T = bisa && (nyala || tekan.size) && titik(); if (!T) { halus = null; return input; }
      const me = aku(), jenis = input.hold?.type, tembak = TEMBAK.includes(jenis) || TEMBAK.some((k) => input[k]), oper = OPER.includes(jenis) || OPER.some((k) => input[k]);
      const teman = berbola(game, me) ? temanDitunjuk(game, me, T) : null, magnet = S.magnet && oper && teman, t = kini(), k = halus ? 1 - exp(-(t - waktu) / 45) : 1; waktu = t; // penunjuk diredam 45 ms: tangan yang gemetar tidak membuat pemain bergoyang
      halus = halus ? { x: halus.x + (T.x - halus.x) * k, z: halus.z + (T.z - halus.z) * k } : { x: T.x, z: T.z };
      const hasil = { ...input, tuju: bidikan(me, magnet || T, tembak), titik: T, tanda: teman ? 'teman' : !berbola(game, me) && ditunjuk(game, me, T) ? 'lawan' : tembak ? 'tembak' : '' };
      if (nyala) { dulu = fallen(me) ? {} : kemudi(me, halus, dulu, S.peka); Object.assign(hasil, { x: dulu.x || 0, z: dulu.z || 0, kadar: dulu.kadar ?? 1, sprint: input.sprint || !!dulu.cepat }); }
      return hasil;
    },
  };
}
