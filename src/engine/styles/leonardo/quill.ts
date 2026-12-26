/**
 * The pen. Lines are kept as points (contours, handwriting) or as single hatch strokes that the GPU bends
 * over the inflated form; both end in the same ink shader, which multiplies the light that ink lets through.
 * Ink therefore pools where lines cross, goes golden where it is thin and nearly black where it is thick,
 * and an antialiased edge is simply thinner ink.
 */
import type { SceneUniforms } from '../../fields.ts'
import type { Gfx, Target, Tex } from '../../gl.ts'
import { HEAD, NOISE } from '../../glsl/common.ts'
import type { RGB } from '../../types.ts'

/** floats per point of a line and per hatch stroke */
export const POINT = 12
export const HATCH = 12
/**
 * What one page can hold: three times the points and five times the hatching of the busiest of 264 known drawings
 * (41,000 and 4,800). Whatever comes after that stays undrawn, so no drawing can make the pen work for ever.
 */
export const MOST = { points: 120_000, strokes: 24_000 }

/**
 * Where a stroke may show, given the number of the region it belongs to (see Fields.compose: later is nearer).
 * edge: a contour. It runs under whatever lies in front of its region; `inner` says how far to its left the region is.
 */
export const Mask = {
  all: -1,
  /** only on bare paper and far ground, never over a drawn thing; `bend` of a hatch stroke is then simply its bow */
  open: 300,
  /** only where the visitor's own paint ends: one side of the line is paint, the other is not */
  rim: 400,
  edge: (part: number, inner = 0) => part + Math.min(0.99, Math.max(0.01, inner / 40 + 0.5)),
  inside: (part: number) => 1000 + part,
}

/** Ink is not a colour but a mark for the shader, which knows how it changes with thickness: iron gall, and the golden one of some notes. */
export const GALL = -1
export const GOLD = -2
export const packed = (c: RGB) => Math.round(c[0] * 255) * 65536 + Math.round(c[1] * 255) * 256 + Math.round(c[2] * 255)

/** `base`: the region number it was drawn for. `slid`: how far its lines have come from where the visitor drew them to where they belong, 0..1; 2 once nothing remembers the way. */
export interface Chunk { q: Float32Array; h: Float32Array; value: unknown; base: number; slid: number }
/** Strokes already worked out, by everything they depend on. Oldest first. */
const known = new Map<string, Chunk>()
let kept = 0
const KEEP = 6e6

/** Outlines are never changed in place, so each is read only once. */
const signs = new WeakMap<object, number>()
function signed(p: ArrayLike<number>): number {
  let h = signs.get(p)
  if (h !== undefined) return h
  h = 7
  for (let i = 0; i < p.length; i++) h = Math.imul(h ^ Math.round(p[i]! * 8), 0x01000193)
  h = Math.imul(h ^ p.length, 0x5bd1e995)
  signs.set(p, (h ^= h >>> 15))
  return h
}
/** A short name for a set of outlines. */
export function sign(ps: readonly ArrayLike<number>[], seed = 7): number {
  let h = seed | 0
  for (const p of ps) { h = Math.imul(h ^ signed(p), 0x5bd1e995); h ^= h >>> 15 }
  return h >>> 0
}

/**
 * What is worked out from an outline alone. Mostly the very same array comes back; while a thing is being drawn everything
 * round it is built anew and comes out the same, so an outline is known by what it says as well.
 */
export class Worked<T> {
  private readonly own = new WeakMap<object, T>()
  private readonly all = new Map<number, T>()
  private readonly most: number
  constructor(most = 12000) { this.most = most }
  of(p: ArrayLike<number>, find: () => T): T {
    const mine = this.own.get(p)
    if (mine !== undefined) return mine
    const key = (sign([p]) % 0x100000000) * 8192 + (p.length & 8191)
    let v = this.all.get(key)
    if (v === undefined) {
      // the oldest quarter goes: a drawing larger than this must not look for everything again with every point
      if (this.all.size >= this.most) { let n = this.most >> 2; for (const k of this.all.keys()) { if (!n--) break; this.all.delete(k) } }
      this.all.set(key, (v = find()))
    }
    this.own.set(p, v)
    return v
  }
}

/** Strokes know their region by its number, and numbers move up when something is added in front. 241 and above are not regions. */
function renumber(d: Float32Array, at: number, n: number, step: number, by: number) {
  for (let i = 0; i < n; i++, at += step) { const m = d[at]!; if ((m >= 0 && m < 241) || (m >= 1000 && m < 1241)) d[at] = m + by }
}

/** A growing list of strokes, written on the CPU. */
export class Ink {
  /** the arrays of the last page, free again once it has gone to the GPU: a full page is four megabytes */
  private static spare: [Float32Array, Float32Array] | null = null
  q: Float32Array
  nq = 0
  h: Float32Array
  nh = 0
  constructor() { [this.q, this.h] = Ink.spare ?? [new Float32Array(POINT * 512), new Float32Array(HATCH * 128)]; Ink.spare = null }

  /** the kept pieces this page is made of */
  readonly pieces: Chunk[] = []
  private deep = 0

  /** a sheet prepared for metal: hatching goes over it twice (hand.ts) */
  metal = false
  /** set once a line no longer fits: the pen has done all it will do on this page */
  spent = false
  /** on a crowded sheet: how broad and how dark the older lines still are, and how many points at the start belong to the newest one, which keeps its full ink */
  press: [number, number, number] = [1, 1, 0]
  /** the piece that was laid last, to be laid again without asking for it by name */
  last: Chunk | null = null
  /** the same for the hatching */
  get worked() { return this.nh >= MOST.strokes }

  private roomQ(n: number) {
    const need = (this.nq + n) * POINT
    if (need > this.q.length) { const d = new Float32Array(Math.max(need, this.q.length * 2)); d.set(this.q.subarray(0, this.nq * POINT)); this.q = d }
  }

  /**
   * One stroke of the pen. `pts` holds x, y, fromX, fromY, half width, load per point.
   * dry 0 flowing ink .. 1 chalk that only touches the high grain of the paper.
   */
  line(pts: ArrayLike<number>, n: number, seed: number, color: number, mask: number, dry: number) {
    if (!(n >= 2)) return
    if (this.spent || this.nq + n > MOST.points) { this.spent = true; return }
    this.roomQ(n)
    const d = this.q
    let at = this.nq * POINT, s = 0
    const first = at
    for (let i = 0; i < n; i++, at += POINT) {
      const k = i * 6
      if (i) s += Math.hypot(pts[k]! - pts[k - 6]!, pts[k + 1]! - pts[k - 5]!) + 1e-3
      d[at] = pts[k]!; d[at + 1] = pts[k + 1]!; d[at + 2] = pts[k + 2]!; d[at + 3] = pts[k + 3]!
      d[at + 4] = pts[k + 4]!; d[at + 5] = pts[k + 5]!; d[at + 6] = s
      d[at + 8] = seed; d[at + 9] = color; d[at + 10] = mask; d[at + 11] = dry
    }
    for (let i = 0, a = first; i < n; i++, a += POINT) d[a + 7] = s
    this.nq += n
  }

  /** One hatch stroke, from its dark end (a) to its light end (b). `volume`: how much the light on the form counts. */
  hatch(ax: number, ay: number, bx: number, by: number, toneA: number, toneB: number, volume: number, bend: number, seed: number, color: number, mask: number, wide: number) {
    if (this.worked) return
    if ((this.nh + 1) * HATCH > this.h.length) { const d = new Float32Array(this.h.length * 2); d.set(this.h); this.h = d }
    const d = this.h, k = this.nh++ * HATCH
    d[k] = ax; d[k + 1] = ay; d[k + 2] = bx; d[k + 3] = by; d[k + 4] = toneA; d[k + 5] = toneB; d[k + 6] = volume; d[k + 7] = bend; d[k + 8] = seed; d[k + 9] = color; d[k + 10] = mask; d[k + 11] = wide
  }

  /** Dip into the other pot: whatever was drawn since that point is golden. */
  gild(q0: number, h0: number) {
    for (let i = q0; i < this.nq; i++) if (this.q[i * POINT + 9] === GALL) this.q[i * POINT + 9] = GOLD
    for (let i = h0; i < this.nh; i++) if (this.h[i * HATCH + 9] === GALL) this.h[i * HATCH + 9] = GOLD
  }

  /**
   * Draw something that depends on `key` alone. The second time it is only copied, so a page costs what changed on it.
   * With a `base`, the key says nothing about region numbers but how they stand to that one.
   */
  keep<T>(key: string, draw: () => T, base = 0): T {
    // where the hatching has run out a thing is drawn without it, and that is another thing
    const bare = this.worked, name = bare ? `${key}|bare` : key, old = known.get(name)
    if (old) { known.delete(name); known.set(name, old); this.lay(old, base); return old.value as T }
    const q0 = this.nq, h0 = this.nh
    this.deep++
    const value = draw()
    this.deep--
    this.last = null
    // a page that ran out half way through must not leave half a thing behind for the next page
    if (this.spent || this.worked !== bare) return value
    const made: Chunk = { q: this.q.slice(q0 * POINT, this.nq * POINT), h: this.h.slice(h0 * HATCH, this.nh * HATCH), value, base, slid: 1 }
    for (let i = 0; i < made.q.length; i += POINT) if (Math.abs(made.q[i]! - made.q[i + 2]!) + Math.abs(made.q[i + 1]! - made.q[i + 3]!) > 0.05) { made.slid = 0; break }
    if (!this.deep) this.pieces.push(made)
    known.set(name, (this.last = made))
    kept += made.q.length + made.h.length
    for (const [k, c] of known) { if (kept < KEEP) break; known.delete(k); kept -= c.q.length + c.h.length }
    return value
  }
  /** Lay down once more what is known already. Lines that have been in their place before stay there; only what is new slides in from where it was drawn. */
  lay(c: Chunk, base = 0) {
    const q = c.q.length / POINT, h = c.h.length / HATCH, by = base - c.base, a = this.nq * POINT, b = this.nh * HATCH
    this.last = c
    if (this.nq + q > MOST.points) { this.spent = true; return }
    if (c.slid >= 0.5 && c.slid < 2) { if (c.slid >= 1) c.slid = 2; for (let k = 0; k < c.q.length; k += POINT) { c.q[k + 2] = c.q[k]!; c.q[k + 3] = c.q[k + 1]! } }
    this.roomQ(q)
    this.q.set(c.q, a)
    if (by) renumber(this.q, a + 10, q, POINT, by)
    this.nq += q
    if (h && this.nh + h <= MOST.strokes) {
      if (b + c.h.length > this.h.length) { const d = new Float32Array(Math.max(b + c.h.length, this.h.length * 2)); d.set(this.h.subarray(0, b)); this.h = d }
      this.h.set(c.h, b)
      if (by) renumber(this.h, b + 10, h, HATCH, by)
      this.nh += h
    }
    if (!this.deep) this.pieces.push(c)
  }
  /** Nothing more will be drawn on it, and nobody will read its strokes again. */
  done() { Ink.spare = [this.q, this.h] }
  /** Note how far the page has come. Returns false once every line has arrived. */
  slide(k: number): boolean {
    let on = false
    for (const c of this.pieces) if (c.slid < 1) { c.slid = Math.max(c.slid, k); on ||= c.slid < 1 }
    return on
  }
}

/* what both kinds of stroke hand to the ink */
const PASS = /* glsl */ `
vec4 vA; /* along, across, half width, load */
vec2 vP; /* board */
vec2 vIn; /* toward the inside of the region this line bounds */
`
const passes = (io: string, flat: string) => PASS.trim().split('\n').map((l) => `${io} ${l}`).join('\n') + `\n${flat} vec4 vK; /* seed, colour, mask, dry */\n${flat} float vL;\n`

const QUILL_VS = `${HEAD}
layout(location=0) in vec4 aP0; layout(location=1) in vec4 aP1; layout(location=2) in vec4 aP2; layout(location=3) in vec4 aP3;
layout(location=4) in vec4 aI1; layout(location=5) in vec4 aI2; layout(location=6) in vec4 aK;
uniform float uMorph, uUnit; uniform vec3 uPress;
${passes('out', 'flat out')}
vec2 at(vec4 p){ return mix(p.zw, p.xy, uMorph); }
void main(){
  if (aI1.z >= aI1.w - 1e-3) { gl_Position = vec4(3.0); return; }
  vec2 a = at(aP1), b = at(aP2), d = normalize(b - a + vec2(1e-5, 0.0));
  bool first = aI1.z < 1e-3, last = aI2.z >= aI2.w - 1e-3, end = gl_VertexID > 1;
  vec2 e = end ? (last ? d : normalize(at(aP3) - b + vec2(1e-5, 0.0))) : (first ? d : normalize(a - at(aP0) + vec2(1e-5, 0.0)));
  vec2 t = normalize(d + e + d * 0.02); float side = float(gl_VertexID & 1) * 2.0 - 1.0, k = 1.0 / max(dot(t, d), 0.55);
  vec4 I = end ? aI2 : aI1; if (float(gl_InstanceID) >= uPress.z) I.xy *= uPress.xy;
  float grow = max(I.x, uUnit * 0.5) * 1.25 + uUnit + 0.5, s = I.z;
  vec2 q = end ? b : a;
  if (!end && first) { q -= d * grow; s -= grow; }
  if (end && last) { q += d * grow; s += grow; }
  vec2 m = vec2(-t.y, t.x);
  vA = vec4(s, side * grow, I.x, I.y); vP = q + m * side * grow * k; vIn = m; vK = aK; vL = aI1.w;
  gl_Position = vec4(vP / BOARD * 2.0 - 1.0, 0.0, 1.0);
}`

/** segments along a hatch stroke */
const SEG = 10
const HATCH_VS = `${HEAD}
layout(location=0) in vec4 aAB; layout(location=1) in vec4 aT; layout(location=2) in vec4 aK;
uniform sampler2D uForm; uniform vec3 uKey, uPress; uniform float uUnit, uMetal;
${passes('out', 'flat out')}
float high(vec2 q){ return textureLod(uForm, q / BOARD, 0.0).z * 100.0; }
void main(){
  float x = float(gl_VertexID >> 1) / float(${SEG}), side = float(gl_VertexID & 1) * 2.0 - 1.0;
  vec2 ab = aAB.zw - aAB.xy; float L = max(length(ab), 1e-3); vec2 d = ab / L, m = vec2(-d.y, d.x), p = aAB.xy + ab * x;
  vec4 f = textureLod(uForm, p / BOARD, 0.0);
  /* the light on the volume: 0 where it faces the lamp, 1 in the core shadow, a little less at the rim, which gets light back */
  vec3 n = vec3(f.xy, sqrt(max(1.0 - dot(f.xy, f.xy), 0.02))); float lit = dot(n, uKey) - uKey.z;
  float shade = (uMetal > 0.5 ? smoothstep(-0.05, -0.78, lit) : smoothstep(-0.18, -0.95, lit)) * (1.0 - 0.40 * smoothstep(0.84, 0.985, length(f.xy)));
  float tone = mix(aT.x, aT.y, x) + aT.z * shade, r = fract(aK.x * 0.61803), r2 = fract(aK.x * 0.7548), r3 = fract(aK.x * 0.5698);
  tone += (r - 0.5) * 0.24 * smoothstep(0.0, 0.25, tone);
  /* in pen drawings he covers a tenth of a body and the third that lies in the light stays paper; with metal the shaded half is worked, layer over layer, and the lit half is bare ground */
  tone -= (1.0 - uMetal) * 0.055 * smoothstep(0.0, 0.3, aT.z) * (1.0 - smoothstep(0.0, 0.35, shade));
  float on = smoothstep(0.03, 0.15, tone); tone = clamp(tone, 0.0, 1.0);
  /* hoops: the line climbs over the form instead of crossing it flat */
  float e = L / float(${SEG}) * 0.5, h0 = high(p - d * e), h1 = high(p + d * e);
  bool loose = aK.z == 300.0;
  float up = loose ? L * 4.0 * x * (1.0 - x) : f.z * 100.0, rise = loose ? 8.0 * e * (1.0 - 2.0 * x) : h1 - h0;
  /* no stroke of the hand is quite straight, and a few hook back as the pen leaves the paper */
  float sway = (sin(x * 3.6 + r2 * 6.28) - sin(r2 * 6.28)) * min(L * 0.012, 1.1), hook = step(0.92, r3) * smoothstep(0.86, 1.0, x) * 3.4;
  vec2 q = p + m * (aT.w * up + sway - hook), t = normalize(d * 2.0 * e + m * aT.w * rise); vec2 w = vec2(-t.y, t.x);
  /* tone comes from darker, slightly broader lines at an even pitch, never from closer ones */
  float blob = 1.0 + 0.55 * step(0.86, r2) * smoothstep(0.10, 0.0, x), tail = 1.0 - 0.80 * smoothstep(0.55, 1.0, x);
  float hw = aK.w * mix(0.46, 1.16, tone * tone * 0.4 + tone * 0.6) * (0.30 + 0.70 * on) * blob * tail, load = mix(mix(0.36, 0.95, tone), mix(0.20, 1.45, tone), uMetal) * mix(1.18, 0.70, x) * on;
  float grow = (max(hw, uUnit * 0.5) * 1.25 + uUnit + 0.5) * step(1e-4, on), s = x * L;
  if (x == 0.0) { q -= t * grow; s -= grow; } if (x == 1.0) { q += t * grow; s += grow; }
  vP = q + w * side * grow; vIn = vec2(0.0); vA = vec4(s, side * grow, hw, load * uPress.y); vK = vec4(aK.xyz, 0.12); vL = L;
  gl_Position = vec4(vP / BOARD * 2.0 - 1.0, 0.0, 1.0);
}`

const INK_FS = `${HEAD}${NOISE}
${passes('in', 'flat in')}
uniform sampler2D uPaper, uIds; uniform float uUnit, uMetal; uniform int uOpen[8]; uniform vec3 uGround; /* linear colour of clean paper */ uniform vec3 uTrace; /* what metal leaves on it */
out vec4 o;
float id250(vec2 q){ return texelFetch(uIds, ivec2(clamp(q, vec2(0.0), BOARD - 1.0)), 0).g * 255.0; }
void main(){
  float mask = vK.z;
  if (mask >= 0.0) {
    vec2 q = mask < 299.0 ? vP + vIn * (fract(mask) * 40.0 - 20.0 - vA.y) : vP;
    float id = texelFetch(uIds, ivec2(clamp(q, vec2(0.0), BOARD - 1.0)), 0).g * 255.0;
    if (mask == 400.0) { vec2 c = vIn * (4.5 - vA.y); bool a = abs(id250(vP + c) - 250.0) < 0.5, b = abs(id250(vP - vIn * (4.5 + vA.y)) - 250.0) < 0.5; if (a == b) discard; }
    else if (mask > 999.0) { if (abs(id - mask + 1000.0) > 0.5) discard; }
    else if (mask > 299.0) { int n = int(id + 0.5); if (((uOpen[n >> 5] >> (n & 31)) & 1) == 0) discard; }
    else if (id > floor(mask) + 0.5) discard;
  }
  uint sd = uint(vK.x); float s = vA.x, dry = vK.w, tooth = texture(uPaper, vP / BOARD).a - 0.5;
  float past = max(max(-s, s - vL), 0.0), r = length(vec2(past, vA.y));
  float slow = vnoise(vec2(s / 24.0, 1.5), sd), quick = vnoise(vec2(s / 6.5, 4.5), sd);
  /* the point spreads and pinches; the grain of the paper frays the edge */
  float hw = vA.z * (0.80 + 0.40 * quick) + tooth * mix(0.42, 1.6, dry), px = uUnit * 0.5;
  /* metal has one width, .17 to .30 mm on four sheets */
  if (uMetal > 0.5 && vK.y < 0.0) { hw = (abs(vK.w - 0.12) < 0.004 ? 0.42 + 0.16 * fract(vK.x * 0.37) : 0.68 + 0.22 * fract(vK.x * 0.37)) + tooth * 0.35; dry = 0.0; }
  float wide = max(hw, px);
  float cov = clamp((wide - r) / uUnit + 0.5, 0.0, 1.0) * clamp(hw / px, 0.0, 1.0);
  /* chalk and a starved pen catch only the high grain */
  cov *= 1.0 - dry * (1.0 - smoothstep(-0.10 - 0.25 * vA.w, 0.16, tooth + (slow - 0.5) * 0.5));
  if (cov < 0.004) discard;
  float load = vA.w * (0.66 + 0.68 * slow);
  if (dry < 0.5) {
    /* ink gathers where the pen rests: at the start, more at the end, and along both edges of a broad stroke */
    float rest = 0.30 * exp(-max(s, 0.0) / 3.0) + 0.45 * exp(-max(vL - s, 0.0) / 3.5) * step(0.45, vnoise(vec2(0.5, 9.5), sd));
    load *= 1.0 + rest * (1.0 - uMetal);
    load *= mix(1.0, 0.78 + 0.5 * smoothstep(0.35, 0.95, r / wide), smoothstep(1.6, 4.5, wide / uUnit) * (1.0 - uMetal));
    load *= 1.0 - 0.35 * tooth;
  }
  float D;
  vec3 k;
  /* a harder hand makes it only a little darker, and it fades at both ends: a line is at most .13 darker than the ground */
  if (uMetal > 0.5 && vK.y < 0.0) load = mix(0.72, 0.94, smoothstep(1.3, 1.9, vA.w)) * (1.0 - exp(-1.15 * vA.w * smoothstep(0.0, 0.5, vA.z))) * smoothstep(-1.0, min(15.0, vL * 0.3), s) * smoothstep(-1.0, min(24.0, vL * 0.4), vL - s) * (0.80 + 0.40 * slow) * (1.0 - 0.9 * tooth);
  if (vK.y < 0.0) {
    /* measured on six sheets: iron gall is the same red brown from a thin film to a thick one, only blots go neutral */
    D = load; k = mix(vK.y < -1.5 ? vec3(0.56, 1.00, 1.95) : mix(vec3(0.70, 1.00, 1.57), vec3(0.76, 1.00, 1.32), smoothstep(1.9, 2.8, D)), uTrace, uMetal);
  } else {
    int c = int(vK.y); vec3 rgb = vec3(float((c >> 16) & 255), float((c >> 8) & 255), float(c & 255)) / 255.0; rgb = mix(rgb / 12.92, pow((rgb + 0.055) / 1.055, vec3(2.4)), step(0.04045, rgb));
    D = load; k = -log(clamp(rgb / uGround, 0.004, 1.0));
    if (dot(rgb, vec3(0.333)) > dot(uGround, vec3(0.333)) * 1.05) { o = vec4(vec3(1.0), sqrt(1.0 - min(cov * (1.0 - exp(-D)), 0.995))); return; } /* white chalk covers */
  }
  /* the light a pixel half covered by dark ink lets through. Its root keeps the darks apart in eight bits */
  o = vec4(sqrt(1.0 - min(cov, 0.998) * (1.0 - exp(-D * k))), 1.0);
}`

interface Buffers { quill: WebGLVertexArrayObject; quillBuf: WebGLBuffer; hatch: WebGLVertexArrayObject; hatchBuf: WebGLBuffer }

/** Keeps the page's strokes on the GPU and lays them on a target that is white where the light passes. */
export class Pen {
  private readonly b: Buffers
  private readonly g: Gfx
  private nq = 0
  private nh = 0
  private press = [1, 1, 0]

  constructor(g: Gfx) {
    this.g = g
    const { gl } = g
    this.b = { quill: gl.createVertexArray()!, quillBuf: gl.createBuffer()!, hatch: gl.createVertexArray()!, hatchBuf: gl.createBuffer()! }
    const attr = (loc: number, off: number, stride: number) => { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, stride * 4, off * 4); gl.vertexAttribDivisor(loc, 1) }
    // one instance per segment; its neighbours are read from the same buffer, shifted
    gl.bindVertexArray(this.b.quill)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.b.quillBuf)
    attr(0, 0, POINT); attr(1, POINT, POINT); attr(2, POINT * 2, POINT); attr(3, POINT * 3, POINT)
    attr(4, POINT + 4, POINT); attr(5, POINT * 2 + 4, POINT); attr(6, POINT + 8, POINT)
    gl.bindVertexArray(this.b.hatch)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.b.hatchBuf)
    attr(0, 0, HATCH); attr(1, 4, HATCH); attr(2, 8, HATCH)
    gl.bindVertexArray(null)
  }

  load(ink: Ink) {
    const { gl } = this.g
    this.nq = ink.nq
    this.nh = ink.nh
    this.press = ink.press
    // a spare point before and after, so that every segment has two neighbours
    gl.bindBuffer(gl.ARRAY_BUFFER, this.b.quillBuf)
    gl.bufferData(gl.ARRAY_BUFFER, (ink.nq + 3) * POINT * 4, gl.DYNAMIC_DRAW)
    if (ink.nq) gl.bufferSubData(gl.ARRAY_BUFFER, POINT * 4, ink.q, 0, ink.nq * POINT)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.b.hatchBuf)
    gl.bufferData(gl.ARRAY_BUFFER, ink.h.subarray(0, ink.nh * HATCH), gl.DYNAMIC_DRAW)
    gl.bindBuffer(gl.ARRAY_BUFFER, null)
    ink.done()
  }

  /** `open`: one bit per region number, set where the page counts as bare. */
  draw(target: Target, o: { su: SceneUniforms; form: Tex; ids: Tex; paper: Tex; ground: number[]; trace: number[]; open: Int32Array; morph: number; metal: number }) {
    const { g } = this, { gl } = g
    g.bind(target)
    g.clear(0, [1, 1, 1, 1])
    gl.enable(gl.BLEND)
    gl.blendEquation(gl.FUNC_ADD)
    gl.blendFunc(gl.ZERO, gl.SRC_COLOR)
    const u = { uUnit: 1000 / target.w, uPaper: o.paper, uIds: o.ids, uOpen: o.open, uGround: o.ground, uTrace: o.trace, uMetal: o.metal, uPress: this.press }
    if (this.nh) {
      g.program('leonardo:hatch', HATCH_VS, INK_FS).use({ ...u, uForm: o.form, uKey: o.su.uKey })
      gl.bindVertexArray(this.b.hatch)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEG + 1) * 2, this.nh)
    }
    if (this.nq > 1) {
      g.program('leonardo:quill', QUILL_VS, INK_FS).use({ ...u, uMorph: o.morph })
      gl.bindVertexArray(this.b.quill)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.nq - 1)
    }
    gl.bindVertexArray(null)
    gl.disable(gl.BLEND)
  }
}
