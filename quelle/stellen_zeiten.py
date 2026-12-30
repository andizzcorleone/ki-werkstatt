"""Satzzeiten für das Daten-Update: Drehbuch und Tonteile der Folge -> quelle/stellen/<datei>.json (für „Frag die Folgen“).

Läuft nur auf dem Laptop, braucht numpy und die Podcast-Ordner in claudesplayground. Satzgrenzen werden den Sprechpausen im
Ton zugeordnet: Jeder Satz soll so viel reine Sprechzeit bekommen, wie sein Text gesprochen braucht, längere Pausen gehen vor.
Eine Mitschrift durch Gemini verankert die Sätze.
Aufruf:  <Python mit google-genai> quelle/stellen_zeiten.py [--neu] [Teil des Dateinamens]
"""
import ast
import json
import re
import subprocess
import sys
import wave
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

Q = Path(__file__).resolve().parent
MODELL = "gemini-3.8-flash"
VERBRAUCH = []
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


def gewicht(s):
    """Sprechlänge in Zeichen: Zahlen und Abkürzungen brauchen länger, als sie geschrieben sind."""
    s = re.sub(r"\d+", lambda m: "x" * (len(m[0]) * 5 + 2), s)
    s = re.sub(r"\b[A-ZÄÖÜ]{2,5}\b", lambda m: "x" * (len(m[0]) * 3), s)
    return len(s) + 2


def pausen(datei):
    """Sprechpausen (Start, Ende) und die Länge des Tonteils."""
    with wave.open(str(datei)) as w:
        rate, x = w.getframerate(), np.frombuffer(w.readframes(w.getnframes()), dtype="<i2").astype(np.float32)
        x = x.reshape(-1, w.getnchannels()).mean(1)
    n = rate // 100
    laut = np.sqrt((x[: len(x) // n * n].reshape(-1, n) ** 2).mean(1) + 1)
    still = laut < np.percentile(laut, 90) * .035
    k = np.flatnonzero(np.diff(np.r_[0, still.astype(int), 0]))
    return [(a / 100, b / 100) for a, b in zip(k[::2], k[1::2]) if b - a >= 12], len(x) / rate


def ausrichten(texte, stille, dauer, anker=None):
    """Startzeit je Satz. Dynamische Suche über alle Zuordnungen von Satzgrenzen zu Pausen. anker: geschätzte Startzeiten aus der Mitschrift."""
    if len(texte) == 1:
        return [stille[0][1] if stille and stille[0][0] < .05 else 0.0]
    vorn = stille[0][1] if stille and stille[0][0] < .05 else 0.0
    innen = [(a, b) for a, b in stille if a > .3 and b < dauer - .3]
    if len(innen) < len(texte) - 1:
        sys.exit("Zu wenige Sprechpausen für die Zahl der Sätze")
    # Sprechzeit bis zu jeder Pause, ohne die Pausen davor
    sprech, summe = [], 0.0
    for a, b in innen:
        sprech.append(a - vorn - summe)
        summe += b - a
    ganz = dauer - vorn - summe
    g = np.array([gewicht(t) for t in texte], float)
    soll = g / g.sum() * ganz
    p, lang = np.array(sprech), np.array([min(b - a, 1.0) for a, b in innen])
    kosten = lambda d, i: (d - soll[i]) ** 2 / (.12 * soll[i] + .25)
    m, n = len(p), len(texte)
    beginn = np.array([b for a, b in innen])
    zug = lambda i: 0 if not anker else 3 * np.minimum((beginn - anker[i + 1]) ** 2, 9)   # Ausreißer der Mitschrift zählen begrenzt
    best, zurueck = kosten(p, 0) - 4 * lang + zug(0), []
    for i in range(1, n - 1):
        d = p[None, :] - p[:, None]
        c = np.where(d > .15, best[:, None] + kosten(d, i), np.inf)
        zurueck.append(c.argmin(0))
        best = c.min(0) - 4 * lang + zug(i)
    j = int((best + kosten(ganz - p, n - 1)).argmin())
    weg = [j]
    for z in reversed(zurueck):
        j = int(z[j])
        weg.append(j)
    return [vorn] + [innen[j][1] - .06 for j in reversed(weg)]


def mitschrift(datei, texte):
    """Startzeiten der Sätze laut Gemini, gemerkt neben dem Tonteil. Kostet Bruchteile eines Cents je Teil."""
    ablage = datei.with_suffix(".anker.json")
    if ablage.exists() and len(a := json.loads(ablage.read_text(encoding="utf-8"))) == len(texte):
        return a
    from google import genai
    from google.genai import types
    ton = subprocess.run(["ffmpeg", "-v", "error", "-i", str(datei), "-ac", "1", "-b:a", "48k", "-f", "mp3", "-"], capture_output=True, check=True).stdout
    frage = ("Du bekommst eine Tonaufnahme und ihre Sätze in der gesprochenen Reihenfolge. Gib für jeden Satz an, bei welcher Sekunde (eine Nachkommastelle) sein erstes Wort beginnt. "
             f"Antworte nur mit einer JSON-Liste aus genau {len(texte)} Zahlen in aufsteigender Reihenfolge.\n\n" + "\n".join(f"{i}. {t}" for i, t in enumerate(texte, 1)))
    client = genai.Client()
    for _ in range(3):
        try:
            x = client.models.generate_content(model=MODELL, contents=[types.Part.from_bytes(data=ton, mime_type="audio/mpeg"), frage], config={"response_mime_type": "application/json", "temperature": 0})
            a = [float(z) for z in json.loads(x.text)]
        except Exception as f:
            print("  Mitschrift fehlgeschlagen:", str(f)[:120])
            continue
        VERBRAUCH.append((x.usage_metadata.prompt_token_count, x.usage_metadata.total_token_count - x.usage_metadata.prompt_token_count))
        if len(a) == len(texte) and all(u <= v for u, v in zip(a, a[1:])):
            ablage.write_text(json.dumps(a), encoding="utf-8")
            return a
    return None   # ohne Mitschrift entscheidet allein die Sprechzeit


def main():
    nur = [a for a in sys.argv[1:] if not a.startswith("--")]
    po = funktionen(POD / "podcast.py", {"chunks", "CHUNK_CHARS"}, {})
    for f in json.loads((Q / "folgen.json").read_text(encoding="utf-8")):
        for x, l in ((f, ""), (f.get("en") or {}, "en")):
            if not x.get("datei"):
                continue
            jahr, nr = re.search(r"(\d{4})-kw(\d\d)", x["datei"]).groups()
            d, ziel = POD / f"episodes/{jahr}-KW{nr}", Q / "stellen" / (x["datei"][:-4] + ".json")
            if nur and not any(a in x["datei"] for a in nur) or ziel.exists() and "--neu" not in sys.argv:
                continue
            script = json.loads((d / ("script.en.json" if l else "script.json")).read_text(encoding="utf-8"))
            ordner = d / ("parts_en" if l else "parts")
            teile = list(enumerate(po["chunks"](script["segments"]), 1))
            assert len(teile) == len(list(ordner.glob("*.wav"))) - 1, f"{ordner}: Zahl der Tonteile passt nicht zum Drehbuch"
            t, aus = pausen(ordner / "00_hinweis.wav")[1] + 1, []
            stuecke = [(ordner / f"{n:02d}_{seg}.wav", [(z["speaker"], a) for z in turns for a in saetze(z["text"])]) for n, (seg, turns) in teile]
            with ThreadPoolExecutor(6) as e:
                anker = list(e.map(lambda x: mitschrift(x[0], [a for _, a in x[1]]) if len(x[1]) > 1 else None, stuecke))
            for (w, s), fest in zip(stuecke, anker):
                stille, dauer = pausen(w)
                for (wer, a), start in zip(s, ausrichten([a for _, a in s], stille, dauer, fest)):
                    aus.append([round(t + start, 1), wer[0], a])
                t += dauer + .6
            m, sek = map(int, x["dauer"].split(":"))
            assert abs(t - .6 - (m * 60 + sek)) < 3, f"{x['datei']}: Länge passt nicht ({t:.0f} s)"
            assert all(a[0] < b[0] for a, b in zip(aus, aus[1:])), f"{x['datei']}: Zeiten nicht aufsteigend"
            ziel.write_text(json.dumps({"saetze": aus}, ensure_ascii=False, indent=0) + "\n", encoding="utf-8", newline="\n")
            print(ziel.name, len(aus), "Sätze", round(t), "Tokens", sum(a for a, _ in VERBRAUCH), sum(b for _, b in VERBRAUCH), flush=True)


if __name__ == "__main__":
    main()
