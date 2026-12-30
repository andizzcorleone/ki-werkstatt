// Erzeugt von quelle/bauen.py aus js/kugel.js
// Kleiner Globus für „Frag die Folgen“: Satellitenbild auf einer Kugel (WebGL), Marken darüber, weicher Flug von Ort zu Ort.
// KUGEL(leinwand, marken) liefert { orte(liste), flug(lon, lat, zoom, name), frei() }. Ohne WebGL bleibt die Bühne dunkel.
window.KUGEL = function (leinwand, marken) {
  "use strict";
  var RAD = Math.PI / 180, ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches, gl = leinwand.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false }), g = marken.getContext("2d");
  var K = { lo: -50, la: 18, z: 1 }, von = null, nach = null, start = 0, dauer = 0, liste = [], ziel = null, laeuft = false, sichtbar = true, da = false, alt = 0, u = {}, B = 0, H = 0, d = 1;
  if (!gl) return { orte: function () {}, flug: function () {}, frei: function () {} };
  var VS = "#version 300 es\nin vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }", FS = "#version 300 es\n" +
    "precision highp float; uniform vec2 c, rot; uniform float R; uniform sampler2D karte; out vec4 o; const float PI = 3.14159265;\n" +
    "void main() { vec2 p = (gl_FragCoord.xy - c) / R; float r = length(p), aa = 1.3 / R, w = max(0., r - 1.); float s = .5 * exp(-w * 22.) + .18 * exp(-w * 6.); vec4 schein = vec4(vec3(.36, .66, 1.) * s, s * .7);\n" +
    "if (r > 1. + aa) { o = schein; return; }\n" +
    "float z = sqrt(max(0., 1. - r * r)), cp = cos(rot.y), sp = sin(rot.y), x = z * cp - p.y * sp, y = z * sp + p.y * cp, lon = atan(p.x, x) + rot.x, lat = asin(clamp(y, -1., 1.));\n" +
    "float u = lon / (2. * PI) + .5, v = .5 - lat / PI, uA = fract(u), uB = fract(u + .5) - .5; vec2 gA = vec2(dFdx(uA), dFdy(uA)), gB = vec2(dFdx(uB), dFdy(uB)), gu = dot(gA, gA) <= dot(gB, gB) ? gA : gB, gv = vec2(dFdx(v), dFdy(v));\n" +
    "vec3 f = textureGrad(karte, vec2(uA, v), vec2(gu.x, gv.x), vec2(gu.y, gv.y)).rgb, n = vec3(p, z), L = normalize(vec3(-.45, .5, .75)); float li = max(0., dot(n, L)), meer = smoothstep(.04, .14, f.b - f.r);\n" +
    "vec3 k = pow(f, vec3(1.75)) * (.4 + 1. * li) + vec3(1., .9, .72) * pow(max(0., dot(normalize(L + vec3(0., 0., 1.)), n)), 60.) * .16 * meer + vec3(.25, .55, 1.) * pow(1. - z, 2.6) * .55;\n" +
    "k = pow(1. - exp(-k * 1.7), vec3(1. / 2.1)); o = mix(schein, vec4(min(k, 1.), 1.), clamp((1. + aa - r) / (2. * aa), 0., 1.)); }";
  var pr = gl.createProgram();
  [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].forEach(function (s) { var x = gl.createShader(s[0]); gl.shaderSource(x, s[1]); gl.compileShader(x); gl.attachShader(pr, x); });
  gl.linkProgram(pr); gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  var a = gl.getAttribLocation(pr, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0); ["c", "rot", "R"].forEach(function (n) { u[n] = gl.getUniformLocation(pr, n); });
  var welt = new Image(); welt.onload = function () {
    var an = gl.getExtension("EXT_texture_filter_anisotropic"); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, welt); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    da = true; leinwand.classList.add("da"); los();
  };
  welt.src = innerWidth < 832 ? "../bilder/erde-tag-klein.webp" : "../bilder/erde-tag.webp";
  leinwand.addEventListener("webglcontextlost", function () { da = false; leinwand.hidden = marken.hidden = true; });
  function weich(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function lage(o, R, x, y) { var l = (o.lo - K.lo) * RAD, b = o.la * RAD, p = K.la * RAD; return [x + R * Math.cos(b) * Math.sin(l), y - R * (Math.sin(b) * Math.cos(p) - Math.cos(b) * Math.cos(l) * Math.sin(p)), Math.sin(b) * Math.sin(p) + Math.cos(b) * Math.cos(l) * Math.cos(p)]; }
  function male(jetzt) {
    var R = Math.min(B, H) * .45 * K.z, x = B / 2, y = H * (ziel ? .4 : .47); if (!B) return;
    gl.viewport(0, 0, leinwand.width, leinwand.height); gl.uniform2f(u.c, x * d, leinwand.height - y * d); gl.uniform1f(u.R, R * d); gl.uniform2f(u.rot, K.lo * RAD, K.la * RAD); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, B, H); if (!da) return;
    var puls = ruhig ? .4 : jetzt / 1600 % 1;
    liste.forEach(function (o) {
      if (ziel && Math.abs(o.lo - ziel.lo) + Math.abs(o.la - ziel.la) < .3) return; var q = lage(o, R, x, y); if (q[2] < .05) return;
      if (o.an) { g.beginPath(); g.arc(q[0], q[1], 6 + puls * 16, 0, 7); g.strokeStyle = "rgba(244,189,42," + (1 - puls) * .8 + ")"; g.lineWidth = 2; g.stroke(); }
      g.beginPath(); g.arc(q[0], q[1], o.an ? 5.5 : 3, 0, 7); g.fillStyle = o.an ? "#f4bd2a" : "#fffaf0b0"; g.fill();
    });
    if (!ziel || !ziel.name) return; var z = lage(ziel, R, x, y); if (z[2] < .05) return;
    g.beginPath(); g.arc(z[0], z[1], 8 + puls * 26, 0, 7); g.strokeStyle = "rgba(244,189,42," + (1 - puls) + ")"; g.lineWidth = 2.5; g.stroke();
    g.beginPath(); g.arc(z[0], z[1], 7, 0, 7); g.fillStyle = "#f4bd2a"; g.fill(); g.strokeStyle = "#17211f"; g.lineWidth = 2; g.stroke();
    g.font = '700 18px "Zilla Slab", Rockwell, Georgia, serif'; g.textBaseline = "middle"; var w = g.measureText(ziel.name).width + 24, sx = Math.max(6, Math.min(B - w - 6, z[0] - w / 2)), sy = z[1] - 50;
    g.beginPath(); g.roundRect(sx, sy, w, 32, 16); g.fillStyle = "#fffaf0"; g.fill(); g.fillStyle = "#17211f"; g.fillText(ziel.name, sx + 12, sy + 17);
  }
  function schritt(t) {
    var dt = Math.min(.05, (t - alt) / 1000); alt = t;
    if (nach) {
      var k = ruhig ? 1 : Math.min(1, (t - start) / dauer), s = weich(k); K.lo = von.lo + (nach.lo - von.lo) * s; K.la = von.la + (nach.la - von.la) * s;
      K.z = von.z + (nach.z - von.z) * s - Math.sin(Math.PI * s) * nach.hoch; if (k === 1) nach = null; // beim Flug kurz zurück, dann heran
    } else if (!ziel && !ruhig) K.lo += dt * 4;
    male(t); if (sichtbar && !document.hidden && (!ruhig || nach)) requestAnimationFrame(schritt); else laeuft = false;
  }
  function los() { if (!laeuft && sichtbar && B) { laeuft = true; alt = performance.now(); requestAnimationFrame(schritt); } }
  function fliege(lo, la, z) {
    var weit = ((lo - K.lo + 540) % 360 + 360) % 360 - 180; von = { lo: K.lo, la: K.la, z: K.z }; nach = { lo: K.lo + weit, la: la, z: z, hoch: 0 };
    var weg = Math.hypot(weit, la - K.la); nach.hoch = Math.min(.5, weg / 90) * Math.max(0, Math.min(von.z, z) - .8); dauer = Math.min(2200, 900 + weg * 14); start = performance.now(); los();
  }
  new ResizeObserver(function () {
    B = leinwand.clientWidth; H = leinwand.clientHeight; d = Math.min(2, devicePixelRatio || 1); if (!B) return;
    leinwand.width = marken.width = Math.round(B * d); leinwand.height = marken.height = Math.round(H * d); los(); if (!laeuft) male(performance.now());
  }).observe(leinwand);
  new IntersectionObserver(function (e) { sichtbar = e[e.length - 1].isIntersecting; los(); }).observe(leinwand); document.addEventListener("visibilitychange", los);
  return {
    orte: function (x) { liste = x; los(); },
    flug: function (lo, la, z, name) { if (ziel && ziel.lo === lo && ziel.la === la && ziel.name === name) return; ziel = { lo: lo, la: la, name: name }; fliege(lo, Math.max(-60, Math.min(65, la)), z); },
    schau: function (lo, la) { ziel = null; fliege(lo, la, 1); },
    frei: function () { ziel = null; fliege(K.lo, 18, 1); }
  };
};
