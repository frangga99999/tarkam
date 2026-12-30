// Efek jurus pamungkas: api, pusaran angin, sinar, ledakan jamur, dan bola bayangan. Hanya tampilan; aturannya di pamungkas.js.
// Semua dihitung shader dan disembunyikan saat tidak dipakai, jadi permainan biasa tidak menanggung biayanya. Warna ditulis langsung sebagai warna layar (tanpa tone mapping) supaya tetap menyala saat dunia digelapkan.
import * as THREE from 'three';
import { PAMUNGKAS, bayangan, ketinggian } from './pamungkas.js';

const N = 2000, { clamp, lerp, damp } = THREE.MathUtils, TAU = Math.PI * 2, { sin, cos, min, max, exp, random, floor } = Math;
const API = 0, ASAP = 1, CAHAYA = 2, KEPING = 3; // jenis butiran
const RIUH = `
  float acak(vec3 p) { p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float riuh(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
    return mix(mix(mix(acak(i), acak(i + vec3(1,0,0)), f.x), mix(acak(i + vec3(0,1,0)), acak(i + vec3(1,1,0)), f.x), f.y), mix(mix(acak(i + vec3(0,0,1)), acak(i + vec3(1,0,1)), f.x), mix(acak(i + vec3(0,1,1)), acak(i + vec3(1,1,1)), f.x), f.y), f.z); }
  float awan(vec3 p) { return .54 * riuh(p) + .30 * riuh(p * 2.07 + 5.) + .16 * riuh(p * 4.2 + 9.); }
  vec3 bara(float t) { return mix(mix(mix(vec3(.25, .03, .0), vec3(.93, .24, .02), smoothstep(.0, .35, t)), vec3(1., .66, .12), smoothstep(.3, .65, t)), vec3(1., .97, .82), smoothstep(.62, 1., t)); }`;
// Campuran pra-kali: alfa 0 berarti cahaya murni yang ditambahkan, alfa 1 berarti menutupi (asap).
const bahan = (uniforms, vertexShader, fragmentShader, side = THREE.DoubleSide) => new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader: RIUH + fragmentShader, side, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
const u = (value) => ({ value });

function butiran() {
  const geo = new THREE.BufferGeometry(), larik = ['lahir', 'gerak', 'sifat', 'warna'].map((n) => { const a = new THREE.BufferAttribute(new Float32Array(N * 4), 4); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(n, a); return a; });
  larik[0].array.fill(-99);
  const uniforms = { waktu: u(0), tinggi: u(1) }, ukur = new THREE.Vector2();
  const points = new THREE.Points(geo, bahan(uniforms, `
    attribute vec4 lahir, gerak, sifat, warna; uniform float waktu, tinggi; varying vec4 vW; varying vec3 vS;
    void main() { float umur = waktu - lahir.w, t = umur / gerak.w; vec3 p = lahir.xyz + gerak.xyz * (1. - exp(-sifat.y * umur)) / max(sifat.y, .01); p.y = max(.03, p.y - .5 * sifat.z * umur * umur);
      vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = t >= 0. && t < 1. ? projectionMatrix * mv : vec4(2., 2., 2., 1.);
      gl_PointSize = sifat.x * (warna.w < 1.5 ? .35 + .9 * sqrt(max(t, 0.)) : 1. - .6 * t) * tinggi * .5 * projectionMatrix[1][1] / -mv.z; vW = warna; vS = vec3(t, fract(lahir.w * 37.3 + lahir.x * 5.1) * 6.28, umur); }`, `
    varying vec4 vW; varying vec3 vS;
    void main() { vec2 q = (gl_PointCoord - .5) * 2.; float r = length(q), t = vS.x; if (r > 1.) discard;
      if (vW.w > 2.5) { float s = sin(vS.y + vS.z * 9.), c = cos(vS.y + vS.z * 9.); q = mat2(c, s, -s, c) * q; if (abs(q.x) * 1.3 + abs(q.y) * 2.2 > 1.) discard; gl_FragColor = vec4(vW.rgb * (.8 + .4 * q.y), 1.) * smoothstep(1., .8, t); return; }
      if (vW.w > 1.5) { float g = pow(1. - r, 2.2) + .9 * smoothstep(.34, .1, r); gl_FragColor = vec4(vW.rgb * g * (1. - t) + vec3(1.) * smoothstep(.26, .0, r) * (1. - t) * .7, 0.); return; }
      float s = sin(vS.y), c = cos(vS.y), n = awan(vec3(mat2(c, s, -s, c) * q * 1.9, vS.y * 3. + vS.z * 1.6)), a = smoothstep(1., .25, r + (n - .5) * 1.1);
      if (vW.w > .5) { a *= smoothstep(0., .12, t) * (1. - t) * (1. - t) * .62; gl_FragColor = vec4(vW.rgb * (.72 + .5 * n - .22 * q.y) * a, a); return; }
      float panas = clamp((1. - t) * 1.25 - r * .55 + (n - .5) * 1.1, 0., 1.); a *= smoothstep(1., .55, t); gl_FragColor = vec4(bara(panas) * a, a * .28 + a * t * .3); }`));
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  points.frustumCulled = false; points.renderOrder = 5; points.onBeforeRender = (r) => { uniforms.tinggi.value = r.getDrawingBufferSize(ukur).y; };
  let next = 0, akhir = 0;
  return {
    points,
    // hambat: seberapa cepat geraknya habis; berat: percepatan ke bawah (negatif = membubung).
    tambah(jenis, x, y, z, vx, vy, vz, umur, besar, { hambat = 1.5, berat = 0, warna = [1, 1, 1] } = {}) {
      const w = uniforms.waktu.value; larik[0].setXYZW(next, x, y, z, w); larik[1].setXYZW(next, vx, vy, vz, umur); larik[2].setXYZW(next, besar, hambat, berat, 0); larik[3].setXYZW(next, ...warna, jenis);
      next = (next + 1) % N; akhir = max(akhir, w + umur); for (const a of larik) a.needsUpdate = true;
    },
    update(waktu) { uniforms.waktu.value = waktu; points.visible = waktu < akhir; },
  };
}

// Corong angin berdiri: dua lapis dinding yang berpilin, melebar ke atas, dan bergoyang.
function corong() {
  const geo = new THREE.CylinderGeometry(1, 1, 1, 40, 26, true).translate(0, 0.5, 0), group = new THREE.Group(), v = { waktu: u(0), kuat: u(0), warna: u(new THREE.Color(1, 1, 1)), lebar: u(new THREE.Vector2(0.4, 2)), tinggi: u(6), goyang: u(0.35) };
  for (const lapis of [0, 1]) group.add(new THREE.Mesh(geo, bahan({ ...v, lapis: u(lapis) }, `
    uniform float waktu, tinggi, goyang, lapis; uniform vec2 lebar; varying vec3 vP; varying float vTepi;
    void main() { float h = position.y, r = mix(lebar.x, lebar.y, pow(h, 1.25)) * (lapis > .5 ? .62 : 1.); r *= 1. + .10 * sin(h * 17. - waktu * 13. + atan(position.z, position.x) * 2.);
      vec3 p = vec3(position.x * r, h * tinggi, position.z * r); p.xz += goyang * h * vec2(sin(h * 3.4 - waktu * 4.1), cos(h * 2.9 - waktu * 3.3)) * lebar.y * .5;
      vec3 n = normalize(normalMatrix * vec3(position.x, -.25, position.z)); vec4 mv = modelViewMatrix * vec4(p, 1.); vTepi = abs(dot(n, normalize(-mv.xyz))); vP = vec3(position.x, h, position.z); gl_Position = projectionMatrix * mv; }`, `
    uniform float waktu, kuat, lapis; uniform vec3 warna; varying vec3 vP; varying float vTepi;
    void main() { float a = waktu * (lapis > .5 ? 15. : 10.) - vP.y * 7., s = sin(a), c = cos(a); vec2 q = mat2(c, s, -s, c) * vP.xz;
      float n = awan(vec3(q * 2.1, vP.y * 4.2 - waktu * 1.4)), pita = smoothstep(.36, .80, n + .16 * sin(vP.y * 40. + atan(q.y, q.x) * 3.));
      float w = pita * smoothstep(0., .05, vP.y) * smoothstep(1., .55, vP.y) * mix(.45, 1., smoothstep(.9, .15, vTepi)) * kuat; vec3 col = warna * (.62 + .75 * n); gl_FragColor = vec4(col * w * .9, w * .62); }`)));
  for (const m of group.children) { m.frustumCulled = false; m.renderOrder = 4; }
  group.visible = false;
  return { group, v };
}

// Gumpalan api: bola yang permukaannya bergolak. umur 0 = putih menyala, 1 = habis menjadi asap yang terkoyak.
function gumpal(detail) {
  const v = { waktu: u(0), umur: u(1), golak: u(0.35), redup: u(0), asap: u(0) }, m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, detail), bahan(v, `${RIUH}
    uniform float waktu, golak; varying vec3 vP; varying float vN, vTepi;
    void main() { vN = awan(position * 1.9 + vec3(0., -waktu * 1.7, waktu * .6)); vec3 p = position * (1. + golak * (vN - .45) * 2.); vec4 mv = modelViewMatrix * vec4(p, 1.); vP = position; vTepi = abs(dot(normalize(normalMatrix * position), normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }`, `
    uniform float waktu, umur, redup, asap; varying vec3 vP; varying float vN, vTepi;
    void main() { float n = awan(vP * 4.6 + vec3(1.7, -waktu * 2.4, 0.)), k = vN * .6 + n * .55, a = smoothstep(umur * 1.15 - .12, umur * 1.15 + .12, k) * smoothstep(.02, .38, vTepi);
      float panas = clamp(1.35 - umur * 1.7 - redup + (k - .55) * 1.6 - (1. - vTepi) * .5, 0., 1.); vec3 api = bara(panas), debu = vec3(.30, .23, .18) * (.45 + 1.1 * n);
      float s = clamp(asap + smoothstep(.42, .85, umur), 0., 1.) * (1. - panas * .75); gl_FragColor = vec4(mix(api, debu, s) * a, a * mix(.55, .92, s)); }`, THREE.FrontSide));
  m.visible = false; m.frustumCulled = false; m.renderOrder = 4; return { m, v };
}

// Sinar: tabung bersilang inti putih dan selubung bercahaya.
function sinar() {
  const v = { waktu: u(0), kuat: u(0), panjang: u(1) }, m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 18, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), bahan(v, `
    varying vec3 vP; varying float vTepi; void main() { vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.); vTepi = abs(dot(normalize(normalMatrix * vec3(position.xy, 0.)), normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }`, `
    uniform float waktu, kuat, panjang; varying vec3 vP; varying float vTepi;
    void main() { float z = vP.z * panjang, n = awan(vec3(vP.xy * 1.6, z * .9 - waktu * 34.)), denyut = .75 + .25 * sin(z * 2.2 - waktu * 60.); float inti = smoothstep(.72, .97, vTepi), sel = pow(vTepi, 2.4) * (.35 + .75 * n) * denyut;
      vec3 c = vec3(.08, .55, 1.) * sel * 1.1 + vec3(.35, .95, 1.) * inti * .8 + vec3(1.) * smoothstep(.88, .99, vTepi); gl_FragColor = vec4(c * kuat, 0.); }`));
  m.visible = false; m.frustumCulled = false; m.renderOrder = 6; return { m, v };
}

// Lingkaran batik kawung di tanah: dua cincin berlawanan arah, menyala selama tenaga dikumpulkan.
function rajah() {
  const v = { waktu: u(0), kuat: u(0), isi: u(0), warna: u(new THREE.Color()) }, m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), bahan(v, 'varying vec2 vU; void main() { vU = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', `
    uniform float waktu, kuat, isi; uniform vec3 warna; varying vec2 vU;
    float garis(float d, float w) { return exp(-d * d / (w * w)); }
    float kelopak(vec2 q, float n, float r0, float l, float w) { float a = atan(q.y, q.x), s = 6.2832 / n; a = mod(a + s * .5, s) - s * .5; vec2 p = vec2(cos(a), sin(a)) * length(q) - vec2(r0, 0.); float t = clamp(p.x / l, -1., 1.); return abs(p.x) < l ? garis(abs(p.y) - w * (1. - t * t), .012) + .35 * garis(p.y, .006) : 0.; }
    void main() { float r = length(vU); if (r > 1.) discard; float s = sin(waktu * .9), c = cos(waktu * .9); vec2 a = mat2(c, s, -s, c) * vU, b = mat2(c, -s, s, c) * vU; float sudut = atan(b.y, b.x);
      float g = garis(r - .95, .014) + .7 * garis(r - .88, .007) + .8 * garis(r - .56, .010) + kelopak(a, 8., .72, .15, .085) + kelopak(b, 6., .34, .17, .10) + step(.89, r) * step(r, .945) * step(.62, fract(sudut * 12. / 6.2832)) * .55;
      float busur = step(fract(atan(vU.y, vU.x) / 6.2832 + .5), isi) * garis(r - .985, .012) * 1.6, kabut = smoothstep(1., .1, r) * awan(vec3(vU * 3., waktu * .8)) * .32;
      vec3 k = warna * (g + busur + kabut) + vec3(1.) * g * g * .12; gl_FragColor = vec4(k * kuat, .10 * kuat * g); }`));
  m.visible = false; m.renderOrder = 3; return { m, v };
}
// Selubung tenaga yang menjilat ke atas mengitari badan.
function selubung() {
  const v = { waktu: u(0), kuat: u(0), warna: u(new THREE.Color()) }, m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 30, 18, true).translate(0, 0.5, 0), bahan(v, `${RIUH}
    uniform float waktu, kuat; varying vec3 vP; varying float vTepi;
    void main() { float h = position.y, n = awan(vec3(position.xz * 1.6, h * 2.2 - waktu * 2.6)), r = (.44 + .30 * sin(min(1., h * 1.5) * 2.2)) * (1. - .55 * h * h) + (n - .5) * .34 * h; vec3 p = vec3(position.x * r, h * (2.3 + .5 * kuat), position.z * r); vec4 mv = modelViewMatrix * vec4(p, 1.);
      vTepi = 1. - abs(dot(normalize(normalMatrix * vec3(position.x, .2, position.z)), normalize(-mv.xyz))); vP = vec3(position.x, h, position.z); gl_Position = projectionMatrix * mv; }`, `
    uniform float waktu, kuat; uniform vec3 warna; varying vec3 vP; varying float vTepi;
    void main() { float n = awan(vec3(vP.xz * 2.4, vP.y * 3.4 - waktu * 4.2)), lidah = smoothstep(.30 + .55 * vP.y, .62 + .5 * vP.y, n + .16), w = lidah * (.16 + .85 * pow(vTepi, 1.5) * smoothstep(1., .72, vTepi)) * smoothstep(0., .06, vP.y) * kuat; gl_FragColor = vec4((warna + vec3(.55) * smoothstep(.62, .85, n)) * w, w * .10); }`));
  m.visible = false; m.frustumCulled = false; m.renderOrder = 4; return { m, v };
}
// Pita cahaya yang selalu menghadap kamera: jejak kaki & tangan, dan sambaran petir. titik[0] = ujung yang paling baru.
const RUAS = 22;
function pita(lebar) {
  const geo = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(new Float32Array(RUAS * 6), 3), ke = new THREE.BufferAttribute(new Float32Array(RUAS * 6), 3), sisi = new Float32Array(RUAS * 4), idx = [];
  for (let i = 0; i < RUAS; i++) { sisi.set([-1, i / (RUAS - 1), 1, i / (RUAS - 1)], i * 4); if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); }
  pos.setUsage(THREE.DynamicDrawUsage); ke.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('position', pos); geo.setAttribute('ke', ke); geo.setAttribute('sisi', new THREE.BufferAttribute(sisi, 2)); geo.setIndex(idx);
  const v = { warna: u(new THREE.Color()), kuat: u(0), lebar: u(lebar), petir: u(0) }, m = new THREE.Mesh(geo, bahan(v, `
    attribute vec3 ke; attribute vec2 sisi; uniform float lebar, petir; varying vec2 vS;
    void main() { vec4 mv = modelViewMatrix * vec4(position, 1.); vec3 t = (modelViewMatrix * vec4(ke, 0.)).xyz, n = cross(t, -mv.xyz); float l = length(n); vS = sisi; mv.xyz += (l > 1e-5 ? n / l : vec3(0., 1., 0.)) * sisi.x * lebar * mix(1. - sisi.y, .45 + .55 * (1. - sisi.y), petir); gl_Position = projectionMatrix * mv; }`, `
    uniform vec3 warna; uniform float kuat, petir; varying vec2 vS; void main() { float x = 1. - abs(vS.x), w = pow(x, 1.6) * mix((1. - vS.y) * (1. - vS.y), 1., petir), inti = smoothstep(.62, 1., x); gl_FragColor = vec4((warna * w + vec3(1.) * inti * mix(1. - vS.y, 1., petir) * .8) * kuat, 0.); }`));
  m.visible = false; m.frustumCulled = false; m.renderOrder = 6; const titik = Array.from({ length: RUAS }, () => new THREE.Vector3());
  const tulis = () => { for (let i = 0; i < RUAS; i++) { const a = titik[i], b = titik[min(RUAS - 1, i + 1)], c = titik[max(0, i - 1)]; for (const j of [i * 2, i * 2 + 1]) { pos.setXYZ(j, a.x, a.y, a.z); ke.setXYZ(j, c.x - b.x, c.y - b.y, c.z - b.z); } } pos.needsUpdate = ke.needsUpdate = true; };
  return { m, v, titik, sisa: 0, segar: false,
    ikut(p) { if (!this.segar) { titik.forEach((t) => t.copy(p)); this.segar = true; } const akhir = titik.pop(); titik.unshift(akhir.copy(p)); tulis(); },
    sambar(a, b, liar) { titik.forEach((t, i) => { const w = i / (RUAS - 1), l = liar * sin(w * Math.PI) ** 0.6; t.lerpVectors(a, b, w); t.x += (random() - 0.5) * l; t.y += (random() - 0.5) * l * 0.6; t.z += (random() - 0.5) * l; }); this.sisa = 0.11 + 0.1 * random(); v.petir.value = 1; tulis(); } };
}
// Bekas di tanah: retakan yang masih membara lalu mendingin, dengan tanah gosong di sekitarnya.
function bekasTanah() {
  const v = { umur: u(1), benih: u(0), pilin: u(0), warna: u(new THREE.Color()) }, m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), bahan(v, 'varying vec2 vU; void main() { vU = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', `
    uniform float umur, benih, pilin; uniform vec3 warna; varying vec2 vU;
    void main() { float r = length(vU); if (r > 1.) discard; float a = atan(vU.y, vU.x) + pilin * (1. - r) * 3.4 + benih, n = awan(vec3(vU * 4., benih * 7.)), buka = smoothstep(0., .035, umur);
      float jari = 5. + floor(fract(benih * 3.7) * 4.), k = abs(sin(a * jari * .5 + (n - .5) * 5. + r * 3.)), cabang = abs(sin(a * jari * 1.5 + n * 9. + r * 9.)), l = mix(.10, .02, r) * buka;
      float retak = smoothstep(l, l * .25, k * r) * smoothstep(1., .72, r / max(buka, .01)) + .7 * smoothstep(l * .8, .0, cabang * r) * smoothstep(.25, .5, r) * smoothstep(.92, .6, r); retak = clamp(retak, 0., 1.) * smoothstep(.02, .10, r);
      float gosong = smoothstep(.95, .1, r + (n - .5) * .5) * .62, habis = smoothstep(1., .7, umur), panas = exp(-umur * 9.) * (.7 + .6 * n), a2 = max(gosong, retak * .85) * habis; gl_FragColor = vec4(vec3(.045, .032, .024) * a2 + warna * retak * panas * 1.6 + warna * gosong * panas * panas * .5, a2); }`));
  m.visible = false; m.renderOrder = 2; return { m, v, t: 99, lama: 1 };
}
// Sayap api yang mengepak di kedua sisi bola.
function sayap() {
  const v = { waktu: u(0), kuat: u(0) }, geo = new THREE.PlaneGeometry(1, 1, 14, 8).translate(0.5, 0, 0), group = new THREE.Group();
  for (const s of [1, -1]) { const m = new THREE.Mesh(geo, bahan({ ...v, arah: u(s) }, `
    uniform float waktu, arah; varying vec2 vU; void main() { vU = vec2(position.x, position.y); float k = sin(waktu * 15. - position.x * 1.9) * .75 + .25; vec3 p = vec3(arah * position.x * 2.5 * cos(k * position.x * .8), position.x * k * 1.25, -position.y * 1.5 - position.x * position.x * 1.2); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`, `
    uniform float waktu, kuat; varying vec2 vU; void main() { float x = vU.x, y = vU.y + .5, n = awan(vec3(x * 4. - waktu * 3.4, y * 5. + waktu * 6., waktu)), bulu = .5 + .5 * sin(x * 26. + y * 7.), tepi = smoothstep(0., .14, y) * smoothstep(1. - .72 * x * x - .22 * bulu, .55 - .5 * x, y) * smoothstep(1., .72, x);
      float a = tepi * smoothstep(.18, .55, n + .32 * (1. - x)), panas = clamp(1.05 - x * .55 - y * .35 + (n - .5) * .9, 0., 1.); gl_FragColor = vec4(bara(panas) * a, a * .22) * kuat; }`)); m.frustumCulled = false; m.renderOrder = 5; group.add(m); }
  group.visible = false; return { group, v };
}

export function createJurusFx(scene, ball) {
  const p = butiran(), topan = corong(), badai = corong(), komet = gumpal(9), bola = gumpal(16), topi = gumpal(18), batang = corong(), laser = sinar(), cincin = [], tanda = rajah(), aura = selubung(), garuda = sayap(), jejakKaki = pita(0.17), jejakTangan = [pita(0.075), pita(0.075)], petir = Array.from({ length: 5 }, () => pita(0.06)), bekas = Array.from({ length: 6 }, bekasTanah);
  scene.add(tanda.m, aura.m, garuda.group, jejakKaki.m, ...jejakTangan.map((j) => j.m), ...petir.map((j) => j.m), ...bekas.map((j) => j.m));
  scene.add(p.points, topan.group, badai.group, batang.group, komet.m, bola.m, topi.m, laser.m);
  for (let i = 0; i < 6; i++) { // gelombang kejut dan lingkaran tenaga
    const v = { umur: u(1), warna: u(new THREE.Color()), tebal: u(0.12), waktu: u(0) }, m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bahan(v, 'varying vec2 vU; void main() { vU = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', `
      uniform float umur, tebal, waktu; uniform vec3 warna; varying vec2 vU; void main() { float r = length(vU), a = atan(vU.y, vU.x), n = awan(vec3(cos(a) * 3., sin(a) * 3., waktu * 2.)), d = (r - .86) / tebal, w = exp(-d * d) + .35 * smoothstep(.86, .3, r) * smoothstep(0., .8, r) * n; w *= (.6 + .8 * n) * (1. - umur) * step(r, 1.); gl_FragColor = vec4(warna * w, w * .15); }`));
    m.visible = false; m.renderOrder = 3; scene.add(m); cincin.push({ m, v, t: 9, lama: 1, dari: 0, ke: 1, ikut: null });
  }
  // Bola bayangan: rupanya sama persis dengan bola asli.
  const hantu = Array.from({ length: 10 }, () => { const b = ball.clone(); b.visible = false; b.castShadow = true; scene.add(b); return b; });
  const lampu = { x: 0, y: 0, z: 0, warna: new THREE.Color(), kuat: 0 }, S = { ledak: null, beam: null, gelap: 0, kilat: 0, guncang: 0 }, v3 = new THREE.Vector3(), arah = new THREE.Vector3(), k3 = new THREE.Vector3(), k4 = new THREE.Vector3(), titikKaki = new THREE.Vector3();
  let waktu = 0, urut = 0, hangat = true, jejak = null;
  const acak = (r) => (random() - 0.5) * 2 * r, JINGGA = [1, 0.45, 0.08], BIRU = [0.15, 0.6, 1], TANAH = [0.62, 0.47, 0.32], ANGIN = [0.62, 0.86, 0.95], i2 = (w) => (random() < 0.5 ? w : [0.55, 0.8, 1]), BESAR = { api: 1, atom: 0.7, tapi: 1.12, hapi: 0.95, dewa: 1.75 };
  const WARNA = { api: JINGGA, atom: [1, 0.62, 0.12], laser: BIRU, topan: [0.42, 0.95, 0.9], seribu: [0.86, 0.5, 1], badai: [1, 0.82, 0.5], tapi: [1, 0.3, 0.05], hapi: [1, 0.6, 0.12], dewa: [1, 0.84, 0.42] }; let urutPetir = 0, urutBekas = 0, usai = null; // usai: jurus terakhir yang lepas, untuk penutup saat gol
  const kilatan = (x0, y0, z0, x1, y1, z1, warna, liar) => { const j = petir[urutPetir++ % petir.length]; j.v.warna.value.setRGB(...warna); j.sambar(v3.set(x0, y0, z0), k4.set(x1, y1, z1), liar); };
  const retakkan = (x, z, besar, warna, lama = 7, pilin = 0) => { const b = bekas[urutBekas++ % bekas.length]; Object.assign(b, { t: 0, lama }); b.v.benih.value = random() * 6; b.v.pilin.value = pilin; b.v.warna.value.setRGB(...warna); b.m.position.set(x, 0.025 + 0.002 * (urutBekas % 6), z); b.m.scale.setScalar(besar); };
  const terangi = (x, y, z, warna, kuat) => { if (kuat <= lampu.kuat) return; Object.assign(lampu, { x, y, z, kuat }); lampu.warna.setRGB(...warna); };
  function gelombang(x, y, z, dari, ke, lama, warna, tebal = 0.12, tegak = null) {
    const c = cincin[urut++ % cincin.length]; Object.assign(c, { t: 0, lama, dari, ke }); c.v.warna.value.setRGB(...warna); c.v.tebal.value = tebal; c.m.position.set(x, y, z); if (tegak) c.m.lookAt(v3.set(x, y, z).add(tegak)); else c.m.rotation.set(-Math.PI / 2, 0, 0);
  }
  // Butiran yang mengitari titik (x, z), seperti terseret pusaran.
  function pusar(jenis, x, y, z, r, laju, naik, umur, besar, opsi) { const a = random() * TAU; p.tambah(jenis, x + cos(a) * r, y, z + sin(a) * r, -sin(a) * laju, naik, cos(a) * laju, umur, besar, opsi); }
  function sembur(jenis, n, x, y, z, laju, umur, besar, opsi, arahX = 0, arahZ = 0) { for (let i = 0; i < n; i++) { const a = random() * TAU, e = random() * 1.5 - 0.35, s = laju * (0.35 + 0.65 * random()); p.tambah(jenis, x, y, z, cos(a) * cos(e) * s + arahX, max(-0.2, sin(e)) * s, sin(a) * cos(e) * s + arahZ, umur * (0.6 + 0.8 * random()), besar * (0.6 + 0.8 * random()), opsi); } }

  const lewat = (a, b, n) => floor(a / n) !== floor(b / n); // n besar: saat melewati nol
  // Selama ancang-ancang: tenaga dikumpulkan di kaki, tangan, dan bola.
  function mengumpul(P, dt, pemain) {
    const { by, jenis } = P, t = P.t, J = PAMUNGKAS[jenis], isi = clamp(t / J.lepas, 0, 1), b = ball.position, tiap = (laju) => { const n = laju * dt; return floor(n) + (random() < n % 1 ? 1 : 0); }, kakiR = pemain.feet[1].getWorldPosition(k3), W = WARNA[jenis], h = ketinggian(jenis, t);
    tanda.m.position.set(by.x, 0.03, by.z); tanda.m.scale.setScalar(1.5 + 0.7 * min(1, t * 4)); tanda.v.kuat.value = max(0, 1 - h / 6) * min(1, t * 5) * (0.75 + 0.25 * sin(waktu * 23)); tanda.v.isi.value = isi; tanda.v.warna.value.setRGB(...W);
    aura.m.position.set(by.x, h, by.z); aura.v.kuat.value = min(1, t * 3) * (0.55 + 0.45 * isi); aura.v.warna.value.setRGB(...W);
    for (const j of [jejakKaki, ...jejakTangan]) j.v.warna.value.setRGB(...W); jejakKaki.ikut(titikKaki.copy(kakiR)); pemain.hands.forEach((h, i) => jejakTangan[i].ikut(h.getWorldPosition(v3))); jejakKaki.v.kuat.value = 1; for (const j of jejakTangan) j.v.kuat.value = 0.8;
    // Kerikil dan tanah terangkat pelan dari tanah, makin banyak makin penuh tenaganya; tiap denyut mengirim gelombang kecil.
    if (h < 1) for (let i = tiap(16 + 26 * isi); i--;) { const a = random() * TAU, r = 0.5 + 1.7 * random(); p.tambah(KEPING, by.x + cos(a) * r, 0.05, by.z + sin(a) * r, 0, 0.5 + 0.9 * isi, 0, 1.1, 0.045 + 0.03 * random(), { warna: [0.30, 0.17, 0.09], hambat: 0.3, berat: -0.6 }); }
    if (lewat(t - dt, t, lerp(0.34, 0.16, isi))) gelombang(by.x, h + 0.05, by.z, 0.4, 1.8 + 1.4 * isi, 0.42, W, 0.08);
    if (t > J.lepas - 0.12 && t - dt <= J.lepas - 0.12) { S.kilat = max(S.kilat, 0.5); sembur(CAHAYA, 16, b.x, b.y, b.z, 4, 0.3, 0.12, { warna: W }); }
    if (jenis === 'api') {
      for (let i = tiap(40 + 90 * isi); i--;) p.tambah(API, kakiR.x + acak(0.07), kakiR.y + acak(0.07), kakiR.z + acak(0.07), acak(0.3), 0.9 + random(), acak(0.3), 0.4, 0.34 + 0.22 * isi, { hambat: 1 });
      if (t < 0.8) for (const h of pemain.hands) { h.getWorldPosition(v3); for (let i = tiap(26); i--;) p.tambah(API, v3.x + acak(0.04), v3.y, v3.z + acak(0.04), 0, 0.9, 0, 0.34, 0.24); }
      for (let i = tiap(36); i--;) pusar(CAHAYA, by.x, 0.05, by.z, 0.5 + 0.9 * random(), 0.6, 1.6 + 1.6 * random(), 0.8, 0.075, { warna: JINGGA, hambat: 0.4 });
      if (t > 0.7) for (let i = tiap(50); i--;) p.tambah(API, b.x + acak(0.12), b.y, b.z + acak(0.12), 0, 0.8, 0, 0.35, 0.3); terangi(kakiR.x, max(0.5, kakiR.y), kakiR.z, JINGGA, 7 + 12 * isi + 3 * sin(waktu * 41));
    } else if (jenis === 'laser') {
      for (let i = tiap(40 + 80 * isi); i--;) { const a = random() * TAU, e = acak(1.2), r = 0.8 + 0.8 * random(), u = 0.42; v3.set(cos(a) * cos(e), sin(e), sin(a) * cos(e)); p.tambah(CAHAYA, b.x + v3.x * r, max(0.05, b.y + v3.y * r), b.z + v3.z * r, -v3.x * r / u, -v3.y * r / u, -v3.z * r / u, u, 0.09, { warna: BIRU, hambat: 0.01 }); }
      p.tambah(CAHAYA, b.x, b.y, b.z, 0, 0, 0, 0.09, 0.5 + 1.3 * isi + 0.12 * sin(waktu * 50), { warna: [0.10, 0.42 * isi + 0.15, 1] }); if (random() < dt * (4 + 12 * isi)) { const a = random() * TAU; kilatan(b.x + cos(a) * (0.7 + isi), 0.05, b.z + sin(a) * (0.7 + isi), b.x, b.y, b.z, BIRU, 0.35); } for (let i = 0; i < 3; i++) { const a = waktu * (5 + 7 * isi) + i * TAU / 3, r = 0.75 * (1 - 0.6 * isi); p.tambah(CAHAYA, b.x + cos(a) * r, b.y + 0.3 * sin(a * 1.3 + i), b.z + sin(a) * r, 0, 0, 0, 0.22, 0.13, { warna: [0.4, 0.8, 1] }); } if (random() < dt * 5) gelombang(b.x, b.y, b.z, 1.5 * isi + 0.5, 0.15, 0.35, BIRU, 0.07, arah.set(acak(1), acak(1), 1)); terangi(b.x, b.y, b.z, BIRU, 5 + 13 * isi);
    } else if (jenis === 'atom') {
      p.tambah(CAHAYA, b.x, b.y, b.z, 0, 0, 0, 0.09, 0.4 + 1.3 * isi + 0.15 * sin(waktu * 34), { warna: [1, 0.35 + 0.2 * sin(waktu * 34), 0.05] });
      for (let i = tiap(50 + 60 * isi); i--;) p.tambah(random() < 0.5 ? API : ASAP, b.x + acak(0.1), b.y + acak(0.1), b.z + acak(0.1), acak(0.4), acak(0.4), acak(0.4), 0.5, 0.32, { warna: [0.3, 0.26, 0.24] });
      if (t > 0.45 && t < 0.8) for (let i = tiap(60); i--;) pusar(ASAP, by.x, 0.1, by.z, 0.4 + 0.5 * random(), 2, 0.4, 0.6, 0.5, { warna: TANAH }); terangi(b.x, b.y, b.z, JINGGA, 6 + 14 * isi); if (lewat(t - dt, t, lerp(0.3, 0.09, isi))) { gelombang(b.x, b.y, b.z, 0.2, 0.9 + 0.9 * isi, 0.3, W, 0.1, arah.set(0, 0.2, 1)); if (isi > 0.4) kilatan(b.x, b.y, b.z, b.x + acak(1.3), max(0.1, b.y + acak(1.2)), b.z + acak(1.3), W, 0.3); }
    } else if (jenis === 'seribu') {
      const h = pemain.hands; for (let i = tiap(46); i--;) { h[i % 2].getWorldPosition(v3); const w = new THREE.Color().setHSL(random(), 0.85, 0.6); p.tambah(CAHAYA, v3.x, v3.y, v3.z, acak(0.4), 0.3 + acak(0.4), acak(0.4), 0.6, 0.10, { warna: [w.r, w.g, w.b] }); }
      p.tambah(CAHAYA, b.x, b.y, b.z, 0, 0, 0, 0.22, 0.42, { warna: [0.7 + 0.3 * sin(waktu * 9), 0.7 + 0.3 * sin(waktu * 9 + 2), 0.7 + 0.3 * sin(waktu * 9 + 4)] }); terangi(b.x, b.y, b.z, [0.9, 0.8, 1], 6); for (let i = 0; i < 6; i++) { const a = waktu * 3 + i * TAU / 6, r = 0.7 + 0.9 * isi, w = new THREE.Color().setHSL(i / 6, 0.85, 0.6); p.tambah(CAHAYA, by.x + cos(a) * r, 0.9 + 0.5 * sin(a * 2 + i), by.z + sin(a) * r, 0, 0, 0, 0.3, 0.16 + 0.1 * isi, { warna: [w.r, w.g, w.b] }); }
    } else if (jenis === 'tapi' || jenis === 'hapi') { // api di kedua kaki, atau di kening; bola ikut terbakar begitu dicungkil
      const naik = jenis === 'tapi' ? 1.06 : 1.02, terbang = t > naik, bakar = clamp((t - 0.46) / 0.5, 0, 1);
      if (jenis === 'tapi') for (const kaki of pemain.feet) { kaki.getWorldPosition(v3); for (let i = tiap(34 + 90 * isi + (terbang ? 90 : 0)); i--;) p.tambah(API, v3.x + acak(0.08), v3.y + acak(0.08), v3.z + acak(0.08), acak(0.3), terbang ? acak(0.4) : 0.9 + random(), acak(0.3), 0.42, 0.32 + 0.3 * isi, { hambat: 1 }); }
      else { pemain.head.getWorldPosition(v3); for (let i = tiap(20 + 150 * isi); i--;) { const a = random() * TAU, r = 0.13 + 0.05 * random(); p.tambah(API, v3.x + cos(a) * r, v3.y + 0.06 + 0.12 * random(), v3.z + sin(a) * r, acak(0.2), 0.8 + 1.1 * random(), acak(0.2), 0.36, 0.2 + 0.24 * isi, { hambat: 1 }); } }
      for (let i = tiap(40 * bakar + (terbang ? 40 : 0)); i--;) p.tambah(API, b.x + acak(0.12), b.y + acak(0.1), b.z + acak(0.12), acak(0.2), 0.8, acak(0.2), 0.4, 0.34); if (random() < dt * 40 * bakar) p.tambah(ASAP, b.x, b.y + 0.2, b.z, acak(0.3), 1, acak(0.3), 0.9, 0.6, { warna: [0.16, 0.13, 0.12] });
      if (!terbang) for (let i = 0; i < 2; i++) { const a = waktu * 9 + i * Math.PI, r = 1.25 - 0.55 * isi; p.tambah(API, by.x + cos(a) * r, 0.1 + 1.7 * ((t * 1.7 + i * 0.5) % 1), by.z + sin(a) * r, 0, 0.5, 0, 0.5, 0.42, { hambat: 1 }); } // dua lidah api melilit naik
      if (lewat(t - dt - naik, t - naik, 99)) { gelombang(by.x, 0.06, by.z, 0.3, 5.2, 0.6, W, 0.14); retakkan(by.x, by.z, 1.9, W, 7); sembur(ASAP, 22, by.x, 0.1, by.z, 4, 0.9, 1.1, { warna: TANAH }); sembur(API, 22, by.x, 0.2, by.z, 3.4, 0.6, 0.8); S.kilat = max(S.kilat, 0.35); }
      if (terbang && random() < dt * 30) pusar(API, by.x, 0.1, by.z, 0.6 + 0.5 * random(), 2.4, 3 + 2 * random(), 0.6, 0.7, { hambat: 0.6 }); terangi(b.x, max(0.5, b.y), b.z, W, 7 + 15 * isi + 3 * sin(waktu * 43));
    } else if (jenis === 'dewa') {
      const lubang = (n, r, u) => { for (let i = n; i--;) { const a = random() * TAU, e = acak(1.3); v3.set(cos(a) * cos(e), sin(e), sin(a) * cos(e)); p.tambah(CAHAYA, b.x + v3.x * r, b.y + v3.y * r, b.z + v3.z * r, -v3.x * r / u, -v3.y * r / u, -v3.z * r / u, u, 0.1, { warna: random() < 0.5 ? W : [0.55, 0.8, 1], hambat: 0.01 }); } };
      if (t < 1.04) { lubang(tiap(30 + 90 * t), 1.6 + random(), 0.45); if (t > 0.6 && random() < dt * 12) { const a = random() * TAU, r = 1.2 + 1.6 * random(); kilatan(by.x + cos(a) * r * 1.6, 7, by.z + sin(a) * r * 1.6, by.x + cos(a) * r, 0.05, by.z + sin(a) * r, W, 0.9); } }
      if (lewat(t - dt - 1.04, t - 1.04, 99)) { gelombang(by.x, 0.06, by.z, 0.4, 11, 0.9, W, 0.12); gelombang(by.x, 0.3, by.z, 0.3, 6, 0.5, [1, 1, 0.9], 0.2); retakkan(by.x, by.z, 4.2, W, 11); for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; p.tambah(ASAP, by.x + cos(a) * 0.6, 0.3, by.z + sin(a) * 0.6, cos(a) * 9, 0.5 + random(), sin(a) * 9, 1.3 + random(), 1.7, { warna: TANAH, hambat: 1.8 }); } sembur(KEPING, 40, by.x, 0.2, by.z, 9, 1.4, 0.1, { warna: [0.24, 0.13, 0.07], berat: 11, hambat: 0.5 }); S.kilat = max(S.kilat, 1); }
      if (t > 1.04 && t < 2) { // melesat: semburan di telapak, garis kecepatan, dan cincin tiap menembus ketinggian
        for (const kaki of pemain.feet) { kaki.getWorldPosition(v3); for (let i = tiap(150); i--;) p.tambah(random() < 0.7 ? API : ASAP, v3.x + acak(0.1), v3.y - 0.2 * random(), v3.z + acak(0.1), acak(0.7), -5 - 5 * random(), acak(0.7), 0.7, 0.6 + 0.5 * random(), { warna: [0.8, 0.78, 0.74], hambat: 1 }); }
        for (let i = tiap(130); i--;) { const a = random() * TAU, r = 0.9 + 2.6 * random(); p.tambah(CAHAYA, by.x + cos(a) * r, h + 3 + acak(3), by.z + sin(a) * r, 0, -26, 0, 0.32, 0.09, { warna: [0.8, 0.92, 1], hambat: 0.1 }); }
        const lama = ketinggian(jenis, t - dt); for (const y of [4, 13, 28, 46]) if (lama < y && h >= y) gelombang(by.x, y, by.z, 0.4, 5.5, 0.8, [0.9, 0.95, 1], 0.09);
      } else if (t >= 2) {
        const daya = clamp((t - 2.6) / 1.9, 0, 1); lubang(tiap(16 + 190 * daya), 1.2 + 1.7 * daya + random(), 0.5); for (let i = 0; i < 4; i++) { const a = waktu * (1.6 + 5 * daya) + i * TAU / 4, r = 1.35 - 0.6 * daya; p.tambah(CAHAYA, by.x + cos(a) * r, h + 0.95 + 0.55 * sin(a * 1.5 + i), by.z + sin(a) * r, 0, 0, 0, 0.42, 0.12 + 0.08 * daya, { warna: i % 2 ? W : [0.5, 0.78, 1] }); }
        if (daya > 0) p.tambah(CAHAYA, b.x, b.y, b.z, 0, 0, 0, 0.09, 0.4 + 1.5 * daya + 0.14 * sin(waktu * 38), { warna: W }); if (daya > 0.2 && lewat(t - dt, t, lerp(0.34, 0.12, daya))) gelombang(b.x, b.y, b.z, 1.5 + daya, 0.12, 0.34, i2(W), 0.07, arah.set(acak(1), acak(1), 1)); if (random() < dt * 22 * daya) kilatan(b.x, b.y, b.z, b.x + acak(1.5), b.y + acak(1.5), b.z + acak(1.5), W, 0.4);
      }
      terangi(b.x, b.y + 0.2, b.z, W, 6 + 15 * isi);
    } else { // topan dan badai: angin naik mengitari badan
      const kuat = jenis === 'badai' ? isi : clamp((t - 0.55) / 0.4, 0, 1), f = jenis === 'badai' ? badai : topan;
      Object.assign(f.group, { visible: true }); f.group.position.set(by.x, 0, by.z); f.v.kuat.value = 0.75 * kuat; f.v.lebar.value.set(0.55, 0.9 + 0.7 * kuat); f.v.tinggi.value = 1.2 + 2.2 * kuat; f.v.goyang.value = 0.1; f.v.warna.value.setRGB(...(jenis === 'badai' ? [0.86, 0.74, 0.58] : ANGIN));
      for (let i = tiap(30 + 70 * kuat); i--;) pusar(ASAP, by.x, 0.12, by.z, 0.8 + 0.8 * random(), 3 + 2 * kuat, 0.7, 0.7, 0.6, { warna: TANAH, hambat: 2 }); for (let i = tiap(22 * kuat); i--;) pusar(KEPING, by.x, 0.1, by.z, 0.9, 3.4, 2 + 2 * random(), 0.9, 0.05, { warna: random() < 0.5 ? [0.16, 0.24, 0.06] : [0.24, 0.13, 0.07], berat: 3 });
      terangi(by.x, 1.2, by.z, ANGIN, 5 * kuat); if (random() < dt * 9 * kuat) { const a = random() * TAU, r = 1.3 + random(); kilatan(by.x + cos(a) * r, 2.6 + random(), by.z + sin(a) * r, by.x + cos(a + 1) * 0.7, 0.1, by.z + sin(a + 1) * 0.7, W, 0.7); }
    }
  }

  // Bola sudah lepas: ekor yang mengikuti jalurnya. Butiran disebar menurut jarak, jadi rapat juga saat bolanya kencang.
  function melayang(g, P, dt) {
    const b = ball.position, J = P.jenis; jejak ??= b.clone(); const d = jejak.distanceTo(b), dx = b.x - jejak.x, dy = b.y - jejak.y, dz = b.z - jejak.z, tiap = (per, f) => { const n = min(40, Math.ceil(d * per)); for (let i = 0; i < n; i++) { const w = (i + random()) / n; f(jejak.x + dx * w, max(0.08, jejak.y + dy * w), jejak.z + dz * w); } };
    if (d > 0.01 && d < 8) arah.set(dx, dy, dz).normalize();
    if (J === 'api' || J === 'tapi' || J === 'hapi' || J === 'dewa' || (J === 'atom' && !P.meledak)) {
      const besar = BESAR[J], bakar = J !== 'atom'; komet.m.visible = true; komet.m.position.copy(b).addScaledVector(arah, -0.75 * besar); komet.m.lookAt(v3.copy(b).addScaledVector(arah, 5)); komet.m.scale.set(0.52 * besar, 0.52 * besar, 1.35 * besar); komet.v.umur.value = 0.26; komet.v.golak.value = 0.4; if (J === 'api') { garuda.group.visible = true; garuda.group.position.copy(b); garuda.group.quaternion.copy(komet.m.quaternion); garuda.group.scale.setScalar(0.75 + 0.35 * min(1, P.t * 4)); garuda.v.kuat.value = min(1, P.t * 9); }
      tiap(bakar ? 6 : 3, (x, y, z) => { p.tambah(API, x + acak(0.2), y + acak(0.2), z + acak(0.2), acak(0.8), 0.5 + acak(0.6), acak(0.8), 0.5, 0.95 * besar); if (random() < 0.5) p.tambah(ASAP, x, y + 0.2, z, acak(0.5), 0.9, acak(0.5), 1.1, 1.1, { warna: [0.18, 0.15, 0.14] }); if (random() < 0.6) p.tambah(CAHAYA, x, y, z, acak(3), random() * 3, acak(3), 0.7, 0.08, { warna: JINGGA, berat: 5 }); });
      if (bakar && b.y < 3) tiap(1.2, (x, y, z) => p.tambah(API, x + acak(0.3), 0.08, z + acak(0.3), 0, 0.5, 0, 0.9, 0.45, { hambat: 1 })); if (bakar && b.y < 3 && lewat(jejak.x, b.x, 5)) retakkan(b.x, b.z, (J === 'dewa' ? 1.6 : 0.9) + 0.4 * random(), WARNA[J], 4); if (J === 'hapi' && lewat(jejak.x, b.x, 3.2)) gelombang(b.x, b.y, b.z, 0.25, 1.9, 0.5, WARNA.hapi, 0.13, arah); if (J === 'dewa') { if (lewat(jejak.y + jejak.x, b.y + b.x, 4)) gelombang(b.x, b.y, b.z, 0.5, 4.2, 0.6, i2(WARNA.dewa), 0.09, arah); if (random() < dt * 30) kilatan(b.x, b.y, b.z, b.x - arah.x * 5 + acak(2), b.y - arah.y * 5 + acak(2), b.z - arah.z * 5 + acak(2), WARNA.dewa, 0.9); tiap(3, (x, y, z) => p.tambah(CAHAYA, x + acak(0.5), y + acak(0.5), z + acak(0.5), 0, 0.3, 0, 1.3, 0.2, { warna: i2(WARNA.dewa) })); } if (bakar) for (let i = 0; i < (J === 'tapi' ? 4 : 2); i++) { const a = waktu * 26 + i * TAU / (J === 'tapi' ? 4 : 2); p.tambah(API, b.x + 0.55 * cos(a) * -arah.z, b.y + 0.55 * sin(a), b.z + 0.55 * cos(a) * arah.x, 0, 0.2, 0, 0.45, 0.5); } terangi(b.x, b.y + 0.4, b.z, JINGGA, 26 + 6 * sin(waktu * 47));
    } else if (J === 'topan') {
      topan.group.visible = true; topan.group.position.set(b.x, 0, b.z); topan.v.kuat.value = min(1, topan.v.kuat.value + dt * 6); topan.v.lebar.value.set(0.7, 2.5); topan.v.tinggi.value = 6.2; topan.v.goyang.value = 0.3; topan.v.warna.value.setRGB(...ANGIN);
      tiap(4, (x, y, z) => { pusar(ASAP, x, 0.2, z, 0.8 + random(), 5, 1.2, 0.9, 1.1, { warna: TANAH }); if (random() < 0.5) pusar(KEPING, x, 0.3, z, 1 + random(), 6, 4 * random(), 1, 0.06, { warna: random() < 0.6 ? [0.16, 0.25, 0.06] : [0.26, 0.14, 0.07], berat: 4 }); }); terangi(b.x, 1.5, b.z, ANGIN, 7); if (random() < dt * 15) { const a = random() * TAU; kilatan(b.x + cos(a) * 2.2, 4 + 2 * random(), b.z + sin(a) * 2.2, b.x + cos(a + 0.8) * 0.8, 0.1, b.z + sin(a + 0.8) * 0.8, [0.6, 0.95, 1], 1.3); } if (lewat(jejak.x, b.x, 4)) { retakkan(b.x, b.z, 1.5, ANGIN, 5, 1); gelombang(b.x, 0.06, b.z, 0.8, 3.2, 0.5, ANGIN, 0.1); }
    } else if (J === 'laser') {
      S.beam = { a: S.beam?.a || new THREE.Vector3(P.dari.x, P.dari.y, P.dari.z), b: b.clone(), sisa: 0.75 }; tiap(1.5, (x, y, z) => p.tambah(CAHAYA, x, y, z, acak(1.4), acak(1.4), acak(1.4), 0.7, 0.11, { warna: BIRU })); if (lewat(jejak.x, b.x, 6)) gelombang(b.x, b.y, b.z, 0.2, 1.5, 0.5, BIRU, 0.08, arah); terangi(b.x, b.y, b.z, BIRU, 30); tiap(2.4, (x, y, z) => { const s = Math.hypot(x - P.dari.x, z - P.dari.z) * 2.2; for (const f of [0, Math.PI]) p.tambah(CAHAYA, x - arah.z * 0.42 * cos(s + f), y + 0.42 * sin(s + f), z + arah.x * 0.42 * cos(s + f), 0, 0, 0, 0.65, 0.12, { warna: f ? [0.7, 0.4, 1] : [0.3, 0.9, 1] }); }); if (lewat(jejak.x, b.x, 3.5)) { retakkan(b.x, b.z, 0.8, BIRU, 4); kilatan(b.x, b.y, b.z, b.x + acak(1.6), 0.05, b.z + acak(1.6), BIRU, 0.5); }
    } else if (J === 'seribu' && P.palsu) hantu.forEach((h, i) => { h.visible = true; bayangan(P, b, i, h.position); h.rotation.set(waktu * 9 + i, waktu * 7 + i * 2, 0); if (random() < dt * 34) { const w = 0.55 + 0.45 * sin(i * 2.1); p.tambah(CAHAYA, h.position.x, h.position.y, h.position.z, 0, 0, 0, 0.35, 0.34, { warna: [w, 0.75, 1.3 - w] }); } });
    jejak.copy(b);
  }
  
  return {
    lampu, get gelap() { return S.gelap; }, get kilat() { return S.kilat; }, takeShake() { const s = S.guncang; S.guncang = 0; return s; },
    react(e) {
      const b = ball.position;
      if (e.type === 'pamungkas') { for (const j of [jejakKaki, ...jejakTangan]) j.segar = false; retakkan(e.by.x, e.by.z, 1.5, WARNA[e.jenis], 6, e.jenis === 'topan' || e.jenis === 'badai' ? 1 : 0); gelombang(e.by.x, 0.05, e.by.z, 0.3, 2.6, 0.7, e.jenis === 'laser' ? BIRU : e.jenis === 'api' || e.jenis === 'atom' ? JINGGA : ANGIN); jejak = null; S.beam = null; }
      if (e.type === 'shot' && e.pamungkas) {
        const w = e.gaya === 'laser' ? BIRU : e.gaya === 'topan' ? ANGIN : e.gaya === 'seribu' ? [0.95, 0.8, 1] : JINGGA, s = v3.set(e.by.dx, 0.1, e.by.dz).clone();
        gelombang(b.x, b.y, b.z, 0.2, 3.4, 0.45, w, 0.1, s); gelombang(e.by.x, 0.05, e.by.z, 0.4, 4.5, 0.6, w, 0.16); sembur(CAHAYA, 34, b.x, b.y, b.z, 7, 0.55, 0.16, { warna: w }); sembur(ASAP, 16, e.by.x, 0.1, e.by.z, 3.5, 0.9, 1.1, { warna: TANAH }); if (w === JINGGA) sembur(API, 18, b.x, b.y, b.z, 3, 0.5, 0.8); S.kilat = 0.8; S.guncang = 1.3; jejak = b.clone(); usai = { jenis: e.gaya, t: waktu }; retakkan(e.by.x, e.by.z, 2.3, w, 8, e.gaya === 'topan' ? 1 : 0); for (let i = 1; i < 4; i++) gelombang(b.x + e.by.dx * i * 1.1, b.y, b.z + e.by.dz * i * 1.1, 0.1, 2.6 - 0.5 * i, 0.3 + 0.12 * i, w, 0.07, s); for (let i = 0; i < 26; i++) p.tambah(CAHAYA, b.x, b.y, b.z, e.by.dx * 16 * random() + acak(2.4), acak(2.4), e.by.dz * 16 * random() + acak(2.4), 0.5, 0.1, { warna: w, hambat: 3 });
      }
      // Penutup: jurus yang berbuah gol meledak di mulut gawang menurut unsurnya, dan bola bayangan kembali menjadi satu.
      if (e.type === 'goal' && usai && waktu - usai.t < 6) {
        const w = WARNA[usai.jenis]; S.kilat = 1.4; S.guncang = max(S.guncang, 2); gelombang(b.x, b.y, b.z, 0.3, 7, 0.7, w, 0.1, arah.set(Math.sign(b.x), 0.1, 0)); gelombang(b.x, 0.06, b.z, 0.5, 9, 0.9, w, 0.14); retakkan(b.x - Math.sign(b.x) * 1.4, b.z, 3, w, 9, usai.jenis === 'topan' ? 1 : 0); sembur(CAHAYA, 70, b.x, b.y, b.z, 9, 1.1, 0.17, { warna: w, berat: 5 });
        if (usai.jenis === 'dewa') for (let i = 0; i < 5; i++) { const a = random() * TAU; kilatan(b.x + cos(a) * 3, 16, b.z + sin(a) * 3, b.x + cos(a) * 1.5, 0.05, b.z + sin(a) * 1.5, w, 1.8); } if (['api', 'atom', 'tapi', 'hapi', 'dewa'].includes(usai.jenis)) sembur(API, 60, b.x, b.y, b.z, 5, 1, 1.7); if (usai.jenis === 'topan') for (let i = 0; i < 60; i++) pusar(i % 3 ? KEPING : ASAP, b.x, 0.2, b.z, 0.6 + 2 * random(), 7, 3 + 4 * random(), 1.5, i % 3 ? 0.08 : 1.3, { warna: i % 3 ? [0.17, 0.26, 0.07] : TANAH, berat: 4 });
        if (usai.jenis === 'laser') for (let i = 0; i < 5; i++) kilatan(b.x, b.y, b.z, b.x - Math.sign(b.x) * 2 * random(), 2.6 * random(), b.z + acak(3.4), BIRU, 0.8); if (usai.jenis === 'seribu') hantu.forEach((h) => { const c = new THREE.Color().setHSL(random(), 0.85, 0.6); for (let i = 0; i < 9; i++) p.tambah(CAHAYA, h.position.x, h.position.y, h.position.z, (b.x - h.position.x) * 2.4 + acak(1), (b.y - h.position.y) * 2.4 + acak(1), (b.z - h.position.z) * 2.4 + acak(1), 0.55, 0.16, { warna: [c.r, c.g, c.b], hambat: 0.6 }); }); usai = null;
      }
      if (e.type === 'save' && e.pamungkas) { gelombang(b.x, b.y, b.z, 0.2, 3.6, 0.45, WARNA[usai?.jenis] || ANGIN, 0.1, arah.set(1, 0.1, 0)); sembur(CAHAYA, 30, b.x, b.y, b.z, 7, 0.6, 0.13, { warna: WARNA[usai?.jenis] || ANGIN }); S.guncang = 1.6; }
      if (e.type === 'badai') { usai = null; retakkan(e.by.x, e.by.z, 2.6, WARNA.badai, 7, 1); gelombang(e.by.x, 0.05, e.by.z, 0.5, 6, 0.7, [0.9, 0.78, 0.6], 0.16); sembur(ASAP, 24, e.by.x, 0.15, e.by.z, 6, 1, 1.4, { warna: TANAH }); S.guncang = 1; }
      if (e.type === 'padam') { sembur(ASAP, 26, b.x, b.y, b.z, 5, 1, 1.3, { warna: [0.75, 0.72, 0.68] }); gelombang(b.x, 0.3, b.z, 0.5, 5, 0.6, ANGIN); }
      if (e.type === 'ledak') {
        retakkan(e.x, e.z, 9, [1, 0.5, 0.12], 12); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + random(); kilatan(e.x, 5 + 3 * random(), e.z, e.x + cos(a) * 6, 0.1, e.z + sin(a) * 6, [1, 0.75, 0.4], 2); } S.ledak = { t: 0, x: e.x, z: e.z }; S.kilat = 2.6; S.guncang = 4;
        gelombang(e.x, 0.06, e.z, 1, 17, 0.8, [1, 0.72, 0.4], 0.09); gelombang(e.x, 0.09, e.z, 0.5, 11, 1.2, [0.8, 0.6, 0.42], 0.2);
        sembur(API, 60, e.x, 0.6, e.z, 11, 0.8, 2.4); sembur(CAHAYA, 90, e.x, 0.6, e.z, 17, 1.2, 0.2, { warna: JINGGA, berat: 8, hambat: 1 }); sembur(KEPING, 90, e.x, 0.3, e.z, 14, 1.9, 0.14, { warna: [0.22, 0.12, 0.06], berat: 12, hambat: 0.5 });
        for (let i = 0; i < 46; i++) { const a = i / 46 * TAU; p.tambah(ASAP, e.x + cos(a), 0.4, e.z + sin(a), cos(a) * 15, 0.6 + random(), sin(a) * 15, 1.8 + random(), 2.6, { warna: TANAH, hambat: 1.7 }); }
      }
      if (e.type === 'pental') sembur(ASAP, 6, e.on.x, 0.2, e.on.z, 3, 0.8, 0.9, { warna: TANAH });
    },
    // pemain: daftar tampilan pemain (players.js), untuk letak tangan dan kakinya.
    update(g, dt, waktuKini, daftar) {
      waktu = waktuKini; p.update(waktu); lampu.kuat *= exp(-9 * dt); S.kilat *= exp(-7 * dt);
      const P = g.pamungkas, B = g.badai, mengisi = P && !P.lepas; S.gelap = damp(S.gelap, mengisi ? min(1, P.t * 5) : 0, mengisi ? 9 : 5, dt);
      komet.m.visible = garuda.group.visible = false; for (const h of hantu) h.visible = false;
      if (mengisi) mengumpul(P, dt, daftar[g.players.indexOf(P.by)]); else if (P && !g.goal) melayang(g, P, dt); else jejak = null;
      // Pertunjukan di badan memudar sesudah kaki mengenai bola; jejak kakinya masih menyapu mengikuti ayunan lanjutan.
      const k = exp(-4.5 * dt); if (!mengisi) { tanda.v.kuat.value *= k; aura.v.kuat.value *= k; for (const j of [jejakKaki, ...jejakTangan]) j.v.kuat.value *= k; if (P?.by && jejakKaki.v.kuat.value > 0.05) { const q = daftar[g.players.indexOf(P.by)]; jejakKaki.ikut(q.feet[1].getWorldPosition(titikKaki)); q.hands.forEach((h, i) => jejakTangan[i].ikut(h.getWorldPosition(v3))); } }
      for (const o of [tanda, aura, jejakKaki, ...jejakTangan]) o.m.visible = o.v.kuat.value > 0.03;
      for (const j of petir) { j.sisa -= dt; j.m.visible = j.sisa > 0; j.v.kuat.value = clamp(j.sisa * 14, 0, 1) * (0.6 + 0.6 * random()); }
      for (const b of bekas) { b.t += dt; b.m.visible = b.t < b.lama; b.v.umur.value = b.t / b.lama; }
      // Pusaran memudar pelan setelah jurusnya selesai.
      if (!(P?.jenis === 'topan')) topan.v.kuat.value = max(0, topan.v.kuat.value - dt * 1.8); topan.group.visible = topan.v.kuat.value > 0.01;
      if (B && random() < dt * 11) { const a = random() * TAU; kilatan(B.x + cos(a) * 2.8, 6 + 2 * random(), B.z + sin(a) * 2.8, B.x + cos(a + 1) * 1, 0.1, B.z + sin(a + 1) * 1, WARNA.badai, 1.6); } if (B && lewat(B.t - dt, B.t, 0.5)) { gelombang(B.x, 0.06, B.z, 1, 5.5, 0.7, WARNA.badai, 0.1); retakkan(B.x, B.z, 1.7, WARNA.badai, 4, 1); }
      if (B) {
        const naik = min(1, B.t * 3) * min(1, max(0, (4.2 - B.t) * 2.5)); badai.group.position.set(B.x, 0, B.z); badai.v.kuat.value = naik; badai.v.lebar.value.set(0.75, 3.4); badai.v.tinggi.value = 9.5; badai.v.goyang.value = 0.42; badai.v.warna.value.setRGB(0.88, 0.76, 0.60);
        for (let i = random() < dt * 90 ? 2 : 1; i--;) pusar(ASAP, B.x, 0.25, B.z, 1 + 1.6 * random(), 7, 1.3, 1, 1.7, { warna: TANAH, hambat: 1.6 }); if (random() < dt * 40) pusar(KEPING, B.x, 0.3, B.z, 1 + random(), 8, 6 * random(), 1.4, 0.09, { warna: random() < 0.6 ? [0.17, 0.26, 0.07] : [0.27, 0.15, 0.08], berat: 4 });
      } else if (!(P?.jenis === 'badai')) badai.v.kuat.value = max(0, badai.v.kuat.value - dt * 2);
      badai.group.visible = badai.v.kuat.value > 0.01;
      // Sinar menggantung sebentar sesudah bolanya sampai.
      if (S.beam) { S.beam.sisa -= dt; const k = clamp(S.beam.sisa / 0.55, 0, 1), panjang = S.beam.a.distanceTo(S.beam.b); laser.m.visible = k > 0 && panjang > 0.1; laser.m.position.copy(S.beam.a); laser.m.lookAt(S.beam.b); const r = 0.1 + 0.42 * k; laser.m.scale.set(r, r, panjang); laser.v.kuat.value = k; laser.v.panjang.value = panjang; if (k <= 0) S.beam = null; } else laser.m.visible = false;
      // Ledakan: bola api di tanah, lalu awan jamur yang membubung di atas batangnya.
      const L = S.ledak; bola.m.visible = topi.m.visible = batang.group.visible = false;
      if (L) {
        L.t += dt; const t = L.t, r = 5.2 * (1 - exp(-7 * t)), n = 1 - exp(-1.5 * t), mati = clamp((t - 1.3) / 1.6, 0, 1);
        if (t < 1.1) { bola.m.visible = true; bola.m.position.set(L.x, r * 0.32, L.z); bola.m.scale.set(r, r * 0.8, r); bola.v.umur.value = 0.12 + 0.9 * clamp(t / 1.1, 0, 1); bola.v.golak.value = 0.3 + 0.3 * t; }
        if (t > 0.12 && t < 2.9) {
          topi.m.visible = batang.group.visible = true; const y = 1.5 + 9.5 * n, w = 1.6 + 3.6 * n; topi.m.position.set(L.x, y, L.z); topi.m.scale.set(w, w * 0.62, w); topi.v.umur.value = lerp(0.05, 0.26, min(1, t / 1.3)) + 0.8 * mati; topi.v.asap.value = clamp((t - 0.5) / 1.2, 0, 0.9); topi.v.golak.value = 0.42; topi.v.redup.value = min(0.95, t * 0.62);
          batang.group.position.set(L.x, 0, L.z); batang.v.kuat.value = 2.6 * (1 - mati); batang.v.lebar.value.set(2.2 * (1 - 0.35 * n), 1.5); batang.v.tinggi.value = y; batang.v.goyang.value = 0.05; batang.v.warna.value.setRGB(lerp(1, 0.4, min(1, t)), lerp(0.6, 0.31, min(1, t)), lerp(0.25, 0.25, min(1, t)));
          if (random() < dt * 60) p.tambah(random() < 0.4 ? API : ASAP, L.x + acak(1.2), y * random(), L.z + acak(1.2), acak(1), 3, acak(1), 0.9, 1.8, { warna: [0.3, 0.24, 0.2] });
        }
        if (t < 0.9) terangi(L.x, 2.5, L.z, JINGGA, 90 * (1 - t)); if (t > 3) S.ledak = null;
      }
      for (const c of cincin) { c.t += dt; const w = c.t / c.lama; c.m.visible = w < 1; if (w >= 1) continue; c.m.scale.setScalar(lerp(c.dari, c.ke, 1 - (1 - w) ** 2.4)); c.v.umur.value = w; c.v.waktu.value = waktu; }
      for (const f of [topan, badai, batang]) f.v.waktu.value = waktu; for (const f of [komet, bola, topi, laser, tanda, aura, garuda]) f.v.waktu.value = waktu;
      if (hangat) { hangat = false; for (const o of [p.points, topan.group, badai.group, batang.group, komet.m, bola.m, topi.m, laser.m, cincin[0].m, tanda.m, aura.m, garuda.group, jejakKaki.m, bekas[0].m]) o.visible = true; } // bingkai pertama: shader dikompilasi saat memuat, bukan di tengah jurus
    },
  };
}
