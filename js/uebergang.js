// Läuft vor dem ersten Bild: meldet JavaScript an und lässt Karten zur Seite aufklappen.
(function () {
  "use strict";
  var wurzel = document.documentElement; wurzel.classList.add("js");
  // Ab dieser Größe passt jede Seite auf einen Bildschirm. Die Gestaltung hängt an der Klasse "schirm".
  window.SCHIRM = matchMedia("(min-width: 75rem) and (min-height: 35rem)");
  // Startseite: einmal je Tab läuft zuerst das Intro (js/intro.js), außer bei reduzierter Bewegung, Datensparen oder langsamer Verbindung
  var netz = navigator.connection, sparsam = netz && (netz.saveData || /2g|3g/.test(netz.effectiveType) || netz.downlink < 3);
  try { if (/(^|\/)(index\.html)?$/.test(location.pathname) && !wurzel.dataset.wurzel && !location.hash && !sparsam && !matchMedia("(prefers-reduced-motion: reduce)").matches && !sessionStorage.getItem("intro")) { wurzel.classList.add("intro"); setTimeout(function () { if (!document.querySelector(".intro-buehne")) wurzel.classList.remove("intro"); }, 4000); } } catch (e) {}
  function schalte() { wurzel.classList.toggle("schirm", SCHIRM.matches); }
  SCHIRM.addEventListener("change", schalte); schalte();
  // Eigene Schriften: Sind sie da, messen Listen, Karten und Zeichnungen neu
  window.SCHRIFTEN = document.fonts ? Promise.all(['700 1em "Zilla Slab"', '400 1em "Source Sans 3"', '600 1em "Source Sans 3"', '700 1em "Source Sans 3"'].map(function (s) { return document.fonts.load(s).catch(function () {}); })) : Promise.resolve();
  SCHRIFTEN.then(function () { dispatchEvent(new Event("resize")); });
  // Die Kopfzeile bleibt beim Scrollen stehen und bekommt erst dann einen Hintergrund
  function rolle() { wurzel.classList.toggle("gescrollt", scrollY > 4); }
  addEventListener("scroll", rolle, { passive: true }); addEventListener("pageshow", rolle);
  var datei = function (u) { return new URL(u, location.href).pathname.split("/").pop() || "index.html"; };
  // Gibt der Karte, die zur anderen Seite gehört, denselben Namen wie deren Bühne
  function verbinde(uebergang, ziel) {
    var k = [].find.call(document.querySelectorAll(".karte"), function (a) { return a.offsetWidth && datei(a.href) === datei(ziel); });
    if (!k) return;
    k.style.viewTransitionName = "buehne";
    var weg = function () { k.style.viewTransitionName = ""; }; uebergang.finished.then(weg, weg);
  }
  // Seiten ohne Übergang (Weltlage-Atlas) brechen ihn ab, das ist kein Fehler
  function still(v) { ["ready", "finished", "updateCallbackDone"].forEach(function (k) { if (v[k]) v[k].catch(function () {}); }); }
  addEventListener("pageswap", function (e) { if (e.viewTransition) still(e.viewTransition); if (e.viewTransition && e.activation) verbinde(e.viewTransition, e.activation.entry.url); });
  addEventListener("pagereveal", function (e) {
    if (e.viewTransition && wurzel.classList.contains("intro")) { still(e.viewTransition); e.viewTransition.skipTransition(); return; }
    var von = window.navigation && navigation.activation && navigation.activation.from;
    if (e.viewTransition && von && von.url) verbinde(e.viewTransition, von.url);
  });
})();
