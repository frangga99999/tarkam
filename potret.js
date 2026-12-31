// Potret pemain untuk papan taktik: kepala dan bahu difoto sekali dengan penggambar laga, satu orang per giliran supaya menu tetap lancar.
import * as THREE from 'three';
const L = 200, T = 220;
export function createPotret(renderer, laga, lensa, squad) {
  const jadi = new Map(), antre = []; let studio = null, kerja = false;
  function potret(num, team) {
    studio ??= (() => { const s = new THREE.Scene(), utama = new THREE.DirectionalLight(0xfff0d8, 3.4), tepi = new THREE.DirectionalLight(0x9fc4ff, 1.8); utama.position.set(1.4, 2.6, 3); tepi.position.set(-2.4, 2.4, -2); s.add(utama, tepi, new THREE.HemisphereLight(0xdfe9ff, 0x8a6a4c, 2.2)); s.background = new THREE.Color(0x5d5045); s.environment = laga.environment; s.environmentIntensity = 0.5; return { s, kam: new THREE.PerspectiveCamera(20, L / T, 0.1, 20) }; })();
    const { s, kam } = studio, m = squad.model(num, s, false, team), kepala = new THREE.Vector3(), r = Math.min(renderer.getPixelRatio(), 1.5), lama = renderer.getSize(new THREE.Vector2()), bayangan = renderer.shadowMap.autoUpdate;
    s.updateMatrixWorld(true); m.o.head.getWorldPosition(kepala); kam.position.set(kepala.x + 0.12, kepala.y + 0.13, kepala.z + 1.5); kam.lookAt(kepala.x, kepala.y + 0.07, kepala.z);
    renderer.shadowMap.autoUpdate = false; renderer.setViewport(0, 0, L, T); renderer.setScissor(0, 0, L, T); renderer.setScissorTest(true); renderer.render(s, kam);
    const c = Object.assign(document.createElement('canvas'), { width: L * r, height: T * r }), k = renderer.domElement; c.getContext('2d').drawImage(k, 0, k.height - T * renderer.getPixelRatio(), L * renderer.getPixelRatio(), T * renderer.getPixelRatio(), 0, 0, c.width, c.height); // dibaca di tugas yang sama, sebelum kanvasnya dikosongkan browser
    renderer.setScissorTest(false); renderer.setViewport(0, 0, lama.x, lama.y); renderer.shadowMap.autoUpdate = bayangan; renderer.render(laga, lensa); m.lepas(); return c.toDataURL('image/jpeg', 0.86);
  }
  function lanjut() { const a = antre.shift(); if (!a) { kerja = false; return; } const k = a.team * 100 + a.num; if (!jadi.has(k)) try { jadi.set(k, potret(a.num, a.team)); } catch (e) { console.error('potret', e); jadi.set(k, ''); } a.pakai(jadi.get(k)); setTimeout(lanjut, 0); }
  // Mengembalikan gambarnya kalau sudah ada; kalau belum, memotret lalu memanggil pakai(gambar).
  return (num, pakai, team = 0) => { if (jadi.has(team * 100 + num)) return jadi.get(team * 100 + num); antre.push({ num, pakai, team }); if (!kerja) { kerja = true; setTimeout(lanjut, 30); } return ''; };
}
