// Obstsalat: Obst fliegt hoch und wird mit Webcam, Maus oder Finger zerteilt.
// Mit der Webcam zählt Bewegung: Zwei Bilder werden verglichen, nichts wird gespeichert oder übertragen.
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var buehne = $("spielfeld"), bild = $("spielbild"), stift = bild.getContext("2d"), film = $("kamera");
  var tafel = $("tafel"), meldung = $("spielmeldung"), ruhig = matchMedia("(prefers-reduced-motion: reduce)");
  var SCHWERKRAFT = 1.55, HERZEN = 3, KOMBO_ZEIT = .6, RAND = .015;
  var B = 0, H = 0, M = 0; // Breite, Höhe und Maßstab für Größen in Pixeln

  /* ---------- Obst zeichnen ---------- */
  // Jede Frucht wird einmal Punkt für Punkt berechnet: Kugel mit Schale und Poren, innen Fruchtfleisch. Im Spiel wird nur noch kopiert.
  // Das Licht liegt als eigenes Bild darüber und bleibt stehen, während sich die Frucht dreht.
  var SORTEN = {
    apfel: { fleisch: "#fff3d6", stiel: true }, orange: { fleisch: "#ff9d2e" }, zitrone: { fleisch: "#ffe35a", breit: 1.18 },
    kiwi: { fleisch: "#9cc24a", matt: true }, melone: { fleisch: "#e4573f", gross: 1.2 }, pflaume: { fleisch: "#f0b95a", stiel: true }
  };
  var NAMEN = Object.keys(SORTEN), PI2 = 2 * Math.PI;
  function wuerfel(x, y) { var n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; }
  function rausch(x, y) { var i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v); return (wuerfel(i, j) * (1 - u) + wuerfel(i + 1, j) * u) * (1 - v) + (wuerfel(i, j + 1) * (1 - u) + wuerfel(i + 1, j + 1) * u) * v; }
  function glatt(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
  function mische(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  // Schale: x, y im Einheitskreis, z nach vorn. l ist die Lage um die Achse, damit Streifen der Rundung folgen
  var SCHALE = {
    apfel: function (x, y, z) { var l = Math.atan2(x, z + .25), n = rausch(l * 9 + 5, y * 2.2), c = mische([178, 26, 24], [232, 168, 62], glatt(.5, .95, n) * .55 * glatt(.9, -.7, y)); c = mische(c, [206, 190, 84], glatt(-.62, -1, y) * .7); return mische(c, [250, 226, 170], rausch(x * 34, y * 34) > .86 ? .4 : 0); },
    orange: function (x, y, z) { return mische([240, 124, 14], [214, 88, 6], rausch(x / (z + .5) * 20, y / (z + .5) * 20) * .75); },
    zitrone: function (x, y, z) { return mische(mische([250, 212, 34], [222, 172, 16], rausch(x / (z + .5) * 17 + 9, y / (z + .5) * 17) * .7), [176, 178, 50], glatt(.78, 1, Math.abs(x)) * .5); },
    kiwi: function (x, y, z) { return mische([128, 92, 48], [82, 56, 26], rausch(x * 46, y * 13) * .6 + rausch(x * 9, y * 9 + 4) * .4); },
    melone: function (x, y, z) { var l = Math.atan2(x, z + .12), n = rausch(l * 5 + 3, y * 7) * .9 + rausch(l * 14, y * 17) * .35; return mische([22, 74, 38], [126, 172, 84], glatt(.1, .75, Math.sin(l * 8 + n * 2.4) * .5 + .5) * .85); },
    pflaume: function (x, y, z) { var c = mische([70, 26, 84], [122, 48, 100], rausch(x * 3 + 2, y * 3)); c = mische(c, [150, 140, 190], glatt(.45, .9, rausch(x * 4 + 7, y * 4)) * .38); return mische(c, [36, 10, 46], glatt(.09, 0, Math.abs(x - .32 * Math.sqrt(Math.max(0, 1 - y * y)))) * .6); }
  };
  function kerne(x, y, w, r, n, ort, a, b, farbe, c) { var s = (Math.round(w / PI2 * n)) * PI2 / n, d = w - s, u = (r * Math.cos(d) - ort) / a, v = r * Math.sin(d) / b, q = Math.hypot(u, v); return q > 1.15 ? c : mische(mische(farbe, [255, 255, 255], u < -.05 && v < 0 && q < .55 ? .35 : 0), c, glatt(.85, 1.15, q)); }
  function schnitze(w, r, n, hell, dunkel, haut) { // Zitrusfrucht: Kammern mit Saftschläuchen, dazwischen helle Häute
    var f = (w / PI2 * n % 1 + 1) % 1, rand = Math.min(f, 1 - f) * r * PI2 / n, c = mische(dunkel, hell, rausch(w * 26, r * 7) * .75 + rausch(w * 60, r * 22) * .3);
    c = mische(haut, c, glatt(.012, .05, rand)); c = mische(haut, c, glatt(.05, .13, r)); return mische(c, haut, glatt(.76, .81, r));
  }
  var FLEISCH = {
    apfel: function (x, y, w, r) { var c = mische([255, 246, 218], [246, 228, 180], rausch(x * 22, y * 22) * .5 + r * .4), h = r - .4 - .05 * Math.cos(w * 5); c = mische([226, 208, 150], c, glatt(0, .03, Math.abs(h))); c = kerne(x, y, w, r, 5, .21, .11, .055, [82, 44, 20], c); return mische(c, [184, 30, 26], glatt(.93, .96, r)); },
    orange: function (x, y, w, r) { var c = schnitze(w, r, 10, [255, 178, 66], [240, 112, 12], [255, 232, 184]); return mische(c, [236, 122, 18], glatt(.9, .94, r)); },
    zitrone: function (x, y, w, r) { var c = schnitze(w, r, 9, [255, 240, 130], [240, 206, 44], [255, 251, 222]); return mische(c, [246, 206, 36], glatt(.91, .95, r)); },
    kiwi: function (x, y, w, r) { var c = mische([110, 160, 38], [186, 212, 96], rausch(w * 18, r * 3) * .8 * glatt(.95, .3, r)); c = mische([244, 244, 210], c, glatt(.16, .34, r + rausch(w * 9, 1) * .06)); c = kerne(x, y, w, r, 22, .43 + .05 * (Math.round(w / PI2 * 22) % 2), .05, .024, [24, 18, 14], c); return mische(c, [104, 74, 36], glatt(.94, .97, r)); },
    melone: function (x, y, w, r) { var c = mische([226, 52, 44], [250, 112, 92], rausch(x * 26, y * 26) * .6 + rausch(x * 7, y * 7) * .4); c = kerne(x, y, w, r, 9, .5 + .1 * (Math.round(w / PI2 * 9) % 2), .075, .038, [30, 20, 16], c); c = mische(c, [240, 246, 214], glatt(.8, .88, r)); c = mische(c, [150, 192, 110], glatt(.9, .94, r)); return mische(c, [26, 80, 42], glatt(.95, .97, r)); },
    pflaume: function (x, y, w, r) { var c = mische([232, 158, 44], [252, 206, 112], rausch(w * 15, r * 3) * .8), q = Math.hypot(x / .25, y / .4); c = mische(c, [196, 84, 40], glatt(1.5, 1, q) * .7); c = mische(mische([146, 92, 48], [98, 56, 28], rausch(x * 24, y * 13)), c, glatt(.96, 1.04, q)); return mische(c, [84, 30, 92], glatt(.92, .96, r)); }
  };
  function punkte(g, breit, f) { // f(x, y, r) liefert Farbe und Deckung, der Rand ist geglättet
    var n = Math.ceil(g * 3), l = document.createElement("canvas"), c = l.getContext("2d"), d = c.createImageData(n, n), i = 0; l.width = l.height = n; d = c.createImageData(n, n);
    for (var j = 0; j < n; j++) for (var k = 0; k < n; k++, i += 4) {
      var x = (k + .5 - n / 2) / g / breit, y = (j + .5 - n / 2) / g, r = Math.hypot(x, y); if (r > 1 + 1 / g) continue;
      var q = f(r > .999 ? x / r * .999 : x, r > .999 ? y / r * .999 : y, Math.min(r, .999)); d.data[i] = q[0]; d.data[i + 1] = q[1]; d.data[i + 2] = q[2]; d.data[i + 3] = (q.length > 3 ? q[3] : 255) * Math.min(1, Math.max(0, (1 - r) * g + .5));
    }
    c.putImageData(d, 0, 0); return l;
  }
  function beleuchte(matt, x, y, r) { // dunkel zum Rand und nach unten rechts, dazu Glanz oben links und Widerschein am Rand
    var z = Math.sqrt(1 - r * r), h = -.46 * x - .6 * y + .655 * z, dunkel = (1 - glatt(-.45, .85, h)) * .74, s = Math.max(0, -.27 * x - .35 * y + .9 * z), glanz = matt ? Math.pow(s, 12) * .16 : Math.pow(s, 90) * .85 + Math.pow(s, 14) * .2, saum = Math.pow(1 - z, 3) * glatt(-.1, .8, .6 * x + .75 * y) * .3;
    var w = glanz + saum, a = w + dunkel * (1 - w); return [255 * w / (a || 1), 250 * w / (a || 1), 236 * w / (a || 1), 255 * a];
  }
  function blatt(c) {
    c.lineCap = "round"; c.strokeStyle = "#4a3018"; c.lineWidth = .11; c.beginPath(); c.moveTo(0, -.86); c.quadraticCurveTo(.03, -1.1, .15, -1.26); c.stroke(); c.strokeStyle = "#8a6236"; c.lineWidth = .04; c.beginPath(); c.moveTo(-.02, -.9); c.quadraticCurveTo(.01, -1.1, .13, -1.25); c.stroke();
    var f = c.createLinearGradient(.15, -1.3, .6, -1); f.addColorStop(0, "#8dbb5a"); f.addColorStop(1, "#2f6a34"); c.fillStyle = f; c.beginPath(); c.moveTo(.1, -1.08); c.quadraticCurveTo(.3, -1.4, .72, -1.22); c.quadraticCurveTo(.46, -.94, .1, -1.08); c.fill(); c.strokeStyle = "#d3e6a4aa"; c.lineWidth = .025; c.beginPath(); c.moveTo(.12, -1.09); c.quadraticCurveTo(.4, -1.2, .7, -1.22); c.stroke();
  }
  var bilder = {};
  function male(name, offen) {
    var k = name + (offen ? "-offen" : ""), s = SORTEN[name] || {}; if (bilder[k]) return bilder[k];
    var g = Math.max(12, Math.min(170, .075 * M * (s.gross || 1) * (B ? bild.width / B : 1))), l, c;
    if (name === "licht" || name === "licht-matt") return (bilder[k] = punkte(g * 1.2, 1, beleuchte.bind(null, name === "licht-matt")));
    if (name === "schatten") { l = document.createElement("canvas"); l.width = l.height = 96; c = l.getContext("2d"); var v = c.createRadialGradient(48, 48, 8, 48, 48, 46); v.addColorStop(0, "#0009"); v.addColorStop(.55, "#0005"); v.addColorStop(1, "#0000"); c.fillStyle = v; c.fillRect(0, 0, 96, 96); return (bilder[k] = l); }
    if (name === "bombe") l = punkte(g, 1, function (x, y, r) { return mische([48, 54, 58], [26, 30, 33], rausch(x * 40, y * 40)); });
    else l = punkte(g, s.breit || 1, offen ? function (x, y, r) { var q = FLEISCH[name](x, y, Math.atan2(y, x), r), h = 1.05 - .16 * (x + y) * .7 - glatt(.9, 1, r) * .18; return [q[0] * h, q[1] * h, q[2] * h]; } : function (x, y, r) { return SCHALE[name](x, y, Math.sqrt(1 - r * r)); });
    c = l.getContext("2d"); c.translate(l.width / 2, l.height / 2); c.scale(g, g);
    if (name === "bombe") bombe(c); else if (!offen && s.breit) { // die Zitrone ist länglich, ihr Licht dreht mit
      c.drawImage(male("licht"), -1.5 * s.breit, -1.5, 3 * s.breit, 3); c.globalCompositeOperation = "destination-over"; c.fillStyle = "#c39a1c"; [-1, 1].forEach(function (q) { c.beginPath(); c.ellipse(q * 1.1, 0, .2, .27, 0, 0, 7); c.fill(); }); c.globalCompositeOperation = "source-over";
    } else if (!offen && s.stiel) blatt(c);
    return (bilder[k] = l);
  }
  function bombe(c) {
    c.lineCap = "round"; c.strokeStyle = "#f4bd2a"; c.lineWidth = .1; c.beginPath(); c.arc(0, 0, .93, 0, 7); c.stroke();
    c.lineWidth = .19; c.beginPath(); c.moveTo(-.34, -.3); c.lineTo(.34, .38); c.moveTo(.34, -.3); c.lineTo(-.34, .38); c.stroke();
    c.fillStyle = "#5b6468"; c.fillRect(-.2, -1.12, .4, .2); c.strokeStyle = "#cdb98a"; c.lineWidth = .09; c.beginPath(); c.moveTo(0, -1.1); c.quadraticCurveTo(.12, -1.36, .5, -1.26); c.stroke();
    var f = c.createRadialGradient(.55, -1.24, .02, .55, -1.24, .25); f.addColorStop(0, "#fffbe0"); f.addColorStop(.35, "#ffc23a"); f.addColorStop(1, "#ee5a2a00"); c.fillStyle = f; c.beginPath(); c.arc(.55, -1.24, .25, 0, 7); c.fill();
  }

  /* ---------- Spielregeln ---------- */
  var spiel = null, beste = 0, BESTEN = "obstsalat-highscores", liste = [], art = "zeiger", laeuft = false, zuletzt = 0;
  function neu() { return { obst: [], teile: [], tropfen: [], punkte: 0, herzen: HERZEN, kombo: 0, letzter: -9, zeit: 0, warte: .6, zerteilt: 0 }; }
  function zufall(a, b) { return a + Math.random() * (b - a); }
  function wirf(s) {
    s.warte = Math.max(.55, 1.3 - Math.min(s.zeit, 60) * .0125); // nach einer Minute gut doppelt so schnell
    var w = Math.random(), n = w < .12 ? 3 : w < .28 ? 2 : 1;
    while (n--) {
      var name = s.zeit > 4 && Math.random() < .12 ? "bombe" : NAMEN[Math.floor(Math.random() * NAMEN.length)], x = zufall(.15, .85);
      s.obst.push({ name: name, x: x, y: 1.1, vx: zufall(0, .25) * (x < .5 ? 1 : -1), vy: zufall(-1.7, -1.4), r: zufall(.062, .075) * ((SORTEN[name] || {}).gross || 1), dreh: zufall(0, 6), tempo: zufall(-2, 2) });
    }
  }
  function triff(s, o, winkel) {
    o.weg = true;
    if (o.name === "bombe") { s.kombo = 0; spritze(s, o, "#f4bd2a", 22); herzWeg(s, "Bombe!"); return; }
    s.kombo = s.zeit - s.letzter <= KOMBO_ZEIT ? s.kombo + 1 : 1; s.letzter = s.zeit; s.zerteilt++;
    s.punkte += Math.floor(10 * Math.min(3, 1 + (s.kombo - 1) * .25));
    [-1, 1].forEach(function (seite) { s.teile.push({ name: o.name, x: o.x, y: o.y, r: o.r, vx: o.vx - Math.sin(winkel) * .22 * seite, vy: Math.min(o.vy, 0) * .4 - .15 + Math.cos(winkel) * .16 * seite, winkel: winkel, seite: seite, dreh: 0, tempo: seite * zufall(1, 2.4) }); });
    spritze(s, o, SORTEN[o.name].fleisch, 10); anzeige();
  }
  function spritze(s, o, farbe, n) {
    if (ruhig.matches) return;
    while (n--) { var w = zufall(0, 6.3), v = zufall(.15, .6); s.tropfen.push({ x: o.x, y: o.y, vx: Math.cos(w) * v * H / B, vy: Math.sin(w) * v - .2, alter: 0, r: zufall(.006, .016), farbe: farbe }); }
  }
  function herzWeg(s, text) {
    s.herzen--; anzeige(); sage(text);
    if (s.herzen <= 0) ende();
  }
  function schritt(s, dt) {
    s.zeit += dt; s.warte -= dt; if (s.warte <= 0) wirf(s);
    [s.obst, s.teile, s.tropfen].forEach(function (l) { l.forEach(function (o) { o.vy += SCHWERKRAFT * dt; o.x += o.vx * dt; o.y += o.vy * dt; if (o.tempo) o.dreh += o.tempo * dt; if (o.alter !== undefined) o.alter += dt; }); });
    if (s.kombo > 1 && s.zeit - s.letzter > KOMBO_ZEIT) { s.kombo = 0; anzeige(); }
    schnitte(s);
    s.obst.forEach(function (o) { if (!o.weg && o.vy > 0 && o.y > 1.12) { o.weg = true; if (o.name !== "bombe" && s.herzen > 0) herzWeg(s, "Verpasst"); } });
    s.obst = s.obst.filter(function (o) { return !o.weg; });
    s.teile = s.teile.filter(function (o) { return o.y < 1.3; });
    s.tropfen = s.tropfen.filter(function (o) { return o.alter < .55; });
  }

  /* ---------- Maus und Finger ---------- */
  var spuren = {}, wege = []; // je Zeiger die letzten Punkte, dazu die Wege seit dem letzten Bild
  function punkt(e) { var r = bild.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() }; }
  bild.addEventListener("pointerdown", function (e) { if (laeuft && art === "zeiger") { spuren[e.pointerId] = [punkt(e)]; try { bild.setPointerCapture(e.pointerId); } catch (x) { /* Zeiger schon weg */ } } });
  bild.addEventListener("pointermove", function (e) {
    if (!laeuft || art !== "zeiger") return;
    var liste = spuren[e.pointerId] || (spuren[e.pointerId] = []), p = punkt(e), v = liste[liste.length - 1];
    if (v && p.t - v.t < 120) wege.push([v, p]);
    liste.push(p); if (liste.length > 14) liste.shift();
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach(function (n) { bild.addEventListener(n, function (e) { if (n !== "pointerleave" || !bild.hasPointerCapture(e.pointerId)) delete spuren[e.pointerId]; }); });
  function abstand(a, b, x, y) {
    var dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / l)) : 0;
    return Math.hypot(x - a.x - t * dx, y - a.y - t * dy);
  }

  /* ---------- Webcam: Bewegung zwischen zwei Bildern ---------- */
  var strom = null, klein = document.createElement("canvas"), blick = klein.getContext("2d", { willReadFrequently: true });
  var FELD = 72, zeilen = 40, vorher = null, regung = null, filmZeit = -1;
  function ausschnitt() { // gleicher Bildausschnitt wie object-fit: cover
    var v = film.videoWidth, w = film.videoHeight, k = Math.max(B / v, H / w), b = B / k, h = H / k;
    return [(v - b) / 2, (w - h) / 2, b, h];
  }
  function beobachte() {
    if (film.readyState < 2 || film.currentTime === filmZeit) return false;
    filmZeit = film.currentTime;
    var a = ausschnitt(), n = FELD * zeilen, neuesBild = new Uint8Array(n), viele = 0;
    blick.setTransform(-1, 0, 0, 1, FELD, 0); blick.drawImage(film, a[0], a[1], a[2], a[3], 0, 0, FELD, zeilen);
    var d = blick.getImageData(0, 0, FELD, zeilen).data, r = new Uint8Array(n);
    for (var i = 0; i < n; i++) {
      neuesBild[i] = (d[i * 4] * 77 + d[i * 4 + 1] * 150 + d[i * 4 + 2] * 29) >> 8;
      if (vorher && Math.abs(neuesBild[i] - vorher[i]) > 26) { r[i] = 1; viele++; }
    }
    vorher = neuesBild;
    regung = viele > n * .6 ? null : r; // Licht an oder aus, Kamera gewackelt: nicht werten
    return true;
  }
  function anteil(x, y, radius) { // wie viel sich im Umkreis bewegt, x und y in Pixeln
    var kx = FELD / B, ky = zeilen / H, alle = 0, bewegt = 0;
    for (var j = Math.max(0, Math.floor((y - radius) * ky)); j <= Math.min(zeilen - 1, (y + radius) * ky); j++)
      for (var i = Math.max(0, Math.floor((x - radius) * kx)); i <= Math.min(FELD - 1, (x + radius) * kx); i++)
        if (Math.hypot((i + .5) / kx - x, (j + .5) / ky - y) <= radius) { alle++; bewegt += regung[j * FELD + i]; }
    return alle ? bewegt / alle : 0;
  }
  function schnitte(s) {
    if (art === "kamera") {
      if (!beobachte() || !regung) return;
      s.obst.forEach(function (o) {
        // Bomben brauchen deutlich mehr Bewegung, damit ein Ärmel nicht reicht
        if (!o.weg && o.y < .97 && s.herzen > 0 && anteil(o.x * B, o.y * H, o.r * M) > (o.name === "bombe" ? .7 : .4)) triff(s, o, zufall(-.9, .9));
      });
      return;
    }
    s.obst.forEach(function (o) {
      for (var i = 0; i < wege.length && !o.weg && s.herzen > 0; i++)
        if (abstand(wege[i][0], wege[i][1], o.x * B, o.y * H) <= (o.r + RAND) * M) triff(s, o, Math.atan2(wege[i][1].y - wege[i][0].y, wege[i][1].x - wege[i][0].x));
    });
    wege = [];
  }

  /* ---------- Zeichnen ---------- */
  function setze(o, l, r) { stift.drawImage(l, -r * 1.5, -r * 1.5, r * 3, r * 3); }
  function zeichne(s) {
    var d = bild.width / B; stift.setTransform(d, 0, 0, d, 0, 0); stift.clearRect(0, 0, B, H);
    if (art === "kamera" && regung && laeuft) {
      stift.fillStyle = "#f7d46f66"; var a = B / FELD, b = H / zeilen;
      for (var i = 0; i < regung.length; i++) if (regung[i]) { stift.beginPath(); stift.arc((i % FELD + .5) * a, (Math.floor(i / FELD) + .5) * b, a * .34, 0, 7); stift.fill(); }
    }
    s.teile.forEach(function (o) {
      var r = o.r * M; stift.save(); stift.translate(o.x * B, o.y * H); stift.rotate(o.winkel + o.dreh);
      stift.beginPath(); stift.rect(-r * 1.5, o.seite < 0 ? -r * 1.5 : 0, r * 3, r * 1.5); stift.clip(); setze(o, male(o.name, true), r); stift.restore();
    });
    s.obst.forEach(function (o) { 
      var r = o.r * M, q = SORTEN[o.name] || {}; stift.save(); stift.translate(o.x * B, o.y * H);
      if (art !== "kamera") stift.drawImage(male("schatten"), -r * 1.15, -r * .8, r * 2.7, r * 2.7);
      stift.save(); stift.rotate(o.name === "bombe" ? o.dreh * .2 : o.dreh); setze(o, male(o.name), r); stift.restore();
      if (!q.breit) setze(o, male(q.matt ? "licht-matt" : "licht"), r); stift.restore();
    });
    s.tropfen.forEach(function (o) { stift.globalAlpha = 1 - o.alter / .55; stift.fillStyle = o.farbe; stift.beginPath(); stift.arc(o.x * B, o.y * H, o.r * M, 0, 7); stift.fill(); }); stift.globalAlpha = 1;
    var jetzt = performance.now(); stift.lineCap = "round"; stift.strokeStyle = "#fffaf0";
    Object.keys(spuren).forEach(function (k) {
      var l = spuren[k] = spuren[k].filter(function (p) { return jetzt - p.t < 160; });
      for (var i = 1; i < l.length; i++) { stift.globalAlpha = i / l.length; stift.lineWidth = 7 * i / l.length; stift.beginPath(); stift.moveTo(l[i - 1].x, l[i - 1].y); stift.lineTo(l[i].x, l[i].y); stift.stroke(); }
    }); stift.globalAlpha = 1;
  }
  function anzeige() {
    $("punkte").textContent = spiel.punkte; var vorn = beste > 0 && spiel.punkte > beste; $("rekord").textContent = beste ? "Highscore " + Math.max(beste, spiel.punkte) : ""; if (vorn && !$("rekord").classList.contains("geknackt")) sage("Neuer Highscore!"); $("rekord").classList.toggle("geknackt", vorn); $("kombo").textContent = spiel.kombo > 1 ? spiel.kombo + " in Folge" : "";
    var h = Math.max(0, spiel.herzen); $("herzen").setAttribute("aria-label", h + " von " + HERZEN + " Leben");
    [].forEach.call($("herzen").children, function (e, i) { e.classList.toggle("weg", i >= h); });
  }
  var sageUhr; function sage(text) { var z = $("zuruf"); z.textContent = text; z.classList.add("an"); clearTimeout(sageUhr); sageUhr = setTimeout(function () { z.classList.remove("an"); }, 700); }

  /* ---------- Ablauf ---------- */
  function masse() {
    var r = buehne.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
    B = r.width; H = r.height; M = Math.min(H, B * 1.25); zeilen = Math.max(24, Math.min(96, Math.round(FELD * H / B)));
    klein.width = FELD; klein.height = zeilen; vorher = regung = null; bilder = {};
    bild.width = Math.round(B * d); bild.height = Math.round(H * d); if (spiel) zeichne(spiel);
  }
  function takt(t) {
    if (!laeuft) return;
    var dt = Math.min((t - zuletzt) / 1000, .05); zuletzt = t;
    if (dt > 0) schritt(spiel, dt);
    zeichne(spiel); if (laeuft) requestAnimationFrame(takt);
  }
  // Die fünf besten Runden, nur auf diesem Gerät. Ist der Speicher gesperrt, gelten sie bis zum Verlassen der Seite.
  try { liste = (JSON.parse(localStorage.getItem(BESTEN)) || []).filter(function (x) { return x && x.p > 0 && isFinite(x.p) && !isNaN(new Date(x.t)); }).slice(0, 5); } catch (e) { liste = []; }
  function sichere() { try { if (liste.length) localStorage.setItem(BESTEN, JSON.stringify(liste)); else localStorage.removeItem(BESTEN); } catch (e) { /* Speicher gesperrt */ } }
  function zeigeBeste(neu) {
    beste = liste.length ? liste[0].p : 0; $("besten").hidden = !liste.length; var ol = $("besten").querySelector("ol"); ol.textContent = "";
    liste.forEach(function (x, i) {
      var li = document.createElement("li"); if (x === neu) { li.className = "neu"; li.setAttribute("aria-current", "true"); }
      [["i", i + 1 + "."], ["b", x.p], ["span", x.a === "kamera" ? "Webcam" : ""], ["span", new Date(x.t).toLocaleDateString(document.documentElement.lang, { day: "2-digit", month: "2-digit", year: "2-digit" })]].forEach(function (z) { var el = document.createElement(z[0]); el.textContent = z[1]; li.append(el); }); ol.append(li);
    });
  }
  $("besten-leeren").addEventListener("click", function () { liste = []; sichere(); zeigeBeste(); $("mit-zeiger").focus({ preventScroll: true }); });
  zeigeBeste();
  function start(mit) {
    art = mit; spiel = neu(); spuren = {}; wege = []; vorher = regung = null; meldung.textContent = "";
    tafel.hidden = true; buehne.dataset.zustand = "spielt"; $("stand").hidden = false; anzeige(); knoepfe(); laeuft = true; zuletzt = performance.now(); requestAnimationFrame(takt);
    // Am Handy das ganze Spielfeld ins Bild holen
    if (!document.documentElement.classList.contains("schirm")) buehne.scrollIntoView({ block: "start", behavior: ruhig.matches ? "auto" : "smooth" });
  }
  function ende() {
    laeuft = false; var rekord = spiel.punkte > beste, runde = { p: spiel.punkte, t: Date.now(), a: art };
    if (runde.p) { liste.push(runde); liste.sort(function (a, b) { return b.p - a.p || a.t - b.t; }); liste = liste.slice(0, 5); sichere(); } zeigeBeste(runde);
    buehne.dataset.zustand = "ende"; tafel.hidden = false;
    $("tafel-titel").textContent = spiel.punkte + (spiel.punkte === 1 ? " Punkt" : " Punkte");
    $("tafel-text").textContent = spiel.zerteilt + " Stück Obst zerteilt. " + (rekord ? "Neuer Highscore!" : "");
    knoepfe(); (art === "kamera" ? $("mit-kamera") : $("mit-zeiger")).focus({ preventScroll: true });
  }
  function knoepfe() {
    var fertig = buehne.dataset.zustand === "ende";
    $("mit-kamera").textContent = fertig && strom ? "Nochmal mit Webcam" : "Mit Webcam spielen";
    $("mit-zeiger").textContent = fertig && art === "zeiger" ? "Nochmal mit Maus oder Finger" : "Mit Maus oder Finger";
    $("kamera-aus").hidden = !strom;
  }
  function kameraAus() {
    if (strom) strom.getTracks().forEach(function (t) { t.stop(); });
    strom = null; film.srcObject = null; buehne.classList.remove("mit-bild"); regung = null; knoepfe();
  }
  function brichAb(text) { laeuft = false; kameraAus(); buehne.dataset.zustand = "bereit"; $("stand").hidden = true; tafel.hidden = false; $("tafel-titel").textContent = "Bereit?"; $("tafel-text").textContent = $("tafel-text").dataset.anfang; meldung.textContent = text; knoepfe(); }
  var GRUENDE = { NotAllowedError: "Die Kamera ist nicht freigegeben. Du kannst sie im Browser erlauben oder mit Maus und Finger spielen.", NotFoundError: "Keine Kamera gefunden. Spiel einfach mit Maus oder Finger.", NotReadableError: "Die Kamera wird gerade von einem anderen Programm benutzt." };
  var anfrage = false;
  function mitKamera() {
    if (strom) return start("kamera");
    if (anfrage) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { meldung.textContent = "Dieser Browser gibt keine Kamera frei. Spiel einfach mit Maus oder Finger."; return; }
    anfrage = true; meldung.textContent = "Bitte die Kamera im Browser erlauben.";
    navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } } }).then(function (s) {
      anfrage = false;
      if (laeuft) { s.getTracks().forEach(function (t) { t.stop(); }); return; } // inzwischen mit dem Finger gestartet
      strom = s; film.srcObject = s; s.getVideoTracks()[0].addEventListener("ended", function () { if (strom === s) brichAb("Die Kamera wurde getrennt."); });
      return film.play().then(function () { buehne.classList.add("mit-bild"); start("kamera"); });
    }).catch(function (f) { anfrage = false; if (!laeuft) brichAb(GRUENDE[f.name] || "Die Kamera lässt sich nicht starten. Spiel einfach mit Maus oder Finger."); });
  }
  $("mit-kamera").addEventListener("click", mitKamera);
  $("mit-zeiger").addEventListener("click", function () { kameraAus(); start("zeiger"); });
  $("kamera-aus").addEventListener("click", function () { if (laeuft) brichAb(""); else kameraAus(); });
  addEventListener("pagehide", function () { if (strom) brichAb(""); });
  // Im Hintergrund steht das Spiel still, weil keine Bilder mehr gezeichnet werden. Danach nicht nachholen.
  document.addEventListener("visibilitychange", function () { zuletzt = performance.now(); wege = []; vorher = null; });
  new ResizeObserver(masse).observe(buehne);

  // Stillleben, solange noch nicht gespielt wird
  spiel = neu(); [["melone", .16, .24], ["orange", .84, .2], ["apfel", .1, .72], ["kiwi", .9, .7], ["zitrone", .3, .9], ["pflaume", .7, .9]].forEach(function (o, i) { spiel.obst.push({ name: o[0], x: o[1], y: o[2], r: .075 * (SORTEN[o[0]].gross || 1), dreh: i * .5 - 1, vx: 0, vy: 0 }); });
  buehne.hidden = false; $("ohne-skript").hidden = true; masse(); knoepfe();
})();
