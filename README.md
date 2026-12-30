# The Liga Bakuhantam

Game sepak bola antarkampung 11 lawan 11 di browser: jurus pamungkas, karier legenda, dan mode versus lewat ID pemain. Dibuat dengan Three.js dan Vite; model dan geraknya dari Blender.

```bash
npm install
npm run dev    # main di http://localhost:5173
npm test       # aturan, gerak, dan versus
npm run build
```

Main dengan papan ketik, mouse atau trackpad, atau layar sentuh. HP dan tablet otomatis memakai mode ringan.

Setiap push ke `main` diuji lalu dipasang ke GitHub Pages.

Mode versus menghubungkan dua browser langsung (WebRTC) lewat server perantara umum PeerJS, jadi alamat IP kedua pemain terlihat satu sama lain.
