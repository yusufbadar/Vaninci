/**
 * The maps know an outline only to the unit, so a long gentle slope turns into a staircase. The path itself knows it exactly:
 * the last finger's breadth on both sides of every outline is laid once more along the path, each side in the colour that stands beside it.
 */
import type { Composition, Fill } from '../../types.ts'
import type { Gfx, Target, Tex } from '../../gl.ts'
import { COLOR, HEAD } from '../../glsl/common.ts'
import { area } from './clay.ts'

const VS = `${HEAD}
layout(location=0) in vec4 aAB; layout(location=1) in vec2 aBy;
out vec2 p; out float vD; flat out vec2 vIn; flat out float vPart;
void main(){
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0, d = aAB.zw - aAB.xy; d /= max(length(d), 1e-4); vIn = vec2(-d.y, d.x) * aBy.y; vD = c.y * 1.9; vPart = aBy.x;
  p = (c.x < 0.0 ? aAB.xy - d * 0.2 : aAB.zw + d * 0.2) + vIn * vD; gl_Position = vec4(p / BOARD * 2.0 - 1.0, 0.0, 1.0);
}`
/* vD: units inside the region (+) or outside (-). Where something else lies over the outline nothing is touched. */
const FS = `${HEAD}${COLOR}
in vec2 p; in float vD; flat in vec2 vIn; flat in float vPart; uniform sampler2D uModel, uIds; uniform float uUnit; layout(location=0) out vec4 oC; layout(location=1) out vec4 oH;
float part(ivec2 c){ return floor(texelFetch(uIds, clamp(c, ivec2(0), ivec2(999, 799)), 0).g * 255.0 + 0.5); }
float part(vec2 q){ return part(ivec2(q)); }
/* what is painted beside the outline, taken along a little stretch of it: one spot alone would carry the staircase into the new edge. Only spots of that side count, or a dot of the other colour would sit beside every step */
vec3 beside(vec2 q, float is){
  vec2 t = vec2(-vIn.y, vIn.x) * 1.7, away = vIn * (dot(q - p, vIn) > 0.0 ? 1.0 : -1.0); vec4 sum = vec4(0.0);
  for (int i = 0; i < 3; i++) { vec2 x = q + t * float(i - 1) + away * (i == 1 ? 0.0 : 0.5) - 0.5, b = floor(x), f = x - b; for (int j = 0; j < 4; j++) { ivec2 o = ivec2(j & 1, j >> 1), k = clamp(ivec2(b) + o, ivec2(0), ivec2(999, 799)); if (part(k) == is) { vec2 w = mix(1.0 - f, f, vec2(o)); sum += vec4(texelFetch(uModel, k, 0).rgb, 1.0) * (w.x * w.y + 1e-4); } } }
  return sum.w > 0.0 ? sum.rgb / sum.w : textureLod(uModel, q / BOARD, 0.0).rgb;
}
void main(){
  vec2 a = p + vIn * (1.15 - vD), b = p - vIn * (1.15 + vD); if (part(a) != vPart) discard; float own = part(p), other = part(b); vec3 in_ = beside(a, vPart), out_ = beside(b, other);
  if (other == vPart ? own != vPart || distance(in_, out_) < 0.03 : abs(vD) > 0.75 ? (own == vPart) != (vD > 0.0) : own != vPart && own != other) discard;
  float w = clamp(0.55 * uUnit, 0.02, 0.7); oC = vec4(fromLab(mix(out_, in_, smoothstep(-w, w, vD))), 1.0 - smoothstep(0.95, 1.8, abs(vD))); oH = vec4(0.0);
}`

class Knife {
  private data = new Float32Array(6 * 4096)
  private count = 0
  private made: Composition | null = null
  private readonly vao: WebGLVertexArrayObject
  private readonly vbo: WebGLBuffer
  private readonly g: Gfx

  constructor(g: Gfx) {
    this.g = g
    const { gl } = g
    this.vao = gl.createVertexArray()!
    this.vbo = gl.createBuffer()!
    gl.bindVertexArray(this.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo)
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 24, 0); gl.vertexAttribDivisor(0, 1)
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 16); gl.vertexAttribDivisor(1, 1)
    gl.bindVertexArray(null)
  }

  /** One quad for every piece of outline, with the number fields.ts gives its region. */
  private load(c: Composition) {
    let part = 1, n = 0
    const named = new Map<number, number>(), next = () => (part = part >= 240 ? 1 : part + 1)
    const id = (f: Fill) => { if (f.part === undefined) return next(); let k = named.get(f.part); if (k === undefined) named.set(f.part, (k = next())); return k }
    for (const list of [c.fills, c.over]) for (const f of list) {
      const own = id(f)
      if (f.evenOdd && f.paths.length > 1) continue
      for (const p of f.paths) {
        const m = p.length / 2, side = area(p) >= 0 ? 1 : -1
        if ((n + m) * 6 > this.data.length) { const d = new Float32Array(Math.max(this.data.length * 2, (n + m) * 6)); d.set(this.data); this.data = d }
        for (let i = 0, j = m - 1; i < m; j = i++) {
          const x0 = p[j * 2]!, y0 = p[j * 2 + 1]!, x1 = p[i * 2]!, y1 = p[i * 2 + 1]!
          if (Math.abs(x1 - x0) + Math.abs(y1 - y0) < 0.05 || (x0 < 0 && x1 < 0) || (x0 > 1000 && x1 > 1000) || (y0 < 0 && y1 < 0) || (y0 > 800 && y1 > 800)) continue
          this.data.set([x0, y0, x1, y1, own, side], n++ * 6)
        }
      }
    }
    this.count = n
    this.made = c
  }

  cut(into: Target, c: Composition, model: Tex, ids: Tex) {
    const { g } = this, { gl } = g
    gl.bindVertexArray(this.vao)
    if (c !== this.made) {
      this.load(c)
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo)
      gl.bufferData(gl.ARRAY_BUFFER, this.data.subarray(0, this.count * 6), gl.DYNAMIC_DRAW)
    }
    if (this.count) {
      g.bind(into)
      gl.enable(gl.BLEND)
      gl.blendEquation(gl.FUNC_ADD)
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
      g.program('mf:knife', VS, FS).use({ uModel: model, uIds: ids, uUnit: 1000 / into.w })
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.count)
      gl.disable(gl.BLEND)
    }
    gl.bindVertexArray(null)
  }
}

const knives = new WeakMap<Gfx, Knife>()
/** Lay both sides of every outline anew; `model` is the painting in OKLab at board resolution. */
export function knife(g: Gfx, into: Target, c: Composition, model: Tex, ids: Tex) {
  let k = knives.get(g)
  if (!k) knives.set(g, (k = new Knife(g)))
  k.cut(into, c, model, ids)
}
