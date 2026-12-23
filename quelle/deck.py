"""Karten für das Unterstützer-Deck prüfen und aufnehmen.

  py -3.14 quelle/deck.py zeigen CODE       prüft den Code und legt eine Vorschau in den Temp-Ordner
  py -3.14 quelle/deck.py aufnehmen CODE    prüft, zeichnet die Bilder und trägt die Karte in deck.json ein
  py -3.14 quelle/deck.py entfernen PLATZ   gibt den Platz wieder frei, die Bilder wandern nach _archiv

Der Code kommt von Fremden. Er wird nie ausgeführt: Erlaubt sind nur bekannte Motive, Rahmen und Farben, kurze Texte
ohne Adressen und kleine Zahlen. Danach python quelle/bauen.py ausführen.
"""
import base64
import datetime as dt
import functools
import http.server
import json
import re
import shutil
import sys
import tempfile
import threading
import unicodedata
from pathlib import Path

Q = Path(__file__).resolve().parent
ZIEL = Q.parent
DATEI = Q / "deck.json"
BILDER = ZIEL / "bilder" / "deck"
ARCHIV = Path.home() / "claudesplayground" / "_archiv" / "ki-werkstatt-deck"
PLATZ = re.compile(r"(herz|karo|pik|kreuz)-(10|[2-9bdka])")
MOTIVE = {"laterne", "schluessel", "kompass", "kanne", "pilz", "boot", "kartenbastler", "nachtschicht", "planer", "abfahrt"}
RAHMEN = {"klar", "kante", "bogen"}
FARBEN = {"moos", "petrol", "ziegel", "pflaume", "schiefer"}
LAENGE = {"name": 24, "art": 18, "wirkung": 110, "spruch": 80}
FELDER = ("platz", "motiv", "rahmen", "farbe", *LAENGE, "kosten", "punkte")
ADRESSE = re.compile(r"https?:|www\.|://|@|\b[\w-]+\s?(\.|\(?dot\)?|\bpunkt\b)\s?(com|de|net|org|io|shop|info|eu|me|ly|xyz|app|link|biz|co|at|ch)\b|t\.me", re.I)


class Fehler(ValueError):
    pass


def lies_code(code):
    code = re.sub(r"\s+", "", code)
    if len(code) > 2400 or not re.fullmatch(r"KW1\.[A-Za-z0-9_-]+", code):
        raise Fehler("Das ist kein Kartencode.")
    roh = code[4:]
    try:
        werte = json.loads(base64.urlsafe_b64decode(roh + "=" * (-len(roh) % 4)).decode("utf-8"))
    except (ValueError, RecursionError):
        raise Fehler("Der Code ist beschädigt.") from None
    if not isinstance(werte, list) or len(werte) != len(FELDER):
        raise Fehler("Der Code hat nicht die erwarteten Felder.")
    k = dict(zip(FELDER, werte))
    if not isinstance(k["platz"], str) or not PLATZ.fullmatch(k["platz"]):
        raise Fehler("Unbekannter Platz.")
    for feld, erlaubt in (("motiv", MOTIVE), ("rahmen", RAHMEN), ("farbe", FARBEN)):
        if not isinstance(k[feld], str) or k[feld] not in erlaubt:
            raise Fehler(f"Unbekannte Angabe bei {feld}.")
    for feld, laenge in LAENGE.items():
        t = k[feld]
        if not isinstance(t, str):
            raise Fehler(f"{feld} ist kein Text.")
        t = re.sub(r"\s+", " ", unicodedata.normalize("NFC", t)).strip()
        if len(t) > laenge:
            raise Fehler(f"{feld} ist zu lang.")
        if any(unicodedata.category(z)[0] == "C" or not (z.isascii() or unicodedata.name(z, "").startswith("LATIN") or z in "„“”‚‘’»«–—…€·×°½¼¾é") for z in t) or re.search(r"[<>{}\\`]", t):
            raise Fehler(f"{feld} enthält unerlaubte Zeichen.")
        if ADRESSE.search(t):
            raise Fehler(f"{feld} enthält eine Adresse. Links und Werbung kommen nicht ins Deck.")
        k[feld] = t
    if not k["name"]:
        raise Fehler("Der Name fehlt.")
    for feld in ("kosten", "punkte"):
        if type(k[feld]) is not int or not 0 <= k[feld] <= 99:
            raise Fehler(f"{feld} muss eine Zahl von 0 bis 99 sein.")
    return k


def zeichne(k, ordner):
    """Zeichnet mit derselben Funktion wie der Kartengenerator, im Browser und ohne Netz."""
    from PIL import Image
    from playwright.sync_api import sync_playwright

    class Still(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    dienst = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Still, directory=ZIEL))
    threading.Thread(target=dienst.serve_forever, daemon=True).start()
    basis = f"http://127.0.0.1:{dienst.server_address[1]}/"
    ordner.mkdir(parents=True, exist_ok=True)
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(channel="msedge")
            s = b.new_page(viewport={"width": 1200, "height": 900})
            s.route("**/*", lambda r: r.continue_() if r.request.url.startswith((basis, "blob:", "data:")) else r.abort())
            s.goto(basis + "karten.html")
            s.wait_for_function("window.KARTEN && document.fonts.status === 'loaded'")
            s.evaluate("k => { document.body.innerHTML = '<div id=\"nur\">' + KARTEN.zeichne(k) + '</div>'; const s = document.querySelector('#nur svg'); s.style.display = 'block'; document.body.className = ''; }", k)
            s.wait_for_timeout(500)
            roh = ordner / f"{k['platz']}-roh.png"
            s.locator("#nur svg").screenshot(path=roh, omit_background=True)
            b.close()
    finally:
        dienst.shutdown()
    karte = Image.open(roh).convert("RGBA")
    klein = karte.resize((420, 587), Image.LANCZOS)
    klein.save(ordner / f"{k['platz']}.webp", quality=88)
    filz = Image.open(ZIEL / "bilder" / "filz.webp").convert("RGB")
    vorschau = Image.new("RGB", (1200, 630), "#17312f")
    for x in range(0, 1200, filz.width):
        for y in range(0, 630, filz.height):
            vorschau.paste(filz, (x, y))
    vorschau = Image.blend(vorschau, Image.new("RGB", vorschau.size, "#17312f"), .55)
    gross = karte.resize((401, 560), Image.LANCZOS)
    maske = Image.new("L", gross.size, 0)
    from PIL import ImageDraw
    ImageDraw.Draw(maske).rounded_rectangle((0, 0, 400, 559), 21, fill=255)
    vorschau.paste(gross.convert("RGB"), (400, 35), maske)
    vorschau.save(ordner / f"{k['platz']}.jpg", quality=86)
    roh.unlink()


def lade():
    return json.loads(DATEI.read_text(encoding="utf-8"))


def speichere(d):
    DATEI.write_text(json.dumps(d, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")


def main(art, wert):
    d = lade()
    if art == "entfernen":
        treffer = [k for k in d["karten"] if k["platz"] == wert]
        if not treffer:
            sys.exit("Auf diesem Platz liegt keine Karte.")
        ARCHIV.mkdir(parents=True, exist_ok=True)
        for x in (*BILDER.glob(f"{wert}.*"), ZIEL / "deck" / f"{wert}.html", ZIEL / "en" / "deck" / f"{wert}.html"):
            if x.exists():
                shutil.move(x, ARCHIV / f"{dt.datetime.now():%Y%m%d%H%M%S}-{x.parent.parent.name}-{x.name}")
        d["karten"].remove(treffer[0])
        speichere(d)
        return print("Platz ist wieder frei. Jetzt bauen und hochladen. In der Git-Historie bleibt die Karte sichtbar.")
    try:
        k = lies_code(wert)
    except Fehler as f:
        sys.exit(f"Abgelehnt: {f}")
    print(json.dumps(k, ensure_ascii=False, indent=2))
    if any(x["platz"] == k["platz"] for x in d["karten"]):
        sys.exit("Abgelehnt: Der Platz ist schon vergeben.")
    if art == "zeigen":
        ordner = Path(tempfile.mkdtemp(prefix="deck-"))
        zeichne(k, ordner)
        return print("Vorschau:", ordner / f"{k['platz']}.webp")
    zeichne(k, BILDER)
    d["karten"].append({**k, "seit": f"{dt.date.today():%Y-%m}"})
    speichere(d)
    print("Aufgenommen. Jetzt python quelle/bauen.py ausführen, ansehen und hochladen.")


if __name__ == "__main__":
    if len(sys.argv) != 3 or sys.argv[1] not in ("zeigen", "aufnehmen", "entfernen"):
        sys.exit(__doc__)
    main(*sys.argv[1:])
