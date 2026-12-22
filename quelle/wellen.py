"""Berechnet die Wellenform neuer Folgen und trägt sie in quelle/folgen.json ein.

Braucht ffmpeg und numpy. Aufruf:  py -3.14 quelle/wellen.py
"""
import json
import subprocess
from pathlib import Path

import numpy as np

Q = Path(__file__).resolve().parent
BALKEN = 120
ZEICHEN = "0123456789abcdefghijklmnopqrstuvwxyz"


def welle(datei):
    roh = subprocess.run(["ffmpeg", "-v", "error", "-i", str(datei), "-ac", "1", "-ar", "4000", "-f", "s16le", "-"],
                         capture_output=True, check=True).stdout
    s = np.frombuffer(roh, dtype="<i2").astype(float)
    # Mittelwert der lautesten Stellen je Abschnitt, damit Sprechpausen sichtbar bleiben
    w = np.array([np.sqrt((t.reshape(-1, 50)[:, :] ** 2).mean(1)).std() for t in
                  (t[: len(t) // 50 * 50] for t in np.array_split(s, BALKEN))])
    w = (w - w.min()) / (w.max() - w.min())
    return "".join(ZEICHEN[int(round(6 + x * 29))] for x in w), len(s) / 4000


if __name__ == "__main__":
    folgen = json.loads((Q / "folgen.json").read_text(encoding="utf-8"))
    for f in folgen:
        for x in (f, f.get("en") or {}):          # die englische Vertonung steht im Feld "en"
            if x.get("welle") or not x.get("datei"):
                continue
            x["welle"], sekunden = welle(Q.parent / "audio" / x["datei"])
            print(f["kw"], x["datei"], round(sekunden, 1), x["welle"])
    (Q / "folgen.json").write_text(json.dumps(folgen, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
