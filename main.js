import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createGame, KAKI, LARI, JURUS, mulaiSelebrasi, step, preview, nearestDown, pasangSulit, TUNE, BALL_R, GOAL_HALF, HALF_X, HALF_Z, attackDir } from './game.js';
import { createInput, createArah } from './input.js';
import { KAMPUNG } from './tim.js';
import { dariAlamat, dariUlang, pilihTim, titipUlang } from './pilih.js';
import { createPotret } from './potret.js';
import { gambarLambang } from './lambang.js';
import { lambang3d as lambang, lepasPentas } from './lambang3d.js';
import { createSentuh, tombolPenuh } from './sentuh.js';
import { createSilat } from './silatfx.js';
import { createRadar } from './radar.js';
import { createPitch, createBlades, dustAt, maps } from './pitch.js';
import { createKampung } from './kampung.js';
import { ARENA, arenaSah } from './arena.js';
import { createPenonton } from './penonton.js';
import { createSquad, kostum, TEXTURES } from './players.js';
import { createDust } from './fx.js';
import { createJurusFx } from './jurusfx.js';
import { bebasTersimpan, createMenu, pagarTersimpan } from './menu.js';
import { ADU, mulaiAdu, mulaiLatihan } from './adu.js';
import { rekorLatihan, simpanRekor } from './pilih.js';
import { mengamuk } from './ricuh.js';
import { createKejutan } from './kejutanfx.js';
import { bidik, bidikDuel, bidikGempar, bidikRicuh, kejar } from './sinema.js';
import { PUTAR, angin } from './bola.js';
import { createAntariksa } from './antariksa.js';
import { KAMERA, kameraLegenda, titikBidik } from './kamera.js';
import { createHudLegenda, pasangBidik } from './hudlegenda.js';
import { pasangTetikus } from './tetikus.js';
import { KEDUA, KIPER, PAMUNGKAS, diAngkasa, dorongan, jarum, ketinggian } from './pamungkas.js';
import { createCommentator } from './komentar.js';
import { createSuara } from './suara.js';
import { createVersus } from './versus.js';
import { bongkar } from './bongkar.js';
import { createFokus } from './fokus.js';
import { createStudio } from './studio.js';
import { RINGAN, cahayaRingan, createBayangan, hematCahaya, pcfAdaptif, panggangLangit, panggangTanah } from './ringan.js';
import { createLaju, createMutu } from './mutu.js';
import { catat, simpanKarier, targetLaga, teksTarget, tercapai, kemajuan, sebutanPercaya } from './karier.js';

const $ = (s) => document.querySelector(s);
const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };
const clamp = THREE.MathUtils.clamp, damp = THREE.MathUtils.damp, { min, max } = Math;

const renderer = new THREE.WebGLRenderer({ antialias: !RINGAN || ((navigator.hardwareConcurrency ?? 4) >= 6 && (navigator.deviceMemory ?? 4) >= 4), powerPreference: 'high-performance' });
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
$('#sprint').textContent = $('#sprint2').textContent = $('#sprint3').textContent = mac ? '⌘ Command' : 'Ctrl';
const calm = matchMedia('(prefers-reduced-motion: reduce)'), sentuh = createSentuh(keyboard);
tombolPenuh($('#penuh'), $('#penuhPilih'));

// Kualitas menyesuaikan perangkat: resolusi turun bila fps rendah, naik lagi bila longgar.
const maxRatio = Math.min(devicePixelRatio, 2);
let sun = null; const mutu = RINGAN ? createMutu(Math.min(maxRatio, 1.15), 0.6, Math.min(maxRatio, 1.6)) : createMutu(Math.min(maxRatio, 1.5), 0.75, maxRatio), laju60 = createLaju();
function resize() {
  renderer.setPixelRatio(mutu.ratio);
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
}
addEventListener('resize', resize);
function adapt(dt) {
  if (document.hidden || dt > 0.25) return;
  if (mutu.ukur(dt)) { resize(); if (mutu.ratio <= 1) softenSun(); }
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
    ...['rumput_color', 'tanah_color', 'rumput_nh', 'tanah_nh', 'penonton', ...TEXTURES].map(image)]); // mode ringan: TEXTURES tanpa peta normal
  maps(); // peta tanah dihitung sambil menunggu unduhan
  const [kampung, player, strides, rumputC, tanahC, rumputN, tanahN, crowd, ...skins] = await unduh;
  return { kampung, player, strides, color: { rumput: rumputC, tanah: tanahC }, normal: { rumput: rumputN, tanah: tanahN }, crowd, tex: Object.fromEntries(TEXTURES.map((n, i) => [n, skins[i]])) };
}

function start(a, baju, pilihan) {
  if (RINGAN) cahayaRingan(); else { hematCahaya(); pcfAdaptif(); }
  Object.assign(a.tex, baju); TUNE.half = pilihan.babak; pasangSulit(pilihan.sulit);
  const aniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 12), tema = ARENA[arenaSah(pilihan.arena)];
  const LATIHAN = pilihan.jenis === 'latihan', game = createGame(0, { ...pilihan, penalti: !pilihan.karier }), kampung = createKampung(a.kampung, scene, aniso, renderer, tema), warga = createPenonton(a.crowd, tema), blades = createBlades(), lapangan = createPitch(a.color, a.normal, aniso, tema), ruang = createAntariksa(), kejutan = createKejutan(scene); let melayang = false, sorot = false, calmRicuh = false; const film = {}, DIAM_P = {};
  if (pilihan.versus) angin.x = angin.z = 0; else { const a = Math.random() * Math.PI * 2, v = Math.random() * 2.2; angin.x = Math.cos(a) * v; angin.z = Math.sin(a) * v; } // versus: tanpa angin, sama untuk kedua layar
  sun = kampung.sun;
  scene.add(kampung.root, warga.root, lapangan, blades, ruang.group);
  if (RINGAN) { sun.castShadow = false; panggangTanah(renderer, lapangan, [warga.bayangan], sun, a.color.rumput, tema.langit); warga.bayangan.visible = false; scene.add(lapangan); scene.background = panggangLangit(renderer, kampung.langit); }
  const squad = createSquad(a.player, a.tex, a.strides, [...game.players, game.wasit, ...game.warga], aniso, game.tim), players = squad.list, radar = createRadar($('#radar'));
  scene.add(squad.root); const bayangan = RINGAN ? createBayangan(renderer, players, kampung.arah, lapangan) : null;
  const silat = createSilat(scene, [...game.players, game.wasit, ...game.warga]), laju = $('#laju'); let sisaLaju = 0;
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
  if (!RINGAN) scene.environment = new THREE.PMREMGenerator(renderer).fromScene(scene, 0.03, 0.3, 120, { size: 128, position: new THREE.Vector3(0, 3, 0) }).texture;
  scene.environmentIntensity = 0.5;

  // Satu lampu untuk dua keperluan: cahaya lembut dari arah kamera saat jarak dekat (tidak meredup menurut jarak), dan cahaya api, laser, atau ledakan jurus.
  const fill = new THREE.PointLight(0xfff1e2, 0), HANGAT = new THREE.Color(0xfff1e2);
  scene.add(fill);

  const axis = new THREE.Vector3(), look = new THREE.Vector3(), eye = new THREE.Vector3(), headAt = new THREE.Vector3(), headNow = new THREE.Vector3();
  const dust = createDust(dustAt), toa = createCommentator($('#toa span'), Math.random, suara.ucap), steps = players.map(() => 0), jurus = createJurusFx(scene, ball);
  scene.add(dust.points);
  // Mengulang dan keluar = memuat ulang halaman; asetnya sudah tersimpan di browser jadi hanya sekejap.
  const keluar = () => location.replace(location.pathname), ulang = () => { if (titipUlang(pilihan)) location.reload(); else keluar(); }, lagi = () => (pilihan.versus || pilihan.karier ? keluar() : ulang());
  const buka = (n) => { if (menu.buka) return; keyboard.clear(); suara.jeda(!V); menu.tampil(n); };
  const menu = createMenu(game, squad, suara, () => { last = 0; suara.jeda(false); keyboard.clear(); labelKamera(); }, (ubah) => V?.atur(ubah), sentuh, { pilihan, foto: createPotret(renderer, scene, camera, squad), studio: (bantu) => createStudio(renderer, scene, squad, { num: game.kunci ? game.players[game.me].num : 10, ...bantu }), tikus: () => tikus, usai: () => usai, kabar: () => ($('#rapor').hidden ? '' : $('#rapor').textContent), lagi: () => lagi(), lagiTeks: () => $('#lagi').textContent, ulang, keluar, kamera: () => labelKamera() });
  $('#buka').addEventListener('click', () => { $('#buka').blur(); buka(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.buka && !e.repeat) { e.preventDefault(); buka(); } if (e.code === 'KeyT' && !menu.buka && !e.repeat && !e.metaKey && !e.ctrlKey) buka('taktik'); });
  const labelKamera = () => setText($('#namaKamera'), KAMERA[menu.kamera].nama); labelKamera();
  addEventListener('keydown', (e) => { if (e.code !== 'KeyN' || e.repeat || menu.buka || !game.kunci || e.metaKey || e.ctrlKey) return; menu.gantiKamera(e.shiftKey ? -1 : 1); labelKamera(); umumkan(KAMERA[menu.kamera].nama, 1.1, 1, 'jurus'); });
  addEventListener('keydown', (e) => { if (e.code !== 'KeyM' || e.repeat || menu.buka || e.metaKey || e.ctrlKey) return; suara.atur({ senyap: !suara.senyap }); umumkan(suara.senyap ? 'Suara mati' : 'Suara nyala', 1, 1, 'jurus'); });
  // Dua jari di lapangan (bukan di tombol) mengatur jarak kamera, seperti roda mouse.
  const cubit = new Map(); let renggang = 0; renderer.domElement.addEventListener('pointerdown', (e) => { cubit.set(e.pointerId, e); renggang = 0; }); addEventListener('pointermove', (e) => { if (!cubit.has(e.pointerId)) return; cubit.set(e.pointerId, e); if (cubit.size !== 2) return; const [a, b] = [...cubit.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (renggang) menu.atur(menu.jarak * renggang / d); renggang = d; }); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => { cubit.delete(e.pointerId); renggang = 0; });
  addEventListener('wheel', (e) => { if (menu.buka) return; if (e.ctrlKey) e.preventDefault(); menu.atur(menu.jarak * Math.exp(clamp(e.deltaY * (e.ctrlKey ? 6 : 1), -60, 60) * 0.0022)); }, { passive: false }); // mencubit di trackpad datang sebagai roda + Ctrl
  game.bebas = game.kunci && bebasTersimpan(); game.pagar = game.kunci && pagarTersimpan(); // liga antarkampung: seri tetap satu poin. Laga lain yang seri dilanjutkan adu penalti
  if (LATIHAN) { mulaiLatihan(game); $('#hud').classList.add('latihan'); setText($('#lagi'), 'Coba lagi (Enter)'); } else if (pilihan.jenis === 'adu') mulaiAdu(game, Math.random() < 0.5 ? 1 : 0);
  const [kita, sebelah] = game.tim.map((k) => KAMPUNG[k]); ['#kita', '#sebelah'].forEach((id, i) => { const d = [kita, sebelah][i]; setText($(id), d.desa); $(id).dataset.s = d.singkat; $(id).style.setProperty('--tim', d.warna[0]); $(['#lambangKita', '#lambangSebelah'][i]).innerHTML = lambang(game.tim[i]); });
  const namaJurus = { jurus: PAMUNGKAS[kita.jurus].nama, jurus2: PAMUNGKAS[kita.jurus2].nama };
  setText($('#jurus'), PAMUNGKAS[kita.jurus].nama); setText($('#jurus2'), PAMUNGKAS[kita.jurus2].nama); setText($('#jurusLawan'), PAMUNGKAS[sebelah.jurus].nama); $('#hud').classList.toggle('legenda', game.kunci);
  toa.say('mulai');
  if (pilihan.karier) setText($('#lagi'), 'Lanjutkan karier (Enter)');
  $('#lagi').addEventListener('click', lagi);
  addEventListener('keydown', (e) => { if (e.key === 'Enter' && !$('#lagi').hidden && !$('dialog[open]')) lagi(); });
  const V = pilihan.versus ? createVersus(game, pilihan.versus) : null, tunggu = $('#tunggu');
  let last = 0, frames = 0, time = 0, focus = 0, depth = 0, cine = 0, scored = false, shake = 0, freeze = 0, usai = false, akhirT = 0; const geser = { x: 0, z: 0 }, DIAM_DI = { x: 0, y: 0, z: 0, puntir: 0 }, arah = createArah(), mata = { on: false, yaw: 0, pitch: 0, x: 0, y: 1.6, z: 0 }, ekor = { on: false, yaw: 0, desak: 0 };
  const hudL = game.kunci && createHudLegenda(scene, camera, game, players), membidik = () => game.kunci && menu.kamera === 'bebas' && !usai && !menu.buka, tetikus = pasangBidik(renderer.domElement, keyboard, ekor, membidik, () => { if (!usai && !menu.buka) buka(); });
  // Mouse dan trackpad: titik di lapangan di bawah penunjuk, dan cincin kecil yang menandainya.
  const sinar = new THREE.Vector3(), tandaTikus = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.46, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffc61a, transparent: true, opacity: 0.85, depthWrite: false })); tandaTikus.visible = false; tandaTikus.renderOrder = 2; scene.add(tandaTikus);
  const garisTikus = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.07).rotateX(-Math.PI / 2).translate(0.5, 0, 0), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.4, depthWrite: false })); garisTikus.renderOrder = 2; garisTikus.visible = false; scene.add(garisTikus); const WARNA_TIKUS = { '': 0xffc61a, teman: 0x5dff8f, lawan: 0xff3b26, tembak: 0xff8a1a };
  const tikus = pasangTetikus(renderer.domElement, keyboard, game, { mac, aktif: () => !membidik() && !usai && !menu.buka && !sentuh.aktif, tanah(px, py) { const r = renderer.domElement.getBoundingClientRect(); sinar.set((px - r.x) / r.width * 2 - 1, 1 - (py - r.y) / r.height * 2, 0.5).unproject(camera).sub(camera.position); if (sinar.y > -1e-3) return null; const di = (y) => { const k = (y - camera.position.y) / sinar.y; return { x: clamp(camera.position.x + sinar.x * k, -HALF_X - 3, HALF_X + 3), z: clamp(camera.position.z + sinar.z * k, -HALF_Z - 3, HALF_Z + 3) }; }; return { ...di(0), badan: di(1.1) }; } });
  let ikut = null; // arah pandang kamera yang mengikuti pemain dari belakang atau dari matanya; null = kamera dari sisi lapangan
  const view = { fov: 29 }; let rapat = 1;
  // Kartu di tangan kanan wasit: selembar karton yang selalu menghadap kamera.
  const kartu = new THREE.Mesh(new THREE.PlaneGeometry(0.082, 0.115), new THREE.MeshBasicMaterial({ color: 0xffd400, side: THREE.DoubleSide, toneMapped: false })); kartu.visible = false; scene.add(kartu);

  function gameCamera(dt) {
    // Kamera siaran: mengikuti bola menyamping dan sedikit ke dalam, seperti sudut tele di siaran TV. Jaraknya diatur pemain: mendekat memindahkan kamera, menjauh melebarkan lensa.
    const ribut = mengamuk(game); rapat = damp(rapat, ribut ? 0.4 : 1, 2.5, dt); const j = min(menu.jarak, menu.jarak * rapat), dekat = clamp((1 - j) / 0.6, 0, 1), pusat = ribut ? game.ricuh.korban : game.ball, maju = min(j, 1.12), batas = 40 + 9 * dekat;
    focus = damp(focus, clamp(pusat.x, -batas, batas), 2.6 + 1.6 * dekat, dt); depth = damp(depth, pusat.z, 2.2 + 1.6 * dekat, dt);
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
  // Jurus pamungkas: urutan bidikan dari sinema.js, selama ancang-ancang lalu mengikuti bolanya.
  // Selebrasi: kamera rendah mengitari pencetak gol, lalu mendekat ke wajahnya.
  const mulaiCine = () => (game.goal ? max(1.0, mulaiSelebrasi(game.goal)) : 1.0); let gempar = null, setrumT = -9;
  function goalCamera(dt) {
    const { by, team } = game.goal, hero = game.players[by], s = attackDir(team), t = cine - mulaiCine(), ang = 0.55 + t * 0.32, near = THREE.MathUtils.smoothstep(t, 0.3, 2.0), dist = 4.6 - 2.7 * near;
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
  const milikku = (P) => P && (P.by.team === 0 ? P.bar : P.tahan), duelEl = $('#duel');
  function showDuel(D, P) { // bar tarik-menarik: nama kedua jurus, ketepatan masing-masing, dan garis yang didorong ke sana kemari
    const on = !!D?.mulai; duelEl.classList.toggle('on', on); if (!on) return; const kiri = P.team === 0;
    if (duelEl.dataset.k !== `${P.jenis}${D.kiper}${kiri}`) { duelEl.dataset.k = `${P.jenis}${D.kiper}${kiri}`; const A = [PAMUNGKAS[P.jenis].nama, D.serang], B = [KIPER[D.kiper], D.tahan]; (kiri ? [A, B] : [B, A]).forEach(([n, t], i) => { const el = duelEl.children[i ? 2 : 0]; el.className = t > 0 ? 'pas' : ''; setText(el.children[0], n); setText(el.children[1], t > 0 ? 'Tepat!' : 'Meleset'); }); }
    duelEl.style.setProperty('--d', clamp(0.5 + (kiri ? 1 : -1) * dorongan(D) * 1.15, 0.04, 0.96).toFixed(3));
  }
  function showJitu(dt) {
    const P = game.pamungkas, bar = milikku(P); showDuel(P?.duel, P); sisaJitu = bar && !P.lepas ? 0.45 : sisaJitu - dt; jitu.classList.toggle('on', sisaJitu > 0);
    if (!bar) return;
    if (!P.lepas) jitu.style.setProperty('--x', (bar.mutu ? bar.u : jarum(P.t)).toFixed(4));
    const kiper = P.by.team !== 0, dua = PAMUNGKAS[P.jenis].kedua, tombol = kiper ? `Tangkis dengan ${KIPER[game.jurusKiper[0]]}: Enter saat garis di hijau` : `${dua ? 'H' : 'Enter'} lagi saat garis di hijau`; jitu.className = `${sisaJitu > 0 ? 'on ' : ''}${bar.mutu}${kiper ? ' kiper' : dua ? ' kedua' : ''}`; if (jitu.dataset.tombol !== tombol) jitu.dataset.tombol = tombol;
  }

  // Kabar wasit di tengah layar; yang penting (rank) tidak tertimpa yang biasa.
  const kabar = { text: '', gaya: '', left: 0, rank: 0 };
  function umumkan(text, detik, rank = 1, gaya = '') { if (kabar.left <= 0 || rank >= kabar.rank) Object.assign(kabar, { text, gaya, left: detik, rank }); }
  const SERU = { ringan: 'PLAK!', berat: 'BUK!', jatuh: 'JEGER!' }, SEPAK = { ringan: 'DUG!', berat: 'DES!', jatuh: 'DUAK!' };
  function react(e) {
    const { type, by, on, kuat, penalty, jenis, sebab, keluar, menang, x, z } = e, who = by?.team ?? 0;
    jurus.react(e); suara.react(e); silat.react(e);
    if (type === 'gocek' && jenis === 'pelangi') toa.say('pelangi', who); else if (type === 'jitu' ? e.sempurna : type !== 'gocek' || on) toa.say(type === 'banting' && e.sambar ? 'sambar' : type === 'tangkis' && !e.tepat ? '' : type === 'fly' && LARI.includes(e.jurus) ? 'juruslari' : type === 'sundul' ? `sundul${jenis}` : type === 'save' && e.jurus ? 'tangkisjurus' : type === 'silang' && ['awal', 'mendatar', 'tarik'].includes(jenis) ? `silang${jenis}` : type, type === 'selip' ? 0 : who); // gerak tipu dikomentari hanya kalau ada yang terkecoh
    if (type === 'gocek' && on) { pop('KECOH!', on); warga.cheer(who, 0.7, on.x); }
    if (type === 'offside') umumkan('OFFSIDE', 1.6, 2);
    if (type === 'out') umumkan({ corner: 'SEPAK POJOK', throw: 'LEMPARAN KE DALAM', goalkick: 'TENDANGAN GAWANG' }[e.restart], 1.5, 1, 'jurus');
    if (type === 'aduMulai') umumkan('ADU PENALTI!', 2.8, 5);
    if (type === 'adu') { const A = game.adu, poin = LATIHAN && ['tangkap', 'tepis'].includes(e.akhir) ? ` +${A.poin - poinLalu}` : ''; poinLalu = A.poin || 0; umumkan({ gol: LATIHAN ? 'KEBOBOLAN!' : 'GOL!', tangkap: 'DITANGKAP!', tepis: 'DITEPIS!', lebar: 'MELEBAR!' }[e.akhir] + poin, 1.4, 3); warga.cheer(e.akhir === 'gol' ? who : 1 - who, 1); if (e.akhir !== 'gol') shake = max(shake, 0.4); }
    if (type === 'foul') umumkan(penalty ? 'PENALTI!' : 'PELANGGARAN', 1.7, 2);
    if (type === 'kartu') { umumkan('KARTU KUNING', 2.2, 4, 'jurus'); if (e.merah) toa.say('merah', who); }
    if (type === 'amuk') { umumkan({ pemain: 'PENONTON MENGAMUK! LARI!', wasit: 'WASIT DIKEJAR WARGA!', ayam: 'AYAM BU RT LEPAS! TANGKAP!', kambing: 'KAMBING MENGAMUK! MENGHINDAR!', joget: 'JOGET DULU! MASUK LINGKARAN!', sandal: 'HUJAN SANDAL! MENGHINDAR!' }[jenis], 3.2, 5, 'jurus'); toa.say(`amuk${jenis}`); warga.cheer(0, 1.25); warga.cheer(1, 1.25); shake = 1; }
    if (type === 'bubar') { umumkan({ menang: 'WARGA KAPOK!', roboh: 'DIBUBARKAN HANSIP', lolos: 'LOLOS!', tangkap: 'AYAMNYA TERTANGKAP!', lepas: 'AYAMNYA KABUR!', luput: 'KAMBINGNYA CAPEK!', diseruduk: 'KAMBINGNYA PUAS!', goyang: 'ASYIK! STAMINA PULIH', sepi: 'YAH, TIDAK IKUT JOGET', bersih: 'TIDAK ADA YANG KENA!' }[e.hasil], 2, 5, 'jurus'); toa.say(`bubar${e.hasil}`); }
    if (type === 'selip') pop('GUBRAK!', by); if (type === 'sandal') { pop('PLETAK!', on); shake = max(shake, 0.4); } if (type === 'seruduk') { pop('GEDEBUK!', on); shake = max(shake, 1.2); freeze = 0.07; dust.puff(on.x, on.z, 1.5); warga.cheer(0, 1); warga.cheer(1, 1); }
    if (type === 'pamungkas') { umumkan(PAMUNGKAS[jenis].nama, PAMUNGKAS[jenis].lepas, 4, 'jurus'); if (game.pamungkas?.jauh && !PAMUNGKAS[jenis].bertahan) toa.say('jurusjauh', who); }
    if (type === 'duel') { umumkan(KIPER[e.kiper], 1.1, 5, 'jurus'); warga.cheer(0, 1.1); warga.cheer(1, 1.1); shake = 1; }
    if (type === 'tembus') { pop('JEBOL!', on); warga.cheer(who, 1.25); freeze = 0.1; }
    if (type === 'setrum') { if (time - setrumT > 0.5) pop('BZZZT!', on); setrumT = time; warga.cheer(who, 0.7, on.x); }
    if (type === 'jitu') pop(e.sempurna ? 'PAS!' : 'MELESET!', by);
    if (type === 'belum' && by.team === 0) umumkan({ ki: 'KI BELUM PENUH', bola: 'BAWA BOLANYA DULU', tahan: 'TUNGGU LAWAN MEMBAWA BOLA' }[sebab], 1, 1);
    if (type === 'ganti') { const i = game.players.indexOf(by); squad.ganti(i); umumkan(`${squad.nama(who, keluar)} KELUAR, ${players[i].nama} MASUK`, 2.2, 2, 'jurus'); }
    if (type === 'banting') { pop(e.sambar ? 'JEBRET!' : 'GEDEBUK!', on); warga.cheer(who, 1, on.x); shake = max(shake, 1.3); freeze = e.sambar ? 0.13 : 0.09; dust.puff(on.x, on.z, 1.6); }
    if (type === 'tepis') pop('LEPAS!', by);
    if (type === 'fly' && LARI.includes(e.jurus)) { pop({ lututmaut: 'LUTUT NAGA!', tornado: 'PUSARAN GANDA!', guntingatas: 'GUNTING LANGIT!' }[e.jurus], by); dust.puff(by.x, by.z, 1.6); if (by === you && !calm.matches) sisaLaju = 0.5; }
    if (type === 'raih' && e.sambar) pop('SAMBAR!', by);
    if (type === 'tangkis') { pop(e.tepat ? 'DITEPIS!' : 'TAK!', by); shake = max(shake, e.tepat ? 0.6 : 0.3); freeze = e.tepat ? 0.08 : 0.025; if (e.tepat) warga.cheer(who, 0.7, by.x); }
    if (type === 'pingsan') { umumkan(`${players[game.players.indexOf(on)].nama} PINGSAN!${V && on.nyawa > 0 ? ` SISA ${on.nyawa} NYAWA` : ''}`, 1.5, 2, 'jurus'); shake = max(shake, 1); }
    if (type === 'ko') { umumkan(`K.O.! ${players[game.players.indexOf(on)].nama} HABIS NYAWANYA`, 2.6, 4, 'jurus'); shake = 1.4; freeze = 0.14; warga.cheer(who, 1.25); }
    if (type === 'adubahu' && menang) pop('DUG!', on);
    if (type === 'ledak') { pop('DUAAAR!', { x, z }); warga.cheer(who, 1.25); freeze = 0.07; }
    if (type === 'half') umumkan('TURUN MINUM, TUKAR SISI', 5, 4);
    if (type === 'panggil') hudL.seru(players[game.players.indexOf(by)].nama, e.kata); if (type === 'minta' && hudL) hudL.seru('Anda', 'Oper sini!', false);
    if (type === 'angkat') pop('HUP!', by); if (type === 'pantul' && e.v > 9) dust.puff(x, z, 0.5);
    if (type === 'ekstra') { dust.puff(by.x, by.z, 1.2); if (!calm.matches) sisaLaju = 0.55; }
    if (type === 'full') { usai = true; tetikus.lepas(); if (V) setText($('#lagi'), 'Kembali ke beranda'); const [a, b] = game.score; const adu = game.adu?.menang ?? -1, m = adu >= 0 ? adu : a > b ? 0 : a < b ? 1 : -1; if (LATIHAN) return tamatLatihan(); umumkan(m === 0 ? 'KITA MENANG!' : m === 1 ? 'KITA KALAH' : 'SERI', Infinity, 5); if (game.kunci) { let tambah = ''; if (pilihan.karier) { const [c, { poin, target: t, kena, akhir }] = catat(pilihan.karier, { lawan: game.tim[1], skor: game.score, nilai: game.nilai, stat: game.statku, babak: pilihan.babak }); tambah = simpanKarier(c) ? ` · +${poin} poin latihan\nTarget ${kena ? 'tercapai' : 'meleset'}: ${teksTarget(t).toLowerCase()} · ${sebutanPercaya(c.percaya)}${akhir ? `\nMusim ${c.musim} selesai di peringkat ${akhir.tempat}${akhir.tempat === 1 ? ', juara Piala Kades!' : ''}` : ''}` : ' · gagal menyimpan karier'; setText($('#lagi'), 'Lanjutkan karier'); } setText($('#rapor'), `${players[game.me].nama} · nilai ${game.nilai.toFixed(1).replace('.', ',')}${tambah}`); } $('#rapor').hidden = !game.kunci; $('#lagi').hidden = false; if (m >= 0) warga.cheer(m, 1.25); }
    if (type === 'goal') { kampung.hitNet(game.ball); warga.cheer(who, 1.25); if (e.jurus) { const s = Math.sign(game.ball.x); gempar = { x: game.ball.x, z: game.ball.z }; kampung.hempasGawang(s, e.jurus); warga.hempas(s * (HALF_X - 1), game.ball.z, { atom: 1.25, dewa: 1.2, topan: 1.1, seribu: 0.6, listrik: 0.8 }[e.jurus] ?? 0.95, e.jurus === 'topan' ? 1.3 : 0); freeze = 0.08; } }
    if (type === 'trip' || type === 'hit' || type === 'stomp') {
      pop(type === 'trip' ? 'GUBRAK!' : type === 'stomp' ? 'DUK!' : (KAKI.includes(e.jurus) && SEPAK[kuat]) || SERU[kuat], on);
      warga.cheer(who, kuat === 'ringan' ? 0.4 : 0.8, on.x);
      shake = Math.max(shake, { ringan: 0.35, berat: 0.7, jatuh: 1.1, injak: 0.6 }[kuat] ?? 0.7); freeze = { ringan: 0.03, berat: 0.06, jatuh: 0.1, injak: 0.05 }[kuat] ?? 0.05;
      if (type === 'stomp') dust.puff(on.x, on.z, 0.7);
    }
    if (type === 'block') pop('TAK!', by);
    if (type === 'save') { warga.cheer(who, e.jurus ? 1.25 : 0.7); if (e.jurus) { pop('DITANGKIS!', by); freeze = 0.1; } }
    if (type === 'shot') warga.cheer(who, 0.4);
  }

  function tamatLatihan() {
    const A = game.adu, lama = rekorLatihan(), baru = A.poin > lama; if (baru) simpanRekor(A.poin); umumkan(baru ? 'REKOR BARU!' : 'LATIHAN SELESAI', Infinity, 5); warga.cheer(0, 1.25);
    setText($('#rapor'), `${A.poin.toLocaleString('id-ID')} poin${lama ? ` · terbaik ${max(lama, A.poin).toLocaleString('id-ID')}` : ''}\n${A.tangkap} ditangkap, ${A.tepis2} ditepis, ${A.terpanjang} beruntun${A.jurus ? `, ${A.jurus} jurus digagalkan` : ''}`); $('#rapor').hidden = $('#lagi').hidden = false;
  }
  // Papan adu penalti (satu titik tiap tendangan) atau papan skor latihan.
  const aduEl = $('#adu'); let aduLalu = '', poinLalu = 0;
  function showAdu(A) {
    const kunci = A ? (LATIHAN ? `${A.nyawa}|${A.poin}|${A.runtun}|${A.n}` : `${A.hasil.join('|')}/${A.fase}${A.team}`) : ''; if (kunci === aduLalu) return; aduLalu = kunci; aduEl.hidden = !A; if (!A) return;
    if (LATIHAN) { aduEl.innerHTML = `<p><small>Nyawa</small><b class="nyawa">${'♥'.repeat(A.nyawa)}${'♡'.repeat(ADU.nyawa - A.nyawa)}</b></p><p><small>Poin</small><b>${A.poin.toLocaleString('id-ID')}</b></p><p><small>Beruntun</small><b>${A.runtun}</b></p><p><small>Terbaik</small><b>${max(rekorLatihan(), A.poin).toLocaleString('id-ID')}</b></p>`; return; }
    if (A.fase === 'main' && A.hasil[0].length + A.hasil[1].length < 4) { const kau = game.players[game.me].keeper; umumkan(sentuh.aktif ? (kau ? 'ARAHKAN, LALU TERJANG' : 'BIDIK, TAHAN TENDANG') : kau ? 'TERJANG: PANAH + V' : 'BIDIK: PANAH, TAHAN V', 2, 1, 'jurus'); }
    const n = max(ADU.wajib, A.hasil[0].length, A.hasil[1].length, A.fase === 'main' ? A.hasil[A.team].length + 1 : 0); // sesudah lima, titiknya bertambah
    aduEl.innerHTML = A.hasil.map((h, t) => `<div class="${A.fase === 'main' && A.team === t ? 'giliran' : ''}" style="--tim:${[kita, sebelah][t].warna[0]}" aria-label="${[kita, sebelah][t].desa}: ${h.reduce((a, b) => a + b, 0)} gol dari ${h.length} penalti"><span>${[kita, sebelah][t].singkat}</span>${Array.from({ length: n }, (_, i) => `<i class="${i >= h.length ? '' : h[i] ? 'gol' : 'luput'}"></i>`).slice(-7).join('')}<b>${h.reduce((a, b) => a + b, 0)}</b></div>`).join('');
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

  // Bermain sebagai kiper: lingkaran di titik bola akan melewati badan, dengan cincin yang mengecil sampai saatnya menerjang.
  let kiperku = game.players[game.me].keeper; const ancam = Object.assign(document.createElement('div'), { id: 'ancam', hidden: true }); let lambat = 1, pelajaran = 0; $('#hud').prepend(ancam);
  function showAncam(you, tampak) {
    const A = game.ancam, on = tampak && !V && !!A && (!game.adu || game.adu.fase === 'main') && !game.owner && !game.goal && !game.pause && !game.pamungkas && !(you.dive > 0); if (ancam.hidden === on) { ancam.hidden = !on; if (on && pelajaran++ < 2 && !RINGAN) umumkan('TERJANG: PANAH + V', 0.9, 1, 'jurus'); }
    if (!on) return; look.set(you.x, A.y, clamp(A.z, -GOAL_HALF, GOAL_HALF)).project(camera); if (look.z > 1) { ancam.hidden = true; return; }
    ancam.style.transform = `translate(${((look.x + 1) * innerWidth / 2).toFixed(1)}px, ${((1 - look.y) * innerHeight / 2).toFixed(1)}px)`; ancam.style.setProperty('--t', (1 + 2.6 * A.t).toFixed(2)); ancam.classList.toggle('kini', A.t < 0.2 + 0.13 * Math.abs(A.z - you.z));
  }

  const lensa = RINGAN ? null : createFokus(renderer); let bukaan = 0, fokusJarak = 10;
  // now: waktu penyegaran layar dari browser, bukan jam saat kode berjalan, supaya jarak antarbingkai rata.
  function frame(now) {
    const real = last ? (now - last) / 1000 : 0, A = game.ancam;
    last = now; adapt(real);
    if (menu.studio) { menu.studio.gambar(real); if (!V) return; } if (menu.tembus && !V) return pratinjau(real); if (!real || (menu.buka && !V && !usai)) return; // versus: laga jalan terus selama menu terbuka
    if (V) { const kabar = usai ? '' : V.status(); setText(tunggu, kabar); tunggu.hidden = !kabar; if (V.putus && $('#lagi').hidden) { setText($('#lagi'), 'Kembali ke beranda'); $('#lagi').hidden = false; } if (kabar && frames > 2) { if (!V.putus) V.denyut(); return; } if (V.tamu) freeze = 0; }
    freeze -= real; // benturan keras: waktu nyaris berhenti sekejap
    lambat = damp(lambat, kiperku && !V && A && A.t < 0.85 && !game.owner && !game.goal && !game.pause && !game.pamungkas ? 0.5 : 1, 16, real); // bermain sebagai kiper: tembakan ke gawang melambat sekejap supaya sempat dibaca
    tick(laju60(Math.min(real, 1 / 20)) * (freeze > 0 ? 0.12 : lambat), keyboard.read(performance.now()));
  }

  // Halaman kamera di menu jeda: laga berhenti, tetapi sudut dan jaraknya langsung terlihat.
  function pratinjau(dt) {
    const you = game.players[game.me], kam = game.kunci ? menu.kamera : '', pov = kam === 'mata'; players[game.me].mata(pov);
    if (pov) mataCamera(dt, you); else if (kam) view.fov = kameraLegenda(kam, ekor, dt, you, ball.position, game.owner === you, menu.jarak, camera.aspect, eye, look); else gameCamera(dt);
    camera.position.copy(eye); camera.lookAt(look); camera.fov = view.fov; camera.near = pov ? 0.09 : 0.3; camera.updateProjectionMatrix(); kampung.hideNear(!kam, true); warga.hideNear(!kam); renderer.render(scene, camera);
  }

  function tick(dt, input) {
    time += dt;
    const manual = ikut === ekor && ekor.pegang > 0 && menu.kamera === 'bebas';
    if (manual) input = { ...input, tuju: [Math.cos(ekor.yaw), Math.sin(ekor.yaw)], bidik: titikBidik(eye, look) };
    if (!manual) input = tikus.baca(input, !ikut); tandaTikus.visible = tikus.nyala && !!input.titik; garisTikus.visible = tandaTikus.visible; if (tandaTikus.visible) { const me = game.players[game.me], T = input.titik, gx = T.x - me.x, gz = T.z - me.z, w = WARNA_TIKUS[input.tanda]; tandaTikus.position.set(T.x, 0.05, T.z); tandaTikus.material.color.set(w); tandaTikus.scale.setScalar(1 + 0.1 * Math.sin(time * 6)); garisTikus.material.color.set(w); garisTikus.position.set(me.x, 0.045, me.z); garisTikus.rotation.y = Math.atan2(-gz, gx); garisTikus.scale.x = max(0.01, Math.hypot(gx, gz) - 0.4); }
    if (ikut && (input.x || input.z)) { const [x, z] = arah(input.x, input.z, ikut.yaw, manual); input = { ...input, x, z }; } else arah(0, 0, 0);
    // Langkah kecil supaya bola cepat tidak menembus kiper saat fps rendah.
    const n = Math.ceil(dt * 60 - 0.01) || 1;
    const arahSaja = ({ x, z, sprint, kadar }) => ({ x, z, sprint, kadar }), B = V && !V.tamu ? V.baca() : undefined;
    if (V?.tamu) V.maju(dt, input); else if (!V || !V.status()) { for (let i = 0; i < n; i++) step(game, i ? arahSaja(input) : input, dt / n, undefined, B && i ? arahSaja(B) : B); V?.kirim(dt); }

    game.events.splice(0).forEach(react); kiperku = game.players[game.me].keeper; showAdu(game.adu);
    if (usai && game.stat.length && (akhirT += dt) > 2.6 && akhirT < 99) { akhirT = 99; if (!menu.buka) menu.tampil('statistik'); } // hasil laga: pemain terbaik dan statistik
    toa.update(dt);
    scored = !!game.goal;
    cine = scored ? cine + dt : 0;
    if (Math.abs(game.ball.x) > HALF_X - 20 && !scored) warga.cheer(game.ball.x * attackDir(0) > 0 ? 0 : 1, 0.3);

    const b = game.ball;
    game.players.forEach((p, i) => { players[i].root.parent.position.y = p.action === 'pdewa' ? ketinggian('dewa', p.moveT) : 0; });
    squad.update(game, dt, camera);
    game.players.forEach((p, i) => { if (Math.abs(p.x - focus) < 28) kickDust(p, i, dt); });
    dust.update(time);
    // Menggiring: letak bola mengikuti sentuhan kaki pembawanya (gerak.js). Hanya tampilan; aturan memakai letak rata-ratanya.
    const giring = game.owner ? players[game.players.indexOf(game.owner)].geser : DIAM_DI, cepat = game.owner ? 38 : 14;
    geser.x = damp(geser.x, giring.x, cepat, dt); geser.z = damp(geser.z, giring.z, cepat, dt);
    const bx = b.x + geser.x, bz = b.z + geser.z;
    const dx = bx - ball.position.x, dz = bz - ball.position.z, dist = Math.hypot(dx, dz);
    if (b.y > BALL_R + 0.03 && !game.owner && !game.pamungkas) { const v = Math.hypot(b.vx, b.vz) || 1, w = clamp((b.spin || 0) / PUTAR, -70, 70), c = clamp((b.curl || 0) / PUTAR, -70, 70), n = Math.hypot(w, c); if (n > 0.5) ball.rotateOnWorldAxis(axis.set(-b.vz / v * w, -c, b.vx / v * w).normalize(), n * dt); else if (dist > 1e-4) ball.rotateOnWorldAxis(axis.set(dz / dist, 0, -dx / dist), dist / BALL_R * 0.25); }
    else if (dist > 1e-4) ball.rotateOnWorldAxis(axis.set(dz / dist, 0, -dx / dist), dist / BALL_R);
    ball.position.set(bx, b.y + giring.y, bz); if (giring.puntir) ball.rotateOnWorldAxis(axis.set(0, 1, 0), giring.puntir * dt); ball.rotation.x += game.pamungkas ? dt * 14 : 0;
    // Bola di tangan (lemparan ke dalam, kiper): di antara kedua telapak, bukan di titik hitungan aturan.
    // Kiper yang menggulirkan atau melempar membawanya di satu tangan; yang menendang melambung menjatuhkannya dulu ke kaki.
    if (game.owner?.hold) {
      const { hands, feet, state } = players[game.players.indexOf(game.owner)], [l, r] = state.flip ? [hands[1], hands[0]] : hands; l.getWorldPosition(axis); r.getWorldPosition(headAt);
      ball.position.lerpVectors(axis, headAt, 0.5);
      if (state.once === 'gulir' || state.once === 'lempar') ball.position.lerp(headAt, THREE.MathUtils.smoothstep(state.t, 0.04, 0.2));
      if (state.once === 'kpantul' && state.t > 0.26 && state.t < 0.62) { const u = state.t < 0.44 ? ((state.t - 0.26) / 0.18) ** 1.3 : 1 - ((state.t - 0.44) / 0.18) ** 0.8; ball.position.y += (BALL_R - ball.position.y) * u; } // dipantulkan ke tanah sekali
      if (state.once === 'ktunjuk') { const w = THREE.MathUtils.smoothstep(state.t, 0.02, 0.22) * (1 - THREE.MathUtils.smoothstep(state.t, 1.04, 1.24)), o = game.owner; l.getWorldPosition(axis); axis.x -= o.dz * 0.1; axis.z += o.dx * 0.1; ball.position.lerp(axis, w); } // diapit lengan kiri
      if (state.once === 'punt' && state.t > 0.26) { feet[state.flip ? 0 : 1].getWorldPosition(headAt); ball.position.lerp(headAt, min(1, ((state.t - 0.26) / 0.2) ** 2)); }
    }
    // Tendangan Dewa: bola didekap di dada selama melesat, lalu semuanya berlangsung di luar angkasa.
    const P = game.pamungkas, mengisi = !!P && !P.lepas; if (mengisi) {
      ball.position.y += ketinggian(P.jenis, P.t); const dekap = PAMUNGKAS[P.jenis].langit ? THREE.MathUtils.smoothstep(P.t, 0.44, 0.62) * (1 - THREE.MathUtils.smoothstep(P.t, 2.56, 2.8)) : 0;
      if (dekap) { const [l, r] = players[game.players.indexOf(P.by)].hands; l.getWorldPosition(axis); r.getWorldPosition(headAt); ball.position.lerp(axis.lerp(headAt, 0.5), dekap); }
    }
    const angkasa = diAngkasa(P); ruang.tampil(angkasa || !frames, dt, P?.by.x ?? 0, 60, P?.by.z ?? 0);
    if (angkasa !== melayang) { melayang = angkasa; for (const o of [lapangan, kampung.root, warga.root]) o.visible = !angkasa; players.forEach((q, i) => { q.root.parent.visible = !angkasa || game.players[i] === P.by; }); }
    kejutan.update(game.ricuh, dt, time); kampung.update(dt, time); warga.update(dt, time);

    const ancang = mengisi, lintas = !scored && !!(P?.duel?.mulai ? bidikDuel(P, ball.position, calm.matches, film) : P?.tembus ? bidikGempar(ball.position.x, ball.position.z, 0, calm.matches, film) : game.ricuh ? bidikRicuh(game.ricuh, game.wasit, game.warga, calm.matches, film) : kejar(P || DIAM_P, ball.position, calm.matches, film)), runtuh = scored && !!game.goal.jurus && !!gempar && cine <= mulaiCine() && cine > 0.12, tahan = scored && !runtuh && cine <= mulaiCine() && sorot, close = cine > mulaiCine() || runtuh || ancang || lintas || tahan, you = game.players[game.me], kam = close ? '' : game.adu && game.adu.fase !== 'buka' ? (you.keeper ? 'adu' : 'titik') : game.kunci ? menu.kamera : '', pov = kam === 'mata', belakang = !pov && !!KAMERA[kam]?.ikut;
    jurus.update(game, dt, time, players);
    shake = max(shake, jurus.takeShake());
    renderer.toneMappingExposure = TERANG * (1 - (angkasa ? 0.1 : 0.46) * jurus.gelap) + (calm.matches ? 0 : 0.35 * jurus.kilat);
    if (kam) { focus = clamp(you.x, -40, 40); depth = you.z; } else if (blades.visible && !close) { focus = clamp(b.x, -40, 40); depth = b.z; } if (mengamuk(game) && !close && !kam && !calmRicuh) { focus = clamp(game.ricuh.korban.x, -40, 40); depth = game.ricuh.korban.z; calmRicuh = true; } if (!game.ricuh) calmRicuh = false; // selebrasi atau jurus usai: langsung ke bola, tidak menyapu separuh lapangan
    $('#hud').classList.toggle('sinema', close);
    if (!pov) mata.on = false; if (!kam || pov) ekor.on = false; players[game.me].mata(pov); $('#hud').classList.toggle('mata', pov || belakang);
    sorot = ancang || lintas || tahan || runtuh; if (runtuh) bidikGempar(gempar.x, gempar.z, cine, calm.matches, film); if (gempar && !scored) { gempar = null; kampung.pulihkan(); warga.hempas(0, 0, 0); } if (ancang) bidik(P, P.by, ball.position, calm.matches, film); if (sorot) { if (!tahan) { eye.set(film.ex, film.ey, film.ez); look.set(film.lx, film.ly, film.lz); view.fov = film.fov; } } else if (close) goalCamera(dt); else if (pov) mataCamera(dt, you); else if (kam) view.fov = kameraLegenda(kam, ekor, dt, you, mengamuk(game) ? { x: game.ricuh.korban.x, y: 1, z: game.ricuh.korban.z } : ball.position, game.owner === you, menu.jarak, camera.aspect, eye, look); else gameCamera(dt);
    ikut = pov ? mata : belakang ? ekor : null;
    camera.position.copy(eye); camera.lookAt(look); if (sorot && film.rebah) camera.rotateZ(film.rebah);
    { const W = players[22], t = W.state.t; kartu.visible = W.state.once === 'wkartu' && t > 0.7 && t < 1.95; if (kartu.visible) { const h = W.hands[W.state.flip ? 0 : 1]; h.getWorldPosition(kartu.position); h.parent.getWorldPosition(kartu.scale); kartu.position.addScaledVector(kartu.scale.sub(kartu.position).normalize(), -0.2); kartu.scale.set(1, 1, 1); // di ujung jari, searah lengan bawah
      kartu.quaternion.copy(camera.quaternion); } }
    shake = damp(shake, 0, 9, dt);
    const kx = look.x - eye.x, kz = look.z - eye.z, kn = Math.hypot(kx, kz) || 1, lihat = ikut || close; suara.update(dt, game, { x: lihat ? eye.x : look.x, z: lihat ? eye.z : look.z, kx: -kz / kn, kz: kx / kn, dekat: !!lihat });
    if (shake > 0.01 && !close && !calm.matches) camera.position.add(axis.set(Math.sin(time * 71), Math.sin(time * 83 + 1), 0).multiplyScalar(shake * 0.1));
    const near = pov ? 0.09 : 0.3; if (camera.fov !== view.fov || camera.near !== near || camera.userData.aspect !== camera.aspect) { camera.fov = view.fov; camera.near = near; camera.userData.aspect = camera.aspect; camera.updateProjectionMatrix(); }
    const L = jurus.lampu, api = L.kuat > 0.3; fill.decay = api ? 2 : 0; fill.intensity = api ? L.kuat : close ? 0.7 : 0; fill.color.copy(api ? L.warna : HANGAT);
    if (api) fill.position.set(L.x, L.y, L.z); else { fill.position.copy(eye); fill.position.y += 1.2; }
    const busy = you.wait > 0 || you.move !== '';
    marker.position.set(you.x, 0.035, you.z); arrow.position.set(you.x, 2.35 + 0.06 * Math.sin(time * 5), you.z); arrow.rotation.y = time * 2;
    squad.focus(ancang ? game.players.indexOf(P.by) : P?.duel?.mulai ? game.players.indexOf(P.duel.k) : cine > mulaiCine() ? game.goal.by : pov && !close ? game.me : -1);
    const tuju = !scored && !game.pause && preview(game, input), terbang = !tuju && game.pass?.to.team === 0 && (game.pass.how === 'lob' || game.pass.how === 'terobos') ? game.pass : null;
    sasaran.visible = !!tuju && !close; jatuh.visible = !!(tuju || terbang) && !close;
    if (tuju) sasaran.position.set(tuju.to.x, 0.04, tuju.to.z);
    if (jatuh.visible) jatuh.position.set((tuju || terbang).x, 0.04, (tuju || terbang).z);
    if (close) tandaTikus.visible = garisTikus.visible = false;
    const siaran = !close && !ikut, cx = ikut ? you.x + Math.cos(ikut.yaw) * 14 : look.x, cz = ikut ? you.z + Math.sin(ikut.yaw) * 14 : look.z;
    blades.visible = !siaran && !RINGAN; marker.visible = siaran || belakang; arrow.visible = siaran; kampung.hideNear(siaran, !close); warga.hideNear(siaran); kampung.follow(cx, cz);
    if (close) blades.userData.center.set(look.x, look.z); else if (ikut) blades.userData.center.set(you.x + Math.cos(ikut.yaw) * 2.6, you.z + Math.sin(ikut.yaw) * 2.6);

    if (bayangan && !angkasa) { scene.updateMatrixWorld(); const orang = [...game.players, game.wasit, ...game.warga]; bayangan.gambar((i) => orang[i].aktif !== false && players[i].root.parent.visible, ball.position, cx, cz, siaran); }
    camera.updateMatrixWorld(); hudL && hudL.update({ tampak: !close && !!kam && !usai, pegang: manual, kunci: tetikus.terkunci(), mouse: menu.kamera === 'bebas' && !sentuh.aktif, eye, look });
    silat.update(dt, game, players, !!V, close); sisaLaju -= dt; laju.classList.toggle('on', sisaLaju > 0 && !close);
    setText($('#you'), String(game.score[0])); setText($('#foe'), String(game.score[1]));
    if (kabar.left > 0) kabar.left -= dt;
    const ribut = mengamuk(game), gol = scored && cine >= 0.15 && cine <= 1.5, ada = !gol && (!close || sorot) && kabar.left > 0, pesan = $('#message'), rebah = nearestDown(ribut ? { players: game.warga.filter((w) => w.aktif) } : game, you);
    setText(pesan, gol ? (game.goal.team === 0 ? 'GOL!' : 'KEBOBOLAN!') : ada ? kabar.text : ''); pesan.className = ada ? `kecil ${kabar.gaya}` : gol && game.goal.jurus ? 'jurus gol' : '';
    // Satu babak mewakili 45 menit; tambahan waktu ditulis 45+1.
    const menit = Math.floor(game.clock / TUNE.half * 45), lewat = menit - 45 * game.half; setText($('#jam'), game.adu ? 'PEN' : lewat >= 0 && game.clock > 0 ? `${45 * game.half}${game.pause ? '' : `+${lewat + 1}`}'` : `${menit + 1}'`);
    // Petunjuk tombol mengikuti mesin yang sedang jalan: menyerang atau bertahan.
    const punya = game.owner ? game.owner.team === 0 : game.restart ? game.restart.team === 0 : game.att === 0, ki = game.ki[0], bola = game.owner === you;
    const menyerang = kiperku ? bola : punya; $('#help').className = `${menyerang ? 'serang' : 'tahan'}${kiperku ? ' kiper' : ''}${game.adu ? ' adu' : ''}`;
    for (const id of ['#punch', '#slam']) $(id).classList.toggle('off', busy); $('#tackle').classList.toggle('off', busy || bola); $('#fly').classList.toggle('off', busy || bola);
    setText($('#pukul'), rebah ? 'Hajar' : 'Pukul'); setText($('#tendang'), rebah ? 'Injak' : 'Tendang lawan');
    if (target) { const maju = kemajuan(target, game.statku); setText(tugas, `${teksTarget(target)}${maju ? ` (${maju})` : ''}`); tugas.classList.toggle('kena', tercapai(target, { skor: game.score, nilai: game.nilai, stat: game.statku })); }
    setText($('#nama'), `${you.num} ${players[game.me].nama}`); $('#tenaga').value = you.energy; $('#stamina').value = you.stamina; $('#stamina').classList.toggle('parah', you.stamina < 0.4); $('#kondisi').value = you.darah; $('#kondisi').classList.toggle('parah', you.darah < 0.35); if (V) { $('#nyawa').hidden = false; $('#nyawa').ariaLabel = `Nyawa: ${you.nyawa}`; setText($('#nyawa'), '♥'.repeat(max(0, you.nyawa)) + '♡'.repeat(max(0, TUNE.nyawa - you.nyawa))); }
    $('#ki .satu').classList.toggle('siap', ki >= 1); $('#ki .dua').classList.toggle('siap', ki >= KEDUA); $('#kikita').value = ki; $('#kikedua').value = min(1, ki / KEDUA);
    sentuh.konteks({ jeda: busy, serang: menyerang, kiper: kiperku, ki, ki2: ki / KEDUA, bar: !!milikku(game.pamungkas) && !game.pamungkas.lepas && !milikku(game.pamungkas).mutu, ganti: { ...namaJurus, ...(rebah && { pukul: 'Hajar', sepak: 'Injak' }), ...(game.kunci && punya && !bola && { oper: 'Minta bola' }), ...(kiperku && (bola ? { tipu: 'Turunkan' } : { tendang: 'Terjang', tekel: 'Terkam', ...(!punya && { oper: 'Jaga sudut' }) })) } }); $('#kilawan').value = game.ki[1];
    if (game.kunci) { setText($('#nilai'), game.nilai.toFixed(1).replace('.', ',')); setText($('#c1'), bola ? 'Oper' : 'Minta bola'); setText($('#c2'), 'Tahan: jaga'); }
    kampung.jaring(kam === 'gawang' || kam === 'adu' ? -attackDir(0) : 0); camera.updateMatrixWorld(); if (kiperku) showAncam(you, !close); showJitu(dt); showPower(input.hold, game.owner?.keeper && game.owner.team === 0 ? game.owner : you);
    if (frames++ % (RINGAN ? 6 : 3) === 0) radar(game, focus, ikut ? ikut.yaw : null); // peta kecil cukup 20-40 kali per detik
    // Kedalaman bidang: hanya di selebrasi dan jurus. Bidang tajamnya mengikuti titik yang dilihat kamera, dan bukaannya melebar pelan supaya tidak tersentak.
    const mauBuka = lensa && menu.fokus && close && !calm.matches ? (angkasa ? 0.35 : 1) : 0; bukaan = mauBuka ? damp(bukaan, mauBuka, 5, dt) : 0; const jauhTuju = camera.position.distanceTo(look); fokusJarak = bukaan < 0.05 ? jauhTuju : damp(fokusJarak, jauhTuju, 9, dt);
    if (menu.studio) return; if (bukaan) lensa.gambar(scene, camera, fokusJarak, bukaan); else renderer.render(scene, camera);
  }
  // Semua shader yang mungkin muncul (jurus, efek pukulan, selebrasi) disiapkan sekarang, bukan saat pertama kali tampil di tengah laga.
  renderer.compile(scene, camera); lensa?.gambar(scene, camera, 10, 1);
  renderer.setAnimationLoop(frame);
  if (import.meta.env.DEV) window.dev = { keyboard, silat, sentuh, suara, game, menu, jurus, ball, squad, scene, camera, renderer, players, kampung, warga, view, stop: () => renderer.setAnimationLoop(null), tick, composer: { render: (f = 0, b = 0) => (b ? lensa.gambar(scene, camera, f, b) : renderer.render(scene, camera)) }, get ratio() { return mutu.ratio; } };
  $('#loading').remove(); lepasPentas();
}

const aset = load(), siap = dariAlamat() || dariUlang(), pilihan = siap ? Promise.resolve(siap) : pilihTim($('#pilih'), aset, suara, sentuh);
Promise.all([aset, pilihan.then((p) => muatKostum(p.tim)), pilihan]).then((a) => start(...a)).catch((e) => {
  console.error(e);
  setText($('#loading p'), 'Aset gagal dimuat. Muat ulang halaman untuk mencoba lagi.');
});
