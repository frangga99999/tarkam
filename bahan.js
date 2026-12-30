// Satu bahan untuk seluruh badan pemain. Kulit, rajutan, kaus kaki, sepatu, wajah, dan rambut dibedakan oleh angka _zona di tiap titik
// (2 x nomor bahan + letak sepanjang anggota badan), jadi satu pemain cukup satu panggilan gambar dan tampak sama di jarak dekat maupun jauh.
import * as THREE from 'three';
import { RINGAN } from './ringan.js';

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
// Lipatan kain yang hidup (meter): hitung dari letak awal di badan, jadi jala jauh pun berlipat. uKain: laju (0..1), ayunan langkah (-1..1), waktu, basah keringat.
const LIPATAN = `
uniform vec4 uKain; uniform vec3 uAyun; // uAyun: ke mana kain tertinggal dari badan (meter, menurut arah badan)
float longgarnya(vec3 p) { float ax = abs(p.x); return ax > .235 ? .55 * smoothstep(.235, .30, ax) : pow(smoothstep(1.30, .885, p.y), 1.4); } // kain makin bebas menjauhi bahu
float lipatan(vec3 p) {
  float lengan = smoothstep(.20, .27, abs(p.x)), longgar = mix(smoothstep(1.30, .92, p.y), .75, lengan), s = atan(p.x, p.z + .01), w = uKain.z;
  float alir = sin(p.y * 30. + s * 2.6 + 1.7 * sin(s * 2. + p.y * 7.) - w) * .55 + sin(p.y * 17. - s * 4.3 + 2.1 * sin(p.y * 11. + 1.) - w * .73) * .45; // gelombang turun karena angin lari
  float tarik = 1. - abs(sin(p.y * 21. + p.x * (15. * uKain.y + 5.) + 1.2 * sin(p.x * 23. + 2.))); tarik *= tarik; // lipatan miring yang berpindah sisi tiap langkah karena badan berputar
  float gantung = pow(longgarnya(p), 2.) * sin(s * 7. + 1.3 * sin(s * 3. + w * .31) - w * .55) * (.0012 + .0046 * min(1., length(uAyun) * 26. + .4 * uKain.x)); // gelombang tegak yang menjalar di kelim
  return gantung + longgar * (.0030 * alir * (.22 + uKain.x) + .0052 * tarik * (.30 + .55 * abs(uKain.y) * uKain.x));
}`;
const FRAGMEN = `${DEKLARASI}${LIPATAN}
uniform sampler2D tKit, tWajah, tNormal, tNormalWajah, tData, tDataWajah, tUbin, tNomor;
uniform vec3 uKulit, uRambut, uSepatu, uTinta, uTepi, uManset; uniform vec4 uGaya; uniform vec2 uSel, uDebu; uniform float uMulut;
#ifdef STUDIO
uniform float uLapis, uKasar, uNormal, uTulang, uPcf; varying vec3 vTulang; vec3 petaDilihat = vec3(0., 0., 1.); int lapis;
#endif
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
  if (uMulut > .02) { // rongga mulut: jala di antara kedua bibir merenggang, jadi garis katupnya digelapkan dan gigi atas mengintip
    float sx = vAwal.x / .005, h = vAwal.y - 1.6362 + .0011 * exp(-sx * sx) - .8 * vAwal.x * vAwal.x, dalamnya = smoothstep(-.0026, -.0014, h) * (1. - smoothstep(-.0001, .0005, h)) * (1. - smoothstep(.017, .023, abs(vAwal.x))) * step(.05, vAwal.z) * smoothstep(.02, .30, uMulut), gigi = smoothstep(-.0012, -.0009, h) * (1. - smoothstep(-.0002, .0001, h)) * smoothstep(.25, .6, uMulut) * (1. - smoothstep(.014, .019, abs(vAwal.x))) * (.95 + .05 * cos(vAwal.x * 1050.));
    c = mix(c, mix(vec3(.040, .008, .007), vec3(.52, .47, .40), gigi), dalamnya); kasar = mix(kasar, .35, dalamnya); kulit *= 1. - dalamnya; oklusi = mix(oklusi, .45 + .3 * gigi, dalamnya);
  }
}
else if (zona == ${RAMBUT}) { c *= uRambut; kasar = .85; }
else if (zona == ${JERSEY}) {
  kasar = .74;
  { vec2 kw = vU * vec2(1.76, 1.46) * 15., q = abs(fract(kw) - .5); float jelas = clamp(1.5 - 2.4 * max(fwidth(kw.x), fwidth(kw.y)), 0., 1.), kelopak = 1. - smoothstep(.82, 1., length(vec2((q.x + q.y - .5) / .37, (q.x - q.y) / .17))); // corak kawung sewarna, tercetak di kain
    c *= 1. + jelas * (.13 * kelopak - .045); kasar -= .10 * kelopak * jelas; }
  { // potongan kaus: panel jala berlubang di sisi badan, jahitan ganda di kelim, dan keringat yang menggelapkan dada dan punggung
    float ax = abs(vAwal.x), badan = 1. - smoothstep(.19, .215, ax), sisi = badan * smoothstep(.80, .88, abs(vNAwal.x)) * smoothstep(.90, .93, vAwal.y) * (1. - smoothstep(1.24, 1.27, vAwal.y));
    vec2 l = vec2(vAwal.z, vAwal.y) * 190.; l.x += .5 * floor(mod(l.y, 2.)); vec2 r = fract(l) - .5; float halusnya = clamp(1.6 - 1.4 * max(fwidth(l.x), fwidth(l.y)), 0., 1.); c *= 1. - sisi * mix(.16, .62 * (1. - smoothstep(.20, .32, length(r))), halusnya);
    float jahit = max(exp(-pow((vAwal.y - .876) / .0012, 2.)), exp(-pow((vAwal.y - .881) / .0012, 2.))) * badan; jahit = max(jahit, exp(-pow((abs(vNAwal.x) - .80) / .035, 2.)) * badan * .5 * smoothstep(.90, .93, vAwal.y) * (1. - smoothstep(1.24, 1.27, vAwal.y))); c *= 1. - .30 * jahit;
    float basah = uKain.w * badan * smoothstep(1.12, 1.34, vAwal.y + .05 * sin(vAwal.x * 40.) + .03 * sin(vAwal.x * 97. + vAwal.y * 61.)); c *= 1. - .34 * basah; kasar -= .18 * basah;
  }
  vec2 m = vec2((vU.x - .75) * 1.76, .83 + (.5 - vU.y) * 1.46), s = vec2(m.x / .34 + .5, (m.y - 1.055) / .40), skala = vec2(1.76 / .34, -1.46 / .40); // nomor dan nama: punggung, dan angka kecil di dada kanan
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
c = mix(c, vec3(.214, .113, .051), clamp(debu * uDebu.x, 0., .85)); c = mix(c, vec3(.073, .033, .015), clamp(lumpur * uDebu.y, 0., .85)); kasar = mix(kasar, .95, clamp((debu + lumpur) * uDebu.x, 0., 1.)); kasar -= .15 * uKain.w * kulit; // keringat melicinkan kulit
#ifdef STUDIO
lapis = int(uLapis + .5);
if (lapis == 1) { c = vec3(.36); kasar = .62; kulit = 0.; }
if (lapis == 2) { vec2 p = vU * (muka ? 12. : 32.), k = floor(p), f = fract(p); float ganjil = mod(k.x + k.y, 2.), garis = 1. - step(.05, min(min(f.x, f.y), min(1. - f.x, 1. - f.y))); vec3 rona = .5 + .5 * cos(6.283 * (vU.x + vec3(0., .33, .67))); c = mix(vec3(.72), mix(rona, vec3(.05), vU.y * .7), ganjil); c = mix(c, vec3(.01), garis * .8); kasar = .7; kulit = 0.; }
#endif
lipat = !gl_FrontFacing && zona == ${CELANA} && letak * 1.05 > .60; // lipatan celana di pangkal paha yang terbalik saat kaki menekuk: tetap kain luar, bukan bagian dalam
if (!gl_FrontFacing && !lipat) { c *= .45; oklusi *= .5; }
diffuseColor.rgb *= c;`;
const NORMAL = `
if (lipat) normal = -normal;
#ifndef RINGAN
float titikKecil = length(fwidth(vAwal)); // lebar satu piksel di badan (meter): dari jauh serat, pori, dan lipatan lebih kecil dari satu piksel
halus = normal; vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec3 peta = (muka ? texture2D(tNormalWajah, vU) : texture2D(tNormal, vU)).xyz * 2. - 1.; peta.y = -peta.y; peta.xy *= muka ? 1.15 : 1.;
#ifdef STUDIO
peta.xy *= uNormal; petaDilihat = normalize(peta);
#endif
vec3 rata = normal; normal = normalize(bingkai(q0, q1, rata, dFdx(vU), dFdy(vU)) * peta);
if (zona != ${SEPATU} && zona != ${RAMBUT} && titikKecil < .011) { // serat dan pori: jersey menurut UV-nya, yang lain diproyeksikan dari letak awal di badan
  vec3 n = abs(vNAwal), px = dFdx(vAwal), py = dFdy(vAwal); vec2 d, dx, dy;
  if (zona == ${JERSEY}) { vec2 k = vec2(1.76, 1.46); d = vU * k; dx = dFdx(vU) * k; dy = dFdy(vU) * k; }
  else if (n.y > max(n.x, n.z)) { d = vAwal.xz; dx = px.xz; dy = py.xz; } else if (n.x > n.z) { d = vAwal.zy; dx = px.zy; dy = py.zy; } else { d = vAwal.xy; dx = px.xy; dy = py.xy; }
  float rapat = kulit > .5 ? 34. : zona == ${KAUSKAKI} ? 62. : zona == ${CELANA} ? 110. : 84.; vec4 u = textureGrad(tUbin, d * rapat, dx * rapat, dy * rapat) * 2. - 1.;
  vec2 s = kulit > .5 ? u.zw * (muka ? .85 : .32) : u.xy * (zona == ${CELANA} ? .35 : .6); 
  #ifdef STUDIO
  s *= uNormal; petaDilihat = normalize(petaDilihat + vec3(s, 0.));
  #endif
  normal = normalize(bingkai(q0, q1, normal, dx, dy) * vec3(s, 1.));
}
if (kain && !lipat && titikKecil < .024) { // lipatan kain yang bergerak: gradien tingginya memiringkan normal
  float t = lipatan(vAwal); vec3 r1 = cross(q1, normal), r2 = cross(normal, q0); float d = dot(q0, r1); normal = normalize(abs(d) * normal - sign(d) * (dFdx(t) * r1 + dFdy(t) * r2)); oklusi *= clamp(1. + t * 26. - .06, .72, 1.);
}
// Sorotan di kulit pecah oleh pori: normal yang bergetar di dalam satu piksel dijadikan kekasaran, supaya tidak berkelip.
vec3 gx = dFdx(normal), gy = dFdy(normal); kasar = clamp(sqrt(kasar * kasar + min(.18, .35 * (dot(gx, gx) + dot(gy, gy)))), .08, 1.);
#else
if (kain && !lipat) { // mode ringan: tanpa peta normal, tetapi lipatan kain dan rajutannya tetap memiringkan cahaya
  float t = lipatan(vAwal); vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition), r1 = cross(q1, normal), r2 = cross(normal, q0); float d = dot(q0, r1), dekatnya = smoothstep(.05, .012, length(fwidth(vAwal))); normal = normalize(abs(d) * normal - dekatnya * sign(d) * (dFdx(t) * r1 + dFdy(t) * r2)); oklusi *= mix(1., clamp(1. + t * 26. - .06, .72, 1.), dekatnya);
}
#endif
#ifdef STUDIO
kasar = clamp(kasar * uKasar, .05, 1.);
#endif
roughnessFactor = kasar;`;

// Cahaya yang meresap: tiap warna memakai normal yang makin halus dan batas terang-gelap yang makin lebar dari biru ke merah. Pantulan mengilap tetap memakai normal tajam.
// Kulit memakai dua lapis GGX: lapis minyak yang licin di atas lapis kasar, seperti pantulan kulit sungguhan (sorotan kecil yang tajam di dalam kilau yang lebar).
const KILAP = `vec3 specularBRDF = BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	if ( kulit > .4 ) { PhysicalMaterial minyak = material; minyak.roughness = max( .14, material.roughness * .56 ); specularBRDF = mix( specularBRDF, BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, minyak ), .30 * kulit ); }`;
const SERAP = `{ vec3 serap = vec3(.24, .14, .09), nl = mix(vec3(dot(geometryNormal, directLight.direction)), vec3(dot(halus, directLight.direction)), vec3(.60, .35, .20));
  irradiance = mix(irradiance, clamp((nl + serap) / (1. + serap), 0., 1.) * directLight.color, kulit) * mix(1., oklusi, .55); }
	reflectedLight.directDiffuse += irradiance * diffuseBRDF`;
// Yang tertutup kain disusutkan supaya tidak menembus: paha, lengan atas, pinggang celana, dan bagian kaus kaki di atas gulungannya.
const SUSUT = `vZona = _zona; vU = uv; vAwal = position; vNAwal = normal;
{ float z = floor(_zona * .5 + .002), l = _zona - 2. * z, t = l * .8;
  float susut = z == 7. ? .014 * smoothstep(.60, .67, t) : z == 0. ? .0165 * smoothstep(.236, .182, l * .65) : z == 2. ? .036 * smoothstep(.862, .888, position.y) : 0.;
  if (z == 3. && uGaya.y < .45) { // melorot: di atas gulungan ditarik ke sumbu betis sampai masuk ke bawah kulit kaki, gulungannya sendiri sedikit menggembung
    vec2 sumbu = vec2(sign(position.x) * .109, mix(-.022, .008, (t - .09) / .41));
    transformed.xz = mix(transformed.xz, sumbu, smoothstep(uGaya.y - .002, uGaya.y + .012, t) * mix(.07, .30, smoothstep(.416, .436, t)) - .09 * smoothstep(uGaya.y - .034, uGaya.y - .024, t) * smoothstep(uGaya.y + .004, uGaya.y - .004, t));
  }
  transformed -= normal * susut;
  #ifdef STUDIO
  if (uLapis > 8.5) transformed += normal * .0008; // rangka kawat sedikit di atas kulit
  #endif
  // Perawakan: uBadan = dada dan bahu, perut, tebal anggota badan. Kaus dan celana ikut, jadi tidak ada yang menembus.
  float depan = smoothstep(-.03, .07, position.z), ax = abs(position.x), dy = (position.y - 1.06) / .115, inti = 1. - smoothstep(.17, .21, ax);
  if (z == 1. || z == 2.) {
    transformed += (vec3(0., -.15, 1.) * depan * .052 + normal * .017) * uBadan.y * exp(-dy * dy) * inti;
    float dd = (position.y - 1.36) / .075, db = (position.y - 1.41) / .070; transformed += normal * uBadan.x * (.011 * exp(-dd * dd) * inti + .013 * exp(-db * db) * smoothstep(.11, .18, ax));
  }
  float anggota = z == 0. ? smoothstep(.98, .55, l) : z == 7. || z == 3. ? 1. : z == 1. ? smoothstep(.20, .25, ax) : z == 2. ? smoothstep(.90, .75, position.y) : 0.; transformed += normal * (z == 0. ? max(uBadan.z, -.25) : uBadan.z) * .0065 * anggota; // lengan pemain ramping tidak ikut mengecil banyak
  if (z == 1. || z == 2.) { // di kelim, sisi luar dan dalam kain bergeser bersama menjauhi sumbu badan, supaya tepinya tetap rata
    float kelim = z == 1. ? smoothstep(.94, .89, position.y) * inti : 0.; vec3 luar = mix(normal, normalize(vec3(position.x, 0., position.z) + 1e-5), kelim);
    #ifndef RINGAN
    transformed += luar * (lipatan(position) * 1.5 * (z == 2. ? 1. - smoothstep(.84, .87, position.y) : 1.) + .011 * kelim);
    #endif
    // Kain tertinggal gerak badan: menggembung di sisi yang ditinggalkan, menempel di sisi yang didorong (hampir tidak masuk, supaya badan tidak menembus).
    float bebas = z == 1. ? longgarnya(position) : .55 * smoothstep(.86, .66, position.y); vec3 poros = z == 2. ? vec3(sign(position.x) * .10, 0., 0.) : vec3(0.), arah = normalize(vec3(position.x - poros.x, 0., position.z) + 1e-5); if (z == 1. && ax > .235) arah = normalize(vec3(0., -.6, position.z * 4.) + 1e-5);
    float tekan = dot(uAyun, arah); transformed += bebas * (arah * (max(tekan, 0.) + .10 * min(tekan, 0.)) + (uAyun - arah * tekan) * .30); transformed.y += bebas * uAyun.y * .5;
  }
}`;
function ganti(teks, cari, baru) { const s = teks.replace(cari, baru); if (s === teks) console.warn(`Shader pemain tidak cocok dengan versi Three.js ini: ${cari}`); return s; }
// Lapisan teknis di studio: bobot tulang, normal, kekasaran, dan rongga ditampilkan apa adanya, tanpa cahaya dan tanpa pemetaan nada.
function lapisan(v, f) {
  const bobot = (n) => ganti(v, `#include <${n}>`, THREE.ShaderChunk[n].replace(/skinWeight/g, 'bobot'));
  v = ganti(v, '#include <common>', '#include <common>\nuniform float uTulang, uKaku, uLapis; varying vec3 vTulang; vec3 rona(float i) { return .5 + .5 * cos(6.283 * (fract(i * .618034) + vec3(0., .33, .67))); }');
  v = ganti(v, '#include <skinbase_vertex>', `#include <skinbase_vertex>
    vec4 bobot = skinWeight; if (uKaku > .5) { float m = max(max(bobot.x, bobot.y), max(bobot.z, bobot.w)); bobot = step(vec4(m), bobot); bobot /= dot(bobot, vec4(1.)); } // kaku: hanya tulang terkuat, untuk membandingkan dengan pencampuran linear
    vTulang = uTulang < 0. ? rona(skinIndex.x) * bobot.x + rona(skinIndex.y) * bobot.y + rona(skinIndex.z) * bobot.z + rona(skinIndex.w) * bobot.w : vec3(dot(bobot, vec4(equal(skinIndex, vec4(uTulang)))));`);
  v = bobot('skinnormal_vertex'); v = bobot('skinning_vertex');
  f = ganti(f, '#include <dithering_fragment>', `#include <dithering_fragment>
    if (lapis == 3) gl_FragColor.rgb = petaDilihat * .5 + .5;
    else if (lapis == 4) { float k = roughnessFactor; gl_FragColor.rgb = mix(mix(vec3(.10, .09, .38), vec3(.13, .57, .55), smoothstep(0., .5, k)), vec3(.99, .90, .15), smoothstep(.5, 1., k)); }
    else if (lapis == 5) { float k = vTulang.r; gl_FragColor.rgb = (uTulang < 0. ? vTulang : mix(mix(vec3(.05, .07, .35), vec3(.10, .75, .45), smoothstep(0., .5, k)), vec3(1., .25, .08), smoothstep(.5, 1., k))) * (.55 + .45 * max(0., dot(normalize(vNormal), vec3(.3, .5, .8)))); }
    else if (lapis == 6) gl_FragColor.rgb = vec3(oklusi);
    else if (lapis == 9) gl_FragColor = vec4(.36, 1., .85, 1.);`);
  return [v, f];
}
function susun(sh) {
  Object.assign(sh.uniforms, this.userData);
  sh.vertexShader = ganti(ganti(sh.vertexShader, '#include <common>', `#include <common>\nattribute float _zona; uniform vec4 uGaya; uniform vec3 uBadan;${DEKLARASI}${LIPATAN}`), '#include <begin_vertex>', `#include <begin_vertex>\n${SUSUT}`);
  let f = ganti(sh.fragmentShader, '#include <common>', `#include <common>\n${FRAGMEN}`);
  f = ganti(ganti(f, '#include <map_fragment>', WARNA), '#include <normal_fragment_maps>', NORMAL);
  if (!RINGAN) f = ganti(f, '#include <lights_physical_pars_fragment>', ganti(ganti(THREE.ShaderChunk.lights_physical_pars_fragment, 'reflectedLight.directDiffuse += irradiance * diffuseBRDF', SERAP), 'vec3 specularBRDF = BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );', KILAP));
  if (this.defines.STUDIO) { [sh.vertexShader, f] = lapisan(sh.vertexShader, f); }
  if (!RINGAN) f = ganti(f, '#include <lights_fragment_begin>', ganti(THREE.ShaderChunk.lights_fragment_begin, /&& receiveShadow/g, '&& receiveShadow && !muka')); // peta bayangan terlalu kasar untuk lekuk wajah
  sh.fragmentShader = ganti(f, '#include <aomap_fragment>', `float redup = mix(oklusi, 1., .25 * kulit); reflectedLight.indirectDiffuse *= redup; reflectedLight.indirectSpecular *= redup * redup * (kain ? .55 : 1.);
// Cahaya langit yang menyapu tepi badan: bentuk otot dan lipatan terbaca juga di sisi yang gelap.
float tepi = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.6); reflectedLight.indirectDiffuse += tepi * redup * (.45 + .55 * max(0., (viewMatrix * vec4(0., 1., 0., 0.)).y * normal.y)) * mix(diffuseColor.rgb, vec3(.42, .50, .60), .30) * (kain ? .55 : .30);`);
}

const tetap = {};
// tex: lihat TEXTURES di players.js; ciri: warna dan gaya satu pemain.
export function bahanPemain(tex, nomor, { kit, wajah, sarung, studio, ...ciri }) {
  tetap.ubin ??= ubin();
  const m = new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.9, side: THREE.DoubleSide, defines: { SARUNG: sarung ? 1 : 0, ...(RINGAN && { RINGAN: 1, PEMAIN: 1 }), ...(studio && { STUDIO: 1, PCF_U: 1 }) } });
  const isi = { tKit: kit, tWajah: wajah, tNormal: tex.player_normal, tNormalWajah: tex.face_normal, tData: tex.player_data, tDataWajah: tex.face_data, tUbin: tetap.ubin, tNomor: nomor, uMulut: 0, ...(studio && { uLapis: 0, uKasar: 1, uNormal: 1, uTulang: -1, uKaku: 0, uPcf: 12 }), ...ciri };
  for (const k in isi) m.userData[k] = { value: isi[k] };
  m.onBeforeCompile = susun; m.customProgramCacheKey = () => 'pemain';
  return m;
}
