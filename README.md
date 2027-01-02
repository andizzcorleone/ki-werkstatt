# KI-Werkstatt

Statische Website mit Podcasts, Projekten und Kartengenerator. Keine Abhängigkeiten, keine externen Dienste. Das Besondere: Jedes Projekt zeigt, was es gekostet hat und was schiefging, und gibt einen Bausatz zum Mitnehmen.

## Struktur
Vier Ebenen, die beim Wachsen gleich bleiben:

1. **Startseite:** zwei Felder, zuerst Allgemein, dann Power BI. Jedes zeigt die neueste Folge und zwei Karten.
2. **Bereiche:** `allgemein.html` und `power-bi-projekte.html`, beide im Menü. `power-bi.html` bleibt die Seite des Podcasts. `projekte.html` zeigt weiter alles zusammen, steht aber nicht mehr im Menü.
3. **Projektseite:** eine von drei Vorlagen, `podcast`, `anwendung` oder `beschreibung`.
4. **Folge:** eigene Seite je Podcast-Folge. Auf der Projektseite stehen die neuesten fünf, ältere im Archiv.

Die Navigation enthält die beiden Bereiche, nie einzelne Projekte. Farben gehören zum Bereich: Allgemein Petrol, Power BI Gelb. Welches Projekt wohin gehört, steht in `quelle/projekte.json` unter `kategorie`.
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

Auf der Startseite liegen je Bereich zwei Karten: zuerst die Sendung, dann das Projekt mit der kleinsten Zahl unter `"startseite"`. Von Dezember bis April zählt stattdessen `"startseite_winter"`, falls vorhanden (Skitag); der Wechsel kommt mit dem nächsten Bau. `"archiv": true` verschiebt ein Projekt ins Archiv. Skripte für eine Anwendung liegen in `js/` und stehen im Feld `skripte`.

## Bausatz und Kassenzettel
Jedes Projekt braucht einen Eintrag in `quelle/bausatz.json`, daraus entsteht `bausatz/<id>.html`. Jeder Text steht als `[deutsch, englisch]`.
- Kassenzettel: nur Gemessenes oder Belegtes eintragen, sonst „nicht gemessen“.
- Bausatz: Fragen (`felder`) füllen die `{platzhalter}` im `prompt`. Dazu zwei Proben, woran man ein gutes Ergebnis erkennt.
- `js/bausatz.js` setzt die Antworten ein. Es überträgt und speichert nichts.

## Community-Deck
**Karte und Geld bleiben getrennt.** Jeder darf kostenlos einreichen, auf der Deck-Seite steht kein PayPal-Link und auf „Unterstützen“ kein Verweis auf das Deck. Kein Mindestbetrag, kein „Dankeschön“, keine Rückzahlung.
Eingesandte Karten kommen als Code (`KW2.…`) per E-Mail. Immer über das Werkzeug aufnehmen, nie von Hand in `quelle/deck.json` schreiben, denn es prüft Länge, Zeichen und Links:
Mit eigenem Bild hängt eine Kartendatei (`karte-herz-d.txt`) an der E-Mail. **Nur diese .txt speichern, andere Anhänge nie öffnen.** Statt CODE geht dann der Pfad der Datei.
1. `py -3.14 quelle/deck.py zeigen CODE`, Karte ansehen. Bei eigenen Bildern: keine erkennbaren Menschen, keine fremden Marken oder Figuren, nichts Anstößiges. Im Zweifel ablehnen.
2. `py -3.14 quelle/deck.py aufnehmen CODE`, dann `python quelle/bauen.py`
3. Rückzug oder Fehler: `py -3.14 quelle/deck.py entfernen herz-d`
4. Widerruf der Einwilligung: Karte entfernen und zusätzlich aus der Git-Historie löschen (das Repo ist öffentlich), das steht so im Datenschutz

Schutz: Texte ohne Links und Steuerzeichen, Bild nur als JPEG mit 880 × 643 Punkten und höchstens 245 KB. Geöffnet wird es allein im abgeschotteten Browser, veröffentlicht wird nur die neu gezeichnete Karte.

Keine echten Namen ohne ausdrücklichen Wunsch, keine Werbung. 20 Plätze (Zehn bis Ass). Die gemessenen Kosten je Folge für „Unterstützen“ stehen in `quelle/kosten.json`.

## Podcast-Feeds
`bauen.py` schreibt `power-bi/feed.xml` und `weltlage/feed.xml` (auch unter `en/`). Titelbilder: `py -3.14 quelle/cover.py`. Mit den Adressen lassen sich die Podcasts bei Spotify und Apple anmelden. Die E-Mail-Adresse steht für die Bestätigung im Feed.

## Mitmachen
Abstimmung und Zuschriften laufen über einen getrennten Dienst (`claudesplayground/01_Business/18_werkstatt-dienst`). Erst mit `"dienst": "https://…"` in `quelle/angaben.json` entstehen `mitmachen.html`, der Link in der Fußzeile und der Absatz im Datenschutz. Themen: `quelle/mitmachen.json`. Freigegebene Zuschriften von Hand in `quelle/zuschriften.json` eintragen (`name`, `text`), gezeigt werden die letzten drei.

## Frag die Folgen
`fragen.html` durchsucht alle gesprochenen Sätze beider Podcasts im Browser und spielt genau diese Stellen ab, ohne Sprachmodell und ohne Verbindung nach außen. Die Seite gehört zu beiden Podcasts und ist deshalb kein Projekt mit eigener Karte. Wege dorthin: Startseite, Schnellsuche, Weltlage, Power BI Update.
- `quelle/stellen_zeiten.py` berechnet die Satzzeiten des Power BI Updates (nur auf dem Laptop, rund 0,03 $ je Fassung) und legt sie in `quelle/stellen/` ab. Die Weltlage bringt ihre Zeiten aus dem Atlas mit.
- `py -3.14 quelle/stellen.py` ergänzt fehlende Wellenformen der Weltlage. `bauen.py` schreibt daraus `js/stellen.js` und `js/en/stellen.js`.
- Füllwörter, verwandte Begriffe und Beispielfragen stehen je Sprache in `quelle/stellen_sprache.json`.
- `js/fragen.js` sucht und spielt, `js/kugel.js` ist der kleine Globus.

## Neue Folge ergänzen
1. MP3 nach `audio/` legen, zum Beispiel `daten-update-2027-kw02.mp3`. Jahr und Woche im Dateinamen bestimmen Adresse und Reihenfolge.
2. In `quelle/folgen.json` einen Eintrag ergänzen. Kapitel stehen als `[Sekunde, Titel]` unter `kapitel`, sie sind freiwillig. Genauere Titel für Spotify und Apple stehen je Sprache in `quelle/kapitel.json` (höchstens 40 Zeichen, so viele wie Kapitel). Fehlen sie, gelten die Namen aus dem Player. Das gilt auch für neue Weltlage-Folgen, dort mit der Kennung der Folge.
3. `py -3.14 quelle/wellen.py` berechnet die Wellenform.
4. `python quelle/bauen.py` ausführen und die geänderten Seiten committen.

## Obstsalat
`js/obstsalat.js` ist das ganze Spiel. Mit Webcam vergleicht es je zwei verkleinerte Kamerabilder und wertet Bewegung im Umkreis des Obsts, ohne Bibliothek und ohne Netzwerk. Das Feld `"einseitig": true` in `quelle/projekte.json` hält eine Anwendung am PC auf einem Bildschirm.

## Skitag
`skitag.html` ist die Projektseite, das Spiel selbst liegt fertig gebaut in `skitag-spiel/` (eigene CSP, keine fremden Server). Gebaut wird es außerhalb dieses Repositorys, hier nichts von Hand ändern.

- Diashow auf der Projektseite: Bilder in `bilder/skitag/` (1600 und 800 Pixel breit), Video in `film/skitag.mp4` und `film/skitag-klein.mp4`, Ablauf in `js/skitag.js`.
- `skitag-spiel/privat/` enthält verschlüsselte Dateien (PBKDF2-SHA-256 mit 1 Mio. Runden, AES-256-GCM). Sie beziehen sich auf die genauen Bytes von `skitag-spiel/spiele/`, deshalb steht der Ordner in `.gitattributes` auf `-text`. Nach jedem neuen Bau müssen sie neu erzeugt werden.
- Kennwörter und unverschlüsselte private Inhalte gehören nie in dieses Repository.

## Lineage in 3D
`js/lineage.js` zeichnet die Ebenen selbst auf Canvas, ohne Bibliothek. Das Beispiel ist erfunden und steht oben in der Datei (`QUELLEN`, `TABELLEN`, `BEZIEHUNGEN`, `KACHELN`). Kommen Elemente dazu, braucht `MISCHUNG` ebenso viele Plätze. Echte Modelle oder Berichte aus Projekten gehören nicht hierher.

## Weltlage-Atlas
`weltlage-atlas/` ist eine eigene kleine Anwendung und wird fertig hierher gebaut, nicht von `bauen.py`. Quelle ist das private Weltlage-Projekt (`atlas_web/web_bauen.py`). Dateien hier nicht von Hand ändern. Neue Folgen zusätzlich in `quelle/seiten/weltlage.html` und unter `suche` in `quelle/projekte.json` eintragen.

## Impressum ändern
`python quelle/angaben.py` fragt alle Angaben ab und baut die Seiten neu. Die Eingaben stehen in `quelle/angaben.json`, die nicht eingecheckt wird.

## Linkvorschau
`py -3.14 quelle/vorschau.py` erzeugt die Bilder in `bilder/` (JPEG, unter 300 KB). Bei einer neuen Domain `ADRESSE` in `quelle/bauen.py` ändern.

## Aufbau
- `quelle/`: Inhalte, Vorlage und Bauskript. Die HTML-Dateien im Hauptordner werden daraus erzeugt.
- `js/config.js`: Basis-Adresse für alle Audiodateien. Bei einem Umzug auch `media-src` in `quelle/vorlage.html` anpassen.
- `js/tisch.js`: Kartentisch der Startseite. `js/player.js`: Podcast-Player. `js/suche.js`: Schnellsuche. `js/globus.js`: der Globus der Weltlage-Seite, oben mit den Schauplätzen, Tag, Nacht und ziehenden Wolken (ruht nach zwei Minuten), beim Scrollen bei vollem Tageslicht mit der Reise durch die Halte einer Folge. Er spielt die Folge auch ab und scrollt dabei von Halt zu Halt mit; wer selbst scrollt, hört weiter und kommt mit „Zum Ton“ zurück. Adressen: `weltlage.html#hoeren-<ID>@<Sekunde>` spielt ab, `#folge-<ID>` zeigt nur. Texturen `bilder/erde-tag*.webp` und `erde-tag-nah-*.webp`, Umrisse `js/laender.js` und Fotos `bilder/weltlage/` erzeugt `py -3.14 quelle/erde.py` aus den Atlasdaten (Natural Earth, gemeinfrei).
- Neue Folgen beider Podcasts laden die geplanten Aufgaben selbst hoch (`claudesplayground/01_Business/21_folgen-hochladen`). Die Weltlage-Seite zeigt drei Folgen auf einmal, ältere über Blättern (`js/globus.js`).
- `quelle/schichten.py`: baut auf der Weltlage-Seite die Folgenliste und die Halte je Folge (Einstieg, vier Schichten, Fazit) mit ihren Zeiten im Ton aus `weltlage-atlas/data`. Neue Folge: in `quelle/schichten.json` für `einstieg`, jede Schicht und `fazit` einen Satz und die Halte in der Reihenfolge des Tons eintragen (`ort` = Punktname, `szene` = Szenen-ID aus der Folge, dazu wahlweise `bild`, `kopf`, `zahl`, `von` für einen Bogen, `blick` für eine feste Ansicht). Ein Halt beginnt mit seiner Szene; liegt er mitten in einer Szene, nennt `bei` den Anfang des gesprochenen Satzes, auch in der englischen Datei. Der Bau bricht ab, wenn ein Satz fehlt oder die Reihenfolge nicht stimmt, die Texte in gleicher Reihenfolge in `quelle/en/schichten.json`. Dann `py -3.14 quelle/erde.py` und `python quelle/bauen.py`. Fotonachweise kommen aus dem Atlas, `nachweis` kürzt sie.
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

## Schriften und Größen
- Titel: Zilla Slab 700 (`schrift/`), Lesetext: Source Sans 3 (Dateien des Atlas, `weltlage-atlas/schrift/`). Beide liegen auf der eigenen Seite, die Lizenztexte (SIL Open Font License) daneben.
- In `zilla-slab-latin-700-normal.woff2` sind gerade Ziffern als Standard eingestellt. Bei einem Austausch der Datei wiederholen, sonst tanzen die Ziffern.
- Größen: neun Stufen `--g1` bis `--g9` oben in `css/stil.css`, nichts unter 14 px. Neue Angaben nur über diese Stufen.
- Der Kartengenerator schreibt Texte beim Speichern selbst auf das Bild, weil ein SVG-Bild die Schriften der Seite nicht kennt.

## Intro
Der Film (7,4 s) wird in Blender gerechnet: `quelle/intro/blender/szene.py` baut Werkstatt, Gegenstände und Licht, `ablauf.json` enthält Kamera, Schärfe und Verwandlung je Format. `film/` enthält die fertigen Filme. Freie Oberflächen (Poly Haven, CC0) liegen außerhalb des Repos in `~/tools/polyhaven`.
1. Probe: `blender -b --factory-startup -P quelle/intro/blender/szene.py -- breit 960x540 48 ORDNER 1.0,2.8,5.9`
2. Alles: `… -- breit 1920x1080 96 ORDNER film` und `… -- hoch 864x1536 96 ORDNER2 film` (setzt nach Abbruch fort)
3. Film: `python quelle/intro/schneiden.py ORDNER film/intro-breit.mp4 23`

Ältere Fassung ohne Blender: `szene.glsl` mit `rendern.py`. `rendern.py` gibt am Ende die Lage der fünf Karten aus (Zeile LAGE). Ändert sie sich, die Zahlen in `js/intro.js` übernehmen, sonst springen die Karten beim Übergang. Neue Projekte brauchen nichts: Der Film zeigt die ersten fünf Karten, weitere liegen einfach dahinter bereit.
Das Intro läuft einmal je Tab (`sessionStorage`, Feld `intro`), nicht bei reduzierter Bewegung oder Datensparen, und weicht nach 3,5 s der Startseite, wenn der Film nicht startet.

## Gegenstand zum Drehen
Jede Projektseite zeigt im Bildfeld der Karte einen Gegenstand aus dem Intro (`"gegenstand"` in `quelle/projekte.json`, `js/drehen.js`), dazu ein eigens gebauter Fernseher für „Fenster-Vollbild“. Es sind 36 Ansichten in einem Bilderbogen `bilder/dreh-<name>.webp`, dazu ein Standbild `-1.webp`. Erzeugen: `quelle/intro/blender/gegenstand.py` (Aufruf steht oben in der Datei), danach `gegenstand_bogen.py`. Ohne `gegenstand` bleibt der Kupferstich.

## Zwei Sprachen
Deutsch ist die Vorlage, Englisch entsteht beim Bauen unter `en/`. `bauen.py` bricht ab, wenn eine Übersetzung fehlt oder der Aufbau einer Seite abweicht.
- Seiten: `quelle/en/seiten/<name>.html`, gleicher Aufbau wie das deutsche Gegenstück.
- Feste Texte: `quelle/en/texte.json`, Texte in Skripten: `quelle/en/skripte.json` (daraus entsteht `js/en/`).
- Projekte und Folgen: Feld `en` in `projekte.json` und `folgen.json`. Mit `datei`, `dauer` und `kapitel` in `en` bekommt die Folge eigenen englischen Ton (`…-en.mp3`), sonst läuft der deutsche mit Hinweis.
- `js/sprache.js`: Umschalter DE | EN und ein einmaliger Hinweis für Browser, die nicht auf Deutsch stehen. Es wird nie umgeleitet.
- Atlas: `en/weltlage-atlas/` kommt fertig aus dem Weltlage-Projekt. Nach neuen Folgen erst dort bauen, dann `bauen.py`.

## Easter Egg: Kartenhaus
Karten auf der Startseite rasten aufeinander ein, die Kante leuchtet golden (`stapeln` in `js/tisch.js`). Liegen alle offenen Karten auf einem Stapel, baut `baueHaus` aus fünf Karten ein Kartenhaus, die fünfte („Über mich“) wartet dafür neben dem Tisch. Am Handy genügt es, eine Karte knapp eine Sekunde zu halten. Antippen lässt das Haus einstürzen.

## Browser-Erweiterung „Fenster-Vollbild“
Quelle in `quelle/erweiterung/` (Texte deutsch und englisch in `_locales/`). Nach Änderungen `python quelle/packen.py` ausführen, das schreibt `downloads/fenster-vollbild.zip`. Die Vorführung auf der Seite steckt in `js/fenster.js` und benutzt den Introfilm.

## „Ordner-Aufräumer“
Skript in `quelle/aufraeumer/`, eine allgemeine und vorsichtige Fassung (Vorschau, Rückgängig, löscht nichts). Muss UTF-8 mit BOM bleiben, sonst liest Windows PowerShell die Umlaute falsch. Packen wie oben mit `quelle/packen.py`. Vorführung: `js/aufraeumer.js`, die Dateinamen stehen als JSON in der Seite.

## Uhrzeit der Folgen
`quelle/zeiten.json` hält fest, wann eine Folge online ging (Weltzeit). Daraus entsteht `pubDate` im Feed, das Spotify und Apple anzeigen. Das Werkzeug zum Hochladen trägt neue Folgen selbst ein.

## Fristenkalender
`quelle/fristen.json` enthält alle Fristen, `quelle/fristen.py` prüft sie und baut daraus die Liste (`fristen.html`) und den Kalender zum Abonnieren (`fristen/power-bi-fabric.ics`, auch unter `en/`).
- Jede Frist braucht eine Seite von Microsoft als Quelle, die man selbst gelesen hat. Steht nur ein Monat fest, gilt `"genau": "monat"`, ein Tag wird nie geraten.
- Die `id` bleibt beim Verschieben gleich, sonst steht der Termin in abonnierten Kalendern doppelt.
- `stand` ist das Datum, an dem zuletzt alle Quellen neu gelesen wurden.
- Restzeit, Zeitstrahl und „vorbei“ rechnet `js/fristen.js` im Browser aus, ein neuer Bau ist dafür nicht nötig.

## Unterstützen per PayPal
In `quelle/angaben.json` das Feld `"paypal"` ergänzen (nur der Name hinter `paypal.me/`) und neu bauen. Dann entstehen `unterstuetzen.html` (de/en), der Link in der Fußzeile, der Link an jeder Podcast-Folge und der Satz im Datenschutz. Ohne das Feld fehlt alles davon.

## „Neu“ und Darstellung
`"neu": true` in `quelle/projekte.json` steht bei höchstens einem Projekt: Es bekommt die Marke „Neu“. Beim nächsten Projekt umsetzen.
Hell und dunkel schaltet `js/thema.js` (Klasse `dunkel` an `html`), auch für den Atlas. Skripte mit eigener Zeichnung hören auf das Ereignis `themawechsel`.

## Ladezeit
Zielwerte: Hauptinhalt sichtbar in 1,0 s (PC), 1,5 s (Handy, 10 Mbit/s) und 2,5 s (Handy, 1,6 Mbit/s), Layoutsprung höchstens 0,1.
- Nach jedem neuen Kupferstich, Bilderbogen oder Schachteldeckel `py -3.14 quelle/leichter.py` ausführen, dann `quelle/bauen.py`. Ohne die kleineren Fassungen (`-400`, `-560`, `-klein`, `-480`) fehlen die Bilder auf der Website.
- Die gemalten Bilder des Röntgenblicks lädt erst der Zeiger (`js/linse.js`), Karten außerhalb des Bildschirms lädt der Browser später (`loading="lazy"`).
- Was ein Skript erst einblendet oder anordnet, hat seinen Platz vorab im CSS (letzter Abschnitt in `css/stil.css`).
- Der Intro-Film startet nicht von selbst bei 2G, 3G oder unter 3 Mbit/s (`js/uebergang.js`).
- Atlas: Regionen laden nach, Titelbild und Karte vorab (Ersetzungen in `atlas_web/web_bauen.py`).
- Weltkugel: Die NASA-Bilder liegen nur lokal in `quelle/erde/` (Adressen oben in `quelle/erde.py`), nach einem frischen Klonen vor `erde.py` neu laden. Wolken und Stadtlichter lädt die Seite erst nach dem Aufbau.

## Zeitungsnetz

`zeitungsnetz.html` zeigt, worüber 14 deutsche Medien im Jahr 2026 geschrieben haben, im Stil von VOSviewer (`js/zeitungsnetz.js`, reines Canvas, keine fremde Bibliothek).

- `quelle/netz.json`: Begriffe, Lage, Gruppen und Zahlen eines Jahrgangs, gerechnet aus Artikeltiteln von [GDELT](https://www.gdeltproject.org/). Titel werden nicht gespeichert. GDELT verlangt Nennung und Link, beides steht unter dem Netz. Englische Begriffe: `quelle/en/netz.json`, fehlt einer, bricht der Bau ab.
- `quelle/netz.py` baut daraus `js/netzdaten.js` und zählt in den Texten der Weltlage, welche Begriffe eine Folge nennt (`js/netzfolgen.js`). Neue Folgen erscheinen dadurch beim nächsten Bau von selbst als gelbe Karte im Netz. Wörter, die im Podcast etwas anderes meinen, stehen in `MEHRDEUTIG`.
- Adressen: `zeitungsnetz.html#folge=<ID>` und `#begriff=<Name>`. Vom Begriff führt „Stellen anhören“ zu „Frag die Folgen“, von jeder Folge der Weltlage ein Link ins Netz.
- Wie oft ein Titel das Thema einer Folge nennt, steht unter `folgen` in `netz.json`. Für neue Folgen darf die Angabe fehlen.
