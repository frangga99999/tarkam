// Statistik tiap pemain sepanjang laga, nilai rapor 1..10 (gaya simulasi), poin aksi (gaya arcade: hanya bertambah), dan pemain terbaik.
// Isinya data polos supaya bisa dikirim ke tamu versus. Hitungan murni; tampilannya di statistik.js.
import { GOAL_HALF, HALF_X, HALF_Z, attackDir } from './game.js';
const { min, max, abs, hypot, atan2, exp, floor } = Math, clamp = (v, a, b) => min(b, max(a, v));

export const PETAK = [8, 5]; // peta posisi: kolom ke arah gawang lawan, baris menyamping
const KOSONG = { menit: 0, nilai: 6, gol: 0, asis: 0, tembak: 0, tepat: 0, xg: 0, oper: 0, umpan: 0, kunci: 0, silang: 0, coba: 0, kecoh: 0, rebut: 0, sela: 0, hilang: 0, tangkap: 0, bobol: 0, langgar: 0, offside: 0, kartu: 0, pojok: 0, lempar: 0, pukul: 0, banting: 0, roboh: 0, jurus: 0, jarak: 0, sprint: 0, kuasa: 0 };
// Yang menaikkan dan menurunkan nilai rapor pelakunya.
const RAPOR = { save: 0.4, goal: 1.4, shot: 0.12, rebut: 0.22, gocek: 0.12, lepas: -0.12, offside: -0.2, foul: -0.25, out: -0.03, banting: 0.05, hit: 0.03 };
export const POIN = { gol: 1000, asis: 600, tangkap: 500, kunci: 200, sela: 200, rebut: 200, tepat: 150, kecoh: 120, tembak: 50, umpan: 40, banting: 40, pukul: 20 };

export const createCatatan = () => ({ orang: new Map(), kirim: null, asis: null });
export function statOrang(g, p) {
  const k = `${p.team}-${p.num}`; let o = g.catatan.orang.get(k);
  if (!o) { o = { team: p.team, num: p.num, kiper: p.keeper, ...KOSONG, petak: Array(PETAK[0] * PETAK[1]).fill(0) }; g.catatan.orang.set(k, o); g.stat.push(o); }
  return o;
}
// Peluang gol dari letak penembak: jarak dan lebar gawang yang terlihat. Sundulan lebih sulit, penalti dan jurus punya angka sendiri.
export function peluangGol(x, z, sundul = false) {
  const d = hypot(HALF_X - x, z), sudut = abs(atan2(GOAL_HALF - z, max(0.1, HALF_X - x)) - atan2(-GOAL_HALF - z, max(0.1, HALF_X - x)));
  return (sundul ? 0.55 : 1) / (1 + exp(0.19 * d - 1.6 - 1.4 * (sudut - 0.6)));
}

// Dipanggil tiap langkah laga dengan kejadian yang baru saja terjadi.
export function catatStat(g, baru, dt) {
  const C = g.catatan, S = (p) => statOrang(g, p), nilai = (o, n) => { o.nilai = clamp(o.nilai + n, 1, 10); };
  for (const p of g.players) {
    const o = S(p), v = hypot(p.vx, p.vz), s = attackDir(p.team); o.menit += dt; o.jarak += v * dt; if (v > 6) o.sprint += v * dt;
    o.petak[clamp(floor((s * p.z / HALF_Z + 1) / 2 * PETAK[1]), 0, PETAK[1] - 1) * PETAK[0] + clamp(floor((s * p.x / HALF_X + 1) / 2 * PETAK[0]), 0, PETAK[0] - 1)] += dt;
  }
  if (g.owner && !g.restart) S(g.owner).kuasa += dt;
  // Operan sampai begitu teman menyentuhnya, termasuk yang langsung menendang atau menyundul; disentuh lawan berarti terpotong.
  const sentuh = (q) => {
    const K = C.kirim; if (!K || !q || q === K) return; C.kirim = null; const a = S(K);
    if (q.team === K.team) { a.umpan++; nilai(a, 0.05); return; }
    a.hilang++; nilai(a, -0.07); if (!q.keeper) S(q).sela++; C.asis = null;
  };
  for (const e of baru) {
    const { type, by, on } = e, o = by?.team < 2 ? S(by) : null; if (!o) continue;
    if (type === 'pass' || type === 'shot' || type === 'sundul') sentuh(by);
    let n = type === 'gocek' && !on ? 0 : RAPOR[type] || 0;
    if (type === 'pass') { o.oper++; C.kirim = by; C.asis = { by, on, kunci: false }; } else if (type === 'silang') o.silang++;
    else if (type === 'shot') {
      o.tembak++; o.xg += e.pamungkas ? 0.5 : g.adu || e.penalti ? 0.76 : peluangGol(attackDir(by.team) * by.x, by.z, !!e.sundul);
      if (C.asis?.on === by && !C.asis.kunci) { C.asis.kunci = true; S(C.asis.by).kunci++; }
    } else if (type === 'save') { o.tangkap++; if (on?.team === 1 - by.team) S(on).tepat++; if (e.pamungkas) n += 0.7; // jurus lawan ditangkis
    } else if (type === 'goal') {
      o.gol++; o.tepat++; if (!o.tembak) o.tembak = 1; const pengumpan = C.asis?.on === by && C.asis.by.team === by.team ? C.asis.by : null; C.asis = C.kirim = null;
      for (const p of g.players) if (p !== by) { const q = S(p); if (p.team !== by.team) { nilai(q, p.keeper ? -0.35 : -0.25); if (p.keeper) q.bobol++; } else if (p === pengumpan) { q.asis++; nilai(q, 0.9); } else nilai(q, 0.15); }
    } else if (type === 'rebut') { o.rebut++; C.kirim = null; if (on) { const q = S(on); q.hilang++; nilai(q, -0.15); } C.asis = null;
    } else if (type === 'gocek') { o.coba++; if (on) o.kecoh++; } else if (type === 'foul') o.langgar++; else if (type === 'offside') o.offside++; else if (type === 'kartu') o.kartu++; else if (type === 'hit' || type === 'stomp') o.pukul++; else if (type === 'banting') o.banting++; else if (type === 'pingsan' || type === 'ko') o.roboh++; else if (type === 'pamungkas') o.jurus++;
    else if (type === 'out') { if (C.kirim) S(C.kirim).hilang++; C.kirim = C.asis = null; const q = g.restart && g.players[g.restart.by]; if (q && e.restart === 'corner') S(q).pojok++; if (q && e.restart === 'throw') S(q).lempar++; }
    if (n) nilai(o, n);
  }
  if (g.owner) sentuh(g.owner);
}

// ---- Rangkuman ----
export const poinAksi = (o) => Object.entries(POIN).reduce((a, [k, v]) => a + v * o[k], 0);
export const persen = (a, b) => (b ? Math.round(a / b * 100) : 0);
export function jumlahTim(stat, team) {
  const t = { ...KOSONG, menit: 0 }; for (const o of stat) if (o.team === team) for (const k of Object.keys(KOSONG)) t[k] += o[k];
  const semua = stat.reduce((a, o) => a + o.kuasa, 0); t.bola = semua ? t.kuasa / semua * 100 : 50; return t;
}
// Pemain terbaik: poin aksi ditambah nilai rapor, dengan sedikit keunggulan bagi tim yang menang. Pemain tim yang kalah tetap bisa terpilih.
export function pemainTerbaik(stat, menang = -1) {
  const skor = (o) => poinAksi(o) + 450 * (o.nilai - 6) + (o.team === menang ? 250 : 0); let best = null;
  for (const o of stat) if (o.menit > 0 && (!best || skor(o) > skor(best))) best = o; return best;
}

// Statistik dari komputer tuan rumah: hanya angka yang dikenal, timnya ditukar karena di layar tamu ia selalu tim 0.
export function bersihkanStat(v) {
  const angka = (n) => (Number.isFinite(n) ? clamp(n, 0, 1e6) : 0);
  return (Array.isArray(v) ? v : []).slice(0, 32).filter((o) => o && (o.team === 0 || o.team === 1) && Number.isInteger(o.num) && o.num >= 1 && o.num <= 16)
    .map((o) => ({ ...Object.fromEntries(Object.keys(KOSONG).map((k) => [k, angka(o[k])])), team: 1 - o.team, num: o.num, kiper: o.kiper === true, petak: Array.from({ length: PETAK[0] * PETAK[1] }, (_, i) => angka(o.petak?.[i])) }));
}
