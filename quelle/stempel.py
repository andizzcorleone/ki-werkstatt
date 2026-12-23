"""Hängt an Gestaltung und Skripte eine Kennung aus ihrem Inhalt (stil.css?v=1a2b3c4d).

Ohne Kennung mischt der Browser nach dem Hochladen bis zu zehn Minuten lang neue Seiten mit alten Dateien aus seinem Zwischenspeicher.
"""
import hashlib
import re
from pathlib import Path

ZIEL = Path(__file__).resolve().parent.parent
BEZUG = re.compile(r'(<(?:link rel="stylesheet" href|script src)=")([^"?:]+\.(?:css|js))(?:\?v=\w+)?(")')


def stemple(wurzel="/ki-werkstatt/"):
    kennung = {}
    for seite in [*ZIEL.glob("*.html"), *(x for o in ("power-bi", "bausatz", "deck") for x in (ZIEL / o).glob("*.html")), *(ZIEL / "weltlage-atlas").glob("*.html"), *(ZIEL / "en").rglob("*.html")]:
        def ersetze(m):
            d = (ZIEL / m[2].removeprefix(wurzel) if m[2].startswith("/") else seite.parent / m[2]).resolve()
            if d not in kennung:   # Zeilenenden vereinheitlichen, damit Git nichts verschiebt
                kennung[d] = hashlib.sha256(d.read_bytes().replace(b"\r\n", b"\n")).hexdigest()[:8]
            return f"{m[1]}{m[2]}?v={kennung[d]}{m[3]}"
        alt = seite.read_text(encoding="utf-8")
        neu = BEZUG.sub(ersetze, alt)
        if neu != alt:
            seite.write_text(neu, encoding="utf-8", newline="\n")
    return len(kennung)


if __name__ == "__main__":
    print(stemple(), "Dateien mit Kennung versehen.")
