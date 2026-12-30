// Erzeugt von quelle/bauen.py aus js/suche.js
// Schnellsuche über Seiten, Folgen und Artikelabschnitte. Öffnet mit Strg+K oder "/".
(function () {
  "use strict";
  var knopf = document.getElementById("suchknopf"), dialog, feld, liste, stand, treffer = [], wahl = 0;
  var WURZEL = document.documentElement.dataset.wurzel || "";
  if (!window.HTMLDialogElement) return;
  knopf.hidden = false;
  function ohne(s) { return s.toLowerCase().replace(/ä/g, "a").replace(/ö/g, "o").replace(/ü/g, "u").replace(/ß/g, "s"); }
  function baue() {
    dialog = document.createElement("dialog"); dialog.className = "suche"; dialog.setAttribute("aria-label", "Search");
    dialog.innerHTML = '<div class="suche-kopf"><input type="search" id="suchfeld" placeholder="For example Copilot, F0 or refresh" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="suchliste" aria-label="Search term"><button type="button">Close</button></div><ul id="suchliste" role="listbox" aria-label="Results"></ul><p role="status"></p>';
    document.body.append(dialog); feld = dialog.querySelector("input"); liste = dialog.querySelector("ul"); stand = dialog.querySelector("p");
    dialog.querySelector("button").addEventListener("click", function () { dialog.close(); });
    dialog.addEventListener("click", function (e) { if (e.target === dialog) dialog.close(); });
    feld.addEventListener("input", suche);
    feld.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); markiere((wahl + (e.key === "ArrowDown" ? 1 : -1) + treffer.length) % (treffer.length || 1)); }
      if (e.key === "Enter" && treffer[wahl]) { e.preventDefault(); liste.children[wahl].firstChild.click(); }
    });
  }
  function markiere(n) {
    wahl = n;
    [].forEach.call(liste.children, function (li, i) { li.setAttribute("aria-selected", i === n); if (i === n) { li.scrollIntoView({ block: "nearest" }); feld.setAttribute("aria-activedescendant", li.id); } });
  }
  function hervor(ziel, text, worte) {
    var klein = ohne(text), i = 0; // ohne() behält die Länge bei, daher passen die Positionen
    while (i < text.length) {
      var best = -1, lang = 0; worte.forEach(function (w) { var p = klein.indexOf(w, i); if (p >= 0 && (best < 0 || p < best)) { best = p; lang = w.length; } });
      if (best < 0) break;
      ziel.append(text.slice(i, best)); var m = document.createElement("mark"); m.textContent = text.slice(best, best + lang); ziel.append(m); i = best + lang;
    }
    ziel.append(text.slice(i));
  }
  function suche() {
    var worte = ohne(feld.value).split(/\s+/).filter(Boolean);
    if (document.documentElement.lang === "en") worte = worte.map(function (w) { return w.length > 3 ? w.replace(/([^s])s$/, "$1") : w; }); // cards findet auch Card
    treffer = SUCHDATEN.map(function (d) {
      var t = ohne(d.t), x = ohne(d.x + " " + d.a), p = worte.length ? 0 : (d.a === "Project" || d.a === "Page" ? 1 : 0);
      if (worte.every(function (w) { return t.includes(w) || x.includes(w); })) worte.forEach(function (w) { p += t.includes(w) ? 3 : 1; });
      return { d: d, p: p };
    }).filter(function (r) { return r.p > 0; }).sort(function (a, b) { return b.p - a.p; }).slice(0, 12);
    var n = treffer.length; if (worte.length) treffer.push({ d: { a: "Podcasts", t: "Listen in the episodes", x: feld.value.trim(), u: "fragen.html#frage=" + encodeURIComponent(feld.value.trim()) } });
    liste.textContent = "";
    treffer.forEach(function (r, i) {
      var li = document.createElement("li"), a = document.createElement("a"), s = document.createElement("span"), b = document.createElement("b"), x = document.createElement("small");
      li.id = "treffer-" + i; li.setAttribute("role", "option"); a.href = WURZEL + r.d.u; a.tabIndex = -1; s.textContent = r.d.a; hervor(b, r.d.t, worte);
      var ab = 0, k = ohne(r.d.x); worte.forEach(function (w) { var p = k.indexOf(w); if (p > 90 && !ab) ab = r.d.x.lastIndexOf(" ", p - 40) + 1; });
      hervor(x, (ab ? "… " : "") + r.d.x.slice(ab, ab + 130) + (r.d.x.length > ab + 130 ? " …" : ""), worte);
      a.append(s, b, x); li.append(a); liste.append(li);
      a.addEventListener("click", function () { dialog.close(); });
      li.addEventListener("pointermove", function () { if (wahl !== i) markiere(i); });
    });
    stand.textContent = n ? (worte.length ? n + (n === 1 ? " result" : " results") : "") : "Nothing found. Try a shorter term.";
    markiere(0);
  }
  function oeffne() {
    if (!dialog) baue(); if (dialog.open) return;
    function zeige() { dialog.showModal(); feld.value = ""; suche(); feld.focus(); }
    if (window.SUCHDATEN) return zeige();
    var s = document.createElement("script"); s.src = WURZEL + "../js/en/suchdaten.js"; s.onload = zeige; document.head.append(s);
  }
  knopf.addEventListener("click", oeffne);
  addEventListener("keydown", function (e) {
    var tippt = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.type !== "range";
    if ((e.key === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !tippt)) { e.preventDefault(); oeffne(); }
  });
})();
