// Röntgenblick: Am Zeiger scheint unter dem Kupferstich die gemalte Fassung durch. Am Handy zeigt sie der Finger.
(function () {
  "use strict";
  var offen = null;
  function zu() { if (offen) offen.classList.remove("blick"); offen = null; }
  function zeige(e) {
    var m = e.target.closest && e.target.closest(".motiv");
    if (!m) { if (!document.querySelector(".gezogen")) zu(); return; } // beim Ziehen wandert die Linse mit der Karte
    if (m !== e.target || m.closest(".verdeckt")) return;
    if (offen !== m) { zu(); offen = m; m.classList.add("blick"); }
    // offset rechnet im Bild selbst, auch wenn die Karte gedreht oder geneigt ist
    m.style.setProperty("--mx", e.offsetX + "px"); m.style.setProperty("--my", e.offsetY + "px");
  }
  document.addEventListener("pointermove", function (e) { if (e.pointerType === "mouse" || offen) zeige(e); });
  document.addEventListener("pointerdown", zeige);
  document.addEventListener("pointerup", function (e) { if (e.pointerType !== "mouse") zu(); });
  document.addEventListener("pointercancel", zu);
  document.documentElement.addEventListener("pointerleave", zu);
})();
