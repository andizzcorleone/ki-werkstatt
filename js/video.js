/* Kurzvideo im Fenster. YouTube wird erst geladen, wenn man auf Abspielen drückt, und beim Schließen wieder entfernt. */
(function () {
  "use strict";
  var fenster = document.querySelector(".video-fenster"); if (!fenster || !fenster.showModal) return;
  var flaeche = fenster.querySelector(".video-flaeche"), start = fenster.querySelector(".video-start"), bild = start.querySelector("img"), link = null;
  document.querySelectorAll("a[data-video]").forEach(function (a) {
    a.addEventListener("click", function (ev) {
      if (ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
      ev.preventDefault(); link = a; bild.src = a.querySelector("img").src; fenster.classList.remove("laeuft"); fenster.showModal(); start.focus();
    });
  });
  start.addEventListener("click", function () {
    // Laufende Folge anhalten: Globus und Spieler hören auf "weiter", der Mini-Spieler auf alles andere
    ["weiter", "video"].forEach(function (d) { document.dispatchEvent(new CustomEvent("hoert", { detail: d })); });
    var f = document.createElement("iframe"); f.title = link.dataset.titel; f.allow = "autoplay; fullscreen; encrypted-media; picture-in-picture"; f.allowFullscreen = true;
    f.referrerPolicy = "strict-origin-when-cross-origin";   // ohne Herkunft verweigert YouTube das Abspielen (Fehler 153)
    f.src = "https://www.youtube-nocookie.com/embed/" + link.dataset.video + "?autoplay=1&playsinline=1&rel=0&hl=" + document.documentElement.lang;
    flaeche.append(f); fenster.classList.add("laeuft"); f.focus();
  });
  fenster.querySelector(".video-zu").addEventListener("click", function () { fenster.close(); });
  fenster.addEventListener("click", function (ev) { if (ev.target === fenster) fenster.close(); });
  fenster.addEventListener("close", function () { var f = flaeche.querySelector("iframe"); if (f) f.remove(); if (link) link.focus(); });
})();
