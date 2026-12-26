/**
 * What makes drawing quick. A picture is worked out once for each change, all the way, and only the finished thing goes over
 * from the old one to the new (`Turn`). A line that is still growing changes nothing but the places it runs through
 * (`Tiles`): there it is laid over the kept picture again and again, and everything else is left alone.
 */
import type { Format, Gfx, Target, Tex } from '../../gl.ts'
import { HEAD } from '../../glsl/common.ts'

export interface Rect { x: number; y: number; w: number; h: number }

/** side of a tile in board units */
const SIDE = 40, NX = 25, NY = 20

export class Tiles {
  private readonly on = new Uint8Array(NX * NY)

  /** Everything within `reach` of a line. */
  mark(p: ArrayLike<number>, reach: number) {
    for (let i = 0; i < p.length; i += 2) {
      const x = p[i]!, y = p[i + 1]!, x0 = i ? p[i - 2]! : x, y0 = i ? p[i - 1]! : y, at = (v: number, n: number) => Math.max(0, Math.min(n - 1, Math.floor(v / SIDE)))
      const l = at(Math.min(x, x0) - reach, NX), r = at(Math.max(x, x0) + reach, NX), t = at(Math.min(y, y0) - reach, NY), b = at(Math.max(y, y0) + reach, NY)
      for (let j = t; j <= b; j++) this.on.fill(1, j * NX + l, j * NX + r + 1)
    }
  }

  /** Everything within `reach` of those parts of line `a` that are not on line `b` as well. Both start at the same place, and their points are evenly spaced. */
  differ(a: ArrayLike<number>, b: ArrayLike<number>, reach: number) {
    const n = a.length / 2, m = b.length / 2, step = (p: ArrayLike<number>) => (p.length > 3 ? Math.hypot(p[2]! - p[0]!, p[3]! - p[1]!) : 0), k = step(b) > 0 ? step(a) / step(b) : 0
    let run: number[] = []
    for (let i = 0; i < n; i++) {
      const x = a[i * 2]!, y = a[i * 2 + 1]!, near = Math.round(i * k)
      let on = false
      for (let j = Math.max(0, near - 3); j < Math.min(m - 1, near + 3) && !on; j++) {
        const x0 = b[j * 2]!, y0 = b[j * 2 + 1]!, dx = b[j * 2 + 2]! - x0, dy = b[j * 2 + 3]! - y0, t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1)))
        on = Math.hypot(x - x0 - dx * t, y - y0 - dy * t) < 0.6
      }
      if (!on) run.push(x, y)
      else if (run.length) { this.mark(run, reach); run = [] }
    }
    if (run.length) this.mark(run, reach)
  }

  /** The marked tiles, together with those of `more`, as few rectangles as go. */
  rects(more: Tiles | null = null): Rect[] {
    const out: Rect[] = [], on = (x: number, y: number) => this.on[y * NX + x]! || (more ? more.on[y * NX + x]! : 0)
    let above: Rect[] = []
    for (let y = 0; y < NY; y++) {
      const row: Rect[] = []
      for (let x = 0; x < NX; x++) {
        if (!on(x, y)) continue
        const from = x
        while (x + 1 < NX && on(x + 1, y)) x++
        const w = (x + 1 - from) * SIDE, over = above.find((r) => r.x === from * SIDE && r.w === w)
        if (over) { over.h += SIDE; row.push(over) } else { const r = { x: from * SIDE, y: y * SIDE, w, h: SIDE }; row.push(r); out.push(r) }
      }
      above = row
    }
    return out
  }
}

/** Run one fullscreen pass in these places only (null: everywhere). `draw` makes the call, the rest of the places repeat it. `more` adds a border. */
export function within(g: Gfx, into: Target, at: readonly Rect[] | null, draw: () => void, more = 0) {
  if (!at) { draw(); return }
  const { gl } = g, k = into.w / 1000
  gl.enable(gl.SCISSOR_TEST)
  at.forEach((r, i) => {
    const x = Math.max(0, Math.floor((r.x - more) * k)), y = Math.max(0, Math.floor((r.y - more) * k))
    gl.scissor(x, y, Math.ceil((r.x + r.w + more) * k) - x, Math.ceil((r.y + r.h + more) * k) - y)
    if (i) gl.drawArrays(gl.TRIANGLES, 0, 3)
    else draw()
  })
  gl.disable(gl.SCISSOR_TEST)
}

/** All parts of a piece of work, one after the other. */
export const all = (work: Generator<void>) => { while (!work.next().done); }

/** Whatever is drawn meanwhile stays in this place (null: anywhere). */
export function inside(g: Gfx, into: Target, at: Rect | null, draw: () => void) { within(g, into, at && [at], draw) }

/** The smallest place that holds all of these. */
export function around(all: readonly Rect[]): Rect | null {
  if (!all.length) return null
  const x = Math.min(...all.map((r) => r.x)), y = Math.min(...all.map((r) => r.y))
  return { x, y, w: Math.max(...all.map((r) => r.x + r.w)) - x, h: Math.max(...all.map((r) => r.y + r.h)) - y }
}

const ONE_FS = `${HEAD} in vec2 uv; uniform sampler2D uA; out vec4 o; void main(){ o = texture(uA, uv); }`
const TWO_FS = `${HEAD} in vec2 uv; uniform sampler2D uA, uB; layout(location=0) out vec4 oA; layout(location=1) out vec4 oB; void main(){ oA = texture(uA, uv); oB = texture(uB, uv); }`

/** Move `into` a step k toward `from`, one attachment or two; k = 1 is a copy. */
export function blend(g: Gfx, from: readonly Tex[], into: Target, k = 1, at: readonly Rect[] | null = null, more = 0) {
  const { gl } = g, two = into.tex.length > 1, prog = two ? g.pass('mb:both', TWO_FS) : g.pass('mb:copy', ONE_FS)
  within(g, into, at, () => {
    g.bind(into)
    if (k < 1) { gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendColor(0, 0, 0, k); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA) } else gl.disable(gl.BLEND)
    prog.use(two ? { uFlip: 0, uA: from[0]!, uB: from[1]! } : { uFlip: 0, uA: from[0]! })
    gl.bindVertexArray(g.blank)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }, more)
  gl.disable(gl.BLEND)
}

/** A line and how far to each side of it counts. */
export interface Run { pts: ArrayLike<number>; reach: number }

const RUN_VS = `${HEAD}
layout(location=0) in vec4 aAB; layout(location=1) in float aR; out vec2 uv; out vec2 p; flat out vec4 ab; flat out float r;
void main(){ vec2 d = aAB.zw - aAB.xy, c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0; float l = length(d); d = l > 1e-3 ? d / l : vec2(1.0, 0.0); p = (c.x < 0.0 ? aAB.xy : aAB.zw) + (d * c.x + vec2(-d.y, d.x) * c.y) * aR; uv = p / BOARD; ab = aAB; r = aR; gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0); }`
const runFS = (two: boolean) => `${HEAD} in vec2 uv; in vec2 p; flat in vec4 ab; flat in float r; uniform sampler2D uA${two ? ', uB' : ''}; layout(location=0) out vec4 oA;${two ? ' layout(location=1) out vec4 oB;' : ''}
void main(){ vec2 e = ab.zw - ab.xy; if (length(p - ab.xy - e * clamp(dot(p - ab.xy, e) / max(dot(e, e), 1e-4), 0.0, 1.0)) > r) discard; oA = texture(uA, uv);${two ? ' oB = texture(uB, uv);' : ''} }`
const runner = (g: Gfx, two: boolean) => g.program(two ? 'mb:runs' : 'mb:run', RUN_VS, runFS(two))

const buffers = new WeakMap<Gfx, { vao: WebGLVertexArrayObject; vbo: WebGLBuffer }>()
/** Copy one picture over another along these lines, and nowhere else. */
function follow(g: Gfx, from: readonly Tex[], into: Target, runs: readonly Run[]) {
  const { gl } = g, d: number[] = []
  for (const { pts: p, reach } of runs) for (let i = 0; i + 1 < p.length; i += 2) { const j = Math.min(i + 2, p.length - 2); if (j > i || p.length === 2) d.push(p[i]!, p[i + 1]!, p[j]!, p[j + 1]!, reach) }
  if (!d.length) return
  let b = buffers.get(g)
  if (!b) {
    buffers.set(g, (b = { vao: gl.createVertexArray()!, vbo: gl.createBuffer()! }))
    gl.bindVertexArray(b.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, b.vbo)
    for (const [i, n, at] of [[0, 4, 0], [1, 1, 16]] as const) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 20, at); gl.vertexAttribDivisor(i, 1) }
  }
  gl.bindVertexArray(b.vao)
  gl.bindBuffer(gl.ARRAY_BUFFER, b.vbo)
  gl.bufferData(gl.ARRAY_BUFFER, Float32Array.from(d), gl.STREAM_DRAW)
  g.bind(into)
  gl.disable(gl.BLEND)
  runner(g, into.tex.length > 1).use(into.tex.length > 1 ? { uA: from[0]!, uB: from[1]! } : { uA: from[0]! })
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, d.length / 5)
  gl.bindVertexArray(null)
}

/** Have the copying programs made before a line needs them. */
export const askCopies = (g: Gfx) => { g.pass('mb:both', TWO_FS); g.pass('mb:copy', ONE_FS); runner(g, false); runner(g, true) }

type Kind = { format: Format; nearest?: boolean; mips?: boolean }

/** A picture on its way. `to` is the finished one, `tex` what is to be seen now. Once it has arrived they are the same, until the next one comes. */
export class Turn {
  private goal: Target | null = null
  private past: Target | null = null
  /** how much of the old picture is still to be seen */
  private left = 0
  private readonly g: Gfx
  private readonly kinds: Kind[]

  constructor(g: Gfx, ...kinds: Kind[]) { this.g = g; this.kinds = kinds }

  /** Somewhere to lay the next picture. What is seen stays until `step` moves it, unless the next one is to be there `at once`. */
  next(w: number, h: number, atOnce: boolean): Target {
    if (this.goal && (this.goal.w !== w || this.goal.h !== h)) this.drop()
    if (atOnce || !this.goal) this.left = 0
    else {
      if (!this.left) [this.goal, this.past] = [this.past, this.goal]
      this.left = 1
    }
    return (this.goal ??= this.g.target(w, h, this.kinds))
  }

  get to(): Target { return this.goal! }
  get tex(): readonly Tex[] { return (this.left ? this.past : this.goal)!.tex }
  get moving(): boolean { return this.left > 0 }

  /** Go a step k toward the finished picture. */
  step(k: number) {
    if (!this.left || !k) return
    this.left *= 1 - k
    if (this.left < 0.012) this.left = 0
    else blend(this.g, this.goal!.tex, this.past!, k)
  }

  /** Along these lines the finished picture is to be seen at once. */
  jump(runs: readonly Run[]) { if (this.left && runs.length) follow(this.g, this.goal!.tex, this.past!, runs) }

  drop() {
    for (const t of [this.goal, this.past]) if (t) this.g.freeTarget(t)
    this.goal = this.past = null
    this.left = 0
  }
}
