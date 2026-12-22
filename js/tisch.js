// Kartentisch: Karten ziehen, werfen und neu austeilen. Schmal als Stapel zum Wischen.
(function () {
  "use strict";
  var tisch = document.getElementById("tisch"), hand = document.getElementById("hand");
  var ruhig = matchMedia("(prefers-reduced-motion: reduce)"), schmal = matchMedia("(max-width: 51.99rem)");
  var naechste = document.getElementById("naechste"), neu = document.getElementById("aufraeumen"), hilfe = document.getElementById("tisch-hilfe");
  var karten = [].map.call(hand.children, function (el, i) {
    return { el: el, i: i, x: 0, y: 0, r: 0, s: 1, kx: 0, ky: 0, vx: 0, vy: 0, vr: 0, z: { x: 0, y: 0, r: 0, s: 1, kx: 0, ky: 0 }, frei: false, warte: 0 };
  });
  var folge = karten.slice(), ebene = 10, laeuft = false, zuletzt = 0, griff = null;

  function ruhelage(k) {
    var p = schmal.matches ? folge.indexOf(k) : k.i;
    if (schmal.matches) return { x: p * 5, y: -p * 11, r: p ? (p % 2 ? 2.5 : -2) : 0, s: 1 - p * 0.045, kx: 0, ky: 0 };
    var m = k.i - (karten.length - 1) / 2; // Fächer: außen stärker gedreht und tiefer
    return { x: 0, y: m * m * 7 - 6, r: m * 3.3, s: 1, kx: 0, ky: 0 };
  }
  function ordne() {
    folge.forEach(function (k, p) {
      k.z = ruhelage(k); k.frei = false;
      if (schmal.matches) { k.el.style.zIndex = 10 - p; k.el.tabIndex = p ? -1 : 0; k.el.setAttribute("aria-hidden", p ? "true" : "false"); }
      else { k.el.style.zIndex = k.i + 1; k.el.removeAttribute("tabindex"); k.el.removeAttribute("aria-hidden"); }
    });
    naechste.hidden = !schmal.matches; neu.hidden = true;
    hilfe.textContent = schmal.matches ? "Wischen zum Blättern, tippen zum Öffnen" : "Du kannst die Karten ziehen und werfen";
    start();
  }
  function male(k) {
    k.el.style.transform = "translate3d(" + k.x.toFixed(2) + "px," + k.y.toFixed(2) + "px,0) rotate(" + k.r.toFixed(2) + "deg) rotateX(" + k.kx.toFixed(2) + "deg) rotateY(" + k.ky.toFixed(2) + "deg) scale(" + k.s.toFixed(4) + ")";
  }
  function start() {
    if (ruhig.matches) { karten.forEach(function (k) { if (!k.frei && !(griff && griff.k === k)) Object.assign(k, k.z); k.vx = k.vy = k.vr = 0; male(k); }); return; }
    if (!laeuft) { laeuft = true; zuletzt = performance.now(); requestAnimationFrame(schritt); }
  }
  function grenzen(k) {
    var l = hand.offsetLeft + k.el.offsetLeft, o = hand.offsetTop + k.el.offsetTop;
    return { l: -l + 8, r: tisch.clientWidth - l - k.el.offsetWidth - 8, o: -o + 8, u: tisch.clientHeight - o - k.el.offsetHeight - 8 };
  }
  function schritt(t) {
    var dt = Math.min(0.032, (t - zuletzt) / 1000) || 0.016, aktiv = !!griff; zuletzt = t;
    karten.forEach(function (k) {
      if (k.warte > 0) { k.warte -= dt; aktiv = true; return; }
      var w = 1 - Math.exp(-dt * 14);
      k.kx += (k.z.kx - k.kx) * w; k.ky += (k.z.ky - k.ky) * w; k.s += (k.z.s - k.s) * w;
      if (griff && griff.k === k) { k.r += (Math.max(-14, Math.min(14, griff.vx * 0.012)) - k.r) * w; }
      else if (k.frei) {
        var b = Math.exp(-dt * 2.6), g = grenzen(k);
        k.x += k.vx * dt; k.y += k.vy * dt; k.r += k.vr * dt; k.vx *= b; k.vy *= b; k.vr *= b;
        if (k.x < g.l || k.x > g.r) { k.x = Math.max(g.l, Math.min(g.r, k.x)); k.vx *= -0.55; k.vr *= -0.8; }
        if (k.y < g.o || k.y > g.u) { k.y = Math.max(g.o, Math.min(g.u, k.y)); k.vy *= -0.55; k.vr *= -0.8; }
      } else {
        // Feder zurück in die Ruhelage
        k.vx += ((k.z.x - k.x) * 150 - k.vx * 19) * dt; k.vy += ((k.z.y - k.y) * 150 - k.vy * 19) * dt; k.vr += ((k.z.r - k.r) * 150 - k.vr * 19) * dt;
        k.x += k.vx * dt; k.y += k.vy * dt; k.r += k.vr * dt;
      }
      male(k);
      var rest = Math.abs(k.vx) + Math.abs(k.vy) + Math.abs(k.vr) + Math.abs(k.z.kx - k.kx) + Math.abs(k.z.ky - k.ky) + Math.abs(k.z.s - k.s) * 50;
      if (!k.frei) rest += Math.abs(k.z.x - k.x) + Math.abs(k.z.y - k.y);
      if (rest > 0.4) aktiv = true;
    });
    if (aktiv) requestAnimationFrame(schritt); else laeuft = false;
  }
  // Karten kommen verdeckt auf den Tisch und drehen sich um, sobald sie liegen
  function umdrehen(k, s) {
    clearTimeout(k.wende); k.el.classList.add("verdeckt");
    k.wende = setTimeout(function () { k.el.classList.remove("verdeckt"); }, s * 1000);
  }
  function austeilen() {
    ordne();
    if (ruhig.matches) return;
    folge.forEach(function (k, p) {
      var m = tisch.clientWidth / 2 - hand.offsetLeft - k.el.offsetLeft - k.el.offsetWidth / 2;
      k.x = schmal.matches ? 0 : m; k.y = tisch.clientHeight; k.r = (k.i - (karten.length - 1) / 2) * 24; k.vx = k.vy = k.vr = 0;
      k.warte = (schmal.matches ? karten.length - 1 - p : p) * 0.09; male(k);
      umdrehen(k, schmal.matches ? 0.75 : 0.7 + p * 0.16);
    });
    start();
  }
  function blaettern(richtung) {
    var k = folge.shift(); folge.push(k);
    ordne();
    if (!ruhig.matches) { k.vx = richtung * 1500; k.vr = richtung * 60; }
    start();
  }

  karten.forEach(function (k) {
    var el = k.el; el.draggable = false;
    el.addEventListener("pointerdown", function (e) {
      if (e.button || (schmal.matches && folge[0] !== k)) return;
      griff = { k: k, id: e.pointerId, sx: e.clientX, sy: e.clientY, x: k.x, y: k.y, vx: 0, vy: 0, lx: e.clientX, ly: e.clientY, t: e.timeStamp, weit: false };
    });
    el.addEventListener("pointermove", function (e) {
      if (griff && griff.k === k && griff.id === e.pointerId) {
        var dx = e.clientX - griff.sx, dy = e.clientY - griff.sy, dt = Math.max(1, e.timeStamp - griff.t) / 1000;
        if (!griff.weit && Math.hypot(dx, dy) > 7) {
          griff.weit = true; el.setPointerCapture(e.pointerId); el.classList.add("gezogen");
          if (!schmal.matches) el.style.zIndex = ++ebene;
          k.z.s = 1.05; k.z.kx = k.z.ky = 0;
        }
        if (griff.weit) {
          griff.vx = griff.vx * 0.6 + (e.clientX - griff.lx) / dt * 0.4; griff.vy = griff.vy * 0.6 + (e.clientY - griff.ly) / dt * 0.4;
          k.x = griff.x + dx; k.y = griff.y + (schmal.matches ? dy * 0.15 : dy); male(k); start();
        }
        griff.lx = e.clientX; griff.ly = e.clientY; griff.t = e.timeStamp;
        return;
      }
      if (e.pointerType !== "mouse" || ruhig.matches || (schmal.matches && folge[0] !== k)) return;
      // Neigung zum Mauszeiger
      var b = el.getBoundingClientRect(), px = (e.clientX - b.left) / b.width - 0.5, py = (e.clientY - b.top) / b.height - 0.5;
      k.z.ky = px * 20; k.z.kx = -py * 16; k.z.s = 1.04;
      el.style.setProperty("--gx", (px + 0.5) * 100 + "%"); el.style.setProperty("--gy", (py + 0.5) * 100 + "%");
      start();
    });
    el.addEventListener("pointerleave", function () { if (!griff || griff.k !== k) { var z = ruhelage(k); k.z.kx = k.z.ky = 0; k.z.s = z.s; start(); } });
    function los(e) {
      if (!griff || griff.k !== k || griff.id !== e.pointerId) return;
      var g = griff; griff = null; el.classList.remove("gezogen");
      if (!g.weit) return;
      k.gezogenBis = performance.now() + 80; k.z.s = ruhelage(k).s;
      if (e.timeStamp - g.t > 90) g.vx = g.vy = 0;
      if (schmal.matches) {
        var dx = k.x - g.x;
        if (e.type === "pointerup" && (Math.abs(dx) > 70 || Math.abs(g.vx) > 450)) blaettern(Math.sign(dx) || 1); else { k.vx = g.vx; start(); }
      } else {
        k.frei = true; k.vx = ruhig.matches ? 0 : g.vx; k.vy = ruhig.matches ? 0 : g.vy; k.vr = ruhig.matches ? 0 : Math.max(-220, Math.min(220, g.vx * 0.09));
        neu.hidden = false; start();
      }
    }
    el.addEventListener("pointerup", los); el.addEventListener("pointercancel", los);
    el.addEventListener("click", function (e) { if (k.gezogenBis > performance.now() || (schmal.matches && folge[0] !== k)) e.preventDefault(); });
    el.addEventListener("focus", function () { if (!schmal.matches && el.matches(":focus-visible")) el.style.zIndex = ++ebene; });
  });
  naechste.addEventListener("click", function () { blaettern(1); });
  neu.addEventListener("click", function () { ebene = 10; austeilen(); });
  schmal.addEventListener("change", ordne);
  var warte; addEventListener("resize", function () { clearTimeout(warte); warte = setTimeout(function () { if (!schmal.matches && !neu.hidden) ordne(); }, 150); });
  // Beim Zurückkommen liegen die Karten schon, damit die Seite in ihre Karte zurückklappt
  if (window.ZURUECK) { if (schmal.matches) { var von = navigation.activation.from.url; karten.forEach(function (k) { if (new URL(k.el.href).pathname === new URL(von).pathname) { folge.splice(folge.indexOf(k), 1); folge.unshift(k); } }); } ordne(); karten.forEach(function (k) { Object.assign(k, k.z); male(k); }); }
  else austeilen();
})();
