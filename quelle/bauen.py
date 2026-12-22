"""Baut die HTML-Seiten aus quelle/seiten, quelle/folgen.json und quelle/vorlage.html.

Aufruf im Hauptordner:  python quelle/bauen.py
"""
import html
import json
import re
from pathlib import Path

Q = Path(__file__).resolve().parent
ZIEL = Q.parent
e = html.escape

# Öffentliche Adresse, nur für die Linkvorschau. Bei einer eigenen Domain hier ändern.
ADRESSE = "https://andizzcorleone.github.io/ki-werkstatt/"

ANGABEN = Q / "angaben.json"  # persönliche Angaben, nicht eingecheckt
FELDER = {
    "name": "[Vorname Nachname]", "strasse": "[Straße und Hausnummer]", "ort": "[PLZ und Ort]",
    "telefon": "[Telefonnummer]", "email": "[E-Mail-Adresse]", "mailanbieter": "[E-Mail-Anbieter]",
}
ENTWURF = '<p class="hinweis">Entwurf mit Platzhaltern. Noch nicht veröffentlichen.</p>\n'

SEITEN = {
    "index": ("KI-Werkstatt: Podcast, Geopolitik und Karten", "Ein Podcast zu Power BI und Fabric, ein Geopolitik-Format und ein Kartengenerator."),
    "power-bi": ("Power BI Update: Podcast und Blog", "Wöchentlicher Podcast mit kurzen Artikeln zu Power BI und Microsoft Fabric."),
    "weltlage": ("Weltlage: So entsteht ein Geopolitik-Podcast", "Aufbau, Ablauf und Themen des Podcast-Formats Weltlage."),
    "karten": ("Kartengenerator: eigene Spielkarten gestalten", "Rahmen, Motiv und Texte wählen und die Karte als Bild speichern."),
    "impressum": ("Impressum: KI-Werkstatt", "Impressum"),
    "datenschutz": ("Datenschutz: KI-Werkstatt", "Datenschutzerklärung"),
    "404": ("Seite nicht gefunden: KI-Werkstatt", "Seite nicht gefunden"),
}
SKRIPTE = {"power-bi": ["config", "player"], "karten": ["karten"]}


def folge(f, offen):
    absaetze = "\n".join(f"<h3>{e(t)}</h3>\n<p>{e(x)}</p>" for t, x in f["abschnitte"])
    quellen = "\n".join(
        f'<li><a href="{e(u)}" rel="noopener">{e(t)}</a>, {e(q)}</li>' for t, q, u in f["quellen"])
    hinweis = f'<p class="hinweis">{e(f["hinweis"])}</p>' if f.get("hinweis") else ""
    kw = f["kw"]
    return f"""<article class="folge" id="kw{kw}">
<div class="folge-kopf">
<p class="kw">KW {kw}</p>
<div>
<h2>{e(f["titel"])}</h2>
<p class="meta">{e(f["datum"])}, {e(f["dauer"])} Minuten</p>
</div>
</div>
<p>{e(f["kurz"])}</p>
{hinweis}
<audio controls preload="none" data-datei="{e(f["datei"])}" aria-label="Folge KW {kw} anhören"></audio>
<p class="audio-fehler" hidden>Das Audio konnte nicht geladen werden. Bitte lade die Seite neu.</p>
<p class="ki">Lena und Max sind KI-Stimmen.</p>
<details{" open" if offen else ""}>
<summary>Artikel lesen</summary>
<div class="artikel">
{absaetze}
<h3>Quellen</h3>
<ul>
{quellen}
</ul>
</div>
</details>
</article>"""


def linkvorschau(name, titel, beschreibung):
    if name in ("impressum", "datenschutz", "404"):
        return ""
    bild, alt = (("vorschau-power-bi", "Power BI Update: Podcast und kurze Artikel") if name == "power-bi"
                 else ("vorschau", "KI-Werkstatt: Drei Projekte, mit KI gebaut"))
    werte = {
        "og:type": "website", "og:locale": "de_DE", "og:site_name": "KI-Werkstatt",
        "og:title": titel, "og:description": beschreibung,
        "og:url": ADRESSE + ("" if name == "index" else f"{name}.html"),
        "og:image": f"{ADRESSE}bilder/{bild}.png", "og:image:width": "1200", "og:image:height": "630", "og:image:alt": alt,
    }
    tags = "".join(f'\n<meta property="{k}" content="{e(v)}">' for k, v in werte.items())
    return tags + '\n<meta name="twitter:card" content="summary_large_image">'


def lies_angaben():
    return json.loads(ANGABEN.read_text(encoding="utf-8")) if ANGABEN.exists() else {}


def angaben_einsetzen(inhalt, angaben):
    fertig = all(angaben.get(f) for f in FELDER)
    for f, platzhalter in FELDER.items():
        inhalt = inhalt.replace(f"{{{{{f}}}}}", e(angaben.get(f) or platzhalter))
    inhalt = inhalt.replace("{{tel}}", re.sub(r"[^+\d]", "", angaben.get("telefon", "").replace("(0)", "")))
    return inhalt.replace("{{entwurf}}", "" if fertig else ENTWURF)


def main():
    angaben = lies_angaben()
    folgen = json.loads((Q / "folgen.json").read_text(encoding="utf-8"))
    vorlage = (Q / "vorlage.html").read_text(encoding="utf-8")
    for name, (titel, beschreibung) in SEITEN.items():
        inhalt = (Q / "seiten" / f"{name}.html").read_text(encoding="utf-8").strip()
        inhalt = inhalt.replace("{{anzahl}}", str(len(folgen)))
        inhalt = inhalt.replace("{{folgen}}", "\n".join(folge(f, i == 0) for i, f in enumerate(folgen)))
        inhalt = angaben_einsetzen(inhalt, angaben)
        s = vorlage.replace("{{titel}}", e(titel)).replace("{{beschreibung}}", e(beschreibung))
        s = s.replace("{{linkvorschau}}", linkvorschau(name, titel, beschreibung))
        s = s.replace("{{klasse}}", f"seite-{name}")
        s = s.replace("{{robots}}", '\n<meta name="robots" content="noindex">' if name in ("impressum", "datenschutz", "404") else "")
        for n in ("power-bi", "weltlage", "karten"):
            s = s.replace(f"{{{{nav_{n}}}}}", ' aria-current="page"' if n == name else "")
        s = s.replace("{{skripte}}", "".join(f'<script src="js/{j}.js"></script>\n' for j in SKRIPTE.get(name, [])))
        s = s.replace("{{inhalt}}", inhalt)
        assert "{{" not in s, name
        (ZIEL / f"{name}.html").write_text(s, encoding="utf-8", newline="\n")
        print("gebaut:", f"{name}.html")
    for f in folgen:
        if not (ZIEL / "audio" / f["datei"]).exists():
            print("Hinweis: nicht im Repo:", f["datei"])
    fehlt = [f for f in FELDER if not angaben.get(f)]
    print("Achtung, Impressum unvollständig: " + ", ".join(fehlt) if fehlt else "Impressum und Datenschutz sind ausgefüllt.")


if __name__ == "__main__":
    main()
