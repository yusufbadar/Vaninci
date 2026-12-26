/**
 * Fields: everything the brushes read.
 *
 * A composition (flat regions, lines, the visitor's own paint) goes in. Four maps come out, eased
 * over time so that thousands of strokes turn and change colour smoothly while someone draws:
 *
 *   albedo  colour to aim for (sRGB), mipmapped so a wide brush reads an average
 *   flow    which way strokes run: double-angle unit vector, confidence, unused
 *   form    volume: normal.xy, height in board units / 100, bulge
 *   ids     material, region, contour weight, glow (never blended, sample with texelFetch)
 *
 * The volume is not guessed from blur: each region is inflated by solving Poisson's equation inside
 * its outline, so a circle becomes a true sphere and a blob a true pillow, on the GPU, in under a
 * millisecond.
 */
import { alike } from './alike.ts'
import { BOARD_H, BOARD_W, Material, type Composition, type Fill, type Light, type RGB, type Scene } from './types.ts'
import { type Gfx, PingPong, type Program, type Target, type Tex, type Uniforms } from './gl.ts'
import { DIR, HEAD, NOISE } from './glsl/common.ts'

/** A visitor's mark as the painter sees it: thick strokes and fills, colour already in the palette. */
export interface InkMark {
  pts: Float32Array
  /** full width in board units, per point */
  widths: Float32Array
  color: RGB
  alpha: number
  mat: number
  erase?: boolean
  /** a bucket fill: closed contours instead of a ribbon */
  region?: Float32Array[]
}

/** Uniforms every style shader may read. */
export interface SceneUniforms {
  uTime: number
  uNight: number
  uHorizon: number
  uKey: Float32Array
  uLights: Float32Array
  uLightCount: number
  uSeed: number
  uImagination: number
  [k: string]: number | Float32Array
}

export const MAX_LIGHTS = 12

export const SCENE_GLSL = /* glsl */ `
uniform float uTime, uNight, uHorizon, uSeed, uImagination;
uniform vec3 uKey;                 /* direction light comes from; y down, z to the viewer */
uniform vec4 uLights[${MAX_LIGHTS}];  /* x, y, r, kind: 0 sun, 1 moon, 2 star, 3 lamp */
uniform int uLightCount;
`

export function sceneUniforms(scene: Scene, time: number): SceneUniforms {
  const kinds: Record<Light['kind'], number> = { sun: 0, moon: 1, star: 2, lamp: 3 }
  const lights = new Float32Array(MAX_LIGHTS * 4)
  const n = Math.min(scene.lights.length, MAX_LIGHTS)
  for (let i = 0; i < n; i++) {
    const l = scene.lights[i]!
    lights.set([l.x, l.y, l.r, kinds[l.kind]], i * 4)
  }
  return {
    uTime: time, uNight: scene.night, uHorizon: scene.horizon, uKey: new Float32Array(scene.key),
    uLights: lights, uLightCount: n, uSeed: scene.seed % 1000, uImagination: scene.imagination,
  }
}

const FAN_VS = `${HEAD}
layout(location=0) in vec2 aP;
void main(){ gl_Position = vec4(aP / BOARD * 2.0 - 1.0, 0.0, 1.0); }`
const FAN_FS = `${HEAD} void main(){}`

const COVER_VS = `${HEAD}
uniform vec4 uBox; out vec2 p;
void main(){ vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1); p = mix(uBox.xy, uBox.zw, c); gl_Position = vec4(p / BOARD * 2.0 - 1.0, 0.0, 1.0); }`

const COVER_FS = `${HEAD}${DIR}
in vec2 p;
uniform vec3 uA, uB; uniform vec4 uGrad; uniform int uGradMode;
uniform int uFlow; uniform vec3 uFp; uniform float uForce;
uniform vec4 uIds;      /* material, part, contour weight, glow */
uniform vec2 uVol;      /* bulge, detail */
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
void main(){
  float t = 0.0;
  if (uGradMode == 1) { vec2 d = uGrad.zw - uGrad.xy; t = clamp(dot(p - uGrad.xy, d) / max(dot(d, d), 1e-3), 0.0, 1.0); }
  else if (uGradMode == 2) t = clamp((distance(p, uGrad.xy) - uGrad.z) / max(uGrad.w - uGrad.z, 1e-3), 0.0, 1.0);
  vec2 d = vec2(0.0); float force = uForce;
  if (uFlow == 1) d = vec2(cos(uFp.x), sin(uFp.x));
  else if (uFlow == 2) { vec2 q = p - uFp.xy; d = vec2(-q.y, q.x) / max(length(q), 1e-3); }
  else if (uFlow == 3) { vec2 q = p - uFp.xy; d = q / max(length(q), 1e-3); }
  else if (uFlow == 4) { float up = clamp((uFp.y - p.y) / max(uFp.y - uFp.z, 1.0), 0.0, 1.0); d = normalize(vec2((uFp.x - p.x) * (0.004 + 0.016 * up), -1.0)); }
  else force = 0.0;
  o0 = vec4(mix(uA, uB, t), 1.0);
  o1 = vec4(dbl(d) * force, uVol);
  o2 = uIds;
}`

/* round-ended, tapering ribbon segments; used for the visitor's paint and for direction guides */
const SEG_VS = `${HEAD}
layout(location=0) in vec4 aAB; layout(location=1) in vec2 aR;
uniform float uGrow; uniform vec2 uSize;
out vec2 p; flat out vec4 ab; flat out vec2 r;
void main(){
  vec2 a = aAB.xy, b = aAB.zw, d = b - a; float l = length(d); d = l > 1e-3 ? d / l : vec2(1.0, 0.0);
  float R = max(aR.x, aR.y) * uGrow + 1.5;
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  p = (c.x < 0.0 ? a : b) + d * c.x * R + vec2(-d.y, d.x) * c.y * R;
  ab = aAB; r = aR * uGrow; gl_Position = vec4(p / BOARD * 2.0 - 1.0, 0.0, 1.0);
}`
const SEG_CORE = /* glsl */ `
in vec2 p; flat in vec4 ab; flat in vec2 r;
float seg(out vec2 d){ vec2 e = ab.zw - ab.xy; float l2 = dot(e, e); float t = l2 > 1e-4 ? clamp(dot(p - ab.xy, e) / l2, 0.0, 1.0) : 0.0; d = l2 > 1e-4 ? e / sqrt(l2) : vec2(0.0); return length(p - ab.xy - e * t) / max(mix(r.x, r.y, t), 0.5); }
`
const INK_FS = `${HEAD}${DIR}${SEG_CORE}
uniform vec4 uColor; uniform float uMat, uBulge;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){ vec2 d; if (seg(d) > 1.0) discard; float a = uColor.a; o0 = vec4(uColor.rgb * a, a); o1 = vec4(dbl(d), uBulge, uMat) * a; }`
const INK_FILL_FS = `${HEAD}
in vec2 p; uniform vec4 uColor; uniform float uMat;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){ float a = uColor.a; o0 = vec4(uColor.rgb * a, a); o1 = vec4(0.0, 0.0, 0.0, uMat) * a; }`
const GUIDE_FS = `${HEAD}${DIR}${SEG_CORE}
uniform float uWeight; out vec4 o;
void main(){ vec2 d; float s = seg(d); float w = uWeight * exp(-s * s * 3.0) * step(s, 1.0); o = vec4(dbl(d) * w, w, 0.0); }`

const INK_OVER_FS = `${HEAD}
in vec2 uv; uniform sampler2D uInk, uInkB; uniform int uStage;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
void main(){
  vec4 a = texture(uInk, uv); if (a.a < 0.03) discard;
  vec4 b = texture(uInkB, uv) / a.a;
  if (uStage == 0) { o0 = vec4(a.rgb / a.a, a.a); o1 = vec4(b.xy, b.z, 0.55) ; o1.a = 0.55; }
  else { if (a.a < 0.4) discard; o2 = vec4(b.w / 255.0, 250.0 / 255.0, 0.0, 0.0); }
}`

/**
 * Every small step from one map to the next, in one program: making one costs a driver far more than these lines do, and on
 * a first visit somebody is waiting for it. Which maps a step reads is said beside its name.
 */
const STEPS = { copy: 0, spread: 1, inflate: 2, normal: 3, gather: 4, ease: 5, easeUnit: 6, easeColor: 7 } as const
const STEP_FS = `${HEAD}${DIR}
in vec2 uv; uniform sampler2D uA, uB, uIdMap, uGuide; uniform vec2 uTexel; uniform float uCell, uK; uniform int uStep; out vec4 o;
/* what is known in A, and where little is, K of the coarser B */
void spread(){ vec4 a = texture(uA, uv), b = texture(uB, uv); o = vec4(a.xyz + (1.0 - clamp(a.z, 0.0, 1.0)) * uK * b.xyz, 1.0); }
/* one relaxation step of  laplacian(H) = -4 * bulge,  H = 0 on every region border, where H (A) is height squared.
   It is kept divided by 64: a half float ends at 65504, which a ball half as wide as the board would pass. */
float part(vec2 q){ return texture(uIdMap, q).g; }
void inflate(){
  float b = texture(uGuide, uv).b; if (b < 0.004) { o = vec4(0.0); return; }
  float me = part(uv), s = 0.0; vec2 e[4] = vec2[4](vec2(1,0), vec2(-1,0), vec2(0,1), vec2(0,-1));
  for (int i = 0; i < 4; i++) { vec2 q = uv + e[i] * uTexel; float inside = step(0.0, min(min(q.x, q.y), min(1.0 - q.x, 1.0 - q.y))); s += inside * step(abs(part(q) - me), 0.0015) * texture(uA, q).r; }
  o = vec4(0.25 * s + uCell * uCell * b / 64.0, 0.0, 0.0, 1.0);
}
/* height squared (A) -> normal, kept finite at the rim */
float high(vec2 q){ return 8.0 * sqrt(max(texture(uA, q).r, 0.0)); }
void normal(){
  float c = high(uv); vec2 g = vec2(high(uv + vec2(uTexel.x, 0)) - high(uv - vec2(uTexel.x, 0)), high(uv + vec2(0, uTexel.y)) - high(uv - vec2(0, uTexel.y))) / (2.0 * uCell);
  vec3 n = normalize(vec3(-g, 1.0)); o = vec4(n.xy, c / 100.0, texture(uGuide, uv).b);
}
/* directions: the guide, the rims of the volume (A), the lines (B) */
void gather(){
  vec4 g = texture(uGuide, uv); vec4 f = texture(uA, uv); float contour = texture(uIdMap, uv).b;
  vec2 d = g.xy; float w = length(d); if (w > 1.0) { d /= w; w = 1.0; }
  float m = length(f.xy);
  if (contour > 0.01 && m > 0.02) { vec2 t = dbl(vec2(-f.y, f.x) / m); float k = contour * smoothstep(0.02, 0.2, m); d = mix(d, t * k, k); w = max(w * (1.0 - k), k); }
  vec4 l = texture(uB, uv); float lw = clamp(l.z, 0.0, 1.0);
  if (lw > 0.001) { vec2 ld = l.xy / l.z; d = mix(d, ld * lw, lw); w = max(w * (1.0 - lw), lw); }
  o = vec4(d, w, 1.0);
}
/* from the old map (A) K of the way to the new one (B); colours come from one part only, never from across a border */
void easeColor(){
  ivec2 s = textureSize(uB, 0), c = ivec2(uv * vec2(s) - 0.5), top = s - 1; vec3 col = vec3(0.0); float n = 0.0; float me = texelFetch(uIdMap, clamp(c, ivec2(0), top), 0).g;
  for (int i = 0; i < 4; i++) { ivec2 q = clamp(c + ivec2(i & 1, i >> 1), ivec2(0), top); float w = abs(texelFetch(uIdMap, q, 0).g - me) < 0.002 ? 1.0 : 0.0; col += w * texelFetch(uB, q, 0).rgb; n += w; }
  o = vec4(mix(texture(uA, uv).rgb, col / max(n, 1.0), uK), 1.0);
}
void main(){
  if (uStep == 0) o = texture(uA, uv);
  else if (uStep == 1) spread();
  else if (uStep == 2) inflate();
  else if (uStep == 3) normal();
  else if (uStep == 4) gather();
  else if (uStep == 7) easeColor();
  else { o = mix(texture(uA, uv), texture(uB, uv), uK); if (uStep == 6) { float m = length(o.xy); if (m > 1e-4) o.xy /= m; } }
}`

const combineFS = (ambient: string) => `${HEAD}${NOISE}${DIR}${SCENE_GLSL}
in vec2 uv; in vec2 p; uniform sampler2D uT, uIdMap, uForm; out vec4 o;
${ambient}
void main(){
  vec4 a = texture(uT, uv); float w = clamp(a.z, 0.0, 1.0);
  int mat = int(texture(uIdMap, uv).r * 255.0 + 0.5);
  vec2 amb = ambient(p, mat); float am = length(amb); amb = am > 1e-4 ? dbl(amb / am) : vec2(1.0, 0.0);
  float keep = smoothstep(0.0, 0.85, w);
  vec2 d = (w > 1e-3 ? a.xy / max(a.z, 1e-3) : vec2(0.0)) * keep + amb * (1.0 - keep);
  float m = length(d); o = vec4(m > 1e-4 ? d / m : amb, w, clamp(am, 0.0, 4.0));
}`

/** Seconds after a change until the maps have arrived, and how quickly they get there. */
export const SETTLE = 0.9
const EASE = 0.085

/** Relaxation steps per level, coarse to fine. The coarse ones cost next to nothing and are what makes big shapes round. */
const RELAX = [10, 12, 10, 6, 4, 3]

/** Everything a current may depend on but the time. */
function sameAir(a: SceneUniforms, b: SceneUniforms): boolean {
  for (const k in b) if (k !== 'uTime' && !alike(a[k], b[k])) return false
  return true
}

const NO_AMBIENT = `vec2 ambient(vec2 p, int mat){ return vec2(1.0, 0.0); }`

export class Fields {
  static readonly W = 1000
  static readonly H = 800
  static readonly SW = 250
  static readonly SH = 200

  /** 0 colour, 1 (dir.xy, bulge, detail), 2 ids */
  readonly gbuf: Target
  private readonly ink: Target
  private readonly lines: Target
  private readonly gathered: Target
  private readonly pyramid: { down: Target; up: Target }[] = []
  private readonly inflate: { level: PingPong; w: number; h: number }[] = []
  private readonly formNew: Target
  private readonly flowNew: Target
  private readonly albedoState: PingPong
  private readonly flowState: PingPong
  private readonly formState: PingPong

  private readonly vbo: WebGLBuffer
  private readonly fanVao: WebGLVertexArrayObject
  private readonly segVbo: WebGLBuffer
  private readonly segVao: WebGLVertexArrayObject
  private segData = new Float32Array(6 * 4096)
  private combine: Program | null = null
  private readonly g: Gfx
  private fresh = true
  /** what the maps were last made from */
  private made: { comp: Composition; ink: InkMark[] } | null = null
  private air: SceneUniforms | null = null
  /** the style's current drifts with time */
  private drifts = false
  /** seconds since colours and volumes, or directions, last changed; Infinity once the eased maps have arrived */
  private shapeAge = 0
  private flowAge = 0
  private turned = true
  /** the hand before did without the eased maps, so they show some older picture */
  private behind = false
  /** Counts up whenever colours, parts or volumes change. A stroke that only adds a line leaves them alone, and so may a style. */
  shapes = 0

  constructor(g: Gfx) {
    this.g = g
    const { gl } = g
    const { W, H, SW, SH } = Fields
    this.gbuf = g.target(W, H, ['rgba8', { format: 'rgba16f' }, { format: 'rgba8', nearest: true }], true)
    this.ink = g.target(W, H, ['rgba8', 'rgba16f'], true)
    this.lines = g.target(SW, SH, ['rgba16f'])
    this.gathered = g.target(SW, SH, ['rgba16f'])
    for (let w = SW >> 1, h = SH >> 1; w >= 14; w >>= 1, h >>= 1) this.pyramid.push({ down: g.target(w, h, ['rgba16f']), up: g.target(w, h, ['rgba16f']) })
    for (const d of [32, 16, 8, 4, 2, 1]) {
      const w = Math.round(SW / d), h = Math.round(SH / d)
      this.inflate.push({ level: new PingPong(g.target(w, h, ['r16f']), g.target(w, h, ['r16f'])), w, h })
    }
    this.formNew = g.target(SW, SH, ['rgba16f'])
    this.flowNew = g.target(SW, SH, ['rgba16f'])
    const pair = (w: number, h: number, mips = false) => new PingPong(g.target(w, h, [{ format: 'rgba16f', mips }]), g.target(w, h, [{ format: 'rgba16f', mips }]))
    this.albedoState = pair(W >> 1, H >> 1, true)
    this.flowState = pair(SW, SH)
    this.formState = pair(SW, SH)

    this.vbo = gl.createBuffer()!
    this.fanVao = gl.createVertexArray()!
    gl.bindVertexArray(this.fanVao)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

    this.segVbo = gl.createBuffer()!
    this.segVao = gl.createVertexArray()!
    gl.bindVertexArray(this.segVao)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.segVbo)
    gl.enableVertexAttribArray(0)
    gl.enableVertexAttribArray(1)
    gl.vertexAttribDivisor(0, 1)
    gl.vertexAttribDivisor(1, 1)
    this.clearInk()
  }

  get albedo(): Tex { return this.albedoState.read.tex[0]! }
  get flow(): Tex { return this.flowState.read.tex[0]! }
  /** the directions as they will be when they have stopped easing */
  get flowGoal(): Tex { return this.flowNew.tex[0]! }
  get form(): Tex { return this.formState.read.tex[0]! }
  /** the relief as it will be when it has arrived, for a hand that paints its picture once */
  get formGoal(): Tex { return this.formNew.tex[0]! }
  get ids(): Tex { return this.gbuf.tex[2]! }
  /** un-eased full-resolution colour, for styles with hard-edged planes */
  get sharp(): Tex { return this.gbuf.tex[0]! }
  get guide(): Tex { return this.gbuf.tex[1]! }
  get inkTex(): Tex { return this.ink.tex[0]! }

  /** Each style brings its own current: `vec2 ambient(vec2 p, int material)`. */
  setAmbient(label: string, glsl: string) {
    const next = this.g.pass(`combine:${label}`, combineFS(glsl))
    if (next !== this.combine) { this.combine = next; this.air = null }
    this.drifts = /\buTime\b/.test(glsl)
  }

  /** Nothing in the maps is moving any more: whatever a style has worked out from them still holds. */
  get still() { return this.shapeAge === Infinity && this.flowAge === Infinity }

  /* ---------------------------------------------------------------- the visitor's paint */

  private clearInk() {
    const { gl } = this.g
    this.g.bind(this.ink)
    this.g.clear(0, [0, 0, 0, 0])
    this.g.clear(1, [0, 0, 0, 0])
    gl.clearBufferiv(gl.STENCIL, 0, [0])
  }

  /** Upload ribbon segments; returns how many. */
  private segments(pts: Float32Array, widths: Float32Array | number): number {
    const n = pts.length >> 1
    const count = Math.max(1, n - 1)
    if (this.segData.length < count * 6) this.segData = new Float32Array(count * 12)
    const d = this.segData
    const r = (i: number) => (typeof widths === 'number' ? widths : widths[i]!) / 2
    for (let i = 0, k = 0; i < count; i++) {
      const j = Math.min(i + 1, n - 1)
      d[k++] = pts[i * 2]!; d[k++] = pts[i * 2 + 1]!; d[k++] = pts[j * 2]!; d[k++] = pts[j * 2 + 1]!
      d[k++] = r(i); d[k++] = r(j)
    }
    this.bindSegments(d, count)
    return count
  }

  private bindSegments(d: Float32Array, count: number) {
    const { gl } = this.g
    gl.bindVertexArray(this.segVao)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.segVbo)
    gl.bufferData(gl.ARRAY_BUFFER, d.subarray(0, count * 6), gl.STREAM_DRAW)
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 24, 0)
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 16)
  }

  /** Paint marks in order. */
  private drawInk(marks: InkMark[]) {
    if (!marks.length) return
    const { g } = this
    const { gl } = g
    const ribbon = g.program('ink', SEG_VS, INK_FS)
    const region = g.program('inkfill', COVER_VS, INK_FILL_FS)
    g.bind(this.ink)
    gl.enable(gl.BLEND)
    gl.enable(gl.STENCIL_TEST)
    let ref = 0
    for (const m of marks) {
      if (m.erase) gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA)
      else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      const color = m.erase ? [0, 0, 0, 1] : [...m.color, m.alpha]
      if (m.region) {
        gl.clearBufferiv(gl.STENCIL, 0, [0])
        this.cover(m.region, this.upload([m.region])[0]!, true, region, { uColor: color, uMat: m.mat })
        ref = 0
        continue
      }
      if (ref >= 254) { gl.clearBufferiv(gl.STENCIL, 0, [0]); ref = 0 }
      ref++
      // every pixel is touched once per mark, so see-through marker has no beads at its joints
      gl.stencilFunc(gl.NOTEQUAL, ref, 0xff)
      gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE)
      const count = this.segments(m.pts, m.widths)
      ribbon.use({ uGrow: 1, uColor: color, uMat: m.mat, uBulge: 0 })
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count)
    }
    gl.clearBufferiv(gl.STENCIL, 0, [0])
    gl.disable(gl.STENCIL_TEST)
    gl.disable(gl.BLEND)
  }

  /* ---------------------------------------------------------------- the composition */

  /** Put many outlines in one buffer; returns the first vertex of each group of paths. */
  private upload(groups: Float32Array[][]): number[] {
    const { gl } = this.g
    let total = 0
    for (const g of groups) for (const p of g) total += p.length
    if (this.outline.length < total) this.outline = new Float32Array(total * 2)
    const firsts: number[] = []
    let k = 0
    for (const g of groups) { firsts.push(k >> 1); for (const p of g) { this.outline.set(p, k); k += p.length } }
    gl.bindVertexArray(this.fanVao)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo)
    gl.bufferData(gl.ARRAY_BUFFER, this.outline.subarray(0, total), gl.STREAM_DRAW)
    return firsts
  }
  private outline = new Float32Array(16384)

  /** Fill self-crossing outlines: wind them into the stencil, then cover, which wipes the stencil clean again. */
  private cover(paths: Float32Array[], first: number, evenOdd: boolean, prog: Program, uniforms: Record<string, number | number[]>) {
    const { gl } = this.g
    gl.enable(gl.STENCIL_TEST)
    gl.colorMask(false, false, false, false)
    gl.stencilFunc(gl.ALWAYS, 0, 0xff)
    if (evenOdd) gl.stencilOp(gl.KEEP, gl.KEEP, gl.INVERT)
    else { gl.stencilOpSeparate(gl.FRONT, gl.KEEP, gl.KEEP, gl.INCR_WRAP); gl.stencilOpSeparate(gl.BACK, gl.KEEP, gl.KEEP, gl.DECR_WRAP) }
    this.g.program('fan', FAN_VS, FAN_FS).use({})
    gl.bindVertexArray(this.fanVao)
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9
    for (const p of paths) {
      const n = p.length >> 1
      for (let i = 0; i < p.length; i += 2) {
        const x = p[i]!, y = p[i + 1]!
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y
      }
      if (n > 2) gl.drawArrays(gl.TRIANGLE_FAN, first, n)
      first += n
    }
    gl.colorMask(true, true, true, true)
    gl.stencilFunc(gl.NOTEQUAL, 0, 0xff)
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.ZERO)
    prog.use({ ...uniforms, uBox: [x0 - 2, y0 - 2, x1 + 2, y1 + 2] })
    gl.bindVertexArray(this.g.blank)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }

  private drawFill(f: Fill, part: number, first: number) {
    const { g } = this
    const { gl } = g
    const flow = f.flow ?? { mode: 'ambient' }
    const code = { ambient: 0, angle: 1, swirl: 2, rays: 3, flame: 4, contour: 0 }[flow.mode]
    const force = 'force' in flow && flow.force !== undefined ? flow.force : 1
    const at = 'at' in flow ? [...flow.at, 0, 0, 0].slice(0, 3) : [0, 0, 0]
    const prog = g.program('cover', COVER_VS, COVER_FS)
    const u = {
      uA: f.color, uB: f.color2 ?? f.color, uGrad: f.grad ?? [0, 0, 0, 1], uGradMode: f.color2 && f.grad ? (f.radial ? 2 : 1) : 0,
      uFlow: code, uFp: at, uForce: force,
      uIds: [f.mat / 255, part / 255, flow.mode === 'contour' ? force : 0, f.glow ?? 0],
      uVol: [f.bulge ?? 0, f.detail ?? 0.3],
    }
    if (f.paths.length === 0) {
      // no outline: the whole board
      gl.disable(gl.STENCIL_TEST)
      prog.use({ ...u, uBox: [0, 0, BOARD_W, BOARD_H] })
      gl.bindVertexArray(g.blank)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    } else this.cover(f.paths, first, !!f.evenOdd, prog, u)
  }

  /** Bring the maps up to a new composition. Most changes are one more line: colours and volumes then stay as they are. */
  lay(c: Composition, ink: InkMark[]) {
    const was = this.made, shapes = !was || !alike(was.ink, ink) || !alike(was.comp.fills, c.fills) || !alike(was.comp.over, c.over)
    const lines = !was || was.comp.lines.length !== c.lines.length || c.lines.some((l, i) => { const k = was.comp.lines[i]!; return l !== k && !(l.role === k.role && l.width === k.width && alike(l.pts, k.pts)) })
    this.made = { comp: c, ink }
    if (shapes) {
      this.clearInk()
      this.drawInk(ink)
      this.raster(c)
      this.solveForm()
      this.shapes++
      this.shapeAge = 0
    }
    if (lines) this.guides(c)
    if (shapes || lines) { this.solveFlow(); this.turned = true }
  }

  private raster(c: Composition) {
    const { g } = this
    const { gl } = g
    g.bind(this.gbuf)
    gl.disable(gl.BLEND)
    g.clear(0, [0.5, 0.5, 0.5, 1])
    g.clear(1, [0, 0, 0, 0.2])
    g.clear(2, [Material.backdrop / 255, 0, 0, 0])
    let part = 1
    const named = new Map<number, number>()
    const id = (f: Fill) => {
      if (f.part === undefined) return (part = part >= 240 ? 1 : part + 1)
      let n = named.get(f.part)
      if (n === undefined) named.set(f.part, (n = part = part >= 240 ? 1 : part + 1))
      return n
    }
    gl.clearBufferiv(gl.STENCIL, 0, [0])
    const firsts = this.upload([...c.fills, ...c.over].map((f) => f.paths))
    c.fills.forEach((f, i) => this.drawFill(f, id(f), firsts[i]!))
    gl.disable(gl.STENCIL_TEST)
    this.inkOver()
    c.over.forEach((f, i) => this.drawFill(f, id(f), firsts[c.fills.length + i]!))
    gl.disable(gl.STENCIL_TEST)
  }

  private inkOver() {
    const { g } = this
    const { gl } = g
    const prog = g.pass('inkover', INK_OVER_FS)
    const u = { uFlip: 0, uInk: this.ink.tex[0]!, uInkB: this.ink.tex[1]! }
    g.bind(this.gbuf)
    gl.bindVertexArray(g.blank)
    gl.enable(gl.BLEND)
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ZERO)
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE, gl.NONE])
    prog.use({ ...u, uStage: 0 })
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.disable(gl.BLEND)
    gl.drawBuffers([gl.NONE, gl.COLOR_ATTACHMENT1, gl.NONE])
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.drawBuffers([gl.NONE, gl.NONE, gl.COLOR_ATTACHMENT2])
    prog.use({ ...u, uStage: 1 })
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2])
  }

  /** Drawn lines pull the strokes beside them parallel, like filings to a magnet. */
  private guides(c: Composition) {
    const { g } = this
    const { gl } = g
    g.bind(this.lines)
    g.clear(0, [0, 0, 0, 0])
    let n = 0
    for (const l of c.lines) n += Math.max(0, (l.pts.length >> 1) - 1)
    if (!n) return
    if (this.segData.length < n * 6) this.segData = new Float32Array(n * 9)
    const d = this.segData
    let k = 0
    for (const l of c.lines) {
      const r = l.role === 'detail' || l.role === 'accent' ? 9 : 16 + l.width
      for (let i = 0, m = (l.pts.length >> 1) - 1; i < m; i++) {
        d[k++] = l.pts[i * 2]!; d[k++] = l.pts[i * 2 + 1]!; d[k++] = l.pts[i * 2 + 2]!; d[k++] = l.pts[i * 2 + 3]!
        d[k++] = r; d[k++] = r
      }
    }
    this.bindSegments(d, n)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE)
    g.program('guide', SEG_VS, GUIDE_FS).use({ uGrow: 1, uWeight: 0.9 })
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n)
    gl.disable(gl.BLEND)
  }

  /** One step from map to map. A driver refuses to write a map that is still at hand for reading, so what a step does not read is A. */
  private step(name: keyof typeof STEPS, into: Target, maps: { uA: Tex; uB?: Tex; uIdMap?: Tex; uGuide?: Tex }, numbers: Uniforms = {}) {
    const { uA } = maps
    this.g.quad(this.g.pass('step', STEP_FS), into, { uB: uA, uIdMap: uA, uGuide: uA, ...maps, ...numbers, uStep: STEPS[name] })
  }

  private solveForm() {
    const { g } = this
    const ids = this.gbuf.tex[2]!, guide = this.gbuf.tex[1]!
    let prev: Tex | null = null
    for (const [at, { level, w, h }] of this.inflate.entries()) {
      const steps = RELAX[at]!
      if (prev) this.step('copy', level.read, { uA: prev })
      else { g.bind(level.read); g.clear(0, [0, 0, 0, 0]) }
      const cell = BOARD_W / w
      for (let i = 0; i < steps; i++) {
        this.step('inflate', level.write, { uA: level.read.tex[0]!, uIdMap: ids, uGuide: guide }, { uTexel: [1 / w, 1 / h], uCell: cell })
        level.swap()
      }
      prev = level.read.tex[0]!
    }
    const { SW, SH } = Fields
    this.step('normal', this.formNew, { uA: prev!, uGuide: guide }, { uTexel: [1 / SW, 1 / SH], uCell: BOARD_W / SW })
  }

  /** Direction: gather what is known, then let it spread into what is not. */
  private solveFlow() {
    this.step('gather', this.gathered, { uA: this.formNew.tex[0]!, uB: this.lines.tex[0]!, uIdMap: this.ids, uGuide: this.guide })
    let src = this.gathered.tex[0]!
    for (const { down } of this.pyramid) { this.step('copy', down, { uA: src }); src = down.tex[0]! }
    let coarse = src
    for (let i = this.pyramid.length - 2; i >= 0; i--) {
      const lv = this.pyramid[i]!
      this.step('spread', lv.up, { uA: lv.down.tex[0]!, uB: coarse }, { uK: 0.62 })
      coarse = lv.up.tex[0]!
    }
    this.coarse = coarse
  }
  private coarse: Tex | null = null

  /**
   * Ease the maps toward their targets, all the way once nothing has changed for a while. Runs every frame while something
   * is changing, or while the painting is alive; maps that have arrived cost nothing. Not `wanted`: this hand reads only the targets.
   */
  ease(dt: number, scene: SceneUniforms, wanted = true) {
    const { g } = this
    if (wanted && this.behind) this.fresh = true
    this.behind = !wanted
    if (this.fresh) this.shapeAge = 0
    if (this.fresh || this.turned || this.drifts || !this.air || !sameAir(this.air, scene)) {
      // spread + the style's own current
      this.step('spread', this.lines2(), { uA: this.gathered.tex[0]!, uB: this.coarse ?? this.gathered.tex[0]! }, { uK: 0.62 })
      g.quad(this.combine ??= g.pass('combine:none', combineFS(NO_AMBIENT)), this.flowNew, { ...scene, uT: this.lines2().tex[0]!, uIdMap: this.ids, uForm: this.formNew.tex[0]! })
      this.air = scene
      this.turned = false
      this.flowAge = 0
    }
    if (!wanted) { this.flowAge = this.shapeAge = Infinity; this.fresh = false; return }
    const soon = 1 - Math.exp(-dt / EASE)
    if (this.flowAge < Infinity) {
      const there = this.fresh || (this.flowAge += dt) > SETTLE
      this.step('easeUnit', this.flowState.write, { uA: this.flow, uB: this.flowNew.tex[0]! }, { uK: there ? 1 : soon })
      this.flowState.swap()
      if (there) this.flowAge = Infinity
    }
    if (this.shapeAge < Infinity) {
      const there = this.fresh || (this.shapeAge += dt) > SETTLE, k = there ? 1 : soon
      this.step('ease', this.formState.write, { uA: this.form, uB: this.formNew.tex[0]! }, { uK: k })
      this.formState.swap()
      this.step('easeColor', this.albedoState.write, { uA: this.albedo, uB: this.sharp, uIdMap: this.ids }, { uK: k })
      this.albedoState.swap()
      g.mips(this.albedo)
      if (there) this.shapeAge = Infinity
    }
    this.fresh = false
  }
  private spread: Target | null = null
  private lines2(): Target { return (this.spread ??= this.g.target(Fields.SW, Fields.SH, ['rgba16f'])) }

  reset() { this.fresh = true }

  dispose() {
    const { gl } = this.g
    gl.deleteBuffer(this.vbo)
    gl.deleteBuffer(this.segVbo)
    gl.deleteVertexArray(this.fanVao)
    gl.deleteVertexArray(this.segVao)
  }
}
