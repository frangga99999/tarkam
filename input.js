// Papan ketik -> masukan permainan. Tanpa DOM supaya bisa diuji di Node; main.js yang memasang pendengarnya.
// Lari cepat: Command di Mac, Ctrl di Windows/Linux (Ctrl+panah di Mac memindahkan layar), Shift di keduanya.
const ARAH = { ArrowUp: 'n', KeyW: 'n', ArrowDown: 's', KeyS: 's', ArrowLeft: 'w', KeyA: 'w', ArrowRight: 'e', KeyD: 'e' };
const LAWAN = { n: 's', s: 'n', w: 'e', e: 'w' };
// Tombol bertenaga: makin lama ditahan makin kuat, dimainkan saat dilepas. Ketukan singkat = tenaga otomatis.
const TENAGA = { Space: 'kick', KeyV: 'kick', KeyF: 'curl', KeyG: 'drive', KeyC: 'pass', KeyL: 'pass', KeyB: 'lob', KeyI: 'lob', KeyE: 'through', KeyU: 'through' };
const AKSI = { KeyJ: 'tackle', KeyZ: 'tackle', KeyK: 'punch', KeyX: 'punch', KeyR: 'fly', KeyO: 'fly', KeyY: 'slam', KeyP: 'slam', KeyQ: 'gocek', Digit2: 'gocek', Digit1: 'pelangi', Digit3: 'jurus2', KeyH: 'jurus2', Digit4: 'tangkis', Digit5: 'angkat' }; // Enter: jurus milik kampung Anda. Digit2: Command+Q dan Command+T milik browser, jadi gerak tipu sambil lari cepat butuh tombol lain
export const KETUK = 140, PENUH = 900; // milidetik: batas ketukan, dan lama menahan sampai tenaga penuh
const DUA = 340; // milidetik antara dua tekanan lari cepat
const LEWAT = 450; // ditahan selama ini sesudah penuh: dimainkan sendiri

export function createInput(mac) {
  const held = new Map(), SPRINT = mac ? 'Meta' : 'Control'; // held: tombol -> { down, seen, repeat, old }
  let tuas = null, press = {}, sprint = false, shift = false, trusted = !mac, repeats = false, last = null, charge = null, delay = 420, cepatDulu = -9e9; // delay: jeda sampai ulangan otomatis pertama, dipelajari dari tombol yang ditahan

  const dua = (now) => { if (now - cepatDulu < DUA) { press.ekstra = true; cepatDulu = -9e9; } else cepatDulu = now; }; // lari cepat ditekan dua kali = tenaga ekstra

  function fire(until, tap = false) { const t = until - charge.down; press[charge.type] = tap || t < KETUK ? true : Math.min(1, t / PENUH); charge = null; }

  // macOS sering tidak mengabarkan tombol yang dilepas selama Command ditekan. Tombol terakhir dianggap lepas
  // kalau ulangan otomatisnya berhenti; tombol yang lebih lama mengalah pada arah baru. Begitu browser terbukti
  // mengabarkan pelepasan, tebakan ini dimatikan.
  function guess(now) {
    if (charge && now - charge.down > PENUH + LEWAT) fire(now);
    if (trusted) return;
    if (charge?.unsure) { if (charge.repeat) { if (now - charge.seen > 220) fire(charge.seen + 45); } else if (now - charge.down > delay + 80) fire(now, true); }
    if (!sprint) return;
    for (const [code, k] of held) {
      if (code === last) {
        if (k.repeat ? now - k.seen > 220 : !k.old && repeats && now - k.down > 900) held.delete(code);
      } else if (held.has(last) && !held.get(last).old && now - held.get(last).down > 350) held.delete(code);
    }
  }
  // Hanya tombol yang terakhir ditekan yang diulang macOS: sesudah tombol lain masuk, berhentinya ulangan arah bukan tanda dilepas.
  const quiet = () => { for (const k of held.values()) Object.assign(k, { old: true, repeat: false }); };

  return {
    // Mengembalikan true kalau tombol ini milik permainan dan pintasan browsernya harus dicegah.
    down(code, key, repeat, now, pasti = false) { // pasti: dari mouse, pelepasannya selalu dikabarkan
      if (key === 'Shift') { if (!repeat && !shift) dua(now); shift = true; return false; }
      if (key === SPRINT) { if (!sprint) { quiet(); dua(now); } sprint = true; if (charge && !trusted && !charge.pasti) Object.assign(charge, { unsure: true, repeat: false }); return false; }
      if (code === 'KeyR' && sprint && !held.size) return false; // Command/Ctrl+R saat tidak berlari tetap memuat ulang halaman
      if (code === 'Enter' || code === 'NumpadEnter') { if (!repeat) { press.jurus = true; quiet(); } return true; }
      if (code === 'KeyQ' && sprint && !held.size) return false; // Command+Q sambil diam tetap menutup browser
      if (code === 'Digit4') { press.tangkis = true; if (!repeat) quiet(); return true; } // ulangan otomatisnya memperpanjang tangkisan selama ditahan
      if (AKSI[code]) { if (!repeat) { press[AKSI[code]] = true; quiet(); } return true; }
      if (TENAGA[code]) {
        if (repeat) { if (charge?.code === code) { if (!charge.repeat) delay = Math.min(900, now - charge.down); Object.assign(charge, { seen: now, repeat: true }); } return true; }
        quiet();
        if (code === 'Space' || code === 'KeyV' || code === 'KeyF' || code === 'KeyG') press.lagi = true; // ditekan lagi saat kaki mengayun = tembakan rendah
        charge = { code, type: TENAGA[code], down: now, seen: now, repeat: false, pasti, unsure: sprint && !trusted && !pasti };
        if (charge.type === 'pass') press.ganti = true; // tanpa bola, tombol oper langsung memindahkan kendali
        return true;
      }
      if (!ARAH[code]) return false;
      const k = held.get(code);
      if (repeat) repeats = true;
      if (k && repeat) { if (!k.repeat && !k.old) delay = Math.min(900, now - k.down); Object.assign(k, { seen: now, repeat: true }); } else {
        for (const c of held.keys()) if (ARAH[c] === LAWAN[ARAH[code]] && !trusted && sprint) held.delete(c);
        held.set(code, { down: now, seen: now, repeat: false, old: false });
        last = code;
        if (charge?.unsure && !trusted) fire(now); // arah baru menghentikan ulangan tombol tenaga, jadi pelepasannya tidak akan terlihat: mainkan sekarang ke arah itu
      }
      return true;
    },
    up(code, key, now) {
      if (key === 'Shift') shift = false;
      else if (key === SPRINT) {
        guess(now);
        if (!trusted && sprint) for (const c of held.keys()) if (c !== last) held.delete(c); // lebih baik berhenti menyerong daripada berlari sendiri
        sprint = false;
      } else if (ARAH[code]) { if (sprint) trusted = true; held.delete(code); } else if (TENAGA[code]) { if (sprint) trusted = true; if (charge?.code === code) fire(now); }
    },
    // Stik sentuh: arah berapa pun derajatnya, mengalahkan tombol panah selama jarinya menempel.
    stik(x, z, cepat, now = performance.now()) { if (cepat && !tuas?.cepat) dua(now); tuas = x || z ? { x, z, cepat } : null; },
    clear() { held.clear(); press = {}; tuas = null; charge = null; sprint = shift = false; },
    get sprinting() { return sprint || shift; },
    // hold: { type, power } selama tombol bertenaga ditahan, untuk indikatornya.
    read(now) {
      guess(now);
      const on = new Set([...held.keys()].map((c) => ARAH[c])), input = { x: on.has('e') - on.has('w'), z: on.has('s') - on.has('n'), sprint: sprint || shift, ...press };
      if (tuas) Object.assign(input, { x: tuas.x, z: tuas.z, sprint: input.sprint || tuas.cepat });
      if (charge) input.hold = { type: charge.type, power: Math.min(1, (now - charge.down) / PENUH) };
      press = {};
      return input;
    },
  };
}

// Kamera dari mata pemain: tombol arah dibaca terhadap arah pandang. Maju dan serong menuntun terus-menerus; ke samping dan mundur memakai arah saat tombolnya ditekan, supaya tidak berputar di tempat.
export function createArah() {
  let kunci = '', dasar = 0;
  return (x, z, pandang, langsung = false) => { // langsung: kamera diputar pemain sendiri, jadi semua arah dibaca terhadap kamera
    if (!x && !z) { kunci = ''; return [0, 0]; }
    const mata = Math.round(Math.atan2(x, -z) / (Math.PI / 4)) & 7; if (kunci !== mata) { kunci = mata; dasar = pandang; } // delapan penjuru: stik sentuh tidak pernah diam di satu derajat
    const a = (z < 0 || langsung ? pandang : dasar) + Math.atan2(x, -z); return [Math.cos(a), Math.sin(a)]; // -z = tombol atas
  };
}
