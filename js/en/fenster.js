// Erzeugt von quelle/bauen.py aus js/fenster.js
// Fenster-Vollbild: zeigt an einer Beispielseite, was die Browser-Erweiterung macht. Gleiche Tasten wie dort.
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); }, fenster = $("fenster"), film = $("fenster-film"), gross = $("fenster-gross"), still = $("fenster-still"), start = $("fenster-start");
  function zeige(ansicht) { // normal, gross (mit Kommentaren) oder allein
    fenster.dataset.ansicht = ansicht; var an = ansicht !== "normal";
    gross.setAttribute("aria-pressed", an); gross.textContent = an ? "Back to the page" : "Window fullscreen";
    still.disabled = !an; still.setAttribute("aria-pressed", ansicht === "allein"); still.textContent = ansicht === "allein" ? "Show comments" : "Hide comments";
    if (an && film.paused) spiele();
  }
  function knopf() { start.classList.toggle("laeuft", !film.paused); start.setAttribute("aria-label", film.paused ? "Play sample video" : "Pause sample video"); start.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + (film.paused ? "M7 4.500v15l12-7.500z" : "M6 4.500h4.200v15H6zM13.800 4.500H18v15h-4.200z") + '"/></svg>'; }
  function spiele() { if (!film.src) film.src = document.documentElement.dataset.wurzel + "../film/intro-breit.mp4"; var p = film.play(); if (p) p.catch(knopf); }
  function vollbild() { zeige(fenster.dataset.ansicht === "normal" ? "gross" : "normal"); }
  function kommentare() { if (fenster.dataset.ansicht !== "normal") zeige(fenster.dataset.ansicht === "gross" ? "allein" : "gross"); }
  gross.addEventListener("click", vollbild); still.addEventListener("click", kommentare);
  start.addEventListener("click", function () { if (film.paused) spiele(); else film.pause(); });
  film.addEventListener("play", knopf); film.addEventListener("pause", knopf);
  document.addEventListener("keydown", function (e) {
    if (!e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)) return;
    if (e.code === "KeyW") { e.preventDefault(); vollbild(); }
    if (e.code === "KeyC") { e.preventDefault(); kommentare(); }
  });
  gross.hidden = still.hidden = start.hidden = false; knopf();
})();
