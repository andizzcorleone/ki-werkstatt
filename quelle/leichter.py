"""Kleinere Fassungen großer Bilder für schmale Schirme. Aufruf: py -3.14 quelle/leichter.py
Die Originale bleiben unverändert. bauen.py und js/drehen.js wählen die passende Fassung.

motiv-*-stich.webp    -> motiv-*-stich-400.webp, -560.webp (Karten)
dreh-*.webp           -> dreh-*-klein.webp        (Bilderbogen, halbe Kantenlänge)
karten/deckel-*.webp  -> deckel-*-480.webp        (Schachteldeckel)
"""
from pathlib import Path
from PIL import Image

B = Path(__file__).resolve().parent.parent / "bilder"


def fassung(quelle, ziel, breite, guete):
    bild = Image.open(quelle)
    bild = bild.resize((breite, round(bild.height * breite / bild.width)), Image.LANCZOS)
    bild.save(ziel, "WEBP", quality=guete, method=6)
    print(f"{ziel.name}: {quelle.stat().st_size // 1024} -> {ziel.stat().st_size // 1024} KB")


for q in sorted(B.glob("motiv-*-stich.webp")):
    for b in (400, 560):
        fassung(q, q.with_name(f"{q.stem}-{b}.webp"), b, 74)
for q in sorted(B.glob("dreh-*.webp")):
    if not q.stem.endswith(("-1", "-klein")):
        fassung(q, q.with_name(q.stem + "-klein.webp"), 1344, 72)
for q in sorted((B / "karten").glob("deckel-*.webp")):
    if not q.stem.endswith(("-klein", "-480")):
        fassung(q, q.with_name(q.stem + "-480.webp"), 480, 78)
