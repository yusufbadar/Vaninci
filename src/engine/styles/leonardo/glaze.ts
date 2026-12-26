/**
 * Fine work in oil: soft-edged touches and long lines of a small brush, each a veil of colour that covers by its own
 * alpha, laid in the order they are given. A hair of gold, a lid's shadow, a leaf that catches the light.
 */
import { toLab } from '../../color.ts'
import type { Gfx, Target, Tex } from '../../gl.ts'
import { HEAD } from '../../glsl/common.ts'
import type { RGB } from '../../types.ts'
import { clamp, curveAt, lerp, on } from './hand.ts'

/** middle xy, way out to the edge xy, uv across the touch, size, softness, colour Lab, alpha, mask */
const VERT = 13
export type Lab = [number, number, number]
export const lab = (c: RGB): Lab => toLab(c)
export const blend = (a: Lab, b: Lab, t: number): Lab => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]

interface Chunk { v: Float32Array; i: Uint32Array; value: number }
const known = new Map<string, Chunk>()
let kept = 0
const KEEP = 4e6

export class Glaze {
  v = new Float32Array(VERT * 4096)
  nv = 0
  i = new Uint32Array(8192)
  ni = 0

  private room(nv: number, ni: number) {
    if ((this.nv + nv) * VERT > this.v.length) { const d = new Float32Array(Math.max((this.nv + nv) * VERT, this.v.length * 2)); d.set(this.v.subarray(0, this.nv * VERT)); this.v = d }
    if (this.ni + ni > this.i.length) { const d = new Uint32Array(Math.max(this.ni + ni, this.i.length * 2)); d.set(this.i.subarray(0, this.ni)); this.i = d }
  }
  private put(x: number, y: number, ox: number, oy: number, u: number, w: number, size: number, soft: number, c: Lab, a: number, mask: number) {
    const d = this.v; let k = this.nv++ * VERT
    d[k++] = x; d[k++] = y; d[k++] = ox; d[k++] = oy; d[k++] = u; d[k++] = w; d[k++] = size; d[k++] = soft; d[k++] = c[0]; d[k++] = c[1]; d[k++] = c[2]; d[k++] = a; d[k++] = mask
  }

  /** One touch: an ellipse, `soft` 0 with a clear edge .. 1 fading from its middle. */
  dab(x: number, y: number, rx: number, ry: number, rot: number, c: Lab, alpha: number, soft: number, mask = -1) {
    if (!(rx > 0) || !(ry > 0) || !(alpha > 0)) return
    this.room(4, 6)
    const cs = Math.cos(rot), sn = Math.sin(rot), n = this.nv, size = Math.min(rx, ry)
    for (let k = 0; k < 4; k++) { const u = k & 1 ? 1 : -1, w = k >> 1 ? 1 : -1, ax = u * rx, ay = w * ry; this.put(x, y, cs * ax - sn * ay, sn * ax + cs * ay, u, w, size, soft, c, alpha, mask) }
    this.i.set([n, n + 1, n + 2, n + 2, n + 1, n + 3], this.ni); this.ni += 6
  }

  /** A line through points. Width and strength are read from short lists spread evenly along it. */
  line(pts: ArrayLike<number>, half: number, press: readonly number[], c: Lab, alpha: number, veil: readonly number[] = [1, 1], soft = 0.6, mask = -1, step = 4) {
    const n0 = pts.length >> 1
    if (n0 < 2 || !(alpha > 0)) return
    let L = 0
    for (let i = 2; i < pts.length; i += 2) L += Math.hypot(pts[i]! - pts[i - 2]!, pts[i + 1]! - pts[i - 1]!)
    if (!(L > 0.5)) return
    const n = Math.min(160, Math.max(3, Math.ceil(L / step)))
    this.room((n + 1) * 2, n * 6)
    const base = this.nv
    let px = 0, py = 0
    for (let i = 0; i <= n; i++) {
      const t = i / n
      curveAt(pts, t); const x = on.x, y = on.y
      curveAt(pts, Math.min(1, t + 0.5 / n)); const x1 = on.x, y1 = on.y
      curveAt(pts, Math.max(0, t - 0.5 / n)); let dx = x1 - on.x, dy = y1 - on.y
      const m = Math.hypot(dx, dy)
      if (m > 1e-4) { dx /= m; dy /= m; px = dx; py = dy } else { dx = px; dy = py }
      const w = Math.max(0.05, half * read(press, t)), a = alpha * read(veil, t)
      this.put(x, y, -dy * w, dx * w, 0, 1, w, soft, c, a, mask); this.put(x, y, dy * w, -dx * w, 0, -1, w, soft, c, a, mask)
      if (i < n) { const k = base + i * 2; this.i.set([k, k + 1, k + 2, k + 2, k + 1, k + 3], this.ni); this.ni += 6 }
    }
  }

  /** As with ink: what depends on `key` alone is worked out once. */
  keep(key: string, draw: () => number | void): number {
    const old = known.get(key)
    if (old) {
      known.delete(key); known.set(key, old)
      this.room(old.v.length / VERT, old.i.length)
      this.v.set(old.v, this.nv * VERT)
      for (let k = 0; k < old.i.length; k++) this.i[this.ni + k] = old.i[k]! + this.nv
      this.nv += old.v.length / VERT; this.ni += old.i.length
      return old.value
    }
    const v0 = this.nv, i0 = this.ni, value = draw() ?? 0, made = { v: this.v.slice(v0 * VERT, this.nv * VERT), i: this.i.slice(i0, this.ni).map((k) => k - v0), value }
    known.set(key, made); kept += made.v.length
    for (const [k, c] of known) { if (kept < KEEP) break; known.delete(k); kept -= c.v.length }
    return value
  }
}
const read = (l: readonly number[], t: number) => { const q = clamp(t) * (l.length - 1), i = Math.min(l.length - 2, Math.floor(q)); return l.length < 2 ? l[0]! : lerp(l[i]!, l[i + 1]!, q - i) }

const VS = `${HEAD}
layout(location=0) in vec4 aP; layout(location=1) in vec4 aQ; layout(location=2) in vec4 aC; layout(location=3) in float aM;
uniform float uUnit; out vec2 vUV; out vec2 vP; out vec4 vC; out vec2 vS; flat out float vM;
void main(){
  /* nothing gets thinner than a pixel, only fainter */
  float k = max(1.0, uUnit * 0.55 / max(aQ.z, 1e-3)), pad = 1.0 + uUnit * 0.6 / (aQ.z * k);
  vP = aP.xy + aP.zw * k * pad; vUV = aQ.xy * pad; vC = vec4(aC.xyz, aC.w / k); vS = vec2(aQ.z * k, aQ.w); vM = aM;
  gl_Position = vec4(vP / BOARD * 2.0 - 1.0, 0.0, 1.0);
}`
const FS = `${HEAD}
in vec2 vUV; in vec2 vP; in vec4 vC; in vec2 vS; flat in float vM; uniform sampler2D uIds; uniform float uUnit; uniform int uOpen[8]; out vec4 o;
void main(){
  if (vM >= 0.0) {
    float id = texelFetch(uIds, ivec2(clamp(vP, vec2(0.0), BOARD - 1.0)), 0).g * 255.0;
    if (vM > 999.0) { if (abs(id - vM + 1000.0) > 0.5) discard; }
    else if (vM > 299.0) { int n = int(id + 0.5); if (((uOpen[n >> 5] >> (n & 31)) & 1) == 0) discard; }
    else if (id > floor(vM) + 0.5) discard;
  }
  float d = length(vUV), e = uUnit * 0.6 / vS.x, a = vC.w * (1.0 - smoothstep(max(1.0 - vS.y, 0.0) - e, 1.0 + e, d));
  if (a < 0.002) discard;
  o = vec4(vC.xyz * a, a);
}`

/** Holds the touches on the GPU and lays them, in order, over a picture kept in Lab. */
export class Brush {
  private readonly g: Gfx
  private readonly vao: WebGLVertexArrayObject
  private readonly vbo: WebGLBuffer
  private readonly ibo: WebGLBuffer
  private n = 0

  constructor(g: Gfx) {
    this.g = g
    const { gl } = g
    this.vao = gl.createVertexArray()!; this.vbo = gl.createBuffer()!; this.ibo = gl.createBuffer()!
    gl.bindVertexArray(this.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo)
    for (const [loc, size, off] of [[0, 4, 0], [1, 4, 4], [2, 4, 8], [3, 1, 12]] as const) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, VERT * 4, off * 4) }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo)
    gl.bindVertexArray(null)
  }

  load(z: Glaze) {
    const { gl } = this.g
    this.n = z.ni
    gl.bindVertexArray(this.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo)
    gl.bufferData(gl.ARRAY_BUFFER, z.v.subarray(0, Math.max(1, z.nv) * VERT), gl.DYNAMIC_DRAW)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, z.i.subarray(0, Math.max(3, z.ni)), gl.DYNAMIC_DRAW)
    gl.bindVertexArray(null)
    gl.bindBuffer(gl.ARRAY_BUFFER, null)
  }

  draw(into: Target, ids: Tex, open: Int32Array) {
    const { g } = this, { gl } = g
    if (!this.n) return
    g.bind(into)
    gl.enable(gl.BLEND)
    gl.blendEquation(gl.FUNC_ADD)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    g.program('leonardo:glaze', VS, FS).use({ uUnit: 1000 / into.w, uIds: ids, uOpen: open })
    gl.bindVertexArray(this.vao)
    gl.drawElements(gl.TRIANGLES, this.n, gl.UNSIGNED_INT, 0)
    gl.bindVertexArray(null)
    gl.disable(gl.BLEND)
  }
}
