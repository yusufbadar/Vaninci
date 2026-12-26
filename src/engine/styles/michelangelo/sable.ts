/**
 * The pointed brush that draws his outlines. In the light they are thinner than a pixel, and the raster hits a ribbon that
 * thin only now and then: it falls apart into dots. So every line is given room for more than a pixel here, and each pixel
 * takes on the share of colour that the line really covers of it.
 */
import type { Gfx, Target } from '../../gl.ts'
import type { Path, RGB } from '../../types.ts'
import { HEAD, NOISE } from '../../glsl/common.ts'
import { ramp } from './clay.ts'

const VS = `${HEAD}
layout(location=0) in vec4 aAt; layout(location=1) in vec4 aBy; layout(location=2) in vec3 aColor;
out vec4 vAt; flat out vec3 vBy; flat out vec3 vColor;
void main(){ vAt = vec4(aAt.zw, aBy.x, 0.0); vBy = aBy.yzw; vColor = aColor; gl_Position = vec4(aAt.xy / BOARD * 2.0 - 1.0, 0.0, 1.0); }`
/* the hairs do not press evenly: a line grows a little broader and paler along its way. Its rim is as soft as the brush makes it, or as a pixel is wide */
const FS = `${HEAD}${NOISE}
in vec4 vAt; /* across, half its width, along, in units */ flat in vec3 vBy; /* seed, strength, how much firmer a hair's breadth is drawn */ flat in vec3 vColor; uniform float uUnit; layout(location=0) out vec4 oC; layout(location=1) out vec4 oH;
void main(){
  uint s = uint(vBy.x); float d = abs(vAt.x), h = vAt.y * (0.55 + 0.20 * (vnoise(vec2(vAt.z / 13.0, 0.5), s) - 0.5)), rim = max(1.2 * uUnit, 0.42 * vAt.y);
  float a = max(min(h, d + 0.5 * rim) - max(-h, d - 0.5 * rim), 0.0) / rim * min(1.0, 0.72 + 0.5 * vnoise(vec2(vAt.z / 15.0, 0.5), s + 1u)); if (a < 0.004) discard;
  a = vBy.y * min(1.0, a * mix(vBy.z, 1.0, smoothstep(0.5, 1.6, 2.0 * h / uUnit)));
  oC = vec4(vColor, a); oH = vec4(0.0, 0.0, 0.0, a);
}`

const FLOATS = 11
/** What a line is drawn with: its full width in units where it is pressed fully, how much `firm`er it is where it is thinner than a pixel, and how far it may stray from its path. */
export interface Stroke { pts: Path; press?: Float32Array; width: number; color: RGB; alpha: number; firm?: number; stray?: number }

/** A slow wave between -1 and 1 that is the same whenever the same line is drawn. */
const sway = (s: number, seed: number) => 0.6 * Math.sin(s * 0.041 + seed) + 0.4 * Math.sin(s * 0.093 + seed * 2.7)

class Sable {
  private data = new Float32Array(8192 * FLOATS)
  private index = new Uint32Array(16384)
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
    let at = 0
    for (const [i, size] of [4, 4, 3].entries()) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, FLOATS * 4, at * 4); at += size }
    gl.bindVertexArray(null)
  }

  private strip({ pts: p, press, width, color: [r, g, b], alpha, firm = 1, stray = 0 }: Stroke, unit: number) {
    const n = p.length >> 1
    if (n < 2) return
    if ((this.nv + n * 4) * FLOATS > this.data.length) { const d = new Float32Array(Math.max(this.data.length * 2, (this.nv + n * 4) * FLOATS)); d.set(this.data); this.data = d }
    if (this.ni + n * 6 > this.index.length) { const d = new Uint32Array(Math.max(this.index.length * 2, this.ni + n * 6)); d.set(this.index); this.index = d }
    const d = this.data, seed = Math.floor(Math.abs(p[0]! * 7.3 + p[1]! * 13.7)) % 4096, ring = Math.hypot(p[0]! - p[n * 2 - 2]!, p[1]! - p[n * 2 - 1]!) < 3
    let len = 0
    for (let i = 1; i < n; i++) len += Math.hypot(p[i * 2]! - p[i * 2 - 2]!, p[i * 2 + 1]! - p[i * 2 - 1]!)
    const put = (i: number, tx: number, ty: number, run: number, joined: boolean, past = 0) => {
      const end = ring ? 1 : 0.24 + 0.76 * ramp(0, Math.min(9, len * 0.3), Math.min(run, len - run)), half = Math.max(0.05, (width * (1 + 0.16 * sway(run, seed)) * (press ? press[i]! : 1) * end) / 2), o = stray * sway(run * 0.7, seed + 2), over = past * half * 0.5, x = p[i * 2]! - ty * o + tx * over, y = p[i * 2 + 1]! + tx * o + ty * over, room = half * 0.65 + Math.max(0.6 * unit, half * 0.21) + 0.2 * unit
      for (let side = -1; side < 2; side += 2) {
        const k = this.nv++ * FLOATS
        d[k] = x - ty * side * room; d[k + 1] = y + tx * side * room; d[k + 2] = side * room; d[k + 3] = half
        d[k + 4] = run; d[k + 5] = seed; d[k + 6] = alpha; d[k + 7] = firm; d[k + 8] = r; d[k + 9] = g; d[k + 10] = b
      }
      if (joined) { const q = this.index, v = this.nv; q[this.ni++] = v - 4; q[this.ni++] = v - 3; q[this.ni++] = v - 2; q[this.ni++] = v - 2; q[this.ni++] = v - 3; q[this.ni++] = v - 1 }
    }
    let run = 0, px = 0, py = 0, joined = false
    for (let i = 0; i < n; i++) {
      const last = i === n - 1
      let dx = last ? px : p[i * 2 + 2]! - p[i * 2]!, dy = last ? py : p[i * 2 + 3]! - p[i * 2 + 1]!
      const l = last ? 1 : Math.hypot(dx, dy)
      if (l < 1e-3) continue
      dx /= l; dy /= l
      if (!joined) put(i, dx, dy, run, false)
      else if (px * dx + py * dy < 0.55 && !last) { put(i, px, py, run, true, 1); put(i, dx, dy, run, false, -1) } // round a sharp corner the brush sets out anew
      else { const mx = px + dx, my = py + dy, m = Math.hypot(mx, my) || 1; put(i, mx / m, my / m, run, true) }
      joined = true
      run += last ? 0 : l; px = dx; py = dy
    }
  }

  draw(into: Target, list: readonly Stroke[]) {
    const { g } = this, { gl } = g, unit = 1000 / into.w
    this.nv = this.ni = 0
    for (const s of list) this.strip(s, unit)
    if (!this.ni) return
    gl.bindVertexArray(this.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo)
    gl.bufferData(gl.ARRAY_BUFFER, this.data.subarray(0, this.nv * FLOATS), gl.STREAM_DRAW)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.index.subarray(0, this.ni), gl.STREAM_DRAW)
    g.bind(into)
    g.blendOver()
    g.program('mf:sable', VS, FS).use({ uUnit: unit })
    gl.drawElements(gl.TRIANGLES, this.ni, gl.UNSIGNED_INT, 0)
    gl.disable(gl.BLEND)
    gl.bindVertexArray(null)
  }
}

const brushes = new WeakMap<Gfx, Sable>()
/** Draw thin lines over what is there, the first one lowest. */
export function sable(g: Gfx, into: Target, list: readonly Stroke[]) {
  if (!list.length) return
  let b = brushes.get(g)
  if (!b) brushes.set(g, (b = new Sable(g)))
  b.draw(into, list)
}
