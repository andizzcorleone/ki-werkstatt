// Erzeugt von quelle/bauen.py aus js/weiter.js
// Weiterhören: merkt sich Folge und Stelle bis zum Schließen des Tabs und bietet sie auf der nächsten Seite an.
// Abspielknöpfe mit data-hoeren (Startseite) starten eine Folge direkt in derselben kleinen Leiste.
(function () {
  "use strict";
  var WURZEL = document.documentElement.dataset.wurzel || "", FELD = "hoeren", SPRACHE = document.documentElement.lang;
  // Lief die Folge in der anderen Sprache, bleibt sie dort: Pfade von hier aus, und nicht mit der hiesigen Folge verwechseln
  function passend(d) {
    if (!d) return d;
    d.sprache = d.sprache || "de"; d.heim = d.heim || d.sprache;
    if (d.sprache !== SPRACHE) { var vor = SPRACHE === "en" ? "../" : "en/"; if (!/^(https?:)?\//.test(d.datei)) d.datei = vor + d.datei; d.url = vor + d.url; d.sprache = SPRACHE; }
    d.fremd = d.heim !== SPRACHE; return d;
  }
  window.HOEREN = {
    lies: function () { try { return passend(JSON.parse(sessionStorage.getItem(FELD))); } catch (e) { return null; } },
    merke: function (d) { try { d.zeit = Date.now(); d.sprache = d.sprache || SPRACHE; d.heim = d.heim || SPRACHE; sessionStorage.setItem(FELD, JSON.stringify(d)); if (d.atlas) sessionStorage.setItem((d.heim === "en" ? "wl-en-pos-" : "wl-pos-") + d.id, JSON.stringify(d.pos)); } catch (e) { /* Speicher gesperrt: dann ohne Merken */ } },
    vergiss: function () { try { sessionStorage.removeItem(FELD); } catch (e) { /* siehe oben */ } },
    // Lief der Ton beim Verlassen der letzten Seite, geht er hier von selbst weiter, wenn der Browser es erlaubt
    lief: function (d) { return d.spielt && Date.now() - d.zeit < 8000; }
  };
  function el(tag, klasse) { var n = document.createElement(tag); if (klasse) n.className = klasse; if (tag === "button") n.type = "button"; return n; }
  function uhrzeit(s) { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }
  var offen = null, starter = [].slice.call(document.querySelectorAll("[data-hoeren]"));
  function knoepfe() { starter.forEach(function (b) { b.classList.toggle("an", !!offen && offen.id === b.dataset.id && !offen.a.paused); }); }

  function oeffne(d, sofort) {
    var n = el("div", "mini-player"), knopf = el("button", "sp-play"), titel = el("a"), uhr = el("span", "sp-uhr"), zu = el("button", "mini-zu"), a = new Audio(), gesichert = 0, ende = false;
    a.preload = "none"; a.src = /^(https?:)?\//.test(d.datei) ? d.datei : WURZEL + d.datei;
    n.setAttribute("role", "region"); n.setAttribute("aria-label", "Keep listening"); titel.textContent = d.titel; titel.href = WURZEL + d.url;
    zu.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'; zu.setAttribute("aria-label", "Close");
    function zeige() {
      knopf.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + (a.paused ? "M7 4.500v15l12-7.500z" : "M6 4.500h4.200v15H6zM13.800 4.500H18v15h-4.200z") + '"/></svg>';
      knopf.setAttribute("aria-label", a.paused ? "Resume at " + uhrzeit(d.pos) : "Pause"); stelle(); knoepfe();
    }
    function stelle() { uhr.textContent = uhrzeit(d.pos); n.style.setProperty("--stand", d.pos / d.dauer); }
    function sichere() { d.spielt = !a.paused; HOEREN.merke(d); gesichert = Date.now(); }
    function weg() { if (offen && offen.n === n) offen = null; knoepfe(); document.documentElement.classList.remove("hoert"); n.remove(); }
    a.addEventListener("loadedmetadata", function () { a.currentTime = d.pos; a.playbackRate = d.tempo || 1; });
    a.addEventListener("timeupdate", function () { if (a.currentTime > 0) d.pos = a.currentTime; stelle(); if (Date.now() - gesichert > 2000) sichere(); });
    a.addEventListener("play", function () { document.dispatchEvent(new CustomEvent("hoert", { detail: "weiter" })); zeige(); sichere(); });
    a.addEventListener("pause", function () { zeige(); if (!ende && !a.ended) sichere(); });
    a.addEventListener("ended", function () { HOEREN.vergiss(); weg(); });
    knopf.addEventListener("click", function () { if (a.paused) a.play().catch(function () {}); else a.pause(); });
    zu.addEventListener("click", function () { ende = true; a.pause(); HOEREN.vergiss(); weg(); });
    addEventListener("pagehide", function () { if (!ende && n.isConnected && !a.paused) sichere(); });
    // Startet auf dieser Seite eine andere Folge, tritt diese zurück
    document.addEventListener("hoert", function (e) { if (e.detail !== "weiter") { ende = true; a.pause(); weg(); } });
    n.append(knopf, titel, uhr, zu); document.body.append(n); document.documentElement.classList.add("hoert"); zeige();
    offen = { id: d.id, n: n, a: a, wechsle: function () { knopf.click(); } }; if (sofort || HOEREN.lief(d)) a.play().catch(function () {});
  }

  var d = HOEREN.lies(); if (d && d.datei && (d.fremd || !document.querySelector('.spieler[data-folge="' + d.id + '"], .szene-schritte[data-folge="' + d.id + '"]'))) oeffne(d);
  starter.forEach(function (b) {
    var f = JSON.parse(b.dataset.hoeren); b.dataset.id = f.id;
    b.addEventListener("click", function (e) {
      e.preventDefault(); if (offen && offen.id === f.id) { offen.wechsle(); return; }
      if (offen) document.dispatchEvent(new CustomEvent("hoert", { detail: f.id })); f.pos = 0; oeffne(f, true);
    });
  });
  knoepfe();
})();
