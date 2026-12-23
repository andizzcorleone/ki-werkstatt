// Erzeugt von quelle/bauen.py aus js/globus.js
// Der Globus der Weltlage-Seite. Oben zeigt er die Schauplätze der Folgen, beim Scrollen bleibt er stehen und
// führt Ort für Ort durch eine Folge. Läuft der Ton, scrollt die Seite von Halt zu Halt mit. Die Halte mit ihren Zeiten
// stehen in data-halte (quelle/schichten.py), Karten und Umrisse zeichnet quelle/erde.py. Ohne JavaScript bleiben Folgenliste und Texte als normale Seite stehen.
(function () {
  "use strict";
  var $ = function (s, w) { return (w || document).querySelector(s); }, alle = function (s, w) { return [].slice.call((w || document).querySelectorAll(s)); };
  var platz = $("#globus"), szene = $(".reise"), haupt = $("main"), liste = $("#themen"), szenenbild = $(".szene-bild", szene), raum = $(".szene-raum", szene), text = $(".szene-text", szene);
  var ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches, RAD = Math.PI / 180, HOCH = 0.27;
  var TON = { rot: "#c8361b", petrol: "#0a7a8a", lila: "#6b4a8a" }, FLAECHE = { gold: ["#8f6a24", "#e6b84e"], rot: ["#8c2a16", "#dd5a3c"], blau: ["#1d5265", "#4a9ab4"], grau: ["#55504a", "#a8a196"] }, CREME = "#fffaf0", TINTE = "#17211f";
  function neu(tag, klasse, in_) { var x = document.createElement(tag); if (klasse) x.className = klasse; if (in_) in_.append(x); return x; }
  function klemme(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function weich(t) { t = klemme(t, 0, 1); return t * t * (3 - 2 * t); }

  /* ---------- Aufbau: Bühne liegt unter Kopfkarte und Szene, sticky nur in deren Höhe ---------- */
  platz.hidden = false; szene.classList.add("aktiv");
  var bahn = neu("div", "erde-bahn"), buehne = neu("div", "erde-buehne", bahn), kugel = neu("canvas", "", buehne), c = neu("canvas", "", buehne), g = c.getContext("2d"), karten = neu("div", "erde-karten", buehne);
  c.setAttribute("role", "img"); c.setAttribute("aria-label", "Globe with the places covered in the episodes"); haupt.prepend(bahn);
  var fuss = neu("div", "erde-fuss", raum), leiste = neu("div", "halte", fuss), nachweis = neu("a", "nachweis", fuss); leiste.setAttribute("role", "group"); leiste.setAttribute("aria-label", "Places in this layer"); nachweis.rel = "noopener"; nachweis.target = "_blank";

  function punkt(p) { var a = p[0] * RAD, b = p[1] * RAD; return [Math.cos(b) * Math.sin(a), Math.sin(b), Math.cos(b) * Math.cos(a)]; }
  function winkel(a, b) { return Math.acos(klemme(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1)); }
  function bogen(a, b) { // Großkreis in kleinen Schritten, dazu die Höhe über dem Boden
    var w = winkel(a, b), n = Math.max(12, Math.ceil(w / 0.04)), r = [], s = Math.sin(w) || 1, h = Math.min(0.2, w * 0.1);
    for (var i = 0; i <= n; i++) { var t = i / n, u = Math.sin(w * (1 - t)) / s, v = Math.sin(w * t) / s; r.push([a[0] * u + b[0] * v, a[1] * u + b[1] * v, a[2] * u + b[2] * v, h * 4 * t * (1 - t)]); }
    return r;
  }

  /* ---------- Folgen, Schichten und Halte ---------- */
  var folgen = alle("li", liste).map(function (li, i) {
    var orte = JSON.parse(li.dataset.orte).map(function (o) { return { name: o[2], p: punkt(o) }; }), b = neu("button");
    b.type = "button"; while (li.firstChild && li.firstChild.nodeName !== "A") b.append(li.firstChild); li.prepend(b);
    var f = { id: li.dataset.folge, i: i, orte: orte, b: b, boegen: orte.slice(1).map(function (o, k) { return bogen(orte[k].p, o.p); }), halte: [], laender: {} };
    var ol = $('.szene-schritte[data-folge="' + f.id + '"]', szene); if (!ol) return f;
    var d = JSON.parse(ol.dataset.halte); f.ol = ol; f.nah = d.nah; f.zoom = d.zoom; f.titel = d.titel; f.ton = d.ton; f.dauer = d.dauer; f.pos = 0;
    d.schichten.forEach(function (s, k) { s.halte.forEach(function (h, j) {
      h.k = k; h.j = j; h.ton = TON[s.farbe]; h.fokus = h.fokus || s.fokus; h.reihe = s.halte;
      if (h.ort) h.p = punkt(h.ort); if (h.von && winkel(punkt(h.von), h.p) < 2.1) h.bogen = bogen(punkt(h.von), h.p); if (h.linie) h.linie = h.linie.map(punkt);
      f.halte.push(h);
    }); });
    var roh = window.LAENDER && LAENDER[f.id] || {};
    Object.keys(roh).forEach(function (n) { f.laender[n] = { h: 0, farbe: "gold", ringe: roh[n].map(function (r) { var q = []; for (var i = 0; i < r.length; i += 2) q.push(punkt([r[i] / 50, r[i + 1] / 50])); return q; }) }; });
    return f;
  });
  var WURZEL = document.documentElement.dataset.wurzel || "", mit = folgen.filter(function (f) { return f.halte.length; }), knoepfe = alle(".folgen-wahl button", szene);

  /* ---------- Kugel: WebGL, sonst klein gerechnet ---------- */
  var GL = null, daten = null, klein = document.createElement("canvas"), welt = new Image(), nahBilder = {};
  // Aus dem All: Satellitenbild, Wolken, Tag und Nacht. nahe (0 bis 1) blendet zur Reise über: dann ist überall Tag und die Wolken sind fort,
  // damit jeder Schauplatz gut zu sehen ist. da: Wolken und Stadtlichter sind geladen.
  var VS = "#version 300 es\nin vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }", FS = "#version 300 es\n" +
    "precision highp float; uniform vec2 c; uniform float R; uniform vec2 rot; uniform vec4 box; uniform float nah, nahe, zeit; uniform vec2 da; uniform sampler2D karte, karte2, wolken, lichter; out vec4 o; const float PI = 3.14159265;\n" +
    "void main() { vec2 p = (gl_FragCoord.xy - c) / R; float r = length(p), aa = 1.2 / R, w = max(0., r - 1.); vec3 L = normalize(mix(vec3(-.62, .4, .62), vec3(-.4, .45, .8), nahe));\n" +
    "float s = (.55 * exp(-w * 26.) + .2 * exp(-w * 8.)) * mix(smoothstep(-.8, .7, dot(normalize(p + 1e-5), normalize(L.xy))), 1., .25 + .5 * nahe); vec4 schein = vec4(vec3(.36, .66, 1.) * s, s * .7);\n" +
    "if (r > 1. + aa) { o = schein; return; }\n" +
    "float z = sqrt(max(0., 1. - r * r)), cp = cos(rot.y), sp = sin(rot.y), x = z * cp - p.y * sp, y = z * sp + p.y * cp, lon = atan(p.x, x) + rot.x, lat = asin(clamp(y, -1., 1.));\n" +
    "float u = lon / (2. * PI) + .5, v = .5 - lat / PI, uA = fract(u), uB = fract(u + .5) - .5; vec2 gA = vec2(dFdx(uA), dFdy(uA)), gB = vec2(dFdx(uB), dFdy(uB)); bool A = dot(gA, gA) <= dot(gB, gB);\n" +
    "vec2 gu = A ? gA : gB, gv = vec2(dFdx(v), dFdy(v)), gx = vec2(gu.x, gv.x), gy = vec2(gu.y, gv.y), uv = vec2(uA, v); vec3 f = textureGrad(karte, uv, gx, gy).rgb;\n" +
    "vec2 m = vec2((fract(u) * 360. - 180. - box.x) / (box.z - box.x), (box.w - lat * 180. / PI) / (box.w - box.y)), sk = vec2(360. / (box.z - box.x), 180. / (box.w - box.y)); vec2 e = min(m, 1. - m);\n" +
    "vec3 f2 = textureGrad(karte2, m, gx * sk, gy * sk).rgb; f = mix(f, f2, nah * smoothstep(0., .07, min(e.x, e.y)));\n" +
    "vec3 n = vec3(p, z); float li = dot(n, L), meer = smoothstep(.04, .14, f.b - f.r), hell = max(0., dot(normalize(L + vec3(0., 0., 1.)), n));\n" +
    "vec2 wv = vec2(fract(uv.x + zeit * .0011), v); float wo = textureGrad(wolken, wv, gx, gy).r * .8 * da.x * (1. - nahe), ws = textureGrad(wolken, wv + vec2(.003, .004), gx, gy).r * da.x * (1. - nahe);\n" +
    "vec3 k = pow(f, vec3(1.75)) * (1. - ws * .4) + vec3(1., .9, .72) * (pow(hell, 90.) * .4 + pow(hell, 14.) * .04) * meer * (1. - wo) * (1. - nahe * .75); k = mix(k, vec3(.92, .95, 1.), wo);\n" +
    "float tag = mix(smoothstep(-.14, .28, li) * (.04 + 1.5 * max(0., li)), .62 + .72 * max(0., li), nahe), nacht = (1. - smoothstep(-.2, .08, li)) * (1. - nahe);\n" +
    "k = k * tag + vec3(1., .7, .34) * textureGrad(lichter, uv, gx, gy).r * da.y * nacht * 1.5 * (1. - wo * .6) + (pow(f, vec3(2.)) * .035 + vec3(.0012, .003, .008)) * nacht;\n" +
    "k += vec3(.25, .55, 1.) * pow(1. - z, 2.6) * mix(smoothstep(-.15, .7, li) * .8, .45, nahe); k = pow(1. - exp(-k * 1.7), vec3(1. / 2.1));\n" +
    "o = mix(schein, vec4(min(k, 1.), 1.), clamp((1. + aa - r) / (2. * aa), 0., 1.)); }";
  (function () {
    var gl = kugel.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false }); if (!gl) return;
    var pr = gl.createProgram();
    [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].forEach(function (s) { var x = gl.createShader(s[0]); gl.shaderSource(x, s[1]); gl.compileShader(x); gl.attachShader(pr, x); });
    gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return; gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var a = gl.getAttribLocation(pr, "a"), u = {}; gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    ["c", "R", "rot", "box", "nah", "nahe", "zeit", "da", "karte", "karte2", "wolken", "lichter"].forEach(function (n) { u[n] = gl.getUniformLocation(pr, n); });
    gl.uniform1i(u.karte, 0); gl.uniform1i(u.karte2, 1); gl.uniform1i(u.wolken, 2); gl.uniform1i(u.lichter, 3); GL = { gl: gl, u: u, t: [0, 1, 2, 3].map(function () { return gl.createTexture(); }), nah: null };
    [1, 2, 3].forEach(function (i) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, GL.t[i]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); gl.generateMipmap(gl.TEXTURE_2D); });
  })();
  function textur(i, bild) {
    var gl = GL.gl, an = gl.getExtension("EXT_texture_filter_anisotropic"); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, GL.t[i]);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); if (i > 1) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, bild); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bild); gl.generateMipmap(gl.TEXTURE_2D);
    if (i === 1) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  }
  function auftragen() {
    if (!welt.naturalWidth) return;
    if (GL) textur(0, welt); else { var k = document.createElement("canvas"), x = k.getContext("2d"); k.width = 1024; k.height = 512; x.drawImage(welt, 0, 0, 1024, 512); daten = x.getImageData(0, 0, 1024, 512).data; }
  }
  welt.onload = function () { auftragen(); los(); };
  kugel.addEventListener("webglcontextlost", function () { GL = null; kugel.hidden = true; auftragen(); los(); });
  if (!GL) kugel.hidden = true;
  // Wolken und Stadtlichter kommen erst, wenn die Seite steht, und blenden ein
  var himmel = [0, 0], himmelSeit = [0, 0], zeit = 0, wach = 0, steht = false;
  function himmelLaden() { if (GL) ["wolken", "lichter"].forEach(function (n, i) { var b = new Image(); b.onload = function () { if (!GL) return; textur(i + 2, b); himmelSeit[i] = performance.now(); los(); }; b.src = "../bilder/erde-" + n + ".webp"; }); }
  if (document.readyState === "complete") himmelLaden(); else addEventListener("load", function () { setTimeout(himmelLaden, 200); });
  function nahLaden(f) { // scharfer Ausschnitt nur für Folgen, die nah heranfahren
    if (!GL || !f.nah || nahBilder[f.id]) return;
    var b = nahBilder[f.id] = new Image(); b.onload = function () { b.da = true; los(); }; b.src = "../bilder/erde-tag-nah-" + f.id + ".webp";
  }
  function maleKugel() {
    if (GL) {
      if (!welt.complete || !welt.naturalWidth) return;
      var gl = GL.gl, u = GL.u, n = wahl.nah && nahBilder[wahl.id] && nahBilder[wahl.id].da;
      if (n && GL.nah !== wahl.id) { textur(1, nahBilder[wahl.id]); GL.nah = wahl.id; gl.uniform4f(u.box, wahl.nah[0], wahl.nah[1], wahl.nah[2], wahl.nah[3]); }
      gl.viewport(0, 0, kugel.width, kugel.height); gl.uniform2f(u.c, K.x * d, kugel.height - K.y * d); gl.uniform1f(u.R, K.R * d); gl.uniform2f(u.rot, K.lo * RAD, K.la * RAD); gl.uniform1f(u.nah, n ? weich((K.z - 1.1) / 0.8) : 0); gl.uniform1f(u.nahe, weich((e - 0.15) / 0.6)); gl.uniform1f(u.zeit, zeit);
      himmelSeit.forEach(function (t, i) { himmel[i] = t ? ruhig ? 1 : klemme((performance.now() - t) / 900, 0, 1) : 0; }); gl.uniform2f(u.da, himmel[0], himmel[1]);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); return;
    }
    if (!daten) return;
    var N = klein.width = klein.height = 300, x2 = klein.getContext("2d"), b = x2.createImageData(N, N), cp = Math.cos(K.la * RAD), sp = Math.sin(K.la * RAD);
    for (var j = 0; j < N; j++) for (var i = 0; i < N; i++) {
      var px = (i + 0.5) * 2 / N - 1, py = 1 - (j + 0.5) * 2 / N, rr = px * px + py * py; if (rr > 1) continue;
      var z = Math.sqrt(1 - rr), l = Math.atan2(px, z * cp - py * sp) + K.lo * RAD, f = Math.asin(klemme(z * sp + py * cp, -1, 1));
      var q = (Math.min(511, Math.floor((0.5 - f / Math.PI) * 512)) * 1024 + (Math.floor((l / (2 * Math.PI) + 0.5) * 1024) % 1024 + 1024) % 1024) * 4, o = (j * N + i) * 4;
      b.data[o] = daten[q]; b.data[o + 1] = daten[q + 1]; b.data[o + 2] = daten[q + 2]; b.data[o + 3] = 255;
    }
    x2.putImageData(b, 0, 0); g.drawImage(klein, K.x - K.R, K.y - K.R, K.R * 2, K.R * 2);
  }

  /* ---------- Zustand ---------- */
  // K: aktuelle Ansicht. ziel: wohin sie will, Tempo je Wert für eine Feder ohne Überschwingen
  var K = { lo: -40, la: 15, z: 1, x: 0, y: 0, R: 1 }, ziel = { lo: -40, la: 15, z: 1 }, schwung = { lo: 0, la: 0, z: 0 }, wahl = null, stand = -1, ton = new Audio(), folgt = false, tonHalt = -1, selbst = 0, misst = false, e = 0, B = 0, H = 0, d = 1, M = null;
  var basis = 0, unten = null, laeuft = false, sichtbar = true, zug = null, frei = false, vlo = 0, alt = 0, seit = 0, karte = null, wirk = [0, 0, 0, 0], sb = 1, cb = 1, sl = 0, cl = 1;
  function dreh(p, h) { // Punkt auf dem Bildschirm, dritte Zahl > 0: vorne
    var x = p[0] * cl - p[2] * sl, z = p[0] * sl + p[2] * cl, y = p[1] * cb - z * sb, f = (1 + (h || 0)) * K.R; return [K.x + x * f, K.y - y * f, p[1] * sb + z * cb, x, y];
  }
  function stelleZiel(lo, la, z) { ziel = { lo: K.lo + ((lo - K.lo + 540) % 360 + 360) % 360 - 180, la: klemme(la, -65, 70), z: z }; basis = ziel.lo; vlo = 0; frei = false; }
  // Beim Hören dreht sich der Globus an einem Halt ganz langsam weiter, damit das Bild nicht stehen bleibt
  function treibt() { return !ruhig && !ton.paused && folgt && e > 0.9 && stand >= 0; }
  function zielHaltR(z) { return M ? M.R1 * z : 300; }
  function zielen() {
    if (e < 0.55 || stand < 0) {
      var m = wahl.orte.reduce(function (s, o) { return [s[0] + o.p[0], s[1] + o.p[1], s[2] + o.p[2]]; }, [0, 0, 0]);
      return stelleZiel(Math.atan2(m[0], m[2]) / RAD, Math.atan2(m[1], Math.hypot(m[0], m[2])) / RAD * 0.85, 1);
    }
    var h = wahl.halte[stand]; if (h.blick) return stelleZiel(h.blick[0], h.blick[1], h.blick[2]);
    // Der Ort steht etwas links im unteren Teil des Feldes, damit seine Karte darüber Platz hat
    var R = zielHaltR(wahl.zoom), dx = Math.min(R * 0.3, M.schmal ? 40 : 70), dy = M.schmal ? M.feld[1] + (M.feld[3] - M.feld[1]) * 0.8 - M.y1 : Math.min(R * 0.4, 100), la = h.ort[1] + Math.asin(dy / R) / RAD;
    stelleZiel(h.ort[0] + Math.asin(dx / R) / RAD / Math.max(0.3, Math.cos(klemme(la, -65, 70) * RAD)), la, wahl.zoom);
  }

  /* ---------- Zeichnen ---------- */
  // Umrisse auf dem Boden, einmal je Bild gerechnet. Höher liegende Kopien sind nur um die Kugelmitte vergrößert.
  function pfad(L) { // gefüllte Fläche; hinter dem Horizont läuft sie am Rand entlang
    var p = new Path2D();
    L.ringe.forEach(function (r) {
      var q = r.map(function (a) { return dreh(a, 0); }); if (!q.some(function (a) { return a[2] > 0; })) return;
      q.forEach(function (a, i) { var x = a[0], y = a[1]; if (a[2] < 0) { var l = Math.hypot(a[3], a[4]) || 1; x = K.x + a[3] / l * K.R; y = K.y - a[4] / l * K.R; } if (i) p.lineTo(x, y); else p.moveTo(x, y); }); p.closePath();
    });
    return p;
  }
  function hoeher(p, h) { var f = 1 + h, q = new Path2D(); q.addPath(p, new DOMMatrix([f, 0, 0, f, K.x * (1 - f), K.y * (1 - f)])); return q; }
  function rand(L, h) { // nur sichtbare Kanten
    g.beginPath(); L.ringe.forEach(function (r) { var auf = false; r.concat([r[0]]).forEach(function (a) { var q = dreh(a, h); if (q[2] <= 0.01) { auf = false; return; } if (auf) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); auf = true; }); }); g.stroke();
  }
  function maleLaender() {
    // Länder gleicher Farbe und Höhe zusammen, das spart viele Füllungen
    var eins = 1 / Math.max(1, K.z * 0.62), gruppen = {};
    Object.keys(wahl.laender).forEach(function (n) { var l = wahl.laender[n]; if (l.h <= 0.0005) return; var k = l.farbe + Math.round(l.h * 2000), G = gruppen[k] = gruppen[k] || { h: l.h, farbe: l.farbe, p: new Path2D(), l: [] }; G.p.addPath(pfad(l)); G.l.push(l); });
    var L = Object.keys(gruppen).map(function (k) { return gruppen[k]; }).sort(function (a, b) { return a.h - b.h; }); if (!L.length) return;
    g.save(); g.globalAlpha = 0.28; g.fillStyle = "#000"; g.translate(K.R * 0.016 * eins, K.R * 0.022 * eins); L.forEach(function (l) { g.fill(l.p); }); g.restore();
    var x0 = Math.max(0, K.x - K.R * 1.06), y0 = Math.max(0, K.y - K.R * 1.06), bw = Math.min(B, K.x + K.R * 1.06) - x0, bh = Math.min(H, K.y + K.R * 1.06) - y0;
    L.forEach(function (l) {
      var h = l.h * eins, F = FLAECHE[l.farbe], da = Math.min(1, l.h / 0.008), n = Math.max(1, Math.min(7, Math.ceil(h * K.R / 2.5)));
      g.globalAlpha = da; g.fillStyle = F[0]; for (var i = 0; i < n; i++) g.fill(hoeher(l.p, h * i / n));
      var o = hoeher(l.p, h); g.save(); g.clip(o); if (GL) g.drawImage(kugel, x0 * d, y0 * d, bw * d, bh * d, x0, y0, bw, bh); g.globalAlpha = da * (GL ? 0.62 : 0.85); g.fillStyle = F[1]; g.fillRect(x0, y0, bw, bh); g.restore();
      g.globalAlpha = da * 0.85; g.strokeStyle = CREME; g.lineWidth = 1.3; g.lineJoin = "round"; l.l.forEach(function (x) { rand(x, h); }); g.globalAlpha = 1;
    });
  }
  function strich(q, bis, hoch, breite, farbe, muster) {
    g.beginPath(); var n = (q.length - 1) * bis, auf = false;
    for (var i = 0; i <= Math.ceil(n); i++) {
      var a = q[Math.min(i, q.length - 1)]; if (i > n) { var v = q[i - 1], t = n - i + 1; a = [0, 1, 2, 3].map(function (k) { return (v[k] || 0) + ((a[k] || 0) - (v[k] || 0)) * t; }); }
      var h = grund + (hoch ? a[3] || 0 : 0), s = dreh(a, h), da = s[2] > 0 || Math.hypot(s[3], s[4]) * (1 + h) > 1; if (!da) { auf = false; continue; } if (auf) g.lineTo(s[0], s[1]); else g.moveTo(s[0], s[1]); auf = true;
    }
    g.setLineDash(muster || []); g.lineCap = g.lineJoin = "round"; g.lineWidth = breite; g.strokeStyle = farbe; g.stroke(); g.setLineDash([]);
  }
  function linie(q, bis, farbe, muster) { strich(q, bis, false, 4, "#0004"); strich(q, bis, true, 7, "#fffaf0d0"); strich(q, bis, true, 3.8, farbe, muster); }
  function marke(p, farbe, r, h) { var q = dreh(p, h); if (q[2] < 0.04) return null; g.beginPath(); g.arc(q[0], q[1], r, 0, 7); g.fillStyle = farbe; g.fill(); g.lineWidth = 2.4; g.strokeStyle = CREME; g.stroke(); return q; }
  function schild(t, x, y, farbe, gross) { // farbiges Schild mit Text, gibt sein Feld zurück
    g.font = "700 " + (gross ? 19 : 15) + 'px "Zilla Slab", Rockwell, Georgia, serif'; var w = g.measureText(t).width + (gross ? 26 : 16), h = gross ? 34 : 25, k = [x - w / 2, y - h / 2, x + w / 2, y + h / 2];
    return { k: k, male: function () { g.font = "700 " + (gross ? 19 : 15) + 'px "Zilla Slab", Rockwell, Georgia, serif'; g.beginPath(); g.roundRect(k[0], k[1], w, h, gross ? 17 : 6); g.fillStyle = farbe; g.fill(); g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, x, y + 1); } };
  }
  function trifft(a, b) { return a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]; }
  var grund = 0;
  function maleReise(sicht) {
    var h = wahl.halte[stand], t = ruhig ? 1 : klemme((performance.now() - seit) / 1100, 0, 1), feld = null, belegt = [];
    grund = h.land && wahl.laender[h.land] ? wahl.laender[h.land].h / Math.max(1, K.z * 0.62) : 0; g.globalAlpha = sicht;
    h.reihe.slice(0, h.j).forEach(function (x) { if (x.bogen && dreh(x.bogen[0], 0)[2] > -0.05 && dreh(x.p, 0)[2] > -0.05) { g.globalAlpha = sicht * 0.55; linie(x.bogen, 1, x.ton); g.globalAlpha = sicht; } });
    if (h.bogen) linie(h.bogen, weich(t), h.ton); if (h.linie) { strich(h.linie, weich(t), false, 7, "#fffaf0d0"); strich(h.linie, weich(t), false, 3.6, h.ton, [9, 7]); }
    // Karte zum Halt, mit Linie zu ihrem Ort
    var el = h.el, w = el.offsetWidth, hh = el.offsetHeight, q = h.p ? dreh(h.p, grund) : null, da = !q || q[2] > 0.04, x, y, A = M.feld;
    if (q) { var kopf = !!h.kopf, ab = M.schmal ? 16 : 30; x = q[0] + (kopf ? -w / 2 : ab); y = q[1] - hh - (kopf ? ab + 4 : ab); if (y < A[1]) { y = A[1]; if (kopf && y + hh > q[1] - 12) x = q[0] + ab; } if (x + w > A[2]) x = q[1] - 14 > y + hh ? A[2] - w : q[0] - ab - w; }
    else { x = (A[0] + A[2]) / 2 - w / 2; y = A[3] - hh; }
    x = klemme(x, A[0], Math.max(A[0], A[2] - w)); y = klemme(y, A[1], Math.max(A[1], A[3] - hh)); feld = [x - 6, y - 6, x + w + 6, y + hh + 6]; belegt.push(feld);
    el.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px)"; el.classList.toggle("da", da && sicht > 0.9);
    if (q) belegt.push([q[0] - 11, q[1] - 11, q[0] + 11, q[1] + 11]);
    // andere Orte derselben Schicht
    var schilder = [], schon = []; function belegtBei(p) { var ja = schon.some(function (s) { return winkel(s, p) < 0.004; }); schon.push(p); return ja; }
    h.reihe.forEach(function (o) {
      if (o === h || !o.p || h.p && winkel(o.p, h.p) < 0.004) return; if (belegtBei(o.p)) return; var l = o.land && wahl.laender[o.land], m = marke(o.p, o.ton, 5, l ? l.h / Math.max(1, K.z * 0.62) : 0); if (!m) return;
      [[0, -24], [0, 24], [46, 0], [-46, 0]].some(function (v) { var s = schild(o.marke, m[0] + v[0], m[1] + v[1], o.ton); if (s.k[0] < A[0] || s.k[2] > A[2] || s.k[1] < A[1] || s.k[3] > A[3] || belegt.some(function (b) { return trifft(b, s.k); })) return false; belegt.push(s.k); schilder.push(s); return true; });
    });
    if (q && da) {
      g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(klemme(q[0], x + 16, x + w - 16), klemme(q[1], y + 10, y + hh - 10)); g.lineWidth = 2.4; g.strokeStyle = CREME; g.stroke();
      if (t < 1) { g.globalAlpha = sicht * (1 - t) * 0.8; g.beginPath(); g.arc(q[0], q[1], 8 + t * 26, 0, 7); g.lineWidth = 2.5; g.strokeStyle = h.ton; g.stroke(); g.globalAlpha = sicht; }
      marke(h.p, h.ton, 7.5, grund);
    }
    schilder.forEach(function (s) { s.male(); });
    if (h.mass && t > 0.45) [[0.5, 0], [0.35, 0], [0.65, 0], [0.5, -64], [0.5, 64], [0.22, 0]].some(function (a) {
      var p = h.bogen[Math.round((h.bogen.length - 1) * a[0])], z = dreh(p, grund + p[3]), s = schild(h.mass, z[0] + a[1], z[1], h.ton, true);
      if (z[2] < 0 || s.k[3] > A[3] || belegt.some(function (b) { return trifft(s.k, b); })) return false; g.globalAlpha = sicht * weich((t - 0.45) / 0.3); s.male(); return true;
    });
    g.globalAlpha = 1;
  }
  function maleUebersicht(sicht) {
    var orte = []; if (sicht <= 0) return; grund = 0;
    folgen.forEach(function (f) {
      f.orte.forEach(function (o) { o.da = false; }); if (f.aus) return;
      var an = f === wahl, ton = [TON.rot, TON.petrol, TON.lila][f.i % 3]; g.globalAlpha = sicht * (an ? 1 : 0.35);
      f.boegen.forEach(function (b) { strich(b, 1, true, an ? 5 : 3, "#fffaf0b0"); strich(b, 1, true, an ? 2.6 : 1.6, ton); });
      f.orte.forEach(function (o) { var q = dreh(o.p); o.da = q[2] > 0.04; o.x = q[0]; o.y = q[1]; if (o.da) orte[an ? "unshift" : "push"]({ o: o, an: an, ton: ton }); });
    });
    orte.slice().reverse().forEach(function (s) { g.globalAlpha = sicht * (s.an ? 1 : 0.55); marke(s.o.p, s.ton, s.an ? 7 : 5, 0); });
    var belegt = [], fs = M.schmal ? 14 : 16; g.textBaseline = "middle"; g.lineJoin = "round";
    orte.forEach(function (s) {
      if (!s.an && M.schmal) return; g.font = (s.an ? 700 : 600) + " " + fs + 'px "Source Sans 3", "Segoe UI", system-ui, sans-serif';
      var o = s.o, w = g.measureText(o.name).width, re = o.x + 13 + w < M.x0 + M.R0 * 1.1, x = re ? o.x + 13 : o.x - 13, k = [re ? x : x - w, o.y - fs * 0.7, re ? x + w : x, o.y + fs * 0.7];
      if (belegt.some(function (b) { return trifft(k, b); })) return; belegt.push(k); g.globalAlpha = sicht; g.textAlign = re ? "left" : "right"; g.strokeStyle = CREME; g.lineWidth = 4; g.strokeText(o.name, x, o.y); g.fillStyle = TINTE; g.fillText(o.name, x, o.y);
    }); g.globalAlpha = 1;
  }
  function male() {
    if (!B || !M) return;
    var w = weich(e); K.R = (M.R0 + (M.R1 - M.R0) * w) * K.z; K.x = M.x0 + (M.x1 - M.x0) * w; K.y = M.y0 + (M.y1 - M.y0) * w;
    cl = Math.cos(K.lo * RAD); sl = Math.sin(K.lo * RAD); cb = Math.cos(K.la * RAD); sb = Math.sin(K.la * RAD);
    buehne.classList.toggle("tief", K.z > 1.04 && e > 0.3);
    if (M.schmal) { var u = Math.round(H + 24 + (M.feld[3] + 6 - H - 24) * w); if (u !== unten) { unten = u; buehne.style.setProperty("--unten", u + "px"); } } g.clearRect(0, 0, B, H); maleKugel();
    if (wahl.halte.length) { maleLaender(); if (e > 0.6) maleReise(weich((e - 0.6) / 0.35)); else if (karte) karte.classList.remove("da"); }
    maleUebersicht(1 - weich(e / 0.4));
  }

  /* ---------- Ablauf ---------- */
  function schritt(t) {
    // In der Übersicht ziehen die Wolken, dafür reichen 30 Bilder je Sekunde. Nach zwei Minuten ohne Zutun ruht der Globus.
    var zieht = GL && !ruhig && himmelSeit[0] && e < 0.7 && performance.now() - wach < 120000, treib = treibt(); if (zieht && steht && t - alt < 28) { requestAnimationFrame(schritt); return; } if (treib && t - alt < 28 && performance.now() - seit > 1300) { requestAnimationFrame(schritt); return; } // beim Treiben reichen 30 Bilder je Sekunde
    var dt = klemme((t - alt) / 1000, 0, 0.04), ruht = true; alt = t; if (zieht) zeit += dt;
    if (treib) { ziel.lo = basis + 4.5 / ziel.z * Math.sin((performance.now() - seit) / 14000); ruht = false; }
    if (!zug) {
      if (frei) { if (Math.abs(vlo) > 0.5) { K.lo += vlo * dt; vlo *= Math.exp(-dt * 2); ruht = false; } }
      else ["lo", "la", "z"].forEach(function (n) {
        if (ruhig) { K[n] = ziel[n]; schwung[n] = 0; return; }
        var o = 4.6; schwung[n] += (o * o * (ziel[n] - K[n]) - 2 * o * schwung[n]) * dt; K[n] += schwung[n] * dt;
        if (Math.abs(ziel[n] - K[n]) > 0.01 || Math.abs(schwung[n]) > 0.02) ruht = false; else { K[n] = ziel[n]; schwung[n] = 0; }
      });
    }
    var h = e > 0.7 && stand >= 0 ? wahl.halte[stand] : null;
    Object.keys(wahl.laender).forEach(function (n) {
      var l = wahl.laender[n], soll = 0; if (h) Object.keys(h.fokus).forEach(function (f) { if (h.fokus[f].indexOf(n) >= 0) { soll = h.land ? h.land === n ? 0.04 : 0.014 : 0.016; l.farbe = f; } });
      if (Math.abs(soll - l.h) < 0.0003 || ruhig) l.h = soll; else { l.h += (soll - l.h) * (1 - Math.exp(-dt * 5)); ruht = false; }
    });
    if (!ruhig && performance.now() - seit < 1200) ruht = false;
    steht = ruht && !zug; if (zieht) ruht = false; male(); if (sichtbar && !document.hidden && (!ruht || zug)) requestAnimationFrame(schritt); else laeuft = false;
  }
  function los() { wach = performance.now(); steht = false; if (!laeuft && sichtbar && wahl) { laeuft = true; alt = performance.now(); requestAnimationFrame(schritt); } }
  function oben() { return parseFloat(getComputedStyle(szenenbild).top) || 0; }
  function weg() { return szene.offsetHeight - innerHeight + oben(); }
  function rolle() { // Scrollstand: e = Übergang vom Kopf in die Szene, danach der Halt
    if (!M) return; var b = szene.getBoundingClientRect(), o = oben(), vor = e; e = klemme(1 - (b.top - o) / (H * 0.8), 0, 1);
    var N = wahl.halte.length, i = N ? klemme(Math.floor(klemme((o - b.top) / weg(), 0, 1) * N), 0, N - 1) : -1;
    if (i !== stand) halt(i); else if ((vor < 0.55) !== (e < 0.55)) zielen();
    if (e > 0) nahLaden(wahl); if (!misst) pruefeFolgen(); los();
  }
  function halt(i) {
    var vor = wahl.halte[stand]; stand = i; if (karte) { karte.classList.remove("da"); karte.setAttribute("aria-hidden", "true"); karte.tabIndex = -1; } if (i < 0) return;
    var h = wahl.halte[i]; seit = performance.now(); karte = h.el; karte.removeAttribute("aria-hidden"); karte.tabIndex = 0;
    [].forEach.call(wahl.ol.children, function (li, k) { var an = k === h.k; li.classList.toggle("dran", an); if (an) li.firstElementChild.setAttribute("aria-current", "step"); else li.firstElementChild.removeAttribute("aria-current"); });
    if (!vor || vor.reihe !== h.reihe || !leiste.children.length) {
      leiste.textContent = ""; h.reihe.forEach(function (x, j) { var b = neu("button", "", leiste); b.type = "button"; neu("span", "", b).textContent = x.marke; b.addEventListener("click", function () { springe(i - h.j + j); }); });
    }
    [].forEach.call(leiste.children, function (b, j) { if (j === h.j) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current"); });
    var beleg = $(".dran .einblick-start", wahl.ol); if (beleg) beleg.href = h.el.href; beschrifte(h);
    nachweis.textContent = h.nachweis ? "Photo: " + h.nachweis : ""; nachweis.hidden = !h.nachweis; if (h.quelle) nachweis.href = h.quelle;
    var n = wahl.halte[i + 1]; if (n && n.lade) n.lade(); if (h.lade) h.lade(); zielen(); los();
  }
  function hin(i, sofort) { var N = wahl.halte.length; selbst = performance.now() + 1600; scrollTo({ top: scrollY + szene.getBoundingClientRect().top - oben() + weg() * (i + 0.5) / N, behavior: ruhig || sofort ? "auto" : "smooth" }); }

  // Karten der Halte: Links in den Atlas, Fotos erst kurz vor dem Halt
  mit.forEach(function (f) { f.halte.forEach(function (h) {
    var a = h.el = neu("a", "ort-karte" + (h.kopf ? " portraet" : h.bild ? " foto" : "") + (h.zahl ? " zahl" : ""), karten); a.href = "weltlage-atlas/#folge-" + f.id + "--" + h.szene + "--belege"; a.tabIndex = -1; a.setAttribute("aria-hidden", "true"); a.style.setProperty("--ton", h.ton);
    if (h.bild || h.kopf) { var im = neu("img", "", a); im.alt = ""; im.width = h.kopf ? 240 : 480; im.height = h.kopf ? 240 : 270; h.lade = function () { if (!im.getAttribute("src")) im.src = "../bilder/weltlage/" + (h.bild || h.kopf) + ".webp"; }; }
    if (h.zahl) neu("strong", "", a).textContent = h.zahl; h.b = neu("b", "", a); h.b.textContent = h.titel; h.s = neu("span", "", a); h.s.textContent = h.text;
  });
    [].forEach.call(f.ol.children, function (li, k) { li.firstElementChild.addEventListener("click", function () { springe(f.halte.findIndex(function (h) { return h.k === k; })); }); });
  });

  // Drei Folgen auf einmal, ältere über Blättern. Liste, Folgenwahl und Schauplätze zeigen immer dieselben drei
  var JE = 3, blatt = 0, neuer = null, aelter = null;
  function blaettere(n) {
    blatt = klemme(n, 0, Math.ceil(folgen.length / JE) - 1);
    folgen.forEach(function (f) { f.aus = Math.floor(f.i / JE) !== blatt; f.b.parentNode.hidden = f.aus; });
    knoepfe.forEach(function (b) { var f = folgen.filter(function (x) { return x.id === b.dataset.folge; })[0]; b.hidden = !f || Math.floor(f.i / JE) !== Math.floor(wahl.i / JE); });
    if (neuer) { neuer.disabled = !blatt; aelter.disabled = (blatt + 1) * JE >= folgen.length; } los();
  }
  if (folgen.length > JE) {
    var kopf = neu("div", "themen-blaettern"), h2 = liste.previousElementSibling; h2.before(kopf); kopf.append(h2);
    neuer = neu("button", "", kopf); aelter = neu("button", "", kopf); neuer.type = aelter.type = "button"; neuer.textContent = "Newer"; aelter.textContent = "Older";
    neuer.addEventListener("click", function () { blaettere(blatt - 1); }); aelter.addEventListener("click", function () { blaettere(blatt + 1); });
  }
  liste.classList.add("geblaettert");

  function waehle(f) {
    if (f === wahl) return; if (!ton.paused) ton.pause(); if (karte) karte.classList.remove("da"); wahl = f; karte = null; stand = -2; leiste.textContent = "";
    folgen.forEach(function (x) { x.b.setAttribute("aria-pressed", x === f); if (x.ol) x.ol.hidden = x !== f; }); knoepfe.forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.folge === f.id); }); blaettere(Math.floor(f.i / JE));
    szene.style.setProperty("--n", (f.halte.length * HOCH).toFixed(2)); history.replaceState(Object.assign({}, history.state, { folge: f.id }), ""); messen(); if (stand === -2) halt(-1); tonHalt = f.pos ? haltBei(f.pos) : -1; folgt = stand === tonHalt && inReise(); bauLeiste(); zielen();
  }
  folgen.forEach(function (f) { f.b.addEventListener("click", function () { waehle(f); zielen(); los(); }); });
  if (knoepfe.length) { knoepfe[0].parentNode.hidden = false; knoepfe.forEach(function (b) { b.addEventListener("click", function () { var f = folgen.find(function (x) { return x.id === b.dataset.folge; }); if (f === wahl) return; waehle(f); hin(f.pos ? haltBei(f.pos) : 0); }); }); }

  /* ---------- Ton ---------- */
  // folgt: die Seite scrollt mit. Wer selbst weiterscrollt, löst sich davon, der Ton läuft weiter. „Zum Ton“ holt zurück.
  // selbst: bis zu diesem Zeitpunkt stammt das Scrollen von hier und nicht vom Nutzer.
  function haltBei(s) { var i = 0; wahl.halte.forEach(function (h, k) { if (s >= h.t - 0.05) i = k; }); return i; }
  function uhrzeit(s) { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }
  function gesprochen(s) { s = Math.floor(s); return Math.floor(s / 60) + " minutes " + s % 60 + " seconds"; }
  function symbol(b, an) { b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + (an ? "M6 4.5h4.2v15H6zM13.8 4.5H18v15h-4.2z" : "M7 4.5v15l12-7.500z") + '"/></svg>'; b.setAttribute("aria-label", an ? "Pause" : "Play"); }
  function knopf(klasse, in_, was) { var b = neu("button", klasse, in_); b.type = "button"; b.addEventListener("click", was); return b; }
  var geladen = null, wunsch = null, gesichert = 0, zu = false, TEMPI = [1, 1.25, 1.5, 2], tempo = 1; ton.preload = "none";
  var tonleiste = neu("div", "ton"), start = knopf("sp-play", tonleiste, function () { if (ton.paused) spiele(); else ton.pause(); }), spur = neu("div", "ton-spur", tonleiste), marken = neu("div", "ton-marken", spur), regler = neu("input", "", spur), uhr = neu("span", "sp-uhr", tonleiste);
  var schnell = knopf("ton-tempo", tonleiste, function () { tempo = TEMPI[(TEMPI.indexOf(tempo) + 1) % TEMPI.length]; zeigeTempo(); }), her = knopf("ton-her", tonleiste, zurStelle); her.textContent = "Go to audio";
  tonleiste.setAttribute("role", "group"); tonleiste.setAttribute("aria-label", "Listen to the episode"); regler.type = "range"; regler.min = 0; regler.step = 1; regler.setAttribute("aria-label", "Position in the episode"); alle(".szene-schritte", szene)[0].before(tonleiste);
  var mini = neu("div", "mini-player"), miniStart = knopf("sp-play", mini, function () { start.click(); }), miniTitel = neu("a", "", mini), miniUhr = neu("span", "sp-uhr", mini), miniZu = knopf("mini-zu", mini, function () { zu = true; ton.pause(); HOEREN.vergiss(); zeigeTon(); });
  mini.hidden = true; mini.setAttribute("role", "region"); mini.setAttribute("aria-label", "Now playing"); miniTitel.href = "#aufbau"; miniTitel.addEventListener("click", function (ev) { ev.preventDefault(); zurStelle(); });
  miniZu.setAttribute("aria-label", "Stop"); miniZu.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'; document.body.append(mini);

  function inReise() { var b = szene.getBoundingClientRect(); return b.top <= oben() + 2 && b.bottom >= innerHeight - 40; }
  function sichere() { gesichert = Date.now(); if (geladen && geladen.pos > 0) HOEREN.merke({ id: geladen.id, atlas: true, titel: geladen.titel, url: "weltlage.html#folge-" + geladen.id, datei: geladen.ton, pos: geladen.pos, dauer: geladen.dauer, tempo: tempo, spielt: !ton.paused }); }
  function setze(s) { // Stelle im Ton; vor dem Laden merken, iOS nimmt sie sonst nicht an
    wahl.pos = klemme(s, 0, wahl.dauer - 1); tonHalt = haltBei(wahl.pos); if (geladen === wahl && ton.readyState > 0) ton.currentTime = wahl.pos; else wunsch = wahl.pos; zeigeTon();
  }
  function spiele(anfang) {
    zu = false; if (geladen !== wahl) { geladen = wahl; wunsch = wahl.pos; ton.src = wahl.ton; }
    if (!anfang && !wahl.pos && stand > 0 && inReise()) setze(wahl.halte[stand].t); // wer schon vorgescrollt hat, hört ab dort
    tonHalt = haltBei(wahl.pos); folgt = true; if (stand !== tonHalt || !inReise()) hin(tonHalt);
    var v = ton.play(); if (v) v.catch(function () { zeigeTon(); });
  }
  function zurStelle() { folgt = true; tonHalt = haltBei(wahl.pos); hin(tonHalt); zeigeTon(); }
  function springe(i) { if (wahl.pos > 0 || !ton.paused) { setze(wahl.halte[i].t); folgt = true; } hin(i); }
  function pruefeFolgen() { if (!wahl || performance.now() < selbst) return; var f = inReise() && stand === tonHalt; if (f !== folgt || !mini.hidden === inReise()) { folgt = f; zeigeTon(); } }
  function beschrifte(h) { // Zahlen, die gerade im Ton fallen, stehen kurz auf der Karte
    var k = h.takt && !ton.paused && wahl.pos >= h.takt[0] && wahl.pos < h.takt[1] ? h.takt : null; if (h.zeigtTakt === !!k) return;
    h.zeigtTakt = !!k; h.b.textContent = k ? k[2] : h.titel; h.s.textContent = k ? k[3] : h.text; h.el.classList.toggle("takt", !!k); los();
  }
  function zeigeTempo() { ton.defaultPlaybackRate = ton.playbackRate = tempo; schnell.textContent = String(tempo) + "×"; schnell.setAttribute("aria-label", "Speed " + String(tempo) + " times, change"); }
  function zeigeTon() {
    var an = !ton.paused, p = wahl.pos, weit = !folgt && p > 0; if (start.dataset.an !== String(an)) { start.dataset.an = an; symbol(start, an); symbol(miniStart, an); }
    regler.value = p; regler.setAttribute("aria-valuetext", gesprochen(p) + " of " + gesprochen(wahl.dauer)); uhr.textContent = uhrzeit(p) + " / " + uhrzeit(wahl.dauer); tonleiste.style.setProperty("--stand", p / wahl.dauer);
    her.hidden = !weit; tonleiste.classList.toggle("weit", weit); mini.hidden = zu || !p || !geladen || inReise(); document.documentElement.classList.toggle("hoert", !mini.hidden);
    if (!mini.hidden) { miniTitel.textContent = wahl.titel; miniUhr.textContent = uhrzeit(p); mini.style.setProperty("--stand", p / wahl.dauer); }
  }
  function bauLeiste() { // Kapitelstriche der gewählten Folge
    if (!wahl.dauer) return; marken.textContent = ""; regler.max = Math.floor(wahl.dauer); var k = 0;
    wahl.halte.forEach(function (h) { if (h.k > k) { k = h.k; neu("i", "", marken).style.left = h.t / wahl.dauer * 100 + "%"; } }); zeigeTon();
  }
  regler.addEventListener("input", function () { setze(+regler.value); folgt = true; if (stand !== tonHalt) hin(tonHalt, true); });
  regler.addEventListener("keydown", function (ev) { var s = { ArrowLeft: -5, ArrowRight: 5, PageDown: -60, PageUp: 60 }[ev.key]; if (!s) return; ev.preventDefault(); setze(wahl.pos + s); folgt = true; if (stand !== tonHalt) hin(tonHalt, true); });
  ton.addEventListener("loadedmetadata", function () { if (wunsch != null) { ton.currentTime = wunsch; wunsch = null; } ton.playbackRate = tempo; });
  ton.addEventListener("timeupdate", function () {
    if (wunsch != null || geladen !== wahl) return; wahl.pos = ton.currentTime; var i = haltBei(wahl.pos);
    if (i !== tonHalt) { tonHalt = i; if (folgt && !ton.paused && i !== stand) hin(i, Math.abs(i - stand) > 1); else pruefeFolgen(); }
    if (stand >= 0) beschrifte(wahl.halte[stand]); zeigeTon(); if (Date.now() - gesichert > 2000) sichere();
  });
  ton.addEventListener("play", function () { document.dispatchEvent(new CustomEvent("hoert", { detail: wahl.id })); zeigeTon(); melde(); los(); });
  ton.addEventListener("pause", function () { if (geladen) { zeigeTon(); if (stand >= 0) beschrifte(wahl.halte[stand]); if (!ton.ended && !zu) sichere(); } });
  ton.addEventListener("ended", function () { setze(0); folgt = false; HOEREN.vergiss(); zeigeTon(); });
  addEventListener("pagehide", function () { if (!ton.paused) sichere(); });
  document.addEventListener("hoert", function (ev) { if (ev.detail === "weiter") ton.pause(); });
  // Mausrad, Finger und Tasten gehen immer vor
  ["wheel", "touchmove"].forEach(function (n) { addEventListener(n, function () { selbst = 0; }, { passive: true }); });
  addEventListener("keydown", function (ev) { if (/^(Arrow(Up|Down)|Page(Up|Down)|Home|End| )$/.test(ev.key)) selbst = 0; });
  function melde() { // Sperrbildschirm und Kopfhörertasten
    if (!("mediaSession" in navigator)) return; var m = navigator.mediaSession, f = wahl, bild = f.halte.find(function (h) { return h.bild; });
    m.metadata = new MediaMetadata({ title: f.titel, artist: "Weltlage (AI voice)", artwork: bild ? [{ src: "../bilder/weltlage/" + bild.bild + ".webp", sizes: "480x270", type: "image/webp" }] : [] });
    [["play", function () { spiele(); }], ["pause", function () { ton.pause(); }], ["seekbackward", function () { setze(f.pos - 15); }], ["seekforward", function () { setze(f.pos + 30); }], ["seekto", function (ev) { setze(ev.seekTime); }]].forEach(function (x) { try { m.setActionHandler(x[0], x[1]); } catch (er) { /* nicht unterstützt */ } });
  }
  folgen.forEach(function (f) { var a = $("li[data-folge='" + f.id + "'] a", liste); if (f.ton) a.addEventListener("click", function (ev) { ev.preventDefault(); waehle(f); spiele(true); }); });
  // Aufruf von anderen Seiten: #hoeren-<ID> spielt ab, #folge-<ID> zeigt die Folge und spielt nur weiter, wenn sie gerade lief.
  // Dahinter darf @<Sekunde> stehen, ohne ID gilt die neueste Folge.
  function ausAdresse() {
    var m = location.hash.match(/^#(folge|hoeren)(?:-([^@]+))?(?:@(\d+))?$/), f = m && (m[2] ? mit.find(function (x) { return x.id === m[2]; }) : mit[0]); if (!f) return false;
    var d = HOEREN.lies(), lief = d && !d.fremd && d.id === f.id && HOEREN.lief(d);
    history.replaceState(history.state, "", location.pathname + location.search); waehle(f); if (m[3]) setze(+m[3]); if (m[1] === "hoeren" || lief) spiele(true); else zurStelle(); return true;
  }

  /* ---------- Maße ---------- */
  function messen() {
    var o = oben(), br = szenenbild.getBoundingClientRect(), hr = haupt.getBoundingClientRect(), p = platz.getBoundingClientRect(), r = raum.getBoundingClientRect(); if (!p.width || !r.width) return;
    var schmal = r.top > text.getBoundingClientRect().bottom - 5, start = innerWidth < 832 ? p.top - hr.top - 8 : 0, ende = szene.getBoundingClientRect().bottom - hr.top;
    bahn.style.top = start + "px"; bahn.style.height = ende - start + "px"; B = buehne.clientWidth; H = buehne.clientHeight;
    var x = r.left - br.left + br.left - buehne.getBoundingClientRect().left, y = r.top - br.top, f = fuss.offsetHeight + 10, h = r.height - f, dm = Math.min(2, devicePixelRatio || 1);
    M = { schmal: schmal, x0: p.left - buehne.getBoundingClientRect().left + p.width / 2, y0: p.top - hr.top - start + p.height / 2, R0: p.width * 0.47, x1: x + r.width / 2, y1: y + h / 2, R1: schmal ? Math.min(r.width * 0.46, h * 0.74) : Math.min(r.width, h) * 0.465, feld: [Math.max(8, x + 4), Math.max(8, y + 4), Math.min(B - 8, x + r.width - 4), y + h] };
    if (schmal) M.y1 = y + M.R1 + 2; // am Handy größer, unten läuft er weich aus, darunter liegt die Leiste
    buehne.classList.toggle("schmal", schmal); unten = null; buehne.style.setProperty("--maske", (schmal ? y - 6 : x - 26) + "px");
    if (kugel.width !== Math.round(B * dm) || kugel.height !== Math.round(H * dm) || d !== dm) { d = dm; kugel.width = c.width = Math.round(B * d); kugel.height = c.height = Math.round(H * d); }
    g.setTransform(d, 0, 0, d, 0, 0); var src = "../bilder/erde-tag" + (M.R1 * d * Math.PI > 1500 ? "" : "-klein") + ".webp"; if (welt.getAttribute("src") !== src && !/tag\.webp/.test(welt.getAttribute("src") || "")) welt.src = src;
    misst = true; rolle(); misst = false; if (folgt && stand !== tonHalt && !ton.paused) hin(tonHalt, true); zielen(); los();
  }

  /* ---------- Drehen und Antippen ---------- */
  function lage(ev) { var b = c.getBoundingClientRect(); return [ev.clientX - b.left, ev.clientY - b.top]; }
  function treffer(ev) {
    if (e > 0.3) return null; var p = lage(ev), best = null, nah = ev.pointerType === "mouse" ? 16 : 24;
    folgen.forEach(function (f) { f.orte.forEach(function (o) { var w = Math.hypot(o.x - p[0], o.y - p[1]); if (o.da && w < nah) { nah = w; best = { f: f, o: o }; } }); }); return best;
  }
  function aufKugel(ev) { var p = lage(ev); return Math.hypot(p[0] - K.x, p[1] - K.y) < K.R; }
  c.addEventListener("pointerdown", function (ev) { if (!aufKugel(ev)) return; zug = { x: ev.clientX, y: ev.clientY, t: ev.timeStamp, weg: 0 }; vlo = 0; c.setPointerCapture(ev.pointerId); });
  c.addEventListener("pointermove", function (ev) {
    if (!zug) { c.classList.toggle("greif", aufKugel(ev)); c.classList.toggle("ort", !!treffer(ev)); return; }
    var f = 58 / K.R, dx = ev.clientX - zug.x, dy = ev.clientY - zug.y; frei = true; schwung = { lo: 0, la: 0, z: 0 }; K.lo -= dx * f; if (ev.pointerType === "mouse") K.la = klemme(K.la + dy * f, -75, 75);
    vlo = -dx * f / Math.max(0.008, (ev.timeStamp - zug.t) / 1000); zug = { x: ev.clientX, y: ev.clientY, t: ev.timeStamp, weg: zug.weg + Math.hypot(dx, dy) }; los();
  });
  ["pointerup", "pointercancel"].forEach(function (n) { c.addEventListener(n, function (ev) {
    if (!zug) return; var w = zug.weg; if (ev.timeStamp - zug.t > 80) vlo = 0; vlo = klemme(vlo, -300, 300); zug = null;
    if (n === "pointerup" && w < 6) { var h = treffer(ev); if (h) { waehle(h.f); var q = h.o.p; stelleZiel(Math.atan2(q[0], q[2]) / RAD, Math.asin(q[1]) / RAD * 0.85, 1); } } los();
  }); });

  addEventListener("scroll", rolle, { passive: true }); addEventListener("resize", messen); new ResizeObserver(messen).observe(haupt);
  new IntersectionObserver(function (x) { sichtbar = x[x.length - 1].isIntersecting; if (sichtbar) los(); }).observe(bahn); document.addEventListener("visibilitychange", los);
  var gemerkt = history.state && history.state.folge, hoert = HOEREN.lies(), wieder = hoert && !hoert.fremd && mit.find(function (f) { return f.id === hoert.id; });
  if (wieder) { wieder.pos = hoert.pos; if (hoert.tempo) tempo = hoert.tempo; }
  zeigeTempo(); waehle(wieder && HOEREN.lief(hoert) && wieder || folgen.find(function (f) { return f.id === gemerkt; }) || wieder || folgen[0]); K.lo = ziel.lo; K.la = ziel.la; los();
  if (!ausAdresse() && wieder && HOEREN.lief(hoert)) spiele(); addEventListener("hashchange", ausAdresse);
})();
