// Tampilan khas mode legenda: bidikan di tengah layar, penanda bola yang tidak pernah hilang, nama kawan, garis panggilan, daftar seruan, bar napas, dan jaring di atas pagar.
import * as THREE from 'three';
import { HALF_X, HALF_Z } from './game.js';
import { titikBidik } from './kamera.js';
import { jaring } from './lukis.js';

const { max, hypot, atan2, abs, PI } = Math, clamp = THREE.MathUtils.clamp;
const buat = (tag, isi = {}, ...anak) => { const e = Object.assign(document.createElement(tag), isi); e.append(...anak); return e; };

export function createHudLegenda(scene, camera, game, players) {
  const bola = buat('div', { id: 'tandaBola' }, buat('i')), bidik = buat('div', { id: 'bidik' }, buat('i'), buat('i'), buat('span')), napas = buat('div', { id: 'napas' }, buat('b', {}, buat('i')), buat('b', {}, buat('i'))), seruan = buat('ol', { id: 'seruan' });
  napas.setAttribute('role', 'img'); const label = game.players.map((p) => buat('span', { className: p.team ? 'tanda lawan' : 'tanda' })), wadah = buat('div', { id: 'legendaHud' }, ...label, bola, bidik, napas, seruan); wadah.ariaHidden = 'true'; document.querySelector('#hud').prepend(wadah);
  // Jaring futsal di atas pagar bambu: dipasang hanya kalau pagar pemantul dinyalakan.
  const kain = jaring(); kain.repeat.set(2.2, 2.2); const X = HALF_X + 4, Z = HALF_Z + 3.4, T = 5.2, pagar = new THREE.Group(), bahan = new THREE.MeshBasicMaterial({ color: 0xf4ead0, alphaMap: kain, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide });
  for (const [x, z, w, r] of [[0, -Z, 2 * X, 0], [0, Z, 2 * X, 0], [-X, 0, 2 * Z, PI / 2], [X, 0, 2 * Z, PI / 2]]) { const g = new THREE.PlaneGeometry(w, T), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * T); const m = new THREE.Mesh(g, bahan); m.position.set(x, 0.9 + T / 2, z); m.rotation.y = r; pagar.add(m); }
  // Garis di tanah dari yang memanggil ke pembawa bola.
  const garis = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.13).rotateX(-PI / 2).translate(0.5, 0, 0), new THREE.MeshBasicMaterial({ color: 0x8fdcff, transparent: true, opacity: 0.8, depthWrite: false })); garis.visible = false; garis.renderOrder = 3;
  scene.add(pagar, garis);
  const v = new THREE.Vector3(), proyeksi = (x, y, z) => { v.set(x, y, z).applyMatrix4(camera.matrixWorldInverse); const depan = -v.z; v.applyMatrix4(camera.projectionMatrix); return depan; };
  let isiBidik = '', sakelar = null, ajakan = 480; // bingkai ajakan memakai mouse masih ditampilkan
  return {
    seru(nama, kata, kita = true) { const li = buat('li', { className: kita ? '' : 'saya' }, buat('b', { textContent: nama }), ` ${kata}`); seruan.prepend(li); while (seruan.children.length > 3) seruan.lastChild.remove(); setTimeout(() => li.remove(), 3200); },
    // pegang: kamera sedang diputar pemain; kunci: mouse terkunci; mouse: perangkat ini bisa memakai mouse.
    update({ tampak, pegang, kunci, mouse, eye, look }) {
      pagar.visible = game.pagar; if (sakelar !== tampak) { sakelar = tampak; wadah.hidden = !tampak; } if (!tampak) { garis.visible = false; return; }
      const W = innerWidth, H = innerHeight, me = game.players[game.me], b = game.ball;
      // Nama kawan, dan nomor lawan yang dekat.
      game.players.forEach((p, i) => { const e = label[i], jauh = hypot(p.x - me.x, p.z - me.z), d = i === game.me || (game.adu && !p.team) || (p.team && jauh > 26) || jauh > 70 ? -1 : proyeksi(p.x, 2.12 + (jauh > 25 ? 0.4 : 0), p.z), on = d > 1 && abs(v.x) < 1 && abs(v.y) < 1;
        if (e.hidden === on) e.hidden = !on; if (!on) return; const t = p.team ? String(p.num) : players[i].nama; if (e.textContent !== t) e.textContent = t;
        e.style.transform = `translate(${((v.x + 1) * W / 2).toFixed(1)}px, ${((1 - v.y) * H / 2).toFixed(1)}px) translate(-50%, -100%)`; e.style.opacity = clamp(1.25 - jauh / 70, 0.45, 1).toFixed(2); });
      // Bola: cincin kalau terlihat, panah di tepi layar kalau tidak.
      const jauhBola = hypot(b.x - me.x, b.z - me.z), d = proyeksi(b.x, b.y, b.z), dalam = d > 0 && abs(v.x) < 0.94 && abs(v.y) < 0.9, hilang = game.owner === me || jauhBola < 1.6; bola.hidden = hilang;
      if (!hilang) { let x = v.x, y = v.y; if (!dalam) { if (d < 0) { x = -x; y = -y; } const k = max(abs(x) / 0.9, abs(y) / 0.72) || 1; x /= k; y /= k; } bola.className = dalam ? '' : 'tepi'; bola.style.transform = `translate(${((x + 1) * W / 2).toFixed(1)}px, ${((1 - y) * H / 2).toFixed(1)}px) rotate(${dalam ? 0 : atan2(-y * H, x * W).toFixed(3)}rad)`; bola.style.setProperty('--b', `${clamp(170 / max(d, 1), 13, 40).toFixed(1)}px`); }
      const T = titikBidik(eye, look), rupa = `${pegang ? 'on' : ''}${T?.masuk && game.owner === me ? ' pas' : ''}${mouse && !kunci && ajakan-- > 0 ? ' ajak' : ''}`; if (kunci) ajakan = 0; if (rupa !== isiBidik) { isiBidik = rupa; bidik.className = rupa; bidik.lastChild.textContent = rupa.includes('ajak') ? 'Klik lapangan untuk membidik dengan mouse' : ''; }
      napas.style.setProperty('--n', me.energy.toFixed(3)); napas.style.setProperty('--e', game.simpan.toFixed(3)); napas.className = `${me.tired ? 'habis' : ''}${game.simpan >= 1 ? ' isi' : ''}${me.ekstra > 0 ? ' ledak' : ''}`;
      const dari = game.minta > 0 && game.owner && game.owner !== me && !game.owner.team ? me : game.panggil?.by, ke = dari === me ? game.owner : me; garis.visible = !!dari && !!ke;
      if (dari) { const dx = ke.x - dari.x, dz = ke.z - dari.z; garis.position.set(dari.x, 0.05, dari.z); garis.rotation.y = atan2(-dz, dx); garis.scale.x = hypot(dx, dz) || 0.1; }
    },
  };
}

// Mouse: klik pertama mengunci penunjuk, lalu gerakannya memutar kamera, kiri menendang, kanan mengoper, tengah umpan terobosan. Sentuhan: geser bagian lapangan yang kosong.
export function pasangBidik(kanvas, keyboard, st, aktif, saatLepas) {
  const TOMBOL = ['Space', 'KeyE', 'KeyC'], terkunci = () => longgar || document.pointerLockElement === kanvas; let longgar = false, sengaja = false, jari = null, ada = 0;
  const kini = () => performance.now(), lepasTombol = () => { for (const k of TOMBOL) keyboard.up(k, k, kini()); };
  kanvas.addEventListener('mousedown', (e) => { if (!aktif()) return; e.preventDefault(); if (terkunci()) keyboard.down(TOMBOL[e.button], TOMBOL[e.button], false, kini()); else if (e.button === 0) { try { const j = kanvas.requestPointerLock(); j?.catch?.(tanpaKunci); } catch { tanpaKunci(); } } });
  function tanpaKunci() { if (!document.pointerLockElement) { longgar = true; st.pegang = Infinity; } } // peramban menolak mengunci mouse: gerakannya tetap memutar kamera, hanya berhenti di tepi layar
  function lepasLonggar() { if (longgar) { longgar = false; st.pegang = 0; lepasTombol(); } }
  addEventListener('blur', lepasLonggar);
  addEventListener('mouseup', (e) => { if (terkunci() && TOMBOL[e.button]) keyboard.up(TOMBOL[e.button], TOMBOL[e.button], kini()); });
  kanvas.addEventListener('contextmenu', (e) => { if (aktif()) e.preventDefault(); });
  addEventListener('mousemove', (e) => { if (!terkunci()) return; st.dyaw = (st.dyaw || 0) + clamp(e.movementX, -220, 220) * 0.0023; st.dpitch = (st.dpitch || 0) - clamp(e.movementY, -160, 160) * 0.0019; });
  document.addEventListener('pointerlockchange', () => { st.pegang = terkunci() ? Infinity : 0; if (!terkunci()) { lepasTombol(); if (!sengaja) saatLepas(); sengaja = false; } });
  kanvas.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch') return; ada++; jari = ada === 1 && aktif() ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null; });
  addEventListener('pointermove', (e) => { if (jari?.id !== e.pointerId) return; st.dyaw = (st.dyaw || 0) + (e.clientX - jari.x) * 0.0058; st.dpitch = (st.dpitch || 0) - (e.clientY - jari.y) * 0.0042; jari.x = e.clientX; jari.y = e.clientY; st.pegang = 1.8; });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => { if (e.pointerType === 'touch') ada = max(0, ada - 1); if (jari?.id === e.pointerId) jari = null; });
  return { terkunci, lepas() { if (longgar) lepasLonggar(); else if (terkunci()) { sengaja = true; document.exitPointerLock(); } } };
}
