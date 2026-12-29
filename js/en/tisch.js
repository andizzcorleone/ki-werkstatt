// Erzeugt von quelle/bauen.py aus js/tisch.js
// Kartentisch: Karten ziehen, werfen und neu austeilen. Ihre Plätze gibt das Raster in css/stil.css vor, je Bereich zwei Karten.
// Die letzte Karte wartet neben dem Tisch. Sie kommt nur für das Kartenhaus dazu. Schmal werden Karten nicht gezogen, dort scrollt der Finger.
(function () {
  "use strict";
  var tisch = document.getElementById("tisch"), hand = document.getElementById("hand");
  var ruhig = matchMedia("(prefers-reduced-motion: reduce)"), schmal = matchMedia("(max-width: 51.99rem)");
  var neu = document.getElementById("aufraeumen"), hilfe = document.getElementById("tisch-hilfe");
  var karten = [].map.call(hand.querySelectorAll(".karte"), function (el, i) {
    return { el: el, i: i, x: 0, y: 0, r: 0, s: 1, kx: 0, ky: 0, vx: 0, vy: 0, vr: 0, z: { x: 0, y: 0, r: 0, s: 1, kx: 0, ky: 0 }, frei: false, warte: 0, seite: 1 };
  });
  var PLAETZE = karten.length - 1, ebene = 10, laeuft = false, zuletzt = 0, griff = null, haus = null, halten = 0;
  function links(k) { return hand.offsetLeft + k.el.offsetLeft; }
  // seite 0 liegt auf dem Tisch, 1 wartet rechts außerhalb. Innen stehen die Karten eines Bereichs leicht zueinander gedreht
  function ruhelage(k) {
    if (k.seite) return { x: tisch.clientWidth - links(k) + k.el.offsetWidth * 0.3, y: 0, r: 9, s: 1, kx: 0, ky: 0 };
    return { x: 0, y: 0, r: (k.i % 2 ? 1 : -1) * (schmal.matches ? 0.7 : 1.6), s: 1, kx: 0, ky: 0 };
  }
  // Legt jede Karte auf ihren Platz
  function ordne() {
    hausWeg();
    karten.forEach(function (k) {
      k.seite = k.i < PLAETZE ? 0 : 1; k.z = ruhelage(k); k.frei = k.wurf = false; k.stapel = null; k.el.inert = !!k.seite; k.el.style.zIndex = k.seite ? 0 : k.i + 1;
    });
    neu.hidden = true; hilfe.textContent = schmal.matches ? "" : "You can drag and throw the cards"; start();
  }
  function male(k) {
    k.el.style.transform = "translate3d(" + k.x.toFixed(2) + "px," + k.y.toFixed(2) + "px,0) rotate(" + k.r.toFixed(2) + "deg) rotateX(" + k.kx.toFixed(2) + "deg) rotateY(" + k.ky.toFixed(2) + "deg) scale(" + k.s.toFixed(4) + ")";
  }
  function start() {
    if (haus) return;
    if (ruhig.matches) { karten.forEach(function (k) { if (!k.frei && !(griff && griff.k === k)) Object.assign(k, k.z); k.vx = k.vy = k.vr = 0; male(k); }); return; }
    if (!laeuft) { laeuft = true; zuletzt = performance.now(); requestAnimationFrame(schritt); }
  }
  function grenzen(k) {
    var l = hand.offsetLeft + k.el.offsetLeft, o = hand.offsetTop + k.el.offsetTop;
    return { l: -l + 8, r: tisch.clientWidth - l - k.el.offsetWidth - 8, o: -o + 8, u: tisch.clientHeight - o - k.el.offsetHeight - 8 };
  }
  function schritt(t) {
    if (haus) { laeuft = false; return; }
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
      if (k.wurf && Math.abs(k.vx) + Math.abs(k.vy) < 90) { k.wurf = false; stapeln(k); }
      male(k);
      var rest = Math.abs(k.vx) + Math.abs(k.vy) + Math.abs(k.vr) + Math.abs(k.z.kx - k.kx) + Math.abs(k.z.ky - k.ky) + Math.abs(k.z.s - k.s) * 50;
      if (!k.frei) rest += Math.abs(k.z.x - k.x) + Math.abs(k.z.y - k.y);
      if (rest > 0.4) aktiv = true;
    });
    if (aktiv) requestAnimationFrame(schritt); else laeuft = false;
  }
  // Liegt eine Karte fast auf einer anderen, rastet sie auf deren Stapel ein und die Kante leuchtet
  function stapeln(k) {
    var b = k.el.offsetWidth, mitte = function (a) { return a.el.offsetLeft + a.x; }, unten = null;
    karten.forEach(function (a) {
      if (a === k || a.seite || a.wurf || (griff && griff.k === a) || Math.hypot(mitte(a) - mitte(k), a.y - k.y) > b * 0.38) return;
      if (!unten || +a.el.style.zIndex > +unten.el.style.zIndex) unten = a;
    });
    if (!unten) return;
    var s = unten.stapel = unten.stapel || { x: mitte(unten), y: unten.y, r: unten.r, karten: [unten] }, i = s.karten.push(k) - 1;
    if (i === 1) { unten.frei = false; unten.vx = unten.vy = unten.vr = 0; Object.assign(unten.z, { x: unten.x, y: unten.y, r: unten.r }); }
    k.stapel = s; k.frei = false; Object.assign(k.z, { x: s.x - k.el.offsetLeft + i * 1.5, y: s.y - i * 2.5, r: s.r + (i % 2 ? 1.2 : -1) });
    s.karten.forEach(function (a) { leuchte(a); });
    if (karten.every(function (a) { return a.seite || a.stapel === s; })) s.uhr = setTimeout(function () { baueHaus(k); }, 750);
  }
  function leuchte(k) { k.el.classList.remove("funkelt"); void k.el.offsetWidth; k.el.classList.add("funkelt"); }
  function verlasse(k) {
    var s = k.stapel; if (!s) return; clearTimeout(s.uhr); k.stapel = null; s.karten.splice(s.karten.indexOf(k), 1);
    if (s.karten.length === 1) s.karten[0].stapel = null;
  }

  // Easter Egg: Liegen alle Karten auf einem Stapel (am Handy: Karte lange halten), mischen sie sich und bauen ein Kartenhaus.
  // Zwei lehnen aneinander, eine liegt darüber, zwei stehen oben. Antippen lässt es einstürzen.
  var NEIGUNG = 17;
  function baueHaus(oben) {
    if (haus || griff && griff.weit) return;
    griff = null;
    var funf = karten.filter(function (k) { return k !== oben; }).slice(0, 4).concat(oben), grund = oben.el.offsetTop; // schmal liegen die Karten in zwei Reihen, das Haus steht in der Reihe der gehaltenen
    var h = oben.el.offsetHeight, b = oben.el.offsetWidth, s = schmal.matches ? 0.8 : 0.6, bog = NEIGUNG * Math.PI / 180, hoch = Math.cos(bog) * h * s, quer = Math.sin(bog) * h * s / 2, x = oben.el.offsetLeft + oben.x, y = oben.y;
    var form = [[-quer, -hoch / 2, NEIGUNG, 0, -90, 0], [quer, -hoch / 2, -NEIGUNG, 0, 90, 0], [0, -hoch - 3, 0, 90, 0, 90], [-quer, -hoch * 1.5 - 6, NEIGUNG, 0, -90, 0], [quer, -hoch * 1.5 - 6, -NEIGUNG, 0, 90, 0]];
    haus = { seit: performance.now(), steht: false, faellt: 0, s: s, grund: grund, fuss: h / 2 - 8 + grund, mitte: (hand.clientWidth - b) / 2, karten: funf.map(function (k, i) {
      clearTimeout(k.wende); k.el.classList.remove("verdeckt", "gezogen", "funkelt");
      return { k: k, von: { x: k.x, y: k.y, r: k.r, s: k.s }, stapel: { x: x - k.el.offsetLeft, y: y - i * 2 + grund - k.el.offsetTop, r: 0, s: 1 }, form: form[i], ab: 1.15 + [0, 0.12, 0.75, 1.35, 1.47][i], i: i };
    }) };
    if (!haus.boden) { haus.boden = document.createElement("span"); haus.boden.className = "hausboden"; haus.boden.style.bottom = hand.clientHeight - grund - h - 19 + "px"; hand.append(haus.boden); }
    hand.classList.add("haus"); neu.hidden = true; hilfe.textContent = "A house of cards! Tap it.";
    if (ruhig.matches) { haus.steht = true; maleHaus(9); } else requestAnimationFrame(hausSchritt);
  }
  function glatt(u) { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }
  function maleHaus(t) {
    var H = haus, winkel = -38 + (ruhig.matches ? 0 : 16 * Math.sin(Math.max(0, H.halt || t - 3.2) * 0.55));
    H.karten.forEach(function (c) {
      var u, e, a = c.stapel, l = 0, f = c.form;
      if (H.faellt) { u = Math.max(0, Math.min(1, (t - H.faellt - (4 - c.i) * 0.035) / 0.5)); e = 1 - u * u; a = c.fall; }
      else {
        u = glatt(t / 0.4); a = { x: c.von.x + (a.x - c.von.x) * u, y: c.von.y + (a.y - c.von.y) * u, r: c.von.r * (1 - u), s: c.von.s + (1 - c.von.s) * u };
        var m = Math.max(0, Math.min(1, (t - 0.4) / 0.7)); a.x += Math.sin(m * Math.PI * 2) * (c.i % 2 ? 1 : -1) * c.k.el.offsetWidth * 0.42; // mischen
        e = glatt((t - c.ab) / 0.75); l = -Math.sin(e * Math.PI) * 50;
      }
      var o = 1 - e, w = function (x) { return (x * e).toFixed(2); };
      c.k.el.style.transform = "translate3d(" + (a.x * o + (H.mitte - c.k.el.offsetLeft) * e).toFixed(2) + "px," + (a.y * o + (H.fuss - c.k.el.offsetTop) * e + l).toFixed(2) + "px," + (c.i * 2 * o).toFixed(2) + "px) rotateX(" + w(-13) + "deg) rotateY(" + w(winkel) + "deg) translate3d(" + w(f[0]) + "px," + w(f[1]) + "px,0) rotateZ(" + w(f[2]) + "deg) rotateX(" + w(f[3]) + "deg) rotateY(" + w(f[4]) + "deg) rotateZ(" + (a.r * o + f[5] * e).toFixed(2) + "deg) scale(" + (a.s * o + H.s * e).toFixed(4) + ")";
    });
    H.boden.style.opacity = H.faellt ? 0 : glatt((t - 1.5) / 0.6);
  }
  function hausSchritt() {
    if (!haus) return;
    var t = (performance.now() - haus.seit) / 1000; if (t > 3.5) haus.steht = true;
    maleHaus(t);
    if (haus.faellt && t > haus.faellt + 0.72) {
      haus.karten.forEach(function (c) { Object.assign(c.k, c.fall, { kx: 0, ky: 0, vx: 0, vy: 0, vr: 0, frei: true }); });
      hausWeg(); karten.forEach(male); warteOrdnen = setTimeout(function () { ordne(); }, 420); return;
    }
    requestAnimationFrame(hausSchritt);
  }
  var warteOrdnen = 0;
  function einsturz() {
    if (!haus || !haus.steht || haus.faellt) return;
    if (ruhig.matches) { legeHin(); return; }
    var t = (performance.now() - haus.seit) / 1000, b = haus.karten[0].k.el.offsetWidth, weit = schmal.matches ? 0.28 : 0.95; haus.halt = t - 3.2; haus.faellt = t;
    haus.karten.forEach(function (c) {
      c.fall = { x: haus.mitte - c.k.el.offsetLeft + [-1.5, 1.5, 0.1, -0.75, 0.8][c.i] * b * weit, y: 10 + [14, -8, 26, -18, 6][c.i] + haus.grund - c.k.el.offsetTop, r: [-24, 17, 38, 11, -14][c.i] + Math.random() * 10 - 5, s: 1 };
    });
  }
  function hausWeg() {
    clearTimeout(warteOrdnen); clearTimeout(halten); karten.forEach(function (k) { if (k.stapel) clearTimeout(k.stapel.uhr); });
    if (haus) { haus.boden.remove(); hand.classList.remove("haus"); haus = null; }
  }
  // Solange das Haus steht, öffnet ein Klick keine Karte
  var gedrueckt = 0; hand.addEventListener("pointerdown", function () { gedrueckt = performance.now(); }, true);
  hand.addEventListener("click", function (e) {
    if (karten.some(function (k) { return k.gezogenBis > performance.now(); })) { e.preventDefault(); e.stopPropagation(); return; } // geworfen, nicht angeklickt
    if (!haus) return; e.preventDefault(); e.stopPropagation(); if (e.detail === 0 || gedrueckt > haus.seit) einsturz();
  }, true);
  hand.addEventListener("contextmenu", function (e) { if (schmal.matches && (haus || griff)) e.preventDefault(); });

  // Karten kommen verdeckt auf den Tisch und drehen sich um, sobald sie liegen
  function umdrehen(k, s) {
    clearTimeout(k.wende); k.el.classList.add("verdeckt");
    k.wende = setTimeout(function () { k.el.classList.remove("verdeckt"); }, s * 1000);
  }
  function austeilen() {
    ordne(); karten.forEach(function (k) { if (k.seite) { Object.assign(k, k.z); male(k); } });
    if (ruhig.matches) return;
    karten.forEach(function (k) {
      if (k.seite) return;
      var m = k.i;
      k.x = tisch.clientWidth / 2 - links(k) - k.el.offsetWidth / 2; k.y = tisch.clientHeight; k.r = (m - (PLAETZE - 1) / 2) * 24; k.vx = k.vy = k.vr = 0;
      k.warte = m * 0.09; male(k);
      umdrehen(k, 0.7 + m * 0.16);
    });
    start();
  }

  karten.forEach(function (k) {
    var el = k.el; el.draggable = false;
    el.addEventListener("pointerdown", function (e) {
      if (e.button || k.seite || haus) return;
      griff = { k: k, id: e.pointerId, sx: e.clientX, sy: e.clientY, x: k.x, y: k.y, vx: 0, vy: 0, lx: e.clientX, ly: e.clientY, t: e.timeStamp, weit: false };
      if (schmal.matches) { clearTimeout(halten); halten = setTimeout(function () { if (!griff || griff.k !== k || griff.weit) return; leuchte(k); halten = setTimeout(function () { if (griff && griff.k === k && !griff.weit) baueHaus(k); }, 450); }, 350); }
    });
    el.addEventListener("pointermove", function (e) {
      if (griff && griff.k === k && griff.id === e.pointerId) {
        var dx = e.clientX - griff.sx, dy = e.clientY - griff.sy, dt = Math.max(1, e.timeStamp - griff.t) / 1000;
        if (schmal.matches) { if (Math.hypot(dx, dy) > 7) { clearTimeout(halten); griff = null; } return; }
        if (!griff.weit && Math.hypot(dx, dy) > 7) {
          griff.weit = true; clearTimeout(halten); clearTimeout(warteOrdnen); verlasse(k); el.setPointerCapture(e.pointerId); el.classList.add("gezogen");
          el.style.zIndex = ++ebene;
          k.z.s = 1.05; k.z.kx = k.z.ky = 0;
        }
        if (griff.weit) {
          griff.vx = griff.vx * 0.6 + (e.clientX - griff.lx) / dt * 0.4; griff.vy = griff.vy * 0.6 + (e.clientY - griff.ly) / dt * 0.4;
          k.x = griff.x + dx; k.y = griff.y + dy; male(k); start();
        }
        griff.lx = e.clientX; griff.ly = e.clientY; griff.t = e.timeStamp;
        return;
      }
      if (e.pointerType !== "mouse" || ruhig.matches || k.seite || haus) return;
      // Neigung zum Mauszeiger
      var b = el.getBoundingClientRect(), px = (e.clientX - b.left) / b.width - 0.5, py = (e.clientY - b.top) / b.height - 0.5;
      k.z.ky = px * 20; k.z.kx = -py * 16; k.z.s = 1.04;
      el.style.setProperty("--gx", (px + 0.5) * 100 + "%"); el.style.setProperty("--gy", (py + 0.5) * 100 + "%");
      start();
    });
    el.addEventListener("pointerleave", function () { if (!haus && (!griff || griff.k !== k)) { var z = ruhelage(k); k.z.kx = k.z.ky = 0; k.z.s = z.s; start(); } });
    function los(e) {
      if (!griff || griff.k !== k || griff.id !== e.pointerId) return;
      var g = griff; griff = null; clearTimeout(halten); el.classList.remove("gezogen");
      if (!g.weit) return;
      k.gezogenBis = performance.now() + 80; k.z.s = ruhelage(k).s;
      if (e.timeStamp - g.t > 90) g.vx = g.vy = 0;
      k.frei = k.wurf = true; k.vx = ruhig.matches ? 0 : g.vx; k.vy = ruhig.matches ? 0 : g.vy; k.vr = ruhig.matches ? 0 : Math.max(-220, Math.min(220, g.vx * 0.09));
      neu.hidden = false; if (ruhig.matches) { k.wurf = false; stapeln(k); if (k.stapel) Object.assign(k, { x: k.z.x, y: k.z.y, r: k.z.r }); } start();
    }
    el.addEventListener("pointerup", los); el.addEventListener("pointercancel", los);
    el.addEventListener("click", function (e) { if (k.gezogenBis > performance.now()) e.preventDefault(); });
    el.addEventListener("focus", function () { if (!schmal.matches && el.matches(":focus-visible")) el.style.zIndex = ++ebene; });
  });
  // Pfeiltasten wandern von Karte zu Karte
  hand.addEventListener("keydown", function (e) {
    var d = { ArrowLeft: -1, ArrowRight: 1 }[e.key], k = d && karten.find(function (a) { return a.el === document.activeElement; }); if (!k) return;
    var ziel = karten[k.i + d]; if (!ziel || ziel.seite) return;
    e.preventDefault(); ziel.el.focus({ preventScroll: true });
  });
  neu.addEventListener("click", function () { ebene = 10; austeilen(); });
  function legeHin() { ordne(); karten.forEach(function (k) { Object.assign(k, k.z); male(k); }); }
  schmal.addEventListener("change", legeHin);
  var warte, breite = innerWidth, hoehe = innerHeight; addEventListener("resize", function () { clearTimeout(warte); warte = setTimeout(function () { if (breite === innerWidth && (schmal.matches || hoehe === innerHeight)) return; breite = innerWidth; hoehe = innerHeight; legeHin(); }, 150); });
  // Wer aus einem Projekt zurückkommt, findet dessen Karte vor sich
  var von = window.navigation && navigation.activation && navigation.activation.from && navigation.activation.from.url;
  var her = von && karten.find(function (a) { return new URL(a.el.href).pathname === new URL(von).pathname; });
  // Die Seite klappt dabei in ihre Karte zurück, also liegen die Karten schon. Sonst werden sie ausgeteilt.
  if (document.documentElement.classList.contains("intro")) legeHin(); else if (her) legeHin(); else austeilen();
  // Für das Intro: Karten verdeckt an ihre Stelle im Film legen, von dort federn sie auf ihren Platz und drehen sich um
  window.TISCH = {
    austeilen: function () { ebene = 10; austeilen(); },
    lande: function (orte) {
      ordne(); var r = hand.getBoundingClientRect();
      hand.classList.add("sofort"); setTimeout(function () { hand.classList.remove("sofort"); }, 200); // schon verdeckt ankommen, nicht erst umdrehen
      karten.forEach(function (k, i) {
        var o = orte[i]; if (!o) { Object.assign(k, k.z); male(k); return; }
        k.x = o.x - r.left - k.el.offsetLeft - k.el.offsetWidth / 2; k.y = o.y - r.top - k.el.offsetTop - k.el.offsetHeight / 2; k.r = o.r; k.s = o.b / k.el.offsetWidth; k.vx = k.vy = k.vr = 0;
        k.warte = 0.32 + i * 0.07; k.el.style.zIndex = k.seite ? 0 : 20 - i; male(k); umdrehen(k, k.seite ? 1.8 : 0.62 + i * 0.13);
      });
      start();
    }
  };
})();
