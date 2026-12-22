// Lässt Elemente mit der Klasse "neigt" dem Zeiger folgen. Nur mit Maus und ohne reduzierte Bewegung.
(function () {
  "use strict";
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  document.querySelectorAll(".neigt").forEach(function (el) {
    function setze(px, py) {
      el.style.setProperty("--kx", (-py * 18).toFixed(1) + "deg"); el.style.setProperty("--ky", (px * 22).toFixed(1) + "deg");
      el.style.setProperty("--gx", ((px + 0.5) * 100).toFixed(0) + "%"); el.style.setProperty("--gy", ((py + 0.5) * 100).toFixed(0) + "%");
    }
    el.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse") return;
      var b = el.getBoundingClientRect(); setze((e.clientX - b.left) / b.width - 0.5, (e.clientY - b.top) / b.height - 0.5);
    });
    el.addEventListener("pointerleave", function () { setze(0, 0); });
  });
})();
