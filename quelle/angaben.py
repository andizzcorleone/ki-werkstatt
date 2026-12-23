"""Fragt die Angaben für Impressum und Datenschutz ab und baut danach die Seiten.

Aufruf:  python quelle/angaben.py
Die Eingaben liegen in quelle/angaben.json. Diese Datei wird nicht eingecheckt.
Leere Eingabe übernimmt den bisherigen Wert.
"""
import json
import re

import bauen

FRAGEN = [
    ("name", "Vorname und Nachname", r"\S+\s+\S+", "Bitte Vor- und Nachnamen angeben."),
    ("strasse", "Straße und Hausnummer", r".*\D.*\d", "Bitte mit Hausnummer angeben. Ein Postfach reicht nicht."),
    ("ort", "PLZ und Ort", r"\d{5}\s+\S+", "Bitte so angeben: 12345 Musterstadt"),
    ("telefon", "Telefonnummer mit Ländervorwahl, zum Beispiel +49 ...", r"\+[\d\s/()-]{7,}$", "Bitte mit + und Ländervorwahl angeben."),
    ("email", "E-Mail-Adresse", r"[^@\s]+@[^@\s]+\.[^@\s]+$", "Das ist keine gültige E-Mail-Adresse."),
    ("mailanbieter", "Anbieter dieses Postfachs, zum Beispiel Microsoft oder GMX", r"\S+", "Bitte den Anbieter angeben."),
]


def main():
    alt = bauen.lies_angaben()
    neu = {k: v for k, v in alt.items() if k not in [f[0] for f in FRAGEN]}   # weitere Felder wie paypal bleiben stehen
    print("Diese Angaben stehen später öffentlich auf der Website.\n")
    for feld, frage, muster, fehler in FRAGEN:
        vorgabe = alt.get(feld, "")
        while True:
            wert = input(f"{frage}{f' [{vorgabe}]' if vorgabe else ''}: ").strip() or vorgabe
            if re.match(muster, wert) and not (feld == "strasse" and re.search("postfach", wert, re.I)):
                break
            print("  " + fehler)
        neu[feld] = wert
    bauen.ANGABEN.write_text(json.dumps(neu, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print()
    bauen.main()


if __name__ == "__main__":
    main()
