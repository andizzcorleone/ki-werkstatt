// Läuft vor dem ersten Bild: meldet JavaScript an und lässt Karten zur Seite aufklappen.
(function () {
  "use strict";
  var wurzel = document.documentElement; wurzel.classList.add("js");
  // Ab dieser Größe passt jede Seite auf einen Bildschirm. Die Gestaltung hängt an der Klasse "schirm".
  window.SCHIRM = matchMedia("(min-width: 75rem) and (min-height: 35rem)");
  function schalte() { wurzel.classList.toggle("schirm", SCHIRM.matches); }
  SCHIRM.addEventListener("change", schalte); schalte();
  // Die Kopfzeile bleibt beim Scrollen stehen und bekommt erst dann einen Hintergrund
  function rolle() { wurzel.classList.toggle("gescrollt", scrollY > 4); }
  addEventListener("scroll", rolle, { passive: true }); addEventListener("pageshow", rolle);
  var datei = function (u) { return new URL(u, location.href).pathname.split("/").pop() || "index.html"; };
  // Gibt der Karte, die zur anderen Seite gehört, denselben Namen wie deren Bühne
  function verbinde(uebergang, ziel) {
    var k = [].find.call(document.querySelectorAll(".karte"), function (a) { return datei(a.href) === datei(ziel); });
    if (!k) return;
    k.style.viewTransitionName = "buehne";
    var weg = function () { k.style.viewTransitionName = ""; }; uebergang.finished.then(weg, weg);
  }
  // Seiten ohne Übergang (Weltlage-Atlas) brechen ihn ab, das ist kein Fehler
  function still(v) { ["ready", "finished", "updateCallbackDone"].forEach(function (k) { if (v[k]) v[k].catch(function () {}); }); }
  addEventListener("pageswap", function (e) { if (e.viewTransition) still(e.viewTransition); if (e.viewTransition && e.activation) verbinde(e.viewTransition, e.activation.entry.url); });
  addEventListener("pagereveal", function (e) {
    var von = window.navigation && navigation.activation && navigation.activation.from;
    if (e.viewTransition && von && von.url) { window.ZURUECK = true; verbinde(e.viewTransition, von.url); }
  });
})();
