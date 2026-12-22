# KI-Werkstatt

Statische Website mit Podcast, Projektseite und Kartengenerator. Keine Abhängigkeiten, keine externen Dienste.

## Neue Folge ergänzen
1. MP3 nach `audio/` legen, zum Beispiel `daten-update-2027-kw02.mp3`.
2. In `quelle/folgen.json` oben einen Eintrag ergänzen.
3. `py -3.14 quelle/wellen.py` berechnet die Wellenform. Kapitel stehen als `[Sekunde, Titel]` unter `kapitel`, sie sind freiwillig.
4. `python quelle/bauen.py` ausführen und die geänderten Seiten committen.

## Impressum ändern
`python quelle/angaben.py` fragt alle Angaben ab und baut die Seiten neu. Die Eingaben stehen in `quelle/angaben.json`, die nicht eingecheckt wird.

## Linkvorschau
`quelle/vorschau.py` erzeugt die Bilder in `bilder/`. Bei einer neuen Domain `ADRESSE` in `quelle/bauen.py` ändern.

## Aufbau
- `quelle/`: Inhalte, Vorlage und Bauskript. Die HTML-Dateien im Hauptordner werden daraus erzeugt.
- `js/config.js`: Basis-Adresse für alle Audiodateien. Bei einem Umzug auch `media-src` in `quelle/vorlage.html` anpassen.
- `js/tisch.js`: Kartentisch der Startseite. `js/player.js`: Podcast-Player. `js/suche.js`: Schnellsuche. `js/globus.js`: Globus, Landpunkte aus Natural Earth (gemeinfrei).
- `js/uebergang.js`: lässt Karten beim Seitenwechsel aufklappen (Browser ohne View Transitions wechseln normal).
- `js/karten.js`: Kartengenerator, läuft vollständig im Browser.

## Grenzen von GitHub Pages
Höchstens 1 GB für die Website, rund 100 GB Abrufe im Monat, 100 MiB je Datei. Ab etwa 500 MB Audio sollte es auf einen anderen Speicher umziehen.

## Lokal ansehen
`python -m http.server 8080` im Hauptordner starten und `http://localhost:8080` öffnen.
