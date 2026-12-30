// Mode ultra ringan: otomatis di HP dan tablet, bisa dipaksa lewat menu. Yang mahal di layar kecil diganti: tanah dan langit dipanggang sekali saat memuat,
// cahaya dihitung dengan rumus sederhana, bayangan pemain memakai kapsul per ruas badan, dan rincian yang tidak terbaca di layar HP tidak diunduh maupun digambar.
import * as THREE from 'three';

const KUNCI = 'tarkam-ringan';
const simpanan = () => { try { return localStorage.getItem(KUNCI); } catch { return null; } };
export const RINGAN = typeof matchMedia === 'function' && (simpanan() ? simpanan() === '1' : matchMedia('(pointer: coarse)').matches);
export const simpanRingan = (v) => { try { localStorage.setItem(KUNCI, v ? '1' : '0'); } catch { /* tanpa simpanan: mengikuti jenis perangkat */ } };

// Pantulan lingkungan pada bahan kasar hampir sama dengan cahaya sebarnya, jadi tidak perlu dibaca dua kali. Tampilan tetap, biayanya jauh turun.
export function hematCahaya() {
  const C = THREE.ShaderChunk;
  C.lights_fragment_maps = C.lights_fragment_maps.replace('irradiance += getIBLIrradiance( geometryNormal );', 'vec3 sebar = getIBLIrradiance( geometryNormal ); irradiance += sebar;')
    .replace('vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );', 'vec3 iblRadiance; if ( material.roughness > .62 ) iblRadiance = sebar * RECIPROCAL_PI; else iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );');
}
// PCF adaptif: empat bacaan di tepi lingkaran dulu. Kalau semuanya sepakat (terang atau teduh penuh) selesai; hanya di batas bayangan ditambah cakram Vogel yang diputar per piksel.
// Rata-rata lebih murah dari lima bacaan bawaan, tetapi batasnya memakai 12 titik (48 texel) sehingga mulus.
export function pcfAdaptif() {
  const C = THREE.ShaderChunk, lama = C.shadowmap_pars_fragment, i = lama.indexOf('shadow = (\n'), j = lama.indexOf(') * 0.2;', i); if (i < 0 || j < 0) { console.warn('PCF tidak cocok dengan versi Three.js ini'); return; }
  C.shadowmap_pars_fragment = `${lama.slice(0, i)}#ifdef PCF_U
          int banyak = int( uPcf );
        #else
          const int banyak = 12;
        #endif
        shadow = 0.;
        for ( int k = 0; k < 4; k ++ ) { float s = phi + float( k ) * 1.5708; shadow += texture( shadowMap, vec3( shadowCoord.xy + vec2( cos( s ), sin( s ) ) * radius, shadowCoord.z ) ); }
        if ( shadow > .001 && shadow < 3.999 ) { for ( int k = 0; k < banyak; k ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( k, banyak, phi ) * radius, shadowCoord.z ) ); shadow /= 4. + float( banyak ); } else shadow *= .25;${lama.slice(j + 8)}`;
}
export function cahayaRingan() {
  const C = THREE.ShaderChunk, murah = {}; // hanya adegan laga (berkabut) dan tanah yang dipanggang; bola mata dan lambang 3D tetap memakai cahaya lengkap
  murah.lights_physical_fragment = murah.lights_fragment_maps = murah.lights_fragment_end = '';
  murah.lights_fragment_begin = `
#if NUM_DIR_LIGHTS > 0
  float teduhnya = 1.;
  #ifdef TEDUH
    teduhnya = teduhDiam();
  #endif
  reflectedLight.directDiffuse += directionalLights[0].color * max(dot(normal, directionalLights[0].direction), 0.) * teduhnya * RECIPROCAL_PI * diffuseColor.rgb;
  #ifdef PEMAIN // sorotan matahari: Blinn-Phong yang lebarnya mengikuti kekasaran GGX
  { float licin = 2. / max(roughnessFactor * roughnessFactor * roughnessFactor * roughnessFactor, .012); reflectedLight.directSpecular += directionalLights[0].color * (.010 + .0045 * licin) * pow(max(dot(normal, normalize(directionalLights[0].direction + normalize(vViewPosition))), 0.), licin) * max(dot(normal, directionalLights[0].direction), 0.); }
  #endif
#endif
#if NUM_HEMI_LIGHTS > 0
  reflectedLight.indirectDiffuse += (mix(hemisphereLights[0].groundColor, hemisphereLights[0].skyColor, dot(normal, hemisphereLights[0].direction) * .5 + .5) * RECIPROCAL_PI + vec3(.125, .130, .140)) * diffuseColor.rgb;
#endif`;
  for (const n in murah) C[n] = `#if ( defined( USE_FOG ) || defined( TEDUH ) ) && !defined( USE_CLEARCOAT )\n${murah[n]}\n#else\n${C[n]}\n#endif`;
}

// Tanah: shader lengkapnya dijalankan sekali dari atas, hasilnya disimpan di dua gambar (lapangan rinci, sekitarnya kasar). Sesudah itu tiap piksel cukup tiga bacaan tekstur.
const DALAM = [132, 94], LUAR = [420, 320];
export function panggangTanah(renderer, lapangan, tambahan, matahari, detail, langit = [0xa9c9f2, 0x8f6c48, 0.75]) {
  const adegan = new THREE.Scene(), surya = new THREE.DirectionalLight(matahari.color, matahari.intensity); surya.position.copy(matahari.position).sub(matahari.target.position);
  const induk = tambahan.map((m) => [m, m.parent]); adegan.add(lapangan, surya, new THREE.HemisphereLight(...langit), ...tambahan);
  const potret = ([w, h], px) => {
    const t = new THREE.WebGLRenderTarget(px, Math.round(px * h / w), { colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 }), k = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 1, 100);
    k.up.set(0, 0, -1); k.position.set(0, 50, 0); k.lookAt(0, 0, 0); renderer.setRenderTarget(t); renderer.render(adegan, k); return t.texture;
  };
  const dalam = potret(DALAM, 2048), luar = potret(LUAR, 1024); renderer.setRenderTarget(null); induk.forEach(([m, p]) => p?.add(m)); adegan.remove(lapangan);
  const lama = lapangan.material; lapangan.material = new THREE.ShaderMaterial({ fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), dalam: { value: dalam }, luar: { value: luar }, detail: { value: detail }, topeng: { value: null }, kotak: { value: new THREE.Vector4(0, 0, 1, 1) } },
    vertexShader: '#include <common>\n#include <fog_pars_vertex>\nvarying vec2 pw; void main() { pw = position.xz; vec4 mvPosition = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: `#include <common>\n#include <fog_pars_fragment>\nvarying vec2 pw; uniform sampler2D dalam, luar, detail, topeng; uniform vec4 kotak;
      void main() { vec2 a = pw / vec2(${DALAM.map((v) => v.toFixed(1))}), b = pw / vec2(${LUAR.map((v) => v.toFixed(1))}); float k = smoothstep(.47, .497, max(abs(a.x), abs(a.y)));
        vec3 c = mix(texture2D(dalam, vec2(a.x, -a.y) + .5).rgb, texture2D(luar, vec2(b.x, -b.y) + .5).rgb, k); float lebar = fwidth(pw.y), jauh = smoothstep(.10, .02, lebar), d = texture2D(detail, pw / 1.6).g; c *= mix(1., .62 + 2.6 * d, jauh * .75); d = texture2D(detail, vec2(pw.x * .8 + pw.y * .6, pw.y * .8 - pw.x * .6) / 5.3).g; c *= mix(1., .70 + 2.05 * d, .55 * smoothstep(.30, .05, lebar)); // helai dari dekat, gumpalan rumput dari jauh
        vec2 t = (pw - kotak.xy) / kotak.zw * vec2(.5, -.5) + .5; vec2 tepi = smoothstep(vec2(0.), vec2(.03), t) * smoothstep(vec2(1.), vec2(.97), t); c *= mix(vec3(1.), vec3(.36, .38, .47), texture2D(topeng, t).r * tepi.x * tepi.y); gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }` });
  lama.dispose(); return lapangan;
}
export function panggangLangit(renderer, langit) {
  const adegan = new THREE.Scene(), kubus = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType }); adegan.add(langit); new THREE.CubeCamera(0.1, 100, kubus).update(renderer, adegan); return kubus.texture;
}

// Bayangan orang di mode ringan: tiap ruas badan (paha, betis, telapak, lengan, badan, kepala) diproyeksikan menurut arah matahari menjadi kapsul di peta setengah layar,
// digabung dengan MAX supaya tumpukannya tidak menggelap dua kali. Satu panggilan gambar kecil, dan bayangannya ikut melangkah, memukul, dan jatuh.
const RUAS = [['neck', 'hips', 0.185, 0.165], ['head', 'head', 0.125, 0.125], ...['L', 'R'].flatMap((s) => [['arm', 'fore', 0.062, 0.05], ['fore', 'hand', 0.05, 0.045], ['thigh', 'shin', 0.10, 0.068], ['shin', 'foot', 0.068, 0.05], ['foot', 'toe', 0.062, 0.05]].map(([a, b, r, q]) => [a + s, b + s, r, q]))];
export function createBayangan(renderer, orang, arah, lapangan) {
  const N = orang.length * RUAS.length + 1, ujung = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), tebal = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.PlaneGeometry(2, 2).attributes.position); g.setIndex([0, 2, 1, 2, 3, 1]); g.setAttribute('ujung', ujung); g.setAttribute('tebal', tebal); ujung.usage = tebal.usage = THREE.DynamicDrawUsage;
  const kotak = { value: new THREE.Vector4(0, 0, 44, 28) }, peta = new THREE.WebGLRenderTarget(1408, 940, { format: THREE.RedFormat, depthBuffer: false }), adegan = new THREE.Scene(), kam = new THREE.Camera(), kx = arah.x / arah.y, kz = arah.z / arah.y;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { kotak }, side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, toneMapped: false,
    vertexShader: `attribute vec4 ujung, tebal; uniform vec4 kotak; varying vec2 p; varying vec4 u, t;
      void main() { u = ujung; t = tebal; vec2 d = u.zw - u.xy; float l = length(d); d = l > 1e-4 ? d / l : vec2(1., 0.); float r = max(t.x, t.y) + t.z; p = mix(u.xy - d * r, u.zw + d * r, position.x * .5 + .5) + vec2(-d.y, d.x) * r * position.y; gl_Position = vec4((p - kotak.xy) / kotak.zw * vec2(1., -1.), 0., 1.); }`,
    fragmentShader: `varying vec2 p; varying vec4 u, t; void main() { vec2 d = u.zw - u.xy, q = p - u.xy; float h = clamp(dot(q, d) / max(dot(d, d), 1e-6), 0., 1.), s = length(q - d * h) - mix(t.x, t.y, h); gl_FragColor = vec4(t.w * smoothstep(t.z, -t.z * .5, s)); }` })); m.frustumCulled = false; adegan.add(m);
  Object.assign(lapangan.material.uniforms, { topeng: { value: peta.texture }, kotak }); const e = ujung.array, r = tebal.array, tulang = orang.map((o) => RUAS.map(([a, b]) => [o.tulang(a), o.tulang(b)]));
  const kapsul = (n, a, b, ra, rb, kuat = 1) => { const ya = Math.max(0, a[13]), yb = Math.max(0, b[13]); e[n * 4] = a[12] - kx * ya; e[n * 4 + 1] = a[14] - kz * ya; e[n * 4 + 2] = b[12] - kx * yb; e[n * 4 + 3] = b[14] - kz * yb; r[n * 4] = ra; r[n * 4 + 1] = rb; r[n * 4 + 2] = 0.05 + 0.035 * (ya + yb) * 0.5; r[n * 4 + 3] = kuat; };
  return {
    // Letak tulang di dunia dihitung penggambar sekali per bingkai; di sini cukup dibaca. x, z: titik pandang; luas: kamera siaran.
    gambar(tampil, bola, x, z, luas) {
      let n = 0; orang.forEach((o, i) => { if (!tampil(i)) return; const skala = o.scale; RUAS.forEach(([, , ra, rb], k) => { const [a, b] = tulang[i][k]; kapsul(n++, a.matrixWorld.elements, b.matrixWorld.elements, ra * skala, rb * skala); }); });
      const B = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, bola.x, bola.y, bola.z]; kapsul(n++, B, B, 0.11, 0.11, Math.max(0.35, 1 - bola.y * 0.08));
      g.instanceCount = n; ujung.needsUpdate = tebal.needsUpdate = true; const lebar = luas ? 48 : 21; kotak.value.set(x, luas ? 0.5 * z - 4 : z, lebar, lebar * 2 / 3);
      const lama = renderer.getClearColor(new THREE.Color()), a = renderer.getClearAlpha(); renderer.setRenderTarget(peta); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(adegan, kam); renderer.setRenderTarget(null); renderer.setClearColor(lama, a);
    },
  };
}
