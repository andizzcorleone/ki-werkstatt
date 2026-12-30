// Frag die Folgen: sucht in allen gesprochenen Sätzen (js/stellen.js), spielt die gefundenen Stellen nacheinander ab,
// zeigt den Satz zum Mitlesen und fliegt bei der Weltlage zum Ort. Alles läuft im Browser, es wird nichts verschickt.
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); }, FOLGEN = window.STELLEN, feld = $("frag-feld"), liste = $("frag-treffer"), stand = $("frag-stand"), buehne = $("frag-buehne"), textfeld = $("frag-text"), leiste = $("frag-leiste"), spuren = $("frag-spuren"), mehr = $("frag-mehr");
  var IDEEN = ["Warum ist Kuba so wichtig?", "Was ändert sich bei Copilot?", "Welcher Verdacht besteht in Barič?", "Wie wird DirectQuery schneller?", "Was ist die Schweinebucht?"];
  var JE = innerWidth >= 832 && innerHeight < 800 ? 3 : 4, HOECHSTENS = 8, treffer = [], blatt = 0, aktiv = -1, ganz = false, worte = [], ton = new Audio(), wunsch = null, geladen = null, satzNr = -1;
  function el(tag, klasse, text) { var n = document.createElement(tag); if (klasse) n.className = klasse; if (text != null) n.textContent = text; if (tag === "button") n.type = "button"; return n; }
  function zeit(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }
  var ZEICHEN = { an: "M7 4.500v15l12-7.500z", aus: "M6 4.500h4.200v15H6zM13.800 4.500H18v15h-4.200z", vor: "M5 5v14l9-7zM16 5h3v14h-3z" };
  function symbol(b, z, name) { if (b.dataset.z === z + name) return; b.dataset.z = z + name; b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ZEICHEN[z] + '"/></svg>'; b.setAttribute("aria-label", name); }

  /* ---------- Sprache: Wörter auf ihren Stamm kürzen ---------- */
  var LEER = {}; ("aber alle allem allen aller alles als also am an andere anderen auch auf aus bei beim bin bis bitte da dabei dafür damit dann daran darauf darin darüber das dass dein deine dem den denn der deren des dessen die dies diese diesem diesen dieser dieses doch dort du durch eigentlich ein eine einem einen einer eines einfach er es etwas euch euer für gab ganz geht gegen genau gibt gerade habe haben hat hatte hatten hier ich ihm ihn ihnen ihr ihre ihren ihrer im immer in ins ist ja jede jeder jetzt kann kannst kein keine können könnte mache machen macht man mehr mein meine mich mir mit muss müssen nach nicht nichts noch nun nur ob oder ohne sagt schon sehr sein seine seinen seiner seit sich sie sind so soll sollte sollten sonst über um und uns unser unter viel viele vom von vor war waren warum was welche welchem welchen welcher welches wenn wer werde werden wie wieder wieso will wir wird wirklich wo wofür woher wohl worum wurde wurden während zu zum zur zwischen folge folgen sagen erzähl erzähle lohnt lohnen rolle spielt spielen wem wen gehört besteht funktionieren gut besser funktioniert frage fragen thema läuft passiert passierte bedeutet heißt heute wichtig").split(" ").forEach(function (w) { LEER[glatt(w)] = 1; });
  var VERWANDT = [["usa", "amerika", "amerikanisch", "vereinigte staaten", "washington"], ["kosten", "kostet", "preis", "abrechnung", "teuer", "dollar", "euro", "billing", "kapazität"], ["ki", "copilot", "sprachmodell", "agent", "agenten"], ["schnell", "schneller", "beschleunigen", "performance", "langsam"], ["ende", "entfällt", "abschalten", "abgeschaltet", "eingestellt", "auslaufen"], ["krieg", "angriff", "invasion", "bomben"], ["sicherheit", "governance", "policy", "policies", "richtlinie"], ["bericht", "report", "visual"], ["russland", "moskau", "putin"], ["china", "peking"], ["öl", "erdöl", "treibstoff", "energie"], ["flüchtling", "migration", "auswanderung"], ["zukunft", "ausblick", "nächstes", "szenario", "szenarien"]];
  function glatt(s) { return s.toLowerCase().replace(/ä/g, "a").replace(/ö/g, "o").replace(/ü/g, "u").replace(/ß/g, "ss").replace(/[éèê]/g, "e").replace(/[íì]/g, "i").replace(/[áà]/g, "a").replace(/ó/g, "o").replace(/ç/g, "c"); }
  function stamm(w) { var a = w; ["innen", "ern", "est", "en", "er", "em", "es", "st", "te", "e", "s", "n", "t"].some(function (x) { if (a.length - x.length >= 4 && a.slice(-x.length) === x) { a = a.slice(0, -x.length); return true; } return false; }); return a; }
  function zerlege(s) { return glatt(s).split(/[^a-z0-9]+/).filter(Boolean); }
  var saetze = [], voll = {}, haeufig = {}, vorkommen = {};
  FOLGEN.forEach(function (f) { f.s.forEach(function (s) { vorkommen[s[2]] = (vorkommen[s[2]] || 0) + 1; }); });
  FOLGEN.forEach(function (f, fi) { f.s.forEach(function (s, i) {
    if (vorkommen[s[2]] > 2) return; // feste Ansagen wie der KI-Hinweis sind keine Treffer
    s[2].split(/[^A-Za-zÀ-ž0-9]+/).forEach(function (x) { var y = stamm(glatt(x)); if (!voll[y]) voll[y] = x; }); var w = {}; zerlege(s[2]).forEach(function (x) { if (!LEER[x]) w[stamm(x)] = 1; }); w = Object.keys(w); saetze.push({ f: fi, i: i, w: w }); w.forEach(function (x) { haeufig[x] = (haeufig[x] || 0) + 1; });
  }); });
  var WORTSCHATZ = Object.keys(haeufig);
  function abstand(a, b, max) { // Tippfehler: Zahl der Änderungen, auch vertauschte Nachbarn
    if (Math.abs(a.length - b.length) > max) return 9; var v = [], i, j; for (i = 0; i <= a.length; i++) { v[i] = [i]; for (j = 1; j <= b.length; j++) v[i][j] = i ? Math.min(v[i - 1][j] + 1, v[i][j - 1] + 1, v[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1), i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1] ? v[i - 2][j - 2] + 1 : 99) : j; } return v[a.length][b.length];
  }
  function passt(q, w) { // wie gut passt ein Wort der Folge zum Suchwort, 0 bis 1
    if (w === q) return 1; if (q.length < 4) return 0; if (w.indexOf(q) === 0) return .8; if (q.length > 4 && w.indexOf(q) > 0) return .6; return w.length > 4 && q.indexOf(w) === 0 ? .5 : 0;
  }
  function begriffe(frage) { // je Suchwort: Gewichte aller passenden Wörter
    var roh = zerlege(frage), wichtig = roh.filter(function (w) { return !LEER[w] && (w.length > 1 || /\d/.test(w)); }), ersatz = "";
    if (!wichtig.length) wichtig = roh.filter(function (w) { return w.length > 3 && !/^(warum|wieso|welche[rsnm]?|worum|wofur|woher)$/.test(w); });
    wichtig = wichtig.reduce(function (r, w) { // DirectLake: getrennt suchen, wenn beide Teile vorkommen
      if (w.length > 7 && !WORTSCHATZ.some(function (x) { return passt(stamm(w), x) >= .6; })) for (var i = 3; i < w.length - 2; i++) if (haeufig[stamm(w.slice(0, i))] && haeufig[stamm(w.slice(i))]) return r.concat(w.slice(0, i), w.slice(i));
      return r.concat(w);
    }, []);
    var aus = wichtig.map(function (w) {
      var q = stamm(w), g = {}, n = 0; WORTSCHATZ.forEach(function (x) { var p = passt(q, x); if (p) { g[x] = p; n += haeufig[x]; } });
      if (!n && q.length > 4) { var best = q.length > 7 ? 2 : 1, wort = ""; WORTSCHATZ.forEach(function (x) { var a = abstand(q, x, x[0] === q[0] ? best : 1); if (x.length < 5) a = 9; if (a <= best && (!wort || a < best || haeufig[x] > haeufig[wort])) { best = a; wort = x; } }); if (wort) { g[wort] = .9; n = haeufig[wort]; ersatz = voll[wort] || wort; } }
      VERWANDT.forEach(function (r) { if (r.some(function (x) { return stamm(glatt(x)) === q; })) r.forEach(function (x) { if (x.indexOf(" ") > 0) return; var y = stamm(glatt(x)); if (haeufig[y] && !g[y]) { g[y] = .45; n += haeufig[y] / 2; } }); });
      return { q: q, g: g, n: n };
    });
    return { b: aus, ersatz: ersatz, warum: /\b(warum|wieso|weshalb|wozu)\b/.test(glatt(frage)) };
  }
  function suche(frage) {
    var e = begriffe(frage), b = e.b.filter(function (x) { return x.n; }), fehlt = e.b.length - b.length; worte = []; b.forEach(function (x) { Object.keys(x.g).forEach(function (w) { worte.push(w); }); });
    if (!b.length) return { t: [], ersatz: "" };
    var gross = {}; frage.split(/[^A-Za-zÀ-ž0-9]+/).slice(1).forEach(function (w) { if (/^[A-ZÄÖÜ]/.test(w)) gross[stamm(glatt(w))] = 1; }); // Hauptwörter und Namen zählen mehr
    b.forEach(function (x) { x.idf = Math.log(1 + saetze.length / (x.n + 1)) * (gross[x.q] ? 1.4 : 1); }); var summe = b.reduce(function (s, x) { return s + x.idf; }, 0);
    var funde = saetze.map(function (s) { return { s: s, p: b.map(function (x) { var m = 0; s.w.forEach(function (w) { if (x.g[w] > m) m = x.g[w]; }); return m; }) }; }).filter(function (x) { return x.p.some(Boolean); });
    // Treffer, die dicht beieinander liegen, werden zu einer Stelle
    var stellen = [], st = null; funde.forEach(function (x) {
      var f = FOLGEN[x.s.f], t = f.s[x.s.i][0]; if (st && st.f === x.s.f && t - st.zuletzt < 14 && t - st.ab < 40) { st.funde.push(x); st.zuletzt = t; st.bisNr = x.s.i; } else stellen.push(st = { f: x.s.f, abNr: x.s.i, bisNr: x.s.i, ab: t, zuletzt: t, funde: [x] });
    });
    stellen.forEach(function (s) {
      var m = b.map(function (_, i) { return Math.max.apply(null, s.funde.map(function (x) { return x.p[i]; })); }), voll = 0; m.forEach(function (x, i) { voll += x * b[i].idf; });
      s.anteil = voll / summe; s.punkte = voll * .6 + Math.min(3, s.funde.length - 1) * .35 + Math.max.apply(null, s.funde.map(function (x) { return x.p.reduce(function (a, y, i) { return a + y * b[i].idf; }, 0); })) * .9;
      var f = FOLGEN[s.f]; s.kern = s.funde.slice().sort(function (x, y) { return y.p.reduce(function (a, z, i) { return a + z * b[i].idf; }, 0) - x.p.reduce(function (a, z, i) { return a + z * b[i].idf; }, 0); })[0].s.i;
      if (s.abNr > 0 && vorkommen[f.s[s.abNr - 1][2]] < 3 && (/^(Das|Dies|Diese|Dieser|Er|Sie|Es|Damit|Dabei|Dazu|Und|Aber|Doch|Denn|Genau|Ja|Nein|Deshalb|So)\b/.test(f.s[s.abNr][2]) || f.s[s.abNr][2].length < 40)) s.abNr--; // mit dem Satz davor beginnen, wenn er gebraucht wird
      function ende(i) { return i + 1 < f.s.length ? f.s[i + 1][0] : f.d; }
      while (s.bisNr + 1 < f.s.length && ende(s.bisNr) - f.s[s.abNr][0] < 14) s.bisNr++; s.ab = f.s[s.abNr][0]; s.bis = ende(s.bisNr);
      var teil = f.s.slice(s.abNr, s.bisNr + 1).map(function (x) { return x[2]; }).join(" "); if (e.warum && /\b(weil|deshalb|darum|Grund|Gründe|denn|wichtig\w*|Interesse\w*|Schlüssel|strategisch\w*|liegt)\b/.test(teil)) s.punkte *= 1.35;
      if (/^(Vielen Dank|Danke fürs|Frohe |Tschüss|Bis zum nächsten|Alle Links)/.test(f.s[s.kern][2]) || s.abNr < 9 && f.p === "b") s.punkte *= .7; // Begrüßung, Vorschau und Verabschiedung sind selten die Antwort
    });
    var beste = Math.max.apply(null, stellen.map(function (s) { return s.anteil; })); stellen = stellen.filter(function (s) { return s.anteil >= (b.length < 2 ? .4 : beste > .75 ? .66 : .45); }).sort(function (x, y) { return y.punkte - x.punkte || x.f - y.f; });
    var gut = stellen.length ? stellen[0].punkte * .45 : 0; return { t: stellen.filter(function (s) { return s.punkte >= gut; }).slice(0, HOECHSTENS), ersatz: e.ersatz, fehlt: fehlt };
  }
  function hervor(ziel, text) { // gesuchte Wörter markieren
    ziel.textContent = ""; text.split(/([A-Za-zÀ-ž0-9]+)/).forEach(function (t, i) { if (!t) return; if (i % 2 && worte.indexOf(stamm(glatt(t))) >= 0) ziel.append(el("mark", "", t)); else ziel.append(t); });
  }

  /* ---------- Bühne ---------- */
  var kugel = KUGEL(buehne.children[0], buehne.children[1]), alleOrte = []; FOLGEN.forEach(function (f, fi) { (f.o || []).forEach(function (o) { if (o[4]) alleOrte.push({ lo: o[1], la: o[2], f: fi, t: o[0] }); }); }); kugel.orte(alleOrte);
  function ortBei(f, t) { var o = null; (f.o || []).forEach(function (x) { if (x[0] <= t + .3) o = x; }); return o; }
  function zeigeOrte() { // Orte mit Treffern leuchten
    alleOrte.forEach(function (o) { o.an = false; }); var erster = null; treffer.forEach(function (s) { var o = ortBei(FOLGEN[s.f], s.ab); if (o) { erster = erster || o; alleOrte.forEach(function (x) { if (x.lo === o[1] && x.la === o[2]) x.an = true; }); } }); kugel.orte(alleOrte); if (erster && aktiv < 0) kugel.schau(erster[1], erster[2]);
  }
  /* ---------- Spuren: jede Folge als Wellenform, Treffer leuchten ---------- */
  var reihen = FOLGEN.map(function (f, fi) {
    var r = el("div", "frag-spur"), n = el("span", "frag-spur-name"), c = el("canvas"); n.append(el("b", "", (f.p === "w" ? "Weltlage" : "Power BI") + " " + f.kw), " " + f.t); r.append(n, c); r.title = f.t; spuren.append(r);
    c.addEventListener("click", function (e) { var x = e.offsetX / c.clientWidth * f.d, s = treffer.findIndex(function (s) { return s.f === fi && x > s.ab - f.d * .012 && x < s.bis + f.d * .012; }); if (s >= 0) spiele(s); });
    return { r: r, c: c, f: f, w: f.w.split("").map(function (z) { return parseInt(z, 36) / 35; }) };
  });
  function maleSpuren() { var stil = getComputedStyle(spuren); reihen.forEach(function (x, fi) {
    var c = x.c, b = c.clientWidth, h = c.clientHeight, d = Math.min(2, devicePixelRatio || 1), g = c.getContext("2d"); if (!b) return; if (c.width !== Math.round(b * d) || c.height !== Math.round(h * d)) { c.width = Math.round(b * d); c.height = Math.round(h * d); } g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, b, h);
    var meine = treffer.filter(function (s) { return s.f === fi; }), n = x.w.length, w = b / n, i; x.r.classList.toggle("leer", treffer.length > 0 && !meine.length); x.r.classList.toggle("an", aktiv >= 0 && treffer[aktiv].f === fi);
    for (i = 0; i < n; i++) { var hh = Math.max(2, x.w[i] * (h - 2)); g.fillStyle = stil.getPropertyValue("--welle"); g.fillRect(i * w, (h - hh) / 2, Math.max(1, w - 1.4), hh); }
    meine.forEach(function (s) { var a = s.ab / x.f.d * b, z = Math.max(5, (s.bis - s.ab) / x.f.d * b), an = treffer[aktiv] === s; g.shadowColor = "#f4bd2a"; g.shadowBlur = an ? 14 : 7; g.globalAlpha = an ? 1 : .8; g.fillStyle = "#f4bd2a"; g.beginPath(); g.roundRect(a, 1, z, h - 2, 3); g.fill(); g.shadowBlur = 0; g.globalAlpha = 1; });
    if (geladen === fi && aktiv >= 0) { g.fillStyle = "#fffaf0"; g.fillRect(ton.currentTime / x.f.d * b - 1, 0, 2.5, h); }
  }); }
  new ResizeObserver(maleSpuren).observe(spuren);

  /* ---------- Treffer ---------- */
  function zeige(frage, spaeter) {
    halte(); aktiv = -1; ganz = false; blatt = 0; var r = suche(frage); treffer = r.t; var n = treffer.length, p = stand.children[0], b = stand.children[1], folgen = {}, laenge = 0;
    treffer.forEach(function (s) { folgen[s.f] = 1; laenge += s.bis - s.ab; }); stand.hidden = !frage.trim(); b.hidden = n < 2; $("frag").classList.toggle("sucht", !!frage.trim()); textfeld.hidden = leiste.hidden = true; buehne.classList.remove("spricht", "studio"); if (!n) kugel.frei();
    p.textContent = n ? (n === 1 ? "1 Stelle" : n + " Stellen") + " in " + (Object.keys(folgen).length === 1 ? "1 Folge" : Object.keys(folgen).length + " Folgen") + (r.ersatz ? ", gesucht nach „" + r.ersatz + "“" : "") : "Dazu wurde in keiner Folge etwas gesagt. Versuche ein anderes Stichwort.";
    b.textContent = "Alle hören, " + zeit(laenge) + " Min."; zeigeListe(); zeigeOrte(); maleSpuren();
    if (!spaeter) try { history.replaceState(null, "", frage.trim() ? "#frage=" + encodeURIComponent(frage.trim()) : location.pathname + location.search); } catch (e) { /* ohne Adresse */ }
  }
  function zeigeListe() {
    liste.textContent = ""; treffer.slice(blatt * JE, blatt * JE + JE).forEach(function (s, k) {
      var i = blatt * JE + k, f = FOLGEN[s.f], li = el("li", i === aktiv ? "an" : ""), b = el("button", "frag-karte"), z = el("i", "sp-play"), kopf = el("small"), t = el("span"); symbolBild(z, i === aktiv && !ton.paused); z.setAttribute("aria-hidden", "true");
      var o = ortBei(f, s.ab); kopf.append(el("b", "", f.p === "w" ? "Weltlage" : "Power BI Update"), " KW " + f.kw + (o && o[4] ? ", " + o[4] : "") + ", " + zeit(s.ab)); hervor(t, f.s[s.kern][2]); b.append(z, kopf, t); li.append(b); liste.append(li); b.addEventListener("click", function () { if (i === aktiv) wechsle(); else spiele(i); });
    });
    var n = Math.ceil(treffer.length / JE); mehr.hidden = n < 2; mehr.textContent = ""; if (n < 2) return;
    [["Vorige", -1], ["Weitere", 1]].forEach(function (x) { var b = el("button", "", x[0]); b.disabled = blatt + x[1] < 0 || blatt + x[1] >= n; b.addEventListener("click", function () { blatt += x[1]; zeigeListe(); }); mehr.append(b); }); mehr.insertBefore(el("span", "", blatt + 1 + " von " + n), mehr.lastChild);
  }
  function symbolBild(n, an) { n.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ZEICHEN[an ? "aus" : "an"] + '"/></svg>'; }

  /* ---------- Ton: eine Stelle nach der anderen ---------- */
  var play = el("button", "sp-play"), uhr = el("span", "sp-uhr"), weiter = el("button", "frag-weiter"), folgeAb = el("button", "frag-ganz", innerWidth < 832 ? "Ganze Folge" : "Ganze Folge ab hier"); leiste.append(play, uhr, weiter, folgeAb);
  symbol(weiter, "vor", "Nächste Stelle"); play.addEventListener("click", wechsle); weiter.addEventListener("click", function () { if (aktiv + 1 < treffer.length) spiele(aktiv + 1); }); folgeAb.addEventListener("click", function () { ganz = true; folgeAb.hidden = true; if (ton.paused) los(); zeigeTon(); });
  stand.children[1].addEventListener("click", function () { spiele(0); });
  function halte() { ton.pause(); }
  function los() { var v = ton.play(); if (v) v.catch(function () { zeigeTon(); }); }
  function wechsle() { if (ton.paused) { if (!ganz && aktiv >= 0 && ton.currentTime >= treffer[aktiv].bis - .3) spiele(aktiv); else los(); } else ton.pause(); }
  function spiele(i) {
    var s = treffer[i], f = FOLGEN[s.f], ab = Math.max(0, s.ab - .12); aktiv = i; ganz = false; satzNr = -1; folgeAb.hidden = false;
    if (geladen !== s.f) { geladen = s.f; wunsch = ab; ton.preload = "auto"; ton.src = f.a; } else if (ton.readyState > 0) ton.currentTime = ab; else wunsch = ab;
    if (Math.floor(i / JE) !== blatt) blatt = Math.floor(i / JE); textfeld.hidden = leiste.hidden = false; buehne.classList.add("spricht"); buehne.classList.toggle("studio", f.p === "b"); weiter.disabled = i + 1 >= treffer.length; los(); zeigeSatz(s.ab); zeigeListe(); maleSpuren();
  }
  function zeigeSatz(t) {
    var f = FOLGEN[geladen], n = 0; while (n + 1 < f.s.length && f.s[n + 1][0] <= t + .05) n++; var s = f.s[n], ende = n + 1 < f.s.length ? f.s[n + 1][0] : f.d, satz = textfeld.children[1];
    if (n !== satzNr) {
      satzNr = n; var o = ortBei(f, s[0]); textfeld.children[0].textContent = (f.p === "w" ? "Weltlage" : { L: "Lena", M: "Max" }[s[1]] + ", Power BI Update") + " KW " + f.kw; hervor(satz, s[2]);
      satz.classList.toggle("lang", s[2].length > 130); if (o) kugel.flug(o[1], o[2], o[3], o[4]);
      // jedes Wort bekommt seinen Zeitpunkt, so liest man mit
      var teile = []; [].slice.call(satz.childNodes).forEach(function (k) { if (k.nodeType === 3) { var h = document.createDocumentFragment(); k.textContent.split(/(\s+)/).forEach(function (w) { if (!w) return; if (/\S/.test(w)) { var x = el("span", "", w); teile.push(x); h.append(x); } else h.append(w); }); k.replaceWith(h); } else teile.push(k); });
      var summe = 0; teile.forEach(function (x) { x.ab = summe; summe += x.textContent.length + 1; }); satz.teile = teile; satz.summe = summe;
    }
    var k = Math.min(1, (t - s[0]) / Math.max(.5, ende - s[0] - .35)) * satz.summe; satz.teile.forEach(function (x) { x.classList.toggle("da", x.ab <= k); });
  }
  function zeigeTon() {
    var s = treffer[aktiv]; if (!s) return; symbol(play, ton.paused ? "an" : "aus", ton.paused ? "Abspielen" : "Pause"); uhr.textContent = ganz ? zeit(ton.currentTime) + " / " + zeit(FOLGEN[s.f].d) : (innerWidth < 832 ? "" : "Stelle ") + (aktiv + 1) + " von " + treffer.length;
    leiste.style.setProperty("--stand", ganz ? ton.currentTime / FOLGEN[s.f].d : Math.max(0, Math.min(1, (ton.currentTime - s.ab) / (s.bis - s.ab)))); var li = liste.children[aktiv - blatt * JE]; if (li) symbolBild(li.querySelector(".sp-play"), !ton.paused);
  }
  var gemalt = 0; function takt() {
    if (ton.paused || aktiv < 0) return; var s = treffer[aktiv], t = ton.currentTime; if (wunsch == null) {
      if (!ganz && t >= s.bis - .12) { if (aktiv + 1 < treffer.length) spiele(aktiv + 1); else ton.pause(); } else { zeigeSatz(t); if (performance.now() - gemalt > 200) { gemalt = performance.now(); maleSpuren(); zeigeTon(); } }
    } requestAnimationFrame(takt);
  }
  // Im Hintergrund ruht die Anzeige, dann schaltet timeupdate weiter
  ton.addEventListener("timeupdate", function () { if (document.hidden && !ganz && wunsch == null && aktiv >= 0 && !ton.paused && ton.currentTime >= treffer[aktiv].bis - .2) { if (aktiv + 1 < treffer.length) spiele(aktiv + 1); else ton.pause(); } });
  ton.addEventListener("loadedmetadata", function () { if (wunsch != null) ton.currentTime = wunsch; }); ton.addEventListener("seeked", function () { wunsch = null; });
  ton.addEventListener("play", function () { document.dispatchEvent(new CustomEvent("hoert", { detail: "fragen" })); zeigeTon(); requestAnimationFrame(takt); }); ton.addEventListener("pause", function () { zeigeTon(); maleSpuren(); });
  ton.addEventListener("error", function () { if (ton.getAttribute("src")) uhr.textContent = "Ton nicht geladen"; }); document.addEventListener("hoert", function (e) { if (e.detail === "weiter") ton.pause(); });

  /* ---------- Eingabe ---------- */
  var warte; feld.addEventListener("input", function () { clearTimeout(warte); warte = setTimeout(function () { zeige(feld.value); }, 220); });
  $("frag-form").addEventListener("submit", function (e) { e.preventDefault(); clearTimeout(warte); zeige(feld.value); if (matchMedia("(pointer: coarse)").matches) feld.blur(); });
  IDEEN.forEach(function (t) { var b = el("button", "", t); b.addEventListener("click", function () { feld.value = t; zeige(t); }); $("frag-ideen").append(b); });
  function ausAdresse() { var m = location.hash.match(/^#frage=(.+)$/); if (!m) return; try { feld.value = decodeURIComponent(m[1]).slice(0, 120); zeige(feld.value, true); } catch (e) { /* unlesbare Adresse */ } }
  addEventListener("hashchange", ausAdresse); ausAdresse(); window.FRAGEN = { suche: suche };
})();
