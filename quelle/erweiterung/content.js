// Fenster-Vollbild: Alt+W vergrößert das Video auf das Browserfenster, Alt+C blendet die Kommentare daneben ein und aus.
// Die Erweiterung sendet nichts, speichert nichts und liest nur die gerade offene Videoseite.
(function () {
  "use strict";
  const AN = "fvb-an", ZU = "fvb-zu", wurzel = document.documentElement;
  let herkunft = null, nachbar = null, laeuft = false;

  function element(id, tag) {
    let e = document.getElementById(id);
    if (!e) { e = document.createElement(tag); e.id = id; document.body.append(e); }
    return e;
  }
  function neuMessen() { // der Player richtet sich nach der Fenstergröße
    window.dispatchEvent(new Event("resize"));
    setTimeout(() => window.dispatchEvent(new Event("resize")), 100);
  }
  function kommentareDa(k, frist) {
    return new Promise((fertig) => {
      const da = () => k.querySelector("ytd-comment-thread-renderer, ytd-message-renderer");
      if (da()) return fertig();
      const b = new MutationObserver(() => { if (da()) { b.disconnect(); fertig(); } });
      b.observe(k, { childList: true, subtree: true });
      setTimeout(() => { b.disconnect(); fertig(); }, frist);
    });
  }
  async function holeKommentare() {
    const k = document.querySelector("ytd-comments#comments");
    if (!k || k.hidden) return;
    // Kommentare lädt die Seite erst, wenn sie ins Bild kommen. Das muss vor dem Umhängen passieren.
    k.scrollIntoView({ behavior: "instant", block: "start" });
    await kommentareDa(k, 2500);
    herkunft = k.parentElement; nachbar = k.nextSibling;
    element("fvb-seite", "aside").append(k);
    window.scrollTo(0, 0);
  }
  function gibZurueck() {
    const k = document.querySelector("#fvb-seite ytd-comments");
    if (k && herkunft && herkunft.isConnected) herkunft.insertBefore(k, nachbar && nachbar.parentElement === herkunft ? nachbar : null);
    herkunft = nachbar = null;
  }
  function griff() {
    const g = element("fvb-griff", "button");
    g.type = "button"; g.title = chrome.i18n.getMessage("griff"); g.setAttribute("aria-label", g.title); g.onclick = kommentare;
  }
  async function vollbild() {
    if (laeuft) return;
    laeuft = true;
    try {
      if (wurzel.classList.contains(AN)) return aus();
      await holeKommentare();
      griff(); wurzel.classList.toggle(ZU, !herkunft); wurzel.classList.add(AN); neuMessen();
    } finally { laeuft = false; }
  }
  function aus() { wurzel.classList.remove(AN, ZU); gibZurueck(); neuMessen(); }
  function kommentare() { if (wurzel.classList.contains(AN) && herkunft) { wurzel.classList.toggle(ZU); neuMessen(); } }

  document.addEventListener("keydown", (e) => {
    const a = document.activeElement;
    if (!e.altKey || e.ctrlKey || e.metaKey || location.pathname !== "/watch" || (a && (a.isContentEditable || /^(INPUT|TEXTAREA)$/.test(a.tagName)))) return;
    if (e.code === "KeyW") { e.preventDefault(); vollbild(); }
    if (e.code === "KeyC") { e.preventDefault(); kommentare(); }
  }, true);
  // Beim Wechsel zu einem anderen Video wieder in die normale Ansicht
  document.addEventListener("yt-navigate-start", () => { if (wurzel.classList.contains(AN)) aus(); });
})();
