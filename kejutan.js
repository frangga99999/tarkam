// Kejutan sesudah kartu kuning selain amukan: ayam lepas, kambing menyeruduk, joget dangdut, dan hujan sandal. Undiannya di kartuKuning (ricuh.js): jenisnya bertambah, peluang munculnya tetap.
// Tiap kejutan: mulai(g, R) menyiapkan; jalan(...) dipanggil tiap langkah dan mengembalikan hasil kalau selesai; hadiah: Ki dan stamina untuk tim Anda.
import { HALF_X, HALF_Z, act, apart, begin, fallen, run, setMe, shuffle } from './game.js';
import { arena, kabur, masuk, pisahkan, pulangkan, tutup } from './ricuh.js';
const { hypot, max, min, sign, cos, sin, abs, PI, atan2 } = Math, clamp = (v, lo, hi) => max(lo, min(hi, v)), wrap = (a) => atan2(sin(a), cos(a));

// Hewan berlari ke arah (x, z) dengan laju v; belok: radian per detik.
function lari(h, x, z, v, belok, dt) {
  if (hypot(x, z) > 0.01) { const a = atan2(h.dz, h.dx), d = wrap(atan2(z, x) - a), b = a + clamp(d, -belok * dt, belok * dt); h.dx = cos(b); h.dz = sin(b); }
  h.v += clamp(v - h.v, -14 * dt, 10 * dt); h.x = clamp(h.x + h.dx * h.v * dt, -HALF_X - 1, HALF_X + 1); h.z += h.dz * h.v * dt; if (!h.bebas) h.z = clamp(h.z, -HALF_Z, HALF_Z); h.langkah += h.v * dt;
}
const hewan = (jenis, x, s) => ({ jenis, x: clamp(x, 6 - HALF_X, HALF_X - 6), y: 0, z: s * (HALF_Z + 1.8), dx: 0, dz: -s, v: 0, langkah: 0, t: 0, fase: 'masuk' });
const keluar = (h, s, dt) => { h.bebas = true; if (abs(h.z) < HALF_Z + 4) lari(h, 0, s, 6, 6, dt); }; // pulang melewati pagar
const jatuhkan = (g, p, h, time) => { // diseruduk: dari depan terpental ke belakang, dari belakang terguling ke depan
  const s = p.dx * h.dx + p.dz * h.dz > 0 ? 1 : -1; p.dx = h.dx * s; p.dz = h.dz * s; begin(p, 'down', s > 0 ? 'terguling' : 'blown', time);
  Object.assign(p, { prone: s > 0, spin: 0, runT: 0, vx: h.dx * 6.5, vz: h.dz * 6.5, sakit: min(0.8, p.sakit + 0.12) }); g.events.push({ type: 'seruduk', by: h, on: p });
};

export const KEJUTAN = {
  // Ayam Bu RT lepas. Tangkap: sprint, lalu sergap. Makin lama dikejar makin lelah larinya.
  ayam: {
    hadiah: { tangkap: [0.35, 0] },
    mulai(g, R, s) { const me = g.players[g.me], h = hewan('ayam', me.x + (me.x > 0 ? -7 : 7), s); Object.assign(h, { napas: 1, zig: 0, belok: 0 }); R.hewan = [h]; g.warga.slice(0, 2).forEach((w, i) => masuk(w, h.x + 3 * i - 5, s, i)); },
    jalan(g, R, me, warga, dt, random) {
      const h = R.hewan[0]; let x = 0, z = 0, dekat = 99; h.t += dt;
      for (const p of [me, ...warga]) { const d = max(0.4, apart(p, h)); if (fallen(p)) continue; dekat = min(dekat, d); x += (h.x - p.x) / d ** 2.6; z += (h.z - p.z) / d ** 2.6; }
      if ((h.zig -= dt) < 0) { h.zig = 0.3 + 0.55 * random(); h.belok = (random() - 0.5) * (dekat < 3 ? 2.6 : 1.2); }
      if (h.fase === 'masuk') { lari(h, 0, -sign(h.z), 5.5, 8, dt); if (abs(h.z) < HALF_Z - 7) h.fase = 'main'; } else {
        const n = hypot(x, z) || 1, a = h.belok; x = x / n - (h.x / HALF_X) ** 5 * 1.7; z = z / n - (h.z / HALF_Z) ** 5 * 1.7; h.napas = max(0.5, h.napas - (dekat < 7 ? 0.055 : -0.03) * dt);
        lari(h, x * cos(a) - z * sin(a), x * sin(a) + z * cos(a), dekat < 7 ? 7 * h.napas : dekat < 12 ? 2.4 : 0.5, 9, dt);
      }
      for (const w of warga) { // dua warga ikut mengejar, sering terpeleset
        if (w.move) continue; const d = apart(w, h); if (d < 1.3 && random() < 5 * dt) { begin(w, 'down', 'trip', 1.5); w.prone = true; g.events.push({ type: 'selip', by: w, on: h }); } else run(w, h.x + h.dx - w.x, h.z + h.dz - w.z, d > 1.2 ? 5 : 3, dt);
      }
      if (!fallen(me) && apart(me, h) < (me.move === 'tackle' ? 1.2 : 0.85)) { h.dipegang = true; act(me, 'celebrate'); return 'tangkap'; }
      return R.lama > 18 ? 'lepas' : '';
    },
    usai(g, R, me, dt) { const h = R.hewan[0]; if (!h.dipegang) keluar(h, R.sisi, dt); else { h.dx = me.dx; h.dz = me.dz; h.x = me.x + me.dx * 0.1; h.z = me.z + me.dz * 0.1; h.y = 1.95; h.v = 3; } return R.bubar > 2.6; },
  },
  // Kambing hadiah turnamen lepas: berlari mendekat, mengais tanah, lalu menyeruduk lurus. Menyingkir ke samping saat ia mengais.
  kambing: {
    hadiah: { luput: [0.3, 0] }, ikut: (g) => [g.wasit],
    mulai(g, R, s) { R.hewan = [Object.assign(hewan('kambing', g.wasit.x + 5, s), { ke: g.wasit, kali: 0 })]; R.kena = 0; },
    jalan(g, R, me, warga, dt, random) {
      const h = R.hewan[0], { wasit } = g, x = h.ke.x - h.x, z = h.ke.z - h.z, d = hypot(x, z); h.t += dt; const ganti = (fase) => { h.fase = fase; h.t = 0; };
      if (h.fase === 'masuk' || h.fase === 'kejar') { lari(h, x, z, d > 12 ? 9 : 6, 5, dt); if (d < 7 && abs(h.z) < HALF_Z - 0.5 && !fallen(h.ke)) ganti('ancang'); else if (h.t > 4.5) ganti('ancang'); }
      else if (h.fase === 'ancang') { lari(h, x, z, 0, 7, dt); if (h.t > 0.75) ganti('seruduk'); }
      else if (h.fase === 'seruduk') {
        lari(h, x, z, 9.8, 0.35, dt); const korban = [me, wasit, ...g.players].find((p) => !fallen(p) && !(p.dive > 0) && !p.keeper && hypot(p.x - h.x - h.dx * 0.6, p.z - h.z - h.dz * 0.6) < 0.72);
        if (korban) { jatuhkan(g, korban, h, 1.9); if (korban === me) R.kena++; h.v *= 0.35; }
        if (korban || h.t > 1.35 || abs(h.x) > HALF_X || abs(h.z) > HALF_Z - 0.2) { h.kali++; h.ke = h.kali % 2 ? me : wasit; ganti('henti'); if (h.kali >= 4) return R.kena ? 'diseruduk' : 'luput'; }
      } else { lari(h, x, z, 0, 2, dt); if (h.t > 0.9) ganti('kejar'); }
      if (!wasit.move) kabur(wasit, [h], false, h.ke === wasit ? 0.9 : 0.6, dt); return '';
    },
    usai(g, R, me, dt) { keluar(R.hewan[0], R.sisi, dt); if (!g.wasit.move) run(g.wasit, 0, 0, 0, dt); if (g.wasit.action === 'takut') act(g.wasit, ''); return R.bubar > 2.4; },
  },
  // Bukannya marah, warga menyetel dangdut dan mengajak wasit berjoget. Berdiri di lingkaran untuk ikut.
  joget: {
    hadiah: { goyang: [0.15, 0.2] }, ikut: (g) => [g.wasit],
    mulai(g, R, s) { R.pusat = { x: clamp(g.wasit.x, 8 - HALF_X, HALF_X - 8), z: clamp(g.wasit.z, 8 - HALF_Z, HALF_Z - 8) }; R.goyang = 0; R.hewan = [{ jenis: 'salon', x: clamp(g.wasit.x + 7, 8 - HALF_X, HALF_X - 8), y: 0, z: s * (HALF_Z + 1.4), dx: 0, dz: -s, v: 0, langkah: 0 }]; g.warga.forEach((w, i) => masuk(w, g.wasit.x + (i - 2.5) * 2.6, s, i)); },
    jalan(g, R, me, warga, dt) {
      const { pusat } = R, { wasit } = g, menari = (p, x, z, laju) => { const dx = x - p.x, dz = z - p.z, d = hypot(dx, dz); if (d > 1.6 || (d > 0.5 && p.action !== 'joget')) { if (p.action === 'joget') act(p, ''); run(p, dx, dz, min(laju, d * 2.5 + 0.8), dt); } else { if (p.action !== 'joget') act(p, 'joget'); shuffle(p, 0, 0, 0, pusat.x - p.x || 0.01, pusat.z - p.z, dt); } };
      warga.forEach((w, i) => { if (!w.move) { const a = i / 6 * 2 * PI + R.lama * 0.16; menari(w, pusat.x + cos(a) * 2.9, pusat.z + sin(a) * 2.9, 6); } });
      if (!wasit.move) { if (R.lama > 3) menari(wasit, pusat.x, pusat.z, 3); else shuffle(wasit, 0, 0, 0, sin(R.lama * 5), cos(R.lama * 5) * R.sisi, dt); }
      const diam = hypot(R.arah.x, R.arah.z) < 0.1 && !me.move && apart(me, pusat) < 6.5; if (diam) { if (me.action !== 'joget') act(me, 'joget'); R.goyang += dt; } else if (me.action === 'joget') act(me, '');
      return R.lama > 13 ? (R.goyang > 3 ? 'goyang' : 'sepi') : '';
    },
    tonton(g, R, p, dt) { const i = g.players.indexOf(p); if (R.lama < 3 + i % 4 * 0.5 || apart(p, R.pusat) > 17 || i % 5 === 0) return false; if (p.action !== 'joget') act(p, 'joget'); shuffle(p, 0, 0, 0, R.pusat.x - p.x, R.pusat.z - p.z, dt); return true; },
    usai(g, R, me, dt) { for (const p of [...g.players, g.wasit]) { if (p.action === 'joget') act(p, ''); } if (!g.wasit.move) run(g.wasit, 0, 0, 0, dt); return R.bubar > 2; },
  },
  // Warga melempari pemain Anda dengan sandal dari kejauhan. Sandalnya dibidik ke arah larinya, jadi berbelok saat dilempar.
  sandal: {
    hadiah: { bersih: [0.35, 0] },
    mulai(g, R, s) { R.hewan = []; R.kena = 0; g.warga.forEach((w, i) => Object.assign(masuk(w, g.players[g.me].x + (i - 2.5) * 3.6, s, i), { sisa: 3, giliran: 0.5 + 0.35 * i, ayun: 0 })); },
    jalan(g, R, me, warga, dt, random) {
      warga.forEach((w, i) => {
        if (w.move) { w.ayun = 0; return; } const x = me.x - w.x, z = me.z - w.z, d = hypot(x, z) || 1; w.giliran -= dt;
        if (w.ayun > 0) { // sandal lepas 0,42 detik sesudah ayunan dimulai (klip lempar di gerak_kiper.py)
          shuffle(w, 0, 0, 0, x, z, dt); if ((w.ayun -= dt) <= 0) { const T = 0.35 + d / 17, m = 0.35 + 0.75 * random(), tx = x + me.vx * T * m + (random() - 0.5) * 0.7, tz = z + me.vz * T * m + (random() - 0.5) * 0.7; w.sisa--; w.giliran = 1.7 + random(); R.hewan.push({ jenis: 'sandal', x: w.x, y: 1.95, z: w.z, dx: tx / d, dz: tz / d, vx: tx / T, vy: (1.2 - 1.95 + 4.9 * T * T) / T, vz: tz / T, putar: 0, v: 0, langkah: 0, warna: (i + w.sisa) % 4 }); }
          return;
        }
        if (w.sisa > 0 && w.giliran <= 0 && d > 4 && d < 13 && abs(w.z) < HALF_Z) { w.ayun = 0.42; act(w, 'lempar', 1); return; }
        const a = (i - 2.5) * 0.5 + atan2(R.sisi, 0), tx = me.x + cos(a) * 8.5 - w.x, tz = clamp(me.z + sin(a) * 8.5, -HALF_Z, HALF_Z) - w.z, t = hypot(tx, tz); if (t > 2.4) run(w, tx, tz, 5.4, dt); else shuffle(w, tx, tz, min(2, t), x, z, dt);
      });
      let terbang = 0; for (const h of R.hewan) { if (h.diam) continue; terbang++; h.vy -= 9.8 * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.z += h.vz * dt; h.putar += 14 * dt;
        if (!h.kena && h.y < 1.85 && h.y > 0.1 && !fallen(me) && hypot(h.x - me.x, h.z - me.z) < 0.4) { h.kena = true; h.vx *= -0.2; h.vz *= -0.2; h.vy = 1.5; R.kena++; me.sakit = min(0.8, me.sakit + 0.06); if (!me.move) act(me, 'flinch'); g.events.push({ type: 'sandal', by: h, on: me }); if (R.kena >= 5) { begin(me, 'down', 'fall', 2); me.prone = false; return 'roboh'; } }
        if (h.y < 0.04) { h.y = 0.04; if (h.vy < -2) { h.vy *= -0.3; h.vx *= 0.4; h.vz *= 0.4; } else h.diam = true; } }
      return (!terbang && warga.every((w) => w.sisa <= 0 && !(w.ayun > 0))) || !warga.length || R.lama > 22 ? (R.kena ? 'lolos' : 'bersih') : '';
    },
    usai: (g, R) => R.bubar > 2,
  },
};

// Titik yang diikuti kamera: di antara pemain Anda dan pusat kejadian, tetapi pemain Anda tidak pernah keluar layar.
function bidikan(g, R) { const me = g.players[g.me], h = R.jenis === 'sandal' ? me : R.pusat || R.hewan[0], d = apart(me, h) || 1, k = min(0.5, 9 / d); Object.assign(R.korban, { x: me.x + (h.x - me.x) * k, z: me.z + (h.z - me.z) * k }); }

export function kejutanJalan(g, R, input, dt, random) {
  if (!R.sisi && R.jenis === 'sandal') setMe(g, R.by); // yang dilempari pelaku tekelnya
  const J = KEJUTAN[R.jenis], me = g.players[g.me], ikut = J.ikut?.(g) || [];
  if (!R.sisi) { R.sisi = sign(g.wasit.z) || 1; R.lama = 0; R.korban = { x: me.x, z: me.z }; J.mulai(g, R, R.sisi); g.events.push({ type: 'amuk', by: R.korban, jenis: R.jenis }); }
  const warga = g.warga.filter((w) => w.aktif), isi = [me, ...ikut, ...warga]; R.lama += dt; R.arah = input;
  const r = arena(g, isi, R.bubar && R.hewan[0]?.dipegang ? { x: 0, z: 0 } : input, dt, random);
  for (const p of g.players) { if (isi.includes(p)) continue; r.lain(p, () => J.tonton?.(g, R, p, dt) || shuffle(p, 0, 0, 0, R.korban.x - p.x, R.korban.z - p.z, dt)); }
  if (!ikut.includes(g.wasit)) shuffle(g.wasit, 0, 0, 0, R.korban.x - g.wasit.x, R.korban.z - g.wasit.z, dt);
  if (!R.bubar) {
    const hasil = J.jalan(g, R, me, warga.filter((w) => !w.pulang), dt, random); for (const w of warga) if (w.pulang && !w.move) pulangkan(w, R, dt);
    if (hasil) { R.bubar = dt; const [ki, segar] = J.hadiah[hasil] || [0, 0]; g.ki[0] = min(1, g.ki[0] + ki); for (const p of g.players) if (p.team === 0) p.stamina = min(1, p.stamina + segar); g.events.push({ type: 'bubar', by: me, hasil, jenis: R.jenis }); }
  } else { R.bubar += dt; for (const w of warga) if (!w.move) pulangkan(w, R, dt); if ((J.usai(g, R, me, dt) && warga.every((w) => w.pulang ? !w.aktif : abs(w.z) > HALF_Z) && !fallen(me)) || R.bubar > 8) return tutup(g, me, me); }
  pisahkan([...new Set([...g.players, g.wasit, ...warga])], dt); bidikan(g, R);
}
