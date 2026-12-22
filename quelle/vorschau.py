"""Erzeugt die Vorschaubilder für geteilte Links (1200 x 630) in bilder/.

Braucht Playwright und Microsoft Edge. Aufruf:  py -3.14 quelle/vorschau.py
Nur nötig, wenn sich Motive oder Texte der Bilder ändern.
"""
import base64
from pathlib import Path

from playwright.sync_api import sync_playwright

Q = Path(__file__).resolve().parent
MOTIVE = [(Q / "motive" / f"{n}.svg").read_text(encoding="utf-8") for n in ("welle", "globus", "karten")]
SCHRIFT = "".join(f"@font-face{{font-family:'{n}';src:url(data:font/woff2;base64,{base64.b64encode((Q.parent / d).read_bytes()).decode()})}}" for n, d in (
    ("Zilla Slab", "schrift/zilla-slab-latin-700-normal.woff2"), ("Source Sans 3", "weltlage-atlas/schrift/source-sans-3-latin-400-normal.woff2")))
CSS = SCHRIFT + """
*{box-sizing:border-box;margin:0}body{width:1200px;height:630px;overflow:hidden;background:#eaf0ea;color:#17211f;
font-family:"Zilla Slab",serif;position:relative}
.t{position:absolute;left:72px;top:0;height:630px;width:560px;display:flex;flex-direction:column;justify-content:center;gap:26px}
.m{font-weight:700;font-size:34px}h1{font-size:84px;line-height:1.02}p{font:34px/1.35 "Source Sans 3",sans-serif;color:#33433f}
.k{position:absolute;border:14px solid var(--f);border-radius:26px;background:#fffaf0;overflow:hidden}
.k svg{display:block;width:100%;background:var(--h);color:var(--f)}
.g{--f:#17312f;--h:#f4bd2a}.p{--f:#1c5a68;--h:#d6e9ec}.r{--f:#a63d2b;--h:#f6ddd3}
"""


def karte(motiv, farbe, x, y, breite, hoehe, winkel, oben):
    return (f'<div class="k {farbe}" style="left:{x}px;top:{y}px;width:{breite}px;height:{hoehe}px;transform:rotate({winkel}deg)">'
            f'<div>{motiv.replace("<svg ", f"<svg style=height:{oben}px ", 1)}</div></div>')


BILDER = {
    "vorschau": ("Mit KI<br>gebaut", "Projekte zum Hören und Ausprobieren",
                 karte(MOTIVE[0], "g", 640, 150, 250, 350, -12, 322) + karte(MOTIVE[2], "r", 900, 150, 250, 350, 12, 322)
                 + karte(MOTIVE[1], "p", 770, 118, 250, 350, 0, 322)),
    "vorschau-power-bi": ("Power BI Update", "Podcast und kurze Artikel zu Power&nbsp;BI und Microsoft Fabric.<br>Mit KI-Stimmen.",
                          karte(MOTIVE[0], "g", 710, 85, 390, 460, 5, 432)),
}
# Englische Fassungen, gleiche Motive
BILDER["vorschau-en"] = ("Built<br>with AI", "Projects to listen to and try out", BILDER["vorschau"][2])
BILDER["vorschau-power-bi-en"] = ("Power BI Update", "Podcast and short articles on Power&nbsp;BI and Microsoft Fabric.<br>With AI voices.", BILDER["vorschau-power-bi"][2])

with sync_playwright() as w:
    b = w.chromium.launch(channel="msedge")
    g = b.new_page(viewport={"width": 1200, "height": 630})
    for name, (titel, text, karten) in BILDER.items():
        g.set_content(f'<style>{CSS}</style><div class="t"><div class="m">KI-Werkstatt</div><h1>{titel}</h1><p>{text}</p></div>{karten}')
        g.screenshot(path=str(Q.parent / "bilder" / f"{name}.png"))
        print("gebaut:", f"bilder/{name}.png")
    b.close()
