"""Die fünf Gegenstände aus dem Intro einzeln, rundum gerendert mit durchsichtigem Hintergrund (Baupläne aus szene.py).
Aufruf: blender -b --factory-startup -P gegenstand.py -- breit GRÖSSExGRÖSSE PROBEN ZIEL BILDER[:NAME,NAME] [cpu]
Danach: py -3.14 gegenstand_bogen.py ZIEL  (setzt je Gegenstand einen Bilderbogen für die Website zusammen)"""
import os, sys
hier = os.path.dirname(os.path.abspath(__file__)); quelle = open(os.path.join(hier, "szene.py"), encoding="utf-8").read()
bau, rest = quelle.split("t0 = time.time(); filz()", 1)
exec(compile(bau, "szene.py", "exec"))
exec(compile(rest[rest.index("p = bpy.context.preferences.addons"):rest.index("try:  # Überstrahlen")], "szene.py", "exec"))
if sys.argv[-1] == "cpu": y.device = "CPU"
anzahl, _, nur = ZEITEN.partition(":"); anzahl = int(anzahl)
S.render.film_transparent = True; S.render.image_settings.color_mode = "RGBA"; S.render.image_settings.color_depth = "8"; S.view_settings.exposure = .25
w = D.worlds.new("Welt"); S.world = w; w.use_nodes = True; t = w.node_tree; h = t.nodes["Background"]; e = kn(t, "ShaderNodeTexEnvironment"); e.image = D.images.load(PH + "cayley_interior_2k.hdr"); t.links.new(e.outputs[0], h.inputs[0]); h.inputs[1].default_value = .22
def flaeche(ort, ziel, kraft, farbe, gr):
    l = D.lights.new("Licht", "AREA"); l.energy = kraft; l.color = farbe; l.size = gr; o = D.objects.new("Licht", l); o.location = ort; o.rotation_euler = (Vector(ziel) - Vector(ort)).to_track_quat("-Z", "Y").to_euler(); S.collection.objects.link(o)
c = D.cameras.new("Kamera"); cam = D.objects.new("Kamera", c); S.collection.objects.link(cam); S.camera = cam; c.angle = math.radians(24)
for name, f in (("mikrofon", mikrofon), ("globus", globus), ("kartenhaus", kartenhaus), ("obst", obst), ("regal", regal)):
    if nur and name not in nur.split(","): continue
    g = gruppe(name); alt = set(D.objects); f(g)
    for o in list(g.children_recursive):
        if name == "mikrofon" and o.name.startswith("Kabel"): D.objects.remove(o)   # ohne Kabel steht das Mikrofon groß im Bild
    bpy.context.view_layer.update()
    teile = [o for o in g.children_recursive if o.type != "EMPTY"]
    p = [o.matrix_world @ Vector(k) for o in teile for k in o.bound_box]; hoch = max(v.z for v in p); mitte = hoch / 2; weit = max(math.hypot(v.x, v.y) for v in p)
    lichter = set(D.objects); r = max(hoch, weit * 1.7)
    flaeche((-2.2 * r, -2.4 * r, 2.8 * r), (0, 0, mitte), 95 * r * r, (1, .80, .58), 1.1 * r); flaeche((2.6 * r, 1.6 * r, 1.6 * r), (0, 0, mitte), 80 * r * r, (.45, .70, 1), 1.4 * r); flaeche((2 * r, -3 * r, .7 * r), (0, 0, mitte), 16 * r * r, (1, .9, .78), 2 * r)
    lichter = set(D.objects) - lichter; hebung = math.radians(24 if name == "obst" else 12)
    richtung = Vector((0, -math.cos(hebung), math.sin(hebung))); cam.rotation_euler = (-richtung).to_track_quat("-Z", "Y").to_euler()
    halb = max(weit * 1.02, (hoch * math.cos(hebung) + 2 * weit * math.sin(hebung)) / 2) * 1.05; cam.location = Vector((0, 0, mitte)) + richtung * (halb / math.tan(c.angle / 2) + weit * .6)
    dreht = D.objects[g["kugel"]] if "kugel" in g else g; start = dreht.rotation_euler[2] + {"kartenhaus": .55, "regal": -.35, "mikrofon": -.4, "globus": -1.9}.get(name, 0)   # beim Globus dreht sich nur die Kugel
    for i in range(anzahl):
        ziel = os.path.join(os.path.abspath(ZIEL), f"{name}_{i:02d}.png")
        if os.path.exists(ziel): continue
        dreht.rotation_euler[2] = start + 2 * math.pi * i / anzahl; S.render.filepath = ziel + ".teil.png"; bpy.ops.render.render(write_still=True); os.replace(ziel + ".teil.png", ziel); print("BILD", name, i, flush=True)
    for o in list(g.children_recursive) + [g] + list(lichter): o.hide_render = True
