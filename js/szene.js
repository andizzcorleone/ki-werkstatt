// Scroll-Szenen: Beim Scrollen kippt ein Stapel in den Raum und zieht sich in seine Schichten auseinander.
// Ohne JavaScript oder mit reduzierter Bewegung bleiben Bild und Texte als normale Abschnitte stehen.
(function () {
  "use strict";
  // Folgenwahl: tauscht Texte und Karten, der Globus oben geht mit (Ereignis "folge"). Die Wahl überlebt den Rückweg aus dem Atlas.
  var wahl = [].slice.call(document.querySelectorAll(".folgen-wahl button"));
  function zeige(id) {
    if (!wahl.some(function (b) { return b.dataset.folge === id; })) return;
    wahl.forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.folge === id); });
    [].forEach.call(document.querySelectorAll(".szene [data-folge]:not(button)"), function (el) { el.hidden = el.dataset.folge !== id; });
    history.replaceState({ folge: id }, "");
  }
  function melde(id) { document.dispatchEvent(new CustomEvent("folge", { detail: id })); }
  if (wahl.length) {
    wahl[0].parentNode.hidden = false;
    document.addEventListener("folge", function (e) { zeige(e.detail); });
    wahl.forEach(function (b) { b.addEventListener("click", function () { melde(b.dataset.folge); }); });
    if (history.state && history.state.folge) melde(history.state.folge);
  }
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  function weich(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }
  document.querySelectorAll(".szene").forEach(function (szene) {
    var stapel, schichten, schritte;
    // Eine Szene kann mehrere Stapel enthalten (Weltlage: einer je Folge), sichtbar ist immer einer
    function nimm() {
      stapel = szene.querySelector(".stapel:not([hidden])"); schichten = [].slice.call(stapel.querySelectorAll(".schicht")); schritte = [].slice.call(szene.querySelector(".szene-schritte:not([hidden])").children);
    }
    nimm();
    var n = schichten.length, zusammen = szene.dataset.schluss === "zusammen", hebung = schichten.map(function () { return 0; }), stand = -1, wartet = false;
    var AB = 0.12, BIS = zusammen ? 0.84 : 0.97; // Anteil des Scrollwegs, in dem die Schichten einzeln dran sind
    var bild = szene.querySelector(".szene-bild"), oben = function () { return parseFloat(getComputedStyle(bild).top) || 0; }; // so weit unter dem Fensterrand bleibt die Szene stehen (Kopfzeile)
    szene.classList.add("aktiv"); szene.style.setProperty("--n", n);
    function male() {
      wartet = false;
      var b = szene.getBoundingClientRect(), o = oben(), weg = b.height - innerHeight + o, p = Math.max(0, Math.min(1, (o - b.top) / weg));
      var auf = weich(p / AB) * (zusammen ? 1 - weich((p - BIS) / (1 - BIS - 0.03)) : 1), i = Math.max(0, Math.min(n - 1, Math.floor((p - AB) / (BIS - AB) * n)));
      var hoch = stapel.clientHeight, luecke = hoch * (zusammen ? 0.17 : 0.3) * auf;
      stapel.style.transform = "rotateX(" + 56 * auf + "deg) rotateZ(" + -32 * auf + "deg) scale(" + (1 - (zusammen ? 0.12 : 0.24) * auf) + ")";
      schichten.forEach(function (s, k) {
        // Die aktive Schicht rückt weich nach vorn, die anderen treten zurück
        var lokal = (p - AB) / (BIS - AB) * n - k, dran = weich((lokal + 0.15) / 0.3) * (k === n - 1 ? 1 : 1 - weich((lokal - 0.85) / 0.3));
        hebung[k] = dran * auf;
        s.style.transform = "translate3d(" + -hoch * 0.12 * hebung[k] + "px," + hoch * 0.1 * hebung[k] + "px," + (k - (n - 1) / 2) * luecke + "px)";
        // Die Spielkarte beginnt vollständig, die Landkarte beginnt allein und die übrigen Ebenen lösen sich aus ihr
        s.style.opacity = (zusammen || k === 0 ? 1 : auf) * (1 - 0.62 * auf * (1 - dran));
        if (!zusammen) s.style.setProperty("--schrift", k === 0 ? Math.max(dran, 1 - auf) : dran); // nur die aktive Ebene ist beschriftet
      });
      szene.style.setProperty("--p", p.toFixed(3));
      if (i !== stand) { stand = i; schichten.forEach(function (s, k) { s.classList.toggle("dran", k === i); }); schritte.forEach(function (li, k) { li.classList.toggle("dran", k === i); if (k === i) li.firstElementChild.setAttribute("aria-current", "step"); else li.firstElementChild.removeAttribute("aria-current"); }); }
    }
    function plane() { if (!wartet) { wartet = true; requestAnimationFrame(male); } }
    [].forEach.call(szene.querySelectorAll(".szene-schritte"), function (ol) { [].forEach.call(ol.children, function (li, k) {
      li.firstElementChild.addEventListener("click", function () {
        var b = szene.getBoundingClientRect(), h = oben(), weg = b.height - innerHeight + h;
        scrollTo({ top: scrollY + b.top - h + weg * (AB + (BIS - AB) * (k + 0.5) / n), behavior: "smooth" });
      });
    }); });
    document.addEventListener("folge", function () { nimm(); stand = -1; male(); });
    addEventListener("scroll", plane, { passive: true }); addEventListener("resize", plane); male();
  });
})();
