// Warga yang menonton: kartu berdiri dari atlas render Blender, posenya dipilih dan digerakkan di shader.
import * as THREE from 'three';
import { RINGAN } from './ringan.js';
import { HALF_X, attackDir } from './game.js';
import { DIAM as TEDUH } from './pitch.js';
import { ARENA } from './arena.js';
import { TRIBUN, POHON_PANJAT } from './kampung.js';
import ATLAS from './penonton.json';

// Nomor warga mengikuti urutan WARGA di blender/penonton.py.
const PEMUDA = [0, 1, 4, 5], TIM = [5, 6], BAPAK = [7, 8, 9, 10, 12], IBU = [14, 15, 16, 17, 19], ANAK = [20, 23, 24], BAWAH = [21, 22, 18, 13, 6, 21, 22, 24], JALAN = [26, 27];
const DIAM = [11, 12, 13, 18, 19]; // hansip, sesepuh dan yang duduk bersarung: ikut bersorak tanpa melompat
const HANSIP = 11, SANDAR = 5, GENDERANG = 3, BENDERA = 2, MOTOR = 25;
// Warna yang menggantikan kain hijau kunci di atlas; hitam berarti pakaiannya dibiarkan seperti di atlas.
const KAUS = ['#e9e4d8', '#22242b', '#7c1f22', '#d9a21f', '#3f5a78', '#c9632a', '#6b6f73', '#8fa7b8', '#e9e4d8', '#4a3b55', '#b8a27a'], GAMIS = ['#7b2f45', '#2f4a5f', '#a86f7a', '#c79a3c', '#5b4a78', '#8c4a2c', '#35383f', '#9aa9b5'], REGU = ['#1c49c4', '#c8141f'];
const BERWARNA = { [MOTOR]: ['#a3161a', '#1d3f8f', '#1a1c20', '#0f6b52'] };
for (const id of [0, 1, 6, 20, 21, 22, 24, 26]) BERWARNA[id] = KAUS;
for (const id of [14, 16, 17, 18, 19, 23, 27]) BERWARNA[id] = GAMIS;

function susun() { // letak tetap: acak berbiji, supaya kerumunan selalu sama
  let s = 20250817; const acak = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pilih = (a) => a[Math.floor(acak() * a.length)], polos = new THREE.Color(0, 0, 0), jauh = [], dekat = [], baru = [];
  const orang = (out, id, x, z, hadap, regu, balik, y = 0) => {
    const anak = ANAK.includes(id) || id === 21 || id === 22, tim = [...TIM, GENDERANG, BENDERA].includes(id), warna = tim || (BERWARNA[id] === KAUS && acak() < 0.3) ? new THREE.Color(REGU[regu]) : BERWARNA[id] ? new THREE.Color(pilih(BERWARNA[id])) : polos;
    out.push([[x, z, hadap, (0.95 + acak() * 0.11) * (balik ? -1 : 1)], [id, acak(), regu, id === MOTOR ? 0 : DIAM.includes(id) ? 0.12 : IBU.includes(id) ? 0.55 : anak ? 1.35 : 1], [...warna.toArray(), y]]);
  };
  const regu = (x) => (acak() < (x < 5 ? 0.95 : x < 20 ? 0.5 : 0.06) ? 0 : 1);
  // Satu baris berisi kelompok-kelompok kecil; `titik(u)` mengubah jarak sepanjang baris menjadi letak dan arah hadap.
  const baris = (out, dari, sampai, titik, rapat, longgar, siapa, boleh = () => true, y = 0) => {
    for (let u = dari + acak() * 0.5; u < sampai;) {
      const n = 2 + Math.floor(acak() * 5), ngobrol = acak() < 0.35;
      for (let i = 0; i < n && u < sampai; i++, u += rapat * (0.85 + acak() * 0.4)) {
        const [x, z, hadap] = titik(u, acak() - 0.5); if (!boleh(x, z)) continue;
        let id = siapa(); for (let k = 0; k < 6 && baru.includes(id); k++) id = siapa(); // warga yang sama jangan berjejer
        if (baru.push(id) > 7) baru.shift();
        orang(out, id, x, z, hadap + (acak() - 0.5) * 0.3, regu(x), ngobrol ? i % 2 : acak() < 0.3 + 0.008 * x, y); // badan di atlas umumnya menoleh ke kanan layar: di sisi kanan lebih banyak yang dibalik
      }
      u += acak() * longgar;
    }
  };
  const campur = () => { const r = acak(); return r < 0.26 ? pilih(PEMUDA) : r < 0.42 ? pilih(TIM) : r < 0.66 ? pilih(BAPAK) : r < 0.89 ? pilih(IBU) : pilih(ANAK); };
  const duduk = () => (acak() < 0.72 ? pilih(BAWAH) : acak() < 0.6 ? SANDAR : pilih(ANAK));
  // Motor diparkir di sela barisan; tempat di depannya dikosongkan supaya terlihat utuh. Tenda panitia di tengah juga dibiarkan kosong.
  const parkir = [[-50.6, 0, 0], [-37.8, 0, 1], [-12.6, 0, 1], [9.2, 1, 0], [37.4, 1, 0], [46.8, 1, 1]], bebas = (x, z) => Math.abs(x) > 4.3 && (z < -40.6 || parkir.every(([m]) => Math.abs(x - m) > 1.25)), dekatTribun = (x) => TRIBUN.some(([t, , r]) => !r && Math.abs(x - t) < 5.8);
  baris(jauh, -56, 56, (u, a) => [u, -38.35 + a * 0.4, 0], 0.76, 2.2, duduk, bebas);
  baris(jauh, -56, 56, (u, a) => [u, -39.2 + a * 0.5, 0], 0.58, 1.5, campur, bebas);
  baris(jauh, -56, 56, (u, a) => [u, -40.1 + a * 0.6, 0], 0.62, 2.4, campur, bebas);
  baris(jauh, -58, 58, (u, a) => [u, -41.3 + a * 0.9, 0], 0.7, 3.4, campur, (x, z) => bebas(x, z) && !dekatTribun(x));
  baris(jauh, -62, 62, (u, a) => [u, -44.6 + a * 3, a * 3], 0.95, 12, campur, (x) => Math.abs(x) > 14 && !dekatTribun(x) && Math.abs(Math.abs(x) - 39) > 2.4);
  for (const sisi of [-1, 1]) for (const [d, rapat, longgar, siapa] of [[57.5, 0.74, 2.6, duduk], [58.4, 0.60, 2, campur], [59.5, 0.7, 4.5, campur]]) baris(jauh, -36.5, 36.5, (u, a) => [sisi * (d + a * 0.5), u, -sisi * 1.35], rapat, longgar, siapa);
  // Tribun bambu: lima undakan, yang di bawah berjongkok, yang di atas berdiri.
  for (const [tx, tz, r] of TRIBUN) for (let i = 0; i < 5; i++) baris(jauh, -4.7, 4.7, (u, a) => { const d = -0.38 - 0.8 * i + a * 0.2; return [tx + Math.cos(r) * u + Math.sin(r) * d, tz - Math.sin(r) * u + Math.cos(r) * d, r]; }, 0.66, 0.9, () => (acak() < 0.8 - i * 0.18 ? pilih(BAWAH) : campur()), undefined, 0.44 + 0.42 * i);
  // Anak-anak memanjat pohon: titik di dahan yang menghadap lapangan, dihitung dari bentuk pohon di blender/kampung.py.
  const DAHAN = [[[0.36, 4.74, 0.84], [-0.32, 4.85, 1.0], [1.08, 4.69, 0.52]], [[0.26, 5.58, 0.85], [-0.56, 4.54, 0.9], [0.68, 4.59, 0.14]], [[1.05, 4.54, 0.14], [0.66, 5.58, -0.59], [0.55, 4.23, 0.58]]];
  POHON_PANJAT.forEach(([x, z], i) => DAHAN[i].forEach(([dx, y, dz], k) => orang(jauh, [21, 22, 21][k], x + dx, z + dz + 0.12, i > 1 ? 1.2 : 0, regu(x), k % 2, y)));
  for (const [x, r, balik] of parkir) orang(jauh, MOTOR, x, -39.2, 0, r, balik);
  for (const [x, z, h, b] of [[-4.6, -38.4, 0, 0], [5.0, -38.5, 0, 1], [56.9, -37.9, -0.6, 1], [-57, -37.8, 0.6, 0]]) orang(jauh, HANSIP, x, z, h, b, b);
  for (const [id, x, r] of [[GENDERANG, -9.4, 0], [GENDERANG, -26.4, 0], [GENDERANG, 14.6, 1], [GENDERANG, 28.4, 1], ...[-45, -32, -21, -14.6, -7.1].map((x) => [BENDERA, x, 0]), ...[12, 17.8, 24, 33.6, 43].map((x) => [BENDERA, x, 1])]) orang(jauh, id, x, -38.8, 0, r, r);
  for (const s of [-1, 1]) for (const z of [-24, -9, 9, 24]) orang(jauh, BENDERA, s * 58, z, -s * 1.35, s > 0 ? 1 : 0, s > 0);
  // Pejalan kaki bolak-balik di jalan dan di depan warung: hadap dipakai sebagai panjang lintasan.
  for (let i = 0; i < 18; i++) { const kanan = i % 2; orang(jauh, JALAN[i % 5 ? i % 2 : 0], -66 + 6.6 * i, i % 3 ? -46.4 + acak() * 0.9 : -51.6 - acak() * 2.4, 14, kanan, 0); jauh.at(-1)[1][3] = -(0.7 + acak() * 0.5); }
  baris(dekat, -56, 56, (u, a) => [u, 38.4 + a * 0.4, Math.PI], 0.80, 3, duduk);
  baris(dekat, -56, 56, (u, a) => [u, 39.4 + a * 0.5, Math.PI], 0.66, 2.2, campur);
  baris(dekat, -56, 56, (u, a) => [u, 40.5 + a * 0.6, Math.PI], 0.80, 4, campur);
  if (RINGAN) { const jarang = (a) => a.filter((o, i) => i % 5 < 4 || o[1][3] === 0 || o[1][3] < 0); const j = jarang(jauh); return { semua: [...j, ...jarang(dekat)], jauh: j.length }; } // HP: empat dari lima warga
  return { semua: [...jauh, ...dekat], jauh: jauh.length };
}

const GLSL = /* glsl */`
attribute vec4 tempat, info, warna; uniform sampler2D tabel; uniform float waktu; uniform vec4 sorak[2]; uniform vec4 hempas; uniform float pilin; // hempas: x, z, detik, kekuatan. tempat: x, z, hadap, skala; warna.w: tinggi pijakan
varying vec2 vA, vB; flat varying vec4 vKotakA, vKotakB; flat varying float vCampur; varying vec3 vWarna;
const float PPM = ${ATLAS.ppm}.;
struct Gerak { float a, b, campur, naik, arah, x, jongkok; };
// Memilih dua pose dan campurannya. Pose 0-1 santai, 2 melompat, 3 ancang-ancang; pejalan kaki memakai keempatnya sebagai langkah.
Gerak gerak() {
  float s = info.y, giat = info.w; Gerak g = Gerak(0., 0., 0., 0., sign(tempat.w), tempat.x, 0.);
  if (giat < 0.) {
    float u = waktu * -giat / (tempat.z * 2.) + s, l = waktu * -giat * .92 + s * 9., f = fract(u); g.x = tempat.x + tempat.z * abs(1. - 2. * f); g.arah = f < .5 ? -1. : 1.;
    g.a = mod(floor(l * 4.), 4.); g.b = mod(g.a + 1., 4.); g.campur = smoothstep(.55, 1., fract(l * 4.)); return g;
  }
  vec4 c = info.z > .5 ? sorak[1] : sorak[0];
  float sampai = length(vec2(tempat.x - c.w, tempat.y)) * .014 + s * .3, ria = mix(c.y, c.x, smoothstep(sampai, sampai + .12, c.z)); // sorak merambat dari tempat kejadian
  float w = smoothstep(0., .07, ria - (.14 + .5 * fract(s * 7.13))), n = sin(waktu * (.22 + s * .2) + s * 40.), ganti = smoothstep(-.04, .04, n);
  float irama = fract(waktu * (1.35 + .75 * fract(s * 3.7)) + s * 17.), terbang = clamp(irama / .58, 0., 1.);
  float sorakan = smoothstep(.50, .64, irama) - smoothstep(.90, 1., irama);                                        // 0: di udara, 1: menekuk lutut
  g.naik = 4. * terbang * (1. - terbang) * .30 * abs(giat) * w * min(ria + .35, 1.); g.jongkok = w * .10 * min(giat, 1.) * smoothstep(.55, .70, irama) * smoothstep(1., .85, irama);
  if (w <= 0.) { g.b = 1.; g.campur = ganti; } else if (w < 1.) { g.a = ganti > .5 ? 1. : 0.; g.b = sorakan > .5 ? 3. : 2.; g.campur = w; } else { g.a = 2.; g.b = 3.; g.campur = sorakan; }
  return g;
}
// Warga di dekat gawang yang jebol oleh jurus: terlempar menjauh sambil berputar, lalu tergeletak sampai laga dimulai lagi.
float dekatnya(vec2 k) { return hempas.w * smoothstep(15., 4., length(k - hempas.xy)); }
void lempar(inout vec2 p, inout vec2 k, float s) {
  float w = dekatnya(k), t = hempas.z - length(k - hempas.xy) * .03 - .12 * fract(s * 6.1); if (w < .03 || t < 0.) return;
  float v = (3.2 + 4.2 * fract(s * 5.3)) * w, lama = 2. * v / 9.8, u = min(t, lama), jatuh = u / lama; vec2 a = normalize(k - hempas.xy + vec2(.01)); a = normalize(a + pilin * vec2(-a.y, a.x));
  float putar = (fract(s * 3.3) < .5 ? -1. : 1.) * (1.5708 + (w > .55 ? 6.2832 : 0.)) * jatuh, c = cos(putar), d = sin(putar); k += a * w * (3.5 + 3. * fract(s * 9.1)) * u;
  p = mat2(c, d, -d, c) * (p - vec2(0., .8)) + vec2(0., mix(.8, .16, jatuh) + v * u - 4.9 * u * u); }
vec4 kotak(float pose, out float jangkar) { int i = int(pose) * 2, j = int(info.x); jangkar = texelFetch(tabel, ivec2(i + 1, j), 0).x; return texelFetch(tabel, ivec2(i, j), 0); }
// Titik kartu dalam piksel atlas relatif ke pijakan; kartunya mencakup kedua pose yang sedang dicampur.
vec2 titik(Gerak g) {
  float ja, jb; vKotakA = kotak(g.a, ja); vKotakB = kotak(g.b, jb); vCampur = g.campur;
  vec3 A = vec3(-ja, vKotakA.z - vKotakA.x - ja, vKotakA.w - vKotakA.y), B = vec3(-jb, vKotakB.z - vKotakB.x - jb, vKotakB.w - vKotakB.y); // tepi kiri, tepi kanan, tinggi
  if (g.campur <= 0.) B = A; else if (g.campur >= 1.) A = B;
  vec2 p = vec2(mix(min(A.x, B.x), max(A.y, B.y), position.x), position.y * max(A.z, B.z));
  vA = vKotakA.xy + vec2(ja, 0.) + p; vB = vKotakB.xy + vec2(jb, 0.) + p; return p / PPM * abs(tempat.w);
}`;
const FRAG = /* glsl */`
uniform sampler2D map; varying vec2 vA, vB; flat varying vec4 vKotakA, vKotakB; flat varying float vCampur; varying vec3 vWarna;
vec4 ambil(vec2 p, vec4 k, float bias) { vec4 c = texture2D(map, p / ${ATLAS.ukuran}., bias); c.a *= step(k.x, p.x) * step(p.x, k.z) * step(k.y, p.y) * step(p.y, k.w); return c; }`;

export function createPenonton(map, tema = ARENA[0]) { // atlas sudah disinari matahari siang di Blender; tema.warga menyesuaikannya dengan cahaya arena
  const { semua, jauh } = susun(), root = new THREE.Group(), n = ATLAS.pose.length;
  const data = new Float32Array(n * 8 * 4); // tiap pose dua texel: kotak (x0, y0, x1, y1), lalu letak pijakan
  ATLAS.pose.forEach((p, j) => p.forEach(([x, y, w, h, jangkar], i) => data.set([x, y, x + w, y + h, jangkar], (j * 8 + i * 2) * 4)));
  const tabel = new THREE.DataTexture(data, 8, n, THREE.RGBAFormat, THREE.FloatType); tabel.needsUpdate = true;
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const uniforms = { map: { value: map }, tabel: { value: tabel }, waktu: { value: 0 }, sorak: { value: [0, 1].map((t) => new THREE.Vector4(0.06, 0.06, 9, t ? -HALF_X : HALF_X)) }, terang: { value: new THREE.Vector3(...tema.warga) }, matahari: { value: new THREE.Vector3(...tema.matahari) }, hempas: { value: new THREE.Vector4(0, 0, 0, 0) }, pilin: { value: 0 }, ...TEDUH };
  const atribut = ['tempat', 'info', 'warna'].map((nama, k) => [nama, new THREE.InstancedBufferAttribute(new Float32Array(semua.flatMap((o) => o[k])), 4)]);
  const buat = (lapis, material) => {
    const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1, 1, lapis).translate(0.5, 0.5, 0)); atribut.forEach(([nama, a]) => g.setAttribute(nama, a));
    const mesh = new THREE.Mesh(g, material); mesh.frustumCulled = false; root.add(mesh); return Object.assign(g, { mesh });
  };
  const kartu = buat(5, new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...uniforms }, fog: true, side: THREE.DoubleSide, alphaToCoverage: true,
    vertexShader: /* glsl */`#include <common>\n#include <fog_pars_vertex>\n${GLSL}
      uniform vec3 matahari; uniform mat4 matriksDiam; uniform sampler2DShadow bayangDiam;
      void main() {
        Gerak g = gerak(); vec2 p = titik(g); float s = info.y, y = p.y;
        p.y *= 1. - g.jongkok - .012 * (1. + sin(waktu * 1.9 + s * 30.)); p.y += g.naik;
        p.x += (sin(waktu * (.7 + s * .5) + s * 60.) * .022 + sin(waktu * 2.3 + s * 11.) * .006) * y * step(.01, info.w);  // berat badan berpindah kaki, telapak tetap di tempat
        vec2 kaki = vec2(g.x, tempat.y); lempar(p, kaki, s); vec2 mata = cameraPosition.xz - kaki; float hadap = info.w < 0. ? 0. : tempat.z, beda = atan(mata.x, mata.y) - hadap;
        hadap += clamp(atan(tan(beda)), -1., 1.); p.x *= g.arah;                                                         // menoleh ke kamera, juga dari belakang barisan: tidak pernah setipis kertas
        p *= step(2.3, length(mata));                                                                                     // jangan menghalangi kamera selebrasi
        // Dilihat melawan matahari, yang tampak adalah sisi teduhnya.
        vWarna = warna.rgb; float teduh = smoothstep(.35, -.45, dot(normalize(mata), normalize(matahari.xz)));
        teduh = max(teduh, .85 * (1. - texture(bayangDiam, (matriksDiam * vec4(kaki.x, warna.w + 1.3, kaki.y + .3, 1.)).xyz))); // teduh di bawah pohon dan tenda
        vTeduh = mix(vec3(1.), vec3(.42, .47, .58), teduh);
        vec4 mvPosition = viewMatrix * vec4(kaki.x + cos(hadap) * p.x, p.y + warna.w, kaki.y - sin(hadap) * p.x, 1.); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`.replace('void main', 'varying vec3 vTeduh;\n      void main'),
    fragmentShader: /* glsl */`#include <common>\n#include <fog_pars_fragment>\n${FRAG}
      uniform vec3 terang; varying vec3 vTeduh;
      // Kain hijau kunci diganti warna baju. Kroma WebP setengah resolusi, jadi hijaunya merembes ke kulit di sebelahnya: hijau yang melebihi rona kulit dipangkas.
      vec3 celup(vec3 c) { if (vWarna.r <= 0.) return c; float k = max(c.g - max(c.r, c.b), 0.); c.g = min(c.g, (c.r + c.b) * .52); return c + k * vWarna * vec3(1.18, 1., .84); }
      void main() {
        vec4 a = ambil(vA, vKotakA, -.4), b = ambil(vB, vKotakB, -.4); float tepi = min(max(fwidth(a.a), fwidth(b.a)) + .05, .4);
        float ka = smoothstep(.42 - tepi, .42 + tepi, a.a) * (1. - vCampur), kb = smoothstep(.42 - tepi, .42 + tepi, b.a) * vCampur, alpha = ka + kb; if (alpha < ${RINGAN ? '.5' : '.06'}) discard;
        gl_FragColor = vec4((celup(a.rgb) * ka + celup(b.rgb) * kb) / alpha * vTeduh * terang, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  }));
  // Bayangan: siluet yang sama direbahkan di tanah menjauhi matahari, makin kabur ke arah kepala.
  const bayangan = buat(1, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: /* glsl */`${GLSL}
      uniform vec3 matahari; varying float vJauh;
      void main() {
        Gerak g = gerak(); vec2 p = titik(g), arah = -normalize(matahari.xz); p.x *= g.arah; float panjang = length(matahari.xz) / matahari.y; vJauh = position.y; vWarna = vec3(0.);
        vec2 t = vec2(g.x, tempat.y) + vec2(-arah.y, arah.x) * p.x * .9 + arah * (p.y + g.naik) * panjang; gl_Position = projectionMatrix * viewMatrix * vec4(t.x, .02, t.y, 1.); if (warna.w > .1 || dekatnya(tempat.xy) > .03) gl_Position = vec4(2., 2., 2., 1.); // di atas tribun: bayangannya jatuh ke undakan, tidak terlihat
      }`,
    fragmentShader: /* glsl */`${FRAG}
      varying float vJauh;
      void main() { float bias = 1. + vJauh * 2.5, a = mix(ambil(vA, vKotakA, bias).a, ambil(vB, vKotakB, bias).a, vCampur); a *= mix(.62, .34, vJauh); if (a < .01) discard; gl_FragColor = vec4(.03, .025, .035, 1. - pow(1. - a, .4545)); // pencampuran terjadi sesudah gamma, jadi kepekatannya disesuaikan
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));

  const kuat = [0.06, 0.06];
  return {
    root, bayangan: bayangan.mesh,
    cheer(team, amount, x = attackDir(team) * HALF_X) { // x: tempat kejadian; tanpa itu dari gawang yang diserang
      const c = uniforms.sorak.value[team];
      if (amount > kuat[team] + 0.12) { c.y = kuat[team]; c.z = 0; c.w = x; } // sorakan baru merambat lagi dari awal
      kuat[team] = Math.max(kuat[team], amount);
    },
    hempas(x, z, kuat = 1, pilin = 0) { uniforms.hempas.value.set(x, z, 0, kuat); uniforms.pilin.value = pilin; }, // kuat 0: semuanya kembali berdiri di tempatnya
    hideNear(on) { kartu.instanceCount = bayangan.instanceCount = on ? jauh : semua.length; },
    update(dt, time) {
      uniforms.waktu.value = time; uniforms.hempas.value.z += dt;
      uniforms.sorak.value.forEach((c, i) => { kuat[i] = Math.max(0.06, kuat[i] - dt * 0.22); c.x = kuat[i]; c.z += dt; });
    },
  };
}
