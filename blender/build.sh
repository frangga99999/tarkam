#!/bin/sh
# Bangun ulang semua aset. "quick" memakai bagian tubuh yang tersimpan di blender/.cache.
# Paling banyak tiga Blender sekaligus: empat membuat Mac 16 GB melambat.
cd "$(dirname "$0")/.." || exit 1
P="blender -b --python blender/player.py --"
if [ "$1" != quick ]; then
  rm -f blender/.cache/mesh.blend blender/.cache/bake*.npz
  $P --part jersey,kerah & $P --part head,hair0,hair1,hair2,hair3,hair4 & $P --part arms,legs,shorts,socks,boots & wait
fi
$P
[ "$1" = quick ] || { blender -b --python blender/kampung.py; blender -b --python blender/penonton.py; }
for f in player kampung; do [ -f public/models/$f.glb ] && python3 blender/kemas.py public/models/$f.glb public/models/$f.bin && rm public/models/$f.glb; done # game hanya membaca .bin
