// Kartengenerator: zeichnet die Karte als SVG. Keine Server, keine Speicherung.
(function () {
  "use strict";
  var B = 630, H = 880; // Verhältnis 63 x 88 mm
  var SCHRIFT = "Bahnschrift, 'DIN Alternate', 'Roboto Condensed', 'Arial Narrow', sans-serif";
  var TEXT = "'Segoe UI', system-ui, -apple-system, Roboto, sans-serif";

  var FARBEN = {
    moos: ["Moos", "#2f5d4a", "#dcebdd"], petrol: ["Petrol", "#1c5a68", "#d6e9ec"], ziegel: ["Ziegel", "#a63d2b", "#f6ddd3"],
    pflaume: ["Pflaume", "#5d3a63", "#eadcec"], schiefer: ["Schiefer", "#3a444d", "#dfe4e8"]
  };
  var RAHMEN = { klar: "Klar", kante: "Kante", bogen: "Bogen" };
  // Motive in einem Feld von 200 x 200, f = kräftige Farbe, h = helle Farbe
  var MOTIVE = {
    laterne: ["Laterne", function (f, h) { return '<path d="M70 60h60l12 100H58z" fill="' + f + '"/><path d="M78 72h44l8 76H70z" fill="' + h + '"/><path d="M100 88c16 20 18 30 14 40a15 15 0 0 1-28 0c-4-10 2-22 14-40z" fill="#f4bd2a"/><path d="M64 60l12-20h48l12 20z" fill="' + f + '"/><path d="M80 40a20 22 0 0 1 40 0" fill="none" stroke="' + f + '" stroke-width="7"/><rect x="50" y="160" width="100" height="12" rx="3" fill="' + f + '"/>'; }],
    schluessel: ["Schlüssel", function (f, h) { return '<g transform="rotate(-38 100 100)"><circle cx="54" cy="100" r="34" fill="' + f + '"/><circle cx="54" cy="100" r="16" fill="' + h + '"/><rect x="84" y="91" width="96" height="18" rx="3" fill="' + f + '"/><rect x="146" y="106" width="12" height="26" rx="2" fill="' + f + '"/><rect x="166" y="106" width="12" height="34" rx="2" fill="' + f + '"/></g>'; }],
    kompass: ["Kompass", function (f, h) { return '<circle cx="100" cy="100" r="80" fill="' + f + '"/><circle cx="100" cy="100" r="64" fill="' + h + '"/><g stroke="' + f + '" stroke-width="6"><path d="M100 42v14M100 144v14M42 100h14M144 100h14"/></g><path d="M130 62l-20 48-20-20z" fill="#c4472f"/><path d="M70 138l20-48 20 20z" fill="' + f + '"/>'; }],
    kanne: ["Teekanne", function (f, h) { return '<path d="M52 96c-24-18-38 4-22 24 8 10 22 16 32 18" fill="none" stroke="' + f + '" stroke-width="12"/><path d="M140 108c22-4 18-34 42-38l-6 18c-14 10-8 42-34 52z" fill="' + f + '"/><ellipse cx="98" cy="118" rx="54" ry="46" fill="' + f + '"/><path d="M62 76c8-22 64-22 72 0z" fill="' + f + '"/><circle cx="98" cy="50" r="9" fill="' + f + '"/><path d="M58 112q40 18 80 0" fill="none" stroke="' + h + '" stroke-width="7"/><path d="M58 128q40 18 80 0" fill="none" stroke="#f4bd2a" stroke-width="7"/>'; }],
    pilz: ["Pilz", function (f, h) { return '<path d="M80 104h40l8 58a28 14 0 0 1-56 0z" fill="#fffaf0" stroke="' + f + '" stroke-width="6"/><path d="M22 108C26 52 62 28 100 28s74 24 78 80q-78 20-156 0z" fill="' + f + '"/><circle cx="68" cy="76" r="11" fill="' + h + '"/><circle cx="106" cy="58" r="14" fill="' + h + '"/><circle cx="142" cy="84" r="10" fill="' + h + '"/>'; }],
    boot: ["Boot", function (f, h) { return '<path d="M96 24v104H36z" fill="#fffaf0" stroke="' + f + '" stroke-width="6" stroke-linejoin="round"/><path d="M106 44v84h50z" fill="#c4472f"/><path d="M24 136h152l-24 32H48z" fill="' + f + '"/><path d="M14 180q14-12 28 0t28 0 28 0 28 0 28 0 28 0" fill="none" stroke="' + f + '" stroke-width="6"/>'; }]
  };
  var BEISPIELE = [
    { motiv: "laterne", rahmen: "bogen", farbe: "petrol", name: "Sturmlaterne", art: "Gegenstand", wirkung: "Decke zwei Karten auf. Nimm eine davon auf die Hand.", spruch: "Brennt auch, wenn keiner hinsieht.", kosten: 3, punkte: 1 },
    { motiv: "kanne", rahmen: "klar", farbe: "ziegel", name: "Die letzte Kanne", art: "Pause", wirkung: "Alle ziehen eine Karte. Du ziehst zwei.", spruch: "Es ist immer noch eine Tasse drin.", kosten: 2, punkte: 0 },
    { motiv: "pilz", rahmen: "kante", farbe: "moos", name: "Fundort 7", art: "Ort", wirkung: "Lege hier bis zu drei Vorräte ab.", spruch: "Nicht weitersagen.", kosten: 4, punkte: 2 },
    { motiv: "boot", rahmen: "bogen", farbe: "schiefer", name: "Kleiner Umweg", art: "Reise", wirkung: "Tausche deinen Platz mit einem Nachbarfeld.", spruch: "Der Wind war anderer Meinung.", kosten: 5, punkte: 3 }
  ];

  var $ = function (id) { return document.getElementById(id); };
  var karte = Object.assign({}, BEISPIELE[0]);
  var ablage = [];
  var stift = document.createElement("canvas").getContext("2d");

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
  function breite(t, g, fett, familie) { stift.font = (fett ? "700 " : "400 ") + g + "px " + familie; return stift.measureText(t).width; }
  function umbruch(text, g, max, familie) {
    var zeilen = [], z = "";
    String(text).split(/\s+/).filter(Boolean).forEach(function (w) {
      while (breite(w, g, false, familie) > max) { // überlange Wörter teilen
        var n = w.length; while (n > 1 && breite(w.slice(0, n) + "-", g, false, familie) > max) n--;
        if (z) { zeilen.push(z); z = ""; }
        zeilen.push(w.slice(0, n) + "-"); w = w.slice(n);
      }
      var t = z ? z + " " + w : w;
      if (breite(t, g, false, familie) > max) { zeilen.push(z); z = w; } else z = t;
    });
    if (z) zeilen.push(z);
    return zeilen;
  }
  function passend(text, start, min, max, zeilenMax) {
    for (var g = start; g > min; g -= 1) { var z = umbruch(text, g, max, TEXT); if (z.length <= zeilenMax) return { g: g, z: z }; }
    return { g: min, z: umbruch(text, min, max, TEXT) };
  }
  function zahl(v) { var n = parseInt(v, 10); return isNaN(n) ? 0 : Math.max(0, Math.min(99, n)); }

  // Zeichnet die Karte in fünf Schichten: Rahmen, Motiv, Name und Art, Texte, Werte
  function schichten(k) {
    var f = FARBEN[k.farbe], dunkel = f[1], hell = f[2], e = [[], [], [], [], []], s = e[0];
    var fenster = {
      klar: "M60 150h510v340H60z",
      kante: "M96 150h438l36 36v268l-36 36H96l-36-36V186z",
      bogen: "M60 490V330C60 210 170 150 315 150s255 60 255 180v160z"
    }[k.rahmen];
    s.push('<rect width="630" height="880" rx="34" fill="' + dunkel + '"/><rect x="26" y="26" width="578" height="828" rx="18" fill="#fffaf0"/>');
    if (k.rahmen === "klar") s.push('<rect x="38" y="38" width="554" height="804" rx="10" fill="none" stroke="' + dunkel + '" stroke-width="3"/>');
    if (k.rahmen === "kante") s.push('<path d="M26 76l50-50M554 26l50 50M604 804l-50 50M76 854l-50-50" stroke="' + dunkel + '" stroke-width="10"/>');
    s = e[2]; // Name
    var ng = 52; while (ng > 24 && breite(k.name, ng, true, SCHRIFT) > 390) ng--;
    s.push('<text x="348" y="' + (92 + ng * 0.34) + '" text-anchor="middle" font-family="' + SCHRIFT + '" font-weight="700" font-size="' + ng + '" fill="' + dunkel + '">' + esc(k.name) + "</text>");
    s = e[1]; // Bildfenster
    s.push('<path d="' + fenster + '" fill="' + hell + '" stroke="' + dunkel + '" stroke-width="8"/>');
    s.push('<g transform="translate(180 ' + (k.rahmen === "bogen" ? 202 : 187) + ') scale(1.35)">' + MOTIVE[k.motiv][1](dunkel, hell) + "</g>");
    s = e[2]; // Art
    var ab = Math.max(150, breite(k.art, 28, true, SCHRIFT) + 56);
    s.push('<rect x="' + (315 - ab / 2) + '" y="466" width="' + ab + '" height="48" rx="24" fill="' + dunkel + '"/><text x="315" y="500" text-anchor="middle" font-family="' + SCHRIFT + '" font-weight="700" font-size="28" fill="#fffaf0">' + esc(k.art) + "</text>");
    s = e[3]; // Wirkung und Spruch
    var w = passend(k.wirkung, 36, 17, 480, 4), y = 574;
    w.z.forEach(function (t) { s.push('<text x="315" y="' + y + '" text-anchor="middle" font-family="' + TEXT + '" font-size="' + w.g + '" fill="#17211f">' + esc(t) + "</text>"); y += w.g * 1.28; });
    var p = passend(k.spruch, 27, 18, 350, 3), py = 796 - (p.z.length - 1) * p.g * 1.25;
    if (p.z.length) s.push('<path d="M265 ' + (py - p.g - 16) + 'h100" stroke="' + dunkel + '" stroke-width="3"/>');
    p.z.forEach(function (t) { s.push('<text x="315" y="' + py + '" text-anchor="middle" font-family="' + TEXT + '" font-style="italic" font-size="' + p.g + '" fill="#4a5653">' + esc(t) + "</text>"); py += p.g * 1.25; });
    s = e[4]; // Werte
    s.push('<circle cx="82" cy="88" r="40" fill="#f4bd2a" stroke="' + dunkel + '" stroke-width="6"/><text x="82" y="104" text-anchor="middle" font-family="' + SCHRIFT + '" font-weight="700" font-size="46" fill="#17211f">' + k.kosten + "</text>");
    if (k.punkte > 0) s.push('<path d="M508 740h76v52l-38 34-38-34z" fill="' + dunkel + '"/><text x="546" y="794" text-anchor="middle" font-family="' + SCHRIFT + '" font-weight="700" font-size="44" fill="#fffaf0">' + k.punkte + "</text>");
    return e.map(function (x) { return x.join(""); });
  }
  function huelle(inhalt) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + B + " " + H + '" width="' + B + '" height="' + H + '">' + inhalt + "</svg>"; }
  function zeichne(k) { return huelle(schichten(k).join("")); }

  function wahl(ziel, name, eintraege, inhalt) {
    $(ziel).innerHTML = "";
    Object.keys(eintraege).forEach(function (id) {
      var l = document.createElement("label"), i = document.createElement("input"), sp = document.createElement("span");
      i.type = "radio"; i.name = name; i.value = id;
      i.addEventListener("change", function () { karte[name] = id; neu(); });
      sp.innerHTML = inhalt(eintraege[id], id);
      l.append(i, sp); $(ziel).append(l);
    });
  }
  function neu() {
    $("karte").innerHTML = zeichne(karte);
    var teile = schichten(karte);
    document.querySelectorAll("#zerlegt .schicht").forEach(function (el, i) { el.innerHTML = huelle(teile[i]); });
    $("karte").setAttribute("aria-label", "Vorschau der Karte „" + karte.name + "“");
    $("meldung").textContent = "";
  }
  function fuellen() {
    ["name", "art", "wirkung", "spruch", "kosten", "punkte"].forEach(function (id) { $(id).value = karte[id]; });
    ["motiv", "rahmen", "farbe"].forEach(function (n) { document.querySelector('input[name="' + n + '"][value="' + karte[n] + '"]').checked = true; });
    neu();
  }
  function laden(k) { karte = Object.assign({}, k); fuellen(); }

  function zeigeAblage() {
    $("gemerkt").hidden = ablage.length === 0;
    $("ablage").innerHTML = "";
    ablage.forEach(function (k) {
      var b = document.createElement("button"); b.type = "button"; b.className = "mini"; b.innerHTML = zeichne(k);
      b.setAttribute("aria-label", "Karte „" + k.name + "“ bearbeiten");
      b.addEventListener("click", function () { laden(k); $("karte").scrollIntoView({ block: "center" }); });
      $("ablage").append(b);
    });
  }
  function speichern() {
    var url = URL.createObjectURL(new Blob([zeichne(karte)], { type: "image/svg+xml;charset=utf-8" })), bild = new Image();
    var fehler = function () { URL.revokeObjectURL(url); $("meldung").textContent = "Das Bild konnte nicht erstellt werden. Versuche es in einem anderen Browser."; };
    bild.onerror = fehler;
    bild.onload = function () {
      var c = document.createElement("canvas"); c.width = B * 1.5; c.height = H * 1.5;
      c.getContext("2d").drawImage(bild, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      c.toBlob(function (blob) {
        if (!blob) return fehler();
        var a = document.createElement("a"), u = URL.createObjectURL(blob);
        a.href = u; a.download = (karte.name.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "karte") + ".png";
        document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 10000);
        $("meldung").textContent = "Gespeichert als " + a.download;
      }, "image/png");
    };
    bild.src = url;
  }

  wahl("motive", "motiv", MOTIVE, function (m) { return '<svg viewBox="0 0 200 200" width="44" height="44" aria-hidden="true">' + m[1]("#17312f", "#dcebdd") + "</svg><b>" + m[0] + "</b>"; });
  wahl("rahmen", "rahmen", RAHMEN, function (r) { return r; });
  wahl("farben", "farbe", FARBEN, function (f, id) { return '<svg width="22" height="22" aria-hidden="true"><circle cx="11" cy="11" r="11" fill="' + f[1] + '"/></svg>' + f[0]; });
  BEISPIELE.forEach(function (k) {
    var b = document.createElement("button"); b.type = "button"; b.textContent = k.name;
    b.addEventListener("click", function () { laden(k); }); $("beispiele").append(b);
  });
  ["name", "art", "wirkung", "spruch"].forEach(function (id) { $(id).addEventListener("input", function () { karte[id] = this.value; neu(); }); });
  ["kosten", "punkte"].forEach(function (id) { $(id).addEventListener("input", function () { karte[id] = zahl(this.value); neu(); }); });
  $("formular").addEventListener("submit", function (ev) { ev.preventDefault(); });
  $("speichern").addEventListener("click", speichern);
  $("merken").addEventListener("click", function () {
    if (ablage.length >= 6) { $("meldung").textContent = "Es sind höchstens 6 Karten möglich. Die älteste wurde ersetzt."; ablage.shift(); } else $("meldung").textContent = "Gemerkt, siehe unten.";
    ablage.push(Object.assign({}, karte)); zeigeAblage();
  });
  $("zufall").addEventListener("click", function () {
    var aus = function (o) { var k = Object.keys(o); return k[Math.floor(Math.random() * k.length)]; }, b = BEISPIELE[aus(BEISPIELE)], c = BEISPIELE[aus(BEISPIELE)];
    laden({ motiv: aus(MOTIVE), rahmen: aus(RAHMEN), farbe: aus(FARBEN), name: b.name, art: b.art, wirkung: c.wirkung, spruch: b.spruch, kosten: 1 + Math.floor(Math.random() * 9), punkte: Math.floor(Math.random() * 6) });
    var k = $("karte"); k.classList.remove("gemischt"); void k.offsetWidth; k.classList.add("gemischt");
  });
  fuellen();
})();
