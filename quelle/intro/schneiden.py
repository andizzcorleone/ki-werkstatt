"""Farbe an die Startseite angleichen und als Film speichern: python schneiden.py Bilderordner ../../film/intro-breit.mp4 [crf]"""
import json, os, subprocess, sys
import numpy as np
from PIL import Image
quelle, ziel, crf = sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else "23"
bilder = sorted(f for f in os.listdir(quelle) if f.endswith(".png")); b, h = Image.open(os.path.join(quelle, bilder[0])).size
FARBE = np.array([[0.62, 0.10, 0.0], [0.02, 0.98, 0.04], [0.0, 0.42, 0.78]], np.float32)  # Filz und Kartenrücken: vom Lampenlicht zum Petrol der Seite
p = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{b}x{h}", "-r", "30", "-i", "-", "-vf", "hqdn3d=1.2:1:4:4", "-c:v", "libx264", "-preset", "veryslow", "-crf", crf, "-pix_fmt", "yuv420p", "-profile:v", "high", "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-movflags", "+faststart", "-an", ziel], stdin=subprocess.PIPE)
for i, f in enumerate(bilder):
    x = np.asarray(Image.open(os.path.join(quelle, f)).convert("RGB"), np.float32); m = min(1, max(0, (i / 30 - 5.6) / 1.2)); m = m * m * (3 - 2 * m)
    if m:  # helle Kartenränder bleiben hell und werden neutraler
        hell = np.clip((x.max(2, keepdims=True) - 130) / 60, 0, 1); y = x @ FARBE.T; x = x + m * ((y * (1 - hell) + (x * [.97, 1, 1.18]) * hell) - x)
    p.stdin.write(np.clip(x + .5, 0, 255).astype(np.uint8).tobytes())
p.stdin.close(); p.wait(); print(ziel, round(os.path.getsize(ziel) / 1e6, 2), "MB")
