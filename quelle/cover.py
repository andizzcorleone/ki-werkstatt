"""Titelbilder der Podcasts für Apps wie Spotify und Apple Podcasts: 1600 x 1600, JPEG.  py -3.14 quelle/cover.py"""
from pathlib import Path

from playwright.sync_api import sync_playwright

ZIEL = Path(__file__).resolve().parent.parent
SENDUNGEN = {"power-bi": ("Daten-Update", "Power BI und Fabric"), "power-bi-en": ("Power BI Update", "Power BI and Fabric"),
             "weltlage": ("Weltlage", "Ein Konflikt, eine Karte"), "weltlage-en": ("Weltlage", "One conflict, one map")}
SEITE = """<!doctype html><meta charset="utf-8"><style>
@font-face{{font-family:Z;src:url({w}/schrift/zilla-slab-latin-700-normal.woff2)}}
@font-face{{font-family:S;src:url({w}/weltlage-atlas/schrift/source-sans-3-latin-600-normal.woff2)}}
*{{box-sizing:border-box}}body{{margin:0;width:1600px;height:1600px;padding:90px;background:url({w}/bilder/filz.webp) 0 0/520px,#17312f;background-blend-mode:soft-light}}
div{{height:100%;padding:34px;border-radius:56px;background:#fbf7ec;box-shadow:0 40px 70px -20px #000c;display:flex;flex-direction:column}}
img{{display:block;width:100%;height:890px;object-fit:cover;border:8px solid {f};border-bottom-width:14px;border-radius:30px 30px 0 0}}
p{{flex:1;margin:0;border:8px solid {f};border-top:0;border-radius:0 0 30px 30px;background:#fffdf6;display:flex;flex-direction:column;justify-content:center;align-items:center;color:#17211f}}
b{{font:700 {g}px/1 Z}}span{{font:600 74px/1.3 S;color:#4a5a56;margin-top:26px}}</style>
<div><img src="{w}/bilder/motiv-{id}-stich.webp"><p><b>{t}</b><span>{u}</span></p></div>"""

with sync_playwright() as p:
    b = p.chromium.launch(channel="msedge")
    s = b.new_page(viewport={"width": 1600, "height": 1600})
    for i, (t, u) in SENDUNGEN.items():
        h = ZIEL / "quelle" / "_cover.html"
        h.write_text(SEITE.format(w=ZIEL.as_uri(), id=i.removesuffix("-en"), t=t, u=u, f="#0b1d1b", g={8: 270, 12: 190}.get(len(t), 160)), encoding="utf-8")
        s.goto(h.as_uri())
        s.evaluate("document.fonts.ready")
        s.wait_for_timeout(300)
        s.screenshot(path=ZIEL / "bilder" / f"cover-{i}.jpg", type="jpeg", quality=84)
        h.unlink()
    b.close()
