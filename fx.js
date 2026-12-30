import * as THREE from 'three';

const N = 260;

// Debu dan gumpalan tanah. Geraknya dihitung di GPU; CPU hanya menulis saat butiran baru muncul.
// dustAt(x, z) -> 0..1: seberapa berdebu tanahnya. Di rumput debunya tipis, tetapi serpihan rumputnya lebih banyak.
export function createDust(dustAt) {
  const attr = (name, size) => { const a = new THREE.BufferAttribute(new Float32Array(N * size), size); geo.setAttribute(name, a); return a; };
  const geo = new THREE.BufferGeometry(), at = attr('position', 3), born = attr('born', 4), kind = attr('kind', 4);
  born.array.fill(-99);
  const uniforms = { time: { value: 0 }, height: { value: 1 } };
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    // born: arah xyz dan waktu lahir. kind: umur, ukuran (meter), pekat, serpihan (0 = debu, 1 = tanah, 2 = rumput).
    vertexShader: `
      attribute vec4 born, kind; uniform float time, height; varying vec4 look;
      void main() {
        float age = time - born.w, t = age / kind.x, chip = step(.5, kind.w);
        vec3 p = position + born.xyz * mix((1. - exp(-3.2 * age)) / 3.2, age, chip);
        p.y = max(.02, p.y + mix(.12 * age, -4.9 * age * age, chip));
        vec4 mv = viewMatrix * vec4(p, 1.);
        gl_Position = t < 1. ? projectionMatrix * mv : vec4(2., 2., 2., 1.);
        gl_PointSize = kind.y * mix(.3 + .7 * sqrt(t), 1., chip) * height * .5 * projectionMatrix[1][1] / -mv.z;
        look = vec4(kind.z * mix((1. - t) * (1. - t) * smoothstep(0., .1, t), smoothstep(1., .8, t), chip), kind.w, fract(born.w * 43.7) * 6.28, t);
      }`,
    fragmentShader: `
      varying vec4 look;
      void main() {
        vec2 q = (gl_PointCoord - .5) * 2.; float s = sin(look.z), c = cos(look.z); q = mat2(c, s, -s, c) * q;
        if (look.y > .5) { if (abs(q.x) + abs(q.y) * 1.7 > 1.) discard; gl_FragColor = vec4(look.y > 1.5 ? vec3(.09, .13, .03) : vec3(.13, .07, .035), look.x * 1.2); }
        else {
        float lump = .62 + .38 * sin(q.x * 5. + look.z * 3.) * sin(q.y * 4.3 - look.z * 2. + look.w * 2.);
        gl_FragColor = vec4(vec3(.60, .42, .26) * (.85 - .25 * q.y), look.x * 1.25 * lump * smoothstep(1., .15, length(q))); }
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  points.frustumCulled = false;
  points.renderOrder = 3;
  const size = new THREE.Vector2();
  points.onBeforeRender = (r) => { uniforms.height.value = r.getDrawingBufferSize(size).y; };

  let next = 0;
  const spread = () => Math.random() - 0.5;
  function add(x, z, dx, dz, power, life, big, alpha, chip) {
    at.setXYZ(next, x + spread() * 0.25, 0.05, z + spread() * 0.25);
    born.setXYZW(next, dx + spread() * 1.6 * power, (chip ? 1.6 : 0.5) * power * (0.5 + Math.random()), dz + spread() * 1.6 * power, uniforms.time.value);
    kind.setXYZW(next, life * (0.7 + 0.6 * Math.random()), big * (0.7 + 0.6 * Math.random()), alpha, chip);
    next = (next + 1) % N;
    at.needsUpdate = born.needsUpdate = kind.needsUpdate = true;
  }
  // power: 0,3 telapak kaki; 1 tekel; 1,6 badan jatuh. dx/dz: arah lempar.
  function puff(x, z, power, dx = 0, dz = 0) {
    const dry = dustAt(x, z), n = Math.round(1 + power * 5 * (0.25 + dry));
    for (let i = 0; i < n; i++) add(x, z, dx, dz, power, 0.5 + 0.7 * power, 0.4 + 0.75 * power, (0.12 + 0.42 * dry) * Math.min(1, 0.45 + power * 0.5), 0);
    if (power > 0.5 || Math.random() < 0.25) for (let i = 0; i < 1 + power * 3; i++) add(x, z, dx * 0.7, dz * 0.7, power + 0.6, 0.55, 0.035, 1, Math.random() < dry ? 1 : 2);
  }
  return { points, puff, update(time) { uniforms.time.value = time; } };
}
