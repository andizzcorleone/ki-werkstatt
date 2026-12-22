"""Zeichnet die Weltkarte für den Globus (js/globus.js) so, wie der Weltlage-Atlas sie zeichnet: gleiche Umrisse, gleiche Farben.
Aufruf nur bei neuen Folgen oder Farben: py -3.14 quelle/erde.py  (braucht playwright und Microsoft Edge)"""
import base64, functools, http.server, json, pathlib, re, threading
from playwright.sync_api import sync_playwright

W = pathlib.Path(__file__).parent.parent
css = (W / "weltlage-atlas" / "atlas.css").read_text(encoding="utf-8")
def farben(block):
    return {n: re.search(rf"--{n}:\s*(#[0-9a-f]+)", block)[1] for n in ("sea", "land", "land-focus", "border", "coast")}
hell = farben(css[css.index("--sea:") - 5:]); dunkel = farben(css[css.index("--sea:", css.index("--sea:") + 9) - 5:])
serie = json.loads((W / "weltlage-atlas/data/serie.json").read_text(encoding="utf-8"))
fokus = sorted({land for e in serie["episodes"] for s in json.loads((W / f"weltlage-atlas/data/folgen/{e['id']}.json").read_text(encoding="utf-8"))["scenes"]
                for gruppe in s.get("focus", {}).values() for land in gruppe})
ZEICHNE = """async ([f, fokus, TW]) => {
  const t = await (await fetch('/weltlage-atlas/lib/countries-110m.json')).json(), o = t.objects.countries;
  const alle = topojson.feature(t, o).features, umriss = topojson.merge(t, o.geometries), grenzen = topojson.mesh(t, o, (a, b) => a !== b);
  const k = document.createElement('canvas'); k.width = TW; k.height = TW / 2; const x = k.getContext('2d');
  const pe = d3.geoEquirectangular().scale(TW / (2 * Math.PI)).translate([TW / 2, TW / 4]).precision(.3), tp = d3.geoPath(pe, x), lw = TW / 4096;
  x.fillStyle = f.sea; x.fillRect(0, 0, TW, TW / 2);
  x.beginPath(); tp(d3.geoGraticule10()); x.globalAlpha = .22; x.strokeStyle = f.coast; x.lineWidth = .9 * lw; x.stroke(); x.globalAlpha = 1;
  const land = new Path2D(); d3.geoPath(pe, land)(umriss); x.fillStyle = f.land; x.fill(land);
  x.beginPath(); tp({ type: 'FeatureCollection', features: alle.filter(l => fokus.includes(l.properties.name)) }); x.fillStyle = f['land-focus']; x.fill();
  x.beginPath(); tp(grenzen); x.strokeStyle = f.border; x.lineWidth = 1.05 * lw; x.stroke();
  x.strokeStyle = f.coast; x.lineWidth = 1.05 * lw; x.stroke(land);
  return k.toDataURL('image/webp', .86).split(',')[1];
}"""
class Still(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Still, directory=str(W)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(channel="msedge"); g = b.new_page(); a = f"http://127.0.0.1:{srv.server_port}/weltlage-atlas/"
    g.goto(a + "lib/LICENSE-d3.txt")
    for s in ("d3", "topojson-client"): g.add_script_tag(url=a + f"lib/{s}.min.js")
    for name, f in (("hell", hell), ("dunkel", dunkel)):
        for art, breite in (("", 4096), ("-klein", 2048)):
            z = W / "bilder" / f"erde-{name}{art}.webp"; z.write_bytes(base64.b64decode(g.evaluate(ZEICHNE, [f, fokus, breite]))); print(z.name, z.stat().st_size // 1024, "KB")
    b.close()
