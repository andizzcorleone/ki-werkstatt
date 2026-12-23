// Erzeugt von quelle/bauen.py aus js/bausatz.js
// Bausatz: setzt die Antworten in den Prompt ein. Nichts wird übertragen oder gespeichert.
(function () {
  "use strict";
  var form = document.getElementById("bausatz"), aus = document.getElementById("prompt"), knopf = document.getElementById("kopieren"), meldung = document.getElementById("bs-meldung"), dank = document.getElementById("bs-dank");
  var vorlage = form.dataset.vorlage, hinweis = meldung.textContent;
  function wert(name) {
    var f = form.elements[name], v = f.value.replace(/\s+/g, " ").trim();
    return v || (f.defaultValue || "");
  }
  function neu() {
    aus.textContent = "";
    vorlage.split(/(\{\w+\})/).forEach(function (teil) {
      var m = teil.match(/^\{(\w+)\}$/), el = m ? document.createElement("mark") : null;
      if (el) { el.textContent = wert(m[1]); aus.append(el); } else aus.append(teil);
    });
    meldung.textContent = hinweis;
  }
  function markiere() { var r = document.createRange(), s = getSelection(); r.selectNodeContents(aus); s.removeAllRanges(); s.addRange(r); }
  form.addEventListener("input", neu); form.addEventListener("change", neu);
  form.addEventListener("submit", function (e) { e.preventDefault(); });
  knopf.addEventListener("click", function () {
    var fertig = function () { meldung.textContent = "Copied. Now paste it into your AI."; if (dank) dank.hidden = false; };
    var vonHand = function () { markiere(); meldung.textContent = "The text is selected, please copy it yourself."; };
    if (navigator.clipboard) navigator.clipboard.writeText(aus.textContent).then(fertig, vonHand); else vonHand();
  });
  knopf.hidden = false; neu();
})();
