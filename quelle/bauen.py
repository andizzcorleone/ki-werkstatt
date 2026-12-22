"""Baut die Website aus quelle/projekte.json, quelle/seiten, den Folgen und quelle/vorlage.html.

Aufruf im Hauptordner:  python quelle/bauen.py

Ebenen: Startseite (höchstens vier Karten) > Übersicht "Projekte" > Projektseite > Folge.
Ein neues Projekt braucht einen Eintrag in projekte.json, ein Motiv und je nach Vorlage eine Inhaltsdatei.
"""
import html
import json
import re
import sys
from itertools import groupby
from pathlib import Path
from urllib.parse import urlparse

import schichten

Q = Path(__file__).resolve().parent
ZIEL = Q.parent
e = html.escape

# Öffentliche Adresse, für Linkvorschau und Fehlerseite. Bei einer eigenen Domain hier ändern.
ADRESSE = "https://andizzcorleone.github.io/ki-werkstatt/"
KARTEN_START = 4      # so viele Karten liegen am PC gleichzeitig auf der Startseite, weitere laufen im Karussell mit
FOLGEN_AKTUELL = 5    # so viele Folgen stehen mit Player auf der Projektseite, der Rest im Archiv
AUDIO_WARNUNG = 500   # MB, ab hier sollte das Audio umziehen (GitHub Pages erlaubt 1 GB)
VORLAGEN = ("podcast", "anwendung", "beschreibung")

ANGABEN = Q / "angaben.json"  # persönliche Angaben, nicht eingecheckt
FELDER = {
    "name": "[Vorname Nachname]", "strasse": "[Straße und Hausnummer]", "ort": "[PLZ und Ort]",
    "telefon": "[Telefonnummer]", "email": "[E-Mail-Adresse]", "mailanbieter": "[E-Mail-Anbieter]",
}
ENTWURF = '<p class="hinweis">Entwurf mit Platzhaltern. Noch nicht veröffentlichen.</p>\n'

# Feste Seiten: Titel, Beschreibung, Skripte. Projekte stehen in projekte.json.
FEST = {
    "index": ("KI-Werkstatt: Projekte zum Hören und Ausprobieren", "Podcasts, kleine Anwendungen und andere Projekte, mit KI gebaut.", ["tisch"]),
    "projekte": ("Projekte: KI-Werkstatt", "Alle Projekte der KI-Werkstatt, sortiert nach Kategorie.", ["neigen", "uebersicht"]),
    "ueber-mich": ("Über mich: Andreas und die KI-Werkstatt", "Wer hinter der KI-Werkstatt steckt: Power BI, Fabric und KI-Projekte nach Feierabend.", ["neigen"]),
    "impressum": ("Impressum: KI-Werkstatt", "Impressum", []),
    "datenschutz": ("Datenschutz: KI-Werkstatt", "Datenschutzerklärung", []),
    "404": ("Seite nicht gefunden: KI-Werkstatt", "Seite nicht gefunden", []),
}
EINSEITIG = ("index", "projekte", "ueber-mich", "impressum", "datenschutz", "404")  # am PC genau ein Bildschirm
OHNE_VORSCHAU = ("impressum", "datenschutz", "404")


def lies(pfad):
    return json.loads((Q / pfad).read_text(encoding="utf-8"))


# ---------- Daten laden und prüfen ----------

def lade():
    daten = lies("projekte.json")
    kategorien = {k["id"]: k for k in daten["kategorien"]}
    projekte, fehler = daten["projekte"], []
    ids = [p["id"] for p in projekte]
    for p in projekte:
        def pruefe(ok, text):
            if not ok:
                fehler.append(f"{p['id']}: {text}")
        pruefe(re.fullmatch(r"[a-z0-9-]+", p["id"]), "id darf nur Kleinbuchstaben, Ziffern und Bindestriche enthalten")
        pruefe(ids.count(p["id"]) == 1 and p["id"] not in FEST, "id ist schon vergeben")
        for feld in ("titel", "karte", "stand", "beschreibung", "lead"):
            pruefe(p.get(feld), f"Feld „{feld}“ fehlt")
        pruefe(p.get("kategorie") in kategorien, f"unbekannte Kategorie „{p.get('kategorie')}“")
        pruefe(p.get("vorlage") in VORLAGEN, f"Vorlage muss eine von {', '.join(VORLAGEN)} sein")
        pruefe(len(p.get("titel", "")) <= 24, "Titel ist länger als 24 Zeichen und passt nicht auf die Karte")
        pruefe(len(p.get("karte", "")) <= 60, "Kartentext ist länger als 60 Zeichen")
        pruefe((Q / "motive" / f"{p.get('motiv')}.svg").exists(), f"Motiv quelle/motive/{p.get('motiv')}.svg fehlt")
        pruefe(not p.get("bild") or (ZIEL / "bilder" / f"{p['bild']}.webp").exists(), f"Bild bilder/{p.get('bild')}.webp fehlt")
        pruefe(not p.get("bild") or (ZIEL / "bilder" / f"{p['bild']}-stich.webp").exists(), f"Kupferstich bilder/{p.get('bild')}-stich.webp fehlt")
        if p.get("vorlage") == "podcast":
            pruefe(p.get("folgen") and (Q / p["folgen"]).exists(), "Datei mit den Folgen fehlt")
        else:
            pruefe((Q / "seiten" / f"{p['id']}.html").exists(), f"Inhalt quelle/seiten/{p['id']}.html fehlt")
    if fehler:
        sys.exit("Bitte in quelle/projekte.json korrigieren:\n  " + "\n  ".join(fehler))
    for p in projekte:
        p["farbe"] = kategorien[p["kategorie"]]["farbe"]
        p["motiv"] = (Q / "motive" / f"{p['motiv']}.svg").read_text(encoding="utf-8").strip()
        if p["vorlage"] == "podcast":
            p["liste"] = lies(p["folgen"])
            for f in p["liste"]:
                f["jahr"], f["nr"] = map(int, re.search(r"(\d{4})-kw(\d\d)", f["datei"]).groups())
                f["id"] = f"{f['jahr']}-kw{f['nr']:02}"
                f["url"] = f"{p['id']}/{f['id']}.html"
            p["liste"].sort(key=lambda f: (f["jahr"], f["nr"]), reverse=True)
    return kategorien, projekte


# ---------- Bausteine ----------

def motivbild(p, wurzel="", klasse="karte-bild"):
    """Kupferstich, darunter die gemalte Fassung für den Röntgenblick (js/linse.js). Ohne Bild das einfache Zeichen."""
    if p.get("bild"):
        def img(name, art):
            return f'<img class="{art}" src="{wurzel}bilder/{name}.webp" width="720" height="576" alt="">'
        return f'<span class="{klasse} motiv">{img(p["bild"] + "-stich", "stich")}{img(p["bild"], "gemalt")}</span>'
    return p["motiv"].replace("<svg ", f'<svg class="{klasse}" ', 1)


def karte(p, zusatz=False, w="", vor=""):
    stand = f'<small>{e(p["stand"])}</small>' if zusatz else ""
    return f"""<a class="karte karte-{p["farbe"]}{" neigt" if zusatz else ""}" href="{w}{p["id"]}.html">
{motivbild(p, w)}
<span class="karte-text">{f"<small>{vor}</small>" if vor else ""}<strong>{e(p.get("trennung", p["titel"]).replace("|", "\u00ad"))}</strong><span>{e(p["karte"])}</span>{stand}</span>
</a>"""


def spielkarte(farbe, url, bild, titel, text):
    """Karte auf dem Tisch der Startseite: Schatten, Kartondicke, Vorder- und Rückseite."""
    return f"""<a class="karte karte-{farbe}" href="{url}">
<span class="schatten"></span>
<span class="koerper"><span class="lage"></span><span class="lage"></span><span class="lage"></span>
<span class="vorn">
{bild}
<span class="karte-text"><strong>{e(titel)}</strong><span>{e(text)}</span></span>
<span class="glanz"></span>
</span>
<span class="hinten" aria-hidden="true"><span class="muster"><b>KI</b></span></span>
</span>
</a>"""


def tischkarte(p):
    return spielkarte(p["farbe"], f"{p['id']}.html", motivbild(p), p.get("trennung", p["titel"]).replace("|", "\u00ad"), p["karte"])


KARTE_ICH = ("lila", "ueber-mich.html", '<span class="karte-foto motiv"><span class="gemalt"></span><img src="bilder/andreas.webp" width="546" height="568" alt=""></span>',
             "Über mich", "Wer hier die Karten mischt.")


def hand(projekte):
    """Alle laufenden Projekte, zuerst die mit „startseite“. Ist noch Platz, kommt die Karte „Über mich“ dazu."""
    k = [tischkarte(p) for p in sorted((p for p in projekte if not p.get("archiv")), key=lambda p: p.get("startseite", 99))]
    return "\n".join(k + [spielkarte(*KARTE_ICH)] if len(k) < KARTEN_START else k)


def uebersicht(kategorien, projekte):
    teile = []
    for k in kategorien.values():
        karten = [karte(p, True) for p in projekte if p["kategorie"] == k["id"] and not p.get("archiv")]
        if karten:
            teile.append(f"""<section class="kategorie" id="{k["id"]}">
<h2 class="gross">{e(k["titel"])}</h2>
<p>{e(k["text"])}</p>
<div class="auslage">
{chr(10).join(karten)}
</div>
</section>""")
    alt = [p for p in projekte if p.get("archiv")]
    if alt:
        zeilen = "\n".join(f'<li><a href="{p["id"]}.html"><b>{e(p["titel"])}</b><small>{e(p["karte"])}</small></a></li>' for p in alt)
        teile.append(f'<section class="kategorie" id="archiv">\n<h2 class="gross">Archiv</h2>\n<p>Abgeschlossene Projekte, die nicht mehr gepflegt werden.</p>\n<ul class="zeilen">\n{zeilen}\n</ul>\n</section>')
    return "\n".join(teile)


def buehne(farbe, zurueck, titel, lead, klein="", rechts="", bild=""):
    """Die gewählte Karte, vergrößert auf dem Filztisch."""
    ziel, text = zurueck
    return f"""<section class="buehne buehne-{farbe}">
<div class="buehne-karte">
{bild}
<p class="zurueck"><a href="{ziel}"><span aria-hidden="true">←</span> {e(text)}</a></p>
<h1>{e(titel)}</h1>
<p class="lead">{e(lead)}</p>
{f'<p class="klein">{e(klein)}</p>' if klein else ""}
</div>
{rechts}
</section>"""


def naechstes(projekte, p):
    """Am Ende jeder Projektseite: das nächste laufende Projekt, nach dem letzten wieder das erste. Schmal als Karte, am PC als Knopf in der Fußzeile."""
    laufend = [x for x in projekte if not x.get("archiv")]
    n = laufend[(laufend.index(p) + 1) % len(laufend)] if p in laufend else laufend[0]
    if n is p:
        return ""
    return f"""<nav class="naechstes" aria-label="Nächstes Projekt">
<div class="auslage">
{karte(n, vor="Nächstes Projekt")}
</div>
<a class="naechstes-knopf" href="{n["id"]}.html">Nächstes Projekt: <b>{e(n["titel"])}</b> <span aria-hidden="true">→</span></a>
</nav>"""


def sekunden(dauer):
    m, s = dauer.split(":")
    return int(m) * 60 + int(s)


def spieler(p, f, w=""):
    """Ohne JavaScript bleibt der Player des Browsers sichtbar."""
    kapitel = e(json.dumps(f.get("kapitel", []), ensure_ascii=False, separators=(",", ":")))
    return f"""<div class="spieler" data-folge="{f["id"]}" data-titel="{e(f["titel"])}" data-url="{f["url"]}" data-sendung="{e(p["sendung"])}" data-dauer="{sekunden(f["dauer"])}" data-welle="{f.get("welle", "")}" data-kapitel="{kapitel}">
<audio controls preload="none" src="{w}audio/{e(f["datei"])}" data-datei="{e(f["datei"])}" aria-label="Folge KW {f["kw"]} anhören"></audio>
<p class="audio-fehler" hidden>Das Audio konnte nicht geladen werden. Bitte lade die Seite neu.</p>
<p class="ki">{e(p["stimmen"])}</p>
</div>"""


def artikel(f, stufe="h3", anker=""):
    absaetze = "\n".join(f'<{stufe} id="{anker}abschnitt-{i}">{e(t)}</{stufe}>\n<p>{e(x)}</p>' for i, (t, x) in enumerate(f["abschnitte"], 1))
    quellen = "\n".join(f'<li><a href="{e(u)}" rel="noopener">{e(t)}</a>, {e(q)}</li>' for t, q, u in f["quellen"])
    return f'<div class="artikel">\n{absaetze}\n<{stufe}>Quellen</{stufe}>\n<ul>\n{quellen}\n</ul>\n</div>'


def hinweis(f):
    return f'<p class="hinweis">{e(f["hinweis"])}</p>' if f.get("hinweis") else ""


def meta(f):
    return f'{e(f["datum"])}, {e(f["dauer"])} Minuten'


def zuletzt(projekte):
    """Startseite: je Sendung nur eine Textzeile zur neuesten Folge, damit keine Sendung heraussticht."""
    zeilen = []
    for p in sorted((p for p in projekte if p.get("startseite") and not p.get("archiv")), key=lambda p: p["startseite"]):
        titel, url = ((p["liste"][0]["titel"], p["liste"][0]["url"]) if p.get("liste") else
                      (p["suche"][0]["t"], p["suche"][0]["u"]) if p.get("suche") else (None, None))
        if titel:
            zeilen.append(f'<li><a href="{url}"><span>{e(p["titel"])}</span> {e(titel)}</a></li>')
    return "<ul>\n" + "\n".join(zeilen) + "\n</ul>"


def folge(p, f, stufe="h2", offen=False):
    unten = f'<details{" open" if offen else ""}>\n<summary>Artikel lesen</summary>\n{artikel(f, anker=f["id"] + "-")}\n</details>'
    return f"""<article class="folge" id="{f["id"]}">
<div class="folge-kopf">
<p class="kw"><span>KW</span>{f["kw"]}</p>
<div>
<{stufe} class="folge-titel"><a href="{f["url"]}">{e(f["titel"])}</a></{stufe}>
<p class="meta">{meta(f)}</p>
</div>
</div>
<p>{e(f["kurz"])}</p>
{hinweis(f)}
{spieler(p, f)}
{unten}
</article>"""


def folgenliste(liste):
    """Auswahl neben der Folge. Nur am PC sichtbar, schmal stehen die Folgen untereinander."""
    zeilen = "\n".join(f'<li><a href="{f["url"]}" data-folge="{f["id"]}"><span>KW {f["kw"]}</span><b>{e(f["titel"])}</b></a></li>' for f in liste)
    return f'<ul class="folgenliste" id="folgenliste">\n{zeilen}\n</ul>'


def folgen_archiv(liste):
    if not liste:
        return ""
    teile = []
    for i, (jahr, fs) in enumerate(groupby(liste, key=lambda f: f["jahr"])):
        fs = list(fs)
        zeilen = "\n".join(f'<li><a href="{f["url"]}"><span>KW {f["kw"]}</span><b>{e(f["titel"])}</b><small>{meta(f)}</small></a></li>' for f in fs)
        teile.append(f'<details{" open" if i == 0 else ""}>\n<summary>{jahr}, {len(fs)} {"Folge" if len(fs) == 1 else "Folgen"}</summary>\n<ul class="zeilen">\n{zeilen}\n</ul>\n</details>')
    return '<section class="folgen archiv" id="archiv">\n<h2 class="gross">Ältere Folgen</h2>\n' + "\n".join(teile) + "\n</section>"


# ---------- Projektseiten ----------

def projektseite(p, kategorien, projekte):
    zurueck = (f"projekte.html#{p['kategorie']}", "Projekte: " + kategorien[p["kategorie"]]["titel"])
    rechts = ""
    datei = Q / "seiten" / f"{p['id']}.html"
    inhalt = datei.read_text(encoding="utf-8").strip() if datei.exists() else ""
    # Eine Inhaltsdatei kann das Motiv in der Bühne durch etwas Eigenes ersetzen
    inhalt = schichten.einsetzen(inhalt)
    m = re.match(r"<!-- Bühne -->\n(.*?)<!-- Ende Bühne -->\n", inhalt, re.S)
    if m:
        rechts, inhalt = m[1].rstrip(), inhalt[m.end():]
    if p["vorlage"] == "podcast":
        aktuell, alt = p["liste"][:FOLGEN_AKTUELL], p["liste"][FOLGEN_AKTUELL:]
        rechts += "\n" + folgenliste(p["liste"])
        inhalt += '\n<section class="folgen" aria-label="Aktuelle Folgen">\n' + "\n".join(folge(p, f, offen=i == 0) for i, f in enumerate(aktuell)) + "\n</section>\n" + folgen_archiv(alt)
    elif p["vorlage"] == "beschreibung":
        inhalt = inhalt if m else f'<section class="text">\n{inhalt}\n</section>'
    klasse = p["farbe"] + (" buehne-offen" if p["id"] == "weltlage" else "")
    return buehne(klasse, zurueck, p["titel"], p["lead"], p.get("klein", ""), rechts, motivbild(p, klasse="buehne-bild")) + "\n" + inhalt.strip() + "\n" + naechstes(projekte, p)


def folgenseite(p, i):
    liste, f = p["liste"], p["liste"][i]
    nachbarn = "".join(
        f'<a class="nachbar" rel="{rel}" href="{n["id"]}.html"><small>{text}</small><b>{e(n["titel"])}</b></a>'
        for rel, text, n in (("prev", "Ältere Folge", liste[i + 1] if i + 1 < len(liste) else None), ("next", "Neuere Folge", liste[i - 1] if i else None)) if n)
    nachbarn = f'<nav class="nachbarn" aria-label="Weitere Folgen">{nachbarn}</nav>'
    kopf = buehne(p["farbe"], (f"../{p['id']}.html", p["titel"]), f["titel"], f["kurz"], f"KW {f['kw']}, {meta(f)}", bild=motivbild(p, "../", "buehne-bild"))
    return f"""{kopf}
<article class="text einzelfolge">
{hinweis(f)}
{spieler(p, f, "../")}
{artikel(f, "h2")}
</article>
{nachbarn}"""


# ---------- Seite schreiben ----------

def linkvorschau(pfad, titel, beschreibung, bild="vorschau"):
    alt = "Power BI Update: Podcast und kurze Artikel" if bild == "vorschau-power-bi" else "KI-Werkstatt: Mit KI gebaut"
    werte = {
        "og:type": "website", "og:locale": "de_DE", "og:site_name": "KI-Werkstatt",
        "og:title": titel, "og:description": beschreibung, "og:url": ADRESSE + ("" if pfad == "index.html" else pfad),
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


def schreibe(pfad, titel, beschreibung, inhalt, skripte=(), aktiv="", klasse="", vorschau="", robots=""):
    # Die Fehlerseite erscheint unter beliebigen Adressen und braucht deshalb absolute Pfade
    w = urlparse(ADRESSE).path if pfad == "404.html" else "../" * pfad.count("/")
    s = (Q / "vorlage.html").read_text(encoding="utf-8")
    for n in ("index", "projekte", "ueber-mich"):
        s = s.replace(f"{{{{nav_{n}}}}}", ' aria-current="page"' if f"{n}.html" == pfad else ' aria-current="true"' if n == aktiv else "")
    for k, v in {"titel": e(titel), "beschreibung": e(beschreibung), "klasse": klasse, "linkvorschau": vorschau, "robots": robots,
                 "themenfarbe": "#17312f",
                 "skripte": "".join(f'<script src="{w}js/{j}.js"></script>\n' for j in [*skripte, *(["linse"] if 'class="gemalt"' in inhalt else [])]), "inhalt": inhalt, "wurzel": w}.items():
        s = s.replace(f"{{{{{k}}}}}", v)
    assert "{{" not in s, f"{pfad}: Platzhalter übrig"
    (ZIEL / pfad).parent.mkdir(exist_ok=True)
    (ZIEL / pfad).write_text(s, encoding="utf-8", newline="\n")


def suchdaten(projekte):
    """Alles, was die Suche findet: Seiten, Projekte, Folgen und einzelne Artikelabschnitte."""
    d = [{"a": "Projekt", "t": p["titel"], "x": p["beschreibung"], "u": f"{p['id']}.html"} for p in projekte]
    d += [{"a": "Seite", "t": t.split(":")[0], "x": b, "u": f"{n}.html"} for n, (t, b, _) in FEST.items() if n not in ("404", "index")]
    for p in projekte:
        d += p.get("suche", [])   # Folgen oder Seiten außerhalb des Bauskripts, z. B. der Weltlage-Atlas
        for f in p.get("liste", []):
            d.append({"a": f"Folge KW {f['kw']} {f['jahr']}", "t": f["titel"], "x": f["kurz"], "u": f["url"]})
            d += [{"a": f"Artikel KW {f['kw']} {f['jahr']}", "t": t, "x": x, "u": f"{f['url']}#abschnitt-{i}"} for i, (t, x) in enumerate(f["abschnitte"], 1)]
    return "// Erzeugt von quelle/bauen.py\nwindow.SUCHDATEN = " + json.dumps(d, ensure_ascii=False, indent=0) + ";\n"


def main():
    kategorien, projekte = lade()
    angaben, soll = lies_angaben(), set()
    for name, (titel, beschreibung, skripte) in FEST.items():
        inhalt = (Q / "seiten" / f"{name}.html").read_text(encoding="utf-8").strip()
        inhalt = inhalt.replace("{{hand}}", hand(projekte)).replace("{{uebersicht}}", uebersicht(kategorien, projekte))
        inhalt = inhalt.replace("{{neueste}}", zuletzt(projekte))
        if name == "404":
            inhalt = inhalt.replace("{{projektkarten}}", "\n".join(karte(p, w=urlparse(ADRESSE).path) for p in projekte if not p.get("archiv")))
        ohne = name in OHNE_VORSCHAU
        schreibe(f"{name}.html", titel, beschreibung, angaben_einsetzen(inhalt, angaben), skripte, klasse=f"seite-{name}" + (" einseitig" if name in EINSEITIG else ""),
                 vorschau="" if ohne else linkvorschau(f"{name}.html", titel, beschreibung),
                 robots='\n<meta name="robots" content="noindex">' if ohne else "")
    for p in projekte:
        bild, titel = p.get("vorschaubild", "vorschau"), f"{p['titel']}: KI-Werkstatt"
        skripte = p.get("skripte", []) + (["config", "player"] if p["vorlage"] == "podcast" else [])
        schreibe(f"{p['id']}.html", titel, p["beschreibung"], projektseite(p, kategorien, projekte), skripte, "projekte",
                 f"projekt vorlage-{p['vorlage']} seite-{p['id']}" + (" einseitig" if p["vorlage"] == "podcast" or p.get("einseitig") else ""), linkvorschau(f"{p['id']}.html", titel, p["beschreibung"], bild))
        for i, f in enumerate(p.get("liste", [])):
            soll.add(f["url"])
            titel = f"{f['titel']}: {p['titel']}"
            schreibe(f["url"], titel, f["kurz"], folgenseite(p, i), ["config", "player", "blaettern"], "projekte", "folgenseite einseitig",
                     linkvorschau(f["url"], titel, f["kurz"], bild))
            if not (ZIEL / "audio" / f["datei"]).exists():
                print("Hinweis: nicht im Repo:", f["datei"])
    (ZIEL / "js" / "suchdaten.js").write_text(suchdaten(projekte), encoding="utf-8", newline="\n")

    print(f"{len(FEST)} feste Seiten, {len(projekte)} Projekte, {len(soll)} Folgen gebaut.")
    for p in projekte:
        for x in (ZIEL / p["id"]).glob("*.html"):
            if f"{p['id']}/{x.name}" not in soll:
                print("Hinweis: Seite ohne Folge, bitte prüfen:", f"{p['id']}/{x.name}")
    mb = sum(x.stat().st_size for x in (ZIEL / "audio").glob("*")) / 1e6
    if mb > AUDIO_WARNUNG:
        print(f"Achtung, {mb:.0f} MB Audio im Repo. Zeit für einen anderen Speicher, siehe README.")
    fehlt = [f for f in FELDER if not angaben.get(f)]
    print("Achtung, Impressum unvollständig: " + ", ".join(fehlt) if fehlt else "Impressum und Datenschutz sind ausgefüllt.")


if __name__ == "__main__":
    main()
