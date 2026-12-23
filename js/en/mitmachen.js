// Erzeugt von quelle/bauen.py aus js/mitmachen.js
// Mitmachen: Abstimmung und Zuschriften über den getrennten Dienst. Antworten kommen nur als Zahlen und Text auf die Seite, nie als HTML.
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); }, feld = $("mitmachen"), DIENST = feld.dataset.dienst, RUNDE = feld.dataset.runde, MERKER = "stimme-" + RUNDE;
  var knoepfe = [].slice.call(feld.querySelectorAll(".mm-themen button")), form = $("zuschrift"), senden = form.querySelector("button");
  var GRUND = { "zu viele": "That is enough votes or messages from your connection for today.", "link": "Links are not allowed.", "laenge": "Please write 3 to 500 characters.", "pause": "Taking a break right now. Please try again later." };
  function gewaehlt() { try { return localStorage.getItem(MERKER) || ""; } catch (e) { return ""; } }
  function ruf(weg, daten) {
    return fetch(DIENST + weg, { method: daten ? "POST" : "GET", headers: daten ? { "Content-Type": "application/json" } : {}, body: daten ? JSON.stringify(daten) : undefined, credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(15000) })
      .then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.fehler); return d; }); });
  }
  // Kleine Rechenaufgabe statt einer fremden Bot-Abfrage
  async function schein() {
    var a = await ruf("/aufgabe"), t = new TextEncoder(), i = 0;
    if (a.schwere > 20) throw new Error("aufgabe");
    for (;;) {
      var teil = await Promise.all(Array.from({ length: 512 }, function (_, k) { return crypto.subtle.digest("SHA-256", t.encode(a.aufgabe + ":" + (i + k))); }));
      for (var k = 0; k < teil.length; k++) if (new DataView(teil[k]).getUint32(0) >>> (32 - a.schwere) === 0) return { aufgabe: a.aufgabe, loesung: String(i + k) };
      i += teil.length;
    }
  }
  function sag(ziel, f) { ziel.textContent = Object.prototype.hasOwnProperty.call(GRUND, f.message) ? GRUND[f.message] : "That did not work. Please try again later."; }
  function zeige(d) {
    var w = gewaehlt(), n = knoepfe.map(function (b) { var x = d && d.stimmen ? d.stimmen[b.value] : 0; return Number.isSafeInteger(x) && x > 0 ? x : 0; }), max = Math.max.apply(null, n.concat(1));
    knoepfe.forEach(function (b, i) { b.disabled = !!w; b.setAttribute("aria-pressed", b.value === w); b.querySelector("progress").value = n[i] / max; b.querySelector("small").textContent = d ? n[i] : ""; });
    $("mm-stand").textContent = w ? "Thanks, your vote has been counted." : "One vote per person and round.";
  }
  knoepfe.forEach(function (b) {
    b.addEventListener("click", async function () {
      knoepfe.forEach(function (x) { x.disabled = true; }); $("mm-stand").textContent = "Counting …";
      try { var d = await ruf("/stimme", Object.assign({ runde: RUNDE, thema: b.value }, await schein())); try { localStorage.setItem(MERKER, b.value); } catch (e) { /* Speicher gesperrt */ } zeige(d); if (!gewaehlt()) $("mm-stand").textContent = "Thanks, your vote has been counted."; }
      catch (f) { knoepfe.forEach(function (x) { x.disabled = false; }); sag($("mm-stand"), f); }
    });
  });
  form.addEventListener("submit", async function (e) {
    e.preventDefault(); senden.disabled = true; $("mm-meldung").textContent = "Sending …";
    try { await ruf("/zuschrift", Object.assign({ text: $("mm-text").value, name: $("mm-name").value, seite: "mitmachen" }, await schein())); form.reset(); $("mm-meldung").textContent = "Thanks, your message has arrived."; }
    catch (f) { sag($("mm-meldung"), f); }
    senden.disabled = false;
  });
  zeige(null); ruf("/stand").then(zeige).catch(function () { $("mm-stand").textContent = "Voting is not available right now."; knoepfe.forEach(function (b) { b.disabled = true; }); });
})();
