// Erzeugt von quelle/bauen.py aus js/fristen.js
// Fristenkalender: Zeitstrahl, Restzeit und Auswahl. Die Einträge stehen vollständig in der Seite (quelle/fristen.py).
(function () {
  "use strict";
  var liste = document.getElementById("fristen-liste"), strahl = document.getElementById("strahl"), kopie = document.getElementById("abo-kopie");
  var TAG = 864e5, jetzt = new Date(), heute = Date.UTC(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate()), MONATE = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var fristen = [].map.call(liste.children, function (li) {
    var t = li.dataset.datum.split("-").map(Number), monat = li.dataset.genau === "monat";
    return { li: li, knopf: li.querySelector(".frist-zeile"), monat: monat, jahr: t[0], m: t[1] - 1, am: Date.UTC(t[0], t[1] - 1, monat ? 3 : t[2]), bis: Date.UTC(t[0], monat ? t[1] : t[1] - 1, monat ? 0 : t[2]) };
  });
  function rest(f) {
    var tage = Math.round((f.bis - heute) / TAG), monate = (f.jahr - jetzt.getFullYear()) * 12 + f.m - jetzt.getMonth();
    if (tage < 0) return "passed";
    if (f.monat && monate < 2) return monate ? "next month" : "this month";
    if (!f.monat && tage < 2) return tage ? "tomorrow" : "today";
    return !f.monat && tage < 61 ? "in " + tage + " days" : "in " + Math.max(2, monate) + " months";
  }
  fristen.forEach(function (f) {
    var r = f.li.querySelector(".frist-rest"); f.vorbei = f.bis < heute; r.textContent = rest(f);
    f.li.classList.toggle("passed", f.vorbei); f.li.classList.toggle("bald", !f.vorbei && f.bis - heute < 61 * TAG);
  });
  // Vergangenes rückt ans Ende
  fristen.sort(function (a, b) { return a.vorbei - b.vorbei; }).forEach(function (f) { liste.append(f.li); });

  // Zeitstrahl: vom laufenden Monat bis zum letzten Termin
  var offen = fristen.filter(function (f) { return !f.vorbei; }), ende = offen.reduce(function (a, f) { return Math.max(a, f.jahr * 12 + f.m); }, 0), start = jetzt.getFullYear() * 12 + jetzt.getMonth(), N = Math.max(6, ende - start + 1);
  function ort(ms) { var d = new Date(ms), y = d.getUTCFullYear(), m = d.getUTCMonth(); return (y * 12 + m - start + (d.getUTCDate() - .5) / new Date(Date.UTC(y, m + 1, 0)).getUTCDate()) / N * 100; }
  for (var i = 0; i < N; i++) { var s = document.createElement("span"), m = (start + i) % 12; s.className = "strahl-monat" + (m ? "" : " neujahr"); s.style.left = i / N * 100 + "%"; s.style.width = 100 / N + "%"; s.textContent = MONATE[m]; if (!m || !i) { var j = document.createElement("small"); j.textContent = Math.floor((start + i) / 12); s.append(j); } strahl.append(s); }
  var h = document.createElement("i"); h.className = "strahl-heute"; h.style.left = ort(heute) + "%"; strahl.append(h);
  offen.forEach(function (f) { var p = f.punkt = document.createElement("i"); p.className = "strahl-punkt" + (f.li.classList.contains("frist-wechsel") ? " wechsel" : ""); p.style.left = ort(f.am) + "%"; p.addEventListener("click", function () { waehle(f); }); strahl.append(p); });

  // Am PC liegen Liste und Inhalt nebeneinander, dort ist immer ein Eintrag offen. Am Handy klappt der Inhalt unter der Zeile auf
  var wahl = null, breit = matchMedia("(min-width: 52rem)"), blatt = 0, je = fristen.length, neuer = null, spaeter = null, leiste = null;
  function waehle(f, zu) {
    wahl = zu ? null : f;
    fristen.forEach(function (x) { var an = x === wahl; x.li.classList.toggle("offen", an); x.knopf.setAttribute("aria-expanded", an); if (x.punkt) x.punkt.classList.toggle("an", an); });
    if (wahl && Math.floor(fristen.indexOf(wahl) / je) !== blatt) blaettere(Math.floor(fristen.indexOf(wahl) / je));
  }
  fristen.forEach(function (f) { f.knopf.addEventListener("click", function () { waehle(f, f === wahl && !breit.matches); }); });
  function blaettere(n) {
    blatt = Math.max(0, Math.min(n, Math.ceil(fristen.length / je) - 1)); fristen.forEach(function (f, i) { f.li.hidden = Math.floor(i / je) !== blatt; });
    if (leiste) { leiste.hidden = je >= fristen.length; neuer.disabled = !blatt; spaeter.disabled = (blatt + 1) * je >= fristen.length; }
  }
  function miss() { // passen am PC nicht alle Zeilen, wird geblättert statt gescrollt
    je = fristen.length; blaettere(0);
    if (document.documentElement.classList.contains("schirm") && liste.scrollHeight > liste.clientHeight + 1) {
      if (!leiste) { leiste = document.createElement("div"); leiste.className = "fristen-blaettern"; neuer = document.createElement("button"); spaeter = document.createElement("button"); neuer.type = spaeter.type = "button"; neuer.textContent = "Earlier"; spaeter.textContent = "Later"; leiste.append(neuer, spaeter); liste.after(leiste); neuer.addEventListener("click", function () { blaettere(blatt - 1); }); spaeter.addEventListener("click", function () { blaettere(blatt + 1); }); }
      leiste.hidden = false; var zeile = fristen[1].li.offsetTop - fristen[0].li.offsetTop; je = Math.max(3, Math.floor(liste.clientHeight / zeile));
    }
    blaettere(wahl ? Math.floor(fristen.indexOf(wahl) / je) : 0);
  }
  function ausAdresse() { var f = fristen.filter(function (x) { return "#" + x.li.id === location.hash; })[0]; if (f) { waehle(f); if (!breit.matches) f.li.scrollIntoView({ block: "start" }); } return f; }
  liste.classList.add("bereit"); if (!ausAdresse()) { if (breit.matches) waehle(fristen[0]); else waehle(null, true); }
  miss(); addEventListener("resize", miss); addEventListener("hashchange", ausAdresse); if (document.fonts) document.fonts.ready.then(miss);
  breit.addEventListener("change", function () { if (breit.matches && !wahl) waehle(fristen[0]); });

  // Für Google und Outlook im Browser: dort wird die Adresse eingefügt
  if (navigator.clipboard) { kopie.hidden = false; kopie.addEventListener("click", function () { navigator.clipboard.writeText(kopie.dataset.adresse).then(function () { kopie.textContent = "Copied"; setTimeout(function () { kopie.textContent = "Copy address"; }, 2200); }, function () { kopie.textContent = kopie.dataset.adresse; }); }); }
})();
