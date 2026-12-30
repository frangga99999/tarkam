// Isi khusus arena pesisir: perahu, dermaga, mercusuar, para-para ikan, lampu gantung, dan laut. Bentuknya disusun di sini dari bangun dasar dengan petak atlas yang sama seperti kampung.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PETAK } from './lukis.js';
import { maps } from './pitch.js';

// Satu bagian: uv dipindah ke petak atlas, warna diisi ke tiap titik.
function bagian(g, petak, warna, geser = [0, 0, 0], putar = [0, 0, 0]) {
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...geser), new THREE.Quaternion().setFromEuler(new THREE.Euler(...putar)), new THREE.Vector3(1, 1, 1)));
  const [x, y, w, h] = PETAK[petak], u = g.attributes.uv, c = new THREE.Color(warna), n = u.count, C = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { u.setXY(i, (x + w * (0.04 + 0.92 * u.getX(i))) / 8, (y + h * (0.04 + 0.92 * u.getY(i))) / 8); c.toArray(C, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(C, 3)); return g;
}
const kotak = (w, h, d, ...sisa) => bagian(new THREE.BoxGeometry(w, h, d), ...sisa), tiang = (r0, r1, h, ...sisa) => bagian(new THREE.CylinderGeometry(r1, r0, h, 7, 1), ...sisa);
// Permukaan dari titik P(u, v), dua sisi.
function lembar(P, nu, nv, petak, warna) {
  const pos = [], uv = [], idx = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(...P(i / nu, j / nv)); uv.push(i / nu, j / nv); if (i < nu && j < nv) { const q = j * (nu + 1) + i; idx.push(q, q + 1, q + nu + 1, q + 1, q + nu + 2, q + nu + 1); } }
  const buat = (balik) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(balik ? idx.flatMap((_, i) => (i % 3 ? [] : [idx[i], idx[i + 2], idx[i + 1]])) : idx); g.computeVertexNormals(); return bagian(g, petak, warna); };
  return mergeGeometries([buat(false), buat(true)]);
}

export function bentukPesisir() {
  const L = 9.4, s = (u) => 2 * u - 1, lebar = (u) => 0.82 * Math.max(0, 1 - Math.abs(s(u)) ** 2.6) ** 0.7, geladak = (u) => 0.95 + 1.25 * Math.abs(s(u)) ** 3.4 * (u > 0.5 ? 1.25 : 0.85), lunas = (u) => 0.08 + 1.2 * Math.abs(s(u)) ** 3.6;
  // Lambung: potongan melintang berbentuk U dari tepi kiri, lewat lunas, ke tepi kanan.
  const lambung = (dari, sampai, tebal) => (sisi) => (u, v) => { const t = dari + (sampai - dari) * v, w = lebar(u) - tebal, y = lunas(u) + tebal + (geladak(u) - lunas(u) - tebal) * t; return [s(u) * L / 2, y, sisi * w * Math.sqrt(Math.max(0, t)) ** 0.8]; };
  const dua = (f, nu, nv, ...sisa) => [-1, 1].map((k) => lembar(f(k), nu, nv, ...sisa)), kayu = '#c9b08a', bambu = '#e6d3a0';
  const lengkung = (x) => [-1, 1].map((k) => lembar((u, v) => { const z = k * u * 2.35, y = 1.35 + 0.28 * Math.sin(u * 2.6) - 0.95 * u ** 3, a = v * 6.283; return [x + 0.045 * Math.cos(a), y + 0.045 * Math.sin(a), z]; }, 8, 5, 'bambu', bambu));
  const perahu = mergeGeometries([
    ...dua(lambung(0, 0.62, 0), 18, 4, 'cat', '#f1ece0'), ...dua(lambung(0, 1, 0.05), 18, 4, 'papan', kayu), ...[-2.6, -1.1, 0.6, 2.2].map((x) => kotak(0.34, 0.05, 1.42, 'papan', kayu, [x, 0.86, 0])),
    ...lengkung(-1.7), ...lengkung(1.7), ...[-1, 1].map((k) => tiang(0.085, 0.085, 6.6, 'bambu', bambu, [0.1, 0.42, k * 2.35], [0, 0, Math.PI / 2])),
    tiang(0.07, 0.045, 5.8, 'bambu', bambu, [0.7, 3.5, 0], [0, 0, 0.05]), kotak(0.5, 0.55, 0.42, 'mesin', '#8f9aa0', [-3.1, 1.15, 0]), ...[0, 1, 2].map((i) => kotak(0.55, 0.3, 0.4, 'kardus', ['#d9e6ea', '#e8d9b0', '#9fc6d8'][i], [-0.4 - i * 0.1, 0.55 + i * 0.28, 0.1], [0, i * 0.3, 0])),
  ]);
  const catnya = mergeGeometries([...dua(lambung(0.62, 1, -0.012), 18, 2, 'cat', '#ffffff'), ...dua((k) => (u, v) => [s(u) * L / 2, geladak(u) + 0.02 * v, k * (lebar(u) + 0.03 - 0.12 * v)], 18, 1, 'papan', '#ffffff')]);
  // Layar segitiga berlajur, melembung ditiup angin; atribut angin = (kuat, fase).
  const layar = lembar((u, v) => [0.62 - 3.3 * u * (1 - v) + 0.25 * v, 1.75 + 4.5 * v + 0.35 * u * (1 - v), 0.55 * Math.sin(u * 3.1) * (1 - v)], 7, 9, 'terpal', '#ffffff'); { const c = layar.attributes.color, p = layar.attributes.position, a = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { if (Math.floor((p.getY(i) - 1.7) / 0.9) % 2) c.setXYZ(i, 0.95, 0.9, 0.8); a[i * 2] = 0.12 * Math.min(1, (0.62 - p.getX(i)) / 2); a[i * 2 + 1] = 0.3; } layar.setAttribute('angin', new THREE.BufferAttribute(a, 2)); }
  // Mercusuar bergaris merah putih di atas batu.
  const menara = mergeGeometries([...Array.from({ length: 7 }, (_, i) => bagian(new THREE.CylinderGeometry(2.0 - 0.17 * (i + 1), 2.0 - 0.17 * i, 2.6, 16, 1), 'tembok', i % 2 ? '#f3eee2' : '#c8281e', [0, 2.3 + i * 2.6, 0])), bagian(new THREE.CylinderGeometry(1.35, 1.35, 0.25, 16), 'beton', '#3a3f45', [0, 19.4, 0]), bagian(new THREE.CylinderGeometry(0.62, 0.62, 1.5, 12), 'polos', '#ffe9a8', [0, 20.2, 0]), bagian(new THREE.ConeGeometry(1.0, 1.1, 12), 'polos', '#c8281e', [0, 21.5, 0]),
    ...Array.from({ length: 9 }, (_, i) => bagian(new THREE.DodecahedronGeometry(1 + (i % 3) * 0.45), 'beton', '#7d736a', [Math.cos(i * 0.7) * 2.6, 0.3, Math.sin(i * 0.7) * 2.6], [i, i * 2, 0])).map((g) => { const n = g.attributes.position.count; g.setIndex([...Array(n).keys()]); return g; })]);
  const papan = 26, dermaga = mergeGeometries([...Array.from({ length: papan }, (_, i) => kotak(3 + 0.2 * Math.sin(i * 5), 0.09, 1.55, 'papan', ['#a98f6c', '#8f775a', '#b89d78'][i % 3], [0.06 * Math.sin(i * 3), 0.95, -i * 1.66])), ...Array.from({ length: 9 }, (_, i) => [-1, 1].map((k) => tiang(0.13, 0.12, 3.2, 'papan', '#6d5a45', [k * 1.45, 0.3, -i * 5]))).flat()]);
  // Para-para: meja bambu untuk menjemur ikan asin.
  const para = mergeGeometries([...[-1.6, 1.6].flatMap((x) => [-0.55, 0.55].map((z) => tiang(0.04, 0.04, 0.95, 'bambu', bambu, [x, 0.47, z]))), ...[-1.1, 0, 1.1].map((x) => kotak(1.05, 0.05, 1.3, 'anyam', '#e2c98e', [x, 0.97, 0], [0.12, 0, 0])), ...Array.from({ length: 24 }, (_, i) => kotak(0.26, 0.025, 0.09, 'polos', i % 3 ? '#c9d2d6' : '#d8c3a0', [-1.42 + (i % 8) * 0.405, 1.01 + ((i >> 3) - 1) * -0.045, ((i >> 3) - 1) * 0.36], [0.12, 0.3 * Math.sin(i * 7), 0]))]);
  return { Perahu: perahu, PerahuCat: catnya, PerahuLayar: layar, Mercusuar: menara, Dermaga: dermaga, Para: para };
}

// Lampu bohlam di kabel yang melengkung di atas penonton: bola kecil terang dan pendarnya.
export function lampuGantung(tinggi, z, x) {
  const n = 11, isi = 11, titik = [], kawat = [], T = Array.from({ length: n + 1 }, (_, i) => new THREE.Vector3(-x + (2 * x * i) / n, tinggi + (i % 2 ? 0.7 : 0), z + (i % 2 ? -3.2 : 0))), akhir = new THREE.Vector3(), grup = new THREE.Group();
  for (let i = 0; i < n; i++) for (let j = 0; j <= isi; j++) { const t = j / isi, p = new THREE.Vector3().lerpVectors(T[i], T[i + 1], t); p.y -= 4 * t * (1 - t) * 0.8; if (j) kawat.push(...akhir.toArray(), ...p.toArray()); akhir.copy(p); titik.push(p.x, p.y - 0.12, p.z); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(titik, 3)); const k = new THREE.BufferGeometry(); k.setAttribute('position', new THREE.Float32BufferAttribute(kawat, 3));
  const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'), l = q.createRadialGradient(32, 32, 0, 32, 32, 32); l.addColorStop(0, '#fff'); l.addColorStop(0.16, '#ffe9b8'); l.addColorStop(0.3, 'rgba(255,170,70,.42)'); l.addColorStop(1, 'rgba(255,120,30,0)'); q.fillStyle = l; q.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  grup.add(new THREE.LineSegments(k, new THREE.LineBasicMaterial({ color: 0x1d1814 })), new THREE.Points(g, new THREE.PointsMaterial({ map, size: 1.15, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, color: new THREE.Color(1.5, 1.25, 0.9) })));
  return grup;
}

// Laut: pantulan langit menurut sudut pandang, riak dari peta derau, kilau matahari, dan buih yang maju mundur di pasir.
export const PANTAI = -75;
export function laut(tema, arah, waktu) {
  const v3 = (a) => `vec3(${a.map((n) => n.toFixed(3))})`, K = tema.kubah;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1400, 640).rotateX(-Math.PI / 2).translate(0, 0, PANTAI - 320), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { derau: maps().derau, waktu, arah: { value: arah }, kabut: { value: new THREE.Color(tema.kabut) } },
    vertexShader: 'varying vec3 w; void main(){ w = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */`varying vec3 w; uniform sampler2D derau; uniform float waktu; uniform vec3 arah, kabut;
      void main(){
        vec2 p = w.xz; float t = waktu, a = texture2D(derau, p * vec2(.011, .021) + t * vec2(.004, .006)).r, b = texture2D(derau, p * vec2(.045, .11) - t * vec2(.006, .013)).g, c = texture2D(derau, p * vec2(.17, .37) + t * vec2(.02, -.03)).b;
        float dalam = (${PANTAI.toFixed(1)} - 2. + (texture2D(derau, vec2(p.x * .006, .3)).r - .5) * 9. - p.y) + sin(t * .55 + p.x * .035) * 1.1; // jarak dari tepi air
        if (dalam < 0.) discard;
        vec3 mata = cameraPosition - w; float jauh = length(mata); mata /= jauh; vec3 n = normalize(vec3((a - .5) * .5 + (b - .5) * .45, 1., (b - .5) * .7 + (c - .5) * .55) * vec3(1., 1. + jauh * .004, 1.));
        float f = pow(1. - max(dot(n, mata), 0.), 4.); vec3 pantul = reflect(-mata, n), langit = mix(kabut * .85 + ${v3(K.pijar)} * pow(max(dot(pantul, arah), 0.), 3.), ${v3(K.bawah)}, clamp(pantul.y * 3.6, 0., 1.));
        vec3 air = mix(vec3(.10, .34, .34), vec3(.012, .085, .12), smoothstep(0., 26., dalam)); vec3 warna = mix(air, langit, .06 + .74 * f) + ${v3(K.surya)} * pow(max(dot(pantul, arah), 0.), 220.) * 5.;
        float ombak = smoothstep(.55, .95, sin(dalam * .42 - t * .85 + a * 7.)) * smoothstep(30., 4., dalam), buih = max(smoothstep(1.5, .1, dalam + (c - .5) * 1.6), ombak * smoothstep(.42, .66, c * .6 + b * .5));
        warna = mix(warna, vec3(.92, .84, .78), buih * .85); warna = mix(warna, kabut, 1. - exp(-pow(jauh * .0013, 2.)));
        gl_FragColor = vec4(warna, smoothstep(0., .9, dalam) * mix(.72, 1., smoothstep(1., 9., dalam)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  m.renderOrder = 0.7; m.frustumCulled = false; return m; // sesudah tanah, sebelum langit
}
