"""Satzzeiten für das Daten-Update: Drehbuch und Tonteile der Folge -> quelle/stellen/<datei>.json (für „Frag die Folgen“).

Läuft nur auf dem Laptop, braucht ffmpeg und die Podcast-Ordner in claudesplayground. Verfahren wie bei der Weltlage
(16_weltlage-podcast/atlas.py): Satzgrenzen werden den Sprechpausen im Ton zugeordnet. Aufruf:  py -3.14 quelle/stellen_zeiten.py
"""
import ast
import json
import re
import sys
import wave
from pathlib import Path

Q = Path(__file__).resolve().parent
BIZ = Path.home() / "claudesplayground/01_Business"
POD = BIZ / "15_data-analytics-podcast"


def funktionen(datei, namen, extra):
    """Holt einzelne Funktionen aus einem Skript, ohne es mit allen Abhängigkeiten zu laden."""
    baum = ast.parse(datei.read_text(encoding="utf-8"))
    knoten = [n for n in baum.body if isinstance(n, ast.FunctionDef) and n.name in namen or isinstance(n, ast.Assign) and any(getattr(t, "id", "") in namen for t in n.targets)]
    raum = dict(extra)
    exec(compile(ast.Module(knoten, []), str(datei), "exec"), raum)
    return raum


def saetze(text):
    """Teilt in Sätze, aber nicht nach Zahlen („28. Dezember“) und Abkürzungen („z. B.“)."""
    aus = []
    for s in re.split(r"(?<=[.!?…])\s+(?=[A-ZÄÖÜ„\"0-9])", text.strip()):
        if aus and re.search(r"(\b\d{1,2}|\b[A-Za-z]|\b(bzw|ca|etc|inkl|vgl|Nr|Dr|St))\.$", aus[-1]):
            aus[-1] += " " + s
        else:
            aus.append(s)
    return aus


def main():
    import shutil, subprocess
    at = funktionen(BIZ / "16_weltlage-podcast/atlas.py", {"silences", "align"}, {"re": re, "subprocess": subprocess, "shutil": shutil, "Path": Path})
    po = funktionen(POD / "podcast.py", {"chunks", "CHUNK_CHARS"}, {})
    for f in json.loads((Q / "folgen.json").read_text(encoding="utf-8")):
        for x, l in ((f, ""), (f.get("en") or {}, "en")):
            if not x.get("datei"):
                continue
            jahr, nr = re.search(r"(\d{4})-kw(\d\d)", x["datei"]).groups()
            d, ziel = POD / f"episodes/{jahr}-KW{nr}", Q / "stellen" / (x["datei"][:-4] + ".json")
            if ziel.exists() and "--neu" not in sys.argv:
                continue
            script = json.loads((d / ("script.en.json" if l else "script.json")).read_text(encoding="utf-8"))
            ordner = d / ("parts_en" if l else "parts")
            teile = list(enumerate(po["chunks"](script["segments"]), 1))
            assert len(teile) == len(list(ordner.glob("*.wav"))) - 1, f"{ordner}: Zahl der Tonteile passt nicht zum Drehbuch"
            lang = lambda w: (lambda h: h.getnframes() / h.getframerate())(wave.open(str(w)))
            t, aus = lang(ordner / "00_hinweis.wav") + 1, []
            for n, (seg, turns) in teile:
                w = ordner / f"{n:02d}_{seg}.wav"
                s = [(z["speaker"], a) for z in turns for a in saetze(z["text"])]
                dauer = lang(w)
                for (wer, a), start in zip(s, at["align"]([a for _, a in s], dauer, at["silences"](w))):
                    aus.append([round(t + start, 1), wer[0], a])
                t += dauer + .6
            m, sek = map(int, x["dauer"].split(":"))
            assert abs(t - .6 - (m * 60 + sek)) < 3, f"{x['datei']}: Länge passt nicht ({t:.0f} s)"
            assert all(a[0] < b[0] for a, b in zip(aus, aus[1:])), f"{x['datei']}: Zeiten nicht aufsteigend"
            ziel.write_text(json.dumps({"saetze": aus}, ensure_ascii=False, indent=0) + "\n", encoding="utf-8", newline="\n")
            print(ziel.name, len(aus), "Sätze", round(t))


if __name__ == "__main__":
    main()
