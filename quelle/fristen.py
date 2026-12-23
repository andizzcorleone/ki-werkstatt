"""Fristenkalender: Liste für die Seite und Kalender zum Abonnieren, beides aus quelle/fristen.json.

datum   JJJJ-MM-TT. Bei "genau": "monat" gibt es noch keinen Tag, dann zählt nur der Monat (Datum auf den Ersten setzen).
art     "ende" (etwas fällt weg) oder "wechsel" (etwas wird umgestellt)
folge   wahlweise die Folge des Daten-Updates, die darüber berichtet
Die Kennung (id) bleibt gleich, auch wenn sich ein Termin verschiebt: Daran erkennen Kalender den Eintrag wieder.
"""
import datetime as dt
import html
import json
import re
import sys
from pathlib import Path

import sprache
from sprache import T

Q = Path(__file__).resolve().parent
DATEI = Q / "fristen.json"
KALENDER = "fristen/power-bi-fabric.ics"
MONATE = "Januar Februar März April Mai Juni Juli August September Oktober November Dezember".split()
ART = {"ende": "Ende", "wechsel": "Umstellung"}
VORLAUF = 28   # Tage, so lange vorher steht eine Erinnerung im Kalender
e = html.escape


def s(paar):
    return paar[0 if sprache.IST == "de" else 1]


def lies():
    d = json.loads(DATEI.read_text(encoding="utf-8"))
    fehler, ids = [], [f["id"] for f in d["fristen"]]
    for f in d["fristen"]:
        def pruefe(ok, text):
            if not ok:
                fehler.append(f"{f['id']}: {text}")
        pruefe(re.fullmatch(r"[a-z0-9-]+", f["id"]) and ids.count(f["id"]) == 1, "id doppelt oder mit falschen Zeichen")
        pruefe(f["genau"] in ("tag", "monat") and f["art"] in ART, "genau oder art unbekannt")
        pruefe(f["genau"] == "tag" or f["datum"].endswith("-01"), "bei genau = monat muss das Datum der Erste sein")
        pruefe(all(len(f[k]) == 2 and all(f[k]) for k in ("titel", "was", "tun")), "titel, was und tun brauchen Deutsch und Englisch")
        pruefe(max(map(len, f["titel"])) <= 44 and max(map(len, f["was"] + f["tun"])) <= 190, "Titel über 44 oder Text über 190 Zeichen")
        pruefe(re.match(r"https://([a-z0-9-]+\.)*microsoft\.com/", f["quelle"][1]), "Quelle muss eine Seite von Microsoft sein")
        dt.date.fromisoformat(f["datum"])
    if fehler:
        sys.exit("Bitte in quelle/fristen.json korrigieren:\n  " + "\n  ".join(fehler))
    d["fristen"].sort(key=lambda f: (f["datum"][:7], f["genau"] == "monat", f["datum"]))
    return d


def monat(d, jahr=False):
    m = MONATE[d.month - 1]
    return (m if sprache.IST == "de" else sprache.MONATE[m]) + (f" {d.year}" if jahr else "")


def wann(f):
    """Datum in Worten: „15. Januar 2027“ oder „im Februar 2027“."""
    d = dt.date.fromisoformat(f["datum"])
    if f["genau"] == "monat":
        return f"{T('im')} {monat(d, True)}"
    return f"{d.day}. {monat(d, True)}" if sprache.IST == "de" else f"{d.day} {monat(d, True)}"


def liste(folgen):
    """Alle Einträge stehen vollständig in der Seite. js/fristen.js macht daraus Zeitstrahl, Auswahl und Restzeit."""
    d, teile = lies(), []
    for f in d["fristen"]:
        t = dt.date.fromisoformat(f["datum"])
        blatt = f'<b>{t.day if f["genau"] == "tag" else "–"}</b><small>{monat(t)[:3]}</small>'
        folge = f' <a href="power-bi/{f["folge"]}.html">{T("Folge dazu")}</a>' if f.get("folge") in folgen else ""
        teile.append(f"""<li class="frist frist-{f["art"]}" id="frist-{f["id"]}" data-datum="{f["datum"]}" data-genau="{f["genau"]}">
<h2><button type="button" class="frist-zeile" aria-expanded="true"><span class="blatt-tag" aria-hidden="true">{blatt}</span><span class="frist-titel">{e(s(f["titel"]))}<small>{e(f["bereich"])}</small></span><span class="frist-rest"></span></button></h2>
<div class="frist-inhalt">
<p class="frist-wann"><span>{T(ART[f["art"]])}</span> <time datetime="{f["datum"] if f["genau"] == "tag" else f["datum"][:7]}">{wann(f)}</time></p>
<p class="frist-gross" aria-hidden="true">{e(s(f["titel"]))}</p>
<h3>{T("Was sich ändert")}</h3>
<p>{e(s(f["was"]))}</p>
<h3>{T("Was zu tun ist")}</h3>
<p>{e(s(f["tun"]))}</p>
<p class="frist-links"><a href="{e(f["quelle"][1])}" rel="noopener">{T("Quelle")}: {e(f["quelle"][0])}</a>{folge}</p>
</div>
</li>""")
    offen = " ".join(f'<li><a href="{e(o["quelle"])}" rel="noopener">{e(s(o["titel"]))}</a> {e(s(o["text"]))}</li>' for o in d["offen"])
    stand = dt.date.fromisoformat(d["stand"])
    stand = f"{stand.day}. {monat(stand, True)}" if sprache.IST == "de" else f"{stand.day} {monat(stand, True)}"
    return f"""<ol class="fristen-liste" id="fristen-liste">
{chr(10).join(teile)}
</ol>
<div class="fristen-fuss"><p><b>{T("Noch ohne Termin")}</b></p><ul>{offen}</ul><p class="fristen-stand">{T("Geprüft am")} {stand}. {T("Microsoft kann Termine verschieben.")}</p></div>"""


def suche():
    return [{"a": T("Frist"), "t": s(f["titel"]), "x": f"{wann(f)[0].upper()}{wann(f)[1:]}. {s(f['was'])}", "u": f"fristen.html#frist-{f['id']}"} for f in lies()["fristen"]]


def kalender(adresse):
    """iCalendar nach RFC 5545: ganztägige Einträge, dazu je eine Erinnerung vier Wochen vorher."""
    d = lies()
    stempel, seite = d["stand"].replace("-", "") + "T000000Z", adresse + ("" if sprache.IST == "de" else "en/") + "fristen.html"

    def roh(x):
        return x.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\n", "\\n")

    def falte(z):   # höchstens 75 Bytes je Zeile, Umlaute nie trennen
        aus, teil = [], ""
        for c in z:
            if len((teil + c).encode()) > (75 if not aus else 74):
                aus.append(teil)
                teil = ""
            teil += c
        return "\r\n ".join(aus + [teil])

    z = ["BEGIN:VCALENDAR", "VERSION:2.0", f"PRODID:-//KI-Werkstatt//Fristenkalender//{sprache.IST.upper()}", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
         "X-WR-CALNAME:" + roh(T("Fristen Power BI und Fabric")), "REFRESH-INTERVAL;VALUE=DURATION:P1D", "X-PUBLISHED-TTL:P1D"]
    for f in d["fristen"]:
        tag = dt.date.fromisoformat(f["datum"])
        text = f"{T(ART[f['art']])}: {wann(f)}\n\n{s(f['was'])}\n\n{T('Was zu tun ist')}: {s(f['tun'])}\n\n{T('Quelle')}: {f['quelle'][1]}\n{seite}#frist-{f['id']}"
        kopf = f"{T(ART[f['art']])}: {s(f['titel'])}" + (f" ({wann(f)})" if f["genau"] == "monat" else "")
        for zusatz, am, titel in (("", tag, kopf), ("-erinnerung", tag - dt.timedelta(VORLAUF), f"{T('In 4 Wochen')}: {s(f['titel'])}")):
            z += ["BEGIN:VEVENT", f"UID:{f['id']}{zusatz}-{sprache.IST}@ki-werkstatt", f"DTSTAMP:{stempel}", f"DTSTART;VALUE=DATE:{am:%Y%m%d}", f"DTEND;VALUE=DATE:{am + dt.timedelta(1):%Y%m%d}",
                  "SUMMARY:" + roh(titel), "DESCRIPTION:" + roh(text), f"URL:{seite}#frist-{f['id']}", "TRANSP:TRANSPARENT", "END:VEVENT"]
    return "\r\n".join(map(falte, z + ["END:VCALENDAR"])) + "\r\n"


def einsetzen(inhalt, projekte, adresse):
    if "{{fristen}}" not in inhalt:
        return inhalt
    folgen = {f["id"] for p in projekte if p["id"] == "power-bi" for f in p["liste"]}
    ziel = adresse + ("" if sprache.IST == "de" else "en/") + KALENDER
    return inhalt.replace("{{fristen}}", liste(folgen)).replace("{{abo}}", ziel.replace("https://", "webcal://")).replace("{{abo-adresse}}", ziel).replace("{{abo-datei}}", KALENDER)


def schreibe(ziel, adresse):
    p = sprache.ordner(ziel) / KALENDER
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_bytes(kalender(adresse).encode("utf-8"))
