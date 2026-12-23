"""Die fünf Gegenstände aus dem Intro dazu Fernseher und Karteischrank einzeln, rundum gerendert mit durchsichtigem Hintergrund (Baupläne aus szene.py).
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
def fernseher(g):  # kleiner Röhrenfernseher, kommt im Intro nicht vor
    quader("Gehäuse", (.80, .40, .56), KIRSCH, g, (0, 0, .78), .10); quader("Rücken", (.56, .16, .40), DUNKEL, g, (0, .50, .78), .09)
    quader("Blende", (.735, .02, .495), PETROL, g, (0, -.40, .78), .018); quader("Rahmen", (.505, .03, .43), DUNKEL, g, (-.20, -.415, .78), .028)
    n, m, p, u = 25, 33, [], []   # gewölbte Bildröhre mit runden Ecken
    for i in range(n):
        for j in range(m):
            a, b = 2 * j / (m - 1) - 1, 2 * i / (n - 1) - 1; p.append((-.20 + .455 * a * math.sqrt(1 - .13 * b * b), -.448 - .055 * (1 - a * a) * (1 - b * b) ** .5 if abs(b) < 1 else -.448, .78 + .385 * b * math.sqrt(1 - .13 * a * a))); u.append(((a + 1) / 2, (b + 1) / 2))
    s, t, b = stoff("Bildschirm", rau=.08, Coat_Weight=1., Coat_Roughness=.03); f = bild(t, os.path.join(hier, "..", "..", "..", "bilder", "motiv-weltlage.webp"), True, kn(t, "ShaderNodeTexCoord").outputs["UV"]); t.links.new(f.outputs[0], b.inputs["Base Color"]); t.links.new(f.outputs[0], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = 1.1
    ding("Bildschirm", p, gitterflaechen(n, m, False), s, True, g, u)
    for z, r in ((1.08, .10), (.83, .075)):
        q = gruppe("Knopf", g); q.location = (.52, -.415, z); q.rotation_euler = (math.pi / 2, 0, 0); dreh("Knopf", [(r * 1.18, 0), (r * 1.18, .022), (r, .03), (r * .92, .085), (r * .8, .095), (0, .095)], MESSING, q, .008, 64); quader("Kerbe", (.007, r * .36, .005), DUNKEL, q, (0, r * .48, .097), .002)
    for i in range(6): quader("Schlitz", (.135, .008, .011), DUNKEL, g, (.52, -.42, .42 + .046 * i), .004)
    for x in (-1, 1):
        for y in (-1, 1): rohr("Bein", [(x * .60, y * .26, .24), (x * .70, y * .33, .02)], .032, MESSING, g); kugel("Fuß", .04, GUMMI, g, (x * .70, y * .33, .04), 16)
        rohr("Antenne", [(x * .03, .1, 1.36), (x * .52, .14, 2.02)], .011, CHROM, g); kugel("Spitze", .027, CHROM, g, (x * .52, .14, 2.02), 16)
    kugel("Sockel", .12, DUNKEL, g, (0, .1, 1.32), 32)
def schrank(g):  # Karteischränkchen mit neun Schubladen, zwei stehen offen
    quader("Korpus", (.80, .46, .72), NUSS, g, (0, 0, .84), .035); quader("Deckplatte", (.86, .52, .035), KIRSCH, g, (0, 0, 1.59), .02); quader("Sockel", (.84, .50, .05), KIRSCH, g, (0, 0, .11), .02)
    for x in (-1, 1):
        for y in (-1, 1): kugel("Fuß", .062, MESSING, g, (x * .70, y * .38, .055), 24)
    P = stoff("Karton", (.80, .75, .62), .6)[0]; F = [ROT, PETROL, GELB, P]
    for r in range(3):
        for s in range(3):
            auf = {(2, 0): .40, (1, 2): .58}.get((r, s), 0); q = gruppe("Lade", g); q.location = ((s - 1) * .515, -.47 - auf, .37 + .465 * r)
            quader("Front", (.238, .022, .208), KIRSCH, q, kante=.012); quader("Schildrahmen", (.105, .008, .052), MESSING, q, (0, -.024, .07), .006); quader("Schild", (.088, .004, .036), P, q, (0, -.032, .07), .002)
            rohr("Griff", [(-.07, -.02, -.07), (-.055, -.065, -.085), (.055, -.065, -.085), (.07, -.02, -.07)], .011, MESSING, q)
            if auf:
                t = auf / 2 + .1
                for x in (-1, 1): quader("Wange", (.010, t, .15), NUSS, q, (x * .212, t, -.03), .004)
                quader("Boden", (.21, t, .010), NUSS, q, (0, t, -.18), .004)
                for i in range(int(auf / .045)): o = quader("Karte", (.185, .004, .165 + .022 * (i % 3)), F[(i * 7 // 3) % 4], q, ((i % 2) * .01, .06 + i * .045, .015 + .022 * (i % 3)), .002); o.rotation_euler[0] = -.10
    for i, (x, y, w) in enumerate(((-.34, .02, .25), (-.31, .0, -.12), (-.33, -.02, .06))): quader("Blatt", (.27, .20, .006), (P, GELB, P)[i], g, (x, y, 1.632 + .014 * i), .002).rotation_euler[2] = w
    q = gruppe("Glocke", g); q.location = (.42, -.05, 1.625); dreh("Glocke", [(.17, 0), (.17, .025), (.15, .035), (.15, .05), (.135, .11), (.08, .16), (.02, .175), (.02, .20), (.03, .215), (0, .225)], MESSING, q, .01, 64)
def kalender(g):  # Würfelkalender: zwei Zahlenwürfel und drei Monatsleisten in einem Holzgestell
    quader("Fuß", (.80, .40, .06), NUSS, g, (0, 0, .06), .025); quader("Rückwand", (.80, .045, .74), KIRSCH, g, (0, .335, .82), .03); quader("Boden", (.72, .33, .03), KIRSCH, g, (0, -.02, .56), .015)
    for x in (-1, 1): quader("Wange", (.045, .37, .56), NUSS, g, (x * .755, 0, .66), .02); kugel("Kopf", .055, MESSING, g, (x * .755, 0, 1.25), 24)
    P = stoff("Elfenbein", (.86, .81, .68), .45, Coat_Weight=.3)[0]; TINTE = stoff("Ziffer", (.02, .03, .03), .5)[0]
    def ziffer(t, eltern, ort, dreh, gr, m=TINTE):
        c = D.curves.new("Ziffer", "FONT"); c.body = t; c.size = gr; c.align_x = "CENTER"; c.align_y = "CENTER"; c.extrude = .004; c.offset = .006; o = D.objects.new("Ziffer", c); o.data.materials.append(m); o.parent = eltern; o.location = ort; o.rotation_euler = dreh; S.collection.objects.link(o)
    for x, w, z in ((-.335, .05, "1375"), (.335, -.06, "5260")):
        q = gruppe("Würfel", g); q.location = (x, -.05, .905); q.rotation_euler[2] = w; quader("Würfel", (.30, .30, .30), P, q, kante=.035)
        for i, t in enumerate(z): a = i * math.pi / 2; ziffer(t, q, (.302 * math.sin(a), -.302 * math.cos(a), 0), (math.pi / 2, 0, a), .50, ROT if i == 0 else TINTE)
    for i, m in enumerate((PETROL, GELB, ROT)): quader("Leiste", (.60, .075, .105), m, g, (((-.05, .03, 0)[i]), -.24 + .19 * i, .30), .02)
for name, f in (("mikrofon", mikrofon), ("globus", globus), ("kartenhaus", kartenhaus), ("obst", obst), ("regal", regal), ("fernseher", fernseher), ("schrank", schrank), ("kalender", kalender)):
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
    dreht = D.objects[g["kugel"]] if "kugel" in g else g; start = dreht.rotation_euler[2] + {"kartenhaus": .55, "regal": -.35, "fernseher": -.35, "schrank": -.42, "kalender": -.42, "mikrofon": -.4, "globus": -1.9}.get(name, 0)   # beim Globus dreht sich nur die Kugel
    for i in range(anzahl):
        ziel = os.path.join(os.path.abspath(ZIEL), f"{name}_{i:02d}.png")
        if os.path.exists(ziel): continue
        dreht.rotation_euler[2] = start + 2 * math.pi * i / anzahl; S.render.filepath = ziel + ".teil.png"; bpy.ops.render.render(write_still=True); os.replace(ziel + ".teil.png", ziel); print("BILD", name, i, flush=True)
    for o in list(g.children_recursive) + [g] + list(lichter): o.hide_render = True
