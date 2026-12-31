// Tanah yang rusak karena jurus: lubang dan alur dengan bibir tanah terangkat, dan bongkahan tanah berumput yang tercungkil.
// Hanya ada selama jurus berlangsung (termasuk adu tenaga dan golnya); begitu permainan biasa berjalan lagi, semuanya menutup dan lapangan kembali utuh.
import * as THREE from 'three';
import { dustAt } from './pitch.js';
import { RINGAN } from './ringan.js';
const { random, min, max, sin, cos, PI, hypot, floor } = Math, LUBANG = RINGAN ? 24 : 56, BONGKAH = RINGAN ? 60 : 240, PULIH = 0.9;

export function createRusak(scene) {
  // Lubang: bidang datar yang kedalamannya dihitung shader (ketinggian tanah -> arah permukaan -> cahaya), jadi ringan dan tetap terlihat cekung.
  const geo = new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2), info = new THREE.InstancedBufferAttribute(new Float32Array(LUBANG * 4), 4); geo.setAttribute('info', info); // benih, umur 0..1 terbuka, alur 0/1, kehijauan
  const lubang = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    vertexShader: 'attribute vec4 info; varying vec2 vU, vArah; varying vec4 vI; void main() { vU = position.xz; vI = info; vArah = normalize((instanceMatrix * vec4(1., 0., 0., 0.)).xz); gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vU, vArah; varying vec4 vI;
      float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float n2(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      float jarak(vec2 p) { float n = n2(p * 3.1 + vI.x * 17.) * .6 + n2(p * 8.3 + vI.x * 5.) * .28 + n2(p * 21.) * .12; float r = mix(length(p), abs(p.y) * 1.25, vI.z); return r + (n - .5) * .42; }
      float tinggi(vec2 p) { float r = jarak(p); return -smoothstep(.56, .04, r) + .42 * exp(-pow((r - .66) / .12, 2.)) + .16 * n2(p * 26. + vI.x) + .10 * n2(p * 11.); }
      void main() {
        float r = jarak(vU), buka = vI.y, tepi = mix(1., smoothstep(1., .55, abs(vU.x)), vI.z), a = smoothstep(.92, .74, r / max(buka, .01)) * tepi * smoothstep(0., .12, buka); if (a < .01) discard;
        float e = .02, h = tinggi(vU); vec2 g = vec2(tinggi(vU + vec2(e, 0.)) - h, tinggi(vU + vec2(0., e)) - h) / e * .30; g = vec2(g.x * vArah.x - g.y * vArah.y, g.x * vArah.y + g.y * vArah.x); vec3 n = normalize(vec3(-g.x, 1., -g.y));
        float sinar = max(0., dot(n, normalize(vec3(-.42, .72, .38)))), dalam = smoothstep(.1, -.75, h);
        vec3 tanah = mix(vec3(.225, .118, .058), vec3(.085, .042, .020), clamp(dalam + .5 * n2(vU * 6. + 3.) - .1, 0., 1.)), rumput = vec3(.075, .130, .026);
        tanah = mix(tanah, rumput, vI.w * smoothstep(.70, .84, r + .22 * n2(vU * 34.)) * .8); tanah *= .82 + .36 * n2(vU * 44.);
        gl_FragColor = vec4(tanah * (.42 + 2.05 * sinar) * (1. - .45 * dalam), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }), LUBANG); lubang.frustumCulled = false; lubang.renderOrder = 1;
  // Bongkahan: gumpalan tak beraturan, sisi atasnya masih berumput.
  const g2 = new THREE.DodecahedronGeometry(1, 0), p = g2.attributes.position, warna = new Float32Array(p.count * 3), geser = new Map();
  for (let i = 0; i < p.count; i += 3) { let atas = 0; for (let j = i; j < i + 3; j++) { const k = `${p.getX(j).toFixed(2)},${p.getY(j).toFixed(2)},${p.getZ(j).toFixed(2)}`; if (!geser.has(k)) geser.set(k, 0.72 + 0.5 * random()); const s = geser.get(k); p.setXYZ(j, p.getX(j) * s, p.getY(j) * s * 0.62, p.getZ(j) * s); atas += p.getY(j) / 3; } const c = atas > 0.3 ? [0.13, 0.22, 0.045] : [0.17, 0.088, 0.043]; for (let j = i; j < i + 3; j++) warna.set(c, j * 3); }
  g2.setAttribute('color', new THREE.BufferAttribute(warna, 3)); g2.computeVertexNormals();
  const bongkah = new THREE.InstancedMesh(g2, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }), BONGKAH); bongkah.frustumCulled = false; bongkah.castShadow = !RINGAN; bongkah.receiveShadow = true;
  scene.add(lubang, bongkah);
  const L = Array.from({ length: LUBANG }, () => ({ hidup: false, t: 0, x: 0, z: 0, r: 1, a: 0, alur: 0, lama: 0.2 })), B = Array.from({ length: BONGKAH }, () => ({ hidup: false })), o = new THREE.Object3D(); let iL = 0, iB = 0, pulih = 1, ada = false;
  o.scale.setScalar(0); o.updateMatrix(); for (let i = 0; i < LUBANG; i++) lubang.setMatrixAt(i, o.matrix); for (let i = 0; i < BONGKAH; i++) bongkah.setMatrixAt(i, o.matrix);
  const hijau = (x, z) => 1 - min(1, dustAt(x, z) * 1.4);

  function lempar(n, x, z, r, kuat, ax = 0, az = 0) { // bongkahan terlontar dari tepi lubang dan jatuh berserakan di sekitarnya
    for (let i = 0; i < n * (RINGAN ? 0.4 : 1); i++) {
      const b = B[iB++ % BONGKAH], a = random() * PI * 2, d = r * (0.45 + 0.35 * random()), v = kuat * (0.3 + 0.9 * random()), s = (0.022 + 0.075 * random() ** 2.4) * min(1.7, 0.7 + r * 0.35);
      Object.assign(b, { hidup: true, t: 0, x: x + cos(a) * d, y: 0.05, z: z + sin(a) * d, vx: cos(a) * v * 0.6 + ax, vy: v * (0.9 + random()), vz: sin(a) * v * 0.6 + az, s, a: random() * 6, b: random() * 6, wa: (random() - 0.5) * 16, wb: (random() - 0.5) * 16, diam: false });
    }
  }
  return {
    // Lubang di (x, z) selebar r meter; alur: memanjang ke arah sudut a.
    kawah(x, z, r, { alur = false, a = random() * 6, kuat = 4, n = floor(6 + r * 9), ax = 0, az = 0 } = {}) {
      const i = iL++ % LUBANG; Object.assign(L[i], { hidup: true, t: 0, x, z, r, a, alur: alur ? 1 : 0, lama: 0.10 + r * 0.05 }); info.setXYZW(i, random(), 0, alur ? 1 : 0, hijau(x, z)); lempar(n, x, z, r, kuat, ax, az); pulih = 0; ada = true;
    },
    get ada() { return ada; },
    update(dt, aktif) {
      if (!ada) return;
      pulih = aktif ? 0 : min(1, pulih + dt / PULIH); const sisa = 1 - pulih * pulih * (3 - 2 * pulih); // menutup perlahan, lalu benar-benar hilang
      L.forEach((l, i) => { if (!l.hidup) return; l.t += dt; info.setY(i, min(1, l.t / l.lama) * sisa); o.position.set(l.x, 0.012 + 0.0006 * i, l.z); o.rotation.set(0, -l.a, 0); o.scale.set(l.r * (l.alur ? 1.5 : 1), 1, l.r); o.updateMatrix(); lubang.setMatrixAt(i, o.matrix); });
      B.forEach((b, i) => {
        if (!b.hidup) return;
        if (!b.diam) { b.vy -= 9.8 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.a += b.wa * dt; b.b += b.wb * dt; if (b.y < b.s * 0.25 && b.vy < 0) { b.y = b.s * 0.25; b.vx *= 0.35; b.vz *= 0.35; b.wa *= 0.3; b.wb *= 0.3; if (b.vy > -1.6) b.diam = true; else b.vy *= -0.24; } }
        o.position.set(b.x, b.y - 0.3 * b.s * (1 - sisa), b.z); o.rotation.set(b.a, b.b, 0); o.scale.setScalar(b.s * sisa); o.updateMatrix(); bongkah.setMatrixAt(i, o.matrix);
      });
      info.needsUpdate = lubang.instanceMatrix.needsUpdate = bongkah.instanceMatrix.needsUpdate = true;
      if (pulih >= 1) { ada = false; for (const q of [...L, ...B]) q.hidup = false; }
    },
  };
}
