/**
 * How his paint goes on.
 *
 * The kit's strokes get their edges from the footprint alone. His paint is stiff and half dry, so here
 * every touch is also weighed against the canvas under it: a starved brush reaches only the tops of the
 * threads and of the ridges left by an earlier sitting, and lets what is below show through the pits.
 * That broken, speckled edge is the texture people recognise (docs/research/monet.md, 6.2 and 8).
 *
 * Three maps make it possible:
 *   tooth   canvas threads and old ridges, painted once per picture size
 *   mirror  for every spot of water the shore above it, for everything else the water below it
 *   plan    one texel per touch, worked out once a frame, then unrolled into ribbons
 */
import type { Fields, SceneUniforms } from '../../fields.ts'
import { SCENE_GLSL } from '../../fields.ts'
import type { Gfx, Target, Tex, Uniforms } from '../../gl.ts'
import { COLOR, DIR, HEAD, NOISE } from '../../glsl/common.ts'
import { rng } from '../../color.ts'
import type { Kit } from '../../kit.ts'
import { ON_WINDOWS, planner, work } from '../../plan.ts'
import type { Composition, RGB } from '../../types.ts'
import { FOOTPRINTS, MARKS } from './brushes.ts'
import { HANGS } from './hand.ts'

const COLS = 256, ROWS = 256
/** seconds a placed touch takes to appear, to disappear, and the first mark to turn the sky; the painter keeps painting for 0.9 after a change */
const LAY = 0.45, LIFT = 0.4, TURN = 0.8

/** What the hand (hand.ts) can read about a spot, and what it decides about a touch. */
/**
 * Water 0, air and walls 1, what grows 2, all the rest 3; the numbers in the shader are those of Material. On Windows each is a
 * program of its own (plan.ts). The underpainting is only air and water, and the first coat of things has no water.
 */
export const SUBJECT_OF = 'mat == 4 ? uPass == 5 ? 3 : 0 : mat <= 3 || uPass == 0 ? 1 : mat <= 7 ? 2 : 3'
export const sharesOf = (pass: number) => pass === 0 ? [0, 1] : pass === 5 ? [1, 2, 3] : [0, 1, 2, 3]
const TOUCH_GLSL = /* glsl */ `
int subjectOf(int mat){ return ${SUBJECT_OF}; }
uniform sampler2D uAlbedo, uFlow, uForm, uGuide, uIds, uMirror;
struct Field { vec2 p; vec3 lab; vec2 dir; float conf; vec3 n; float h, bulge, detail, glow; int mat, part; };
struct Touch {
  vec2 p; float ang, bend, len, wid;  /* board units; angles in radians, y down; bend: turn from middle to end */
  vec3 lab, lab2; float alpha;
  float dry;                          /* 0 wet, fills the weave .. 1 starved, only catches its top */
  float height, brush;
};
/* The visitor's broad sky or meadow. The composer has already mixed its colour into ours, so the band of paint itself
   is looked through: a spot wearing one of these colours is plain sky (w 0) or grass (w 1), and uBehind says what colour. */
uniform sampler2D uInk; uniform vec4 uDaub[6]; uniform int uDaubs; uniform vec3 uBehind[6]; uniform float uRim;
int daubAt(vec2 q){ vec4 k = texelFetch(uInk, ivec2(clamp(q, vec2(0.0), BOARD - 1.0)), 0); if (k.a > 0.03) for (int i = 0; i < uDaubs; i++) if (distance(k.rgb / k.a, uDaub[i].rgb) < 0.03) return int(uDaub[i].w) + 1; return 0; }
vec4 idAt(vec2 q){ vec4 a = texelFetch(uIds, ivec2(clamp(q, vec2(0.0), BOARD - 1.0)), 0); if (uDaubs > 0 && int(a.r * 255.0 + 0.5) == 14) { int d = daubAt(q); if (d > 0) return vec4(d == 1 ? 1.0 : 6.0, 0.0, 0.0, 0.0) / 255.0; } return a; }
vec3 colourAt(vec2 q, float lod){
  if (uDaubs > 0 && int(texelFetch(uIds, ivec2(clamp(q, vec2(0.0), BOARD - 1.0)), 0).r * 255.0 + 0.5) == 14) { int d = daubAt(q); if (d > 0) { int k = d == 1 ? 0 : 3; float t = 2.0 * clamp(d == 1 ? q.y / max(uRim, 1.0) : (q.y - uRim) / max(800.0 - uRim, 1.0), 0.0, 1.0); return toLab(mix(uBehind[k + int(min(t, 1.0))], uBehind[k + 1 + int(min(t, 1.0))], t < 1.0 ? t : t - 1.0)); } }
  return toLab(textureLod(uAlbedo, clamp(q, vec2(0.0), BOARD) / BOARD, lod).rgb);
}
int matAt(vec2 q){ return int(idAt(q).r * 255.0 + 0.5); }
int partAt(vec2 q){ return int(idAt(q).g * 255.0 + 0.5); }
`

const planGLSL = (hand: string, subject: number) => `#define SUBJECT ${subject}
${NOISE}${COLOR}${DIR}${SCENE_GLSL}
uniform ivec2 uGrid; uniform uint uStride, uSalt; uniform vec2 uSize; uniform float uJitter, uLod; uniform int uPass;
${TOUCH_GLSL}
${hand}
void plan(int i){
  uint total = uint(uGrid.x * uGrid.y), inst = uint(i); if (inst >= total) return;
  uint n = (inst * uStride + uSalt) % total, key = n * 3u + uSalt * 7919u;
  vec4 r0 = rnd4(key), r1 = rnd4(key ^ 0x5bd1e995u), r2 = rnd4(key ^ 0x9e3779b9u);
  vec2 cell = (vec2(float(n % uint(uGrid.x)), float(n / uint(uGrid.x))) + 0.5) / vec2(uGrid) * BOARD;
  Field f; f.p = cell + (r0.xy - 0.5) * uJitter / vec2(uGrid) * BOARD; vec4 id = idAt(f.p); vec2 q = clamp(f.p, vec2(0.0), BOARD) / BOARD;
  f.mat = int(id.r * 255.0 + 0.5); f.part = int(id.g * 255.0 + 0.5); f.glow = id.a; if (SUBJECT >= 0 && subjectOf(f.mat) != SUBJECT) { skip(); return; }
  /* air and water are smooth: read them sharp, or the colours of whatever stands in front leak into a halo */
  f.lab = colourAt(f.p, f.mat <= 1 || f.mat == 4 ? 0.0 : uLod); vec4 fl = textureLod(uFlow, q, 0.0); f.dir = half_(fl.xy); f.conf = fl.z;
  vec4 fo = textureLod(uForm, q, 0.0); f.n = vec3(fo.xy, sqrt(max(1.0 - dot(fo.xy, fo.xy), 0.02))); f.h = fo.z; f.bulge = fo.w; f.detail = textureLod(uGuide, q, 0.0).a;
  Touch t; t.p = f.p; t.ang = t.bend = 0.0; t.len = uSize.x; t.wid = uSize.y; t.lab = t.lab2 = f.lab; t.alpha = 1.0; t.dry = 0.4; t.height = 1.0; t.brush = 0.0;
  hand(t, f, r0, r1, r2);
  if (t.alpha < 0.02 || t.len < 0.5 || t.wid < 0.3) return;
  o0 = vec4(t.p - cell, r2.w < 0.5 ? -t.len : t.len, r2.z < 0.5 ? -t.wid : t.wid);
  o1 = vec4(fromLab(t.lab), t.alpha); o2 = vec4(fromLab(t.lab2), t.height); o3 = vec4(t.ang, t.bend, t.brush, t.dry);
}`

/* a touch is a shallow arc; negative length or width turns the footprint over so that few footprints look like many */
const ARC = /* glsl */ `
out vec2 vUv; flat out vec3 vA, vB; flat out vec4 vP;
uniform int uSeg;
void arc(vec2 c, float ang, float bend, float len, float wid){
  float u = float(gl_VertexID >> 1) / float(uSeg), side = float(gl_VertexID & 1) - 0.5, s = (u - 0.5) * abs(len), k = 2.0 * bend / max(abs(len), 1e-3);
  vec2 d = vec2(cos(ang), sin(ang)), n = vec2(-d.y, d.x); float a = ang + k * s;
  vec2 q = c + d * s * (1.0 - bend * bend * 0.17) + n * 0.5 * k * s * s + vec2(-sin(a), cos(a)) * side * abs(wid);
  vUv = vec2(len < 0.0 ? 1.0 - u : u, wid < 0.0 ? 0.5 - side : side + 0.5); gl_Position = vec4(q / BOARD * 2.0 - 1.0, 0.0, 1.0);
}`

const RIBBON_VS = `${HEAD}${ARC}
uniform sampler2D uPlan0, uPlan1, uPlan2, uPlan3; uniform ivec2 uGrid; uniform uint uStride, uSalt; uniform int uRow;
void main(){
  ivec2 at = ivec2(gl_InstanceID % ${COLS}, uRow + gl_InstanceID / ${COLS});
  vec4 a = texelFetch(uPlan0, at, 0); if (a.w == 0.0) { gl_Position = vec4(3.0); return; }
  vec4 b = texelFetch(uPlan1, at, 0), c = texelFetch(uPlan2, at, 0), e = texelFetch(uPlan3, at, 0);
  uint total = uint(uGrid.x * uGrid.y), n = (uint(gl_InstanceID) * uStride + uSalt) % total;
  vec2 cell = (vec2(float(n % uint(uGrid.x)), float(n / uint(uGrid.x))) + 0.5) / vec2(uGrid) * BOARD;
  vA = b.rgb; vB = c.rgb; vP = vec4(e.z, b.a, c.a, e.w); arc(cell + a.xy, e.x, e.y, a.z, a.w);
}`

/** Touches placed one by one from the CPU: lines, pads, blossoms, glints. */
const PLACED_VS = `${HEAD}${NOISE}${COLOR}${ARC}
layout(location=0) in vec4 aA; layout(location=1) in vec4 aB; layout(location=2) in vec4 aC; layout(location=3) in vec4 aD; layout(location=4) in vec4 aE;
uniform sampler2D uMirror, uAlbedo; uniform float uTime, uTall, uNow; uniform int uReflect; /* uNow > 0: aE.w says when a touch was laid, or, negative, lifted */
void main(){
  vec2 p = aA.xy, home = p; float len = aA.z, wid = aA.w, ang = aB.x, alpha = aC.a, dry = aE.x, move = aE.y, life = aE.z;
  if (uReflect == 1) {
    /* the same touch upside down in the water, broken into flat bars that swing from side to side */
    vec4 m = texelFetch(uMirror, ivec2(clamp(p / BOARD, 0.0, 0.999) * vec2(textureSize(uMirror, 0))), 0);
    if (m.g > 0.5 || m.r > 799.0 || aE.w < 0.5) { gl_Position = vec4(3.0); return; }
    float d = (m.r - p.y) * uTall; p.y = m.r + d; float band = floor(p.y / 9.0), h = hash2(ivec2(int(band), 5), 77u);
    p.x += (h - 0.5) * min(20.0, 5.0 + 0.10 * d); ang = -ang * 0.55; if (texelFetch(uMirror, ivec2(clamp(p / BOARD, 0.0, 0.999) * vec2(textureSize(uMirror, 0))), 0).g < 0.5) { gl_Position = vec4(3.0); return; } alpha *= 0.85 * step(hash2(ivec2(int(band), 8), 78u), 0.95 - d / 420.0); dry = max(dry, 0.45); len *= 0.9;
  }
  if (uNow > 0.0) alpha *= aE.w < 0.0 ? 1.0 - smoothstep(0.0, ${LIFT}, uNow + aE.w) : smoothstep(0.0, ${LAY}, uNow - aE.w);
  if (move > 0.0) { /* slides along itself and fades at both ends of its life, so nothing pops */
    float t = fract(uTime / (9.0 + 5.0 * life) + life * 7.31); p += vec2(cos(ang), sin(ang)) * (t - 0.5) * move; alpha *= smoothstep(0.0, 0.22, t) * (1.0 - smoothstep(0.78, 1.0, t));
  }
  if (move < 0.0) ang += -move * sin(uTime * (0.7 + 0.6 * life) + life * 40.0);
  vA = aC.rgb; vB = aD.rgb;
  if (aB.w != 0.0) { /* > 0: takes that share of the colour it lies on; < 0: stays at least that far from it in lightness */
    vec3 under = toLab(textureLod(uAlbedo, home / BOARD, 2.0).rgb), a = toLab(vA), b = toLab(vB); float d = a.x - under.x;
    if (aB.w > 0.0) { a = mix(a, under, aB.w); b = mix(b, under, aB.w); } else { float way = d < 0.0 || under.x - aB.w > 0.94 ? -1.0 : 1.0, need = way * max(-aB.w - way * d, 0.0); a.x += need; b.x += need; if (way * d < 0.0) { a.yz += vec2(0.010, -0.045); b.yz += vec2(0.0, -0.025); } } /* nothing can be lighter than a cloud: there the light thing turns dark, and violet */
    vA = fromLab(a); vB = fromLab(b);
  }
  vP = vec4(aB.z, alpha, aD.a, dry); arc(p, ang, aB.y, len * (fract(life * 13.7) < 0.5 ? -1.0 : 1.0), wid);
}`

/* the heart of it: paint left on the brush against the height of the thread below */
const LAY_FS = `${HEAD}
in vec2 vUv; flat in vec3 vA, vB; flat in vec4 vP; uniform sampler2DArray uBrush; uniform sampler2D uTooth; uniform float uSoft, uPile;
layout(location=0) out vec4 oC; layout(location=1) out vec4 oH;
void main(){
  vec4 b = texture(uBrush, vec3(vUv, vP.x)); if (b.r < 0.015) discard;
  float tooth = texelFetch(uTooth, ivec2(gl_FragCoord.xy), 0).r, wet = smoothstep(0.05, 0.45, b.r);
  float a = mix(wet, clamp((b.r - 1.0 + tooth) / uSoft + 0.5, 0.0, 1.0), smoothstep(0.10, 0.70, vP.w)) * vP.y; if (a < 0.012) discard; /* a dry brush breaks into crumbs, and what lies below shines through */
  /* premultiplied: a touch leaves its own height and scrapes off only part of what lay there, so crusts grow (docs/research/paint-engines.md, 1) */
  oC = vec4(mix(vA, vB, b.b) * a, a); oH = vec4(vP.z * b.g * mix(1.0, 0.66 * (0.45 + 1.1 * tooth), uPile), vP.w, 0.0, 0.0) * a; oH.a = a * mix(1.0, 0.30, uPile);
}`

const GROUND_FS = `${HEAD}${NOISE}${COLOR}
in vec2 uv; in vec2 p; uniform sampler2D uAlbedo; uniform vec3 uTone; uniform float uKeep;
layout(location=0) out vec4 oC; layout(location=1) out vec4 oH;
void main(){ vec3 a = toLab(textureLod(uAlbedo, uv, 3.0).rgb), t = toLab(uTone); vec3 c = mix(t, a, uKeep); c.x += 0.03 * (vnoise(p * 0.02, 3u) - 0.5); oC = vec4(fromLab(c), 1.0); oH = vec4(0.0); }`

/** the lower layers of a picture at rest, between the two states kept of them */
const BED_FS = `${HEAD}
uniform sampler2D uC, uH, uC2, uH2; uniform float uPart; layout(location=0) out vec4 oC; layout(location=1) out vec4 oH;
void main(){ ivec2 i = ivec2(gl_FragCoord.xy); oC = mix(texelFetch(uC, i, 0), texelFetch(uC2, i, 0), uPart); oH = mix(texelFetch(uH, i, 0), texelFetch(uH2, i, 0), uPart); }`
/** so many seconds lie between the two: in that time his clouds drift 0.4 units, less than a pixel, so the glide from one to the other shows no double edge */
const LAG = 0.25

/* threads 1.25 units apart (research 8: 2.6 to 3.1 per pair; finer looks less like sackcloth on a screen), over the ridges of an older sitting */
const TOOTH_FS = `${HEAD}${NOISE}
in vec2 uv; in vec2 p; uniform sampler2D uOld; uniform float uUnit; out vec4 o;
/* plain weave: every crossing shows the thread on top as a small rounded grain */
float weave(vec2 q){
  q /= 1.24; q += 0.8 * vec2(vnoise(q * vec2(0.05, 0.4), 5u), vnoise(q * vec2(0.4, 0.05), 6u)) + 0.25 * vec2(vnoise(q * 0.9, 9u), vnoise(q * 0.9, 10u)); vec2 c = floor(q), f = fract(q) * 2.0 - 1.0; ivec2 i = ivec2(c);
  bool flat_ = mod(c.x + c.y, 2.0) > 0.5; float slub = 0.62 + 0.38 * hash2(flat_ ? ivec2(0, i.y) : ivec2(i.x, 1), 7u), one = 0.40 + 0.60 * hash2(i, 8u);
  vec2 g = flat_ ? f * vec2(0.72, 1.05) : f * vec2(1.05, 0.72); return clamp(1.0 - dot(g, g), 0.0, 1.0) * slub * one;
}
void main(){
  float fine = smoothstep(1.7, 3.6, 2.48 / uUnit), old = texture(uOld, uv).r, w = mix(0.40, weave(p), fine), grit = vnoise(p * 0.62, 11u) * 0.55 + vnoise(p * 0.21, 12u) * 0.45;
  o = vec4(clamp(0.5 + (w - 0.40) * 0.66 + (old - 0.30) * 0.55 + (grit - 0.5) * 0.86, 0.0, 1.0), old * 0.60 + w * 0.40 * fine, 0.0, 1.0);
}`

/** The older sitting: broad touches every which way, kept only as ridges. */
const OLD_HAND = /* glsl */ `
void hand(inout Touch t, Field f, vec4 r0, vec4 r1, vec4 r2){
  t.ang = (vnoise(f.p * 0.008, 51u) - 0.5) * 5.0 + (r1.x - 0.5) * 0.9; t.bend = (r1.y - 0.5) * 0.9; t.len *= 0.6 + 0.9 * r0.z; t.wid *= 0.7 + 0.7 * r0.w; t.dry = 0.0; t.brush = r1.z < 0.6 ? 12.0 + floor(r2.x * 3.0) : 4.0 + floor(r2.x * 3.0); t.height = 0.5 + 0.6 * r1.w; t.alpha = 0.8;
}`

/* Shore above every spot of water, water below every spot of land; coarse steps, then halving. */
const MIRROR_FS = `${HEAD}${NOISE}${COLOR}
in vec2 uv; in vec2 p; uniform sampler2D uIds, uSharp; uniform float uHorizon; uniform int uOpen; out vec4 o;
uniform vec4 uDry; uniform vec3 uWet; /* stage.ts, Tide: nothing outside these needs searching */
${HANGS}
bool wet(vec2 q){
  vec4 i = texelFetch(uIds, ivec2(clamp(q, vec2(0.0), BOARD - 1.0)), 0); int m = int(i.r * 255.0 + 0.5); if (m == 4) return true; if (m != 14 || q.y < uHorizon || uOpen == 0) return false;
  vec3 c = toLab(texelFetch(uSharp, ivec2(clamp(q, vec2(0.0), BOARD - 1.0)), 0).rgb); return c.z < -0.03 && c.y < 0.035; /* the visitor's own blue below the horizon is water too */
}
void main(){
  bool w = wet(p); float dir = w ? -1.0 : 1.0, s = 6.0, y = w ? min(p.y, (p.x < uDry.x || p.x > uDry.z || p.y < uDry.y ? uWet.z : max(uDry.w, uWet.z)) + 7.0) : max(p.y, uWet.x - 2.0); bool found = false;
  if (w || y < uWet.y) for (int i = 0; i < 140; i++) { y += dir * s; if (y < 0.0 || y > 800.0) break; if (wet(vec2(p.x, y)) != w && !hangs(vec2(p.x, w ? y : p.y), y) && (w || wet(vec2(p.x, y + 14.0)) && wet(vec2(p.x, y + 28.0)))) { found = true; break; } }
  if (found) for (int i = 0; i < 4; i++) { s *= 0.5; bool same = wet(vec2(p.x, y)) == w; y += same ? dir * s : -dir * s; }
  else y = w ? -60.0 : 900.0;
  o = vec4(y, w ? 1.0 : 0.0, 0.0, 1.0);
}`

export interface Layer { cols: number; rows: number; size: [number, number]; pass: number; jitter?: number; lod?: number; seg?: number; salt?: number }

/** One hand-placed touch. */
export interface Put {
  x: number; y: number; len: number; wid: number; ang: number; bend?: number; brush: readonly [number, number]
  c: RGB; c2?: RGB; alpha?: number; height?: number; dry?: number
  /** > 0 slides this far along itself while alive; < 0 trembles by this many radians */
  move?: number
  /** may appear in the water below */
  mirror?: boolean
  /** > 0: takes this share of the colour it lies on; < 0: keeps at least this far from it in lightness */
  sink?: number
}
export const FLOATS = 20

/** A growing pile of placed touches, drawn in the order they were put down. Call `from` before each new thing. */
export class Touches {
  data = new Float32Array(FLOATS * 512)
  n = 0
  private rnd: () => number = () => 0.5
  /** Start a new thing. Its small accidents depend on this key alone, so that a new mark elsewhere never reshuffles it. */
  from(key: number): () => number { this.rnd = rng(key); return rng(key + 7919) }
  put(t: Put) {
    if ((this.n + 1) * FLOATS > this.data.length) this.grow()
    const { c } = t, d = this.data, c2 = t.c2 ?? c, o = this.n++ * FLOATS // one by one: thousands of these are laid while a hand is drawing
    d[o] = t.x; d[o + 1] = t.y; d[o + 2] = t.len; d[o + 3] = t.wid; d[o + 4] = t.ang; d[o + 5] = t.bend ?? 0; d[o + 6] = t.brush[0] + Math.floor(this.rnd() * t.brush[1] * 0.999); d[o + 7] = t.sink ?? 0
    d[o + 8] = c[0]; d[o + 9] = c[1]; d[o + 10] = c[2]; d[o + 11] = t.alpha ?? 1; d[o + 12] = c2[0]; d[o + 13] = c2[1]; d[o + 14] = c2[2]; d[o + 15] = t.height ?? 1
    d[o + 16] = t.dry ?? 0.35; d[o + 17] = t.move ?? 0; d[o + 18] = this.rnd(); d[o + 19] = t.mirror ? 1 : 0
  }
  /** touches worked out before */
  add(d: Float32Array) {
    while (this.n * FLOATS + d.length > this.data.length) this.grow()
    this.data.set(d, this.n * FLOATS); this.n += d.length / FLOATS
  }
  since(n: number) { return this.data.slice(n * FLOATS, this.n * FLOATS) }
  private grow() { const d = new Float32Array(this.data.length * 2); d.set(this.data); this.data = d }
  /** a touch of an earlier picture that is on its way out */
  fade(from: Float32Array, at: number, seen: number, left: number) {
    if ((this.n + 1) * FLOATS > this.data.length) this.grow()
    const to = this.n++ * FLOATS
    this.data.set(from.subarray(at, at + FLOATS), to)
    this.data[to + 11]! *= seen
    this.data[to + 19] = left
  }
}
/** the same touch in the next picture has the same name: place, size, footprint, colour */
const NAMED = [0, 1, 2, 3, 4, 6, 8, 9, 10] as const
const nameOf = (d: Float32Array, at: number) => { let h = 17; for (const k of NAMED) { h = Math.imul(h ^ Math.round(d[at + k]! * 200), 0x5bd1e995); h ^= h >>> 13 } return h }

export class Studio {
  private static readonly all = new WeakMap<Gfx, Studio>()
  static of(g: Gfx): Studio { let s = Studio.all.get(g); if (!s) Studio.all.set(g, (s = new Studio(g))); return s }

  private readonly g: Gfx
  private readonly plan: Target
  private readonly mirrorMap: Target
  private seen: Composition | null = null
  /** most recent picture sizes first; thumbnails and the big picture take turns */
  private readonly teeth: { w: number; h: number; t: Target }[] = []
  private readonly vao: WebGLVertexArrayObject
  private readonly vbo: WebGLBuffer
  private jobs: ((into: Uniforms) => void)[] = []
  private row = 0

  private constructor(g: Gfx) {
    this.g = g
    const f = { format: 'rgba16f', nearest: true } as const
    this.plan = g.target(COLS, ROWS, [f, f, f, f])
    this.mirrorMap = g.target(500, 200, [{ format: 'rg16f', nearest: true }])
    const { gl } = g
    this.vao = gl.createVertexArray()!
    this.vbo = gl.createBuffer()!
    gl.bindVertexArray(this.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo)
    for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, FLOATS * 4, i * 16); gl.vertexAttribDivisor(i, 1) }
    gl.bindVertexArray(null)
  }

  get mirror(): Tex { return this.mirrorMap.tex[0]! }

  private now = 0
  private zero = 0
  private shown: Composition | null = null
  private born = new Map<number, number>()
  private sets: Touches[] = []
  private gone = new Touches()
  private wind = { sky: [0, 0], luck: [0, 0], at: 0 }

  /**
   * Nothing pops: what is new on the easel fades in, what has left it fades out, and the sky of the empty board turns
   * into the one the first mark brings. The clock is the wall's, since a picture may stand still while it changes.
   */
  settle(comp: Composition, sets: Touches[], sky: number, luck: number, calm: boolean) {
    const now = (this.now = this.g.now() / 1000 - (this.zero ||= this.g.now() / 1000 - 10))
    if (this.shown !== comp) {
      const born = new Map<number, number>(), gone = new Touches(), w = this.wind
      for (const t of sets) for (let at = 0; at < t.n * FLOATS; at += FLOATS) { const k = nameOf(t.data, at), b = calm ? 0 : this.born.get(k) ?? now; born.set(k, b); t.data[at + 19] = b }
      if (!calm) for (const t of [this.gone, ...this.sets]) for (let at = 0; at < t.n * FLOATS; at += FLOATS) {
        const b = t.data[at + 19]!
        if (b < 0 ? now + b < LIFT : !born.has(nameOf(t.data, at))) gone.fade(t.data, at, b < 0 ? 1 : Math.min(1, (now - b) / LAY), b < 0 ? b : -now)
      }
      if (calm) this.wind = { sky: [sky, sky], luck: [luck, luck], at: 0 }
      else if (w.sky[1] !== sky || w.luck[1] !== luck) this.wind = { sky: [w.sky[1]!, sky], luck: [w.luck[1]!, luck], at: now }
      this.shown = comp; this.born = born; this.sets = sets; this.gone = gone
    }
    const u = Math.min(1, (now - this.wind.at) / TURN)
    return { gone: this.gone, uSky: this.wind.sky, uLuck: this.wind.luck, uTurn: u * u * (3 - 2 * u) }
  }

  /** Find the shores again, but only when the picture has changed. */
  reflect(fields: Fields, comp: Composition, horizon: number, open: boolean, tide: Uniforms | null, hang: Uniforms) {
    if (this.seen === comp) return
    this.seen = comp
    const pass = this.g.pass('monet:mirror', MIRROR_FS) // asked for on dry land too: a new shader takes the driver a while, and the first water should not wait for it
    if (!tide) { this.g.bind(this.mirrorMap); this.g.clear(0, [900, 0, 0, 1]); return }
    this.g.quad(pass, this.mirrorMap, { uIds: fields.ids, uSharp: fields.sharp, uHorizon: horizon, uOpen: open ? 1 : 0, ...tide, ...hang })
  }

  /** The canvas itself, one per size, kept while it is in use. */
  tooth(kit: Kit, fields: Fields, su: SceneUniforms, w: number, h: number): Tex {
    const { g, teeth } = this
    const at = teeth.findIndex((x) => x.w === w && x.h === h)
    if (at >= 0) { const [x] = teeth.splice(at, 1); teeth.unshift(x!); return x!.t.tex[0]! }
    const old = g.target(w, h, ['rgba8', 'rg16f']), t = g.target(w, h, [{ format: 'rg16f' }])
    const flat = g.target(1, 1, ['rg16f'])
    g.bind(flat); g.clear(0, [1, 0, 0, 1])
    this.strokes('monet:old', OLD_HAND, { cols: 74, rows: 59, size: [46, 15], pass: 0, jitter: 1.6, salt: 5 }, fields, su, {})
    g.bind(old); g.clear(0, [0, 0, 0, 0]); g.clear(1, [0, 0, 0, 0])
    this.lay(kit, old, flat.tex[0]!, 1)
    g.quad(g.pass('monet:tooth', TOOTH_FS), t, { uOld: old.tex[1]!, uUnit: 1000 / w })
    g.freeTarget(old); g.freeTarget(flat)
    teeth.unshift({ w, h, t })
    while (teeth.length > 3) g.freeTarget(teeth.pop()!.t)
    return t.tex[0]!
  }

  /** Work out one layer of touches now; they are laid when `lay` is called. `shared`: this hand can be split into subjects. */
  strokes(label: string, hand: string, l: Layer, fields: Fields, su: SceneUniforms, extra: Uniforms, density = 1, shared = false) {
    const { g } = this, { gl } = g, k = Math.sqrt(Math.min(density, 1.25)) // the plan has room for a quarter more
    const cols = Math.max(1, Math.round(l.cols * k)), rows = Math.max(1, Math.round(l.rows * k)), count = cols * rows
    // a stride coprime with the count visits every cell once, in an order that shows no rows
    let stride = Math.floor(count * 0.6180339887) | 1
    const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)
    while (gcd(stride, count) !== 1) stride += 2
    const used = Math.ceil(count / COLS), row = this.row, seg = l.seg ?? 2
    this.row += used
    const cells = { uGrid: [cols, rows], uStride: stride, uSalt: l.salt ?? l.pass * 101 + 7, uRow: row }
    this.jobs.push((into) => {
      const [p0, p1, p2, p3] = this.plan.tex as [Tex, Tex, Tex, Tex]
      g.program('monet:ribbons', RIBBON_VS, LAY_FS).use({ ...cells, ...into, uSeg: seg, uPlan0: p0, uPlan1: p1, uPlan2: p2, uPlan3: p3 })
      gl.bindVertexArray(g.blank)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (seg + 1) * 2, count)
    })
    const programs = (shared && ON_WINDOWS ? sharesOf(l.pass) : [-1]).map((i) => planner(g, i < 0 ? label : `${label}:${i}`, HEAD, planGLSL(hand, i), COLS))
    work(g, programs, this.plan, row, count, { ...su, ...cells, uFlip: 0, uAlbedo: fields.albedo, uFlow: fields.flow, uForm: fields.form, uGuide: fields.guide, uIds: fields.ids, uInk: fields.inkTex, uMirror: this.mirror, uSize: l.size, uJitter: l.jitter ?? 1.3, uLod: l.lod ?? 0, uPass: l.pass, ...extra })
  }

  private placedAt = 0
  private readonly heap: Touches[] = []

  /** Queue placed touches; 'reflect' lays their broken mirror image in the water instead, 'fade' those that `settle` keeps the time of. */
  touches(t: Touches, fields: Fields, time: number, how?: 'reflect' | 'fade', tall = 0.72) {
    if (!t.n) return
    const { g } = this, { gl } = g
    let first = 0
    const known = this.heap.indexOf(t)
    if (known >= 0) for (let i = 0; i < known; i++) first += this.heap[i]!.n
    else { first = this.placedAt; this.heap.push(t); this.placedAt += t.n }
    this.jobs.push((into) => {
      g.program('monet:placed', PLACED_VS, LAY_FS).use({ ...into, uSeg: 3, uTime: time, uAlbedo: fields.albedo, uMirror: this.mirror, uReflect: how === 'reflect' ? 1 : 0, uNow: how === 'fade' ? this.now : 0, uTall: tall })
      gl.bindVertexArray(this.vao)
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo)
      for (let i = 0; i < 5; i++) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, FLOATS * 4, first * FLOATS * 4 + i * 16)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 8, t.n)
    })
  }

  /** The bare canvas, already a little stained with the picture's own colours. */
  ground(fields: Fields, tone: RGB, keep: number) {
    this.jobs.push(() => {
      const { g } = this
      const { gl } = g
      gl.disable(gl.BLEND)
      g.pass('monet:ground', GROUND_FS).use({ uFlip: 0, uAlbedo: fields.albedo, uTone: tone, uKeep: keep })
      gl.bindVertexArray(g.blank)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      this.over()
    })
  }

  private bed: { t: [Target, Target]; n: number; comp: Composition; key: string; at: number } | null = null
  private first: { t: Target; jobs: ((into: Uniforms) => void)[] } | null = null
  private last: { comp: Composition; id: string } | null = null

  /**
   * The lower layers, more than half of all the paint, hardly stir. While nobody draws two states of them are kept, LAG seconds apart, and the
   * picture glides from one to the other: seven pictures in eight lay nothing here, and nothing jumps. The living layers go on top in every one.
   */
  under(comp: Composition, target: Target, key: string, time: number, rest: boolean, lay: (time: number) => void) {
    const id = `${key} ${target.w} ${target.h}`, again = this.last?.comp === comp && this.last.id === id
    this.last = { comp, id }
    if (!rest || !again) return lay(time) // an export or a thumbnail is painted once: nothing to keep, and no more pictures in memory
    const { g } = this, { gl } = g, make = () => g.target(target.w, target.h, ['rgba8', 'rg16f'])
    if (this.bed && (this.bed.t[0].w !== target.w || this.bed.t[0].h !== target.h)) this.free()
    let bed = this.bed
    if (!bed || bed.comp !== comp || bed.key !== key || time < bed.at || time >= bed.at + 2 * LAG) bed = this.bed = { t: bed?.t ?? [make(), make()], n: 0, comp, key, at: time }
    else if (time >= bed.at + LAG && bed.n === 2) { bed.t.reverse(); bed.at += LAG; bed.n = 1 }
    if (bed.n < 2) { // never more than one in a picture
      const queued = this.jobs
      this.jobs = []; lay(bed.at + bed.n * LAG); this.first = { t: bed.t[bed.n]!, jobs: this.jobs }; this.jobs = queued; bed.n++
    }
    const [{ tex: a }, { tex: b }] = bed.t, uPart = bed.n < 2 ? 0 : Math.min(1, (time - bed.at) / LAG)
    this.jobs.push(() => {
      gl.disable(gl.BLEND)
      g.pass('monet:bed', BED_FS).use({ uFlip: 0, uC: a[0]!, uH: a[1]!, uC2: b[0]!, uH2: b[1]!, uPart })
      gl.bindVertexArray(g.blank)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      this.over()
    })
  }

  /** Give back what only a picture on the easel needs: two pictures' worth of memory. */
  free() {
    for (const t of this.bed?.t ?? []) this.g.freeTarget(t)
    this.bed = null
  }

  private over() { const { gl } = this.g; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA) }

  /** Lay everything queued, in order, in one render pass. `pile`: 0 every touch flattens what is below, 1 paint stands on paint. */
  lay(kit: Kit, target: Target, tooth: Tex, soft: number, pile = 0) {
    const { g } = this, { gl } = g
    if (this.heap.length) {
      let at = 0
      const all = new Float32Array(this.placedAt * FLOATS)
      for (const t of this.heap) { all.set(t.data.subarray(0, t.n * FLOATS), at); at += t.n * FLOATS }
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo)
      gl.bufferData(gl.ARRAY_BUFFER, all, gl.STREAM_DRAW)
    }
    const into: Uniforms = { uBrush: kit.brushes('monet', FOOTPRINTS, MARKS), uTooth: tooth, uSoft: soft, uPile: pile }
    if (this.first) { g.bind(this.first.t); this.over(); for (const job of this.first.jobs) job(into); this.first = null }
    g.bind(target)
    this.over()
    for (const job of this.jobs) job(into)
    gl.disable(gl.BLEND)
    gl.bindVertexArray(null)
    this.jobs = []; this.heap.length = 0; this.placedAt = 0; this.row = 0
  }
}
