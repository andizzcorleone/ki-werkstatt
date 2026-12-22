// Läuft vor dem ersten Bild: meldet JavaScript an und lässt Karten zur Seite aufklappen.
(function () {
  "use strict";
  var wurzel = document.documentElement; wurzel.classList.add("js");
  // Ab dieser Größe passt jede Seite auf einen Bildschirm. Die Gestaltung hängt an der Klasse "schirm".
  window.SCHIRM = matchMedia("(min-width: 75rem) and (min-height: 35rem)");
  function schalte() { wurzel.classList.toggle("schirm", SCHIRM.matches); }
  SCHIRM.addEventListener("change", schalte); schalte();
  var datei = function (u) { return new URL(u, location.href).pathname.split("/").pop() || "index.html"; };
  // Gibt der Karte, die zur anderen Seite gehört, denselben Namen wie deren Bühne
  function verbinde(uebergang, ziel) {
    var k = [].find.call(document.querySelectorAll(".karte"), function (a) { return datei(a.href) === datei(ziel); });
    if (!k) return;
    k.style.viewTransitionName = "buehne";
    uebergang.finished.finally(function () { k.style.viewTransitionName = ""; });
  }
  addEventListener("pageswap", function (e) { if (e.viewTransition && e.activation) verbinde(e.viewTransition, e.activation.entry.url); });
  addEventListener("pagereveal", function (e) {
    var von = window.navigation && navigation.activation && navigation.activation.from;
    if (e.viewTransition && von && von.url) { window.ZURUECK = true; verbinde(e.viewTransition, von.url); }
  });
})();
