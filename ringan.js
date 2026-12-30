// Mode ultra ringan: otomatis di HP dan tablet, bisa dipaksa lewat menu. Yang mahal di layar kecil diganti: tanah dan langit dipanggang sekali saat memuat,
// cahaya dihitung dengan rumus sederhana, bayangan pemain memakai siluet, dan rincian yang tidak terbaca di layar HP tidak diunduh maupun digambar.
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
#endif
#if NUM_HEMI_LIGHTS > 0
  reflectedLight.indirectDiffuse += (mix(hemisphereLights[0].groundColor, hemisphereLights[0].skyColor, dot(normal, hemisphereLights[0].direction) * .5 + .5) * RECIPROCAL_PI + vec3(.125, .130, .140)) * diffuseColor.rgb;
#endif`;
  for (const n in murah) C[n] = `#if ( defined( USE_FOG ) || defined( TEDUH ) ) && !defined( USE_CLEARCOAT )\n${murah[n]}\n#else\n${C[n]}\n#endif`;
}

// Tanah: shader lengkapnya dijalankan sekali dari atas, hasilnya disimpan di dua gambar (lapangan rinci, sekitarnya kasar). Sesudah itu tiap piksel cukup tiga bacaan tekstur.
const DALAM = [132, 94], LUAR = [420, 320];
export function panggangTanah(renderer, lapangan, tambahan, matahari, detail) {
  const adegan = new THREE.Scene(), surya = new THREE.DirectionalLight(matahari.color, matahari.intensity); surya.position.copy(matahari.position).sub(matahari.target.position);
  const induk = tambahan.map((m) => [m, m.parent]); adegan.add(lapangan, surya, new THREE.HemisphereLight(0xa9c9f2, 0x8f6c48, 0.75), ...tambahan);
  const potret = ([w, h], px) => {
    const t = new THREE.WebGLRenderTarget(px, Math.round(px * h / w), { colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 }), k = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 1, 100);
    k.up.set(0, 0, -1); k.position.set(0, 50, 0); k.lookAt(0, 0, 0); renderer.setRenderTarget(t); renderer.render(adegan, k); return t.texture;
  };
  const dalam = potret(DALAM, 2048), luar = potret(LUAR, 1024); renderer.setRenderTarget(null); induk.forEach(([m, p]) => p?.add(m)); adegan.remove(lapangan);
  const lama = lapangan.material; lapangan.material = new THREE.ShaderMaterial({ fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), dalam: { value: dalam }, luar: { value: luar }, detail: { value: detail } },
    vertexShader: '#include <common>\n#include <fog_pars_vertex>\nvarying vec2 pw; void main() { pw = position.xz; vec4 mvPosition = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: `#include <common>\n#include <fog_pars_fragment>\nvarying vec2 pw; uniform sampler2D dalam, luar, detail;
      void main() { vec2 a = pw / vec2(${DALAM.map((v) => v.toFixed(1))}), b = pw / vec2(${LUAR.map((v) => v.toFixed(1))}); float k = smoothstep(.47, .497, max(abs(a.x), abs(a.y)));
        vec3 c = mix(texture2D(dalam, vec2(a.x, -a.y) + .5).rgb, texture2D(luar, vec2(b.x, -b.y) + .5).rgb, k); float d = texture2D(detail, pw / 1.6).g, jauh = smoothstep(.10, .02, fwidth(pw.y)); c *= mix(1., .62 + 2.6 * d, jauh * .75); gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }` });
  lama.dispose(); return lapangan;
}
export function panggangLangit(renderer, langit) {
  const adegan = new THREE.Scene(), kubus = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType }); adegan.add(langit); new THREE.CubeCamera(0.1, 100, kubus).update(renderer, adegan); return kubus.texture;
}

// Bayangan orang: siluet lonjong yang rebah menjauhi matahari, panjangnya mengikuti tinggi kepala. Satu panggilan gambar untuk semua.
export function createSiluet(n, arah) {
  const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, -0.5), d = Math.hypot(arah.x, arah.z), putar = Math.atan2(arah.x, arah.z), miring = d / arah.y;
  const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 u; void main() { float t = u.y, lebar = mix(.26, .50, smoothstep(.0, .55, t)) * (1. - .55 * smoothstep(.74, .84, t)) * smoothstep(1., .93, t); float a = smoothstep(lebar, lebar * .45, abs(u.x - .5)) * mix(.62, .36, t) * smoothstep(0., .05, t); gl_FragColor = vec4(.03, .025, .035, a); }' }), n);
  m.frustumCulled = false; m.renderOrder = 0.6; const o = new THREE.Object3D(); o.rotation.y = putar;
  return { mesh: m, taruh(i, x, z, tinggi, lebar = 0.62, y = 0) { const p = Math.max(0.5, tinggi * miring); o.position.set(x - (arah.x / arah.y) * y, 0.025, z - (arah.z / arah.y) * y); o.scale.set(tinggi > 0 ? Math.max(lebar, 1.5 - tinggi) : 0, 1, p); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }, selesai() { m.instanceMatrix.needsUpdate = true; } };
}
