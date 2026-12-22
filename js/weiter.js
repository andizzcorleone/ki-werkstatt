// Weiterhören: merkt sich Folge und Stelle bis zum Schließen des Tabs und bietet sie auf der nächsten Seite an.
(function () {
  "use strict";
  var WURZEL = document.documentElement.dataset.wurzel || "", FELD = "hoeren";
  window.HOEREN = {
    lies: function () { try { return JSON.parse(sessionStorage.getItem(FELD)); } catch (e) { return null; } },
    merke: function (d) { try { d.zeit = Date.now(); sessionStorage.setItem(FELD, JSON.stringify(d)); if (d.atlas) sessionStorage.setItem("wl-pos-" + d.id, JSON.stringify(d.pos)); } catch (e) { /* Speicher gesperrt: dann ohne Merken */ } },
    vergiss: function () { try { sessionStorage.removeItem(FELD); } catch (e) { /* siehe oben */ } },
    // Lief der Ton beim Verlassen der letzten Seite, geht er hier von selbst weiter, wenn der Browser es erlaubt
    lief: function (d) { return d.spielt && Date.now() - d.zeit < 8000; }
  };
  var d = HOEREN.lies(); if (!d || !d.datei || document.querySelector('.spieler[data-folge="' + d.id + '"]')) return;

  function el(tag, klasse) { var n = document.createElement(tag); if (klasse) n.className = klasse; if (tag === "button") n.type = "button"; return n; }
  function uhrzeit(s) { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }
  var n = el("div", "mini-player"), knopf = el("button", "sp-play"), titel = el("a"), uhr = el("span", "sp-uhr"), zu = el("button", "mini-zu"), a = new Audio(), gesichert = 0, ende = false;
  a.preload = "none"; a.src = /^(https?:)?\//.test(d.datei) ? d.datei : WURZEL + d.datei;
  n.setAttribute("role", "region"); n.setAttribute("aria-label", "Weiterhören"); titel.textContent = d.titel; titel.href = WURZEL + d.url;
  zu.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'; zu.setAttribute("aria-label", "Beenden");
  function zeige() {
    knopf.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + (a.paused ? "M7 4.500v15l12-7.500z" : "M6 4.500h4.200v15H6zM13.800 4.500H18v15h-4.200z") + '"/></svg>';
    knopf.setAttribute("aria-label", a.paused ? "Weiterhören ab " + uhrzeit(d.pos) : "Pause"); stelle();
  }
  function stelle() { uhr.textContent = uhrzeit(d.pos); n.style.setProperty("--stand", d.pos / d.dauer); }
  function sichere() { d.spielt = !a.paused; HOEREN.merke(d); gesichert = Date.now(); }
  function weg() { document.documentElement.classList.remove("hoert"); n.remove(); }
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
  if (HOEREN.lief(d)) a.play().catch(function () {});
})();
