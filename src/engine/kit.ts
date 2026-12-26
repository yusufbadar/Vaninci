/**
 * The studio cupboard every style shares: brushes, stroke layers, painted lines, relief lighting.
 * A style is mostly numbers plus a little GLSL that decides what each stroke does.
 */
import type { Fields, SceneUniforms } from './fields.ts'
import { SCENE_GLSL } from './fields.ts'
import { type Gfx, type Program, type Target, type Tex, type Uniforms } from './gl.ts'
import { rng } from './color.ts'
import { COLOR, DIR, HEAD, NOISE } from './glsl/common.ts'
import type { Line, RGB } from './types.ts'

/** Brush footprints in the atlas. Ranges are [first, count]. */
export const Brush = {
  /** fully loaded bristle stroke, ridges and a paint lip at the end */
  loaded: [0, 4],
  /** starved brush: broken, ground shows through */
  dry: [4, 3],
  /** short rounded touch */
  dab: [7, 2],
  /** pen or fine sable line */
  pen: [9, 1],
  /** chalk on rough paper */
  chalk: [10, 1],
  /** soft, blended, no bristle */
  soft: [11, 1],
} as const satisfies Record<string, readonly [number, number]>
const LAYERS = 12
const AW = 512, AH = 128

const atlasFS = (brush: string) => `${HEAD}${NOISE}
in vec2 uv; uniform int uLayer; out vec4 o;
float n1(float x, uint s){ return vnoise(vec2(x, float(s) * 1.7), s); }
${brush}
void main(){ o = brush(uv, uLayer); }`

const BRUSHES = /* glsl */ `
vec4 brush(vec2 uv, int uLayer){
  uint s = uint(uLayer) * 31u + 11u; float u = uv.x, v = uv.y * 2.0 - 1.0, a, h, streak = 0.5;
  int k = uLayer < 4 ? 0 : uLayer < 7 ? 1 : uLayer < 9 ? 2 : uLayer < 10 ? 3 : uLayer < 11 ? 4 : 5;
  if (k <= 2) {
    float bristles = k == 2 ? 9.0 : 13.0 + 4.0 * n1(3.0, s);
    float lane = (uv.y + (n1(u * 1.6, s) - 0.5) * 0.10) * bristles, b = floor(lane), fr = fract(lane), br = hash2(ivec2(int(b), 3), s), br2 = hash2(ivec2(int(b), 9), s);
    float wide = (k == 2 ? 0.80 : 0.88) - 0.05 * n1(u * 4.0 + 9.0, s), vv = abs(v + (n1(u * 2.2, s + 5u) - 0.5) * 0.12);
    float ragged = k == 1 ? 0.34 : k == 2 ? 0.05 : 0.13;
    float start = 0.015 + (k == 2 ? 0.20 : 0.055) * v * v + 0.03 * br2, end = 0.985 - (k == 2 ? 0.24 : 0.05) * v * v - ragged * br * br;
    a = smoothstep(start - 0.008, start + 0.014, u) * (1.0 - smoothstep(end - 0.05, end, u)) * (1.0 - smoothstep(wide - 0.09, wide, vv));
    float load = 1.0 - u * (k == 1 ? 0.85 : 0.35), gaps = vnoise(vec2(u * 16.0, lane * 1.1), s + 2u) * 0.6 + br * 0.4;
    a *= k == 1 ? smoothstep(0.62, 0.40, gaps - load * 0.42) : smoothstep(1.02, 0.80, gaps - load * 0.30);
    float ridge = pow(sin(fr * PI), 0.8) * (0.55 + 0.45 * br2), lip = smoothstep(0.50, 0.86, vv) * 0.55, pile = smoothstep(end - 0.20, end - 0.03, u) * 0.40 + (1.0 - smoothstep(start, start + 0.05, u)) * 0.25;
    h = clamp(0.22 + 0.48 * ridge * (0.7 + 0.5 * vnoise(vec2(u * 7.0, b), s)) + lip + pile, 0.0, 1.0) * smoothstep(0.0, 0.55, a);
    streak = clamp(0.5 + (n1(v * 4.0 + 20.0, s) - 0.5) * 0.8 + (vnoise(vec2(u * 1.2, lane * 0.9), s + 7u) - 0.5) * 0.9, 0.0, 1.0);
  } else if (k == 3) {
    float w = 0.78 + 0.16 * (n1(u * 9.0, s) - 0.5); a = 1.0 - smoothstep(w - 0.16, w, abs(v));
    h = 0.4 * a; streak = 0.35 + 0.5 * abs(v) + 0.2 * (n1(u * 30.0, s) - 0.5);
  } else if (k == 4) {
    float w = 0.80 + 0.3 * (n1(u * 14.0, s) - 0.5), g = vnoise(vec2(u * 150.0, uv.y * 34.0), s) * 0.6 + vnoise(vec2(u * 60.0, uv.y * 15.0), s + 1u) * 0.4;
    a = (1.0 - smoothstep(w - 0.45, w, abs(v))) * smoothstep(0.28, 0.62, g + 0.18 * (1.0 - abs(v))) * smoothstep(0.0, 0.03, u) * (1.0 - smoothstep(0.96, 1.0, u));
    h = 0.25 * a; streak = g;
  } else {
    vec2 q = vec2((u * 2.0 - 1.0), v); float r = pow(pow(abs(q.x), 2.6) + pow(abs(q.y), 2.0), 0.5); a = exp(-r * r * 3.2) * smoothstep(1.0, 0.75, max(abs(q.x), abs(q.y))); h = 0.0;
  }
  return vec4(a, h, streak, 1.0);
}`

/** What the GLSL of a style can read and change. */
const STROKE_GLSL = /* glsl */ `
struct Field {
  vec2 p;        /* where the stroke starts, board units */
  vec3 lab;      /* colour there, OKLab */
  vec2 dir;      /* unit direction of the flow */
  float conf;    /* 0 the style's own current .. 1 dictated by the drawing */
  vec3 n;        /* surface normal of the inflated volume */
  float h;       /* height of the volume, 0 at its outline, 1 = 100 units */
  float bulge, detail, glow;
  int mat, part;
};
struct Stroke {
  vec2 p; float len, wid;   /* board units */
  float turn;               /* extra rotation against the flow */
  float follow;             /* 0 straight .. 1 bends with the flow */
  vec3 lab, lab2;           /* the two colours loaded on the brush */
  float alpha, height, gloss;
  float brush;              /* atlas layer */
  float clip;               /* 1 stops at the region's outline */
};
/* light on the volume against a flat surface: 0 flat, + toward the light, - in shade */
float lit(vec3 n){ return dot(n, uKey) - uKey.z; }
float pick(vec2 range, float r){ return range.x + floor(r * range.y * 0.999); }
`

const STROKE_FS = `${HEAD}
in vec2 vUv; flat in vec3 vA, vB; flat in vec4 vP; uniform sampler2DArray uBrush;
layout(location=0) out vec4 oC; layout(location=1) out vec4 oH;
void main(){
  vec4 b = texture(uBrush, vec3(vUv, vP.x)); float a = b.r * vP.y; if (a < 0.012) discard;
  oC = vec4(mix(vA, vB, b.b), a); oH = vec4(vP.z * b.g, vP.w, 0.0, a);
}`

/**
 * Strokes are planned once each, in a fragment pass that writes one texel per stroke, and only then
 * unrolled into ribbons. The style's GLSL therefore runs once per stroke, not once per vertex.
 */
const PLAN_COLS = 256
const PLAN_ROWS = 512
const planFS = (hook: string) => `${HEAD}${NOISE}${COLOR}${DIR}${SCENE_GLSL}
uniform sampler2D uAlbedo, uFlow, uForm, uGuide, uIds;
uniform ivec2 uGrid; uniform uint uStride, uKeySeed; uniform vec2 uSize; uniform float uJitter, uLod; uniform int uPass, uRow;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3;
${STROKE_GLSL}
vec4 idAt(vec2 q){ return texelFetch(uIds, ivec2(clamp(q, vec2(0.0), BOARD - 1.0)), 0); }
${hook}
void main(){
  ivec2 at = ivec2(gl_FragCoord.xy); uint total = uint(uGrid.x * uGrid.y), inst = uint((at.y - uRow) * ${PLAN_COLS} + at.x);
  o0 = o1 = o2 = o3 = vec4(0.0); if (inst >= total) return;
  uint n = (inst * uStride + uKeySeed) % total, key = n * 3u + uKeySeed * 7919u;
  vec4 r0 = rnd4(key), r1 = rnd4(key ^ 0x5bd1e995u);
  vec2 cell = (vec2(float(n % uint(uGrid.x)), float(n / uint(uGrid.x))) + 0.5) / vec2(uGrid) * BOARD;
  Field f; f.p = cell + (r0.xy - 0.5) * uJitter / vec2(uGrid) * BOARD;
  Stroke s; s.p = f.p; vec4 id = idAt(f.p); vec2 q0 = clamp(f.p, vec2(0.0), BOARD) / BOARD;
  f.mat = int(id.r * 255.0 + 0.5); f.part = int(id.g * 255.0 + 0.5); f.glow = id.a;
  f.lab = toLab(textureLod(uAlbedo, q0, uLod).rgb); vec4 fl = textureLod(uFlow, q0, 0.0); f.dir = half_(fl.xy); f.conf = fl.z;
  vec4 fo = textureLod(uForm, q0, 0.0); f.n = vec3(fo.xy, sqrt(max(1.0 - dot(fo.xy, fo.xy), 0.02))); f.h = fo.z; f.bulge = fo.w; f.detail = textureLod(uGuide, q0, 0.0).a;
  s.len = uSize.x; s.wid = uSize.y; s.turn = 0.0; s.follow = 1.0; s.lab = f.lab; s.lab2 = f.lab; s.alpha = 1.0; s.height = 1.0; s.gloss = 0.5; s.brush = 0.0; s.clip = 0.0;
  style(s, f, r0, r1);
  if (s.alpha < 0.01 || s.len < 0.3 || s.wid < 0.15) return;
  o0 = vec4(s.p - cell, r1.w < 0.3 ? -s.len : s.len, s.wid); o1 = vec4(fromLab(s.lab), s.alpha); o2 = vec4(fromLab(s.lab2), s.height);
  o3 = vec4(s.turn, clamp(s.follow, 0.0, 1.0) + (s.clip > 0.5 ? 2.0 : 0.0), s.brush, s.gloss);
}`

const RIBBON_VS = `${HEAD}${DIR}
uniform sampler2D uFlow, uIds, uPlan0, uPlan1, uPlan2, uPlan3; uniform ivec2 uGrid; uniform uint uStride, uKeySeed; uniform int uSeg, uRow;
out vec2 vUv; flat out vec3 vA, vB; flat out vec4 vP;
float part(vec2 q){ return texelFetch(uIds, ivec2(clamp(q, vec2(0.0), BOARD - 1.0)), 0).g; }
void main(){
  ivec2 at = ivec2(gl_InstanceID % ${PLAN_COLS}, uRow + gl_InstanceID / ${PLAN_COLS});
  vec4 a = texelFetch(uPlan0, at, 0); if (a.w == 0.0) { gl_Position = vec4(3.0); return; }
  vec4 b = texelFetch(uPlan1, at, 0), c = texelFetch(uPlan2, at, 0), e = texelFetch(uPlan3, at, 0);
  uint total = uint(uGrid.x * uGrid.y), n = (uint(gl_InstanceID) * uStride + uKeySeed) % total;
  vec2 q = (vec2(float(n % uint(uGrid.x)), float(n / uint(uGrid.x))) + 0.5) / vec2(uGrid) * BOARD + a.xy;
  bool clip = e.y > 1.5; float follow = clip ? e.y - 2.0 : e.y, me = clip ? part(q) : 0.0, ds = abs(a.z) / float(uSeg);
  int row = gl_VertexID >> 1, mid = uSeg / 2, steps = abs(row - mid); float side = float(gl_VertexID & 1) * 2.0 - 1.0, way = row < mid ? -1.0 : 1.0;
  float cs = cos(e.x), sn = sin(e.x); mat2 turn = mat2(cs, sn, -sn, cs);
  vec2 d = turn * half_(textureLod(uFlow, q / BOARD, 0.0).xy) * (a.z < 0.0 ? -way : way);
  for (int i = 0; i < steps; i++) {
    if (follow > 0.01) { vec2 nd = turn * half_(textureLod(uFlow, (q + d * ds * 0.5) / BOARD, 0.0).xy); nd *= dot(nd, d) < 0.0 ? -1.0 : 1.0; d = normalize(mix(d, nd, follow) + 1e-5); }
    vec2 nq = q + d * ds; if (clip && abs(part(nq) - me) > 0.002) break; q = nq;
  }
  vec2 t = d * way; q += vec2(-t.y, t.x) * side * a.w * 0.5;
  vUv = vec2(float(row) / float(uSeg), side * 0.5 + 0.5); vA = b.rgb; vB = c.rgb; vP = vec4(e.z, b.a, c.a, e.w);
  gl_Position = vec4(q / BOARD * 2.0 - 1.0, 0.0, 1.0);
}`

/** One pass of strokes over the whole picture. */
export interface StrokeLayer {
  /** how many strokes across and down (jittered); count = cols * rows */
  cols: number
  rows: number
  /** length and width in board units, before the style's GLSL changes them */
  size: [number, number]
  /** passed to the GLSL as uPass so one program can serve several layers */
  pass: number
  /** 0 on a grid .. 1 anywhere in its cell .. 2 wild */
  jitter?: number
  /** how blurred a colour the brush picks up (mip level) */
  lod?: number
  /** segments along a stroke; 1 for dabs, 8 for long curls */
  segments?: number
  seed?: number
  /** a style's own footprints, made with kit.brushes(); s.brush then counts in that set */
  brushes?: Tex
}

export interface PathStyle {
  /** full width in board units at pressure 1 */
  width: number
  color: RGB
  /** second colour streaked through the stroke */
  color2?: RGB
  brush: readonly [number, number]
  alpha?: number
  height?: number
  gloss?: number
  /** a line is painted as overlapping strokes about this long; 0 = one unbroken stroke */
  piece?: number
  /** fraction of a piece that the next one overlaps */
  overlap?: number
  /** sideways wander in board units */
  wobble?: number
  /** 0 blunt ends .. 1 fine points */
  taper?: number
  /** random width change per piece, 0..1 */
  vary?: number
  seed?: number
}

const PATH_VS = `${HEAD}
layout(location=0) in vec4 aPU; layout(location=1) in vec3 aA; layout(location=2) in vec3 aB; layout(location=3) in vec4 aP;
out vec2 vUv; flat out vec3 vA, vB; flat out vec4 vP;
void main(){ vUv = aPU.zw; vA = aA; vB = aB; vP = aP; gl_Position = vec4(aPU.xy / BOARD * 2.0 - 1.0, 0.0, 1.0); }`
const FLOATS = 14

const GROUND_FS = `${HEAD}${COLOR}
in vec2 uv; uniform sampler2D uAlbedo; uniform vec3 uTone; uniform float uKeep, uDark;
layout(location=0) out vec4 oC; layout(location=1) out vec4 oH;
void main(){ vec3 a = toLab(textureLod(uAlbedo, uv, 1.5).rgb), t = toLab(uTone); vec3 c = mix(t, a, uKeep); c.x -= uDark; oC = vec4(fromLab(c), 1.0); oH = vec4(0.0); }`

const FINISH_HEAD = `${HEAD}${NOISE}${COLOR}${DIR}${SCENE_GLSL}
in vec2 uv; in vec2 p; out vec4 o;
uniform sampler2D uPaint, uRelief; uniform vec2 uPx; uniform float uUnit; /* board units per pixel */
uniform sampler2D uAlbedo, uFlow, uForm, uIds;
/* plain weave: +-1, thread pitch in board units */
float weave(vec2 q, float pitch){ q /= pitch; q += 0.12 * vec2(vnoise(q * 0.31, 5u), vnoise(q * 0.31, 6u)); vec2 c = floor(q), f = abs(fract(q) - 0.5) * 2.0; float over = mod(c.x + c.y, 2.0); return (over > 0.5 ? (1.0 - f.y * f.y) * (0.55 + 0.45 * f.x) : (1.0 - f.x * f.x) * (0.55 + 0.45 * f.y)) * 2.0 - 1.0; }
/* fades detail that would alias at this zoom */
float fine(float size){ return smoothstep(0.35, 0.9, size / max(uUnit, 1e-3) / 2.5); }
vec2 relief(vec2 q, float px){ vec2 e = uPx * px; return vec2(texture(uRelief, q + vec2(e.x, 0)).r - texture(uRelief, q - vec2(e.x, 0)).r, texture(uRelief, q + vec2(0, e.y)).r - texture(uRelief, q - vec2(0, e.y)).r) / (2.0 * px); }
/* raking light over thick paint: returns (diffuse multiplier, specular) */
vec2 rake(vec2 g, float strength, float shine){ vec3 n = normalize(vec3(-g * strength, 1.0)), l = normalize(vec3(-0.55, -0.70, 0.62)); float d = max(dot(n, l), 0.0) / l.z; float s = pow(max(dot(n, normalize(l + vec3(0.0, 0.0, 1.0))), 0.0), shine); return vec2(d, s); }
`

export class Kit {
  readonly g: Gfx
  readonly fields: Fields
  private readonly sets = new Map<string, Tex>()
  private readonly paths: { vao: WebGLVertexArrayObject; vbo: WebGLBuffer; ibo: WebGLBuffer }[] = []
  private pathSlot = 0
  /** one texel per stroke, filled before any paint is laid */
  private readonly plan: Target
  private planRow = 0
  /** paint waiting to be laid; everything lands in one render pass */
  private queue: (() => void)[] = []
  private data = new Float32Array(FLOATS * 8192)
  private index = new Uint32Array(6 * 8192)
  private nv = 0
  private ni = 0
  /** multiplies stroke counts. The painter leaves it at 1; slow machines get a smaller picture instead (session.ts) */
  density = 1

  constructor(g: Gfx, fields: Fields) {
    this.g = g
    this.fields = fields
    this.plan = g.target(PLAN_COLS, PLAN_ROWS, ['rgba16f', 'rgba16f', 'rgba16f', 'rgba16f'].map((format) => ({ format: format as 'rgba16f', nearest: true })))
  }

  /** The brushes for whoever brings none of their own. */
  get atlas(): Tex { return this.brushes('kit', BRUSHES, LAYERS) }

  /**
   * Brush footprints of a style's own, painted once and kept. `glsl` defines `vec4 brush(vec2 uv, int layer)`:
   * uv.x runs along the stroke, uv.y across it. Returns coverage, paint height, which of the two loaded
   * colours shows (0..1), and 1. `vnoise`, `hash2` and `n1(x, seed)` are in scope.
   * Hand the result to strokes() as layer.brushes and to beginPaths().
   */
  brushes(label: string, glsl: string, layers: number): Tex {
    const known = this.sets.get(label)
    if (known) return known
    const { g } = this, { gl } = g
    const set = g.texture(AW, AH, 'rgba8', { mips: true, layers })
    const prog = g.pass(`brushes:${label}`, atlasFS(glsl))
    const fbo = gl.createFramebuffer()!
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
    gl.viewport(0, 0, AW, AH)
    gl.disable(gl.BLEND)
    gl.bindVertexArray(g.blank)
    for (let i = 0; i < layers; i++) {
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, set.id, 0, i)
      prog.use({ uLayer: i, uFlip: 0 })
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    gl.deleteFramebuffer(fbo)
    g.mips(set)
    if (g.aniso) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, set.id); gl.texParameterf(gl.TEXTURE_2D_ARRAY, g.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4) }
    this.sets.set(label, set)
    return set
  }

  private pathBuffers() {
    const { gl } = this.g
    let b = this.paths[this.pathSlot]
    if (!b) {
      b = { vao: gl.createVertexArray()!, vbo: gl.createBuffer()!, ibo: gl.createBuffer()! }
      gl.bindVertexArray(b.vao)
      gl.bindBuffer(gl.ARRAY_BUFFER, b.vbo)
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.ibo)
      for (const [i, size, off] of [[0, 4, 0], [1, 3, 4], [2, 3, 7], [3, 4, 10]] as const) {
        gl.enableVertexAttribArray(i)
        gl.vertexAttribPointer(i, size, gl.FLOAT, false, FLOATS * 4, off * 4)
      }
      this.paths[this.pathSlot] = b
    }
    this.pathSlot++
    return b
  }

  /** Lay all queued paint now. Call this before reading the paint target in a custom pass. */
  flush() {
    const jobs = this.queue
    this.queue = []
    this.planRow = 0
    this.pathSlot = 0
    for (const job of jobs) job()
  }

  /**
   * Tone the whole surface before the first stroke, so no gap ever shows black.
   * `keep` 0..1: how much of the picture's own colour is already in the ground.
   */
  ground(target: Target, tone: RGB, keep = 0.6, dark = 0.06) {
    const { g, fields } = this
    this.queue.push(() => g.quad(g.pass('ground', GROUND_FS), target, { uAlbedo: fields.albedo, uTone: tone, uKeep: keep, uDark: dark }))
  }

  /** A stroke program: `glsl` must define `void style(inout Stroke s, Field f, vec4 r0, vec4 r1)`. */
  strokeProgram(label: string, glsl: string): Program { return this.g.pass(`plan:${label}`, planFS(glsl)) }

  /** Lay one pass of strokes. The target must have (rgba8 colour, rg16f relief+gloss). */
  strokes(prog: Program, target: Target, layer: StrokeLayer, scene: SceneUniforms, extra: Uniforms = {}) {
    const { g, fields } = this
    const { gl } = g
    const k = Math.sqrt(this.density)
    const cols = Math.max(1, Math.round(layer.cols * k)), rows = Math.max(1, Math.round(layer.rows * k)), count = cols * rows
    // a stride coprime with the count visits every cell once, in an order with no visible rows
    let stride = Math.floor(count * 0.6180339887) | 1
    const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)
    while (gcd(stride, count) !== 1) stride += 2
    const rowsUsed = Math.ceil(count / PLAN_COLS), seg = layer.segments ?? 6
    if (this.planRow + rowsUsed > PLAN_ROWS) this.flush()
    const row = this.planRow
    this.planRow += rowsUsed
    const shared = { uGrid: [cols, rows], uStride: stride, uKeySeed: layer.seed ?? layer.pass * 101 + 7, uRow: row, uFlow: fields.flow, uIds: fields.ids }
    g.bind(this.plan)
    gl.disable(gl.BLEND)
    gl.viewport(0, row, PLAN_COLS, rowsUsed)
    // the fullscreen triangle is squeezed into this layer's rows by the viewport
    prog.use({ ...scene, ...shared, uFlip: 0, uAlbedo: fields.albedo, uForm: fields.form, uGuide: fields.guide, uSize: layer.size, uJitter: layer.jitter ?? 1, uLod: layer.lod ?? 0, uPass: layer.pass, ...extra })
    gl.bindVertexArray(g.blank)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    this.queue.push(() => {
      g.bind(target)
      g.blendOver()
      const [p0, p1, p2, p3] = this.plan.tex as [Tex, Tex, Tex, Tex]
      g.program('ribbons', RIBBON_VS, STROKE_FS).use({ ...shared, uBrush: layer.brushes ?? this.atlas, uSeg: seg, uPlan0: p0, uPlan1: p1, uPlan2: p2, uPlan3: p3 })
      gl.bindVertexArray(g.blank)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (seg + 1) * 2, count)
      gl.disable(gl.BLEND)
    })
  }

  /* ---------------------------------------------------------------- painted lines */

  /** Start gathering lines. `brushes`: a style's own footprints for all of them. */
  beginPaths(brushes: Tex = this.atlas) { this.nv = 0; this.ni = 0; this.pathBrushes = brushes }
  private pathBrushes: Tex | null = null

  /** Queue a line as real brush strokes. `morph` 0..1 eases from line.from to line.pts. */
  path(line: Line, st: PathStyle, morph = 1) {
    const src = line.pts, from = line.from, n = src.length >> 1
    if (n < 2) return
    const X = (i: number) => (from && morph < 1 ? from[i * 2]! + (src[i * 2]! - from[i * 2]!) * morph : src[i * 2]!)
    const Y = (i: number) => (from && morph < 1 ? from[i * 2 + 1]! + (src[i * 2 + 1]! - from[i * 2 + 1]!) * morph : src[i * 2 + 1]!)
    const rnd = rng((st.seed ?? 1) * 2654435761)
    const piece = st.piece ?? 0
    let i0 = 0
    let guard = 0
    while (i0 < n - 1 && guard++ < 4000) {
      const want = piece > 0 ? piece * (0.65 + 0.7 * rnd()) : Infinity
      let i1 = i0, len = 0
      while (i1 < n - 1 && len < want) {
        const dx = X(i1 + 1) - X(i1), dy = Y(i1 + 1) - Y(i1)
        // a painter lifts the brush at a sharp corner
        if (piece > 0 && i1 > i0) {
          const ex = X(i1) - X(i1 - 1), ey = Y(i1) - Y(i1 - 1)
          const dot = (dx * ex + dy * ey) / (Math.hypot(dx, dy) * Math.hypot(ex, ey) + 1e-6)
          if (dot < 0.55) break
        }
        len += Math.hypot(dx, dy)
        i1++
      }
      if (i1 === i0) i1 = i0 + 1
      const layer = st.brush[0] + Math.floor(rnd() * st.brush[1] * 0.999)
      const w = st.width * (1 + (rnd() - 0.5) * 2 * (st.vary ?? 0))
      const off = (rnd() - 0.5) * 2 * (st.wobble ?? 0), off2 = (rnd() - 0.5) * 2 * (st.wobble ?? 0)
      this.strip(X, Y, line.press, i0, i1, len, w, off, off2, st, layer)
      if (i1 >= n - 1) break
      const back = piece > 0 ? Math.floor((i1 - i0) * (st.overlap ?? 0.18)) : 0
      i0 = Math.max(i0 + 1, i1 - back)
    }
  }

  private strip(X: (i: number) => number, Y: (i: number) => number, press: Float32Array | undefined, i0: number, i1: number, len: number, w: number, off: number, off2: number, st: PathStyle, layer: number) {
    const count = i1 - i0 + 1
    if ((this.nv + count * 2) * FLOATS > this.data.length) { const d = new Float32Array(Math.max(this.data.length * 2, (this.nv + count * 2) * FLOATS)); d.set(this.data); this.data = d }
    if (this.ni + count * 6 > this.index.length) { const d = new Uint32Array(Math.max(this.index.length * 2, this.ni + count * 6)); d.set(this.index); this.index = d }
    const d = this.data, a = st.color, b = st.color2 ?? st.color
    const taper = st.taper ?? 0
    let run = 0
    for (let i = i0; i <= i1; i++) {
      const p = Math.max(i - 1, i0), q = Math.min(i + 1, i1)
      let tx = X(q) - X(p), ty = Y(q) - Y(p)
      const tl = Math.hypot(tx, ty) || 1
      tx /= tl; ty /= tl
      if (i > i0) run += Math.hypot(X(i) - X(i - 1), Y(i) - Y(i - 1))
      const u = len > 0 ? run / len : 0
      const ends = taper > 0 ? Math.min(1, Math.pow(Math.sin(Math.PI * Math.min(Math.max(u, 0.0), 1)), 0.6 * taper) + (1 - taper) * 0.4) : 1
      const half = (w * (press ? press[i]! : 1) * ends) / 2
      const o = off + (off2 - off) * u
      const cx = X(i) - ty * o, cy = Y(i) + tx * o
      const base = this.nv
      for (const side of [-1, 1]) {
        const k = this.nv * FLOATS
        d[k] = cx - ty * side * half; d[k + 1] = cy + tx * side * half; d[k + 2] = u; d[k + 3] = side * 0.5 + 0.5
        d[k + 4] = a[0]; d[k + 5] = a[1]; d[k + 6] = a[2]; d[k + 7] = b[0]; d[k + 8] = b[1]; d[k + 9] = b[2]
        d[k + 10] = layer; d[k + 11] = st.alpha ?? 1; d[k + 12] = st.height ?? 1; d[k + 13] = st.gloss ?? 0.5
        this.nv++
      }
      if (i < i1) {
        const x = this.index
        x[this.ni++] = base; x[this.ni++] = base + 1; x[this.ni++] = base + 2
        x[this.ni++] = base + 2; x[this.ni++] = base + 1; x[this.ni++] = base + 3
      }
    }
  }

  /** Lay every line gathered since beginPaths, over whatever was queued before. */
  drawPaths(target: Target) {
    if (!this.ni) return
    const { g } = this
    const { gl } = g
    const count = this.ni, b = this.pathBuffers(), brushes = this.pathBrushes ?? this.atlas
    gl.bindVertexArray(b.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, b.vbo)
    gl.bufferData(gl.ARRAY_BUFFER, this.data.subarray(0, this.nv * FLOATS), gl.STREAM_DRAW)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.index.subarray(0, count), gl.STREAM_DRAW)
    gl.bindVertexArray(null)
    this.queue.push(() => {
      g.bind(target)
      g.blendOver()
      g.program('paths', PATH_VS, STROKE_FS).use({ uBrush: brushes })
      gl.bindVertexArray(b.vao)
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0)
      gl.bindVertexArray(null)
      gl.disable(gl.BLEND)
    })
  }

  /** The last pass: `glsl` defines `void main()` and writes `o`. Helpers: weave, relief, rake, fine. */
  finish(label: string, glsl: string, paint: Target, out: Target | null, scene: SceneUniforms, extra: Uniforms = {}) {
    const { g, fields } = this
    this.flush()
    g.quad(g.pass(`finish:${label}`, FINISH_HEAD + glsl), out, {
      ...scene, uPaint: paint.tex[0]!, uRelief: paint.tex[1]!, uPx: [1 / paint.w, 1 / paint.h], uUnit: 1000 / paint.w,
      uAlbedo: fields.albedo, uFlow: fields.flow, uForm: fields.form, uIds: fields.ids, ...extra,
    })
  }

  dispose() {
    const { gl } = this.g
    for (const b of this.paths) { gl.deleteBuffer(b.vbo); gl.deleteBuffer(b.ibo); gl.deleteVertexArray(b.vao) }
  }
}
