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


def reihen(c):
    """Einstieg, die vier Schichten und Fazit in der Reihenfolge des Tons."""
    return [c["einstieg"], *c["schichten"], c["fazit"]]


def zeiten(folge, texte):
    """Funktion (Szene, Satzanfang) -> Sekunde im Ton. Ohne Satzanfang gilt der Beginn der Szene."""
    start = {s: t for t, s in folge["cues"]}
    marken = sorted(start.values()) + [folge["duration"]]
    saetze = [s for p in texte["paras"] for s in p["s"]]

    def zeit_von(szene, bei):
        if not bei:
            return start[szene]
        bis = marken[marken.index(start[szene]) + 1]
        treffer = [t for t, s in saetze if start[szene] - .1 <= t < bis and s.startswith(bei)]
        assert len(treffer) == 1, f"schichten.json: Satz „{bei}“ steht nicht genau einmal in {folge['id']}, Szene {szene}"
        return treffer[0]
    return zeit_von


def konfiguration():
    """schichten.json, für Englisch mit den Texten aus en/schichten.json. Reihenfolge der Halte ist in beiden gleich."""
    Q = Path(__file__).parent
    cfg = json.loads((Q / "schichten.json").read_text(encoding="utf-8"))
    if sprache.IST != "de":
        for id, c in json.loads((Q / sprache.IST / "schichten.json").read_text(encoding="utf-8")).items():
            cfg[id]["kurz"] = c["kurz"]
            assert len(reihen(cfg[id])) == len(reihen(c)), f"{sprache.IST}/schichten.json: {id}"
            for s, x in zip(reihen(cfg[id]), reihen(c)):
                assert len(s["halte"]) == len(x["halte"]), f"{sprache.IST}/schichten.json: Halte in {id} passen nicht: {x['text'][:40]}"
                s["text"] = x["text"]
                for h, (marke, titel, text, *mehr) in zip(s["halte"], x["halte"]):
                    h.update(marke=marke, titel=titel, text=text, **(mehr[0] if mehr else {}))
    return cfg


def halte(c, folge):
    """Alles, was js/globus.js für eine Folge braucht: Ton und Halte mit Zeit, Koordinaten, Bild und Nachweis."""
    szenen, bilder = {s["id"] for s in folge["scenes"]}, lies("data/bilder.json")["images"]
    zeit_von = zeiten(folge, lies(f"data/folgen/{folge['id']}.text.json"))
    aus = {"titel": folge["title"], "ton": "weltlage-atlas/" + folge["audio"], "dauer": folge["duration"], "zoom": c.get("zoom", 1), "schichten": []}
    if "nah" in c:
        aus["nah"] = c["nah"]
    alle = []
    for s in reihen(c):
        hs = []
        for h in s["halte"]:
            assert h["szene"] in szenen, f"schichten.json: Szene {h['szene']} fehlt in {folge['id']}"
            x = {k: h[k] for k in ("marke", "titel", "text", "zahl", "mass", "blick", "land", "szene") if k in h}
            x["t"] = round(zeit_von(h["szene"], h.get("bei")), 2)
            for feld in ("ort", "von"):
                if feld in h:
                    x[feld] = [round(v, 2) for v in (h[feld] if isinstance(h[feld], list) else folge["points"][h[feld]])]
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
        alle += hs
        aus["schichten"].append({"farbe": s["farbe"], "fokus": gruppen(s, folge["id"]), "halte": hs})
    folgt = [(b["t"] - a["t"], b["marke"]) for a, b in zip(alle, alle[1:]) if b["t"] - a["t"] < 3]
    assert not folgt, f"schichten.json: Halte in {folge['id']} nicht in der Reihenfolge des Tons oder unter 3 Sekunden: {folgt}"
    # Zahlen, die im Ton fallen, erscheinen kurz auf der Karte des laufenden Halts
    for k in lies(f"data/folgen/{folge['id']}.takte.json")["takte"]:
        h = [x for x in alle if x["t"] <= k["t"] + .1][-1]
        if k["typ"] == "zahl" and "zahl" not in h:
            h["takt"] = [k["t"], k["bis"], f'{k["wert"]} {k["einheit"]}'.strip(), k["label"]]
    return aus


def kapitel(folge):
    """Die sechs Kapitel des Tons: Einstieg, vier Schichten, Fazit."""
    uebersetzt = lambda n: T(n) if n in sprache.TEXTE else n   # solange die Folge im Atlas nur deutsch vorliegt
    namen = [uebersetzt(KAPITEL.get(n, n)) for n, _ in folge["chapters"]]
    assert len(namen) == 6 and namen[1:5] == [T(n) for n in NAMEN], f"{folge['id']}: unerwartete Kapitel {namen}"
    return namen


# Abspielzeichen für alle Hörlinks, js/weiter.js blendet beim Laufen auf Pause um
PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="zu-an" d="M7 4.500v15l12-7.500z"/><path class="zu-aus" d="M6 4.500h4.200v15H6zM13.800 4.500H18v15h-4.200z"/></svg>'


def neueste_folge():
    """Neueste Weltlage-Folge für den Abspielknopf auf der Startseite (gleiche Felder wie sichere() in js/globus.js)."""
    f = lies("data/serie.json")["episodes"][0]
    ton = lies("data/folgen/" + f["id"] + ".json")
    return {"id": f["id"], "atlas": True, "titel": f["title"], "url": "weltlage.html#folge-" + f["id"], "datei": "weltlage-atlas/" + ton["audio"], "dauer": ton["duration"]}


def video(f):
    """Kurzvideo zur Folge (quelle/videos.json, Bild bilder/video-<Folge>.webp). Ohne Skript führt der Link zu YouTube."""
    v, text = json.loads((WURZEL / "quelle/videos.json").read_text(encoding="utf-8")).get(f["id"]), T("Kurzvideo, {} Min.")
    return "" if not v else (f'<a class="video-weg" href="https://www.youtube.com/watch?v={v["youtube"]}" data-video="{v["youtube"]}" data-titel="{e(f["title"].split(":")[0])}" rel="noopener">'
                             f'<span class="video-bild"><img src="bilder/video-{f["id"]}.webp" width="960" height="540" alt="" loading="lazy"></span>{text.format(round(v["dauer"] / 60))}</a>')


def einsetzen(inhalt):
    if "{{weltlage-" not in inhalt:
        return inhalt
    cfg = konfiguration()
    serie = lies("data/serie.json")["episodes"]
    liste = "\n".join(
        f'      <li data-folge="{f["id"]}" data-orte="{e(json.dumps(f["map"], ensure_ascii=False, separators=(",", ":")))}"><span>{T("KW")} {int(f["kw"][-2:])}</span> <b>{e(f["title"])}</b> '
        f'<a href="weltlage-atlas/{lies("data/folgen/" + f["id"] + ".json")["audio"]}" aria-label="{e(f["title"].split(":")[0])}{T(" anhören")}"><i class="sp-play">{PLAY}</i>{T("Anhören, {} Min.").format(round(f["duration"] / 60))}</a>'
        f'<a class="quellen-weg" href="weltlage-atlas/#folge-{f["id"]}--{lies("data/folgen/" + f["id"] + ".json")["scenes"][0]["id"]}--quellen" aria-label="{T("Quellen")}: {e(f["title"].split(":")[0])}">{T("Quellen")}</a><a class="quellen-weg" href="zeitungsnetz.html#folge={f["id"]}" aria-label="{T("Im Zeitungsnetz")}: {e(f["title"].split(":")[0])}">{T("Im Zeitungsnetz")}</a>{video(f)}</li>' for f in serie)
    mit = [f for f in serie if f["id"] in cfg]
    wahl = "".join(f'<button type="button" data-folge="{f["id"]}" aria-pressed="{"false" if i else "true"}">{e(cfg[f["id"]]["kurz"])}</button>' for i, f in enumerate(mit))
    schritte = ""
    for i, f in enumerate(mit):
        d, c, aus = lies(f"data/folgen/{f['id']}.json"), cfg[f["id"]], " hidden" if i else ""
        assert len(c["schichten"]) == 4, f"schichten.json: {f['id']} braucht vier Schichten"
        schritte += f'<ol class="szene-schritte" data-folge="{f["id"]}" data-halte="{e(json.dumps(halte(c, d), ensure_ascii=False, separators=(",", ":")))}"{aus}>\n'
        for name, s in zip(kapitel(d), reihen(c)):
            schritte += (f'<li><button type="button"><b>{name}</b></button><div class="einblick"><p>{e(s["text"])}</p>'
                         f'<a class="einblick-start" href="weltlage-atlas/#folge-{f["id"]}--{s["halte"][0]["szene"]}--belege">{T("Belege im Atlas")}</a></div></li>\n')
        schritte += "</ol>\n"
    for n, w in (("folgen", liste), ("wahl", wahl), ("schritte", schritte.rstrip())):
        inhalt = inhalt.replace(f"{{{{weltlage-{n}}}}}", w)
    return inhalt
