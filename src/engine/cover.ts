/**
 * How one picture gives way to the next: the new hand paints over the old one, dab by dab, starting on the side the drawing
 * is on. The first paint on a bare canvas spreads from where the pen is. A map says when each spot is covered; the rest is
 * one cheap pass.
 */
import { type Gfx, type Target, type Tex } from './gl.ts'
import { HEAD, NOISE } from './glsl/common.ts'
import { BOARD_H, BOARD_W } from './types.ts'

const W = 750, H = 600, DABS = 3400

/** Every dab writes its moment; where dabs overlap the earliest wins, just as wet paint hides what is under it. */
const DAB_VS = `${HEAD}${NOISE}
/* two pens, for the mirror; uReach: how far it is from them to the farthest corner, 0 without a pen */
uniform vec4 uPens; uniform float uReach;
flat out float vWhen; out vec2 vQ; flat out uint vSeed;
void main(){
  uint n = uint(gl_InstanceID); vec4 a = rnd4(n * 5u + 11u), b = rnd4(n * 5u + 977u);
  vec2 at = vec2(a.x, a.y) * (BOARD + 120.0) - 60.0, c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  float turn = (vnoise(at * 0.0042, 9u) - 0.5) * 5.0 + 0.35 + (b.x - 0.5) * 0.5, big = mix(0.7, 1.35, b.y);
  vec2 d = vec2(cos(turn), sin(turn)), q = at + d * c.x * 58.0 * big + vec2(-d.y, d.x) * c.y * 13.0 * big;
  /* the front travels away from the pen or the paper, ragged enough never to look like a wipe */
  float way = uReach > 0.0 ? min(distance(at, uPens.xy), distance(at, uPens.zw)) / uReach : at.x / BOARD.x;
  vWhen = clamp(0.52 * way + 0.48 * a.z, 0.0, 0.985); vQ = c; vSeed = n;
  gl_Position = vec4(q / BOARD * 2.0 - 1.0, 0.0, 1.0);
}`
const DAB_FS = `${HEAD}${NOISE}
flat in float vWhen; in vec2 vQ; flat in uint vSeed; out vec4 o;
void main(){
  float bristle = vnoise(vec2(vQ.x * 2.0, vQ.y * 7.0), vSeed), edge = max(abs(vQ.x) + 0.22 * bristle, abs(vQ.y) + 0.30 * bristle * smoothstep(0.2, 1.0, vQ.x));
  if (edge > 0.98) discard;
  /* the brush takes a moment to run its length */
  o = vec4(vWhen + 0.015 * (vQ.x * 0.5 + 0.5));
}`

const MIX_FS = `${HEAD}
in vec2 uv; uniform sampler2D uOld, uNew, uWhen; uniform float uAt, uPlain, uBare; out vec4 o;
void main(){
  vec3 was = uBare > 0.5 ? vec3(1.0) : texture(uOld, uv).rgb, now = texture(uNew, uv).rgb;
  float w = texture(uWhen, uv).r, a = uPlain > 0.5 ? uAt : smoothstep(w - 0.004, w + 0.012, uAt * 1.02);
  o = vec4(mix(was, now, a), 1.0);
}`

export type Manner = 'strokes' | 'fade'
/** A spot on the board. */
export type Spot = readonly [x: number, y: number]

export class Cover {
  private readonly g: Gfx
  private when: Target | null = null
  /** where the front of the map in `when` starts, null for the side; and where it has to start now */
  private mapped: string | null = null
  private pens: readonly Spot[] = []
  private old: Target | null = null
  private fresh: Target | null = null
  private bare = false
  private at = 1
  private manner: Manner = 'strokes'
  private seconds = 0.7

  constructor(g: Gfx) { this.g = g }

  get running() { return this.at < 1 }

  /** The first paint on a bare canvas, and a change that is itself changed on its way. */
  static rehearse(g: Gfx) {
    const c = new Cover(g)
    c.begin(null, 4, 4, 'strokes')
    c.canvas(4, 4)
    c.lay(0, g.target(4, 4, ['rgba8']))
    c.lay(1, null)
  }

  /** Begin from whatever `paintOld` lays down, or without it from the bare canvas. `pens`: where the paint spreads from, at most two. */
  begin(paintOld: ((into: Target) => void) | null, w: number, h: number, manner: Manner, pens: readonly Spot[] = []) {
    if (paintOld) {
      const next = this.g.target(w, h, ['rgba8'])
      try { paintOld(next) } catch (e) { this.g.freeTarget(next); throw e } // may itself read a running cover, so the old one is freed only afterwards
      if (this.old) this.g.freeTarget(this.old)
      this.old = next
    }
    this.bare = !paintOld
    this.pens = pens
    this.manner = manner
    this.seconds = manner === 'fade' ? 0.18 : this.bare ? 0.9 : 0.62
    this.at = 0
  }

  /** The target to paint the new picture in while a change is running. */
  canvas(w: number, h: number): Target {
    if (!this.fresh || this.fresh.w !== w || this.fresh.h !== h) {
      if (this.fresh) this.g.freeTarget(this.fresh)
      this.fresh = this.g.target(w, h, ['rgba8'])
    }
    return this.fresh
  }

  /** Lay the mixture of old and new on `out` and move on by dt seconds. */
  lay(dt: number, out: Target | null) {
    const { g } = this
    const t = this.manner === 'fade' ? this.at : 1 - (1 - this.at) ** 1.7
    g.quad(g.pass('cover:mix', MIX_FS), out, {
      uNew: this.fresh!.tex[0]!, uOld: (this.old ?? this.fresh!).tex[0]!, uWhen: this.map(), uAt: t,
      uPlain: this.manner === 'fade' ? 1 : 0, uBare: this.bare ? 1 : 0,
    })
    this.at = Math.min(1, this.at + dt / this.seconds)
    if (this.at >= 1) this.drop()
  }

  /** No more of the old picture: the next frame is the new one alone. */
  stop() { this.at = 1; this.drop() }

  private drop() {
    if (this.old) this.g.freeTarget(this.old)
    if (this.fresh) this.g.freeTarget(this.fresh)
    this.old = this.fresh = null
  }

  private map(): Tex {
    const { g, pens: [a, b = a] } = this, { gl } = g, name = `${a} ${b}`
    if (this.when && this.mapped === name) return this.when.tex[0]!
    const t = (this.when ??= g.target(W, H, ['r8'])), far = ([x, y]: Spot) => Math.hypot(Math.max(x, BOARD_W - x), Math.max(y, BOARD_H - y))
    g.bind(t)
    g.clear(0, [0.99, 0, 0, 1])
    gl.enable(gl.BLEND)
    gl.blendEquation(gl.MIN)
    gl.blendFunc(gl.ONE, gl.ONE)
    g.program('cover:dabs', DAB_VS, DAB_FS).use({ uPens: a ? [...a, ...b!] : [0, 0, 0, 0], uReach: a ? Math.min(far(a), far(b!)) : 0 })
    gl.bindVertexArray(g.blank)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, DABS)
    gl.blendEquation(gl.FUNC_ADD)
    gl.disable(gl.BLEND)
    this.mapped = name
    return t.tex[0]!
  }
}
