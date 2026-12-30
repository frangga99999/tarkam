// Kebalikan dari aduk() di blender/kemas.py: menyusun kembali isi .glb yang dipilah per bita supaya terkompres lebih kecil. buffer: ArrayBuffer .glb, diubah di tempat.
export function bongkar(buffer) {
  const lihat = new DataView(buffer), teks = lihat.getUint32(12, true), daftar = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, teks))).extras?.kocok || [], awal = 28 + teks;
  for (const [o, n, komp, b] of daftar) {
    const isi = new Uint8Array(buffer, awal + o, n * komp * b), s = isi.slice(), hasil = new { 1: Uint8Array, 2: Uint16Array, 4: Uint32Array }[b](n * komp), total = n * komp;
    for (let c = 0; c < komp; c++) {
      let v = 0;
      for (let i = 0, k = c * n; i < n; i++, k++) { v += b === 1 ? s[k] : b === 2 ? s[k] | s[k + total] << 8 : s[k] | s[k + total] << 8 | s[k + 2 * total] << 16 | s[k + 3 * total] << 24; if (b === 4) v |= 0; hasil[i * komp + c] = v; }
    }
    isi.set(new Uint8Array(hasil.buffer));
  }
  return buffer;
}
