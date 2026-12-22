"""Werkstatt bei Nacht in Blender. Aufruf: blender -b --factory-startup -P szene.py -- FORMAT BREITExHÖHE PROBEN ZIEL Zeit[,Zeit...] oder film[:Schritt]
1 Einheit = etwa 10 cm. Kamera und Ablauf stehen in ../ablauf.json (dort ist y oben, hier z)."""
import bpy, json, math, os, sys, time
import numpy as np
from mathutils import Matrix, Vector
HIER = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.join(HIER, "..", "..", ".."); PH = os.path.expanduser("~/tools/polyhaven/"); TX = os.path.expanduser("~/tools/intro-texturen/")
FORMAT, GROESSE, PROBEN, ZIEL, ZEITEN = sys.argv[sys.argv.index("--") + 1:][:5]; B, H = map(int, GROESSE.split("x")); A = json.load(open(os.path.join(HIER, "..", "ablauf.json"), encoding="utf-8"))[FORMAT]
rng = np.random.default_rng(7); D = bpy.data; bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
def V(x, y, z): return Vector((x, -z, y))

# ---------- Stoffe
def stoff(name, farbe=(.5, .5, .5), rau=.5, metall=0., **k):
    m = D.materials.new(name); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"); b.inputs["Base Color"].default_value = (*farbe, 1); b.inputs["Roughness"].default_value = rau; b.inputs["Metallic"].default_value = metall
    for n, w in k.items(): b.inputs[n.replace("_", " ")].default_value = w
    return m, m.node_tree, b
def kn(t, typ, **k):
    n = t.nodes.new(typ)
    for a, w in k.items():
        if a.startswith("i_"): n.inputs[a[2:].replace("_", " ")].default_value = w
        else: setattr(n, a, w)
    return n
def bild(t, pfad, farbe=False, vek=None, box=False, wie="REPEAT"):
    n = kn(t, "ShaderNodeTexImage", extension=wie); n.image = D.images.load(pfad, check_existing=True); n.image.colorspace_settings.name = "sRGB" if farbe else "Non-Color"
    if box: n.projection = "BOX"; n.projection_blend = .2
    if vek: t.links.new(vek, n.inputs["Vector"])
    return n
def lage(t, skala, art="Object"): c = kn(t, "ShaderNodeTexCoord"); m = kn(t, "ShaderNodeMapping"); m.inputs["Scale"].default_value = skala if hasattr(skala, "__len__") else (skala,) * 3; t.links.new(c.outputs[art], m.inputs["Vector"]); return m.outputs["Vector"]
def beule(t, b, hoehe, kraft, weite=.01, normal=None): n = kn(t, "ShaderNodeBump"); n.inputs["Strength"].default_value = kraft; n.inputs["Distance"].default_value = weite; t.links.new(hoehe, n.inputs["Height"]); t.links.new(n.outputs["Normal"], b.inputs["Normal"]); return n
def verlauf(t, ein, von, bis, a, b): n = kn(t, "ShaderNodeMapRange"); n.inputs["From Min"].default_value = von; n.inputs["From Max"].default_value = bis; n.inputs["To Min"].default_value = a; n.inputs["To Max"].default_value = b; t.links.new(ein, n.inputs["Value"]); return n.outputs["Result"]
def metall(name, farbe, rau, gebuerstet=1.):
    # Gebrauchsspuren: feine Kratzer, Flecken, unterschiedlicher Glanz
    m, t, b = stoff(name, farbe, rau, 1.); v = lage(t, 1.); n = kn(t, "ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 5; n.inputs["Detail"].default_value = 8; t.links.new(v, n.inputs["Vector"]); t.links.new(verlauf(t, n.outputs["Fac"], .35, .7, rau * .7, rau * 1.9), b.inputs["Roughness"])
    k = kn(t, "ShaderNodeTexNoise"); k.inputs["Scale"].default_value = 60; k.inputs["Detail"].default_value = 4; t.links.new(lage(t, (1, 1, 14)), k.inputs["Vector"]); beule(t, b, k.outputs["Fac"], .05 * gebuerstet, .01); return m
CHROM = metall("Stahl", (.62, .60, .56), .16); DUNKEL = metall("Dunkler Stahl", (.16, .16, .16), .3); MESSING = metall("Messing", (.80, .52, .20), .17)
GUMMI = stoff("Gummi", (.012, .012, .013), .55)[0]
GEWEBE, t, b = stoff("Mikrofongewebe", (.10, .10, .095), .4, 1.); w = [kn(t, "ShaderNodeTexWave", bands_direction=r) for r in "XZ"]
for x in w: x.inputs["Scale"].default_value = 22; t.links.new(lage(t, 1.), x.inputs["Vector"])
mx = kn(t, "ShaderNodeMath", operation="MAXIMUM"); t.links.new(w[0].outputs["Fac"], mx.inputs[0]); t.links.new(w[1].outputs["Fac"], mx.inputs[1]); beule(t, b, mx.outputs[0], .8, .012); t.links.new(verlauf(t, mx.outputs[0], .4, .9, .0, 1.), b.inputs["Metallic"])
def holz(name, ton, skala, glanz=.35):
    m, t, b = stoff(name, rau=.4, Coat_Weight=glanz, Coat_Roughness=.12); v = lage(t, skala); f = bild(t, PH + "smoked_walnut_veneer_diff_2k.jpg", True, v, True); h = kn(t, "ShaderNodeMix", data_type="RGBA", blend_type="MULTIPLY"); h.inputs[0].default_value = 1; t.links.new(f.outputs[0], h.inputs[6]); h.inputs[7].default_value = (*ton, 1); t.links.new(h.outputs[2], b.inputs["Base Color"])
    r = bild(t, PH + "smoked_walnut_veneer_rough_2k.jpg", False, v, True); t.links.new(verlauf(t, r.outputs[0], 0, 1, .15, .7), b.inputs["Roughness"]); d = bild(t, PH + "smoked_walnut_veneer_disp_2k.jpg", False, v, True); beule(t, b, d.outputs[0], .35, .02); return m
NUSS = holz("Nussholz", (.50, .27, .17), .45); KIRSCH = holz("Kirschholz", (.80, .30, .17), .6, .2)
def lack(name, f): return stoff(name, f, .38, Coat_Weight=.4, Coat_Roughness=.15)[0]
ROT, PETROL, GELB = lack("Rot", (.52, .07, .035)), lack("Petrol", (.015, .20, .25)), lack("Gelb", (.72, .40, .03))
def leuchte(name, f, k): m = D.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); e = kn(t, "ShaderNodeEmission"); e.inputs[0].default_value = (*f, 1); e.inputs[1].default_value = k; o = kn(t, "ShaderNodeOutputMaterial"); t.links.new(e.outputs[0], o.inputs[0]); return m

# ---------- Formen
def ding(name, p, f, m, glatt=True, eltern=None, uv=None):
    me = D.meshes.new(name); me.from_pydata([tuple(x) for x in p], [], f); me.update(); o = D.objects.new(name, me); S.collection.objects.link(o); me.materials.append(m)
    if glatt: me.shade_smooth()
    if eltern: o.parent = eltern
    if uv is not None: u = me.uv_layers.new(name="UV"); u.data.foreach_set("uv", np.asarray([uv[v] for l in me.polygons for v in l.vertices], np.float32).ravel())
    return o
def gruppe(name, eltern=None): o = D.objects.new(name, None); S.collection.objects.link(o); o.parent = eltern; return o
def gitterflaechen(n, m, zu=True): return [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(n - 1) for j in range(m if zu else m - 1)]
def rundung(pr, r, n=5):
    # Ecken eines Drehprofils abrunden, damit Kanten Licht fangen
    pr = [Vector(p) for p in pr]; o = [pr[0]]
    for a, b, c in zip(pr, pr[1:], pr[2:]):
        u, v = a - b, c - b; k = min(r, u.length * .45, v.length * .45); p, q = b + u.normalized() * k, b + v.normalized() * k
        for i in range(n + 1): s = i / n; o.append(p * (1 - s) ** 2 + b * 2 * s * (1 - s) + q * s * s)
    return o + [pr[-1]]
def dreh(name, profil, m, eltern, r=.012, n=96): pr = rundung(profil, r); return ding(name, [(p[0] * math.cos(2 * math.pi * j / n), p[0] * math.sin(2 * math.pi * j / n), p[1]) for p in pr for j in range(n)], gitterflaechen(len(pr), n), m, True, eltern)
def quader(name, g, m, eltern, ort=(0, 0, 0), kante=.015):
    x, y, z = g; o = ding(name, [(a * x, b * y, c * z) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m, True, eltern); o.location = ort; k = o.modifiers.new("Kante", "BEVEL"); k.width = kante; k.segments = 4; k.harden_normals = True; return o
def rohr(name, punkte, r, m, eltern=None):
    c = D.curves.new(name, "CURVE"); c.dimensions = "3D"; c.bevel_depth = r; c.bevel_resolution = 6; c.resolution_u = 16; s = c.splines.new("BEZIER"); s.bezier_points.add(len(punkte) - 1)
    for q, p in zip(s.bezier_points, punkte): q.co = p; q.handle_left_type = q.handle_right_type = "AUTO"
    o = D.objects.new(name, c); S.collection.objects.link(o); c.materials.append(m); o.parent = eltern; return o
def kugel(name, r, m, eltern, ort=(0, 0, 0), n=48, uv=False):
    p, u = [], []
    for i in range(n + 1):
        for j in range(2 * n + 1): a, w = math.pi * i / n, 2 * math.pi * j / (2 * n); p.append((r * math.sin(a) * math.cos(w), r * math.sin(a) * math.sin(w), r * math.cos(a))); u.append((j / (2 * n), 1 - i / n))
    o = ding(name, p, gitterflaechen(n + 1, 2 * n + 1, False), m, True, eltern, u if uv else None); o.location = ort; return o

def mikrofon(g):
    dreh("Fuß", [(0, .0), (.47, .0), (.47, .07), (.44, .10), (.31, .125), (.30, .17), (.27, .20), (.10, .225), (.085, .30), (0, .30)], CHROM, g, .02); dreh("Fußring", [(.475, .01), (.492, .02), (.492, .05), (.475, .06)], DUNKEL, g, .008); dreh("Stab", [(.05, .28), (.05, .80)], CHROM, g)
    for i in range(7): dreh("Gewinde", [(.05, .315 + i * .018), (.066, .323 + i * .018), (.05, .331 + i * .018)], DUNKEL, g, .003, 48)
    dreh("Muffe", [(.05, .66), (.092, .67), (.092, .80), (.07, .83), (0, .83)], MESSING, g, .012); 
    for i in range(24): a = 2 * math.pi * i / 24; o = quader("Rändel", (.006, .005, .045), MESSING, g, (.094 * math.cos(a), .094 * math.sin(a), .735), .003); o.rotation_euler[2] = a
    k = gruppe("Kopf", g); k.location = (0, 0, 1.45); k.rotation_euler = (math.radians(-9), math.radians(-11), 0)
    X, Y, Z, n = .37, .31, .57, 144
    def schnitt(z, auf=0.):  # Umriss des Kopfs in Höhe z: Rechteck mit runden Schultern
        u = min(1, abs(z) / Z); s = (1 - u ** 3.2) ** (1 / 3.2); return [((X * s + auf) * math.copysign(abs(math.cos(a)) ** .72, math.cos(a)), (Y * s + auf) * math.copysign(abs(math.sin(a)) ** .72, math.sin(a))) for a in (2 * math.pi * j / n for j in range(n))]
    def schale(name, lagen, m): return ding(name, [(x, y, z) for z, auf in lagen for x, y in schnitt(z, auf)], gitterflaechen(len(lagen), n), m, True, k)
    schale("Gewebe", [(z, -.045) for z in np.linspace(-.555, .555, 40)], GEWEBE)
    for i in range(-4, 5):  # Rippen mit runder Vorderkante
        z = i * .118; hb = .036 if i else .056; schale("Rippe", [(max(-.569, min(.569, z + hb * math.sin(w))), -.05 + .062 * max(0, math.cos(w)) ** .5) for w in np.linspace(-math.pi / 2, math.pi / 2, 13)], CHROM)
    for z in (-1, 1): schale("Kappe", [(z * q, a) for q, a in ((.505, -.05), (.505, .006), (.512, .012), (.53, .012), (.545, .010), (.558, .006), (.566, .0), (.5699, -.004))], CHROM)
    def bogen(name, breite, dick, quer, m):  # Bügel über den Kopf
        p = []
        for w in np.linspace(0, 2 * math.pi, 161)[:-1]:
            z = (Z + .004) * math.copysign(abs(math.sin(w)) ** .62, math.sin(w)); h = ((Y if quer else X) + .004) * math.copysign(abs(math.cos(w)) ** .62, math.cos(w)); f = 1 + dick / .45
            for a, b in ((-breite, 1.), (-breite, f), (breite, f), (breite, 1.)): p.append((a, h * b, z * b) if quer else (h * b, a, z * b))
        o = ding(name, p, [((i * 4 + j), (i * 4 + (j + 1) % 4), (((i + 1) % 160) * 4 + (j + 1) % 4), (((i + 1) % 160) * 4 + j)) for i in range(160) for j in range(4)], m, True, k); q = o.modifiers.new("Kante", "BEVEL"); q.width = .006; q.segments = 3; q.harden_normals = True
    bogen("Mittelsteg", .032, .018, True, CHROM); bogen("Seitenband", .035, .014, False, CHROM)
    s = gruppe("Plakette", k); s.location = (0, -.338, 0); s.rotation_euler = (math.pi / 2, 0, 0); dreh("Plakette", [(0, .02), (.052, .02), (.060, .012), (.060, 0)], MESSING, s, .006, 64); dreh("Emaille", [(0, .024), (.036, .024), (.038, .02)], ROT, s, .002, 48)
    for v in (-1, 1): q = gruppe("Schraube", g); q.location = (v * .13, 0, .84); q.rotation_euler = (0, v * math.pi / 2, 0); dreh("Schraube", [(0, .03), (.045, .03), (.052, .02), (.052, -.04)], MESSING, q, .006, 32); quader("Schlitz", (.04, .005, .004), GUMMI, q, (0, 0, .03), .001)
    quader("Gelenk", (.11, .06, .075), DUNKEL, g, (0, 0, .87), .03); rohr("Kabel", [(0, .12, .9), (.05, .42, .62), (.12, .60, .10), (.5, .9, .035), (1.1, .75, .035), (1.5, 1.4, .035), (.7, 2.2, .035), (-1.5, 2.5, .035)], .028, GUMMI, g)
def globus(g):
    dreh("Holzfuß", [(0, 0), (.50, 0), (.52, .03), (.50, .07), (.42, .10), (.36, .11), (.33, .16), (.20, .20), (.12, .24), (.085, .30), (0, .30)], NUSS, g, .018); dreh("Messingring", [(.505, .028), (.535, .035), (.535, .055), (.505, .062)], MESSING, g, .008); dreh("Säule", [(0, .27), (.10, .27), (.11, .29), (.07, .32), (.045, .36), (.075, .39), (.05, .42), (0, .435)], MESSING, g, .01, 64)
    k = gruppe("Neigung", g); k.location = (0, 0, 1.3); k.rotation_euler = (0, .41, 0)
    m, t, b = stoff("Globus", rau=.32, Coat_Weight=.7, Coat_Roughness=.08); u = kn(t, "ShaderNodeUVMap").outputs[0]; t.links.new(bild(t, TX + "globus.png", True, u).outputs[0], b.inputs["Base Color"]); beule(t, b, bild(t, TX + "globus_hoehe.png", False, u).outputs[0], .55, .02)
    n = kn(t, "ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 9; n.inputs["Detail"].default_value = 10; t.links.new(verlauf(t, n.outputs[0], .4, .72, .05, .28), b.inputs["Coat Roughness"])
    o = kugel("Kugel", .74, m, k, n=96, uv=True); g["kugel"] = o.name
    for z in (-1, 1): dreh("Pol", [(.0, z * .775), (.05, z * .77), (.075, z * .738)], MESSING, k, .004, 48); dreh("Achse", [(.018, z * .74), (.018, z * .93)], MESSING, k, 0, 24); dreh("Knauf", [(.03, z * .885), (.03, z * .905), (.018, z * .915), (.05, z * .945), (.052, z * .97), (.03, z * 1.0), (0, z * 1.008)], MESSING, k, .01, 48)
    p, n = [], 129  # Meridian mit Gradstrichen
    for i in range(n):
        a = math.radians(-91 - 26 + (182 + 26) * i / (n - 1))
        for r, y in ((.815, -.03), (.875, -.03), (.875, .03), (.815, .03)): p.append((r * math.cos(a), y, r * math.sin(a)))
    o = ding("Meridian", p, gitterflaechen(n, 4) + [(3, 2, 1, 0), tuple(range(4 * n - 4, 4 * n))], MESSING, True, k); q = o.modifiers.new("Kante", "BEVEL"); q.width = .007; q.segments = 3; q.harden_normals = True; q.limit_method = "ANGLE"
    for i in range(-17, 18):
        a = math.radians(i * 5); la = .018 if i % 2 else .028; s = quader("Strich", (la, .0012, .0022), GUMMI, k, ((.848 - .0) * math.cos(a), -.0306, .848 * math.sin(a)), .0003); s.rotation_euler = (0, -a, 0)
SCHALEN = {}
def schale_stoff(name, f):
    if name in SCHALEN: return SCHALEN[name]
    m, t, b = stoff(name, f, .36, Subsurface_Weight=.35, Subsurface_Scale=.05, Coat_Weight=.25, Coat_Roughness=.25); b.inputs["Subsurface Radius"].default_value = (1, .45, .05); v = kn(t, "ShaderNodeTexVoronoi"); v.inputs["Scale"].default_value = 26; t.links.new(lage(t, 1.), v.inputs["Vector"]); n = kn(t, "ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 7
    h = kn(t, "ShaderNodeMath", operation="ADD"); t.links.new(verlauf(t, v.outputs["Distance"], 0, .35, -.7, 0), h.inputs[0]); t.links.new(n.outputs[0], h.inputs[1]); beule(t, b, h.outputs[0], .5, .016); SCHALEN[name] = m; return m
NASS = stoff("Tropfen", (1., .75, .4), .02, Transmission_Weight=1., IOR=1.36)[0]
def haelfte(g, bildname, f, R, ort, n):
    # Schale als Halbkugel mit gerundetem Schnittrand, dazu die Schnittfläche mit echtem Relief
    o = gruppe("Hälfte", g); o.location = V(*ort); o.rotation_euler = V(*n).normalized().to_track_quat("Z", "Y").to_euler(); m = schale_stoff("Schale " + bildname, f); N = 128
    dreh("Schale", [(R * math.sin(a), -R * math.cos(a)) for a in np.linspace(.001, math.pi / 2 - .03, 48)] + [(R * .996, -.006), (R * .985, .006), (R * .965, .008)], m, o, 0, N)
    im = D.images.load(TX + bildname + "_hoehe.png", check_existing=True); w = im.size[0]; hh = np.empty(w * w * im.channels, np.float32); im.pixels.foreach_get(hh); hh = hh.reshape(w, w, -1)[..., 0]
    p, u, NR, NW = [], [], 150, 360
    for i in range(NR + 1):
        r = i / NR * .972
        for j in range(NW): a = 2 * math.pi * j / NW; x, y = r * math.cos(a), r * math.sin(a); q = hh[min(w - 1, int((y + 1) / 2 * w)), min(w - 1, int((x + 1) / 2 * w))]; p.append((x * R, y * R, (q - .3) * .05 * R + .004 - .006 * r)); u.append((x / 2 + .5, y / 2 + .5))
    m2, t, b = stoff("Fleisch " + bildname, rau=.2, Subsurface_Weight=.75, Subsurface_Scale=.10, Coat_Weight=.6, Coat_Roughness=.05); b.inputs["Subsurface Radius"].default_value = (1, .55, .08); uv = kn(t, "ShaderNodeUVMap").outputs[0]; t.links.new(bild(t, TX + bildname + ".png", True, uv, wie="EXTEND").outputs[0], b.inputs["Base Color"]); na = bild(t, TX + bildname + "_nass.png", False, uv, wie="EXTEND").outputs[0]; t.links.new(verlauf(t, na, 0, 1, .55, .10), b.inputs["Roughness"]); t.links.new(verlauf(t, na, 0, 1, .0, .9), b.inputs["Coat Weight"]); beule(t, b, bild(t, TX + bildname + "_hoehe.png", False, uv, wie="EXTEND").outputs[0], .5, .02 * R)
    ding("Schnitt", p, gitterflaechen(NR + 1, NW), m2, True, o, u)
    for i in range(9): a, r = rng.random() * 6.28, R * (.25 + .6 * rng.random()); d = kugel("Tropfen", .008 + .014 * rng.random() ** 2, NASS, o, (r * math.cos(a), r * math.sin(a), .018 * R + .006), 12); d.scale[2] = .6
def obst(g):
    m = schale_stoff("Schale orange", (.90, .165, .002)); o = kugel("Orange", .52, m, g, V(.25, .5, -.55), 96); o.scale[2] = .95; o.rotation_euler = (.5, .35, 0); s = gruppe("Stiel", o); s.location = (0, 0, .512); dreh("Stiel", [(0, .012), (.028, .012), (.042, .002), (.05, -.012)], stoff("Stielansatz", (.13, .16, .04), .8)[0], s, .006, 10)
    haelfte(g, "orange", (.90, .165, .002), .52, (-.42, .43, .12), (-.12, .5, .86)); haelfte(g, "orange", (.90, .165, .002), .50, (.52, .30, .42), (.3, .86, .42)); haelfte(g, "zitrone", (.92, .66, .03), .33, (-.2, .24, .97), (.12, .72, .68))

def kartenform(name, w, h, dicke, vorn, hinten, eltern, biegung=0.):
    N, p, u, f = 14, [], [], []; r = .07; aus = []
    for cx, cy, a0 in ((w - r, h - r, 0), (-w + r, h - r, 90), (-w + r, -h + r, 180), (w - r, -h + r, 270)): aus += [(cx + r * math.cos(math.radians(a0 + 90 * i / N)), cy + r * math.sin(math.radians(a0 + 90 * i / N))) for i in range(N + 1)]
    for s in (1, -1):
        for x, y in aus: p.append((x, y, s * dicke + biegung * (x / w) ** 2)); u.append((x / w / 2 + .5, y / h / 2 + .5) if s > 0 else (.5 - x / w / 2, y / h / 2 + .5))
    n = len(aus); f = [tuple(range(n)), tuple(reversed(range(n, 2 * n)))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]; o = ding(name, p, f, vorn, False, eltern, u); o.data.materials.append(hinten); o.data.materials.append(KANTE); o.data.polygons[1].material_index = 1
    for i in range(2, len(f)): o.data.polygons[i].material_index = 2
    return o
KANTE = stoff("Karton", (.74, .68, .55), .7)[0]; MOTIV = {}
def motivstoff(n):
    if n in MOTIV: return MOTIV[n]
    m, t, b = stoff("Motiv " + n, rau=.42, Coat_Weight=.25, Coat_Roughness=.2); u = kn(t, "ShaderNodeUVMap").outputs[0]
    if n == "rücken": t.links.new(bild(t, os.path.join(HIER, "..", "ruecken.png"), True, u, wie="EXTEND").outputs[0], b.inputs["Base Color"])
    else:
        mp = kn(t, "ShaderNodeMapping"); mp.inputs["Scale"].default_value = (.70, 1.13, 1); mp.inputs["Location"].default_value = (.15, -.065, 0); t.links.new(u, mp.inputs[0]); f = bild(t, os.path.join(REPO, "bilder", f"motiv-{n}.webp"), True, mp.outputs[0], wie="CLIP"); x = kn(t, "ShaderNodeMix", data_type="RGBA"); t.links.new(f.outputs[1], x.inputs[0]); x.inputs[6].default_value = (.76, .70, .57, 1)
        s = kn(t, "ShaderNodeSeparateXYZ"); t.links.new(u, s.inputs[0]); c = kn(t, "ShaderNodeMath", operation="COMPARE"); t.links.new(s.outputs[0], c.inputs[0]); c.inputs[1].default_value = .5; c.inputs[2].default_value = .43; q = kn(t, "ShaderNodeMath", operation="MULTIPLY"); t.links.new(c.outputs[0], q.inputs[0]); t.links.new(f.outputs[1], q.inputs[1]); t.links.new(q.outputs[0], x.inputs[0]); t.links.new(f.outputs[0], x.inputs[7]); t.links.new(x.outputs[2], b.inputs["Base Color"])
    MOTIV[n] = m; return m
def torkarte(g):
    # Karte aus einem feinen Gitter, damit sie sich beim Abheben biegen kann. Die Glut leuchtet um den versinkenden Gegenstand
    w, h, r, d, nx, ny = .63, .88, .10, .012, 20, 41; ys = np.concatenate([-h + r - r * np.cos(np.linspace(0, math.pi / 2, 9)), np.linspace(-h + r, h - r, ny - 18 + 2)[1:-1], h - r + r * np.sin(np.linspace(0, math.pi / 2, 9))]); p, u = [], []
    for s in (1, -1):
        for y in ys: b = w - r + math.sqrt(max(0, r * r - max(0, abs(y) - h + r) ** 2)); p += [(b * (2 * i / nx - 1), y, s * d) for i in range(nx + 1)]; u += [(b * (2 * i / nx - 1) / w / 2 + .5, y / h / 2 + .5) for i in range(nx + 1)]
    n, m = len(ys), nx + 1; oben = gitterflaechen(n, m, False); oben = [tuple(reversed(f)) for f in oben]; unten = [tuple(n * m + v for v in reversed(f)) for f in oben]; rand = [i for i in range(m)] + [k * m + m - 1 for k in range(1, n)] + [(n - 1) * m + i for i in range(m - 2, -1, -1)] + [k * m for k in range(n - 2, 0, -1)]
    seite = [(a, a + n * m, b + n * m, b) for a, b in zip(rand, rand[1:] + rand[:1])]; mt = motivstoff("rücken").copy(); t = mt.node_tree; b = next(x for x in t.nodes if x.type == "BSDF_PRINCIPLED")
    o = ding("Torkarte", p, oben + unten + seite, mt, False, g, u); o.data.materials.append(KANTE)
    for i in range(len(oben) + len(unten), len(o.data.polygons)): o.data.polygons[i].material_index = 1
    k = lage(t, (1.0, .85, 0)); l = kn(t, "ShaderNodeVectorMath", operation="LENGTH"); t.links.new(k, l.inputs[0]); a = kn(t, "ShaderNodeAttribute", attribute_type="OBJECT", attribute_name="glut"); e = verlauf(t, l.outputs["Value"], .30, .80, 1, 0); q = kn(t, "ShaderNodeMath", operation="POWER"); q.inputs[1].default_value = 2.2; t.links.new(e, q.inputs[0]); b.inputs["Coat Weight"].default_value = 0; b.inputs["Roughness"].default_value = .85; b.inputs["Specular IOR Level"].default_value = .12; s = kn(t, "ShaderNodeMath", operation="MULTIPLY"); t.links.new(q.outputs[0], s.inputs[0]); t.links.new(a.outputs["Fac"], s.inputs[1]); t.links.new(s.outputs[0], b.inputs["Emission Strength"]); b.inputs["Emission Color"].default_value = (1, .40, .06, 1)
    o.shape_key_add(name="flach"); sk = o.shape_key_add(name="bogen")
    for v, q in zip(o.data.vertices, sk.data): q.co = v.co + Vector((0, 0, .16 * (v.co.x / w) ** 2))
    o["glut"] = 0.; li = D.lights.new("Glut", "POINT"); li.color = (1, .55, .18); li.energy = 0; li.shadow_soft_size = .25; x = D.objects.new("Glut", li); S.collection.objects.link(x); x.visible_camera = False; return o, x
def kartenhaus(g):
    na = ["power-bi", "weltlage", "karten", "obstsalat", "lineage", "power-bi"]; i = 0
    for ox, oz in ((-.42, .52), (.42, .52), (0, 1.58)):
        for s in (-1, 1): o = kartenform("Karte", .38, .53, .008, motivstoff({(-1, .52): na[1], (1, .52): na[3]}.get((s, oz), na[0 if s > 0 else 4]) if ox >= 0 else na[2 - (s > 0)]), motivstoff("rücken"), g, .006); o.matrix_basis = Matrix.Translation((ox + s * .16, 0, oz)) @ Matrix.Rotation(-s * .3, 4, "Y") @ Matrix(((0, 0, s, 0), (s, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))); i += 1
    o = kartenform("Karte", .40, .72, .008, motivstoff("rücken"), motivstoff("rücken"), g); o.location = (0, 0, 1.045); o.rotation_euler = (0, 0, math.pi / 2)
def regal(g):
    for e in range(3): quader("Brett", (.88, .52, .045), KIRSCH, g, (0, 0, .07 + .72 * e), .018)
    for x in (-1, 1):
        for y in (-1, 1): q = gruppe("Stange", g); q.location = (x * .78, y * .43, 0); dreh("Stange", [(.03, .0), (.03, 1.56), (.052, 1.565), (.052, 1.60), (.03, 1.625), (0, 1.628)], MESSING, q, .008, 32)
    F = [ROT, PETROL, GELB]
    for i in range(-1, 2):
        quader("Würfel", (.13 + .02 * i,) * 3, F[(i + 3) % 3], g, (i * .42, 0, .835 + .13 + .02 * i), .018).rotation_euler[2] = .2 * i; q = gruppe("Fass", g); q.location = (i * .36, -.12, .115); dreh("Fass", [(0, 0), (.115, 0), (.135, .08), (.14, .15), (.135, .22), (.115, .30), (0, .30)], F[(i + 4) % 3], q, .02, 64)
        for z in (.06, .24): dreh("Reifen", [(.128, z), (.139, z + .003), (.141, z + .022), (.130, z + .026)], MESSING, q, .003, 64)
        rohr("Faden", [(i * .36, -.12, .41), (i * .30, -.2, .55), (-i * .36, -.12, .68), (-i * .42, -.05, .85)], .012, F[(i + 1) % 3], g); rohr("Faden", [(i * .42, -.03, 1.1), (i * .2, -.2, 1.25), (math.copysign(.36, i + .5), -.1, 1.45), (math.copysign(.42, i + .5), -.06, 1.62)], .012, F[(2 - i) % 3], g)
    P = stoff("Papier", (.80, .75, .62), .6, Emission_Color=(.80, .72, .55, 1), Emission_Strength=.12)[0]
    for s in (-1, 1):
        q = gruppe("Tafel", g); q.location = (s * .42, .05, 1.86); q.rotation_euler = (-.16, 0, 0); quader("Rahmen", (.34, .025, .25), NUSS, q, kante=.012); quader("Blatt", (.285, .004, .195), P, q, (0, -.026, 0), .002)
        for i in range(6): h = .04 + .12 * ((i * 37 + (s > 0) * 23) % 10) / 10; quader("Balken", (.028, .004, h), F[(i + 2) % 3], q, (-.225 + i * .09, -.031, -.165 + h), .002)

# ---------- Tisch, Raum und Licht
def filz():
    m, t, b = stoff("Filz", rau=.95, Sheen_Weight=.5, Sheen_Roughness=.4); b.inputs["Sheen Tint"].default_value = (.12, .55, .55, 1); v = lage(t, .42); f = bild(t, PH + "polar_fleece_diff_2k.jpg", True, v); h = kn(t, "ShaderNodeHueSaturation"); h.inputs["Saturation"].default_value = 0; t.links.new(f.outputs[0], h.inputs["Color"]); r = kn(t, "ShaderNodeValToRGB"); r.color_ramp.elements[0].position = .25; r.color_ramp.elements[0].color = (.003, .034, .036, 1); r.color_ramp.elements[1].position = .62; r.color_ramp.elements[1].color = (.010, .118, .122, 1); t.links.new(h.outputs[0], r.inputs[0])
    gross = kn(t, "ShaderNodeTexNoise"); gross.inputs["Scale"].default_value = .9; gross.inputs["Detail"].default_value = 6; x = kn(t, "ShaderNodeMix", data_type="RGBA", blend_type="MULTIPLY"); x.inputs[0].default_value = .55; t.links.new(r.outputs[0], x.inputs[6]); t.links.new(gross.outputs[0], x.inputs[7]); 
    # Wollstruktur: verfilzte, kurze Fasern in zwei Richtungen und feine Körnung
    fein = []
    for sk, de in (((26, 95, 1), .4), ((90, 24, 1), 1.3), ((60, 60, 1), 0.)):
        mp = kn(t, "ShaderNodeMapping"); mp.inputs["Scale"].default_value = sk; mp.inputs["Rotation"].default_value = (0, 0, de); q = kn(t, "ShaderNodeTexNoise"); q.inputs["Scale"].default_value = 1; q.inputs["Detail"].default_value = 3; q.inputs["Distortion"].default_value = 1.6; t.links.new(kn(t, "ShaderNodeTexCoord").outputs["Object"], mp.inputs[0]); t.links.new(mp.outputs[0], q.inputs["Vector"]); fein.append(q.outputs[0])
    s1 = kn(t, "ShaderNodeMath", operation="MAXIMUM"); t.links.new(fein[0], s1.inputs[0]); t.links.new(fein[1], s1.inputs[1]); s2 = kn(t, "ShaderNodeMath", operation="ADD"); t.links.new(s1.outputs[0], s2.inputs[0]); t.links.new(fein[2], s2.inputs[1]); wolle = verlauf(t, s2.outputs[0], .85, 1.3, .45, 1.75)
    y = kn(t, "ShaderNodeVectorMath", operation="SCALE"); t.links.new(x.outputs[2], y.inputs[0]); t.links.new(wolle, y.inputs["Scale"]); t.links.new(y.outputs[0], b.inputs["Base Color"]); beule(t, b, s2.outputs[0], .8, .03); ding("Filz", [(-14, -9, 0), (14, -9, 0), (14, 5.6, 0), (-14, 5.6, 0)], [(0, 1, 2, 3)], m, False)
    quader("Tischkante", (14, .28, .22), NUSS, None, (0, 5.85, -.06), .07)
    # lose Fasern, dichter dort, wo die Kamera entlangfährt
    fa, t, b = stoff("Fasern", (.028, .135, .125), .9); i = kn(t, "ShaderNodeHairInfo"); ra = kn(t, "ShaderNodeValToRGB"); ra.color_ramp.elements[0].color = (.02, .17, .175, 1); ra.color_ramp.elements[1].color = (.09, .40, .40, 1); t.links.new(i.outputs["Random"], ra.inputs[0]); t.links.new(ra.outputs[0], b.inputs["Base Color"])
    N = 300000; c = D.hair_curves.new("Fasern"); c.add_curves([5] * N); x = rng.uniform(-10, 9, N); y = rng.uniform(-5, 5.5, N); w = rng.random(N) * 2 * np.pi; l = .025 + .05 * rng.random(N) ** 2; st = .15 + .75 * rng.random(N) ** 2; kr = rng.normal(0, 1.3, N); P = np.zeros((N, 5, 3), np.float32); P[:, 0] = np.stack([x, y, np.zeros(N) - .002], 1)
    for k in range(1, 5): a = w + kr * k / 4; q = l / 4; P[:, k] = P[:, k - 1] + np.stack([np.cos(a) * q, np.sin(a) * q, q * st * (1 - .45 * k)], 1)
    P[..., 2] = np.maximum(P[..., 2], .001); c.attributes["position"].data.foreach_set("vector", P.ravel()); ra = c.attributes.get("radius") or c.attributes.new("radius", "FLOAT", "POINT"); ra.data.foreach_set("value", np.tile(np.array([.0013, .0013, .0012, .001, .0005], np.float32), N)); o = D.objects.new("Fasern", c); S.collection.objects.link(o); c.materials.append(fa); o.cycles.use_deform_motion = False
def raum():
    wand, t, b = stoff("Wand", (.055, .062, .06), .9); n = kn(t, "ShaderNodeTexNoise"); n.inputs["Scale"].default_value = .6; n.inputs["Detail"].default_value = 8; beule(t, b, n.outputs[0], .5, .2); ding("Wand", [(-40, 17, -8), (40, 17, -8), (40, 17, 22), (-40, 17, 22)], [(0, 1, 2, 3)], wand, False)
    mond = leuchte("Mond", (.16, .36, .75), .22)
    for x in (4.65, 6.35):
        for z, h in ((2.75, 1.0), (4.95, .95)): ding("Scheibe", [(x - .75, 16.8, z - h), (x + .75, 16.8, z - h), (x + .75, 16.8, z + h), (x - .75, 16.8, z + h)], [(0, 1, 2, 3)], mond, False)
    birne = [leuchte("Birne%d" % i, f, k) for i, (f, k) in enumerate((((1., .42, .10), 34.), ((1., .52, .18), 14.), ((1., .34, .06), 60.)))]
    for k, (y, h, du) in enumerate(((15.5, 3.6, .7), (14.2, 2.2, 1.1), (16.2, 6.4, .5))):  # Lichterketten im Hintergrund
        for i in range(-15, 17): x = i * (1.75 + .5 * k) + k * .6 + rng.uniform(-.3, .3); bo = (x / 5.2 + k * .37) % 1; z = h + du * 2.6 * (bo - .5) ** 2 * 2; kugel("Birne", .04 + .035 * rng.random() ** 2, birne[int(rng.integers(3))], None, (x, y, z), 8)
    dunkel = holz("Dunkles Holz", (.22, .12, .08), .2, 0)
    quader("Wandbord", (9, .5, .08), dunkel, None, (-9, 16, 1.5), .02)
    for i in range(22): h = .3 + .8 * rng.random(); quader("Werkzeug", (.12 + .25 * rng.random(), .2, h), [dunkel, PETROL, ROT, DUNKEL][int(rng.integers(4))], None, (-17 + i * .78, 15.9, 1.58 + h), .03)
L0 = V(.2, 6.1, -1.5)
def lampe():
    g = gruppe("Lampe"); g.location = L0; em, t, b = stoff("Emaille", (.012, .085, .075), .22, Coat_Weight=1.); em.use_backface_culling = False; innen = stoff("Emaille innen", (.85, .78, .62), .4)[0]
    dreh("Schirm", [(.58, 0), (.59, .02), (.50, .14), (.24, .42), (.15, .50), (.14, .62), (.05, .66), (0, .66)], em, g, .03); dreh("Schirm innen", [(.57, .004), (.49, .135), (.23, .40), (0, .44)], innen, g, .02); kugel("Glühbirne", .15, leuchte("Glut", (1., .62, .28), 60.), g, (0, 0, .16), 24); rohr("Kabel", [(0, 0, .64), (0, 0, 9)], .02, GUMMI, g)
    l = D.lights.new("Licht", "SPOT"); l.energy = 5600; l.color = (1., .72, .43); l.spot_size = math.radians(104); l.spot_blend = .35; l.shadow_soft_size = .32; o = D.objects.new("Licht", l); o.location = L0 + Vector((0, 0, -.05)); S.collection.objects.link(o)
    f = D.lights.new("Fülle", "AREA"); f.energy = 250; f.color = (1., .80, .60); f.size = 7; f.size_y = 2.5; f.shape = "RECTANGLE"; q = D.objects.new("Fülle", f); S.collection.objects.link(q); q.visible_camera = False
    k = D.lights.new("Mondlicht", "AREA"); k.energy = 1500; k.color = (.35, .58, 1.); k.size = 4; r = D.objects.new("Mondlicht", k); r.location = V(20, 8, 2); r.rotation_euler = (V(0, .8, 0) - r.location).to_track_quat("-Z", "Y").to_euler(); S.collection.objects.link(r); r.visible_camera = False; return o, q, g
def welt():
    w = D.worlds.new("Welt"); S.world = w; w.use_nodes = True; t = w.node_tree; t.nodes.clear(); o = kn(t, "ShaderNodeOutputWorld"); h = kn(t, "ShaderNodeBackground"); d = kn(t, "ShaderNodeBackground"); d.inputs[0].default_value = (.004, .008, .010, 1); e = kn(t, "ShaderNodeTexEnvironment"); e.image = D.images.load(PH + "cayley_interior_2k.hdr"); t.links.new(e.outputs[0], h.inputs[0]); h.inputs[1].default_value = .07; p = kn(t, "ShaderNodeLightPath"); x = kn(t, "ShaderNodeMixShader"); t.links.new(p.outputs["Is Camera Ray"], x.inputs[0]); t.links.new(h.outputs[0], x.inputs[1]); t.links.new(d.outputs[0], x.inputs[2]); t.links.new(x.outputs[0], o.inputs[0])
def dunst():
    m = D.materials.new("Dunst"); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); v = kn(t, "ShaderNodeVolumeScatter"); v.inputs["Color"].default_value = (1, .95, .88, 1); v.inputs["Density"].default_value = .0055; v.inputs["Anisotropy"].default_value = .35; o = kn(t, "ShaderNodeOutputMaterial"); t.links.new(v.outputs[0], o.inputs["Volume"]); quader("Dunst", (11, 9, 5.5), m, None, (0, 1, 4.9), 0).modifiers.clear()
STAUB = []
def staub():
    m = stoff("Staub", (.9, .8, .65), .9)[0]; f = kugel("Staub", 1., m, None, (0, 0, -50), 6).data
    for i in range(260): o = D.objects.new("Staub", f); o.location = (rng.uniform(-7, 7), rng.uniform(-3, 3.5), rng.uniform(.3, 4.5)); s = .003 + .005 * rng.random() ** 2; o.scale = (s, s * (.5 + rng.random()), s); STAUB.append((o, o.location.copy(), o.scale.copy(), rng.random(3) * 6.28)); S.collection.objects.link(o)

t0 = time.time(); filz(); raum(); LICHT, FUELL, SCHIRM = lampe(); welt(); dunst(); staub(); OBJ = []
for i, (n, f) in enumerate((("Mikrofon", mikrofon), ("Globus", globus), ("Kartenhaus", kartenhaus), ("Obst", obst), ("Regal", regal))): g = gruppe(n); f(g); OBJ.append(g)
TOR = [torkarte(None) for _ in OBJ]; TEILE = [[o for o in g.children_recursive if o.type != "EMPTY"] for g in OBJ]; LAMPENTEILE = [SCHIRM, *SCHIRM.children_recursive]; GLUEH = next(n for n in D.materials["Glut"].node_tree.nodes if n.type == "EMISSION").inputs[1]

# ---------- Kamera nach Ablaufplan
def kurve(k, t):
    if t <= k[0][0]: return k[0][1:]
    if t >= k[-1][0]: return k[-1][1:]
    i = max(j for j in range(len(k)) if k[j][0] < t); a, b = k[i], k[i + 1]; h = b[0] - a[0]; u = (t - a[0]) / h
    def st(j, d):
        if j <= 0 or j >= len(k) - 1: return 0
        l = (k[j][d] - k[j - 1][d]) / (k[j][0] - k[j - 1][0]); r = (k[j + 1][d] - k[j][d]) / (k[j + 1][0] - k[j][0]); return 0 if l * r <= 0 else 2 * l * r / (l + r)
    return [(2 * u ** 3 - 3 * u * u + 1) * a[d] + (u ** 3 - 2 * u * u + u) * st(i, d) * h + (3 * u * u - 2 * u ** 3) * b[d] + (u ** 3 - u * u) * st(i + 1, d) * h for d in range(1, len(a))]
c = D.cameras.new("Kamera"); cam = D.objects.new("Kamera", c); S.collection.objects.link(cam); S.camera = cam; c.sensor_fit = "VERTICAL"; c.dof.use_dof = True; c.dof.aperture_blades = 9; c.clip_end = 100
def stelle(t):
    k, z, l, o = kurve(A["kamera"], t), kurve(A["ziel"], t), kurve(A["linse"], t), kurve(A["oben"], t)[0]; p, q = V(*k), V(*z); ob = V(0, 1 - o, -o - 1e-4); f = (q - p).normalized(); re = f.cross(ob).normalized(); u = re.cross(f); cam.matrix_world = Matrix((re, u, -f)).transposed().to_4x4(); cam.location = p
    c.angle = math.radians(l[0]); c.dof.focus_distance = (V(*kurve(A["schaerfe"], t)) - p).length; c.dof.aperture_fstop = c.lens / 1000 / (2 * l[1]) * 1.25
    an = 0
    for ab, w in A["lampe"]: an = w if t >= ab else an
    hoch = max(0, min(1, (k[1] - 1.6) / 3.4)); hoch = hoch * hoch * (3 - 2 * hoch); D.objects["Fasern"].location.z = -.004 * hoch  # von oben gesehen legen sich die Fasern
    LICHT.data.energy = 5600 * an * (1 - .45 * hoch); FUELL.data.energy = 250 * an * l[3]; GLUEH.default_value = 60 * an + .02
    for i, (g, (karte, glut)) in enumerate(zip(OBJ, TOR)):
        s, e = A["start"][i], A["ende"][i]; m = max(0, min(1, (t - A["wandel"][0] - i * A["wandel"][2]) / A["wandel"][1])); m = m ** 3 * (m * (6 * m - 15) + 10); st = lambda a, b: (lambda q: q * q * (3 - 2 * q))(max(0, min(1, (m - a) / (b - a))))
        ort = V(s[0] + (e[0] - s[0]) * m, 0, s[1] + (e[1] - s[1]) * m); w = s[2] + (-e[2] - s[2]) * m; tief, gr = st(.16, .8), 1 - .42 * st(0, .6); g.location = ort - Vector((0, 0, 1.45 * tief)); g.rotation_euler = (0, 0, w); g.scale = (gr,) * 3
        u = max(0, min(1, (m - .66) / .34)); hub = u * (1 - u) ** 2 * 4; karte.location = ort + Vector((0, 0, .016 + .55 * hub)); karte.rotation_euler = (.10 * hub, -.12 * hub, w); karte.scale = (max(.02, st(0, .3)),) * 2 + (1,); karte.data.shape_keys.key_blocks["bogen"].value = min(1, 1.5 * hub); gl = st(.03, .22) * (1 - st(.62, .86)) * an; karte["glut"] = 2.2 * gl; glut.location = ort + Vector((0, 0, .32)); glut.data.energy = 14 * gl
        for o in (karte, glut): o.hide_render = m <= .001
        for o in TEILE[i]: o.hide_render = m > .82
    D.objects[OBJ[1]["kugel"]].rotation_euler[2] = math.radians(-268 + 8 * t); FUELL.location = V(-1 + k[0] * .8, 5, 9); FUELL.rotation_euler = (V(k[0] * .8 + 1, .8, 0) - FUELL.location).to_track_quat("-Z", "Y").to_euler()
    for o in LAMPENTEILE: o.hide_render = k[1] > 4.2
    st = max(0, min(1, (5.4 - k[1]) / 2.5))
    for o, ort, gr, ph in STAUB: o.location = ort + Vector((.14 * math.sin(.5 * t + ph[0]), .14 * math.sin(.45 * t + ph[1]), .12 * math.sin(.4 * t + ph[2]) - .03 * t)); o.scale = gr * max(st, .001)
def verfilme(bilder):
    # Jedes Bild als Schlüsselbild, nur so kennt Blender die Bewegung für die Unschärfe
    bpy.context.preferences.edit.keyframe_new_interpolation_type = "LINEAR"; cam.rotation_mode = "QUATERNION"; alt = None
    for i in range(-1, bilder + 1):
        stelle(max(0, i / 30)); q = cam.rotation_quaternion.copy(); q = -q if alt and q.dot(alt) < 0 else q; cam.rotation_quaternion = q; alt = q; ks = lambda o, *n: [o.keyframe_insert(x, frame=i) for x in n]
        ks(cam, "location", "rotation_quaternion"); ks(c, "lens"); ks(c.dof, "focus_distance", "aperture_fstop"); ks(FUELL, "location", "rotation_euler"); ks(D.objects[OBJ[1]["kugel"]], "rotation_euler")
        for l in (LICHT, FUELL): ks(l.data, "energy")
        ks(GLUEH, "default_value")
        for g, (karte, glut), te in zip(OBJ, TOR, TEILE):
            ks(g, "location", "rotation_euler", "scale"); ks(karte, "location", "rotation_euler", "scale", "hide_render", '["glut"]'); ks(karte.data.shape_keys.key_blocks["bogen"], "value"); ks(glut, "location", "hide_render"); ks(glut.data, "energy")
            for o in te: ks(o, "hide_render")
        for o in LAMPENTEILE: ks(o, "hide_render")
        ks(D.objects["Fasern"], "location")
        for o, *_ in STAUB: ks(o, "location", "scale")
p = bpy.context.preferences.addons["cycles"].preferences; p.compute_device_type = "OPTIX"; p.refresh_devices()
for d in p.devices: d.use = d.type == "OPTIX"
S.render.engine = "CYCLES"; y = S.cycles; y.device = "GPU"; y.samples = int(PROBEN); y.use_adaptive_sampling = True; y.adaptive_threshold = .015; y.use_denoising = True; y.denoiser = "OPENIMAGEDENOISE"; y.denoising_input_passes = "RGB_ALBEDO_NORMAL"
try: y.denoising_use_gpu = True
except Exception: pass
y.max_bounces = 8; y.diffuse_bounces = 3; y.glossy_bounces = 4; y.transmission_bounces = 6; y.volume_bounces = 0; y.sample_clamp_indirect = 6; y.sample_clamp_direct = 40; y.caustics_reflective = y.caustics_refractive = False; y.blur_glossy = .5
S.render.resolution_x, S.render.resolution_y = B, H; S.render.use_persistent_data = True; S.render.image_settings.file_format = "PNG"; S.render.image_settings.color_depth = "16"; S.view_settings.view_transform = "Filmic"; S.view_settings.look = "High Contrast"; S.view_settings.exposure = .05
try:  # Überstrahlen heller Stellen wie bei echter Optik
    g = D.node_groups.new("Look", "CompositorNodeTree"); S.compositing_node_group = g; g.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor"); r = g.nodes.new("CompositorNodeRLayers"); q = g.nodes.new("CompositorNodeGlare"); o = g.nodes.new("NodeGroupOutput")
    for n, w in (("Type", "Bloom"), ("Threshold", 1.2), ("Strength", .35), ("Size", .55), ("Quality", "High")): q.inputs[n].default_value = w
    g.links.new(r.outputs["Image"], q.inputs["Image"]); g.links.new(q.outputs["Image"], o.inputs[0]); print("LOOK an")
except Exception as e: print("LOOK Fehler", e)
print("SZENE", round(time.time() - t0, 1), "s", len(D.objects), "Objekte", flush=True); os.makedirs(ZIEL, exist_ok=True)
film = ZEITEN.startswith("film"); n = round(A["dauer"] * 30); a = time.time(); verfilme(n); S.render.use_motion_blur = True; S.render.motion_blur_shutter = .5; print("BEWEGUNG", round(time.time() - a, 1), "s", flush=True)
for i in (range(0, n, int((ZEITEN + ":1").split(":")[1])) if film else [round(float(z) * 30) for z in ZEITEN.split(",")]):
    ziel = os.path.join(os.path.abspath(ZIEL), f"{i:04d}.png")
    if film and os.path.exists(ziel): continue
    a = time.time(); S.frame_set(i); y.seed = i; S.render.filepath = ziel + ".teil.png"; bpy.ops.render.render(write_still=True); os.replace(ziel + ".teil.png", ziel); print("BILD", i, round(time.time() - a, 1), "s", flush=True)
    if os.environ.get("FARBPROBE"):
        for v, l in (("AgX", "AgX - Punchy"), ("AgX", "AgX - High Contrast"), ("Filmic", "High Contrast"), ("Filmic", "Medium High Contrast"), ("Khronos PBR Neutral", "None"), ("ACES 2.0", "None")):
            try: S.view_settings.view_transform = v; S.view_settings.look = l; D.images["Render Result"].save_render(os.path.join(os.path.abspath(ZIEL), f"{i:04d} {v} {l}.png"), scene=S)
            except Exception as e: print("FARBE", v, l, e)
