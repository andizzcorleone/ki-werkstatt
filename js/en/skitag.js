// Erzeugt von quelle/bauen.py aus js/skitag.js
// Diashow auf der Skitag-Seite. Ohne Skript bleibt sie eine Reihe zum Wischen.
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); }, schau = $("skitag-schau"), bahn = $("ss-bahn"), film = $("ss-video"), start = $("ss-start"), halt = $("ss-halt"), DAUER = 5000;
  var bilder = [].slice.call(bahn.children), n = bilder.length, da = 0, uhr = 0, filmDa = bilder.findIndex(function (b) { return b.contains(film); });
  var ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches, sparen = !!(navigator.connection && navigator.connection.saveData);
  var laeuft = !ruhig && !sparen, sichtbar = true, ziel = null, zielUhr = 0;
  function spiele() { if (!film.src) film.src = document.documentElement.dataset.wurzel + "../film/" + (innerWidth * devicePixelRatio > 900 ? "skitag.mp4" : "skitag-klein.mp4"); var p = film.play(); if (p) p.catch(function () { start.hidden = false; }); }
  function stelle() {
    clearTimeout(uhr); var aktiv = laeuft && sichtbar && !document.hidden;
    if (da === filmDa) { if (aktiv && film.paused && !film.ended) spiele(); if (!aktiv && !film.paused) film.pause(); }
    else { if (!film.paused) film.pause(); if (aktiv) uhr = setTimeout(function () { gehe(da + 1); }, DAUER); }
    start.hidden = !film.paused || aktiv && da === filmDa; schau.classList.toggle("steht", !laeuft); halt.setAttribute("aria-label", laeuft ? "Pause slideshow" : "Play slideshow");
  }
  function zeig(i) { da = i; $("ss-text").textContent = bilder[i].querySelector("figcaption").textContent; $("ss-zahl").textContent = (i + 1) + " / " + n; bilder.forEach(function (b, j) { b.inert = j !== i; }); if (i === filmDa && film.src) film.currentTime = 0; stelle(); }
  function gehe(i) { i = (i + n) % n; ziel = i; clearTimeout(zielUhr); zielUhr = setTimeout(function () { ziel = null; }, 900); bahn.scrollTo({ left: i * bahn.clientWidth, behavior: ruhig || Math.abs(i - da) > 1 ? "auto" : "smooth" }); if (i !== da) zeig(i); else stelle(); }
  // Wischen und Scrollen mit der Hand
  bahn.addEventListener("scroll", function () { if (ziel !== null) return; var i = Math.round(bahn.scrollLeft / bahn.clientWidth); if (i !== da && bilder[i]) zeig(i); }, { passive: true });
  bahn.addEventListener("pointerdown", function () { ziel = null; });
  bahn.addEventListener("keydown", function (e) { var r = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (r) { e.preventDefault(); gehe(da + r); } });
  $("ss-vor").onclick = function () { gehe(da - 1); }; $("ss-nach").onclick = function () { gehe(da + 1); };
  halt.onclick = function () { laeuft = !laeuft; if (laeuft && da === filmDa && film.ended) film.currentTime = 0; stelle(); };
  start.onclick = function () { laeuft = true; stelle(); if (film.paused) spiele(); };
  film.onclick = function () { halt.onclick(); };
  film.onplay = function () { start.hidden = true; }; film.onended = function () { if (laeuft) gehe(da + 1); };
  addEventListener("resize", function () { bahn.scrollTo({ left: da * bahn.clientWidth, behavior: "auto" }); });
  document.addEventListener("visibilitychange", stelle);
  new IntersectionObserver(function (l) { sichtbar = l[l.length - 1].isIntersecting; stelle(); }, { threshold: .4 }).observe(schau);
  $("ss-leiste").hidden = false; schau.classList.add("bereit"); zeig(0);
})();
