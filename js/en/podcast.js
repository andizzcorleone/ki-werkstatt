// Erzeugt von quelle/bauen.py aus js/podcast.js
// Podcast-Seite am PC: links die Folgenliste, rechts die gewählte Folge. Schmal bleibt alles untereinander.
(function () {
  "use strict";
  var folgen = [].slice.call(document.querySelectorAll(".folge")), liste = document.getElementById("folgenliste"), PRO = innerHeight < 690 ? 4 : 5, seite = 0; // niedrige Bildschirme zeigen vier je Seite
  folgen.forEach(function (f) { f.artikel = f.querySelector(".artikel"); f.klappe = f.querySelector("details"); f.leiste = BLAETTERN(f.artikel); });
  function ordne() {
    folgen.forEach(function (f) { var ziel = SCHIRM.matches ? f : f.klappe; if (f.artikel.parentNode !== ziel) ziel.append(f.artikel, f.leiste); });
  }
  function waehle(id) {
    if (!folgen.some(function (f) { return f.id === id; })) return;
    folgen.forEach(function (f) { f.classList.toggle("gewaehlt", f.id === id); });
    [].forEach.call(liste.querySelectorAll("a"), function (a) { if (a.dataset.folge === id) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
  }
  // Mehr als fünf Folgen: in der Liste blättern, ältere öffnen ihre eigene Seite
  var zeilen = [].slice.call(liste.children), n = zeilen.length <= 5 ? 1 : Math.ceil(zeilen.length / PRO);
  function zeige() { zeilen.forEach(function (li, i) { li.hidden = n > 1 && Math.floor(i / PRO) !== seite; }); if (n > 1) { neuer.disabled = seite === 0; aelter.disabled = seite === n - 1; } }
  if (n > 1) {
    var knoepfe = document.createElement("div"), neuer = document.createElement("button"), aelter = document.createElement("button");
    knoepfe.className = "folgen-blaettern"; neuer.type = aelter.type = "button"; neuer.textContent = "Newer"; aelter.textContent = "Older"; knoepfe.append(neuer, aelter); liste.after(knoepfe);
    neuer.addEventListener("click", function () { seite--; zeige(); }); aelter.addEventListener("click", function () { seite++; zeige(); });
  }
  liste.addEventListener("click", function (e) {
    var a = e.target.closest("a"); if (!a || e.ctrlKey || e.metaKey || e.shiftKey || !document.getElementById(a.dataset.folge)) return;
    e.preventDefault(); waehle(a.dataset.folge); history.replaceState(null, "", "#" + a.dataset.folge);
  });
  addEventListener("hashchange", function () { waehle(location.hash.slice(1)); });
  SCHIRM.addEventListener("change", ordne);
  zeige(); ordne(); waehle(folgen[0].id); waehle(location.hash.slice(1));
})();
