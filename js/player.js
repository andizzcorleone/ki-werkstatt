// Setzt die Audio-Adressen aus config.js und hält immer nur eine Folge am Laufen.
(function () {
  var players = Array.prototype.slice.call(document.querySelectorAll("audio[data-datei]"));
  players.forEach(function (a) {
    a.src = window.SEITE.audioBasis + a.dataset.datei;
    a.addEventListener("play", function () {
      players.forEach(function (b) { if (b !== a) b.pause(); });
    });
    a.addEventListener("error", function () {
      var m = a.parentNode.querySelector(".audio-fehler");
      if (m) m.hidden = false;
    });
  });
  // Direktlink auf eine Folge öffnet den passenden Artikel
  function oeffnen() {
    var z = location.hash && document.getElementById(location.hash.slice(1));
    var d = z && z.querySelector("details");
    if (d) d.open = true;
  }
  addEventListener("hashchange", oeffnen);
  oeffnen();
})();
