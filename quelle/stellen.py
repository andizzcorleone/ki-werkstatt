"""„Frag die Folgen“: baut js/stellen.js mit allen gesprochenen Sätzen, ihren Sekunden und (Weltlage) den Orten dazu.
Weltlage: Daten des Atlas. Daten-Update: quelle/stellen/<datei>.json aus quelle/stellen_zeiten.py. Fehlt die Datei, fehlt nur die Folge."""
import json
import math
from pathlib import Path

import schichten
from sprache import T

Q = Path(__file__).resolve().parent
WELLEN = Q / "stellen/wellen.json"


def rund(x):
    return round(x, 1)


def weltlage(f, wellen):
    d = schichten.lies(f"data/folgen/{f['id']}.json")
    s = [[rund(t), "", a] for p in schichten.lies(f"data/folgen/{f['id']}.text.json")["paras"] for t, a in p["s"]]
    orte, c = [], schichten.konfiguration().get(f["id"])
    for x in (h for g in (schichten.halte(c, d)["schichten"] if c else []) for h in g["halte"]):
        lo, la, z = (*x["ort"], c.get("zoom", 1)) if "ort" in x else (x["blick"] if "blick" in x else (None, None, 0))
        if lo is not None:
            orte.append([rund(x["t"]), lo, la, round(min(z, 2.4), 2), x["marke"] if "ort" in x else "", x.get("bild", "")])
    return {"p": "w", "id": f["id"], "kw": int(f["kw"][-2:]), "t": f["title"].split(":")[0], "d": math.floor(f["duration"]), "a": "weltlage-atlas/" + d["audio"],
            "w": wellen.get(f["id"], ""), "s": s, "o": orte}


def daten():
    wellen = json.loads(WELLEN.read_text(encoding="utf-8")) if WELLEN.exists() else {}
    aus = [(f["kw"][:4] + f["kw"][-2:], weltlage(f, wellen)) for f in schichten.lies("data/serie.json")["episodes"]]
    for f in json.loads((Q / "folgen.json").read_text(encoding="utf-8")):
        z = Q / "stellen" / (f["datei"][:-4] + ".json")
        if z.exists():
            m, s = map(int, f["dauer"].split(":"))
            aus.append((f["datei"][13:17] + f"{f['kw']:02}", {"p": "b", "id": f["datei"][13:-4], "kw": f["kw"], "t": f["titel"], "d": m * 60 + s, "a": "audio/" + f["datei"], "w": f.get("welle", ""),
                        "s": json.loads(z.read_text(encoding="utf-8"))["saetze"]}))
    aus.sort(key=lambda x: (x[1]["p"] == "b", -int(x[0])))
    return "// Erzeugt von quelle/bauen.py\nwindow.STELLEN = " + json.dumps([x for _, x in aus], ensure_ascii=False, separators=(",", ":")).replace('},{"p"', '},\n{"p"') + ";\n"


if __name__ == "__main__":   # Wellenformen neuer Weltlage-Folgen, braucht ffmpeg und numpy
    from wellen import welle
    w = json.loads(WELLEN.read_text(encoding="utf-8")) if WELLEN.exists() else {}
    for f in schichten.lies("data/serie.json")["episodes"]:
        if f["id"] not in w:
            w[f["id"]] = welle(Q.parent / "weltlage-atlas" / schichten.lies(f"data/folgen/{f['id']}.json")["audio"])[0]
    WELLEN.write_text(json.dumps(w, indent=1) + "\n", encoding="utf-8", newline="\n")
