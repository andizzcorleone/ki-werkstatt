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
    "ueber-mich": ("Über mich: Andreas und die KI-Werkstatt", "Wer hinter der KI-Werkstatt steckt: Power BI, Fabric und KI-Projekte nach Feierabend."),
    "impressum": ("Impressum: KI-Werkstatt", "Impressum"),
    "datenschutz": ("Datenschutz: KI-Werkstatt", "Datenschutzerklärung"),
    "404": ("Seite nicht gefunden: KI-Werkstatt", "Seite nicht gefunden"),
}
SKRIPTE = {
    "index": ["config", "player", "tisch"], "power-bi": ["config", "player"], "weltlage": ["globus-daten", "globus"],
    "karten": ["karten", "neigen"], "ueber-mich": ["neigen"],
}
THEMENFARBE = {"index": "#17312f"}


def sekunden(dauer):
    m, s = dauer.split(":")
    return int(m) * 60 + int(s)


def spieler(f):
    """Ohne JavaScript bleibt der Player des Browsers sichtbar."""
    kapitel = e(json.dumps(f.get("kapitel", []), ensure_ascii=False, separators=(",", ":")))
    return f"""<div class="spieler" data-kw="{f["kw"]}" data-titel="{e(f["titel"])}" data-dauer="{sekunden(f["dauer"])}" data-welle="{f.get("welle", "")}" data-kapitel="{kapitel}">
<audio controls preload="none" src="audio/{e(f["datei"])}" data-datei="{e(f["datei"])}" aria-label="Folge KW {f["kw"]} anhören"></audio>
<p class="audio-fehler" hidden>Das Audio konnte nicht geladen werden. Bitte lade die Seite neu.</p>
<p class="ki">Lena und Max sind KI-Stimmen.</p>
</div>"""


def folge(f, offen, kurz=False):
    kw = f["kw"]
    absaetze = "\n".join(f'<h3 id="kw{kw}-{i}">{e(t)}</h3>\n<p>{e(x)}</p>' for i, (t, x) in enumerate(f["abschnitte"], 1))
    quellen = "\n".join(
        f'<li><a href="{e(u)}" rel="noopener">{e(t)}</a>, {e(q)}</li>' for t, q, u in f["quellen"])
    hinweis = f'<p class="hinweis">{e(f["hinweis"])}</p>' if f.get("hinweis") else ""
    artikel = f"""<details{" open" if offen else ""}>
<summary>Artikel lesen</summary>
<div class="artikel">
{absaetze}
<h3>Quellen</h3>
<ul>
{quellen}
</ul>
</div>
</details>"""
    if kurz:
        artikel = f'<p><a class="weiter" href="power-bi.html#kw{kw}">Artikel dazu lesen</a></p>'
    return f"""<article class="folge" id="kw{kw}">
<div class="folge-kopf">
<p class="kw"><span>KW</span>{kw}</p>
<div>
<{"h3" if kurz else "h2"} class="folge-titel">{e(f["titel"])}</{"h3" if kurz else "h2"}>
<p class="meta">{e(f["datum"])}, {e(f["dauer"])} Minuten</p>
</div>
</div>
<p>{e(f["kurz"])}</p>
{hinweis}
{spieler(f)}
{artikel}
</article>"""


def suchdaten(folgen):
    """Alles, was die Suche findet: Seiten, Folgen und einzelne Artikelabschnitte."""
    d = [{"a": "Seite", "t": t.split(":")[0], "x": b, "u": f"{n}.html"} for n, (t, b) in SEITEN.items() if n != "404"]
    for f in folgen:
        d.append({"a": f"Folge KW {f['kw']}", "t": f["titel"], "x": f["kurz"], "u": f"power-bi.html#kw{f['kw']}"})
        d += [{"a": f"Artikel KW {f['kw']}", "t": t, "x": x, "u": f"power-bi.html#kw{f['kw']}-{i}"}
              for i, (t, x) in enumerate(f["abschnitte"], 1)]
    return "// Erzeugt von quelle/bauen.py\nwindow.SUCHDATEN = " + json.dumps(d, ensure_ascii=False, indent=0) + ";\n"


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
        inhalt = inhalt.replace("{{neueste}}", folge(folgen[0], False, kurz=True))
        inhalt = angaben_einsetzen(inhalt, angaben)
        s = vorlage.replace("{{titel}}", e(titel)).replace("{{beschreibung}}", e(beschreibung))
        s = s.replace("{{linkvorschau}}", linkvorschau(name, titel, beschreibung))
        s = s.replace("{{themenfarbe}}", THEMENFARBE.get(name, "#eaf0ea"))
        s = s.replace("{{klasse}}", f"seite-{name}")
        s = s.replace("{{robots}}", '\n<meta name="robots" content="noindex">' if name in ("impressum", "datenschutz", "404") else "")
        for n in ("power-bi", "weltlage", "karten", "ueber-mich"):
            s = s.replace(f"{{{{nav_{n}}}}}", ' aria-current="page"' if n == name else "")
        s = s.replace("{{skripte}}", "".join(f'<script src="js/{j}.js"></script>\n' for j in SKRIPTE.get(name, [])))
        s = s.replace("{{inhalt}}", inhalt)
        assert "{{" not in s, name
        (ZIEL / f"{name}.html").write_text(s, encoding="utf-8", newline="\n")
        print("gebaut:", f"{name}.html")
    (ZIEL / "js" / "suchdaten.js").write_text(suchdaten(folgen), encoding="utf-8", newline="\n")
    for f in folgen:
        if not (ZIEL / "audio" / f["datei"]).exists():
            print("Hinweis: nicht im Repo:", f["datei"])
    fehlt = [f for f in FELDER if not angaben.get(f)]
    print("Achtung, Impressum unvollständig: " + ", ".join(fehlt) if fehlt else "Impressum und Datenschutz sind ausgefüllt.")


if __name__ == "__main__":
    main()
