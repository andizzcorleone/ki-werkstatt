// Kartenschachtel: Deckel, Boden und Karten liegen im selben 3D-Raum. Jede Pose nutzt dieselbe Folge von
// Transformationen, deshalb gleiten alle Teile ohne Sprung von einer Pose in die nächste.
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); }, EIGENE = 4;
  var NAMEN = { werkstatt: "Werkstatt", fernweh: "Fernweh", nachtschicht: "Nachtschicht", spieleabend: "Spieleabend" };
  var raum = $("raum"), boden = raum.querySelector(".boden"), deckel = $("deckel"), moment = $("moment"), knopf = $("oeffnen");
  var karten = KARTEN.set.slice(), eigene = 0, offen = false, dran = -1;

  function pose(el, x, y, z, rx, rz, hoch, s) {
    el.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px," + z.toFixed(1) + "px) rotateX(" + rx + "deg) rotateZ(" + rz.toFixed(2) + "deg) translateZ(" + hoch.toFixed(1) + "px) scale3d(" + [s, s, s].map(function (v) { return v.toFixed(4); }) + ")";
  }
  function stelle() {
    var B = raum.clientWidth, H = raum.clientHeight, breit = B > H * 1.15, n = karten.length;
    // K ist die größte Kartenhöhe. Karten werden nur verkleinert, so bleiben sie scharf.
    var K = Math.round(breit ? Math.min(H * .84, B * .62) : Math.min(H * .72, B * 1.02)), tief = K * .2;
    raum.style.setProperty("--k", K + "px");
    var zu = breit ? .92 : .8, by = breit ? H * .02 : H * .01;
    var kopf = [breit ? -B * .34 : -B * .27, breit ? H * .1 : H * .27], sD = breit ? .6 : .42;
    if (!offen) {
      pose(boden, 0, by, 0, 54, -30, 0, zu); pose(deckel, 0, by, 0, 54, -30, tief * zu * .16, zu);
    } else {
      pose(boden, breit ? B * .1 : B * .2, H * (breit ? .3 : .33), -K * .5, 58, -24, 0, breit ? .62 : .4);
      pose(deckel, dran < 0 ? kopf[0] : -B * .5 - K * .5, kopf[1], -K * .4, 14, -9, 0, sD);
    }
    boden.style.opacity = dran < 0 ? 1 : 0;
    [].forEach.call($("faecher").children, function (el, i) {
      var m = i - (n - 1) / 2;
      el.style.transitionDelay = offen && dran < 0 ? .28 + i * .05 + "s" : "0s";
      if (!offen) return pose(el, 0, by, 0, 54, -30, (-tief * .3 + i * 2) * zu, zu * .94);
      if (dran < 0) {
        var s = breit ? .66 : .62, schritt = Math.min(K * s * .64, (B * (breit ? .62 : .84) - K * s * .72) / Math.max(1, n - 1)), dreh = Math.min(breit ? 6 : 5, 30 / n);
        return pose(el, (breit ? B * .14 : 0) + m * schritt, -H * (breit ? .07 : .1) + m * m * K * .012, i * 3, 0, m * dreh, 0, s);
      }
      if (i === dran) return pose(el, breit ? -B * .23 : 0, breit ? 0 : -H * .11, K * .02, 0, 0, 0, 1);
      var r = i > dran ? i - 1 : i, q = r - (n - 2) / 2, ks = breit ? .25 : .2, weite = Math.min(K * ks * .8, (breit ? B * .44 : B * .98) / Math.max(1, n - 1));
      pose(el, (breit ? B * .25 : 0) + q * weite, H * (breit ? .35 : .41), 0, 0, 0, 0, ks);
    });
  }
  function zeige() {
    knopf.textContent = !offen ? "Schachtel öffnen" : dran < 0 ? "Schließen" : "Zurück zum Fächer"; knopf.setAttribute("aria-expanded", offen);
    [].forEach.call($("faecher").children, function (el, i) { el.tabIndex = offen ? 0 : -1; el.setAttribute("aria-hidden", !offen); el.classList.toggle("dran", i === dran); el.setAttribute("aria-pressed", i === dran); });
    $("schachtel").classList.toggle("offen", offen); $("schachtel").classList.toggle("nah", dran >= 0);
    moment.hidden = dran < 0;
    if (dran >= 0) {
      var k = karten[dran]; moment.querySelector("small").textContent = k.moment ? "Der echte Moment" : "Deine Karte";
      moment.querySelector("h2").textContent = k.name || "Ohne Namen"; moment.querySelector("p").textContent = k.moment || "Sie liegt jetzt bei den anderen in der Schachtel, bis du die Seite schließt.";
      KARTEN.zerlege(k);
    }
    stelle();
  }
  function baue() {
    $("faecher").textContent = "";
    karten.forEach(function (k, i) {
      var b = document.createElement("button"); b.type = "button"; b.className = "spielkarte"; b.innerHTML = KARTEN.zeichne(k); b.setAttribute("aria-label", "Karte „" + k.name + "“ ansehen");
      b.addEventListener("click", function () { if (offen) { dran = dran === i ? -1 : i; zeige(); } }); $("faecher").append(b);
    });
  }
  function nimmDeckel(id) {
    deckel.dataset.deckel = id; deckel.querySelector("img").src = "bilder/karten/deckel-" + id + ".webp";
    deckel.querySelector(".oben b").textContent = deckel.querySelector(".links b").textContent = NAMEN[id];
  }
  function hin(id) { $(id).scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }

  knopf.addEventListener("click", function () { if (dran >= 0) dran = -1; else offen = !offen; zeige(); if (raum.getBoundingClientRect().top < 0) hin("schachtel"); });
  deckel.addEventListener("click", function () { offen = !offen; dran = -1; zeige(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && dran >= 0) { var el = $("faecher").children[dran]; dran = -1; zeige(); el.focus({ preventScroll: true }); } });
  document.querySelectorAll('input[name="deckel"]').forEach(function (i) { i.addEventListener("change", function () { nimmDeckel(i.value); }); if (i.checked) nimmDeckel(i.value); });
  $("m-zerlegen").addEventListener("click", function () { hin("zerlegt"); });
  $("m-umbauen").addEventListener("click", function () { KARTEN.laden(karten[dran]); hin("formular"); });
  // Eine eigene Karte wandert in die Schachtel, ab der fünften ersetzt sie die älteste eigene
  document.addEventListener("einlegen", function (e) {
    var k = e.detail; delete k.moment;
    if (eigene === EIGENE) karten.splice(KARTEN.set.length, 1); else eigene++;
    karten.push(k); offen = false; dran = -1; baue(); zeige(); hin("schachtel");
    setTimeout(function () { offen = true; zeige(); setTimeout(function () { dran = karten.length - 1; zeige(); }, 1300); }, 700);
  });
  new ResizeObserver(stelle).observe(raum);
  baue(); zeige(); requestAnimationFrame(function () { requestAnimationFrame(function () { $("schachtel").classList.add("bereit"); }); });
})();
