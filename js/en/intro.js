// Erzeugt von quelle/bauen.py aus js/intro.js
// Intro: ein kurzer Film, der in die echten Karten übergeht. Läuft einmal je Tab, js/uebergang.js setzt dafür vor dem ersten Bild die Klasse "intro".
(function () {
  "use strict";
  var wurzel = document.documentElement, nochmal = document.getElementById("intro-nochmal"), ruhig = matchMedia("(prefers-reduced-motion: reduce)"), laeuft = false;
  // Lage der fünf Karten im letzten Bild: Mitte x, y und Breite in Anteilen der Bildhöhe, Drehung in Grad. Ausgabe von quelle/intro/rendern.py
  var FILM = {
    breit: { b: 16, h: 9, karten: [[-0.65345, 0.04668, 0.19604, -6.30254], [-0.32673, -0.01089, 0.19604, -3.15127], [0, -0.03112, 0.19604, 0], [0.32673, -0.01089, 0.19604, 3.15127], [0.65345, 0.04668, 0.19604, 6.30254]] },
    hoch: { b: 9, h: 16, karten: [[-0.1194, -0.27651, 0.15836, -4.0107], [0.1194, -0.26394, 0.15836, 2.86479], [0, -0.00628, 0.15836, -1.71887], [-0.1194, 0.25766, 0.15836, 3.43775], [0.1194, 0.25137, 0.15836, -2.86479]] }
  };
  function merke() { try { sessionStorage.setItem("intro", "1"); } catch (e) {} }
  function spiele() {
    if (laeuft) return; laeuft = true;
    var art = innerWidth / innerHeight < 0.9 ? "hoch" : "breit", film = FILM[art], zu = false, vorher = document.activeElement;
    var buehne = document.createElement("div"), v = document.createElement("video"), weg = document.createElement("button");
    buehne.className = "intro-buehne"; buehne.tabIndex = -1; buehne.setAttribute("role", "dialog"); buehne.setAttribute("aria-modal", "true"); buehne.setAttribute("aria-label", "Intro");
    v.muted = true; v.playsInline = true; v.setAttribute("muted", ""); v.setAttribute("playsinline", ""); v.disablePictureInPicture = true; v.preload = "auto"; v.setAttribute("aria-hidden", "true"); v.tabIndex = -1;
    weg.type = "button"; weg.className = "intro-weg"; weg.textContent = "Skip";
    buehne.append(v, weg); document.body.append(buehne); wurzel.classList.add("intro");
    var rest = [].filter.call(document.body.children, function (e) { return e !== buehne && e.tagName !== "SCRIPT" && !e.inert; }); rest.forEach(function (e) { e.inert = true; });
    scrollTo(0, 0); buehne.focus({ preventScroll: true });
    // Kommt der Film nicht in Gang (Stromsparmodus, langsame Leitung), geht es gleich zur Startseite
    var geduld = setTimeout(function () { ende(false); }, 3500), wacht = 0;
    v.addEventListener("playing", function () { clearTimeout(geduld); buehne.classList.add("an"); merke(); clearTimeout(wacht); wacht = setTimeout(function () { ende(false); }, 12000); });
    v.addEventListener("ended", function () { ende(true); }); v.addEventListener("error", function () { ende(false); });
    weg.addEventListener("click", function () { ende(false); }); buehne.addEventListener("click", function () { ende(false); }); document.addEventListener("keydown", taste); document.addEventListener("visibilitychange", sicht);
    v.src = "../film/intro-" + art + ".mp4"; var p = v.play(); if (p) p.catch(function () { if (!document.hidden) ende(false); });
    function taste(e) { if (e.key === "Escape") { e.preventDefault(); ende(false); } }
    function sicht() { if (document.hidden) { v.pause(); clearTimeout(geduld); clearTimeout(wacht); } else if (!zu) v.play().catch(function () { ende(false); }); }
    function ende(ganz) {
      if (zu) return; zu = true; clearTimeout(geduld); clearTimeout(wacht); document.removeEventListener("keydown", taste); document.removeEventListener("visibilitychange", sicht); merke();
      rest.forEach(function (e) { e.inert = false; });
      if (ganz) {
        // Der Film füllt das Fenster wie object-fit: cover, daraus folgt, wo seine Karten auf dem Schirm liegen
        var hoehe = Math.max(innerHeight, innerWidth * film.h / film.b);
        TISCH.lande(film.karten.map(function (k) { return { x: innerWidth / 2 + k[0] * hoehe, y: innerHeight / 2 + k[1] * hoehe, b: k[2] * hoehe, r: k[3] }; }));
        wurzel.classList.add("landung");
      } else TISCH.austeilen();
      wurzel.classList.remove("intro"); buehne.classList.add("zu");
      setTimeout(function () { buehne.remove(); v.removeAttribute("src"); laeuft = false; }, ganz ? 700 : 350); setTimeout(function () { wurzel.classList.remove("landung"); }, 1900);
      if (vorher && vorher !== document.body && vorher.isConnected) vorher.focus({ preventScroll: true });
    }
  }
  if (!ruhig.matches) { nochmal.hidden = false; nochmal.addEventListener("click", spiele); }
  if (wurzel.classList.contains("intro")) spiele();
})();
