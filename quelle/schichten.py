"""Weltlage-Seite: Folgenliste und die Reise durch die vier Schichten je Folge, gebaut aus den Daten des Atlas (weltlage-atlas/data).
Orte, Szenentitel und Zeiten kommen aus der Folge, Auswahl und Kurztexte stehen in quelle/schichten.json."""
import html
import json
from pathlib import Path

import sprache
from sprache import T

WURZEL = Path(__file__).resolve().parent.parent
NAMEN = ("Geografie", "Geschichte", "Akteure", "Szenarien")
KAPITEL = {"Karte im Kopf": "Geografie", "A map in your head": "Geography"}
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


def gruppen(q, id):
    """Hervorgehobene Länder je Farbe. Statt einer Liste darf der Name einer Szene stehen, dann gelten deren Länder."""
    f = q.get("fokus", {})
    if any(isinstance(n, str) for n in f.values()):
        szenen = {s["id"]: s for s in lies(f"data/folgen/{id}.json")["scenes"]}
        f = {farbe: [x for g in szenen[n]["focus"].values() for x in g] if isinstance(n, str) else n for farbe, n in f.items()}
    return f


def konfiguration():
    """schichten.json, für Englisch mit den Texten aus en/schichten.json. Reihenfolge der Halte ist in beiden gleich."""
    Q = Path(__file__).parent
    cfg = json.loads((Q / "schichten.json").read_text(encoding="utf-8"))
    if sprache.IST != "de":
        for id, c in json.loads((Q / sprache.IST / "schichten.json").read_text(encoding="utf-8")).items():
            cfg[id]["kurz"] = c["kurz"]
            assert len(cfg[id]["schichten"]) == len(c["schichten"]), f"{sprache.IST}/schichten.json: {id}"
            for s, x in zip(cfg[id]["schichten"], c["schichten"]):
                assert len(s["halte"]) == len(x["halte"]), f"{sprache.IST}/schichten.json: Halte in {id} passen nicht: {x['text'][:40]}"
                s["text"] = x["text"]
                for h, (marke, titel, text, *mehr) in zip(s["halte"], x["halte"]):
                    h.update(marke=marke, titel=titel, text=text, **(mehr[0] if mehr else {}))
    return cfg


def halte(c, folge):
    """Alles, was js/globus.js für eine Folge braucht: Halte je Schicht mit Koordinaten, Bild und Nachweis."""
    szenen, bilder = {s["id"] for s in folge["scenes"]}, lies("data/bilder.json")["images"]
    aus = {"zoom": c.get("zoom", 1), "schichten": []}
    if "nah" in c:
        aus["nah"] = c["nah"]
    for s in c["schichten"]:
        hs = []
        for h in s["halte"]:
            assert h["szene"] in szenen, f"schichten.json: Szene {h['szene']} fehlt in {folge['id']}"
            x = {k: h[k] for k in ("marke", "titel", "text", "zahl", "mass", "blick", "land", "szene") if k in h}
            for feld in ("ort", "von"):
                if feld in h:
                    x[feld] = [round(v, 2) for v in folge["points"][h[feld]]]
            if "linie" in h:
                x["linie"] = folge["routes"][h["linie"]]
            if "fokus" in h:
                x["fokus"] = gruppen(h, folge["id"])
            for art in ("bild", "kopf"):
                if art in h:
                    b = bilder[h[art]]
                    assert (WURZEL / f"bilder/weltlage/{h[art]}.webp").exists(), f"Foto {h[art]} fehlt, bitte py -3.14 quelle/erde.py ausführen"
                    x.update({art: h[art], "nachweis": f'{h.get("nachweis", b["credit"])}, {b["license"]}', "quelle": b["page"]})
            hs.append(x)
        aus["schichten"].append({"farbe": s["farbe"], "fokus": gruppen(s, folge["id"]), "halte": hs})
    return aus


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
    cfg = konfiguration()
    serie = lies("data/serie.json")["episodes"]
    liste = "\n".join(
        f'      <li data-folge="{f["id"]}" data-orte="{e(json.dumps(f["map"], ensure_ascii=False, separators=(",", ":")))}"><span>{T("KW")} {int(f["kw"][-2:])}</span> <b>{e(f["title"])}</b> '
        f'<a href="weltlage-atlas/#folge-{f["id"]}" aria-label="{e(f["title"].split(":")[0])}{T(" im Atlas öffnen")}">{T("Öffnen, {} Min.").format(round(f["duration"] / 60))}</a></li>' for f in serie)
    mit = [f for f in serie if f["id"] in cfg]
    wahl = "".join(f'<button type="button" data-folge="{f["id"]}" aria-pressed="{"false" if i else "true"}">{e(cfg[f["id"]]["kurz"])}</button>' for i, f in enumerate(mit))
    schritte = ""
    for i, f in enumerate(mit):
        d, c, aus = lies(f"data/folgen/{f['id']}.json"), cfg[f["id"]], " hidden" if i else ""
        assert len(c["schichten"]) == 4, f"schichten.json: {f['id']} braucht vier Schichten"
        schritte += f'<ol class="szene-schritte" data-folge="{f["id"]}" data-halte="{e(json.dumps(halte(c, d), ensure_ascii=False, separators=(",", ":")))}"{aus}>\n'
        for (name, t, szenen), s in zip(bereiche(d), c["schichten"]):
            links = "".join(f'<li><a href="weltlage-atlas/#folge-{f["id"]}--{x["id"]}">{e(x["title"])}</a></li>' for x in szenen)
            schritte += (f'<li><button type="button"><b>{name}</b></button><div class="einblick"><p>{e(s["text"])}</p><ul class="szenen-links" aria-label="{T("Szenen zu {} im Atlas").format(name)}">{links}</ul>'
                         f'<a class="einblick-start" href="weltlage-atlas/#folge-{f["id"]}--{szenen[0]["id"]}">{T("Im Atlas ab {} Min. öffnen").format(zeit(t))}</a></div></li>\n')
        schritte += "</ol>\n"
    for n, w in (("folgen", liste), ("wahl", wahl), ("schritte", schritte.rstrip())):
        inhalt = inhalt.replace(f"{{{{weltlage-{n}}}}}", w)
    return inhalt
