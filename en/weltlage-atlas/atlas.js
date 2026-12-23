
(() => {
"use strict";
const $ = id => document.getElementById(id);
const app = $("app");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const wide = () => innerWidth >= 860;
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const gloss = s => esc(s).replace(/\[\[([^\]]+)\]\]/g, (_, t) => `<button type="button" class="gl" data-term="${t[0].toUpperCase() + t.slice(1)}">${t}</button>`);
const plain = s => String(s ?? "").replace(/\[\[([^\]]+)\]\]/g, "$1");
const fmtTime = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const fmtDate = iso => { const [y, m, d] = iso.split("-"); return `${+d} ${["January","February","March","April","May","June","July","August","September","October","November","December"][+m - 1]} ${y}`; };
const shortDate = iso => { const [, m, d] = iso.split("-"); return `${+d} ${["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][m - 1]}`; };
const lager = k => k === "last" || k.startsWith("pos-") ? sessionStorage : localStorage;
const store = { get(k, d) { try { const v = lager(k).getItem((k.startsWith("pos-") || k === "last" ? "wl-en-" : "wl-") + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { lager(k).setItem((k.startsWith("pos-") || k === "last" ? "wl-en-" : "wl-") + k, JSON.stringify(v)); } catch (e) {} } };
const slug = s => s.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const D = { episodes: {} };
const S = { view: "start", epId: null, scene: 0, layers: store.get("layers", { folgen: true, termine: false, meerengen: false, bund: "" }), drawer: null, follow: store.get("follow", true) };

// =====================================================================  Karte
const svg = d3.select("#map"), ov = d3.select("#ov");
const cv = $("cv"), ctx = cv.getContext("2d"), lc = $("locator"), lctx = lc.getContext("2d");
const hit = document.createElement("canvas").getContext("2d");
let P = null, T = d3.zoomIdentity, items = [], colors = {}, fromCls = {}, toCls = {}, mixT = 1, bund = null, drawQ = false, locBase = null, locBox = null;
const cache = {};
let zoom;

function buildProjection(spec) {
  const key = JSON.stringify(spec);
  if (cache[key]) return cache[key];
  const p = spec.type === "equalEarth" ? d3.geoEqualEarth().rotate([-spec.center[0], 0])
    : d3.geoAzimuthalEqualArea().rotate([-spec.center[0], -spec.center[1]]).clipAngle(110);
  p.fitExtent([[0, 0], [2000, 2000]], { type: "Sphere" });
  const mk = g => { const p2 = new Path2D(); d3.geoPath(p, p2)(g); return p2; };
  const res = {
    key, p,
    lands: D.features.map(f => ({ n: f.properties.name, p: mk(f) })),
    landAll: mk(D.landAll),
    coast: mk(D.coastMesh), borders: mk(D.borderMesh), grat: mk(d3.geoGraticule10()), sphere: mk({ type: "Sphere" }),
    bounds: d3.geoPath(p).bounds({ type: "Sphere" }), spec
  };
  cache[key] = res;
  return res;
}
const proj = ll => { const v = P.p(ll); return v && isFinite(v[0]) ? v : null; };
let curRegions = [], curAdmin = [], hatchPat = null;
function fixPoly(polys) {
  return { type: "MultiPolygon", coordinates: polys.map(poly => d3.geoArea({ type: "Polygon", coordinates: poly }) > 2 * Math.PI ? poly.map(r => r.slice().reverse()) : poly) };
}
function adminOf(country) {
  if (!D.regionen || !P) return null;
  P.admin = P.admin || {};
  if (P.admin[country] !== undefined) return P.admin[country];
  const units = D.regionen.admin[country]?.map(u => ({ ...u, n: u.en || u.n }));
  if (!units) return (P.admin[country] = null);
  const path = new Path2D(), gp = d3.geoPath(P.p, path), gb = d3.geoPath(P.p);
  const us = units.map(u => { const f = fixPoly(u.p); gp(f); const b = gb.bounds(f), l = proj(u.lab); return { n: u.n, l, bw: b[1][0] - b[0][0], bh: b[1][1] - b[0][1] }; }).filter(u => u.l && isFinite(u.bw));
  return (P.admin[country] = { path, units: us });
}
function regionOf(id) {
  if (!D.regionen || !P) return null;
  P.reg = P.reg || {};
  if (P.reg[id] !== undefined) return P.reg[id];
  const r = D.regionen.regions[id];
  if (!r) return (P.reg[id] = null);
  const path = new Path2D(); d3.geoPath(P.p, path)(fixPoly(r.p));
  return (P.reg[id] = { path, r });
}
function hatch() {
  if (hatchPat && hatchPat.col === colors.region) return hatchPat;
  const c = document.createElement("canvas"); c.width = c.height = 8;
  const x = c.getContext("2d"); x.strokeStyle = colors.region; x.lineWidth = 1.3; x.globalAlpha = .6;
  x.beginPath(); x.moveTo(-2, 10); x.lineTo(10, -2); x.moveTo(-2, 2); x.lineTo(2, -2); x.moveTo(6, 10); x.lineTo(10, 6); x.stroke();
  hatchPat = ctx.createPattern(c, "repeat"); hatchPat.col = colors.region;
  return hatchPat;
}
const labelW = {};
function adminLabels(c, t, sc) {
  const placed = [], font = "600 10.5px 'Source Sans 3', 'Segoe UI', sans-serif";
  c.setTransform(sc, 0, 0, sc, 0, 0); c.font = font; c.textAlign = "center"; c.textBaseline = "middle";
  c.lineJoin = "round"; c.lineWidth = 3; c.strokeStyle = colors.halo; c.fillStyle = colors.muted;
  const { w, h } = mapSize(); let n = 0;
  for (const id of curRegions) { const r = D.regionen.regions[id], q = r && proj(r.label); if (q) { const x = t.applyX(q[0]), y = t.applyY(q[1]); placed.push([x - 60, y - 14, x + 60, y + 10]); } }
  for (const country of curAdmin) {
    const a = adminOf(country); if (!a) continue;
    for (const u of a.units) {
      const tw = labelW[u.n] || (labelW[u.n] = c.measureText(u.n).width);
      if (u.bw * t.k < tw + 16 || u.bh * t.k < 16) continue;
      const x = t.applyX(u.l[0]), y = t.applyY(u.l[1]);
      if (x < 0 || y < 0 || x > w || y > h) continue;
      const r = [x - tw / 2 - 4, y - 8, x + tw / 2 + 4, y + 8];
      if (placed.some(q => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1])) continue;
      placed.push(r); c.strokeText(u.n, x, y); c.fillText(u.n, x, y);
      if (++n > 90) return;
    }
  }
}

function readColors() {
  const cs = getComputedStyle(document.documentElement);
  for (const k of ["sea", "land", "land-focus", "land-ru", "land-ly", "land-ua", "coast", "border", "event", "space", "nato", "eu", "brics", "ink", "muted", "halo", "region", "choro-lo", "choro-hi", "rule", "research", "route"]) colors[k] = cs.getPropertyValue("--" + k).trim();
}
function fillFor(n) {
  const a = fromCol[n] || colors.land, b = toCol[n] || colors.land;
  return a === b || mixT >= 1 ? b : d3.interpolateRgb(a, b)(mixT);
}
function choroScale(ch) {
  const ind = ch && D.ind && D.ind.indikatoren[ch.ind]; if (!ind) return null;
  const bins = ch.bins, cols = d3.quantize(d3.interpolateLab(colors["choro-lo"], colors["choro-hi"]), bins.length + 1);
  return { ind, bins, cols, f: v => cols[d3.bisectRight(bins, v)] };
}
function choroLegend(ch) {
  const cs = choroScale(ch); if (!cs) return "";
  return `<div class="choro"><b>${esc(ch.title || cs.ind.label)}, ${esc(cs.ind.unit)}</b><div class="cl">${cs.cols.map(c => `<i style="background:${c}"></i>`).join("")}</div>
    <div class="ct">${cs.cols.map((c, i) => `<span>${i < cs.bins.length ? cs.bins[i].toLocaleString("en-US") : ""}</span>`).join("")}</div><small>${esc(ch.note || cs.ind.source)}</small></div>`;
}
function paint(c, t, sc, w, h, full) {
  c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = colors.space; c.fillRect(0, 0, w, h);
  c.setTransform(sc * t.k, 0, 0, sc * t.k, sc * t.x, sc * t.y);
  c.fillStyle = colors.sea; c.fill(P.sphere);
  for (const l of P.lands) { c.fillStyle = full ? fillFor(l.n) : colors.land; c.fill(l.p); }
  if (full && RF.cv && RF.key === P.key && S.layers.relief !== false) {
    const R = RF.T0, a = sc * t.k / (R.k * RF.rs);
    c.save(); c.clip(P.landAll);
    c.setTransform(a, 0, 0, a, sc * (t.x - t.k * R.x / R.k), sc * (t.y - t.k * R.y / R.k));
    c.drawImage(RF.cv, 0, 0); c.restore();
  }
  if (full && bund) {
    const col = colors[bund.toLowerCase()];
    c.save(); c.globalAlpha = .2; c.fillStyle = col;
    for (const l of P.lands) if (D.bund[bund].has(l.n)) c.fill(l.p);
    c.restore();
  }
  c.lineJoin = "round";
  const regs = full ? curRegions.map(regionOf).filter(Boolean) : [];
  if (regs.length) { const pat = hatch(); pat.setTransform && pat.setTransform(new DOMMatrix().scale(1 / t.k)); c.fillStyle = pat; regs.forEach(r => c.fill(r.path)); }
  if (full) { c.globalAlpha = .16; c.strokeStyle = colors.coast; c.lineWidth = .6 / t.k; c.stroke(P.grat); c.globalAlpha = 1; }
  c.strokeStyle = colors.border; c.lineWidth = (full ? 1.1 : .7) / t.k; c.stroke(P.borders);
  if (full && curAdmin.length) {
    c.save(); c.globalAlpha = .55; c.strokeStyle = colors.coast; c.lineWidth = .7 / t.k; c.setLineDash([3 / t.k, 2.5 / t.k]);
    curAdmin.forEach(n => { const a = adminOf(n); if (a) c.stroke(a.path); }); c.restore();
  }
  c.strokeStyle = colors.coast; c.lineWidth = (full ? .9 : .6) / t.k; c.stroke(P.coast);
  if (regs.length) { c.strokeStyle = colors.region; c.lineWidth = 1.5 / t.k; regs.forEach(r => c.stroke(r.path)); }
  if (full && bund) {
    c.strokeStyle = colors[bund.toLowerCase()]; c.lineWidth = 1.6 / t.k;
    for (const l of P.lands) if (D.bund[bund].has(l.n)) c.stroke(l.p);
  }
  c.globalAlpha = .5; c.strokeStyle = colors.coast; c.lineWidth = 1 / t.k; c.stroke(P.sphere); c.globalAlpha = 1;
  if (full && curAdmin.length) adminLabels(c, t, sc);
}
function drawNow() {
  drawQ = false; if (!P) return;
  const dpr = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
  if (!w || !h) return;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  paint(ctx, T, dpr, cv.width, cv.height, true);
  drawLocator(dpr, w, h);
}
// ---- Übersichtsglobus (Lupe): Globus mit dem aktuellen Kartenausschnitt
function drawLocator(dpr, w, h) {
  if (!lc.offsetParent || !GL.countries || !P) return;
  const lw = lc.clientWidth, lh = lc.clientHeight, cen = P.p.invert(T.invert([w / 2, h / 2]));
  if (!lw || !cen || cen[0] !== cen[0]) return;
  if (lc.width !== Math.round(lw * dpr)) { lc.width = Math.round(lw * dpr); lc.height = Math.round(lh * dpr); }
  const r = Math.min(lw, lh) / 2 - 1.5, op = d3.geoOrthographic().translate([lw / 2, lh / 2]).scale(r).rotate([-cen[0], -cen[1]]).clipAngle(90), gp = d3.geoPath(op, lctx);
  const x = lctx; x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, lw, lh);
  x.beginPath(); gp({ type: "Sphere" }); x.fillStyle = colors.sea; x.fill();
  x.beginPath(); gp(GL.land); x.fillStyle = colors["land-focus"]; x.fill();
  x.beginPath(); gp(GL.grat); x.globalAlpha = .25; x.strokeStyle = colors.coast; x.lineWidth = .5; x.stroke(); x.globalAlpha = 1;
  const pts = [], N = 10;
  for (let i = 0; i <= N; i++) pts.push([w * i / N, 0]); for (let i = 0; i <= N; i++) pts.push([w, h * i / N]);
  for (let i = N; i >= 0; i--) pts.push([w * i / N, h]); for (let i = N; i >= 0; i--) pts.push([0, h * i / N]);
  const ll = pts.map(q => P.p.invert(T.invert(q))).filter(q => q && q[0] === q[0]);
  if (ll.length > 8 && ll.every(q => d3.geoDistance(q, cen) < 1.35)) {
    x.beginPath(); ll.forEach((q, i) => { const z = op(q); i ? x.lineTo(z[0], z[1]) : x.moveTo(z[0], z[1]); }); x.closePath();
    x.globalAlpha = .2; x.fillStyle = colors.event; x.fill(); x.globalAlpha = 1; x.strokeStyle = colors.event; x.lineWidth = 1.6; x.stroke();
  } else { const z = op(cen); x.beginPath(); x.arc(z[0], z[1], 3, 0, 7); x.fillStyle = colors.event; x.fill(); }
  x.beginPath(); gp({ type: "Sphere" }); x.strokeStyle = colors.coast; x.lineWidth = 1; x.stroke();
}
// ---- Relief (Natural Earth SR_50M als Kacheln, pro Ausschnitt einmal umprojiziert)
const RF = { info: null, tiles: {}, cv: null, T0: null, rs: .5, key: "", timer: null };
function reliefData(tx, ty) {
  const k = tx + "_" + ty; let e = RF.tiles[k];
  if (!e) {
    e = RF.tiles[k] = { data: null }; const img = new Image();
    img.onload = () => { const c = document.createElement("canvas"); c.width = c.height = RF.info.px; const x = c.getContext("2d", { willReadFrequently: true });
      x.drawImage(img, 0, 0); e.data = x.getImageData(0, 0, c.width, c.height).data; scheduleRelief(30); };
    img.src = `../../weltlage-atlas/relief/${k}.jpg`;
  }
  return e.data;
}
function scheduleRelief(ms) { clearTimeout(RF.timer); RF.timer = setTimeout(computeRelief, ms ?? 160); }
function computeRelief() {
  if (!RF.info || !P || S.layers.relief === false || !["start", "folge"].includes(S.view)) { RF.cv = null; requestDraw(); return; }
  const { w, h } = mapSize(); if (!w || !h) return;
  let rs = Math.min(1, (devicePixelRatio || 1) * .6); if (w * h * rs * rs > 450000) rs = Math.sqrt(450000 / (w * h));
  const W = Math.round(w * rs), H = Math.round(h * rs), cvN = document.createElement("canvas"); cvN.width = W; cvN.height = H;
  const x = cvN.getContext("2d"), im = x.createImageData(W, H), out = im.data, t = T, inv = P.p.invert, { flat, px, tile } = RF.info;
  const degPx = 180 / Math.PI / (t.k * P.p.scale() * rs), mag = tile / px / degPx, fade = Math.max(.15, Math.min(1, .09 / degPx)) * Math.max(0, Math.min(1, 1.6 - mag / 10));
  const tl = new Array(72), dark = d3.hsl(colors.land).l < .4, kS = (dark ? 2.2 : 2.6) * fade, kH = (dark ? .9 : 1.6) * fade;
  for (let j = 0; j < H; j++) {
    const yb = ((j + .5) / rs - t.y) / t.k;
    for (let i = 0; i < W; i++) {
      const g = inv([((i + .5) / rs - t.x) / t.k, yb]); if (!g || g[1] !== g[1] || g[1] > 90 || g[1] < -90) continue;
      const lon = ((g[0] + 180) % 360 + 360) % 360, tx = Math.min(11, Math.floor(lon / tile)), ty = Math.min(5, Math.floor((90 - g[1]) / tile)), ti = ty * 12 + tx;
      let d = tl[ti]; if (d === undefined) d = tl[ti] = reliefData(tx, ty) || 0;
      if (!d) continue;
      const u = Math.min(px - 1, Math.floor((lon - tx * tile) / tile * px)), v = Math.min(px - 1, Math.floor((90 - g[1] - ty * tile) / tile * px));
      let roh = d[(v * px + u) * 4];
      if (mag > 1.2) { const fu = Math.max(0, Math.min(px - 1.001, (lon - tx * tile) / tile * px - .5)), fv = Math.max(0, Math.min(px - 1.001, (90 - g[1] - ty * tile) / tile * px - .5)), u0 = Math.floor(fu), v0 = Math.floor(fv), au = fu - u0, av = fv - v0, q = (v0 * px + u0) * 4, q2 = q + px * 4;
        roh = (d[q] * (1 - au) + d[q + 4] * au) * (1 - av) + (d[q2] * (1 - au) + d[q2 + 4] * au) * av; }
      const val = roh - flat, o = (j * W + i) * 4;
      if (val < 0) out[o + 3] = Math.min(200, -val * kS);
      else if (val > 0) { out[o] = out[o + 1] = out[o + 2] = 255; out[o + 3] = Math.min(160, val * kH); }
    }
  }
  x.putImageData(im, 0, 0); RF.cv = cvN; RF.T0 = t; RF.rs = rs; RF.key = P.key; requestDraw();
}
// ---- Kamerafahrt über den Globus zwischen weit entfernten Szenen
const GL = { countries: null, land: null, borders: null, grat: d3.geoGraticule10() };
let hop = null;
function stopHop() { if (!hop) return; hop.timer.stop(); hop.cleanup && hop.cleanup(); hop = null; $("gl").style.opacity = 0; $("mapview").classList.remove("hop"); }
function canHop(target) {
  if (reduce || !GL.countries || !P || S.view !== "folge") return false;
  const { w, h } = mapSize(), a = P.p.invert(T.invert([w / 2, h / 2])), b = P.p.invert(target.invert([w / 2, h / 2]));
  if (!a || !b || a[0] !== a[0] || b[0] !== b[0]) return false;
  const sm = Math.min(w, h) * .42, base = P.p.scale();
  return d3.geoDistance(a, b) > .3 && T.k * base > sm * 1.25 && target.k * base > sm * 1.25;
}
function globeHop(target, then, intro) {
  const g = $("gl"), c = g.getContext("2d"), { w, h } = mapSize(), dpr = Math.min(1.5, devicePixelRatio || 1);
  g.width = Math.round(w * dpr); g.height = Math.round(h * dpr);
  const pd = pads(), cx = (pd.l + w - pd.r) / 2, cy = (pd.t + h - pd.b) / 2;
  const c1 = P.p.invert(target.invert([cx, cy])), base = P.p.scale(), s1 = target.k * base;
  const sm = Math.min(w - pd.l - pd.r, h - pd.t - pd.b) * (intro ? .34 : .46);
  const c0 = intro ? null : P.p.invert(T.invert([cx, cy])), s0 = T.k * base;
  const op = d3.geoOrthographic().translate([cx, cy]).clipAngle(90), gp = d3.geoPath(op, c), rot = intro ? null : d3.geoInterpolate(c0, c1);
  const lg = (a, b, u) => Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * u), DUR = intro ? 5600 : 2700;
  const ep = intro && D.episodes[S.epId], small = !wide();
  let switched = false, shift = 0, last = 0, skip = false; $("mapview").classList.add("hop");
  const onSkip = () => { skip = true; };
  if (intro) { $("mapview").addEventListener("pointerdown", onSkip); addEventListener("keydown", onSkip); }
  const cleanup = () => { $("mapview").removeEventListener("pointerdown", onSkip); removeEventListener("keydown", onSkip); };
  const timer = d3.timer(el => {
    if (skip && last - shift < DUR * .9) shift = last - DUR * .9;
    skip = false; last = el;
    const u = Math.min(1, (el - shift) / DUR);
    let sc, cc;
    if (intro) {
      const sp = d3.easeCubicOut(Math.min(1, u / .6));
      cc = [c1[0] + 250 * (1 - sp), 12 + (c1[1] - 12) * sp];
      sc = u < .58 ? sm * (.86 + .14 * d3.easeCubicOut(Math.min(1, u / .5))) : lg(sm, s1, d3.easeCubicInOut(Math.min(1, (u - .58) / .36)));
    } else {
      sc = u < .5 ? lg(s0, sm, d3.easeCubicInOut(Math.min(1, u / .36))) : lg(sm, s1, d3.easeCubicInOut(Math.max(0, (u - .64) / .36)));
      cc = rot(d3.easeCubicInOut(Math.max(0, Math.min(1, (u - .16) / .68))));
    }
    op.scale(sc).rotate([-cc[0], -cc[1]]);
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = colors.space; c.fillRect(0, 0, w, h);
    if (sc < Math.max(w, h)) { const gr = c.createRadialGradient(cx, cy, sc * .98, cx, cy, sc * 1.12); gr.addColorStop(0, d3.color(colors.sea).copy({ opacity: .55 }) + ""); gr.addColorStop(1, d3.color(colors.sea).copy({ opacity: 0 }) + "");
      c.fillStyle = gr; c.beginPath(); c.arc(cx, cy, sc * 1.12, 0, 7); c.fill(); }
    c.beginPath(); gp({ type: "Sphere" }); c.fillStyle = colors.sea; c.fill();
    // Land als ein Umriss, nur abweichend gefärbte Länder gruppiert je Farbe (statt 177 Einzelflächen)
    const land = new Path2D(); d3.geoPath(op, land)(GL.land); c.fillStyle = colors.land; c.fill(land);
    const byCol = new Map();
    for (const f of GL.countries) { const fc = fillFor(f.properties.name); if (fc !== colors.land) { if (!byCol.has(fc)) byCol.set(fc, []); byCol.get(fc).push(f); } }
    for (const [fc, fs] of byCol) { c.beginPath(); gp({ type: "FeatureCollection", features: fs }); c.fillStyle = fc; c.fill(); }
    c.beginPath(); gp(GL.borders); c.strokeStyle = colors.border; c.lineWidth = .8; c.stroke();
    c.strokeStyle = colors.coast; c.lineWidth = .8; c.stroke(land);
    c.beginPath(); gp(GL.grat); c.globalAlpha = .18; c.strokeStyle = colors.coast; c.lineWidth = .6; c.stroke(); c.globalAlpha = 1;
    if (d3.geoDistance(cc, c1) < 1.4) {
      const z = op(c1);
      if (intro) { const ph = (el / 1400) % 1; c.beginPath(); c.arc(z[0], z[1], 5 + ph * 22, 0, 7); c.globalAlpha = (1 - ph) * .8; c.strokeStyle = colors.event; c.lineWidth = 2; c.stroke(); c.globalAlpha = 1; }
      c.beginPath(); c.arc(z[0], z[1], 4.5, 0, 7); c.fillStyle = colors.event; c.fill(); c.strokeStyle = colors.halo; c.lineWidth = 1.5; c.stroke();
    }
    if (intro && ep) {
      const a = Math.max(0, Math.min(1, (u - .03) / .08, (.6 - u) / .08));
      if (a > 0) {
        const ty = Math.min(h - (small ? 26 : 44), cy + sm + (small ? 26 : 50));
        c.globalAlpha = a; c.textAlign = "center"; c.lineJoin = "round";
        c.font = `700 ${small ? 10.5 : 12}px 'Source Sans 3', 'Segoe UI', sans-serif`; c.fillStyle = colors.event;
        c.fillText(`WELTLAGE · WEEK ${ep.week.split("KW")[1]} · ${fmtDate(ep.date).toUpperCase()}`, cx, ty - (small ? 26 : 38));
        c.font = `700 ${small ? 26 : 40}px Titel, Rockwell, serif`; c.fillStyle = colors.ink;
        c.fillText(ep.title, cx, ty);
        c.font = `400 ${small ? 11 : 12}px 'Source Sans 3', 'Segoe UI', sans-serif`; c.fillStyle = colors.muted;
        c.fillText(small ? "Tap to skip" : "Click or press a key to skip", cx, h - 12);
        c.globalAlpha = 1;
      }
    }
    g.style.opacity = u < (intro ? .04 : .1) ? u / (intro ? .04 : .1) : u > .9 ? (1 - u) / .1 : 1;
    if (u > .9 && !switched) { switched = true; svg.interrupt(); svg.call(zoom.transform, target); $("mapview").classList.remove("hop"); }
    if (u >= 1) { timer.stop(); cleanup(); const rz = hop && hop.resized; hop = null; g.style.opacity = 0; if (rz && S.view === "folge") svg.call(zoom.transform, fit(D.episodes[S.epId].scenes[S.scene].bbox)); then && then(); }
  });
  hop = { timer, cleanup };
}
const requestDraw = () => { if (!drawQ) { drawQ = true; requestAnimationFrame(drawNow); } };
function themeChanged() { readColors(); Erde.redraw(); locBase = null; if (lastFocus) setFocus(lastFocus[0], false, lastFocus[1]); if (S.view === "folge") buildScene(false); scheduleRelief(); requestDraw(); }
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", themeChanged);
new MutationObserver(themeChanged).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

let fromCol = {}, toCol = {}, lastFocus = null;
function setFocus(focus, animate, choro) {
  lastFocus = [focus, choro];
  const col = {};
  for (const [k, arr] of Object.entries(focus || {})) arr.forEach(n => col[n] = colors[k === "f" ? "land-focus" : "land-" + k]);
  const cs = choroScale(choro);
  if (cs) for (const [n, v] of Object.entries(cs.ind.values)) col[n] = cs.f(v[0]);
  fromCol = mixT >= 1 ? toCol : fromCol; toCol = col; mixT = 0;
  if (!animate || reduce) { mixT = 1; requestDraw(); return; }
  const t0 = performance.now();
  (function step() { mixT = Math.min(1, (performance.now() - t0) / 800); requestDraw(); if (mixT < 1) requestAnimationFrame(step); })();
}

function mapSize() { const r = $("map").getBoundingClientRect(); return { w: r.width, h: r.height }; }
function pads() {
  const v = S.view, w = wide();
  const bw = q => document.querySelector(q)?.offsetWidth || 0, dr = w && S.drawer ? bw("#drawerHost .drawer") : 0;
  if (v === "start") return w ? { l: bw("#viewui .side") + 30, r: dr ? dr + 40 : 40, t: 30, b: 40 } : { l: 10, r: 10, t: 10, b: 18 };
  if (w) return { l: bw("#scene") + 40, r: dr ? dr + 30 : 190, t: 90, b: 40 };
  return { l: 16, r: 16, t: 16, b: 26 };
}
function fit(bbox) {
  const [w, s, e, n] = bbox, pts = [];
  for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push([w + t * (e - w), s], [w + t * (e - w), n], [w, s + t * (n - s)], [e, s + t * (n - s)]); }
  const xy = pts.map(proj).filter(Boolean);
  const x0 = d3.min(xy, d => d[0]), x1 = d3.max(xy, d => d[0]), y0 = d3.min(xy, d => d[1]), y1 = d3.max(xy, d => d[1]);
  const { w: W, h: H } = mapSize(), pad = pads(), aw = Math.max(60, W - pad.l - pad.r), ah = Math.max(60, H - pad.t - pad.b);
  const k = Math.min(aw / (x1 - x0), ah / (y1 - y0));
  return d3.zoomIdentity.translate(pad.l + (aw - k * (x1 - x0)) / 2 - k * x0, pad.t + (ah - k * (y1 - y0)) / 2 - k * y0).scale(k);
}
function flyTo(bbox, then) {
  const target = fit(bbox);
  stopHop();
  if (reduce || !zoom) { svg.call(zoom.transform, target); then && then(); return; }
  if (S.intro) { S.intro = false; if (GL.countries && P) { svg.interrupt(); $("mapview").classList.add("hop"); hop = { timer: { stop() {} } };
    requestAnimationFrame(() => requestAnimationFrame(() => { if (hop && !hop.cleanup && S.view === "folge") { hop = null; globeHop(fit(bbox), then, true); } })); return; } }
  if (canHop(target)) { svg.interrupt(); globeHop(target, then); return; }
  svg.transition().duration(1400).ease(d3.easeCubicInOut).call(zoom.transform, target).on("end interrupt", () => then && then());
}
function setProjection(spec) {
  const np = buildProjection(spec);
  if (P === np) return false;
  P = np; locBase = null; RF.cv = null; scheduleRelief(60);
  const b = P.bounds, m = 600;
  zoom.translateExtent([[b[0][0] - m, b[0][1] - m], [b[1][0] + m, b[1][1] + m]]);
  return true;
}

// ---- Overlay
const line = d3.line();
function sample(pts) {
  const base = pts.map(proj).filter(Boolean);
  if (base.length < 2) return [];
  const s = $("sampler"); s.setAttribute("d", d3.line().curve(d3.curveCatmullRom.alpha(.5))(base));
  const L = s.getTotalLength(), n = Math.max(24, Math.round(L / 2)), out = [];
  for (let i = 0; i <= n; i++) { const q = s.getPointAtLength(L * i / n); out.push([q.x, q.y]); }
  return out;
}
function densify(base, step) {
  const out = [];
  for (let i = 0; i < base.length - 1; i++) {
    const a = base[i], b = base[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let j = 0; j < n; j++) out.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]);
  }
  out.push(base[base.length - 1]);
  return out;
}
const HULL = { tanker: "M9,0L6,-2.8L-8,-2.8L-9,-1.8L-9,1.8L-8,2.8L6,2.8Z", cargo: "M8,0L5,-3L-7,-3L-8,-2L-8,2L-7,3L5,3Z" };
const DECK = { tanker: "M-8,-2h3.4v4h-3.4zM-3,-0.6h8v1.2h-8z", cargo: "M-7,-2h3v4h-3zM-2.5,-2h6v4h-6z" };
let animTimer = null;
function greatCircle(a, b) { const it = d3.geoInterpolate(a, b); return d3.range(0, 1.0001, 1 / 40).map(it); }

let staged = [], stageTimers = [];
function overlay(list, pts, routes) {
  if (animTimer) { animTimer.stop(); animTimer = null; }
  stageTimers.forEach(clearTimeout); stageTimers = []; staged = [];
  ov.selectAll("*").remove(); items = [];
  const gR = ov.append("g"), gC = ov.append("g"), gM = ov.append("g"), gL = ov.append("g"), groups = [gR, gC, gM, gL];
  const where = p => typeof p === "string" ? pts[p] : p;
  let pend = null;
  const flush = () => {
    if (!pend) return;
    const nodes = []; groups.forEach((g, gi) => { const ch = g.node().childNodes; for (let k = pend.before[gi]; k < ch.length; k++) nodes.push(ch[k]); });
    nodes.forEach(n => n.style.visibility = "hidden");
    items.slice(pend.n).forEach(o => o.delay = pend.step * .7);
    staged.push({ nodes, step: pend.step }); pend = null;
  };
  for (const it of list) {
    flush();
    if (it.step != null && !reduce) pend = { before: groups.map(g => g.node().childNodes.length), step: it.step, n: items.length };
    const ll = where(it.p);
    if (it.t === "route" && it.kind === "measure") {
      const raw = routes[it.r]; if (!raw) continue;
      const a = raw[0], b = raw[raw.length - 1], km = d3.geoDistance(a, b) * 6371, gi = d3.geoInterpolate(a, b);
      const gc = d3.range(0, 1.0001, 1 / 60).map(f => proj(gi(f))); if (gc.some(q => !q)) continue;
      const stepKm = km > 6000 ? 1000 : km > 2500 ? 500 : km > 800 ? 100 : 50;
      const ticks = d3.range(stepKm, km - stepKm * .3, stepKm).map(d => ({ f: d / km, big: d % (stepKm * 5) === 0, el: null }));
      const path = gR.append("path").attr("class", "r-measure");
      ticks.forEach(tk => tk.el = gR.append("line").attr("class", "ruler-tick"));
      const ends = [gR.append("line").attr("class", "ruler-end"), gR.append("line").attr("class", "ruler-end")];
      const label = String(it.label || ""), m = label.match(/\d[\d.]*/), num = m ? +m[0].replace(/\./g, "") : 0;
      const lab = gR.append("text").attr("class", "l-measure").attr("text-anchor", it.anchor || "start");
      const perp = (sp, i, len) => { const p0 = sp[Math.max(0, i - 1)], p1 = sp[Math.min(sp.length - 1, i + 1)], dx = p1[0] - p0[0], dy = p1[1] - p0[1], L = Math.hypot(dx, dy) || 1;
        return [sp[i][0] - dy / L * len, sp[i][1] + dx / L * len, sp[i][0] + dy / L * len, sp[i][1] - dx / L * len]; };
      const setL = (el, v, on) => el.attr("x1", v[0]).attr("y1", v[1]).attr("x2", v[2]).attr("y2", v[3]).attr("opacity", on ? 1 : 0);
      const o = { route: true, prog: reduce ? 1 : 0, upd(t) {
        const sp = gc.map(q => [t.applyX(q[0]), t.applyY(q[1])]), n = Math.max(2, Math.round(o.prog * (sp.length - 1)) + 1);
        path.attr("d", line(sp.slice(0, n)));
        setL(ends[0], perp(sp, 0, 7), o.prog > 0); setL(ends[1], perp(sp, sp.length - 1, 7), o.prog >= 1);
        ticks.forEach(tk => setL(tk.el, perp(sp, Math.round(tk.f * (sp.length - 1)), tk.big ? 5 : 3), o.prog >= tk.f));
        const mp = sp[Math.round((it.at ?? .5) * (sp.length - 1))];
        lab.attr("x", mp[0] + (it.ldx || 0)).attr("y", mp[1] + (it.ldy || 0)).attr("opacity", o.prog > .02 ? 1 : 0)
          .text(m ? label.replace(m[0], Math.round(num * d3.easeCubicOut(o.prog)).toLocaleString("en-US")) : label);
      } };
      items.push(o);
    } else if (it.t === "rings") {
      const c = ll, cxy = c && proj(c); if (!cxy) continue;
      const rings = (it.km || []).map(km => ({ km, poly: d3.geoCircle().center(c).radius(km / 6371 * 180 / Math.PI).precision(1.5)().coordinates[0].map(proj).filter(Boolean), top: proj([c[0], c[1] + km / 111.2]) }));
      const els = rings.map(r => ({ path: gR.append("path").attr("class", "ring"), lab: gR.append("text").attr("class", "l-ring").attr("text-anchor", "middle").text(r.km.toLocaleString("en-US") + " km") }));
      const o = { route: true, prog: reduce ? 1 : 0, upd(t) {
        rings.forEach((r, i) => {
          const s = d3.easeCubicOut(Math.max(0, Math.min(1, o.prog * 1.5 - i * .25)));
          els[i].path.attr("d", s > 0 && r.poly.length > 2 ? line(r.poly.map(q => [t.applyX(cxy[0] + (q[0] - cxy[0]) * s), t.applyY(cxy[1] + (q[1] - cxy[1]) * s)])) + "Z" : null);
          if (r.top) els[i].lab.attr("x", t.applyX(r.top[0])).attr("y", t.applyY(r.top[1]) - 4).attr("opacity", s >= 1 ? 1 : 0);
        });
      } };
      items.push(o);
    } else if (it.t === "note") {
      const xy = proj(ll); if (!xy) continue;
      const g = gC.append("g").attr("class", "note fade"), right = (it.dx ?? 40) >= 0;
      const lead = g.append("path").attr("class", "lead"), dot = g.append("circle").attr("class", "dot").attr("r", 2.4);
      const tx = g.append("g").attr("class", "ntx").attr("text-anchor", right ? "start" : "end");
      tx.append("text").attr("class", "nt").attr("y", 0).text(it.title);
      if (it.text) tx.append("text").attr("class", "nx").attr("y", 15).text(it.text);
      const nupd = t => {
        const fl = g.node().dataset.flip === "1", r2 = fl ? !right : right, ady = +(g.node().dataset.ady || 0);
        const ds = +(g.node().dataset.dxs || 1), x = t.applyX(xy[0]), y = t.applyY(xy[1]), { w, h } = mapSize(), ex = x + (it.dx ?? 40) * ds * (fl ? -1 : 1), ey = y + (it.dy ?? -30) * (ds < 1 ? .6 : 1) + ady;
        g.attr("display", x < -4 || x > w + 4 || y < -4 || y > h + 4 ? "none" : null);
        dot.attr("cx", x).attr("cy", y);
        let tx0 = ex + (r2 ? 12 : -12);
        tx.attr("text-anchor", r2 ? "start" : "end");
        if (g.node().dataset.clamp === "1") { const bw = tx.node().getBBox().width, bb = tx.node().getBBox(), cm = $("mapctl").getBoundingClientRect(), mm = $("map").getBoundingClientRect();
          const lim = cm.width && ey + 4 + bb.y + bb.height > cm.top - mm.top && ey + 4 + bb.y < cm.bottom - mm.top ? cm.left - mm.left - 4 : w - 4;   // Knopfspalte aussparen
          const lo = wide() ? Math.max(4, ...[$("scene"), document.querySelector("#viewui .side")].filter(e => e && e.getClientRects().length).map(e => e.getBoundingClientRect().right - mm.left + 6)) : 4;
          const l0 = Math.max(lo, Math.min(lim - bw, r2 ? tx0 : tx0 - bw)); tx0 = r2 ? l0 : l0 + bw; }
        lead.attr("d", `M${x},${y}L${ex},${ey}H${tx0 + (r2 ? -4 : 4)}`);
        tx.attr("transform", `translate(${tx0},${ey + 4})`);
      };
      g.node().__upd = nupd; items.push({ upd: nupd });
    } else if (it.t === "country" || it.t === "sea") {
      const xy = proj(ll); if (!xy) continue;
      const el = gL.append("text").attr("class", (it.t === "country" ? "l-country" : "l-sea") + " fade").attr("text-anchor", "middle").text(it.label);
      items.push({ upd: t => el.attr("x", t.applyX(xy[0])).attr("y", t.applyY(xy[1])) });
    } else if (it.t === "mark") {
      const xy = proj(ll); if (!xy) continue;
      const g = gM.append("g").attr("class", "fade");
      const k = it.kind;
      if (k === "event") { g.append("circle").attr("r", 6).attr("class", "m-pulse"); g.append("circle").attr("r", 6.5).attr("class", "m-event"); }
      else if (k === "past") g.append("circle").attr("r", 6).attr("class", "m-past");
      else if (k === "research") g.append("circle").attr("r", 5.5).attr("class", "m-research");
      else if (k === "context") g.append("circle").attr("r", 4.5).attr("class", "m-context");
      else if (k === "closed") { g.append("circle").attr("r", 10).attr("class", "m-closed-ring"); g.append("path").attr("d", "M-5,-5L5,5M5,-5L-5,5").attr("class", "m-closed"); }
      else if (k === "date") g.append("rect").attr("x", -5.5).attr("y", -5.5).attr("width", 11).attr("height", 11).attr("transform", "rotate(45)").attr("class", "m-date");
      else if (k === "strait") g.append("circle").attr("r", 4).attr("class", "m-strait");
      else g.append("circle").attr("r", 3).attr("class", "m-small");
      let lab = null;
      if (it.label) {
        const big = !["small", "strait"].includes(k);
        const off = k === "closed" ? 15 : big ? 11 : 7;
        const pos = { r: [off, 4.5, "start"], l: [-off, 4.5, "end"], t: [0, -off - 2, "middle"], b: [0, off + 11, "middle"] }[it.pos || "r"];
        lab = g.append("text").attr("class", k === "strait" ? "l-strait" : big ? "l-city" : "l-small").attr("x", pos[0]).attr("y", pos[1]).attr("text-anchor", pos[2]).text(it.label);
        lab.node().__pos = [it.pos || "r", off, ["event", "closed", "date", "research"].includes(k) ? .5 : 4];
      }
      let auto = null;
      if (it.auto && lab) { const q = proj([ll[0] + 1, ll[1]]); auto = q ? Math.hypot(q[0] - xy[0], q[1] - xy[1]) : 0; }
      items.push({ upd: t => { g.attr("transform", `translate(${t.applyX(xy[0])},${t.applyY(xy[1])})`); if (auto != null) lab.attr("display", auto * t.k > it.auto ? null : "none"); } });
    } else if (it.t === "route") {
      const raw = routes[it.r]; if (!raw) continue;
      const pts2 = it.kind === "measure" ? greatCircle(raw[0], raw[raw.length - 1]).map(proj).filter(Boolean)
        : it.straight ? densify(raw.map(proj).filter(Boolean), 3) : sample(raw);
      if (pts2.length < 2) continue;
      const path = gR.append("path").attr("class", "r-" + it.kind + (it.flow && !reduce ? " flow" : ""));
      const head = it.kind === "measure" ? null : gR.append("path").attr("class", "head-" + it.kind).attr("d", "M0,0L-11,-5.5L-8,0L-11,5.5Z");
      const lab = it.label ? gR.append("text").attr("class", it.kind === "measure" ? "l-measure" : "l-route " + it.kind).attr("text-anchor", it.anchor || "start").text(it.label) : null;
      const o = { route: true, prog: reduce ? 1 : 0, upd(t) {
        const n = Math.max(2, Math.round(o.prog * (pts2.length - 1)) + 1), sp = pts2.slice(0, n).map(q => [t.applyX(q[0]), t.applyY(q[1])]);
        path.attr("d", line(sp));
        if (head) { const a = sp[sp.length - 1], b = sp[Math.max(0, sp.length - 3)]; head.attr("transform", `translate(${a})rotate(${Math.atan2(a[1] - b[1], a[0] - b[0]) * 180 / Math.PI})`).attr("opacity", o.prog > .05 ? 1 : 0); }
        if (lab) { const m = pts2[Math.round((it.at ?? .5) * (pts2.length - 1))]; lab.attr("x", t.applyX(m[0]) + (it.ldx || 0)).attr("y", t.applyY(m[1]) + (it.ldy || 0)).attr("opacity", o.prog > .9 ? 1 : 0); }
      } };
      if (it.kind === "measure") [pts2[0], pts2[pts2.length - 1]].forEach(e => { const c = gR.append("circle").attr("r", 2.5).attr("fill", "var(--ink)"); items.push({ upd: t => c.attr("cx", t.applyX(e[0])).attr("cy", t.applyY(e[1])) }); });
      items.push(o);
    } else if (it.t === "anim" && it.kind === "ships") {
      const raw = routes[it.r]; if (!raw) continue;
      const base = densify(raw.map(proj).filter(Boolean), 2); if (base.length < 2) continue;
      const cum = [0]; for (let i = 1; i < base.length; i++) cum.push(cum[i - 1] + Math.hypot(base[i][0] - base[i - 1][0], base[i][1] - base[i - 1][1]));
      const L = cum[cum.length - 1];
      const at = f => { const d = Math.max(0, Math.min(1, f)) * L; let lo = 0, hi = cum.length - 1;
        while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] < d) lo = m; else hi = m; }
        const u = (d - cum[lo]) / ((cum[hi] - cum[lo]) || 1); return [base[lo][0] + (base[hi][0] - base[lo][0]) * u, base[lo][1] + (base[hi][1] - base[lo][1]) * u]; };
      const icon = it.icon || "tanker", n = it.n || 3, g = gM.append("g").attr("class", "fade");
      const ships = d3.range(n).map(i => { const s = g.append("g").attr("class", "ship " + icon);
        const wake = s.append("path").attr("class", "wake"), body = s.append("g");
        body.append("path").attr("class", "hull").attr("d", HULL[icon]); body.append("path").attr("class", "deck").attr("d", DECK[icon]);
        return { wake, body, off: i / n }; });
      const o = { anim: true, now: 0, upd(t) {
        const ph = reduce ? .15 : (o.now / 1000) / (it.dur || 60), step = 3 / (t.k * L);
        ships.forEach(s => {
          const f = (ph + s.off) % 1, p = at(f), q = at(f - step), sp = [t.applyX(p[0]), t.applyY(p[1])], sq = [t.applyX(q[0]), t.applyY(q[1])];
          s.body.attr("transform", `translate(${sp})rotate(${Math.atan2(sp[1] - sq[1], sp[0] - sq[0]) * 180 / Math.PI})scale(1.35)`);
          s.wake.attr("d", line(d3.range(0, 10).map(j => at(f - j * step * 3)).map(z => [t.applyX(z[0]), t.applyY(z[1])])));
          const vis = Math.min(1, Math.min(f, 1 - f) * 25); s.body.attr("opacity", vis); s.wake.attr("opacity", vis);
        });
      } };
      items.push(o);
    } else if (it.t === "region") {
      const r = D.regionen && D.regionen.regions[it.id]; if (!r) continue;
      const xy = proj(r.label); if (!xy) continue;
      const el = gL.append("text").attr("class", "l-region fade").attr("text-anchor", "middle").text(it.label || r.name)
        .on("click", ev => { ev.stopPropagation(); regionPop(it.id, ev.clientX, ev.clientY); });
      items.push({ upd: t => el.attr("x", t.applyX(xy[0])).attr("y", t.applyY(xy[1])) });
    } else if (it.t === "callout" || it.t === "card") {
      const xy = proj(ll); if (!xy) continue;
      const cls = "callout fade" + (it.t === "card" ? " card" : "") + (it.isNew ? " new" : "") + (it.kind === "date" ? " date" : "");
      const g = gC.append("g").attr("class", cls);
      const ln = g.append("line"), box = g.append("g"), rect = box.append("rect").attr("rx", 3);
      const who = box.append("text").attr("class", "who").attr("x", 9).attr("y", 17).text(it.who);
      const what = box.append("text").attr("class", "what").attr("x", 9).attr("y", 34).text(it.what);
      const bw = Math.max(who.node().getComputedTextLength(), what.node().getComputedTextLength()) + 18, bh = 43;
      rect.attr("width", bw).attr("height", bh);
      if (it.href) { g.attr("tabindex", 0).attr("role", "link").attr("aria-label", `${it.who}, ${it.what}`)
        .on("click", ev => { ev.stopPropagation(); location.hash = it.href; }).on("keydown", ev => { if (ev.key === "Enter") location.hash = it.href; }); }
      const cupd = t => {
        const x = t.applyX(xy[0]), y = t.applyY(xy[1]), { w, h } = mapSize(), fl = g.node().dataset.flip === "1", ady = +(g.node().dataset.ady || 0);
        g.attr("display", x < -4 || x > w + 4 || y < -4 || y > h + 4 ? "none" : null);
        let bx = fl ? x - it.dx - bw : x + it.dx, by = y + it.dy + ady; by = Math.max(6, Math.min(h - bh - 6, by));
        let rx = w - 6; const cm = $("mapctl").getBoundingClientRect(), mm = $("map").getBoundingClientRect();   // Knopfspalte aussparen
        if (cm.width && by < cm.bottom - mm.top && by + bh > cm.top - mm.top) rx = Math.min(rx, cm.left - mm.left - 6);
        bx = Math.max(6, Math.min(rx - bw, bx));
        box.attr("transform", `translate(${bx},${by})`);
        const tx = Math.max(bx, Math.min(bx + bw, x)), ty = y > by + bh ? by + bh : y < by ? by : y;
        ln.attr("x1", x).attr("y1", y).attr("x2", tx).attr("y2", ty).attr("display", Math.hypot(tx - x, ty - y) < 8 ? "none" : null);
      };
      g.node().__upd = cupd; g.node().__bh = bh; items.push({ upd: cupd });
    }
  }
  flush(); scheduleDeclutter();
  if (!reduce && items.some(i => i.anim)) animTimer = d3.timer(el => { for (const i of items) if (i.anim) { i.now = el; i.upd(T); } });
}
// ---- Beschriftungen vollständig lesbar: nichts am Kartenrand abschneiden, nichts unter Knöpfen, keine Überlappungen.
// Reihenfolge nach Rang (Infokarten und Notizen, Ereignisorte, Routen, übrige Orte, Regionen, Länder und Meere);
// jede Beschriftung probiert andere Seiten bzw. rückt nach innen, Nachrangiges wird sonst ausgeblendet.
let dcT = 0;
function scheduleDeclutter(ms = 160) { clearTimeout(dcT); dcT = setTimeout(declutter, ms); }
function declutter() {
  const svgEl = $("map"); if (!svgEl || !svgEl.getClientRects().length) return;
  const M = svgEl.getBoundingClientRect(), W = M.width, H = M.height, P = 3; if (!W || !H) return;
  const R = el => { const b = el.getBoundingClientRect(); return { x0: b.left - M.left, y0: b.top - M.top, x1: b.right - M.left, y1: b.bottom - M.top }; };
  const hit = (a, b) => a.x0 < b.x1 + 2 && b.x0 < a.x1 + 2 && a.y0 < b.y1 + 1 && b.y0 < a.y1 + 1;
  const out = r => Math.max(0, P - r.x0) + Math.max(0, r.x1 - (W - P)) + Math.max(0, P - r.y0) + Math.max(0, r.y1 - (H - P));
  const shown = el => el.isConnected && !el.closest('[display="none"]') && getComputedStyle(el).visibility !== "hidden" && el.getAttribute("opacity") !== "0";   // Einblend-Animation zählt als sichtbar
  const ovEl = $("ov"); ovEl.querySelectorAll(".dc-off").forEach(e => e.classList.remove("dc-off"));
  const soft = [...document.querySelectorAll("#locator, #mapview .scale")]; soft.forEach(el => el.classList.remove("dc-soft"));
  const placed = [], live = el => el.getClientRects().length && getComputedStyle(el).display !== "none" && getComputedStyle(el).visibility !== "hidden";
  document.querySelectorAll("#mapctl, #mapview .legend, #phmini, #scene, #viewui .side, #viewui .epbar, #drawerHost .drawer").forEach(el => {
    if (live(el)) { const r = R(el); if (r.x1 > 0 && r.y1 > 0 && r.x0 < W && r.y0 < H) placed.push(r); } });
  const softR = soft.filter(live).map(el => ({ el, r: R(el) }));
  ovEl.querySelectorAll(".m-event, .m-research, .m-date, .m-closed-ring, .m-past").forEach(c => { if (shown(c)) placed.push(R(c)); });
  const bad = r => out(r) * 4 + placed.reduce((a, p) => a + (hit(p, r) ? 1 : 0), 0) * 3;
  const fits = r => out(r) === 0 && !placed.some(p => hit(p, r));
  const jobs = [];
  ovEl.querySelectorAll(".callout").forEach(g => { if (!g.__upd) return; const box = g.querySelector(":scope > g"), bh = g.__bh || 43, opt = g.classList.contains("date") && S.view === "folge";
    jobs.push({ rank: opt ? 1.5 : 1, el: box, hide: g, keep: !opt, vars: [0, 1, 2, -1, -2, 3, -3].flatMap(k => [0, 1].map(fl => () => { g.dataset.flip = fl ? "1" : "0"; g.dataset.ady = k * (bh + 6); g.__upd(T); })) }); });
  ovEl.querySelectorAll(".note").forEach(g => { if (!g.__upd) return; const tx = g.querySelector(".ntx");
    const nx = g.querySelector(".nx"), vars = [];
    for (const cl of [0, 1]) for (const sm of [0, 1]) for (const ds of [1, .4]) for (const ady of [0, 34, -34, 68, -68, 102, -102, 136, -136]) for (const fl of [0, 1])
      vars.push(() => { g.classList.toggle("nsm", !!sm); if (nx) nx.setAttribute("y", sm ? 13 : 15); g.dataset.clamp = cl; g.dataset.dxs = ds; g.dataset.flip = fl ? "1" : "0"; g.dataset.ady = ady; g.__upd(T); });
    jobs.push({ rank: 1, el: tx, keep: true, vars }); });
  ovEl.querySelectorAll("text.l-city, text.l-small, text.l-strait").forEach(t => { const ps = t.__pos; if (!ps) return; const [p0, off, rank] = ps;
    const P4 = { r: [off, 4.5, "start"], l: [-off, 4.5, "end"], t: [0, -off - 2, "middle"], b: [0, off + 11, "middle"] };
    const order = [p0, ...["r", "l", "t", "b"].filter(k => k !== p0)];
    jobs.push({ rank, el: t, vars: [0, 1].flatMap(sm => order.map(k => () => { t.classList.toggle("lsm", !!sm); t.setAttribute("x", P4[k][0]); t.setAttribute("y", P4[k][1]); t.setAttribute("text-anchor", P4[k][2]); })) }); });
  ovEl.querySelectorAll("text.l-route, text.l-measure").forEach(t => jobs.push({ rank: 3, el: t, shift: true, keep: true, nudge: true }));
  ovEl.querySelectorAll("text.l-ring").forEach(t => jobs.push({ rank: 3.5, el: t, shift: true, nudge: true }));
  ovEl.querySelectorAll("text.l-region").forEach(t => jobs.push({ rank: 5, el: t, shift: true }));
  ovEl.querySelectorAll("text.l-country, text.l-sea").forEach(t => jobs.push({ rank: 6, el: t, shift: true }));
  jobs.sort((a, b) => a.rank - b.rank);
  for (const j of jobs) {
    if (!shown(j.el)) continue;
    let r = R(j.el);
    if (r.x1 < -2 || r.y1 < -2 || r.x0 > W + 2 || r.y0 > H + 2) continue;       // ganz außerhalb: ohnehin unsichtbar
    if (j.vars) {
      let best = null;
      for (let v = 0; v < j.vars.length; v++) { j.vars[v](); const q = R(j.el), b = bad(q); if (!best || b < best.b) best = { v, b, q }; if (b === 0) break; }
      j.vars[best.v](); r = R(j.el);
    } else if (j.shift) {
      const sx = Math.max(0, P - r.x0) - Math.max(0, r.x1 - (W - P)), sy = Math.max(0, P - r.y0) - Math.max(0, r.y1 - (H - P));
      if (sx || sy) { j.el.setAttribute("x", +j.el.getAttribute("x") + sx); j.el.setAttribute("y", +j.el.getAttribute("y") + sy); r = R(j.el); }
      if (j.nudge && !fits(r)) { const y0 = +j.el.getAttribute("y"), x0 = +j.el.getAttribute("x"); let best = null;
        for (const [ax, ay] of [[0, 0], [0, -16], [0, 16], [0, -32], [0, 32], [-60, 0], [60, 0], [0, -48], [0, 48], [-100, 0], [100, 0], [-60, -24], [60, 24]]) { j.el.setAttribute("x", x0 + ax); j.el.setAttribute("y", y0 + ay); const q = R(j.el), b = bad(q); if (!best || b < best.b) best = { ax, ay, b }; if (!b) break; }
        j.el.setAttribute("x", x0 + best.ax); j.el.setAttribute("y", y0 + best.ay); r = R(j.el); }
    }
    if (!fits(r) && !j.keep) {
      if (j.el.matches("text.l-city, text.l-small, text.l-strait") && out(r) === 0 && j.rank <= 2) { placed.push(r); continue; }
      (j.hide || j.el).classList.add("dc-off"); continue;
    }
    placed.push(r);
  }
  // Mini-Globus und Maßstab nur zeigen, wenn sie keine Beschriftung verdecken
  softR.forEach(({ el, r }) => { if (placed.some(p => hit(p, r) && !(p.x0 === r.x0 && p.y0 === r.y0))) el.classList.add("dc-soft"); });
}
function reveal(now) {
  staged.forEach(s => {
    const show = () => { s.nodes.forEach(n => { n.style.visibility = ""; if (n.classList.contains("fade")) { n.classList.remove("fade"); void n.getBoundingClientRect(); n.classList.add("fade"); } }); scheduleDeclutter(60); };
    if (now) show(); else stageTimers.push(setTimeout(show, s.step * 700));
  });
}
function regionPop(id, cx, cy) {
  const r = D.regionen.regions[id]; if (!r) return;
  $("popHost").innerHTML = `<div class="pop panelbox" role="note"><span class="eyebrow">${esc(r.kind)}</span><b>${esc(r.name)}</b>${r.note ? `<span>${esc(r.note)}</span>` : ""}<small>Borders: ${esc(D.regionen.source)}</small></div>`;
  const pop = $("popHost").firstChild, m = $("main").getBoundingClientRect();
  pop.style.left = Math.max(8, Math.min(m.width - pop.offsetWidth - 8, cx - m.left + 10)) + "px";
  pop.style.top = Math.max(8, Math.min(m.height - pop.offsetHeight - 8, cy - m.top + 10)) + "px";
}
function regionAt(clientX, clientY) {
  if (!D.regionen) return null;
  const r = $("map").getBoundingClientRect(), q = T.invert([clientX - r.left, clientY - r.top]);
  hit.setTransform(1, 0, 0, 1, 0, 0);
  for (const id of curRegions) { const g = regionOf(id); if (g && hit.isPointInPath(g.path, q[0], q[1])) return id; }
  return null;
}
function render(t) {
  T = t; requestDraw();
  items.forEach(i => i.upd(t)); scheduleDeclutter();
  medLayer();
  const { w, h } = mapSize();
  if (P && w) {
    const a = P.p.invert(t.invert([w / 2 - 50, h / 2])), b = P.p.invert(t.invert([w / 2 + 50, h / 2]));
    if (a && b) {
      const kmPx = d3.geoDistance(a, b) * 6371 / 100, target = 110 * kmPx;
      const nice = [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 3000, 5000].reduce((x, y) => Math.abs(y - target) < Math.abs(x - target) ? y : x);
      $("scaleBar").style.width = Math.min(220, nice / kmPx) + "px"; $("scaleTxt").textContent = nice.toLocaleString("en-US") + " km";
    }
  }
}
function drawRoutes() {
  reveal(false);
  const rs = items.filter(i => i.route);
  if (reduce || !rs.length) { rs.forEach(r => r.prog = 1); items.forEach(i => i.upd(T)); return; }
  const t0 = performance.now(), timer = d3.timer(() => {
    let done = true;
    rs.forEach(r => { const p = Math.min(1, Math.max(0, (performance.now() - t0 - (r.delay || 0) * 1000) / 1100)); r.prog = d3.easeCubicInOut(p); if (p < 1) done = false; });
    items.forEach(i => i.upd(T)); if (done) { timer.stop(); scheduleDeclutter(30); }
  });
}
function countryAt(clientX, clientY) {
  const r = $("map").getBoundingClientRect(), q = T.invert([clientX - r.left, clientY - r.top]);
  hit.setTransform(1, 0, 0, 1, 0, 0);
  for (const l of P.lands) if (D.laender.countries[l.n] && hit.isPointInPath(l.p, q[0], q[1])) return l.n;
  return null;
}

// =====================================================================  Legende, Ebenen
function legend(keys, extra) {
  const L = { event: ["lg-event", "Event, reported"], past: ["lg-past", "Place from earlier episodes"], research: ["lg-research", "looked up"],
    route: ["lg-route", "Movement according to reports"], date: ["lg-date", "Date from “What to watch”"], strait: ["lg-strait", "Strait or canal"],
    NATO: ["lg-nato", "NATO member"], EU: ["lg-eu", "EU member"], BRICS: ["lg-brics", "BRICS member"],
    ship: ["lg-ship", "Ships, schematic"], region: ["lg-region", "Region, tap for details"],
    rings: ["lg-ring", "Distance, as the crow flies"], ruler: ["lg-ruler", "As the crow flies, great circle"],
    medien: ["lg-medien", "Media by region, number: reporting out of all"] };
  const ks = [...new Set(keys)].filter(k => L[k]);
  $("legend").innerHTML = ks.map(k => k === "ship" ? `<span><svg class="lz lg-ship" viewBox="-10 -4 20 8" aria-hidden="true"><path d="${HULL.tanker}" fill="currentColor"/></svg>${L[k][1]}</span>` : `<span><i class="${k === "medien" ? "lg" : "lz"} ${L[k][0]}"></i>${L[k][1]}</span>`).join("");
  if (extra) $("legend").insertAdjacentHTML("afterbegin", extra);
  $("legend").hidden = !ks.length && !extra;
}
function layerItems() {
  const out = [], keys = [];
  if (S.layers.meerengen) { D.ebenen.meerengen.items.forEach(m => out.push({ t: "mark", p: m.p, kind: "strait", label: m.name, pos: "r", auto: 9 })); keys.push("strait"); }
  const bb = S.view === "folge" && D.episodes[S.epId] ? D.episodes[S.epId].scenes[S.scene].bbox : null;
  const inView = p => !bb || (p[0] >= bb[0] && p[0] <= bb[2] && p[1] >= bb[1] && p[1] <= bb[3]);
  if (S.layers.termine && D.tracker.dates.some(d => inView(d.p))) { D.tracker.dates.filter(d => inView(d.p)).forEach(d => out.push({ t: "mark", p: d.p, kind: "date" }, { t: "callout", p: d.p, kind: "date", who: `${d.label} · ${d.place}`, what: d.when, dx: 14, dy: -8 })); keys.push("date"); }
  if (S.layers.bund) keys.push(S.layers.bund);
  if (medOn()) keys.push("medien");
  bund = S.layers.bund || null;
  return { out, keys };
}
function toggleLayers(anchorBtn) {
  const host = $("popHost");
  if (host.firstChild && host.firstChild.id === "layersPop") { closePop(); return; }
  const g = D.ebenen;
  host.innerHTML = `<section class="layers panelbox" id="layersPop" aria-label="Map layers">
    <h3>Layers <button class="btn icon" type="button" data-close aria-label="Close">✕</button></h3>
    ${S.view === "start" ? `<label><input type="checkbox" data-l="folgen" ${S.layers.folgen ? "checked" : ""}> Places from the episodes</label>
    <label><input type="checkbox" data-l="globus" ${S.layers.globus === true ? "checked" : ""}> Show the globe at the start <a href="#erde" style="margin-left:auto;font-size:13px">jetzt</a></label>` : ""}
    ${S.view === "folge" ? `<label><input type="checkbox" data-l="intro" ${S.layers.intro !== false ? "checked" : ""}> Intro when opening an episode</label>` : ""}
    <label><input type="checkbox" data-l="relief" ${S.layers.relief !== false ? "checked" : ""}> Terrain (relief)</label>
    ${S.view === "folge" || S.view === "start" ? `<label><input type="checkbox" data-l="${S.view === "start" ? "medienStart" : "medien"}" ${medOn() ? "checked" : ""}> Media view: who reports <small>${S.view === "start" ? "latest episode" : "this episode"}</small></label>` : ""}
    <label><input type="checkbox" data-l="termine" ${S.layers.termine ? "checked" : ""}> Dates from “What to watch”</label>
    <label><input type="checkbox" data-l="meerengen" ${S.layers.meerengen ? "checked" : ""}> ${esc(g.meerengen.label)}</label>
    <label><input type="checkbox" data-l="bundon" ${S.layers.bund ? "checked" : ""}> Alliances <small>${esc(g.buendnisse.source)}</small></label>
    <div class="sub" role="group" aria-label="Choose an alliance">${Object.keys(g.buendnisse.groups).map(n => `<button type="button" class="chip" data-b="${n}" aria-pressed="${S.layers.bund === n}">${n}</button>`).join("")}</div>
    ${g.geplant.map(x => `<div class="planned"><span>${esc(x.label)}</span><small>${esc(x.note)}</small></div>`).join("")}
  </section>`;
  const pop = $("layersPop"), r = anchorBtn.getBoundingClientRect(), m = $("main").getBoundingClientRect();
  pop.style.left = Math.max(8, r.right - m.left - 300) + "px"; pop.style.top = (r.bottom - m.top + 8) + "px";
  pop.addEventListener("change", e => {
    const l = e.target.dataset.l; if (!l) return;
    if (l === "bundon") S.layers.bund = e.target.checked ? (S.layers.bund || "NATO") : "";
    else S.layers[l] = e.target.checked;
    if (l === "relief") scheduleRelief(0);
    if (l === "medien" || l === "medienStart") { medienMode(); return; }
    afterLayers();
  });
  pop.addEventListener("click", e => {
    if (e.target.closest("[data-close]")) { closePop(); return; }
    const b = e.target.closest("[data-b]"); if (!b) return;
    S.layers.bund = S.layers.bund === b.dataset.b ? "" : b.dataset.b; afterLayers();
  });
  $("layersBtn").setAttribute("aria-expanded", "true");
}
function afterLayers() {
  store.set("layers", S.layers);
  const pop = $("layersPop");
  if (pop) { pop.querySelectorAll("[data-b]").forEach(b => b.setAttribute("aria-pressed", S.layers.bund === b.dataset.b)); const c = pop.querySelector('[data-l="bundon"]'); if (c) c.checked = !!S.layers.bund; }
  if (S.view === "start") drawStartOverlay(); else if (S.view === "folge") buildScene(false);
  requestDraw();
}
function closePop() { $("popHost").innerHTML = ""; $("layersBtn").setAttribute("aria-expanded", "false"); }

// ---- Ebene „Medien“: Logos der Medien nach Region auf der großen Karte (Daten wie im Medienblick)
const medOn = () => S.view === "start" ? S.layers.medienStart === true : S.view === "folge" && !!S.layers.medien;
function medienMode() {
  store.set("layers", S.layers);
  if (S.view === "folge") buildScene(false);   // nur Legende und Ebenen neu, die Karte bleibt bei der Szene
  else if (S.view === "start") { drawStartOverlay(); requestDraw(); }
  medLayer();
}
function medLayer() {
  const el = $("medlayer"), on = medOn() && P && T && D.medien;
  $("mapview").classList.toggle("medmode", !!on && S.view === "folge");
  el.toggleAttribute("hidden", !on); if (!on) return;   // SVG kennt die Eigenschaft hidden nicht, nur das Attribut
  const eid = S.view === "folge" ? S.epId : D.serie.episodes[0]?.id, mb = MB[eid];
  if (mb === undefined) { loadMedien(eid).then(() => medLayer()); return; }
  if (!mb) { el.innerHTML = ""; return; }
  const DM = D.medien, cnt = {}; mb.artikel.forEach(a => cnt[a.m] = (cnt[a.m] || 0) + 1);
  const list = DM.medien.filter(m => m.p && (m.eigentum !== "analyse" || cnt[m.id]));
  const r = wide() ? 12 : S.view === "folge" ? 7.5 : 9, { w, h } = mapSize();
  const nodes = list.map(m => { const q = proj(m.p); if (!q) return null; const [ax, ay] = T.apply(q); return { m, ax, ay }; }).filter(Boolean);
  const regs = DM.regionen.map(reg => { const ns = nodes.filter(n => n.m.region === reg); if (!ns.length) return null;
    const circ = ns.map(() => ({ r: r + 1.5 })); d3.packSiblings(circ); const enc = d3.packEnclose(circ);
    ns.forEach((n, i) => { n.dx = circ[i].x - enc.x; n.dy = circ[i].y - enc.y; });
    const hx = d3.mean(ns, n => n.ax), hy = d3.mean(ns, n => n.ay);
    return { reg, ns, R: enc.r + 4, hx, hy, x: hx, y: hy, on: ns.filter(n => cnt[n.m.id]).length, all: ns.length, w: (reg.length + 4) * (wide() ? 6.6 : 5.6) + 8 }; }).filter(Boolean);
  const sim = d3.forceSimulation(regs).force("x", d3.forceX(g => g.hx).strength(.22)).force("y", d3.forceY(g => g.hy).strength(.22))
    .force("c", d3.forceCollide(g => g.R + (wide() ? 13 : 10)).iterations(4)).stop();
  const pd = pads(), lab = wide() ? 22 : 18;
  const x0 = wide() ? pd.l : 6, x1 = w - (wide() ? (S.drawer ? pd.r + 10 : 60) : 6), y0 = (S.view === "folge" && wide() ? 72 : 6) + lab, y1 = h - (wide() ? 30 : 16);
  // Beschriftungen und Punkte der Karte (Folgen, Termine, Szene) als Hindernisse: Gruppen weichen ihnen aus
  const mv = $("mapview").getBoundingClientRect();
  const obs = [...document.querySelectorAll("#ov g.callout rect, #ov .m-event, #ov .m-past, #ov .m-date")].map(e => { const b = e.getBoundingClientRect();
    return [b.left - mv.left - 3, b.top - mv.top - 3, b.right - mv.left + 3, b.bottom - mv.top + 3]; }).filter(o => o[2] > o[0] && o[2] - o[0] < 500 && o[3] - o[1] < 300);
  const avoid = g => { const rr = g.R + lab / 2; let cy = g.y - lab / 2;
    for (const o of obs) { const qx = Math.max(o[0], Math.min(o[2], g.x)), qy = Math.max(o[1], Math.min(o[3], cy)), dx = g.x - qx, dy = cy - qy, d = Math.hypot(dx, dy);
      if (d >= rr) continue;
      if (d > .01) { g.x += dx / d * (rr - d) * .5; cy += dy / d * (rr - d) * .5; }
      else { const m = [g.x - o[0] + rr, o[2] - g.x + rr, cy - o[1] + rr, o[3] - cy + rr], k = m.indexOf(Math.min(...m)) ; if (k === 0) g.x -= m[0] * .5; else if (k === 1) g.x += m[1] * .5; else if (k === 2) cy -= m[2] * .5; else cy += m[3] * .5; } }
    g.y = cy + lab / 2; };
  for (let i = 0; i < 200; i++) { sim.tick(); regs.forEach(g => { if (i > 20) avoid(g); g.x = Math.max(x0 + g.R, Math.min(x1 - g.R, g.x)); g.y = Math.max(y0 + g.R, Math.min(y1 - g.R, g.y)); }); }
  regs.forEach(g => { g.ns.forEach(n => { n.x = g.x + n.dx; n.y = g.y + n.dy; }); g.lx = g.x; g.ly = g.y - g.R - 5; });
  const leads = regs.flatMap(g => [...new Map(g.ns.map(n => [n.m.sitz, n])).values()].map(n => { const dx = n.ax - g.x, dy = n.ay - g.y, d = Math.hypot(dx, dy);
    return d > g.R + 2 ? `<line class="mlead" x1="${(g.x + dx / d * g.R).toFixed(1)}" y1="${(g.y + dy / d * g.R).toFixed(1)}" x2="${n.ax.toFixed(1)}" y2="${n.ay.toFixed(1)}"/>` : ""; }));
  const anchors = [...new Map(nodes.map(n => [n.m.sitz, n])).values()], ri = r - 1.6, f = v => v.toFixed(1);
  el.setAttribute("viewBox", `0 0 ${w} ${h}`);
  el.innerHTML = `<defs><clipPath id="mcl2"><circle r="${ri}"/></clipPath></defs>
    <g>${leads.join("")}${anchors.map(n => `<circle class="manch" cx="${f(n.ax)}" cy="${f(n.ay)}" r="2.2"/>`).join("")}</g>
    <g>${regs.map(g => `<circle class="mreg${g.on ? "" : " none"}" cx="${f(g.x)}" cy="${f(g.y)}" r="${f(g.R)}"/>`).join("")}</g>
    <g>${nodes.map(n => `<g class="mnode${cnt[n.m.id] ? " on" : " off"}" data-mid="${n.m.id}" transform="translate(${f(n.x)},${f(n.y)})" tabindex="0" role="button" aria-label="${esc(n.m.name)}, ${esc(n.m.sitz)}, ${cnt[n.m.id] ? cnt[n.m.id] + " Reports" : "no report"}">
      <circle class="bg" r="${r}"/><image href="../../weltlage-atlas/bilder/logos/${n.m.id}.png" x="${-ri}" y="${-ri}" width="${ri * 2}" height="${ri * 2}" clip-path="url(#mcl2)" preserveAspectRatio="xMidYMid slice"/><circle class="ring" r="${r}"/><title>${esc(n.m.name)} · ${esc(n.m.sitz)} · ${cnt[n.m.id] ? cnt[n.m.id] + " Reports" : "no report"}</title></g>`).join("")}</g>
    <g>${regs.map(g => `<g class="mrl${g.on ? "" : " none"}" data-reg="${esc(g.reg)}" transform="translate(${f(g.lx)},${f(g.ly)})" tabindex="0" role="button" aria-label="${esc(g.reg)}: ${g.on} of ${g.all} media report">
      <rect x="${f(-g.w / 2)}" y="-8" width="${f(g.w)}" height="16" rx="8"/><text y="3.8">${esc(g.reg)} <tspan>${g.on}/${g.all}</tspan></text></g>`).join("")}</g>`;
}
// Tippen auf Logo oder Region: Popup mit den Berichten bzw. den Medien der Region
$("medlayer").addEventListener("click", e => {
  const n = e.target.closest("[data-mid]"), g = e.target.closest("[data-reg]"); if (!n && !g) return;
  e.stopPropagation();
  const eid = S.view === "folge" ? S.epId : D.serie.episodes[0]?.id;
  loadMedien(eid).then(() => { if (n) mediumPop(n.dataset.mid, eid, n.getBoundingClientRect()); else mediaRegionPop(g.dataset.reg, eid, g.getBoundingClientRect()); });
});
$("medlayer").addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.closest("[data-mid],[data-reg]")) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent("click", { bubbles: true })); } });

// =====================================================================  Start
const START_BOX = () => wide() ? [-125, -40, 150, 70] : (() => { const m = D.serie.episodes[0].map, x = m.map(q => q[0]), y = m.map(q => q[1]); return [Math.min(...x) - 14, Math.min(...y) - 14, Math.max(...x) + 14, Math.max(...y) + 22]; })();
function startView(list) {
  stopHop();
  S.view = "start"; app.dataset.view = "start";
  closeDrawer(true);
  setProjection({ type: "equalEarth", center: [20, 0] });
  setFocus({}, false);
  const eps = D.serie.episodes, newest = eps[0], region = S.region || "All";
  const regions = ["All", "Europe", "Middle East & Africa", "East Asia", "Americas"];
  const shown = eps.filter(e => region === "All" ? !wide() || e !== newest || eps.length === 1 : e.regions.includes(region));   // Laptop: die neue Folge steht schon oben
  const openScen = Object.values(D.tracker.episodes).reduce((n, e) => n + e.scenarios.filter(s => s.status === "offen").length, 0);
  $("viewui").innerHTML = `<aside class="side" aria-label="Episodes">
    <section class="newcard">
      ${newest.cover && D.bilder.images[newest.cover] ? `<button type="button" class="cover" data-img="${newest.cover}" aria-label="Enlarge image"><img src="${D.bilder.images[newest.cover].file}" alt="${esc(D.bilder.images[newest.cover].caption)}"><span>Photo: ${esc(D.bilder.images[newest.cover].credit)}</span></button>` : ""}
      <div class="eyebrow ev">New episode · Week ${esc(newest.kw.split("KW")[1])} · ${fmtDate(newest.date)}</div>
      <h1>${esc(newest.title)}</h1>
      <p>${esc(newest.teaser)}</p>
      <div class="meta"><span class="num">${fmtTime(newest.duration)} min</span><span>${(D.episodes[newest.id]?.scenes.length) || ""} map scenes</span><span>${newest.corrections} Corrections in the fact check</span></div>
      <div style="display:flex;gap:10px;margin-top:4px">
        <a class="btn primary" href="#folge-${newest.id}">Maps and sources</a>
        <a class="btn" href="../weltlage.html#hoeren-${newest.id}"><svg width="11" height="11" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 1.5v11l9-5.5z" fill="currentColor"/></svg>Listen</a>
      </div>
    </section>
    <section id="folgen" style="display:grid;gap:10px;border-top:1px solid var(--rule);padding-top:16px">
      <h2 class="h" style="margin:0;font-size:24px">${wide() && region === "All" ? "More episodes" : "All episodes"}</h2>
      <div style="display:flex;flex-wrap:wrap;gap:6px" role="group" aria-label="Filter by region">${regions.map(r => `<button type="button" class="chip" data-region="${r}" aria-pressed="${r === region}">${r}</button>`).join("")}</div>
      <ul class="eplist">${shown.map(e => `<li><a href="#folge-${e.id}"><span class="d num">${shortDate(e.date)}</span>${e.cover && D.bilder.images[e.cover] ? `<img class="th" src="${D.bilder.images[e.cover].thumb}" alt="">` : "<span></span>"}<span><b>${esc(e.title)}</b><small>${esc(e.places)}</small></span><span class="d num">${fmtTime(e.duration)}</span></a></li>`).join("")}
        ${region === "All" ? D.serie.upcoming.map(u => `<li><div class="soon"><span class="d num">${shortDate(u.date)}</span><span>${esc(u.label)}, ${esc(u.note)}</span><span class="d">planned</span></div></li>`).join("") : ""}</ul>
    </section>
    <a class="teaser panelbox" href="#tracker" style="margin-top:auto"><span class="eyebrow">What came of it?</span><b style="font-size:16px">${openScen} scenarios open</b>
      <small style="color:var(--muted);font-size:13px">${D.tracker.dates.map(d => `${esc(d.label)} in ${esc(d.place)}, ${esc(d.when)}`).join(" · ")}</small></a>
  </aside>`;
  $("viewui").querySelectorAll("[data-region]").forEach(b => b.onclick = () => { S.region = b.dataset.region; startView(); });
  fitStart(); $("viewui").querySelectorAll(".side img").forEach(im => im.complete || im.addEventListener("load", fitStart, { once: true }));
  drawStartOverlay();
  svg.interrupt(); svg.call(zoom.transform, fit(START_BOX())); scheduleRelief(0);
  if (list) setTimeout(() => $("folgen")?.scrollIntoView({ block: "start" }), 50);
}
function drawStartOverlay() {
  const list = [], keys = [];
  if (S.layers.folgen) {
    D.serie.episodes.forEach((e, i) => {
      const isNew = i === 0;
      e.map.forEach(m => list.push({ t: "mark", p: [m[0], m[1]], kind: isNew ? "event" : "past" }));
      const a = e.map[0];
      if (wide() || isNew) list.push({ t: "card", p: [a[0], a[1]], who: e.title, what: `${shortDate(e.date)} · ${e.places.split(" · ").slice(0, 2).join(", ")}`, dx: 16, dy: isNew ? 18 : 14, href: "folge-" + e.id, isNew });
    });
    keys.push("event", "past");
  }
  const L = layerItems(); list.push(...L.out); keys.push(...L.keys);
  curRegions = []; curAdmin = [];
  overlay(list, {}, {}); items.forEach(i => i.upd(T)); legend(keys); drawRoutes();
}

// =====================================================================  Folge
async function loadEpisode(id) {
  if (!D.episodes[id]) D.episodes[id] = await fetch(`data/folgen/${id}.json`).then(r => { if (!r.ok) throw new Error(); return r.json(); });
  return D.episodes[id];
}
async function folgeView(id, sceneId) {
  let ep;
  try { ep = await loadEpisode(id); await holeRegionen(); } catch (e) { location.hash = "#start"; return; }
  const first = S.view !== "folge" || S.epId !== id;
  S.intro = first && !reduce && S.layers.intro !== false && !S.fromGlobe && !sceneId; S.fromGlobe = false;
  S.view = "folge"; app.dataset.view = "folge"; S.epId = id;
  const meta = D.serie.episodes.find(e => e.id === id);
  if (first) {
    closeDrawer(true);
    setProjection(ep.projection);
    const bb = ep.scenes.map(s => s.bbox), all = [d3.min(bb, b => b[0]), d3.min(bb, b => b[1]), d3.max(bb, b => b[2]), d3.max(bb, b => b[3])];
    const cx = (all[0] + all[2]) / 2, cy = (all[1] + all[3]) / 2, sx = Math.max(30, (all[2] - all[0]) * .8), sy = Math.max(20, (all[3] - all[1]) * .8);
    const lb = [[cx - sx, cy - sy], [cx + sx, cy + sy], [cx - sx, cy + sy], [cx + sx, cy - sy], [cx, cy + sy], [cx, cy - sy]].map(proj).filter(Boolean);
    locBox = [d3.min(lb, d => d[0]), d3.min(lb, d => d[1]), d3.max(lb, d => d[0]), d3.max(lb, d => d[1])]; locBase = null;
    $("viewui").innerHTML = `
      <div class="epbar">
        <a class="btn" href="#start" aria-label="Back to the atlas"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg><span class="lbl">Atlas</span></a>
        <div class="t"><span class="eyebrow">Weltlage · Week ${esc(ep.week.split("KW")[1])} · ${fmtDate(ep.date)}</span><b>${esc(ep.title)}</b></div>
        <div class="acts">
          ${Player.id === id ? `<a class="btn" id="globusBtn" href="../weltlage.html" aria-label="Go to the globe"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 2.700 4 5.700 4 9s-1 6.300-4 9c-3-2.700-4-5.700-4-9s1-6.300 4-9z"/></svg><span class="lbl">Globe</span></a>` : `<a class="btn" id="globusBtn" href="../weltlage.html" aria-label="Listen"><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 1.500v11l9-5.500z" fill="currentColor"/></svg><span class="lbl">Listen</span></a>`}
          <button class="btn" type="button" id="textBtn" aria-pressed="false" hidden><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 11h16M4 16h10"/></svg><span class="lbl">Text</span></button>
          <button class="btn" type="button" id="medBtn" aria-pressed="false" hidden><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h13v14H6a2 2 0 0 1-2-2z"/><path d="M17 9h3v8a2 2 0 0 1-2 2"/><path d="M7 9h7M7 13h7M7 16h4"/></svg><span class="lbl">Media</span></button>
          <button class="btn" type="button" id="factBtn" aria-pressed="false"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12l5 5L20 6"/></svg><span class="lbl">Fact check</span></button>
        </div>
      </div>
      <section class="scene panelbox" id="scene" aria-live="polite"></section>
      <button type="button" id="phmini" hidden></button>`;
    fitTitle();
    $("factBtn").onclick = () => S.drawer?.type === "fact" ? closeDrawer() : openFact("szene");
    $("textBtn").onclick = () => S.drawer?.type === "text" ? closeDrawer() : openText();
    $("medBtn").onclick = () => S.drawer?.type === "medien" ? closeDrawer() : openMedien();
    loadMedien(id).then(mb => { if ($("medBtn") && S.epId === id) $("medBtn").hidden = !mb || !D.medien; });
    loadText(id).then(tx => { if ($("textBtn") && S.epId === id) $("textBtn").hidden = !tx; });
    loadTakte(id).then(() => { if (S.epId === id && S.view === "folge") stageBuild(); });
    $("globusBtn").onclick = e => { const da = Player.id === id; e.currentTarget.href = `../weltlage.html#${da ? "folge" : "hoeren"}-${id}@${Math.floor(da ? Player.audio.currentTime : cueOf(ep, ep.scenes[S.scene].id))}`; };
  }
  let idx = Math.max(0, ep.scenes.findIndex(s => s.id === sceneId));
  if (!sceneId && first && Player.id === id && S.follow && !Player.audio.paused) idx = sceneIndexAt(ep, Player.audio.currentTime);
  showScene(idx, !first || true);
}
// Folgentitel nie abschneiden: Schrift verkleinern, bis er in höchstens zwei Zeilen passt
function fitTitle() {
  const b = document.querySelector(".epbar .t b"); if (!b) return;
  b.style.fontSize = ""; let f = parseFloat(getComputedStyle(b).fontSize);
  while (b.scrollHeight > b.clientHeight + 1 && f > 12) { f -= 1; b.style.fontSize = f + "px"; }
}
function sceneIndexAt(ep, t) {
  let sid = ep.cues?.[0]?.[1];
  for (const [ct, s] of ep.cues || []) { if (t >= ct) sid = s; else break; }
  return Math.max(0, ep.scenes.findIndex(s => s.id === sid));
}
const LAGEN = ["Geography", "History", "Actors", "Scenarios"];
const cueOf = (ep, id) => (ep.cues.find(c => c[1] === id) || [0])[0];
const lageVon = (ep, sc) => ep.chapters.filter(c => cueOf(ep, sc.id) >= c[1] - 1).pop()[0];
const lagenHtml = (ep, sc) => { const da = lageVon(ep, sc); return `<nav class="lagen" aria-label="Layers of the episode">${LAGEN.map(n => `<button type="button" data-lage="${n}" ${n === da ? 'aria-current="step"' : ""}>${n}</button>`).join("")}</nav>`; };
function zurLage(name) {
  const ep = D.episodes[S.epId], t = ep.chapters.find(c => c[0] === name)[1];
  manual(ep.scenes.findIndex(s => cueOf(ep, s.id) >= t - 1));
}
function showScene(i, fly) {
  const ep = D.episodes[S.epId]; if (!ep) return;
  i = Math.max(0, Math.min(ep.scenes.length - 1, i)); S.scene = i;
  const sc = ep.scenes[i], n = ep.scenes.length;
  const cnt = {}; (sc.facts || []).forEach(f => cnt[f.status] = (cnt[f.status] || 0) + 1);
  const lbl = { gemeldet: ["report", "reports"], recherche: ["looked up", "looked up"], berechnet: ["calculated", "calculated"], hintergrund: ["Background", "Background"], einschaetzung: ["Assessment", "assessments"] };
  const chips = Object.entries(cnt).map(([k, v]) => `<span class="badge b-${k}">${v} ${lbl[k][v === 1 ? 0 : 1]}</span>`).join("");
  const im = sc.image && D.bilder.images[sc.image];
  $("phmini").hidden = !im || !wide();
  $("phmini").innerHTML = im ? `<img src="${im.thumb}" alt="">` : "";
  $("phmini").dataset.img = im ? sc.image : "";
  const gal = im ? [sc.image, ...(sc.gallery || []).filter(k => D.bilder.images[k])] : [];
  $("phmini").dataset.gal = gal.length > 1 ? gal.join(",") : "";
  $("phmini").setAttribute("aria-label", im ? "Enlarge image: " + im.caption : "");
  $("scene").classList.toggle("stagecard", !wide());
  if (!wide()) {
    $("scene").innerHTML = stageHtml(ep, sc, i, n);
    $("scene").querySelectorAll("[data-pgd]").forEach(b => b.onclick = () => manual(i + +b.dataset.pgd));
    $("stTitle").onclick = $("stText").onclick = stageText;
    $("factLine")?.addEventListener("click", () => openFact("szene"));
    history.replaceState(null, "", `#folge-${ep.id}--${sc.id}`);
    setFocus(sc.focus, fly, sc.choro);
    fitScene(); stageBuild(); buildScene(fly);
    if (S.drawer?.type === "fact") openFact(S.drawer.tab, true);
    return;
  }
  clearTimeout(ST.timer);
  $("scene").innerHTML = `
    ${im ? `<button type="button" class="ph" data-img="${sc.image}"${gal.length > 1 ? ` data-gal="${gal.join(",")}"` : ""} aria-label="Enlarge image${gal.length > 1 ? `, ${gal.length} Photos` : ""}: ${esc(im.caption)}"><img src="${im.file}" alt="${esc(im.caption)}">${gal.length > 1 ? `<span class="gc num">${gal.length} Photos</span>` : ""}<span>Photo: ${esc(im.credit)}</span></button>` : ""}
    ${lagenHtml(ep, sc)}<div class="eyebrow ev">${esc(sc.kicker)}<span style="float:right;color:var(--muted)" class="num">${i + 1} / ${n}</span></div>
    <h2>${esc(sc.title)}</h2>
    <div class="sbody"><p>${gloss(sc.text)}</p>
      ${sc.fig ? `<div class="fig"><b>${counter(sc.fig[0])}<span>${sc.fig[1] ? " " + esc(sc.fig[1]) : ""}</span></b><em>${esc(sc.fig[2])}</em></div>` : ""}
      ${chartHtml(sc.chart)}
      ${peopleRow(ep.id, sc.id)}
      ${chips ? `<button type="button" class="factline" id="factLine" aria-label="Open the fact check for this scene">${chips}</button>` : ""}</div>
    <nav class="snav" aria-label="Scenes">
      <button class="btn" type="button" id="prev" aria-label="Previous scene" ${i === 0 ? "disabled" : ""}>‹</button>
      <div class="dots">${ep.scenes.map((s, j) => `<button type="button" data-j="${j}" aria-label="Scene ${j + 1}: ${esc(s.title)}" ${j === i ? 'aria-current="step"' : ""}><i></i></button>`).join("")}</div>
      <button class="btn" type="button" id="next" aria-label="Next scene" ${i === n - 1 ? "disabled" : ""}>›</button>
    </nav>`;
  $("prev").onclick = () => manual(i - 1); $("next").onclick = () => manual(i + 1);
  $("scene").querySelectorAll("[data-j]").forEach(b => b.onclick = () => manual(+b.dataset.j));
  $("scene").querySelectorAll("[data-lage]").forEach(b => b.onclick = () => { const n = b.dataset.lage; zurLage(n); $("scene").querySelector(`[data-lage="${n}"]`)?.focus({ preventScroll: true }); });
  $("factLine")?.addEventListener("click", () => openFact("szene"));
  history.replaceState(null, "", `#folge-${ep.id}--${sc.id}`);
  setFocus(sc.focus, fly, sc.choro);
  animateCard($("scene"));
  fitScene(); requestAnimationFrame(fitScene); $("scene").querySelectorAll("img").forEach(im => im.complete || im.addEventListener("load", fitScene, { once: true }));
  buildScene(fly);
  if (S.drawer?.type === "fact") openFact(S.drawer.tab, true);
}
// ---- Bühne (Handy): Bilder wechseln automatisch, Zahlen und Szenarien erscheinen im Takt des Tons
const TK = {};
function loadTakte(id) { return TK[id] !== undefined ? Promise.resolve(TK[id]) : opt(`data/folgen/${id}.takte.json`).then(t => (TK[id] = t ? t.takte : null)); }
const ST = { slides: [], i: 0, timer: 0, takt: null, bg: null, flip: 0, key: "" };
function tafelHtml(k) {
  if (k.typ === "zahl") { const u = k.einheit || "", inl = u && u.length <= 14;
    return `<div class="tf tz"><b>${counter(k.wert)}${inl ? `<small>${esc(u)}</small>` : ""}</b>${u && !inl ? `<span>${esc(u)}</span>` : ""}${k.label ? `<em>${esc(k.label)}</em>` : ""}</div>`; }
  if (k.typ === "vergleich") return `<div class="tf tv">${chartHtml({ title: k.titel, unit: k.einheit, rows: k.rows, hl: k.hl })}</div>`;
  if (k.typ === "chart") return `<div class="tf tv">${chartHtml(k.chart)}</div>`;
  if (k.typ === "szenarien") return `<div class="tf tsz${k.aktiv < 0 ? " all" : ""}"><span class="tt">${esc(k.titel)}</span><ol>${k.items.map((x, j) => `<li class="${j === k.aktiv ? "on" : ""}"><b>${esc(x.name)}</b><span>${esc(x.text)}</span></li>`).join("")}</ol></div>`;
  if (k.typ === "liste") return `<div class="tf tl"><span class="tt">${esc(k.titel)}</span><ul>${k.items.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>`;
  return "";
}
function stageSlides(ep, sc) {
  const imgs = [sc.image, ...(sc.gallery || [])].filter(k => k && D.bilder.images[k]).map(k => ({ img: k }));
  const data = [];
  if (sc.fig) data.push({ typ: "zahl", wert: sc.fig[0], einheit: sc.fig[1], label: sc.fig[2] });
  if (sc.chart) data.push({ typ: "chart", chart: sc.chart });
  (TK[ep.id] || []).filter(k => k.scene === sc.id && !(k.typ === "szenarien" && k.aktiv > 0)).forEach(k => data.push(k.typ === "szenarien" ? { ...k, aktiv: -1 } : k));
  const out = []; let a = 0, b = 0;
  while (a < imgs.length || b < data.length) { if (a < imgs.length) out.push(imgs[a++]); if (b < data.length) out.push(data[b++]); }
  return out;
}
function stageBuild() {
  const st = $("stage"); if (!st) return;
  const ep = D.episodes[S.epId], sc = ep.scenes[S.scene];
  ST.slides = stageSlides(ep, sc); ST.i = 0; ST.takt = null; ST.key = ""; ST.bg = null; ST.flip = 0;
  st.querySelector(".sd").innerHTML = ST.slides.length > 1 ? ST.slides.map(() => "<i></i>").join("") + '<span class="lv">On air</span>' : '<span class="lv">On air</span>';
  stageSync(true); stageRender(); stageTimer();
}
function stageTimer() {
  clearTimeout(ST.timer);
  const cur = ST.slides[ST.i] || {};
  ST.timer = setTimeout(() => {
    if (!$("stage")) return;
    if (!ST.takt && !document.hidden && ST.slides.length > 1) { ST.i = (ST.i + 1) % ST.slides.length; stageRender(); }
    stageTimer();
  }, cur.typ ? 8000 : 5500);
}
function stageRender() {
  const st = $("stage"); if (!st) return;
  const s = ST.takt || ST.slides[ST.i] || {};
  const want = s.img || ST.bg || ST.slides.find(x => x.img)?.img;
  if (want && want !== ST.bg) {
    const im = D.bilder.images[want], ls = st.querySelectorAll(".bg img"), nx = ls[ST.flip ^= 1], old = ls[ST.flip ^ 1];
    nx.onload = () => { nx.classList.add("on"); old.classList.remove("on"); };
    nx.src = im.file; nx.alt = im.caption; ST.bg = want;
    st.querySelector(".credit").textContent = "Photo: " + im.credit;
    const gal = ST.slides.filter(x => x.img).map(x => x.img), bg = st.querySelector(".bg");
    bg.dataset.img = want; bg.dataset.gal = gal.length > 1 ? gal.join(",") : ""; bg.setAttribute("aria-label", "Enlarge image: " + im.caption);
  }
  const key = s.typ ? JSON.stringify([s.t, s.typ, s.wert, s.titel, s.aktiv, s.chart?.title]) : "";
  if (key !== ST.key) {
    ST.key = key; const tf = st.querySelector(".tafel");
    tf.innerHTML = s.typ ? tafelHtml(s) : ""; tf.hidden = !s.typ; st.classList.toggle("dim", !!s.typ);
    if (s.typ) animateCard(tf);
  }
  st.style.setProperty("--caph", st.querySelector(".cap").offsetHeight + "px");
  const tf = st.querySelector(".tafel"), f = tf.firstElementChild;   // passt eine Tafel nicht, wird sie verdichtet
  st.classList.remove("tight"); if (f && f.offsetHeight > tf.clientHeight) st.classList.add("tight");
  st.querySelector(".sd").classList.toggle("live", !!ST.takt);
  st.querySelectorAll(".sd i").forEach((d, j) => d.classList.toggle("on", j === ST.i));
  st.style.setProperty("--caph", st.querySelector(".cap").offsetHeight + "px");
}
function stageSync(quiet) {
  if (!$("stage") || S.view !== "folge") return;
  const sc = D.episodes[S.epId].scenes[S.scene];
  let k = null;
  if (Player.id === S.epId && !Player.audio.paused) { const t = Player.audio.currentTime; k = (TK[S.epId] || []).find(x => x.scene === sc.id && t >= x.t && t < x.bis) || null; }
  if (k !== ST.takt) { ST.takt = k; if (!quiet) stageRender(); }
}
function stageHtml(ep, sc, i, n) {
  const ps = scenePeople(ep.id, sc.id), nf = (sc.facts || []).length;
  return `<div class="stage" id="stage">
    <button type="button" class="bg" aria-label="Enlarge image"><img alt=""><img alt=""></button>
    <span class="credit"></span><div class="sd"></div>
    <div class="tafel" hidden aria-live="polite"></div>
    <div class="cap">
      <div class="eyebrow ev">${LAGEN.includes(lageVon(ep, sc)) ? `<b class="lage">${lageVon(ep, sc)}</b> ` : ""}${esc(sc.kicker)}</div>
      <h2><button type="button" id="stTitle" aria-label="${esc(sc.title)}: show scene text">${esc(sc.title)}</button></h2>
      <div class="cfoot">
        <button type="button" class="cchip" id="stText" aria-label="Show scene text">Text</button>
        ${nf ? `<button type="button" class="cchip" id="factLine" aria-label="Open the fact check for this scene">✓ ${nf} Facts</button>` : ""}
        ${ps.length ? `<span class="mav">${ps.slice(0, ps.length > 3 ? 2 : 3).map(p => `<button type="button" data-person="${p.id}" aria-label="${esc(p.name)}: open profile">${avatar(p)}</button>`).join("")}${ps.length > 3 ? `<button type="button" data-pmore="${ep.id}|${sc.id}" aria-label="${ps.length - 2} more people"><span class="av" aria-hidden="true">+${ps.length - 2}</span></button>` : ""}</span>` : ""}
        <span class="grow"></span>
        <button type="button" class="sbtn" data-pgd="-1" ${i === 0 ? "disabled" : ""} aria-label="Previous scene">‹</button>
        <span class="num">${i + 1}/${n}</span>
        <button type="button" class="sbtn" data-pgd="1" ${i === n - 1 ? "disabled" : ""} aria-label="Next scene">›</button>
      </div>
    </div>
  </div>`;
}
function stageText(e) {
  e.keepPop = true; const sc = D.episodes[S.epId].scenes[S.scene];
  showPop(e.currentTarget.getBoundingClientRect(), `<span class="eyebrow">${esc(sc.kicker)}</span><b style="font-size:16px">${esc(sc.title)}</b><span>${gloss(sc.text)}</span>`);
}
function buildScene(fly) {
  const ep = D.episodes[S.epId], sc = ep.scenes[S.scene];
  const L = layerItems();
  curRegions = D.regionen ? sc.items.filter(i => i.t === "region" && D.regionen.regions[i.id]).map(i => i.id) : [];
  curAdmin = D.regionen ? [...new Set([...Object.values(sc.focus || {}).flat(), ...curRegions.map(id => D.regionen.regions[id].country)])] : [];
  overlay([...sc.items, ...L.out], ep.points, ep.routes);
  const auto = [...(sc.items.some(i => i.t === "rings") ? ["rings"] : []), ...(sc.items.some(i => i.kind === "measure") ? ["ruler"] : [])];
  legend([...(sc.legend || []), ...auto, ...(curRegions.length ? ["region"] : []), ...L.keys], sc.choro ? choroLegend(sc.choro) : "");
  if (fly === false) { reveal(true); items.filter(i => i.route).forEach(r => r.prog = 1); items.forEach(i => i.upd(T)); return; }
  items.forEach(i => i.upd(T));
  flyTo(sc.bbox, drawRoutes);
}
// ---- Zahlen und Diagramme in der Szenenkarte
const nfmt = (v, d) => v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
function counter(txt, digits) {
  const m = String(txt).match(/^(\D*?)(\d[\d.]*(?:,\d+)?)(.*)$/);
  if (!m) return esc(txt);
  const v = +m[2].replace(/\./g, "").replace(",", "."), d = digits ?? (m[2].includes(",") ? m[2].split(",")[1].length : 0);
  return `<span class="cnt" data-v="${v}" data-d="${d}" data-pre="${esc(m[1])}" data-post="${esc(m[3])}" data-txt="${esc(txt)}">${esc(txt)}</span>`;
}
function chartHtml(ch) {
  if (!ch) return "";
  const ind = ch.ind && D.ind ? D.ind.indikatoren[ch.ind] : null, src = ch.source || (ind && ind.source) || "";
  const cap = `<figcaption><b>${esc(ch.title)}</b><span>${esc(ch.unit || (ind ? ind.unit : ""))}</span></figcaption>`;
  if (ch.type === "line") {
    const pts = ch.rows || (ind && ind.reihe && ind.reihe.werte); if (!pts || pts.length < 2) return "";
    const W = 320, H = 116, m = { l: 2, r: 30, t: 12, b: 18 };
    const x = d3.scaleLinear(d3.extent(pts, d => d[0]), [m.l, W - m.r]), y = d3.scaleLinear([0, ch.max || d3.max(pts, d => d[1]) * 1.08], [H - m.b, m.t]).nice();
    const last = pts[pts.length - 1], first = pts[0], dg = ch.digits ?? 0;
    return `<figure class="chart">${cap}<svg class="lchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(ch.title)}: ${first[0]} ${nfmt(first[1], dg)}, ${last[0]} ${nfmt(last[1], dg)}">
      ${y.ticks(3).map(v => `<line class="grid" x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}"/><text class="ax" x="${W - m.r + 5}" y="${y(v) + 4}">${nfmt(v, 0)}</text>`).join("")}
      <path class="ln" pathLength="1" d="${d3.line().x(d => x(d[0])).y(d => y(d[1]))(pts)}"/>
      <circle class="end" cx="${x(last[0])}" cy="${y(last[1])}" r="3.6"/>
      <text class="lv" x="${x(last[0]) - 6}" y="${y(last[1]) - 8}" text-anchor="end">${nfmt(last[1], dg)}</text>
      <text class="ax" x="${x(first[0])}" y="${H - 3}">${first[0]}</text><text class="ax" x="${x(last[0])}" y="${H - 3}" text-anchor="middle">${last[0]}</text>
    </svg>${src ? `<small>Source: ${esc(src)}</small>` : ""}</figure>`;
  }
  const rows = ch.rows || (ind ? (ch.countries || []).map(([n, de]) => [de, ind.values[n] ? ind.values[n][0] : null]).filter(r => r[1] != null) : []);
  if (!rows.length) return "";
  const max = ch.max || d3.max(rows, r => r[1]), dg = ch.digits ?? (ind ? ind.digits : 0);
  return `<figure class="chart">${cap}<div class="bars">${rows.map(r => `<div class="row${r[0] === ch.hl ? " hl" : ""}"><span class="lab">${esc(r[0])}</span><span class="bar"><i data-w="${Math.max(1, r[1] / max * 100)}"></i></span><span class="val cnt" data-v="${r[1]}" data-d="${dg}" data-txt="${esc(r[2] || nfmt(r[1], dg))}">${esc(r[2] || nfmt(r[1], dg))}</span></div>`).join("")}</div>${src ? `<small>Source: ${esc(src)}</small>` : ""}</figure>`;
}
function animateCard(root) {
  const els = [...root.querySelectorAll(".cnt")], bars = [...root.querySelectorAll(".bars i")], ln = root.querySelector(".lchart .ln"), end = root.querySelectorAll(".lchart .end, .lchart .lv");
  if (reduce) { bars.forEach(i => i.style.width = i.dataset.w + "%"); return; }
  if (ln) { ln.style.strokeDasharray = "1"; ln.style.strokeDashoffset = "1"; end.forEach(e => e.style.opacity = 0); }
  els.forEach(el => el.textContent = (el.dataset.pre || "") + nfmt(0, +el.dataset.d) + (el.dataset.post || ""));
  const t0 = performance.now() + 350;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    bars.forEach(i => i.style.width = i.dataset.w + "%");
    if (ln) { ln.style.transition = "stroke-dashoffset 1.5s cubic-bezier(.4,.1,.2,1) .35s"; ln.style.strokeDashoffset = "0"; setTimeout(() => end.forEach(e => { e.style.transition = "opacity .4s"; e.style.opacity = 1; }), 1800); }
  }));
  const step = () => {
    const p = Math.max(0, Math.min(1, (performance.now() - t0) / 1200)), e = d3.easeCubicOut(p);
    els.forEach(el => { el.textContent = p >= 1 ? el.dataset.txt : (el.dataset.pre || "") + nfmt(+el.dataset.v * e, +el.dataset.d) + (el.dataset.post || ""); });
    if (p < 1 && els.length) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function manual(i) {
  if (S.follow && Player.id === S.epId && !Player.audio.paused) setFollow(false);
  showScene(i, true);
}

// =====================================================================  Schubladen
// Blättern statt Scrollen: Inhalt, der nicht in sein Feld passt, wird auf Seiten verteilt (lange Listen eintragsweise)
function paginate(box, opt = {}) {
  if (!box) return;
  box.querySelectorAll(":scope > .pgnav").forEach(n => n.remove()); box.classList.remove("paged");
  const all = [...box.children], pinned = opt.pin ? all.filter(k => k.matches(opt.pin) && (k.offsetHeight || k.style.display !== "none" && getComputedStyle(k).display !== "none")) : [], kids = all.filter(k => !pinned.includes(k) && !(opt.pin && k.matches(opt.pin))), lisOf = k => k.matches("ul,ol,.plist") ? [...k.children] : [];
  kids.forEach(k => { k.style.display = ""; lisOf(k).forEach((li, i) => { li.style.display = ""; if (k.matches("ol")) li.value = i + 1; }); });
  if (box.scrollHeight <= box.clientHeight + 1 && !opt.always) return;
  const cs = getComputedStyle(box), gap = parseFloat(cs.rowGap) || 0;
  const mh = el => { const st = getComputedStyle(el); return el.offsetHeight + (parseFloat(st.marginTop) || 0) + (parseFloat(st.marginBottom) || 0); };
  const avail = box.clientHeight - 40 - (parseFloat(cs.paddingTop) || 0) - (parseFloat(cs.paddingBottom) || 0) - pinned.reduce((a, k) => a + mh(k) + gap, 0);
  const units = [];
  for (const k of kids) {
    const lis = lisOf(k);
    if (lis.length > 1 && mh(k) > avail * .5) { const lg = parseFloat(getComputedStyle(k).rowGap) || 0, head = mh(k) - lis.reduce((a, l) => a + mh(l) + lg, 0) + lg; lis.forEach((li, i) => units.push({ el: li, parent: k, h: mh(li) + lg + (i === 0 ? Math.max(0, head) + gap : 0) })); }
    else units.push({ el: k, h: mh(k) + gap });
  }
  const pages = [[]]; let h = 0;
  for (const u of units) { if (pages.at(-1).length && h + u.h > avail) { pages.push([]); h = 0; } pages.at(-1).push(u); h += u.h; }
  if (pages.length < 2 && !opt.always) return;
  const need = Math.max(...pages.map(pg => pg.reduce((a, u) => a + u.h, 0))) + 40 + pinned.reduce((a, k) => a + mh(k) + gap, 0);
  const split = new Set(units.filter(u => u.parent).map(u => u.parent)), nav = document.createElement("div");
  nav.className = "pgnav"; let i = 0;
  const show = n => { i = Math.max(0, Math.min(pages.length - 1, n)); box.dataset.pg = i;
    kids.forEach(k => { k.style.display = "none"; if (split.has(k)) lisOf(k).forEach(li => li.style.display = "none"); });
    pages[i].forEach(u => { u.el.style.display = ""; if (u.parent) u.parent.style.display = ""; });
    const np = pages.length, prevOff = i === 0 && !opt.canPrev, nextOff = i === np - 1 && !opt.canNext;
    nav.innerHTML = `<button class="btn icon" type="button" data-pgd="-1" ${prevOff ? "disabled" : ""} aria-label="Back">‹</button><span class="num">${opt.label ? opt.label(i, np) : `${i + 1} / ${np}`}</span><button class="btn icon" type="button" data-pgd="1" ${nextOff ? "disabled" : ""} aria-label="Next">›</button>`; };
  nav.addEventListener("click", e => { const b = e.target.closest("[data-pgd]"); if (!b) return; e.stopPropagation(); const t = i + +b.dataset.pgd;
    if ((t < 0 || t >= pages.length) && opt.edge) opt.edge(+b.dataset.pgd); else show(t); });
  box.appendChild(nav); box.classList.add("paged"); show(opt.start || 0);
  return { pages: pages.length, need, over: Math.max(0, ...units.map(u => u.h)) - avail };
}
// Szenenkarte: Textbereich so begrenzen, dass die Karte nicht scrollt, dann blättern
function fitScene() {
  const sc = $("scene"), sb = sc?.querySelector(".sbody") || sc?.querySelector(".stage"); if (!sb || S.view !== "folge") return;
  if (sb.classList.contains("stage") && wide()) { showScene(S.scene, false); return; }
  if (!sb.classList.contains("stage") && !wide()) { showScene(S.scene, false); return; }
  sb.querySelectorAll(":scope > .pgnav").forEach(n => n.remove()); [...sb.children].forEach(k => k.style.display = "");
  const mv = $("mapview");
  if (!wide() && $("stage")) { const h = Math.max(230, Math.min(440, Math.round($("main").clientHeight * .48)));
    sc.style.height = h + "px"; mv.style.bottom = h + "px"; stageRender(); return; }
  if (!wide()) {   // Handy: Szenenkarte wächst mit dem Inhalt (höchstens 60 % der Höhe), die Karte darüber wird kleiner
    sc.style.height = "auto"; const nat = sc.scrollHeight + 40, h = Math.max(190, Math.min(Math.round($("main").clientHeight * .42), nat));
    sc.style.height = h + "px"; mv.style.bottom = h + "px";
  } else { sc.style.height = ""; mv.style.bottom = ""; }
  if (wide()) { sb.style.maxHeight = ""; sb.style.display = "grid"; sb.style.gap = "8px"; sb.style.alignContent = "start"; sb.style.overflow = "hidden";
    sc.classList.remove("compact", "nopic"); let extra = sc.scrollHeight - sc.clientHeight;
    if (extra > 1) { sc.classList.add("compact"); extra = sc.scrollHeight - sc.clientHeight; }   // Platz knapp: Szenenbild als flacher Streifen
    if (extra > 1 && sb.offsetHeight - extra < 170) { sc.classList.add("nopic"); extra = sc.scrollHeight - sc.clientHeight; }   // sehr niedriges Fenster: Text vor Bild
    if (extra > 1) sb.style.maxHeight = Math.max(90, sb.offsetHeight - extra - 2) + "px"; }
  const nSc = D.episodes[S.epId]?.scenes.length || 1, same = sb.dataset.sc === S.epId + S.scene; sb.dataset.sc = S.epId + S.scene;
  const pg = paginate(sb, wide() ? { start: same ? +sb.dataset.pg || 0 : 0 } : { start: same ? +sb.dataset.pg || 0 : 0, pin: ".factline", always: true, canPrev: S.scene > 0, canNext: S.scene < nSc - 1, edge: d => manual(S.scene + d),
    label: (i, np) => `Scene ${S.scene + 1}/${nSc}${np > 1 ? ` · part ${i + 1}/${np}` : ""}` });
  // Handy: passt ein einzelner Block (z. B. Diagramm) nicht, wächst die Karte ausnahmsweise bis 50 %
  if (pg && !wide() && pg.over > 0) { const h = Math.min(Math.round($("main").clientHeight * .5), sc.offsetHeight + Math.ceil(pg.over) + 2);
    if (h > sc.offsetHeight) { sc.style.height = h + "px"; mv.style.bottom = h + "px"; const p2 = paginate(sb, { start: +sb.dataset.pg || 0, pin: ".factline", always: true, canPrev: S.scene > 0, canNext: S.scene < nSc - 1, edge: d => manual(S.scene + d),
      label: (i, np) => `Scene ${S.scene + 1}/${nSc}${np > 1 ? ` · part ${i + 1}/${np}` : ""}` }); if (p2) Object.assign(pg, p2); } }
  // Handy: nach dem Aufteilen auf die höchste Seite schrumpfen, damit die Karte möglichst viel Platz behält
  if (pg && !wide()) { const cut = sb.clientHeight - pg.need - (parseFloat(getComputedStyle(sb).paddingTop) || 0) - (parseFloat(getComputedStyle(sb).paddingBottom) || 0);
    if (cut > 4) { const h = Math.max(170, sc.offsetHeight - cut); sc.style.height = h + "px"; mv.style.bottom = h + "px"; } }
}
let swX = null, swY = 0;
document.addEventListener("touchstart", e => { if (wide() || !e.target.closest("#scene")) { swX = null; return; } swX = e.touches[0].clientX; swY = e.touches[0].clientY; }, { passive: true });
document.addEventListener("touchend", e => { if (swX == null) return; const t = e.changedTouches[0], dx = t.clientX - swX, dy = t.clientY - swY; swX = null;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) $("scene")?.querySelector(`[data-pgd="${dx < 0 ? 1 : -1}"]:not([disabled])`)?.click(); }, { passive: true });
let fitT = 0;
addEventListener("resize", () => { clearTimeout(fitT); fitT = setTimeout(() => { fitScene(); fitDrawer(); fitStart(); fitTitle(); }, 250); });
function fitDrawer() {
  const t = S.drawer?.type, db = $("drawerHost").querySelector(".dbody"); if (!db) return;
  if (["fact", "land", "person"].includes(t)) paginate(db);
  else if (t === "medien" && wide()) { const n = +db.dataset.kn || 0, k = +db.dataset.k || 0;
    if (mbTab === "ueberblick") paginate(db, { pin: ".mbacts" });
    if (mbTab === "lesarten" && n) paginate(db, { pin: ".kfrage", always: true, canPrev: k > 0, canNext: k < n - 1, edge: d => openMedien("lesarten", k + d), label: (i, np) => `Question ${k + 1}/${n}${np > 1 ? ` · part ${i + 1}/${np}` : ""}` }); }
}
// Startseite am Laptop: Folgenliste blättert, wenn sie nicht in die Seitenleiste passt
function fitStart() {
  const f = $("folgen"), sd = f?.closest(".side"); if (!f || S.view !== "start") return;
  sd.classList.remove("t0", "t1", "t2", "t3"); if (!wide()) return;
  for (const t of ["t0", "t1", "t2", "t3"]) { if (sd.scrollHeight <= sd.clientHeight + 1) break; sd.classList.add(t); }
  const im = sd.querySelector(".cover img"); if (im) im.style.height = im.style.aspectRatio = "";
  paginate(f, { pin: "h2, [role=group]" });
  if (im?.offsetHeight && !f.querySelector(".pgnav")) {
    const frei = sd.querySelector(".teaser").getBoundingClientRect().top - f.lastElementChild.getBoundingClientRect().bottom - 26;
    if (frei > 20) { f.style.minHeight = "0"; Object.assign(im.style, { aspectRatio: "auto", height: Math.min(im.offsetWidth * 9 / 16, im.offsetHeight + frei) + "px" }); }
  }
}
function openDrawer(type, html, label, extra) {
  const wasOpen = !!S.drawer;
  S.drawer = { type, ...(extra || {}) };
  $("drawerHost").innerHTML = `<aside class="drawer" role="dialog" aria-label="${esc(label)}">${html}</aside>`;
  $("scrim").classList.toggle("on", !wide());
  $("drawerHost").querySelector("[data-close]")?.addEventListener("click", () => closeDrawer());
  $("factBtn")?.setAttribute("aria-pressed", type === "fact");
  $("textBtn")?.setAttribute("aria-pressed", type === "text");
  $("medBtn")?.setAttribute("aria-pressed", type === "medien");
  if (["fact", "land", "person", "medien"].includes(type)) { const db = $("drawerHost").querySelector(".dbody"), go = () => db.isConnected && fitDrawer(); go(); requestAnimationFrame(go); if (type !== "medien") db.querySelectorAll("img").forEach(im => im.complete || im.addEventListener("load", go, { once: true })); }
  if (!wasOpen && S.view === "folge" && wide()) svg.transition().duration(500).call(zoom.transform, fit(D.episodes[S.epId].scenes[S.scene].bbox));
}
function closeDrawer(silent) {
  const was = !!S.drawer; S.drawer = null; $("drawerHost").innerHTML = ""; $("scrim").classList.remove("on");
  $("factBtn")?.setAttribute("aria-pressed", "false");
  $("textBtn")?.setAttribute("aria-pressed", "false");
  $("medBtn")?.setAttribute("aria-pressed", "false");
  if (!silent && was && S.view === "folge" && wide()) svg.transition().duration(500).call(zoom.transform, fit(D.episodes[S.epId].scenes[S.scene].bbox));
  if (!silent && S.view === "start") { setFocus({}, true); flyTo(START_BOX()); }
  // Länderprofil schließen: zurück zur Seite, von der es geöffnet wurde (Glossar, Chronik, Netz, Folge …)
  if (!silent && /^#land-/.test(location.hash)) { const b = S.profileBack; S.profileBack = null; location.hash = b || "#start"; }
}
$("scrim").onclick = () => closeDrawer();
const closeBtn = `<button class="btn icon" type="button" data-close aria-label="Close">✕</button>`;
function openFact(tab, keep) {
  const ep = D.episodes[S.epId], sc = ep.scenes[S.scene];
  tab = tab || "szene";
  const LBL = { gemeldet: "Reported", recherche: "Looked up", berechnet: "Calculated", hintergrund: "Background", einschaetzung: "Assessment" };
  const body = tab === "szene"
    ? `<ul class="claims">${(sc.facts || []).map(f => `<li><span>${esc(f.text)}</span><span><span class="badge b-${f.status}">${LBL[f.status]}</span></span><small>${esc(f.source)}</small></li>`).join("")}</ul>`
    : tab === "folge"
    ? `<div class="fig"><b>${ep.corrections.count}</b><em>corrections before recording</em></div>
       <ul class="claims">${ep.corrections.items.map(c => `<li><b style="font-weight:600">${esc(c.what)}</b><small>${esc(c.why)}</small></li>`).join("")}</ul>
       ${ep.corrections.note ? `<p style="margin:0;font-size:14px;line-height:1.4"><span class="badge b-recherche">Addendum</span> ${esc(ep.corrections.note)}</p>` : ""}`
    : `<ol class="srclist">${ep.sources.map(s => /^(Hintergrund|Background), /.test(s[1]) ? [s[1], s[0], s[2]] : s).map(s => `<li>${s[2] ? `<a href="${esc(s[2])}" target="_blank" rel="noopener">${esc(s[1])}</a>` : `<span>${esc(s[1])} (no link)</span>`}<br><small>${esc(s[0])}</small></li>`).join("")}</ol>
       <h3 class="h" style="margin:6px 0 0;font-size:20px">Images</h3>
       <ul class="srclist">${[...new Set(ep.scenes.map(s => s.image).filter(Boolean))].map(k => { const b = D.bilder.images[k]; return b ? `<li>${esc(b.caption)}<br><small>Photo: ${esc(b.credit)} · <a href="${esc(b.page)}" target="_blank" rel="noopener">${esc(b.license)}, Wikimedia Commons</a></small></li>` : ""; }).join("")}</ul>
       ${D.regionen ? `<p style="margin:0;font-size:13px;color:var(--muted)">Regions and administrative borders: ${esc(D.regionen.source)}.</p>` : ""}
       <p style="margin:0;font-size:13px;color:var(--muted)">Maps: Natural Earth (public domain)${RF.info ? ", relief " + esc(RF.info.source) : ""}. Measures: ${D.ind ? esc(D.ind.source) : "–"}. Rulers and rings are great-circle distances, calculated.</p>`;
  openDrawer("fact", `<div class="dhead"><h2>Fact check</h2>${closeBtn}</div>
    <div class="tabs" role="tablist">${[["szene", "This scene"], ["folge", "Whole episode"], ["quellen", "Sources"]].map(([k, l]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${k === tab}">${l}</button>`).join("")}</div>
    <div class="dbody">${body}</div>`, "Fact check", { tab });
  $("drawerHost").querySelectorAll("[data-tab]").forEach(b => b.onclick = () => openFact(b.dataset.tab));
}
function openProfile(name) {
  const c = D.laender.countries[name]; if (!c) return;
  const groups = Object.entries(D.ebenen.buendnisse.groups).filter(([, m]) => m.includes(name)).map(([g]) => g);
  const appear = [];
  for (const e of D.serie.episodes) { const ep = D.episodes[e.id]; if (!ep) continue;
    ep.scenes.forEach(s => { if (Object.values(s.focus || {}).some(a => a.includes(name))) appear.push({ e, s }); }); }
  const seen = new Set(), uniq = appear.filter(a => { const k = a.e.id; if (seen.has(k)) return false; seen.add(k); return true; });
  const pop = c.population ? `${c.population.value}<small style="display:block;font:400 12px var(--f-body);color:var(--muted)">${esc(c.population.source)}</small>` : `<span style="color:var(--muted)">to be added</span>`;
  openDrawer("land", `<div class="dhead"><span class="eyebrow">Country profile</span>${closeBtn}</div>
    <div class="dbody">
      <h2 class="h" style="margin:-8px 0 0;font-size:44px;line-height:1">${esc(c.de)}</h2>
      <p style="margin:0;line-height:1.45">${gloss(c.text)}</p>
      <dl class="kv">
        <div><dt>Area</dt><dd>${esc(c.area)}</dd></div>
        <div><dt>Capital</dt><dd class="small">${esc(c.capital)}</dd></div>
        <div><dt>Population</dt><dd class="small">${pop}</dd></div>
        <div><dt>Alliances</dt><dd class="small">${groups.length ? groups.join(", ") : "none of the three"}</dd></div>
      </dl>
      ${c.relations.length ? `<section style="display:grid;gap:8px"><h3 class="h" style="margin:0;font-size:20px">Relations in the episodes</h3><div class="rels">${c.relations.map(r => `<span class="${r[0]}">${esc(r[1])}</span>`).join("")}</div></section>` : ""}
      <section style="display:grid;gap:4px"><h3 class="h" style="margin:0;font-size:20px">${esc(c.de)} in Weltlage</h3>
        <ul class="links">${uniq.map(a => `<li><a href="#folge-${a.e.id}--${a.s.id}"><span class="d num">${shortDate(a.e.date)}</span><span>${esc(a.e.title)} · ${esc(a.s.title)}</span></a></li>`).join("") || "<li><small>Not highlighted in any episode yet.</small></li>"}</ul></section>
    </div>`, "Country profile " + c.de);
  if (S.view === "start") {
    setFocus({ f: [name] }, true);
    const feat = D.features.find(f => f.properties.name === name);
    if (feat) { const b = d3.geoBounds(feat), pad = Math.max(4, (b[1][0] - b[0][0]) * .35); flyTo([b[0][0] - pad, b[0][1] - pad, b[1][0] + pad, b[1][1] + pad]); }
  }
}

// ---- Mitlesen: Transkript mit Satzzeiten (data/folgen/<id>.text.json, aus atlas.py text)
const TX = {};
function loadText(id) { return TX[id] !== undefined ? Promise.resolve(TX[id]) : opt(`data/folgen/${id}.text.json`).then(t => {
  if (t) t.flat = t.paras.flatMap(p => p.s.map(s => s[0]));
  return (TX[id] = t); }); }
let txUser = 0, txCur = -1;
async function openText() {
  const id = S.epId, tx = await loadText(id); if (!tx || S.epId !== id || S.view !== "folge") return;
  let ch = "", k = 0;
  const body = tx.paras.map(p => { const h = p.ch !== ch ? `<h3>${esc((ch = p.ch))}</h3>` : "";
    return h + `<p>${p.s.map(([t, x]) => `<span class="ts" data-i="${k++}" data-t="${t}">${esc(x)}</span>`).join(" ")}</p>`; }).join("");
  openDrawer("text", `<div class="dhead"><h2>Read along</h2>${closeBtn}</div>
    <div class="dbody"><p class="tnote">Tap a sentence to jump there.</p>${body}
      <button type="button" class="btn tback" id="txBack" hidden>To the current position</button></div>`, "Read along");
  const dr = $("drawerHost").firstChild, db = dr.querySelector(".dbody");
  dr.classList.add("tx"); $("scrim").classList.remove("on");   // Karte bleibt bedienbar
  const mark = () => { txUser = performance.now(); };
  ["wheel", "touchstart", "keydown"].forEach(ev => db.addEventListener(ev, mark, { passive: true }));
  db.addEventListener("click", e => {
    if (e.target.closest("#txBack")) { txUser = 0; txSync(true); return; }
    const s = e.target.closest(".ts"); if (!s) return;
    const au = Player.audio, jump = () => { au.currentTime = +s.dataset.t; au.play().catch(() => {}); txUser = 0; txSync(true); };
    // nach dem Laden zuerst die gespeicherte Position setzen lassen, dann springen
    const go = () => au.readyState >= 1 ? jump() : au.addEventListener("loadedmetadata", () => setTimeout(jump), { once: true });
    if (Player.id !== id) location.href = `../weltlage.html#hoeren-${id}@${Math.floor(+s.dataset.t)}`; else go();
  });
  txCur = -1; txSync(true, true);
}
function txSync(force, instant) {
  if (S.drawer?.type !== "text") return;
  const tx = TX[S.epId], db = $("drawerHost").querySelector(".tx .dbody"); if (!tx || !db) return;
  const t = Player.id === S.epId ? Player.audio.currentTime || store.get("pos-" + S.epId, 0) : store.get("pos-" + S.epId, 0);
  let i = d3.bisectRight(tx.flat, t + .05) - 1; i = Math.max(0, i);
  const away = performance.now() - txUser < 6000;
  if (i !== txCur || force) {
    db.querySelectorAll(".ts.on").forEach(e => e.classList.remove("on"));
    const el = db.querySelector(`.ts[data-i="${i}"]`);
    if (i !== txCur) db.querySelectorAll(".ts").forEach(e => e.classList.toggle("past", +e.dataset.i < i));
    el?.classList.add("on"); txCur = i;
    if (el && (!away || force)) { const r = el.getBoundingClientRect(), b = db.getBoundingClientRect();
      if (force || r.top < b.top + 40 || r.bottom > b.bottom - 60) db.scrollTo({ top: db.scrollTop + r.top - b.top - b.height * .35, behavior: instant || reduce ? "auto" : "smooth" }); }
  }
  const el = db.querySelector(".ts.on"), r = el?.getBoundingClientRect(), b = db.getBoundingClientRect();
  $("txBack").hidden = !(away && r && (r.bottom < b.top || r.top > b.bottom));
}

// ---- Medienblick: wer wie berichtet (data/folgen/<id>.medien.json aus atlas.py medien, Einordnung in data/medien.json)
// Ohne Scrollen: Reiter Überblick, Einordnung, Lesarten; Berichte einzelner Medien als Popup (Logo antippen, auch auf der Karte)
const MB = {};
function loadMedien(id) { return MB[id] !== undefined ? Promise.resolve(MB[id]) : opt(`data/folgen/${id}.medien.json`).then(t => (MB[id] = t)); }
const medM = id => D.medien.medien.find(m => m.id === id);
const medBadge = m => `${esc(D.medien.eigentum[m.eigentum])}${m.richtung ? " · " + esc(D.medien.richtung[m.richtung]) : ""} · ${esc(m.sitz || m.land)}`;
const medLogo = (m, cls) => `<img class="lg${cls ? " " + cls : ""}" src="../../weltlage-atlas/bilder/logos/${m.id}.png" alt="" loading="lazy">`;
const medCnt = mb => { const c = {}; mb.artikel.forEach(a => c[a.m] = (c[a.m] || 0) + 1); return c; };
// Popup neben einem Element (Rechteck in Fensterkoordinaten), innerhalb der Kartenfläche gehalten
function showPop(rect, html, cls) {
  $("popHost").innerHTML = `<div class="pop panelbox ${cls || ""}" role="dialog">${html}</div>`;
  const pop = $("popHost").firstChild, m = $("main").getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight;
  let x = rect.right - m.left + 10, y = rect.top - m.top - 12;
  if (x + pw > m.width - 8) x = rect.left - m.left - pw - 10;
  if (x < 8) { x = Math.max(8, Math.min(m.width - pw - 8, rect.left - m.left + rect.width / 2 - pw / 2)); y = rect.bottom - m.top + 10; if (y + ph > m.height - 8) y = rect.top - m.top - ph - 10; }
  pop.style.left = x + "px"; pop.style.top = Math.max(8, Math.min(m.height - ph - 8, y)) + "px";
  return pop;
}
let mpop = null;   // { eid, rect } des offenen Medien-Popups
function mediumPop(mid, eid, rect, page = 0) {
  const mb = MB[eid], m = medM(mid); if (!mb || !m) return;
  mpop = { eid, rect };
  const arts = mb.artikel.map((a, i) => ({ ...a, i })).filter(a => a.m === mid).sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const per = 3, pages = Math.max(1, Math.ceil(arts.length / per)); page = Math.max(0, Math.min(pages - 1, page));
  const les = mb.kontraste.flatMap(k => k.positionen.filter(p => mb.artikel[p.a]?.m === mid).map(p => p.lesart));
  const ep = D.serie.episodes.find(e => e.id === eid);
  showPop(rect, `<div class="mph">${medLogo(m, "big")}<span><b>${esc(m.name)}</b><small>${medBadge(m)}</small></span><button class="btn icon" type="button" data-close aria-label="Close">✕</button></div>
    <small class="mpc">${arts.length ? `${arts.length} report${arts.length === 1 ? "" : "s"} from ${shortDate(mb.zeitraum[0])} to ${shortDate(mb.zeitraum[1])}` : `No report from ${shortDate(mb.zeitraum[0])} to ${shortDate(mb.zeitraum[1])} found.`}${S.view !== "folge" && ep ? ` · Episode “${esc(ep.title)}«` : ""}</small>
    ${arts.length ? `<ul class="mpl">${arts.slice(page * per, page * per + per).map(a => `<li><small>${shortDate(a.date)}${a.label ? ` · <span class="lbl2">${esc(a.label)}</span>` : ""}${a.via === "suche" ? " · researched later" : ""}</small>${a.link ? `<a href="${esc(a.link)}" target="_blank" rel="noopener">${esc(a.title)}</a>` : `<span>${esc(a.title)} (no link)</span>`}</li>`).join("")}</ul>` : ""}
    ${pages > 1 ? `<div class="mpn"><button class="btn icon" type="button" data-pg="${page - 1}" ${page === 0 ? "disabled" : ""} aria-label="Previous reports">‹</button><span class="num">${page + 1} / ${pages}</span><button class="btn icon" type="button" data-pg="${page + 1}" ${page === pages - 1 ? "disabled" : ""} aria-label="More reports">›</button></div>` : ""}
    ${les.length ? `<div class="mple"><small>Reading</small><span>${esc(les[0])}</span></div>` : ""}
    <small class="mpg">${esc(m.grund)}</small>`, "mpop").dataset.mid = mid;
}
function mediaRegionPop(reg, eid, rect) {
  const mb = MB[eid]; if (!mb) return;
  mpop = { eid, rect };
  const cnt = medCnt(mb), ms = D.medien.medien.filter(m => m.region === reg && (m.eigentum !== "analyse" || cnt[m.id]));
  showPop(rect, `<div class="mph"><span><b>${esc(reg)}</b><small>${ms.filter(m => cnt[m.id]).length} of ${ms.length} media report</small></span><button class="btn icon" type="button" data-close aria-label="Close">✕</button></div>
    <ul class="mprl">${ms.map(m => `<li><button type="button" data-pm="${m.id}" class="${cnt[m.id] ? "" : "off"}">${medLogo(m)}<span>${esc(m.name)}</span><small>${cnt[m.id] ? cnt[m.id] + " report" + (cnt[m.id] === 1 ? "" : "s") : "no report"}</small></button></li>`).join("")}</ul>`, "mpop");
}
$("popHost").addEventListener("click", e => {
  const pop = e.target.closest(".mpop"); if (!pop) return;
  if (e.target.closest("[data-close]")) { e.stopPropagation(); closePop(); return; }
  const pg = e.target.closest("[data-pg]"); if (pg && mpop) { e.stopPropagation(); mediumPop(pop.dataset.mid, mpop.eid, mpop.rect, +pg.dataset.pg); return; }
  const pm = e.target.closest("[data-pm]"); if (pm && mpop) { e.stopPropagation(); mediumPop(pm.dataset.pm, mpop.eid, mpop.rect); }
});
let mbTab = "ueberblick", mbK = 0;
async function openMedien(tab, k) {
  const id = S.epId, mb = await loadMedien(id), DM = D.medien; if (!mb || !DM || S.epId !== id || S.view !== "folge") return;
  mbTab = tab || mbTab; mbK = k ?? (tab ? 0 : mbK);
  const cnt = medCnt(mb), list = DM.medien.filter(m => m.eigentum !== "analyse" || cnt[m.id]);
  const nMed = Object.keys(cnt).length, nAll = list.length, K = mb.kontraste;
  let body = "";
  if (mbTab === "ueberblick") {
    body = `<p class="lead"><b>${nMed} of ${nAll} Media</b> reported from ${shortDate(mb.zeitraum[0])} to ${shortDate(mb.zeitraum[1])} on the topic.</p>
      <p class="lead">${esc(mb.fazit)}</p>
      ${mb.blind ? `<section><h3>Blind spot</h3><p class="lead">${esc(mb.blind)}</p></section>` : ""}
      <div class="mbacts"><button type="button" class="btn primary" data-maplayer>${S.layers.medien ? "Hide on the map" : "Show on the map"}</button><button type="button" class="btn" data-method>Method</button></div>`;
  } else if (mbTab === "einordnung") {
    const COLS = [["left-wing", "left-wing"], ["mitte-links", "Centre-left"], ["mitte", "Centre"], ["mitte-rechts", "Centre-right"], ["right-wing", "right-wing"], [null, "not classi&shy;fied"]];
    const ROWS = [["staatlich", "state-controlled"], ["staatsnah", "staatsnah"], ["oeffentlich", "public broadcaster"], ["privat", "privat"], ["analyse", "Think tank, NGO"]].filter(([r]) => list.some(m => m.eigentum === r));
    body = `<div class="mgrid" role="group" aria-label="Media classification: political leaning against closeness to the state"><span class="ch axis"></span>${COLS.map(([, l]) => `<span class="ch">${l}</span>`).join("")}
      ${ROWS.map(([rk, rl]) => `<span class="rh">${rl}</span>${COLS.map(([ck]) => `<div class="cell${ck === null ? " ohne first" : ""}">${list.filter(m => m.eigentum === rk && (m.richtung || null) === ck).map(m => `<button type="button" class="${cnt[m.id] ? "" : "off"}" data-mid="${m.id}" aria-label="${esc(m.name)}, ${cnt[m.id] ? cnt[m.id] + " Reports" : "no report"}" title="${esc(m.name)}">${medLogo(m)}</button>`).join("")}</div>`).join("")}`).join("")}</div>
      <div class="mscale"><span>← left</span><span>right →</span></div>
      <p class="note">Tap an abbreviation for its reports. Pale: no report in the period.</p>`;
  } else {
    const k2 = Math.max(0, Math.min(K.length - 1, mbK)), kk = K[k2];
    body = !kk ? `<p class="lead">No comparison for this episode.</p>` : `<b class="kfrage">${esc(kk.frage)}</b><div class="kon plist">${kk.positionen.map(p => { const a = mb.artikel[p.a], m = medM(a.m); return `<div class="kpos"><span class="mbadge"><button type="button" class="mlink" data-mid="${m.id}">${medLogo(m)}${esc(m.name)}</button><span class="rest"> · ${esc(D.medien.eigentum[m.eigentum])}${m.richtung ? " · " + esc(D.medien.richtung[m.richtung]) : ""}</span></span><span>${esc(p.lesart)}</span><small>${a.link ? `<a href="${esc(a.link)}" target="_blank" rel="noopener">To the report: ${esc(a.title)}</a>` : `${esc(a.title)} (no link)`}</small></div>`; }).join("")}</div>
      ${K.length > 1 && !wide() ? `<div class="mpn"><button class="btn icon" type="button" data-k="${k2 - 1}" ${k2 === 0 ? "disabled" : ""} aria-label="Previous question">‹</button><span class="num">Question ${k2 + 1} / ${K.length}</span><button class="btn icon" type="button" data-k="${k2 + 1}" ${k2 === K.length - 1 ? "disabled" : ""} aria-label="Next question">›</button></div>` : ""}`;
  }
  openDrawer("medien", `<div class="dhead"><h2>Media view</h2>${closeBtn}</div>
    <div class="tabs" role="tablist">${[["ueberblick", "Overview"], ["einordnung", "Classification"], ["lesarten", "Readings"]].map(([t, l]) => `<button type="button" role="tab" data-tab="${t}" aria-selected="${t === mbTab}">${l}</button>`).join("")}</div>
    <div class="dbody" data-k="${Math.max(0, Math.min(K.length - 1, mbK))}" data-kn="${K.length}">${body}</div>`, "Media view");
  const dr = $("drawerHost").firstChild; dr.classList.add("mb");
  dr.addEventListener("click", e => {
    const t = e.target.closest("[data-tab]"); if (t) { openMedien(t.dataset.tab); return; }
    const kb = e.target.closest("button[data-k]"); if (kb) { openMedien("lesarten", +kb.dataset.k); return; }
    const mm = e.target.closest("[data-mid]"); if (mm) { e.stopPropagation(); mediumPop(mm.dataset.mid, id, mm.getBoundingClientRect()); return; }
    if (e.target.closest("[data-maplayer]")) { S.layers.medien = !S.layers.medien; medienMode(); if (!wide()) closeDrawer(); else openMedien("ueberblick"); return; }
    if (e.target.closest("[data-method]")) { e.stopPropagation(); showPop(e.target.closest("[data-method]").getBoundingClientRect(),
      `<span class="eyebrow">Method</span><span>${esc(DM.hinweis)}</span><small>Selection and readings: AI, only from the media's news feeds. The linked text is our own short description, not the outlet's headline${mb.nachtraeglich ? " and a later search (every result opened and checked)" : ""}. Spot-checked. The numbers show reports found, not the full extent. As of ${shortDate(mb.stand)}.</small>`, "mpop mmeth"); }
  });
}

// ---- Personen
const person = id => D.personen.find(p => p.id === id);
const initials = n => n.split(/\s+/).filter(w => /^[A-ZÄÖÜ]/.test(w)).map(w => w[0]).slice(0, 2).join("");
const avatar = (p, big) => { const im = p.image && D.bilder.images[p.image];
  return `<span class="av${big ? " big" : ""}" aria-hidden="true">${im ? `<img src="${im.thumb}" alt="" loading="lazy">` : esc(initials(p.name))}</span>`; };
const lastName = p => p.short || p.name.split(" ").slice(-1)[0];   // Kurzname, z. B. "Xi" statt "Jinping"
const scenePeople = (epId, scId) => D.personen.filter(p => p.scenes.some(([e, s]) => e === epId && s === scId));
function peopleRow(epId, scId) {
  const ps = scenePeople(epId, scId); if (!ps.length) return "";
  const chip = p => `<button type="button" class="pchip" data-person="${p.id}" aria-label="${esc(p.name)}, ${esc(p.role)}: open profile">${avatar(p)}<b>${esc(lastName(p))}</b></button>`;
  const shown = ps.length > 6 ? ps.slice(0, 5) : ps, rest = ps.length - shown.length;
  return `<div class="ppl"><span class="kind">People</span><div class="people">${shown.map(chip).join("")}${rest ? `<button type="button" class="pchip more" data-pmore="${epId}|${scId}" aria-label="${rest} more people"><span class="av" aria-hidden="true">+${rest}</span><b>weitere</b></button>` : ""}</div></div>`;
}
function openPerson(id) {
  const p = person(id); if (!p) return;
  const im = p.image && D.bilder.images[p.image], node = D.netz.nodes.find(n => n.id === id);
  const sc = p.scenes.map(([e, s]) => ({ e: D.serie.episodes.find(x => x.id === e), s: D.episodes[e]?.scenes.find(x => x.id === s) })).filter(a => a.e && a.s);
  openDrawer("person", `<div class="dhead"><span class="eyebrow">Person</span>${closeBtn}</div>
    <div class="dbody pprof">
      <div class="phead">${im ? `<button type="button" class="pport" data-img="${p.image}" aria-label="Enlarge photo: ${esc(p.name)}"><img src="${im.thumb}" alt="${esc(im.caption)}"></button>` : avatar(p, true)}
        <div><h2 class="h">${esc(p.name)}</h2><div class="prole"><b>${esc(p.role)}</b>${p.life ? `<span class="num">${esc(p.life)}</span>` : ""}</div></div></div>
      <p>${gloss(p.text)}</p>
      <section style="display:grid;gap:4px"><h3 class="h" style="margin:0;font-size:20px">Appears in</h3>
        <ul class="links">${sc.map(a => `<li><a href="#folge-${a.e.id}--${a.s.id}"><span class="d num">${shortDate(a.e.date)}</span><span>${esc(a.e.title)} · ${esc(a.s.title)}</span></a></li>`).join("")}</ul></section>
      ${node ? `<a class="btn" href="#netz-${node.id}" style="justify-self:start">In the network of actors</a>` : ""}
      ${im ? `<small class="credit">Photo: ${esc(im.credit)} · <a href="${esc(im.page)}" target="_blank" rel="noopener">${esc(im.license)}, Wikimedia Commons</a></small>` : ""}
    </div>`, "Person " + p.name, { id });
}
document.addEventListener("click", e => { const b = e.target.closest("[data-person]"); if (!b) return; e.preventDefault(); e.stopPropagation(); if (b.closest("#popHost")) closePop(); openPerson(b.dataset.person); });
document.addEventListener("click", e => { const b = e.target.closest("[data-pmore]"); if (!b) return; e.keepPop = true; const [ep, sc] = b.dataset.pmore.split("|");
  showPop(b.getBoundingClientRect(), `<span class="eyebrow">People in this scene</span><ul class="mprl">${scenePeople(ep, sc).map(p => `<li><button type="button" data-person="${p.id}">${avatar(p)}<span>${esc(p.name)}</span><small>${esc(p.role)}</small></button></li>`).join("")}</ul>`, "ppop"); });

// ---- Bild groß, mit Galerie (Pfeile, Tasten, Wischen)
function openImage(key, list) {
  list = (list && list.length ? list : [key]).filter(k => D.bilder.images[k]); if (!list.length) return;
  let i = Math.max(0, list.indexOf(key)), sx = null;
  const host = $("popHost"), n = list.length;
  const close = () => { host.innerHTML = ""; document.removeEventListener("keydown", onKey, true); };
  const go = d => { i = (i + d + n) % n; render(true); };
  function onKey(ev) {
    if (!host.querySelector(".lightbox")) { document.removeEventListener("keydown", onKey, true); return; }
    if (ev.key === "Escape") close(); else if (n > 1 && ev.key === "ArrowRight") go(1); else if (n > 1 && ev.key === "ArrowLeft") go(-1); else return;
    ev.preventDefault(); ev.stopPropagation();
  }
  function render(keepFocus) {
    const b = D.bilder.images[list[i]];
    host.innerHTML = `<div class="lightbox" role="dialog" aria-label="${n > 1 ? `Image ${i + 1} of ${n}` : "Image"}">
      <button class="btn icon x" type="button" data-close aria-label="Close">✕</button>
      ${n > 1 ? `<button class="btn icon lbnav prev" type="button" data-d="-1" aria-label="Previous image">‹</button><button class="btn icon lbnav next" type="button" data-d="1" aria-label="Next image">›</button>` : ""}
      <img src="${b.file}" alt="${esc(b.caption)}">
      <div class="cap">${n > 1 ? `<span class="lbn num">${i + 1} / ${n}</span>` : ""}<span>${esc(b.caption)}</span><small>Photo: ${esc(b.credit)} · <a href="${esc(b.page)}" target="_blank" rel="noopener">${esc(b.license)}, Wikimedia Commons</a></small></div></div>`;
    const lb = host.firstChild, img = lb.querySelector("img");
    lb.addEventListener("click", ev => { const d = ev.target.closest("[data-d]"); if (d) { go(+d.dataset.d); return; }
      if (ev.target === lb || ev.target.closest("[data-close]") || (ev.target === img && n === 1)) close(); });
    img.addEventListener("pointerdown", ev => { sx = ev.clientX; });
    img.addEventListener("pointerup", ev => { if (sx == null) return; const dx = ev.clientX - sx; sx = null; if (n > 1 && Math.abs(dx) > 40) go(dx < 0 ? 1 : -1); else if (n > 1) go(1); });
    (keepFocus && lb.querySelector(document.activeElement?.dataset?.d ? `[data-d="${document.activeElement.dataset.d}"]` : "[data-close]") || lb.querySelector("[data-close]")).focus();
  }
  document.removeEventListener("keydown", onKey, true); document.addEventListener("keydown", onKey, true);
  render();
}
document.addEventListener("click", e => { const b = e.target.closest("[data-img]"); if (b && b.dataset.img) { e.preventDefault(); openImage(b.dataset.img, b.dataset.gal ? b.dataset.gal.split(",") : null); } });

// ---- Glossar-Popover
document.addEventListener("click", e => {
  const b = e.target.closest(".gl");
  if (!b) { if (!e.keepPop && !e.target.closest(".pop") && !e.target.closest(".l-region")) { const p = document.querySelector("#popHost .pop"); if (p) p.remove(); } return; }
  e.stopPropagation();
  const t = D.glossar.terms.find(x => x.term === b.dataset.term); if (!t) return;
  const eps = (t.episodes || []).map(id => D.serie.episodes.find(e => e.id === id)).filter(Boolean);
  $("popHost").innerHTML = `<div class="pop panelbox" role="note"><span class="eyebrow">Glossary</span><b>${esc(t.term)}</b><span>${esc(t.text)}</span>
    ${eps.length ? `<small>Appears in: ${eps.map(e => `<a href="#folge-${e.id}">${esc(e.title)}</a>`).join(", ")}</small>` : ""}</div>`;
  const pop = $("popHost").firstChild, r = b.getBoundingClientRect(), m = $("main").getBoundingClientRect();
  let x = r.left - m.left, y = r.bottom - m.top + 8;
  x = Math.max(8, Math.min(m.width - pop.offsetWidth - 8, x));
  if (y + pop.offsetHeight > m.height - 8) y = r.top - m.top - pop.offsetHeight - 8;
  pop.style.left = x + "px"; pop.style.top = Math.max(8, y) + "px";
});

// =====================================================================  Seiten
function trackerView() {
  S.view = "tracker"; app.dataset.view = "tracker"; closeDrawer(true); closePop();
  const T2 = D.tracker, st = T2.statuses;
  const groups = D.serie.episodes.filter(e => T2.episodes[e.id]).map(e => {
    const g = T2.episodes[e.id];
    return `<section class="group panelbox"><header><h2>${esc(e.title)}</h2><a href="#folge-${e.id}" style="font-size:13px;color:var(--muted)">Episode of ${shortDate(e.date)}</a></header>
      ${g.scenarios.map((s, i) => `<div class="srow"><span class="n">${i + 1}</span><div><b>${esc(s.name)}</b><span>${esc(s.cond)}</span>${s.note ? `<span class="note">${esc(s.note)}</span>` : ""}</div><span class="pill ${s.status}">${esc(st[s.status])}</span></div>`).join("")}
      <div class="watch"><span class="eyebrow" style="border:0;padding:0;color:var(--research)">What to watch</span>${g.watch.map(w => `<span>${esc(w)}</span>`).join("")}</div></section>`;
  }).join("");
  const ev = T2.events.map(x => { const e = D.serie.episodes.find(y => y.id === x.episode);
    return `<li class="${x.future ? "future" : ""}"><span class="d num">${esc(x.date)}</span><a href="#folge-${x.episode}">${esc(x.text)}</a><small>${esc(x.source)}${e ? " · Episode “" + esc(e.title) + "«" : ""}</small></li>`; });
  const epLines = D.serie.episodes.map(e => ({ sort: e.date, html: `<li class="ep"><span class="d num">${shortDate(e.date)}</span><a href="#folge-${e.id}">Episode: ${esc(e.title)}</a><small class="num">${fmtTime(e.duration)} min</small></li>` }));
  const merged = [...T2.events.map((x, i) => ({ sort: x.sort, html: ev[i] })), ...epLines, ...D.serie.upcoming.map(u => ({ sort: u.date, html: `<li class="future"><span class="d num">${shortDate(u.date)}</span><span>${esc(u.label)}, first check of the scenarios</span><small>planned</small></li>` }))]
    .sort((a, b) => a.sort < b.sort ? -1 : a.sort > b.sort ? 1 : 0);
  $("pageview").innerHTML = `<div class="page">
    <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:20px;flex-wrap:wrap">
      <div><h1>What came of it?</h1><p class="lede">Every episode ends with scenarios. Later you will find here which of them came true.</p></div>
      <div class="pills">${Object.entries(st).map(([k, v]) => `<span class="pill ${k}">${esc(v)}</span>`).join("")}</div>
    </div>
    <div class="cols"><div style="display:grid;gap:16px;min-width:0">${groups}</div>
      <aside aria-label="Timeline of the series" style="display:grid;gap:12px"><h2 class="h" style="margin:0;font-size:26px">Timeline of the series</h2><ol class="timeline">${merged.map(m => m.html).join("")}</ol></aside></div>
  </div>`;
  $("pageview").scrollTop = 0;
}
function glossarView() {
  S.view = "glossar"; app.dataset.view = "glossar"; closeDrawer(true); closePop();
  const terms = [...D.glossar.terms].sort((a, b) => a.term.localeCompare(b.term, "en"));
  const cs = Object.entries(D.laender.countries).sort((a, b) => a[1].de.localeCompare(b[1].de, "en"));
  $("pageview").innerHTML = `<div class="page">
    <div><h1>Countries, people &amp; glossary</h1><p class="lede">Terms from the episodes, the people behind them and profiles of the countries that play a role in Weltlage.</p></div>
    ${D.personen.length ? `<section style="display:grid;gap:12px" id="personen"><h2 class="h" style="margin:0;font-size:26px">People</h2>
      <div class="pgrid">${[...D.personen].sort((a, b) => lastName(a).localeCompare(lastName(b), "en")).map(p => `<button type="button" class="pcard panelbox" data-person="${p.id}">${avatar(p)}<span><b>${esc(p.name)}</b><small>${esc(p.role)}${p.life ? ` · <span class="num">${esc(p.life)}</span>` : ""}</small></span></button>`).join("")}</div></section>` : ""}
    <div class="cols"><section style="display:grid;gap:12px;min-width:0"><h2 class="h" style="margin:0;font-size:26px">Glossary</h2>
      <div class="terms">${terms.map(t => `<article class="term panelbox" id="g-${slug(t.term)}"><h3>${esc(t.term)}</h3><p>${esc(t.text)}</p><small>Appears in: ${(t.episodes || []).map(id => { const e = D.serie.episodes.find(x => x.id === id); return e ? `<a href="#folge-${e.id}">${esc(e.title)}</a>` : ""; }).join(", ")}</small></article>`).join("")}</div></section>
      <aside style="display:grid;gap:10px"><h2 class="h" style="margin:0;font-size:26px">Countries</h2><ul class="clist">${cs.map(([n, c]) => `<li><a href="#land-${slug(c.de)}">${esc(c.de)}<small>${esc(c.capital)}</small></a></li>`).join("")}</ul>
        <p style="margin:0;font-size:13px;color:var(--muted)">${esc(D.laender.note)}</p></aside></div>
  </div>`;
  $("pageview").scrollTop = 0;
}

// =====================================================================  Chronik & Akteure
const STL = { gemeldet: "Reported", recherche: "Looked up", berechnet: "Calculated", hintergrund: "Background", einschaetzung: "Assessment" };
const epTitle = id => D.serie.episodes.find(e => e.id === id)?.title || id;
const sceneLink = (ep, sc) => `<a href="#folge-${esc(ep)}--${esc(sc)}">»${esc(epTitle(ep))}«</a>`;
const evLine = e => `<div class="ev"><span>${gloss(e.text)}</span><small><span class="badge b-${e.status}">${STL[e.status] || esc(e.status)}</span> ${esc(e.source)} · Episode ${sceneLink(e.episode, e.scene)}</small></div>`;
const chipRow = (label, key, opts, cur) => `<div class="row" role="group" aria-label="${label}"><span>${label}</span>${opts.map(([v, l]) => `<button type="button" class="chip" data-f="${key}" data-v="${esc(v)}" aria-pressed="${cur === v}">${esc(l)}</button>`).join("")}</div>`;
const epOpts = () => [["", "All episodes"], ...D.serie.episodes.map(e => [e.id, e.title])];
const sortD = (a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0;
S.cf = { ep: "", region: "" }; S.nf = { ep: "" }; S.nsel = null;
function hubHead(which) {
  return `<div style="display:flex;justify-content:space-between;align-items:flex-end;gap:14px 24px;flex-wrap:wrap">
    <div><h1>Timeline &amp; actors</h1><p class="lede">${which === "chronik" ? "What happened when, across all episodes. Every entry leads to its scene in the episode." : "Who with whom: states, alliances, groups and people from all episodes and how they relate to each other."}</p></div>
    <nav class="seg" aria-label="View"><a href="#chronik" ${which === "chronik" ? 'aria-current="page"' : ""}>Timeline</a><a href="#netz" ${which === "netz" ? 'aria-current="page"' : ""}>Network of actors</a></nav></div>`;
}

function chronikView(focus, keep) {
  const pv = $("pageview"), st = pv.scrollTop;
  S.view = "chronik"; app.dataset.view = "chronik"; closeDrawer(true); closePop();
  const all = D.chronik.events.map((e, i) => ({ ...e, i }));
  if (focus != null) S.cf = { ep: "", region: "" };
  const regions = [...new Set(all.map(e => e.region))];
  const list = all.filter(e => (!S.cf.ep || e.episode === S.cf.ep) && (!S.cf.region || e.region === S.cf.region)).sort(sortD);
  let html = "", lastY = null;
  for (const e of list) {
    const y = +e.d.slice(0, 4);
    if (y !== lastY) {
      if (lastY != null && y - lastY > 1) html += `<li class="gap" aria-hidden="true">${y - lastY} years later</li>`;
      html += `<li class="yr num">${y}</li>`; lastY = y;
    }
    html += `<li class="cev ${e.status}${e.future ? " future" : ""}" id="cev-${e.i}" data-i="${e.i}">
      <span class="d num">${esc(e.when)}${e.future ? " · planned" : ""}</span><h3>${esc(e.title)}</h3><p>${gloss(e.text)}</p>
      <div class="meta"><span class="badge b-${e.status}">${STL[e.status]}</span><span>${esc(e.place)}</span><span>${esc(e.source)}</span><span>Episode ${sceneLink(e.episode, e.scene)}</span></div></li>`;
  }
  pv.innerHTML = `<div class="page">${hubHead("chronik")}
    <div class="filters">${chipRow("Episode", "ep", epOpts(), S.cf.ep)}${chipRow("Region", "region", [["", "All regions"], ...regions.map(r => [r, r])], S.cf.region)}</div>
    <div class="cols"><ol class="chron" aria-label="Timeline">${html || `<li style="color:var(--muted)">No entries for this selection.</li>`}</ol>
      <aside class="cmap panelbox" aria-label="Places in the timeline"><svg id="cmap" role="img" aria-label="World map with the places of the entries"></svg>
        <small>Tap a point to jump to its entry. Red: reported, dashed: looked up, grey: background or planned.</small></aside></div></div>`;
  const W = 400, H = 196, proj = d3.geoEqualEarth().fitExtent([[4, 4], [W - 4, H - 4]], { type: "Sphere" }), path = d3.geoPath(proj);
  const g = d3.select("#cmap").attr("viewBox", `0 0 ${W} ${H}`);
  g.append("path").attr("class", "sph").attr("d", path({ type: "Sphere" }));
  g.append("path").attr("class", "land").attr("d", path(GL.land || D.landAll));
  g.selectAll("circle").data(list.filter(e => e.p)).join("circle")
    .attr("class", e => `dot ${e.status}${e.future ? " future" : ""}`).attr("r", 5).attr("data-i", e => e.i)
    .attr("cx", e => proj(e.p)[0]).attr("cy", e => proj(e.p)[1]).attr("tabindex", 0).attr("role", "button").attr("aria-label", e => `${e.title}, ${e.place}`)
    .on("click", (ev, e) => jumpChron(e.i)).on("keydown", (ev, e) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); jumpChron(e.i); } })
    .append("title").text(e => `${e.when}: ${e.title}`);
  pv.querySelector(".filters").onclick = ev => { const b = ev.target.closest("[data-f]"); if (!b) return; S.cf[b.dataset.f] = b.dataset.v; chronikView(undefined, true); };
  pv.querySelectorAll(".cev").forEach(li => {
    li.onmouseenter = () => markDot(li.dataset.i); li.onmouseleave = () => markDot(null);
  });
  pv.scrollTop = keep ? st : 0;
  if (focus != null && document.getElementById("cev-" + focus)) setTimeout(() => jumpChron(+focus, true), 60);
}
function markDot(i) { document.querySelectorAll("#cmap .dot").forEach(d => d.classList.toggle("on", d.dataset.i === String(i))); if (i != null) document.querySelector(`#cmap .dot[data-i="${i}"]`)?.parentNode.appendChild(document.querySelector(`#cmap .dot[data-i="${i}"]`)); }
function jumpChron(i, instant) {
  const li = document.getElementById("cev-" + i); if (!li) return;
  document.querySelectorAll(".cev.hl").forEach(x => x.classList.remove("hl"));
  li.classList.add("hl"); markDot(i);
  const pv = $("pageview"), top = li.getBoundingClientRect().top - pv.getBoundingClientRect().top + pv.scrollTop - (wide() ? pv.clientHeight / 2 - li.offsetHeight / 2 : 12);
  pv.scrollTo({ top: Math.max(0, top), behavior: reduce || instant ? "auto" : "smooth" });
}

const NKIND = { staat: "State", buendnis: "Alliance", person: "Person", gruppe: "Group" };
const nRad = n => n.kind === "person" ? (person(n.id)?.image ? 17 : 9) : n.kind === "staat" ? 11 + Math.min(n.deg, 8) * 1.6 : 13;
const lkSample = t => `<svg viewBox="0 0 26 8" aria-hidden="true"><path class="lk ${t}" d="M1 4H25"/></svg>`;
function relLabel(l, id) {
  const a = l.a === id, other = D.netz.nodes.find(n => n.id === (a ? l.b : l.a)), me = D.netz.nodes.find(n => n.id === id);
  const t = {
    abhaengig: a ? "depends on" : "important for",
    gehoert: a ? (me.kind === "person" ? "leads" : "belongs to") : (other.kind === "person" ? "led by" : "includes"),
    regelt: a ? "controls access for" : "access controlled by",
  }[l.type] || D.netz.types[l.type] || l.type;
  return { other, t };
}
function netzView(sel, keep) {
  const pv = $("pageview"), st = pv.scrollTop;
  S.view = "netz"; app.dataset.view = "netz"; closeDrawer(true); closePop();
  if (!keep) S.nsel = sel ? { n: sel } : null;
  const N = D.netz, f = S.nf.ep;
  const links = N.links.map(l => ({ ...l, ev: l.ev.filter(e => !f || e.episode === f) })).filter(l => l.ev.length).map((l, k) => ({ ...l, k, source: l.a, target: l.b }));
  const used = new Set(links.flatMap(l => [l.a, l.b]));
  const nodes = N.nodes.filter(n => used.has(n.id)).map(n => ({ ...n, deg: links.filter(l => l.a === n.id || l.b === n.id).length }));
  if (S.nsel?.n && !used.has(S.nsel.n)) S.nsel = null;
  const w = wide(), lf = w ? 4.2 : 6;
  const sim = d3.forceSimulation(nodes)
    .force("link", d3.forceLink(links).id(d => d.id).distance(l => (l.type === "gehoert" ? 62 : 125) * (w ? 1 : .72)).strength(l => l.type === "gehoert" ? .9 : .45))
    .force("charge", d3.forceManyBody().strength(w ? -560 : -300))
    .force("x", d3.forceX(0).strength(w ? .05 : .22)).force("y", d3.forceY(0).strength(w ? .12 : .03))
    .force("collide", d3.forceCollide(n => Math.max(nRad(n) + 24, n.label.length * lf)).iterations(3)).stop();
  for (let i = 0; i < 420; i++) sim.tick();
  const box = () => [d3.min(nodes, n => n.x - Math.max(nRad(n), n.label.length * lf)), d3.max(nodes, n => n.x + Math.max(nRad(n), n.label.length * lf)), d3.min(nodes, n => n.y - nRad(n) * 1.2), d3.max(nodes, n => n.y + nRad(n) * 1.15 + 20)];
  // Handy: hochkant drehen, wenn das Netz breiter als hoch ist, damit die Schrift lesbar bleibt
  let bx = box();
  if (!w && bx[1] - bx[0] > bx[3] - bx[2]) { nodes.forEach(n => { [n.x, n.y] = [n.y, n.x]; }); const b2 = box(); if (b2[1] - b2[0] < bx[1] - bx[0]) bx = b2; else nodes.forEach(n => { [n.x, n.y] = [n.y, n.x]; }); }
  const pad = 16, x0 = bx[0] - pad, x1 = bx[1] + pad, y0 = bx[2] - pad, y1 = bx[3] + pad;
  const seg = l => { const s = l.source, t = l.target, dx = t.x - s.x, dy = t.y - s.y, d = Math.hypot(dx, dy) || 1, rs = nRad(s) + 2, rt = nRad(t) + (l.type === "abhaengig" ? 4 : 2);
    return `M${(s.x + dx / d * rs).toFixed(1)},${(s.y + dy / d * rs).toFixed(1)}L${(t.x - dx / d * rt).toFixed(1)},${(t.y - dy / d * rt).toFixed(1)}`; };
  const shape = n => { const r = nRad(n);
    if (n.kind === "buendnis") return `<rect class="sh" x="${-r * 1.25}" y="${-r * .8}" width="${r * 2.5}" height="${r * 1.6}" rx="5"/>`;
    if (n.kind === "gruppe") return `<path class="sh" d="M0,${-r * 1.15}L${r * 1.15},0L0,${r * 1.15}L${-r * 1.15},0Z"/>`;
    const pp = n.kind === "person" && person(n.id), im = pp && pp.image && D.bilder.images[pp.image];
    if (im) return `<clipPath id="cp-${n.id}"><circle r="${r}"/></clipPath><circle class="sh" r="${r}"/><image href="${im.thumb}" x="${-r}" y="${-r}" width="${r * 2}" height="${r * 2}" clip-path="url(#cp-${n.id})" preserveAspectRatio="xMidYMin slice"/><circle class="ring" r="${r}"/>`;
    return `<circle class="sh" r="${r}"/>`; };
  pv.innerHTML = `<div class="page">${hubHead("netz")}
    <div class="filters">${chipRow("Episode", "ep", epOpts(), f)}</div>
    <div class="cols"><div style="display:grid;gap:10px;min-width:0">
      <div class="netwrap panelbox"><svg class="net" id="net" viewBox="${x0.toFixed(0)} ${y0.toFixed(0)} ${(x1 - x0).toFixed(0)} ${(y1 - y0).toFixed(0)}" role="group" aria-label="Network of actors">
        <defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="11" markerHeight="11" orient="auto"><path d="M0,0L10,5L0,10z" style="fill:var(--brics)"/></marker></defs>
        <g>${links.map(l => `<path class="lk ${l.type}" data-k="${l.k}" d="${seg(l)}"${l.type === "abhaengig" ? ' marker-end="url(#arr)"' : ""}/>`).join("")}</g>
        <g>${links.map(l => `<path class="hitl" data-k="${l.k}" d="${seg(l)}"><title>${esc(l.source.label)} – ${esc(l.target.label)}: ${esc(N.types[l.type] || l.type)}</title></path>`).join("")}</g>
        <g>${nodes.map(n => `<g class="nd ${n.kind}" data-n="${n.id}" transform="translate(${n.x.toFixed(1)},${n.y.toFixed(1)})" tabindex="0" role="button" aria-label="${esc(n.label)}, ${NKIND[n.kind]}, ${n.deg} relations">${shape(n)}<text y="${nRad(n) * (n.kind === "gruppe" ? 1.15 : 1) + 15}">${esc(n.label)}</text></g>`).join("")}</g>
      </svg></div>
      <div class="nlegend">${Object.entries(N.types).filter(([t]) => links.some(l => l.type === t)).map(([t, l]) => `<span>${lkSample(t)}${esc(l)}</span>`).join("")}</div>
    </div><aside class="npanel panelbox" id="npanel" aria-live="polite"></aside></div></div>`;
  const svgN = $("net");
  const pick = (v) => { S.nsel = v; applyNet(links, nodes); if (v && !wide()) $("npanel").scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest" }); };
  svgN.onclick = ev => { const nd = ev.target.closest(".nd"), hl = ev.target.closest(".hitl");
    if (nd) pick(S.nsel?.n === nd.dataset.n ? null : { n: nd.dataset.n }); else if (hl) pick({ k: +hl.dataset.k }); else pick(null); };
  svgN.onkeydown = ev => { const nd = ev.target.closest(".nd"); if (nd && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); pick({ n: nd.dataset.n }); } };
  $("npanel").onclick = ev => { const b = ev.target.closest("[data-n]"); if (b) { pick({ n: b.dataset.n }); return; } const k = ev.target.closest("[data-k]"); if (k) pick({ k: +k.dataset.k }); if (ev.target.closest("[data-clear]")) pick(null); };
  pv.querySelector(".filters").onclick = ev => { const b = ev.target.closest("[data-f]"); if (!b) return; S.nf[b.dataset.f] = b.dataset.v; netzView(undefined, true); };
  applyNet(links, nodes);
  pv.scrollTop = keep ? st : 0;
}
function applyNet(links, nodes) {
  const N = D.netz, sel = S.nsel, svgN = $("net");
  let on = null, lon = null;
  if (sel?.n) { lon = new Set(links.filter(l => l.a === sel.n || l.b === sel.n).map(l => l.k)); on = new Set([sel.n, ...links.filter(l => lon.has(l.k)).flatMap(l => [l.a, l.b])]); }
  if (sel?.k != null) { const l = links.find(x => x.k === sel.k); lon = new Set([l.k]); on = new Set([l.a, l.b]); }
  svgN.classList.toggle("sel", !!on);
  svgN.querySelectorAll(".nd").forEach(g => { g.classList.toggle("dim", !!on && !on.has(g.dataset.n)); g.classList.toggle("on", sel?.n === g.dataset.n); });
  svgN.querySelectorAll(".lk").forEach(p => { p.classList.toggle("dim", !!lon && !lon.has(+p.dataset.k)); p.classList.toggle("on", !!lon && lon.has(+p.dataset.k)); });
  const P2 = $("npanel");
  if (sel?.n) {
    const n = nodes.find(x => x.id === sel.n), c = n.land && D.laender.countries[n.land];
    const rels = links.filter(l => l.a === n.id || l.b === n.id).sort((a, b) => b.ev.length - a.ev.length);
    const pp = n.kind === "person" && person(n.id);
    P2.innerHTML = `<span class="kind">${NKIND[n.kind]} · ${rels.length} relation${rels.length === 1 ? "" : "s"}</span>${pp ? `<div class="nperson">${avatar(pp)}<div style="display:grid;gap:4px"><h2>${esc(n.label)}</h2><small>${esc(pp.role)}</small></div></div>` : `<h2>${esc(n.label)}</h2>`}
      ${pp ? `<div class="acts"><button type="button" class="btn" data-person="${pp.id}">Profile</button></div>` : ""}
      ${c || n.term ? `<div class="acts">${c ? `<a class="btn" href="#land-${slug(c.de)}">Country profile</a>` : ""}${n.term ? `<button type="button" class="btn gl" data-term="${esc(n.term)}" style="text-decoration:none;color:var(--ink);padding:0 14px;border:1px solid var(--rule);font-weight:600">In the glossary</button>` : ""}</div>` : ""}
      <div>${rels.map(l => { const { other, t } = relLabel(l, n.id); return `<section class="rel"><header>${lkSample(l.type)}<span class="ty">${esc(t)}</span><button type="button" data-n="${other.id}">${esc(other.label)}</button></header>${l.ev.map(evLine).join("")}</section>`; }).join("")}</div>
      <button type="button" class="btn" data-clear style="justify-self:start">Clear selection</button>`;
  } else if (sel?.k != null) {
    const l = links.find(x => x.k === sel.k);
    P2.innerHTML = `<span class="kind">${lkSample(l.type)} ${esc(N.types[l.type] || l.type)}</span><h2>${esc(l.source.label)} – ${esc(l.target.label)}</h2>
      <section class="rel">${l.ev.map(evLine).join("")}</section>
      <div class="acts"><button type="button" class="btn" data-n="${l.a}">${esc(l.source.label)}</button><button type="button" class="btn" data-n="${l.b}">${esc(l.target.label)}</button></div>`;
  } else {
    const top = [...nodes].sort((a, b) => b.deg - a.deg).slice(0, 6);
    P2.innerHTML = `<span class="kind">${nodes.length} Actors · ${links.length} relations</span><h2>Who with whom</h2>
      <p style="margin:0;line-height:1.45;color:var(--muted)">Tap an actor or a line. Every relation is backed by a report or research from an episode.</p>
      <div class="nlegend" style="display:grid;gap:6px"><span><svg viewBox="0 0 26 20" style="height:20px"><circle cx="13" cy="10" r="8" fill="var(--land-focus)" stroke="var(--ink)" stroke-width="1.5"/></svg>State, larger with more relations</span>
        <span><svg viewBox="0 0 26 20" style="height:20px"><rect x="3" y="4" width="20" height="12" rx="4" fill="var(--panel)" stroke="var(--nato)" stroke-width="2"/></svg>Alliance</span>
        <span><svg viewBox="0 0 26 20" style="height:20px"><path d="M13,1L22,10L13,19L4,10Z" fill="var(--land-ru)" stroke="var(--route)" stroke-width="1.5"/></svg>Group</span>
        <span><svg viewBox="0 0 26 20" style="height:20px"><circle cx="13" cy="10" r="7" fill="var(--panel)" stroke="var(--ink)" stroke-width="2.5"/></svg>Person</span></div>
      <div style="display:grid;gap:4px"><span class="kind">Most relations</span><ul class="toplist">${top.map(n => `<li><button type="button" data-n="${n.id}">${esc(n.label)}<small>${n.deg}</small></button></li>`).join("")}</ul></div>`;
  }
}

// =====================================================================  Intro-Erde
const EPCOL = ["event", "research", "nato", "eu", "brics", "route"];
const Erde = (() => {
  const el = $("erde"), cv = $("erdeCv"), c = cv.getContext("2d"), box = $("erdeGlobe");
  const op = d3.geoOrthographic().clipAngle(90), gp = d3.geoPath(op, c);
  let rot = [-20, -38, 0], vel = [0, 0], timer = null, idleAt = 0, fly = null, sel = null, selPt = null, pts = [], arcs = [], focusSet = new Set(), W = 0, H = 0, R = 0, dpr = 1, last = 0, drag = null, ro = null, back = null;
  const col = i => colors[EPCOL[i % EPCOL.length]];
  const clampLat = v => Math.max(-75, Math.min(75, v));
  function data() {
    pts = []; arcs = [];
    D.serie.episodes.forEach((e, i) => {
      (e.map || []).forEach(m => pts.push({ id: e.id, i, p: [m[0], m[1]], label: m[2] }));
      if ((e.map || []).length > 1) arcs.push({ id: e.id, i, g: { type: "LineString", coordinates: e.map.map(m => [m[0], m[1]]) } });
    });
    focusSet = new Set(Object.values(D.episodes).flatMap(ep => ep.scenes.flatMap(s => Object.values(s.focus || {}).flat())));
    focusFeats = (GL.countries || []).filter(f => focusSet.has(f.properties.name));
  }
  // Leistung: Grundbild (Meer, Land, Grenzen, Bögen) in einem Zwischenbild, nur neu bei Drehung, Auswahl oder Größe.
  // Land als ein Umriss, nur hervorgehobene Länder einzeln; Glanz und Schatten einmal je Größe; Pixeldichte gedeckelt.
  // op0: gleiche Ansicht ohne adaptive Kurvenverfeinerung (110m-Umrisse sind dicht genug), op mit Verfeinerung nur für Großkreisbögen
  const op0 = d3.geoOrthographic().clipAngle(90).precision(0);
  const base = document.createElement("canvas"), bc = base.getContext("2d"), bgp = d3.geoPath(op0, bc), bgpArc = d3.geoPath(op, bc);
  let baseKey = "", deco = null, focusFeats = [], dprCap = 1.5, frames = 0, ema = 16, fpsOn = false, fpsAt = 0, fpsN = 0, fpsTxt = "", fpsTxt2 = "", drawSum = 0, drawMax = 0, gapMax = 0, blocked = 0, lto = null;
  let LEVELS = [1.5, 1, .75];   // Auflösungsstufen; unter 30 FPS geht es eine Stufe nach unten
  // WebGL: Karte einmal als Textur (plattkarte), die Grafikkarte projiziert sie pro Pixel auf die Kugel.
  // Kosten je Bild unabhängig von der Zahl der Umrisse; ohne WebGL 2 bleibt der 2D-Weg.
  const glc = $("erdeGl"); let G = null;
  const FS = `#version 300 es
precision highp float;
uniform vec2 c; uniform float R; uniform vec2 rot; uniform vec3 sea; uniform sampler2D tex;
out vec4 o;
const float PI = 3.14159265;
void main() {
  vec2 p = (gl_FragCoord.xy - c) / R;
  float r = length(p), aa = 1.2 / R;
  float g = .16 * clamp((1.16 - r) / .2, 0., 1.);
  vec4 outer = vec4(sea * g, g);
  if (r > 1. + aa) { o = outer; return; }
  float z = sqrt(max(0., 1. - r * r)), cp = cos(rot.y), sp = sin(rot.y);
  float x = z * cp + p.y * sp, zz = -z * sp + p.y * cp;
  float lon = atan(p.x, x) - rot.x, lat = asin(clamp(zz, -1., 1.));
  float s = lon / (2. * PI) + .5, t = .5 - lat / PI;
  float sA = fract(s), sB = fract(s + .5) - .5;
  vec2 gA = vec2(dFdx(sA), dFdy(sA)), gB = vec2(dFdx(sB), dFdy(sB));
  bool useA = dot(gA, gA) <= dot(gB, gB);
  float ss = useA ? sA : sB; vec2 gs = useA ? gA : gB;
  vec3 col = textureGrad(tex, vec2(ss, t), vec2(gs.x, dFdx(t)), vec2(gs.y, dFdy(t))).rgb;
  col *= 1. - .16 * smoothstep(.1, 1.3, length(p - vec2(-.35, .4)));
  float a = clamp((1. + aa - r) / (2. * aa), 0., 1.);
  o = mix(outer, vec4(col, 1.), a);
}`;
  function glInit() {
    if (G !== null) return G;
    G = false;
    const gl = glc.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) { glc.hidden = true; return G; }
    try {
      const sh = (t, src) => { const x = gl.createShader(t); gl.shaderSource(x, src); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
      const pr = gl.createProgram();
      gl.attachShader(pr, sh(gl.VERTEX_SHADER, "#version 300 es\nin vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }"));
      gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
      gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const la = gl.getAttribLocation(pr, "a"); gl.enableVertexAttribArray(la); gl.vertexAttribPointer(la, 2, gl.FLOAT, false, 0, 0);
      const u = {}; ["c", "R", "rot", "sea", "tex"].forEach(n => u[n] = gl.getUniformLocation(pr, n));
      const tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(u.tex, 0);
      G = { gl, u, tex, key: "", an: gl.getExtension("EXT_texture_filter_anisotropic") };
      glc.addEventListener("webglcontextlost", e => { e.preventDefault(); G = false; glc.hidden = true; LEVELS = [1.5, 1, .75]; dprCap = LEVELS[0]; size(); if (!el.hidden) draw(performance.now()); });
      glc.hidden = false;
    } catch (x) { console.warn("Globe: WebGL not available", x); G = false; glc.hidden = true; }
    return G;
  }
  function glTexture() {
    const TW = R * dpr * 2 * Math.PI > 2600 ? 4096 : 2048, gl = G.gl;
    const key = TW + "," + !!GL.land + colors.sea + colors.land + colors["land-focus"] + colors.border + colors.coast + focusFeats.length;
    if (key === G.key) return; G.key = key;
    const k = document.createElement("canvas"); k.width = TW; k.height = TW / 2;
    const x = k.getContext("2d"), pe = d3.geoEquirectangular().scale(TW / (2 * Math.PI)).translate([TW / 2, TW / 4]).precision(.3), tp = d3.geoPath(pe, x), lw = TW / 4096;
    x.fillStyle = colors.sea; x.fillRect(0, 0, TW, TW / 2);
    x.beginPath(); tp(GL.grat); x.globalAlpha = .22; x.strokeStyle = colors.coast; x.lineWidth = .9 * lw; x.stroke(); x.globalAlpha = 1;
    const land = new Path2D(); d3.geoPath(pe, land)(GL.land || D.landAll);
    x.fillStyle = colors.land; x.fill(land);
    if (focusFeats.length) { x.beginPath(); tp({ type: "FeatureCollection", features: focusFeats }); x.fillStyle = colors["land-focus"]; x.fill(); }
    x.beginPath(); tp(GL.borders || D.borderMesh); x.strokeStyle = colors.border; x.lineWidth = 1.05 * lw; x.stroke();
    x.strokeStyle = colors.coast; x.lineWidth = 1.05 * lw; x.stroke(land);
    gl.bindTexture(gl.TEXTURE_2D, G.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, k);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (G.an) gl.texParameterf(gl.TEXTURE_2D, G.an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(G.an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    gl.generateMipmap(gl.TEXTURE_2D);
  }
  function glDraw() {
    const gl = G.gl, u = G.u, [cx, cy] = op.translate(), sc = d3.rgb(colors.sea);
    glTexture();
    gl.viewport(0, 0, glc.width, glc.height);
    gl.uniform2f(u.c, cx * dpr, glc.height - cy * dpr); gl.uniform1f(u.R, R * dpr);
    gl.uniform2f(u.rot, rot[0] * Math.PI / 180, rot[1] * Math.PI / 180); gl.uniform3f(u.sea, sc.r / 255, sc.g / 255, sc.b / 255);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  function drawArcs(x, path) {
    x.setLineDash([5, 4]);
    for (const a of arcs) {
      x.beginPath(); path(a.g); x.strokeStyle = col(a.i); x.lineWidth = sel === a.id ? 2.6 : 1.6;
      x.globalAlpha = !sel || sel === a.id ? .95 : .3; x.stroke();
    }
    x.setLineDash([]); x.globalAlpha = 1;
  }
  const widths = {};
  function size() {
    const r = box.getBoundingClientRect(); if (!r.width) return;
    dpr = Math.min(dprCap, devicePixelRatio || 1); W = r.width; H = r.height;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    if (G) { glc.width = cv.width; glc.height = cv.height; base.width = base.height = 1; } else { base.width = cv.width; base.height = cv.height; }
    R = Math.max(60, Math.min(W, H) / 2 - (wide() ? 40 : 18));
    op.translate([W / 2, H / 2 + (wide() ? 0 : 6)]).scale(R);
    deco = null; baseKey = "";
  }
  function decor() {
    const [cx, cy] = op.translate(), mk = () => { const k = document.createElement("canvas"); k.width = cv.width; k.height = cv.height; const x = k.getContext("2d"); x.setTransform(dpr, 0, 0, dpr, 0, 0); return [k, x]; };
    const [g, gx] = mk(), gl = gx.createRadialGradient(cx, cy, R * .96, cx, cy, R * 1.16);
    gl.addColorStop(0, d3.color(colors.sea).copy({ opacity: .16 }) + ""); gl.addColorStop(1, d3.color(colors.sea).copy({ opacity: 0 }) + "");
    gx.fillStyle = gl; gx.beginPath(); gx.arc(cx, cy, R * 1.16, 0, 7); gx.fill();
    gx.beginPath(); gx.arc(cx, cy, R, 0, 7); gx.fillStyle = colors.sea; gx.fill();
    const [h, hx] = mk(), sh = hx.createRadialGradient(cx - R * .35, cy - R * .4, R * .1, cx, cy, R);
    sh.addColorStop(0, "rgba(255,255,255,0)"); sh.addColorStop(1, "rgba(0,0,0,.16)");
    hx.beginPath(); hx.arc(cx, cy, R, 0, 7); hx.fillStyle = sh; hx.fill();
    deco = { glow: g, shade: h, theme: colors.sea + colors.land };
  }
  function drawBase() {
    const key = rot[0].toFixed(2) + "," + rot[1].toFixed(2) + "," + sel + "," + colors.land + colors.sea;
    if (key === baseKey) return; baseKey = key;
    if (!deco || deco.theme !== colors.sea + colors.land) decor();
    op.rotate(rot); op0.rotate(rot).translate(op.translate()).scale(R);
    bc.setTransform(1, 0, 0, 1, 0, 0); bc.clearRect(0, 0, base.width, base.height); bc.drawImage(deco.glow, 0, 0);
    bc.setTransform(dpr, 0, 0, dpr, 0, 0);
    bc.beginPath(); bgp(GL.grat); bc.globalAlpha = .22; bc.strokeStyle = colors.coast; bc.lineWidth = .6; bc.stroke(); bc.globalAlpha = 1;
    const land = new Path2D(); d3.geoPath(op0, land)(GL.land || D.landAll);
    bc.fillStyle = colors.land; bc.fill(land);
    if (focusFeats.length) { bc.beginPath(); bgp({ type: "FeatureCollection", features: focusFeats }); bc.fillStyle = colors["land-focus"]; bc.fill(); }
    bc.beginPath(); bgp(GL.borders || D.borderMesh); bc.strokeStyle = colors.border; bc.lineWidth = .7; bc.stroke();
    bc.strokeStyle = colors.coast; bc.lineWidth = .7; bc.stroke(land);
    bc.setTransform(1, 0, 0, 1, 0, 0); bc.drawImage(deco.shade, 0, 0); bc.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawArcs(bc, bgpArc);
  }
  function draw(now) {
    if (!W) return;
    const t0 = performance.now();
    if (G) {
      op.rotate(rot); glDraw();
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); c.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawArcs(c, gp);
    } else {
      drawBase(); op.rotate(rot);
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); c.drawImage(base, 0, 0);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    const center = [-rot[0], -rot[1]], vis = [];
    for (const q of pts) { q.vis = d3.geoDistance(q.p, center) < Math.PI / 2 - .03; if (q.vis) { [q.x, q.y] = op(q.p); vis.push(q); } }
    for (const q of vis) {
      const on = sel === q.id, r = on ? 6.5 : 5;
      if (on && !reduce) { const ph = (now / 1400) % 1; c.beginPath(); c.arc(q.x, q.y, r + ph * 18, 0, 7); c.globalAlpha = (1 - ph) * .7; c.strokeStyle = col(q.i); c.lineWidth = 2; c.stroke(); }
      c.globalAlpha = !sel || on ? 1 : .45;
      c.beginPath(); c.arc(q.x, q.y, r, 0, 7); c.fillStyle = col(q.i); c.fill(); c.lineWidth = 2; c.strokeStyle = colors.halo; c.stroke();
      c.globalAlpha = 1;
    }
    const placed = [], fs = wide() ? 13 : 12;
    c.textBaseline = "middle"; c.lineJoin = "round";
    for (const q of [...vis].sort((a, b) => (b.id === sel) - (a.id === sel))) {
      if (sel && q.id !== sel && !wide()) continue;
      c.font = `${q.id === sel ? 700 : 600} ${fs}px 'Source Sans 3', 'Segoe UI', sans-serif`;
      const tw = widths[c.font + q.label] ??= c.measureText(q.label).width, left = q.x + 10 + tw < W - 6, x = left ? q.x + 10 : q.x - 10;
      const b = left ? [x, q.y - 9, x + tw, q.y + 9] : [x - tw, q.y - 9, x, q.y + 9];
      if (placed.some(p => b[0] < p[2] && b[2] > p[0] && b[1] < p[3] && b[3] > p[1])) continue;
      placed.push(b); c.textAlign = left ? "left" : "right";
      c.strokeStyle = colors.halo; c.lineWidth = 3.5; c.strokeText(q.label, x, q.y); c.fillStyle = colors.ink; c.fillText(q.label, x, q.y);
    }
    if (fpsOn) {
      // Messanzeige (Taste F): Bilder pro Sekunde, Zeichenzeit, längste Pause, vom Browser blockierte Zeit
      const d = performance.now() - t0; fpsN++; drawSum += d; drawMax = Math.max(drawMax, d); gapMax = Math.max(gapMax, now - (fpsLast || now)); fpsLast = now;
      if (now - fpsAt >= 1000) {
        const s = (now - fpsAt) / 1000, r1 = x => Math.round(x * 10) / 10;
        fpsTxt = `${Math.round(fpsN / s)} FPS · drawing ${r1(drawSum / fpsN)} ms (max ${r1(drawMax)}) · longest pause ${Math.round(gapMax)} ms`;
        fpsTxt2 = `${G ? "WebGL" : "2D"} · resolution ${dpr}× · image ${cv.width}×${cv.height} · window ${innerWidth}×${innerHeight} @${devicePixelRatio} · blocked ${lto ? Math.round(blocked / s) + " ms/s" : "–"}`;
        fpsN = 0; fpsAt = now; drawSum = drawMax = gapMax = blocked = 0;
      }
      c.font = "700 12px 'Source Sans 3', 'Segoe UI', sans-serif"; c.textAlign = "left"; c.textBaseline = "top"; c.strokeStyle = colors.halo; c.lineWidth = 3.5; c.fillStyle = colors.ink;
      [fpsTxt || "Measuring FPS …", fpsTxt2].forEach((t, i) => { if (t) { c.strokeText(t, 12, 12 + i * 17); c.fillText(t, 12, 12 + i * 17); } });
    }
  }
  let fpsLast = 0;
  function fpsToggle() {
    fpsOn = !fpsOn; fpsAt = performance.now(); fpsN = 0; fpsTxt = fpsTxt2 = ""; drawSum = drawMax = gapMax = blocked = 0; fpsLast = 0;
    if (fpsOn && !lto && window.PerformanceObserver) try { lto = new PerformanceObserver(l => { for (const e of l.getEntries()) blocked += e.duration; }); lto.observe({ type: "longtask" }); } catch (x) { lto = null; }
    if (!fpsOn && lto) { lto.disconnect(); lto = null; }
    if (!timer) draw(performance.now());
  }
  function tick() {
    const now = performance.now(), dt = Math.min(64, now - (last || now)); last = now;
    if (fly) { const u = Math.min(1, (now - fly.t0) / fly.dur), p = fly.ip(d3.easeCubicInOut(u)); rot = [-p[0], -p[1], 0]; if (u >= 1) fly = null; }
    else if (!drag) {
      if (Math.abs(vel[0]) + Math.abs(vel[1]) > .002) { rot[0] += vel[0] * dt; rot[1] = clampLat(rot[1] + vel[1] * dt); vel = vel.map(v => v * Math.pow(.93, dt / 16)); }
      else if (!reduce && !sel && now - idleAt > 2500) rot[0] += dt * .006;
    }
    // echte Bildrate messen, solange sich die Erde bewegt; unter ca. 30 FPS Auflösung eine Stufe senken
    const moving = !!(fly || drag || Math.abs(vel[0]) + Math.abs(vel[1]) > .002 || (!reduce && !sel && now - idleAt > 2500));
    if (moving && dt > 0 && !document.hidden) {
      ema = ema * .9 + dt * .1;
      if (++frames > 24 && ema > 30) { const i = LEVELS.findIndex(l => l < dpr - .01); if (i >= 0) { dprCap = LEVELS[i]; size(); } frames = 0; ema = 16; }
    } else frames = 0;
    draw(now);
  }
  function flyTo(p) {
    const tgt = [p[0], clampLat(p[1] * .85)];
    if (reduce) { rot = [-tgt[0], -tgt[1], 0]; return; }
    fly = { t0: performance.now(), dur: 1100, ip: d3.geoInterpolate([-rot[0], -rot[1]], tgt) };
  }
  function list() {
    $("erdeEps").innerHTML = D.serie.episodes.map((e, i) => `<li class="${sel === e.id ? "on" : ""}">
      <button type="button" class="erde-ep" data-id="${e.id}" aria-expanded="${sel === e.id}"><i style="background:var(--${EPCOL[i % EPCOL.length]})"></i>
        <span><small class="num">Week ${esc(e.kw.split("KW")[1])} · ${shortDate(e.date)}</small><b>${esc(e.title)}</b><small>${esc(e.places)}</small></span></button>
      ${sel === e.id ? `<div class="erde-more"><p>${esc(e.teaser)}</p><a class="btn primary" href="#folge-${e.id}" data-open="${e.id}"><svg width="11" height="11" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 1.5v11l9-5.5z" fill="currentColor"/></svg>Open episode</a></div>` : ""}</li>`).join("");
    fitEps(true);
  }
  // Laptop: Folgen blättern statt scrollen; die gewählte Folge bleibt auf der sichtbaren Seite
  function fitEps(jump) {
    const bx = $("erdeBox"); if (!wide() || el.hidden) { bx.querySelector(".pgnav")?.remove(); bx.classList.remove("paged"); [...$("erdeEps").children].forEach(l => l.style.display = ""); return; }
    let pg = +bx.dataset.pg || 0, r = paginate(bx, { start: pg });
    if (r && jump && sel) for (let i = 0; i < r.pages; i++) { paginate(bx, { start: i }); if ($("erdeEps").querySelector("li.on")?.offsetHeight) break; }
  }
  function select(id, pt) {
    sel = id; selPt = pt || null; list();
    if (!id) return;
    const e = D.serie.episodes.find(x => x.id === id);
    flyTo(pt || d3.geoCentroid({ type: "MultiPoint", coordinates: e.map.map(m => [m[0], m[1]]) }));
    ($("erdeEps").querySelector(".erde-more") || $("erdeEps").querySelector(".on"))?.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
  }
  function sceneFor(id, p) {
    const ep = D.episodes[id]; if (!ep || !p) return "";
    const key = Object.keys(ep.points).find(k => Math.abs(ep.points[k][0] - p[0]) < .05 && Math.abs(ep.points[k][1] - p[1]) < .05);
    return ep.scenes.find(s => s.items.some(it => it.p === key))?.id || "";
  }
  const xy = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener("pointerdown", e => { try { cv.setPointerCapture(e.pointerId); } catch (x) {} drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), moved: false }; vel = [0, 0]; fly = null; $("erdeHint").classList.add("off"); });
  cv.addEventListener("pointermove", e => {
    if (!drag) { const [x, y] = xy(e); cv.style.cursor = pts.some(q => q.vis && Math.hypot(q.x - x, q.y - y) < 16) ? "pointer" : "grab"; return; }
    const k = 57.3 / R, dx = e.clientX - drag.x, dy = e.clientY - drag.y, now = performance.now(), dtt = Math.max(8, now - drag.t);
    rot[0] += dx * k; rot[1] = clampLat(rot[1] - dy * k); vel = [dx * k / dtt, -dy * k / dtt];
    drag.x = e.clientX; drag.y = e.clientY; drag.t = now;
    if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 6) drag.moved = true;
  });
  const up = e => {
    const d = drag; drag = null; idleAt = performance.now(); if (!d) return;
    if (!d.moved) { vel = [0, 0]; const [x, y] = xy(e); const hitq = pts.filter(q => q.vis).map(q => [q, Math.hypot(q.x - x, q.y - y)]).filter(a => a[1] < 20).sort((a, b) => a[1] - b[1])[0];
      select(hitq ? hitq[0].id : null, hitq ? hitq[0].p : null); }
    else if (performance.now() - d.t > 90) vel = [0, 0];
  };
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", () => { drag = null; });
  $("erdeEps").addEventListener("click", e => {
    const o = e.target.closest("[data-open]");
    if (o) { e.preventDefault(); const id = o.dataset.open, sc = sceneFor(id, selPt); S.fromGlobe = true; hide(); location.hash = `#folge-${id}${sc ? "--" + sc : ""}`; return; }
    const b = e.target.closest("[data-id]"); if (b) select(sel === b.dataset.id ? null : b.dataset.id);
  });
  $("erdeGo").onclick = () => hide();
  $("erdeSkip").onchange = e => { S.layers.globus = !e.target.checked; store.set("layers", S.layers); };
  // Tasten seitenweit abfangen, solange die Erde offen ist (der Fokus liegt nach einem Klick auf die Erde oft auf body)
  document.addEventListener("keydown", e => {
    if (el.hidden) return;
    if (e.key === "Escape") hide();
    else if ((e.key === "f" || e.key === "F") && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest?.("input, textarea")) fpsToggle();
    e.stopPropagation();
  }, true);
  function show() {
    if (!el.hidden) return;
    back = document.activeElement; el.hidden = false; app.inert = true; app.style.visibility = "hidden";
    $("erdeSkip").checked = S.layers.globus !== true;
    glInit(); LEVELS = G ? [2, 1.5, 1, .75] : [1.5, 1, .75];
    dprCap = LEVELS[0]; frames = 0; ema = 16;
    data(); sel = null; selPt = null; list();
    const n = D.serie.episodes.length, k = new Set(pts.map(q => q.label)).size;
    $("erdeStat").textContent = `${n} Episode${n === 1 ? "" : "s"} · ${k} Places`;
    const nw = D.serie.episodes[0]; if (nw) { const p = d3.geoCentroid({ type: "MultiPoint", coordinates: pts.map(q => q.p) }); rot = [-p[0] + 40, -clampLat(p[1] * .7), 0]; }
    size(); idleAt = performance.now() - 2000; last = 0;
    ro = ro || new ResizeObserver(() => { size(); draw(performance.now()); fitEps(true); }); ro.observe(box);
    timer = d3.timer(tick);
    $("erdeGo").focus({ preventScroll: true });
  }
  function hide() {
    if (el.hidden) return;
    el.hidden = true; app.inert = false; app.style.visibility = ""; timer && timer.stop(); timer = null; ro && ro.unobserve(box);
    if (location.hash === "#erde") history.replaceState(null, "", "#start");
    if (back && back.focus && document.body.contains(back)) back.focus({ preventScroll: true });
  }
  return { show, hide, redraw: () => { if (!el.hidden) draw(performance.now()); } };
})();

// =====================================================================  Player
const Player = (() => {
  const audio = new Audio(); audio.preload = "metadata";
  const o = { audio, id: null, ep: null };
  let lastSave = 0;
  o.load = async (id, autoplay) => {
    const ep = await loadEpisode(id);
    if (o.id !== id) {
      o.id = id; o.ep = ep; audio.src = ep.audio;
      const pos = store.get("pos-" + id, 0);
      audio.addEventListener("loadedmetadata", () => { if (pos && pos < ep.duration - 5) audio.currentTime = pos; }, { once: true });
      $("ptitle").textContent = ep.title; $("tomap").href = "#folge-" + id;
      app.classList.add("has-audio"); buildTrack(); tick();
    }
    if (autoplay) audio.play().catch(() => {});
  };
  function buildTrack() {
    const ep = o.ep, d = ep.duration;
    $("track").innerHTML = `<div class="bar"></div><div class="fill" id="pfill"></div>${ep.chapters.map(([n, t], i) => `${i ? `<i class="tick" style="left:${t / d * 100}%"></i>` : ""}<span class="cl" data-c="${i}" style="left:${t / d * 100}%">${esc(n)}</span>`).join("")}<i class="knob" id="pknob"></i>`;
  }
  function tick() {
    const ep = o.ep; if (!ep) return;
    const t = audio.currentTime || store.get("pos-" + o.id, 0), d = audio.duration || ep.duration, p = t / d * 100;
    $("pfill").style.width = p + "%"; $("pknob").style.left = p + "%";
    $("track").setAttribute("aria-valuenow", Math.round(p)); $("track").setAttribute("aria-valuetext", fmtTime(t));
    $("ptime").textContent = `${fmtTime(t)} / ${fmtTime(d)}`;
    let ci = 0; ep.chapters.forEach(([, ct], i) => { if (t >= ct - .6) ci = i; });
    $("psub").textContent = ep.chapters[ci][0] + " · " + fmtTime(t);
    $("track").querySelectorAll(".cl").forEach(c => c.classList.toggle("on", +c.dataset.c === ci));
  }
  audio.addEventListener("timeupdate", () => {
    tick(); txSync(); stageSync();
    if (performance.now() - lastSave > 3000) { store.set("pos-" + o.id, audio.currentTime); lastSave = performance.now(); }
    if (S.view === "folge" && S.epId === o.id && S.follow && !audio.paused) {
      const ep = D.episodes[o.id], i = sceneIndexAt(ep, audio.currentTime);
      if (i !== S.scene) showScene(i, true);
    }
  });
  const icon = () => { $("picon").setAttribute("d", audio.paused ? "M3 1.5v11l9-5.5z" : "M3 1.5h3v11H3zM8 1.5h3v11H8z"); $("play").setAttribute("aria-label", audio.paused ? "Play" : "Pause"); };
  audio.addEventListener("play", () => { icon(); if (S.view === "folge" && S.epId === o.id && S.follow) { const i = sceneIndexAt(D.episodes[o.id], audio.currentTime); if (i !== S.scene) showScene(i, true); } });
  audio.addEventListener("pause", () => { icon(); store.set("pos-" + o.id, audio.currentTime); stageSync(); });
  audio.addEventListener("ended", icon);
  $("play").onclick = () => audio.paused ? audio.play().catch(() => {}) : audio.pause();
  const skip = d => { audio.currentTime = Math.max(0, Math.min((audio.duration || o.ep.duration) - .5, audio.currentTime + d)); tick(); txSync(true); };
  $("pback").onclick = () => skip(-15); $("pfwd").onclick = () => skip(15);
  const RATES = [1, 1.25, 1.5, 2], setRate = (r, merken) => { audio.defaultPlaybackRate = audio.playbackRate = r; $("prate").textContent = String(r) + "×"; $("prate").setAttribute("aria-label", "Playback speed " + String(r) + "×"); if (merken) store.set("rate", r); };
  setRate(RATES.includes(store.get("rate", 1)) ? store.get("rate", 1) : 1);
  o.tempo = r => setRate(RATES.includes(r) ? r : 1);
  $("prate").onclick = () => setRate(RATES[(RATES.indexOf(audio.playbackRate) + 1) % RATES.length] || 1, true);
  audio.addEventListener("loadedmetadata", () => { audio.playbackRate = audio.defaultPlaybackRate; });
  const seekAt = x => { const r = $("track").getBoundingClientRect(); audio.currentTime = Math.max(0, Math.min(1, (x - r.left) / r.width)) * (audio.duration || o.ep.duration); tick(); };
  $("track").addEventListener("click", e => seekAt(e.clientX));
  $("track").addEventListener("keydown", e => { if (e.key === "ArrowRight") { audio.currentTime += 10; e.preventDefault(); } if (e.key === "ArrowLeft") { audio.currentTime -= 10; e.preventDefault(); } tick(); });
  return o;
})();
(() => {
  const au = Player.audio; let zuletzt = 0;
  const merke = () => { if (!Player.ep || !(au.currentTime > 0)) return; zuletzt = Date.now();
    try { sessionStorage.setItem("hoeren", JSON.stringify({ id: Player.id, atlas: true, sprache: document.documentElement.lang, heim: document.documentElement.lang, titel: Player.ep.title, url: "weltlage.html#folge-" + Player.id, datei: "weltlage-atlas/" + Player.ep.audio, pos: au.currentTime, dauer: Player.ep.duration, tempo: au.playbackRate, spielt: !au.paused, zeit: zuletzt })); } catch (e) {} };
  au.addEventListener("timeupdate", () => { if (!au.paused && Date.now() - zuletzt > 2000) merke(); });
  au.addEventListener("pause", () => { if (!au.ended) merke(); });
  au.addEventListener("ended", () => { try { sessionStorage.removeItem("hoeren"); } catch (e) {} });
  addEventListener("pagehide", () => { if (!au.paused) merke(); });
})();
function setFollow(v) { S.follow = v; $("follow").checked = v; store.set("follow", v); }
$("follow").checked = S.follow;
$("follow").onchange = e => { setFollow(e.target.checked); if (S.follow && S.view === "folge" && Player.id === S.epId) { const i = sceneIndexAt(D.episodes[S.epId], Player.audio.currentTime); if (i !== S.scene) showScene(i, true); } };

// =====================================================================  Suche
let index = [];
function buildIndex() {
  index = [];
  for (const e of D.serie.episodes) {
    index.push({ k: "Episode", t: e.title, s: `${shortDate(e.date)} · ${e.places}`, href: "#folge-" + e.id, x: (e.title + " " + e.places + " " + e.teaser).toLowerCase() });
    const ep = D.episodes[e.id];
    ep?.scenes.forEach(s => index.push({ k: "Scene", t: s.title, s: `${s.kicker} · ${e.title}`, href: `#folge-${e.id}--${s.id}`, x: (s.title + " " + s.kicker + " " + plain(s.text)).toLowerCase() }));
  }
  D.glossar.terms.forEach(t => index.push({ k: "Glossary", t: t.term, s: t.text.slice(0, 70) + "…", href: "#glossar", anchor: "g-" + slug(t.term), x: (t.term + " " + t.text).toLowerCase() }));
  D.chronik.events.forEach((ev, i) => index.push({ k: "Timeline", t: ev.title, s: `${ev.when} · ${ev.place}`, href: "#chronik-" + i, x: (ev.title + " " + plain(ev.text) + " " + ev.place + " " + ev.when).toLowerCase() }));
  D.netz.nodes.forEach(n => index.push({ k: "Actor", t: n.label, s: "Network of actors", href: "#netz-" + n.id, x: n.label.toLowerCase() }));
  D.personen.forEach(p => index.push({ k: "Person", t: p.name, s: p.role, href: "#glossar", person: p.id, x: (p.name + " " + p.role + " " + p.text).toLowerCase() }));
  Object.values(D.laender.countries).forEach(c => index.push({ k: "Country", t: c.de, s: c.capital, href: "#land-" + slug(c.de), x: (c.de + " " + c.capital).toLowerCase() }));
}
$("q").addEventListener("input", () => {
  const q = $("q").value.trim().toLowerCase(), box = $("results");
  if (q.length < 2) { box.hidden = true; return; }
  const hits = index.filter(i => i.x.includes(q)).sort((a, b) => (a.t.toLowerCase().includes(q) ? 0 : 1) - (b.t.toLowerCase().includes(q) ? 0 : 1)).slice(0, 10);
  box.innerHTML = hits.length ? hits.map(h => `<a href="${h.href}" data-anchor="${h.anchor || ""}"${h.person ? ` data-person="${h.person}"` : ""}><b>${esc(h.t)}</b><small>${h.k} · ${esc(h.s)}</small></a>`).join("") : `<div style="padding:10px;color:var(--muted)">Nothing found.</div>`;
  box.hidden = false;
});
$("results").addEventListener("click", e => { const a = e.target.closest("a"); if (!a) return; const an = a.dataset.anchor; $("results").hidden = true; $("q").value = ""; $("search").classList.remove("open");
  if (an) setTimeout(() => document.getElementById(an)?.scrollIntoView({ block: "center" }), 120); });
$("searchbtn").onclick = () => { $("search").classList.add("open"); $("q").focus(); };
$("q").addEventListener("blur", () => setTimeout(() => { $("results").hidden = true; if (!$("q").value) $("search").classList.remove("open"); }, 200));

// =====================================================================  Navigation
function setNav(v) { document.querySelectorAll("[data-nav]").forEach(a => { if (a.dataset.nav === v) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); }); }
function route() {
  closePop(); document.querySelector("#popHost .pop")?.remove();
  $("mapview").style.bottom = ""; $("scene") && ($("scene").style.height = "");
  const h = location.hash.slice(1) || "start";
  let m;
  if ((m = h.match(/^folge-(.+?)(?:--(.+?))?(--belege|--quellen)?$/))) { setNav("start"); const belege = m[3]; if (belege) { S.follow = false; $("follow").checked = false; } folgeView(m[1], m[2]).then(() => { if (belege) openFact(belege === "--quellen" ? "quellen" : "szene"); }); }
  else if (h === "tracker") { setNav("tracker"); trackerView(); }
  else if (h === "glossar") { setNav("glossar"); glossarView(); }
  else if ((m = h.match(/^chronik(?:-(.+))?$/))) { setNav("chronik"); chronikView(m[1]); }
  else if ((m = h.match(/^netz(?:-(.+))?$/))) { setNav("chronik"); netzView(m[1]); }
  else if ((m = h.match(/^land-(.+)$/))) {
    if (!/^#land-/.test(S.prevHash || "")) S.profileBack = /^#(start|erde|folgen)?$/.test(S.prevHash || "") ? null : S.prevHash;
    setNav("glossar"); if (S.view !== "start" || !P) startView();
    const name = Object.keys(D.laender.countries).find(n => slug(D.laender.countries[n].de) === m[1]);
    if (name) openProfile(name);
  }
  else if (h === "folgen") { setNav("folgen"); startView(true); }
  else if (h === "erde") { setNav("start"); if (S.view !== "start" || !P) startView(); else closeDrawer(true); Erde.show(); }
  else { setNav("start"); startView(); }
}
addEventListener("hashchange", e => { S.prevHash = new URL(e.oldURL).hash; if (S.ignoreHash) { S.ignoreHash = false; return; } route(); });
addEventListener("keydown", e => {
  if (e.target.closest("input")) return;
  if (e.key === "Escape") { closePop(); document.querySelector("#popHost .pop")?.remove(); if (S.drawer) closeDrawer(); }
  if (S.view === "folge" && (e.key === "ArrowRight" || e.key === "ArrowLeft")) manual(S.scene + (e.key === "ArrowRight" ? 1 : -1));
  if (e.key === "/") { e.preventDefault(); if (wide()) $("q").focus(); else $("searchbtn").click(); }
  if (e.key === " " && Player.id && !e.target.closest("button,a")) { e.preventDefault(); $("play").click(); }
});

// =====================================================================  Start
const opt = u => fetch(u).then(r => r.ok ? r.json() : null).catch(() => null);
let regionenDa; const holeRegionen = () => regionenDa ||= opt("../../weltlage-atlas/data/regionen.json").then(r => { D.regionen = r; });
if (/^#folge-/.test(location.hash)) holeRegionen();
const kleinDa = opt("../../weltlage-atlas/lib/countries-110m.json");
Promise.all([...["serie", "tracker", "glossar", "laender", "ebenen", "welt-50m", "bilder"].map(n => fetch(`${n === "welt-50m" ? "../../weltlage-atlas/" : ""}data/${n}.json`).then(r => r.json())),
  null, opt("data/indikatoren.json"), opt("../../weltlage-atlas/relief/info.json"), opt("data/chronik.json"), opt("data/netz.json"), opt("data/personen.json"), opt("data/medien.json")])
.then(async ([serie, tracker, glossar, laender, ebenen, topo, bilder, regionen, ind, rinfo, chronik, netz, personen, medien]) => {
  Object.assign(D, { serie, tracker, glossar, laender, ebenen, bilder, ind, chronik: chronik || { events: [] }, netz: netz || { types: {}, nodes: [], links: [] }, personen: (personen && personen.persons) || [], medien });
  RF.info = rinfo;
  await kleinDa.then(t => {
    if (!t) return; const o = t.objects.countries;
    GL.countries = topojson.feature(t, o).features; GL.land = topojson.merge(t, o.geometries); GL.borders = topojson.mesh(t, o, (a, b) => a !== b); requestDraw();
  });
  const obj = topo.objects.countries;
  D.features = topojson.feature(topo, obj).features;
  D.borderMesh = topojson.mesh(topo, obj, (a, b) => a !== b);
  D.coastMesh = topojson.mesh(topo, obj, (a, b) => a === b);
  D.landAll = { type: "FeatureCollection", features: D.features };
  D.bund = Object.fromEntries(Object.entries(ebenen.buendnisse.groups).map(([k, v]) => [k, new Set(v)]));
  await Promise.all(serie.episodes.map(e => loadEpisode(e.id).catch(() => null)));
  readColors();
  zoom = d3.zoom().extent(() => { const { w, h } = mapSize(); return [[0, 0], [w, h]]; }).scaleExtent([.25, 160]).on("zoom", e => render(e.transform)).on("end", () => scheduleRelief());
  svg.call(zoom).on("dblclick.zoom", null);
  $("zin").onclick = () => svg.transition().duration(300).call(zoom.scaleBy, 1.6);
  $("zout").onclick = () => svg.transition().duration(300).call(zoom.scaleBy, 1 / 1.6);
  $("layersBtn").onclick = e => toggleLayers(e.currentTarget);
  $("legBtn").onclick = e => { const on = $("mapview").classList.toggle("legon"); e.currentTarget.setAttribute("aria-expanded", on); };
  let down = null;
  svg.on("pointerdown.pick", e => down = [e.clientX, e.clientY]).on("click.pick", e => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5 || !P) return;
    const rg = regionAt(e.clientX, e.clientY); if (rg) { e.stopPropagation(); regionPop(rg, e.clientX, e.clientY); return; }
    const n = countryAt(e.clientX, e.clientY); if (n) openProfile(n);
  });
  buildIndex();
  const showErde = S.layers.globus === true && (!location.hash || location.hash === "#start");
  let mit = null; try { mit = JSON.parse(sessionStorage.getItem("hoeren")); } catch (e) {}
  if (mit && (mit.heim || "de") === document.documentElement.lang && serie.episodes.some(e => e.id === mit.id)) {
    store.set("pos-" + mit.id, mit.pos); if (mit.tempo) Player.tempo(mit.tempo);
    await Player.load(mit.id, mit.spielt && Date.now() - mit.zeit < 8000);
  }
  route();
  setTimeout(holeRegionen, 1500);
  if (showErde) Erde.show();
  let rt, lastSize = "";
  new ResizeObserver(() => {
    const { w, h } = mapSize(), key = Math.round(w) + "x" + Math.round(h);
    if (key === lastSize || !w) return; lastSize = key; locBase = null;
    if (hop) { hop.resized = true; return; }
    requestDraw();
    clearTimeout(rt); rt = setTimeout(() => {
      if (S.view === "start") svg.call(zoom.transform, fit(START_BOX()));
      else if (S.view === "folge") svg.call(zoom.transform, fit(D.episodes[S.epId].scenes[S.scene].bbox));
    }, 120);
  }).observe($("mapview"));
  addEventListener("beforeunload", () => { if (Player.id) { store.set("pos-" + Player.id, Player.audio.currentTime); store.set("last", Player.id); } });
}).catch(err => { $("viewui").innerHTML = `<div class="panelbox" style="position:absolute;left:16px;top:16px;padding:16px;max-width:360px">The atlas data could not be loaded. Please reload the page.</div>`; console.error(err); });
})();

document.querySelectorAll("a.sprache").forEach(a => a.addEventListener("click", () => { a.hash = location.hash; }));

document.getElementById("infoBtn").addEventListener("click", () => document.getElementById("infoDlg").showModal());
