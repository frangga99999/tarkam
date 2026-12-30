// Detail jarak dekat: bola mata yang melirik dan berkedip, helai rambut, dan cahaya yang meresap di kulit.
import * as THREE from 'three';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';

const EYE = [0.0315, 1.703, 0.0768], EYE_R = 0.0118; // letak sama dengan EYE di blender/body.py (Y ke atas)
const { lerp, smoothstep } = THREE.MathUtils, rand = (a, b) => a + Math.random() * (b - a);

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// Baris tekstur = jarak dari pusat pupil, jadi serat iris cukup digambar sebagai garis tegak.
function eyeTexture(iris) {
  return canvasTexture(256, 512, (g) => {
    const W = 256, row = (r) => (Math.asin(r / EYE_R) / Math.PI) * 512, pupil = row(0.0022), edge = row(0.0058);
    g.fillStyle = '#b8aea6'; g.fillRect(0, 0, W, 512);
    const pink = g.createLinearGradient(0, edge * 1.4, 0, 200); pink.addColorStop(0, '#c98a7d00'); pink.addColorStop(1, '#c98a7dcc'); g.fillStyle = pink; g.fillRect(0, 0, W, 512);
    g.strokeStyle = '#b5564c55'; g.lineWidth = 0.7;
    for (let i = 0; i < 26; i++) { let x = rand(0, W); g.beginPath(); g.moveTo(x, 220); for (let y = 220; y > rand(105, 150); y -= 12) g.lineTo(x += rand(-4, 4), y); g.stroke(); }
    const c = g.createLinearGradient(0, pupil, 0, edge); c.addColorStop(0, iris[1]); c.addColorStop(0.45, iris[0]); c.addColorStop(1, '#0c0806'); g.fillStyle = c; g.fillRect(0, 0, W, edge);
    for (let i = 0; i < 170; i++) { g.strokeStyle = Math.random() < 0.5 ? `${iris[1]}66` : '#00000055'; g.lineWidth = rand(0.6, 1.8); const x = rand(0, W); g.beginPath(); g.moveTo(x, pupil); g.lineTo(x + rand(-3, 3), lerp(pupil, edge, rand(0.4, 0.92))); g.stroke(); }
    const limbus = g.createLinearGradient(0, edge - 7, 0, edge + 9); limbus.addColorStop(0, '#0a070500'); limbus.addColorStop(0.45, '#0a0705dd'); limbus.addColorStop(1, '#0a070500'); g.fillStyle = limbus; g.fillRect(0, edge - 7, W, 16);
    g.fillStyle = '#040303'; g.fillRect(0, 0, W, pupil);
  });
}

export function createEyes(iris, skin) {
  const g = new THREE.Group(), ball = new THREE.SphereGeometry(EYE_R, 22, 18).rotateX(Math.PI / 2), lid = new THREE.SphereGeometry(EYE_R + 0.0006, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  const wet = new THREE.MeshStandardMaterial({ map: eyeTexture(iris), roughness: 0.13, envMapIntensity: 1.3 }), skinMat = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.55, envMapIntensity: 0.9 });
  wet.onBeforeCompile = (sh) => {
    sh.vertexShader = `varying float vNaung;\n${sh.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>\nvNaung = position.y / ${EYE_R};`);
    sh.fragmentShader = `varying float vNaung;\n${sh.fragmentShader}`.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= mix(1., .30, smoothstep(.02, .34, vNaung)) * mix(1., .6, smoothstep(-.18, -.42, vNaung));'); // bayangan kelopak dan bulu mata
  };
  const pairs = [-1, 1].map((s) => {
    const e = new THREE.Mesh(ball, wet), l = new THREE.Mesh(lid, skinMat);
    e.position.set(s * EYE[0], EYE[1], EYE[2]); l.position.copy(e.position); g.add(e, l);
    return { e, l, s };
  });
  let blink = rand(1, 3), hold = 0, jx = 0, jy = 0;
  return {
    group: g,
    update(dt, yaw, pitch) {
      if ((blink -= dt) < -0.16) blink = rand(1.8, 5);
      if ((hold -= dt) < 0) { hold = rand(0.5, 1.8); jx = rand(-0.07, 0.07); jy = rand(-0.035, 0.035); } // gerak mata kecil yang tidak pernah berhenti
      const shut = blink < 0 ? Math.sin((-blink / 0.16) * Math.PI) : 0;
      for (const { e, l, s } of pairs) { e.rotation.set(pitch + jy, yaw + jx - s * 0.02, 0); l.rotation.x = lerp(-0.62, 0.4, shut); }
    },
  };
}

const strandTexture = () => canvasTexture(128, 256, (g) => {
  for (let i = 0; i < 15; i++) {
    const x = 8 + (i / 14) * 112 + rand(-4, 4), top = rand(0, 90), b = rand(180, 255), w = rand(3.5, 7), bend = rand(-9, 9);
    g.fillStyle = `rgb(${b},${b},${b})`; g.beginPath(); g.moveTo(x - w / 2, 256); g.quadraticCurveTo(x - w / 2, 130, x + bend, top); g.quadraticCurveTo(x + w / 2, 130, x + w / 2, 256); g.fill();
  }
});

// Helai rambut berakar di permukaan rambut buatan Blender; satu bentuk per gaya, dipakai bersama. Gaya: 0 belah samping, 1 ikal, 2 pendek ke depan, 3 disapu ke belakang, 4 jabrik (lihat hair() di body.py).
const SISIR = { 2: [1, 1, 1], 3: [1.7, 1.2, -1], 4: [1.25, 2.6, 1] }; // panjang, angkat, dan arah sapuan (+1 ke depan, -1 ke belakang)
export function strandGeometry(mesh, style, count = 4800) {
  const [long, raise, way] = SISIR[style] ?? [1, 1, 1];
  const SEG = style === 1 ? 9 : 5, pos = [], nor = [], tan = [], uv = [], col = [], idx = [], sampler = new MeshSurfaceSampler(mesh).build(), curly = style === 1;
  const V = () => new THREE.Vector3(), p = V(), n = V(), flow = V(), d = V(), a = V(), b = V(), q = V(), m = V(), last = V();
  for (let k = 0; k < count; k++) {
    do sampler.sample(p, n); while (k % 3 === 0 && (p.y > 1.8 || Math.random() > smoothstep(p.z, 0.02, 0.075))); // garis dahi paling terlihat: helainya lebih rapat
    const top = smoothstep(p.y, ...(style === 2 ? [1.715, 1.815] : [1.735, 1.785])), front = smoothstep(p.z, 0.03, 0.085);
    // Sisi rebah ke bawah-belakang; atas disapu menjauhi belahan (0) atau ke depan (2).
    if (style === 0) flow.set((p.x > 0.031 ? 0.7 : -0.75) * top, lerp(-0.85, 0.35 * front, top), lerp(-0.55, -0.65, top)); else flow.set(0.3 * Math.sin(p.x * 38 + p.z * 21) * top, lerp(-1, way > 0 ? -0.1 - 0.5 * front : 0.9 * front, top), lerp(0.25 * way, way, top));
    flow.addScaledVector(n, -flow.dot(n)).normalize().applyAxisAngle(n, rand(-0.22, 0.22));
    const len = curly ? lerp(0.003, 0.006, top) * rand(0.7, 1.25) : lerp(0.0075, style ? 0.016 * long : 0.026, top) * rand(0.6, 1.2), lift = curly ? 0.5 : lerp(0.16, (style === 0 ? 0.24 : 0.26 + front * 0.2) * raise, top);
    d.copy(flow).applyAxisAngle(n, curly ? rand(-3, 3) : 0).addScaledVector(n, lift).normalize();
    a.crossVectors(d, n).normalize().applyAxisAngle(d, rand(-0.6, 0.6)); b.crossVectors(a, d);
    const wide = curly ? rand(0.0007, 0.0013) : rand(0.0018, 0.0036), tint = rand(0.7, 1.3), gloss = (curly ? 0.3 : 1) * rand(0.5, 1), phase = rand(0, 6.28), turns = rand(7, 11), side = V().crossVectors(d, n).normalize(), base = pos.length / 3;
    for (let s = 0; s <= SEG; s++) {
      const t = s / SEG; last.copy(q); q.copy(p).addScaledVector(n, -0.001 * top).addScaledVector(d, len * t);
      if (curly) { const c = phase + t * turns, coil = lerp(0.0016, 0.0030, top); q.addScaledVector(side, Math.sin(c) * coil).addScaledVector(n, Math.cos(c) * coil + 0.0008); } else q.addScaledVector(flow, len * t * t * 0.3).addScaledVector(n, -len * t * t * lift * 0.75);
      if (s) m.copy(q).sub(last).normalize(); else m.copy(d);
      const w = wide * (1 - 0.55 * t * t), shade = lerp(0.4, 1.05, t) * tint;
      for (const e of [-1, 1]) { pos.push(q.x + a.x * w * e, q.y + a.y * w * e, q.z + a.z * w * e); nor.push(n.x + a.x * e * 0.3, n.y + a.y * e * 0.3, n.z + a.z * e * 0.3); tan.push(m.x * gloss, m.y * gloss, m.z * gloss); uv.push(e * 0.5 + 0.5, t); col.push(shade, shade, shade); }
      if (s < SEG) { const j = base + s * 2; idx.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); }
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, data, size] of [['position', pos, 3], ['normal', nor, 3], ['strand', tan, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
  g.setIndex(idx);
  return g;
}

let helai;
export function strandMaterial(color) {
  const mat = new THREE.MeshStandardMaterial({ color, map: helai ??= strandTexture(), vertexColors: true, roughness: 0.95, side: THREE.DoubleSide, alphaTest: 0.35, alphaToCoverage: true, envMapIntensity: 0.35 });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = `attribute vec3 strand; varying vec3 vStrand;\n${sh.vertexShader}`.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvStrand = normalMatrix * strand;');
    // Dasarnya sama dengan jala rambut di bawahnya (supaya menyatu), ditambah kilau memanjang tegak lurus arah helai (Kajiya-Kay).
    sh.fragmentShader = `varying vec3 vStrand;\n${sh.fragmentShader}`.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        float gloss = length(vStrand); vec3 strand = vStrand / gloss; // panjang vektor = kilap helai itu
        #if NUM_DIR_LIGHTS > 0
          #pragma unroll_loop_start
          for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
            { vec3 l = directionalLights[i].direction; float c = dot(strand, normalize(l + geometryViewDir)); reflectedLight.directSpecular += directionalLights[i].color * smoothstep(-.1, .5, dot(normal, l)) * (pow(1. - c * c, 60.) * .035 + pow(1. - c * c, 9.) * diffuseColor.rgb * .5) * vColor.r * gloss; }
          }
          #pragma unroll_loop_end
        #endif`);
  };
  return mat;
}

// Bentuk wajah tiap pemain: dorongan halus [pusat, jari-jari, geser] (meter; x dicerminkan) atas kepala yang sama.
export function reshape(geometry, brushes) {
  const g = geometry.clone(), { position: p, normal: n } = g.attributes;
  for (let i = 0; i < p.count; i++) {
    const s = Math.sign(p.getX(i)) || 1, P = [p.getX(i) * s, p.getY(i), p.getZ(i)], N = [n.getX(i) * s, n.getY(i), n.getZ(i)], move = [0, 0, 0], tilt = [0, 0, 0];
    for (const [c, r, d] of brushes) {
      const w = Math.exp(-c.reduce((sum, v, k) => sum + ((P[k] - v) / r[k]) ** 2, 0)), along = d[0] * N[0] + d[1] * N[1] + d[2] * N[2];
      for (let k = 0; k < 3; k++) { move[k] += d[k] * w; tilt[k] += (2 * along * w * (P[k] - c[k])) / r[k] ** 2; }
    }
    p.setXYZ(i, (P[0] + move[0]) * s, P[1] + move[1], P[2] + move[2]);
    const m = N.map((v, k) => v + tilt[k]), l = Math.hypot(...m); n.setXYZ(i, (m[0] / l) * s, m[1] / l, m[2] / l);
  }
  return g;
}
