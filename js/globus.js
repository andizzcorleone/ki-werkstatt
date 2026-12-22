// Drehbarer Punktglobus. Die Themenliste steuert ihn, ohne JavaScript bleibt sie eine normale Liste.
(function () {
  "use strict";
  var c = document.getElementById("globus"), g = c.getContext("2d"), liste = document.getElementById("themen");
  var ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches, RAD = Math.PI / 180;
  c.hidden = false; c.setAttribute("role", "img"); c.setAttribute("aria-label", "Globus mit den Orten der bisherigen Themen");
  var land = [], i; for (i = 0; i < LAND.length; i += 2) land.push(punkt(LAND[i], LAND[i + 1]));
  function punkt(lo, la) { return [Math.cos(la * RAD) * Math.sin(lo * RAD), Math.sin(la * RAD), Math.cos(la * RAD) * Math.cos(lo * RAD)]; }
  var orte = [].map.call(liste.children, function (li) {
    var o = li.dataset.ort.split(",").map(Number), b = document.createElement("button");
    b.type = "button"; while (li.firstChild && li.firstChild.nodeName !== "A") b.append(li.firstChild); li.prepend(b);
    return { lo: o[0], la: o[1], p: punkt(o[0], o[1]), b: b };
  });
  var lo = -40, la = 15, vlo = 0, ziel = null, wahl = null, groesse = 0, laeuft = false, sichtbar = true, zug = null, puls = 0, alt = 0;

  function waehle(o) {
    wahl = o; orte.forEach(function (x) { x.b.setAttribute("aria-pressed", x === o); });
    ziel = { lo: lo + ((o.lo - lo + 540) % 360 + 360) % 360 - 180, la: Math.max(-50, Math.min(50, o.la - 8)) }; vlo = 0;
    if (ruhig) { lo = ziel.lo; la = ziel.la; ziel = null; }
    start();
  }
  orte.forEach(function (o) { o.b.addEventListener("click", function () { waehle(o); }); });

  function male() {
    var r = groesse / 2, R = r * 0.94, cl = Math.cos(lo * RAD), sl = Math.sin(lo * RAD), cb = Math.cos(la * RAD), sb = Math.sin(la * RAD);
    function dreh(p) { var x = p[0] * cl - p[2] * sl, z = p[0] * sl + p[2] * cl; return [r + x * R, r - (p[1] * cb - z * sb) * R, p[1] * sb + z * cb]; }
    g.clearRect(0, 0, groesse, groesse);
    var v = g.createRadialGradient(r * 0.7, r * 0.6, r * 0.1, r, r, R); v.addColorStop(0, "#2a7484"); v.addColorStop(1, "#123f4a");
    g.fillStyle = v; g.beginPath(); g.arc(r, r, R, 0, 7); g.fill();
    g.strokeStyle = "#c9a24b"; g.lineWidth = Math.max(2, R / 70); g.stroke();
    g.fillStyle = "#d6e9ec"; var k = R / 95;
    land.forEach(function (p) { var q = dreh(p); if (q[2] < 0.04) return; g.globalAlpha = 0.3 + q[2] * 0.7; g.beginPath(); g.arc(q[0], q[1], k * (0.55 + q[2] * 0.75), 0, 7); g.fill(); });
    g.globalAlpha = 1;
    orte.forEach(function (o) {
      var q = dreh(o.p); if (q[2] < 0.02) return;
      g.fillStyle = "#f4bd2a"; g.beginPath(); g.arc(q[0], q[1], o === wahl ? k * 3.6 : k * 2.3, 0, 7); g.fill();
      if (o === wahl) { g.strokeStyle = "#f4bd2a"; g.lineWidth = 2; g.globalAlpha = 1 - puls; g.beginPath(); g.arc(q[0], q[1], k * (5 + puls * 13), 0, 7); g.stroke(); g.globalAlpha = 1; }
    });
  }
  function schritt(t) {
    var dt = Math.min(0.05, (t - alt) / 1000); alt = t; puls = (puls + dt * 0.7) % 1;
    if (!zug) {
      if (ziel) { var w = 1 - Math.exp(-dt * 4.5); lo += (ziel.lo - lo) * w; la += (ziel.la - la) * w; if (Math.abs(ziel.lo - lo) + Math.abs(ziel.la - la) < 0.05) ziel = null; }
      else if (Math.abs(vlo) > 0.5) { lo += vlo * dt; vlo *= Math.exp(-dt * 2); }
    }
    male();
    if (sichtbar && !document.hidden && !ruhig) requestAnimationFrame(schritt); else laeuft = false;
  }
  function start() { if (ruhig) { puls = 0.3; male(); return; } if (!laeuft && sichtbar) { laeuft = true; alt = performance.now(); requestAnimationFrame(schritt); } }
  function messen() { groesse = c.clientWidth; var d = Math.min(2, devicePixelRatio || 1); c.width = c.height = groesse * d; g.setTransform(d, 0, 0, d, 0, 0); male(); }
  c.addEventListener("pointerdown", function (e) { zug = { x: e.clientX, y: e.clientY, t: e.timeStamp }; ziel = null; vlo = 0; c.setPointerCapture(e.pointerId); });
  c.addEventListener("pointermove", function (e) {
    if (!zug) return; var f = 150 / groesse, dx = e.clientX - zug.x;
    lo -= dx * f; if (e.pointerType === "mouse") la = Math.max(-70, Math.min(70, la + (e.clientY - zug.y) * f));
    vlo = -dx * f / Math.max(0.008, (e.timeStamp - zug.t) / 1000); zug = { x: e.clientX, y: e.clientY, t: e.timeStamp }; if (ruhig) male();
  });
  ["pointerup", "pointercancel"].forEach(function (n) { c.addEventListener(n, function (e) { if (zug && e.timeStamp - zug.t > 80) vlo = 0; vlo = Math.max(-300, Math.min(300, vlo)); zug = null; }); });
  new ResizeObserver(messen).observe(c);
  new IntersectionObserver(function (e) { sichtbar = e[0].isIntersecting; if (sichtbar) start(); }).observe(c);
  document.addEventListener("visibilitychange", start);
  messen(); waehle(orte[0]);
})();
