// Mode versus lewat WebRTC (PeerJS), tanpa server sendiri. Pengundang = tuan rumah: komputernya menjalankan aturan laga dan mengirim keadaannya 30 kali per detik.
// Tamu hanya mengirim masukan. Keadaan yang diterimanya diputar 180 derajat dan timnya ditukar, jadi di layarnya ia selalu tim 0 yang menyerang ke kanan di babak pertama, dan seluruh tampilan tidak perlu tahu soal ini.
// ponytail: tuan rumah dipercaya penuh; untuk laga berperingkat aturannya harus pindah ke server.
import { FORMASI, SERANG, TAHAN, arahkan, gantiPemain, geserPemain, tukarTempat, pakaiFormasi, pasang } from './game.js';
import { KAMPUNG, namaKu, rapikanNama } from './tim.js';
import { arenaSah } from './arena.js';
import { kiperSah } from './pamungkas.js';
import { bersihkanStat } from './stat.js';

const ORANG = ['x', 'z', 'dx', 'dz', 'vx', 'vz', 'sprint', 'energy', 'stamina', 'sakit', 'darah', 'luka', 'nyawa', 'pingsan', 'hold', 'move', 'moveT', 'moveEnd', 'action', 'actionId', 'actionTime', 'jurus', 'injak', 'gocek', 'sisa', 'belok', 'siaga', 'kena', 'wait', 'num', 'masuk'];
const LAGA = ['score', 'ki', 'half', 'clock', 'pause', 'restart', 'goal', 'owner', 'pass', 'pamungkas', 'badai', 'ricuh', 'att', 'sisi', 'formasi', 'taktik', 'bangku', 'jatah', 'adu'];
const BERDUA = new Set(['score', 'ki', 'formasi', 'taktik', 'bangku', 'jatah']), PUTAR = new Set(['x', 'z', 'dx', 'dz', 'vx', 'vz', 'az', 'salah']), BOLA = ['x', 'y', 'z', 'vx', 'vy', 'vz'];
const TENAGA = ['kick', 'curl', 'drive', 'pass', 'lob', 'through'], TEKAN = ['tackle', 'punch', 'fly', 'slam', 'gocek', 'pelangi', 'ganti', 'jurus2', 'tangkis', 'lagi'];
const { min, max, exp, hypot } = Math, bulat = (v) => Math.round(v * 100) / 100, clamp = (v, a, b) => min(b, max(a, v)), angka = (v) => (Number.isFinite(v) ? v : 0);

// ---- Keadaan laga <-> pesan ----
const semua = (g) => [...g.players, g.wasit];
// Tuan rumah: hanya yang berubah sejak pesan terakhir yang dikirim (salurannya berurutan dan tidak kehilangan pesan).
export function createPengemas(g) {
  const lalu = {}, kejadian = [], daftar = semua(g);
  const kemas = (v) => { if (typeof v === 'number') return bulat(v); if (!v || typeof v !== 'object') return v; const i = daftar.indexOf(v); return i >= 0 ? `@${i}` : Array.isArray(v) ? v.map(kemas) : Object.fromEntries(Object.entries(v).map(([k, w]) => [k, kemas(w)])); };
  const beda = (id, v) => { const j = JSON.stringify(v) ?? 'null'; if (lalu[id] === j) return false; lalu[id] = j; return true; };
  return {
    catat(events) { for (const e of events) kejadian.push(kemas(e)); },
    pesan() {
      const o = {}, l = {};
      daftar.forEach((p, i) => { for (const k of ORANG) { const v = k === 'gocek' || k === 'sisa' ? !!p[k] : kemas(p[k]); if (beda(i + k, v)) (o[i] ??= {})[k] = v; } });
      for (const k of LAGA) { const v = kemas(g[k]); if (beda(k, v)) l[k] = v; }
      const K = g.kendali[1]; return { t: 's', o, l, b: BOLA.map((k) => bulat(g.ball[k])), k: [K.me, K.armed], e: kejadian.splice(0) };
    },
  };
}

// Tamu: menerapkan pesan ke permainan setempat. Isinya datang dari komputer orang lain, jadi hanya nama yang dikenal, angka yang sah, dan kata pendek yang masuk.
export function createCermin(g) {
  const daftar = semua(g), tuju = daftar.map((p) => ({ x: p.x, z: p.z })), bola = { x: 0, y: g.ball.y, z: 0 }, tukar = (i) => (i >= 0 && i < 22 ? (i + 11) % 22 : 22); let umur = 0;
  const buka = (v, k = '', dalam = 0) => {
    if (typeof v === 'number') return k === 'menang' ? (v < 0 ? -1 : 1 - v) : k === 'team' ? (v === 0 ? 1 : v === 1 ? 0 : 2) : k === 'by' ? tukar(v) : PUTAR.has(k) ? -angka(v) : angka(v);
    if (typeof v === 'string') { const m = /^@(\d\d?)$/.exec(v); return m ? daftar[tukar(Number(m[1]))] : /^[\w-]{0,24}$/.test(v) ? v : ''; }
    if (typeof v === 'boolean' || !v || dalam > 4) return v === true;
    if (Array.isArray(v)) return v.slice(0, 40).map((w) => buka(w, k, dalam + 1));
    return Object.fromEntries(Object.entries(v).slice(0, 40).filter(([n]) => /^[a-zA-Z]\w{0,15}$/.test(n)).map(([n, w]) => [n, w === null ? null : buka(w, n, dalam + 1)]));
  };
  return {
    terima(m) {
      for (const [i, ubah] of Object.entries(m.o || {})) {
        const j = tukar(Number(i)), p = daftar[j], num = p.num;
        for (const k of ORANG) if (k in ubah) { const v = ubah[k] === null ? null : buka(ubah[k], k); if (k === 'x' || k === 'z') tuju[j][k] = clamp(v, -80, 80); else if (v === null || p[k] == null || typeof v === typeof p[k]) p[k] = v; }
        if (p.num !== num && p.team < 2) pasang(p, g.tim[p.team]);
      }
      for (const k of LAGA) if (m.l && k in m.l) {
        let v = m.l[k] === null ? null : buka(m.l[k], k); if (BERDUA.has(k)) v = [v[1], v[0]]; if (k === 'att') v = 1 - v; if (k === 'adu' && v) { if (!Array.isArray(v.hasil) || v.hasil.length !== 2 || !v.hasil.every(Array.isArray)) continue; v.hasil.reverse(); }
        if (k === 'pamungkas' && v && g.pamungkas?.jenis === v.jenis && g.pamungkas.by === v.by) Object.assign(g.pamungkas, v); else g[k] = v;
      }
      arahkan(g); BOLA.forEach((k, i) => { const v = (PUTAR.has(k) ? -1 : 1) * angka(m.b?.[i]); if (k[0] === 'v') g.ball[k] = v; else bola[k] = v; });
      if (m.k) { g.me = tukar(angka(m.k[0])) % 11; g.armed = !!m.k[1]; }
      for (const e of (m.e || []).slice(0, 60)) g.events.push(buka(e));
      umur = 0;
    },
    // Di antara dua pesan semuanya diteruskan menurut kecepatannya, lalu ditarik halus ke letak yang benar.
    maju(dt) {
      umur += dt; const t = min(umur, 0.15), k = 1 - exp(-16 * dt);
      daftar.forEach((p, i) => {
        const x = tuju[i].x + p.vx * t, z = tuju[i].z + p.vz * t, jauh = hypot(x - p.x, z - p.z) > 3; p.x += p.vx * dt; p.z += p.vz * dt;
        p.x += (x - p.x) * (jauh ? 1 : k); p.z += (z - p.z) * (jauh ? 1 : k); if (p.move) p.moveT += dt; p.wait = max(0, p.wait - dt);
      });
      const b = g.ball, diam = g.owner || g.pamungkas || g.restart, x = bola.x + b.vx * t, y = max(0.1, bola.y + b.vy * t - (diam || bola.y < 0.2 ? 0 : 4.9 * t * t)), z = bola.z + b.vz * t, kb = hypot(x - b.x, z - b.z) > 4 ? 1 : 1 - exp(-24 * dt);
      b.x += b.vx * dt; b.z += b.vz * dt; b.x += (x - b.x) * kb; b.y += (y - b.y) * kb; b.z += (z - b.z) * kb; if (g.pamungkas) g.pamungkas.t += dt; if (g.badai) g.badai.t += dt;
    },
  };
}

// ---- Masukan tamu ----
// jurus dikirim sebagai saat jarumnya terlihat di layar tamu, supaya jeda jaringan tidak merugikan bar timing.
export const kirimMasukan = (i, P) => ({ ...i, titik: undefined, x: -i.x || 0, z: -i.z || 0, ...(i.tuju && { tuju: i.tuju.map((v) => -bulat(v) || 0) }), ...(P && !P.lepas && i.jurus2 && { jurus2: undefined, jurus: bulat(P.t) || true }), ...(i.jurus && { jurus: P && !P.lepas ? bulat(P.t) || true : true }) });
export function createMasukan() {
  let tahan = { x: 0, z: 0, sprint: false }, tekan = {}; const tenaga = (v) => (v === true ? true : clamp(angka(v), 0.01, 1));
  return {
    terima(i) {
      if (!i || typeof i !== 'object') return; tahan = { x: clamp(angka(i.x), -1, 1), z: clamp(angka(i.z), -1, 1), sprint: i.sprint === true, kadar: clamp(angka(i.kadar ?? 1), 0.4, 1) };
      if (Array.isArray(i.tuju)) tahan.tuju = [clamp(angka(i.tuju[0]), -1, 1), clamp(angka(i.tuju[1]), -1, 1)]; // bidikan mouse
      if (TENAGA.includes(i.hold?.type)) tahan.hold = { type: i.hold.type, power: clamp(angka(i.hold.power), 0, 1) };
      for (const k of TENAGA) if (i[k]) tekan[k] = tenaga(i[k]); for (const k of TEKAN) if (i[k] === true) tekan[k] = true; if (i.jurus) tekan.jurus = i.jurus === true ? true : clamp(angka(i.jurus), 0.01, 9);
    },
    baca() { const i = { ...tahan, ...tekan }; tekan = {}; return i; },
  };
}
// Taktik yang diubah tamu dari menunya: diperiksa dulu, lalu berlaku untuk tim 1.
export function terapkanTaktik(g, m) {
  if (Object.hasOwn(FORMASI, m.formasi)) pakaiFormasi(g, 1, m.formasi); if (Object.hasOwn(SERANG, m.serang)) g.taktik[1].serang = m.serang; if (Object.hasOwn(TAHAN, m.tahan)) g.taktik[1].tahan = m.tahan;
  if (Array.isArray(m.geser)) geserPemain(g, 1, ...m.geser.slice(0, 3)); if (Array.isArray(m.tempat)) tukarTempat(g, 1, m.tempat[0], m.tempat[1]);
  if (Array.isArray(m.ganti)) { const p = g.players.find((q) => q.team === 1 && q.num === m.ganti[0]); if (p && Number.isInteger(m.ganti[1])) gantiPemain(g, p, m.ganti[1]); }
}

// Menghubungkan satu laga dengan sambungannya. main.js memanggil status() lalu, kalau boleh, baca()/kirim() (tuan rumah) atau maju() (tamu).
const JEDA = 2, PUTUS = 30; // detik tanpa kabar sampai laga berhenti menunggu, dan sampai dianggap pergi
export function createVersus(g, { tuan, saluran }) {
  const kemas = tuan && createPengemas(g), cermin = !tuan && createCermin(g), masukan = createMasukan(); let siap = false, putus = false, akhir = performance.now(), hitung = 0, lalu = '', denyut = 0, jamStat = 0;
  saluran.dengar((m) => {
    akhir = performance.now();
    if (m.t === 'siap') siap = true; else if (tuan && m.t === 'm') masukan.terima(m.i); else if (tuan && m.t === 'a') terapkanTaktik(g, m); else if (!tuan && m.t === 's') { siap = true; try { cermin.terima(m); } catch (e) { console.error(e); saluran.tutup(); } } else if (!tuan && m.t === 'st') g.stat = bersihkanStat(m.v);
  }, () => { putus = true; });
  saluran.kirim({ t: 'siap' }); addEventListener('pagehide', () => saluran.tutup());
  return {
    tamu: !tuan, get putus() { return putus; },
    status() { const lama = (performance.now() - akhir) / 1000; if (putus || (siap && lama > PUTUS)) { putus = true; return 'Lawan terputus'; } return !siap || lama > JEDA ? 'Menunggu lawan' : ''; },
    denyut() { if (performance.now() - denyut < 500) return; denyut = performance.now(); saluran.kirim(tuan ? { t: 'h' } : { t: 'm', i: { x: 0, z: 0 } }); }, // selama menunggu tetap memberi kabar, supaya keduanya tidak saling menunggu
    baca: () => masukan.baca(),
    kirim(dt) { if ((jamStat += dt) > 3 || g.events.some((e) => e.type === 'full')) { jamStat = 0; saluran.kirim({ t: 'st', v: g.stat }); } kemas.catat(g.events); if ((hitung += dt) < 1 / 31) return; hitung = 0; saluran.kirim(kemas.pesan()); },
    maju(dt, input) {
      const i = kirimMasukan(input, g.pamungkas), j = JSON.stringify(i); hitung += dt; if (j !== lalu || hitung > 0.1) { lalu = j; hitung = 0; saluran.kirim({ t: 'm', i }); }
      cermin.maju(dt);
    },
    atur(ubah) { if (!tuan) saluran.kirim({ t: 'a', ...ubah }); },
  };
}

// ---- Lobi: ID, undangan, jawaban ----
const HURUF = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', AWAL = 'tarkam-bola-', SIMPAN = 'tarkam-id', VERSI = 5; // tanpa I, L, O, 0, 1: mudah tertukar saat dibacakan
export const rapikanId = (s) => String(s).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6), sahId = (s) => typeof s === 'string' && s.length === 6 && [...s].every((c) => HURUF.includes(c));
const idBaru = () => Array.from(crypto.getRandomValues(new Uint32Array(6)), (v) => HURUF[v % HURUF.length]).join('');
function idTersimpan() { let id; try { id = localStorage.getItem(SIMPAN); } catch { /* penyimpanan dimatikan: ID berlaku untuk kunjungan ini saja */ } if (!sahId(id)) { id = idBaru(); try { localStorage.setItem(SIMPAN, id); } catch { /* sama */ } } return id; }

function bungkus(conn) {
  const antre = []; let terima = null, tamat = null, selesai = false; const akhiri = () => { if (selesai) return; selesai = true; tamat?.(); };
  conn.on('data', (m) => { if (!m || typeof m !== 'object') return; if (terima) terima(m); else if (antre.length < 200) antre.push(m); }); conn.on('close', akhiri); conn.on('error', akhiri);
  return { kirim(m) { if (conn.open) conn.send(m); }, tutup() { conn.close(); akhiri(); }, dengar(f, putus) { terima = f; tamat = putus; antre.splice(0).forEach(f); if (selesai) putus?.(); } };
}

// saatStatus(): ID atau sambungan berubah. saatUndangan({ id, nama, k, babak, arena }, sinyalBatal) -> janji berisi { k: nomor kampung penerima, kiper: jurus kipernya }, atau null kalau menolak. saatMain(laga): undangan orang lain Anda terima.
export function createLobi({ saatStatus, saatUndangan, saatMain, babakSah }) {
  const lobi = { id: idTersimpan(), siap: false, sibuk: false, undang, batal: () => {} }; let peer = null, coba = 0, ditanya = false;
  async function buka() {
    try {
      const { Peer } = await import('peerjs'); peer = new Peer(AWAL + lobi.id, { debug: 0 });
      peer.on('open', () => { coba = 0; lobi.siap = true; saatStatus(); }); peer.on('connection', tamuDatang);
      peer.on('disconnected', () => { lobi.siap = false; saatStatus(); if (!peer.destroyed) setTimeout(() => { if (peer.disconnected && !peer.destroyed) peer.reconnect(); }, 3000); });
      peer.on('error', (e) => { if (e.type !== 'unavailable-id') return; peer.destroy(); if (++coba > 3) { lobi.id = idBaru(); coba = 0; } setTimeout(buka, coba ? 1500 : 0); }); // ID masih dipegang halaman yang baru dimuat ulang, atau tab lain: tunggu sebentar, lalu pakai ID sementara
    } catch (e) { console.error(e); setTimeout(buka, 8000); }
  }
  function tamuDatang(conn) {
    const s = bungkus(conn), id = conn.peer.startsWith(AWAL) ? conn.peer.slice(AWAL.length) : '', batal = new AbortController();
    s.dengar(async (m) => {
      if (m.t !== 'undang') return; const tolak = (t) => { s.kirim({ t }); setTimeout(() => s.tutup(), 1000); };
      if (m.v !== VERSI) return tolak('beda'); if (lobi.sibuk || ditanya) return tolak('sibuk'); if (!sahId(id) || !KAMPUNG[m.k] || !babakSah(m.babak)) return s.tutup();
      ditanya = true; const h = await saatUndangan({ id, nama: rapikanNama(m.nama).trim(), k: m.k, babak: m.babak, arena: arenaSah(m.a) }, batal.signal); ditanya = false;
      if (batal.signal.aborted) return; const { k, kiper } = h || {}; if (k === m.k || !KAMPUNG[k]) return tolak('tolak');
      lobi.batal(); lobi.sibuk = true; s.kirim({ t: 'terima', k, kiper, nama: namaKu() }); saatMain({ tim: [k, m.k], kiper: [kiper, kiperSah(m.kiper)], babak: m.babak, arena: arenaSah(m.a), versus: { tuan: false, saluran: s, lawan: id, nama: [namaKu(), rapikanNama(m.nama).trim()] } });
    }, () => batal.abort());
  }
  // Hasil: { laga } kalau diterima, atau { sebab }: tolak, sibuk, beda, tiada, gagal, batal.
  function undang(id, { k, babak, arena, kiper }) {
    return new Promise((ok) => {
      if (!peer || !lobi.siap) return ok({ sebab: 'gagal' }); const conn = peer.connect(AWAL + id, { reliable: true, serialization: 'json' }), s = bungkus(conn); let jawab = false;
      const beres = (h) => { if (jawab) return; jawab = true; clearTimeout(sambung); clearTimeout(lama); peer.off('error', galat); lobi.batal = () => {}; if (h.sebab) s.tutup(); ok(h); };
      const galat = (e) => beres({ sebab: e.type === 'peer-unavailable' ? 'tiada' : 'gagal' }), sambung = setTimeout(() => { if (!conn.open) beres({ sebab: 'gagal' }); }, 20000), lama = setTimeout(() => beres({ sebab: 'lama' }), 90000);
      peer.on('error', galat); lobi.batal = () => beres({ sebab: 'batal' }); conn.on('open', () => s.kirim({ t: 'undang', v: VERSI, k, babak, a: arena, kiper, nama: namaKu() }));
      s.dengar((m) => {
        if (jawab) return; if (m.t === 'terima' && KAMPUNG[m.k] && m.k !== k) { lobi.sibuk = true; beres({ laga: { tim: [k, m.k], kiper: [kiper, kiperSah(m.kiper)], babak, arena, versus: { tuan: true, saluran: s, lawan: id, nama: [namaKu(), rapikanNama(m.nama).trim()] } } }); } else beres({ sebab: ['tolak', 'sibuk', 'beda'].includes(m.t) ? m.t : 'gagal' });
      }, () => beres({ sebab: 'gagal' }));
    });
  }
  buka(); return lobi;
}
