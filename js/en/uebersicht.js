// Erzeugt von quelle/bauen.py aus js/uebersicht.js
// Projektübersicht am PC: Filter nach Kategorie, Kartengröße nach Platz, bei Bedarf Seiten zum Umblättern.
(function () {
  "use strict";
  var abschnitte = [].slice.call(document.querySelectorAll(".kategorie")), karten = [].slice.call(document.querySelectorAll(".auslage .karte")), raum = document.getElementById("inhalt");
  var leiste = document.createElement("div"), filter = document.createElement("div"), blatt = document.createElement("div"), wahl = "alle", seite = 0;
  leiste.className = "ueb-leiste"; filter.className = "ueb-filter"; blatt.className = "ueb-blatt"; filter.setAttribute("role", "group"); filter.setAttribute("aria-label", "Category");
  function knopf(text, tun) { var b = document.createElement("button"); b.type = "button"; b.textContent = text; b.addEventListener("click", tun); return b; }
  function art(id, text) { var b = knopf(text, function () { wahl = id; seite = 0; ordne(); }); b.dataset.art = id; filter.append(b); }
  if (abschnitte.length > 1) art("alle", "All"); if (abschnitte.length > 1) abschnitte.forEach(function (a) { art(a.id, a.querySelector("h2").textContent); });
  var vor = knopf("Back", function () { seite--; ordne(); }), nach = knopf("Next", function () { seite++; ordne(); }), stand = document.createElement("span"); stand.setAttribute("role", "status");
  blatt.append(vor, stand, nach); leiste.append(filter, blatt); document.querySelector(".uebersicht-kopf").append(leiste);
  function ordne() {
    if (!SCHIRM.matches) { karten.forEach(function (k) { k.hidden = false; }); abschnitte.forEach(function (a) { a.classList.remove("weg"); }); return; }
    if (location.hash && wahl === "alle" && document.getElementById(location.hash.slice(1)) && !ordne.war) wahl = location.hash.slice(1);
    ordne.war = true;
    [].forEach.call(filter.children, function (b) { b.setAttribute("aria-pressed", b.dataset.art === wahl); });
    abschnitte.forEach(function (a) { a.classList.toggle("weg", a.id === "archiv" ? wahl !== "archiv" : wahl !== "alle" && wahl !== a.id); });
    var da = karten.filter(function (k) { return wahl === "alle" || k.closest(".kategorie").id === wahl; });
    var rem = parseFloat(getComputedStyle(document.documentElement).fontSize), luecke = 1.6 * rem, stil = getComputedStyle(raum);
    var B = raum.clientWidth - parseFloat(stil.paddingLeft) - parseFloat(stil.paddingRight), H = raum.clientHeight - document.querySelector(".uebersicht-kopf").offsetHeight - 2.6 * rem;
    // größte Karte, bei der alles passt; kleiner als 17rem wird sie nicht, dann wird geblättert
    var hoch = 0, reihen = 1, spalten = 1, r, s, h;
    for (r = 1; r <= 3; r++) { s = Math.ceil(da.length / r); h = Math.min(31 * rem, (H - (r - 1) * luecke) / r, ((B + luecke) / s - luecke) * 88 / 63 - 1); if (h >= 17 * rem && h > hoch) { reihen = r; spalten = s; hoch = h; } }
    if (!hoch) for (r = 1; r <= 3; r++) { h = Math.min(31 * rem, (H - (r - 1) * luecke) / r); s = Math.floor((B + luecke) / (h * 63 / 88 + luecke)); if (h >= 17 * rem || r === 1) { reihen = r; spalten = s; hoch = h; if (r * s >= da.length) break; } }
    var pro = Math.max(1, reihen * spalten), n = Math.max(1, Math.ceil(da.length / pro)); seite = Math.max(0, Math.min(n - 1, seite));
    // Bleibt mit hohen Karten viel Platz leer, liegen sie quer: Bild links, Text rechts. Bleibt genau ein Platz übrig, wird das neueste Projekt doppelt breit.
    var quer = 0, breit = 0, wq = 0, q, w;
    if (da.length > 4 && reihen * hoch + (reihen - 1) * luecke < H * .72) for (r = 2; r <= 4; r++) {
      s = Math.ceil(da.length / r); w = (B - (s - 1) * luecke) / s - .5; q = Math.min((H - (r - 1) * luecke) / r, w / 1.3); if (w >= 17 * rem && q >= 9.5 * rem && w * q > wq * quer) { quer = q; wq = w; reihen = r; spalten = s; }
    }
    if (quer) { hoch = quer; breit = reihen * spalten - da.length === 1 ? 1 : 0; }
    raum.classList.toggle("quer", !!quer); raum.style.setProperty("--kb", wq + "px"); raum.style.setProperty("--kh", hoch + "px");
    var gross = breit ? da.filter(function (k) { return k.querySelector(".neu-marke"); })[0] || da[0] : null; karten.forEach(function (k) { k.classList.toggle("doppelt", k === gross); if (k === gross) k.querySelector(".stich").sizes = "34rem"; });
    karten.forEach(function (k) { var i = da.indexOf(k); k.hidden = i < seite * pro || i >= (seite + 1) * pro; });
    blatt.hidden = n < 2; stand.textContent = (seite + 1) + " of " + n; vor.disabled = seite === 0; nach.disabled = seite === n - 1;
  }
  function fertig() { raum.classList.add("geordnet"); }
  addEventListener("resize", ordne); SCHIRM.addEventListener("change", ordne);
  addEventListener("hashchange", function () { ordne.war = false; wahl = "alle"; seite = 0; ordne(); }); ordne(); fertig();
})();
