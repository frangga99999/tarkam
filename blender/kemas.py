# Mengecilkan unduhan: model .glb -> .bin (gzip, dibuka browser dengan DecompressionStream).
# Angka pecahan dibulatkan ke 1/2^bit yang jauh di bawah satu piksel, supaya terkompres jauh lebih kecil. Pakai: python3 kemas.py masuk.glb keluar.bin
import sys, json, struct, gzip, array, zlib
BIT = {'POSITION': 15, 'NORMAL': 10, 'TEXCOORD_0': 14, 'TEXCOORD_1': 14, 'WEIGHTS_0': 10, '_ZONA': 14, 'anim': 14}  # posisi 0,03 mm; UV 1/8 titik tekstur 2048
SUM = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}

# Tanpa kehilangan apa pun: tiap aliran data diganti selisih terhadap elemen sebelumnya, dipilah per komponen lalu per bita. Dikembalikan oleh bongkar.js. Letaknya dicatat di extras.kocok.
UKUR = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}
def kocok(isi, n, komp, b):
    u = array.array({1: 'B', 2: 'H', 4: 'I'}[b], bytes(isi)); m = (1 << 8 * b) - 1; rata = array.array(u.typecode)
    for c in range(komp):
        k = u[c::komp]; rata.append(k[0]); rata.extend((y - x) & m for x, y in zip(k, k[1:]))
    s = rata.tobytes(); return b''.join(s[i::b] for i in range(b))
def aduk(j, isi):
    milik = {}; daftar = []
    for a in j['accessors']:
        if 'bufferView' in a: milik.setdefault(a['bufferView'], []).append(a)
    for i, v in enumerate(j['bufferViews']):
        if len(milik.get(i, [])) != 1: continue
        a = milik[i][0]; b = UKUR[a['componentType']]; langkah = v.get('byteStride') or b * SUM[a['type']]; o = v.get('byteOffset', 0); n = v['byteLength'] // langkah
        if langkah % b or a.get('byteOffset') or n < 8: continue
        asli = bytes(isi[o:o + n * langkah]); baru = kocok(asli, n, langkah // b, b)
        if len(zlib.compress(baru, 9)) < len(zlib.compress(asli, 9)): isi[o:o + n * langkah] = baru; daftar.append([o, n, langkah // b, b])
    j['extras'] = {**j.get('extras', {}), 'kocok': daftar}

def kemas(masuk, keluar):
    d = open(masuk, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); isi = bytearray(d[28 + n:]); pakai = {}
    for m in j['meshes']:
        for p in m['primitives']:
            for t in [p['attributes'], *p.get('targets', [])]:
                for k, a in t.items(): pakai[a] = k
    for an in j.get('animations', []):
        for s in an['samplers']: pakai[s['output']] = 'anim'
    for i, k in pakai.items():
        a = j['accessors'][i]; v = j['bufferViews'][a.get('bufferView', 0)]
        if 'bufferView' not in a or a['componentType'] != 5126 or k not in BIT or v.get('byteStride', 4 * SUM[a['type']]) != 4 * SUM[a['type']]: continue
        o = v.get('byteOffset', 0) + a.get('byteOffset', 0); e = o + 4 * a['count'] * SUM[a['type']]; s = 1 << BIT[k]
        isi[o:e] = array.array('f', [round(x * s) / s for x in array.array('f', bytes(isi[o:e]))]).tobytes()
    aduk(j, isi); teks = json.dumps(j, separators=(',', ':')).encode(); teks += b' ' * (-len(teks) % 4)
    glb = struct.pack('<4sII', b'glTF', 2, 28 + len(teks) + len(isi)) + struct.pack('<I4s', len(teks), b'JSON') + teks + struct.pack('<I4s', len(isi), b'BIN\0') + isi
    open(keluar, 'wb').write(gzip.compress(glb, 9, mtime=0)); print(keluar, len(d), '->', len(gzip.compress(glb, 9)))

if __name__ == '__main__': kemas(*sys.argv[1:3])
