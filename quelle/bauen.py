"""Baut die Website aus quelle/projekte.json, quelle/seiten, den Folgen und quelle/vorlage.html.

Aufruf im Hauptordner:  python quelle/bauen.py

Ebenen: Startseite (zwei Bereiche mit je zwei Karten) > Bereich "Allgemein" oder "Power BI" > Projektseite > Folge.
Ein neues Projekt braucht einen Eintrag in projekte.json, ein Motiv und je nach Vorlage eine Inhaltsdatei.

Sprachen: Deutsch liegt im Hauptordner, Englisch unter en/. Die Übersetzungen stehen in quelle/en (feste Texte, Seiten,
Skripte) und bei Projekten und Folgen im Feld "en". Fehlt eine Übersetzung, bricht der Bau ab.
"""
import html
import json
import re
import sys
from datetime import date
from itertools import groupby
from pathlib import Path
from urllib.parse import urlparse

import fristen
import netz
import schichten
import sprache
import stellen
import stempel
import werkstatt
from sprache import T

Q = Path(__file__).resolve().parent
ZIEL = Q.parent
e = html.escape

# Öffentliche Adresse, für Linkvorschau und Fehlerseite. Bei einer eigenen Domain hier ändern.
ADRESSE = "https://andizzcorleone.github.io/ki-werkstatt/"
KARTEN_JE_BEREICH = 2 # so viele Karten zeigt die Startseite je Bereich, der Rest steht auf der Bereichsseite
WINTER = date.today().month in (12, 1, 2, 3, 4)   # in der Skisaison gilt „startseite_winter“ aus projekte.json vor „startseite“
FOLGEN_AKTUELL = 5    # so viele Folgen stehen mit Player auf der Projektseite, der Rest im Archiv
AUDIO_WARNUNG = 500   # MB, ab hier sollte das Audio umziehen (GitHub Pages erlaubt 1 GB)
VORLAGEN = ("podcast", "anwendung", "beschreibung")

ANGABEN = Q / "angaben.json"  # persönliche Angaben, nicht eingecheckt
FELDER = {
    "name": "[Vorname Nachname]", "strasse": "[Straße und Hausnummer]", "ort": "[PLZ und Ort]",
    "telefon": "[Telefonnummer]", "email": "[E-Mail-Adresse]", "mailanbieter": "[E-Mail-Anbieter]",
}
# Freiwillige Unterstützung: Steht in angaben.json unter "paypal" ein PayPal.me-Name, gibt es die Seite und die Links dorthin, sonst nichts davon.
PAYPAL = re.compile(r"[A-Za-z0-9]{1,20}")
ENTWURF = '<p class="hinweis">Entwurf mit Platzhaltern. Noch nicht veröffentlichen.</p>\n'

# Feste Seiten: Titel, Beschreibung, Skripte. Projekte stehen in projekte.json.
FEST = {
    "index": ("KI-Werkstatt: Projekte zum Hören und Ausprobieren", "Podcasts, kleine Anwendungen und andere Projekte, mit KI gebaut.", ["tisch", "intro"]),
    "allgemein": ("Allgemein: KI-Werkstatt", "Podcast zur Weltpolitik, Spiele und kleine Helfer, mit KI gebaut.", ["neigen", "uebersicht"]),
    "power-bi-projekte": ("Power BI: KI-Werkstatt", "Podcast, Fristenkalender und Lineage in 3D rund um Power BI und Microsoft Fabric.", ["neigen", "uebersicht"]),
    "projekte": ("Projekte: KI-Werkstatt", "Alle Projekte der KI-Werkstatt, getrennt nach Allgemein und Power BI.", ["neigen", "uebersicht"]),
    "ueber-mich": ("Über mich: Andreas und die KI-Werkstatt", "Wer hinter der KI-Werkstatt steckt: Power BI, Fabric und KI-Projekte nach Feierabend.", ["neigen"]),
    "impressum": ("Impressum: KI-Werkstatt", "Impressum", []),
    "datenschutz": ("Datenschutz: KI-Werkstatt", "Datenschutzerklärung", []),
    "unterstuetzen": ("Unterstützen: KI-Werkstatt", "Freiwillig über PayPal.me unterstützen und sehen, was die Podcasts kosten.", []),
    "community-deck": ("Community-Deck: KI-Werkstatt", "Gestalte eine Karte und schick sie ein. 20 Plätze, kostenlos.", []),
    "mitmachen": ("Mitmachen: KI-Werkstatt", "Über Themen für neue Podcasts abstimmen und eine Nachricht schicken.", ["mitmachen"]),
    "fragen": ("Frag die Folgen: KI-Werkstatt", "Eine Frage stellen und genau die passenden Stellen aus allen Podcastfolgen hören.", ["stellen", "kugel", "fragen"]),
    "404": ("Seite nicht gefunden: KI-Werkstatt", "Seite nicht gefunden", []),
}
BEREICHE = ("allgemein", "power-bi-projekte")   # Menüpunkte und Seiten, gleich den Kategorien in projekte.json
EINSEITIG = ("index", *BEREICHE, "projekte", "ueber-mich", "impressum", "datenschutz", "unterstuetzen", "community-deck", "mitmachen", "fragen", "404")  # am PC genau ein Bildschirm
OHNE_VORSCHAU = ("impressum", "datenschutz", "404")


def lies(pfad):
    return json.loads((Q / pfad).read_text(encoding="utf-8"))


# ---------- Daten laden und prüfen ----------

def auf_englisch(d, was, felder):
    """Legt die englischen Felder über die deutschen."""
    en = d.pop("en", None)
    if sprache.IST == "de":
        return d
    for f in felder:
        if f in d and not (en or {}).get(f):
            sys.exit(f"Englische Fassung fehlt: {was}, Feld „{f}“")
    return {**d, **(en or {})}


def lade():
    daten = lies("projekte.json")
    daten["kategorien"] = [auf_englisch(k, k["id"], ("titel", "text")) for k in daten["kategorien"]]
    daten["projekte"] = [auf_englisch(p, p["id"], ("titel", "karte", "stand", "beschreibung", "lead", "klein", "stimmen")) for p in daten["projekte"]]
    for p in daten["projekte"]:
        if p.get("suche"):
            p["suche"] = [auf_englisch(s, s["t"], ("a", "t", "x")) for s in p["suche"]]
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
    if sum(bool(p.get("neu")) for p in projekte) > 1:
        fehler.append("„neu“ darf nur bei einem Projekt stehen")
    if fehler:
        sys.exit("Bitte in quelle/projekte.json korrigieren:\n  " + "\n  ".join(fehler))
    for p in projekte:
        p["farbe"] = kategorien[p["kategorie"]]["farbe"]
        p["motiv"] = (Q / "motive" / f"{p['motiv']}.svg").read_text(encoding="utf-8").strip()
        if p["vorlage"] == "podcast":
            p["liste"] = []
            for f in lies(p["folgen"]):
                ton = "datei" in f.get("en", {})   # gibt es die Folge auch englisch gesprochen?
                g = auf_englisch(f, f"{p['id']} KW {f['kw']}", ("titel", "kurz", "abschnitte", "hinweis"))
                g["deutscher_ton"] = sprache.IST == "en" and not ton
                g["datum"], g["schluessel"] = sprache.datum(g["datum"]), f["datei"]
                g["kapitel"] = [[s, T(n)] for s, n in g.get("kapitel", [])] if not ton or sprache.IST == "de" else g["kapitel"]
                p["liste"].append(g)
            for f in p["liste"]:
                f["jahr"], f["nr"] = map(int, re.search(r"(\d{4})-kw(\d\d)", f["schluessel"]).groups())
                f["id"] = f"{f['jahr']}-kw{f['nr']:02}"
                f["url"] = f"{p['id']}/{f['id']}.html"
            p["liste"].sort(key=lambda f: (f["jahr"], f["nr"]), reverse=True)
    return kategorien, projekte


# ---------- Bausteine ----------

def stich(p, wurzel="", klasse="", breite="17rem", spaeter=False):
    """Kupferstich in drei Größen (quelle/leichter.py), der Browser nimmt die passende. breite: Anzeigebreite für sizes. spaeter: erst laden, wenn das Bild in die Nähe kommt."""
    b = f"{wurzel}bilder/{p['bild']}-stich"
    return (f'<img{f' class="{klasse}"' if klasse else ""} src="{b}.webp" srcset="{b}-400.webp 400w, {b}-560.webp 560w, {b}.webp 720w" sizes="{breite}" width="720" height="576" alt=""{" loading=\"lazy\"" if spaeter else ""}>')


def motivbild(p, wurzel="", klasse="karte-bild", breite="(max-width: 51.99rem) 13rem, 18rem", spaeter=False):
    """Kupferstich, darunter die gemalte Fassung für den Röntgenblick. Sie lädt erst, wenn sich ein Zeiger meldet (js/linse.js). Ohne Bild das einfache Zeichen."""
    if p.get("bild"):
        gemalt = f'<img class="gemalt" data-src="{wurzel}bilder/{p["bild"]}.webp" width="720" height="576" alt="">'
        return f'<span class="{klasse} motiv">{stich(p, wurzel, "stich", breite, spaeter)}{gemalt}</span>'
    return p["motiv"].replace("<svg ", f'<svg class="{klasse}" ', 1)


def drehbild(p):
    """Projektseite: der Gegenstand aus dem Intro zum Drehen (js/drehen.js, Bilder aus quelle/intro/blender/gegenstand.py)."""
    g = p.get("gegenstand")
    if not g:
        return motivbild(p, klasse="buehne-bild")
    b = f"bilder/dreh-{g}"
    return (f'<span class="buehne-bild dreh" data-dreh="{g}" role="slider" tabindex="0" aria-orientation="horizontal" aria-label="{T(g.capitalize() + " drehen")}" aria-valuemin="0" aria-valuemax="350" aria-valuenow="0">'
            f'<img src="{b}-1.webp" width="448" height="448" alt="" draggable="false"><span class="dreh-bild"></span>'
            '<svg class="dreh-zeichen" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12c0-2.2 4-4 9-4s9 1.8 9 4-4 4-9 4M12 16l3-3M12 16l3 3"/></svg></span>')


def neu_marke(p):
    """Kleines „Neu“ auf der Karte, gesetzt mit "neu": true in projekte.json."""
    return f'<span class="neu-marke">{T("Neu")}</span>' if p.get("neu") else ""


def karte(p, zusatz=False, w="", vor=""):
    stand = f'<small>{e(p["stand"])}</small>' if zusatz else ""
    return f"""<a class="karte karte-{p["farbe"]}{" neigt" if zusatz else ""}" href="{w}{p["id"]}.html">
{motivbild(p, w, breite="(max-width: 51.99rem) 36vw, 18rem", spaeter=True)}{neu_marke(p) if zusatz else ""}
<span class="karte-text">{f"<small>{vor}</small>" if vor else ""}<strong>{e(p.get("trennung", p["titel"]).replace("|", "\u00ad"))}</strong><span>{e(p["karte"])}</span>{stand}</span>
</a>"""


def spielkarte(farbe, url, bild, titel, text, marke="", platz=0):
    """Karte auf dem Tisch der Startseite: Schatten, Kartondicke, Vorder- und Rückseite."""
    return f"""<a class="karte karte-{farbe}{f" platz-{platz}" if platz else ""}" href="{url}">
<span class="schatten"></span>
<span class="koerper"><span class="lage"></span><span class="lage"></span><span class="lage"></span>
<span class="vorn">
{bild}{marke}
<span class="karte-text"><strong>{e(titel)}</strong><span>{e(text)}</span></span>
<span class="glanz"></span>
</span>
<span class="hinten" aria-hidden="true"><span class="muster"><b>KI</b></span></span>
</span>
</a>"""


def neuester_ton(p):
    """Neueste Folge einer Sendung als Daten für den Abspielknopf, None ohne Folgen."""
    if p.get("liste"):
        f = p["liste"][0]
        return {"id": f["id"], "titel": f["titel"], "url": f["url"], "datei": ("" if sprache.IST == "de" else "../") + "audio/" + f["datei"], "dauer": sekunden(f["dauer"])}
    return schichten.neueste_folge() if p["id"] == "weltlage" else None


def ton_daten(ton):
    return e(json.dumps(ton, ensure_ascii=False, separators=(",", ":")))


KARTE_ICH = ("lila", "ueber-mich.html", '<span class="karte-foto motiv"><span class="gemalt"></span><img src="bilder/andreas.webp" width="546" height="568" alt=""></span>',
             "Über mich", "Wer hier die Karten mischt.")


def hand(kategorien, projekte):
    """Startseite: je Bereich ein Feld mit der neuesten Folge und zwei Karten, dazu der Weg zu allen. Zuerst liegt die Sendung, dann was in projekte.json unter „startseite“ vorn steht."""
    teile, platz = [], 0
    for i, k in enumerate(kategorien.values(), 1):
        da = sorted((p for p in projekte if p["kategorie"] == k["id"] and not p.get("archiv")), key=lambda p: (not neuester_ton(p), (WINTER and p.get("startseite_winter")) or p.get("startseite", 99)))
        p, ton = da[0], neuester_ton(da[0])
        neu = f'<p class="bereich-neu"><a class="sp-play" href="{ton["url"]}" data-hoeren="{ton_daten(ton)}" aria-label="{e(p["titel"])}{T(" anhören")}">{PLAY}</a><a href="{ton["url"]}"><small>{T("Neueste Folge")}</small>{e(ton["titel"])}</a></p>' if ton else ""
        teile.append(f'<span class="feld feld-{i} feld-{k["farbe"]}" aria-hidden="true"></span>\n<div class="bereich bereich-{i}">\n<h2><a href="{k["id"]}.html">{e(k["titel"])}</a></h2>\n<a class="bereich-alle" href="{k["id"]}.html" aria-label="{e(k["titel"])}: {T("Alle {} ansehen").format(len(da))}">{T("Alle {} ansehen").format(len(da))} <span aria-hidden="true">→</span></a>\n{neu}\n</div>')
        for x in da[:KARTEN_JE_BEREICH]:
            platz += 1
            teile.append(spielkarte(x["farbe"], f"{x['id']}.html", motivbild(x, spaeter=True), x.get("trennung", x["titel"]).replace("|", "\u00ad"), x["karte"], neu_marke(x), platz))
    # Die fünfte Karte wartet neben dem Tisch: für das Ende des Intros und für das Kartenhaus
    return "\n".join(teile + [spielkarte(*KARTE_ICH[:3], T(KARTE_ICH[3]), T(KARTE_ICH[4]), platz=5)])


def uebersicht(kategorien, projekte, nur=""):
    """Alle Bereiche untereinander, mit „nur“ ein einzelner ohne eigene Überschrift."""
    teile = []
    for k in kategorien.values():
        if nur and k["id"] != nur:
            continue
        karten = [karte(p, True) for p in projekte if p["kategorie"] == k["id"] and not p.get("archiv")]
        if karten:
            teile.append(f"""<section class="kategorie" id="{k["id"]}">
{"" if nur else f'<h2 class="gross">{e(k["titel"])}</h2>{chr(10)}<p>{e(k["text"])}</p>{chr(10)}'}<div class="auslage">
{chr(10).join(karten)}
</div>
</section>""")
    alt = [p for p in projekte if p.get("archiv")]
    if alt and not nur:
        zeilen = "\n".join(f'<li><a href="{p["id"]}.html"><b>{e(p["titel"])}</b><small>{e(p["karte"])}</small></a></li>' for p in alt)
        teile.append(f'<section class="kategorie" id="archiv">\n<h2 class="gross">' + T("Archiv") + '</h2>\n<p>' + T("Abgeschlossene Projekte, die nicht mehr gepflegt werden.") + f'</p>\n<ul class="zeilen">\n{zeilen}\n</ul>\n</section>')
    return "\n".join(teile)


def buehne(farbe, zurueck, titel, lead, klein="", rechts="", bild="", weg=""):
    """Die gewählte Karte, vergrößert auf dem Filztisch."""
    ziel, text = zurueck
    return f"""<section class="buehne buehne-{farbe}">
<div class="buehne-karte">
{bild}
<p class="zurueck"><a href="{ziel}"><span aria-hidden="true">←</span> {e(text)}</a></p>
<h1>{e(titel)}</h1>
<p class="lead">{e(lead)}</p>
{f'<p class="klein">{e(klein)}</p>' if klein else ""}{weg}
</div>
{rechts}
</section>"""


def naechstes(projekte, p):
    """Am Ende jeder Projektseite: das nächste laufende Projekt im selben Bereich, nach dem letzten wieder das erste. Schmal als Karte, am PC als Knopf in der Fußzeile."""
    laufend = [x for x in projekte if not x.get("archiv") and x["kategorie"] == p["kategorie"]]
    n = laufend[(laufend.index(p) + 1) % len(laufend)] if p in laufend else laufend[0]
    if n is p:
        return ""
    return f"""<nav class="naechstes" aria-label="{T("Nächstes Projekt")}">
<div class="auslage">
{karte(n, vor=T("Nächstes Projekt"))}
</div>
<a class="naechstes-knopf" href="{n["id"]}.html">{T("Nächstes Projekt")}: <b>{e(n["titel"])}</b> <span aria-hidden="true">→</span></a>
</nav>"""


def sekunden(dauer):
    m, s = dauer.split(":")
    return int(m) * 60 + int(s)


def spieler(p, f, w=""):
    """Ohne JavaScript bleibt der Player des Browsers sichtbar."""
    kapitel = e(json.dumps(f.get("kapitel", []), ensure_ascii=False, separators=(",", ":")))
    return f"""<div class="spieler" data-folge="{f["id"]}" data-titel="{e(f["titel"])}" data-url="{f["url"]}" data-sendung="{e(p["sendung"])}" data-dauer="{sekunden(f["dauer"])}" data-welle="{f.get("welle", "")}" data-kapitel="{kapitel}">
<audio controls preload="none" src="{w}audio/{e(f["datei"])}" data-datei="{e(f["datei"])}" aria-label="{T("Folge KW {} anhören").format(f["kw"])}"></audio>
<p class="audio-fehler" hidden>{T("Das Audio konnte nicht geladen werden. Bitte lade die Seite neu.")}</p>
<p class="ki">{e(p["stimmen"])}{" This episode is in German." if f["deutscher_ton"] else ""}{f' <a href="{w}unterstuetzen.html">{T("Podcast unterstützen")}</a>' if paypal() else ""} <a href="{w}fragen.html">{T("Frag die Folgen")}</a> <a href="{w}{p["id"]}/feed.xml">{T("RSS-Feed")}</a>{f' <a href="{w}fristen.html">{T("Fristenkalender")}</a>' if p["id"] == "power-bi" else ""}{werkstatt.themenlink(p["sendung"], lies_angaben().get("email", ""))}</p>
</div>"""


def artikel(f, stufe="h3", anker=""):
    absaetze = "\n".join(f'<{stufe} id="{anker}abschnitt-{i}">{e(t)}</{stufe}>\n<p>{e(x)}</p>' for i, (t, x) in enumerate(f["abschnitte"], 1))
    quellen = "\n".join(f'<li><a href="{e(u)}" rel="noopener">{e(t)}</a>, {e(q)}</li>' for t, q, u in f["quellen"])
    return f'<div class="artikel">\n{absaetze}\n<{stufe}>{T("Quellen")}</{stufe}>\n<ul>\n{quellen}\n</ul>\n</div>'


def hinweis(f):
    return f'<p class="hinweis">{e(f["hinweis"])}</p>' if f.get("hinweis") else ""


def meta(f):
    return f'{e(f["datum"])}, {e(f["dauer"])} {T("Minuten")}'


PLAY = schichten.PLAY


def folge(p, f, stufe="h2", offen=False):
    unten = f'<details{" open" if offen else ""}>\n<summary>{T("Artikel lesen")}</summary>\n{artikel(f, anker=f["id"] + "-")}\n</details>'
    return f"""<article class="folge" id="{f["id"]}">
<div class="folge-kopf">
<p class="kw"><span>{T("KW")}</span>{f["kw"]}</p>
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
    zeilen = "\n".join(f'<li><a href="{f["url"]}" data-folge="{f["id"]}"><span>{T("KW")} {f["kw"]}</span><b>{e(f["titel"])}</b></a></li>' for f in liste)
    return f'<ul class="folgenliste" id="folgenliste">\n{zeilen}\n</ul>'


def folgen_archiv(liste):
    if not liste:
        return ""
    teile = []
    for i, (jahr, fs) in enumerate(groupby(liste, key=lambda f: f["jahr"])):
        fs = list(fs)
        zeilen = "\n".join(f'<li><a href="{f["url"]}"><span>{T("KW")} {f["kw"]}</span><b>{e(f["titel"])}</b><small>{meta(f)}</small></a></li>' for f in fs)
        teile.append(f'<details{" open" if i == 0 else ""}>\n<summary>{jahr}, {len(fs)} {T("Folge") if len(fs) == 1 else T("Folgen")}</summary>\n<ul class="zeilen">\n{zeilen}\n</ul>\n</details>')
    return '<section class="folgen archiv" id="archiv">\n<h2 class="gross">' + T("Ältere Folgen") + '</h2>\n' + "\n".join(teile) + "\n</section>"


# ---------- Projektseiten ----------

def projektseite(p, kategorien, projekte):
    zurueck = (f"{p['kategorie']}.html", kategorien[p["kategorie"]]["titel"])
    rechts = ""
    inhalt = sprache.seite(p["id"]) if (Q / "seiten" / f"{p['id']}.html").exists() else ""
    # Eine Inhaltsdatei kann das Motiv in der Bühne durch etwas Eigenes ersetzen
    inhalt = schichten.einsetzen(inhalt).replace("{{podcast-hilfe}}", (f'<br><a href="unterstuetzen.html">{T("Podcast unterstützen")}</a>' if paypal() else "") + f' <a href="fragen.html">{T("Frag die Folgen")}</a> <a href="weltlage/feed.xml">{T("RSS-Feed")}</a>' + werkstatt.themenlink("Weltlage", lies_angaben().get("email", "")))
    inhalt = netz.einsetzen(fristen.einsetzen(inhalt, projekte, ADRESSE))
    if "{{email}}" in inhalt:
        inhalt = angaben_einsetzen(inhalt, lies_angaben())
    m = re.match(r"<!-- Bühne -->\n(.*?)<!-- Ende Bühne -->\n", inhalt, re.S)
    if m:
        rechts, inhalt = m[1].rstrip(), inhalt[m.end():]
    if p["vorlage"] == "podcast":
        aktuell, alt = p["liste"][:FOLGEN_AKTUELL], p["liste"][FOLGEN_AKTUELL:]
        rechts += "\n" + folgenliste(p["liste"])
        inhalt += '\n<section class="folgen" aria-label="' + T("Aktuelle Folgen") + '">\n' + "\n".join(folge(p, f) for f in aktuell) + "\n</section>\n" + folgen_archiv(alt)
    elif p["vorlage"] == "beschreibung":
        inhalt = inhalt if m else f'<section class="text">\n{inhalt}\n</section>'
    klasse = p["farbe"] + (" buehne-offen" if p["id"] == "weltlage" else "")
    # Neutrales Zeichen statt Logo, reiner Link ohne eingebettete Inhalte
    apps = "".join(f'<a class="hoeren" href="{e(p[k])}" rel="noopener" aria-label="{e(T("Auf {} hören").format(name))}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M10 8.500l5.500 3.500-5.500 3.500z"/></svg>{name}</a>' for k, name in (("spotify", "Spotify"), ("apple", "Apple Podcasts")) if p.get(k))
    return buehne(klasse, zurueck, p["titel"], p["lead"], p.get("klein", ""), rechts, drehbild(p), f'\n<p class="bausatz-weg"><a href="bausatz/{p["id"]}.html"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-2-1.500-2 1.500-2-1.500-2 1.500-2-1.500L6 21zM9 8h6M9 12h6"/></svg>{T("Bausatz und Kassenzettel")}</a>{f'<span class="hoer-apps">{apps}</span>' if apps else ""}</p>') + "\n" + inhalt.strip() + "\n" + naechstes(projekte, p)


def folgenseite(p, i):
    liste, f = p["liste"], p["liste"][i]
    nachbarn = "".join(
        f'<a class="nachbar" rel="{rel}" href="{n["id"]}.html"><small>{text}</small><b>{e(n["titel"])}</b></a>'
        for rel, text, n in (("prev", T("Ältere Folge"), liste[i + 1] if i + 1 < len(liste) else None), ("next", T("Neuere Folge"), liste[i - 1] if i else None)) if n)
    nachbarn = f'<nav class="nachbarn" aria-label="{T("Weitere Folgen")}">{nachbarn}</nav>'
    kopf = buehne(p["farbe"], (f"../{p['id']}.html", p["titel"]), f["titel"], f["kurz"], f"{T('KW')} {f['kw']}, {meta(f)}", bild=motivbild(p, "../", "buehne-bild"))
    return f"""{kopf}
<article class="text einzelfolge">
{hinweis(f)}
{spieler(p, f, "../")}
{artikel(f, "h2")}
</article>
{nachbarn}"""


# ---------- Seite schreiben ----------

def linkvorschau(pfad, titel, beschreibung, bild="vorschau"):
    alt = T("Power BI Update: Podcast und kurze Artikel") if bild == "vorschau-power-bi" else T("KI-Werkstatt: Mit KI gebaut")
    unter = "" if sprache.IST == "de" else "en/"
    bild += "" if sprache.IST == "de" or bild.startswith("deck/") else "-en"
    werte = {
        "og:type": "website", "og:locale": T("de_DE"), "og:site_name": "KI-Werkstatt",
        "og:title": titel, "og:description": beschreibung, "og:url": ADRESSE + unter + ("" if pfad == "index.html" else pfad),
        "og:image": f"{ADRESSE}bilder/{bild}.jpg", "og:image:width": "1200", "og:image:height": "630", "og:image:alt": alt,
    }
    tags = "".join(f'\n<meta property="{k}" content="{e(v)}">' for k, v in werte.items())
    return tags + '\n<meta name="twitter:card" content="summary_large_image">'


def lies_angaben():
    return json.loads(ANGABEN.read_text(encoding="utf-8")) if ANGABEN.exists() else {}


def paypal():
    name = lies_angaben().get("paypal", "")
    if name and not PAYPAL.fullmatch(name):
        sys.exit("In quelle/angaben.json gehört unter „paypal“ nur der Name hinter paypal.me/, Buchstaben und Ziffern.")
    return name


def dienst():
    """Adresse des Mitmach-Dienstes aus angaben.json. Ohne sie gibt es weder die Seite „Mitmachen“ noch Links dorthin."""
    adresse = lies_angaben().get("dienst", "")
    if adresse and not re.fullmatch(r"https://[a-z0-9-]+(\.[a-z0-9-]+)+", adresse):
        sys.exit("In quelle/angaben.json gehört unter „dienst“ nur die Adresse, zum Beispiel https://werkstatt-dienst.name.workers.dev")
    return adresse


def feste_seiten():
    return {n: x for n, x in FEST.items() if (n != "unterstuetzen" or paypal()) and (n != "mitmachen" or dienst())}


def angaben_einsetzen(inhalt, angaben):
    inhalt = re.sub(r"<!-- PayPal -->(.*?)<!-- Ende PayPal -->", r"\1" if paypal() else "", inhalt, flags=re.S).replace("{{paypal}}", paypal())
    inhalt = re.sub(r"<!-- Dienst -->(.*?)<!-- Ende Dienst -->", r"\1" if dienst() else "", inhalt, flags=re.S)
    fertig = all(angaben.get(f) for f in FELDER)
    for f, platzhalter in FELDER.items():
        inhalt = inhalt.replace(f"{{{{{f}}}}}", e(angaben.get(f) or platzhalter))
    inhalt = inhalt.replace("{{tel}}", re.sub(r"[^+\d]", "", angaben.get("telefon", "").replace("(0)", "")))
    return inhalt.replace("{{entwurf}}", "" if fertig else ENTWURF)


VIDEOFENSTER = """
<dialog class="video-fenster" aria-label="{0}"><button type="button" class="video-zu" aria-label="{1}">×</button><div class="video-flaeche"><button type="button" class="video-start" aria-label="{2}"><img alt=""><i></i></button></div><p>{3} <a href="datenschutz.html#videos">{4}</a></p></dialog>
"""


def schreibe(pfad, titel, beschreibung, inhalt, skripte=(), aktiv="", klasse="", vorschau="", robots=""):
    inhalt = werkstatt.mitmachen(werkstatt.deck_einsetzen(inhalt, NAMEN), dienst())
    # Die Fehlerseite erscheint unter beliebigen Adressen und braucht deshalb absolute Pfade
    w = urlparse(ADRESSE).path if pfad == "404.html" else "../" * pfad.count("/")
    s = sprache.vorlage()
    if pfad == "mitmachen.html":   # nur diese Seite darf mit dem Dienst sprechen
        s = s.replace("media-src 'self';", f"media-src 'self'; connect-src {dienst()};")
    fenster = VIDEOFENSTER.format(*map(T, ("Kurzvideo", "Schließen", "Video abspielen", "Beim Abspielen gehen Daten an YouTube (Google).", "Datenschutz")))
    if "data-video=" in inhalt:   # nur Seiten mit Video dürfen YouTube einbetten, geladen wird es erst nach dem Klick
        s = s.replace("media-src 'self';", "media-src 'self'; frame-src https://www.youtube-nocookie.com;")
        inhalt += fenster
        skripte = [*skripte, "video"]
    for n in ("index", *BEREICHE, "ueber-mich"):
        s = s.replace(f"{{{{nav_{n}}}}}", ' aria-current="page"' if f"{n}.html" == pfad else ' aria-current="true"' if n == aktiv else "")
    if pfad in ("power-bi.html", "weltlage.html"):
        vorschau += f'\n<link rel="alternate" type="application/rss+xml" title="{e(titel)}" href="{pfad[:-5]}/feed.xml">'
    for k, v in {"titel": e(titel), "beschreibung": e(beschreibung), "klasse": klasse, "linkvorschau": vorschau, "robots": robots,
                 "themenfarbe": "#17312f", "unterstuetzen": (f'<a href="{w}mitmachen.html">{T("Mitmachen")}</a> ' if dienst() else "") + f'<a href="{w}community-deck.html">{T("Community-Deck")}</a> ' + (f'<a href="{w}unterstuetzen.html">{T("Unterstützen")}</a> ' if paypal() else ""),
                 "skripte": "".join(f'<script src="{w}js/{j}.js"></script>\n' for j in [*skripte, *(["linse"] if 'class="gemalt"' in inhalt else []), *(["drehen"] if "data-dreh=" in inhalt else [])]), "inhalt": inhalt, "wurzel": w, "sprachen": sprache.umschalter(pfad, w, ADRESSE), "andere": sprache.andere(pfad, ADRESSE)}.items():
        s = s.replace(f"{{{{{k}}}}}", v)
    assert "{{" not in s, f"{pfad}: Platzhalter übrig"
    ziel = sprache.ordner(ZIEL) / pfad
    ziel.parent.mkdir(parents=True, exist_ok=True)
    ziel.write_text(sprache.pfade(s, ZIEL), encoding="utf-8", newline="\n")


def suchdaten(projekte):
    """Alles, was die Suche findet: Seiten, Projekte, Folgen und einzelne Artikelabschnitte."""
    d = [{"a": T("Projekt"), "t": p["titel"], "x": p["beschreibung"], "u": f"{p['id']}.html"} for p in projekte]
    d += [{"a": T("Seite"), "t": T(t).split(":")[0], "x": T(b), "u": f"{n}.html"} for n, (t, b, _) in feste_seiten().items() if n not in ("404", "index")]
    d += [{"a": T("Bausatz"), "t": werkstatt.s(b["titel"]), "x": T("Prompt zum Mitnehmen und der Kassenzettel des Projekts."), "u": f"bausatz/{i}.html"} for i, b in werkstatt.lies("bausatz.json").items()]
    d += fristen.suche()
    for p in projekte:
        d += p.get("suche", [])   # Folgen oder Seiten außerhalb des Bauskripts, z. B. der Weltlage-Atlas
        for f in p.get("liste", []):
            d.append({"a": f"{T('Folge KW')} {f['kw']} {f['jahr']}", "t": f["titel"], "x": f["kurz"], "u": f["url"]})
            d += [{"a": f"{T('Artikel KW')} {f['kw']} {f['jahr']}", "t": t, "x": x, "u": f"{f['url']}#abschnitt-{i}"} for i, (t, x) in enumerate(f["abschnitte"], 1)]
    return "// Erzeugt von quelle/bauen.py\nwindow.SUCHDATEN = " + json.dumps(d, ensure_ascii=False, indent=0) + ";\n"


def main():
    for s in ("de", "en"):
        sprache.IST = s
        baue()
    stempel.stemple(urlparse(ADRESSE).path)
    sprache.pruefe_unbenutzt()


NAMEN = {}   # Projekt-ID: Titel in der Sprache, die gerade gebaut wird


def baue():
    kategorien, projekte = lade()
    angaben, soll = lies_angaben(), set()
    NAMEN.update({p["id"]: p["titel"] for p in projekte})
    saetze = werkstatt.bausaetze(projekte)
    for name, (titel, beschreibung, skripte) in feste_seiten().items():
        if name == "404" and sprache.IST != "de":
            continue   # es gibt nur eine Fehlerseite, sie ist zweisprachig
        titel, beschreibung, inhalt = T(titel), T(beschreibung), sprache.seite(name)
        inhalt = inhalt.replace("{{hand}}", hand(kategorien, projekte)).replace("{{uebersicht}}", uebersicht(kategorien, projekte, name if name in BEREICHE else ""))
        if name == "404":
            inhalt = inhalt.replace("{{projektkarten}}", "\n".join(karte(p, w=urlparse(ADRESSE).path) for p in projekte if not p.get("archiv")))
        ohne = name in OHNE_VORSCHAU
        schreibe(f"{name}.html", titel, beschreibung, angaben_einsetzen(inhalt, angaben), skripte, klasse=f"seite-{name}" + (" seite-projekte" if name in BEREICHE else "") + (" einseitig" if name in EINSEITIG else ""),
                 vorschau="" if ohne else linkvorschau(f"{name}.html", titel, beschreibung),
                 robots='\n<meta name="robots" content="noindex">' if ohne else "")
    for p in projekte:
        bild, titel = p.get("vorschaubild", "vorschau"), f"{p['titel']}: KI-Werkstatt"
        skripte = p.get("skripte", []) + (["config", "player"] if p["vorlage"] == "podcast" else [])
        schreibe(f"{p['id']}.html", titel, p["beschreibung"], projektseite(p, kategorien, projekte), skripte, p["kategorie"],
                 f"projekt vorlage-{p['vorlage']} seite-{p['id']}" + (" einseitig" if p["vorlage"] == "podcast" or p.get("einseitig") else ""), linkvorschau(f"{p['id']}.html", titel, p["beschreibung"], bild))
        if p["id"] in saetze:
            b = saetze[p["id"]]
            titel, text = f"{werkstatt.s(b['titel'])}: {T('Bausatz')}", T("Drei Fragen beantworten, Prompt mitnehmen. Dazu, was „{}“ gekostet hat und was schiefging.").format(p["titel"])
            schreibe(f"bausatz/{p['id']}.html", titel, text, werkstatt.bausatz(p, b), ["bausatz"], p["kategorie"], "seite-bausatz einseitig", linkvorschau(f"bausatz/{p['id']}.html", titel, text))
        for i, f in enumerate(p.get("liste", [])):
            soll.add(f["url"])
            titel = f"{f['titel']}: {p['titel']}"
            schreibe(f["url"], titel, f["kurz"], folgenseite(p, i), ["config", "player", "blaettern"], p["kategorie"], "folgenseite einseitig",
                     linkvorschau(f["url"], titel, f["kurz"], bild))
            if not (ZIEL / "audio" / f["datei"]).exists():
                print("Hinweis: nicht im Repo:", f["datei"])
    for k in werkstatt.deck()["karten"]:
        titel = f"{werkstatt.platzname(k['platz'])}: KI-Werkstatt"
        schreibe(f"deck/{k['platz']}.html", titel, k["name"], werkstatt.deckseite(k), klasse="seite-deck einseitig", vorschau=linkvorschau(f"deck/{k['platz']}.html", titel, k["name"], "deck/" + k["platz"]))
    titel, text = f"{werkstatt.s(saetze['fragen']['titel'])}: {T('Bausatz')}", T("Drei Fragen beantworten, Prompt mitnehmen. Dazu, was „{}“ gekostet hat und was schiefging.").format(T("Frag die Folgen"))
    schreibe("bausatz/fragen.html", titel, text, werkstatt.bausatz({"id": "fragen", "titel": T("Frag die Folgen")}, saetze["fragen"]), ["bausatz"], "", "seite-bausatz einseitig", linkvorschau("bausatz/fragen.html", titel, text))
    werkstatt.feeds(projekte, ADRESSE, angaben)
    fristen.schreibe(ZIEL, ADRESSE)
    sprache.skripte(ZIEL)
    netz.schreibe(ZIEL)
    (ZIEL / "js" / ("" if sprache.IST == "de" else "en") / "stellen.js").write_text(stellen.daten(), encoding="utf-8", newline="\n")
    (ZIEL / "js" / ("" if sprache.IST == "de" else "en") / "suchdaten.js").write_text(suchdaten(projekte), encoding="utf-8", newline="\n")

    print(f"{sprache.IST}: {len(feste_seiten())} feste Seiten, {len(projekte)} Projekte, {len(soll)} Folgen gebaut.")
    for p in projekte:
        for x in (sprache.ordner(ZIEL) / p["id"]).glob("*.html"):
            if f"{p['id']}/{x.name}" not in soll:
                print("Hinweis: Seite ohne Folge, bitte prüfen:", f"{p['id']}/{x.name}")
    mb = sum(x.stat().st_size for x in (ZIEL / "audio").glob("*")) / 1e6
    if mb > AUDIO_WARNUNG:
        print(f"Achtung, {mb:.0f} MB Audio im Repo. Zeit für einen anderen Speicher, siehe README.")
    fehlt = [f for f in FELDER if not angaben.get(f)]
    print("Achtung, Impressum unvollständig: " + ", ".join(fehlt) if fehlt else "Impressum und Datenschutz sind ausgefüllt.")


if __name__ == "__main__":
    main()
