// Erzeugt von quelle/bauen.py aus js/lineage.js
// Lineage in 3D: Quellen, Modell und Bericht als Ebenen. Eigene kleine Projektion auf Canvas, ohne Bibliothek.
// Das Beispiel (eine Bäckerei) ist erfunden. Neues Beispiel: nur QUELLEN, TABELLEN, BEZIEHUNGEN und KACHELN ändern.
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var raum = $("li-raum"), bild = $("li-bild"), stift = bild.getContext("2d"), ruhig = matchMedia("(prefers-reduced-motion: reduce)");
  var TUSCHE = "#17211f", PAPIER = "#fffdf6", TITEL = '"Zilla Slab", Rockwell, Georgia, serif', TEXT = '"Source Sans 3", "Segoe UI", system-ui, -apple-system, Roboto, sans-serif';

  // Bühne hell oder dunkel: Schrift, Ränder und Flächen. Die Umrisse der Körper bleiben in beiden Fällen Tusche.
  var HELL = { schrift: TUSCHE, hof: "#f4eeddf2", boden: "#f4eedd", ebene: "#fffaf0a8", rand: "#17211f59", wolke: "#ffffff70", wolkenrand: "#17211f40", blatt: "#ece5d3e6", kachel: "#fffefa", kachelrand: "#17211f66", leise: "#5c6a66", mantel: PAPIER };
  var DUNKEL = { schrift: "#f1ece0", hof: "#15211ff2", boden: "#22332f", ebene: "#ffffff14", rand: "#ffffff52", wolke: "#ffffff12", wolkenrand: "#ffffff38", blatt: "#2c3e3af0", kachel: "#17231f", kachelrand: "#ffffff52", leise: "#9fb4ac", mantel: "#15211f" }, F = HELL;

  /* ---------- Beispiel ---------- */
  // Farben geprüft auf Unterscheidbarkeit, auch bei Rot-Grün-Schwäche
  var GEBIETE = { verkauf: ["Sales", "#b83a26"], ware: ["Goods", "#0083a3"], stamm: ["Master data", "#b27f00"], umfeld: ["Context", "#64409f"] };
  var NACHTS = { verkauf: "#cf4835", ware: "#2f9ec0", stamm: "#b39a26", umfeld: "#8a63d2" }; // dieselben Farben, heller für dunklen Grund
  // Kennung, Name, Gebiet, Lage auf der Ebene (quer, tief)
  var QUELLEN = [
    ["bons", "Receipts", "verkauf", -1.16, .3], ["positionen", "Receipt lines", "verkauf", -.93, -.3], ["gutscheine", "Vouchers", "verkauf", -.68, .3],
    ["produkte", "Product list", "stamm", -.42, -.3], ["filialen", "Shop list", "stamm", -.18, .3],
    ["touren", "Delivery runs", "ware", .24, .3], ["retouren", "Returns", "ware", .54, -.3], ["kalender", "Calendar", "umfeld", .84, .3], ["wetterdienst", "Weather feed", "umfeld", 1.14, -.3]
  ];
  var WOLKEN = [["Cloud A", -1.31, -.02], ["Cloud B", .08, 1.31]];
  // Kennung, Name, Gebiet, Lage, geladen aus, Kennzahlen
  var TABELLEN = [
    ["verkaeufe", "Sales", "verkauf", -.7, .3, ["bons", "positionen"], ["Revenue", "Purchases"]], ["lieferungen", "Deliveries", "ware", .3, .3, ["touren"], ["Volume"]], ["reste", "Leftovers", "ware", .95, .3, ["retouren"], ["Leftover rate"]],
    ["produkt", "Product", "stamm", -1.12, -.36, ["produkte"], []], ["filiale", "Shop", "stamm", -.34, -.36, ["filialen"], []], ["datum", "Date", "umfeld", .34, -.36, ["kalender"], []], ["wetter", "Weather", "umfeld", 1, -.36, ["wetterdienst"], []]
  ];
  var BEZIEHUNGEN = [["verkaeufe", "produkt"], ["verkaeufe", "filiale"], ["verkaeufe", "datum"], ["datum", "wetter"], ["lieferungen", "produkt"], ["lieferungen", "filiale"], ["lieferungen", "datum"], ["reste", "produkt"], ["reste", "filiale"], ["reste", "datum"]];
  var SEITEN = [["Sales", -.66], ["Goods", .66]];
  // Kennung, Name, Seite, Art, Lage auf der Seite (links, oben, breit, hoch in Anteilen), Tabellen, Kennzahl
  var KACHELN = [
    ["umsatz", "Revenue", 0, "zahl", 0, 0, .5, .34, ["verkaeufe"], "Revenue", "84,200"], ["einkaeufe", "Purchases", 0, "zahl", .5, 0, .5, .34, ["verkaeufe"], "Purchases", "12,640"],
    ["tag", "Revenue by day", 0, "linie", 0, .34, 1, .33, ["verkaeufe", "datum"], "Revenue"],
    ["beliebt", "Popular products", 0, "balken", 0, .67, .5, .33, ["verkaeufe", "produkt"], "Revenue"], ["wetterumsatz", "Revenue, weather", 0, "saeulen", .5, .67, .5, .33, ["verkaeufe", "wetter", "datum"], "Revenue"],
    ["quote", "Leftover rate", 1, "zahl", 0, 0, .5, .34, ["reste", "lieferungen"], "Leftover rate", "6.4%"], ["menge", "Volume", 1, "zahl", .5, 0, .5, .34, ["lieferungen"], "Volume", "31,900"],
    ["resteprodukt", "Leftovers by product", 1, "balken", 0, .34, .5, .66, ["reste", "produkt"], "Leftover rate"], ["restefiliale", "Leftovers by shop", 1, "balken", .5, .34, .5, .33, ["reste", "filiale"], "Leftover rate"],
    ["woche", "Weekly deliveries", 1, "saeulen", .5, .67, .5, .33, ["lieferungen", "datum"], "Volume"]
  ];

  /* ---------- Netz ---------- */
  var knoten = [], nach = {}, kanten = [];
  function neu(k) { k.an = 1; k.ziel = 1; k.nr = knoten.length; knoten.push(k); nach[k.id] = k; }
  QUELLEN.forEach(function (q) { neu({ id: q[0], name: q[1], gebiet: q[2], art: 0, quer: q[3], tief: q[4], b: .085, t: .085, h: .17 }); });
  TABELLEN.forEach(function (q) { neu({ id: q[0], name: q[1], gebiet: q[2], art: 1, quer: q[3], tief: q[4], b: q[6].length ? .19 : .13, t: .085, h: .1, kennzahlen: q[6] }); q[5].forEach(function (v) { kanten.push({ a: nach[v], b: nach[q[0]] }); }); });
  KACHELN.forEach(function (q) { neu({ id: "k-" + q[0], name: q[1], art: 2, seite: q[2], sorte: q[3], lage: q.slice(4, 8), kennzahl: q[9], wert: q[10] }); q[8].forEach(function (v) { kanten.push({ a: nach[v], b: nach["k-" + q[0]] }); }); });
  // Im Knäuel liegt alles wild auf einer Fläche: feste Mischung auf einem Raster, damit nichts aufeinanderliegt
  var MISCHUNG = [16, 3, 22, 9, 12, 25, 6, 19, 0, 14, 23, 5, 10, 20, 1, 17, 8, 24, 13, 4, 21, 11, 2, 18, 7, 15];
  var gruppen = {};
  kanten.forEach(function (k, i) {
    k.an = k.ziel = 1; k.phase = (i * .37) % 1;
    k.gruppe = k.b.art === 1 ? "q-" + k.a.gebiet : "s-" + k.a.gebiet + k.b.seite;
    (gruppen[k.gruppe] = gruppen[k.gruppe] || []).push(k);
  });
  Object.keys(gruppen).forEach(function (g) { gruppen[g].forEach(function (k, i, l) { k.versatz = (i - (l.length - 1) / 2) * .017; }); });
  function weg(start, richtung) { // richtung: -1 zu den Quellen, 1 zum Bericht, 0 beides
    var n = [start], k = [];
    function geh(x, r) { kanten.forEach(function (e) { if ((r < 0 ? e.b : e.a) !== x || k.indexOf(e) >= 0) return; k.push(e); var w = r < 0 ? e.a : e.b; if (n.indexOf(w) < 0) n.push(w); geh(w, r); }); }
    if (richtung <= 0) geh(start, -1); if (richtung >= 0) geh(start, 1);
    return { knoten: n, kanten: k };
  }

  /* ---------- Ansicht: jeder Wert läuft weich auf sein Ziel zu ---------- */
  var BLICK = -.24, werte = { flach: [1, 1], bund: [0, 0], gier: [0, 0], nick: [1.45, 1.45] }, w = {};
  var B = 0, H = 0, dichte = 1, breit = 1, abstand = 1, hochkant = false, schrift = 14;
  var schritt = 0, wahl = null, sicht = null, uhr = 0, lauf = 0, laeuft = false, sichtbar = true, cg, sg, cn, sn, mitte, k0 = 1, ox = 0, oy = 0;
  var FLAECHE = [1.42, .68], WILD = [1.42, .86], NEIGUNG = .62;
  function misch(a, b, t) { return a + (b - a) * t; }
  function hoehe(i) { return i * abstand * (1 - w.flach); }
  function rand() { return hochkant ? [WILD[1], WILD[0]] : WILD; }
  function roh(p) { var X = p[0] * cg + p[2] * sg, Z = p[2] * cg - p[0] * sg, y = p[1] - mitte, t = y * sn + Z * cn, f = 9 / (9 - t); return [X * f, (Z * sn - y * cn) * f, t]; }
  function zeig(p) { var r = roh(p); return [r[0] * k0 + ox, r[1] * k0 + oy, r[2]]; }
  function ort(k) { // Mitte des Knotens, bei Kacheln dazu halbe Breite und Höhe
    var f = w.flach, z = MISCHUNG[k.nr], sp = hochkant ? 4 : 7, ze = hochkant ? 7 : 4, r = rand();
    var fx = ((z % sp + .5) / sp * 2 - 1) * r[0] * .97 + ((z * 7) % 5 - 2) * .025, fz = ((Math.floor(z / sp) + .5) / ze * 2 - 1) * r[1] * .95 + ((z * 3) % 5 - 2) * .02;
    if (k.art < 2) return { x: misch(k.quer * breit, fx, f), y: hoehe(k.art), z: misch(k.tief, fz, f) };
    var l = k.lage, s = seite(k.seite), a = misch(NEIGUNG, 1.5708, f), u = (l[0] + l[2] / 2 - .5) * s.b, v = s.h * (1 - l[1] - l[3] / 2) + .05;
    return { x: misch(s.x + u, fx, f), y: misch(s.y + v * Math.cos(NEIGUNG), 0, f), z: misch(s.z - v * Math.sin(NEIGUNG), fz, f), a: a, b: misch(l[2] * s.b / 2 - .012, .15, f), h: misch(l[3] * s.h / 2 - .012, .1, f) };
  }
  function seite(i) { return { x: SEITEN[i][1] * breit, y: hoehe(2), z: .1, b: 1.2 * breit, h: 1 }; }
  function auf(o, u, v) { return [o.x + u, o.y + v * Math.cos(o.a), o.z - v * Math.sin(o.a)]; } // Punkt auf einer gekippten Fläche
  function blick() {
    Object.keys(werte).forEach(function (n) { w[n] = werte[n][0]; });
    cg = Math.cos(w.gier); sg = Math.sin(w.gier); cn = Math.cos(w.nick); sn = Math.sin(w.nick); mitte = hoehe(1);
    // Alles einpassen: Ecken der Ebenen und Seiten bestimmen den Maßstab
    var e = [], r = rand(), x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (var i = 0; i < 3; i++) ecken(i, r).forEach(function (p) { e.push(roh(p)); });
    if (w.flach < 1) SEITEN.forEach(function (s, j) { var o = seite(j); o.a = NEIGUNG; [[-1, 0], [1, 0], [-1, 1], [1, 1]].forEach(function (c) { var p = roh(auf(o, c[0] * o.b / 2, c[1] * (o.h + .1))), q = e[0]; e.push([misch(p[0], q[0], w.flach), misch(p[1], q[1], w.flach)]); }); });
    e.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
    var seitlich = schrift * 1.1, oben = schrift * 1.3, unten = schrift * (hochkant ? 2.4 : 3.6);
    k0 = Math.min((B - 2 * seitlich) / (x1 - x0), (H - oben - unten) / (y1 - y0));
    ox = B / 2 - (x0 + x1) / 2 * k0; oy = oben + (H - oben - unten) / 2 - (y0 + y1) / 2 * k0;
  }
  function ecken(i, r) { var a = misch(FLAECHE[0] * breit, r[0], w.flach), b = misch(FLAECHE[1], r[1], w.flach), y = hoehe(i); return [[-a, y, b], [a, y, b], [a, y, -b], [-a, y, -b]]; }

  /* ---------- Zeichnen ---------- */
  function flaeche(p, fuell, rand2, dick) { stift.beginPath(); p.forEach(function (q, i) { stift[i ? "lineTo" : "moveTo"](q[0], q[1]); }); stift.closePath(); if (fuell) { stift.fillStyle = fuell; stift.fill(); } if (rand2) { stift.strokeStyle = rand2; stift.lineWidth = dick || 1; stift.stroke(); } }
  function ton(farbe, f) { return "rgb(" + [1, 3, 5].map(function (i) { var c = parseInt(farbe.substr(i, 2), 16); return Math.round(f < 0 ? c * (1 + f) : c + (255 - c) * f); }).join(",") + ")"; }
  function farbe(k) { return F === DUNKEL ? NACHTS[k.gebiet] : GEBIETE[k.gebiet][1]; }
  function umriss(p) { // konvexe Hülle, für Klickfläche und Zylinderkörper
    p = p.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    function halb(l) { var h = []; l.forEach(function (q) { while (h.length > 1 && (h[h.length - 1][0] - h[h.length - 2][0]) * (q[1] - h[h.length - 2][1]) - (h[h.length - 1][1] - h[h.length - 2][1]) * (q[0] - h[h.length - 2][0]) <= 0) h.pop(); h.push(q); }); h.pop(); return h; }
    return halb(p).concat(halb(p.reverse()));
  }
  function fass(k, o) {
    var u = [], d = [], c = farbe(k), i;
    for (i = 0; i < 24; i++) { var a = i * Math.PI / 12, x = o.x + Math.cos(a) * k.b, z = o.z + Math.sin(a) * k.t; u.push(zeig([x, o.y, z])); d.push(zeig([x, o.y + k.h, z])); }
    k.form = umriss(u.concat(d));
    flaeche(k.form, ton(c, -.12), TUSCHE, 1.4); flaeche(d, ton(c, .3), TUSCHE, 1.2);
    stift.beginPath(); for (i = 0; i <= 12; i++) { var m = [misch(u[i][0], d[i][0], .52), misch(u[i][1], d[i][1], .52)]; stift[i ? "lineTo" : "moveTo"](m[0], m[1]); } stift.strokeStyle = "#17211f80"; stift.lineWidth = 1; stift.stroke();
  }
  function block(k, o) {
    var c = farbe(k), e = [[-1, 1], [1, 1], [1, -1], [-1, -1]], u = [], d = [];
    e.forEach(function (q) { u.push(zeig([o.x + q[0] * k.b, o.y, o.z + q[1] * k.t])); d.push(zeig([o.x + q[0] * k.b, o.y + k.h, o.z + q[1] * k.t])); });
    k.form = umriss(u.concat(d)); flaeche(k.form, ton(c, -.1), TUSCHE, 1.4);
    flaeche([u[0], u[1], d[1], d[0]], c, "#17211f90", 1); flaeche(d, ton(c, .34), TUSCHE, 1.2);
    // Tabellenlinien auf dem Deckel
    stift.strokeStyle = "#17211f70"; stift.lineWidth = 1; stift.beginPath();
    [.33, .66].forEach(function (t) { stift.moveTo(misch(d[0][0], d[3][0], t), misch(d[0][1], d[3][1], t)); stift.lineTo(misch(d[1][0], d[2][0], t), misch(d[1][1], d[2][1], t)); });
    stift.moveTo(misch(d[0][0], d[1][0], .36), misch(d[0][1], d[1][1], .36)); stift.lineTo(misch(d[3][0], d[2][0], .36), misch(d[3][1], d[2][1], .36)); stift.stroke();
  }
  var KURVE = [.35, .5, .42, .7, .62, .88, .8], SAEULEN = [.5, .8, .6, .95, .7, .85], BALKEN = [.95, .74, .55, .38];
  function kachel(k, o) { // Der Inhalt wird mit auf die gekippte Fläche gelegt
    var p = zeig(auf(o, -o.b, o.h)), q = zeig(auf(o, o.b, o.h)), r = zeig(auf(o, -o.b, -o.h)), s = zeig(auf(o, o.b, -o.h));
    k.form = [p, q, s, r]; var W = o.b * 400, T = o.h * 400, g = gewaehlt(k), a = stift.globalAlpha;
    flaeche(k.form, F.kachel, g ? F.schrift : F.kachelrand, g ? 2.6 : 1.1);
    stift.save(); stift.transform((q[0] - p[0]) / W, (q[1] - p[1]) / W, (r[0] - p[0]) / T, (r[1] - p[1]) / T, p[0], p[1]);
    var lesbar = k0 / 200 * 17 >= 8.5 && w.flach < .5, y0 = lesbar ? 31 : 12, i, n, f = g ? F.schrift : F.leise;
    stift.fillStyle = F.schrift; stift.textBaseline = "middle"; stift.textAlign = "left";
    if (lesbar) { stift.globalAlpha = a * Math.min(1, (0.5 - w.flach) * 4); stift.font = "600 17px " + TEXT; stift.fillText(k.name, 10, 17, W - 16); stift.globalAlpha = a; }
    stift.fillStyle = f; stift.strokeStyle = f;
    if (k.sorte === "zahl") { stift.font = "700 " + (lesbar ? 30 : 36) + "px " + TEXT; stift.fillText(k.wert, 10, lesbar ? T - 18 : T / 2 + 2, W - 20); }
    if (k.sorte === "linie") { stift.lineWidth = 4; stift.lineJoin = "round"; stift.beginPath(); KURVE.forEach(function (v, j) { stift[j ? "lineTo" : "moveTo"](12 + (W - 24) * j / (KURVE.length - 1), T - 10 - (T - y0 - 14) * v); }); stift.stroke(); }
    if (k.sorte === "saeulen") for (i = 0, n = SAEULEN.length; i < n; i++) { var b = (W - 24) / n, v = (T - y0 - 12) * SAEULEN[i]; stift.fillRect(12 + i * b, T - 9 - v, b * .68, v); }
    if (k.sorte === "balken") { n = T > 150 ? 4 : 3; for (i = 0; i < n; i++) { var z = (T - y0 - 8) / n; stift.fillRect(12, y0 + i * z + z * .14, (W - 24) * BALKEN[i], z * .66); } }
    stift.restore();
  }
  function gewaehlt(k) { return !!sicht && sicht.knoten.indexOf(k) >= 0; }
  var FORMEN = [fass, block, kachel];
  function knotenAuf(art) { knoten.filter(function (k) { return art < 0 || k.art === art; }).map(function (k) { var o = ort(k); return [k, o, zeig([o.x, o.y, o.z])[2]]; }).sort(function (a, b) { return a[2] - b[2]; }).forEach(function (l) { stift.globalAlpha = l[0].an; FORMEN[l[0].art](l[0], l[1]); l[0].platz = l[1]; }); stift.globalAlpha = 1; }

  function linie(k) {
    var a = ort(k.a), b = ort(k.b), f = 1 - w.flach, st = [a.x, a.y + k.a.h * f, a.z], zi = k.b.art === 2 ? auf(b, 0, -b.h * f) : [b.x, b.y, b.z], g = gruppen[k.gruppe], n = 26, p = [], i;
    var zug = abstand * .5 * f, m0 = [0, 0], m1 = [0, 0];
    g.forEach(function (e) { var u = ort(e.a), v = ort(e.b); m0[0] += u.x / g.length; m0[1] += u.z / g.length; m1[0] += v.x / g.length; m1[1] += v.z / g.length; });
    for (i = 0; i <= n; i++) {
      var t = i / n, s = 1 - t, q = [0, 0, 0], c1 = [st[0], st[1] + zug, st[2]], c2 = [zi[0], zi[1] - zug, zi[2]];
      for (var j = 0; j < 3; j++) q[j] = s * s * s * st[j] + 3 * s * s * t * c1[j] + 3 * s * t * t * c2[j] + t * t * t * zi[j];
      // Gebündelt laufen alle Linien einer Gruppe in der Mitte durch denselben Strang
      var d = w.bund * f * Math.pow(Math.sin(Math.PI * t), .5), r = t * t * (3 - 2 * t);
      q[0] = misch(q[0], misch(m0[0], m1[0], r) + k.versatz, d); q[2] = misch(q[2], misch(m0[1], m1[1], r), d); p.push(zeig(q));
    }
    return p;
  }
  function zug(p) { stift.beginPath(); p.forEach(function (q, i) { stift[i ? "lineTo" : "moveTo"](q[0], q[1]); }); }
  function linien(art) {
    var dick = Math.max(1.5, Math.min(2.6, k0 / 110)); stift.lineCap = stift.lineJoin = "round";
    kanten.filter(function (k) { return art < 0 || k.b.art === art; }).sort(function (a, b) { return a.an - b.an; }).forEach(function (k) {
      if (k.an < .02) return; var p = linie(k), g = sicht && k.ziel === 1; stift.globalAlpha = k.an; zug(p);
      if (g) { stift.strokeStyle = F.mantel; stift.lineWidth = dick * 2.6; stift.stroke(); zug(p); }
      stift.strokeStyle = farbe(k.a); stift.lineWidth = g ? dick * 1.5 : dick; stift.stroke();
      if (g && !ruhig.matches) for (var i = 0; i < 2; i++) { // Punkte wandern immer von der Quelle zum Bericht
        var t = (lauf * .32 + k.phase + i / 2) % 1 * (p.length - 1), j = Math.floor(t), q = p[j], r = p[Math.min(j + 1, p.length - 1)];
        stift.beginPath(); stift.arc(misch(q[0], r[0], t - j), misch(q[1], r[1], t - j), dick * 1.7, 0, 7); stift.fillStyle = PAPIER; stift.fill(); stift.lineWidth = dick * .9; stift.stroke();
      }
    }); stift.globalAlpha = 1;
  }
  function beziehungen() {
    stift.setLineDash([5, 5]); stift.lineWidth = 1.3; stift.strokeStyle = F.schrift; stift.globalAlpha = sicht ? .12 : .42;
    BEZIEHUNGEN.forEach(function (b) { var u = ort(nach[b[0]]), v = ort(nach[b[1]]); zug([zeig([u.x, u.y + .01, u.z]), zeig([v.x, v.y + .01, v.z])]); stift.stroke(); });
    stift.setLineDash([]); stift.globalAlpha = 1;
  }
  function ebene(i) {
    var e = ecken(i, rand()).map(zeig); stift.globalAlpha = i ? 1 - w.flach : 1; flaeche(e, i ? F.ebene : F.boden, F.rand, 1.2);
    if (!i && w.flach < 1) { stift.globalAlpha = 1 - w.flach; WOLKEN.forEach(function (c) { flaeche([[c[1], .56], [c[2], .56], [c[2], -.56], [c[1], -.56]].map(function (q) { return zeig([q[0] * breit, 0, q[1]]); }), F.wolke, F.wolkenrand, 1); }); }
    stift.globalAlpha = 1;
  }
  function blaetter() {
    if (w.flach < 1) SEITEN.forEach(function (s, j) { var o = seite(j); o.a = NEIGUNG; stift.globalAlpha = Math.pow(1 - w.flach, 3); flaeche([auf(o, -o.b / 2 - .03, 0), auf(o, o.b / 2 + .03, 0), auf(o, o.b / 2 + .03, o.h + .1), auf(o, -o.b / 2 - .03, o.h + .1)].map(zeig), F.blatt, F.schrift, 1.4); });
    stift.globalAlpha = 1;
  }

  /* ---------- Beschriftung: immer ganz lesbar oder gar nicht ---------- */
  var EBENEN = ["Cloud sources", "Semantic model", "Report pages"];
  function schneidet(a, b) { return a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]; }
  function namen() {
    var belegt = [], g = schrift, hell = Math.max(0, 1 - w.flach * 2.5);
    stift.textBaseline = "middle"; stift.textAlign = "left";
    function schreib(text, x, y, kopf, alpha, marke) { // Schrift mit hellem Rand, daneben die Farbe als Marke
      stift.globalAlpha = alpha; stift.font = kopf ? "700 " + g * 1.12 + "px " + TITEL : (marke ? "700 " : "600 ") + g + "px " + TEXT;
      stift.lineWidth = 4; stift.lineJoin = "round"; stift.strokeStyle = F.hof; stift.strokeText(text, x, y); stift.fillStyle = F.schrift; stift.fillText(text, x, y); stift.globalAlpha = 1;
    }
    if (hell > 0) for (var i = 0; i < 3; i++) { // Titel der Ebenen an der Ecke, die gerade links liegt
      var e = ecken(i, rand()).map(zeig).reduce(function (a, b) { return b[0] < a[0] ? b : a; }), t = (i + 1) + "  " + EBENEN[i]; stift.font = "700 " + g * 1.12 + "px " + TITEL; var b = stift.measureText(t).width, x = Math.max(6, Math.min(B - b - 6, e[0] + 2)), y = Math.min(H - g * .8, e[1] + g * 1.05);
      belegt.push([x - 3, y - g * .7, x + b + 3, y + g * .7]); schreib(t, x, y, true, hell);
    }
    if (hell > 0 && !sicht) WOLKEN.forEach(function (c) { var p = zeig([(c[1] + c[2]) / 2 * breit, 0, -.56]); stift.font = "600 " + g + "px " + TEXT; var b = stift.measureText(c[0]).width, r = [p[0] - b / 2 - 3, p[1] - g * 1.35, p[0] + b / 2 + 3, p[1] - g * .05]; if (r[0] < 0 || r[2] > B || belegt.some(function (q) { return schneidet(r, q); })) return; belegt.push(r); schreib(c[0], r[0] + 3, p[1] - g * .7, false, hell * .8); });
    knoten.forEach(function (k) { var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; k.form.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }); k.feld = [x0 + 2, y0 + 2, x1 - 2, y1 - 2]; });
    knoten.slice().sort(function (a, b) { return (b === wahl) - (a === wahl) || gewaehlt(b) - gewaehlt(a) || (b === zeiger) - (a === zeiger); }).forEach(function (k) {
      var an = sicht ? gewaehlt(k) : true, imLayout = k.art === 2 && w.flach < .5 && k0 / 200 * 17 >= 8.5; if (k === zeiger) an = true;
      if (!an || imLayout || (k.art === 2 && w.flach < .5 && !(k === wahl || k === zeiger))) return;
      stift.font = (k === wahl ? "700 " : "600 ") + g + "px " + TEXT; var b = stift.measureText(k.name).width + 6, h = g * 1.3, x0 = k.feld[0] - 2, y0 = k.feld[1] - 2, x1 = k.feld[2] + 2, y1 = k.feld[3] + 2;
      var m = (x0 + x1) / 2, plaetze = [[m - b / 2, y1 + 2], [m - b / 2, y0 - h - 2], [x1 + 3, (y0 + y1 - h) / 2], [x0 - b - 3, (y0 + y1 - h) / 2], [x0, y1 + 2], [x1 - b, y1 + 2]];
      // Erst Plätze ohne Berührung mit anderen Elementen, nur für den gewählten Weg notfalls auch darüber
      for (var i = 0; i < plaetze.length * (sicht || k === zeiger ? 2 : 1); i++) {
        var p = plaetze[i % plaetze.length], frei = i < plaetze.length, r = [p[0], p[1], p[0] + b, p[1] + h]; if (r[0] < 3 || r[2] > B - 3 || r[1] < 2 || r[3] > H - 2 || belegt.some(function (q) { return schneidet(r, q); }) || (frei && knoten.some(function (n) { return n !== k && (!sicht || gewaehlt(n)) && schneidet(r, n.feld); }))) continue;
        belegt.push(r); schreib(k.name, r[0] + 3, r[1] + h / 2, false, Math.max(.75, k.an), k === wahl); break;
      }
    });
  }
  function zeichne() {
    if (!B) return; blick(); stift.setTransform(dichte, 0, 0, dichte, 0, 0); stift.clearRect(0, 0, B, H);
    if (w.flach > .5) { ebene(0); beziehungen(); linien(-1); knotenAuf(-1); }
    else { ebene(0); knotenAuf(0); linien(1); ebene(1); beziehungen(); knotenAuf(1); ebene(2); if (!sicht) linien(2); blaetter(); if (sicht) linien(2); knotenAuf(2); } // nur ein gewählter Weg läuft sichtbar bis zur Kachel
    namen();
  }

  /* ---------- Takt: läuft nur, solange sich etwas bewegt ---------- */
  function takt(t) {
    var dt = Math.min((t - uhr) / 1000, .05), rest = 0, zug = ruhig.matches ? 1 : 1 - Math.exp(-dt * 4.2); uhr = t; lauf += dt;
    Object.keys(werte).forEach(function (n) { var v = werte[n], d = v[1] - v[0]; if (Math.abs(d) < .0015) v[0] = v[1]; else { v[0] += d * zug; rest = 1; } });
    knoten.concat(kanten).forEach(function (k) { var d = k.ziel - k.an; if (Math.abs(d) < .01) k.an = k.ziel; else { k.an += d * Math.min(1, zug * 1.8); rest = 1; } });
    zeichne(); raum.dataset.ruht = rest ? "" : "1";
    if ((rest || (sicht && !ruhig.matches)) && sichtbar) requestAnimationFrame(takt); else laeuft = false;
  }
  function los() { if (laeuft) return; laeuft = true; uhr = performance.now(); raum.dataset.ruht = ""; requestAnimationFrame(takt); }

  /* ---------- Schritte und Auswahl ---------- */
  var leiste = $("li-schritte"), punkte = [].slice.call(leiste.children), weiter = $("li-weiter"), auswahl = $("li-wahl"), zeiger = null, hand = 0;
  // stand: Lage im Ablauf. 0 ist das Knäuel, danach nimmt jeder Schritt eine Einheit ein. Beim Scrollen läuft der Wert stufenlos.
  var ERSTER = .6, LAENGE = ERSTER + 4, stand = 0, rollt = false, ziel = -1, zielBis = 0, bahn = null, halt = null;
  function mitteVon(n) { return n ? ERSTER + n - .5 : 0; }
  function weich(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }
  function ziele() {
    var f = weich((stand - .04) / 1.02); werte.flach[1] = 1 - f; werte.nick[1] = misch(1.45, .42, f);
    werte.gier[1] = f * (BLICK + (rollt ? (stand - 2) * .085 : 0)) + hand; werte.bund[1] = wahl ? 0 : weich((stand - 1.3) / .7); $("li-gerade").hidden = Math.abs(hand) < .05;
  }
  function zuSchritt(n, behalte) {
    schritt = n; punkte.forEach(function (p, i) { p.classList.toggle("dran", i === n); p.firstElementChild.setAttribute("aria-pressed", i === n); });
    if (!rollt || ziel >= 0) stand = mitteVon(n); if (!behalte) hand = 0;
    var l = n < 4 ? punkte[n + 1].firstElementChild.textContent : ""; weiter.textContent = n < 4 ? "Next" : "Start over"; if (l) weiter.append(el("span", "li-wohin", ": " + l)); raum.dataset.schritt = n + 1;
    if (!behalte) waehle(n === 3 ? nach["k-wetterumsatz"] : n === 4 ? nach.kalender : null); ziele(); los();
  }
  function waehle(k) {
    wahl = k; sicht = k ? weg(k, k.art === 2 ? -1 : k.art === 0 ? 1 : 0) : null;
    knoten.forEach(function (n) { n.ziel = !sicht || gewaehlt(n) ? 1 : .16; }); kanten.forEach(function (e) { e.ziel = !sicht || sicht.kanten.indexOf(e) >= 0 ? 1 : .05; });
    auswahl.value = k ? k.id : ""; raum.dataset.wahl = k ? k.id : ""; text();
    if (k && schritt > 2 && k.art !== 1 && schritt !== (k.art ? 3 : 4)) springe(k.art ? 3 : 4, true); ziele(); los();
  }
  function el(name, klasse, inhalt) { var e = document.createElement(name); if (klasse) e.className = klasse; if (inhalt) e.textContent = inhalt; return e; }
  function punkt(gebiet) { return el("i", "li-punkt li-" + gebiet); }
  function text() { // der Weg noch einmal in Worten, ohne Auswahl steht hier die Legende
    var z = $("li-weg"); z.textContent = "";
    if (!wahl) { var l = el("ul", "li-legende"); Object.keys(GEBIETE).forEach(function (g) { var p = el("li"); p.append(punkt(g), GEBIETE[g][0]); l.append(p); }); var s = el("li"); s.append(el("i", "li-strich"), "Model relationship"); l.append(s); z.append(l); return; }
    function von(a) { return sicht.knoten.filter(function (k) { return k.art === a; }).sort(function (x, y) { return x.nr - y.nr; }); }
    var q = von(0), t = von(1), b = von(2), m = wahl.art === 2 ? [wahl.kennzahl] : [].concat.apply([], t.map(function (k) { return k.kennzahlen; })), liste = el("ol", "li-kette");
    function glied(titel, namen, zahl) { if (!namen.length) return; var p = el("li"), l = el("div", zahl ? "li-namen" : namen.length > 2 ? "li-zwei" : ""); p.append(el("small", "", titel)); if (zahl) p.append(el("div", "li-zahl", zahl)); namen.forEach(function (n, i) { var s = el("span"); if (n.gebiet) s.append(punkt(n.gebiet)); s.append((n.name || n) + (i < namen.length - 1 && !n.gebiet ? "," : "")); l.append(s, " "); }); p.append(l); liste.append(p); }
    glied(q.length > 1 ? "Sources" : "Source", q); glied("Model", t); glied(m.length > 1 ? "Measures" : "Measure", m);
    var seiten = b.map(function (k) { return k.seite; }).filter(function (s, i, l) { return l.indexOf(s) === i; }).length;
    glied("Report", b, b.length > 1 ? b.length + " tiles on " + (seiten > 1 ? seiten + " pages" : "one page") : null);
    if (!b.length) glied("Report", ["not used anywhere"]); z.append(liste);
  }
  punkte.forEach(function (p, i) { p.firstElementChild.addEventListener("click", function () { springe(i); }); });
  weiter.addEventListener("click", function () { springe((schritt + 1) % 5); });
  [["Report", 2], ["Model", 1], ["Sources", 0]].forEach(function (g) { var o = el("optgroup"); o.label = g[0]; knoten.forEach(function (k) { if (k.art !== g[1]) return; var p = el("option", "", k.name); p.value = k.id; o.append(p); }); auswahl.append(o); });
  auswahl.addEventListener("change", function () { waehle(nach[auswahl.value] || null); });
  $("li-anzahl").textContent = knoten.length + " elements and " + (kanten.length + BEZIEHUNGEN.length) + " lines";

  /* ---------- Drehen und Antippen ---------- */
  function drin(p, x, y) { var i, j, c = false; for (i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; }
  function treffer(e, finger) {
    var r = bild.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, nah = null, weit = finger ? 24 : 9, l = knoten.slice().sort(function (a, b) { return b.art - a.art; });
    for (var i = 0; i < l.length; i++) if (l[i].form && drin(l[i].form, x, y)) return l[i];
    l.forEach(function (k) { if (k.art === 2 && !w.flach || !k.form) return; var mx = 0, my = 0; k.form.forEach(function (p) { mx += p[0] / k.form.length; my += p[1] / k.form.length; }); var d = Math.hypot(mx - x, my - y) - 14; if (d < weit) { weit = d; nah = k; } });
    return nah;
  }
  var griff = null;
  bild.addEventListener("pointerdown", function (e) { if (e.button) return; griff = { x: e.clientX, y: e.clientY, hand: hand, zieht: false }; });
  bild.addEventListener("pointermove", function (e) {
    if (griff) {
      var d = e.clientX - griff.x; if (!griff.zieht && Math.abs(d) > 6) { griff.zieht = true; try { bild.setPointerCapture(e.pointerId); } catch (x) { /* Zeiger schon weg */ } }
      if (griff.zieht) { dreh(griff.hand + d / B * 2.2); werte.gier[0] = werte.gier[1]; } return;
    }
    if (e.pointerType !== "mouse") return; var k = treffer(e); bild.style.cursor = k ? "pointer" : "grab"; if (k !== zeiger) { zeiger = k; los(); }
  });
  function dreh(g) { hand = Math.max(-.45, Math.min(.75, g)); ziele(); los(); }
  bild.addEventListener("pointerup", function (e) { if (griff && !griff.zieht) { var k = treffer(e, e.pointerType !== "mouse"); waehle(k === wahl ? null : k); } griff = null; });
  bild.addEventListener("pointercancel", function () { griff = null; });
  bild.addEventListener("pointerleave", function () { if (zeiger && !griff) { zeiger = null; los(); } });
  bild.addEventListener("keydown", function (e) { var d = { ArrowLeft: -.12, ArrowRight: .12 }[e.key]; if (d) { e.preventDefault(); dreh(hand + d); } else if (e.key === "Escape") waehle(null); });
  $("li-gerade").addEventListener("click", function () { dreh(0); bild.focus({ preventScroll: true }); });

  /* ---------- Größe ---------- */
  function masse() {
    B = raum.clientWidth; H = raum.clientHeight; dichte = Math.min(devicePixelRatio || 1, 2); bild.width = Math.round(B * dichte); bild.height = Math.round(H * dichte);
    var v = B / H; hochkant = v < 1.05; breit = Math.max(1, Math.min(2.1, v * 1.2)); abstand = hochkant ? 1.12 : .9; schrift = Math.max(12.5, Math.min(17, H / 46)); los(); if (ruhig.matches) zeichne();
  }
  function faerbe() { F = document.documentElement.classList.contains("dunkel") ? DUNKEL : HELL; los(); }
  addEventListener("themawechsel", faerbe); faerbe();
  raum.hidden = false; $("li-leiste").hidden = weiter.hidden = false; $("li-ohne").hidden = true; leiste.classList.add("aktiv-li");
  new ResizeObserver(masse).observe(raum); if (window.SCHRIFTEN) SCHRIFTEN.then(masse);
  new IntersectionObserver(function (e) { sichtbar = e[e.length - 1].isIntersecting; if (sichtbar) los(); }).observe(raum);

  /* ---------- Scrollen: die Ansicht bleibt stehen, die Seite läuft durch die Schritte ---------- */
  // Am PC steht die ganze Seite still, am Handy nur Bild und Schritte. Bei reduzierter Bewegung bleiben die Knöpfe.
  var haupt = document.querySelector("main"), aussen = el("div", "li-seite"), hoch = matchMedia("(min-height: 30rem)"), wartet = false;
  haupt.before(aussen); aussen.append(haupt); var danach = haupt.querySelector(".naechstes"); if (danach) aussen.append(danach); // steht am Ende der Seite, nicht im stehenden Teil
  var farben = el("span", "li-farben"); Object.keys(GEBIETE).forEach(function (g) { var s = el("span"); s.append(punkt(g), GEBIETE[g][0]); farben.append(s, " "); }); punkte[2].lastElementChild.append(farben);
  function strecke() { return bahn.offsetHeight - halt.offsetHeight; }
  function rolle() {
    wartet = false; if (!rollt) return;
    var s = Math.max(0, Math.min(1, ((parseFloat(getComputedStyle(halt).top) || 0) - bahn.getBoundingClientRect().top) / strecke())) * LAENGE, n = s < ERSTER ? 0 : Math.min(4, 1 + Math.floor(s - ERSTER));
    if (ziel >= 0) { if (n !== ziel && performance.now() < zielBis) return; ziel = -1; } // unterwegs zu einem angeklickten Schritt
    stand = s; if (n !== schritt) zuSchritt(n); else { ziele(); los(); }
  }
  function plane() { if (!wartet) { wartet = true; requestAnimationFrame(rolle); } }
  function springe(n, behalte) {
    if (rollt) { ziel = n; zielBis = performance.now() + 1800; scrollTo({ top: scrollY + bahn.getBoundingClientRect().top - (parseFloat(getComputedStyle(halt).top) || 0) + strecke() * mitteVon(n) / LAENGE, behavior: "smooth" }); }
    zuSchritt(n, behalte);
  }
  function stelle() {
    rollt = !ruhig.matches && hoch.matches; document.body.classList.toggle("rollt", rollt); bahn = SCHIRM.matches ? aussen : $("li-bahn"); halt = SCHIRM.matches ? haupt : $("li-halt");
    ziel = -1; if (rollt) rolle(); else zuSchritt(schritt, true);
  }
  zuSchritt(0); stelle(); [SCHIRM, hoch, ruhig].forEach(function (m) { m.addEventListener("change", stelle); });
  addEventListener("scroll", plane, { passive: true }); addEventListener("resize", plane);
  ["wheel", "touchstart"].forEach(function (a) { addEventListener(a, function () { ziel = -1; }, { passive: true }); });
})();
