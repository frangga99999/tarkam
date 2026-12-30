// Satu bahan untuk seluruh badan pemain. Kulit, rajutan, kaus kaki, sepatu, wajah, dan rambut dibedakan oleh angka _zona di tiap titik
// (2 x nomor bahan + letak sepanjang anggota badan), jadi satu pemain cukup satu panggilan gambar dan tampak sama di jarak dekat maupun jauh.
import * as THREE from 'three';

const KULIT = 0, JERSEY = 1, CELANA = 2, KAUSKAKI = 3, SEPATU = 4, WAJAH = 5, RAMBUT = 6; // sama dengan ZONE di blender/player.py; 7 = kaki
export const ACUAN = { kulit: new THREE.Color(0.6, 0.448, 0.335).convertSRGBToLinear(), rambut: new THREE.Color(0.075, 0.062, 0.055).convertSRGBToLinear() }; // SKIN dan HAIR di blender/player.py

// Tekstur ubin 256: RG = normal rajutan kaus, BA = normal pori kulit. Ditempel berulang supaya jarak dekat tetap tajam tanpa tekstur raksasa.
function ubin() {
  const N = 256, knit = new Float32Array(N * N), pore = new Float32Array(N * N), at = (a, x, y) => a[((y + N) % N) * N + ((x + N) % N)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = (x / N) * 10, v = (y / N) * 14, side = (u % 1) - 0.5, loop = ((v + Math.abs(side) * 1.1) % 1) - 0.5; // tusuk rajut: huruf V bersusun dalam lajur
    knit[y * N + x] = Math.exp(-(((Math.abs(side) - 0.24) / 0.17) ** 2)) * (0.55 + 0.45 * Math.cos(loop * 2 * Math.PI)) * 9;
  }
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const dent = (cx, cy, r, h) => { for (let y = Math.floor(cy - 3 * r); y <= cy + 3 * r; y++) for (let x = Math.floor(cx - 3 * r); x <= cx + 3 * r; x++) pore[((y + N) % N) * N + ((x + N) % N)] += h * Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (r * r)); };
  for (let i = 0; i < 700; i++) dent(rnd() * N, rnd() * N, 5 + rnd() * 5, 1.3 * (rnd() - 0.35)); // petak kulit yang menggembung halus
  for (let i = 0; i < 520; i++) dent(rnd() * N, rnd() * N, 1.5 + rnd() * 1.3, -2.6 * (0.4 + rnd())); // pori
  const data = new Uint8Array(N * N * 4), put = (a, k, x, y) => { const dx = at(a, x + 1, y) - at(a, x - 1, y), dy = at(a, x, y + 1) - at(a, x, y - 1), l = Math.hypot(dx, dy, 4); data[(y * N + x) * 4 + k] = 127.5 - (dx / l) * 127; data[(y * N + x) * 4 + k + 1] = 127.5 - (dy / l) * 127; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { put(knit, 0, x, y); put(pore, 2, x, y); }
  const t = new THREE.DataTexture(data, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

const DEKLARASI = `
varying float vZona; varying vec2 vU; varying vec3 vAwal, vNAwal;`;
const FRAGMEN = `${DEKLARASI}
uniform sampler2D tKit, tWajah, tNormal, tNormalWajah, tData, tDataWajah, tUbin, tNomor;
uniform vec3 uKulit, uRambut, uSepatu, uTinta, uTepi, uManset; uniform vec4 uGaya; uniform vec2 uSel, uDebu;
bool lipat = false; float kulit = 0., oklusi = 1.; vec3 halus = vec3(0., 0., 1.);
mat3 bingkai(vec3 q0, vec3 q1, vec3 N, vec2 st0, vec2 st1) {
  vec3 a = cross(q1, N), b = cross(N, q0), T = a * st0.x + b * st1.x, B = a * st0.y + b * st1.y; float d = max(dot(T, T), dot(B, B));
  return mat3(T, B, N) * mat3(d == 0. ? 0. : inversesqrt(d), 0., 0., 0., d == 0. ? 0. : inversesqrt(d), 0., 0., 0., 1.);
}
`;
const WARNA = `
int zona = int(vZona * .5 + .002); float letak = vZona - 2. * float(zona); bool muka = zona == ${WAJAH};
vec4 data = muka ? texture2D(tDataWajah, vU) : texture2D(tData, vU); vec3 c = muka ? texture2D(tWajah, vU).rgb : texture2D(tKit, vU).rgb; float kasar = .8, debu = muka ? 0. : data.g, lumpur = muka ? 0. : data.b;
oklusi = data.r; bool kain = zona == ${JERSEY} || zona == ${CELANA};
if (muka) {
  kulit = 1. - data.b; c *= uKulit; kasar = data.g;
  vec2 e = vec2(abs(vAwal.x) - .0315, vAwal.y - 1.7025); float buka = (1. - smoothstep(.75, 1.05, length(e / vec2(.0135, .0048)))) * step(.05, vAwal.z); // mata dilukis di rongganya: terlihat hanya dari jauh, di dekat tertutup bola mata
  c = mix(c, mix(vec3(.30, .26, .23), vec3(.012, .007, .004), 1. - smoothstep(.0050, .0062, length(e))), buka); kulit *= 1. - buka;
}
else if (zona == ${RAMBUT}) { c *= uRambut; kasar = .85; }
else if (zona == ${JERSEY}) {
  kasar = .74; vec2 m = vec2((vU.x - .75) * 1.76, .83 + (.5 - vU.y) * 1.46), s = vec2(m.x / .34 + .5, (m.y - 1.055) / .40), skala = vec2(1.76 / .34, -1.46 / .40); // nomor dan nama: punggung, dan angka kecil di dada kanan
  if (vU.x < .5) { s = vec2((m.x + .88 + .078) / .105 + .5, (m.y - 1.352) / .115 + .48); skala = vec2(1.76 / .105, -1.46 / .115); }
  if (s.x > 0. && s.x < 1. && s.y > 0. && s.y < (vU.x < .5 ? .80 : 1.)) { skala /= 6.; vec4 t = textureGrad(tNomor, (uSel + s) / 6., dFdx(vU) * skala, dFdy(vU) * skala); c = mix(mix(c, uTepi, t.g * .94), uTinta, t.r * .94); kasar -= .22 * max(t.r, t.g); }
} else if (zona == ${CELANA}) kasar = .66;
else if (zona == ${KAUSKAKI}) {
  float z = letak * .8, atas = smoothstep(uGaya.y - .001, uGaya.y + .001, z); // kaus kaki melorot: di atas gulungannya yang tampak adalah kulit
  float gulung = uGaya.y < .45 ? smoothstep(uGaya.y - .034, uGaya.y - .030, z) * (1. - atas) : 0.; c *= 1. - .28 * gulung * (.5 + .5 * cos((z - uGaya.y) * 900.));
  oklusi *= 1. - .55 * atas * smoothstep(uGaya.y + .014, uGaya.y, z); c = mix(c, vec3(${ACUAN.kulit.toArray().map((v) => v.toFixed(4))}) * uKulit, atas); kulit = atas; kasar = mix(.92, .55, atas);
} else if (zona == ${SEPATU}) { c = mix(vec3(c.g), uSepatu * sqrt(c.b), smoothstep(.3, .7, c.r)); kasar = .34; }
else {
  kulit = 1.; float s = letak * .65;
  #if SARUNG
    kulit = smoothstep(.9, 1.1, c.r / max(c.b, .001) / 1.35); // sarung tangan kiper bukan kulit
  #endif
  c = mix(c, c * uKulit, kulit); kasar = mix(.8, .55, kulit);
  if (zona == ${KULIT}) {
    float m = 1. - smoothstep(uGaya.x - .0008, uGaya.x + .0008, s); if (uGaya.x > .3) { c = mix(c, uManset * (1. - .35 * smoothstep(uGaya.x - .012, uGaya.x - .011, s)), m); kulit *= 1. - m; kasar = mix(kasar, .7, m); }
    if (uGaya.z > 0.) { float b = smoothstep(.492, .493, s) * (1. - smoothstep(.524, .525, s)); c = mix(c, vec3(.74, .71, .66) * (.9 + .1 * sin(s * 1600.)), b); kulit *= 1. - b; }
  }
}
c = mix(c, vec3(.214, .113, .051), clamp(debu * uDebu.x, 0., .85)); c = mix(c, vec3(.073, .033, .015), clamp(lumpur * uDebu.y, 0., .85)); kasar = mix(kasar, .95, clamp((debu + lumpur) * uDebu.x, 0., 1.));
lipat = !gl_FrontFacing && zona == ${CELANA} && letak * 1.05 > .60; // lipatan celana di pangkal paha yang terbalik saat kaki menekuk: tetap kain luar, bukan bagian dalam
if (!gl_FrontFacing && !lipat) { c *= .45; oklusi *= .5; }
diffuseColor.rgb *= c;`;
const NORMAL = `
if (lipat) normal = -normal;
halus = normal; vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec3 peta = (muka ? texture2D(tNormalWajah, vU) : texture2D(tNormal, vU)).xyz * 2. - 1.; peta.y = -peta.y; peta.xy *= muka ? 1.15 : 1.;
vec3 rata = normal; normal = normalize(bingkai(q0, q1, rata, dFdx(vU), dFdy(vU)) * peta);
if (zona != ${SEPATU} && zona != ${RAMBUT}) { // serat dan pori: jersey menurut UV-nya, yang lain diproyeksikan dari letak awal di badan
  vec3 n = abs(vNAwal), px = dFdx(vAwal), py = dFdy(vAwal); vec2 d, dx, dy;
  if (zona == ${JERSEY}) { vec2 k = vec2(1.76, 1.46); d = vU * k; dx = dFdx(vU) * k; dy = dFdy(vU) * k; }
  else if (n.y > max(n.x, n.z)) { d = vAwal.xz; dx = px.xz; dy = py.xz; } else if (n.x > n.z) { d = vAwal.zy; dx = px.zy; dy = py.zy; } else { d = vAwal.xy; dx = px.xy; dy = py.xy; }
  float rapat = kulit > .5 ? 34. : zona == ${KAUSKAKI} ? 62. : zona == ${CELANA} ? 110. : 84.; vec4 u = textureGrad(tUbin, d * rapat, dx * rapat, dy * rapat) * 2. - 1.;
  vec2 s = kulit > .5 ? u.zw * (muka ? .85 : .32) : u.xy * (zona == ${CELANA} ? .35 : .6); normal = normalize(bingkai(q0, q1, normal, dx, dy) * vec3(s, 1.));
}
// Sorotan di kulit pecah oleh pori: normal yang bergetar di dalam satu piksel dijadikan kekasaran, supaya tidak berkelip.
vec3 gx = dFdx(normal), gy = dFdy(normal); kasar = clamp(sqrt(kasar * kasar + min(.18, .35 * (dot(gx, gx) + dot(gy, gy)))), .08, 1.); roughnessFactor = kasar;`;

// Cahaya yang meresap: tiap warna memakai normal yang makin halus dan batas terang-gelap yang makin lebar dari biru ke merah. Pantulan mengilap tetap memakai normal tajam.
const SERAP = `{ vec3 serap = vec3(.24, .14, .09), nl = mix(vec3(dot(geometryNormal, directLight.direction)), vec3(dot(halus, directLight.direction)), vec3(.60, .35, .20));
  irradiance = mix(irradiance, clamp((nl + serap) / (1. + serap), 0., 1.) * directLight.color, kulit) * mix(1., oklusi, .55); }
	reflectedLight.directDiffuse += irradiance * diffuseBRDF`;
// Yang tertutup kain disusutkan supaya tidak menembus: paha, lengan atas, pinggang celana, dan bagian kaus kaki di atas gulungannya.
const SUSUT = `vZona = _zona; vU = uv; vAwal = position; vNAwal = normal;
{ float z = floor(_zona * .5 + .002), l = _zona - 2. * z, t = l * .8;
  float susut = z == 7. ? .014 * smoothstep(.60, .67, t) : z == 0. ? .011 * smoothstep(.215, .165, l * .65) : z == 2. ? .024 * smoothstep(.835, .905, l * 1.05) : 0.;
  if (z == 3. && uGaya.y < .45) { // melorot: di atas gulungan ditarik ke sumbu betis sampai masuk ke bawah kulit kaki, gulungannya sendiri sedikit menggembung
    vec2 sumbu = vec2(sign(position.x) * .109, mix(-.022, .008, (t - .09) / .41));
    transformed.xz = mix(transformed.xz, sumbu, smoothstep(uGaya.y - .002, uGaya.y + .012, t) * mix(.07, .30, smoothstep(.416, .436, t)) - .09 * smoothstep(uGaya.y - .034, uGaya.y - .024, t) * smoothstep(uGaya.y + .004, uGaya.y - .004, t));
  }
  transformed -= normal * susut; }`;
function ganti(teks, cari, baru) { const s = teks.replace(cari, baru); if (s === teks) console.warn(`Shader pemain tidak cocok dengan versi Three.js ini: ${cari}`); return s; }
function susun(sh) {
  Object.assign(sh.uniforms, this.userData);
  sh.vertexShader = ganti(ganti(sh.vertexShader, '#include <common>', `#include <common>\nattribute float _zona; uniform vec4 uGaya;${DEKLARASI}`), '#include <begin_vertex>', `#include <begin_vertex>\n${SUSUT}`);
  let f = ganti(sh.fragmentShader, '#include <common>', `#include <common>\n${FRAGMEN}`);
  f = ganti(ganti(f, '#include <map_fragment>', WARNA), '#include <normal_fragment_maps>', NORMAL);
  f = ganti(f, '#include <lights_physical_pars_fragment>', ganti(THREE.ShaderChunk.lights_physical_pars_fragment, 'reflectedLight.directDiffuse += irradiance * diffuseBRDF', SERAP));
  f = ganti(f, '#include <lights_fragment_begin>', ganti(THREE.ShaderChunk.lights_fragment_begin, /&& receiveShadow/g, '&& receiveShadow && !muka')); // peta bayangan terlalu kasar untuk lekuk wajah
  sh.fragmentShader = ganti(f, '#include <aomap_fragment>', `float redup = mix(oklusi, 1., .25 * kulit); reflectedLight.indirectDiffuse *= redup; reflectedLight.indirectSpecular *= redup * redup * (kain ? .55 : 1.);`);
}

const tetap = {};
// tex: lihat TEXTURES di players.js; ciri: warna dan gaya satu pemain.
export function bahanPemain(tex, nomor, { kit, wajah, sarung, ...ciri }) {
  tetap.ubin ??= ubin();
  const m = new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.9, side: THREE.DoubleSide, defines: { SARUNG: sarung ? 1 : 0 } });
  const isi = { tKit: kit, tWajah: wajah, tNormal: tex.player_normal, tNormalWajah: tex.face_normal, tData: tex.player_data, tDataWajah: tex.face_data, tUbin: tetap.ubin, tNomor: nomor, ...ciri };
  for (const k in isi) m.userData[k] = { value: isi[k] };
  m.onBeforeCompile = susun; m.customProgramCacheKey = () => 'pemain';
  return m;
}
