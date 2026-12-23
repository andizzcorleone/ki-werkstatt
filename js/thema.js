// Hell oder dunkel, vor dem ersten Bild. Ohne eigene Wahl gilt die Einstellung des Geräts. Auch der Weltlage-Atlas lädt diese Datei.
(function () {
  "use strict";
  var wurzel = document.documentElement, geraet = matchMedia("(prefers-color-scheme: dark)"), FELD = "thema";
  function wahl() { try { var w = localStorage.getItem(FELD); return w === "hell" || w === "dunkel" ? w : ""; } catch (e) { return ""; } }
  function stelle(w) {
    var dunkel = w ? w === "dunkel" : geraet.matches, neu = wurzel.classList.contains("dunkel") !== dunkel;
    wurzel.classList.toggle("dunkel", dunkel); if (w) wurzel.dataset.theme = dunkel ? "dark" : "light"; else delete wurzel.dataset.theme;
    var farbe = document.querySelector('meta[name="theme-color"]'); if (farbe) farbe.content = dunkel ? "#0c1917" : "#17312f";
    var k = document.getElementById("themaknopf"); if (k) k.setAttribute("aria-pressed", dunkel);
    if (neu) dispatchEvent(new Event("themawechsel"));
  }
  stelle(wahl()); geraet.addEventListener("change", function () { stelle(wahl()); });
  addEventListener("storage", function (e) { if (e.key === FELD) stelle(wahl()); }); addEventListener("pageshow", function () { stelle(wahl()); });
  document.addEventListener("DOMContentLoaded", function () {
    var k = document.getElementById("themaknopf"); if (!k) return; k.hidden = false; stelle(wahl());
    k.addEventListener("click", function () { // Gleicht die Wahl wieder dem Gerät, wird nichts gespeichert
      var dunkel = !wurzel.classList.contains("dunkel"), w = dunkel === geraet.matches ? "" : dunkel ? "dunkel" : "hell";
      try { if (w) localStorage.setItem(FELD, w); else localStorage.removeItem(FELD); } catch (e) { /* Speicher gesperrt, gilt nur auf dieser Seite */ }
      stelle(w);
    });
  });
})();
