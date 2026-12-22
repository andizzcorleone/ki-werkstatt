// Rendert das Intro Bild für Bild. Aufruf über rendern.py, Kamera und Ablauf stehen in ablauf.json.
let gl, G = {}, A, B, H;
const VS = "#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(p,0,1);}";
// Entrauschen mit Rücksicht auf Farbe, Stoff und Kanten
const FILTER = `#version 300 es
precision highp float;uniform sampler2D uF,uA,uN;uniform int uS;uniform float uK;out vec4 o;
void main(){ivec2 p=ivec2(gl_FragCoord.xy),g=textureSize(uF,0);vec4 c=texelFetch(uF,p,0),a=texelFetch(uA,p,0),n=texelFetch(uN,p,0);vec3 s=vec3(0);float w=0.;float lc=dot(c.rgb,vec3(.3,.6,.1));
for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){ivec2 q=clamp(p+ivec2(x,y)*uS,ivec2(0),g-1);vec4 d=texelFetch(uF,q,0),b=texelFetch(uA,q,0),m=texelFetch(uN,q,0);float k=exp(-float(x*x+y*y)*.35);vec3 e=a.rgb-b.rgb,f=n.rgb-m.rgb;float l=abs(lc-dot(d.rgb,vec3(.3,.6,.1)))/(.012+uK*lc);
k*=exp(-dot(e,e)*900.-dot(f,f)*22.-abs(a.w-b.w)*2.5/(1.+a.w*.1)-l);s+=d.rgb*k;w+=k;}o=vec4(s/w,1);}`;
const TEIL = `#version 300 es
precision highp float;uniform sampler2D uF;out vec4 o;void main(){vec4 c=texelFetch(uF,ivec2(gl_FragCoord.xy),0);o=c/max(uW,1.);}`;
// Filmlook: Überstrahlen, Tonwerte, Randabdunklung, Korn
const WEICH = `#version 300 es
precision highp float;uniform sampler2D uF;uniform vec2 uD;uniform float uAb;out vec4 o;void main(){ivec2 g=textureSize(uF,0);vec2 u=gl_FragCoord.xy/vec2(g);vec3 s=vec3(0);float w=0.;for(int i=-24;i<=24;i++){float x=float(i)/24.,k=exp(-x*x*5.);s+=max(texture(uF,u+uD*x).rgb-uAb,0.)*k;w+=k;}o=vec4(s/w,1);}`;
const LOOK = `#version 300 es
precision highp float;uniform sampler2D uF,uG;uniform vec2 uRes;uniform float uBel,uSaat;out vec4 o;
vec3 aces(vec3 x){return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
float r(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+uSaat)*43758.5453);}
void main(){vec2 u=gl_FragCoord.xy/uRes;vec3 c=texture(uF,u).rgb+texture(uG,u).rgb*vec3(.55,.5,.45);vec2 v=(u-.5)*vec2(1.,.9);c*=1.-dot(v,v)*.75;c=aces(c*uBel);c=mix(c,c*c*(3.-2.*c),.22);c=pow(c,vec3(1./2.2));c+=(r(gl_FragCoord.xy)-.5)*.012;o=vec4(c,1);}`;
function prog(fs) { const p = gl.createProgram(); for (const [t, q] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(t); gl.shaderSource(s, q); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return p; }
function ziel(n, form) { const f = gl.createFramebuffer(), t = []; gl.bindFramebuffer(gl.FRAMEBUFFER, f); for (let i = 0; i < n; i++) { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, 1, form, B, H); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, form === gl.RGBA32F ? gl.NEAREST : gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0); t.push(x); } gl.drawBuffers(t.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); return { f, t }; }
async function bild(u) { const i = new Image(); i.src = u; await i.decode(); return i; }
function textur(q) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, q); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); return t; }
window.richte = async function (b, h, ablauf) {
  B = b; H = h; A = ablauf; const c = document.querySelector("canvas"); c.width = b; c.height = h; gl = c.getContext("webgl2", { preserveDrawingBuffer: true, powerPreference: "high-performance", antialias: false }); gl.getExtension("EXT_color_buffer_float"); gl.getExtension("EXT_float_blend"); gl.getExtension("OES_texture_float_linear");
  G.p = prog(await (await fetch("szene.glsl")).text()); G.filter = prog(FILTER); G.teil = prog(TEIL.replace("uniform sampler2D uF;", "uniform sampler2D uF;uniform float uW;")); G.look = prog(LOOK); G.weich = prog(WEICH);
  const m = document.createElement("canvas"); m.width = 5 * 512; m.height = 512; const x = m.getContext("2d"); let i = 0; for (const n of ["power-bi", "weltlage", "karten", "obstsalat", "lineage"]) x.drawImage(await bild("../../bilder/motiv-" + n + ".webp"), 512 * i++, 0, 512, 512);
  G.tex = [textur(await bild("../../bilder/erde-hell.webp")), textur(await bild("../../bilder/filz.webp")), textur(m), textur(await bild("ruecken.png"))];
  G.sum = ziel(3, gl.RGBA32F); G.mit = ziel(3, gl.RGBA32F); G.x = ziel(1, gl.RGBA16F); G.y = ziel(1, gl.RGBA16F); G.g1 = ziel(1, gl.RGBA16F); G.g2 = ziel(1, gl.RGBA16F); const e = gl.getExtension("WEBGL_debug_renderer_info"); return gl.getParameter(e.UNMASKED_RENDERER_WEBGL);
};
// Kubisch durch Stützpunkte [Zeit, Wert ...], weich und ohne Überschwingen
function kurve(k, t) {
  if (t <= k[0][0]) return k[0].slice(1); const n = k.length - 1; if (t >= k[n][0]) return k[n].slice(1); let i = 0; while (t > k[i + 1][0]) i++;
  const a = k[i], b = k[i + 1], h = b[0] - a[0], u = (t - a[0]) / h, st = (j, d) => { if (j <= 0 || j >= n) return 0; const l = (k[j][d] - k[j - 1][d]) / (k[j][0] - k[j - 1][0]), r = (k[j + 1][d] - k[j][d]) / (k[j + 1][0] - k[j][0]); return l * r <= 0 ? 0 : 2 * l * r / (l + r); };
  return a.slice(1).map((_, d) => { d++; const m0 = st(i, d) * h, m1 = st(i + 1, d) * h, v = u * u, w = v * u; return (2 * w - 3 * v + 1) * a[d] + (w - 2 * v + u) * m0 + (3 * v - 2 * w) * b[d] + (w - v) * m1; });
}
const glatt = x => { x = Math.max(0, Math.min(1, x)); return x * x * x * (x * (6 * x - 15) + 10); };
function stand(t) {
  const c = kurve(A.kamera, t), z = kurve(A.ziel, t), l = kurve(A.linse, t), o = kurve(A.oben, t)[0];
  const obj = A.start.map((s, i) => { const e = A.ende[i], m = glatt((t - A.wandel[0] - i * A.wandel[2]) / A.wandel[1]); return [s[0] + (e[0] - s[0]) * m, s[1] + (e[1] - s[1]) * m, s[2] + (e[2] - s[2]) * m, m]; });
  let an = 0; for (const [a, w] of A.lampe) if (t >= a) an = w; return { c, z, o: [0, 1 - o, -o - 1e-4], l: [Math.tan(l[0] * Math.PI / 360), Math.hypot(...kurve(A.schaerfe, t).map((v, i) => v - c[i])), l[1], an], obj, bel: l[2], fuell: l[3] };
}
function voll(f, p, texte, einst) { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, B, H); gl.useProgram(p); texte.forEach(([n, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(gl.getUniformLocation(p, n), i); }); einst && einst(n => gl.getUniformLocation(p, n)); gl.drawArrays(gl.TRIANGLES, 0, 3); }
window.male = async function (t, proben, dt) {
  const a = stand(t), b = stand(t + dt * .5); gl.bindFramebuffer(gl.FRAMEBUFFER, G.sum.f); gl.viewport(0, 0, B, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); const je = 4;
  for (let s = 0; s < proben; s += je) {
    voll(G.sum.f, G.p, [["uErde", G.tex[0]], ["uFilz", G.tex[1]], ["uMotive", G.tex[2]], ["uRueck", G.tex[3]]], u => { gl.uniform2f(u("uRes"), B, H); gl.uniform1i(u("uSaat"), Math.round(t * 1000) * 131 + s); gl.uniform1i(u("uProben"), je); gl.uniform1f(u("uZeit"), t); gl.uniform1f(u("uFuell"), a.fuell); for (const [k, v] of [["A", a], ["B", b]]) { gl.uniform3fv(u("uCam" + k), v.c); gl.uniform3fv(u("uZiel" + k), v.z); gl.uniform3fv(u("uOben" + k), v.o); gl.uniform4fv(u("uLinse" + k), v.l); gl.uniform4fv(u("uObj" + k), v.obj.flat()); } });
    const y = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); while (gl.clientWaitSync(y, 0, 0) === gl.TIMEOUT_EXPIRED) await new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });
  }
  gl.disable(gl.BLEND); const W = Math.ceil(proben / je) * je; for (let i = 0; i < 3; i++) { const f = G["m" + i] || (G["m" + i] = ziel(1, gl.RGBA32F)); voll(f.f, G.teil, [["uF", G.sum.t[i]]], u => gl.uniform1f(u("uW"), W)); }
  let q = G.m0.t[0]; const st = 1.6 * Math.sqrt(32 / proben); for (const [i, s] of [1, 2, 4].entries()) { const z = i % 2 ? G.y : G.x; voll(z.f, G.filter, [["uF", q], ["uA", G.m1.t[0]], ["uN", G.m2.t[0]]], u => { gl.uniform1i(u("uS"), s); gl.uniform1f(u("uK"), st / (1 + i)); }); q = z.t[0]; }
  voll(G.g1.f, G.weich, [["uF", q]], u => { gl.uniform2f(u("uD"), .085 * H / B, 0); gl.uniform1f(u("uAb"), .9); }); voll(G.g2.f, G.weich, [["uF", G.g1.t[0]]], u => { gl.uniform2f(u("uD"), 0, .085); gl.uniform1f(u("uAb"), 0); });
  voll(null, G.look, [["uF", q], ["uG", G.g2.t[0]]], u => { gl.uniform2f(u("uRes"), B, H); gl.uniform1f(u("uBel"), a.bel); gl.uniform1f(u("uSaat"), t * 7.13 % 50); });
  return document.querySelector("canvas").toDataURL("image/png").slice(22);
};
// Wo liegen die Karten im letzten Bild? Mitte, Breite, Drehung in Anteilen der Bildhöhe
window.lage = function (t) { const s = stand(t), h = s.l[0] * (s.c[1] - .028); return s.obj.map(o => [(o[0] - s.c[0]) / (2 * h), (o[1] - s.c[2]) / (2 * h), 1.26 / (2 * h), o[2] * 180 / Math.PI].map(v => +v.toFixed(5))); };
