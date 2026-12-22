"""Rendert das Intro: python rendern.py breit 1920x1080 96 [--bilder 1.0,2.5] [--von 0 --bis 240] Ziel"""
import argparse, base64, functools, http.server, json, os, sys, threading, time
from playwright.sync_api import sync_playwright
HIER = os.path.dirname(os.path.abspath(__file__)); FPS = 30
a = argparse.ArgumentParser(); a.add_argument("format"); a.add_argument("groesse"); a.add_argument("proben", type=int); a.add_argument("ziel"); a.add_argument("--bilder"); a.add_argument("--von", type=int, default=0); a.add_argument("--bis", type=int); a = a.parse_args()
class Still(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *x): pass
s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Still, directory=os.path.join(HIER, "..", ".."))); threading.Thread(target=s.serve_forever, daemon=True).start()
ab = json.load(open(os.path.join(HIER, "ablauf.json"), encoding="utf-8"))[a.format]; b, h = map(int, a.groesse.split("x")); os.makedirs(a.ziel, exist_ok=True)
zeiten = [(f"{float(x):05.2f}", float(x)) for x in a.bilder.split(",")] if a.bilder else [(f"{i:04d}", i / FPS) for i in range(a.von, a.bis or round(ab["dauer"] * FPS))]
with sync_playwright() as p:
    br = p.chromium.launch(channel="msedge", args=["--use-angle=vulkan", "--ignore-gpu-blocklist", "--disable-gpu-watchdog"]); g = br.new_page(); g.set_default_timeout(0); g.goto(f"http://127.0.0.1:{s.server_port}/quelle/intro/film.html"); t0 = time.time()
    print(g.evaluate("([b,h,a])=>richte(b,h,a)", [b, h, ab]), round(time.time() - t0, 1), "s", flush=True)
    for n, t in zeiten:
        f = os.path.join(a.ziel, n + ".png")
        if not a.bilder and os.path.exists(f): continue
        t0 = time.time(); d = base64.b64decode(g.evaluate("([t,p,d])=>male(t,p,d)", [t, a.proben, 1 / FPS])); open(f + ".teil", "wb").write(d); os.replace(f + ".teil", f)
        print(n, round(time.time() - t0, 2), "s", flush=True)
    print("LAGE", json.dumps(g.evaluate("t=>lage(t)", ab["dauer"]))); br.close()
