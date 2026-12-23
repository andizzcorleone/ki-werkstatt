"""Alles für den Globus der Weltlage-Seite (js/globus.js), gezeichnet aus den Daten des Atlas (Natural Earth, gemeinfrei):
bilder/erde-tag.webp und -klein.webp (ganze Erde), bilder/erde-lichter.webp (Städte bei Nacht), bilder/erde-tag-nah-<Folge>.webp (scharfer Ausschnitt, Feld "nah" in schichten.json),
js/laender.js (Umrisse der hervorgehobenen Länder) und bilder/weltlage/*.webp (kleine Fotos der Halte).
bilder/erde-wolken.webp ist gerechnet und bleibt, wie es ist.
Satellitenbilder: NASA Earth Observatory (Blue Marble Next Generation, Reto Stöckli; Black Marble 2016), frei nutzbar. Sie liegen nur lokal in quelle/erde/ und stammen von
https://assets.science.nasa.gov/content/dam/science/esd/eo/images/ + bmng/bmng-topography-bathymetry/july/world.topo.bathy.200407.3x5400x2700.jpg (tag.jpg)
und + imagerecords/144000/144898/BlackMarble_2016_01deg.jpg (nacht.jpg).
Aufruf nach jeder neuen Folge: py -3.14 quelle/erde.py  (braucht numpy und Pillow)"""
import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).parent))
import schichten as S

W = S.WURZEL
A = W / "weltlage-atlas"
NASA = Path(__file__).parent / "erde"
SATELLIT = Image.open(NASA / "tag.jpg").convert("RGB")
UMRISSE = [(n, [S.durchgehend(r) for r in rs]) for n, rs in S.ringe(S.lies("data/welt-50m.json"))]


def karte(ziel, breite, box=(-180, -90, 180, 90), guete=82):
    """Plattkarte des Ausschnitts: Satellitenbild der NASA, dazu Relief, scharfe Küsten und dezente Grenzen von Natural Earth."""
    w, s, o, n = box
    k = breite / (o - w)
    B, H = breite, round((n - s) * k)
    sk = SATELLIT.width / 360
    bild = np.asarray(SATELLIT.resize((B, H), Image.LANCZOS, ((w + 180) * sk, (90 - n) * sk, (o + 180) * sk, (90 - s) * sk))).astype(np.float32) / 255
    relief = Image.new("L", (B, H), 206)
    for tx in range(-1, 13):
        for ty in range(6):
            x0, y0 = tx * 30 - 180, 90 - ty * 30
            if x0 < o and x0 + 30 > w and y0 > s and y0 - 30 < n:
                a, b = round((x0 - w) * k), round((n - y0) * k)
                kachel = Image.open(A / f"relief/{tx % 12}_{ty}.jpg").convert("L").resize((round((x0 + 30 - w) * k) - a, round((n - y0 + 30) * k) - b), Image.LANCZOS)
                relief.paste(kachel, (a, b))
    m, g = Image.new("L", (B * 2, H * 2)), Image.new("L", (B * 2, H * 2))
    dm, dg = ImageDraw.Draw(m), ImageDraw.Draw(g)
    for _, rs in UMRISSE:
        for r in rs:
            for v in (-360, 0, 360):
                q = [((x + v - w) * k * 2, (n - y) * k * 2) for x, y in r]
                if max(p[0] for p in q) > 0 and min(p[0] for p in q) < B * 2:
                    dm.polygon(q, fill=255)
                    dg.line(q + q[:1], fill=255, width=2 if k < 20 else 3)
    a, linie = (np.asarray(i.resize((B, H), Image.LANCZOS))[..., None] / 255. for i in (m, g))
    rel = (np.asarray(relief).astype(np.float32)[..., None] - 206) / 60
    land = np.clip(bild, 0, 1) ** .78 * (1 + np.clip(rel, -1, .8) * .55)
    meer = np.array((.02, .075, .17), np.float32) + np.clip(bild, 0, 1) ** .85 * np.array((.95, 1.05, 1.0), np.float32)
    bild = meer * (1 - a) + land * a
    bild = bild + (np.array((1, .95, .8), np.float32) - bild) * linie * .34
    Image.fromarray((np.clip(bild, 0, 1) * 255).astype(np.uint8)).save(W / "bilder" / ziel, quality=guete, method=6)
    print(ziel, (W / "bilder" / ziel).stat().st_size // 1024, "KB")


def lichter(ziel, breite):
    """Stadtlichter: aus dem Nachtbild der NASA bleibt nur, was heller und wärmer ist als der blaue Grund."""
    n = np.asarray(Image.open(NASA / "nacht.jpg").convert("RGB").resize((breite, breite // 2), Image.LANCZOS)).astype(np.float32)
    x = np.clip((n[..., 0] * .6 + n[..., 1] * .6 - n[..., 2] * .35 - 26) / 120, 0, 1) ** .8
    Image.fromarray((x * 255).astype(np.uint8)).save(W / "bilder" / ziel, quality=62, method=6)
    print(ziel, (W / "bilder" / ziel).stat().st_size // 1024, "KB")


def vereinfacht(r, tol):
    """Douglas-Peucker ohne Rekursion."""
    if len(r) < 4:
        return r
    halt, stapel = {0, len(r) - 1}, [(0, len(r) - 1)]
    while stapel:
        i, j = stapel.pop()
        (ax, ay), (bx, by) = r[i], r[j]
        l = math.hypot(bx - ax, by - ay)
        d, m = max(((abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / l if l else math.hypot(x - ax, y - ay)), n) for n, (x, y) in enumerate(r[i + 1:j], i + 1)) if j - i > 1 else (0, 0)
        if d > tol:
            halt.add(m)
            stapel += [(i, m), (m, j)]
    return [r[i] for i in sorted(halt)]


if __name__ == "__main__":
    karte("erde-tag.webp", 4096, guete=76)
    karte("erde-tag-klein.webp", 2048, guete=52)
    lichter("erde-lichter.webp", 2048)
    cfg = json.loads((Path(__file__).parent / "schichten.json").read_text(encoding="utf-8"))
    bilder = S.lies("data/bilder.json")["images"]
    laender, namen = {}, dict(UMRISSE)
    (W / "bilder/weltlage").mkdir(exist_ok=True)
    for id, c in cfg.items():
        if "nah" in c:
            karte(f"erde-tag-nah-{id}.webp", 2100, c["nah"], 76)
        tol, sicht = (.05, .15) if "nah" in c else (.18, .9)
        noetig = {n for s in S.reihen(c) for q in [s, *s["halte"]] for g in S.gruppen(q, id).values() for n in g}
        fehlt = noetig - set(namen)
        assert not fehlt, f"{id}: Länder nicht in der Karte: {fehlt}"
        laender[id] = {}
        for n in sorted(noetig):
            gross = [r for r in namen[n] if max(x for x, _ in r) - min(x for x, _ in r) > sicht or max(y for _, y in r) - min(y for _, y in r) > sicht] or [max(namen[n], key=len)]
            laender[id][n] = [[round(v * 50) for p in vereinfacht(r, tol) for v in p] for r in gross]
        for h in (h for s in S.reihen(c) for h in s["halte"]):
            for art, masse in (("bild", (480, 270)), ("kopf", (240, 240))):
                if art in h:
                    im = Image.open(A / bilder[h[art]]["file"]).convert("RGB")
                    b, k = im.size, max(masse[0] / im.width, masse[1] / im.height)
                    im = im.resize((math.ceil(b[0] * k), math.ceil(b[1] * k)), Image.LANCZOS)
                    x, y = (im.width - masse[0]) // 2, round((im.height - masse[1]) * (.12 if art == "kopf" else .4))
                    im.crop((x, y, x + masse[0], y + masse[1])).save(W / f"bilder/weltlage/{h[art]}.webp", quality=80, method=5)
    js = "// Erzeugt von quelle/erde.py: Umrisse der hervorgehobenen Länder je Folge, Länge und Breite mal 50\nwindow.LAENDER = " + json.dumps(laender, ensure_ascii=False, separators=(",", ":")) + ";\n"
    (W / "js/laender.js").write_text(js, encoding="utf-8", newline="\n")
    print("laender.js", len(js) // 1024, "KB,", {i: sum(len(r) // 2 for rs in l.values() for r in rs) for i, l in laender.items()}, "Punkte")
    print("Fotos", sum(f.stat().st_size for f in (W / "bilder/weltlage").glob("*.webp")) // 1024, "KB")
