"""Zeichnet Globuskarte und Fruchtschnitte für Blender. Ausgabe: ~/tools/intro-texturen"""
import os
import numpy as np
from PIL import Image
W = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".."); Z = os.path.expanduser("~/tools/intro-texturen/"); rng = np.random.default_rng(4)
def weich(a, r):
    h, b = a.shape; g = np.exp(-2 * (np.pi * r) ** 2 * (np.fft.fftfreq(h)[:, None] ** 2 + np.fft.rfftfreq(b)[None] ** 2)); return np.fft.irfft2(np.fft.rfft2(a) * g, (h, b))
def rausch(h, b, stufen):
    s = np.zeros((h, b), np.float32); g = 0
    for n, k in stufen: s += k * np.asarray(Image.fromarray(rng.random((max(2, h // n), max(2, b // n))).astype(np.float32), "F").resize((b, h), Image.BICUBIC)); g += k
    return s / g
def speichere(n, a): Image.fromarray(np.uint8(np.clip(a, 0, 1) * 255 + .5)).save(Z + n)
# Globus: alte Messing- und Petroltöne, Küsten geprägt, Grenzen und Gradnetz fein
q = np.asarray(Image.open(W + "/quelle/intro/blender/erde-hell.webp").convert("RGB").resize((4096, 2048), Image.LANCZOS), np.float32) / 255; h, b = q.shape[:2]
land = np.clip((q[..., 0] - q[..., 2] + .03) / .05, 0, 1); land = np.clip((weich(land, 1.5) - .3) / .4, 0, 1); hell = q.mean(2); grenze = np.clip((hell - weich(hell, 3)) * -9, 0, 1) * np.clip(weich(land, 3) * 1.4 - .4, 0, 1)
r = rausch(h, b, [(256, 1), (64, .7), (16, .5), (4, .35)]); kueste = np.exp(-((weich(land, 5) - .5) / .28) ** 2) ; flach = np.clip(weich(land, 26) * 2, 0, 1)
meer = np.array([.03, .27, .29]) * (.65 + .7 * r[..., None]) * (1 + .75 * flach[..., None]); erde = (np.array([.66, .46, .20]) * (1 - r[..., None]) + np.array([.83, .66, .38]) * r[..., None]) * (.8 + .4 * rausch(h, b, [(12, 1), (3, 1)])[..., None])
c = meer * (1 - land[..., None]) + erde * land[..., None]; c = c * (1 - .55 * kueste[..., None]); c = c * (1 - .6 * grenze[..., None])
y, x = np.mgrid[0:h, 0:b]; netz = np.zeros((h, b), np.float32)
for i in range(24): netz = np.maximum(netz, np.clip(2.2 - abs(x - i * b / 24) * np.clip(np.sin(np.pi * (y + .5) / h), .02, 1), 0, 1))
for i in range(1, 12): netz = np.maximum(netz, np.clip((3 if i == 6 else 2) - abs(y - i * h / 12), 0, 1))
c = c * (1 - .5 * netz[..., None]) + np.array([.72, .52, .22]) * .5 * netz[..., None]; speichere("globus.png", c); speichere("globus_hoehe.png", .35 + .4 * weich(land, 2) + .12 * land * r - .1 * grenze)
# Fruchtschnitt: Kammern mit Saftschläuchen, die von der Mitte nach außen laufen
def schnitt(name, fleisch, tief, haut, schale, n, saat):
    rng = np.random.default_rng(saat); g = 2048; y, x = (np.mgrid[0:g, 0:g] + .5) / g * 2 - 1; r = np.hypot(x, y); w = np.arctan2(y, x) + .05 * np.sin(3 * r + saat)
    ecken = np.cumsum(rng.uniform(.8, 1.2, n)); ecken = ecken / ecken[-1] * 2 * np.pi; k = np.searchsorted(ecken, (w % (2 * np.pi))); k = np.minimum(k, n - 1); lo = np.concatenate([[0], ecken[:-1]])[k]; hi = ecken[k]; u = (w % (2 * np.pi) - lo) / (hi - lo)
    rand = np.minimum(u, 1 - u) * (hi - lo) * r; innen = np.minimum(rand - .010, np.minimum(r - .085, .875 - r)); kammer = np.clip(innen / .012, 0, 1); rund = np.clip(innen / .07, 0, 1) ** .5
    # längliche Zellen: nächster und zweitnächster Punkt im gestreckten Raster
    m = lo + (hi - lo) * .5; a = (w % (2 * np.pi)) - m; px = r * np.cos(a) * 7.5; py = r * np.sin(a) * 30; ix, iy = np.floor(px).astype(int), np.floor(py).astype(int); d1 = np.full(r.shape, 9.); d2 = d1.copy(); ton = np.zeros(r.shape)
    tab = rng.random((64, 64, 3))
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            t = tab[(ix + dx + k * 7) % 64, (iy + dy + k * 13) % 64]; d = np.hypot(ix + dx + t[..., 0] - px, iy + dy + t[..., 1] - py); nah = d < d1; d2 = np.where(nah, d1, np.minimum(d2, d)); ton = np.where(nah, t[..., 2], ton); d1 = np.where(nah, d, d1)
    zelle = np.clip((d2 - d1) / .28, 0, 1); f = (np.array(fleisch) * (1 - ton[..., None]) + np.array(tief) * ton[..., None]) * (.86 + .14 * zelle[..., None]) ; f = f * (1 - .35 * np.clip(1 - innen / .05, 0, 1)[..., None]) + np.array(haut) * .35 * np.clip(1 - innen / .05, 0, 1)[..., None]
    hell = np.array(haut) * (.92 + .1 * rausch(g, g, [(16, 1), (4, 1)])[..., None]); c = hell * (1 - kammer[..., None]) + f * kammer[..., None]; aus = np.clip((r - .945) / .015, 0, 1)[..., None]; c = c * (1 - aus) + np.array(schale) * aus
    speichere(name + ".png", c); speichere(name + "_hoehe.png", .3 + kammer * (.18 + .3 * rund + .16 * zelle * (.6 + .4 * ton)) - .05 * np.clip(1 - r / .07, 0, 1)); speichere(name + "_nass.png", kammer * .9)
schnitt("orange", (1., .50, .02), (.94, .32, .0), (1., .80, .46), (.93, .38, .0), 10, 3); schnitt("zitrone", (1., .86, .22), (.93, .72, .08), (1., .95, .72), (.96, .74, .05), 9, 8)
print("fertig", os.listdir(Z))
