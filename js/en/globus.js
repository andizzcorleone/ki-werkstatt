// Erzeugt von quelle/bauen.py aus js/globus.js
// Der Globus aus dem Weltlage-Atlas: gleiche Karte (quelle/erde.py), Orte, Namen und Bögen je Folge.
// Die Folgenliste steuert ihn, ohne JavaScript bleibt sie eine normale Liste.
(function () {
  "use strict";
  var feld = document.getElementById("globus"), kugel = feld.children[0], c = feld.children[1], g = c.getContext("2d"), liste = document.getElementById("themen");
  var ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches, nacht = matchMedia("(prefers-color-scheme: dark)"), RAD = Math.PI / 180;
  feld.hidden = false; c.setAttribute("role", "img"); c.setAttribute("aria-label", "Globe with the places covered in the episodes");
  var FARBEN = { hell: { meer: "#cfdfe8", schrift: "#17211f", rand: "#f5f3ee", folge: ["#c8361b", "#0a7a8a"] }, dunkel: { meer: "#0c1a21", schrift: "#e8efea", rand: "#0c1a21", folge: ["#ff6a47", "#3cc4d4"] } }, F;
  function punkt(lo, la) { return [Math.cos(la * RAD) * Math.sin(lo * RAD), Math.sin(la * RAD), Math.cos(la * RAD) * Math.cos(lo * RAD)]; }
  // Großkreis zwischen zwei Orten in kleinen Schritten
  function bogen(a, b) {
    var w = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))), n = Math.max(2, Math.ceil(w / 0.05)), r = [];
    for (var i = 0; i <= n; i++) { var s = Math.sin(w) || 1, u = Math.sin(w * (1 - i / n)) / s, v = Math.sin(w * i / n) / s; r.push([a[0] * u + b[0] * v, a[1] * u + b[1] * v, a[2] * u + b[2] * v]); }
    return r;
  }
  var folgen = [].map.call(liste.children, function (li, i) {
    var orte = JSON.parse(li.dataset.orte).map(function (o) { return { lo: o[0], la: o[1], name: o[2], p: punkt(o[0], o[1]) }; }), b = document.createElement("button");
    b.type = "button"; while (li.firstChild && li.firstChild.nodeName !== "A") b.append(li.firstChild); li.prepend(b);
    return { id: li.dataset.folge, i: i, orte: orte, b: b, boegen: orte.slice(1).map(function (o, k) { return bogen(orte[k].p, o.p); }) };
  });
  var lo = -40, la = 15, vlo = 0, ziel = null, wahl = null, B = 0, d = 1, laeuft = false, sichtbar = true, zug = null, puls = 0, alt = 0;

  // Karte auf die Kugel: mit WebGL je Bildpunkt auf der Grafikkarte, sonst klein gerechnet
  var bild = new Image(), GL = null, daten = null, klein = document.createElement("canvas");
  var VS = "#version 300 es\nin vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }", FS = "#version 300 es\n" +
    "precision highp float; uniform vec2 c; uniform float R; uniform vec2 rot; uniform vec3 meer; uniform sampler2D karte; out vec4 o; const float PI = 3.14159265;\n" +
    "void main() { vec2 p = (gl_FragCoord.xy - c) / R; float r = length(p), aa = 1.2 / R, s = .16 * clamp((1.12 - r) / .14, 0., 1.); vec4 schein = vec4(meer * s, s);\n" +
    "if (r > 1. + aa) { o = schein; return; }\n" +
    "float z = sqrt(max(0., 1. - r * r)), cp = cos(rot.y), sp = sin(rot.y), x = z * cp - p.y * sp, y = z * sp + p.y * cp, lon = atan(p.x, x) + rot.x, lat = asin(clamp(y, -1., 1.));\n" +
    "float u = lon / (2. * PI) + .5, v = .5 - lat / PI, uA = fract(u), uB = fract(u + .5) - .5; vec2 gA = vec2(dFdx(uA), dFdy(uA)), gB = vec2(dFdx(uB), dFdy(uB)); bool A = dot(gA, gA) <= dot(gB, gB);\n" +
    "vec2 gu = A ? gA : gB; vec3 f = textureGrad(karte, vec2(A ? uA : uB, v), vec2(gu.x, dFdx(v)), vec2(gu.y, dFdy(v))).rgb; f *= 1. - .16 * smoothstep(.1, 1.3, length(p - vec2(-.35, .4)));\n" +
    "o = mix(schein, vec4(f, 1.), clamp((1. + aa - r) / (2. * aa), 0., 1.)); }";
  function glStart() {
    var gl = kugel.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false }); if (!gl) return;
    var pr = gl.createProgram();
    [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].forEach(function (s) { var x = gl.createShader(s[0]); gl.shaderSource(x, s[1]); gl.compileShader(x); gl.attachShader(pr, x); });
    gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return; gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var a = gl.getAttribLocation(pr, "a"), u = {}; gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    ["c", "R", "rot", "meer", "karte"].forEach(function (n) { u[n] = gl.getUniformLocation(pr, n); });
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.uniform1i(u.karte, 0); GL = { gl: gl, u: u };
  }
  kugel.addEventListener("webglcontextlost", function () { GL = null; kugel.hidden = true; auftragen(); male(); });
  function auftragen() {
    if (!bild.naturalWidth) return;
    if (GL) {
      var gl = GL.gl, an = gl.getExtension("EXT_texture_filter_anisotropic");
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bild); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    } else { var k = document.createElement("canvas"), x = k.getContext("2d"); k.width = 1024; k.height = 512; x.drawImage(bild, 0, 0, 1024, 512); daten = x.getImageData(0, 0, 1024, 512).data; }
  }
  bild.onload = function () { auftragen(); male(); };
  function thema() {
    var n = nacht.matches ? "dunkel" : "hell", src = "../bilder/erde-" + n + (B * d * 0.9 * Math.PI > 2600 ? "" : "-klein") + ".webp"; F = FARBEN[n];
    if (bild.getAttribute("src") !== src) bild.src = src;
  }
  nacht.addEventListener("change", function () { thema(); male(); });
  function maleKugel(R) {
    var m = parseInt(F.meer.slice(1), 16), rot = [lo * RAD, la * RAD];
    if (GL) {
      if (!bild.complete || !bild.naturalWidth) return;
      var gl = GL.gl, u = GL.u; gl.viewport(0, 0, kugel.width, kugel.height); gl.uniform2f(u.c, kugel.width / 2, kugel.height / 2); gl.uniform1f(u.R, R * d);
      gl.uniform2f(u.rot, rot[0], rot[1]); gl.uniform3f(u.meer, (m >> 16) / 255, (m >> 8 & 255) / 255, (m & 255) / 255); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return;
    }
    if (!daten) return;
    var n = klein.width = klein.height = Math.min(360, Math.round(R * 2)), x2 = klein.getContext("2d"), b = x2.createImageData(n, n), cp = Math.cos(rot[1]), sp = Math.sin(rot[1]);
    for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) {
      var px = (i + 0.5) * 2 / n - 1, py = 1 - (j + 0.5) * 2 / n, rr = px * px + py * py; if (rr > 1) continue;
      var z = Math.sqrt(1 - rr), l = Math.atan2(px, z * cp - py * sp) + rot[0], f = Math.asin(Math.max(-1, Math.min(1, z * sp + py * cp)));
      var q = (Math.min(511, Math.floor((0.5 - f / Math.PI) * 512)) * 1024 + (Math.floor((l / (2 * Math.PI) + 0.5) * 1024) % 1024 + 1024) % 1024) * 4, o = (j * n + i) * 4;
      b.data[o] = daten[q]; b.data[o + 1] = daten[q + 1]; b.data[o + 2] = daten[q + 2]; b.data[o + 3] = 255;
    }
    x2.putImageData(b, 0, 0); g.drawImage(klein, B / 2 - R, B / 2 - R, R * 2, R * 2);
  }
  function male() {
    if (!B) return;
    var h = B / 2, R = h * 0.9, cl = Math.cos(lo * RAD), sl = Math.sin(lo * RAD), cb = Math.cos(la * RAD), sb = Math.sin(la * RAD), gross = B > 480, sicht = [];
    function dreh(p) { var x = p[0] * cl - p[2] * sl, z = p[0] * sl + p[2] * cl; return [h + x * R, h - (p[1] * cb - z * sb) * R, p[1] * sb + z * cb]; }
    g.clearRect(0, 0, B, B); maleKugel(R);
    folgen.forEach(function (f) {
      var an = f === wahl; g.strokeStyle = F.folge[f.i % 2]; g.lineWidth = an ? 2.6 : 1.6; g.globalAlpha = an ? 0.95 : 0.3; g.setLineDash([5, 4]);
      f.boegen.forEach(function (b) { g.beginPath(); var auf = false; b.forEach(function (p) { var q = dreh(p); if (q[2] < 0) { auf = false; return; } if (auf) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); auf = true; }); g.stroke(); });
      g.setLineDash([]); g.globalAlpha = 1;
      f.orte.forEach(function (o) { var q = dreh(o.p); o.da = q[2] > 0.03; o.x = q[0]; o.y = q[1]; if (o.da) sicht[an ? "unshift" : "push"]({ o: o, f: f, an: an }); });
    });
    sicht.slice().reverse().forEach(function (s) {
      var r = s.an ? 6.5 : 5, o = s.o; g.strokeStyle = g.fillStyle = F.folge[s.f.i % 2];
      if (s.an) { g.globalAlpha = (1 - puls) * 0.7; g.lineWidth = 2; g.beginPath(); g.arc(o.x, o.y, r + puls * 18, 0, 7); g.stroke(); }
      g.globalAlpha = s.an ? 1 : 0.45; g.beginPath(); g.arc(o.x, o.y, r, 0, 7); g.fill(); g.lineWidth = 2; g.strokeStyle = F.rand; g.stroke(); g.globalAlpha = 1;
    });
    var belegt = [], fs = gross ? 15 : 13; g.textBaseline = "middle"; g.lineJoin = "round";
    sicht.forEach(function (s) {
      if (!s.an && !gross) return;
      g.font = (s.an ? 700 : 600) + " " + fs + 'px "Source Sans 3", "Segoe UI", system-ui, sans-serif';
      var o = s.o, w = g.measureText(o.name).width, re = o.x + 11 + w < B - 4, x = re ? o.x + 11 : o.x - 11, k = [re ? x : x - w, o.y - fs * 0.7, re ? x + w : x, o.y + fs * 0.7];
      if (belegt.some(function (b) { return k[0] < b[2] && k[2] > b[0] && k[1] < b[3] && k[3] > b[1]; })) return;
      belegt.push(k); g.textAlign = re ? "left" : "right"; g.strokeStyle = F.rand; g.lineWidth = 3.5; g.strokeText(o.name, x, o.y); g.fillStyle = F.schrift; g.fillText(o.name, x, o.y);
    });
  }

  function waehle(f, ort, still) {
    wahl = f; folgen.forEach(function (x) { x.b.setAttribute("aria-pressed", x === f); });
    var m = ort ? ort.p : f.orte.reduce(function (s, o) { return [s[0] + o.p[0], s[1] + o.p[1], s[2] + o.p[2]]; }, [0, 0, 0]);
    var zl = Math.atan2(m[0], m[2]) / RAD, zb = Math.atan2(m[1], Math.hypot(m[0], m[2])) / RAD;
    ziel = { lo: lo + ((zl - lo + 540) % 360 + 360) % 360 - 180, la: Math.max(-60, Math.min(60, zb * 0.85)) }; vlo = 0;
    if (ruhig || still) { lo = ziel.lo; la = ziel.la; ziel = null; }
    if (!still) document.dispatchEvent(new CustomEvent("folge", { detail: f.id }));
    start();
  }
  folgen.forEach(function (f) { f.b.addEventListener("click", function () { waehle(f); }); });
  document.addEventListener("folge", function (e) { folgen.forEach(function (f) { if (f.id === e.detail && f !== wahl) waehle(f, null, true); }); });

  function schritt(t) {
    var dt = Math.max(0, Math.min(0.05, (t - alt) / 1000)); alt = t; puls = (puls + dt * 0.7) % 1;
    if (!zug) {
      if (ziel) { var w = 1 - Math.exp(-dt * 4.5); lo += (ziel.lo - lo) * w; la += (ziel.la - la) * w; if (Math.abs(ziel.lo - lo) + Math.abs(ziel.la - la) < 0.05) ziel = null; }
      else if (Math.abs(vlo) > 0.5) { lo += vlo * dt; vlo *= Math.exp(-dt * 2); }
    }
    male();
    if (sichtbar && !document.hidden && !ruhig) requestAnimationFrame(schritt); else laeuft = false;
  }
  function start() { if (ruhig) { puls = 0.3; male(); return; } if (!laeuft && sichtbar) { laeuft = true; alt = performance.now(); requestAnimationFrame(schritt); } }
  function messen() { B = feld.clientWidth; if (!B) return; d = Math.min(2, devicePixelRatio || 1); kugel.width = kugel.height = c.width = c.height = Math.round(B * d); g.setTransform(d, 0, 0, d, 0, 0); thema(); male(); }
  function treffer(e) {
    var b = c.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, best = null, nah = e.pointerType === "mouse" ? 16 : 24;
    folgen.forEach(function (f) { f.orte.forEach(function (o) { var w = Math.hypot(o.x - x, o.y - y); if (o.da && w < nah) { nah = w; best = { f: f, o: o }; } }); }); return best;
  }
  c.addEventListener("pointerdown", function (e) { zug = { x: e.clientX, y: e.clientY, t: e.timeStamp, weg: 0 }; ziel = null; vlo = 0; c.setPointerCapture(e.pointerId); });
  c.addEventListener("pointermove", function (e) {
    if (!zug) { c.classList.toggle("ort", !!treffer(e)); return; }
    var f = 64 / (B * 0.45), dx = e.clientX - zug.x, dy = e.clientY - zug.y; lo -= dx * f; if (e.pointerType === "mouse") la = Math.max(-75, Math.min(75, la + dy * f));
    vlo = -dx * f / Math.max(0.008, (e.timeStamp - zug.t) / 1000); zug = { x: e.clientX, y: e.clientY, t: e.timeStamp, weg: zug.weg + Math.hypot(dx, dy) }; if (ruhig) male();
  });
  ["pointerup", "pointercancel"].forEach(function (n) { c.addEventListener(n, function (e) {
    if (!zug) return; var weg = zug.weg; if (e.timeStamp - zug.t > 80) vlo = 0; vlo = Math.max(-300, Math.min(300, vlo)); zug = null;
    if (n === "pointerup" && weg < 6) { var h = treffer(e); if (h) waehle(h.f, h.o); }
  }); });
  new ResizeObserver(messen).observe(feld);
  new IntersectionObserver(function (e) { sichtbar = e[0].isIntersecting; if (sichtbar) start(); }).observe(feld);
  document.addEventListener("visibilitychange", start);
  glStart(); if (!GL) kugel.hidden = true; messen(); waehle(folgen[0], null, true);
})();
