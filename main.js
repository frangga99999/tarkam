import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createGame, KAKI, JURUS, step, preview, nearestDown, pasangSulit, TUNE, BALL_R, HALF_X, HALF_Z, attackDir } from './game.js';
import { createInput, createArah } from './input.js';
import { KAMPUNG } from './tim.js';
import { dariAlamat, pilihTim } from './pilih.js';
import { gambarLambang, lambang } from './lambang.js';
import { createRadar } from './radar.js';
import { createPitch, createBlades, dustAt, maps } from './pitch.js';
import { createKampung } from './kampung.js';
import { createPenonton } from './penonton.js';
import { createSquad, kostum, TEXTURES } from './players.js';
import { createDust } from './fx.js';
import { createJurusFx } from './jurusfx.js';
import { createMenu } from './menu.js';
import { KAMERA, kameraLegenda } from './kamera.js';
import { PAMUNGKAS } from './pamungkas.js';
import { createCommentator } from './komentar.js';
import { createSuara } from './suara.js';
import { createVersus } from './versus.js';
import { bongkar } from './bongkar.js';
import { jarum } from './pamungkas.js';
import { catat, simpanKarier, targetLaga, teksTarget, tercapai, kemajuan, sebutanPercaya } from './karier.js';

const $ = (s) => document.querySelector(s);
const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };
const clamp = THREE.MathUtils.clamp, damp = THREE.MathUtils.damp, { min, max } = Math;

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.debug.checkShaderErrors = import.meta.env.DEV; // memeriksa galat shader menahan CPU; di versi jadi tidak perlu
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.localClippingEnabled = true;
const TERANG = 1.12;
renderer.toneMappingExposure = TERANG;
document.body.prepend(renderer.domElement);

const suara = createSuara();
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(29, 1, 0.3, 600);

const mac = /Mac|iP(hone|ad)/.test(navigator.platform), keyboard = createInput(mac);
addEventListener('keydown', (e) => { if ($('dialog[open]')) return; if (keyboard.down(e.code, e.key, e.repeat, performance.now())) e.preventDefault(); });
addEventListener('keyup', (e) => keyboard.up(e.code, e.key, performance.now()));
addEventListener('blur', () => keyboard.clear());
// Command+W atau Ctrl+W saat berlari cepat menutup tab dan tidak bisa dicegah; minta browser bertanya dulu.
addEventListener('beforeunload', (e) => { if (keyboard.sprinting) e.preventDefault(); });
$('#sprint').textContent = $('#sprint2').textContent = mac ? '⌘ Command' : 'Ctrl';
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// Kualitas menyesuaikan perangkat: resolusi turun bila fps rendah, naik lagi bila longgar.
const maxRatio = Math.min(devicePixelRatio, 2);
let ratio = Math.min(maxRatio, 1.5), slow = 0, fast = 0, sun = null;
function resize() {
  renderer.setPixelRatio(ratio);
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
}
addEventListener('resize', resize);
function adapt(dt) {
  if (document.hidden || dt > 0.25) return;
  slow = dt > 1 / 45 ? slow + dt : Math.max(0, slow - dt * 2);
  fast = dt < 1 / 55 ? fast + dt : 0;
  if (slow > 1 && ratio > 0.75) { ratio = Math.max(0.75, ratio - 0.25); slow = 0; resize(); if (ratio <= 1) softenSun(); } else if (fast > 12 && ratio < maxRatio) { ratio = Math.min(maxRatio, ratio + 0.25); fast = 0; resize(); }
}

// Perangkat lemah: bayangan matahari dihitung pada resolusi lebih kecil.
function softenSun() {
  if (!sun || sun.shadow.mapSize.x <= 1024) return;
  sun.shadow.mapSize.multiplyScalar(0.5);
  sun.shadow.map?.dispose();
  sun.shadow.map = null;
}

const manager = new THREE.LoadingManager(), tex = new THREE.TextureLoader(manager), dir = `${import.meta.env.BASE_URL}models/`, image = (name) => tex.loadAsync(`${dir}${name}.webp`);
// Kostum baru diunduh setelah kampungnya dipilih; aset lain sudah diunduh selama memilih.
const muatKostum = async (tim) => Object.fromEntries(await Promise.all([...[...new Set(kostum(tim).map((b) => `kit${b.kit}`))].map(async (n) => [n, await image(n)]), (async () => ['lambang', await Promise.all(tim.map(gambarLambang))])()]));
async function load() {
  const gltf = new GLTFLoader(manager);
  manager.onProgress = (_, done, total) => { $('#bar').value = done / total; };
  // Model dikirim terkompres gzip (blender/kemas.py) dan dibuka oleh browser sendiri.
  const model = async (name) => { const r = await fetch(`${dir}${name}.bin`); if (!r.ok) throw new Error(`${name}: ${r.status}`); return gltf.parseAsync(bongkar(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), ''); };
  const unduh = Promise.all([
    model('kampung'), model('player'), fetch(`${dir}strides.json`).then((r) => r.json()),
    ...['rumput_color', 'tanah_color', 'rumput_nh', 'tanah_nh', 'penonton', ...TEXTURES].map(image)]);
  maps(); // peta tanah dihitung sambil menunggu unduhan
  const [kampung, player, strides, rumputC, tanahC, rumputN, tanahN, crowd, ...skins] = await unduh;
  return { kampung, player, strides, color: { rumput: rumputC, tanah: tanahC }, normal: { rumput: rumputN, tanah: tanahN }, crowd, tex: Object.fromEntries(TEXTURES.map((n, i) => [n, skins[i]])) };
}

function start(a, baju, pilihan) {
  Object.assign(a.tex, baju); TUNE.half = pilihan.babak; pasangSulit(pilihan.sulit);
  const aniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 12);
  const game = createGame(0, pilihan), kampung = createKampung(a.kampung, scene, aniso, renderer), warga = createPenonton(a.crowd), blades = createBlades();
  sun = kampung.sun;
  scene.add(kampung.root, warga.root, createPitch(a.color, a.normal, aniso), blades);
  const squad = createSquad(a.player, a.tex, a.strides, [...game.players, game.wasit], aniso, game.tim), players = squad.list, radar = createRadar($('#radar'));
  scene.add(squad.root);
  const ball = a.kampung.scene.getObjectByName('Ball');
  ball.castShadow = ball.receiveShadow = true;
  ball.position.set(0, BALL_R, 0);
  ball.scale.setScalar(BALL_R / 0.3); // model Blender beradius 0,3
  scene.add(ball);
  const marker = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.64, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd23d, transparent: true, opacity: 0.85, depthWrite: false }));
  // Penunjuk pemain yang dikendalikan: lingkaran di kaki dan panah di atas kepala.
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.3, 3).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: 0xffd23d, fog: false }));
  // Sasaran operan: lingkaran di kaki calon penerima, dan titik jatuh bola untuk umpan lambung dan terobosan.
  const sasaran = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.74, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false })), jatuh = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.3, 24).rotateX(-Math.PI / 2), sasaran.material);
  sasaran.visible = jatuh.visible = false;
  scene.add(marker, arrow, sasaran, jatuh);

  // Pantulan diambil dari langit dan kampung itu sendiri.
  resize();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(scene, 0.03, 0.3, 120, { size: 128, position: new THREE.Vector3(0, 3, 0) }).texture;
  scene.environmentIntensity = 0.5;

  // Satu lampu untuk dua keperluan: cahaya lembut dari arah kamera saat jarak dekat (tidak meredup menurut jarak), dan cahaya api, laser, atau ledakan jurus.
  const fill = new THREE.PointLight(0xfff1e2, 0), HANGAT = new THREE.Color(0xfff1e2);
  scene.add(fill);

  const axis = new THREE.Vector3(), look = new THREE.Vector3(), eye = new THREE.Vector3(), headAt = new THREE.Vector3(), headNow = new THREE.Vector3();
  const dust = createDust(dustAt), toa = createCommentator($('#toa span'), Math.random, suara.ucap), steps = players.map(() => 0), jurus = createJurusFx(scene, ball);
  scene.add(dust.points);
  const menu = createMenu(game, squad, suara, () => { last = 0; suara.jeda(false); keyboard.clear(); labelKamera(); }, (ubah) => V?.atur(ubah));
  $('#buka').addEventListener('click', () => { $('#buka').blur(); suara.jeda(!V); menu.tampil(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.buka && !e.repeat) { e.preventDefault(); keyboard.clear(); suara.jeda(!V); menu.tampil(); } });
  const labelKamera = () => setText($('#namaKamera'), KAMERA[menu.kamera].nama); labelKamera();
  addEventListener('keydown', (e) => { if (e.code !== 'KeyN' || e.repeat || menu.buka || !game.kunci || e.metaKey || e.ctrlKey) return; menu.gantiKamera(e.shiftKey ? -1 : 1); labelKamera(); umumkan(KAMERA[menu.kamera].nama, 1.1, 1, 'jurus'); });
  addEventListener('keydown', (e) => { if (e.code !== 'KeyM' || e.repeat || menu.buka || e.metaKey || e.ctrlKey) return; suara.atur({ senyap: !suara.senyap }); umumkan(suara.senyap ? 'Suara mati' : 'Suara nyala', 1, 1, 'jurus'); });
  addEventListener('wheel', (e) => { if (!menu.buka) menu.atur(menu.jarak * Math.exp(clamp(e.deltaY, -60, 60) * 0.0022)); }, { passive: true });
  const [kita, sebelah] = game.tim.map((k) => KAMPUNG[k]); ['#kita', '#sebelah'].forEach((id, i) => { const d = [kita, sebelah][i]; setText($(id), d.desa); $(id).style.borderColor = d.warna[0]; $(['#lambangKita', '#lambangSebelah'][i]).innerHTML = lambang(game.tim[i], { polos: true }); });
  setText($('#jurus'), PAMUNGKAS[kita.jurus].nama); setText($('#jurusLawan'), PAMUNGKAS[sebelah.jurus].nama); $('#hud').classList.toggle('legenda', game.kunci);
  toa.say('mulai');
  // ponytail: main lagi = memuat ulang halaman; aset sudah tersimpan di browser jadi hanya sekejap.
  $('#lagi').addEventListener('click', () => location.reload());
  addEventListener('keydown', (e) => { if (e.key === 'Enter' && !$('#lagi').hidden && !menu.buka) location.reload(); });
  const V = pilihan.versus ? createVersus(game, pilihan.versus) : null, tunggu = $('#tunggu');
  let last = 0, frames = 0, time = 0, focus = 0, depth = 0, cine = 0, scored = false, shake = 0, freeze = 0, usai = false; const geser = { x: 0, z: 0 }, DIAM_DI = { x: 0, z: 0 }, arah = createArah(), mata = { on: false, yaw: 0, pitch: 0, x: 0, y: 1.6, z: 0 }, ekor = { on: false, yaw: 0, desak: 0 };
  let ikut = null; // arah pandang kamera yang mengikuti pemain dari belakang atau dari matanya; null = kamera dari sisi lapangan
  const view = { fov: 29 };

  function gameCamera(dt) {
    // Kamera siaran: mengikuti bola menyamping dan sedikit ke dalam, seperti sudut tele di siaran TV. Jaraknya diatur pemain: mendekat memindahkan kamera, menjauh melebarkan lensa.
    const j = menu.jarak, dekat = clamp((1 - j) / 0.6, 0, 1), maju = min(j, 1.12), batas = 40 + 9 * dekat;
    focus = damp(focus, clamp(game.ball.x, -batas, batas), 2.6 + 1.6 * dekat, dt); depth = damp(depth, game.ball.z, 2.2 + 1.6 * dekat, dt);
    look.set(focus, 0.5 + 0.5 * dekat, depth * (0.62 + 0.34 * dekat) - 3 * (1 - dekat));
    eye.set(focus * (0.9 + 0.1 * dekat), 19, HALF_Z + 24 + depth * 0.25).sub(look).multiplyScalar(maju).add(look); eye.y = max(eye.y, 5.5);
    view.fov = clamp(2 * THREE.MathUtils.radToDeg(Math.atan(21 / camera.aspect / 61)), 22, 44) * max(1, j / 1.12) * (1 + 0.12 * dekat);
  }
  // Mode legenda: kamera di mata pemain Anda. Ayunan kepala diredam supaya tidak memusingkan; pandangan mengikuti badan saat membawa bola, dan mengikuti bola saat tidak.
  function mataCamera(dt, you) {
    const b = ball.position, bawa = game.owner === you, hadap = Math.atan2(you.dz, you.dx), kepala = players[game.me].head.getWorldPosition(headAt), jauh = Math.hypot(b.x - you.x, b.z - you.z), putar = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    const yaw = bawa || jauh < 0.8 ? hadap : hadap + clamp(putar(Math.atan2(b.z - you.z, b.x - you.x) - hadap), -1.35, 1.35), pitch = bawa ? -clamp(Math.atan2(mata.y, Math.hypot(b.x - you.x - mata.x, b.z - you.z - mata.z)) - 0.5, 0.42, 0.72) : clamp(Math.atan2(b.y - 1.6, max(jauh, 1.2)) * 0.85, -0.5, 0.32), ikut = calm.matches ? 4 : 11;
    if (!mata.on) Object.assign(mata, { on: true, yaw, pitch, x: kepala.x - you.x, y: kepala.y, z: kepala.z - you.z });
    mata.yaw += clamp(putar(yaw - mata.yaw) * (1 - Math.exp(-(bawa ? 6.5 : 5) * dt)), -4.5 * dt, 4.5 * dt); mata.pitch = damp(mata.pitch, pitch, 5, dt); // berputar paling cepat 260 derajat per detik
    mata.x = damp(mata.x, kepala.x - you.x, ikut, dt); mata.z = damp(mata.z, kepala.z - you.z, ikut, dt); mata.y = damp(mata.y, max(0.3, kepala.y), ikut, dt);
    const cx = Math.cos(mata.yaw), cz = Math.sin(mata.yaw), cp = Math.cos(mata.pitch);
    eye.set(you.x + mata.x + cx * 0.1, mata.y + 0.09, you.z + mata.z + cz * 0.1); look.set(eye.x + cx * cp, eye.y + Math.sin(mata.pitch), eye.z + cz * cp);
    view.fov = damp(view.fov, (bawa ? 80 : 68) + (you.sprint ? 5 : 0), 5, dt);
  }
  // Jurus pamungkas: kamera rendah mengitari pelakunya sampai bolanya lepas. Selalu dari sisi kamera siaran, jadi arah serangan tidak terbalik.
  function jurusCamera() {
    const { by, t, jenis } = game.pamungkas, J = PAMUNGKAS[jenis], isi = t / J.lepas, hadap = Math.atan2(by.dz, by.dx), sisi = Math.sin(hadap + 0.8) >= Math.sin(hadap - 0.8) ? 1 : -1, ang = hadap + sisi * (0.62 + 0.42 * isi), tinggi = max(0, ball.position.y - 1.6), jauh = 5.4 - 0.9 * isi * isi + 0.9 * tinggi;
    look.set(by.x + by.dx * 0.35, 1.15 + 0.42 * tinggi, by.z + by.dz * 0.35);
    eye.set(clamp(look.x + Math.cos(ang) * jauh, 1 - HALF_X, HALF_X - 1), 0.95 + 0.35 * isi, clamp(look.z + Math.sin(ang) * jauh, 0.6 - HALF_Z, HALF_Z + 1.5));
    view.fov = 40;
  }
  // Selebrasi: kamera rendah mengitari pencetak gol, lalu mendekat ke wajahnya.
  function goalCamera(dt) {
    const { by, team } = game.goal, hero = game.players[by], s = attackDir(team), t = cine - 1.0, ang = 0.55 + t * 0.32, near = THREE.MathUtils.smoothstep(t, 0.3, 2.0), dist = 4.6 - 2.7 * near;
    players[by].head.getWorldPosition(headAt);
    if (t < 0.05) headNow.copy(headAt); else headNow.lerp(headAt, 1 - Math.exp(-7 * dt));
    look.set(hero.x, 1.15, hero.z).lerp(headNow, near * 0.85);
    eye.set(look.x + Math.cos(ang) * s * dist, 1.15 + 0.5 * near, look.z + Math.sin(ang) * dist);
    // Mencetak gol dekat garis: kamera pindah ke sisi lapangan, tidak menembus jaring atau pagar.
    if (Math.abs(eye.x) > HALF_X - 1) eye.x = 2 * look.x - eye.x;
    if (Math.abs(eye.z) > HALF_Z - 0.6) eye.z = 2 * look.z - eye.z;
    view.fov = 38 - 8 * near;
  }

  // Tulisan benturan ala komik, muncul di tempat kejadian lalu memudar.
  function pop(text, p) {
    const el = Object.assign(document.createElement('b'), { className: 'buk', textContent: text }), turn = `translate(-50%, -70%) rotate(${Math.random() * 20 - 10}deg)`;
    look.set(p.x, 1.9, p.z).project(camera);
    el.style.left = `${(look.x + 1) * 50}%`; el.style.top = `${(1 - look.y) * 50}%`;
    $('#hud').append(el);
    el.animate([{ transform: `${turn} scale(.3)`, opacity: 1 }, { transform: `${turn} scale(1.15)`, offset: 0.18 }, { transform: turn, opacity: 1, offset: 0.6 }, { transform: `${turn} translateY(-24px)`, opacity: 0 }], 750).onfinish = () => el.remove();
  }

  // Bar tenaga di atas pemain Anda, tanpa tulisan. Zona merah: tembakan melambung di atas mistar; drive tetap mendatar jadi tidak punya zona merah.
  const power = $('#power');
  function showPower(hold, you) {
    const on = !!hold && game.armed && !scored;
    if (on && mata.on) { power.classList.add('on'); power.style.transform = `translate(${innerWidth / 2}px, ${innerHeight * 0.66}px)`; } else {
    power.classList.toggle('on', on);
    if (!on) return;
    look.set(you.x, 2.75, you.z).project(camera);
    power.style.transform = `translate(${((look.x + 1) * innerWidth / 2).toFixed(1)}px, ${((1 - look.y) * innerHeight / 2).toFixed(1)}px)`; }
    power.style.setProperty('--isi', hold.power.toFixed(3)); power.classList.toggle('lewat', hold.type === 'kick' || hold.type === 'curl');
  }

  // Bar timing jurus pamungkas: garisnya mondar-mandir selama ancang-ancang, Enter menghentikannya. Tampil di atas kamera jurus.
  const jitu = $('#jitu'), tugas = $('#tugas'), target = pilihan.karier && targetLaga(pilihan.karier, pilihan.babak, game.tim[1]); tugas.hidden = !target; let sisaJitu = 0;
  function showJitu(dt) {
    const P = game.pamungkas, bar = P?.bar; sisaJitu = bar && !P.lepas ? 0.45 : sisaJitu - dt; jitu.classList.toggle('on', sisaJitu > 0);
    if (!bar) return;
    if (!P.lepas) jitu.style.setProperty('--x', (bar.mutu ? bar.x : jarum(P.t)).toFixed(4));
    jitu.className = `${sisaJitu > 0 ? 'on ' : ''}${bar.mutu}`;
  }

  // Kabar wasit di tengah layar; yang penting (rank) tidak tertimpa yang biasa.
  const kabar = { text: '', gaya: '', left: 0, rank: 0 };
  function umumkan(text, detik, rank = 1, gaya = '') { if (kabar.left <= 0 || rank >= kabar.rank) Object.assign(kabar, { text, gaya, left: detik, rank }); }
  const SERU = { ringan: 'PLAK!', berat: 'BUK!', jatuh: 'JEGER!' }, SEPAK = { ringan: 'DUG!', berat: 'DES!', jatuh: 'DUAK!' };
  function react(e) {
    const { type, by, on, kuat, penalty, jenis, sebab, keluar, menang, x, z } = e, who = by?.team ?? 0;
    jurus.react(e); suara.react(e);
    if (type === 'gocek' && jenis === 'pelangi') toa.say('pelangi', who); else if (type === 'jitu' ? e.sempurna : type !== 'gocek' || on) toa.say(type, who); // gerak tipu dikomentari hanya kalau ada yang terkecoh
    if (type === 'gocek' && on) { pop('KECOH!', on); warga.cheer(who, 0.7, on.x); }
    if (type === 'offside') umumkan('OFFSIDE', 1.6, 2);
    if (type === 'foul') umumkan(penalty ? 'PENALTI!' : 'PELANGGARAN', 1.7, 2);
    if (type === 'pamungkas') umumkan(PAMUNGKAS[jenis].nama, PAMUNGKAS[jenis].lepas, 4, 'jurus');
    if (type === 'jitu') pop(e.sempurna ? 'PAS!' : 'MELESET!', by);
    if (type === 'belum' && by.team === 0) umumkan({ ki: 'KI BELUM PENUH', jauh: 'TERLALU JAUH DARI GAWANG', bola: 'BAWA BOLANYA DULU', tahan: 'TUNGGU LAWAN MEMBAWA BOLA' }[sebab], 1, 1);
    if (type === 'ganti') { const i = game.players.indexOf(by); squad.ganti(i); umumkan(`${squad.nama(who, keluar)} KELUAR, ${players[i].nama} MASUK`, 2.2, 2, 'jurus'); }
    if (type === 'banting') { pop('GEDEBUK!', on); warga.cheer(who, 1, on.x); shake = max(shake, 1.3); freeze = 0.09; dust.puff(on.x, on.z, 1.6); }
    if (type === 'tepis') pop('LEPAS!', by);
    if (type === 'adubahu' && menang) pop('DUG!', on);
    if (type === 'ledak') { pop('DUAAAR!', { x, z }); warga.cheer(who, 1.25); freeze = 0.07; }
    if (type === 'half') umumkan('TURUN MINUM, TUKAR SISI', 5, 4);
    if (type === 'full') { usai = true; if (V) setText($('#lagi'), 'Kembali ke beranda (Enter)'); const [a, b] = game.score; umumkan(a > b ? 'KITA MENANG!' : a < b ? 'KITA KALAH' : 'SERI', Infinity, 5); if (game.kunci) { let tambah = ''; if (pilihan.karier) { const [c, { poin, target: t, kena, akhir }] = catat(pilihan.karier, { lawan: game.tim[1], skor: game.score, nilai: game.nilai, stat: game.statku, babak: pilihan.babak }); tambah = simpanKarier(c) ? ` · +${poin} poin latihan\nTarget ${kena ? 'tercapai' : 'meleset'}: ${teksTarget(t).toLowerCase()} · ${sebutanPercaya(c.percaya)}${akhir ? `\nMusim ${c.musim} selesai di peringkat ${akhir.tempat}${akhir.tempat === 1 ? ', juara Piala Kades!' : ''}` : ''}` : ' · gagal menyimpan karier'; setText($('#lagi'), 'Lanjutkan karier (Enter)'); } setText($('#rapor'), `${players[game.me].nama} · nilai ${game.nilai.toFixed(1).replace('.', ',')}${tambah}`); } $('#rapor').hidden = !game.kunci; $('#lagi').hidden = false; if (a !== b) warga.cheer(a > b ? 0 : 1, 1.25); }
    if (type === 'goal') { kampung.hitNet(game.ball); warga.cheer(who, 1.25); }
    if (type === 'trip' || type === 'hit' || type === 'stomp') {
      pop(type === 'trip' ? 'GUBRAK!' : type === 'stomp' ? 'DUK!' : (KAKI.includes(e.jurus) && SEPAK[kuat]) || SERU[kuat], on);
      warga.cheer(who, kuat === 'ringan' ? 0.4 : 0.8, on.x);
      shake = Math.max(shake, { ringan: 0.35, berat: 0.7, jatuh: 1.1, injak: 0.6 }[kuat] ?? 0.7); freeze = { ringan: 0.03, berat: 0.06, jatuh: 0.1, injak: 0.05 }[kuat] ?? 0.05;
      if (type === 'stomp') dust.puff(on.x, on.z, 0.7);
    }
    if (type === 'block') pop('TAK!', by);
    if (type === 'save') warga.cheer(who, 0.7);
    if (type === 'shot') warga.cheer(who, 0.4);
  }

  // Debu dari telapak kaki, luncuran tekel, dan badan yang jatuh.
  function kickDust(p, i, dt) {
    const { state, feet } = players[i], speed = Math.hypot(p.vx, p.vz);
    if (state.step !== steps[i]) {
      steps[i] = state.step; if (speed > 1.5 && !p.move) suara.langkah(p, speed, game.owner === p);
      if (speed > 4 && !p.move) { feet[state.step % 2 ? 0 : 1].getWorldPosition(headAt); dust.puff(headAt.x, headAt.z, 0.3, p.vx * 0.12, p.vz * 0.12); }
    }
    if ((p.move === 'tackle' || p.move === 'down') && speed > 1.5 && Math.random() < 28 * dt) dust.puff(p.x + p.dx * 0.5, p.z + p.dz * 0.5, 0.75, p.vx * 0.35, p.vz * 0.35);
    if (p.move === 'down' && p.injak === 0 && !p.action.startsWith('dibanting') && p.moveT < 0.42 && p.moveT + dt >= 0.42) dust.puff(p.x, p.z, 1.5);
    if (p.move === 'fly' && p.moveT < JURUS[p.jurus].turun && p.moveT + dt >= JURUS[p.jurus].turun) dust.puff(p.x, p.z, p.jurus === 'dropkick' ? 1.7 : 1.1);
  }

  // now: waktu penyegaran layar dari browser, bukan jam saat kode berjalan, supaya jarak antarbingkai rata.
  function frame(now) {
    const real = last ? (now - last) / 1000 : 0;
    last = now; adapt(real);
    if (!real || (menu.buka && !V)) return; // versus: laga jalan terus selama menu terbuka
    if (V) { const kabar = usai ? '' : V.status(); setText(tunggu, kabar); tunggu.hidden = !kabar; if (V.putus && $('#lagi').hidden) { setText($('#lagi'), 'Kembali ke beranda (Enter)'); $('#lagi').hidden = false; } if (kabar && frames > 2) { if (!V.putus) V.denyut(); return; } if (V.tamu) freeze = 0; }
    freeze -= real; // benturan keras: waktu nyaris berhenti sekejap
    tick(Math.min(real, 1 / 20) * (freeze > 0 ? 0.12 : 1), keyboard.read(performance.now()));
  }

  function tick(dt, input) {
    time += dt;
    if (ikut && (input.x || input.z)) { const [x, z] = arah(input.x, input.z, ikut.yaw); input = { ...input, x, z }; } else arah(0, 0, 0);
    // Langkah kecil supaya bola cepat tidak menembus kiper saat fps rendah.
    const n = Math.ceil(dt * 60 - 0.01) || 1;
    const arahSaja = ({ x, z, sprint }) => ({ x, z, sprint }), B = V && !V.tamu ? V.baca() : undefined;
    if (V?.tamu) V.maju(dt, input); else if (!V || !V.status()) { for (let i = 0; i < n; i++) step(game, i ? arahSaja(input) : input, dt / n, undefined, B && i ? arahSaja(B) : B); V?.kirim(dt); }

    game.events.splice(0).forEach(react);
    toa.update(dt);
    scored = !!game.goal;
    cine = scored ? cine + dt : 0;
    if (Math.abs(game.ball.x) > HALF_X - 20 && !scored) warga.cheer(game.ball.x * attackDir(0) > 0 ? 0 : 1, 0.3);

    const b = game.ball;
    squad.update(game, dt, camera);
    game.players.forEach((p, i) => { if (Math.abs(p.x - focus) < 28) kickDust(p, i, dt); });
    dust.update(time);
    // Menggiring: letak bola mengikuti sentuhan kaki pembawanya (gerak.js). Hanya tampilan; aturan memakai letak rata-ratanya.
    const giring = game.owner ? players[game.players.indexOf(game.owner)].geser : DIAM_DI, cepat = game.owner ? 38 : 14;
    geser.x = damp(geser.x, giring.x, cepat, dt); geser.z = damp(geser.z, giring.z, cepat, dt);
    const bx = b.x + geser.x, bz = b.z + geser.z;
    const dx = bx - ball.position.x, dz = bz - ball.position.z, dist = Math.hypot(dx, dz);
    if (dist > 1e-4) ball.rotateOnWorldAxis(axis.set(dz / dist, 0, -dx / dist), dist / BALL_R);
    ball.position.set(bx, b.y, bz); ball.rotation.x += game.pamungkas ? dt * 14 : 0;
    // Bola di tangan (lemparan ke dalam, kiper): di antara kedua telapak, bukan di titik hitungan aturan.
    // Kiper yang menggulirkan atau melempar membawanya di satu tangan; yang menendang melambung menjatuhkannya dulu ke kaki.
    if (game.owner?.hold) {
      const { hands, feet, state } = players[game.players.indexOf(game.owner)], [l, r] = state.flip ? [hands[1], hands[0]] : hands; l.getWorldPosition(axis); r.getWorldPosition(headAt);
      ball.position.lerpVectors(axis, headAt, 0.5);
      if (state.once === 'gulir' || state.once === 'lempar') ball.position.lerp(headAt, THREE.MathUtils.smoothstep(state.t, 0.04, 0.2));
      if (state.once === 'punt' && state.t > 0.26) { feet[state.flip ? 0 : 1].getWorldPosition(headAt); ball.position.lerp(headAt, min(1, ((state.t - 0.26) / 0.2) ** 2)); }
    }
    kampung.update(dt, time); warga.update(dt, time);

    const ancang = !!game.pamungkas && !game.pamungkas.lepas, close = cine > 1.0 || ancang, you = game.players[game.me], kam = game.kunci && !close ? menu.kamera : '', pov = kam === 'mata', belakang = !pov && !!KAMERA[kam]?.ikut;
    jurus.update(game, dt, time, players);
    shake = max(shake, jurus.takeShake());
    renderer.toneMappingExposure = TERANG * (1 - 0.46 * jurus.gelap) + (calm.matches ? 0 : 0.35 * jurus.kilat);
    if (kam) { focus = clamp(you.x, -40, 40); depth = you.z; } else if (blades.visible && !close) { focus = clamp(b.x, -40, 40); depth = b.z; } // selebrasi atau jurus usai: langsung ke bola, tidak menyapu separuh lapangan
    $('#hud').classList.toggle('sinema', close);
    if (!pov) mata.on = false; if (!kam || pov) ekor.on = false; players[game.me].mata(pov); $('#hud').classList.toggle('mata', pov || belakang);
    if (ancang) jurusCamera(); else if (close) goalCamera(dt); else if (pov) mataCamera(dt, you); else if (kam) view.fov = kameraLegenda(kam, ekor, dt, you, ball.position, game.owner === you, menu.jarak, camera.aspect, eye, look); else gameCamera(dt);
    ikut = pov ? mata : belakang ? ekor : null;
    camera.position.copy(eye); camera.lookAt(look);
    shake = damp(shake, 0, 9, dt);
    const kx = look.x - eye.x, kz = look.z - eye.z, kn = Math.hypot(kx, kz) || 1, lihat = ikut || close; suara.update(dt, game, { x: lihat ? eye.x : look.x, z: lihat ? eye.z : look.z, kx: -kz / kn, kz: kx / kn, dekat: !!lihat });
    if (shake > 0.01 && !close && !calm.matches) camera.position.add(axis.set(Math.sin(time * 71), Math.sin(time * 83 + 1), 0).multiplyScalar(shake * 0.1));
    const near = pov ? 0.09 : 0.3; if (camera.fov !== view.fov || camera.near !== near || camera.userData.aspect !== camera.aspect) { camera.fov = view.fov; camera.near = near; camera.userData.aspect = camera.aspect; camera.updateProjectionMatrix(); }
    const L = jurus.lampu, api = L.kuat > 0.3; fill.decay = api ? 2 : 0; fill.intensity = api ? L.kuat : close ? 0.7 : 0; fill.color.copy(api ? L.warna : HANGAT);
    if (api) fill.position.set(L.x, L.y, L.z); else { fill.position.copy(eye); fill.position.y += 1.2; }
    const busy = you.wait > 0 || you.move !== '';
    marker.position.set(you.x, 0.035, you.z); arrow.position.set(you.x, 2.35 + 0.06 * Math.sin(time * 5), you.z); arrow.rotation.y = time * 2;
    squad.focus(ancang ? game.players.indexOf(game.pamungkas.by) : close ? game.goal.by : pov ? game.me : -1);
    const tuju = !scored && !game.pause && preview(game, input), terbang = !tuju && game.pass?.to.team === 0 && (game.pass.how === 'lob' || game.pass.how === 'terobos') ? game.pass : null;
    sasaran.visible = !!tuju && !close; jatuh.visible = !!(tuju || terbang) && !close;
    if (tuju) sasaran.position.set(tuju.to.x, 0.04, tuju.to.z);
    if (jatuh.visible) jatuh.position.set((tuju || terbang).x, 0.04, (tuju || terbang).z);
    const siaran = !close && !ikut, cx = ikut ? you.x + Math.cos(ikut.yaw) * 14 : look.x, cz = ikut ? you.z + Math.sin(ikut.yaw) * 14 : look.z;
    blades.visible = !siaran; marker.visible = siaran || belakang; arrow.visible = siaran; kampung.hideNear(siaran, !close); warga.hideNear(siaran); kampung.follow(cx, cz);
    if (close) blades.userData.center.set(look.x, look.z); else if (ikut) blades.userData.center.set(you.x + Math.cos(ikut.yaw) * 2.6, you.z + Math.sin(ikut.yaw) * 2.6);

    setText($('#you'), String(game.score[0])); setText($('#foe'), String(game.score[1]));
    if (kabar.left > 0) kabar.left -= dt;
    const gol = scored && cine >= 0.15 && cine <= 1.5, ada = !gol && (!close || ancang) && kabar.left > 0, pesan = $('#message'), rebah = nearestDown(game, you);
    setText(pesan, gol ? (game.goal.team === 0 ? 'GOL!' : 'KEBOBOLAN!') : ada ? kabar.text : ''); pesan.className = ada ? `kecil ${kabar.gaya}` : '';
    // Satu babak mewakili 45 menit; tambahan waktu ditulis 45+1.
    const menit = Math.floor(game.clock / TUNE.half * 45), lewat = menit - 45 * game.half; setText($('#jam'), lewat >= 0 && game.clock > 0 ? `${45 * game.half}${game.pause ? '' : `+${lewat + 1}`}'` : `${menit + 1}'`);
    // Petunjuk tombol mengikuti mesin yang sedang jalan: menyerang atau bertahan.
    const punya = game.owner ? game.owner.team === 0 : game.restart ? game.restart.team === 0 : game.att === 0, ki = game.ki[0], bola = game.owner === you;
    $('#help').className = punya ? 'serang' : 'tahan';
    for (const id of ['#punch', '#slam']) $(id).classList.toggle('off', busy); $('#tackle').classList.toggle('off', busy || bola); $('#fly').classList.toggle('off', busy || bola);
    setText($('#pukul'), rebah ? 'Hajar' : 'Pukul'); setText($('#tendang'), rebah ? 'Injak' : 'Tendang lawan');
    if (target) { const maju = kemajuan(target, game.statku); setText(tugas, `${teksTarget(target)}${maju ? ` (${maju})` : ''}`); tugas.classList.toggle('kena', tercapai(target, { skor: game.score, nilai: game.nilai, stat: game.statku })); }
    setText($('#nama'), `${you.num} ${players[game.me].nama}`); $('#tenaga').value = you.energy; $('#stamina').value = you.stamina; $('#stamina').classList.toggle('parah', you.stamina < 0.4); $('#kondisi').value = 1 - you.sakit; $('#kondisi').classList.toggle('parah', you.sakit > 0.55);
    $('#ki').classList.toggle('penuh', ki >= 1); $('#kikita').value = ki; $('#kilawan').value = game.ki[1];
    if (game.kunci) { setText($('#nilai'), game.nilai.toFixed(1).replace('.', ',')); setText($('#c1'), bola ? 'Oper' : 'Minta bola'); setText($('#c2'), 'Tahan: jaga'); }
    camera.updateMatrixWorld(); showJitu(dt); showPower(input.hold, game.owner?.keeper && game.owner.team === 0 ? game.owner : you);
    if (frames++ % 3 === 0) radar(game, focus, ikut ? ikut.yaw : null); // peta kecil cukup 20-40 kali per detik
    renderer.render(scene, camera);
  }
  renderer.setAnimationLoop(frame);
  if (import.meta.env.DEV) window.dev = { suara, game, menu, jurus, ball, squad, scene, camera, renderer, players, kampung, warga, view, stop: () => renderer.setAnimationLoop(null), tick, composer: { render: () => renderer.render(scene, camera) }, get ratio() { return ratio; } };
  $('#loading').remove();
}

const aset = load(), siap = dariAlamat(), pilihan = siap ? Promise.resolve(siap) : pilihTim($('#pilih'), aset, suara);
Promise.all([aset, pilihan.then((p) => muatKostum(p.tim)), pilihan]).then((a) => start(...a)).catch((e) => {
  console.error(e);
  setText($('#loading p'), 'Aset gagal dimuat. Muat ulang halaman untuk mencoba lagi.');
});
