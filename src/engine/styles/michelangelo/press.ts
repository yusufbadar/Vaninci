/** Heights drawn along paths: swellings and folds that add up like clay, then ribs and grooves that cut through whatever they cross. */
import type { Gfx, Target } from '../../gl.ts'
import { HEAD } from '../../glsl/common.ts'
import type { Cut } from './clay.ts'

const Tool = { cord: 0, groove: 1, dome: 2, pleat: 3, rim: 4, lock: 5 } as const
const ADDS = new Set<Cut['tool']>(['dome', 'pleat', 'rim'])

const VS = `${HEAD}
layout(location=0) in vec4 aAt; layout(location=1) in vec4 aBy; layout(location=2) in vec4 aColor;
out vec4 vAt; out vec4 vColor; flat out vec2 vTool;
void main(){ vAt = vec4(aAt.zw, aBy.xy); vTool = aBy.zw; vColor = aColor; gl_Position = vec4(aAt.xy / BOARD * 2.0 - 1.0, 0.0, 1.0); }`
/* profiles are computed, not looked up, so that a broad swelling has no steps in its slope */
const FS = `${HEAD}
in vec4 vAt; /* along, across, length, half width, all in units: a quotient of the last two runs straight through where the width changes, a share itself would zigzag */ in vec4 vColor; flat in vec2 vTool; layout(location=0) out vec4 oC; layout(location=1) out vec4 oH;
void main(){
  float v = vAt.y / max(vAt.w, 1e-3), u = clamp(vAt.x / max(vAt.z, 1e-3), 0.0, 1.0), a = 1.0, h = 1.0; int tool = int(vTool.x + 0.01);
  if (tool <= 1) { /* round ends */
    float e = max(max(-vAt.x, vAt.x - vAt.z), 0.0) / max(vAt.w, 1e-3), r = sqrt(e * e + v * v); if (r > 1.0) discard;
    h = tool == 0 ? sqrt(max(1.0 - r * r, 0.0)) : 1.0 - r; a = 1.0 - smoothstep(tool == 0 ? 0.90 : 0.80, 1.0, r); oC = vec4(vColor.rgb * a, a) * vColor.a; oH = vec4(vTool.y * h * a, a, 0.0, a) * vColor.a; return; }
  if (tool == 5) { /* a lock of hair, a gathered fold: strands side by side, round on top with sharp valleys between, that wander from one side to the other. As high as it is broad */
    float e = max(max(-vAt.x, vAt.x - vAt.z), 0.0) / max(vAt.w, 1e-3), r = sqrt(e * e + v * v); if (r > 1.0) discard;
    float s = vAt.x, k = fract(vTool.x + 0.01) * 130.0, q = v * 1.40 + 0.46 * sin(s * 0.019 + k) + 0.20 * sin(s * 0.047 + k * 1.7), f = 2.0 * abs(fract(q) - 0.5);
    h = sqrt(max(1.0 - r * r, 0.0)) * mix(1.0, 0.60 + 0.40 * sqrt(max(1.0 - 0.97 * f * f, 0.0)), smoothstep(5.0, 10.0, vAt.w)); a = 1.0 - smoothstep(0.90, 1.0, r);
    oC = vec4(vColor.rgb * a, a) * vColor.a; oH = vec4(vTool.y * vAt.w * h * a, a, 0.0, a) * vColor.a; return; }
  if (tool == 2) { float x = u * 2.0 - 1.0, r = x * x + v * v; a = r < 1.0 ? (1.0 - r) * (1.0 - r) * (1.0 + 0.6 * r) : 0.0; }
  else if (tool == 3) { /* a fold leans over: a long soft slope, a crest, a short steep fall */ float t = (v + 1.0) * 0.5; a = smoothstep(0.0, 0.66, t) * (1.0 - smoothstep(0.66, 1.0, t)) * smoothstep(0.0, 0.20, u) * (1.0 - smoothstep(0.80, 1.0, u)); }
  else { /* the raised lip of a petal or a coin */ float t = abs(v); a = (1.0 - t) * (1.0 - t) * (1.0 + 2.0 * t); }
  oC = vec4(0.0); oH = vec4(vTool.y * a * vColor.a, 0.0, 0.0, 1.0);
}`

const FLOATS = 12

class Press {
  private data = new Float32Array(4096 * FLOATS)
  private index = new Uint32Array(8192)
  private readonly vao: WebGLVertexArrayObject
  private readonly vbo: WebGLBuffer
  private readonly ibo: WebGLBuffer
  private nv = 0
  private ni = 0
  private readonly g: Gfx

  constructor(g: Gfx) {
    this.g = g
    const { gl } = g
    this.vao = gl.createVertexArray()!
    this.vbo = gl.createBuffer()!
    this.ibo = gl.createBuffer()!
    gl.bindVertexArray(this.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo)
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, FLOATS * 4, i * 16) }
    gl.bindVertexArray(null)
  }

  private strip(c: Cut, morph: number) {
    const p = c.pts, q = c.from, n = p.length >> 1, line = !ADDS.has(c.tool)
    if (n < 2) return
    const X = (i: number) => (q && morph < 1 ? q[i * 2]! + (p[i * 2]! - q[i * 2]!) * morph : p[i * 2]!), Y = (i: number) => (q && morph < 1 ? q[i * 2 + 1]! + (p[i * 2 + 1]! - q[i * 2 + 1]!) * morph : p[i * 2 + 1]!)
    let len = 0
    for (let i = 1; i < n; i++) len += Math.hypot(X(i) - X(i - 1), Y(i) - Y(i - 1))
    const room = n + 2
    if ((this.nv + room * 2) * FLOATS > this.data.length) { const d = new Float32Array(Math.max(this.data.length * 2, (this.nv + room * 2) * FLOATS)); d.set(this.data); this.data = d }
    if (this.ni + room * 6 > this.index.length) { const d = new Uint32Array(Math.max(this.index.length * 2, this.ni + room * 6)); d.set(this.index); this.index = d }
    const col = c.color ?? [1, 1, 1], alpha = c.alpha ?? 1, tool = Tool[c.tool] + 0.9 * ((c.seed ?? 0) % 1), first = this.nv
    const put = (x: number, y: number, tx: number, ty: number, run: number, half: number) => {
      for (const s of [-1, 1]) { this.data.set([x - ty * s * half, y + tx * s * half, run, s * half, len, half, tool, c.h / 100, col[0], col[1], col[2], alpha], this.nv * FLOATS); this.nv++ }
    }
    let run = 0
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1)
      let tx = X(b) - X(a), ty = Y(b) - Y(a)
      const m = Math.hypot(tx, ty) || 1
      tx /= m; ty /= m
      if (i) run += Math.hypot(X(i) - X(i - 1), Y(i) - Y(i - 1))
      const t = len > 0 ? run / len : 0, ends = c.taper ? 1 - c.taper * (1 - Math.min(1, Math.min(t, 1 - t) * 5)) : 1, half = Math.max(0.6, (c.width * (c.press ? c.press[i]! : 1) * ends) / 2)
      if (line && i === 0) put(X(0) - tx * half, Y(0) - ty * half, tx, ty, -half, half)
      put(X(i), Y(i), tx, ty, run, half)
      if (line && i === n - 1) put(X(i) + tx * half, Y(i) + ty * half, tx, ty, len + half, half)
    }
    for (let i = first; i + 3 < this.nv; i += 2) { const x = this.index; x[this.ni++] = i; x[this.ni++] = i + 1; x[this.ni++] = i + 2; x[this.ni++] = i + 2; x[this.ni++] = i + 1; x[this.ni++] = i + 3 }
  }

  draw(into: Target, list: readonly Cut[], morph: number) {
    const { g } = this, { gl } = g
    this.nv = this.ni = 0
    for (const c of list) if (ADDS.has(c.tool)) this.strip(c, morph)
    const adds = this.ni
    for (const c of list) if (!ADDS.has(c.tool)) this.strip(c, morph)
    if (!this.ni) return
    gl.bindVertexArray(this.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo)
    gl.bufferData(gl.ARRAY_BUFFER, this.data.subarray(0, this.nv * FLOATS), gl.STREAM_DRAW)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.index.subarray(0, this.ni), gl.STREAM_DRAW)
    g.bind(into)
    g.program('mb:press', VS, FS).use({})
    gl.enable(gl.BLEND)
    gl.blendEquation(gl.FUNC_ADD)
    if (adds) { gl.blendFunc(gl.ONE, gl.ONE); gl.drawElements(gl.TRIANGLES, adds, gl.UNSIGNED_INT, 0) }
    if (this.ni > adds) { gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawElements(gl.TRIANGLES, this.ni - adds, gl.UNSIGNED_INT, adds * 4) }
    gl.disable(gl.BLEND)
    gl.bindVertexArray(null)
  }
}

const presses = new WeakMap<Gfx, Press>()
/** Have the program made before the first line needs it, and in a rehearsal let it go through both ways in which it draws. */
export const askPress = (g: Gfx, into: Target) => {
  g.program('mb:press', VS, FS)
  if (g.rehearses) press(g, into, (['dome', 'groove'] as const).map((tool) => ({ pts: Float32Array.of(10, 10, 20, 10), width: 4, h: 1, tool })))
}
/** Lay the cuts in `into`, `over` what is there or on an empty sheet: first attachment their colour (premultiplied), second their height in hundreds of units. */
export function press(g: Gfx, into: Target, list: readonly Cut[], morph = 1, over = false) {
  if (!over) { g.bind(into); g.clear(0, [0, 0, 0, 0]); g.clear(1, [0, 0, 0, 0]) }
  if (!list.length) return
  let p = presses.get(g)
  if (!p) presses.set(g, (p = new Press(g)))
  p.draw(into, list, morph)
}
