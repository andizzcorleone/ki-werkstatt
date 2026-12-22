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
  var TUSCHE = "#17211f";
  var SORTEN = {
    apfel: { schale: "#c4472f", fleisch: "#fff3d6", kern: function (c) { ellipse(c, -.13, .06, .06, .12, "#5b3a22"); ellipse(c, .13, .06, .06, .12, "#5b3a22"); }, stiel: true },
    orange: { schale: "#ee8a24", fleisch: "#ffc05c", kern: spalten("#fff0cf", 9) },
    zitrone: { schale: "#f4cf3a", fleisch: "#fff0a0", kern: spalten("#fffbe0", 8), breit: 1.18 },
    kiwi: { schale: "#7a5a35", fleisch: "#9cc24a", kern: function (c) { ellipse(c, 0, 0, .2, .2, "#f3f1cf"); for (var i = 0; i < 12; i++) ellipse(c, Math.cos(i * .5236) * .36, Math.sin(i * .5236) * .36, .035, .06, TUSCHE, i * .5236 + 1.57); } },
    melone: { schale: "#2f6d4a", fleisch: "#e4573f", ring: "#e9f2cf", kern: function (c) { for (var i = 0; i < 7; i++) ellipse(c, Math.cos(i * .9) * .42, Math.sin(i * .9) * .42, .04, .07, TUSCHE, i * .9 + 1.57); }, gross: 1.2 },
    pflaume: { schale: "#74497c", fleisch: "#f0b95a", kern: function (c) { ellipse(c, 0, 0, .2, .3, "#8a5a34"); }, stiel: true }
  };
  var NAMEN = Object.keys(SORTEN);
  function ellipse(c, x, y, a, b, farbe, dreh) { c.fillStyle = farbe; c.beginPath(); c.ellipse(x, y, a, b, dreh || 0, 0, 7); c.fill(); }
  function spalten(farbe, n) {
    return function (c) { c.strokeStyle = farbe; c.lineWidth = .06; for (var i = 0; i < n; i++) { var w = i * 2 * Math.PI / n; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(w) * .74, Math.sin(w) * .74); c.stroke(); } };
  }
  // Ein Bild je Sorte und Zustand, damit im Spiel nur noch kopiert wird
  var bilder = {};
  function male(name, offen, gross) {
    var k = name + offen + Math.round(gross / 8);
    if (bilder[k]) return bilder[k];
    var l = document.createElement("canvas"), c = l.getContext("2d"), s = SORTEN[name];
    l.width = l.height = Math.ceil(gross * 3); c.translate(l.width / 2, l.height / 2); c.scale(gross, gross);
    if (name === "bombe") bombe(c);
    else {
      c.save(); c.scale(s.breit || 1, 1);
      ellipse(c, 0, 0, 1, 1, s.schale);
      if (offen) { if (s.ring) ellipse(c, 0, 0, .9, .9, s.ring); ellipse(c, 0, 0, .8, .8, s.fleisch); s.kern(c); }
      else {
        c.save(); c.beginPath(); c.arc(0, 0, 1, 0, 7); c.clip();
        c.strokeStyle = "#17211f55"; c.lineWidth = .035; // Schraffur wie im Kupferstich
        for (var i = 0; i < 7; i++) { c.beginPath(); c.arc(-.35, -.4, 1.02 + i * .11, .1, 1.5); c.stroke(); }
        ellipse(c, -.38, -.42, .2, .13, "#fffaf0b0", -.7); c.restore();
      }
      c.strokeStyle = TUSCHE; c.lineWidth = .06; c.beginPath(); c.arc(0, 0, .98, 0, 7); c.stroke(); c.restore();
      if (s.stiel && !offen) { c.strokeStyle = TUSCHE; c.lineWidth = .1; c.lineCap = "round"; c.beginPath(); c.moveTo(0, -.88); c.quadraticCurveTo(.04, -1.1, .18, -1.24); c.stroke(); ellipse(c, .4, -1.12, .24, .1, "#5f8f4e", -.35); }
    }
    return (bilder[k] = l);
  }
  function bombe(c) {
    ellipse(c, 0, 0, 1, 1, "#22282b"); ellipse(c, -.36, -.4, .22, .14, "#fffaf080", -.7);
    c.strokeStyle = "#f4bd2a"; c.lineWidth = .09; c.beginPath(); c.arc(0, 0, .95, 0, 7); c.stroke();
    c.lineWidth = .17; c.lineCap = "round"; c.beginPath(); c.moveTo(-.32, -.26); c.lineTo(.32, .38); c.moveTo(.32, -.26); c.lineTo(-.32, .38); c.stroke();
    c.strokeStyle = "#cdb98a"; c.lineWidth = .1; c.beginPath(); c.moveTo(.1, -.95); c.quadraticCurveTo(.2, -1.3, .5, -1.24); c.stroke(); ellipse(c, .55, -1.24, .13, .13, "#ee5a2a");
  }

  /* ---------- Spielregeln ---------- */
  var spiel = null, beste = 0, art = "zeiger", laeuft = false, zuletzt = 0;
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
      stift.beginPath(); stift.rect(-r * 1.5, o.seite < 0 ? -r * 1.5 : 0, r * 3, r * 1.5); stift.clip(); setze(o, male(o.name, true, r * d), r); stift.restore();
    });
    s.obst.forEach(function (o) { var r = o.r * M; stift.save(); stift.translate(o.x * B, o.y * H); stift.rotate(o.name === "bombe" ? o.dreh * .2 : o.dreh); setze(o, male(o.name, false, r * d), r); stift.restore(); });
    s.tropfen.forEach(function (o) { stift.globalAlpha = 1 - o.alter / .55; stift.fillStyle = o.farbe; stift.beginPath(); stift.arc(o.x * B, o.y * H, o.r * M, 0, 7); stift.fill(); }); stift.globalAlpha = 1;
    var jetzt = performance.now(); stift.lineCap = "round"; stift.strokeStyle = "#fffaf0";
    Object.keys(spuren).forEach(function (k) {
      var l = spuren[k] = spuren[k].filter(function (p) { return jetzt - p.t < 160; });
      for (var i = 1; i < l.length; i++) { stift.globalAlpha = i / l.length; stift.lineWidth = 7 * i / l.length; stift.beginPath(); stift.moveTo(l[i - 1].x, l[i - 1].y); stift.lineTo(l[i].x, l[i].y); stift.stroke(); }
    }); stift.globalAlpha = 1;
  }
  function anzeige() {
    $("punkte").textContent = spiel.punkte; $("kombo").textContent = spiel.kombo > 1 ? spiel.kombo + " in Folge" : "";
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
  function start(mit) {
    art = mit; spiel = neu(); spuren = {}; wege = []; vorher = regung = null; meldung.textContent = "";
    tafel.hidden = true; buehne.dataset.zustand = "spielt"; $("stand").hidden = false; anzeige(); knoepfe(); laeuft = true; zuletzt = performance.now(); requestAnimationFrame(takt);
    // Am Handy das ganze Spielfeld ins Bild holen
    if (!document.documentElement.classList.contains("schirm")) buehne.scrollIntoView({ block: "center", behavior: ruhig.matches ? "auto" : "smooth" });
  }
  function ende() {
    laeuft = false; var rekord = spiel.punkte > beste; beste = Math.max(beste, spiel.punkte);
    buehne.dataset.zustand = "ende"; tafel.hidden = false;
    $("tafel-titel").textContent = spiel.punkte + (spiel.punkte === 1 ? " Punkt" : " Punkte");
    $("tafel-text").textContent = spiel.zerteilt + " Stück Obst zerteilt. " + (rekord ? "Das ist dein neuer Bestwert." : "Dein Bestwert: " + beste + ".");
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
