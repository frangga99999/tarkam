// Menjaga laju gambar. Mutu: resolusi menyesuaikan perangkat, turun cepat saat berat dan naik pelan saat longgar; tingkat yang baru saja terbukti berat tidak langsung dicoba lagi.
export function createMutu(awal, bawah, atas) {
  let ratio = awal, rata = 1 / 60, berat = 0, ringan = 0, jera = 0, gagal = Infinity, kali = 0;
  return {
    get ratio() { return ratio; },
    ukur(dt) { // true kalau resolusi berubah
      rata += (dt - rata) * Math.min(1, dt * 4); jera = Math.max(0, jera - dt);
      berat = rata > 1 / 51 ? berat + dt : 0; ringan = rata < 1 / 57 ? ringan + dt : 0;
      if (berat > 0.7 && ratio > bawah) { gagal = ratio; jera = 60 * 2 ** kali++; ratio = Math.max(bawah, ratio * 0.84); berat = ringan = 0; rata = 1 / 60; return true; }
      const naik = Math.min(atas, ratio * 1.15);
      if (ringan > 8 && ratio < atas && (naik < gagal * 0.9 || !jera)) { ratio = naik; ringan = 0; return true; }
      return false;
    },
  };
}
// Selang antarbingkai yang dilaporkan browser bergetar beberapa milidetik walau layarnya teratur; gerak yang mengikutinya mentah-mentah terlihat tersendat.
// Selangnya dihaluskan, dan selisihnya dibayar sedikit demi sedikit supaya waktu laga tidak melenceng dari jam.
export function createLaju() {
  let halus = 1 / 60, utang = 0;
  return (dt) => { if (dt > halus * 2.5 || dt < halus * 0.3) { halus += (dt - halus) * 0.5; } else halus += (dt - halus) * 0.12; const hasil = Math.max(0.001, Math.min(1 / 20, halus + utang * 0.12)); utang += dt - hasil; return hasil; };
}
