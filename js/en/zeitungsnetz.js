// Erzeugt von quelle/bauen.py aus js/zeitungsnetz.js
// Zeitungsnetz: Begriffe aus Artikeltiteln als Netz (js/netzdaten.js), dazu die Weltlage-Folgen als Karten im Netz (js/netzfolgen.js).
// Größe: wie oft im Titel. Linie: im selben Titel. Nähe: ähnliches Umfeld, gerechnet in quelle/netz.json nach dem VOS-Verfahren.
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); }, N = window.NETZ, FOLGEN = window.NETZFOLGEN, B = N.begriffe, K = N.kanten, bild = $("zn-bild"), x = bild.getContext("2d"), info = $("zn-info"), legende = $("zn-legende"), suche = $("zn-suche"), auswahl = $("zn-wahl");
  var MONATE = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" "), FARBEN = ["#d7443e", "#3f9b48", "#3a6fc4", "#b08d12", "#8c55b5", "#1f9aa9", "#e0762b", "#9a5b3c", "#d768a4", "#5a7f8c"], VERLAUF = [[59, 76, 192], [60, 160, 170], [120, 200, 100], [250, 220, 50]];
  var ruhig = matchMedia("(prefers-reduced-motion: reduce)"), B0, H0, dichtePixel, hoch, ansicht = "netz", zeitung = -1, mitFolgen = false, wahl = null, schwebt = null, blick = { x: 0, y: 0, z: 1 }, plan = 0, tinte, flaeche;
  function el(tag, klasse, text) { var n = document.createElement(tag); if (klasse) n.className = klasse; if (text != null) n.textContent = text; if (tag === "button") n.type = "button"; return n; }
  function zahl(n) { return n.toLocaleString(document.documentElement.lang); }
  function mische(t) { t = Math.max(0, Math.min(.999, t)) * (VERLAUF.length - 1); var i = Math.floor(t), f = t - i; return VERLAUF[i].map(function (a, j) { return Math.round(a + (VERLAUF[i + 1][j] - a) * f); }); }
  function gleich(a, b) { return a === b || a && b && a.art === b.art && a.i === b.i; }

  /* ---------- Daten ---------- */
  var nachbarn = B.map(function () { return {}; }); K.forEach(function (k) { nachbarn[k[0]][k[1]] = k[2]; nachbarn[k[1]][k[0]] = k[2]; });
  var gross = Math.max.apply(null, B.map(function (b) { return b[3]; })), menge = B.map(function (b) { return b[3]; }), ziel = menge.slice();
  var mitte = B.map(function (b) { return b[5]; }).sort(function (a, b) { return a - b; }), frueh = mitte[Math.floor(mitte.length * .05)], spaet = mitte[Math.floor(mitte.length * .95)];
  function farbe(i) { return ansicht === "zeit" ? "rgb(" + mische((B[i][5] - frueh) / (spaet - frueh)) + ")" : FARBEN[B[i][4] % FARBEN.length]; }
  function schwerpunkte(z) { // Begriffe, die eine Zeitung deutlich öfter nennt als die übrigen
    var rest = N.n - z[1]; return B.map(function (b, i) { var n = z[2][i], l = n / z[1] / ((b[3] - n + 1) / rest); return { i: i, p: n > Math.max(3, z[1] * .012) && l > 1.4 ? n * Math.log(l) : 0 }; }).filter(function (a) { return a.p; }).sort(function (a, b) { return b.p - a.p; }).slice(0, 5).map(function (a) { return a.i; });
  }

  /* ---------- Lage: Grundriss je Fenstergröße, überlappende Kreise rücken auseinander ---------- */
  var ort = [], karten = [];
  function spanne(s) { var w = B.map(function (b) { return b[s]; }); return [Math.min.apply(null, w), Math.max.apply(null, w)]; }
  var SX = spanne(1), SY = spanne(2);
  function ordne() {
    var r = B.map(function (b) { return 3.5 + Math.sqrt(b[3] / gross) * Math.min(B0, H0) * .045; }), rx = B0 / 2 - (hoch ? 38 : 70), ry = H0 / 2 - 34;
    ort = B.map(function (b) { var a = (b[1] - (SX[0] + SX[1]) / 2) / (SX[1] - SX[0]) * 2, c = (b[2] - (SY[0] + SY[1]) / 2) / (SY[1] - SY[0]) * 2; return hoch ? [c * rx, a * ry] : [a * rx, c * ry]; });
    for (var n = 0; n < 120; n++) for (var i = 0; i < ort.length; i++) for (var j = 0; j < i; j++) {
      var dx = ort[i][0] - ort[j][0], dy = ort[i][1] - ort[j][1], d = Math.hypot(dx, dy) || .1, s = (r[i] + r[j]) * (hoch ? .8 : 1) - d; if (s <= 0) continue;
      var m = r[i] * r[i], k = r[j] * r[j], f = s / d / (m + k); ort[i][0] += dx * f * k; ort[i][1] += dy * f * k; ort[j][0] -= dx * f * m; ort[j][1] -= dy * f * m;
    }
    ort.forEach(function (p) { p[0] = Math.max(-rx, Math.min(rx, p[0])); p[1] = Math.max(-ry, Math.min(ry, p[1])); });
    // Folgen: Schwerpunkt ihrer Begriffe, von dort zum nächsten Platz mit wenig darunter
    karten = []; x.font = schriftKarte(); FOLGEN.forEach(function (f, fi) {
      var sx = 0, sy = 0, sn = 0, b = x.measureText(f.k).width / 2 + 24, h = 17, best = null; f.b.forEach(function (q) { sx += ort[q[0]][0] * q[1]; sy += ort[q[0]][1] * q[1]; sn += q[1]; }); if (!sn) return; sx /= sn; sy /= sn;
      for (var ring = 0; ring < 16; ring++) for (var w = 0; w < 6.28; w += ring ? .4 : 7) {
        var px = Math.max(8 + b - B0 / 2, Math.min(B0 / 2 - b - 8, sx + Math.cos(w) * ring * 16)), py = Math.max(8 + h - H0 / 2, Math.min(H0 / 2 - h - 8, sy + Math.sin(w) * ring * 13)), last = ring * 7;
        ort.forEach(function (p, i) { var ax = Math.max(0, Math.abs(p[0] - px) - b), ay = Math.max(0, Math.abs(p[1] - py) - h), u = r[i] + 5 - Math.hypot(ax, ay); if (u > 0) last += u * Math.sqrt(B[i][3]); });
        karten.forEach(function (o) { if (Math.abs(o.x - px) < o.b + b + 12 && Math.abs(o.y - py) < 2 * h + 12) last += 5000; }); if (px + b > B0 / 2 - 62 && py - h < 112 - H0 / 2) last += 5000; if (!best || last < best.last) best = { last: last, x: px, y: py, b: b, h: h, f: fi };
      }
      karten.push(best);
    });
  }
  function schriftKarte() { return '700 17px "Zilla Slab", Georgia, serif'; }
  function platz(p) { return [B0 / 2 + (p[0] + blick.x) * blick.z, H0 / 2 + (p[1] + blick.y) * blick.z]; }
  function radius(i) { return menge[i] <= 0 ? 0 : (2.5 + Math.sqrt(menge[i] / gross) * Math.min(B0, H0) * .045) * Math.pow(blick.z, .55); }

  /* ---------- Zeichnen ---------- */
  function male() {
    if (!B0) return; x.setTransform(dichtePixel, 0, 0, dichtePixel, 0, 0); x.clearRect(0, 0, B0, H0);
    var P = ort.map(platz), a = schwebt || wahl, folge = a && a.art === "f" ? FOLGEN[a.i] : null, kern = a && a.art === "b" ? a.i : -1, dicht = ansicht === "dichte", dazu = null;
    if (folge) { dazu = {}; folge.b.forEach(function (q) { dazu[q[0]] = q[1]; }); } else if (kern >= 0) { dazu = {}; Object.keys(nachbarn[kern]).forEach(function (j) { dazu[j] = nachbarn[kern][j]; }); dazu[kern] = 1; } else if (mitFolgen) { dazu = {}; FOLGEN.forEach(function (f) { f.b.forEach(function (q) { dazu[q[0]] = 1; }); }); }
    var matt = a ? .12 : .3; function an(i) { return !dazu || dazu[i]; }
    if (dicht) maleDichte(P); else K.forEach(function (k) {
      var i = k[0], j = k[1]; if (menge[i] <= 0 || menge[j] <= 0) return; var hell = !dazu || kern >= 0 && (i === kern || j === kern); x.globalAlpha = hell ? (dazu ? .75 : .32) : a ? .04 : .12; x.strokeStyle = farbe(menge[i] > menge[j] ? i : j); x.lineWidth = (.6 + Math.sqrt(k[2]) * .7) * Math.pow(blick.z, .4); bogen(P[i], P[j]);
    });
    if (mitFolgen) karten.forEach(function (o) { var hell = !a || folge && a.i === o.f || kern >= 0; x.strokeStyle = document.documentElement.classList.contains("dunkel") || dicht ? "#f4bd2a" : "#c98a00"; FOLGEN[o.f].b.forEach(function (q) { if (menge[q[0]] <= 0) return; x.globalAlpha = hell && (kern < 0 || q[0] === kern) ? .8 : .1; x.lineWidth = 1 + Math.sqrt(q[1]) * .8; bogen(platz([o.x, o.y]), P[q[0]]); }); });
    var folgt = B.map(function (b, i) { return i; }).sort(function (i, j) { return menge[i] - menge[j]; });
    if (!dicht) folgt.forEach(function (i) { var r = radius(i); if (!r) return; x.globalAlpha = an(i) ? .88 : matt; x.fillStyle = farbe(i); x.beginPath(); x.arc(P[i][0], P[i][1], r, 0, 7); x.fill(); });
    // Namen: wichtige zuerst, wo Platz ist
    var belegt = mitFolgen ? karten.map(function (o) { var p = platz([o.x, o.y]); return [p[0] - o.b, p[1] - o.h, p[0] + o.b, p[1] + o.h]; }) : []; x.textAlign = "center"; x.textBaseline = "middle"; x.lineJoin = "round";
    folgt.reverse().sort(function (i, j) { return (j === kern) - (i === kern) || (dazu ? !!dazu[j] - !!dazu[i] : 0); }).forEach(function (i) {
      if (menge[i] <= 0 || a && !an(i)) return; var g = Math.max(hoch ? 12 : 13, Math.min(30, radius(i) * .72)), t = B[i][0]; x.font = "600 " + g + 'px "Source Sans 3", "Segoe UI", sans-serif'; var w = x.measureText(t).width / 2 + 2, k = [P[i][0] - w, P[i][1] - g * .55, P[i][0] + w, P[i][1] + g * .55];
      if (k[0] < 0 || k[2] > B0 || belegt.some(function (q) { return k[0] < q[2] && k[2] > q[0] && k[1] < q[3] && k[3] > q[1]; })) return; belegt.push(k);
      x.globalAlpha = an(i) ? 1 : .55; x.lineWidth = 3.5; x.strokeStyle = dicht ? "#0009" : flaeche + "d8"; x.strokeText(t, P[i][0], P[i][1]); x.fillStyle = dicht ? "#fff" : tinte; x.fillText(t, P[i][0], P[i][1]);
    });
    x.globalAlpha = 1; if (zeitung >= 0 && !dicht) { x.strokeStyle = tinte + "66"; x.lineWidth = 1.2; P.forEach(function (p, i) { if (menge[i] <= 0 && (!a || an(i))) { x.beginPath(); x.arc(p[0], p[1], 3, 0, 7); x.stroke(); } }); }
    if (mitFolgen) karten.forEach(function (o) {
      var p = platz([o.x, o.y]), l = p[0] - o.b, t = p[1] - o.h, dran = folge && a.i === o.f; x.globalAlpha = folge && !dran ? .45 : 1; x.fillStyle = "#f4bd2a"; x.strokeStyle = dran ? tinte : "#17211f"; x.lineWidth = dran ? 3 : 1.5; x.beginPath(); x.roundRect(l, t, o.b * 2, o.h * 2, 7); x.fill(); x.stroke();
      x.fillStyle = "#17211f"; x.beginPath(); x.moveTo(l + 10, p[1] - 7); x.lineTo(l + 22, p[1]); x.lineTo(l + 10, p[1] + 7); x.fill(); x.font = schriftKarte(); x.fillText(FOLGEN[o.f].k, p[0] + 9, p[1] + 1);
    }); x.globalAlpha = 1;
  }
  function bogen(p, q) { x.beginPath(); x.moveTo(p[0], p[1]); x.quadraticCurveTo((p[0] + q[0]) / 2 - (q[1] - p[1]) * .16, (p[1] + q[1]) / 2 + (q[0] - p[0]) * .16, q[0], q[1]); x.stroke(); }
  function maleDichte(P) {
    var s = 6, w = Math.ceil(B0 / s), h = Math.ceil(H0 / s), d = new Float32Array(w * h), r = Math.min(B0, H0) * .085 * Math.pow(blick.z, .8) / s, max = 1e-6, i;
    P.forEach(function (p, i) { if (menge[i] <= 0) return; var cx = p[0] / s, cy = p[1] / s, g = Math.sqrt(menge[i]); for (var b = Math.max(0, Math.floor(cy - 3 * r)); b < Math.min(h, cy + 3 * r); b++) for (var a = Math.max(0, Math.floor(cx - 3 * r)); a < Math.min(w, cx + 3 * r); a++) d[b * w + a] += g * Math.exp(-((a - cx) * (a - cx) + (b - cy) * (b - cy)) / (r * r)); });
    for (i = 0; i < d.length; i++) if (d[i] > max) max = d[i]; var o = document.createElement("canvas"); o.width = w; o.height = h; var c = o.getContext("2d"), b = c.createImageData(w, h);
    for (i = 0; i < d.length; i++) { var t = mische(Math.pow(d[i] / max, .8)); b.data[i * 4] = t[0]; b.data[i * 4 + 1] = t[1]; b.data[i * 4 + 2] = t[2]; b.data[i * 4 + 3] = 255; } c.putImageData(b, 0, 0); x.imageSmoothingQuality = "high"; x.drawImage(o, 0, 0, w * s, h * s);
  }
  function laufe() { cancelAnimationFrame(plan); (function schritt() { var weiter = false; menge = menge.map(function (g, i) { var d = ziel[i] - g; if (ruhig.matches || Math.abs(d) < .03) return ziel[i]; weiter = true; return g + d * .18; }); male(); if (weiter) plan = requestAnimationFrame(schritt); })(); }

  /* ---------- Karte mit Erklärung ---------- */
  function satz(titel, text) { var p = el("p"); if (titel) p.append(el("b", "", titel), " "); p.append(text); info.append(p); }
  function reihe(titel, liste) { // Begriffe zum Anklicken
    var p = el("p", "zn-reihe"); p.append(el("b", "", titel)); liste.forEach(function (i) { var b = el("button", "", B[i][0]); b.addEventListener("click", function () { waehle({ art: "b", i: i }); }); p.append(b); }); info.append(p);
  }
  function wahlkarte(f) { var b = el("button", "zn-folge"); b.append(el("b", "", FOLGEN[f].k)); if (FOLGEN[f].titel) b.append(el("span", "", FOLGEN[f].titel[0] + ": in " + FOLGEN[f].titel[1] + " of " + zahl(N.n) + " headlines")); b.addEventListener("click", function () { zeigeFolgen(true); waehle({ art: "f", i: f }); }); info.append(b); }
  function zeige() {
    var a = schwebt || wahl; info.textContent = ""; info.classList.toggle("leer", !a && zeitung < 0 && !mitFolgen); info.classList.toggle("gewaehlt", !!a);
    if (a && a.art === "b") {
      var i = a.i, b = B[i], dort = N.zeitungen.filter(function (z) { return z[2][i] > 3; }).sort(function (p, q) { return q[2][i] / q[1] - p[2][i] / p[1]; }).slice(0, 3), oft = Object.keys(nachbarn[i]).sort(function (p, q) { return nachbarn[i][q] - nachbarn[i][p]; }).slice(0, 5).map(Number);
      info.append(el("h2", "", b[0])); satz("", "In " + zahl(b[3]) + " headlines"); reihe("Often with", oft); if (dort.length) satz("Mainly", dort.map(function (z) { return z[0]; }).join(", "));
      var teil = b[6].map(function (v, m) { return v / Math.max(1, N.je[m]); }), max = Math.max.apply(null, teil), s = el("div", "zn-monate"); teil.forEach(function (v, m) { var d = el("div"), balken = el("i"); balken.style.height = Math.max(2, v / max * 44) + "px"; d.title = MONATE[m] + ": " + b[6][m]; d.append(balken, el("span", "", MONATE[m][0])); s.append(d); }); s.setAttribute("role", "img"); s.setAttribute("aria-label", "Headlines per month: " + b[6].map(function (v, m) { return MONATE[m] + " " + v; }).join(", ")); info.append(s);
      var drin = FOLGEN.filter(function (f) { return f.alle.indexOf(i) >= 0; }); if (drin.length) { var p = el("p", "zn-hoeren"), l = el("a", "knopf haupt", "Listen to passages"); l.href = "fragen.html#frage=" + encodeURIComponent(b[0]); p.append(el("b", "", "In the Weltlage podcast"), el("span", "", drin.slice(0, 4).map(function (f) { return f.k; }).join(", ")), l); info.append(p); }
    } else if (a) {
      var f = FOLGEN[a.i]; info.append(el("h2", "", f.t)); satz("", "Weltlage, week " + f.kw); if (f.titel) satz("", f.titel[0] + " appears in only " + f.titel[1] + " of " + zahl(N.n) + " headlines."); reihe("Connected to", f.b.slice(0, 6).map(function (q) { return q[0]; })); var h = el("p", "zn-hoeren"), w = el("a", "knopf haupt", "Listen to the episode"); w.href = "weltlage.html#hoeren-" + f.id + "@0"; h.append(w); info.append(h);
    } else if (mitFolgen) { info.append(el("h2", "", "Weltlage in the network")); satz("", "The episodes connect to the big topics. Their own subject rarely makes a headline."); FOLGEN.slice(0, 4).forEach(function (f, i) { wahlkarte(i); });
    } else if (zeitung >= 0) { var z = N.zeitungen[zeitung], s2 = schwerpunkte(z); info.append(el("h2", "", z[0])); satz("", zahl(z[1]) + " headlines" + (z[1] < 250 ? ", so the comparison is rough" : "")); if (s2.length) reihe("More often than the others", s2);
    } else { info.append(el("h2", "", "How to read the network")); satz("Circle:", "The larger, the more headlines."); satz("Line:", "Both appear in the same headline."); satz("Distance:", "Similar context sits close and shares a colour."); reihe("Try these", N.tipps); }
  }
  function waehle(a, still) {
    wahl = a; schwebt = null; if (a && a.art === "b" && document.activeElement !== suche) suche.value = ""; zeige(); ruecke(); male(); if (a) hole(); if (still) return;
    try { history.replaceState(null, "", a ? a.art === "f" ? "#folge=" + FOLGEN[a.i].id : "#begriff=" + encodeURIComponent(B[a.i][0]) : location.pathname + location.search); } catch (e) { /* ohne Adresse */ }
  }
  function hole() { if (!SCHIRM.matches && innerWidth < 832) $("zn-raum").scrollIntoView({ block: "start", behavior: ruhig.matches ? "auto" : "smooth" }); } // schmal: das Netz füllt den Bildschirm
  function ruecke() { // schmal liegt die Karte unten im Bild, der Begriff rückt darüber
    if (!wahl) { if (blick.z === 1) blick.x = blick.y = 0; return; } if (B0 > 700) return; var o = wahl.art === "f" ? karten.filter(function (k) { return k.f === wahl.i; })[0] : null, p = wahl.art === "f" ? o && [o.x, o.y] : ort[wahl.i]; if (!p) return; blick.y = -H0 * .28 / blick.z - p[1]; blick.x = blick.z > 1 ? -p[0] : 0;
  }

  /* ---------- Bedienung ---------- */
  function druecke(gruppe, b) { [].forEach.call(gruppe.children, function (k) { k.setAttribute("aria-pressed", k === b); }); }
  [["netz", "Topics"], ["zeit", "Over time"], ["dichte", "Density"]].forEach(function (a, i) { var b = el("button", "", a[1]); b.setAttribute("aria-pressed", !i); b.addEventListener("click", function () { ansicht = a[0]; legende.hidden = ansicht !== "zeit"; druecke($("zn-ansicht"), b); male(); }); $("zn-ansicht").append(b); });
  function nimmZeitung(i, still) { zeitung = i; var z = N.zeitungen[i], m = z ? Math.max.apply(null, z[2]) : 1; ziel = B.map(function (b, k) { return z ? z[2][k] * gross / m : b[3]; }); druecke($("zn-zeitungen"), $("zn-zeitungen").children[i + 1]); auswahl.value = i; if (wahl) waehle(null); zeige(); laufe(); if (still !== true) hole(); }
  [["All"]].concat(N.zeitungen).forEach(function (z, i) { var b = el("button", "", z[0]), o = el("option", "", z[0]); o.value = i - 1; auswahl.append(o); b.setAttribute("aria-pressed", !i); b.addEventListener("click", function () { nimmZeitung(i - 1); }); $("zn-zeitungen").append(b); });
  auswahl.addEventListener("change", function () { nimmZeitung(+auswahl.value); });
  function zeigeFolgen(an) { mitFolgen = an; $("zn-folgen").setAttribute("aria-pressed", an); if (!an && wahl && wahl.art === "f") waehle(null); zeige(); male(); }
  $("zn-folgen").addEventListener("click", function () { if (!mitFolgen) waehle(null); zeigeFolgen(!mitFolgen); if (mitFolgen) hole(); });
  B.forEach(function (b) { var o = el("option"); o.value = b[0]; $("zn-liste").append(o); });
  suche.addEventListener("input", function () { var q = suche.value.trim().toLowerCase(), i = q ? B.findIndex(function (b) { return b[0].toLowerCase() === q; }) : -1; if (i >= 0 || wahl) waehle(i < 0 ? null : { art: "b", i: i }); });
  legende.children[0].textContent = "Mostly " + MONATE[Math.floor(frueh)]; legende.children[2].textContent = MONATE[Math.min(11, Math.floor(spaet))];
  function zoome(f, cx, cy) { var n = Math.max(1, Math.min(8, blick.z * f)), mx = cx - B0 / 2, my = cy - H0 / 2; blick.x += mx / n - mx / blick.z; blick.y += my / n - my / blick.z; blick.z = n; if (n === 1) blick.x = blick.y = 0; bild.classList.toggle("nah", n > 1); male(); }
  [["+", "Larger", 1.5], ["−", "Smaller", 1 / 1.5]].forEach(function (a) { var b = el("button", "", a[0]); b.setAttribute("aria-label", a[1]); b.title = a[1]; b.addEventListener("click", function () { zoome(a[2], B0 / 2, H0 / 2); }); $("zn-zoom").append(b); });

  function treffer(e) {
    var r = bild.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top, best = null, nah = 1e9;
    if (mitFolgen) karten.forEach(function (o) { var p = platz([o.x, o.y]); if (Math.abs(p[0] - mx) < o.b + 3 && Math.abs(p[1] - my) < o.h + 5) best = { art: "f", i: o.f }; }); if (best) return best;
    B.forEach(function (b, i) { if (menge[i] <= 0) return; var p = platz(ort[i]), d = Math.hypot(p[0] - mx, p[1] - my); if (d < Math.max(radius(i), e.pointerType === "touch" ? 22 : 8) && d < nah) { nah = d; best = { art: "b", i: i }; } }); return best;
  }
  var finger = {}, weg = 0, abstand = 0;
  bild.addEventListener("pointerdown", function (e) { bild.setPointerCapture(e.pointerId); finger[e.pointerId] = [e.clientX, e.clientY]; weg = abstand = 0; });
  bild.addEventListener("pointermove", function (e) {
    var p = finger[e.pointerId], ids = Object.keys(finger), r = bild.getBoundingClientRect(); if (!p) { if (e.pointerType === "touch") return; var t = treffer(e); bild.style.cursor = t ? "pointer" : ""; if (!gleich(t, schwebt)) { schwebt = t; zeige(); male(); } return; }
    weg += Math.hypot(e.clientX - p[0], e.clientY - p[1]); if (ids.length === 1 && (blick.z > 1 || e.pointerType !== "touch")) { blick.x += (e.clientX - p[0]) / blick.z; blick.y += (e.clientY - p[1]) / blick.z; } finger[e.pointerId] = [e.clientX, e.clientY];
    if (ids.length === 2) { var a = finger[ids[0]], b = finger[ids[1]], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (abstand) zoome(d / abstand, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top); abstand = d; } male();
  });
  function los(e) { delete finger[e.pointerId]; abstand = 0; if (e.type === "pointerup" && weg < 8) { var t = treffer(e); waehle(gleich(t, wahl) ? null : t); } else if (blick.z === 1 && !wahl) { blick.x = blick.y = 0; male(); } }
  bild.addEventListener("pointerup", los); bild.addEventListener("pointercancel", los); bild.addEventListener("pointerleave", function () { if (schwebt) { schwebt = null; zeige(); male(); } });
  ["touchstart", "touchmove"].forEach(function (n) { bild.addEventListener(n, function (e) { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, { passive: false }); }); // zwei Finger zoomen das Netz, einer scrollt die Seite
  bild.addEventListener("wheel", function (e) { if (!SCHIRM.matches && !e.ctrlKey) return; e.preventDefault(); zoome(Math.exp(-e.deltaY * .0015), e.offsetX, e.offsetY); }, { passive: false });
  addEventListener("keydown", function (e) { if (e.key === "Escape" && wahl && !document.querySelector("dialog[open]")) waehle(null); });

  function farben() { var s = getComputedStyle(info); tinte = s.getPropertyValue("--tinte").trim(); flaeche = s.getPropertyValue("--flaeche").trim(); male(); }
  function groesse() { B0 = bild.clientWidth; H0 = bild.clientHeight; if (!B0) return; dichtePixel = Math.min(2, devicePixelRatio || 1); bild.width = B0 * dichtePixel; bild.height = H0 * dichtePixel; hoch = H0 > B0; ordne(); ruecke(); male(); }
  function ausAdresse() {
    var f = location.hash.match(/^#folge=([\w-]+)$/), b = location.hash.match(/^#begriff=(.+)$/), i = -1;
    if (f) { i = FOLGEN.findIndex(function (y) { return y.id === f[1]; }); zeigeFolgen(true); if (i >= 0) waehle({ art: "f", i: i }, true); }
    if (b) { try { b = decodeURIComponent(b[1]).toLowerCase(); } catch (e) { return; } i = B.findIndex(function (y) { return y[0].toLowerCase() === b; }); if (i >= 0) waehle({ art: "b", i: i }, true); }
  }
  farben(); zeige(); new ResizeObserver(groesse).observe(bild); groesse(); ausAdresse(); addEventListener("hashchange", ausAdresse); addEventListener("themawechsel", farben); if (document.fonts) document.fonts.ready.then(groesse);
  window.ZEITUNGSNETZ = { karten: function () { return karten.map(function (o) { return platz([o.x, o.y]); }); }, begriff: function (n) { return platz(ort[B.findIndex(function (b) { return b[0] === n; })]); }, zoom: function () { return blick.z; } };
})();
