// Pintu masuk. Di HP dan tablet, game berjalan di dalam bingkai yang selalu mendatar: saat perangkat dipegang tegak, bingkainya yang diputar 90 derajat.
// Di dalam bingkai, ukuran layar, sentuhan, dan dialog sudah dalam arah mendatar, jadi bagian game yang lain tidak perlu tahu. Berlaku juga di iPhone, yang tidak bisa mengunci arah layar.
const akar = document.documentElement;
if (self === top && matchMedia('(pointer: coarse)').matches) {
  const f = Object.assign(document.createElement('iframe'), { src: location.href, title: document.title, allow: 'fullscreen; autoplay; clipboard-write; web-share' }), ukur = document.createElement('i');
  akar.className = 'luar'; document.body.replaceChildren(f, ukur); if (location.search) history.replaceState(null, '', location.pathname); // tautan undangan cukup dipakai sekali
  // Takik kamera: bingkai tidak mengenal env(), jadi jaraknya diteruskan dengan arah yang sudah ikut diputar.
  const tepi = () => {
    const s = getComputedStyle(ukur), [a, k, b, l] = [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft], v = innerHeight > innerWidth ? [k, b, l, a] : [a, k, b, l];
    ['--sa', '--sk', '--sb', '--sl'].forEach((n, i) => f.contentDocument?.documentElement.style.setProperty(n, v[i]));
  };
  f.addEventListener('load', () => { tepi(); f.contentWindow.focus(); }); addEventListener('resize', tepi);
} else import('./main.js');
