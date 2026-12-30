"""Zeitungsnetz: Begriffe und Verbindungen aus quelle/netz.json, dazu die Weltlage-Folgen als Punkte im Netz.

netz.json      gerechnet aus GDELT (nur Begriffe und Zahlen, keine Titel), wird nur für einen neuen Jahrgang ersetzt
en/netz.json   englische Namen der Begriffe
Ausgabe: js/netzdaten.js (bleibt je Jahrgang gleich) und js/netzfolgen.js (wächst mit jeder Weltlage-Folge).
"""
import json
import re
import sys
from pathlib import Path

import schichten
import sprache

Q = Path(__file__).resolve().parent
# Im Podcast meist etwas anderes gemeint oder ohne Aussage
MEHRDEUTIG = set("Union Linke Arbeit Markt Gewinn König Metall Schulze Herbst Winter Eis Erde Park Abschied Beamte Senat Film Brücke Liga Haushalt Verkehr Wohnung Auto Frankfurt Jobs Chaos Preise Regierung".split())
TIPPS = ("Wal Timmy", "Grönland", "Iran-Krieg", "Spritpreise")   # Einstieg auf der Seite
HOECHSTENS = 9   # so viele Begriffe verbinden eine Folge mit dem Netz


def lies():
    return json.loads((Q / "netz.json").read_text(encoding="utf-8"))


def kurz(x):
    return json.dumps(x, ensure_ascii=False, separators=(",", ":"))


def daten():
    d = lies()
    d.pop("muster")
    d.pop("folgen")
    d["tipps"] = [next(i for i, b in enumerate(d["begriffe"]) if b[0] == t) for t in TIPPS]
    if sprache.IST != "de":
        en = json.loads((Q / "en" / "netz.json").read_text(encoding="utf-8"))
        fehlt = [b[0] for b in d["begriffe"] if b[0] not in en]
        if fehlt:
            sys.exit("Übersetzung fehlt in quelle/en/netz.json: " + ", ".join(fehlt))
        for b in d["begriffe"]:
            b[0] = en[b[0]]
    return "// Erzeugt von quelle/bauen.py\nwindow.NETZ = " + kurz(d) + ";\n"


def folgen():
    """Je Folge: Kennung, Woche, Titel, Kurzname, [[Begriff, wie oft genannt]], dazu wie viele Zeitungstitel das Thema nennen.
    Gezählt wird immer im deutschen Text, damit beide Sprachen dasselbe Netz zeigen."""
    d, cfg, aus = lies(), schichten.konfiguration(), []
    for f in schichten.lies("data/serie.json")["episodes"]:
        text = " ".join(s for p in json.loads((schichten.WURZEL / f"weltlage-atlas/data/folgen/{f['id']}.text.json").read_text(encoding="utf-8"))["paras"] for _, s in p["s"])
        zahl = [(len(re.findall(d["muster"].get(b[0]) or rf"\b{re.escape(b[0])}(?:s|n|en|e|er|es)?\b", text)), i) for i, b in enumerate(d["begriffe"]) if b[0] not in MEHRDEUTIG]
        x = {"id": f["id"], "kw": int(f["kw"][-2:]), "t": f["title"].split(":")[0], "k": cfg[f["id"]]["kurz"] if f["id"] in cfg else f["title"].split(":")[0], "b": [[i, n] for n, i in sorted(zahl, key=lambda z: (-z[0], z[1])) if n > 1]}
        x["b"], x["alle"] = x["b"][:HOECHSTENS], [i for n, i in zahl if n > (2 if d["begriffe"][i][0] == "KI" else 0)]   # „KI“ steht in jeder Folge im Hinweis auf die Stimme
        if sprache.IST != "de":   # Hörstellen nur, wo das englische Wort auch im englischen Ton fällt
            en = json.loads((Q / "en" / "netz.json").read_text(encoding="utf-8"))
            ton = " ".join(s for p in schichten.lies(f"data/folgen/{f['id']}.text.json")["paras"] for _, s in p["s"])
            x["alle"] = [i for i in x["alle"] if re.search(rf"\b{re.escape(en[d['begriffe'][i][0]][:6])}", ton, re.I)]
        if f["id"] in d["folgen"]:
            de, en, n = d["folgen"][f["id"]]
            x["titel"] = [de if sprache.IST == "de" else en, n]
        aus.append(x)
    return "// Erzeugt von quelle/bauen.py\nwindow.NETZFOLGEN = " + kurz(aus) + ";\n"


def einsetzen(inhalt):
    if "{{netz-" not in inhalt:
        return inhalt
    d = lies()
    zahl = f"{d['n']:,}".replace(",", "." if sprache.IST == "de" else ",")
    monat, tag = int(d["bis"][4:6]), int(d["bis"][6:])
    bis = f"{tag}. {list(sprache.MONATE)[monat - 1]} {d['bis'][:4]}"
    return inhalt.replace("{{netz-zahl}}", zahl).replace("{{netz-bis}}", sprache.datum(bis)).replace("{{netz-medien}}", str(len(d["zeitungen"])))


def schreibe(ziel):
    o = ziel / "js" / ("" if sprache.IST == "de" else "en")
    (o / "netzdaten.js").write_text(daten(), encoding="utf-8", newline="\n")
    (o / "netzfolgen.js").write_text(folgen(), encoding="utf-8", newline="\n")
