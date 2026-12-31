// Kampung di sekitar lapangan: gawang bambu, spanduk, tenda panitia, warung, rumah, pohon, langit sore, dan angin.
import * as THREE from 'three';
import { RINGAN } from './ringan.js';
import { HALF_X, HALF_Z, GOAL_HALF, GOAL_H } from './game.js';
import { maps, kenaBayang, DIAM, JALAN } from './pitch.js';
import { ARENA } from './arena.js';
import { bentukPesisir, lampuGantung, laut, PANTAI } from './pesisir.js';
import { acak, atlas, jaring, spanduk, SPANDUK, SPANDUK_UKURAN } from './lukis.js';

const ARAH = new THREE.Vector3(), KABUT = new THREE.Color(); // diisi menurut arena
const waktu = { value: 0 };

// Three.js mencampur kabut sesudah pemetaan nada kalau menggambar langsung ke layar, jadi warnanya tidak ikut terpetakan. Di sini kabut dipindah ke sebelumnya, dengan warna linear.
function pasangKabut() {
  THREE.ShaderChunk.tonemapping_fragment = THREE.ShaderChunk.fog_fragment.replace('fogColor', `vec3(${KABUT.toArray().map((v) => v.toFixed(5))})`) + '\n' + THREE.ShaderChunk.tonemapping_fragment;
  THREE.ShaderChunk.fog_fragment = '';
}
const v3 = (a) => `vec3(${a.map((n) => n.toFixed(3))})`;

// ---- langit: gradasi sore, awan, bukit, dan gunung berapi yang samar oleh kabut ----
function langit({ kubah: K, laut: pantai }) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { matahari: { value: ARAH }, kabut: { value: KABUT }, derau: maps().derau, waktu },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.)).xyww; }', // selalu di belakang semuanya
    fragmentShader: /* glsl */`varying vec3 d; uniform vec3 matahari, kabut; uniform sampler2D derau; uniform float waktu;
      float punggung(float a, float n){ return texture2D(derau, vec2(a * n, n * .37)).r + texture2D(derau, vec2(a * n * 5., .2 + n)).g * .22; }
      void main(){
        vec3 v = normalize(d); float h = max(v.y, 0.), s = max(dot(v, matahari), 0.), a = atan(v.x, -v.z); // a: 0 ke arah seberang lapangan
        vec3 cakrawala = kabut + ${v3(K.pijar)} * pow(s, 3.);
        vec3 c = mix(cakrawala, mix(${v3(K.bawah)}, ${v3(K.atas)}, smoothstep(.1, .8, h)), 1. - exp(-h * 7.)) + ${v3(K.surya)} * (pow(s, 8.) * .35 + pow(s, 900.) * 9.);
        vec2 q = v.xz / (h + .10); float t = waktu * .0012;
        float w = texture2D(derau, q * .045 + t).r * .60 + texture2D(derau, q * .15 + t * 1.6).g * .26 + texture2D(derau, q * .48).b * .14;
        float tebal = smoothstep(.46, .64, w), lebih = texture2D(derau, (q + matahari.xz * .8) * .045 + t).r; // sisi yang menghadap matahari lebih terang
        vec3 awan = mix(${v3(K.awanTerang)}, ${v3(K.awanGelap)}, clamp((lebih - .42) * 1.6 + tebal * .25, 0., 1.)) + ${v3(K.tepi)} * pow(s, 5.);
        c = mix(c, awan, tebal * smoothstep(.03, .20, h) * .92);
        // Gunung berapi di belakang lapangan sebelah kiri dan satu lagi yang lebih jauh di kanan, lalu dua lapis bukit.
        for (int i = ${pantai ? 1 : 0}; i < 2; i++) {
          float x = a - (i == 0 ? -.98 : 1.02), k = i == 0 ? 1. : .62, r = abs(x) / k, g = k * min(.300 * exp(-r * 3.2) - .010, .256 + .10 * abs(x + .01)) + (punggung(a, 1.3) - .5) * .02;
          float m = smoothstep(g + .0015, g - .0015, v.y), alur = texture2D(derau, vec2(x * .9 / (.25 + k * .3 - v.y), v.y * .7)).r - .5;
          vec3 batu = mix(vec3(.07, .15, .30), vec3(.26, .31, .38), smoothstep(-.35, .35, alur * 1.5 - x * 1.6)), hawa = mix(cakrawala, ${v3(K.hawa)}, smoothstep(.02, .15, v.y));
          c = mix(c, mix(batu, hawa, clamp(.86 - v.y * 1.6 + float(i) * .10, .45, 1.)), m);
        }
        float b1 = .030 + .050 * punggung(a, .9), b2 = .012 + .036 * punggung(a + 3., 2.1);
        ${pantai ? 'float darat = smoothstep(1.25, 1.65, abs(a)); b1 = mix(.036 * smoothstep(.62, .80, texture2D(derau, vec2(a * .55, .77)).r) - .006, b1, darat); b2 = mix(-.1, b2, darat);' : ''} // laut terbuka di seberang, hanya pulau kecil di cakrawala
        c = mix(c, mix(vec3(.12, .20, .24), cakrawala, clamp(.85 - v.y * 7., .45, 1.)), smoothstep(b1 + .001, b1 - .001, v.y)); c = mix(c, mix(vec3(.08, .16, .09), cakrawala, clamp(.8 - v.y * 16., .35, 1.)), smoothstep(b2 + .001, b2 - .001, v.y));
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), mat); m.frustumCulled = false; m.renderOrder = 1; // digambar terakhir: hanya piksel yang tersisa
  return m;
}

// ---- angin: atribut angin = (kekuatan, fase). Daun memakai normal tetap supaya sisi belakangnya tidak menghitam ----
const ANGIN = /* glsl */`
attribute vec2 angin; uniform float waktu;
vec3 tiup(vec3 p, out float riak){
  #ifdef USE_INSTANCING
    vec3 o = (modelMatrix * instanceMatrix * vec4(p, 1.)).xyz;
  #else
    vec3 o = (modelMatrix * vec4(p, 1.)).xyz;
  #endif
  float f = angin.y * 6.283, h = .7 + .3 * sin(waktu * .55 + o.x * .07 + o.z * .05);
  riak = waktu * 6.2 - dot(o, vec3(4.6, 1.7, 3.1)) - f;
  return angin.x * h * vec3(.42 + .50 * sin(waktu * 1.5 + f + o.x * .3) + .16 * sin(riak), .16 * sin(waktu * 2.6 + f * 2.), .34 * sin(waktu * 1.9 + f * 1.7 + o.y * .5) + .46 * sin(riak));
}`;
function berangin(mat, daun) {
  const pasang = (m) => {
    m.onBeforeCompile = (s) => {
      s.uniforms.waktu = waktu; if (!m.isMeshDepthMaterial) kenaBayang(s);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${ANGIN}`).replace('#include <begin_vertex>', 'float riak; vec3 transformed = position + tiup(position, riak);')
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>${daun ? '' : '\nfloat r0; tiup(position, r0); objectNormal = normalize(objectNormal + vec3(cos(r0) * angin.x * 2.2, 0., cos(r0) * angin.x * 1.2));'}`);
      if (daun) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
        .replace('#include <alphatest_fragment>', 'diffuseColor.a *= 1. + .32 * max(0., log2(length(fwidth(vMapUv)) * 2048.));\n#include <alphatest_fragment>'); // daun jauh tidak menipis
    };
    m.customProgramCacheKey = () => `angin${daun}`; return m;
  };
  mat.userData.bayangan = pasang(new THREE.MeshDepthMaterial({ map: mat.map, alphaTest: mat.alphaTest, side: THREE.DoubleSide }));
  return pasang(mat);
}

// ---- letak benda: [x, z, putar, skala, warna, y, miring]. Yang berada di z > 36 (sisi kamera utama) hanya tampak saat selebrasi ----
const PX = HALF_X + 4, PZ = HALF_Z + 3.4; // pagar bambu
const WARNA_MOTOR = [0xc01818, 0x1a1c20, 0x1c4fae, 0xe8e6e0, 0x7c1f8a, 0x138a5a, 0xd96a10, 0x34383e, 0xb30f2e, 0x0f6f8f];
const KURSI = [0xc4261f, 0x1f56b0, 0x1d8a4c, 0xe07a1a, 0xc4261f], UMBUL = [0xd8201c, 0xf2c21a, 0x1c8a3c, 0x1f5fc4, 0xee6a14, 0xf2efe6, 0x8a2a9a], TERPAL = [0xe8762c, 0x2f8f5a, 0x2f6fd0, 0xe8b830, 0xd84a3a, 0x3aa0b8];
const PAPAN_LAUT = [0x3fa9b8, 0xf4efe0, 0xef7d57, 0x6fc3b0, 0xf6c65b, 0x4f86c6, 0xf4efe0, 0xe9a0a8, 0x2f8f9a, 0xf2b66d], LAMBUNG = [0xd8322a, 0x1d6fb8, 0xf2b21c, 0x178a6a, 0xe8662a, 0x7a3a9a, 0x2aa0b0];
const TEMBOK = [0x7fc4b4, 0xe9d9a8, 0xeda9a0, 0xc9d8a8, 0xb9cfe8, 0xf0c98a, 0xf2efe2, 0xd9c4b0, 0xc8b8dc, 0xa8d4d8], GENTENG = [0xffffff, 0xe8dcd0, 0xd8c8b8, 0xc8b8a8];
export const TRIBUN = [[-30, -41.4, 0], [-19, -41.4, 0], [19, -41.4, 0], [30, -41.4, 0], ...[-14, 14].flatMap((z) => [[-61, z, Math.PI / 2], [61, z, -Math.PI / 2]])], POHON_PANJAT = [[-43.6, -44.6], [44.2, -44.8], [-63.6, -26]]; // penonton.js menaruh orang di sini
const WARUNG = [[-57, -48.6, 0.05, 4], [-47.6, -48.4, -0.03, 13], [40, -48.5, 0.04, 11], [50, -48.8, -0.05, 8], [13, -48.6, 0, 19], [-69.5, -34, 1.5, 17], [70, -30, -1.52, 22], [-22, 47.5, 3.1, 13], [20, 47.8, 3.2, 8]]; // angka terakhir: nomor spanduk namanya

// Gawang bambu yang tercabut: [laju menjauh, laju naik, putaran menurut sumbu x, y, z (rad/s)].
const LONTAR = { topan: [2.6, 9.5, 1.4, 5.2, -1.6], api: [5.2, 3.6, 0.2, 0.5, -2.5], seribu: [1.6, 4.2, 1.7, 1.1, -0.9], laser: [10, 2.2, 0, 0.15, -1.3], atom: [8, 11, 1.2, 1.5, -4.2], tapi: [4.6, 5, -0.4, 0.8, -3], hapi: [3.8, 2.6, 0.6, -0.6, -2.3], dewa: [6, 12.5, -1.6, 2.2, -5], listrik: [2.4, 5.4, 2.4, -0.7, -1.2] };
const SUDUT = [0, 2].flatMap((x) => [0, GOAL_H + 0.1].flatMap((y) => [-GOAL_HALF, GOAL_HALF].map((z) => [x, y, z]))), PUTARAN = new THREE.Euler(0, 0, 0, 'YXZ'), PJ = new THREE.Vector3();
function terlempar(n, dt) {
  const L = n.lempar; L.t += dt;
  if (L.t < L.setrum) { n.g.rotation.x = 0.03 * Math.sin(L.t * 97); n.g.rotation.z = 0.025 * Math.sin(L.t * 131); return; } // berkedut dialiri listrik dulu
  L.vy -= 9.8 * dt; L.x += L.vx * dt; L.y += L.vy * dt; L.z += L.vz * dt; L.ax += L.wx * dt; L.ay += L.wy * dt; L.az += L.wz * dt;
  PUTARAN.set(L.ax, L.ay, L.az); let rendah = Infinity; for (const c of SUDUT) rendah = Math.min(rendah, PJ.set(...c).applyEuler(PUTARAN).y);
  if (L.y + rendah < 0) { // menyentuh tanah: memantul sedikit, terseret, lalu rebah di sisi terdekat
    L.y = -rendah; if (L.vy < 0) L.vy *= -0.22; const g = Math.exp(-5 * dt), datar = (a) => Math.round(a / (Math.PI / 2)) * Math.PI / 2; L.vx *= g; L.vz *= g; L.wy *= g; for (const k of ['x', 'z']) { L['w' + k] = L['w' + k] * Math.exp(-3 * dt) + (datar(L['a' + k]) - L['a' + k]) * 14 * dt; }
  }
  n.g.position.set(n.side * (HALF_X + L.x), L.y, n.side * L.z); n.g.rotation.set(L.ax, (n.side > 0 ? 0 : Math.PI) + L.ay, L.az);
}

export function createKampung(gltf, scene, anisotropy, renderer, tema = ARENA[0]) {
  ARAH.set(...tema.matahari).normalize(); KABUT.set(tema.kabut); pasangKabut(); const pantai = tema.laut, kosong = (l) => (pantai ? l.filter(([, z]) => z > PANTAI + 1) : l); // di pesisir, sebelah sana pasir hanya ada laut
  const root = new THREE.Group(), dekat = new THREE.Group(), bentuk = {}, benda = new THREE.Object3D();
  for (const o of gltf.scene.children) { // titik 16 bit dikembalikan ke satuan meter
    const p = o.geometry.attributes.position, f = new Float32Array(p.count * 3), g = o.geometry;
    for (let i = 0; i < p.count; i++) f.set([p.getX(i) * o.scale.x + o.position.x, p.getY(i) * o.scale.x + o.position.y, p.getZ(i) * o.scale.x + o.position.z], i * 3);
    g.setAttribute('position', new THREE.BufferAttribute(f, 3)); g.computeBoundingSphere(); g.boundingBox = null; o.position.set(0, 0, 0); o.scale.setScalar(1);
    if (g.attributes.uv1) { g.setAttribute('angin', g.attributes.uv1); g.deleteAttribute('uv1'); }
    bentuk[o.name] = g;
  }
  const map = atlas(anisotropy), dasar = { map, vertexColors: true, alphaTest: 0.5, envMapIntensity: 0.55 };
  const diam = (m) => { m.onBeforeCompile = kenaBayang; m.customProgramCacheKey = () => 'diam'; return m; };
  const padat = diam(new THREE.MeshStandardMaterial({ ...dasar, roughness: 0.82 })), cat = diam(new THREE.MeshStandardMaterial({ ...dasar, roughness: 0.32, envMapIntensity: 0.9 }));
  const daun = berangin(new THREE.MeshStandardMaterial({ ...dasar, roughness: 0.75, side: THREE.DoubleSide, alphaToCoverage: true }), true), kain = berangin(new THREE.MeshStandardMaterial({ ...dasar, roughness: 0.9, side: THREE.DoubleSide }), false);
  const cetak = berangin(new THREE.MeshStandardMaterial({ map: spanduk(anisotropy, tema), roughness: 0.62, envMapIntensity: 0.5, side: THREE.DoubleSide }), false);
  const pasang = (m, induk) => { m.castShadow = m.receiveShadow = true; if (m.material.userData.bayangan) m.customDepthMaterial = m.material.userData.bayangan; induk.add(m); return m; };

  // Semua salinan digabung per bahan dan per petak 48 m: satu panggilan gambar per petak, dan petak di luar layar dilewati.
  const tumpuk = new Map();
  function tanam(nama, mat, letak, petak) {
    for (const [x, z, ry = 0, k = 1, warna, y = 0, rx = 0] of letak) {
      benda.position.set(x, y, z); benda.rotation.set(rx, ry, 0, 'YXZ'); benda.scale.setScalar(k); benda.updateMatrix();
      const kunci = [mat.id, z > 36, petak ?? [Math.round(x / 48), z < -70 ? 0 : z < -36 ? 1 : z < 8 ? 2 : 3]].join();
      if (!tumpuk.has(kunci)) tumpuk.set(kunci, { mat, induk: z > 36 ? dekat : root, isi: [] });
      tumpuk.get(kunci).isi.push([bentuk[nama], benda.matrix.clone(), warna === undefined ? null : new THREE.Color(warna)]);
    }
  }
  function gabung({ mat, induk, isi }) {
    let nv = 0, ni = 0; for (const [g] of isi) { nv += g.attributes.position.count; ni += g.index.count; }
    const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), uv = new Uint16Array(nv * 2), col = new Uint8Array(nv * 4), ang = new Float32Array(nv * 2), idx = new Uint32Array(ni), v = new THREE.Vector3(), N = new THREE.Matrix3();
    let o = 0, q = 0;
    for (const [g, m, c] of isi) {
      const { position: P, normal: L, uv: U, color: C, angin: A } = g.attributes; N.getNormalMatrix(m);
      for (let i = 0; i < P.count; i++) {
        const k = o + i; v.fromBufferAttribute(P, i).applyMatrix4(m).toArray(pos, k * 3);
        v.fromBufferAttribute(L, i).applyMatrix3(N).normalize(); nor[k * 4] = v.x * 127; nor[k * 4 + 1] = v.y * 127; nor[k * 4 + 2] = v.z * 127;
        uv[k * 2] = U.getX(i) * 65535; uv[k * 2 + 1] = U.getY(i) * 65535; if (A) { ang[k * 2] = A.getX(i); ang[k * 2 + 1] = A.getY(i); }
        col[k * 4] = C.getX(i) * (c ? c.r : 1) * 255; col[k * 4 + 1] = C.getY(i) * (c ? c.g : 1) * 255; col[k * 4 + 2] = C.getZ(i) * (c ? c.b : 1) * 255; col[k * 4 + 3] = 255;
      }
      for (let i = 0; i < g.index.count; i++) idx[q++] = g.index.getX(i) + o;
      o += P.count;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true)); g.setAttribute('color', new THREE.BufferAttribute(col, 4, true));
    if (mat === daun || mat === kain) g.setAttribute('angin', new THREE.BufferAttribute(ang, 2));
    g.setIndex(new THREE.BufferAttribute(idx, 1)); pasang(new THREE.Mesh(g, mat), induk);
  }

  root.add(dekat);
  scene.fog = new THREE.FogExp2(KABUT, tema.tebal);

  // ---- tanaman, rumah, kendaraan: letaknya acak berbiji, jadi selalu sama ----
  const goyah = (v, d = 1) => v + acak(d, -d), deret = (n, f) => Array.from({ length: n }, (_, i) => f(i, i / (n - 1)));
  const rumah = kosong([
    ...deret(13, (i) => [-78 + 13.2 * i, goyah(-63), acak(0.07, -0.07)]).filter(([x]) => x < 50 || x > 72), ...deret(11, (i) => [-72 + 14.4 * i, goyah(-79, 1.5), acak(0.1, -0.1)]),
    ...[-1, 1].flatMap((s) => deret(6, (i) => [s * goyah(79), -45 + 14 * i, s * (-Math.PI / 2 + acak(0.08, -0.08))])), ...deret(10, (i) => [-65 + 14.4 * i, goyah(63), Math.PI + acak(0.08, -0.08)]),
  ]).filter(([x, z], i) => !pantai || z > -60 || i % 2 === 0);
  rumah.forEach(([x, z, r], i) => { const n = (pantai ? i % 3 === 0 : i % 3) ? 'RumahA' : 'RumahB'; tanam(n, padat, [[x, z, r, 1, GENTENG[i % 4]]]); tanam(`${n}Cat`, padat, [[x, z, r, 1, (pantai ? PAPAN_LAUT : TEMBOK)[(i * 7) % 10]]]); });
  const palem = kosong([
    ...deret(15, (i, t) => [goyah(-86 + 172 * t, 3), goyah(-58.4, 0.8), acak(6), acak(1.0, 0.62)]), ...deret(14, (i, t) => [goyah(-88 + 176 * t, 4), goyah(-71, 1.5), acak(6), acak(1.2, 0.85)]), ...deret(10, (i, t) => [goyah(-90 + 180 * t, 6), goyah(-90, 3), acak(6), acak(1.25, 0.9)]),
    ...[-1, 1].flatMap((s) => deret(8, (i, t) => [s * goyah(69.5, 2), goyah(-42 + 74 * t, 3), acak(6), acak(1.15, 0.8)])), ...deret(11, (i, t) => [goyah(-70 + 140 * t, 4), goyah(53, 2.5), acak(6), acak(1.2, 0.85)]),
  ]);
  tanam('Kelapa', padat, palem); tanam('KelapaDaun', daun, palem);
  const pisang = [...deret(17, (i, t) => [goyah(-84 + 168 * t, 3), goyah(-57.8, 0.7), acak(6), acak(1.1, 0.75)]), ...[-1, 1].flatMap((s) => deret(7, (i, t) => [s * goyah(72.5), goyah(-38 + 70 * t, 3), acak(6), acak(1.15, 0.9)])), ...deret(10, (i, t) => [goyah(-60 + 120 * t, 4), goyah(56.5), acak(6), acak(1.15, 0.9)])];
  tanam('Pisang', daun, pisang);
  const pohon = [...POHON_PANJAT.map(([x, z], i) => [x, z, i * 2, 0.95]), [63.8, -22, 1, 1], [-34, -70, 1, 1], [8, -71, 3, 0.95], [36, -70.5, 4, 1.05], [-88, -58, 2, 1.1], [90, -56, 5, 1.05], [-70, 6, 2, 1.05], [71, 4, 4, 1], [-60, -88, 1, 1.1], [24, -91, 0, 1.1], [68, -89, 2, 1.1], [-48, 51, 1, 1], [-8, 52, 3, 1.05], [33, 51.5, 5, 0.95], [66, 47, 2, 1.1], [-70, 44, 2, 1.05]].filter(([, z]) => !pantai || z > -60);
  tanam('Pohon', padat, pohon); tanam('PohonDaun', daun, pohon);
  const rumpun = kosong([[-66, -52, 0, 0.95], [66, -50.5, 1, 1], [-5, -72, 2, 1.05], [50, -73, 3, 1], [-90, -30, 1, 1.1], [90, -20, 2, 1.1], [46, 56, 0, 1], [-34, 57, 4, 1]]);
  tanam('Rumpun', padat, rumpun); tanam('RumpunDaun', daun, rumpun);
  const jauh = deret(112, (i) => { const a = (i / 112) * 6.283 + acak(0.05), r = acak(215, 118); return [Math.sin(a) * r, -Math.cos(a) * r - 8, acak(6), acak(1.5, 0.8)]; }).filter(([, z]) => !pantai || z > -62); // lingkar pohon yang menutup cakrawala
  tanam('Jauh', padat, jauh.map((l) => l.slice(0, 4)), 'jauh'); tanam('JauhDaun', daun, jauh, 'jauh');
  const motor = [...deret(8, (i) => [7.6 + i * 1.1, goyah(-46.2, 0.2), -Math.PI / 2 + acak(0.25, -0.15)]), ...deret(6, (i) => [-39 + i * 1.12, goyah(-47, 0.2), -Math.PI / 2 + acak(0.25, -0.15)]), ...[-1, 1].flatMap((s) => deret(6, (i) => [s * goyah(66.5, 0.2), -12 + i * 1.15, acak(0.3, -0.1) + (s > 0 ? Math.PI : 0)])), ...deret(4, (i) => [2 + i * 1.2, 46, 1.6])];
  tanam('Motor', padat, motor); tanam('MotorCat', cat, motor.map((l, i) => [...l, 1, WARNA_MOTOR[(i * 3) % 10]]));
  tanam('Sepeda', padat, [[-41.6, -46.9, 0.5], [34.6, -47.2, 0.2], [60.4, -39, 2.2], [-60.5, -37.4, 1.8], [-65, 2, 1.4], [16.4, -46.4, 1.2]].map(([x, z, r]) => [x, z, r, 1, undefined, 0, -0.16]));
  tanam('Warung', padat, WARUNG.map((l) => l.slice(0, 3))); tanam('WarungKain', kain, WARUNG.map((l, i) => [...l.slice(0, 3), 1, [0xffffff, 0xbfd8ff, 0xd8ffc8, 0xffe0a0][i % 4]]));
  const gerobak = [[-52.4, -46.2, -0.12], [35.6, -45.6, 0.2], [45.2, -46.4, -0.1], [-66.8, -22, 1.45], [66.6, -34, -1.6], [-6, 45, 3]]; tanam('Gerobak', padat, gerobak); tanam('GerobakKain', kain, gerobak);
  const teduh = [[-38.4, -44.2, 0.05], [53.6, -43.6, -0.06], [-62.4, -4, 1.57], [62.4, 1, -1.57], [62.6, -30, -1.5], [38.6, -44.0, 0], [-9, 43.5, 3.1]]; tanam('TendaKecil', padat, teduh); tanam('TendaKecilKain', kain, teduh.map((l, i) => [...l, 1, TERPAL[i % 6]]));
  tanam('Tribun', padat, TRIBUN);
  const duduk = [[-2.2, -40.4, -1.5], [-1.3, -40.45, -1.65], [-0.4, -40.4, -1.5], [0.6, -40.45, -1.6], [1.5, -40.65, -1.2], ...WARUNG.slice(0, 5).flatMap(([x, z]) => [[x - 2.6, z + 3.2, goyah(-0.8)], [x + 2.7, z + 3, goyah(3.4)], [x + 3.3, z + 2.2, goyah(2.8)]]), ...deret(8, (i) => [-64 + 18 * i, -58.4, goyah(-1.5, 0.3)])];
  tanam('Kursi', padat, duduk.map(([x, z, r], i) => [x, z, r, 1, KURSI[i % 5]]));
  const umbul = [...deret(20, (i, t) => [-59 + 118 * t, -46]).filter(([x]) => Math.abs(x) > 8 && WARUNG.every(([w, z]) => z > 0 || Math.abs(x - w) > 3.3)), ...[-1, 1].flatMap((s) => deret(9, (i, t) => [s * 65, -33 + 66 * t])), ...deret(13, (i, t) => [-57 + 114 * t, 43.5])].map(([x, z], i) => [goyah(x, 0.5), goyah(z, 0.2), acak(0.5, -0.35), acak(1.12, 0.95), UMBUL[(i * 3) % 7]]);
  tanam('UmbulTiang', padat, umbul.map((l) => l.slice(0, 4))); tanam('Umbul', kain, umbul);
  // Pagar: 13 ruas di sisi panjang dan 9 di belakang gawang, searah jarum jam supaya tiangnya selalu bersambung.
  const pagar = [...deret(13, (i) => [-PX + (i + 0.5) * (2 * PX / 13), -PZ, 0]), ...deret(13, (i) => [-PX + (i + 0.5) * (2 * PX / 13), PZ, Math.PI])].map((l) => [...l, 2 * PX / 13 / 8.6]), samping = [-1, 1].flatMap((s) => deret(9, (i) => [s * PX, -PZ + (i + 0.5) * (2 * PZ / 9), -s * Math.PI / 2, 2 * PZ / 9 / 8.6]));
  tanam('Pagar', padat, pagar); tanam('Pagar', padat, samping);
  const pojok = [-1, 1].flatMap((s) => [-1, 1].map((t) => [s * HALF_X, t * HALF_Z, s > 0 ? 0.3 : 2.6, 1, 0xe0301e])); tanam('Pojok', padat, pojok.map((l) => l.slice(0, 4)), 'pojok'); tanam('PojokKain', kain, pojok, 'pojok');

  // Semak, gulma, dan daun kering ditebar di tempat yang tidak diinjak orang.
  const luar = (x, z) => Math.max(Math.abs(x) - PX, Math.abs(z) - PZ), hijau = (a, b, s, l, m) => new THREE.Color().setHSL(acak(a, b), s, acak(l, m)), liar = [];
  tanam('Semak', daun, deret(150, (i) => { const [x, z, r] = i < 100 ? rumah[i % Math.min(34, rumah.length)] : [goyah(0, 88), goyah(-70, 2), 0], d = i % 2 ? 4.2 : -4.4; return [x + Math.cos(r) * d + acak(1.2, -1.2), z - Math.sin(r) * d + acak(1, -1) + (i % 4 ? 0 : 3.4), acak(6), acak(1.9, 0.9), hijau(0.27, 0.19, 0.45, 0.62, 0.42)]; }));
  while (liar.length < 900) { const x = goyah(0, 84), z = acak(48, -72), d = luar(x, z); if ((d > -0.25 && d < 0.3) || (d > 9 && Math.abs(z - JALAN) > 3.6)) liar.push([x, z, acak(6), acak(1.4, 0.6), hijau(0.22, 0.13, 0.35, 0.85, 0.5)]); }
  tanam('Liar', daun, liar); tanam('Kering', daun, deret(700, (i) => { const [x, z] = pohon[i % 7], r = acak(10) * acak(1, 0.2), a = acak(6.283); return [x + Math.cos(a) * r, z + Math.sin(a) * r, acak(6), acak(1.5, 0.7), hijau(0.12, 0.05, 0.5, 0.75, 0.35), 0.002]; }));
  if (pantai) {
    Object.assign(bentuk, bentukPesisir()); // perahu di antara rumah, di pasir, dan di laut
    const darat = [[-71, -62, 0.35], [-45, -61.4, -0.25], [-19, -62.2, 0.3], [6, -61.6, -0.35], [33, -62, 0.25], [-58, -71, 1.2], [-30, -72, 1.45], [-4, -70.6, 1.75], [20, -71.6, 1.3], [44, -71, 1.7], [66, -70, 1.4]], air = [[-29, -92, 0.3], [-12, -101, -0.4], [14, -93, 0.2], [40, -108, 0.5], [-66, -112, -0.2], [78, -128, 0.1], [2, -150, 0.6], [-110, -170, 0.3]], semua = [...darat.map((l, i) => [...l, 1, LAMBUNG[i % 7], 0.12, i % 2 ? 0.05 : -0.05]), ...air.map((l, i) => [...l, 1.1, LAMBUNG[(i * 3 + 1) % 7], -0.35])];
    tanam('Perahu', padat, semua.map((l) => [...l.slice(0, 4), undefined, ...l.slice(5)])); tanam('PerahuCat', cat, semua); tanam('PerahuLayar', kain, semua.filter((_, i) => i % 3 !== 1).map((l) => [...l.slice(0, 4), LAMBUNG[(Math.abs(Math.round(l[0])) * 5) % 7], ...l.slice(5)]));
    tanam('Mercusuar', padat, [[72, -98]], 'statis'); tanam('Dermaga', padat, [[-21, -74]], 'statis'); tanam('Para', padat, [[-64, -57.6], [-34, -57.4], [-10, -57.8, 0.1], [18, -57.5], [44, -57.6, -0.1], [27, -66, 1.4], [-38, -67, 1.5]]);
    root.add(lampuGantung(5.6, -PZ - 6.4, 60), laut(tema, ARAH, waktu));
  }
  tanam('Statis', padat, [[0, 0]], 'statis'); tanam('StatisKain', kain, [[0, 0]], 'statis');
  tumpuk.forEach(gabung);

  // ---- spanduk: [cetakan, x, y, z, lebar, putar]; dekat = sisi kamera utama ----
  function kainCetak(daftar, induk) {
    const pos = [], uv = [], ang = [], idx = [], NU = 16, NV = 3, v = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
    for (const [s, x, y, z, lebar, ry = 0, goyang = 1] of daftar) {
      const [sx, sy, sw, sh] = SPANDUK[s], tinggi = (lebar * sh) / sw, o = pos.length / 3, f = acak(1);
      for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
        const a = i / NU, b = j / NV, t = Math.sin(a * Math.PI), kendur = tinggi * 0.07 * t * (1 - b * 0.4) + 0.012 * Math.sin(a * 41 + f * 9);
        v.set((a - 0.5) * lebar * (1 - 0.012 * b * t), y + (0.5 - b) * tinggi - kendur * goyang, goyang * (0.03 * Math.sin(a * 23 + b * 2 + f * 20) * t + 0.015 * Math.sin(a * 57 + b * 5))).applyAxisAngle(Y, ry); pos.push(v.x + x, v.y, v.z + z);
        uv.push((sx + a * sw) / SPANDUK_UKURAN[0], (sy + b * sh) / SPANDUK_UKURAN[1]); ang.push(goyang * 0.09 * t ** 0.7 * (0.25 + 0.75 * b) * Math.min(tinggi / 0.62, 2), f);
        if (i < NU && j < NV) { const q = o + j * (NU + 1) + i; idx.push(q, q + NU + 1, q + 1, q + 1, q + NU + 1, q + NU + 2); }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('angin', new THREE.Float32BufferAttribute(ang, 2)); g.setIndex(idx); g.computeVertexNormals();
    pasang(new THREE.Mesh(g, cetak), induk);
  }
  const iklan = 6.7, lepas = 0.13;
  kainCetak([[0, 0, 5.35, -PZ - 5.02, 15], [12, 0, 2.38, -PZ - 0.49, 3.5], ...[21, 2, 16, 3, 26, 5, 9, 14, 6, 18, 7, 25, 1].map((s, i) => [s, (i - 6) * (2 * PX / 13), 0.52, -PZ + lepas, iklan]),
    ...[[10, 20, 23, 4, 15, 24, 8], [11, 22, 17, 13, 19, 2, 21]].flatMap((d, k) => d.map((s, i) => [s, (k ? 1 : -1) * (PX - lepas), 0.52, (i - 3) * (2 * PZ / 9), iklan, (k ? -1 : 1) * Math.PI / 2])),
    ...[-1, 1].map((s, i) => [27 + i, s * 10.4, 3.05, -PZ - 5.14, 4.6, 0, 0]), ...WARUNG.slice(0, 7).map(([x, z, r, s]) => [s, x + Math.sin(r) * 2.7, 2.62, z + Math.cos(r) * 2.7, 4.4, r])], root);
  kainCetak([5, 14, 8, 1, 18, 6, 24, 3, 16, 11].map((s, i) => [s, (i - 4.5) * 2 * (PX / 13) * 1.25, 0.52, PZ - lepas, iklan, Math.PI]), dekat);

  // ---- matahari: benda diam dibayangkan sekali ke satu peta besar; peta kecil hanya untuk yang bergerak dan gawang ----
  const surya = (lebar, tinggi, x, z) => { // kotak bayangan (meter, dilihat dari matahari) berpusat di (x, z)
    const l = new THREE.DirectionalLight(...tema.sinar), k = l.shadow.camera; l.castShadow = true; l.target.position.set(x, 0, z); l.position.copy(l.target.position).addScaledVector(ARAH, 120);
    Object.assign(k, { left: -lebar / 2, right: lebar / 2, top: tinggi / 2, bottom: -tinggi / 2, near: 10, far: 230 }); return l;
  };
  const panggang = new THREE.Scene(), tetap = surya(208, 128, 0, -16); tetap.shadow.mapSize.set(RINGAN ? 2048 : 4096, RINGAN ? 1280 : 2560); tetap.shadow.bias = -0.0002;
  panggang.add(root, tetap, tetap.target); renderer.render(panggang, new THREE.PerspectiveCamera(1, 1, 0.1, 0.2));
  DIAM.bayangDiam.value = tetap.shadow.map.depthTexture; DIAM.matriksDiam.value.copy(tetap.shadow.matrix);
  root.traverse((m) => { m.castShadow = false; });
  const sun = surya(86, 53.7, 0, 0); sun.shadow.mapSize.set(2048, 1280);
  const kubah = langit(tema); root.add(kubah, sun, sun.target, new THREE.HemisphereLight(...tema.langit));

  // ---- gawang dan jaring ----
  const kayu = diam(padat.clone()); kayu.bumpMap = map; kayu.bumpScale = 1.2; kayu.roughness = 0.68;
  const benang = new THREE.MeshStandardMaterial({ vertexColors: true, alphaMap: jaring(), transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.9, envMapIntensity: 0.6, emissive: 0x2e2820 });
  const nets = [-1, 1].map((side) => {
    const net = new THREE.Mesh(bentuk.Net.clone(), benang), g = new THREE.Group(); g.position.x = side * HALF_X; g.rotation.y = side > 0 ? 0 : Math.PI; root.add(g);
    pasang(new THREE.Mesh(bentuk.Goal, kayu), g); net.receiveShadow = true; g.add(net);
    g.rotation.order = 'YXZ'; return { g, lempar: null, mesh: net, side, rest: net.geometry.attributes.position.array.slice(), t: 9, y: 0, z: 0, power: 0 };
  });

  const kanan = new THREE.Vector3(ARAH.z, 0, -ARAH.x).normalize(), atas = new THREE.Vector3().crossVectors(ARAH, kanan), titik = new THREE.Vector3();
  let siaran = true;
  return {
    root, sun, langit: kubah, arah: ARAH,
    hideNear(on, luas = on) { // luas: bayangan menutupi separuh lapangan (kamera siaran dan kamera mata), bukan hanya sekitar pelaku
      dekat.visible = !on; if (siaran === luas) return;
      siaran = luas; const [w, h] = luas ? [86, 53.7] : [36, 22.5]; Object.assign(sun.shadow.camera, { left: -w / 2, right: w / 2, top: h / 2, bottom: -h / 2 }); sun.shadow.camera.updateProjectionMatrix();
    },
    // Peta bayangan mengikuti titik pandang (x, z), digeser per titik peta supaya tepi bayangan tidak merayap.
    follow(x, z) {
      const k = sun.shadow.camera, { x: nx, y: ny } = sun.shadow.mapSize, tu = (k.right - k.left) / nx, tv = (k.top - k.bottom) / ny;
      if (siaran) z = 0.4 * z - 17; // bidang yang tampak di siaran membentang jauh ke seberang titik pandang; kotak 86 x 53,7 m memuatnya untuk semua letak kamera
      titik.set(x, 0, z); const u = titik.dot(kanan), v = titik.dot(atas);
      sun.target.position.copy(titik).addScaledVector(kanan, Math.round(u / tu) * tu - u).addScaledVector(atas, Math.round(v / tv) * tv - v); sun.position.copy(sun.target.position).addScaledVector(ARAH, 120);
      sun.shadow.bias = -tu * 0.006; sun.shadow.normalBias = tu; sun.shadow.radius = siaran ? 1.2 : 2;
    },
    jaring(sisi) { for (const n of nets) n.mesh.visible = n.side !== sisi; }, // kamera mistar berdiri di dalam gawang
    hitNet(ball) { const n = nets[ball.x > 0 ? 1 : 0]; Object.assign(n, { t: 0, y: ball.y, z: ball.z * n.side, power: Math.min(Math.abs(ball.vx) / 20, 1.2) }); },
    // Gol dari jurus mencabut gawangnya; caranya menurut jenis jurus. pulihkan() memasangnya kembali.
    hempasGawang(sisi, jenis) {
      const n = nets[sisi > 0 ? 1 : 0], [vx, vy, wx, wy, wz] = LONTAR[jenis] || LONTAR.api; n.lempar = { x: 0, y: 0, z: 0, ax: 0, ay: 0, az: 0, vx, vy, vz: jenis === 'topan' ? 2.5 : 0.6, wx, wy, wz, t: 0, setrum: jenis === 'listrik' ? 0.9 : 0 };
    },
    pulihkan() { for (const n of nets) if (n.lempar) { n.lempar = null; n.g.position.set(n.side * HALF_X, 0, 0); n.g.rotation.set(0, n.side > 0 ? 0 : Math.PI, 0); } },
    update(dt, time) {
      waktu.value = time; for (const n of nets) if (n.lempar) terlempar(n, dt);
      for (const n of nets) {
        if (n.t > 3) continue;
        n.t += dt;
        // Dorongan mengikuti bola, lalu ayunan teredam yang merambat ke seluruh jaring.
        const a = n.mesh.geometry.attributes.position, p = a.array, push = 0.55 * n.power * Math.exp(-n.t * 1.6) * Math.min(n.t * 14, 1), done = n.t > 3;
        for (let i = 0; i < p.length; i += 3) {
          const x = n.rest[i], y = n.rest[i + 1], z = n.rest[i + 2], d = Math.hypot(y - n.y, z - n.z), free = Math.min(x / 0.6, 1) * Math.min(y / 0.3, 1);
          const w = done ? 0 : push * free * (Math.exp(-d * d * 1.3) * (0.55 + 0.45 * Math.cos(n.t * 9)) + 0.22 * Math.sin(d * 4 - n.t * 15) * Math.exp(-d * 0.7));
          p[i] = x + w; p[i + 1] = y + w * 0.12; p[i + 2] = z + (Math.abs(z) > GOAL_HALF - 0.05 ? Math.sign(z) * w * 0.3 : 0);
        }
        a.needsUpdate = true;
        n.mesh.geometry.computeVertexNormals();
      }
    },
  };
}
