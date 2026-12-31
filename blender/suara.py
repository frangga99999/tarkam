"""Membuat semua suara pertandingan dari nol (tanpa rekaman): public/suara/suara.mp3 dan daftar letaknya, suara.json.
Pakai: <python bawaan Blender, punya numpy> blender/suara.py    lalu butuh ffmpeg."""
import json, math, os, subprocess, sys, wave
from concurrent.futures import ProcessPoolExecutor
import numpy as np
SR = 44100; T = 2 * np.pi; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'suara')
n = lambda s: int(s * SR)
t_ = lambda s: np.arange(n(s)) / SR
def env(x, a, d):  # naik a detik, lalu meluruh
    t = np.arange(len(x)) / SR; return x * np.minimum(1, t / max(a, 1e-4)) * np.exp(-np.maximum(0, t - a) / d)
def saring(x, lo, hi, curam=2.):  # lolos pita halus di ranah frekuensi
    f = np.fft.rfftfreq(len(x), 1 / SR) + 1e-6; X = np.fft.rfft(x, axis=0); H = 1 / np.sqrt(1 + (lo / f) ** (2 * curam)) / np.sqrt(1 + (f / hi) ** (2 * curam)); return np.fft.irfft(X * (H if x.ndim == 1 else H[:, None]), len(x), axis=0)
def norm(x, puncak=.9): return x / (np.abs(x).max() + 1e-9) * puncak
def gema(x, r, lama=1.1, basah=.35, terang=3800):  # pantulan lapangan terbuka: ekor derau yang meluruh, kiri dan kanan berbeda
    x = x if x.ndim == 2 else np.stack([x, x], 1); L = n(lama); ir = r.standard_normal((L, 2)) * np.exp(-np.arange(L) / SR / (lama / 5))[:, None]; ir = saring(ir, 180, terang); ir /= np.sqrt((ir ** 2).sum(0)); m = len(x) + L; k = 1 << math.ceil(math.log2(m))
    return np.pad(x, ((0, L), (0, 0))) * (1 - basah) + basah * np.fft.irfft(np.fft.rfft(x, k, axis=0) * np.fft.rfft(ir, k, axis=0), k, axis=0)[:m]

VOKAL = dict(a=((760, 90, 1), (1250, 110, .55), (2600, 170, .25), (3500, 250, .12)), o=((480, 80, 1), (880, 90, .5), (2500, 170, .12), (3400, 250, .07)), u=((330, 70, 1), (740, 90, .3), (2300, 170, .06), (3300, 250, .04)), e=((520, 80, 1), (1850, 120, .45), (2550, 170, .3), (3500, 250, .12)), i=((300, 60, 1), (2200, 130, .35), (3000, 180, .3), (3700, 250, .12)))
def suara(f0, vokal, r, keras=.5, serak=.12):
    """Satu orang: nada f0 (larik Hz), vokal = [(waktu 0..1, huruf)], keras 0..1 menambah nada tinggi."""
    L = len(f0); goyang = np.interp(np.arange(L), np.arange(0, L + 900, 900), 1 + .012 * r.standard_normal(L // 900 + 2)[:len(np.arange(0, L + 900, 900))]) if L > 900 else 1
    f = f0 * goyang; ph = np.cumsum(f) / SR + r.random(); u = np.linspace(0, 1, L); w = [v[0] for v in vokal]; geser = r.uniform(.92, 1.14); y = np.zeros(L); tengah = f.mean()
    F = [[np.interp(u, w, [VOKAL[v[1]][k][j] for v in vokal]) for j in range(3)] for k in range(4)]
    for h in range(1, min(28, int(5200 / tengah)) + 1):
        g = sum(a / (1 + ((h * f - c * geser) / (b * (1.4 + keras))) ** 2) for c, b, a in F); y += np.sin(T * h * ph) * g * h ** (-1.1 + .75 * keras)
    d = r.standard_normal(L); return np.tanh((y + serak * np.abs(y).mean() * 3 * saring(d, 700, 4200)) * (1 + 1.5 * keras))
def panci(y, pan): a = (pan + 1) * math.pi / 4; return np.stack([y * math.cos(a), y * math.sin(a)], 1)
def orang(r): p = r.random() < .72; return (r.uniform(105, 190) if p else r.uniform(205, 330)), (1 if p else .8)
def tambah(X, y, i, putar=False):  # putar: melingkar supaya bisa diulang tanpa sambungan
    if putar: np.add.at(X, (np.arange(len(y)) + i) % len(X), y)
    else: j = min(len(X), i + len(y)); X[i:j] += y[:j - i]

def gumam(r):  # ratusan orang mengobrol; melingkar
    L = 14.; X = np.zeros((n(L), 2))
    for _ in range(74):
        f, k = orang(r); pan = r.uniform(-1, 1); jauh = r.uniform(.25, 1); t = r.uniform(0, L); akhir = t + L * r.uniform(.45, .9)
        while t < akhir:
            d = r.uniform(.09, .27); v = r.choice(list('aaoeuia'), 2); q = f * r.uniform(.86, 1.25); y = suara(np.linspace(q, q * r.uniform(.86, 1.08), n(d)), [(0, v[0]), (1, v[1])], r, .3); y *= np.sin(np.linspace(0, np.pi, len(y))) ** .7
            tambah(X, panci(y * jauh * k, pan), n(t % L), True); t += d + (r.uniform(.25, 1.2) if r.random() < .16 else r.uniform(0, .05))
    k = 1 << 0; ir = r.standard_normal((n(L), 2)) * np.exp(-t_(L) / .22)[:, None]; ir = saring(ir, 200, 3400); ir /= np.sqrt((ir ** 2).sum(0)); X = .45 * X + .6 * np.fft.irfft(np.fft.rfft(X, axis=0) * np.fft.rfft(ir, axis=0), len(X), axis=0)
    d = saring(r.standard_normal(X.shape), 260, 1500, 1.2); return norm(X + d * X.std() / d.std() * .45, .7), L
def koor(r, banyak, lama, nada, vokal, keras, sebar, lepas):  # teriakan bersama: tiap orang mulai dan berhenti sendiri-sendiri
    X = np.zeros((n(lama + sebar + 1), 2))
    for _ in range(banyak):
        f, k = orang(r); f = max(150, f) * r.uniform(1.15, 1.75); d = lama * r.uniform(.55, 1.05); L = n(d); u = np.linspace(0, 1, L); q = f * np.interp(u, [a for a, _ in nada], [b for _, b in nada]) * (1 + .013 * np.sin(T * r.uniform(4, 6.5) * u * d + r.random() * 6))
        y = suara(q, vokal, r, keras * r.uniform(.6, 1.2), .2) * np.minimum(1, u * d / r.uniform(.05, .2)) * np.minimum(1, (1 - u) / lepas); tambah(X, panci(y * k * r.uniform(.3, 1), r.uniform(-1, 1)), n(min(abs(r.normal(0, sebar / 2)), sebar)))
    return X
def tepuk(r, lama, banyak):
    X = np.zeros((n(lama + .3), 2)); jenis = [norm(env(saring(r.standard_normal(n(.05)), r.uniform(600, 1100), r.uniform(1900, 3600)), .0006, r.uniform(.004, .010))) for _ in range(24)]
    for _ in range(banyak):
        t = r.uniform(0, 1) ** 1.2 * lama; tambah(X, panci(jenis[r.integers(24)] * r.uniform(.15, 1) * min(1, t / .25 + .2) * min(1, (lama - t) / (lama * .5)), r.uniform(-1, 1)), n(t))
    return X
def sorak_gol(r):
    X = koor(r, 95, 4.2, [(0, .82), (.12, 1.12), (.6, 1.05), (1, .78)], [(0, 'o'), (.75, 'o'), (1, 'a')], .85, .7, .45); d = saring(r.standard_normal(X.shape), 500, 2600, 1.3); e = np.interp(np.arange(len(X)) / SR, [0, .35, 2.5, 5.9], [0, 1, .7, 0])[:, None]; X = X / X.std() + .55 * d / d.std() * e
    q = tepuk(r, 5.4, 2600); m = min(len(X), len(q)); X[:m] += q[:m] / q.std() * .28; return norm(gema(X, r, 1.4, .4), .95)
def sorak(r): X = koor(r, 46, 1.7, [(0, .9), (.25, 1.12), (1, .82)], [(0, 'e'), (.3, 'a'), (1, 'a')], .7, .4, .5); q = tepuk(r, 2.4, 900); X = X / X.std(); m = min(len(X), len(q)); X[:m] += q[:m] / q.std() * .4; return norm(gema(X, r, 1.1, .38), .85)
def keluh(r): return norm(gema(koor(r, 52, 1.5, [(0, 1), (.2, 1.04), (1, .62)], [(0, 'a'), (.35, 'o'), (1, 'u')], .35, .28, .55), r, 1.1, .4), .8)
def kaget(r): return norm(gema(koor(r, 48, .85, [(0, .85), (.5, 1.1), (1, 1.02)], [(0, 'u'), (.4, 'o'), (1, 'o')], .45, .2, .45), r, 1., .4), .8)
def tepukan(r): return norm(gema(tepuk(r, 3.2, 1700), r, .8, .3), .8)

def gendang(r, f, lama, kulit): t = t_(lama); return np.sin(T * np.cumsum(f * (1 + .7 * np.exp(-t / .018))) / SR) * np.exp(-t / (lama / 4)) + kulit * env(saring(r.standard_normal(len(t)), 700, 3200), .0005, .012)
def yel(r):  # nyanyian tribun: kendang, bedug, dan koor "o"; empat birama, melingkar
    bpm = 108; b = 60 / bpm; L = 16 * b; X = np.zeros((n(L), 2))
    for i in range(16):
        tambah(X, panci(gendang(r, 62, .5, .25) * (1. if i % 4 == 0 else .55 if i % 4 == 2 else 0), 0), n(i * b), True)
        for s, g in ((0, .5), (.5, .32), (.75, .45 if i % 2 else .2)): tambah(X, panci(gendang(r, r.uniform(182, 192) if s != .5 else 262, .2, .7) * g, .35), n((i + s) * b), True)
        if i % 4 == 3: tambah(X, panci(gendang(r, 262, .16, .8) * .5, .35), n((i + .25) * b), True)
    lagu = [(0, 1, 0), (1, 1, 4), (2, 1.8, 7), (4, .5, 7), (4.5, .5, 5), (5, 1, 4), (6, 1.8, 2), (8, 1, 0), (9, 1, 4), (10, 1.8, 7), (12, .5, 9), (12.5, .5, 7), (13, 1, 4), (14, 1.8, 0)]
    for _ in range(30):
        dasar = r.choice([146.8, 146.8, 293.7]) * r.uniform(.985, 1.015); pan = r.uniform(-.9, .9); telat = r.normal(.02, .028); g = r.uniform(.3, 1)
        for m, d, s in lagu: y = suara(np.full(n(d * b * .94), dasar * 2 ** (s / 12)) * np.interp(np.linspace(0, 1, n(d * b * .94)), [0, .1, 1], [.95, 1, .99]), [(0, 'o'), (1, 'o' if s < 6 else 'e')], r, .6, .15); u = np.linspace(0, 1, len(y)); tambah(X, panci(y * np.minimum(1, u / .08) * np.minimum(1, (1 - u) / .15) * g * .07, pan), n(m * b + telat) % len(X), True)
    ir = r.standard_normal((len(X), 2)) * np.exp(-t_(L)[:len(X)] / .2)[:, None]; ir = saring(ir, 160, 3000); ir /= np.sqrt((ir ** 2).sum(0)); return norm(.6 * X + .5 * np.fft.irfft(np.fft.rfft(X, axis=0) * np.fft.rfft(ir, axis=0), len(X), axis=0), .8), L
def terompet(r):
    X = np.zeros((n(1.5), 2))
    for a, d in ((0, .2), (.28, .2), (.56, .75)):
        t = t_(d); f = 233 * (1 + .02 * np.exp(-t / .03)); ph = np.cumsum(f) / SR; y = sum(np.sin(T * h * ph) * h ** -.75 for h in range(1, 16)); tambah(X, panci(np.tanh(y * .5) * np.minimum(1, t / .02) * np.minimum(1, (d - t) / .04), -.4), n(a))
    return norm(gema(X, r, .9, .3), .6)

def peluit(r, d):
    t = t_(d); bola = .5 + .5 * np.sin(T * np.cumsum(34 + 3 * np.sin(T * 2.1 * t)) / SR); f = 2850 + 170 * bola + 60 * np.exp(-t / .03); ph = np.cumsum(f) / SR; y = (np.sin(T * ph) + .22 * np.sin(2 * T * ph) + .5 * np.sin(T * ph * 1.075)) * (.55 + .45 * bola) + .16 * saring(r.standard_normal(len(t)), 2200, 5200); return norm(gema(y * np.minimum(1, t / .012) * np.minimum(1, (d - t) / .03), r, .8, .22), .8)
def tendang(r, f, lama, kulit, udara): t = t_(lama); y = np.sin(T * np.cumsum(f * (.42 + .58 * np.exp(-t / .022))) / SR) * np.exp(-t / (lama / 5)); y += .5 * np.sin(T * f * 2.35 * t) * np.exp(-t / .024) + .55 * np.sin(T * f * 4.1 * t) * np.exp(-t / .017); return norm(y + kulit * norm(env(saring(r.standard_normal(len(t)), 900, 3400), .0004, .009)) + udara * norm(env(saring(r.standard_normal(len(t)), 250, 1200), .004, .05)), .9)
def pukul(r, berat): t = t_(.32); return norm(np.sin(T * np.cumsum(50 + 75 * np.exp(-t / .02)) / SR) * np.exp(-t / (.045 + .035 * berat)) + .6 * np.sin(T * 330 * t) * np.exp(-t / .022) + (.85 - .2 * berat) * norm(env(saring(r.standard_normal(len(t)), 500, 2300), .0006, .014)) + .4 * norm(env(saring(r.standard_normal(len(t)), 120, 600), .002, .04)), .92)
def jatuh(r): t = t_(.6); y = np.sin(T * np.cumsum(38 + 42 * np.exp(-t / .03)) / SR) * np.exp(-t / .085); y += .5 * np.sin(T * 265 * t) * np.exp(-t / .03); y += .6 * np.roll(y, n(.09)) * (t > .09) + .4 * norm(env(saring(r.standard_normal(len(t)), 300, 2600), .01, .11)); return norm(y, .92)
def gesek(r): t = t_(.62); d = saring(r.standard_normal(len(t)), 450, 2600, 1.6); kasar = np.interp(t, np.linspace(0, .62, 60), r.uniform(.35, 1, 60)); return norm(d * kasar * np.minimum(1, t / .03) * np.exp(-t / .24), .7)
def jaring(r): t = t_(.8); d = saring(r.standard_normal(len(t)), 900, 3600, 1.6); return norm(d * (np.exp(-t / .07) + .35 * np.exp(-((t - .2) / .07) ** 2) + .16 * np.exp(-((t - .4) / .09) ** 2)) + .35 * env(saring(r.standard_normal(len(t)), 90, 400), .004, .05), .7)
def bambu(r): t = t_(.5); return norm(gema(sum(a * np.sin(T * f * t) * np.exp(-t / d) for f, a, d in ((438, 1, .055), (1015, .6, .035), (1730, .35, .02), (2620, .2, .012))) + .3 * env(saring(r.standard_normal(len(t)), 1000, 4000), .0004, .004), r, .5, .18), .9)
def sarung(r): t = t_(.25); return norm(env(saring(r.standard_normal(len(t)), 350, 2300), .0007, .018) + .5 * np.sin(T * 120 * t) * np.exp(-t / .03), .85)
def tapak(r): t = t_(.13); return norm(env(saring(r.standard_normal(len(t)), 200, r.uniform(1300, 2300)), .003, .018) + .5 * np.sin(T * r.uniform(68, 88) * t) * np.exp(-t / .02) + .22 * env(saring(r.standard_normal(len(t)), 2500, 6500), .012, .025), .6)
def aduh(r, f, v): d = r.uniform(.2, .34); return norm(gema(suara(np.linspace(f, f * .68, n(d)), v, r, .7, .35) * np.sin(np.linspace(.25, np.pi, n(d))) ** .8, r, .4, .12), .7)

def ledak(r): t = t_(3.); d = r.standard_normal((len(t), 2)); y = saring(d, 28, 210, 1.3); y = y / y.std() * np.exp(-t / .55)[:, None] + .4 * norm(saring(d, 200, 2600)) * 4 * np.exp(-t / .1)[:, None]; y += (2.2 * np.sin(T * np.cumsum(30 + 60 * np.exp(-t / .07)) / SR) * np.exp(-t / .4))[:, None]; krek = (r.random(len(t)) > .9996) * np.exp(-t / 1.) * 26; y += saring(krek * r.standard_normal(len(t)), 500, 3500)[:, None]; return norm(np.tanh(y * .8), .97)
def angin(r):  # melingkar
    L = 5.; F = np.fft.rfftfreq(n(L), 1 / SR); X = np.zeros((n(L), 2)); t = t_(L)
    for c in range(2):
        for f, k in ((300, 1), (560, 2), (980, 3), (1700, 2)): X[:, c] += np.fft.irfft(np.fft.rfft(r.standard_normal(n(L))) * np.exp(-((F - f) / (f * .13)) ** 2), n(L)) * (.6 + .4 * np.sin(T * k * t / L * 2 + r.random() * 6 + c)) * (500 / f) ** .4
    return norm(X, .75), L
def api(r): t = t_(1.7); d = r.standard_normal((len(t), 2)); y = saring(d, 90, 900, 1.2); y = y / y.std() * (np.minimum(1, t / .12) * np.exp(-np.maximum(0, t - .3) / .5) * (.75 + .25 * np.sin(T * 17 * t) * np.sin(T * 5 * t)))[:, None]; krek = (r.random(len(t)) > .9985) * r.standard_normal(len(t)) * 9 * np.exp(-t / .9); return norm(y + saring(krek, 1200, 6000)[:, None], .85)
def laser(r): t = t_(1.3); f = 2400 * np.exp(-t / .16) + 130; ph = np.cumsum(f * (1 + .02 * np.sin(T * 47 * t))) / SR; y = sum(np.sin(T * ph * k + k) / k for k in (1, 2, 3, 5)) * np.exp(-t / .3) + .3 * saring(r.standard_normal(len(t)), 2000, 8000) * np.exp(-t / .07); return norm(gema(np.tanh(y), r, .9, .3), .8)
def tenaga(r): t = t_(1.35); u = t / 1.35; f = 70 * 2 ** (u * 2.6); ph = np.cumsum(f) / SR; y = sum(np.sin(T * ph * k * (1 + .003 * k)) / k for k in range(1, 9)) * u ** 1.4 * (.7 + .3 * np.sin(T * np.cumsum(6 + 22 * u) / SR)) + .5 * saring(r.standard_normal(len(t)), 500, 5000) * u ** 3; return norm(gema(y * np.minimum(1, (1.35 - t) / .02), r, .6, .25), .7)
def desir(r): t = t_(.45); d = r.standard_normal(len(t)); u = t / .45; return norm(saring(d, 350, 1500) * np.sin(np.pi * u) ** 2 + .6 * saring(d, 1500, 4000) * np.sin(np.pi * np.minimum(1, u * 1.4)) ** 4, .6)
def klik(r, f): t = t_(.09); return norm(np.sin(T * f * t) * np.exp(-t / .012) + .4 * np.sin(T * f * 2.7 * t) * np.exp(-t / .005), .5)
def pilih(r): t = t_(.32); return norm(np.sin(T * 520 * t) * np.exp(-t / .05) + np.sin(T * 780 * t) * np.exp(-np.maximum(0, t - .07) / .07) * (t > .07) + .5 * gendang(r, 150, .32, .4)[:len(t)], .6)
def sepak(r, f): t = t_(.42); return norm(gema(np.sin(T * np.cumsum(f * (1 + 1.4 * np.exp(-t / .016))) / SR) * np.exp(-t / .07) + .5 * env(saring(r.standard_normal(len(t)), 180, 1500), .001, .03) + .3 * env(saring(r.standard_normal(len(t)), 1500, 4200), .0006, .007), r, .3, .1), .92)  # tulang kering mengenai badan
def tampar(r): t = t_(.3); return norm(gema(env(saring(r.standard_normal(len(t)), 900, 4600), .0005, .014) + .35 * env(saring(r.standard_normal(len(t)), 250, 900), .001, .03), r, .3, .14), .85)
def jitu(r): t = t_(.9); return norm(sum(a * np.sin(T * f * t) * np.exp(-t / d) for f, a, d in ((660, 1, .22), (990, .8, .2), (1320, .6, .26), (1985, .3, .12))) * np.minimum(1, t / .003) + .7 * gendang(r, 92, .9, .5)[:len(t)], .8)
def luput(r): t = t_(.4); return norm(np.sin(T * np.cumsum(210 * np.exp(-t / .3)) / SR) * np.exp(-t / .1) + .4 * env(saring(r.standard_normal(len(t)), 200, 900), .002, .04), .6)
def pelangi(r): t = t_(.8); u = t / .8; d = r.standard_normal(len(t)); y = sum(saring(d, 300 * 1.5 ** i, 700 * 1.5 ** i) * np.exp(-((u - .18 - .13 * i) / .12) ** 2) for i in range(4)); return norm(y + .9 * np.pad(tendang(r, 170, .12, .16, .06), (n(.06), len(t)))[:len(t)], .65)  # sentilan tumit, lalu desir yang naik melewati kepala
def toa(r): t = t_(.22); return norm(saring(r.standard_normal(len(t)), 900, 3000) * (np.exp(-t / .012) + .5 * np.exp(-((t - .1) / .02) ** 2)) + .12 * np.sin(T * 1180 * t) * np.exp(-((t - .12) / .05) ** 2), .5)

def listrik(r):  # letupan busur api: dengung 100 Hz yang pecah-pecah, ditambah letikan tajam
    t = t_(1.5); gerbang = np.interp(t, np.linspace(0, 1.5, 60), r.random(60) ** 2); y = np.tanh(6 * np.sin(T * 100 * t + 3 * np.sin(T * 50 * t))) * gerbang * .6 + saring(r.standard_normal(len(t)), 1800, 8000) * gerbang ** 1.5 * .5
    for at in r.uniform(0, 1.2, 16): tambah_ = env(saring(r.standard_normal(n(.09)), 1500, 9000), .0004, .012); i = n(at); y[i:i + len(tambah_)] += tambah_[:len(y) - i] * r.uniform(.4, 1)
    return norm(gema(y * np.exp(-t / .7) * np.minimum(1, t / .002), r, .4, .16), .85)
def beradu(r):  # adu tenaga: gemuruh rendah yang nadanya merayap naik, berdenyut makin cepat selama 2,5 detik
    t = t_(2.7); u = t / 2.7; ph = np.cumsum(46 * 2 ** (u * 1.4)) / SR; denyut = .6 + .4 * np.sin(T * np.cumsum(3 + 11 * u) / SR); d = r.standard_normal((len(t), 2)); y = saring(d, 60, 420) * .5 + saring(d, 900, 3800) * (.12 + .3 * u[:, None])
    return norm(np.tanh(y * 1.3 + (np.sin(T * ph) + .6 * np.sin(T * ph * 1.503) + .3 * np.sin(T * ph * 2.01))[:, None] * .7) * (denyut * np.minimum(1, t / .05) * np.minimum(1, (2.7 - t) / .08))[:, None], .85)

def petok(r):  # "petok-petok": suku kata pendek yang pecah
    X = np.zeros(n(.75)); at = 0
    for d, f in ((.07, 520), (.07, 560), (.24, 760)): t = t_(d); q = f * (1 + .35 * np.sin(np.pi * t / d)); y = suara(q, [(0, 'o'), (.4, 'e'), (1, 'o')], r, .9, .5) * np.sin(np.pi * np.minimum(1, t / d)) ** .6; tambah(X, y, n(at)); at += d + .06
    return norm(gema(X, r, .3, .1), .7)
def kokok(r):  # kukuruyuk
    X = np.zeros(n(2.1)); at = 0
    for d, a, b, v in ((.13, 480, 620, 'uu'), (.12, 640, 700, 'uu'), (.22, 700, 900, 'uu'), (1.05, 960, 560, 'uu')): u = np.linspace(0, 1, n(d)); q = a + (b - a) * u ** 1.4 + 26 * np.sin(T * 13 * u * d) * u; y = suara(q, [(0, 'u'), (.35, 'o'), (1, 'u')], r, .9, .35) * np.minimum(1, u * d / .015) * np.minimum(1, (1 - u) * d / .08); tambah(X, y, n(at)); at += d + .035
    return norm(gema(X, r, .8, .2), .7)
def embik(r):  # mengembik: nada bergetar 9 kali per detik
    d = .95; u = np.linspace(0, 1, n(d)); g = np.sin(T * 9.5 * u * d); q = (330 - 70 * u) * (1 + .055 * g); return norm(gema(suara(q, [(0, 'e'), (.3, 'e'), (1, 'a')], r, .95, .4) * (.62 + .38 * g) * np.minimum(1, u * d / .04) * np.minimum(1, (1 - u) * d / .18), r, .5, .14), .75)
def dangdut(r):  # kendang koplo, tamborin, bas, gitar bertalu, dan suling; delapan birama tangga nada minor, melingkar. Lagunya karangan sendiri
    b = .55; L = 32 * b; X = np.zeros((n(L), 2)); A4 = 440.; nada = lambda s, o=0: A4 * 2 ** ((s + 12 * o) / 12)
    akor = [0, 0, -4, -4, -2, -2, 0, 0]; dug = lambda f, l, g, kul=.25: gendang(r, f, l, kul) * g
    tarik = lambda g: (lambda t: np.sin(T * np.cumsum(170 + 190 * np.sin(np.pi * np.minimum(1, t / .2)) ** 2) / SR) * np.exp(-t / .11) * g)(t_(.34))      # "dang-duut": telapak menekan kulit kendang
    for i in range(32):
        k = akor[i // 4]; at = i * b; tambah(X, panci(dug(66, .4, .95 if i % 2 == 0 else .45), 0), n(at), True); tambah(X, panci(tarik(.8), .2), n(at + b * .5), True)
        for s, g in ((0, .35), (.25, .3), (.75, .5)): tambah(X, panci(dug(r.uniform(300, 330), .12, g, .9), .3), n(at + s * b), True)
        for s in range(4): tambah(X, panci(env(saring(r.standard_normal(n(.06)), 5000, 11000), .001, .012) * (.34 if s % 2 else .18), -.35), n(at + s * b / 4), True)
        for s, q in ((0, 0), (.75, 7 if i % 2 else 0)): t = t_(b * .6); f = nada(k + q, -3); tambah(X, panci((np.sin(T * f * t) + .45 * np.sin(2 * T * f * t)) * np.exp(-t / .2) * .75, 0), n(at + s * b), True)
        t = t_(.16); tambah(X, panci(sum(sum(np.sin(T * nada(k + q, -1) * h * t) / h for h in range(1, 7)) for q in (0, 3 if k in (0,) else 4, 7)) * np.exp(-t / .045) * .13, -.5), n(at + b * .5), True)
    lagu = [(0, 1, 7), (1, .5, 8), (1.5, .5, 7), (2, 1, 5), (3, .5, 3), (3.5, .5, 5), (4, 3, 7), (8, 1, 8), (9, .5, 7), (9.5, .5, 5), (10, 1, 3), (11, .5, 5), (11.5, .5, 3), (12, 3, 0), (16, 1, 5), (17, .5, 7), (17.5, .5, 8), (18, 1, 10), (19, .5, 8), (19.5, .5, 7), (20, 3, 5), (24, .5, 7), (24.5, .5, 5), (25, .5, 3), (25.5, .5, 2), (26, 1, 3), (27, .5, 2), (27.5, .5, -2), (28, 3.4, 0)]
    for m, d, s in lagu:
        t = t_(d * b); u = t / t[-1]; f = nada(s, 0) * (1 + .013 * np.sin(T * 5.8 * t) * np.minimum(1, t / .2)) * (1 - .05 * np.exp(-t / .03)); ph = np.cumsum(f) / SR; y = (np.sin(T * ph) + .28 * np.sin(2 * T * ph) + .1 * np.sin(3 * T * ph) + .10 * saring(r.standard_normal(len(t)), 900, 5000)) * np.minimum(1, t / .03) * np.minimum(1, (t[-1] - t) / .06); tambah(X, panci(y * .42, .1), n(m * b), True)
    return norm(np.tanh(saring(X, 60, 9000) * .9), .8), L

DAFTAR = dict(gumam=gumam, yel=yel, angin=angin, gol=sorak_gol, sorak=sorak, keluh=keluh, kaget=kaget, tepuk=tepukan, terompet=terompet,
    peluit=lambda r: peluit(r, .38), peluitPanjang=lambda r: peluit(r, .95), oper1=lambda r: tendang(r, 128, .22, .35, .1), oper2=lambda r: tendang(r, 142, .2, .3, .12), tembak1=lambda r: tendang(r, 104, .34, .75, .22), tembak2=lambda r: tendang(r, 96, .36, .85, .2),
    sentuh1=lambda r: tendang(r, 165, .12, .16, .06), sentuh2=lambda r: tendang(r, 180, .11, .12, .08), pantul=lambda r: tendang(r, 118, .2, .1, .2), pukul1=lambda r: pukul(r, 0), pukul2=lambda r: pukul(r, .5), pukul3=lambda r: pukul(r, 1), jatuh=jatuh, gesek=gesek, jaring=jaring, bambu=bambu, sarung=sarung,
    tapak1=tapak, tapak2=tapak, tapak3=tapak, aduh1=lambda r: aduh(r, 190, [(0, 'a'), (1, 'u')]), aduh2=lambda r: aduh(r, 165, [(0, 'u'), (1, 'o')]), aduh3=lambda r: aduh(r, 215, [(0, 'a'), (1, 'a')]), hiya=lambda r: aduh(r, 285, [(0, 'i'), (.45, 'a'), (1, 'a')]),
    ledak=ledak, api=api, laser=laser, tenaga=tenaga, desir=desir, klik=lambda r: klik(r, 1350), pilih=pilih, toa=toa, sepak1=lambda r: sepak(r, 62), sepak2=lambda r: sepak(r, 74), tampar=tampar, jitu=jitu, luput=luput, pelangi=pelangi, petok=petok, kokok=kokok, embik=embik, dangdut=dangdut, listrik=listrik, beradu=beradu)
TEPI = .12  # potongan melingkar ditambah sedikit di kedua ujung, supaya titik ulangnya jauh dari batas berkas mp3
def buat(a):
    i, nama = a; x = DAFTAR[nama](np.random.default_rng(1000 + i)); ulang = None
    if isinstance(x, tuple): x, L = x; ulang = len(x) / SR; x = np.concatenate([x[-n(TEPI):], x, x[:n(TEPI)]])
    x = x if x.ndim == 2 else np.stack([x, x], 1)
    if not ulang: x = x[:max(n(.05), int(np.flatnonzero(np.abs(x).max(1) > .003)[-1]) + 1)].copy(); k = min(len(x), n(.01)); x[-k:] *= np.linspace(1, 0, k)[:, None]
    assert np.isfinite(x).all() and np.abs(x).max() <= 1, nama
    m = x.mean(1); S = np.abs(np.fft.rfft(m)) ** 2; f = np.fft.rfftfreq(len(m), 1 / SR); return nama, x.astype(np.float32), ulang, (np.abs(x).max(), 20 * math.log10(np.sqrt((x ** 2).mean()) + 1e-9), (S * f).sum() / S.sum())
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); letak = {}; semua = []; at = 0
    with ProcessPoolExecutor(3) as ex:
        for nama, x, ulang, (p, rms, c) in ex.map(buat, enumerate(DAFTAR)):
            d = len(x) / SR; letak[nama] = [round(at / SR + (TEPI if ulang else 0), 4), round(ulang or d, 4)] + ([1] if ulang else []); print(f'{nama:14s} {d:5.2f} s  puncak {p:.2f}  rms {rms:6.1f} dB  pusat {c:6.0f} Hz'); semua += [x, np.zeros((n(.12), 2), np.float32)]; at += len(x) + n(.12)
    pcm = (np.concatenate(semua) * 32767).astype('<i2').tobytes(); w = os.path.join(OUT, 'suara.wav')
    with wave.open(w, 'wb') as f: f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes(pcm)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', w, '-c:a', 'libmp3lame', '-b:a', '96k', '-joint_stereo', '1', os.path.join(OUT, 'suara.mp3')], check=True); os.remove(w)
    json.dump(letak, open(os.path.join(OUT, 'suara.json'), 'w'), separators=(',', ':')); print(f'{at / SR:.1f} s', os.path.getsize(os.path.join(OUT, 'suara.mp3')) // 1024, 'KB')
