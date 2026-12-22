"""Weltlage-Seite: Folgenliste und die vier Schichten je Folge, gebaut aus den Daten des Atlas (weltlage-atlas/data).
Orte, Szenentitel und Zeiten kommen aus der Folge, Auswahl und Kurztexte stehen in quelle/schichten.json."""
import html
import json
import math
from pathlib import Path

import sprache
from sprache import T

WURZEL = Path(__file__).resolve().parent.parent
NAMEN = ("Geografie", "Geschichte", "Akteure", "Szenarien")
KAPITEL = {"Karte im Kopf": "Geografie", "A map in your head": "Geography"}
KLEIN = ("Singapore",)  # auf der groben Weltkarte nicht enthalten
B, H = 600, 467
e = html.escape


def lies(p):
    """Daten des Atlas. Karten gibt es nur einmal, Texte je Sprache."""
    A = sprache.ordner(WURZEL) / "weltlage-atlas"
    A = A if (A / p).exists() else WURZEL / "weltlage-atlas"
    return json.loads((A / p).read_text(encoding="utf-8"))


def ringe(topo):
    """Umrisse je Land aus der TopoJSON-Datei."""
    (sx, sy), (tx, ty) = topo["transform"]["scale"], topo["transform"]["translate"]
    boegen = []
    for a in topo["arcs"]:
        x = y = 0
        punkte = []
        for dx, dy in a:
            x, y = x + dx, y + dy
            punkte.append((x * sx + tx, y * sy + ty))
        boegen.append(punkte)
    for g in topo["objects"]["countries"]["geometries"]:
        flaechen = g.get("arcs", []) if g["type"] == "MultiPolygon" else [g.get("arcs", [])]
        yield g["properties"]["name"], [[p for i in r for p in (boegen[i] if i >= 0 else boegen[~i][::-1])] for f in flaechen for r in f]


def durchgehend(ring):
    """Führt die Länge über die Datumsgrenze weiter, sonst reißt etwa Russland bei 180 Grad auf."""
    aus, v = [ring[0]], 0
    for (a, _), (x, y) in zip(ring, ring[1:]):
        v += 360 if x - a < -180 else -360 if x - a > 180 else 0
        aus.append((x + v, y))
    return aus


def merc(b):
    return math.degrees(math.log(math.tan(math.pi / 4 + math.radians(max(-84, min(84, b))) / 2)))


def karten(cfg, folge):
    west, ost = cfg["ausschnitt"]
    k, my = B / (ost - west), merc(cfg["mitte"])
    pr = lambda p: ((p[0] - west) * k, H / 2 - (merc(p[1]) - my) * k)
    laender = {}
    for name, rs in ringe(lies("lib/countries-110m.json" if cfg["karte"] == "110m" else "data/welt-50m.json")):
        d = ""
        for r in [[(x + v, y) for x, y in durchgehend(r)] for r in rs for v in (0, -360, 360)]:
            q, alt = [], None
            for p in map(pr, r):
                if alt is None or math.hypot(p[0] - alt[0], p[1] - alt[1]) > 1.4:
                    q.append(p); alt = p
            xs, ys = [p[0] for p in q], [p[1] for p in q]
            if len(q) > 2 and max(xs) > -5 and min(xs) < B + 5 and max(ys) > -5 and min(ys) < H + 5 and (max(xs) - min(xs) < B * 1.2):
                d += "M" + "L".join(f"{x:.0f} {y:.0f}" if not (-60 < x < B + 60 and -60 < y < H + 60) else f"{x:.1f} {y:.1f}" for x, y in q) + "Z"
        if d:
            laender[name] = laender.get(name, "") + d
    szenen = {s["id"]: s for s in folge["scenes"]}
    aus = []
    for i, s in enumerate(cfg["schichten"]):
        ziel = lambda sz: f'weltlage-atlas/#folge-{folge["id"]}--{sz}'
        fokus = s.get("fokus", [])
        if isinstance(fokus, str):
            fokus = [n for g in szenen[fokus]["focus"].values() for n in g]
        fehlt = [n for n in fokus if n not in laender and cfg["karte"] == "110m" and n not in KLEIN]
        assert not fehlt, f"Karte zu {folge['id']}: {fehlt} nicht gezeichnet"
        rahmen = f'<clipPath id="s-{folge["id"]}-{i}"><rect width="{B}" height="{H}" rx="18"/></clipPath>'
        t = f'<g clip-path="url(#s-{folge["id"]}-{i})">'
        if i == 0:
            t += f'<rect width="{B}" height="{H}" class="a-meer"/><path class="a-land" d="{"".join(laender.values())}"/>'
        else:
            t = f'<rect class="platte" width="{B}" height="{H}" rx="18"/>' + t
        if fokus:
            t += f'<path class="a-fokus" d="{"".join(laender.get(n, "") for n in fokus)}"/>'
        t += "</g>"
        if "weg" in s:
            name, text, sz = s["weg"]
            q = [pr(p) for p in folge["routes"][name]]
            mx, mdy = (q[len(q) // 2] if len(q) > 2 else ((q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2))
            t += f'<a href="{ziel(sz)}" tabindex="-1"><path class="a-weg" d="M' + "L".join(f"{x:.1f} {y:.1f}" for x, y in q) + f'"/><text class="a-mass" x="{mx + 10:.1f}" y="{mdy + 6:.1f}">{e(text)}</text></a>'
        for punkt, text, seite, sz in s["orte"]:
            assert sz in szenen, f"schichten.json: Szene {sz} fehlt in {folge['id']}"
            x, y = pr(folge["points"][punkt])
            dx, dy, anker = {"r": (14, 7, "start"), "l": (-14, 7, "end"), "t": (0, -16, "middle"), "b": (0, 31, "middle")}[seite]
            t += f'<a href="{ziel(sz)}" tabindex="-1"><title>{e(szenen[sz]["title"])}</title><circle class="a-ort a-ort{i}" cx="{x:.1f}" cy="{y:.1f}" r="9"/><text x="{x + dx:.1f}" y="{y + dy:.1f}" text-anchor="{anker}">{e(text)}</text></a>'
        aus.append(f'<svg class="schicht" data-schicht="{i}" viewBox="0 0 {B} {H}" aria-hidden="true">{rahmen}{t}</svg>')
    return "".join(aus)


def zeit(t):
    return f"{int(t) // 60}:{int(t) % 60:02d}"


def bereiche(folge):
    """Je Schicht Startzeit und Szenen, nach den Kapiteln der Folge."""
    uebersetzt = lambda n: T(n) if n in sprache.TEXTE else n   # solange die Folge im Atlas nur deutsch vorliegt
    kapitel = [(uebersetzt(KAPITEL.get(n, n)), t) for n, t in folge["chapters"]]
    start = {s: t for t, s in folge["cues"]}
    for name in map(T, NAMEN):
        i = [n for n, _ in kapitel].index(name)
        bis = kapitel[i + 1][1] if i + 1 < len(kapitel) else folge["duration"]
        yield name, kapitel[i][1], [s for s in folge["scenes"] if kapitel[i][1] - 1 <= start[s["id"]] < bis - 1]


def einsetzen(inhalt):
    if "{{weltlage-" not in inhalt:
        return inhalt
    cfg = json.loads((Path(__file__).parent / ("" if sprache.IST == "de" else "en") / "schichten.json").read_text(encoding="utf-8"))
    serie = lies("data/serie.json")["episodes"]
    liste = "\n".join(
        f'      <li data-folge="{f["id"]}" data-orte="{e(json.dumps(f["map"], ensure_ascii=False, separators=(",", ":")))}"><span>{T("KW")} {int(f["kw"][-2:])}</span> <b>{e(f["title"])}</b> '
        f'<a href="weltlage-atlas/#folge-{f["id"]}" aria-label="{e(f["title"].split(":")[0])}{T(" im Atlas öffnen")}">{T("Öffnen, {} Min.").format(round(f["duration"] / 60))}</a></li>' for f in serie)
    mit = [f for f in serie if f["id"] in cfg]
    wahl = "".join(f'<button type="button" data-folge="{f["id"]}" aria-pressed="{"false" if i else "true"}">{e(cfg[f["id"]]["kurz"])}</button>' for i, f in enumerate(mit))
    schritte = stapel = ""
    for i, f in enumerate(mit):
        d, c, aus = lies(f"data/folgen/{f['id']}.json"), cfg[f["id"]], " hidden" if i else ""
        assert len(c["schichten"]) == 4, f"schichten.json: {f['id']} braucht vier Schichten"
        schritte += f'<ol class="szene-schritte" data-folge="{f["id"]}"{aus}>\n'
        for (name, t, szenen), s in zip(bereiche(d), c["schichten"]):
            links = "".join(f'<li><a href="weltlage-atlas/#folge-{f["id"]}--{x["id"]}">{e(x["title"])}</a></li>' for x in szenen)
            schritte += (f'<li><button type="button"><b>{name}</b></button><div class="einblick"><p>{e(s["text"])}</p><ul class="szenen-links" aria-label="{T("Szenen zu {} im Atlas").format(name)}">{links}</ul>'
                         f'<a class="einblick-start" href="weltlage-atlas/#folge-{f["id"]}--{szenen[0]["id"]}">{T("Im Atlas ab {} Min. öffnen").format(zeit(t))}</a></div></li>\n')
        schritte += "</ol>\n"
        stapel += f'<div class="stapel" data-folge="{f["id"]}"{aus}>{karten(c, d)}</div>\n'
    for n, w in (("folgen", liste), ("wahl", wahl), ("schritte", schritte.rstrip()), ("stapel", stapel.rstrip())):
        inhalt = inhalt.replace(f"{{{{weltlage-{n}}}}}", w)
    return inhalt
