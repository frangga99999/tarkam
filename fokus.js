// Kedalaman bidang (depth of field) untuk selebrasi, jurus, dan studio. Adegan digambar dengan pemetaan nada yang sama persis dengan layar ke tekstur beserta kedalamannya,
// lalu tiap piksel disebar menurut lingkaran kabur lensa. Sampel dari belakang bidang fokus tidak boleh merembes ke pelaku yang tajam. Penyebarannya setengah resolusi.
import * as THREE from 'three';

const V = 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0., 1.); }', MAKS = 11;
// Lingkaran kabur dari persamaan lensa tipis, dalam piksel setengah resolusi: sebanding dengan |1/fokus - 1/jarak|.
const LENSA = `uniform sampler2D dalam; uniform vec4 lensa; varying vec2 u; // lensa: near, far, jarak fokus, bukaan
float jauhnya(vec2 p) { float z = texture2D(dalam, p).r; return lensa.x * lensa.y / (lensa.y - z * (lensa.y - lensa.x)); }
float kabur(float d) { return clamp(lensa.w * abs(1. / lensa.z - 1. / d), 0., ${MAKS}.); }`;
export function createFokus(renderer) {
  const ukuran = new THREE.Vector2(), kam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), bidang = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), adegan = new THREE.Scene(), lensa = new THREE.Vector4(); bidang.frustumCulled = false; adegan.add(bidang);
  const uniforms = { dalam: { value: null }, tajam: { value: null }, sebar: { value: null }, isi: { value: null }, lensa: { value: lensa }, titik: { value: new THREE.Vector2() } };
  const bahan = (f) => new THREE.ShaderMaterial({ uniforms, vertexShader: V, fragmentShader: LENSA + f, depthTest: false, depthWrite: false, toneMapped: false });
  // Warna (kuadrat, mendekati linear) dan jarak dipadatkan ke satu tekstur setengah resolusi, jadi tiap sampel sebaran cukup satu bacaan.
  const padat = bahan(`uniform sampler2D tajam; uniform vec2 titik;
    void main() { vec2 o = titik * .25; vec3 a = texture2D(tajam, u + o).rgb, b = texture2D(tajam, u - o).rgb, c = texture2D(tajam, u + vec2(o.x, -o.y)).rgb, d = texture2D(tajam, u + vec2(-o.x, o.y)).rgb; c = (a * a + b * b + c * c + d * d) * .25;
      gl_FragColor = vec4(c * (1. + 2.2 * smoothstep(.62, 1., max(c.r, max(c.g, c.b)))), min(jauhnya(u), 500.)); }`); // sorotan terang mekar menjadi bulatan
  const kumpul = bahan(`uniform sampler2D isi; uniform vec2 titik;
    void main() {
      vec4 t = texture2D(isi, u); float d0 = t.a, r0 = kabur(d0), n = 1., pakai = r0; vec3 c = t.rgb; float acak = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) * 6.283, r = 1.2;
      for (int i = 0; i < 44; i++) {
        if (r > ${MAKS}.) break; float a = float(i) * 2.39996 + acak; t = texture2D(isi, u + vec2(cos(a), sin(a)) * r * titik); float k = kabur(t.a); if (t.a > d0) k = min(k, r0 * 2.);
        float m = smoothstep(r - .7, r + .7, k); c += mix(c / n, t.rgb, m); pakai = max(pakai, t.a < d0 ? k * m : 0.); n += 1.; r += 1.45 / r;
      }
      gl_FragColor = vec4(c / n, pakai);
    }`);
  const gabung = bahan(`uniform sampler2D tajam, sebar; uniform vec2 titik;
    void main() { vec2 o = titik * .8; vec4 b = (texture2D(sebar, u + o) + texture2D(sebar, u - o) + texture2D(sebar, u + vec2(o.x, -o.y)) + texture2D(sebar, u + vec2(-o.x, o.y))) * .25; // bintik acak dirata-ratakan saat diperbesar
      vec3 c = texture2D(tajam, u).rgb; c = mix(c, sqrt(min(b.rgb, 1.)), smoothstep(.35, 1.5, max(b.a, kabur(jauhnya(u))))); gl_FragColor = vec4(c, 1.); }`);
  let penuh = null, separuh = null, kecil = null;
  function siapkan() {
    renderer.getDrawingBufferSize(ukuran); const { x, y } = ukuran, a = Math.ceil(x / 2), b = Math.ceil(y / 2);
    if (!penuh) {
      penuh = new THREE.WebGLRenderTarget(x, y, { internalFormat: 'RGBA8', colorSpace: THREE.SRGBColorSpace, samples: 4, depthTexture: new THREE.DepthTexture(x, y, THREE.UnsignedIntType) });
      penuh.isXRRenderTarget = true; // minta Three.js memakai pemetaan nada dan warna layar juga di sini: gambar yang tidak kabur sama persis dengan gambar langsung, dan shadernya tidak dikompilasi ulang
      [separuh, kecil] = [0, 1].map(() => new THREE.WebGLRenderTarget(a, b, { type: THREE.HalfFloatType, depthBuffer: false }));
    } else if (penuh.width !== x || penuh.height !== y) { penuh.setSize(x, y); separuh.setSize(a, b); kecil.setSize(a, b); }
    uniforms.dalam.value = penuh.depthTexture; uniforms.tajam.value = penuh.texture; uniforms.sebar.value = separuh.texture; uniforms.isi.value = kecil.texture; uniforms.titik.value.set(1 / a, 1 / b);
  }
  // fokus: jarak bidang tajam (m). bukaan: 0 mati, 1 sinematik.
  return {
    gambar(scene, camera, fokus, bukaan) {
      if (bukaan < 0.03) return renderer.render(scene, camera);
      siapkan(); const tinggi = separuh.height, tele = tinggi / (2 * Math.tan(camera.fov * Math.PI / 360)); lensa.set(camera.near, camera.far, Math.max(0.2, fokus), bukaan * 0.055 * tele * Math.min(1, fokus / 4)); // bukaan efektif 5,5 cm, mengecil untuk bidikan sangat dekat
      renderer.setRenderTarget(penuh); renderer.render(scene, camera); const bayangan = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
      for (const [m, t] of [[padat, kecil], [kumpul, separuh], [gabung, null]]) { bidang.material = m; renderer.setRenderTarget(t); renderer.render(adegan, kam); } renderer.shadowMap.autoUpdate = bayangan;
    },
  };
}
