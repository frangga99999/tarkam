// Lapangan kampung: rumput kering, tanah gundul, dan garis kapur. Letak bagian gundul dihitung sekali
// di sini (dustAt) lalu disimpan sebagai peta, jadi shader, helai rumput, dan debu memakai data yang sama.
import * as THREE from 'three';
import { RINGAN } from './ringan.js';
import { HALF_X, HALF_Z, BOX_X, BOX_Z, SIX_X, SIX_Z, SPOT, CIRCLE } from './game.js';

const dadu = (() => { let s = 77; return Float32Array.from({ length: 65536 }, () => (s = (s * 16807) % 2147483647) / 2147483647); })();
// Derau halus 0..1 yang berulang setiap p satuan (p paling besar 256).
function noise(x, y, p = 256) {
  const xi = Math.floor(x), yi = Math.floor(y), a = ((xi % p) + p) % p, b = ((yi % p) + p) % p, c = (a + 1) % p, d = (b + 1) * 256 % (p * 256), e = b * 256;
  let u = x - xi, v = y - yi; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v);
  const t = dadu[e + a], s = dadu[d + a];
  return (t + (dadu[e + c] - t) * u) * (1 - v) + (s + (dadu[d + c] - s) * u) * v;
}
const ramp = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const bump = (x, w) => Math.exp(-(x / w) * (x / w));
export const JALAN = -53; // z sumbu jalan tanah di belakang warung
const RUMAH = [[-62, 78], [64, 60]]; // halaman rumah: z, setengah panjang

// Seberapa gundul tanah di (x, z): 0 rumput lebat, 1 tanah berdebu.
export function dustAt(x, z) {
  const ax = Math.abs(x), az = Math.abs(z), g = HALF_X - ax, n = noise(x * 0.17 + 9, z * 0.17) * 0.26 + noise(x * 0.42 + 9, z * 0.42) * 0.26 + noise(x * 1.3, z * 1.3 + 5) * 0.27 + noise(x * 3.4 + 50, z * 3.4) * 0.21;
  // Mulut gawang, titik penalti, lingkaran tengah, lorong tengah, lalu jalur sayap dan hakim garis.
  let w = 0.16 + 0.95 * bump(g - 0.8, 4.2) * bump(z, 5.2) + 0.30 * bump(g - 5.5, 4.5) * bump(z, 9) + 0.55 * bump(Math.hypot(g - SPOT, z), 1.7) + 0.72 * bump(Math.hypot(x, z * 1.12), 4.6)
    + 0.34 * bump(z + 3 * Math.sin(x * 0.11), 7) * ramp(46, 26, ax) + 0.46 * bump(az - HALF_Z + 0.9, 1.5) * (0.45 + 0.55 * ramp(48, 30, ax)) + 0.16 * bump(az - 22, 4) * ramp(44, 30, ax);
  const out = Math.max(az - HALF_Z, ax - HALF_X); // tempat penonton berdiri: tanah padat terinjak
  if (out > 0) {
    w = Math.max(w * ramp(2.6, 0, out), 0.24 + 0.64 * ramp(1.6, 4, out) * ramp(17, 9, out));
    const rut = z - JALAN + 1.1 * Math.sin(x * 0.045); // jalan: dua alur roda, rumput di tengahnya
    w = Math.max(w, ramp(3.4, 2.5, Math.abs(rut)) * (1 - 0.5 * bump(rut, 0.5)));
    for (const [hz, hx] of RUMAH) w = Math.max(w, 0.72 * ramp(9, 4, Math.abs(z - hz)) * ramp(hx + 12, hx, ax));
    w = Math.max(w, 0.72 * ramp(10, 5, Math.abs(ax - 74)) * ramp(44, 34, Math.abs(z + 8)));
  }
  return ramp(0.12, 0.98, w * (0.3 + 1.35 * n));
}

const MAP = { x: -96, z: -88, w: 192, h: 168, px: 6 }; // wilayah peta (meter) dan titik per meter
let shared; // peta + derau dibuat sekali, dipakai tanah dan helai rumput
export function maps() {
  if (shared) return shared;
  const W = MAP.w * MAP.px, H = MAP.h * MAP.px, d = new Uint8Array(W * H * 4), hill = new Float32Array(W * H);
  for (let j = 0, i = 0; j < H; j++) for (let k = 0; k < W; k++, i++) {
    const x = MAP.x + (k + 0.5) / MAP.px, z = MAP.z + (j + 0.5) / MAP.px;
    hill[i] = noise(x * 0.5, z * 0.5 + 40) * 0.12 + noise(x * 1.9 + 30, z * 1.9) * 0.035;
    // Genangan dangkal di luar garis dan di jalan.
    const wet = Math.max(...PUDDLES.map(([px, pz, r]) => 1 - Math.hypot((x - px) * 0.62, z - pz) / r)) + (noise(x * 1.1 + 3, z * 1.1) - 0.5) * 0.55 + (noise(x * 4, z * 4) - 0.5) * 0.12;
    // Matahari rendah dari kiri depan: lereng yang menghadapnya lebih terang.
    const lit = i > W && k ? (hill[i] - hill[i - 1]) * 0.61 * MAP.px - (hill[i] - hill[i - W]) * 0.54 * MAP.px : 0;
    const tone = 0.5 + (noise(x * 0.17 + 70, z * 0.17) - 0.5) * 0.5 + (noise(x * 0.8, z * 0.8 + 90) - 0.5) * 0.3 + lit * 1.6;
    d[i * 4] = dustAt(x, z) * 255; d[i * 4 + 1] = Math.max(0, Math.min(1, tone)) * 255; d[i * 4 + 2] = Math.max(0, Math.min(1, wet * 0.9 + 0.35)) * 255; d[i * 4 + 3] = Math.max(0, Math.min(1, (noise(x * 0.075 + 20, z * 0.075) - 0.5) * 1.1 + (noise(x * 0.31, z * 0.31 + 60) - 0.5) * 0.7 + 0.5)) * 255;
  }
  const peta = new THREE.DataTexture(d, W, H);
  Object.assign(peta, { magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true });
  const N = 256, q = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N * 4; i++) {
    const c = i & 3, x = (i >> 2) % N / N, y = (i >> 2) / N / N;
    q[i] = 255 * (noise(x * 8 + c * 16, y * 8, 8) * 0.5 + noise(x * 32, y * 32 + c * 32, 32) * 0.3 + noise(x * 64 + c * 64, y * 64, 64) * 0.2);
  }
  const derau = new THREE.DataTexture(q, N, N);
  Object.assign(derau, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, needsUpdate: true });
  return (shared = { peta: { value: peta }, derau: { value: derau } });
}
const PUDDLES = [[-53.9, -36.0, 1.0], [31, -35.9, 0.8], [55, 13, 0.9], [-54.9, 24, 1.0], [-14, 36.1, 0.9], [12, -52.4, 1.5], [-44, -51.2, 1.7], [40, -52.6, 1.3]]; // x, z, jari-jari

// Bayangan benda diam (rumah, pohon, pagar): dipanggang sekali oleh kampung.js, lalu dibaca semua bahan di sini.
export const DIAM = { bayangDiam: { value: null }, matriksDiam: { value: new THREE.Matrix4() } };
export function kenaBayang(s) {
  if (RINGAN) s.fragmentShader = `#define TEDUH\n${s.fragmentShader}`;
  Object.assign(s.uniforms, DIAM);
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 matriksDiam; varying vec3 vDiam;')
    .replace('#include <project_vertex>', '#include <project_vertex>\nvDiam = (matriksDiam * modelMatrix * vec4(transformed + objectNormal * .07, 1.)).xyz;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2DShadow bayangDiam; varying vec3 vDiam;
      float teduhDiam(){ if (abs(vDiam.x - .5) > .498 || abs(vDiam.y - .5) > .498) return 1.; ${RINGAN ? 'return texture(bayangDiam, vDiam);' : ''} vec2 t = .75 / vec2(textureSize(bayangDiam, 0)); return .25 * (texture(bayangDiam, vDiam + vec3(-t.x, -t.y * .4, 0.)) + texture(bayangDiam, vDiam + vec3(t.x * .4, -t.y, 0.)) + texture(bayangDiam, vDiam + vec3(t.x, t.y * .4, 0.)) + texture(bayangDiam, vDiam + vec3(-t.x * .4, t.y, 0.))); }`)
    .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('? getShadow( directionalShadowMap[ i ]', '? teduhDiam() * getShadow( directionalShadowMap[ i ]'));
}

const f2 = (v) => v.toFixed(2);
const PITCH_GLSL = /* glsl */`
uniform sampler2D peta, derau;
vec4 petaAt(vec2 p){ return texture2D(peta, (p - vec2(${MAP.x}., ${MAP.z}.)) / vec2(${MAP.w}., ${MAP.h}.)); }
const vec2 HALF = vec2(${f2(HALF_X)}, ${f2(HALF_Z)});
// Garis Law 1, lebar 12 cm, diukur dari sisi luarnya. f: lebar satu piksel di tanah menurut x dan z.
// Tiap garis paling tipis 1,5 piksel, jadi garis jauh tetap terbaca dan tidak berkedip.
float tebal(float d, float w, float f){ return 1. - smoothstep(-.55, .55, (d - max(w, f * .75)) / max(f, .012)); }
#define UJUNG(d) (9. * step(0., d))
float bundar(vec2 q, float r, float w, vec2 f){ float l = length(q); return tebal(abs(l - r), w, length(f * q) / max(l, .01)); }
float garisKapur(vec2 p, float w, vec2 f){
  vec2 a = abs(p), g = vec2(HALF.x - a.x, a.y);              // g.x: jarak dari garis gawang
  if (a.x > HALF.x + .3 || a.y > HALF.y + .3) return 0.;
  // Ujung ruas dipotong keras (UJUNG): di sana selalu ada garis lain yang menutupnya.
  float dx = min(abs(g.x - .06), a.x), dz = abs(a.y - HALF.y + .06);
  dx = min(dx, min(abs(g.x - ${f2(BOX_X - 0.06)}) + UJUNG(a.y - ${f2(BOX_Z)}), abs(g.x - ${f2(SIX_X - 0.06)}) + UJUNG(a.y - ${f2(SIX_Z)})));
  dz = min(dz, min(abs(a.y - ${f2(BOX_Z - 0.06)}) + UJUNG(g.x - ${f2(BOX_X)}), abs(a.y - ${f2(SIX_Z - 0.06)}) + UJUNG(g.x - ${f2(SIX_X)})));
  dx += UJUNG(a.y - HALF.y); dz += UJUNG(-g.x);
  float c = max(tebal(dx, w, f.x), tebal(dz, w, f.y));
  vec2 s = g - vec2(${f2(SPOT)}, 0.);
  c = max(c, bundar(p, ${f2(CIRCLE - 0.06)}, w, f)); c = max(c, tebal(min(length(p), length(s)), w * 2., max(f.x, f.y)));
  if (g.x > ${f2(BOX_X - 0.06)}) c = max(c, bundar(s, ${f2(CIRCLE - 0.06)}, w, f));
  return g.x > 0. && a.y < HALF.y ? max(c, bundar(HALF - a, .94, w, f)) : c;
}
// Garis kapur ditabur tangan: goyah, tebal-tipis, menipis di tanah yang sering diinjak, dan terbawa sepatu ke sekitarnya.
float kapur(vec2 p, float gundul, vec4 lo, vec4 hi, float serat, vec2 f){
  vec2 q = p + (textureLod(derau, p * .035, 3.).ba - .5) * .34 + (textureLod(derau, p * .11, 3.).rg - .5) * .08 + (hi.ba - .5) * .02;
  float w = .060 + (lo.g - .5) * .03 + (hi.r - .5) * .04 - (.4 - serat) * .04;
  float hilang = smoothstep(.46, .80, gundul * .30 + hi.g * .55 + (lo.r - .5) * .7 + (.35 - serat) * .25);
  return max(garisKapur(q, w, f) * mix(1., .30, hilang), garisKapur(q, .20, max(f, .16)) * .20 * smoothstep(.35, .8, hi.b + (serat - .4) * .4));
}`;

const patch = (m, fn) => { m.onBeforeCompile = (s) => { Object.assign(s.uniforms, maps()); fn(s); kenaBayang(s); }; m.customProgramCacheKey = () => m.name; return m; };

// color & normal: { rumput, tanah }. Tekstur *_nh menyimpan normal di RG dan ketinggian di B.
export function createPitch(color, normal, anisotropy, tema = {}) {
  const v3 = (a) => `vec3(${a.map((n) => n.toFixed(3))})`, pasir = tema.tanah;
  color.rumput.colorSpace = color.tanah.colorSpace = THREE.SRGBColorSpace;
  for (const t of [color.rumput, color.tanah, normal.rumput, normal.tanah]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = t === color.rumput ? Math.min(anisotropy, 8) : 4; }
  const mat = patch(new THREE.MeshStandardMaterial({ name: 'tanah', roughness: 0.93, envMapIntensity: 0.5 }), (s) => {
    Object.assign(s.uniforms, { rumputC: { value: color.rumput }, tanahC: { value: color.tanah }, rumputN: { value: normal.rumput }, tanahN: { value: normal.tanah } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 pw;').replace('#include <begin_vertex>', '#include <begin_vertex>\npw = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${PITCH_GLSL}\nvarying vec2 pw; uniform sampler2D rumputC, tanahC, rumputN, tanahN;`)
      .replace('#include <map_fragment>', /* glsl */`
      const mat2 PUTAR = mat2(.80, .60, -.60, .80);
      vec4 M = petaAt(pw), lo = texture2D(derau, pw * .06), hi = texture2D(derau, pw * .41);
      // Dua sampel dengan putaran berbeda supaya pengulangan ubin tidak terlihat.
      vec2 ug = vec2(pw.x, -pw.y) / 1.6, ut = vec2(pw.x, -pw.y) / 2.4, ug2 = PUTAR * ug * .83 + .37;
      float pilih = smoothstep(.40, .60, hi.r * .6 + lo.g * .4);
      vec3 rc = mix(texture2D(rumputC, ug).rgb, texture2D(rumputC, ug2).rgb, pilih), tc = texture2D(tanahC, ut).rgb * (.45 + 1.9 * texture2D(tanahC, PUTAR * ut * .29).g);
      vec3 rn = texture2D(rumputN, ug).rgb, rn2 = texture2D(rumputN, ug2).rgb, tn = texture2D(tanahN, ut).rgb;
      rn = vec3(mix(rn.xy - .5, (rn2.xy - .5) * PUTAR, pilih), mix(rn.b, rn2.b, pilih));
      // Helai yang tinggi bertahan lebih lama di tepi bagian gundul.
      float gundul = M.r + (hi.g - .5) * .5, k = smoothstep(-.20, .24, gundul * 1.12 - .30 - rn.b * .60 + tn.b * .12);
      float terang = mix(.68, 1.32, M.g);
      vec3 rumput = rc * mix(vec3(1.12, .92, .70), vec3(.62, .86, .50), smoothstep(.30, .62, mix(lo.r, M.a, .72) + (M.g - .5) * .3 - gundul * .22)) * terang${pasir ? ` * ${v3(tema.rumput)}` : ''};
      // Jalur potong rumput selebar 5,25 m, samar dan pudar di tempat yang gundul.
      float jalur = smoothstep(-.35, .35, sin((${tema.jalur ?? 'pw.x'} + (lo.b - .5) * 1.2) * .5984)) - .5; if (abs(pw.x) < HALF.x && abs(pw.y) < HALF.y) rumput *= vec3(1.) + vec3(.34, .25, .14) * jalur * smoothstep(.75, .30, gundul);
      vec3 tanah = tc * mix(vec3(.88, .72, .54), vec3(1.16, 1.04, .82), mix(lo.b, M.a, .5)) * mix(1., terang, .7);
      ${pasir ? `tanah = mix(vec3(dot(tanah, vec3(.3, .5, .2))) * 1.5, tanah, .25) * ${v3(pasir)}; k = max(k, smoothstep(-60., -68., pw.y + lo.r * 6.)); // pasir pantai` : ''}
      diffuseColor.rgb = mix(rumput, tanah, k);
      // Sawah di luar kampung: petak berpematang, umur padinya berbeda-beda.
      float sawah = ${pasir ? 'min(pw.y + 66., ' : '('}max(max(-88. - pw.y, pw.y - 76.), abs(pw.x) - 92.)) + (lo.r - .5) * 6.;
      if (sawah > 0.) {
        vec2 s = mat2(.97, .24, -.24, .97) * pw + (lo.ba - .5) * 7.; s.x += floor(s.y / 7.) * 5.3;
        vec2 petak = floor(s / vec2(16., 7.)), f = abs(fract(s / vec2(16., 7.)) - .5) * vec2(16., 7.);
        float umur = fract(sin(dot(petak, vec2(12.9, 78.2))) * 43758.5), tepi = min(8. - f.x, 3.5 - f.y);
        vec3 padi = mix(vec3(.10, .23, .03), vec3(.46, .36, .07), smoothstep(.45, .95, umur)) * (.55 + .9 * hi.r) * (.8 + .4 * M.g);
        diffuseColor.rgb = mix(diffuseColor.rgb * .8, padi, smoothstep(.30, .65, tepi)); k = 0.;
      }
      float serat = mix(rn.b + .15, tn.b, k), putih = kapur(pw, M.r, lo, hi, serat, fwidth(pw));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86, .85, .80), putih);
      float basah = smoothstep(.36, .66, M.b), air = smoothstep(.70, .74, M.b + (tn.b - .5) * .06);
      diffuseColor.rgb = mix(diffuseColor.rgb * mix(1., .42, basah), vec3(.085, .055, .032), air);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(roughness, .55, basah), .95, air);')
      .replace('#include <normal_fragment_maps>', /* glsl */`
      vec2 nm = mix(rn.xy * 1.5, (tn.xy - .5) * 2.6, k) * (1. - putih * .5) * (1. - air);
      normal = normalize((viewMatrix * vec4(nm.x, 1., -nm.y, 0.)).xyz);`)
      .replace('#include <opaque_fragment>', /* glsl */`
      // Genangan: dari kamera rendah yang terpantul adalah pagar dan pohon yang gelap, dari atas langit sore.
      float naik = dot(normalize(vViewPosition), viewMatrix[1].xyz) + (hi.g - .5) * .10;
      outgoingLight = mix(outgoingLight, mix(vec3(.050, .045, .038), vec3(.085, .110, .140), smoothstep(.10, .36, naik)) * (.55 + .9 * smoothstep(.35, .65, lo.g * .6 + hi.a * .4)), air * .75);
      #include <opaque_fragment>`);
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200).rotateX(-Math.PI / 2), mat);
  mesh.receiveShadow = true; mesh.renderOrder = 0.5; // sesudah kampung, warga, dan pemain, sebelum langit: tanah di balik benda lain tidak perlu dihitung
  return mesh;
}

// Helai rumput 3D, hanya dipakai saat kamera rendah: satu petak yang mengikuti kamera, jarang di tanah gundul.
export function createBlades(patchSize = 9, tufts = 42000) {
  const geo = new THREE.InstancedBufferGeometry(), v = [], up = [];
  for (let i = 0; i < 6; i++) {
    const a = Math.random() * 6.283, r = Math.random() * 0.035, w = 0.003, h = 0.02 + Math.random() * 0.028, l = 0.012 + Math.random() * 0.03;
    const x = Math.cos(a * 3) * r, z = Math.sin(a * 5) * r, c = Math.cos(a), s = Math.sin(a);
    v.push(x - s * w, 0, z + c * w, x + s * w, 0, z - c * w, x + c * l, h, z + s * l);
    up.push(0, 0, 1);
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  geo.setAttribute('tip', new THREE.Float32BufferAttribute(up, 1));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(v.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const off = new Float32Array(tufts * 3);
  for (let i = 0; i < tufts; i++) off.set([Math.random() * patchSize, Math.random() * patchSize, Math.random()], i * 3);
  geo.setAttribute('seed', new THREE.InstancedBufferAttribute(off, 3));
  geo.instanceCount = tufts;
  const uniforms = { center: { value: new THREE.Vector2() } };
  const mat = patch(new THREE.MeshStandardMaterial({ name: 'blades', side: THREE.DoubleSide, roughness: 0.8, envMapIntensity: 0.4 }), (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${PITCH_GLSL}
      attribute vec3 seed; attribute float tip; uniform vec2 center; varying vec3 vBlade;`)
      .replace('#include <begin_vertex>', /* glsl */`
      float S = ${patchSize.toFixed(1)}; vec2 o = mod(seed.xy - center, S) - S * .5 + center;
      vec4 M = petaAt(o), lo = texture2D(derau, o * .06), hi = texture2D(derau, o * .41);
      float a = seed.z * 6.283, gundul = M.r + (hi.g - .5) * .34, acak = fract(seed.z * 91.7);
      float fade = (1. - smoothstep(S * .36, S * .5, length(o - center))) * smoothstep(0., .12, .62 - gundul * .9 + (acak - .5) * .5) * step(M.b, .6) * (.7 + acak * .7);
      vec3 transformed = position * vec3(1., fade, 1.);
      transformed.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * transformed.xz * step(.01, fade) + o;
      vec3 g = mix(vec3(.12, .15, .03), vec3(.40, .33, .14), smoothstep(.25, .75, acak * .7 + gundul * .5 + (.5 - lo.r) * .6)) * mix(.65, 1.35, M.g) * mix(.35, 1.05, tip);
      vBlade = mix(g, vec3(.80, .79, .74) * (.4 + .6 * tip), kapur(o, M.r, lo, hi, .4, vec2(.01)) * .8);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBlade;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vBlade;')
      // Normal selalu menghadap atas, supaya sisi belakang helai tidak menghitam.
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.visible = false;
  mesh.userData.center = uniforms.center.value;
  return mesh;
}
