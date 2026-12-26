/**
 * From a sheet of flat shapes to oil on canvas.
 *
 * The engine's own maps are 1000 x 800, too coarse for the edge of a knife-cut plane. So the shapes are drawn once
 * at the size of the picture into a map that says, for every pixel, which shape is on top and exactly how far away
 * its nearest visible edge is. Everything after that reads the map: brush strokes stay inside their shape to the
 * pixel, thin seams of ground open where two shapes meet, lines know what they cross.
 *
 *   maps      shape number, distance to the nearest edge     only when the drawing changes
 *   lay-in    every shape in its colour, edges antialiased
 *   strokes   real brush strokes, along each shape, stopping short of its edge
 *   lines     patterns and contours, with their own thickness
 *   finish    light raking over the paint, canvas, cracks
 */
import type { Gfx, Program, Target, Tex, Uniforms } from '../../gl.ts'
import { COLOR, DIR, HEAD, NOISE } from '../../glsl/common.ts'
import type { Kit } from '../../kit.ts'
import type { PaintContext } from '../../style.ts'
import { toLab } from './colour.ts'
import type { RGB } from '../../types.ts'
import { byHand, triangles } from './geom.ts'
import { type CubistComposition, type Plane, type Sheet, Skin, type Stripe } from './sheet.ts'

const TABLE = 1024, ROWS = 6
/** Beyond this many units from an edge nothing needs to know about it. */
const REACH = 11

/* ------------------------------------------------------------------ shaders */

const SHAPE_VS = `${HEAD}
layout(location=0) in vec3 aP; flat out float vId;
void main(){ vId = aP.z; gl_Position = vec4(aP.xy / BOARD * 2.0 - 1.0, 1.0 - aP.z * ${(2 / TABLE).toFixed(8)}, 1.0); }`
const SHAPE_FS = `${HEAD} flat in float vId; out vec4 o; void main(){ o = vec4(vId, 99.0, 0.0, 1.0); }`

/* an edge reaches over everything painted below its shape, never over what lies on top of it: the depth test sees to that */
const EDGE_VS = `${HEAD}
layout(location=0) in vec4 aAB; layout(location=1) in float aId; out vec2 p; flat out vec4 ab;
void main(){
  vec2 d = aAB.zw - aAB.xy; float l = length(d); d = l > 1e-4 ? d / l : vec2(1.0, 0.0);
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  p = (c.x < 0.0 ? aAB.xy : aAB.zw) + d * c.x * ${REACH}.0 + vec2(-d.y, d.x) * c.y * ${REACH}.0; ab = aAB;
  gl_Position = vec4(p / BOARD * 2.0 - 1.0, 1.0 - aId * ${(2 / TABLE).toFixed(8)}, 1.0);
}`
const EDGE_FS = `${HEAD} in vec2 p; flat in vec4 ab; out vec4 o;
void main(){ vec2 e = ab.zw - ab.xy; float t = clamp(dot(p - ab.xy, e) / max(dot(e, e), 1e-6), 0.0, 1.0); o = vec4(0.0, length(p - ab.xy - e * t), 0.0, 1.0); }`

/** What every pass after the maps can ask about a shape. */
const SHAPES = /* glsl */ `
uniform sampler2D uMaps, uTable; uniform float uCold;
struct Shape { vec3 lab, under; vec2 dir; float rough, thick, seed; int skin; };
Shape shapeOf(float id, vec2 p){
  int x = int(id + 0.5); vec4 a = texelFetch(uTable, ivec2(x, 0), 0), b = texelFetch(uTable, ivec2(x, 1), 0), c = texelFetch(uTable, ivec2(x, 2), 0), g = texelFetch(uTable, ivec2(x, 3), 0), d = texelFetch(uTable, ivec2(x, 4), 0);
  Shape s; s.lab = a.rgb; s.rough = a.a; s.under = b.rgb; s.thick = b.a; s.seed = c.a; s.dir = d.xy; s.skin = int(d.z + 0.5);
  if (d.w > 0.5) { vec2 e = (g.zw - g.xy) * 1000.0; float t = clamp(dot(p - g.xy * 1000.0, e) / max(dot(e, e), 1e-3), 0.0, 1.0); if (d.w > 1.5) { float w = d.w - 1.0, l = length(e); t = (1.0 - exp(-t * l / w)) / (1.0 - exp(-l / w)); /* from warm umber to a pale edge he goes through cold grey */ s.lab.yz -= uCold * 4.0 * t * (1.0 - t) * vec2(0.0030, 0.0110) * smoothstep(0.85, 0.45, c.r); } s.lab = mix(s.lab, c.rgb, t); }
  vec4 h = texelFetch(uTable, ivec2(x, 5), 0); if (h.w > 0.0) { float k = exp(-max(dot(p, h.xy) - h.z, 0.0) / 17.0); s.lab.x = max(s.lab.x - h.w * k, min(s.lab.x, 0.20)); s.lab.yz *= 1.0 - 0.5 * k; }
  return s;
}
/* a coat of paint is never quite even: broad clouds of thicker and thinner colour */
float cloud(vec2 p, float seed){ uint k = uint(seed * 4096.0); return (vnoise(p * 0.009, k) - 0.5) + 0.6 * (vnoise(p * 0.027, k + 9u) - 0.5) + 0.3 * (vnoise(p * 0.08, k + 10u) - 0.5); }
/* hairs of the brush, drawn out along its run, bending a little and lifted now and then */
float drag(vec2 p, vec2 d, uint k){
  vec2 q = vec2(dot(p, d), dot(p, vec2(-d.y, d.x))); q.y += 7.0 * (vnoise(q * vec2(0.012, 0.02), k + 21u) - 0.5) + 2.0 * (vnoise(q * vec2(0.03, 0.06), k + 22u) - 0.5);
  float broad = vnoise(q * vec2(0.016, 0.11), k + 23u), mid = vnoise(q * vec2(0.024, 0.34), k + 24u), fine_ = vnoise(q * vec2(0.05, 0.95), k + 25u);
  return 0.45 * broad + 0.33 * mid + 0.22 * fine_ - 0.5;
}
`

const LAYIN_FS = `${HEAD}${NOISE}${COLOR}${SHAPES}
in vec2 uv; in vec2 p; uniform float uUnit, uDrag; layout(location=0) out vec4 oC; layout(location=1) out vec4 oH;
vec3 coat(float id, vec2 m, out float thick){
  Shape s = shapeOf(id, p); uint k = uint(s.seed * 4096.0); vec3 c = s.lab; float cl = cloud(p, s.seed), h = drag(p, s.dir, k), r = (0.45 + 0.75 * s.rough) * (s.skin == 1 ? 0.35 : s.skin == 3 ? 0.6 : 0.8);
  /* thicker is a touch lighter; where it is thin the colour below breathes through */
  c.x += (0.060 * cl + 0.075 * h * uDrag) * r * (0.55 + 0.6 * c.x); c.yz *= 1.0 + 0.16 * cl; float bare = smoothstep(0.20, 0.42, -(cl * 0.55 + h * 0.85)) * s.rough; c = mix(c, s.under, 0.30 * bare);
  thick = 0.26 + 0.24 * s.thick + 0.55 * h * uDrag;
  /* the ground shows in broken threads where two coats do not quite meet */
  float w = 2.2 * smoothstep(0.46, 0.80, vnoise(p * 0.045, k + 3u) * 0.7 + vnoise(p * 0.19, k + 4u) * 0.3) - 0.25;
  float seam = 1.0 - smoothstep(w - 0.7, w + 0.5, m.y); c = mix(c, s.under, seam * 0.8); thick *= 1.0 - 0.6 * seam;
  return c;
}
void main(){
  ivec2 at = ivec2(gl_FragCoord.xy), top = textureSize(uMaps, 0) - 1; vec2 m = texelFetch(uMaps, at, 0).rg; float thick, t2, px = m.y / uUnit;
  vec3 c = coat(m.x, m, thick);
  /* the map knows the edge to a fraction of a pixel, so one glance at the neighbours is all the antialiasing needed */
  if (px < 0.75) {
    vec3 sum = vec3(0.0); float n = 0.0;
    for (int i = 0; i < 4; i++) { ivec2 o = i == 0 ? ivec2(1, 0) : i == 1 ? ivec2(-1, 0) : i == 2 ? ivec2(0, 1) : ivec2(0, -1); vec2 k = texelFetch(uMaps, clamp(at + o, ivec2(0), top), 0).rg; if (abs(k.x - m.x) > 0.5) { sum += coat(k.x, vec2(k.x, 0.0), t2); n += 1.0; } }
    if (n > 0.0) c = mix(c, sum / n, clamp(0.5 - px * 0.67, 0.0, 0.5));
  }
  oC = vec4(fromLab(c), 1.0); oH = vec4(clamp(thick, 0.0, 1.0), 0.20, 0.0, 1.0);
}`

/** Brush footprints: r how much paint each hair carries, g its height, b which of the two loaded colours shows. */
export const Foot = { flat: [0, 4], dry: [4, 2], brick: [6, 3], soft: [9, 2] } as const
const FEET = 11
const FOOT_GLSL = /* glsl */ `
vec4 brush(vec2 uv, int layer){
  uint s = uint(layer) * 53u + 17u; vec4 r = rnd4(s); float u = uv.x, v = uv.y * 2.0 - 1.0;
  int k = layer < 4 ? 0 : layer < 6 ? 1 : layer < 9 ? 2 : 3;
  float mid = (k == 2 ? 0.03 : 0.09) * (n1(u * 1.5 + r.x * 9.0, s) - 0.5), w = (k == 2 ? 0.90 : 0.92) - 0.10 * n1(u * 3.0, s + 2u), q = (v - mid) / w;
  /* hairs clump: a few broad furrows, many fine ones, all running the length of the stroke */
  float t1 = vnoise(vec2(u * 0.9, q * 3.0 + 20.0), s + 3u), t2 = vnoise(vec2(u * 1.5, q * 8.0 + 40.0), s + 4u), t3 = vnoise(vec2(u * 2.6, q * 21.0 + 80.0), s + 5u);
  float hair = 0.36 * t1 + 0.34 * t2 + 0.30 * t3, side = 1.0 - smoothstep(0.80, 1.0, abs(q) + 0.16 * (t3 - 0.5) + 0.10 * (n1(u * 9.0 + (q > 0.0 ? 40.0 : 0.0), s + 9u) - 0.5));
  float start = smoothstep(0.0, k == 2 ? 0.07 : 0.03, u - (k == 2 ? 0.13 * t3 : 0.05 * t2)), stop = 0.99 - (k == 2 ? 0.10 * t2 + 0.10 * t3 : 0.12 * t2) - 0.03 * q * q, end = 1.0 - smoothstep(stop - (k == 1 ? 0.25 : k == 2 ? 0.09 : 0.05), stop, u);
  if (k == 3) { side = 1.0 - smoothstep(0.35, 1.0, abs(q)); start = smoothstep(0.0, 0.30, u); end = 1.0 - smoothstep(0.65, 1.0, u); }
  float load = side * start * end * clamp(0.62 + 1.25 * (hair - 0.5) + (k == 1 ? 0.34 : 0.12) * (0.5 - u), 0.0, 1.0);
  /* paint is pushed to both sides and left in a ridge where the brush lifts; a brick has a ridge at either end */
  float rim = smoothstep(0.60, 0.86, abs(q)) * (1.0 - smoothstep(0.88, 1.0, abs(q))), lip = smoothstep(stop - 0.10, stop - 0.02, u) + (k == 2 ? 1.0 - smoothstep(0.02, 0.11, u) : 0.0);
  float high = clamp(0.40 + 0.62 * (t2 * 0.55 + t3 * 0.45 - 0.5) + 0.22 * rim + (k == 2 ? 0.55 : 0.28) * lip, 0.0, 1.0) * smoothstep(0.02, 0.25, load);
  float streak = clamp(0.5 + 1.3 * (0.55 * t1 + 0.45 * t2 - 0.5), 0.0, 1.0);
  return vec4(load, high, streak, 1.0);
}`

const STROKE_VS = (plan: string) => `${HEAD}${NOISE}${COLOR}${DIR}${SHAPES}
uniform ivec2 uGrid; uniform uint uStride, uKeySeed; uniform vec2 uSize; uniform float uUnit; uniform int uPass;
out vec2 vUv; flat out vec3 vA, vB; flat out vec4 vP; flat out vec3 vQ;
struct Stroke { vec2 p, dir; float len, wid, layer, alpha, dry, height, gloss, stop; vec3 a, b; };
vec2 mapAt(vec2 q){ vec2 s = vec2(textureSize(uMaps, 0)); return texelFetch(uMaps, ivec2(clamp(q / BOARD * s, vec2(0.0), s - 1.0)), 0).rg; }
float pick(vec2 range, float r){ return range.x + floor(r * range.y * 0.999); }
vec2 turn(vec2 v, float a){ float c = cos(a), s = sin(a); return vec2(v.x * c - v.y * s, v.x * s + v.y * c); }
${plan}
void main(){
  uint total = uint(uGrid.x * uGrid.y), n = (uint(gl_InstanceID) * uStride + uKeySeed) % total, k = n * 3u + uKeySeed * 7919u; vec4 r0 = rnd4(k), r1 = rnd4(k ^ 0x5bd1e995u);
  Stroke s; s.p = (vec2(float(n % uint(uGrid.x)), float(n / uint(uGrid.x))) + 0.5 + (r0.xy - 0.5) * 1.5) / vec2(uGrid) * BOARD;
  gl_Position = vec4(3.0); vUv = vec2(0.0); vA = vB = vec3(0.0); vP = vec4(0.0); vQ = vec3(0.0);
  vec2 m = mapAt(s.p); if (m.x < 0.5) return;
  Shape f = shapeOf(m.x, s.p);
  s.dir = f.dir; s.len = uSize.x; s.wid = uSize.y; s.layer = 0.0; s.alpha = 1.0; s.dry = 0.1; s.height = f.thick; s.gloss = 0.25; s.stop = 0.0; s.a = s.b = f.lab;
  plan_(s, f, m, r0, r1); if (s.alpha < 0.02) return;
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1), t = r1.w < 0.35 ? -s.dir : s.dir, q = s.p + t * (c.x - 0.5) * s.len + vec2(-t.y, t.x) * (c.y - 0.5) * s.wid;
  vUv = c; vA = fromLab(s.a); vB = fromLab(s.b); vP = vec4(s.layer, s.alpha, s.height, s.gloss); vQ = vec3(m.x, s.stop, s.dry); gl_Position = vec4(q / BOARD * 2.0 - 1.0, 0.0, 1.0);
}`
/* a stroke ends at the edge of its shape; when `uOpen` is set it runs on into a neighbour of nearly the same tone, and
   with a negative `stop` it runs on over anything that lies deeper in the pile */
const STROKE_FS = `${HEAD}${NOISE}${COLOR}${SHAPES}
in vec2 vUv; flat in vec3 vA, vB; flat in vec4 vP; flat in vec3 vQ; uniform sampler2DArray uBrush; uniform float uUnit, uOpen;
layout(location=0) out vec4 oC; layout(location=1) out vec4 oH;
void main(){
  vec2 m = texelFetch(uMaps, ivec2(gl_FragCoord.xy), 0).rg; if (abs(m.x - vQ.x) > 0.5) { if (vQ.y >= 0.0 ? (uOpen <= 0.0 || distance(shapeOf(m.x, gl_FragCoord.xy * uUnit).lab, toLab(vA)) > uOpen) : m.x > vQ.x) discard; m.y = 99.0; }
  vec4 b = texture(uBrush, vec3(vUv, vP.x)); float a = smoothstep(vQ.z, vQ.z + 0.30, b.r) * vP.y * clamp((m.y - vQ.y) / uUnit + 0.25, 0.0, 1.0); if (a < 0.012) discard;
  oC = vec4(mix(vA, vB, b.b), a); oH = vec4(vP.z * b.g, vP.w, 0.0, a);
}`

/* Lines are ribbons that know where they are along and across, in board units, so their edges stay rough at any zoom. */
const LINE_VS = `${HEAD}${COLOR}
layout(location=0) in vec4 aAt; layout(location=1) in vec4 aSV; layout(location=2) in vec4 aColor; layout(location=3) in vec4 aK;
uniform float uMorph; out vec4 vSV; flat out vec4 vColor; flat out vec4 vK;
void main(){ vSV = aSV; vColor = aColor; vK = aK; gl_Position = vec4(mix(aAt.zw, aAt.xy, uMorph) / BOARD * 2.0 - 1.0, 0.0, 1.0); }`
const LINE_FS = `${HEAD}${NOISE}${COLOR}
in vec4 vSV; /* along, across, half width, length */ flat in vec4 vColor; flat in vec4 vK; /* lowest and highest shape it shows on, dryness, seed */
uniform sampler2D uMaps, uLinen; uniform float uUnit, uSoft; layout(location=0) out vec4 oC; layout(location=1) out vec4 oH;
float seen(ivec2 q){ float id = texelFetch(uMaps, clamp(q, ivec2(0), textureSize(uMaps, 0) - 1), 0).r; return step(vK.x - 0.5, id) * step(id, vK.y + 0.5); }
void main(){
  ivec2 at = ivec2(gl_FragCoord.xy); float show = 0.2 * (seen(at) + seen(at + ivec2(1, 0)) + seen(at - ivec2(1, 0)) + seen(at + ivec2(0, 1)) + seen(at - ivec2(0, 1))); if (show < 0.1) discard;
  float s = vSV.x, v = vSV.y, w = vSV.z, L = vSV.w; uint k = uint(vK.w);
  if (vK.z < 0.0) { /* no line but a shadow rubbed in with a rag */ float e = clamp(1.0 - abs(v) / w, 0.0, 1.0) * smoothstep(0.0, w, min(s, L - s) + 0.3 * w), a = e * e * (3.0 - 2.0 * e) * (0.72 + 0.56 * vnoise(vec2(s * 0.05, v * 0.09), k)) * show * vColor.a; if (a < 0.012) discard; oC = vec4(vColor.rgb, a); oH = vec4(0.1, 0.2, 0.0, a * 0.4); return; }
  /* a loaded brush set down and lifted: round shoulders, an edge that wanders slowly and is nibbled by hairs */
  float r = L < 2.1 * w ? w * 0.92 : min(w * 0.92, 7.0); vec2 q = vec2(max(-s, s - L) + r, abs(v) - w + r); float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  float fade = clamp(1.6 / uUnit - 0.25, 0.0, 1.0), side = v > 0.0 ? 31.0 : 0.0, tame = smoothstep(2.0, 14.0, L);
  d += tame * ((vnoise(vec2(s * 0.030 + side, 1.0), k) - 0.5) * min(1.9, w * 0.38) + fade * ((vnoise(vec2(s * 0.10 + side, v * 0.8), k + 1u) - 0.5) * min(1.3, w * 0.28) + (vnoise(vec2(s * 0.36 + side, v * 1.3), k + 6u) - 0.5) * min(0.65, w * 0.16)));
  if (uSoft > 0.0) d += (0.5 - texelFetch(uLinen, at, 0).a) * (uSoft > 0.6 ? min(2.2, w * 0.8) * mix(0.20, 1.0, smoothstep(0.10, 0.35, vK.z)) : min(0.7, w * 0.25)); /* a dry brush skips from thread to thread, a loaded one does not */
  float a = uSoft > 0.0 ? 1.0 - smoothstep(-0.5 * w - uSoft, uSoft, d) : clamp(0.5 - d / max(uUnit, 0.75), 0.0, 1.0);
  /* furrows left by the hairs; those too narrow for the picture's pixels even out instead of turning into dots */
  float n = v / max(w, 0.5), px = w / uUnit, k1 = smoothstep(2.0, 5.0, px), k2 = smoothstep(5.0, 11.0, px);
  float h1 = mix(0.5, vnoise(vec2(s * 0.030, n * 3.2 + 9.0), k + 2u), k1), h2 = mix(0.5, vnoise(vec2(s * 0.055, n * 9.0 + 30.0), k + 3u), k2), hair = 0.55 * h1 + 0.45 * h2;
  /* the brush runs out toward the end of a stroke and at its rims first; seen small that is only a thinner line */
  float thirst = vK.z * (0.35 + 0.65 * smoothstep(0.25, 1.0, s / max(L, 1.0))) + 0.10 * vK.z * abs(n), gap = thirst * 0.62;
  a *= mix(1.0, mix(1.0 - 0.45 * thirst, smoothstep(gap - 0.5 * fwidth(hair), gap + 0.16 + 0.5 * fwidth(hair), hair), max(k1, 0.25)), step(0.01, vK.z));
  a *= show * vColor.a; if (a < 0.012) discard;
  vec3 c = toLab(vColor.rgb); c.x += 0.055 * (hair - 0.5) + 0.02 * (h2 - 0.5); float rise = max(1.4, 1.6 * uUnit);
  oC = vec4(fromLab(c), a); oH = vec4((0.48 + 0.34 * (h2 - 0.5) + 0.20 * smoothstep(-2.4, -0.5, d)) * (uSoft > 0.6 ? 0.45 : 1.0), 0.42, 0.0, a * smoothstep(0.2 * rise, -rise, d)); /* (from one pixel to the next its shaded side would be a row of dots) */
}`

const FINISH = /* glsl */ `
uniform sampler2D uMaps, uTable, uLinen; uniform float uRake, uWeave, uHairs;
/* drying cracks: borders between cells of a wandering honeycomb */
float cracks(vec2 q, uint s){
  q += 3.2 * vec2(vnoise(q * 0.12, s), vnoise(q * 0.12, s + 1u)) + 0.9 * vec2(vnoise(q * 0.7, s + 2u), vnoise(q * 0.7, s + 3u)); q /= 15.0; vec2 c = floor(q), f = q - c; float a = 9.0, b = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)); float h = hash2(ivec2(c + g), s), h2 = hash2(ivec2(c + g), s + 7u), d = length(g + vec2(h, h2) - f); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
  return b - a;
}
/* sand stirred into the paint: how high it stands */
float grain(vec2 q, uint s){ float n = vnoise(q * 0.66, s + 11u), lump = vnoise(q * 0.31, s + 14u); return 0.72 * n + 0.52 * vnoise(q * 1.45, s + 12u) + 0.4 * lump + 1.1 * smoothstep(0.74, 0.92, lump) * n; }
/* pigment that was not stirred through: every hair of the brush leaves a slightly lighter or darker thread. (Inside one plane of his Still Life
   with Biscuits lightness varies by .008 to .019 over one or two units; smoother than that and it is a printed poster.) */
vec3 streaked(vec3 c, vec2 dir, uint k, float much){
  vec2 w = p + 6.0 * vec2(vnoise(p * 0.026, k + 70u) - 0.5, vnoise(p * 0.026, k + 71u) - 0.5), q = vec2(dot(w, dir), dot(w, vec2(-dir.y, dir.x))); vec3 v = toLinear(c); float lum = dot(v, vec3(0.3, 0.6, 0.1));
  float t = 0.50 * (vnoise(q * vec2(0.085, 0.82), k + 72u) - 0.5) * fine(1.2) + 0.44 * (vnoise(q * vec2(0.050, 0.36), k + 73u) - 0.5) * fine(2.4) + 0.20 * (vnoise(q * vec2(0.022, 0.13), k + 74u) - 0.5);
  /* where the brush was nearly empty the ridges of the coat below come through, lighter, in short drags */
  float dry = smoothstep(0.52, 0.72, vnoise(p * vec2(0.019, 0.023), k + 75u)), fleck = smoothstep(0.60, 0.80, vnoise(q * vec2(0.11, 0.62), k + 76u)) * dry * fine(1.6);
  return toSRGB(clamp(v * (1.0 + much * (0.35 + 0.65 * smoothstep(0.01, 0.16, lum)) * (0.62 * t * (0.45 + 0.9 * dry) + 0.13 * fleck)), 0.0, 1.0));
}
void main(){
  vec3 c = texture(uPaint, uv).rgb; vec2 h = texture(uRelief, uv).rg; vec2 g = relief(uv, 1.0) / uUnit; vec2 m = texelFetch(uMaps, ivec2(uv * vec2(textureSize(uMaps, 0))), 0).rg; int id = int(m.x + 0.5);
  vec4 row = texelFetch(uTable, ivec2(id, 4), 0), cloth = texture(uLinen, uv); int skin = int(row.z + 0.5); uint k = uint(texelFetch(uTable, ivec2(id, 2), 0).a * 4096.0); float thin = 1.0 - smoothstep(0.15, 0.55, h.x), bare = 1.0 - smoothstep(0.34, 0.41, h.g);
  /* four kinds of paint side by side, as in his still lifes of the twenties. The film is what stands on the colour; its slope is taken after the
     branches and never across the edge of a plane, or the edges would sparkle */
  float film = 0.0;
  if (skin == 3) { /* sand */
    float e = max(uUnit, 0.45), g0 = grain(p, k); g += 1.15 * fine(1.5) * bare * vec2(grain(p + vec2(e, 0.0), k) - g0, grain(p + vec2(0.0, e), k) - g0) / e; c *= 1.0 - 0.14 * bare * fine(1.5) * smoothstep(0.80, 0.92, vnoise(p * 0.46 + 77.0, k + 13u));
  } else if (skin == 1) { /* enamel: it levels out, and here and there it wrinkled as it dried */
    float w1 = vnoise(p * vec2(0.035, 0.11) + 3.0, k + 31u), w2 = vnoise(p * vec2(0.09, 0.34) + 9.0, k + 32u); film = 0.55 * bare * (w1 * w1 * 2.2 + w2 * w2 * 0.8) * smoothstep(0.40, 0.70, vnoise(p * 0.017, k + 33u)); thin *= mix(1.0, 0.25, bare); h.g = mix(h.g, 0.75, bare); c = streaked(c, row.xy, k, 0.8);
  } else if (skin == 2) { /* old dry paint, cracked */
    float e = cracks(p * 0.45, k), line = (1.0 - smoothstep(0.008, 0.034, e)) * smoothstep(0.30, 0.55, vnoise(p * 0.02, k + 5u) + 0.12) * fine(1.0) * bare; c = mix(c, c * 0.55, line * 0.6); film = -0.10 * line;
  } else if (uHairs < 0.0) { /* the hairs in every touch, along the facet */
    vec2 w = p + 4.0 * vec2(vnoise(p * 0.031, k + 59u), vnoise(p * 0.031, k + 60u)), q = vec2(dot(w, row.xy), dot(w, vec2(-row.y, row.x)));
    float broad = vnoise(q * vec2(0.040, 0.070), k + 61u) - 0.5, touch = vnoise(q * vec2(0.095, 0.30), k + 62u) - 0.5, hair = vnoise(q * vec2(0.13, 0.92), k + 63u) - 0.5, warm = vnoise(q * vec2(0.020, 0.035) + 31.0, k + 64u) - 0.5;
    c = toSRGB(clamp(toLinear(c) * (1.0 + 0.22 * broad + 0.28 * touch * fine(2.6) + 0.30 * hair * fine(1.2) * (0.35 + 1.3 * smoothstep(0.35, 0.7, vnoise(p * 0.06, k + 65u)))) * (1.0 + vec3(0.05, 0.0, -0.06) * warm), 0.0, 1.0));
  } else if (uHairs > 0.0) { /* the hairs of the brush, along its run */
    vec2 q = vec2(dot(p, row.xy), dot(p, vec2(-row.y, row.x))); q.y += 5.0 * (vnoise(q * vec2(0.012, 0.02), k + 21u) - 0.5);
    film = uHairs * bare * (0.6 * vnoise(q * vec2(0.035, 0.75), k + 41u) * fine(1.4) + 0.5 * vnoise(q * vec2(0.022, 0.30), k + 42u)) * (0.45 + 0.9 * smoothstep(0.35, 0.65, vnoise(p * 0.012, k + 43u))); c = streaked(c, row.xy, k, bare);
  }
  g += step(fwidth(m.x), 0.01) * vec2(dFdx(film), dFdy(film)) / max(uUnit, 0.2);
  g += uWeave * (0.35 + 0.65 * thin) * 0.4 * (cloth.rg - 0.5);
  vec2 l = rake(g, uRake, 18.0); c = toLinear(c); c *= mix(1.0, l.x, 0.75); c += h.y * 0.040 * l.y; c *= 1.0 + 0.05 * uWeave * thin * (cloth.a - 0.5); o = vec4(toSRGB(c), 1.0);
}`

/**
 * The bare canvas, painted once for each size: rg the slope of its threads, b fine cracks (on a used canvas what light and dark the dry brush
 * left there, 0.5 is none), a how readily it takes paint: the height of the
 * thread seen close, the unevenness of the ground seen from further off.
 * Threads wander and never repeat (in his canvases no repeat stands out, docs/audit); cracks run long and break off. `uOld`: a canvas that
 * had been painted before, as he used them in the blue years, with the ridges of the older picture still in it.
 */
const LINEN_FS = `${HEAD}${NOISE}
in vec2 uv; in vec2 p; out vec4 o; uniform float uUnit, uOld;
float fine(float size){ return smoothstep(0.35, 0.9, size / max(uUnit, 1e-3) / 2.5); }
float threads(vec2 q){ q += 0.9 * vec2(vnoise(q * vec2(0.03, 0.10), 3u), vnoise(q * vec2(0.10, 0.03), 4u)); return 0.5 + 0.55 * (vnoise(q * vec2(0.14, 1.45), 5u) - 0.5) + 0.85 * (vnoise(q * vec2(1.45, 0.14), 6u) - 0.5); }
float ridges(vec2 q){ float r = 0.0; for (int i = 0; i < 3; i++) { float a = 0.45 + 1.15 * float(i); uint s = uint(i); vec2 d = vec2(cos(a), sin(a)), e = vec2(dot(q, d), dot(q, vec2(-d.y, d.x))); e.y += 9.0 * vnoise(e * 0.012, 80u + s); r += vnoise(vec2(e.x * 0.034, e.y * 0.44), 84u + s) * smoothstep(0.50, 0.68, vnoise(q * 0.011, 88u + s)); } return r; }
float crumbs(vec2 q){ return vnoise(q * 0.70, 175u) + 0.7 * vnoise(q * vec2(0.34, 0.27), 176u); }
void main(){
  float e = max(uUnit, 0.35), f = fine(1.05), k = fine(2.2) * uOld, t = threads(p), tooth = 0.6 * vnoise(p * vec2(0.36, 0.27), 7u) + 0.4 * vnoise(p * vec2(0.11, 0.09), 8u); vec2 g = 0.075 * f * vec2(threads(p + vec2(e, 0.0)) - threads(p - vec2(e, 0.0)), threads(p + vec2(0.0, e)) - threads(p - vec2(0.0, e))) / (2.0 * e);
  if (k > 0.0) g += 0.10 * k * vec2(ridges(p + vec2(e, 0.0)) - ridges(p - vec2(e, 0.0)), ridges(p + vec2(0.0, e)) - ridges(p - vec2(0.0, e))) / (2.0 * e);
  float dry = 0.0;
  if (uOld > 0.0) {
    /* scrubbed on dry, some of it downward and some nearly level, never in one flowing grain: the hairs run straight, in patches, and break off */
    for (int i = 0; i < 2; i++) {
      uint n = 180u + 10u * uint(i); float a = i == 0 ? 1.42 : 0.16; vec2 d = vec2(cos(a), sin(a)), s = vec2(dot(p, d), dot(p, vec2(-d.y, d.x)) + 1.6 * (vnoise(p * 0.03, n) - 0.5));
      float hair = fine(2.0) * (0.45 * (vnoise(s * vec2(0.045, 0.55), n + 1u) - 0.5) + 0.35 * fine(1.0) * (vnoise(s * vec2(0.085, 1.3), n + 2u) - 0.5)) + 0.20 * (vnoise(s * vec2(0.03, 0.18), n + 3u) - 0.5);
      dry += hair * smoothstep(0.50, 0.72, vnoise(p * vec2(0.021, 0.027), n + 4u) + 0.22 * (vnoise(p * 0.10, n + 5u) - 0.5));
    }
    /* crumbs of the older picture under the new one, and specks that it skipped */
    vec2 q = p + 1.6 * vec2(vnoise(p * 0.21, 171u), vnoise(p * 0.21, 172u)); float h = crumbs(q); g += 0.020 * fine(1.4) * (0.45 + 0.8 * vnoise(p * 0.018, 173u)) * vec2(crumbs(q + vec2(e, 0.0)) - h, crumbs(q + vec2(0.0, e)) - h) / e;
    q = p + 2.5 * vec2(vnoise(p * 0.11, 197u), vnoise(p * 0.11, 198u)); float up = smoothstep(0.70, 0.90, vnoise(q * vec2(0.62, 0.80), 195u)), dn = smoothstep(0.70, 0.90, vnoise((q - vec2(0.9, 1.1)) * vec2(0.62, 0.80), 195u));
    dry += fine(1.3) * (0.35 + 0.65 * smoothstep(0.35, 0.65, vnoise(p * 0.021, 196u))) * (0.6 * up * (1.0 - dn) - 0.4 * dn * (1.0 - up));
  }
  float c = abs(vnoise(vec2(p.x * 0.075 + 0.9 * vnoise(p * 0.03, 93u), p.y * 0.006), 91u) - 0.5) / 0.075, run = smoothstep(0.55, 0.62, vnoise(vec2(p.x * 0.09, p.y * 0.022), 92u));
  float crack = 0.5 * fine(1.1) * smoothstep(0.55, 0.75, vnoise(p * 0.007, 77u)) * run * (1.0 - smoothstep(0.10, 0.40, c));
  o = vec4(0.5 + 2.5 * g, uOld > 0.0 ? 0.5 + 0.45 * (dry - crack) : crack, clamp(0.5 + f * (t - 0.5) + (0.9 - 0.4 * f) * (tooth - 0.5), 0.0, 1.0));
}`

/* ------------------------------------------------------------------ the studio */

export interface StrokePlan { label: string; glsl: string }
export interface Coat { cols: number; rows: number; size: [number, number]; pass: number; seed?: number }
/** How one manner is painted, once its sheet is loaded. */
export interface Hand {
  /** its name; two hands with one name would take over each other's coats */
  of: string
  /** planes that were given no paint of their own get one */
  skins?: boolean
  /** see `uCold` */
  cold?: number
  /** everything under the lines, in as many goes as may lie in different frames */
  coats: readonly ((c: PaintContext, into: Target, linen: Tex) => void)[]
  /** for a hand that does not paint shapes: whether all coats have to be laid again */
  renews?(c: PaintContext): boolean
  /** how long all coats take, and then the lines with the light on them, for a whole picture: ms on an A18 at 1280 x 1024. And the maps, for a hand that uses them, in every frame in which they drift */
  takes: readonly [coats: number, light: number, maps?: number]
  /** how far from its middle a stroke of these coats may go, in units */
  reach: number
  /** how soft the edges of the lines are, 0 for a black bar */
  soft?: number
  /** on a canvas that has been painted before; and without the distances to the edges of shapes */
  old?: boolean
  /** the light on it: a finish of its own, or how the shared one is set */
  finish?: string
  light?: { uRake: number; uWeave: number; uHairs: number }
}

const EDGE_FLOATS = 5, LINE_FLOATS = 16

/**
 * How long one frame may work on a picture, in ms. A display shows one every 16.7, and there is more to do in it: the drawing is
 * read, the maps are laid, and a busy machine takes longer for everything.
 */
const FRAME = 7.5
/** A strip of coats that is laid in one go, in ms, and what comes with every strip however narrow it is. */
const STRIP = 3.3, EACH = 0.4
/** Frames after which a picture is finished in one go, whatever it takes. */
const PATIENCE = 6
/** Sending a sheet to the card, and reading a drawing in the same frame (`Session` gives a long one a frame of its own), in ms. */
const QUICK = 2.5, READ = 4
/** Part of a picture, in pixels, that a coat has to be laid on. */
interface Job { at: readonly [l: number, t: number, r: number, b: number]; coat: Hand['coats'][number]; ms: number }

/** The picture as it was left. */
const SHOWN_FS = `${HEAD} in vec2 uv; uniform sampler2D uC; out vec4 o; void main(){ o = texture(uC, uv); }`
/** Coats that are finished, laid out again under new lines. */
const DRY_FS = `${HEAD}
uniform sampler2D uC, uH; layout(location=0) out vec4 oC; layout(location=1) out vec4 oH;
void main(){ ivec2 at = ivec2(gl_FragCoord.xy); oC = texelFetch(uC, at, 0); oH = texelFetch(uH, at, 0); }`

/** A piece of the board, in board units: left, top, right, bottom. */
export type Patch = readonly [number, number, number, number]
export const ALL: Patch = [-1e5, -1e5, 1e5, 1e5]
const both = (a: Patch | null, b: Patch | null): Patch | null => (a && b ? [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])] : a ?? b)
const wider = ([a, b, c, d]: Patch, by: number): Patch => [a - by, b - by, c + by, d + by]
/** how much of the board that is */
const partOf = ([a, b, c, d]: Patch) => (Math.max(0, Math.min(c, 1000) - Math.max(a, 0)) * Math.max(0, Math.min(d, 800) - Math.max(b, 0))) / 800_000

const twin = (a?: ArrayLike<number>, b?: ArrayLike<number>): boolean => { if (a === b) return true; if (!a || !b || a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true }
/** Whether two shapes are the same paint in the same place, though one was cut for the picture before. */
const samePlane = (a: Plane, b: Plane): boolean => a === b || (a.key === b.key && a.dir === b.dir && a.rough === b.rough && a.skin === b.skin && a.sudden === b.sudden && twin(a.color, b.color) && twin(a.under, b.under) && twin(a.color2, b.color2) && twin(a.grad, b.grad) && twin(a.side, b.side) && twin(a.p, b.p))
const sameLine = (a: Stripe, b: Stripe): boolean => a === b || (a.key === b.key && a.width === b.width && a.alpha === b.alpha && a.swell === b.swell && a.taper === b.taper && a.dry === b.dry && a.closed === b.closed && twin(a.color ?? undefined, b.color ?? undefined) && twin(a.p, b.p))
/** Where loose lines lie, the one that is growing among them. */
function youngest({ planes, lines, young = [0, 0] }: Sheet): Patch | null {
  let at: Patch | null = null
  for (let i = young[0]; i < planes.length; i++) { const { b } = planes[i]!; at = both(at, [b.x0, b.y0, b.x1, b.y1]) }
  for (let i = young[1]; i < lines.length; i++) at = both(at, placeOf(lines[i]!))
  return at
}
/** Enough of an outline to find it again among a few hundred. */
const tagOf = (p: ArrayLike<number>): number => (Math.imul(p.length, 0x9e3779b1) ^ Math.imul(Math.round((p[0] ?? 0) * 64), 0x85ebca6b) ^ Math.imul(Math.round((p[p.length - 1] ?? 0) * 64), 0xc2b2ae35)) >>> 0
/** Where a line can be seen, on its way from the shaky one as well. */
function placeOf(l: Stripe): Patch {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9
  for (const p of [l.p, l.from]) if (p) for (let i = 0; i + 1 < p.length; i += 2) { const x = p[i]!, y = p[i + 1]!; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
  return wider([x0, y0, x1, y1], l.width + 5)
}

/**
 * Which paint a plane is made of. In the originals smooth enamel, sand and bare brushwork lie side by side: the light
 * ones mostly smooth, the dark ones smooth or gritty, those in between all three. Small ones are simply brushed.
 */
function skinOf(s: Plane, [l, a, b]: readonly [number, number, number]): number {
  const A = s.b.w * s.b.h, r = ((s.key >>> 5) & 1023) / 1023, strong = Math.hypot(a, b)
  if (s.skin === Skin.crackle && A >= 9000) return s.skin
  if ((s.skin !== Skin.brushed && s.skin !== Skin.crackle) || A < 1600) return s.skin === Skin.crackle ? Skin.brushed : s.skin
  if (l > 0.8) return r < 0.65 ? Skin.enamel : Skin.brushed
  if (l < 0.32) return r < 0.6 ? Skin.enamel : r < 0.8 ? Skin.sand : Skin.brushed
  if (A > 9000 && l < 0.6 && strong < 0.09 && r > 0.88) return Skin.crackle
  return r < (strong > 0.1 ? 0.16 : 0.3) ? Skin.sand : r < 0.45 ? Skin.enamel : Skin.brushed
}

/** Numbers on their way to the graphics card. What was sent already and did not change is not sent again. */
class Heap<T extends Float32Array | Uint32Array> {
  n = 0
  private sent = 0
  private room = 0
  private data: T
  constructor(data: T) { this.data = data }
  add(list: readonly number[], shift = 0) {
    if (this.n + list.length > this.data.length) { const more = new (this.data.constructor as new (n: number) => T)((this.n + list.length) * 2); more.set(this.data.subarray(0, this.n)); this.data = more }
    if (shift) for (let i = 0; i < list.length; i++) this.data[this.n + i] = list[i]! + shift
    else this.data.set(list, this.n)
    this.n += list.length
  }
  /** Forget everything from here on, and give it back: some of it may be wanted again further along. */
  cut(n: number): T { const rest = this.data.slice(n, this.n) as T; this.n = n; this.sent = Math.min(this.sent, n); return rest }
  /** What was cut off comes back, its numbers moved on. */
  again(rest: T, from: number, to: number, shift = 0): number {
    const at = this.n, n = to - from
    if (at + n > this.data.length) { const more = new (this.data.constructor as new (n: number) => T)((at + n) * 2); more.set(this.data.subarray(0, at)); this.data = more }
    this.data.set(rest.subarray(from, to), at)
    if (shift) for (let i = at; i < at + n; i++) this.data[i]! += shift
    this.n += n
    return at
  }
  /** One of every `stride` numbers from here on. */
  mark(from: number, stride: number, at: number, v: number) { for (let i = from + at; i < this.n; i += stride) this.data[i] = v }
  /** Lines from here to there have arrived: they start from where they end. */
  settle(from: number, to: number) { for (let i = from; i < to; i += LINE_FLOATS) { this.data[i + 2] = this.data[i]!; this.data[i + 3] = this.data[i + 1]! } this.sent = Math.min(this.sent, from) }
  send(gl: WebGL2RenderingContext, kind: GLenum, to: WebGLBuffer) {
    gl.bindBuffer(kind, to)
    if (this.n > this.room) { this.room = this.data.length; this.sent = 0; gl.bufferData(kind, this.room * 4, gl.DYNAMIC_DRAW) }
    if (this.n > this.sent) gl.bufferSubData(kind, this.sent * 4, this.data, this.sent, this.n - this.sent)
    this.sent = this.n
  }
}

export class Studio {
  private readonly g: Gfx
  private readonly shapeVao: WebGLVertexArrayObject
  private readonly shapeBuf: WebGLBuffer
  private readonly shapeIdx: WebGLBuffer
  private readonly edgeVao: WebGLVertexArrayObject
  private readonly edgeBuf: WebGLBuffer
  private readonly lineVao: WebGLVertexArrayObject
  private readonly lineBuf: WebGLBuffer
  private readonly lineIdx: WebGLBuffer
  private readonly table: Tex
  private readonly rows = new Float32Array(TABLE * ROWS * 4)
  private maps: Target | null = null
  private cloth: Target | null = null
  private aged = false
  private cold = 0
  private sheet: Sheet | null = null
  /** where the map, and where the coats are out of date; null: nowhere */
  private unmapped: Patch | null = ALL
  private wet: Patch | null = ALL
  /** the coats under the lines, and what they were laid for */
  private dry: Target | null = null
  private dryOf = ''
  /** where lines came or went; where some of them are still sliding into place; and which these are */
  private moved: Patch | null = ALL
  private sliding: Patch | null = null
  private readonly slides = new Set<number>()
  /** the picture as it was last seen on the canvas, and whether it still is that one */
  private shown: Target | null = null
  private seen = false
  /** the newest change; the one that is worked in next, and whether its sheet is composed; and the last one that was loaded */
  private given: CubistComposition | null = null
  private next: CubistComposition | null = null
  private loaded: CubistComposition | null = null
  /** ms the last sheet took to compose. Reading the drawing takes about as long */
  private took = 6
  /** coats that are still to be laid, and where the picture on the wall is older than the paint */
  private todo: Job[] = []
  private late: Patch | null = null
  /** for how many frames that has been so */
  private behind = 0
  /** whether the lines of this sheet have been seen, and how far they would have slid until then */
  private hung = false
  private lost = 0
  /** corners, triangles and edges of the shapes, then of the lines, and how far each heap had grown before each of them */
  private readonly verts = new Heap(new Float32Array(1 << 14))
  private readonly tris = new Heap(new Uint32Array(1 << 14))
  private readonly rims = new Heap(new Float32Array(1 << 14))
  private readonly bars = new Heap(new Float32Array(1 << 15))
  private readonly joints = new Heap(new Uint32Array(1 << 14))
  private planeAt: [number, number, number][] = []
  private lineAt: [bars: number, joints: number, lo: number, hi: number][] = []
  private paper = ''

  constructor(g: Gfx) {
    this.g = g
    const { gl } = g
    const make = (attrs: [size: number, stride: number, off: number][], each: number, indexed: boolean) => {
      const vao = gl.createVertexArray()!, buf = gl.createBuffer()!, idx = indexed ? gl.createBuffer()! : null
      gl.bindVertexArray(vao)
      gl.bindBuffer(gl.ARRAY_BUFFER, buf)
      attrs.forEach(([size, stride, off], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, stride * 4, off * 4); if (each) gl.vertexAttribDivisor(i, each) })
      if (idx) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx)
      gl.bindVertexArray(null)
      return [vao, buf, idx!] as const
    }
    ;[this.shapeVao, this.shapeBuf, this.shapeIdx] = make([[3, 3, 0]], 0, true)
    ;[this.edgeVao, this.edgeBuf] = make([[4, EDGE_FLOATS, 0], [1, EDGE_FLOATS, 4]], 1, false)
    ;[this.lineVao, this.lineBuf, this.lineIdx] = make([[4, LINE_FLOATS, 0], [4, LINE_FLOATS, 4], [4, LINE_FLOATS, 8], [4, LINE_FLOATS, 12]], 0, true)
    this.table = g.texture(TABLE, ROWS, 'rgba16f', { nearest: true })
  }

  /** Send a sheet to the GPU. Cheap when it is the one already there. `skins`: planes that were given no paint of their own get one; `cold`: see `uCold`. */
  private load(sheet: Sheet, ground: RGB, skins = false, cold = 0) {
    this.cold = cold
    const old = this.sheet, paper = `${ground}${skins}`
    if (old === sheet) return
    this.sheet = sheet
    const { gl } = this.g, d = this.rows, { planes, lines } = sheet, row = (r: number, x: number, a: number, b: number, c: number, e: number) => { const k = (r * TABLE + x) * 4; d[k] = a; d[k + 1] = b; d[k + 2] = c; d[k + 3] = e }
    // while a line grows, all shapes and lines before it are the very ones of the last picture; after a finished one most of them are the same again
    let p = 0, q = 0, z = 0
    const sliding = new Set<number>(), cutBefore = new Map<number, number[]>(), drawnBefore = new Map<number, number>()
    if (old && paper === this.paper) {
      const was = old.planes, m = was.length, n = planes.length
      while (p < n && p < m && samePlane(planes[p]!, was[p]!)) { planes[p]!.id = p + 1; p++ }
      while (z < n - p && z < m - p && samePlane(planes[n - 1 - z]!, was[m - 1 - z]!)) z++
      // (whoever was still on the way is there now)
      this.moved = both(this.moved, this.sliding)
      let patch: Patch | null = null
      for (const list of [was.slice(p, m - z), planes.slice(p, n - z)]) for (const { b } of list) patch = both(patch, [b.x0, b.y0, b.x1, b.y1])
      this.wet = both(this.wet, patch)
      // (a shape pushed in below others gives them all a new number)
      this.unmapped = z && m !== n ? ALL : both(this.unmapped, patch)
      // lines: those at the start of the list that are the same stay where they are, those further on may be the same as well
      const now = (l: Stripe): [number, number] => [l.lo?.id ?? 0, l.hi?.id ?? 0], renumbered = (id: number) => (id <= p ? id : id > m - z ? id + n - m : -1)
      while (q < lines.length && q < old.lines.length && sameLine(lines[q]!, old.lines[q]!)) { const [lo, hi] = now(lines[q]!), at = this.lineAt[q]!; if (lo !== at[2] || hi !== at[3]) break; q++ }
      const before = new Map<number, number>()
      for (let i = q; i < old.lines.length; i++) { const { key } = old.lines[i]!, twin_ = before.get(key); if (twin_ !== undefined) this.moved = both(this.moved, placeOf(old.lines[twin_]!)); before.set(key, i) }
      for (let i = p; i < m; i++) { const t = tagOf(was[i]!.p), at = cutBefore.get(t); if (at) at.push(i); else cutBefore.set(t, [i]) }
      for (let i = q; i < lines.length; i++) {
        const l = lines[i]!, k = before.get(l.key), was = k === undefined ? null : old.lines[k]!
        if (!was || !sameLine(l, was)) { this.moved = both(this.moved, placeOf(l)); if (l.from) sliding.add(i); continue }
        const [lo, hi] = now(l), at = this.lineAt[k!]!
        drawnBefore.set(i, k!)
        if (renumbered(at[2]) === lo && renumbered(at[3]) === hi) before.delete(l.key)
      }
      for (const i of before.values()) this.moved = both(this.moved, placeOf(old.lines[i]!))
    } else { this.wet = this.unmapped = this.moved = ALL; for (const [i, l] of lines.entries()) if (l.from) sliding.add(i) }
    // what stood when this line began does not slide into place a second time
    for (const i of this.slides) if (i < q) this.bars.settle(this.lineAt[i]![0], this.lineAt[i + 1]?.[0] ?? this.bars.n)
    this.slides.clear()
    this.sliding = null
    for (const i of sliding) { this.slides.add(i); this.sliding = both(this.sliding, placeOf(lines[i]!)) }
    this.paper = paper
    // what was worked out for the old sheet from there on: most of it is needed again, a few numbers further up or down the pile
    const [v0, t0, r0] = this.planeAt[p] ?? [this.verts.n, this.tris.n, this.rims.n], planesOld = this.planeAt.slice(p).concat([[this.verts.n, this.tris.n, this.rims.n]]), vertsOld = this.verts.cut(v0), trisOld = this.tris.cut(t0), rimsOld = this.rims.cut(r0)
    const [b0, j0] = this.lineAt[q] ?? [this.bars.n, this.joints.n, 0, 0], linesOld = this.lineAt.slice(q).concat([[this.bars.n, this.joints.n, 0, 0]]), barsOld = this.bars.cut(b0), jointsOld = this.joints.cut(j0)
    this.planeAt.length = Math.min(p, this.planeAt.length); this.lineAt.length = Math.min(q, this.lineAt.length)
    if (!p) { const bare = toLab(ground); row(0, 0, ...bare, 0.5); row(1, 0, ...bare, 0.3); row(2, 0, ...bare, 0.5); row(3, 0, 0, 0, 0, 0); row(4, 0, 1, 0, 0, 0); row(5, 0, 0, 0, 0, 0) }
    const verts: number[] = [], index: number[] = [], edges: number[] = [], at: number[] = []
    for (let i = p; i < planes.length; i++) {
      const s = planes[i]!, id = i + 1, first = this.verts.n / 3
      verts.length = index.length = edges.length = at.length = 0
      this.planeAt.push([this.verts.n, this.tris.n, this.rims.n])
      s.id = id
      const k = cutBefore.get(tagOf(s.p))?.find((k) => twin(old!.planes[k]!.p, s.p))
      if (k !== undefined) {
        const [v, t, r] = planesOld[k - p]!, [v1, t1, r1] = planesOld[k - p + 1]!
        this.verts.mark(this.verts.again(vertsOld, v - v0, v1 - v0), 3, 2, id); this.tris.again(trisOld, t - t0, t1 - t0, first - v / 3); this.rims.mark(this.rims.again(rimsOld, r - r0, r1 - r0), 5, 4, id)
      } else {
        byHand(s.p, true, at)
        for (let k = 0; k < at.length; k += 2) verts.push(at[k]!, at[k + 1]!, id)
        triangles(at, 0, index, (x, y) => { verts.push(x, y, id); return verts.length / 3 - 1 })
        for (let k = 0, n = at.length; k < n; k += 2) {
          const ax = at[k]!, ay = at[k + 1]!, bx = at[(k + 2) % n]!, by = at[(k + 3) % n]!
          if ((ax < -REACH && bx < -REACH) || (ay < -REACH && by < -REACH) || (ax > 1000 + REACH && bx > 1000 + REACH) || (ay > 800 + REACH && by > 800 + REACH)) continue
          edges.push(ax, ay, bx, by, id)
        }
        this.verts.add(verts); this.tris.add(index, first); this.rims.add(edges)
      }
      const c = toLab(s.color), u = toLab(s.under), f = s.color2 ? toLab(s.color2) : c, g = s.grad
      row(0, id, ...c, s.rough); row(1, id, ...u, 0.35 + 0.65 * (((s.key >>> 8) & 255) / 255)); row(2, id, ...f, ((s.key & 4095) + 0.5) / 4096)
      row(3, id, (g?.[0] ?? 0) / 1000, (g?.[1] ?? 0) / 1000, (g?.[2] ?? 0) / 1000, (g?.[3] ?? 0) / 1000); row(4, id, Math.cos(s.dir), Math.sin(s.dir), skins ? skinOf(s, c) : s.skin, g ? (s.sudden ? 1 + Math.max(1, s.sudden) : 1) : 0); row(5, id, s.side?.[0] ?? 0, s.side?.[1] ?? 0, s.side?.[2] ?? 0, s.side?.[3] ?? 0)
    }
    for (let i = q; i < lines.length; i++) {
      verts.length = index.length = 0
      const l = lines[i]!, lo = l.lo?.id ?? 0, hi = l.hi?.id ?? 0, k = drawnBefore.get(i), first = this.bars.n / LINE_FLOATS
      this.lineAt.push([this.bars.n, this.joints.n, lo, hi])
      if (k !== undefined) {
        const [v, t] = linesOld[k - q]!, [v1, t1] = linesOld[k - q + 1]!, at = this.bars.again(barsOld, v - b0, v1 - b0)
        this.bars.mark(at, LINE_FLOATS, 12, lo); this.bars.mark(at, LINE_FLOATS, 13, hi); this.bars.settle(at, this.bars.n); this.joints.again(jointsOld, t - j0, t1 - j0, first - v / LINE_FLOATS)
        continue
      }
      ribbon(l, verts, index, sliding.has(i))
      this.bars.add(verts); this.joints.add(index, first)
    }
    const put = (vao: WebGLVertexArrayObject, buf: WebGLBuffer, data: Heap<Float32Array>, idx?: WebGLBuffer, order?: Heap<Uint32Array>) => {
      gl.bindVertexArray(vao)
      data.send(gl, gl.ARRAY_BUFFER, buf)
      if (idx && order) order.send(gl, gl.ELEMENT_ARRAY_BUFFER, idx)
      gl.bindVertexArray(null)
    }
    put(this.shapeVao, this.shapeBuf, this.verts, this.shapeIdx, this.tris)
    put(this.edgeVao, this.edgeBuf, this.rims)
    put(this.lineVao, this.lineBuf, this.bars, this.lineIdx, this.joints)
    const x = p ? p + 1 : 0, w = planes.length + 1 - x
    if (w <= 0) return
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.table.id)
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, TABLE); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, x)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x, 0, w, ROWS, gl.RGBA, gl.FLOAT, d)
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0)
  }

  /** Which shape each pixel belongs to, and how far its nearest edge is. */
  private map(w: number, h: number, edges: boolean) {
    const { g } = this, { gl } = g
    if (!this.maps || this.maps.w !== w || this.maps.h !== h) {
      if (this.maps) g.freeTarget(this.maps)
      this.maps = g.target(w, h, [{ format: 'rg16f', nearest: true }], true)
      this.unmapped = ALL
    }
    if (!this.unmapped) return
    g.bind(this.maps)
    this.only(this.unmapped, REACH + 2, w, h)
    this.unmapped = null
    gl.disable(gl.BLEND)
    gl.depthMask(true)
    g.clear(0, [0, 99, 0, 1])
    gl.clearBufferfi(gl.DEPTH_STENCIL, 0, 1, 0)
    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LEQUAL)
    if (this.tris.n) {
      g.program('picasso:shapes', SHAPE_VS, SHAPE_FS).use({})
      gl.bindVertexArray(this.shapeVao)
      gl.drawElements(gl.TRIANGLES, this.tris.n, gl.UNSIGNED_INT, 0)
    }
    gl.depthMask(false)
    gl.colorMask(false, true, false, false)
    gl.enable(gl.BLEND)
    gl.blendEquation(gl.MIN)
    gl.blendFunc(gl.ONE, gl.ONE) // counts for nothing here, but a driver finishes the program anew for every other setting
    if (edges && this.rims.n) {
      g.program('picasso:edges', EDGE_VS, EDGE_FS).use({})
      gl.bindVertexArray(this.edgeVao)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.rims.n / EDGE_FLOATS)
    }
    gl.blendEquation(gl.FUNC_ADD)
    gl.disable(gl.BLEND)
    gl.colorMask(true, true, true, true)
    gl.depthMask(true)
    gl.disable(gl.DEPTH_TEST)
    gl.disable(gl.SCISSOR_TEST)
    gl.bindVertexArray(null)
  }

  /** This patch and `more` units round it, in pixels. */
  private box([x0, y0, x1, y1]: Patch, more: number, w: number, h: number): Job['at'] {
    const k = w / 1000, at = (v: number, most: number) => Math.max(0, Math.min(most, v))
    return [at(Math.floor((x0 - more) * k), w), at(Math.floor((y0 - more) * k), h), at(Math.ceil((x1 + more) * k), w), at(Math.ceil((y1 + more) * k), h)]
  }

  /** Until the scissors are put away, paint lands nowhere but there. */
  private only(patch: Patch, more: number, w: number, h: number) {
    const { gl } = this.g, [l, t, r, b] = this.box(patch, more, w, h)
    gl.enable(gl.SCISSOR_TEST)
    gl.scissor(l, t, r - l, b - t)
  }

  /**
   * One frame. Coats are laid once and kept; after a change only the patch where shapes changed is laid again, with all the strokes that
   * reach into it, then the lines and the light over every patch that looks different, so the outcome is the same as if everything had
   * been painted anew.
   *
   * A finished stroke may change everything, and that is more than one frame can hold. So a change is worked in step by step: its sheet
   * is composed in one frame, the coats are laid strip by strip in the next, and the last picture stays on the wall until all of the new
   * one is there and is hung in its place in one go. One change at a time, and at least one step in every frame. Only somebody who is
   * drawing is not kept waiting: that line is seen at once, whatever else is still to do.
   */
  paint(c: PaintContext, hand: Hand, ground: RGB) {
    const { g, kit, paint, out, morph } = c, { w, h } = paint, comp = c.comp as CubistComposition, since = g.now(), of = `${hand.of} ${kit.density}`
    if (this.dry && (this.dry.w !== w || this.dry.h !== h)) this.forget()
    const anew = this.dryOf !== of
    if (anew) this.seen = false
    // on its way to something else than the canvas a picture is painted whole; so is one that nobody has seen yet, and one that has had its time
    const whole = !!out || !this.seen || morph >= 1 || g.rehearses, fresh = comp !== this.given, busy = this.todo.length > 0 || !!this.late || this.given !== this.loaded
    // a line that grows is nearly nothing; a broad brush may change everything in every single frame, and whoever holds it wants to see just that. (But a first
    // point may come so soon after the last line that this one is still to be worked in: then not.) And nobody waits for more than a few frames
    const rush = whole || this.behind > PATIENCE || (comp.now && !busy && (!comp.anew || (!!this.given?.now && this.given.anew)))
    if (fresh) { this.given = comp; this.lost = 0; this.took = (!comp.now && comp.took) || this.took }
    // whether the drawing was read, and perhaps composed, in this very frame: that has taken its time too
    const read = fresh && !comp.now && since - comp.at < 4 + comp.took
    let spent = (hand.takes[2] ?? 0) + (read ? READ + comp.took : 0), steps = 0, spare = comp.now ? 1 : 0
    const room = (ms: number) => rush || g.now() - since + spent + ms <= FRAME, step = (ms: number) => !steps || room(ms) || spare-- > 0

    if (rush || comp.now || !(this.next || this.todo.length || this.late)) this.next = comp
    if (this.next === this.loaded) this.next = null
    if (this.next) {
      const { took } = this.next, { sheet } = this.next
      if (!took && !comp.now) this.took = this.next.took
      if (comp.now || room(QUICK)) { this.load(sheet, ground, hand.skins, hand.cold); this.loaded = this.next; this.next = null; this.hung = false }
      steps++
    }

    if (this.unmapped) spent += 0.7
    this.map(w, h, !hand.old)
    const linen = this.linen(w, h, !!hand.old), dry = (this.dry ??= g.target(w, h, ['rgba8', 'rg16f'])), share = (w * h) / (1280 * 1024), young = comp.now && !rush && this.loaded === comp ? youngest(comp.sheet) : null
    this.dryOf = of
    this.late = out || !this.seen ? ALL : both(this.late, this.moved)
    this.moved = null
    if (hand.renews) {
      this.wet = null
      if (!this.todo.length && this.loaded === comp) {
        // here lines lie on whatever coats there are, so they need not wait for new ones
        if (this.late && !rush) { this.hang(c, hand, both(this.late, this.sliding)!, linen, dry); this.late = null; steps++ }
        if (hand.renews(c) || anew) this.wet = ALL
      }
    }
    if (anew) this.wet = ALL
    if (this.wet) { this.todo.unshift(...this.jobs(this.wet, hand, w, h)); this.late = both(this.late, wider(this.wet, hand.reach)); this.wet = null }
    if (young && !hand.renews && this.todo.length) {
      // the newest line first, with everything round it as it is going to be
      for (const { at, coat } of this.jobs(young, hand, w, h)) this.lay(c, coat, at, dry, linen)
      this.hang(c, hand, wider(young, hand.reach), linen, dry)
    }
    while (this.todo.length && step(this.todo[0]!.ms)) { const { at, coat, ms } = this.todo.shift()!; this.lay(c, coat, at, dry, linen); spent += ms; steps++ }

    const stale = this.todo.length ? null : this.late ? both(this.late, this.sliding) : this.loaded === comp ? this.sliding : null
    if (stale && step(hand.takes[1] * share * partOf(stale))) { this.hang(c, hand, stale, linen, dry); this.late = null }
    if (!this.hung) this.lost = morph
    this.behind = this.next || this.todo.length || this.late || comp !== this.loaded ? this.behind + 1 : 0
    if (morph >= 1) this.sliding = null
    this.seen = !out
    if (!out) g.quad(g.pass('picasso:shown', SHOWN_FS), null, { uC: this.shown!.tex[0]! })
  }

  /** What has to be laid where shapes have changed: strips that touch and do not overlap, so all of them together are one patch. */
  private jobs(wet: Patch, { reach, coats, takes: [ms] }: Hand, w: number, h: number): Job[] {
    const [l, t, r, b] = this.box(wet, reach, w, h), all = (ms * (r - l) * (b - t)) / (1280 * 1024), n = coats.length > 1 ? 1 : Math.max(1, Math.ceil(all / STRIP)), y = (i: number) => t + Math.round(((b - t) * i) / n)
    return r > l && b > t ? Array.from({ length: n }, (_, i) => coats.map((coat): Job => ({ at: [l, y(i), r, y(i + 1)], coat, ms: EACH + all / n / coats.length }))).flat() : []
  }

  private lay(c: PaintContext, coat: Job['coat'], [l, t, r, b]: Job['at'], dry: Target, linen: Tex) {
    const { gl } = c.g
    gl.enable(gl.SCISSOR_TEST)
    gl.scissor(l, t, r - l, b - t)
    coat(c, dry, linen)
    gl.disable(gl.SCISSOR_TEST)
  }

  /** The lines and the light over a patch of dry coats, and the new picture is on the wall there. */
  private hang({ g, kit, paint, out, su, morph, comp }: PaintContext, hand: Hand, at: Patch, linen: Tex, dry: Target) {
    const { gl } = g, { w, h } = paint, px = 1000 / w, into = out ?? (this.shown ??= g.target(w, h, ['rgba8']))
    this.only(at, 8 + 6 * px, w, h)
    g.quad(g.pass('picasso:dry', DRY_FS), paint, { uC: dry.tex[0]!, uH: dry.tex[1]! })
    // (what changes again before it was seen does not slide into place first)
    this.lines(paint, linen, comp === this.loaded ? (morph - this.lost) / (1 - this.lost) : 1, hand.soft)
    this.hung = true
    this.only(at, 3 + 3 * px, w, h)
    kit.finish(hand.finish ? `picasso:${hand.of}` : 'picasso', hand.finish ?? FINISH, paint, into, su, { ...this.shared(paint), uLinen: linen, ...hand.light })
    gl.disable(gl.SCISSOR_TEST)
  }

  /** What is as large as the picture goes. */
  private forget() { for (const t of [this.maps, this.dry, this.cloth, this.shown]) if (t) this.g.freeTarget(t); this.maps = this.dry = this.cloth = this.shown = null; this.seen = false; this.dryOf = ''; this.todo = [] }

  private shared(paint: Target): Uniforms { return { uMaps: this.maps!.tex[0]!, uTable: this.table, uUnit: 1000 / paint.w, uCold: this.cold } }

  layIn(paint: Target, drag = 1) { this.g.quad(this.g.pass('picasso:layin', LAYIN_FS), paint, { ...this.shared(paint), uDrag: drag }) }

  /** One coat of brush strokes. `plan` is GLSL `void plan_(inout Stroke s, Shape f, vec2 m, vec4 r0, vec4 r1)`; m is the map at the stroke. */
  strokes(kit: Kit, paint: Target, plan: StrokePlan, coat: Coat, open = 0) {
    const { g } = this, { gl } = g, k = Math.sqrt(kit.density)
    // brushes first: the first call cuts them, on a target of its own, and whole, however small this patch or this picture is
    gl.disable(gl.SCISSOR_TEST)
    const feet = kit.brushes('picasso', FOOT_GLSL, FEET)
    gl.enable(gl.SCISSOR_TEST)
    const cols = Math.max(1, Math.round(coat.cols * k)), rows = Math.max(1, Math.round(coat.rows * k)), count = cols * rows
    // a stride coprime with the count visits every cell once, in an order with no visible rows
    let stride = Math.floor(count * 0.6180339887) | 1
    const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)
    while (gcd(stride, count) !== 1) stride += 2
    const prog: Program = g.program(`picasso:strokes:${plan.label}`, STROKE_VS(plan.glsl), STROKE_FS)
    g.bind(paint)
    g.blendOver()
    prog.use({ ...this.shared(paint), uGrid: [cols, rows], uStride: stride, uKeySeed: coat.seed ?? coat.pass * 101 + 7, uSize: coat.size, uPass: coat.pass, uOpen: open, uBrush: feet })
    gl.bindVertexArray(g.blank)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count)
    gl.disable(gl.BLEND)
  }

  /** `soft` units of blur turn a black bar into a melted contour */
  private lines(paint: Target, linen: Tex, morph: number, soft = 0) {
    if (!this.joints.n) return
    const { g } = this, { gl } = g
    g.bind(paint)
    g.blendOver()
    g.program('picasso:lines', LINE_VS, LINE_FS).use({ ...this.shared(paint), uMorph: morph, uSoft: soft, uLinen: linen })
    gl.bindVertexArray(this.lineVao)
    gl.drawElements(gl.TRIANGLES, this.joints.n, gl.UNSIGNED_INT, 0)
    gl.bindVertexArray(null)
    gl.disable(gl.BLEND)
  }

  /** The canvas at this size; it is woven when the size changes, and then only read. */
  private linen(w: number, h: number, old: boolean): Tex {
    if (this.cloth && (this.cloth.w !== w || this.cloth.h !== h)) { this.g.freeTarget(this.cloth); this.cloth = null }
    if (!this.cloth || this.aged !== old) { this.cloth ??= this.g.target(w, h, ['rgba8']); this.aged = old; this.g.quad(this.g.pass('picasso:linen', LINEN_FS), this.cloth, { uUnit: 1000 / w, uOld: old ? 1 : 0 }) }
    return this.cloth.tex[0]!
  }
}

/** Unroll a painted line: width that swells and gives, corners where the brush was lifted and set down again. */
function ribbon(l: Stripe, out: number[], index: number[], slides: boolean) {
  const src: number[] = [], raw: number[] = [], slim = l.width < 3.2 ? 0.45 : 1
  byHand(l.p, l.closed, src, slim, 14)
  if (l.closed) src.push(src[0]!, src[1]!)
  const same = slides && l.from && l.from.length === l.p.length
  if (same) { byHand(l.from!, l.closed, raw, slim, 14); if (l.closed) raw.push(raw[0]!, raw[1]!) }
  const n = src.length >> 1, from = same && raw.length === src.length ? raw : src
  let a = 0
  while (a < n - 1) {
    // run on until a sharp corner
    let b = a + 1
    for (; b < n - 1; b++) {
      const ux = src[b * 2]! - src[b * 2 - 2]!, uy = src[b * 2 + 1]! - src[b * 2 - 1]!, vx = src[b * 2 + 2]! - src[b * 2]!, vy = src[b * 2 + 3]! - src[b * 2 + 1]!
      if (ux * vx + uy * vy < 0.62 * Math.hypot(ux, uy) * Math.hypot(vx, vy)) break
    }
    piece(l, src, from, a, b, out, index, a > 0, b < n - 1)
    a = b
  }
}

function piece(l: Stripe, p: number[], from: number[], a: number, b: number, out: number[], index: number[], joinA: boolean, joinB: boolean) {
  let len = 0
  for (let i = a + 1; i <= b; i++) len += Math.hypot(p[i * 2]! - p[i * 2 - 2]!, p[i * 2 + 1]! - p[i * 2 - 1]!)
  if (len < 0.2) return
  const k = l.key >>> 0, half = l.width / 2, phase = (k & 1023) / 37, f = 0.6 + ((k >>> 10) & 255) / 255
  // at a corner the bar runs on by half its width, so two bars close it; a touch of the brush is as long as it is wide
  const touch = !joinA && !joinB && len < half, over = touch ? half * 0.92 - len / 2 : half * 0.85, startX = joinA || touch ? over : 0, stopX = joinB || touch ? over : 0, total = len + startX + stopX, pad = 2.2, first = out.length / LINE_FLOATS
  let run = 0
  const put = (i: number, s: number, ex: number) => {
    const i0 = Math.max(a, i - 1), i1 = Math.min(b, i + 1)
    let tx = p[i1 * 2]! - p[i0 * 2]!, ty = p[i1 * 2 + 1]! - p[i0 * 2 + 1]!
    const m = Math.hypot(tx, ty) || 1
    tx /= m; ty /= m
    const u = clamp01(s / total), swell = 1 + l.swell * (0.62 * Math.sin(s * 0.021 * f + phase) + 0.38 * Math.sin(s * 0.057 * f + phase * 2.3)), ends = 1 - l.taper * (1 - Math.pow(Math.sin(Math.PI * Math.min(0.94, Math.max(0.06, u))), 0.55)), w = Math.max(0.35, half * swell * ends), e = w + pad
    const x = p[i * 2]! + tx * ex, y = p[i * 2 + 1]! + ty * ex, fx = from[i * 2]! + tx * ex, fy = from[i * 2 + 1]! + ty * ex
    for (const v of [-e, e]) out.push(x - ty * v, y + tx * v, fx - ty * v, fy + tx * v, s, v, w, total, l.color?.[0] ?? 0.1, l.color?.[1] ?? 0.1, l.color?.[2] ?? 0.1, l.alpha, l.lo?.id ?? 0, l.hi?.id ?? 0, l.dry, k & 0xffff)
  }
  put(a, -pad, -startX - pad)
  for (let i = a; i <= b; i++) { if (i > a) run += Math.hypot(p[i * 2]! - p[i * 2 - 2]!, p[i * 2 + 1]! - p[i * 2 - 1]!); put(i, startX + run, 0) }
  put(b, total + pad, stopX + pad)
  const rowsOf = b - a + 2
  for (let r = 0; r < rowsOf; r++) { const v = first + r * 2; index.push(v, v + 1, v + 2, v + 2, v + 1, v + 3) }
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)

const studios = new WeakMap<Gfx, Studio>()
export const studioOf = (g: Gfx): Studio => { let s = studios.get(g); if (!s) studios.set(g, (s = new Studio(g))); return s }
