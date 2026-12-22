# KI-Werkstatt

Statische Website mit Podcast, Projektseite und Kartengenerator. Keine Abhängigkeiten, keine externen Dienste.

## Struktur
Vier Ebenen, die beim Wachsen gleich bleiben:

1. **Startseite:** höchstens vier ausgewählte Karten und je Sendung eine Textzeile zur neuesten Folge.
2. **Projekte:** alle Projekte nach Kategorie (Hören, Ausprobieren, Werkzeuge). Leere Kategorien erscheinen nicht.
3. **Projektseite:** eine von drei Vorlagen, `podcast`, `anwendung` oder `beschreibung`.
4. **Folge:** eigene Seite je Podcast-Folge. Auf der Projektseite stehen die neuesten fünf, ältere im Archiv.

Die Navigation enthält nie einzelne Projekte. Farben gehören zur Kategorie, nicht zum Projekt.
Aufgenommen wird nur, was man hören, ausprobieren oder nachbauen kann.

## Ein Bildschirm am PC
Ab 1200 x 560 Pixel passt jede Seite ohne Scrollen auf den Bildschirm (Klasse `schirm`, gesetzt in `js/uebergang.js`). Lange Listen und Artikel werden umgeblättert. Darunter, also auf Handy und Tablet, wird normal gescrollt.

Gescrollt wird am PC nur, wo sich dabei etwas aufbaut: bei Weltlage und Kartengenerator (`js/szene.js`). Impressum und Datenschutz scrollen normal. Neue Seiten vom Typ `beschreibung` und `anwendung` brauchen dafür eine eigene Gestaltung in `css/stil.css`.

Die Landkarte der Szene beruht auf Natural Earth (gemeinfrei).

## Filztisch

Alle Seiten liegen auf demselben Filz (`body::before`, `bilder/filz.webp`). Die Bühne ist die gewählte Karte in groß, Texte stehen auf Papier. Farben für Filz stehen in `:root`, für Karton und Papier im Block direkt darunter. Der Atlas bekommt dieselben Farben über `atlas_web/web_bauen.py`.

## Technologien auf „Über mich“

Je Technologie ein `<li>` in `quelle/seiten/ueber-mich.html` und ein Zeichen in `bilder/logos/`. Logos unverändert lassen und im Impressum unter „Marken“ nennen.

## Neues Projekt ergänzen
1. In `quelle/projekte.json` einen Eintrag anlegen. `id` wird zur Adresse und sollte sich danach nicht mehr ändern.
2. Motiv als `quelle/motive/<name>.svg` ablegen: Feld 200 x 150, Farbe `currentColor`. Für die Startseite zusätzlich möglich: gemaltes Bild 720 x 576 als `bilder/<name>.webp` und deckungsgleich der Kupferstich als `bilder/<name>-stich.webp` (zu sehen ist der Stich, `js/linse.js` lässt am Mauszeiger das gemalte Bild durchscheinen), eingetragen als `"bild": "<name>"`. Lange Titel bekommen mit `"trennung": "Karten|generator"` eine Trennstelle.
3. Inhalt als `quelle/seiten/<id>.html` schreiben (bei `podcast` freiwillig).
4. `python quelle/bauen.py` ausführen. Fehlende oder falsche Angaben werden gemeldet.

Alle laufenden Projekte liegen auf der Startseite: am PC vier zugleich, am Handy eins, der Rest läuft im Karussell mit. `"startseite": 1` und höher legt die Reihenfolge fest und nimmt die Sendung in „Zuletzt erschienen“ auf, `"archiv": true` verschiebt ein Projekt ins Archiv. Skripte für eine Anwendung liegen in `js/` und stehen im Feld `skripte`.

## Neue Folge ergänzen
1. MP3 nach `audio/` legen, zum Beispiel `daten-update-2027-kw02.mp3`. Jahr und Woche im Dateinamen bestimmen Adresse und Reihenfolge.
2. In `quelle/folgen.json` einen Eintrag ergänzen. Kapitel stehen als `[Sekunde, Titel]` unter `kapitel`, sie sind freiwillig.
3. `py -3.14 quelle/wellen.py` berechnet die Wellenform.
4. `python quelle/bauen.py` ausführen und die geänderten Seiten committen.

## Obstsalat
`js/obstsalat.js` ist das ganze Spiel. Mit Webcam vergleicht es je zwei verkleinerte Kamerabilder und wertet Bewegung im Umkreis des Obsts, ohne Bibliothek und ohne Netzwerk. Das Feld `"einseitig": true` in `quelle/projekte.json` hält eine Anwendung am PC auf einem Bildschirm.

## Lineage in 3D
`js/lineage.js` zeichnet die Ebenen selbst auf Canvas, ohne Bibliothek. Das Beispiel ist erfunden und steht oben in der Datei (`QUELLEN`, `TABELLEN`, `BEZIEHUNGEN`, `KACHELN`). Kommen Elemente dazu, braucht `MISCHUNG` ebenso viele Plätze. Echte Modelle oder Berichte aus Projekten gehören nicht hierher.

## Weltlage-Atlas
`weltlage-atlas/` ist eine eigene kleine Anwendung und wird fertig hierher gebaut, nicht von `bauen.py`. Quelle ist das private Weltlage-Projekt (`atlas_web/web_bauen.py`). Dateien hier nicht von Hand ändern. Neue Folgen zusätzlich in `quelle/seiten/weltlage.html` und unter `suche` in `quelle/projekte.json` eintragen.

## Impressum ändern
`python quelle/angaben.py` fragt alle Angaben ab und baut die Seiten neu. Die Eingaben stehen in `quelle/angaben.json`, die nicht eingecheckt wird.

## Linkvorschau
`quelle/vorschau.py` erzeugt die Bilder in `bilder/`. Bei einer neuen Domain `ADRESSE` in `quelle/bauen.py` ändern.

## Aufbau
- `quelle/`: Inhalte, Vorlage und Bauskript. Die HTML-Dateien im Hauptordner werden daraus erzeugt.
- `js/config.js`: Basis-Adresse für alle Audiodateien. Bei einem Umzug auch `media-src` in `quelle/vorlage.html` anpassen.
- `js/tisch.js`: Kartentisch der Startseite. `js/player.js`: Podcast-Player. `js/suche.js`: Schnellsuche. `js/globus.js`: der Globus aus dem Weltlage-Atlas. Seine Karten `bilder/erde-*.webp` zeichnet `py -3.14 quelle/erde.py` aus den Atlasdaten (Natural Earth, gemeinfrei).
- `quelle/schichten.py`: baut auf der Weltlage-Seite die Folgenliste und die vier Schichten je Folge aus `weltlage-atlas/data`. Neue Folge: in `quelle/schichten.json` Kartenausschnitt, vier Kurztexte und Orte eintragen (Szenen-IDs aus der Folge), dann `quelle/erde.py` und `quelle/bauen.py` ausführen. Ohne Eintrag erscheint die Folge nur in der Liste und auf dem Globus.
- `js/uebergang.js`: lässt Karten beim Seitenwechsel aufklappen (Browser ohne View Transitions wechseln normal).
- `js/karten.js`: Kartengenerator, läuft vollständig im Browser. Karten in der Schachtel stehen in `SET`, gemalte Bilder (880 × 643) und Deckel (720 × 960) in `bilder/karten/`. Nur Bilder verwenden, auf denen niemand außer Andi zu sehen ist, keine Logos oder Texte anderer Spiele.
- `js/schachtel.js`: 3D-Schachtel mit Deckel, Fächer und eigenen Karten. Steuerung wie im Kartenprüfstand (ziehen dreht, Mausrad oder zwei Finger zoomen, vier Ansichten). Alle Seiten teilen sich `css/stil.css`: neue Klassennamen vorher suchen, die Wände heißen deshalb `w-vorn` usw. Neuer Deckel: Bild `deckel-<id>.webp`, Name in `NAMEN`, Auswahl in `quelle/seiten/karten.html`, Tuchfarbe `--tuch` in `css/stil.css`.

## Grenzen von GitHub Pages
Höchstens 1 GB für die Website, rund 100 GB Abrufe im Monat, 100 MiB je Datei. Ab etwa 500 MB Audio sollte es auf einen anderen Speicher umziehen.

## Lokal ansehen
`python -m http.server 8080` im Hauptordner starten und `http://localhost:8080` öffnen.

## Weg zur Startseite
Haus und „KI-Werkstatt“ stehen auf jeder Seite oben links an derselben Stelle. Die Kopfzeile (`.kopf`, Höhe `--kopf`) bleibt beim Scrollen stehen, Szenen beginnen darunter (`--klebt`). Der Atlas hat dafür den festen Link `.heim`. Er entsteht in `atlas_web/web_bauen.py` und rechnet mit denselben Maßen: Wer `--kopf` oder `--rand` ändert, passt beide Stellen an.

## Weiterhören
`js/weiter.js` merkt sich Folge, Stelle und Tempo in `sessionStorage` (Feld `hoeren`, bis zum Schließen des Tabs) und zeigt auf jeder Seite den Mini-Player. `js/player.js` und der Atlas (`atlas_web/web_bauen.py`) schreiben dasselbe Feld. Der Datenschutztext beschreibt das, bei Änderungen dort nachziehen.

## Nächstes Projekt
`bauen.py` hängt an jede Projektseite den Weg zum nächsten laufenden Projekt an, in der Reihenfolge von `projekte.json`. Neue Projekte und die Fehlerseite brauchen dafür nichts Eigenes.
