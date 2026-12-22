// Erzeugt von quelle/bauen.py aus js/aufraeumer.js
// Ordner-Aufräumer: Durcheinander, Vorschau, aufgeräumt. Zeigt an erfundenen Dateien, was das Skript macht.
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); }, feld = $("ordner"), weiter = $("weiter"), mischen = $("mischen"), meldung = $("ordner-meldung"), inhalt = $("mappeninhalt");
  var mappen = [].slice.call(feld.querySelectorAll(".mappe")), dateien = JSON.parse(feld.dataset.anfang).map(function (d) {
    var e = document.createElement("span"), i = document.createElement("i"), n = document.createElement("span");
    e.className = "datei art-" + d[1]; i.textContent = d[0].split(".").pop(); n.textContent = d[0]; e.append(i, n); feld.append(e); return { name: d[0], art: d[1], el: e };
  });
  var stand = "chaos", B = 0, H = 0, eng = false;
  function zufall(a, b) { return a + Math.random() * (b - a); }
  function wuerfle() { // locker verteilt: je Datei ein Feld im Raster, darin zufällig verschoben
    var plaetze = dateien.map(function (_, i) { return i; }).sort(function () { return Math.random() - .5; });
    dateien.forEach(function (d, i) { d.platz = plaetze[i]; d.dx = zufall(-.3, .3); d.dy = zufall(-.22, .22); d.dreh = zufall(-24, 24); });
  }
  function setze(el, x, y, dreh, gross, warte) { el.style.transitionDelay = warte + "ms"; el.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) rotate(" + dreh.toFixed(1) + "deg) scale(" + gross + ")"; }
  function raster(n, breite, hoehe, b, h) { var s = Math.max(1, Math.round(Math.sqrt(n * breite / hoehe * h / b))); while (Math.ceil(n / s) * h > hoehe && s < n) s++; return s; }
  function ordne() {
    var zeig = dateien.filter(function (d, i) { d.el.hidden = eng && i > 15; return !d.el.hidden; }), n = zeig.length, b = zeig[0].el.offsetWidth, h = zeig[0].el.offsetHeight, chaos = stand === "chaos", rand = eng ? 8 : 26, fertig = stand === "fertig";
    var links = chaos ? B : B * (eng ? .5 : .56), s = raster(n, links, H, b, h), z = Math.ceil(n / s), nach = zeig.slice().sort(function (x, y) { return x.art - y.art; });
    // Ordner: in der Vorschau rechts, danach groß über die ganze Fläche
    var oben = mappen[0].offsetWidth, unten = mappen[0].offsetHeight, sp = eng ? (fertig ? 2 : 1) : fertig ? 4 : 2, ze = 8 / sp, x0 = fertig ? 0 : links, mb = (B - x0) / sp, mh = H / ze, g = Math.min(fertig ? 1.5 : 1, mb * .94 / oben, mh * .92 / unten);
    mappen.forEach(function (m, i) { m.mx = x0 + (i % sp + .5) * mb; m.my = (Math.floor(i / sp) + .5) * mh; setze(m, m.mx - oben / 2, m.my - unten / 2, 0, chaos ? g * .6 : g, chaos ? 0 : i * 25); });
    nach.forEach(function (d, i) {
      if (chaos) setze(d.el, Math.min(links - b * .97 - rand, Math.max(rand, (d.platz % n % s + .5 + d.dx) * links / s - b / 2)), Math.min(H - h - rand, Math.max(rand, (Math.floor(d.platz % n / s) + .5 + d.dy) * H / z - h / 2)), d.dreh, 1, i * 12);
      else if (!fertig) setze(d.el, (i % s + .5) * links / s - b / 2, (Math.floor(i / s) + .5) * H / z - h / 2, 0, 1, i * 12);
      else setze(d.el, mappen[d.art].mx - b / 2, mappen[d.art].my - h / 2, 0, .3, i * 45);
    });
    mappen.forEach(function (m, a) { var k = zeig.filter(function (d) { return d.art === a; }).length; m.lastChild.textContent = k + (k === 1 ? " file" : " files"); m.disabled = !fertig; });
  }
  function wechsle(neu) {
    stand = feld.dataset.stand = neu; inhalt.hidden = true; ordne();
    weiter.textContent = neu === "chaos" ? "Show preview" : neu === "vorschau" ? "Tidy up" : "Undo";
    meldung.textContent = neu === "chaos" ? "" : neu === "vorschau" ? "Nothing has been moved yet." : "Done. You can open a folder.";
  }
  function messe() { B = feld.clientWidth; H = feld.clientHeight; eng = B < 560; feld.classList.add("sofort"); ordne(); void feld.offsetWidth; feld.classList.remove("sofort"); }
  weiter.addEventListener("click", function () { wechsle(stand === "chaos" ? "vorschau" : stand === "vorschau" ? "fertig" : "chaos"); });
  mischen.addEventListener("click", function () { wuerfle(); wechsle("chaos"); });
  function schliesse() { if (inhalt.hidden) return; inhalt.hidden = true; if (inhalt.von) inhalt.von.focus({ preventScroll: true }); }
  mappen.forEach(function (m, a) {
    m.addEventListener("click", function () {
      var ul = inhalt.querySelector("ul"); ul.textContent = ""; $("mappeninhalt-titel").textContent = m.querySelector("b").textContent;
      dateien.forEach(function (d) { if (d.art === a && !d.el.hidden) { var li = document.createElement("li"); li.textContent = d.name; ul.append(li); } });
      inhalt.hidden = false; inhalt.von = m; $("mappeninhalt-zu").focus({ preventScroll: true });
    });
  });
  $("mappeninhalt-zu").addEventListener("click", schliesse); document.addEventListener("keydown", function (e) { if (e.key === "Escape") schliesse(); });
  weiter.hidden = mischen.hidden = false; wuerfle(); messe(); new ResizeObserver(messe).observe(feld); if (document.fonts) document.fonts.ready.then(messe);
})();
