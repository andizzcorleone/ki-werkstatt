"""Setzt die Bilder aus gegenstand.py zu je einem Bogen (6 Spalten) und einem Standbild zusammen: bilder/dreh-<name>.webp, bilder/dreh-<name>-1.webp"""
import glob, os, sys
from multiprocessing import Pool
from PIL import Image
ZIEL = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "bilder")


def bogen(auftrag):
    ordner, name = auftrag
    b = [Image.open(f).convert("RGBA") for f in sorted(glob.glob(os.path.join(ordner, name + "_[0-9][0-9].png")))]
    if len(b) != 36: return f"{name}: {len(b)} von 36 Bildern, übersprungen"
    k = b[0].width; x = Image.new("RGBA", (6 * k, 6 * k))
    for i, y in enumerate(b): x.paste(y, (i % 6 * k, i // 6 * k))
    ziel = os.path.join(ZIEL, f"dreh-{name}.webp"); x.save(ziel, quality=82, method=4); b[0].save(ziel[:-5] + "-1.webp", quality=86, method=4)
    return f"{name}: {os.path.getsize(ziel) // 1024} KB"


if __name__ == "__main__":
    with Pool(3) as p:
        for z in p.imap(bogen, [(sys.argv[1], n) for n in (sys.argv[2:] or ("mikrofon", "globus", "kartenhaus", "obst", "regal"))]): print(z, flush=True)
