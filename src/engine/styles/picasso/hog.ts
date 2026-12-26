/**
 * The brush of the Blue Period: thin, dry oil on a canvas that shows.
 *
 * Strokes are planned once each, as in the shared kit, but laid in a way of their own:
 *   a stroke that belongs to a thing stops at its outline pixel by pixel, each a hair before or after the line, so no
 *   edge looks chewed and none looks cut with a knife; strokes of air stop where a thing begins
 *   a dry brush finds only the tops of the threads
 *   paint adds to the height of what lies below it: lights that were gone over again stand up, everything else stays thin
 */
import type { Gfx, Target, Tex, Uniforms } from '../../gl.ts'
import { type SceneUniforms, SCENE_GLSL } from '../../fields.ts'
import type { Kit } from '../../kit.ts'
import { COLOR, DIR, HEAD, NOISE } from '../../glsl/common.ts'
import { DUSK_FORM, DUSK_STROKES, HOG_GLSL, HOG_LAYERS } from './dusk.ts'

const COLS = 256, ROWS = 256

/** The hand that follows an outline is not quite steady. */
const SWAY = /* glsl */ `
vec2 sway(vec2 q){ return 1.8 * (vec2(vnoise(q * 0.045, 21u), vnoise(q * 0.045, 22u)) - 0.5); }`

/**
 * Which shape a pixel belongs to, and its first coat. The maps are a thousand units wide and know no half units; here every pixel asks the
 * nine units round it and goes with the majority, so an outline is a curve at any size and ends cleanly between two pixels.
 * First target: r the shape, g the one beside it, b how much of the pixel is the first one's, a its material. All air is shape 0, but for
 * the few great planes of a room or a shore that end in a firm edge (they carry a glow, which means nothing else here).
 */
const EDGE_FS = `${HEAD}${NOISE}${COLOR}${SCENE_GLSL}${DUSK_FORM}${SWAY}
in vec2 uv; in vec2 p; uniform sampler2D uAlbedo, uSharp, uForm, uGuide, uIds, uLinen; uniform float uUnit; layout(location=0) out vec4 oR; layout(location=1) out vec4 oC;
vec3 coat(vec3 lab, vec2 q, int mat, vec4 f){ return airy(mat) ? lab - vec3(0.055, 0.0, 0.004) : shaped(lab, lit(vec3(f.xy, sqrt(max(1.0 - dot(f.xy, f.xy), 0.02)))), inner(f), mat); }
void main(){
  vec4 t = texture(uLinen, uv); vec2 q = clamp(p + sway(p) + 0.30 * (t.rg - 0.5), vec2(0.5), BOARD - 0.5); ivec2 c = ivec2(q), top = ivec2(BOARD) - 1; vec2 off = q - vec2(c) - 0.5; vec4 f = textureLod(uForm, q / BOARD, 0.0);
  float part[9], w[9]; int mats[9]; bool one = true;
  for (int i = 0; i < 9; i++) { ivec2 e = ivec2(i % 3 - 1, i / 3 - 1); vec4 d = texelFetch(uIds, clamp(c + e, ivec2(0), top), 0); int m = int(d.r * 255.0 + 0.5); vec2 o = vec2(e) - off; mats[i] = m; part[i] = airy(m) && d.a < 0.5 ? 0.0 : floor(d.g * 255.0 + 0.5); w[i] = exp(-1.1 * dot(o, o)); one = one && part[i] == part[0]; }
  float soft = melt(mats[4], textureLod(uGuide, q / BOARD, 0.0).a);
  if (one) { oR = vec4(part[4], part[4], 255.0, float(mats[4])) / 255.0; oC = vec4(fromLab(coat(toLab(textureLod(uAlbedo, q / BOARD, airy(mats[4]) ? 2.0 : soft).rgb), q, mats[4], f)), 1.0); return; }
  int a = 4, b = -1; float sa = -1.0, sb = 0.0, sum[9];
  for (int i = 0; i < 9; i++) { sum[i] = 0.0; for (int j = 0; j < 9; j++) if (part[j] == part[i]) sum[i] += w[j]; if (sum[i] > sa) { sa = sum[i]; a = i; } }
  for (int i = 0; i < 9; i++) if (part[i] != part[a] && sum[i] > sb) { sb = sum[i]; b = i; }
  float cov = clamp(0.5 + 0.84 * (sa - sb) / (sa + sb) / max(uUnit, 1.25), 0.5, 1.0); vec3 ca = vec3(0.0), cb = vec3(0.0);
  for (int i = 0; i < 9; i++) { vec3 k = w[i] * texelFetch(uSharp, clamp(c + ivec2(i % 3 - 1, i / 3 - 1), ivec2(0), top), 0).rgb; if (part[i] == part[a]) ca += k; else if (part[i] == part[b]) cb += k; }
  oR = vec4(part[a], part[b], cov * 255.0, float(mats[a])) / 255.0; oC = vec4(fromLab(mix(coat(toLab(cb / sb), q, mats[b], f), coat(toLab(ca / sa), q, mats[a], f), cov)), 1.0);
}`
const LAYIN_FS = `${HEAD}
in vec2 uv; uniform sampler2D uCoat, uLinen; layout(location=0) out vec4 oC; layout(location=1) out vec4 oH;
void main(){ float t = texture(uLinen, uv).a; oC = vec4(texture(uCoat, uv).rgb * (0.93 + 0.14 * t), 1.0); oH = vec4(0.05 + 0.05 * t, 0.2, 0.0, 1.0); }`

const PLAN_FS = `${HEAD}${NOISE}${COLOR}${DIR}${SCENE_GLSL}${DUSK_FORM}
uniform sampler2D uAlbedo, uFlow, uForm, uGuide, uIds; uniform ivec2 uGrid; uniform uint uStride, uKeySeed; uniform vec2 uSize; uniform float uJitter, uLod; uniform int uPass, uRow;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3;
struct Field { vec2 p; vec3 lab; vec2 dir; vec3 n; float h, detail; int mat; };
struct Stroke { vec2 p; float len, wid, turn, follow; vec3 lab, lab2; float alpha, height, gloss, brush, dry; };
float pick(vec2 range, float r){ return range.x + floor(r * range.y * 0.999); }
${DUSK_STROKES}
void main(){
  ivec2 at = ivec2(gl_FragCoord.xy); uint total = uint(uGrid.x * uGrid.y), inst = uint((at.y - uRow) * ${COLS} + at.x); o0 = o1 = o2 = o3 = vec4(0.0); if (inst >= total) return;
  uint n = (inst * uStride + uKeySeed) % total, key = n * 3u + uKeySeed * 7919u; vec4 r0 = rnd4(key), r1 = rnd4(key ^ 0x5bd1e995u);
  vec2 cell = (vec2(float(n % uint(uGrid.x)), float(n / uint(uGrid.x))) + 0.5) / vec2(uGrid) * BOARD; Field f; f.p = cell + (r0.xy - 0.5) * uJitter / vec2(uGrid) * BOARD; vec2 q = clamp(f.p, vec2(0.0), BOARD) / BOARD;
  f.mat = int(texelFetch(uIds, ivec2(clamp(f.p, vec2(0.0), BOARD - 1.0)), 0).r * 255.0 + 0.5); f.detail = textureLod(uGuide, q, 0.0).a; f.lab = toLab(textureLod(uAlbedo, q, f.mat == 11 ? min(melt(11, f.detail), 0.8 + uLod * 1.6) : uLod).rgb); f.dir = half_(textureLod(uFlow, q, 0.0).xy);
  vec4 fo = textureLod(uForm, q, 0.0); f.n = vec3(fo.xy, sqrt(max(1.0 - dot(fo.xy, fo.xy), 0.02))); f.h = inner(fo);
  Stroke s; s.p = f.p; s.len = uSize.x; s.wid = uSize.y; s.turn = 0.0; s.follow = 1.0; s.lab = f.lab; s.lab2 = f.lab; s.alpha = 1.0; s.height = 0.2; s.gloss = 0.2; s.brush = 0.0; s.dry = 0.0;
  style(s, f, r0, r1); if (s.alpha < 0.01 || s.len < 0.3 || s.wid < 0.15) return;
  o0 = vec4(s.p - cell, r1.w < 0.3 ? -s.len : s.len, s.wid); o1 = vec4(fromLab(s.lab), s.alpha); o2 = vec4(fromLab(s.lab2), s.height); o3 = vec4(s.turn, clamp(s.follow, 0.0, 1.0), s.brush + clamp(s.dry, 0.0, 0.9), s.gloss);
}`

const LAY_VS = `${HEAD}${NOISE}${DIR}
uniform sampler2D uFlow, uIds, uPlan0, uPlan1, uPlan2, uPlan3; uniform ivec2 uGrid; uniform uint uStride, uKeySeed; uniform int uSeg, uRow; uniform bool uAir;
out vec2 vUv; flat out vec3 vA, vB; flat out vec4 vP, vQ;
vec4 whose(vec2 q){ return texelFetch(uIds, ivec2(clamp(q, vec2(0.0), BOARD - 1.0)), 0); }
float part(vec2 q){ return whose(q).y; }
void main(){
  ivec2 at = ivec2(gl_InstanceID % ${COLS}, uRow + gl_InstanceID / ${COLS}); vec4 a = texelFetch(uPlan0, at, 0); if (a.w == 0.0) { gl_Position = vec4(3.0); return; }
  vec4 b = texelFetch(uPlan1, at, 0), c = texelFetch(uPlan2, at, 0), e = texelFetch(uPlan3, at, 0); uint total = uint(uGrid.x * uGrid.y), n = (uint(gl_InstanceID) * uStride + uKeySeed) % total;
  vec2 q = (vec2(float(n % uint(uGrid.x)), float(n / uint(uGrid.x))) + 0.5) / vec2(uGrid) * BOARD + a.xy; vec4 own = whose(q); float me = uAir && own.a < 0.5 ? 0.0 : own.y, ds = abs(a.z) / float(uSeg);
  int row = gl_VertexID >> 1, mid = uSeg / 2, steps = abs(row - mid); float side = float(gl_VertexID & 1) * 2.0 - 1.0, way = row < mid ? -1.0 : 1.0, cs = cos(e.x), sn = sin(e.x); mat2 turn = mat2(cs, sn, -sn, cs);
  vec2 d = turn * half_(textureLod(uFlow, q / BOARD, 0.0).xy) * (a.z < 0.0 ? -way : way);
  for (int i = 0; i < steps; i++) {
    if (e.y > 0.01) { vec2 nd = turn * half_(textureLod(uFlow, (q + d * ds * 0.5) / BOARD, 0.0).xy); nd *= dot(nd, d) < 0.0 ? -1.0 : 1.0; d = normalize(mix(d, nd, e.y) + 1e-5); }
    /* one joint past the line; the pixels do the rest */
    q += d * ds; if (me > 0.0 && abs(part(q) - me) > 0.002) break;
  }
  vec2 t = d * way; q += vec2(-t.y, t.x) * side * a.w * 0.5; vec4 r = rnd4(n * 5u + 11u);
  vUv = vec2(float(row) / float(uSeg), side * 0.5 + 0.5); vA = b.rgb; vB = c.rgb; vP = vec4(floor(e.z), b.a, c.a, e.w); vQ = vec4(me, (r.xy - 0.5) * (abs(own.x * 255.0 - 2.0) < 0.5 ? 12.0 : 0.9), fract(e.z)); gl_Position = vec4(q / BOARD * 2.0 - 1.0, 0.0, 1.0);
}`
const LAY_FS = `${HEAD}
in vec2 vUv; flat in vec3 vA, vB; flat in vec4 vP; /* footprint, alpha, height, gloss */ flat in vec4 vQ; /* the shape it belongs to, 0 for air; how far it misses the line; dryness */
uniform sampler2DArray uBrush; uniform sampler2D uEdge, uLinen; uniform float uUnit; layout(location=0) out vec4 oC; layout(location=1) out vec4 oH;
void main(){
  vec4 t = texelFetch(uLinen, ivec2(gl_FragCoord.xy), 0), b = texture(uBrush, vec3(vUv, vP.x));
  float lo = vQ.w * (0.25 + 0.9 * (1.0 - t.a)), a = smoothstep(lo, lo + mix(1.0, 0.35, vQ.w), b.r * mix(1.0, 1.2, vQ.w)) * vP.y; if (a < 0.012) discard;
  if (abs(vQ.y) + abs(vQ.z) > 1.0) { float here = texelFetch(uEdge, ivec2(gl_FragCoord.xy), 0).r; if (here > 0.002 && abs(here - vQ.x) > 0.002) discard; } /* a loose edge, but never over somebody else */
  vec4 r = texelFetch(uEdge, clamp(ivec2(gl_FragCoord.xy + vQ.yz / uUnit), ivec2(0), textureSize(uEdge, 0) - 1), 0); a *= abs(r.r - vQ.x) < 0.002 ? r.b : abs(r.g - vQ.x) < 0.002 ? 1.0 - r.b : 0.0; if (a < 0.012) discard;
  oC = vec4(mix(vA, vB, b.b) * a, a); oH = vec4(vP.z * b.g * a, 0.30 * vP.w * a, 0.0, 0.30 * a);
}`

/** One coat: how many strokes across, their size, which plan, how blurred a colour the brush picks up, joints along a stroke. */
export interface HogCoat { cols: number; size: [number, number]; pass: number; lod: number; joints: number; air?: boolean; jitter?: number }

/** Seconds after a change in which one can see the maps drift: then nineteen twentieths of the way are done. */
const SEEN = 0.27

export class Hog {
  private readonly g: Gfx
  /** one texel per stroke */
  private readonly plan: Target
  /** one texel per pixel: whose it is, and its first coat */
  private edge: Target | null = null
  constructor(g: Gfx) { this.g = g; this.plan = g.target(COLS, ROWS, [1, 2, 3, 4].map(() => ({ format: 'rgba16f' as const, nearest: true }))) }

  layIn(kit: Kit, paint: Target, linen: Tex, su: SceneUniforms) {
    const { g } = this, { fields } = kit
    if (this.edge && (this.edge.w !== paint.w || this.edge.h !== paint.h)) { g.freeTarget(this.edge); this.edge = null }
    const edge = (this.edge ??= g.target(paint.w, paint.h, [{ format: 'rgba8', nearest: true }, 'rgba8']))
    g.quad(g.pass('picasso:hog:edge', EDGE_FS), edge, { ...su, uAlbedo: fields.albedo, uSharp: fields.sharp, uForm: fields.form, uGuide: fields.guide, uIds: fields.ids, uLinen: linen, uUnit: 1000 / paint.w })
    g.quad(g.pass('picasso:hog:layin', LAYIN_FS), paint, { uCoat: edge.tex[1]!, uLinen: linen })
  }

  /** what the coats were last laid from, and whether the maps had arrived by then */
  private from = ''
  private there = false
  private since = 0
  private laid = 0
  /** seconds this hand has been at work, and what the two clocks said last: the picture's own, and the one on the wall */
  private now = 0
  private time = 0
  private wall = 0
  /**
   * Whether the coats have to be laid again. The maps drift into place for a moment after every change: the paint follows them, thirty times
   * a second, as long as that can be seen, waits, and is laid a last time when they have arrived. A line that grows leaves them alone.
   */
  wet(kit: Kit, su: SceneUniforms): boolean {
    const { shapes, still } = kit.fields, time = Number(su.uTime), wall = this.g.now() / 1000, from = JSON.stringify([shapes, { ...su, uTime: 0 }]), other = from !== this.from
    // the picture's clock stands still in the studio, since this hand does not move by itself; in a film it is the one that counts
    const now = (this.now += time > this.time ? time - this.time : Math.max(0, wall - this.wall))
    this.time = time
    this.wall = wall
    if (other) this.since = now
    const wet = other || (still ? !this.there : now - this.since < SEEN && now - this.laid > 0.024)
    if (wet) this.laid = now
    this.from = from
    this.there = still
    return wet
  }

  /** the coats as they are planned */
  private planned: { u: Uniforms; count: number; joints: number }[] = []
  /** Plan every stroke of all coats. */
  plans(kit: Kit, su: SceneUniforms, list: readonly HogCoat[]) {
    const { g, plan } = this, { gl } = g, { fields } = kit, k = Math.sqrt(kit.density), planner = g.pass('picasso:hog:plan', PLAN_FS)
    let row = 0
    this.planned = []
    // plans and brushes are made whole, however small the picture is
    gl.disable(gl.SCISSOR_TEST)
    g.bind(plan)
    gl.disable(gl.BLEND)
    gl.bindVertexArray(g.blank)
    for (const c of list) {
      const cols = Math.max(1, Math.round(c.cols * k)), rows = Math.max(1, Math.round(c.cols * 0.8 * k)), count = cols * rows, used = Math.ceil(count / COLS)
      if (row + used > ROWS) break
      // a stride coprime with the count visits every cell once, in an order with no visible rows
      let stride = Math.floor(count * 0.6180339887) | 1
      const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)
      while (gcd(stride, count) !== 1) stride += 2
      const u: Uniforms = { uGrid: [cols, rows], uStride: stride, uKeySeed: c.pass * 101 + 7, uRow: row, uFlow: fields.flow, uIds: fields.ids, uAir: c.air ? 1 : 0 }
      gl.viewport(0, row, COLS, used)
      planner.use({ ...su, ...u, uFlip: 0, uAlbedo: fields.albedo, uForm: fields.form, uGuide: fields.guide, uSize: c.size, uJitter: c.jitter ?? 1.4, uLod: c.lod, uPass: c.pass })
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      this.planned.push({ u, count, joints: c.joints })
      row += used
    }
    kit.brushes('picasso:hog', HOG_GLSL, HOG_LAYERS)
    gl.enable(gl.SCISSOR_TEST)
  }

  /** Lay the coats from one to another, in order. */
  coats(kit: Kit, paint: Target, linen: Tex, from: number, to?: number) {
    const { g, plan } = this, { gl } = g, [p0, p1, p2, p3] = plan.tex as [Tex, Tex, Tex, Tex], lay = g.program('picasso:hog:lay', LAY_VS, LAY_FS), brush = kit.brushes('picasso:hog', HOG_GLSL, HOG_LAYERS)
    g.bind(paint)
    gl.enable(gl.BLEND)
    gl.blendEquation(gl.FUNC_ADD)
    // colour covers by its alpha, height only scrapes a third of what lay there and adds its own
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    for (const j of this.planned.slice(from, to)) {
      lay.use({ ...j.u, uBrush: brush, uEdge: this.edge!.tex[0]!, uUnit: 1000 / paint.w, uLinen: linen, uSeg: j.joints, uPlan0: p0, uPlan1: p1, uPlan2: p2, uPlan3: p3 })
      gl.bindVertexArray(g.blank)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (j.joints + 1) * 2, j.count)
    }
    gl.disable(gl.BLEND)
  }
}

const hogs = new WeakMap<Gfx, Hog>()
export const hogOf = (g: Gfx): Hog => { let h = hogs.get(g); if (!h) hogs.set(g, (h = new Hog(g))); return h }
