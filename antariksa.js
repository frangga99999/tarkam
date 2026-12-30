// Luar angkasa untuk Tendangan Dewa: langit berbintang dengan kabut galaksi, bumi yang berputar di bawah, dan bulan. Semua dihitung shader, tanpa berkas gambar; tidak digambar di luar jurus itu.
import * as THREE from 'three';
const RIUH = `float acak(vec3 p) { p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float riuh(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(acak(i), acak(i + vec3(1,0,0)), f.x), mix(acak(i + vec3(0,1,0)), acak(i + vec3(1,1,0)), f.x), f.y), mix(mix(acak(i + vec3(0,0,1)), acak(i + vec3(1,0,1)), f.x), mix(acak(i + vec3(0,1,1)), acak(i + vec3(1,1,1)), f.x), f.y), f.z); }
  float awan(vec3 p) { return .5 * riuh(p) + .25 * riuh(p * 2.1 + 5.) + .14 * riuh(p * 4.3 + 9.) + .08 * riuh(p * 8.7 + 2.); }`;
const V = 'varying vec3 vP, vN, vM; void main() { vP = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vM = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }';
const bahan = (uniforms, f, opsi = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: V, fragmentShader: `varying vec3 vP, vN, vM; uniform float waktu; ${RIUH} ${f}`, toneMapped: false, fog: false, ...opsi });

export function createAntariksa() {
  const waktu = { value: 0 }, group = new THREE.Group(), SURYA = 'const vec3 surya = vec3(.62, .42, .66);';
  const langit = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 20), bahan({ waktu }, `void main() { vec3 d = normalize(vP); vec3 c = vec3(.006, .008, .02);
      for (int k = 0; k < 3; k++) { float s = 60. + 70. * float(k); vec3 q = d * s, i = floor(q), f = fract(q) - .5; float h = acak(i + float(k) * 7.), r = length(f - (vec3(acak(i + 3.), acak(i + 5.), acak(i + 9.)) - .5) * .6); c += step(.93, h) * smoothstep(.16, .0, r) * (.5 + .5 * sin(waktu * (2. + 5. * h) + h * 40.)) * mix(vec3(.65, .8, 1.), vec3(1., .82, .6), fract(h * 91.)) * (1.5 - .35 * float(k)); }
      float pita = exp(-pow((d.y * .8 + d.x * .35 - .18 + .12 * awan(d * 3.)) * 3.2, 2.)), n = awan(d * 5. + 3.); c += pita * (vec3(.16, .08, .30) * n + vec3(.30, .13, .10) * pow(n, 3.) + vec3(.03, .10, .16) * awan(d * 9.));
      float m = max(0., dot(d, normalize(vec3(.62, .42, .66)))); c += vec3(1., .86, .6) * (pow(m, 900.) * 3. + pow(m, 40.) * .22); gl_FragColor = vec4(c, 1.); }`, { side: THREE.BackSide, depthWrite: false }));
  const bumi = new THREE.Mesh(new THREE.SphereGeometry(330, 160, 100), bahan({ waktu }, `${SURYA} void main() { vec3 p = normalize(vP) * 3.4, n = normalize(vN); float t = awan(p * 3.1 + 1.7), darat = smoothstep(.47, .52, t), terang = smoothstep(-.12, .5, dot(n, normalize(surya)));
      vec3 laut = mix(vec3(.01, .06, .20), vec3(.03, .26, .42), smoothstep(.30, .48, t)), tanah = mix(vec3(.07, .24, .06), vec3(.36, .28, .14), smoothstep(.55, .72, awan(p * 9.)));
      vec3 c = mix(laut, tanah, darat); float k = smoothstep(.46, .70, awan(p * vec3(4.5, 7., 4.5) + vec3(waktu * .02, 4., 0.))); c = mix(c, vec3(.95), k * .85);
      c *= .05 + 1.15 * terang; float lampu = step(.80, acak(floor(p * 90.))) * darat * (1. - k) * smoothstep(.3, .0, terang); c += vec3(1., .72, .32) * lampu * .7;
      c += pow(max(0., dot(reflect(-normalize(surya), n), vM)), 40.) * (1. - darat) * (1. - k) * vec3(1., .9, .7) * .7; float tepi = pow(1. - max(0., dot(n, vM)), 3.); c += vec3(.22, .55, 1.) * tepi * (.25 + terang); gl_FragColor = vec4(c, 1.); }`));
  const udara = new THREE.Mesh(new THREE.SphereGeometry(342, 96, 64), bahan({ waktu }, 'void main() { float c = dot(normalize(vN), vM), a = pow(clamp(28.5 * (1. - sqrt(max(0., 1. - c * c))), 0., 1.), 2.2); gl_FragColor = vec4(vec3(.25, .58, 1.) * a * 1.6, 0.); }', { side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
  const bulan = new THREE.Mesh(new THREE.SphereGeometry(15, 32, 20), bahan({ waktu }, `${SURYA} void main() { vec3 p = normalize(vP), n = normalize(vN); float k = .55 + .5 * awan(p * 5.), c = smoothstep(.14, .0, abs(length(fract(p * 4.) - .5) - .3)) * .12; gl_FragColor = vec4(vec3(.80, .78, .74) * (k - c) * (.05 + smoothstep(-.05, .7, dot(n, normalize(surya)))), 1.); }`));
  langit.renderOrder = -10; bulan.position.set(-120, 58, -170); for (const m of [langit, bumi, udara, bulan]) m.frustumCulled = false; group.add(langit, bumi, udara, bulan); group.visible = false;
  return { group, tampil(on, dt, x, y, z) { group.visible = on; if (!on) return; waktu.value += dt; group.position.set(x, y, z); bumi.position.set(20, -349, -30); udara.position.copy(bumi.position); bumi.rotation.y += dt * 0.012; } };
}
