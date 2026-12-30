"""„Frag die Folgen“: baut js/stellen.js mit allen gesprochenen Sätzen, ihren Sekunden und (Weltlage) den Orten dazu.
Weltlage: Daten des Atlas. Daten-Update: quelle/stellen/<datei>.json aus quelle/stellen_zeiten.py. Fehlt die Datei, fehlt nur die Folge."""
import json
import math
from pathlib import Path

import schichten
import sprache
from sprache import T

Q = Path(__file__).resolve().parent
WELLEN = Q / "stellen/wellen.json"


def rund(x):
    return round(x, 1)


def weltlage(f, wellen):
    d, cfg = schichten.lies(f"data/folgen/{f['id']}.json"), schichten.konfiguration().get(f["id"])
    s = [[rund(t), "", a] for p in schichten.lies(f"data/folgen/{f['id']}.text.json")["paras"] for t, a in p["s"]]
    orte = []
    for x in (h for g in (schichten.halte(cfg, d)["schichten"] if cfg else []) for h in g["halte"]):
        lo, la, z = (*x["ort"], cfg.get("zoom", 1)) if "ort" in x else (x["blick"] if "blick" in x else (None, None, 0))
        if lo is not None:
            orte.append([rund(x["t"]), lo, la, round(min(z, 2.4), 2), x["marke"] if "ort" in x else ""])
    return {"p": "w", "id": f["id"], "j": int(f["kw"][:4] + f["kw"][-2:]), "kw": int(f["kw"][-2:]), "t": f["title"].split(":")[0], "k": cfg["kurz"] if cfg else f["title"].split(":")[0],
            "d": math.floor(f["duration"]), "a": "weltlage-atlas/" + d["audio"], "w": wellen.get(f["id"], ""), "s": s, "o": orte}


def daten():
    wellen = json.loads(WELLEN.read_text(encoding="utf-8")) if WELLEN.exists() else {}
    aus = [weltlage(f, wellen) for f in schichten.lies("data/serie.json")["episodes"]]
    for f in json.loads((Q / "folgen.json").read_text(encoding="utf-8")):
        x = f if sprache.IST == "de" else f.get("en", {})
        z = Q / "stellen" / (x.get("datei", "fehlt")[:-4] + ".json")
        if z.exists():
            m, s = map(int, x["dauer"].split(":"))
            aus.append({"p": "b", "id": f["datei"][13:-4], "j": int(f["datei"][13:17] + f"{f['kw']:02}"), "kw": f["kw"], "t": x["titel"], "k": x["titel"].split(",")[0].split(":")[0], "d": m * 60 + s,
                        "a": ("" if sprache.IST == "de" else "../") + "audio/" + x["datei"], "w": x.get("welle", ""), "s": json.loads(z.read_text(encoding="utf-8"))["saetze"]})
    aus.sort(key=lambda x: (x["p"] == "b", -x["j"]))
    regeln = json.loads((Q / "stellen_sprache.json").read_text(encoding="utf-8"))[sprache.IST]
    kurz = lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":"))
    return "// Erzeugt von quelle/bauen.py\nwindow.STELLEN = " + kurz({"kw": T("KW"), **regeln})[:-1] + ',"folgen":[\n' + ",\n".join(map(kurz, aus)) + "\n]};\n"


if __name__ == "__main__":   # Wellenformen neuer Weltlage-Folgen, braucht ffmpeg und numpy
    from wellen import welle
    w = json.loads(WELLEN.read_text(encoding="utf-8")) if WELLEN.exists() else {}
    for f in schichten.lies("data/serie.json")["episodes"]:
        if f["id"] not in w:
            w[f["id"]] = welle(Q.parent / "weltlage-atlas" / schichten.lies(f"data/folgen/{f['id']}.json")["audio"])[0]
    WELLEN.write_text(json.dumps(w, indent=1) + "\n", encoding="utf-8", newline="\n")
