// Suara pertandingan. Semua contoh suara disintesis oleh blender/suara.py; komentator memakai suara Indonesia bawaan browser atau sistem (speechSynthesis).
// Hanya mendengar: membaca kejadian dan letak bola dari game.js, tidak pernah mengubah permainan.
import { HALF_X, HALF_Z, GOAL_HALF, KAKI, LARI } from './game.js';
const { hypot, abs, min, max, exp, random, sign } = Math, clamp = (v, lo, hi) => max(lo, min(hi, v)), SIMPAN = 'tarkam-suara';
const satu = (a) => a[Math.floor(random() * a.length)];

// Bunyi dari perubahan gerak bola antarbingkai: tendangan, pantulan tanah, tiang bambu, dan bola yang diredam atau ditangkap. Murni, supaya bisa diuji.
export function bunyiBola(lama, kini) {
  const v0 = hypot(lama.vx, lama.vy, lama.vz), v1 = hypot(kini.vx, kini.vy, kini.vz), beda = hypot(kini.vx - lama.vx, kini.vy - lama.vy, kini.vz - lama.vz);
  if (kini.owner >= 0) return lama.owner !== kini.owner && v0 > 5 ? [kini.kiper ? 'sarung' : 'sentuh', clamp(v0 / 26, 0.2, 1)] : null;
  if (lama.owner >= 0) return v1 > 3 ? [v1 > 19 ? 'tembak' : 'oper', clamp(v1 / 30, 0.25, 1)] : null;
  if (lama.vy < -1.6 && kini.vy > 0.2 && kini.y < 0.5) return ['pantul', clamp(-lama.vy / 12, 0.08, 0.7)];
  if (beda > 6 && v0 > 6) return abs(abs(kini.x) - HALF_X) < 0.7 && abs(kini.z) < GOAL_HALF + 0.5 ? ['bambu', clamp(beda / 26, 0.4, 1)] : [v1 > 19 ? 'tembak' : 'oper', clamp(beda / 30, 0.3, 1)];
  return null;
}
// Tegangnya penonton, 0..1: bola makin dekat ke salah satu gawang, dan ada yang membawanya.
export const tegang = (b, owner) => clamp((abs(b.x) - 18) / (HALF_X - 24), 0, 1) ** 1.5 * clamp(1.25 - abs(b.z) / HALF_Z, 0.35, 1) * (owner ? 1 : 0.8);

export function createSuara() {
  const isi = { senyap: false, warga: 0.8, lapangan: 0.9, komentar: 0.9 }; try { const s = JSON.parse(localStorage.getItem(SIMPAN)); for (const k in isi) if (typeof s?.[k] === typeof isi[k]) isi[k] = s[k]; } catch { /* penyimpanan dimatikan atau rusak: pakai baku */ }
  const dir = `${import.meta.env?.BASE_URL ?? '/'}suara/`, berkas = Promise.all([fetch(`${dir}suara.mp3`).then((r) => { if (!r.ok) throw new Error(`suara: ${r.status}`); return r.arrayBuffer(); }), fetch(`${dir}suara.json`).then((r) => r.json())]);
  berkas.catch((e) => console.warn('Suara tidak termuat, permainan tetap jalan.', e));
  let ctx = null, buf = null, letak = {}, utama, warga, saring, lapangan, sela, antre = [], gumam = null, yel = null, angin = null, dangdut = null, petok = 0, diam = false, suaraId = null, berbicara = 0, analis = null, volumeYel = 0;

  // Browser baru mengizinkan suara sesudah klik atau tombol pertama.
  function buka() {
    if (ctx) { if (ctx.state === 'suspended' && !diam) ctx.resume(); return; }
    ctx = new AudioContext(); const batas = ctx.createDynamicsCompressor(); batas.threshold.value = -9; batas.ratio.value = 6; batas.attack.value = 0.004; batas.release.value = 0.18;
    utama = ctx.createGain(); warga = ctx.createGain(); lapangan = ctx.createGain(); sela = ctx.createGain(); saring = ctx.createBiquadFilter(); saring.type = 'lowpass'; saring.frequency.value = 2600;
    saring.connect(sela).connect(warga).connect(utama); lapangan.connect(utama); utama.connect(batas).connect(ctx.destination); if (import.meta.env?.DEV) { analis = ctx.createAnalyser(); batas.connect(analis); }
    pasang();
    berkas.then(([data, daftar]) => ctx.decodeAudioData(data).then((b) => { buf = b; letak = daftar; gumam = ulang('gumam', saring); yel = ulang('yel', saring); angin = ulang('angin', lapangan); dangdut = ulang('dangdut', lapangan); for (const f of antre) f(); antre = []; })).catch(() => {});
  }
  for (const jenis of ['pointerdown', 'keydown']) addEventListener(jenis, buka, { capture: true });
  const pilihSuara = () => { const v = globalThis.speechSynthesis?.getVoices().filter((s) => /^id([-_]|$)/i.test(s.lang)) ?? []; suaraId = v.find((s) => s.localService) || v[0] || null; }; pilihSuara(); globalThis.speechSynthesis?.addEventListener?.('voiceschanged', pilihSuara);
  document.addEventListener('visibilitychange', () => jeda(document.hidden || !!document.querySelector('#menu[open]')));

  const ke = (param, v, lama = 0.05) => param.setTargetAtTime(v, ctx.currentTime, lama);
  function pasang() { if (!ctx) return; ke(utama.gain, isi.senyap ? 0 : 0.9); ke(warga.gain, isi.warga); ke(lapangan.gain, isi.lapangan); }
  function ulang(nama, tujuan) { const [a, d] = letak[nama], s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf; s.loop = true; s.loopStart = a; s.loopEnd = a + d; g.gain.value = 0; s.connect(g).connect(tujuan); s.start(0, a + random() * d); return g; }
  function main(nama, keras = 1, pan = 0, { laju = 1, tunda = 0, tujuan = lapangan } = {}) {
    if (!buf || !letak[nama] || keras < 0.015 || diam) return;
    const [a, d] = letak[nama], s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = buf; s.playbackRate.value = laju; g.gain.value = keras; p.pan.value = clamp(pan, -0.9, 0.9);
    s.connect(g).connect(p).connect(tujuan ?? lapangan); s.start(ctx.currentTime + tunda, a, d);
  }
  const acak = (sebar = 0.08) => 1 + (random() * 2 - 1) * sebar;
  function jeda(on) { diam = on; if (!ctx) return; if (on) { ctx.suspend(); speechSynthesis?.cancel(); } else ctx.resume(); }

  // Telinga berada di kamera. Kamera siaran mendengar lapangan lewat mikrofon tepi, jadi jarak hampir tidak meredam; kamera di belakang atau di mata pemain mendengar menurut jarak.
  const telinga = { x: 0, z: 0, kx: 1, kz: 0, dekat: false };
  const arah = (x, z) => { const dx = x - telinga.x, dz = z - telinga.z, d = hypot(dx, dz); return telinga.dekat ? [1.25 / (1 + d / 11), (dx * telinga.kx + dz * telinga.kz) / (d + 4) * 0.9] : [clamp(1.05 - d / 95, 0.3, 1), dx / 48]; };
  const di = (nama, keras, p, opsi) => { const [g, pan] = arah(p.x, p.z); main(nama, keras * g, pan, opsi); };
  const orang = (nama, keras, pan = 0, opsi) => main(nama, keras, pan, { tujuan: saring, laju: acak(0.05), ...opsi });

  const HAJAR = { ringan: 'pukul1', berat: 'pukul2', jatuh: 'pukul3', injak: 'pukul2' };
  const JURUS = { api: 'api', laser: 'laser', topan: 'angin', seribu: 'desir', atom: 'tenaga', tapi: 'api', hapi: 'api', dewa: 'ledak', listrik: 'listrik' };
  let lalu = null, detikDewa = 0, gairah = 0, untukYel = 14, peringatan = 0, tiup = 0;
  function react(e) {
    if (!buf) return; const { type, by, on, kuat, jenis, x = 0, z = 0 } = e, at = on || by || { x, z }, kita = by?.team === 0;
    if (type === 'whistle') main('peluit', 0.5, 0, { laju: acak(0.02) });
    if (type === 'foul' || type === 'offside') { main('peluitPanjang', 0.55); orang(kita ? 'keluh' : 'sorak', 0.5); }
    if (type === 'kartu') { main('peluit', 0.6); main('peluit', 0.6, 0, { tunda: 0.22 }); orang(e.merah || kita ? 'keluh' : 'sorak', 0.8, 0, { tunda: 0.7 }); gairah = 1; }
    if (type === 'amuk') { const lucu = jenis !== 'pemain' && jenis !== 'wasit'; orang(lucu ? 'sorak' : 'gol', 0.9); orang('kaget', 1, 0.3, { tunda: 0.3 }); if (jenis === 'ayam') { main('kokok', 0.9); main('petok', 0.8, 0.2, { tunda: 1.3 }); } else if (jenis === 'kambing') main('embik', 1); else if (!lucu) di('hiya', 0.8, at, { tunda: 0.5, laju: 0.9 }); gairah = 1; }
    if (type === 'seruduk') { di('pukul3', 1, at); di('jatuh', 0.9, at, { tunda: 0.15 }); di('embik', 0.9, by, { tunda: 0.4, laju: acak(0.06) }); orang('kaget', 0.9); }
    if (type === 'sandal') { di('tampar', 1, at, { laju: acak(0.1) }); orang('kaget', 0.4); }
    if (type === 'bubar') { main('peluitPanjang', 0.6); orang(['roboh', 'diseruduk', 'lepas', 'sepi'].includes(e.hasil) ? 'keluh' : 'tepuk', 0.9, 0, { tunda: 0.4 }); }
    if (type === 'selip') { di('jatuh', 0.8, by, { tunda: 0.3 }); orang('kaget', 0.6); }
    if (type === 'silang') { gairah = max(gairah, 0.8); orang('kaget', 0.45, sign(at.x) * 0.3, { tunda: 0.3 }); }
    if (type === 'sundul') di('pukul1', jenis === 'lirik' ? 0.35 : 0.6, by, { laju: 1.45 + acak(0.1) - 1 });
    if (type === 'half' || type === 'full') { main('peluit', 0.5); main('peluit', 0.5, 0, { tunda: 0.42 }); if (type === 'full') main('peluitPanjang', 0.6, 0, { tunda: 0.84 }); orang('tepuk', 0.9, 0, { tunda: 0.7 }); }
    if (type === 'goal') { const g = 1.15; orang('gol', kita ? g : 0.55, 0, { tunda: 0.08 }); di('jaring', 1, e.by || at); if (kita) { orang('terompet', 0.5, -0.4, { tunda: 1.2 }); orang('tepuk', 0.8, 0.3, { tunda: 2.4 }); gairah = 1; untukYel = 3.5; } else { orang('keluh', 0.95, 0, { tunda: 0.12 }); gairah = 0.3; } main('peluitPanjang', 0.35, 0, { tunda: 0.9 }); }
    if (type === 'shot') { gairah = max(gairah, 0.7); orang('kaget', 0.5, sign(at.x) * 0.3); }
    if (type === 'save') { orang(kita ? 'sorak' : 'keluh', 0.85); orang('tepuk', 0.5, 0, { tunda: 0.5 }); }
    if (type === 'tackle') di('gesek', 0.7, by, { laju: acak() });
    if (type === 'trip') { di('pukul1', 0.7, at); di('jatuh', 0.8, at, { tunda: 0.3 }); di(satu(['aduh1', 'aduh2', 'aduh3']), 0.6, at, { tunda: 0.05, laju: acak() }); orang('kaget', 0.6); }
    if (type === 'hit' || type === 'stomp') { if (KAKI.includes(e.jurus)) di(satu(['sepak1', 'sepak2']), kuat === 'ringan' ? 0.7 : 1, at, { laju: acak(0.1) }); else if (e.jurus === 'balik') di('tampar', 1, at, { laju: acak(0.08) }); if (!KAKI.includes(e.jurus) || kuat === 'jatuh') di(HAJAR[kuat] || 'pukul2', 1, at, { laju: acak(0.1) }); di(satu(['aduh1', 'aduh2', 'aduh3']), kuat === 'ringan' ? 0.35 : 0.65, at, { tunda: 0.04, laju: acak(0.12) }); if (kuat === 'jatuh') di('jatuh', 0.9, at, { tunda: 0.4 }); if (kuat !== 'ringan') { orang('kaget', 0.6); gairah = max(gairah, 0.6); } }
    if (type === 'fly') { di('hiya', 0.7, by, { laju: acak() }); if (LARI.includes(e.jurus)) { di('desir', 1, by, { laju: 0.7 }); di('desir', 0.8, by, { laju: 1.1, tunda: 0.16 }); } }
    if (type === 'tangkis') { di('pukul1', e.tepat ? 0.9 : 0.6, at, { laju: e.tepat ? 1.35 : acak() }); if (e.tepat) { di('tampar', 0.7, at, { laju: 1.3 }); orang('kaget', 0.6); } }
    if (type === 'pingsan') { di('aduh3', 0.8, at, { laju: 0.8 }); orang('kaget', 0.8, 0, { tunda: 0.15 }); }
    if (type === 'ko') { di('pukul3', 1.1, at, { laju: 0.8 }); main('peluitPanjang', 0.5, 0, { tunda: 0.7 }); orang('sorak', 1, 0, { tunda: 0.3 }); gairah = 1; }
    if (type === 'punch' || type === 'dodge' || type === 'gocek') di('desir', type === 'punch' ? 0.35 : 0.5, by, { laju: acak(0.12) });
    if (type === 'gocek' && jenis === 'pelangi') { di('pelangi', 0.8, by, { laju: acak(0.04) }); orang('kaget', 0.7, 0, { tunda: 0.55 }); }
    if (type === 'gocek' && on) orang('kaget', 0.7);
    if (type === 'jitu') { main(e.sempurna ? 'jitu' : 'luput', 0.9); if (e.sempurna) orang('sorak', 0.6, 0, { tunda: 0.1 }); }
    if (type === 'banting') { di('jatuh', 1.1, at); di('pukul3', 0.8, at); di('aduh2', 0.8, at, { tunda: 0.06 }); orang('sorak', 0.8); }
    if (type === 'block' || type === 'rebut' || type === 'adubahu') di(type === 'rebut' ? 'oper1' : 'pukul1', 0.6, at, { laju: acak() });
    if (type === 'lepas') orang('keluh', 0.35);
    if (type === 'pantul') di('bambu', clamp(e.v / 24, 0.15, 0.8), e, { laju: acak(0.08) }); if (type === 'ekstra' || type === 'sergap') di('desir', type === 'ekstra' ? 0.9 : 0.55, by, { laju: 0.85 }); if (type === 'angkat') di('sentuh1', 0.7, by); if (type === 'panggil') di('hiya', 0.35, by, { laju: 0.9 });
    if (type === 'minta') di('hiya', 0.4, by, { laju: 0.82 });
    if (type === 'pamungkas') { di('tenaga', 0.95, by); gairah = 1; orang('kaget', 0.8, 0, { tunda: 0.4 }); }
    if (type === 'duel') { di('beradu', 1.3, at); di('ledak', 0.5, at, { laju: 1.4 }); if (jenis === 'listrik') di('listrik', 0.8, at); if (e.kiper === 'seributinju' || e.kiper === 'tinjuapi') for (let i = 0, n = e.kiper === 'seributinju' ? 26 : 13; i < n; i++) di(satu(['pukul1', 'pukul2', 'sepak1']), 0.5, at, { tunda: 0.1 + i * 2.2 / n, laju: 1.1 + acak(0.2) - 1 }); orang('kaget', 1); gairah = 1; }
    if (type === 'tembus') { di('ledak', 1, at, { laju: 1.2 }); di('aduh3', 0.8, at); orang('kaget', 1); }
    if (type === 'save' && e.jurus) { di('ledak', 0.8, by, { laju: 1.35 }); di('hiya', 0.9, by); orang('sorak', 1.1, 0, { tunda: 0.15 }); gairah = 1; }
    if (type === 'goal' && e.jurus) { di('ledak', 1, e.by, { laju: 0.9 }); di('bambu', 1, { x: e.by.x > 0 ? 52 : -52, z: 0 }, { tunda: 0.1, laju: 0.7 }); di('jatuh', 1, e.by, { tunda: 1.1, laju: 0.8 }); }
    if (type === 'setrum') { di('listrik', 0.8, at, { laju: acak(0.08) }); di(satu(['aduh1', 'aduh3']), 0.5, at, { laju: 1.25 }); }
    if (type === 'ledak') { di('ledak', 1.5, at); orang('sorak', 0.9, 0, { tunda: 0.6 }); }
    if (type === 'badai') { di('desir', 1, at, { laju: 0.6 }); gairah = 1; }
  }

  // Dipanggil tiap bingkai: gumam penonton mengikuti tegangnya permainan, yel-yel datang dan pergi, dan bunyi bola dibaca dari gerakannya.
  function update(dt, game, kamera) {
    if (!buf) return;
    Object.assign(telinga, kamera); const b = game.ball, owner = game.owner ? game.players.indexOf(game.owner) : -1, kini = { x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, owner, kiper: !!game.owner?.keeper };
    if (lalu && !game.restart) { const [nama, keras] = bunyiBola(lalu, kini) || []; if (nama) di({ tembak: satu(['tembak1', 'tembak2']), oper: satu(['oper1', 'oper2']), sentuh: satu(['sentuh1', 'sentuh2']) }[nama] || nama, keras, b, { laju: acak(0.07) }); if (nama === 'bambu') { orang('kaget', 0.9); gairah = 1; } }
    else if (lalu && lalu.owner >= 0 && owner < 0) di('oper1', 0.6, b);
    lalu = kini;
    const P = game.pamungkas; if (P?.lepas && !tiup && JURUS[P.jenis]) di(JURUS[P.jenis], P.jenis === 'api' || P.jenis === 'laser' ? 1.2 : 0.8, b); tiup = P?.lepas ? 1 : 0;
    if (P?.jenis === 'dewa' && !P.lepas) { if (P.t > 1.04 && detikDewa <= 1.04) { di('ledak', 0.8, b, { laju: 1.25 }); di('desir', 1, b, { laju: 0.45 }); } if (P.t > 2.7 && detikDewa <= 2.7) di('tenaga', 0.9, b, { laju: 0.7 }); detikDewa = P.t; } else detikDewa = 0;
    const t = game.pause ? 0.1 : tegang(b, game.owner); gairah = max(gairah * exp(-dt / 5), t); peringatan -= dt; if (t > 0.72 && peringatan < 0 && game.owner) { peringatan = 9; orang('kaget', 0.4, sign(b.x) * 0.35); }
    ke(gumam.gain, 0.34 + 0.55 * gairah, 0.35); ke(saring.frequency, 1700 + 5200 * gairah, 0.4);
    untukYel -= dt; if (untukYel < -19) untukYel = 26 + random() * 30; volumeYel = untukYel < 0 && !game.pause ? 0.42 : 0; ke(yel.gain, volumeYel, 1.3);
    const pusaran = !!game.badai || (P?.lepas && P.jenis === 'topan'); ke(angin.gain, pusaran ? 0.9 : 0, pusaran ? 0.15 : 0.6);
    const R = game.ricuh, h = R?.sisi && !R.bubar ? R.hewan?.[0] : null; ke(dangdut.gain, h?.jenis === 'salon' ? 0.8 : 0, h ? 0.1 : 0.5); if (h?.jenis === 'ayam' && (petok -= dt) < 0) { petok = h.v > 4 ? 0.8 : 1.8; di('petok', 0.8, h, { laju: acak(0.12) }); }
    berbicara -= dt; ke(sela.gain, berbicara > 0 ? 0.62 : 1, 0.2); // penonton mengecil selama komentator berbicara
  }
  function langkah(p, laju, bawa) { if (!buf) return; const [g] = arah(p.x, p.z); if (telinga.dekat && g > 0.4) di(satu(['tapak1', 'tapak2', 'tapak3']), clamp(laju / 16, 0.12, 0.5), p, { laju: acak(0.12) }); if (bawa) di(satu(['sentuh1', 'sentuh2']), telinga.dekat ? 0.4 : 0.22, p, { laju: acak(0.1) }); }

  // Komentator: kalimat penting memotong, kalimat biasa menunggu giliran kosong.
  function ucap(teks, penting = 1) {
    const S = globalThis.speechSynthesis; if (!S || !suaraId || isi.senyap || !isi.komentar || diam || !ctx) return; if (S.speaking && penting < 3) return;
    S.cancel(); const u = new SpeechSynthesisUtterance(teks); Object.assign(u, { voice: suaraId, lang: suaraId.lang, volume: isi.komentar, rate: penting >= 4 ? 1.2 : 1.1, pitch: penting >= 4 ? 1.25 : 1.02 });
    berbicara = 1 + teks.length / 15; u.onend = () => { berbicara = 0; }; main('toa', 0.35); S.speak(u);
  }
  function atur(ubah) { if ('bicara' in ubah) { ubah = { ...ubah, komentar: ubah.bicara ? isi.komentar || 0.9 : 0 }; delete ubah.bicara; } Object.assign(isi, ubah); if (isi.senyap || !isi.komentar) globalThis.speechSynthesis?.cancel(); pasang(); try { localStorage.setItem(SIMPAN, JSON.stringify(isi)); } catch { /* tidak apa-apa: berlaku sampai halaman ditutup */ } }
  const ui = (nama, keras) => { const f = () => main(nama, keras); if (buf) f(); else if (antre.length < 2) antre.push(f); };
  return {
    react, update, langkah, ucap, atur, jeda, isi, klik: () => ui('klik', 0.35), pilih: () => ui('pilih', 0.45), get senyap() { return isi.senyap; }, get bicara() { return isi.komentar > 0; },
    // Untuk pengujian: keras suara keluaran saat ini (rms) dan puncaknya.
    ukur() { if (!analis) return null; const a = new Float32Array(analis.fftSize); analis.getFloatTimeDomainData(a); return { keadaan: ctx.state, siap: !!buf, suara: suaraId?.name ?? null, rms: Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length), puncak: a.reduce((s, v) => max(s, abs(v)), 0) }; },
  };
}
