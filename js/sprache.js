// Sprachwahl: nimmt die Stelle auf der Seite mit und weist nicht deutsche Browser einmal auf die englische Fassung hin.
(function () {
  "use strict";
  var link = document.querySelector("#sprachwahl a"); if (!link) return;
  function mit(a) { a.addEventListener("click", function () { a.hash = location.hash; }); }
  mit(link);
  function merke() { try { sessionStorage.setItem("sprache", "1"); } catch (e) { /* Speicher gesperrt */ } }
  link.addEventListener("click", merke);
  var war = true; try { war = sessionStorage.getItem("sprache"); } catch (e) { /* dann ohne Hinweis */ }
  if (war || document.documentElement.lang !== "de" || /^de\b/i.test(navigator.language || "de")) return;
  var n = document.createElement("div"), a = document.createElement("a"), zu = document.createElement("button");
  n.className = "sprachhinweis"; n.lang = "en"; n.setAttribute("role", "region"); n.setAttribute("aria-label", "Language");
  a.href = link.href; a.hreflang = "en"; a.textContent = "This site is available in English"; mit(a); a.addEventListener("click", merke);
  zu.type = "button"; zu.setAttribute("aria-label", "Close"); zu.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  zu.addEventListener("click", function () { merke(); n.remove(); });
  n.append(a, zu); document.body.append(n);
})();
