"""Sprachen der Website. Deutsch ist die Vorlage, Englisch entsteht daraus mit den Übersetzungen in quelle/en.

texte.json    feste Texte aus bauen.py, schichten.py und vorlage.html (deutsch: englisch)
seiten/       Inhaltsseiten, Aufbau wie in quelle/seiten (wird beim Bauen verglichen)
skripte.json  sichtbare Texte in den Skripten, je Datei. Daraus entstehen die Fassungen in js/en/
"""
import html
import json
import re
import sys
from pathlib import Path

Q = Path(__file__).resolve().parent
IST = "de"
TEXTE = json.loads((Q / "en" / "texte.json").read_text(encoding="utf-8"))
SKRIPTE = json.loads((Q / "en" / "skripte.json").read_text(encoding="utf-8"))
MONATE = dict(zip("Januar Februar März April Mai Juni Juli August September Oktober November Dezember".split(),
                  "January February March April May June July August September October November December".split()))
GETEILT = r"(?:bilder|downloads|css|js|audio|film|schrift|weltlage-atlas/schrift)/|favicon\.svg"   # liegt nur einmal im Hauptordner
_benutzt = set()


def T(s):
    if IST == "de":
        return s
    if s not in TEXTE:
        sys.exit(f"Übersetzung fehlt in quelle/en/texte.json: {s}")
    _benutzt.add(s)
    return TEXTE[s]


def datum(s):
    return s if IST == "de" else re.sub(r"(\d+)\. (\S+) (\d+)", lambda m: f"{m[1]} {MONATE[m[2]]} {m[3]}", s)


def ordner(ziel):
    return ziel if IST == "de" else ziel / "en"


def geruest(h):
    """Tags mit Klassen, ids und Platzhaltern in ihrer Reihenfolge, ohne Texte. Muss in beiden Sprachen gleich sein."""
    aus = []
    for m in re.finditer(r"<(/?\w+)([^>]*)>|(\{\{[^}]+\}\}|<!--.*?-->)", h):
        attribute = re.sub(r'(aria-label|title|alt|data-anfang|href)="[^"]*"', r"\1", m[2] or "")
        aus.append(m[3] or f"<{m[1]}{attribute}>")
    return aus


def seite(name):
    de = (Q / "seiten" / f"{name}.html").read_text(encoding="utf-8").strip()
    if IST == "de":
        return de
    datei = Q / "en" / "seiten" / f"{name}.html"
    if not datei.exists():
        sys.exit(f"Englische Seite fehlt: {datei}")
    en = datei.read_text(encoding="utf-8").strip()
    for i, (a, b) in enumerate(zip(geruest(de) + ["Ende"], geruest(en) + ["Ende"])):
        if a != b:
            sys.exit(f"Aufbau der Seite {name} unterscheidet sich an Stelle {i}:\n  de {a}\n  en {b}")
    return en


def vorlage():
    s = (Q / "vorlage.html").read_text(encoding="utf-8")
    if IST == "de":
        return s
    for a in ("Zum Inhalt", "KI-Werkstatt, zur Startseite", "Seiten", "Start", "Allgemein", "Power BI", "Über mich", "Suchen",
              "Privates Projekt. Texte, Stimmen und Kartenbilder entstehen mit KI-Werkzeugen.", "Impressum", "Datenschutz", "Dunkle Darstellung"):
        n = len(re.findall(f'([>"]){re.escape(a)}([<"])', s))
        if not n:
            sys.exit(f"Text nicht mehr in vorlage.html: {a}")
        s = re.sub(f'([>"]){re.escape(a)}([<"])', lambda m: m[1] + html.escape(T(a)) + m[2], s)
    return s.replace('<html lang="de"', '<html lang="en"')


def umschalter(pfad, w, adresse):
    """DE | EN oben auf jeder Seite, führt zur selben Seite in der anderen Sprache."""
    if pfad in ("404.html", "fragen.html"):   # fragen: Prototyp, nur deutsch
        return ""
    tiefe = "../" * pfad.count("/")
    ziel = f"{tiefe}en/{pfad}" if IST == "de" else f"../{tiefe}{pfad}"
    de, en = ("<b>DE</b>", f'<a href="{ziel}" hreflang="en" lang="en" aria-label="English version">EN</a>') if IST == "de" else \
             (f'<a href="{ziel}" hreflang="de" lang="de" aria-label="Deutsche Fassung">DE</a>', "<b>EN</b>")
    return f'<p class="sprachwahl" id="sprachwahl">{de}{en}</p>'


def andere(pfad, adresse):
    if pfad in ("404.html", "fragen.html"):   # fragen: Prototyp, nur deutsch
        return ""
    p = "" if pfad == "index.html" else pfad
    return "".join(f'\n<link rel="alternate" hreflang="{s}" href="{adresse}{o}{p}">' for s, o in (("de", ""), ("en", "en/"), ("x-default", "")))


def pfade(s, ziel):
    """Englische Seiten liegen eine Ebene tiefer: Bilder, Ton und Gestaltung kommen aus dem Hauptordner, Skripte aus js/en."""
    if IST == "de":
        return s
    s = re.sub(rf'((?:src|href|poster)=")((?:\.\./)*)({GETEILT})', r"\1\2../\3", s)
    s = re.sub(r'srcset="[^"]*"', lambda m: re.sub(rf'(["\s])((?:\.\./)*)(?={GETEILT})', r"\1\2../", m[0]), s)
    return re.sub(r'(src="[./]*js/)(\w+\.js)', lambda m: m[1] + ("en/" if m[2] in SKRIPTE or m[2] == "suchdaten.js" else "") + m[2], s)


def skripte(ziel):
    """Übersetzt nur Texte in Anführungszeichen. Findet sich ein Text nicht mehr oder fehlt einer, bricht der Bau ab."""
    if IST == "de":
        return
    (ziel / "js" / "en").mkdir(exist_ok=True)
    fehler = []
    for name, paare in SKRIPTE.items():
        t = (ziel / "js" / name).read_text(encoding="utf-8")
        for a, b in sorted(paare.items(), key=lambda x: -len(x[0])):
            if a not in t:
                fehler.append(f"{name}: nicht mehr vorhanden: {a}")
            t = t.replace(a, b)
        t = re.sub(r"""(["'])(bilder/|film/|audio/)""", r"\1../\2", t)
        t = re.sub(r"""(src=")(bilder/)""", r"\1../\2", t).replace('"js/suchdaten.js"', '"../js/en/suchdaten.js"')
        (ziel / "js" / "en" / name).write_text("// Erzeugt von quelle/bauen.py aus js/" + name + "\n" + t, encoding="utf-8", newline="\n")
    for x in sorted((ziel / "js").glob("*.js")):
        if x.name in ("suchdaten.js", "stellen.js", "fragen.js", "kugel.js"):   # fragen: Prototyp, nur deutsch
            continue
        t = ((ziel / "js" / "en" / x.name) if x.name in SKRIPTE else x).read_text(encoding="utf-8")
        t = re.sub(r"(?m)(^|\s)//.*$|/\*.*?\*/", " ", t)
        for m in re.findall(r'"((?:[^"\\\n]|\\.)*)"|\'((?:[^\'\\\n]|\\.)*)\'', t):
            w = m[0] or m[1]
            if re.search(r"[äöüßÄÖÜ„]", w) or re.search(r"\b(der|die|das|und|nicht|mit|von|Seite|Karte|Zurück|Weiter|Folge|Schließen)\b", w) and " " in w:
                fehler.append(f"{x.name}: vermutlich nicht übersetzt: {w[:80]}")
    if fehler:
        sys.exit("quelle/en/skripte.json prüfen:\n  " + "\n  ".join(fehler))


def pruefe_unbenutzt():
    alt = set(TEXTE) - _benutzt
    if alt:
        print("Hinweis: unbenutzte Übersetzungen in texte.json:", ", ".join(sorted(alt)))
