// Erzeugt von quelle/bauen.py aus js/player.js
// Podcast-Player: Wellenform, Kapitel, Tempo, Mini-Player und Bedienung vom Sperrbildschirm.
(function () {
  "use strict";
  var WURZEL = document.documentElement.dataset.wurzel || "", BASIS = window.SEITE.audioBasis;
  var BASIS_RELATIV = BASIS;
  if (!/^(https?:)?\//.test(BASIS)) BASIS = WURZEL + BASIS;
  var TEMPI = [1, 1.25, 1.5, 2], tempo = 1, alle = [], aktiv = null;
  var ICON = { an: '<path d="M7 4.500v15l12-7.500z"/>', aus: '<path d="M6 4.500h4.200v15H6zM13.800 4.500H18v15h-4.200z"/>' };
  function el(tag, klasse, text) { var n = document.createElement(tag); if (klasse) n.className = klasse; if (text != null) n.textContent = text; if (tag === "button") n.type = "button"; return n; }
  function zeit(s) { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }
  function gesprochen(s) { s = Math.floor(s); return Math.floor(s / 60) + " minutes " + s % 60 + " seconds"; }
  function symbol(b, spielt, name) { b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + (spielt ? ICON.aus : ICON.an) + "</svg>"; b.setAttribute("aria-label", (spielt ? "Pause" : "Play") + name); }

  function baue(box) {
    var a = box.querySelector("audio"), d = box.dataset, kapitel = JSON.parse(d.kapitel || "[]"), wunsch = null;
    var p = { box: box, a: a, titel: d.titel, id: d.folge, sendung: d.sendung, dauer: +d.dauer, pos: 0 }, gesichert = 0;
    function sichere() { gesichert = Date.now(); if (p.pos > 0) HOEREN.merke({ id: p.id, titel: p.titel, url: d.url, datei: BASIS_RELATIV + a.dataset.datei, pos: p.pos, dauer: p.dauer, tempo: tempo, spielt: !a.paused }); }
    a.src = BASIS + a.dataset.datei;
    a.controls = false; a.hidden = true;

    var reihe = el("div", "sp-reihe"), play = el("button", "sp-play"), spur = el("div", "sp-spur"), flaeche = el("canvas"), regler = el("input");
    regler.type = "range"; regler.min = 0; regler.max = p.dauer; regler.step = 1; regler.value = 0; regler.setAttribute("aria-label", "Position in the episode");
    flaeche.setAttribute("aria-hidden", "true"); spur.append(flaeche, regler); reihe.append(play, spur);
    var unten = el("div", "sp-unten"), uhr = el("span", "sp-uhr"), zurueck = el("button", "", "−15 s"), vor = el("button", "", "+30 s"), schnell = el("button", "sp-tempo");
    zurueck.setAttribute("aria-label", "Back 15 seconds"); vor.setAttribute("aria-label", "Forward 30 seconds");
    unten.append(uhr, zurueck, vor, schnell);
    var chips = el("div", "sp-kapitel"); chips.setAttribute("role", "group"); chips.setAttribute("aria-label", "Chapters");
    kapitel.forEach(function (k) { var b = el("button", "", k[1]); b.append(el("span", "", zeit(k[0]))); b.addEventListener("click", function () { p.gehe(k[0]); p.spiele(); }); chips.append(b); });
    box.prepend(reihe, unten, chips);

    var werte = (d.welle || "").split("").map(function (z) { return parseInt(z, 36) / 35; }), stil = getComputedStyle(box);
    p.male = function () {
      var b = spur.clientWidth, h = spur.clientHeight; if (!b) return;
      var f = Math.min(2, devicePixelRatio || 1), g = flaeche.getContext("2d");
      if (flaeche.width !== Math.round(b * f)) { flaeche.width = Math.round(b * f); flaeche.height = Math.round(h * f); }
      g.setTransform(f, 0, 0, f, 0, 0); g.clearRect(0, 0, b, h);
      var n = Math.min(werte.length, Math.floor(b / 4)), w = b / n, stelle = p.pos / p.dauer * n, i;
      for (i = 0; i < n; i++) {
        // auf schmalen Bildschirmen benachbarte Balken zusammenfassen
        var von = Math.floor(i * werte.length / n), bis = Math.max(von + 1, Math.floor((i + 1) * werte.length / n)), v = Math.max.apply(null, werte.slice(von, bis)), hh = Math.max(4, v * (h - 6));
        g.fillStyle = stil.getPropertyValue(i < stelle ? "--welle-an" : "--welle"); g.fillRect(i * w, (h - hh) / 2, Math.max(1.5, w - 1.8), hh);
      }
    };
    p.zeige = function () {
      regler.value = p.pos; regler.setAttribute("aria-valuetext", gesprochen(p.pos) + " of " + gesprochen(p.dauer));
      uhr.textContent = zeit(p.pos) + " / " + zeit(p.dauer); p.male();
      var jetzt = -1; kapitel.forEach(function (k, i) { if (p.pos >= k[0]) jetzt = i; });
      [].forEach.call(chips.children, function (b, i) { if (i === jetzt && (p.pos > 0 || !a.paused)) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); });
      if (aktiv === p) mini.zeige();
    };
    p.gehe = function (s) {
      p.pos = Math.max(0, Math.min(p.dauer - 1, s));
      if (a.readyState > 0) a.currentTime = p.pos; else wunsch = p.pos;
      p.zeige();
    };
    p.spiele = function () { var v = a.play(); if (v) v.catch(function () {}); };
    p.wechsle = function () { if (a.paused) p.spiele(); else a.pause(); };
    p.tempo = function () { a.playbackRate = tempo; schnell.textContent = String(tempo) + "×"; schnell.setAttribute("aria-label", "Speed " + String(tempo) + " times, change"); };
    play.addEventListener("click", p.wechsle);
    regler.addEventListener("input", function () { p.gehe(+regler.value); });
    regler.addEventListener("keydown", function (e) { var s = { ArrowLeft: -5, ArrowRight: 5, PageDown: -60, PageUp: 60 }[e.key]; if (s) { e.preventDefault(); p.gehe(p.pos + s); } });
    zurueck.addEventListener("click", function () { p.gehe(p.pos - 15); }); vor.addEventListener("click", function () { p.gehe(p.pos + 30); });
    schnell.addEventListener("click", function () { tempo = TEMPI[(TEMPI.indexOf(tempo) + 1) % TEMPI.length]; alle.forEach(function (x) { x.tempo(); }); });
    a.addEventListener("loadedmetadata", function () { if (wunsch != null) { a.currentTime = wunsch; wunsch = null; } a.playbackRate = tempo; });
    a.addEventListener("timeupdate", function () { if (wunsch == null) { p.pos = a.currentTime; p.zeige(); if (Date.now() - gesichert > 2000) sichere(); } });
    addEventListener("pagehide", function () { if (!a.paused) sichere(); });
    a.addEventListener("play", function () { alle.forEach(function (x) { if (x !== p) x.a.pause(); }); aktiv = p; document.dispatchEvent(new CustomEvent("hoert", { detail: p.id })); symbol(play, true, ""); box.classList.add("spielt"); melde(p); mini.zeige(); });
    a.addEventListener("pause", function () { symbol(play, false, ""); box.classList.remove("spielt"); mini.zeige(); if (!a.ended) sichere(); });
    a.addEventListener("ended", function () { p.gehe(0); HOEREN.vergiss(); });
    a.addEventListener("error", function () { box.querySelector(".audio-fehler").hidden = false; });
    new ResizeObserver(p.male).observe(spur);
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", p.male);
    new IntersectionObserver(function (e) { p.sichtbar = e[0].isIntersecting; mini.zeige(); }).observe(reihe);
    symbol(play, false, ""); p.tempo(); p.zeige();
    return p;
  }

  // Sperrbildschirm und Kopfhörertasten
  function melde(p) {
    if (!("mediaSession" in navigator)) return;
    var m = navigator.mediaSession;
    m.metadata = new MediaMetadata({ title: p.titel, artist: p.sendung + " (AI voices)", artwork: [{ src: WURZEL + "../bilder/vorschau-power-bi.jpg", sizes: "1200x630", type: "image/jpeg" }] });
    [["play", p.spiele], ["pause", function () { p.a.pause(); }], ["seekbackward", function () { p.gehe(p.pos - 15); }], ["seekforward", function () { p.gehe(p.pos + 30); }], ["seekto", function (e) { p.gehe(e.seekTime); }]]
      .forEach(function (x) { try { m.setActionHandler(x[0], x[1]); } catch (e) { /* nicht unterstützt */ } });
  }

  // Mini-Player, sobald die laufende Folge aus dem Bild gescrollt ist
  var mini = (function () {
    var n = el("div", "mini-player"), b = el("button", "sp-play"), t = el("a"), u = el("span", "sp-uhr"), zu = el("button", "mini-zu"), weg = false;
    n.hidden = true; n.setAttribute("role", "region"); n.setAttribute("aria-label", "Current episode");
    zu.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'; zu.setAttribute("aria-label", "Close");
    n.append(b, t, u, zu); document.body.append(n);
    b.addEventListener("click", function () { aktiv.wechsle(); });
    zu.addEventListener("click", function () { aktiv.a.pause(); HOEREN.vergiss(); weg = true; zeige(); });
    function zeige() {
      if (!aktiv) return; if (!aktiv.a.paused) weg = false;
      n.hidden = aktiv.sichtbar || weg || (aktiv.a.paused && aktiv.pos === 0);
      if (n.hidden) return;
      if (b.dataset.z !== String(aktiv.a.paused)) { b.dataset.z = aktiv.a.paused; symbol(b, !aktiv.a.paused, ""); }
      if (t.textContent !== aktiv.titel) t.textContent = aktiv.titel;
      t.href = document.getElementById(aktiv.id) ? "#" + aktiv.id : "#inhalt"; u.textContent = zeit(aktiv.pos);
      n.style.setProperty("--stand", aktiv.pos / aktiv.dauer);
    }
    return { zeige: zeige };
  })();

  alle = [].map.call(document.querySelectorAll(".spieler"), baue);
  document.addEventListener("hoert", function (e) { if (e.detail === "weiter") alle.forEach(function (p) { p.a.pause(); }); });
  // Von einer anderen Seite zurück: an der gemerkten Stelle weiter
  var gemerkt = HOEREN.lies(), wieder = gemerkt && !gemerkt.fremd && alle.find(function (p) { return p.id === gemerkt.id; });
  if (wieder) { if (gemerkt.tempo) { tempo = gemerkt.tempo; alle.forEach(function (x) { x.tempo(); }); } aktiv = wieder; wieder.gehe(gemerkt.pos); if (HOEREN.lief(gemerkt)) wieder.spiele(); }

  // Direktlinks öffnen den passenden Artikel, auch bei einem einzelnen Abschnitt
  function oeffnen() {
    var z = location.hash && document.getElementById(location.hash.slice(1)); if (!z) return;
    var d = z.closest("details") || z.querySelector("details"); if (d) d.open = true;
    if (z.closest("details")) z.scrollIntoView();
  }
  addEventListener("hashchange", oeffnen); oeffnen();
})();
