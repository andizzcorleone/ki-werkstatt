// Kartengenerator: zeichnet die Karte als SVG. Keine Server, keine Speicherung.
(function () {
  "use strict";
  var B = 630, H = 880; // Verhältnis 63 x 88 mm
  var SCHRIFT = "'Zilla Slab', Rockwell, Georgia, serif";
  var TEXT = "'Source Sans 3', 'Segoe UI', system-ui, -apple-system, Roboto, sans-serif";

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
  // Gemalte Bilder, 880 x 643. "eigen" ist ein Bild vom Gerät des Besuchers, es bleibt im Browser, bis er es selbst verschickt.
  var BILDER = { kartenbastler: "Bastler", nachtschicht: "Nachtschicht", planer: "Planer", abfahrt: "Abfahrt" };
  // Die Karten in der Schachtel: echte Momente, die Spielregeln darauf sind frei erfunden
  var SET = [
    { motiv: "kartenbastler", rahmen: "bogen", farbe: "ziegel", name: "Der Kartenbastler", art: "Person", wirkung: "Ziehe zwei Karten. Behalte die schönere.", spruch: "Gebaut mit unfassbar vielen Token.", kosten: 4, punkte: 3, moment: "Ich baue eigene Kartensets, von der Idee bis zur Schachtel. Die Bilder malt eine KI, den Rest setzt mein Werkzeug zusammen." },
    { motiv: "nachtschicht", rahmen: "klar", farbe: "pflaume", name: "Nachtschicht", art: "Ereignis", wirkung: "Lege eine Karte ab und ziehe drei neue.", spruch: "Schlaf wird überbewertet.", kosten: 2, punkte: 1, moment: "Dezember 2026. Erst Bingo, dann Shirts und Postkarten, und jetzt auch noch Karten." },
    { motiv: "planer", rahmen: "kante", farbe: "moos", name: "Der Planer", art: "Person", wirkung: "Sieh dir die obersten drei Karten an und sortiere sie neu.", spruch: "Der Plan steht. Plan B auch.", kosten: 5, punkte: 4, moment: "Wenn etwas organisiert werden muss, mache ich zuerst einen Plan. Das wissen inzwischen alle." },
    { motiv: "abfahrt", rahmen: "bogen", farbe: "petrol", name: "Abfahrt 07:13", art: "Reise", wirkung: "Du beginnst die nächste Runde. Alle anderen gähnen.", spruch: "Kaffee gibt es unterwegs.", kosten: 3, punkte: 2, moment: "Samstag, 07:13 Uhr am Bahnhof. Der Zeitplan war von mir." }
  ];
  var BEISPIELE = [
    { motiv: "laterne", rahmen: "bogen", farbe: "petrol", name: "Sturmlaterne", art: "Gegenstand", wirkung: "Decke zwei Karten auf. Nimm eine davon auf die Hand.", spruch: "Brennt auch, wenn keiner hinsieht.", kosten: 3, punkte: 1 },
    { motiv: "kanne", rahmen: "klar", farbe: "ziegel", name: "Die letzte Kanne", art: "Pause", wirkung: "Alle ziehen eine Karte. Du ziehst zwei.", spruch: "Es ist immer noch eine Tasse drin.", kosten: 2, punkte: 0 },
    { motiv: "pilz", rahmen: "kante", farbe: "moos", name: "Fundort 7", art: "Ort", wirkung: "Lege hier bis zu drei Vorräte ab.", spruch: "Nicht weitersagen.", kosten: 4, punkte: 2 },
    { motiv: "boot", rahmen: "bogen", farbe: "schiefer", name: "Kleiner Umweg", art: "Reise", wirkung: "Tausche deinen Platz mit einem Nachbarfeld.", spruch: "Der Wind war anderer Meinung.", kosten: 5, punkte: 3 }
  ];

  var $ = function (id) { return document.getElementById(id); };
  var karte = Object.assign({}, SET[0]), nummer = 0;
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

  var FENSTER = {
    klar: "M58 112h514a18 18 0 0 1 18 18v366a18 18 0 0 1-18 18H58a18 18 0 0 1-18-18V130a18 18 0 0 1 18-18z",
    kante: "M78 112h474l38 38v326l-38 38H78l-38-38V150z",
    bogen: "M40 514V290C40 176 150 112 315 112s275 64 275 178v224z"
  };
  function bildVon(k) { return k.motiv === "eigen" ? k.bild : BILDER[k.motiv] ? "bilder/karten/" + k.motiv + ".webp" : ""; }
  // Zeichnet die Karte in fünf Schichten: Rahmen, Motiv, Name und Art, Texte, Werte.
  // Für das PNG bleibt das gemalte Bild außen vor (ohneBild), es kommt dort direkt auf die Zeichenfläche.
  function schichten(k, ohneBild) {
    var f = FARBEN[k.farbe], dunkel = f[1], hell = f[2], e = [[], [], [], [], []], s = e[0], n = "k" + (++nummer), gold = "url(#" + n + "g)", fenster = FENSTER[k.rahmen];
    var defs = '<defs><linearGradient id="' + n + 'g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f7e3a6"/><stop offset=".45" stop-color="#d3a548"/><stop offset=".6" stop-color="#f3d88e"/><stop offset="1" stop-color="#a97a2b"/></linearGradient></defs>';
    s.push(defs + '<defs><radialGradient id="' + n + 'd" cx=".35" cy=".1" r="1.1"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".42"/></radialGradient></defs>');
    s.push('<rect width="630" height="880" rx="34" fill="' + dunkel + '"/><rect width="630" height="880" rx="34" fill="url(#' + n + 'd)"/>');
    s.push('<rect x="15" y="15" width="600" height="850" rx="23" fill="none" stroke="' + gold + '" stroke-width="3"/><rect x="23" y="23" width="584" height="834" rx="17" fill="none" stroke="' + gold + '" stroke-width="1" opacity=".7"/>');
    s = e[1]; // Bildfenster
    var bild = bildVon(k), innen = '<path d="' + fenster + '" fill="' + hell + '"/>';
    if (bild && !ohneBild) innen += '<clipPath id="' + n + 'c"><path d="' + fenster + '"/></clipPath><g clip-path="url(#' + n + 'c)"><image href="' + bild + '" x="40" y="112" width="550" height="402" preserveAspectRatio="xMidYMid slice"/></g>';
    if (!bild) innen += '<g transform="translate(163 ' + (k.rahmen === "bogen" ? 166 : 146) + ') scale(1.52)">' + MOTIVE[k.motiv][1](dunkel, hell) + "</g>";
    s.push(innen); e.kante = defs + '<path d="' + fenster + '" fill="none" stroke="#000" stroke-opacity=".28" stroke-width="14"/><path d="' + fenster + '" fill="none" stroke="' + gold + '" stroke-width="6"/>'; s.push(e.kante);
    s = e[2]; // Name und Art
    var ng = 46; while (ng > 22 && breite(k.name, ng, true, SCHRIFT) > 430) ng--;
    s.push(defs + '<rect x="70" y="42" width="514" height="60" rx="10" fill="' + dunkel + '"/><rect x="70" y="42" width="514" height="60" rx="10" fill="#000" fill-opacity=".22" stroke="' + gold + '" stroke-width="2.5"/><text x="352" y="' + (72 + ng * 0.35) + '" text-anchor="middle" font-family="' + SCHRIFT + '" font-weight="700" font-size="' + ng + '" fill="#fffaf0">' + esc(k.name) + "</text>");
    var ab = Math.max(130, breite(k.art, 27, true, SCHRIFT) + 60) / 2;
    s.push('<path d="M' + (315 - ab - 34) + ' 504h40v40h-40l14-20zM' + (315 + ab + 34) + ' 504h-40v40h40l-14-20z" fill="#8f6420"/><rect x="' + (315 - ab) + '" y="492" width="' + 2 * ab + '" height="46" rx="4" fill="' + gold + '" stroke="#7a5418" stroke-width="1.5"/>');
    s.push('<text x="315" y="525" text-anchor="middle" font-family="' + SCHRIFT + '" font-weight="700" font-size="27" fill="#2a1c06">' + esc(k.art) + "</text>");
    s = e[3]; // Pergament mit Wirkung und Spruch
    s.push(defs + '<defs><linearGradient id="' + n + 'p" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#ecdcb8"/></linearGradient></defs>');
    s.push('<rect x="40" y="540" width="550" height="304" rx="14" fill="url(#' + n + 'p)" stroke="' + gold + '" stroke-width="4"/><rect x="52" y="552" width="526" height="280" rx="8" fill="none" stroke="' + dunkel + '" stroke-width="1.5" opacity=".45"/>');
    s.push('<g fill="none" stroke="' + dunkel + '" stroke-width="2" opacity=".6"><path d="M62 806c0 10 6 16 16 16M62 794c2 18 10 26 28 28"/><path d="M62 578c0-10 6-16 16-16M62 590c2-18 10-26 28-28"/><path d="M568 578c0-10-6-16-16-16M568 590c-2-18-10-26-28-28"/></g>');
    var w = passend(k.wirkung, 34, 17, 470, 3), y = 604;
    w.z.forEach(function (z) { s.push('<text x="315" y="' + y + '" text-anchor="middle" font-family="' + TEXT + '" font-size="' + w.g + '" fill="#17211f">' + esc(z) + "</text>"); y += w.g * 1.28; });
    var p = passend(k.spruch, 26, 17, 350, 2), py = 812 - (p.z.length - 1) * p.g * 1.25;
    if (p.z.length) s.push('<path d="M255 ' + (py - p.g - 16) + 'h50l10-6 10 6h50l-50 0-10 6-10-6z" fill="' + dunkel + '" stroke="' + dunkel + '" stroke-width="2"/>');
    p.z.forEach(function (z) { s.push('<text x="315" y="' + py + '" text-anchor="middle" font-family="' + TEXT + '" font-style="italic" font-size="' + p.g + '" fill="#4a4030">' + esc(z) + "</text>"); py += p.g * 1.25; });
    s = e[4]; // Werte
    s.push(defs + '<circle cx="78" cy="78" r="45" fill="' + gold + '" stroke="#5b3d0e" stroke-width="2"/><circle cx="78" cy="78" r="35" fill="' + dunkel + '"/><text x="78" y="94" text-anchor="middle" font-family="' + SCHRIFT + '" font-weight="700" font-size="45" fill="#fffaf0">' + k.kosten + "</text>");
    if (k.punkte > 0) s.push('<path d="M508 738h76v56l-38 36-38-36z" fill="' + dunkel + '" stroke="' + gold + '" stroke-width="5"/><text x="546" y="794" text-anchor="middle" font-family="' + SCHRIFT + '" font-weight="700" font-size="43" fill="#fffaf0">' + k.punkte + "</text>");
    var kante = e.kante; e = e.map(function (x) { return x.join(""); }); e.kante = kante; return e;
  }
  function huelle(inhalt) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + B + " " + H + '" width="' + B + '" height="' + H + '">' + inhalt + "</svg>"; }
  function zeichne(k) { return huelle(schichten(k).join("")); }

  function wahl(ziel, name, eintraege, inhalt) {
    $(ziel).innerHTML = "";
    Object.keys(eintraege).forEach(function (id) {
      var l = document.createElement("label"), i = document.createElement("input"), sp = document.createElement("span");
      i.type = "radio"; i.name = name; i.value = id;
      i.addEventListener("change", function () { karte[name] = id; $("eigen").classList.toggle("an", karte.motiv === "eigen"); neu(); });
      sp.innerHTML = inhalt(eintraege[id], id);
      l.append(i, sp); $(ziel).append(l);
    });
  }
  function zerlege(k) { var teile = schichten(k); document.querySelectorAll("#zerlegt .schicht").forEach(function (el, i) { el.innerHTML = huelle(teile[i]); }); }
  function neu() {
    $("karte").innerHTML = zeichne(karte); zerlege(karte);
    $("karte").setAttribute("aria-label", "Vorschau der Karte „" + karte.name + "“");
    $("meldung").textContent = ""; deckStand();
  }
  function fuellen() {
    ["name", "art", "wirkung", "spruch", "kosten", "punkte"].forEach(function (id) { $(id).value = karte[id]; });
    ["motiv", "rahmen", "farbe"].forEach(function (n) { document.querySelectorAll('input[name="' + n + '"]').forEach(function (i) { i.checked = i.value === karte[n]; }); });
    $("eigen").classList.toggle("an", karte.motiv === "eigen");
    neu();
  }
  function laden(k) { karte = Object.assign({}, k); fuellen(); }

  function lade(url) { return new Promise(function (ok, nein) { var b = new Image(); b.onload = function () { ok(b); }; b.onerror = nein; b.src = url; }); }
  // Ein SVG als Bild kennt die Schriften der Seite nicht. Texte kommen deshalb heraus und werden selbst geschrieben.
  function alsBild(inhalt, texte) {
    var d = new DOMParser().parseFromString(huelle(inhalt), "image/svg+xml");
    d.querySelectorAll("svg > text").forEach(function (t) { texte.push(t); t.remove(); });
    var u = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(d)], { type: "image/svg+xml;charset=utf-8" })); return lade(u).finally(function () { URL.revokeObjectURL(u); });
  }
  function speichern() {
    var k = Object.assign({}, karte), bild = bildVon(k), t = schichten(k, true), S = 1.5, texte = [];
    Promise.all([alsBild(t[0] + t[1], texte), alsBild(t.kante + t[2] + t[3] + t[4], texte), bild ? lade(bild) : null]).then(function (b) {
      var c = document.createElement("canvas"), g = c.getContext("2d"); c.width = B * S; c.height = H * S;
      g.drawImage(b[0], 0, 0, c.width, c.height);
      if (b[2]) { // Bild wie in der Vorschau: füllt das Fenster, mittig beschnitten
        var m = Math.max(550 / b[2].naturalWidth, 402 / b[2].naturalHeight), w = b[2].naturalWidth * m, h = b[2].naturalHeight * m;
        g.save(); g.scale(S, S); g.clip(new Path2D(FENSTER[k.rahmen])); g.drawImage(b[2], 315 - w / 2, 313 - h / 2, w, h); g.restore();
      }
      g.drawImage(b[1], 0, 0, c.width, c.height);
      g.scale(S, S); texte.forEach(function (t) {
        var w = function (n) { return t.getAttribute(n) || ""; };
        g.font = w("font-style") + " " + (w("font-weight") || 400) + " " + w("font-size") + "px " + w("font-family"); g.textAlign = "center"; g.fillStyle = w("fill"); g.fillText(t.textContent, +w("x"), +w("y"));
      });
      return new Promise(function (ok, nein) { c.toBlob(function (x) { if (x) ok(x); else nein(); }, "image/png"); });
    }).then(function (blob) {
      var a = document.createElement("a"), u = URL.createObjectURL(blob);
      a.href = u; a.download = (k.name.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "karte") + ".png";
      document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 10000);
      $("meldung").textContent = "Gespeichert als " + a.download;
    }).catch(function () { $("meldung").textContent = "Das Bild konnte nicht erstellt werden. Versuche es in einem anderen Browser."; });
  }
  // Eigenes Bild: verkleinern und nur im Speicher der Seite halten
  function eigenesBild(datei) {
    if (!datei) return;
    var u = URL.createObjectURL(datei);
    lade(u).then(function (b) {
      var m = Math.min(1, 1300 / Math.max(b.naturalWidth, b.naturalHeight)), c = document.createElement("canvas"); c.width = Math.round(b.naturalWidth * m); c.height = Math.round(b.naturalHeight * m);
      c.getContext("2d").drawImage(b, 0, 0, c.width, c.height);
      return new Promise(function (ok, nein) { c.toBlob(function (x) { if (x) ok(x); else nein(); }, "image/jpeg", .88); });
    }).then(function (x) { karte.motiv = "eigen"; karte.bild = URL.createObjectURL(x); fuellen(); })
      .catch(function () { $("meldung").textContent = "Dieses Bild kann der Browser nicht lesen."; }).finally(function () { URL.revokeObjectURL(u); });
  }

  // Community-Deck: Mit #platz=herz-d wird für einen freien Platz gestaltet. Der Code enthält die Felder der Karte und den Spitznamen,
  // mit eigenem Bild wird daraus eine Datei. quelle/deck.py prüft beides vor der Aufnahme. Diese Seite überträgt nichts selbst.
  var deckWeg = $("deck-weg"), frei = deckWeg ? JSON.parse(deckWeg.dataset.frei) : {}, platz = "";
  function sag(t) { $("deck-meldung").textContent = t; }
  function deckCode() {
    var roh = new TextEncoder().encode(JSON.stringify([platz, karte.motiv, karte.rahmen, karte.farbe, karte.name, karte.art, karte.wirkung, karte.spruch, karte.kosten, karte.punkte, $("deck-von").value])), s = "";
    roh.forEach(function (b) { s += String.fromCharCode(b); });
    return "KW2." + webcode(btoa(s));
  }
  function webcode(s) { return s.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  // Neu gezeichnet statt kopiert: Standort, Kamera und alles andere aus der Originaldatei bleiben zurück
  function deckBild() {
    return lade(karte.bild).then(function (b) {
      var c = document.createElement("canvas"), g = c.getContext("2d"), m, w, h, u; c.width = 880; c.height = 643;
      m = Math.max(880 / b.naturalWidth, 643 / b.naturalHeight); w = b.naturalWidth * m; h = b.naturalHeight * m;
      g.fillStyle = "#fffaf0"; g.fillRect(0, 0, 880, 643); g.drawImage(b, 440 - w / 2, 321.5 - h / 2, w, h);
      for (var q = .86; q > .2; q -= .12) { u = c.toDataURL("image/jpeg", q); if (u.indexOf("data:image/jpeg;base64,") === 0 && u.length < 320000) return webcode(u.slice(23)); }
      throw new Error();
    });
  }
  function deckStand() {
    if (!platz) return;
    var mit = karte.motiv === "eigen", datei = "karte-" + platz + ".txt";
    deckWeg.classList.toggle("mit-bild", mit);
    $("deck-mail").textContent = mit ? "2. E-Mail öffnen" : "Per E-Mail schicken";
    sag(mit ? "Die Textdatei enthält deine Karte als Code. Erst speichern, dann an die E-Mail anhängen." : "Kein E-Mail-Programm? Kopiere den Code und schick ihn an " + deckWeg.dataset.mail + ".");
    $("deck-mail").href = "mailto:" + deckWeg.dataset.mail + "?subject=" + encodeURIComponent("Community-Deck: " + frei[platz]) + "&body=" + encodeURIComponent(frei[platz] + ": " + karte.name + "\n\n" + (mit ? "Bitte diese Datei anhängen: " + datei : "Bitte diese Zeile stehen lassen:" + "\n" + deckCode()) + "\n");
  }
  function erlaubt(ev) {
    if (karte.motiv !== "eigen" || $("deck-ok").checked) return true;
    ev.preventDefault(); sag("Bitte bestätige zuerst, dass du das Bild verwenden darfst."); $("deck-ok").focus(); return false;
  }
  function deckWahl() {
    var m = location.hash.match(/^#platz=([a-z]{3,5}-[0-9a-z]{1,2})$/);
    platz = m && Object.prototype.hasOwnProperty.call(frei, m[1]) ? m[1] : "";
    if (!deckWeg) return;
    deckWeg.hidden = !platz; $("formular").classList.toggle("fuers-deck", !!platz);
    if (!platz) return;
    $("deck-platz").textContent = "Dein Platz: " + frei[platz]; deckStand();
    // Andere Skripte ändern beim Laden noch die Höhe der Seite. Deshalb nach dem Laden noch einmal ausrichten, außer der Besucher war schneller.
    var hin = function () { $("formular").scrollIntoView({ block: "start", behavior: "instant" }); }, ruhig = true, halt = function () { ruhig = false; };
    ["wheel", "touchstart", "keydown", "pointerdown"].forEach(function (x) { addEventListener(x, halt, { once: true, passive: true }); });
    requestAnimationFrame(hin); [120, 400].forEach(function (z) { setTimeout(function () { if (ruhig) hin(); }, z); });
    if (document.readyState !== "complete") addEventListener("load", function () { setTimeout(function () { if (ruhig) hin(); }, 60); }, { once: true });
  }
  if (deckWeg) {
    $("deck-von").addEventListener("input", deckStand);
    $("deck-ok").addEventListener("change", deckStand);
    $("deck-mail").addEventListener("click", erlaubt);
    $("deck-code").addEventListener("click", function () {
      var c = deckCode();
      if (navigator.clipboard) navigator.clipboard.writeText(c).then(function () { sag("Code kopiert."); }, function () { sag(c); }); else sag(c);
    });
    $("deck-datei").addEventListener("click", function (ev) {
      if (!erlaubt(ev)) return;
      var name = "karte-" + platz + ".txt", kopf = deckCode();
      deckBild().then(function (b) {
        var a = document.createElement("a"), u = URL.createObjectURL(new Blob([kopf + "." + b], { type: "text/plain" }));
        a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 10000);
        sag("Gespeichert als " + name + ". Sie enthält deine Karte als Code. Jetzt an die E-Mail anhängen.");
      }).catch(function () { sag("Das Bild ließ sich nicht verpacken. Versuche ein anderes."); });
    });
  }

  wahl("motive", "motiv", Object.assign({}, BILDER, MOTIVE), function (m, id) { if (BILDER[id]) return '<img src="bilder/karten/' + id + '.webp" width="880" height="643" alt="" loading="lazy"><b>' + m + "</b>"; return '<svg viewBox="0 0 200 200" width="44" height="44" aria-hidden="true">' + m[1]("#17312f", "#dcebdd") + "</svg><b>" + m[0] + "</b>"; });
  wahl("rahmen", "rahmen", RAHMEN, function (r) { return r; });
  wahl("farben", "farbe", FARBEN, function (f, id) { return '<svg width="22" height="22" aria-hidden="true"><circle cx="11" cy="11" r="11" fill="' + f[1] + '"/></svg>' + f[0]; });
  ["name", "art", "wirkung", "spruch"].forEach(function (id) { $(id).addEventListener("input", function () { karte[id] = this.value; neu(); }); });
  ["kosten", "punkte"].forEach(function (id) { $(id).addEventListener("input", function () { karte[id] = zahl(this.value); neu(); }); });
  $("formular").addEventListener("submit", function (ev) { ev.preventDefault(); });
  $("speichern").addEventListener("click", speichern);
  $("bilddatei").addEventListener("change", function () { eigenesBild(this.files[0]); this.value = ""; });
  $("merken").addEventListener("click", function () { document.dispatchEvent(new CustomEvent("einlegen", { detail: Object.assign({}, karte) })); });
  $("zufall").addEventListener("click", function () {
    var aus = function (o) { var k = Object.keys(o); return k[Math.floor(Math.random() * k.length)]; }, b = BEISPIELE[aus(BEISPIELE)], c = BEISPIELE[aus(BEISPIELE)];
    laden({ motiv: aus(Object.assign({}, BILDER, MOTIVE)), rahmen: aus(RAHMEN), farbe: aus(FARBEN), name: b.name, art: b.art, wirkung: c.wirkung, spruch: b.spruch, kosten: 1 + Math.floor(Math.random() * 9), punkte: Math.floor(Math.random() * 6) });
    var k = $("karte"); k.classList.remove("gemischt"); void k.offsetWidth; k.classList.add("gemischt");
  });
  window.KARTEN = { set: SET, zeichne: zeichne, laden: laden, zerlege: zerlege };
  fuellen(); if (window.SCHRIFTEN) SCHRIFTEN.then(neu);
  addEventListener("hashchange", deckWahl); deckWahl();
})();
