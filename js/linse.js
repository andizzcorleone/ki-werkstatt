// Röntgenblick: Am Zeiger scheint unter dem Kupferstich die gemalte Fassung durch. Am Handy zeigt sie der Finger.
(function () {
  "use strict";
  var offen = null;
  // Die gemalten Bilder holt erst der Zeiger: die Maus alle sichtbaren auf einmal, der Finger nur das berührte
  function hole(bilder) { [].forEach.call(bilder, function (b) { if (b.offsetParent) { b.src = b.dataset.src; b.removeAttribute("data-src"); } }); }
  function zu() { if (offen) offen.classList.remove("blick"); offen = null; }
  function zeige(e) {
    var m = e.target.closest && e.target.closest(".motiv");
    if (!m) { if (!document.querySelector(".gezogen")) zu(); return; } // beim Ziehen wandert die Linse mit der Karte
    if (m !== e.target || m.closest(".verdeckt")) return;
    if (offen !== m) { zu(); offen = m; m.classList.add("blick"); }
    // offset rechnet im Bild selbst, auch wenn die Karte gedreht oder geneigt ist
    m.style.setProperty("--mx", e.offsetX + "px"); m.style.setProperty("--my", e.offsetY + "px");
  }
  document.addEventListener("pointermove", function (e) { if (e.pointerType === "mouse") hole(document.querySelectorAll(".gemalt[data-src]")); if (e.pointerType === "mouse" || offen) zeige(e); });
  document.addEventListener("pointerdown", function (e) { var m = e.target.closest && e.target.closest(".motiv, .karte"); if (m) hole(m.querySelectorAll(".gemalt[data-src]")); zeige(e); });
  document.addEventListener("pointerup", function (e) { if (e.pointerType !== "mouse") zu(); });
  document.addEventListener("pointercancel", zu);
  document.documentElement.addEventListener("pointerleave", zu);
})();
