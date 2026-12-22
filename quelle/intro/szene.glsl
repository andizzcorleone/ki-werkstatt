#version 300 es
// Werkstatt bei Nacht: Pfadverfolgung durch Abstandsfunktionen. 1 Einheit = etwa 10 cm, der Filz liegt bei y = 0.
precision highp float; precision highp int; precision highp sampler2D;
layout(location=0) out vec4 aFarbe; layout(location=1) out vec4 aAlbedo; layout(location=2) out vec4 aNormale;
uniform vec2 uRes; uniform int uSaat, uProben;
uniform vec3 uCamA, uCamB, uZielA, uZielB, uObenA, uObenB;
uniform vec4 uLinseA, uLinseB; // Brennweite (tan halber Winkel), Schärfentfernung, Blende, Lampe
uniform vec4 uObjA[5], uObjB[5]; // x, z, Drehung, Verwandlung
uniform float uZeit, uFuell;
uniform sampler2D uErde, uFilz, uMotive, uRueck;
const float PI = 3.14159265;
vec4 gObj[5]; float gLampe;
uint st; float zufall() { st = st * 747796405u + 2891336453u; uint w = ((st >> ((st >> 28u) + 4u)) ^ st) * 277803737u; return float((w >> 22u) ^ w) / 4294967296.0; }
vec2 zufall2() { return vec2(zufall(), zufall()); }
mat2 dreh(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float box(vec3 p, vec3 b, float r) { vec3 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - r; }
float zyl(vec3 p, float r, float h, float k) { vec2 d = abs(vec2(length(p.xz), p.y)) - vec2(r, h) + k; return min(max(d.x, d.y), 0.) + length(max(d, 0.)) - k; }
float kaps(vec3 p, vec3 a, vec3 b, float r) { vec3 q = p - a, c = b - a; return length(q - c * clamp(dot(q, c) / dot(c, c), 0., 1.)) - r; }
float karte(vec3 p, vec2 b, float dicke) { vec2 q = abs(p.xz) - b + .1; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .1; vec2 w = vec2(d, abs(p.y) - dicke); return min(max(w.x, w.y), 0.) + length(max(w, 0.)); }
void plus(inout vec2 a, float d, float m) { if (d < a.x) a = vec2(d, m); }

// Mikrofon wie auf der Karte Power BI Update
vec2 mikro(vec3 p) {
  vec2 r = vec2(zyl(p - vec3(0, .07, 0), .46, .07, .05), 1.);
  plus(r, zyl(p - vec3(0, .17, 0), .3, .05, .04), 1.);
  plus(r, zyl(p - vec3(0, .5, 0), .055, .4, .01), 1.);
  plus(r, zyl(p - vec3(0, .78, 0), .1, .11, .03), 2.);
  vec3 q = p - vec3(0, 1.45, 0); q.xy = dreh(-.2) * q.xy;
  float h = box(q, vec3(.37, .56, .31), .27);
  if (h > .12) { plus(r, h - .02, 1.); return r; }
  float rippe = abs(mod(q.y + .065, .13) - .065) - .036;
  float mitte = abs(q.x) - .05;
  float gitter = max(h, min(rippe, mitte)); gitter = min(gitter, max(h - .018, abs(q.y - .02) - .06));
  plus(r, gitter * .8, 1.); plus(r, h + .055, 3.);
  plus(r, zyl((q - vec3(0, .02, .325)).xzy, .06, .02, .01), 2.);
  return r;
}
vec2 globus(vec3 p) {
  vec2 r = vec2(zyl(p - vec3(0, .06, 0), .5, .06, .04), 2.);
  plus(r, zyl(p - vec3(0, .16, 0), .33, .06, .05), 2.); plus(r, zyl(p - vec3(0, .32, 0), .07, .16, .03), 2.);
  vec3 q = p - vec3(0, 1.3, 0); q.xy = dreh(.41) * q.xy;
  plus(r, length(q) - .74, 4.);
  float ring = length(vec2(length(q.xy) - .86, q.z)); ring = max(ring - .035, -q.x - (q.y < 0. ? .42 : .06));
  plus(r, ring, 2.); plus(r, zyl(q, .025, .96, .01), 2.); plus(r, length(vec3(q.x, abs(q.y) - .96, q.z)) - .055, 2.);
  return r;
}
// Kartenhaus, der Stoff trägt die Nummer des Bilds
vec2 haus(vec3 p) {
  vec2 r = vec2(1e3, 0); const float w = .3;
  for (int i = 0; i < 3; i++) {
    vec3 o = i == 0 ? vec3(-.42, .52, 0) : i == 1 ? vec3(.42, .52, 0) : vec3(0, 1.58, 0);
    for (int s = -1; s < 2; s += 2) {
      vec3 q = p - o - vec3(float(s) * .16, 0, 0); q.xy = dreh(-float(s) * w) * q.xy;
      plus(r, karte(vec3(q.z, q.x, q.y), vec2(.38, .53), .011), 20. + mod(float(i) * 2. + float(s + 1) * .5, 5.));
    }
  }
  plus(r, karte(p - vec3(0, 1.045, 0), vec2(.72, .4), .011), 29.);
  return r;
}
float frucht(vec3 p, float R, vec3 n) { return max(length(p) - R, dot(p, n)); }
vec2 obst(vec3 p) {
  vec2 r = vec2(length((p - vec3(.25, .52, -.55)) * vec3(1, 1.05, 1)) - .52, 6.);
  vec3 a = p - vec3(-.42, .43, .12); plus(r, frucht(a, .52, normalize(vec3(-.12, .5, .86))) - .015, 7.);
  vec3 b = p - vec3(.52, .3, .42); plus(r, frucht(b, .5, normalize(vec3(.3, .86, .42))) - .015, 8.);
  vec3 c = p - vec3(-.2, .24, .97); plus(r, frucht(c, .33, normalize(vec3(.12, .72, .68))) - .012, 9.);
  return r;
}
vec2 regal(vec3 p) {
  vec2 r = vec2(1e3, 0); vec3 q = p; float ebene = clamp(floor(q.y / .72 + .45), 0., 2.); q.y -= ebene * .72 + .07;
  plus(r, box(q, vec3(.88, .045, .52), .02), 10.);
  vec3 s = vec3(abs(p.x) - .78, p.y - .79, abs(p.z) - .43); plus(r, zyl(s, .032, .79, .01), 2.);
  vec3 w = vec3(p.x - clamp(round(p.x / .42), -1., 1.) * .42, p.y - .92, p.z - clamp(round((p.z) / .5), 0., 0.) * .5);
  float n = round(p.x / .42); plus(r, box(w, vec3(.13 + .02 * n), .02), 11. + mod(n + 3., 3.));
  vec3 z = vec3(p.x - clamp(round(p.x / .36), -1., 1.) * .36, p.y - .27, p.z - .12); n = clamp(round(p.x / .36), -1., 1.);
  plus(r, zyl(z, .125, .15, .03), 11. + mod(n + 4., 3.));
  vec3 b = vec3(abs(p.x) - .42, p.y - 1.86, p.z + .05); b.yz = dreh(.16) * b.yz; plus(r, box(b, vec3(.34, .25, .025), .015), 14.);
  for (int i = -1; i < 2; i++) { float f = float(i);
    vec3 A = vec3(f * .36, .42, .12), B = vec3(-f * .42, .76, .05), C = vec3(f * .42, 1.08, .03), D = vec3(sign(f + .5) * .42, 1.62, .06);
    plus(r, kaps(p, A, B, .016), 15. + f); plus(r, kaps(p, C, D, .016), 15. - f); }
  return r;
}
vec2 stueck(int i, vec3 p) { return i == 0 ? mikro(p) : i == 1 ? globus(p) : i == 2 ? haus(p) : i == 3 ? obst(p) : regal(p); }
vec3 lokal(int i, vec3 p) { vec4 o = gObj[i]; p.xz -= o.xy; p.xz = dreh(o.z) * p.xz; return p; }
// Verwandlung 0 bis 1: Die Karte wächst unter dem Gegenstand, er sinkt hinein, dann hebt sie kurz ab
float wuchs(float m) { return smoothstep(0., .3, m); }
float sinken(float m) { return smoothstep(.16, .8, m); }
float schwebe(float m) { float u = clamp((m - .66) / .34, 0., 1.); return .016 + .55 * u * (1. - u) * (1. - u) * 4.; }
vec2 imTor(int i, vec3 q, float m) { float k = sinken(m), g = 1. - .42 * smoothstep(.0, .6, m); vec2 o = stueck(i, (q + vec3(0, k * 1.55, 0)) / g); o.x *= g; if (m > .02) o.x = max(o.x, .028 - q.y); return o; }
const vec3 LAMPE = vec3(.2, 6.1, -1.5);
int gNr;
// Stoffe: 0 Filz, 1 Stahl, 2 Messing ... 40 Kartenrücken. y trägt den Stoff, gNr den Gegenstand
vec2 welt(vec3 p) {
  vec2 r = vec2(p.y, 0.); gNr = -1;
  for (int i = 0; i < 5; i++) {
    float m = gObj[i].w; vec3 q = lokal(i, p);
    float huelle = length(q - vec3(0, 1. - .75 * m, 0)) - (1.5 - .2 * m);
    if (huelle > .35) { if (huelle < r.x) r = vec2(huelle, 0.); continue; }
    vec2 o = m < .8 ? imTor(i, q, m) : vec2(1e3, 0.);
    if (m > 0.) { float w = max(wuchs(m), .02), k = karte(vec3(q.x / w, q.y - schwebe(m), q.z / w), vec2(.63, .88), .012) * w; if (k < o.x) o = vec2(k, 40.); }
    if (o.x < r.x) { r = o; gNr = i; }
  }
  return r;
}
vec3 normale(vec3 p) { vec2 e = vec2(1, -1) * .0012; return normalize(e.xyy * welt(p + e.xyy).x + e.yyx * welt(p + e.yyx).x + e.yxy * welt(p + e.yxy).x + e.xxx * welt(p + e.xxx).x); }
float triff(vec3 o, vec3 d, float weit, int n) { float t = .004; for (int i = 0; i < n; i++) { vec3 p = o + d * t; if (p.y > 2.7 && d.y >= 0.) return -1.; if (p.y > 2.75) { t += (p.y - 2.7) / -d.y; continue; } float h = welt(p).x; if (h < .0006 * (1. + t)) return t; t += h; if (t > weit) return -1.; } return t; }
bool frei(vec3 o, vec3 l) { float w = length(l); vec3 d = l / w; float t = .012; for (int i = 0; i < 48; i++) { vec3 p = o + d * t; if (p.y > 2.7) return true; float h = welt(p).x; if (h < .0008) return false; t += max(h, .004); if (t > w) return true; } return true; }

struct Stoff { vec3 a; float rau, metall, glanz; vec3 eigen; };
vec3 motiv(float n, vec2 uv) { uv = clamp(uv, 0., 1.); return pow(texture(uMotive, vec2((n + .003 + uv.x * .994) / 5., uv.y)).rgb, vec3(2.2)); }
vec3 kartenbild(float n, vec2 uv) { vec2 r = abs(uv - .5); vec3 c = vec3(.78, .72, .6); if (r.x < .43 && r.y < .45) c = motiv(n, vec2((uv.x - .5) * .7 + .5, (uv.y - .05) / .9)); return c; }
vec3 schnitt(vec3 q, vec3 n, float R, vec3 fleisch, vec3 schale) {
  vec3 u = normalize(cross(n, vec3(.3, .1, 1))), v = cross(n, u); vec2 h = vec2(dot(q, u), dot(q, v)) / R; float r = length(h), w = atan(h.y, h.x);
  float s = abs(fract(w / (2. * PI) * 10.) - .5) * 2., wand = smoothstep(.0, .11 / max(r, .08), (1. - s) * r + .0) ;
  float faser = .82 + .3 * sin(w * 90. + 7. * sin(r * 14.)) * sin(r * 40. + w * 13.) * .5;
  vec3 c = mix(vec3(.86, .66, .36), fleisch * faser, smoothstep(.02, .06, (1. - s) * r) * smoothstep(.08, .13, r) * (1. - smoothstep(.84, .87, r)));
  return mix(c, schale, smoothstep(.95, .97, r)); }
Stoff stoff(vec3 p, vec3 n, float id, int nr) {
  Stoff s = Stoff(vec3(.5), .6, 0., .04, vec3(0));
  if (nr < 0) { float f = textureLod(uFilz, p.xz * .55, 0.).r * .6 + textureLod(uFilz, p.zx * 1.9 + .3, 0.).r * .4; s.a = vec3(.020, .112, .118) * (.12 + 2.3 * f * f * 1.5); s.rau = 1.; s.glanz = .012; return s; }
  vec3 q = lokal(nr, p); float m = gObj[nr].w;
  if (id > 39.5) { float w = max(wuchs(m), .02); vec2 uv = vec2(q.x / 1.26, q.z / 1.76) / w + .5; s.a = n.y > .5 && abs(uv.x - .5) < .5 && abs(uv.y - .5) < .5 ? pow(textureLod(uRueck, uv, 0.).rgb, vec3(2.2)) : vec3(.75, .7, .58); s.rau = .85; s.glanz = .02;
    if (m < .8) { float d = max(imTor(nr, vec3(q.x, .05, q.z), m).x, 0.); s.eigen = vec3(1., .55, .16) * gLampe * exp(-d * 16.) * 1.6 * smoothstep(.05, .25, m) * smoothstep(.8, .6, m); } return s; }
  q = (q + vec3(0, sinken(m) * 1.55, 0)) / (1. - .42 * smoothstep(.0, .6, m));
  if (id < 1.5) { s.a = vec3(.62, .6, .56); s.rau = .24; s.metall = 1.; }
  else if (id < 2.5) { s.a = vec3(.83, .55, .2); s.rau = .22; s.metall = 1.; }
  else if (id < 3.5) { s.a = vec3(.02); s.rau = .6; }
  else if (id < 4.5) { vec3 k = q - vec3(0, 1.3, 0); k.xy = dreh(.41) * k.xy; k = normalize(k); float l = atan(k.x, k.z) / (2. * PI) + .47 + uZeit * .022, b = asin(clamp(k.y, -1., 1.)) / PI + .5;
    vec3 c = textureLod(uErde, vec2(l, 1. - b), 1.).rgb; float land = smoothstep(-.03, .02, c.r - c.b); s.a = mix(vec3(.012, .115, .12), mix(vec3(.62, .4, .15), vec3(.72, .56, .3), smoothstep(.86, .96, c.r)), land); s.rau = .2; }
  else if (id < 6.5) { s.a = vec3(.82, .27, .025); s.rau = .38; }
  else if (id < 9.5) { bool z = id > 8.5; float R = id < 7.5 ? .52 : z ? .33 : .5; vec3 o = id < 7.5 ? vec3(-.42, .43, .12) : z ? vec3(-.2, .24, .97) : vec3(.52, .3, .42), c = id < 7.5 ? normalize(vec3(-.12, .5, .86)) : z ? normalize(vec3(.12, .72, .68)) : normalize(vec3(.3, .86, .42));
    vec3 sch = z ? vec3(.86, .6, .04) : vec3(.82, .27, .025); s.a = sch; s.rau = .36; vec3 h = q - o; if (dot(h, c) > -.02) { s.a = schnitt(h, c, R, z ? vec3(.88, .66, .1) : vec3(.93, .33, .02), sch); s.rau = .16; } }
  else if (id < 10.5) { float m = textureLod(uFilz, vec2(q.x * .12, q.z * 1.2), 0.).r; s.a = vec3(.42, .17, .085) * (.5 + m); s.rau = .42; }
  else if (id < 11.5) { s.a = vec3(.62, .13, .07); s.rau = .4; } else if (id < 12.5) { s.a = vec3(.03, .25, .31); s.rau = .4; } else if (id < 13.5) { s.a = vec3(.75, .45, .05); s.rau = .4; }
  else if (id < 14.5 && id > 13.7) { vec2 u = vec2(abs(q.x) - .42, q.y - 1.86); s.a = vec3(.4, .16, .08); s.rau = .4; if (abs(u.x) < .29 && abs(u.y) < .2 && q.z > -.09) { float k = floor((u.x + .29) / .097), h = fract((u.x + .29) / .097); float v = .1 + .24 * fract(sin(k * 7.3 + sign(q.x) * 2.) * 43.7); bool an = h > .2 && h < .82 && u.y + .17 < v && u.y > -.17; vec3 f = mod(k, 3.) < .5 ? vec3(.7, .12, .05) : mod(k, 3.) < 1.5 ? vec3(.02, .3, .36) : vec3(.9, .5, .04); s.a = an ? f : vec3(.85, .8, .68); s.eigen = s.a * .35 * gLampe; } }
  if (nr == 4 && id > 13.7 && id < 16.3 && !(abs(abs(q.x) - .42) < .345 && q.y > 1.6)) { s.a = id < 14.5 ? vec3(.7, .14, .07) : id < 15.5 ? vec3(.85, .52, .05) : vec3(.05, .36, .44); s.rau = .35; }
  if (id > 19.5 && id < 29.5) { s.rau = .45; if (id > 28.5) s.a = pow(textureLod(uRueck, vec2(q.z / .8 + .5, q.x / 1.44 + .5), 0.).rgb, vec3(2.2)); else { int j = int(q.y > 1.06 ? 2 : q.x < 0. ? 0 : 1); vec3 o = j == 0 ? vec3(-.42, .52, 0) : j == 1 ? vec3(.42, .52, 0) : vec3(0, 1.58, 0); float se = q.x > o.x ? 1. : -1.; vec3 k = q - o - vec3(se * .16, 0, 0); k.xy = dreh(-se * .3) * k.xy; vec2 uv = vec2(-k.z * se / .76 + .5, .5 - k.y / 1.06); s.a = k.x * se > 0. ? kartenbild(id - 20., uv) : vec3(.05, .16, .14); } }
  return s;
}
// Dunkle Werkstatt mit unscharfen Lichtern im Hintergrund
vec3 raum(vec3 o, vec3 d, vec3 mo, vec3 md, float bl, float sf) {
  vec3 c = mix(vec3(.004, .009, .011), vec3(.012, .02, .022), smoothstep(-.2, .5, d.y)) * (.25 + .75 * gLampe);
  float t = (-15. - o.z) / d.z; if (t > 0.) { vec2 p = (o + d * t).xy; float mt = (-15. - mo.z) / md.z, ub = bl * abs(1. - mt / sf); vec2 mp = (mo + md * mt).xy; if (p.y < 8.5 && p.y > .2) for (int i = 0; i < 26; i++) { vec3 h = fract(sin(vec3(i + 3, i + 41, i + 97) * vec3(12.98, 78.23, 37.71)) * 43758.5453); vec2 m = vec2(h.x * 46. - 21., .9 + 6. * h.y * h.y); float r = .07 + .13 * h.z * h.z, R = r + ub; vec2 q = mp - m; float l = length(q) / R; if (l < 1.) c += r * r / (R * R) * smoothstep(1., .93, l) * (.8 + .35 * l * l) * 2.2 * mix(vec3(1., .5, .15), i % 6 == 0 ? vec3(.12, .6, .62) : vec3(1., .72, .4), h.y) * (5. + 16. * h.x) * (.5 + .5 * gLampe); }
    // Fenster mit Mondlicht
    vec2 f = abs(p - vec2(5.5, 4.)); if (f.x < 1.9 && f.y < 2.3 && f.x > .07 && abs(f.y - .75) > .06) c += vec3(.05, .10, .15); }
  return c; }
float kegel(vec3 zu) { float c = -zu.y / length(zu); return smoothstep(.62, .80, c); }
const vec3 LICHT = vec3(1., .70, .40) * 88.;
vec3 dBase(vec3 a, float m) { return a * (1. - m) / PI; }
vec3 licht(vec3 p, vec3 n, vec3 v, Stoff s) {
  vec2 u = zufall2(); float r = .52 * sqrt(u.x), w = 2. * PI * u.y; vec3 l = LAMPE + vec3(r * cos(w), 0, r * sin(w)) - p; float d2 = dot(l, l); vec3 L = l / sqrt(d2); float nl = dot(n, L); if (nl <= 0. || gLampe < .001) return vec3(0);
  float k = kegel(-l); if (k <= 0. || !frei(p + n * .004, l)) return vec3(0);
  vec3 h = normalize(L + v); float nv = max(dot(n, v), .02), nh = max(dot(n, h), 0.), a = max(s.rau * s.rau, .03), a2 = a * a, q = nh * nh * (a2 - 1.) + 1.; vec3 F0 = mix(vec3(s.glanz), s.a, s.metall), F = F0 + (1. - F0) * pow(1. - max(dot(v, h), 0.), 5.);
  float G = .25 / mix(nl * nv * 1., 1., .0 + .5 * a) ; vec3 sp = F * a2 / (PI * q * q) * min(G, 4.);
  return (dBase(s.a, s.metall) * (1. - F) + sp) * nl * LICHT * gLampe * k / d2; }
const vec3 FUELL = vec3(-1., 5., 9.);
vec3 fuelle(vec3 p, vec3 n, vec3 v, Stoff s) {
  vec3 l = FUELL + vec3(zufall() - .5, zufall() - .5, 0) * vec3(9., 3., 0) + vec3(uCamA.x, 0, 0) * .8 - p; float d2 = dot(l, l); vec3 L = l / sqrt(d2); float nl = dot(n, L); if (nl <= 0. || gLampe < .001 || !frei(p + n * .004, l)) return vec3(0);
  vec3 h = normalize(L + v); float a = max(s.rau * s.rau, .09), a2 = a * a, nh = max(dot(n, h), 0.), q = nh * nh * (a2 - 1.) + 1.; vec3 F = mix(vec3(s.glanz), s.a, s.metall);
  return (dBase(s.a, s.metall) + F * a2 / (PI * q * q) * .5) * nl * vec3(1., .80, .58) * 58. * gLampe * uFuell / d2; }
vec3 streu(vec3 n) { vec2 u = zufall2(); float z = 1. - 2. * u.x, r = sqrt(max(0., 1. - z * z)), w = 2. * PI * u.y; return normalize(n + vec3(r * cos(w), r * sin(w), z) * .999); }
// Sichtbarer Lampenschirm: Kegel mit leuchtender Öffnung
vec3 lampe(vec3 o, vec3 d, float weit, inout bool traf) {
  float t = (LAMPE.y - o.y) / d.y; if (t > 0. && t < weit) { vec2 p = (o + d * t).xz - LAMPE.xz; if (length(p) < .56 && d.y > 0.) { traf = true; return vec3(1., .72, .42) * 16. * gLampe; } }
  vec3 q = o - LAMPE; float k = .72, y0 = .8; // Kegelmantel r = k * (y0 - y)
  float A = d.x * d.x + d.z * d.z - k * k * d.y * d.y, B = q.x * d.x + q.z * d.z + k * k * (y0 - q.y) * d.y, C = q.x * q.x + q.z * q.z - k * k * (y0 - q.y) * (y0 - q.y), D = B * B - A * C;
  if (D > 0.) { float s = (-B - sqrt(D)) / A; float y = q.y + d.y * s; if (s > 0. && s < weit && y > 0. && y < .72) { traf = true; vec3 n = normalize(vec3(q.x + d.x * s, k * k * (y0 - y), q.z + d.z * s)); return vec3(.03, .055, .05) * (.3 + .7 * gLampe) + pow(max(0., 1. + dot(n, d)), 3.) * vec3(.05, .09, .1); } }
  return vec3(0); }
void main() {
  st = uint(gl_FragCoord.x) * 1973u + uint(gl_FragCoord.y) * 9277u + uint(uSaat) * 26699u | 1u; zufall(); zufall();
  vec3 S = vec3(0), SA = vec3(0), SN = vec3(0); float ST = 0.;
  for (int pr = 0; pr < uProben; pr++) {
    float z = zufall(); vec4 li = mix(uLinseA, uLinseB, z); gLampe = li.w; for (int i = 0; i < 5; i++) gObj[i] = mix(uObjA[i], uObjB[i], z);
    vec3 ro = mix(uCamA, uCamB, z), f = normalize(mix(uZielA, uZielB, z) - ro), re = normalize(cross(f, normalize(mix(uObenA, uObenB, z)))), ob = cross(re, f);
    vec2 j = zufall2() + zufall2() - 1.; vec2 uv = (gl_FragCoord.xy + j * .75 - .5 * uRes) / (.5 * uRes.y) * li.x;
    vec3 ziel = ro + (f + uv.x * re + uv.y * ob) * li.y; float w = 2. * PI * zufall(), r = li.z * sqrt(zufall()); vec3 o = ro + (cos(w) * re + sin(w) * ob) * r, d = normalize(ziel - o);
    vec3 L = vec3(0), T = vec3(1); float erst = 40.;
    for (int b = 0; b < 4; b++) {
      float t = triff(o, d, 40., b == 0 ? 150 : 64); bool la = false;
      if (b > 0 || ro.y < 4.2) { vec3 e = lampe(o, d, t < 0. ? 60. : t, la); if (la) { L += T * (b == 0 ? min(e, vec3(16)) : e * step(.0, -1.)); if (b == 0) { SA += vec3(1); erst = 12.; } break; } }
      if (t < 0.) { vec3 c = raum(o, d, b == 0 ? ro : o, b == 0 ? (f + uv.x * re + uv.y * ob) : d, b == 0 ? li.z : 0., b == 0 ? li.y : 1e3); L += T * min(c, vec3(b == 0 ? 20. : 3.)); if (b == 0) SA += vec3(.5); break; }
      vec3 p = o + d * t; vec2 h = welt(p); int nr = gNr; vec3 n = normale(p); if (dot(n, d) > 0.) n = normalize(n - 1.02 * dot(n, d) * d);
      if (nr < 0) { float a = textureLod(uFilz, p.xz * 1.9, 0.).r, c = textureLod(uFilz, p.xz * 1.9 + vec2(.004, 0), 0.).r, e = textureLod(uFilz, p.xz * 1.9 + vec2(0, .004), 0.).r; n = normalize(n + vec3(a - c, 0, a - e) * 2.6); }
      Stoff s = stoff(p, n, h.y, nr); if (b == 0) { SA += s.a; SN += n; erst = t; }
      L += T * s.eigen; vec3 v = -d; L += T * min(licht(p, n, v, s) + fuelle(p, n, v, s), vec3(b == 0 ? 14. : 3.));
      vec3 F0 = mix(vec3(s.glanz), s.a, s.metall), F = F0 + (1. - F0) * pow(1. - max(dot(n, v), 0.), 5.) * (1. - s.rau); float ps = clamp(max(F.x, max(F.y, F.z)), 0., 1.); ps = s.metall > .5 ? 1. : min(ps, .9);
      if (zufall() < ps) { vec3 rf = reflect(d, n); d = normalize(mix(rf, streu(n), s.rau * s.rau * .8)); if (dot(d, n) <= 0.) d = rf; T *= F / ps; } else { d = streu(n); T *= s.a * (1. - s.metall) * (1. - F) / (1. - ps); }
      o = p + n * .005; if (b > 0) { float q = min(.95, max(T.x, max(T.y, T.z))); if (zufall() > q) break; T /= q; }
    }
    // Lichtkegel im Dunst: ein Streupunkt je Probe
    vec3 dd = normalize(ziel - (ro + (cos(w) * re + sin(w) * ob) * r)), oo = ro + (cos(w) * re + sin(w) * ob) * r; float weit = min(erst, 16.), tt = weit * zufall(); vec3 pp = oo + dd * tt, zu = pp - LAMPE; float d2 = dot(zu, zu);
    if (zu.y < 0. && gLampe > .001) { float k = kegel(zu); if (k > 0. && frei(pp, -zu)) L += vec3(1., .70, .42) * gLampe * k * mix(.35, 1., smoothstep(.4, 1., uFuell)) * weit * min(.105 / (d2 + .3), .12) * (.35 + .65 * exp(-pp.y * .25)); }
    // Staub im Licht
    for (int i = 0; i < 46; i++) { vec3 h = fract(sin(vec3(i, i + 57, i + 113) * vec3(12.98, 78.23, 37.71)) * 43758.5453); vec3 q = vec3(h.x * 13. - 6.5, .25 + h.y * 4., h.z * 7. - 3.) + .16 * vec3(sin(uZeit * .5 + h.y * 40.), sin(uZeit * .4 + h.z * 40.) - uZeit * .06, cos(uZeit * .45 + h.x * 40.)); float s = dot(q - oo, dd); if (s < 1.6 || s > erst) continue; if (length(oo + dd * s - q) < .0065 + .006 * h.x) L += vec3(1., .74, .45) * gLampe * kegel(q - LAMPE) * 7. * smoothstep(.55, 1., uFuell); }
    if (any(isnan(L)) || any(isinf(L))) L = vec3(0); S += min(L, vec3(20)); ST += erst;
  }
  aFarbe = vec4(S, float(uProben)); aAlbedo = vec4(SA, ST); aNormale = vec4(SN, 0);
}
