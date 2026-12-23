// Gegenstand auf der Projektseite: mit Maus, Finger oder Pfeiltasten drehen. 36 Ansichten liegen in einem Bilderbogen.
(function () {
  "use strict";
  var el = document.querySelector("[data-dreh]"); if (!el) return;
  var N = 36, bild = el.querySelector(".dreh-bild"), ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var pos = 0, tempo = 0, zug = null, bereit = false, lauf = 0, alt = 0, gezeigt = -1, anlauf = 0;
  function male() {
    var i = ((Math.round(pos) % N) + N) % N; if (i === gezeigt || !bereit) return; gezeigt = i;
    bild.style.backgroundPosition = (i % 6) * 20 + "% " + Math.floor(i / 6) * 20 + "%";
    el.setAttribute("aria-valuenow", i * 10);
  }
  function schritt(t) {
    var dt = Math.min(50, t - alt); alt = t; lauf = 0;
    if (anlauf) {  // einmal ganz herum, endet wieder in der Ausgangslage
      var u = Math.max(0, Math.min(1, (t - anlauf) / 3000)); pos = N * (1 - Math.pow(1 - u, 3)); if (u === 1) anlauf = pos = 0;
      male(); if (anlauf) weiter(); return;
    }
    if (!zug) { pos += tempo * dt; tempo *= Math.pow(.996, dt); }
    male();
    if (Math.abs(tempo) > .0008 && !zug) weiter();
  }
  function weiter() { if (!lauf) lauf = requestAnimationFrame(schritt); }
  function lade() {
    if (lade.an || !el.offsetParent) return; lade.an = true;
    // Kleine Anzeige: der halb so große Bilderbogen reicht (quelle/leichter.py)
    var b = new Image(); b.src = el.querySelector("img").src.replace("-1.webp", bild.offsetHeight * devicePixelRatio > 260 ? ".webp" : "-klein.webp");
    b.decode().then(function () {
      bild.style.backgroundImage = "url(" + b.src + ")"; bereit = true; el.classList.add("bereit");
      male(); if (!ruhig && !zug) { anlauf = performance.now(); weiter(); }
    }).catch(function () { lade.an = false; });
  }
  el.addEventListener("pointerdown", function (e) { if (e.button) return; anlauf = 0; lade(); zug = { x: e.clientX, t: e.timeStamp }; tempo = 0; el.setPointerCapture(e.pointerId); el.classList.add("zieht"); });
  el.addEventListener("pointermove", function (e) {
    if (!zug) return; var d = (e.clientX - zug.x) / Math.max(5, el.clientHeight / 22), dt = Math.max(1, e.timeStamp - zug.t);
    pos += d; tempo = tempo * .6 + (ruhig ? 0 : d / dt * .4); zug = { x: e.clientX, t: e.timeStamp }; male();
  });
  function los(e) { if (!zug) return; if (e.timeStamp - zug.t > 90) tempo = 0; zug = null; el.classList.remove("zieht"); alt = performance.now(); weiter(); }
  el.addEventListener("pointerup", los); el.addEventListener("pointercancel", los);
  el.addEventListener("keydown", function (e) {
    var d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!d) return;
    e.preventDefault(); anlauf = 0; lade(); tempo = 0; pos = Math.round(pos) + d; male();
  });
  // Erst wenn die Seite steht, den Bilderbogen holen
  function spaeter() { (window.requestIdleCallback || setTimeout)(lade, { timeout: 2500 }); }
  if (document.readyState === "complete") spaeter(); else addEventListener("load", spaeter);
  addEventListener("resize", lade);
})();
