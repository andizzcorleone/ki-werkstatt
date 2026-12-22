"""Erzeugt die Vorschaubilder für geteilte Links (1200 x 630) in bilder/: Filztisch und Karten wie auf der Startseite.
JPEG, weil Messenger große Bilder nicht anzeigen (unter 300 KB bleiben).

Braucht Playwright und Microsoft Edge. Aufruf:  py -3.14 quelle/vorschau.py
Nur nötig, wenn sich Motive oder Texte der Bilder ändern.
"""
import base64
from pathlib import Path

from playwright.sync_api import sync_playwright

Q = Path(__file__).resolve().parent


def daten(datei, art):
    return f"data:{art};base64," + base64.b64encode((Q.parent / datei).read_bytes()).decode()


SCHRIFT = "".join(f"@font-face{{font-family:'{n}';src:url({daten(d, 'font/woff2')})}}" for n, d in (
    ("Zilla Slab", "schrift/zilla-slab-latin-700-normal.woff2"), ("Source Sans 3", "weltlage-atlas/schrift/source-sans-3-latin-400-normal.woff2")))
CSS = SCHRIFT + """
*{box-sizing:border-box;margin:0}body{width:1200px;height:630px;overflow:hidden;background:radial-gradient(90% 110% at 62% 42%,#2c6058,#17312f 78%);
font-family:"Zilla Slab",serif;color:#fffaf0;position:relative}
body::before{content:"";position:absolute;inset:0;background:url(FILZ);background-size:300px;mix-blend-mode:soft-light}
.t{position:absolute;left:64px;top:0;height:630px;width:500px;display:flex;flex-direction:column;justify-content:center;gap:24px}
.m{font-weight:700;font-size:38px;color:#f4bd2a}h1{font-size:100px;line-height:.98;letter-spacing:-.01em}h1.lang{font-size:92px}p{font:37px/1.3 "Source Sans 3",sans-serif;color:#e6eee8}
.k{position:absolute;padding:11px;border-radius:20px;background:#fffaf0;box-shadow:0 3px 5px #0006,0 26px 40px -10px #000a;color:#17211f}
.k>div{height:100%;border:3px solid var(--f);border-radius:11px;overflow:hidden}.k img{display:block;width:100%;height:var(--o);object-fit:cover;border-bottom:4px solid var(--f)}.k b:empty{display:none}
.k b{display:block;padding:13px 16px 0;font-size:var(--s,33px);line-height:1.05}
.g{--f:#17312f}.r{--f:#a63d2b}
""".replace("FILZ", daten("bilder/filz.webp", "image/webp"))


def karte(motiv, titel, farbe, x, y, breite, hoehe, winkel, oben, schrift=33):
    return (f'<div class="k {farbe}" style="left:{x}px;top:{y}px;width:{breite}px;height:{hoehe}px;transform:rotate({winkel}deg);--o:{oben if titel else hoehe}px;--s:{schrift}px">'
            f'<div><img src="{daten(f"bilder/motiv-{motiv}-stich.webp", "image/webp")}" alt=""><b>{titel}</b></div></div>')


# Hintere Karten ohne Namen, er wäre halb verdeckt
FAECHER = (karte("power-bi", "", "g", 540, 146, 270, 380, -11, 350) + karte("karten", "", "r", 862, 146, 270, 380, 11, 350)
           + karte("weltlage", "Weltlage", "g", 691, 92, 290, 420, 0, 318, 37))
EINZELN = karte("power-bi", "Power BI Update", "g", 700, 62, 370, 506, 5, 402, 35)
BILDER = {
    "vorschau": ("Mit KI<br>gebaut", "Projekte zum Hören<br>und Ausprobieren", FAECHER),
    "vorschau-en": ("Built<br>with AI", "Projects to listen to<br>and try out", FAECHER),
    "vorschau-power-bi": ("Power BI<br>Update", "Jede Woche als Podcast<br>und kurzer Artikel.<br>Mit KI-Stimmen.", EINZELN),
    "vorschau-power-bi-en": ("Power BI<br>Update", "A podcast and a short<br>article every week.<br>With AI voices.", EINZELN),
}

with sync_playwright() as w:
    b = w.chromium.launch(channel="msedge")
    g = b.new_page(viewport={"width": 1200, "height": 630})
    for name, (titel, text, karten) in BILDER.items():
        g.set_content(f'<style>{CSS}</style><div class="t"><div class="m">KI-Werkstatt</div><h1{" class=lang" if "Update" in titel else ""}>{titel}</h1><p>{text}</p></div>{karten}')
        g.evaluate("Promise.all([document.fonts.ready, ...[...document.images].map(i => i.decode())])")
        ziel = Q.parent / "bilder" / f"{name}.jpg"
        g.screenshot(path=str(ziel), type="jpeg", quality=86)
        print("gebaut:", ziel.name, ziel.stat().st_size // 1024, "KB")
    b.close()
