"""Offene Werkstatt: Bausatz und Kassenzettel je Projekt, das Community-Deck und die Podcast-Feeds.

bausatz.json  je Projekt gemessene Kosten, was schiefging, drei Fragen und der Prompt, jeder Text als [deutsch, englisch]
kosten.json   gemessene KI-Kosten je Folge für die Seite „Unterstützen“
deck.json     Karten im Community-Deck, unabhängig von Zahlungen. Karten trägt nur quelle/deck.py ein, sie prüft jeden Code.
"""
import datetime as dt
import html
import json
import re
import sys
from email.utils import format_datetime
from pathlib import Path
from urllib.parse import quote

import schichten
import sprache
from sprache import T

Q = Path(__file__).resolve().parent
ZIEL = Q.parent
e = html.escape
FARBEN = (("herz", "Herz", "♥"), ("karo", "Karo", "♦"), ("pik", "Pik", "♠"), ("kreuz", "Kreuz", "♣"))
WERTE = (("10", "10"), ("b", "Bube"), ("d", "Dame"), ("k", "König"), ("a", "Ass"))   # 20 Plätze
KURZ = {"b": ("B", "J"), "d": ("D", "Q"), "k": ("K", "K"), "a": ("A", "A")}
PLATZ = re.compile(r"(herz|karo|pik|kreuz)-(10|[bdka])")
FOLGEN_JAHR = 52


def lies(name):
    return json.loads((Q / name).read_text(encoding="utf-8"))


def s(paar):
    """Text in der Sprache, die gerade gebaut wird."""
    if len(paar) != 2 or not all(paar):
        sys.exit(f"bausatz.json: Text braucht Deutsch und Englisch: {paar}")
    return paar[0 if sprache.IST == "de" else 1]


# ---------- Bausatz und Kassenzettel ----------

def bausaetze(projekte):
    d = lies("bausatz.json")
    fehlt = ({p["id"] for p in projekte if not p.get("archiv")} | {"fragen"}) ^ set(d)   # „Frag die Folgen“ gehört zu beiden Podcasts und ist kein eigenes Projekt
    if fehlt:
        sys.exit("bausatz.json und projekte.json passen nicht zusammen: " + ", ".join(sorted(fehlt)))
    for i, b in d.items():
        for v in b["prompt"]:
            platzhalter = set(re.findall(r"\{(\w+)\}", v))
            if platzhalter != {f["id"] for f in b["felder"]}:
                sys.exit(f"bausatz.json, {i}: Fragen und Platzhalter im Prompt passen nicht zusammen")
    return d


def anfang(f):
    return s(f["vorgabe"]) if "vorgabe" in f else s(f["wahl"][0][1])


def bausatz(p, b):
    zeilen = "\n".join(f"<div><dt>{e(s(n))}</dt><dd>{e(s(w))}</dd></div>" for n, w in b["zeilen"])
    felder = []
    for f in b["felder"]:
        if "vorgabe" in f:
            felder.append(f'<label class="bs-text"><b>{e(s(f["frage"]))}</b><input name="{f["id"]}" maxlength="60" value="{e(s(f["vorgabe"]))}" autocomplete="off"></label>')
        else:
            wahl = "".join(f'<label><input type="radio" name="{f["id"]}" value="{e(s(text))}"{" checked" if i == 0 else ""}><span>{e(s(name))}</span></label>' for i, (name, text) in enumerate(f["wahl"]))
            felder.append(f'<fieldset><legend>{e(s(f["frage"]))}</legend><div class="wahl">{wahl}</div></fieldset>')
    text = re.sub(r"\{(\w+)\}", lambda m: next(anfang(f) for f in b["felder"] if f["id"] == m[1]), s(b["prompt"]))
    probe = "".join(f"<li>{e(s(x))}</li>" for x in b["probe"])
    dank = f'<p class="bs-dank" id="bs-dank" hidden>{T("Hat es geholfen?")} <a href="../community-deck.html">{T("Leg deine Karte ins Deck")}</a></p>'
    return f"""<section class="werkstueck" aria-label="{T("Bausatz")}">
<form class="papier bs-fragen" id="bausatz" data-vorlage="{e(s(b["prompt"]))}" autocomplete="off">
<p class="zurueck"><a href="../{p["id"]}.html"><span aria-hidden="true">←</span> {e(p["titel"])}</a></p>
<h1>{e(s(b["titel"]))}</h1>
<p class="lead">{T("Drei Antworten, dann nimmst du den Prompt mit. Deine Eingaben bleiben im Browser.")}</p>
{chr(10).join(felder)}
</form>
<div class="papier bs-ergebnis">
<h2>{T("Dein Prompt")}</h2>
<pre id="prompt" tabindex="0">{e(text)}</pre>
<p class="bs-knoepfe"><button type="button" class="haupt" id="kopieren" hidden>{T("Prompt kopieren")}</button> <span id="bs-meldung" role="status">{T("Für ChatGPT, Claude, Gemini und andere.")}</span></p>
<h3>{T("Daran merkst du, ob es klappt")}</h3>
<ol>{probe}</ol>
{dank}
</div>
<div class="zettel">
<h2>{T("Kassenzettel")}</h2>
<p class="zettel-stand">{e(p["titel"])}<br>{e(s(b["stand"]))}</p>
<dl>
{zeilen}
<div class="summe"><dt>{e(s(b["summe"][0]))}</dt><dd>{e(s(b["summe"][1]))}</dd></div>
</dl>
<h3>{T("Was schiefging")}</h3>
<p>{e(s(b["schief"]))}</p>
<h3>{T("Was ich gelernt habe")}</h3>
<p>{e(s(b["gelernt"]))}</p>
</div>
</section>"""


# ---------- Community-Deck ----------

def platzname(platz):
    f, w = platz.split("-")
    farbe, wert = next(n for i, n, _ in FARBEN if i == f), next(n for i, n in WERTE if i == w)
    return f"{T(farbe)}-{wert if wert.isdigit() else T(wert)}" if sprache.IST == "de" else f"{wert if wert.isdigit() else T(wert)} of {T(farbe)}"


def deck():
    d = lies("deck.json")
    plaetze = [k["platz"] for k in d["karten"]]
    if len(set(plaetze)) != len(plaetze) or not all(PLATZ.fullmatch(x) for x in plaetze):
        sys.exit("deck.json: Platz doppelt oder unbekannt")
    for x in plaetze:
        if not (ZIEL / "bilder" / "deck" / f"{x}.webp").exists():
            sys.exit(f"deck.json: Bild für {x} fehlt, bitte quelle/deck.py verwenden")
    return d


def geld(x):
    t = f"{x:.2f}"
    return "$" + t if sprache.IST == "en" else t.replace(".", ",") + "\u00a0$"


def deck_einsetzen(inhalt, titel):
    if "{{kasse}}" in inhalt:
        monat = {i: je * FOLGEN_JAHR / 12 for i, je in lies("kosten.json").items()}
        inhalt = inhalt.replace("{{kasse}}", "".join(f"<div><dt>{e(titel[i])}</dt><dd>{geld(m)}</dd></div>" for i, m in monat.items())).replace("{{kasse-summe}}", geld(sum(monat.values())))
    if "{{deck" not in inhalt:
        return inhalt
    d = deck()
    karten = {k["platz"]: k for k in d["karten"]}
    frei = {f"{f}-{w}": platzname(f"{f}-{w}") for f, _, _ in FARBEN for w, _ in WERTE if f"{f}-{w}" not in karten}
    inhalt = inhalt.replace("{{deck-namen}}", e(json.dumps(frei, ensure_ascii=False, separators=(",", ":"))))
    felder = []
    for f, _, zeichen in FARBEN:
        for w, _ in WERTE:
            platz, kurz = f"{f}-{w}", KURZ.get(w, (w, w))[0 if sprache.IST == "de" else 1]
            if platz in karten:
                k = karten[platz]
                felder.append(f'<li><a class="deck-karte" href="deck/{platz}.html" aria-label="{e(platzname(platz))}: {e(k["name"])}"><img src="bilder/deck/{platz}.webp" width="420" height="587" alt="" loading="lazy"></a></li>')
            else:
                felder.append(f'<li><a class="deck-frei {f}" href="karten.html#platz={platz}" data-platz="{platz}" aria-label="{e(platzname(platz))}, {T("frei")}"><b>{kurz}</b><i aria-hidden="true">{zeichen}</i></a></li>')
    werte = {"deck": "\n".join(felder), "vergeben": str(len(karten)), "plaetze": str(len(FARBEN) * len(WERTE))}
    for k, v in werte.items():
        inhalt = inhalt.replace(f"{{{{{k}}}}}", v)
    return inhalt


def mitmachen(inhalt, dienst):
    """Abstimmung und freigegebene Zuschriften. Zuschriften stehen fest in der Seite, sie kommen nie direkt vom Dienst."""
    if "{{themen}}" not in inhalt:
        return inhalt
    d, post = lies("mitmachen.json"), lies("zuschriften.json")[-3:]
    themen = "\n".join(f'<li><button type="button" value="{t["id"]}" aria-pressed="false" disabled><b>{e(s(t["name"]))}</b><small></small><progress max="1" value="0" aria-hidden="true"></progress></button></li>' for t in d["themen"])
    zettel = "".join(f'<figure class="papier"><blockquote>{e(z["text"])}</blockquote><figcaption>{e(z["name"] or T("Anonym"))}</figcaption></figure>' for z in post)
    for k, v in (("themen", themen), ("post", f'<div class="mm-post">{zettel}</div>' if zettel else ""), ("dienst", e(dienst)), ("runde", e(d["runde"]))):
        inhalt = inhalt.replace(f"{{{{{k}}}}}", v)
    return inhalt


def deckseite(k):
    platz = k["platz"]
    return f"""<section class="deck-einzeln">
<img src="../bilder/deck/{platz}.webp" width="420" height="587" alt="{e(k["name"])}. {e(k["wirkung"])} {e(k["spruch"])}">
<div class="papier">
<p class="zurueck"><a href="../community-deck.html"><span aria-hidden="true">←</span> {T("Community-Deck")}</a></p>
<h1>{e(platzname(platz))}</h1>
<p class="lead">{e(T("Eingesandt von {}.").format(k["von"])) if k.get("von") else T("Eingesandt für das Community-Deck.")}</p>
<p><a class="knopf haupt" href="../community-deck.html">{T("Eigene Karte dazulegen")}</a></p>
</div>
</section>"""


# ---------- Podcast-Feeds ----------

def feedkapitel(schluessel, kapitel, dauer):
    """[[Sekunde, Titel]] für die Feeds. Genauere Titel stehen in quelle/kapitel.json, sonst gelten die Namen aus dem Player.
    Spotify und Apple verlangen mindestens drei Kapitel, das erste bei 00:00, Spotify dazu 30 Sekunden Abstand."""
    if not kapitel:
        return []
    titel = lies("kapitel.json").get(schluessel, {}).get(sprache.IST)
    if titel and len(titel) != len(kapitel):
        sys.exit(f"quelle/kapitel.json: {schluessel} ({sprache.IST}) hat {len(titel)} Titel für {len(kapitel)} Kapitel")
    liste = [[round(s), n] for s, n in zip([k[0] for k in kapitel], titel or [k[1] for k in kapitel])]
    zeiten = [s for s, _ in liste] + [dauer]
    if len(liste) < 3 or zeiten[0] != 0 or any(b - a < 30 for a, b in zip(zeiten, zeiten[1:])):
        sys.exit(f"Kapitel von {schluessel} passen nicht zu den Vorgaben von Spotify und Apple: {liste}")
    for _, n in liste:
        if len(n) > 40:
            sys.exit(f"Kapiteltitel über 40 Zeichen ({schluessel}): {n}")
    return liste


def themenlink(sendung, email):
    """Vorbereitete E-Mail, mit der Hörer ein Thema vorschlagen."""
    if not email:
        return ""
    betreff, text = T("Thema für {}").format(sendung), T("Mein Thema oder meine Frage:") + "\r\n\r\n"
    return f' <a href="mailto:{html.escape(email)}?subject={quote(betreff)}&amp;body={quote(text)}">{T("Thema vorschlagen")}</a>'


def feed(name, titel, beschreibung, seite, cover, kategorie, folgen, adresse, autor, email):
    """RSS für Podcast-Apps. folgen: (Kennung, Titel, Text, Adresse, Datei, Sekunden, Zeitpunkt, Kapitel)"""
    x = lambda t: html.escape(str(t), quote=True)
    basis = adresse + ("" if sprache.IST == "de" else "en/")
    haupt, unter = kategorie
    kat = f'<itunes:category text="{haupt}">' + (f'<itunes:category text="{unter}"/>' if unter else "") + "</itunes:category>"
    teile = []
    for kennung, t, text, url, datei, sek, zeit_online, kapitel in folgen:
        pfad = ZIEL / datei
        if not pfad.exists():
            sys.exit(f"Feed {name}: {datei} fehlt")
        zeit = lambda s: f"{s // 60:02}:{s % 60:02}"
        zeilen = "<br/>\n".join(f"{zeit(s)} {html.escape(n, quote=False)}" for s, n in kapitel)
        marken = "".join(f'\n<psc:chapter start="00:{zeit(s)}" title="{x(n)}"/>' for s, n in kapitel)
        teile.append(f"""<item>
<title>{x(t)}</title>
<description><![CDATA[<p>{html.escape(text, quote=False)} {x(T("Text und Stimmen stammen von einer KI."))}</p>
{f"<p>{zeilen}</p>{chr(10)}" if kapitel else ""}<p>{x(T("Quellen"))}: <a href="{x(basis + url)}">{x(basis + url)}</a></p>]]></description>
<link>{x(basis + url)}</link>
<guid isPermaLink="false">ki-werkstatt-{x(name)}-{sprache.IST}-{x(kennung)}</guid>
<pubDate>{format_datetime(zeit_online)}</pubDate>
<enclosure url="{x(adresse + datei)}" length="{pfad.stat().st_size}" type="audio/mpeg"/>
<itunes:duration>{round(sek)}</itunes:duration>
<itunes:explicit>false</itunes:explicit>{f'{chr(10)}<psc:chapters version="1.2">{marken}{chr(10)}</psc:chapters>' if kapitel else ""}
</item>""")
    besitz = f"\n<itunes:owner><itunes:name>{x(autor)}</itunes:name><itunes:email>{x(email)}</itunes:email></itunes:owner>" if email else ""
    text = f"""<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:psc="http://podlove.org/simple-chapters">
<channel>
<title>{x(titel)}</title>
<link>{x(basis + seite)}</link>
<atom:link href="{x(basis + name)}/feed.xml" rel="self" type="application/rss+xml"/>
<language>{sprache.IST}</language>
<description>{x(beschreibung)} {x(T("Text und Stimmen stammen von einer KI."))}</description>
<itunes:author>KI-Werkstatt</itunes:author>{besitz}
<itunes:image href="{x(adresse)}bilder/cover-{x(cover)}{"" if sprache.IST == "de" else "-en"}.jpg"/>
{kat}
<itunes:explicit>false</itunes:explicit>
<itunes:type>episodic</itunes:type>
{chr(10).join(teile)}
</channel>
</rss>
"""
    ziel = sprache.ordner(ZIEL) / name / "feed.xml"
    ziel.parent.mkdir(parents=True, exist_ok=True)
    ziel.write_text(text, encoding="utf-8", newline="\n")


MONATE = "Januar Februar März April Mai Juni Juli August September Oktober November Dezember".split()


def tag(text):
    t, m, j = re.fullmatch(r"(\d+)\. (\S+) (\d+)", text).groups()
    return dt.date(int(j), MONATE.index(m) + 1, int(t))



def zeitpunkt(schluessel, tag):
    """Wann die Folge online ging. Steht in quelle/zeiten.json (Weltzeit), ältere Folgen ohne Eintrag gelten ab 6 Uhr."""
    z = lies("zeiten.json").get(schluessel)
    return dt.datetime.fromisoformat(z) if z else dt.datetime(tag.year, tag.month, tag.day, 6, tzinfo=dt.timezone.utc)


def feeds(projekte, adresse, angaben):
    for p in projekte:
        if p["vorlage"] == "podcast":
            roh = {f["datei"]: f for f in lies(p["folgen"])}
            liste = [(f["id"], f["titel"], f["kurz"], f["url"], "audio/" + f["datei"], sekunden(f["dauer"]), zeitpunkt(f["schluessel"], tag(roh[f["schluessel"]]["datum"])), feedkapitel(f["schluessel"], f.get("kapitel"), sekunden(f["dauer"])))
                     for f in p["liste"] if not f["deutscher_ton"]]
            feed(p["id"], p["sendung"], p["beschreibung"], p["id"] + ".html", p["id"], ("Technology", ""), liste, adresse, angaben.get("name", ""), angaben.get("email", ""))
        elif p["id"] == "weltlage":
            liste = []
            ordner = "" if sprache.IST == "de" else "en/"
            for f in schichten.lies("data/serie.json")["episodes"]:
                ton = schichten.lies("data/folgen/" + f["id"] + ".json")
                liste.append((f["id"], f["title"], f["teaser"], "weltlage.html#folge-" + f["id"], ordner + "weltlage-atlas/" + ton["audio"], f["duration"], zeitpunkt(f["id"], dt.date.fromisoformat(f["date"])), feedkapitel(f["id"], [[s, n] for n, s in ton["chapters"]], f["duration"])))
            feed(p["id"], T("Weltlage: Ein Konflikt, eine Karte"), p["beschreibung"], "weltlage.html", p["id"], ("News", "Politics"), liste, adresse, angaben.get("name", ""), angaben.get("email", ""))   # Zusatz, weil es schon einen anderen Podcast „Weltlage“ gibt


def sekunden(dauer):
    m, sek = dauer.split(":")
    return int(m) * 60 + int(sek)
