// Erzeugt von quelle/bauen.py aus js/schachtel.js
// Kartenschachtel: Deckel, Boden und Karten liegen im selben 3D-Raum. Jede Pose nutzt dieselbe Folge von
// Transformationen, deshalb gleiten alle Teile ohne Sprung von einer Pose in die nächste.
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); }, EIGENE = 4;
  var NAMEN = { werkstatt: "Workshop", fernweh: "Wanderlust", nachtschicht: "Night shift", spieleabend: "Game night" };
  var raum = $("raum"), boden = raum.querySelector(".boden"), deckel = $("deckel"), moment = $("moment"), knopf = $("oeffnen");
  var karten = KARTEN.set.slice(), eigene = 0, offen = false, dran = -1;
  // Steuerung wie im Kartenprüfstand: Ziehen dreht frei um zwei Achsen, Mausrad und zwei Finger zoomen, vier feste Ansichten
  var ANSICHT = { iso: [54, -30], oben: [0, 0], vorn: [80, 0], seite: [80, -90] }, dreh = ANSICHT.iso.slice(), zoom = 1, ansicht = "iso", schraeg = true;
  var KLEIN = .6, GROSS = 2.5;

  function pose(el, x, y, z, rx, rz, hoch, s) {
    el.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px," + z.toFixed(1) + "px) rotateX(" + rx + "deg) rotateZ(" + rz.toFixed(2) + "deg) translateZ(" + hoch.toFixed(1) + "px) scale3d(" + [s, s, s].map(function (v) { return v.toFixed(4); }) + ")";
  }
  function stelle() {
    var B = raum.clientWidth, H = raum.clientHeight, breit = B > H * 1.15, n = karten.length;
    // K ist die größte Kartenhöhe. Karten werden nur verkleinert, so bleiben sie scharf.
    var K = Math.round(breit ? Math.min(H * .84, B * .62) : Math.min(H * .72, B * 1.02)), tief = K * .2;
    raum.style.setProperty("--k", K + "px");
    var zu = breit ? .88 : .8, by = breit ? H * .02 : H * .01;
    var kopf = [breit ? -B * .34 : -B * .27, breit ? H * .1 : H * .27], sD = breit ? .6 : .42;
    if (!offen) {
      zu *= zoom; pose(boden, 0, by, 0, dreh[0], dreh[1], 0, zu * .97); pose(deckel, 0, by, 0, dreh[0], dreh[1], tief * zu * .16, zu);
    } else {
      // Offen drehen sich Deckel und Boden jeweils um sich selbst, in der schrägen Ansicht liegt jeder etwas anders
      var a = schraeg ? 1 : 0;
      pose(boden, (breit ? B * .1 : B * .2) * zoom, H * (breit ? .3 : .33) * zoom, -K * .5, dreh[0] + 4 * a, dreh[1] + 6 * a, 0, (breit ? .62 : .4) * zoom);
      pose(deckel, dran < 0 ? kopf[0] * zoom : -B * .5 - K * .5, kopf[1] * zoom, -K * .4, dreh[0] - 40 * a, dreh[1] + 21 * a, 0, sD * zoom);
    }
    boden.style.opacity = dran < 0 ? 1 : 0;
    [].forEach.call($("faecher").children, function (el, i) {
      var m = i - (n - 1) / 2;
      el.style.transitionDelay = offen && dran < 0 ? .28 + i * .05 + "s" : "0s";
      if (!offen) return pose(el, 0, by, 0, dreh[0], dreh[1], (-tief * .3 + i * 2) * zu, zu * .94);
      if (dran < 0) {
        var s = breit ? .66 : .62, schritt = Math.min(K * s * .64, (B * (breit ? .62 : .84) - K * s * .72) / Math.max(1, n - 1)), kipp = Math.min(breit ? 6 : 5, 30 / n);
        return pose(el, ((breit ? B * .14 : 0) + m * schritt) * zoom, (-H * (breit ? .07 : .1) + m * m * K * .012) * zoom, i * 3, 0, m * kipp, 0, s * zoom);
      }
      if (i === dran) return pose(el, breit ? -B * .23 : 0, breit ? 0 : -H * .11, K * .02, 0, 0, 0, 1);
      var r = i > dran ? i - 1 : i, q = r - (n - 2) / 2, ks = breit ? .25 : .2, weite = Math.min(K * ks * .8, (breit ? B * .44 : B * .98) / Math.max(1, n - 1));
      pose(el, (breit ? B * .25 : 0) + q * weite, H * (breit ? .35 : .41), 0, 0, 0, 0, ks);
    });
  }
  function zeige() {
    knopf.textContent = !offen ? "Open the box" : dran < 0 ? "Close" : "Back to the fan"; knopf.setAttribute("aria-expanded", offen);
    [].forEach.call($("faecher").children, function (el, i) { el.tabIndex = offen ? 0 : -1; el.setAttribute("aria-hidden", !offen); el.classList.toggle("dran", i === dran); el.setAttribute("aria-pressed", i === dran); });
    $("schachtel").classList.toggle("offen", offen); $("schachtel").classList.toggle("nah", dran >= 0);
    moment.hidden = dran < 0;
    [].forEach.call($("ansichten").children, function (b) { b.setAttribute("aria-pressed", b.dataset.ansicht === ansicht); });
    if (dran >= 0) {
      var k = karten[dran]; moment.querySelector("small").textContent = k.moment ? "The real moment" : "Your card";
      moment.querySelector("h2").textContent = k.name || "No name"; moment.querySelector("p").textContent = k.moment || "It now sits in the box with the others until you close the page.";
      KARTEN.zerlege(k);
    }
    stelle();
  }
  function baue() {
    $("faecher").textContent = "";
    karten.forEach(function (k, i) {
      var b = document.createElement("button"); b.type = "button"; b.className = "spielkarte"; b.innerHTML = KARTEN.zeichne(k); b.setAttribute("aria-label", "View the card “" + k.name + "”");
      b.addEventListener("click", function () { if (offen) { dran = dran === i ? -1 : i; zeige(); } }); $("faecher").append(b);
    });
  }
  function nimmDeckel(id) {
    deckel.dataset.deckel = id; var db = deckel.querySelector("img"), dq = "../bilder/karten/deckel-" + id; if (!db.src.endsWith(dq + ".webp")) { db.srcset = dq + "-480.webp 480w, " + dq + ".webp 720w"; db.src = dq + ".webp"; }
    deckel.querySelector(".w-oben b").textContent = deckel.querySelector(".w-links b").textContent = deckel.querySelector(".w-rechts b").textContent = NAMEN[id];
  }
  function hin(id) { $(id).scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }

  // Feste Ansicht auf dem kürzesten Weg anfahren, auch nach mehreren Umdrehungen
  function blick(name) {
    var z = ANSICHT[name]; ansicht = name; schraeg = name === "iso"; if (schraeg) zoom = 1;
    dreh = z.map(function (v, i) { return v + 360 * Math.round((dreh[i] - v) / 360); }); zeige();
  }
  function frei() { ansicht = ""; $("griff").classList.add("weg"); }
  function zoome(z) { zoom = Math.max(KLEIN, Math.min(GROSS, z)); frei(); zeige(); }
  function klappe() { offen = !offen; dran = -1; blick("iso"); }

  var finger = new Map(), start = null, gezogen = false;
  function abstand() { var p = Array.from(finger.values()); return Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) || 1; }
  function neuerGriff() { var p = Array.from(finger.values()); start = p.length === 1 ? { x: p[0][0], y: p[0][1], d: dreh.slice() } : p.length === 2 ? { ab: abstand(), z: zoom } : null; }
  raum.addEventListener("pointerdown", function (e) {
    if (!finger.size) gezogen = false;
    if (dran >= 0 || e.button || e.target.closest(".ansichten")) return;
    finger.set(e.pointerId, [e.clientX, e.clientY]); neuerGriff();
  });
  raum.addEventListener("pointermove", function (e) {
    if (!finger.has(e.pointerId) || !start) return;
    finger.set(e.pointerId, [e.clientX, e.clientY]);
    if (start.ab) { gezogen = true; raum.classList.add("zieht"); return zoome(start.z * abstand() / start.ab); }
    var dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (!gezogen) { // erst ab ein paar Pixeln ist es ein Ziehen, vorher bleibt es ein Tippen auf Karte oder Deckel
      if (Math.hypot(dx, dy) < 6) return;
      gezogen = true; raum.setPointerCapture(e.pointerId); raum.classList.add("zieht"); frei(); start.x = e.clientX; start.y = e.clientY; return zeige();
    }
    dreh = [start.d[0] - dy * .5, start.d[1] + dx * .5]; stelle();
  });
  function lasse(e) { if (!finger.delete(e.pointerId)) return; neuerGriff(); if (!finger.size) raum.classList.remove("zieht"); }
  ["pointerup", "pointercancel"].forEach(function (n) { window.addEventListener(n, lasse); });
  raum.addEventListener("click", function (e) { if (gezogen) { e.stopPropagation(); e.preventDefault(); gezogen = false; } }, true);
  // An den Grenzen des Zooms scrollt das Mausrad die Seite weiter
  raum.addEventListener("wheel", function (e) {
    if (dran >= 0 || !e.deltaY) return;
    var z = Math.max(KLEIN, Math.min(GROSS, zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1))); if (z === zoom) return;
    e.preventDefault(); zoome(z);
  }, { passive: false });
  raum.addEventListener("keydown", function (e) {
    if (e.target !== raum || dran >= 0) return;
    var d = { ArrowLeft: [0, -10], ArrowRight: [0, 10], ArrowUp: [10, 0], ArrowDown: [-10, 0] }[e.key];
    if (d) { dreh = [dreh[0] + d[0], dreh[1] + d[1]]; frei(); zeige(); }
    else if (e.key === "+" || e.key === "-") zoome(zoom * (e.key === "+" ? 1.1 : 1 / 1.1));
    else if (e.key === "0") blick("iso"); else return;
    e.preventDefault();
  });
  $("ansichten").addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) { $("griff").classList.add("weg"); blick(b.dataset.ansicht); } });

  knopf.addEventListener("click", function () { if (dran >= 0) { dran = -1; zeige(); } else klappe(); if (raum.getBoundingClientRect().top < 0) hin("schachtel"); });
  deckel.addEventListener("click", klappe);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && dran >= 0) { var el = $("faecher").children[dran]; dran = -1; zeige(); el.focus({ preventScroll: true }); } });
  document.querySelectorAll('input[name="deckel"]').forEach(function (i) { i.addEventListener("change", function () { nimmDeckel(i.value); }); if (i.checked) nimmDeckel(i.value); });
  $("m-zerlegen").addEventListener("click", function () { hin("zerlegt"); });
  $("m-umbauen").addEventListener("click", function () { KARTEN.laden(karten[dran]); hin("formular"); });
  // Eine eigene Karte wandert in die Schachtel, ab der fünften ersetzt sie die älteste eigene
  document.addEventListener("einlegen", function (e) {
    var k = e.detail; delete k.moment;
    if (eigene === EIGENE) karten.splice(KARTEN.set.length, 1); else eigene++;
    karten.push(k); offen = false; dran = -1; baue(); blick("iso"); hin("schachtel");
    setTimeout(function () { offen = true; zeige(); setTimeout(function () { dran = karten.length - 1; zeige(); }, 1300); }, 700);
  });
  new ResizeObserver(stelle).observe(raum);
  baue(); zeige(); requestAnimationFrame(function () { requestAnimationFrame(function () { $("schachtel").classList.add("bereit"); }); });
})();
