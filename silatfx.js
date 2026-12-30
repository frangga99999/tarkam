// Tampilan perkelahian: bar darah di atas kepala, sapuan angin mengikuti tangan dan kaki, cincin angin di tanah, dan kilat benturan. Hanya tampilan; aturannya di game.js.
// Yang sedang tidak dipakai disembunyikan, jadi permainan biasa tidak menanggung biayanya. Warna ditulis langsung sebagai warna layar supaya tetap terang di bawah matahari.
import * as THREE from 'three';
import { LARI, UPPER, TERBANG, TUNE } from './game.js';

const { min, max, hypot, sin, random } = Math, { clamp, damp } = THREE.MathUtils, u = (value) => ({ value });
const ACAK = 'float acak(float n) { return fract(sin(n * 91.7) * 4375.5); } float riak(float x) { float i = floor(x), f = fract(x); return mix(acak(i), acak(i + 1.), f * f * (3. - 2. * f)); }';
const bahan = (uniforms, vertexShader, fragmentShader) => new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader: ACAK + fragmentShader, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });

// Anggota badan yang meninggalkan sapuan: kaki 0 kiri, 1 kanan; tangan 2 kiri, 3 kanan. Angka kedua: mulai dan selesainya (detik).
const SAPU = { lututmaut: [[1, 2, 3], 0.08, 0.6], tornado: [[0, 1], 0.12, 0.8], guntingatas: [[0, 1], 0.1, 0.62], upper: [[3], 0.08, 0.36], upperkiri: [[2], 0.07, 0.36], upperganda: [[2, 3], 0.06, 0.6], upperputar: [[2, 3], 0.08, 0.6], upperlompat: [[3, 1], 0.08, 0.6] };
for (const n of [...TERBANG, 'putar', 'sabit']) SAPU[n] = [[0, 1], 0.12, 0.6];
const N = 26, UMUR = 0.24;

function pita() { // selembar sapuan: tepi luar di ujung anggota badan, tepi dalam ditarik ke arah pinggang
  const geo = new THREE.BufferGeometry(), at = new THREE.BufferAttribute(new Float32Array(N * 6), 3), ciri = new THREE.BufferAttribute(new Float32Array(N * 4), 2), urut = [], v = { warna: u(new THREE.Color()), benih: u(0) };
  for (let i = 0; i < N - 1; i++) urut.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  geo.setIndex(urut); geo.setAttribute('position', at.setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('ciri', ciri.setUsage(THREE.DynamicDrawUsage));
  const mesh = new THREE.Mesh(geo, bahan(v, 'attribute vec2 ciri; varying vec2 c; void main() { c = ciri; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', `
    uniform vec3 warna; uniform float benih; varying vec2 c;
    void main() { float t = clamp(c.y, 0., 1.), garis = .35 + .65 * smoothstep(.35, .75, riak(c.x * 13. + benih)), tepi = smoothstep(0., .5, c.x) * smoothstep(1.02, .90, c.x), inti = smoothstep(.80, .96, c.x) * smoothstep(1.02, .97, c.x);
      float a = (1. - t) * (1. - t) * (tepi * garis * .75 + inti); gl_FragColor = vec4(mix(warna, vec3(1.), inti * .8 + .3 * garis) * a, a * .35); }`));
  mesh.frustumCulled = mesh.visible = false; mesh.renderOrder = 5; let jejak = [];
  return { mesh, milik: null, anggota: 0,
    mulai(milik, anggota, warna) { this.milik = milik; this.anggota = anggota; jejak = []; v.warna.value.set(warna); v.benih.value = random() * 50; },
    update(kini, ujung, pusat) {
      if (ujung) { jejak.unshift({ x: ujung.x, y: ujung.y, z: ujung.z, a: ujung.x + (pusat.x - ujung.x) * 0.45, b: ujung.y + (pusat.y - ujung.y) * 0.45, c: ujung.z + (pusat.z - ujung.z) * 0.45, t: kini }); if (jejak.length > N) jejak.pop(); }
      mesh.visible = jejak.length > 2 && kini - jejak[0].t < UMUR; if (!mesh.visible) { if (!ujung) this.milik = null; return; }
      for (let i = 0; i < N; i++) { const j = jejak[min(i, jejak.length - 1)], umur = (kini - j.t) / UMUR; at.setXYZ(2 * i, j.a, j.b, j.c); at.setXYZ(2 * i + 1, j.x, j.y, j.z); ciri.setXY(2 * i, 0, umur); ciri.setXY(2 * i + 1, 1, umur); }
      at.needsUpdate = ciri.needsUpdate = true;
    } };
}

export function createSilat(scene, daftar) {
  const pitas = Array.from({ length: 6 }, pita), grup = new THREE.Group(); grup.add(...pitas.map((p) => p.mesh)); scene.add(grup);
  // Cincin angin mendatar (rebah) dan kilat benturan yang menghadap kamera.
  const datar = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), tegak = new THREE.PlaneGeometry(2, 2);
  const cincin = Array.from({ length: 9 }, () => { const v = { t: u(1), benih: u(0), warna: u(new THREE.Color(0xdff6ff)) }, m = new THREE.Mesh(datar, bahan(v, 'varying vec2 q; void main() { q = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', `
    uniform float t, benih; uniform vec3 warna; varying vec2 q;
    void main() { float r = length(q), s = atan(q.y, q.x), jari = .25 + .72 * (1. - pow(1. - t, 2.6)), lebar = mix(.24, .07, t); if (r > 1.) discard;
      float w = smoothstep(jari - lebar, jari, r) * smoothstep(jari + lebar * .35, jari, r) * smoothstep(.28, .72, riak((s * 2.6 + r * 5. + t * 6. + benih) * 3.) + .15); float a = w * (1. - t) * (1. - t); gl_FragColor = vec4(warna * a, a * .45); }`)); m.visible = false; m.renderOrder = 4; m.frustumCulled = false; scene.add(m); return { m, v, umur: 0.5, ikut: null, y: 0 }; });
  const kilat = Array.from({ length: 4 }, () => { const v = { t: u(1), benih: u(0), warna: u(new THREE.Color(0xffd23d)) }, m = new THREE.Mesh(tegak, bahan(v, 'varying vec2 q; void main() { q = position.xy; vec4 mv = modelViewMatrix * vec4(0., 0., 0., 1.); mv.xy += position.xy * length(modelMatrix[0].xyz); gl_Position = projectionMatrix * mv; }', `
    uniform float t, benih; uniform vec3 warna; varying vec2 q;
    void main() { float r = length(q), s = atan(q.y, q.x), k = floor((s / 6.2832 + .5) * 15.), f = abs(fract((s / 6.2832 + .5) * 15.) - .5) * 2., panjang = (.45 + .55 * acak(k + benih)) * (.35 + .65 * min(1., t * 3.5));
      float duri = smoothstep(1. - r / panjang, 1. - r / panjang - .12, f) * step(r, panjang) * smoothstep(t * 1.15 - .15, t * 1.15 + .08, r / panjang), inti = smoothstep(.34, .0, r) * smoothstep(.45, .0, t); float a = clamp(duri + inti, 0., 1.) * smoothstep(1., .55, t); gl_FragColor = vec4(mix(warna, vec3(1.), clamp(inti + .5 - r, 0., 1.)) * a, a * .8); }`)); m.visible = false; m.renderOrder = 6; m.frustumCulled = false; scene.add(m); return { m, v, umur: 0.26 }; });
  let jam = 0, keCincin = 0, keKilat = 0; const ujung = new THREE.Vector3(), pusat = new THREE.Vector3(), dulu = daftar.map(() => -1);
  function lingkar(x, y, z, besar, umur = 0.5, warna = 0xdff6ff) { const c = cincin[keCincin = (keCincin + 1) % cincin.length]; c.m.position.set(x, max(y, 0.05), z); c.m.scale.setScalar(besar); c.v.warna.value.set(warna); c.v.benih.value = random() * 9; c.v.t.value = 0; c.umur = umur; c.m.visible = true; }
  function letup(x, y, z, besar, warna = 0xffd23d) { const c = kilat[keKilat = (keKilat + 1) % kilat.length]; c.m.position.set(x, y, z); c.m.scale.setScalar(besar); c.v.warna.value.set(warna); c.v.benih.value = random() * 40; c.v.t.value = 0; c.m.visible = true; }

  // Bar darah: satu panggilan gambar untuk semuanya. isi: letak dan sisa darah; ciri: nyawa (-1 = tanpa nyawa), pekat, darah yang baru hilang, tim.
  const M = 24, plat = new THREE.InstancedBufferGeometry(), isi = new THREE.InstancedBufferAttribute(new Float32Array(M * 4), 4), ciri = new THREE.InstancedBufferAttribute(new Float32Array(M * 4), 4);
  plat.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); plat.setIndex([0, 1, 2, 0, 2, 3]); plat.setAttribute('isi', isi.setUsage(THREE.DynamicDrawUsage)); plat.setAttribute('ciri', ciri.setUsage(THREE.DynamicDrawUsage)); plat.instanceCount = 0;
  const bar = new THREE.Mesh(plat, bahan({ nyawa: u(TUNE.nyawa) }, `attribute vec4 isi, ciri; varying vec2 q; varying vec4 vI, vC; void main() { q = position.xy; vI = isi; vC = ciri; vec4 mv = viewMatrix * vec4(isi.xyz, 1.); float s = max(.44, -mv.z * .0155); mv.xy += position.xy * vec2(s, s * .21); gl_Position = projectionMatrix * mv; }`, `
    uniform float nyawa; varying vec2 q; varying vec4 vI, vC;
    void main() { float x = (q.x + q.y * .07) * .5 / .97 + .5, y = q.y; vec4 c = vec4(0.);
      if (y > -.12) { if (x < 0. || x > 1.) discard; float dalam = step(.018, x) * step(x, .982) * step(.06, y) * step(y, .82), h = (x - .018) / .964, d = vI.w; vec3 w = d > .55 ? vec3(.22, .77, .39) : d > .28 ? vec3(1., .72, .12) : vec3(.93, .22, .14);
        c = vec4(.08, .07, .06, .92); if (dalam > .5) c = vec4(h < d ? w * (.82 + .36 * step(.5, y)) : h < vC.z ? vec3(1., .95, .85) : vec3(.22, .20, .18), 1.); }
      else if (vC.x > -.5) { float n = x * 6., k = floor(n); vec2 p = vec2(fract(n) - .5, (y + .56) * 1.05); p.y = -p.y; p *= 2.3; p.y += .1; float hati = p.x * p.x + pow(-p.y * 1.15 - sqrt(abs(p.x)) * .72 + .12, 2.); if (k >= nyawa || hati > 1.) discard; c = vec4(hati > .62 ? vec3(.08, .07, .06) : k < vC.x ? vec3(.93, .2, .16) : vec3(.3, .28, .26), 1.); }
      else discard;
      gl_FragColor = vec4(c.rgb * c.a, c.a) * vC.y; }`)); bar.frustumCulled = false; bar.renderOrder = 7; bar.material.depthTest = false; scene.add(bar);
  const sisa = daftar.map(() => ({ hantu: 1, tampak: 0, y: 2.2 }));

  return {
    lingkar, letup,
    react(e) {
      const { type, by, on, kuat, jurus } = e;
      if (type === 'ekstra') { lingkar(by.x, 0.05, by.z, 2.2, 0.5, 0x9fe8ff); lingkar(by.x, 0.9, by.z, 1.2, 0.35, 0x9fe8ff); } if (type === 'sergap') lingkar(by.x, 0.05, by.z, 1.3, 0.35);
      if (type === 'fly' && LARI.includes(jurus)) { lingkar(by.x, 0.05, by.z, 2.1, 0.55); lingkar(by.x, 0.05, by.z, 1.3, 0.4); }
      if (type === 'hit' && kuat !== 'ringan') { const keras = LARI.includes(jurus), naik = UPPER.includes(jurus); letup(on.x - by.dx * 0.25, naik ? 1.6 : 1.3, on.z - by.dz * 0.25, keras ? 1.5 : kuat === 'jatuh' ? 1.05 : 0.7, keras ? 0x9fe8ff : 0xffd23d); if (keras) lingkar(on.x, 0.9, on.z, 2.4, 0.45); }
      if (type === 'tangkis') letup(by.x + by.dx * 0.45, 1.4, by.z + by.dz * 0.45, e.tepat ? 1.2 : 0.55, e.tepat ? 0x8fe8ff : 0xffffff);
      if (type === 'banting') lingkar(on.x, 0.05, on.z, e.sambar ? 2.6 : 2, 0.5, 0xffe9c4);
    },
    update(dt, game, players, versus, dekat) {
      jam += dt;
      daftar.forEach((p, i) => {
        const S = (p.move === 'punch' || p.move === 'fly') && SAPU[p.jurus], t = p.moveT;
        if (S && t >= S[1] && dulu[i] !== p.actionId && p.aktif !== false) { dulu[i] = p.actionId; for (const a of S[0]) pitas.find((q) => !q.milik)?.mulai(p, a, LARI.includes(p.jurus) ? 0x8fdcff : UPPER.includes(p.jurus) ? 0xffc46b : 0xcfe9f5); }
        if (S && p.jurus === 'tornado' && t > 0.18 && t < 0.72 && Math.floor(t / 0.09) !== Math.floor((t - dt) / 0.09)) lingkar(p.x, 0.3 + 1.7 * random(), p.z, 1.15 + 0.5 * random(), 0.32);
      });
      for (const q of pitas) { if (!q.milik) continue; const p = q.milik, i = daftar.indexOf(p), S = SAPU[p.jurus], hidup = S && (p.move === 'punch' || p.move === 'fly') && p.moveT <= S[2]; if (hidup) { const R = players[i]; (q.anggota < 2 ? R.feet[q.anggota] : R.hands[q.anggota - 2]).getWorldPosition(ujung); R.head.getWorldPosition(pusat); pusat.y = max(0.5, pusat.y - 0.65); } q.update(jam, hidup ? ujung : null, pusat); }
      for (const c of [...cincin, ...kilat]) if (c.m.visible) { c.v.t.value += dt / c.umur; if (c.v.t.value >= 1) c.m.visible = false; }
      let n = 0; const you = game.players[game.me]; bar.visible = !dekat;
      game.players.forEach((p, i) => { const s = sisa[i], perlu = !p.keeper && p.nyawa > 0 && (p.luka > 0 || p.pingsan || (p.darah < 0.99 && hypot(p.x - you.x, p.z - you.z) < 9));
        s.tampak = clamp(s.tampak + (perlu ? 7 : -2.5) * dt, 0, 1); s.hantu = p.darah >= s.hantu ? p.darah : max(p.darah, s.hantu - (p.luka < 4.6 ? 0.9 * dt : 0)); if (!s.tampak || n >= M) return;
        const R = players[i]; R.head.getWorldPosition(ujung); s.y = damp(s.y, max(ujung.y + 0.42, 0.75), 12, dt); isi.setXYZW(n, ujung.x, s.y, ujung.z, p.darah); ciri.setXYZW(n++, versus ? p.nyawa : -1, s.tampak, s.hantu, p.team); });
      plat.instanceCount = n; if (n) isi.needsUpdate = ciri.needsUpdate = true; else bar.visible = false;
    },
  };
}
