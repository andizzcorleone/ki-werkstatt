// Erzeugt von quelle/bauen.py aus js/blaettern.js
// Artikel in Spalten zum Blättern statt zum Scrollen, nur wenn die Seite auf einen Bildschirm passt.
window.BLAETTERN = (function () {
  "use strict";
  function el(tag, klasse, text) { var n = document.createElement(tag); if (klasse) n.className = klasse; if (text) n.textContent = text; return n; }
  function baue(a) {
    var leiste = el("div", "blatt-leiste"), zurueck = el("button", "", "Back"), weiter = el("button", "", "Read on"), stand = el("span"), seite = 0;
    zurueck.type = weiter.type = "button"; stand.setAttribute("role", "status"); leiste.append(zurueck, stand, weiter); a.after(leiste); a.classList.add("blatt");
    function breite() { return a.clientWidth + parseFloat(getComputedStyle(a).columnGap || 0); }
    function zahl() { return SCHIRM.matches && a.clientWidth ? Math.max(1, Math.ceil((a.scrollWidth + breite() - a.clientWidth) / breite() - 0.05)) : 1; }
    function zeige() {
      var n = zahl(); seite = Math.max(0, Math.min(n - 1, seite)); leiste.hidden = n < 2;
      stand.textContent = "Page " + (seite + 1) + " of " + n; zurueck.disabled = seite === 0; weiter.disabled = seite === n - 1;
      if (SCHIRM.matches) a.scrollLeft = seite * breite();
    }
    function zu(ziel) { if (!ziel || !a.contains(ziel) || !SCHIRM.matches) return; seite = Math.floor((ziel.getBoundingClientRect().left - a.getBoundingClientRect().left + a.scrollLeft + 2) / breite()); zeige(); }
    zurueck.addEventListener("click", function () { seite--; zeige(); }); weiter.addEventListener("click", function () { seite++; zeige(); });
    a.addEventListener("focusin", function (e) { zu(e.target); });
    new ResizeObserver(zeige).observe(a); SCHIRM.addEventListener("change", zeige);
    function hash() { zu(location.hash && document.getElementById(location.hash.slice(1))); }
    addEventListener("hashchange", hash); zeige(); hash(); setTimeout(hash, 60);
    return leiste;
  }
  document.querySelectorAll(".einzelfolge .artikel").forEach(baue);
  return baue;
})();
