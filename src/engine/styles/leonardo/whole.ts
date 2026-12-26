/**
 * One light over a whole creature. The engine swells every piece by itself, so that a body made of pieces would turn from
 * light to dark in each of them, belt after belt. His light turns once and softly: here the outline of all the pieces of a
 * thing together is swollen, and what a single piece says is only heard within narrow limits (oil.ts).
 */
import type { Gfx, Target, Tex } from '../../gl.ts'
import { HEAD } from '../../glsl/common.ts'

/** Which thing covers a place, 0 for none (touches.ts writes it beside the parts). */
const WHO_FS = `${HEAD} in vec2 uv; in vec2 p; uniform sampler2D uIds, uPart; out vec4 o;
void main(){ vec4 d = texelFetch(uIds, ivec2(clamp(p, vec2(0.0), BOARD - 1.0)), 0); o = vec4(d.g > 0.002 ? texelFetch(uPart, ivec2(int(d.g * 255.0 + 0.5), 3), 0).z : 0.0, 0.0, 0.0, 1.0); }`
/** One step towards height squared, laplacian = -4, nothing outside the thing; but the edge of the picture only cuts it off, there it goes on. Kept divided by 64, as in fields.ts. */
const SWELL_FS = `${HEAD} in vec2 uv; uniform sampler2D uWho, uT; uniform vec2 uTexel; uniform float uCell; out vec4 o;
void main(){
  float me = texture(uWho, uv).r, s = 0.0; if (me < 0.5) { o = vec4(0.0); return; } vec2 e[4] = vec2[4](vec2(1, 0), vec2(-1, 0), vec2(0, 1), vec2(0, -1));
  for (int i = 0; i < 4; i++) { vec2 q = uv + e[i] * uTexel; if (min(min(q.x, q.y), min(1.0 - q.x, 1.0 - q.y)) < 0.0) q = uv; s += step(abs(texture(uWho, q).r - me), 0.4) * texture(uT, q).r; }
  o = vec4(0.25 * s + uCell * uCell / 64.0, 0.0, 0.0, 1.0);
}`
/** xy: which way it looks, z: how high it stands, w: covered. */
const TURN_FS = `${HEAD} in vec2 uv; uniform sampler2D uWho, uT; uniform vec2 uTexel; uniform float uCell; out vec4 o;
float high(vec2 q){ return 8.0 * sqrt(max(texture(uT, q).r, 0.0)); }
void main(){ vec2 q = clamp(uv, 1.5 * uTexel, 1.0 - 1.5 * uTexel), g = vec2(high(q + vec2(uTexel.x, 0.0)) - high(q - vec2(uTexel.x, 0.0)), high(q + vec2(0.0, uTexel.y)) - high(q - vec2(0.0, uTexel.y))) / (2.0 * uCell); o = vec4(-g, high(uv), step(0.5, texture(uWho, uv).r)); }`

export interface Whole { who: Target; turn: Target; at: { cell: number; steps: number; a: Target; b: Target }[] }
export const wholeOf = (g: Gfx): Whole => ({
  who: g.target(250, 200, [{ format: 'r16f', nearest: true }]), turn: g.target(250, 200, ['rgba16f']),
  // coarse first: what is far from any edge would otherwise take hundreds of steps
  at: ([[16, 26], [8, 10], [4, 6]] as const).map(([cell, steps]) => ({ cell, steps, a: g.target(Math.round(1000 / cell), 800 / cell, ['r16f']), b: g.target(Math.round(1000 / cell), 800 / cell, ['r16f']) })),
})

export function swell(g: Gfx, of: Whole, ids: Tex, part: Tex): Tex {
  g.quad(g.pass('leonardo:who', WHO_FS), of.who, { uIds: ids, uPart: part })
  const step = g.pass('leonardo:swell', SWELL_FS), who = of.who.tex[0]!; let from: Tex | null = null
  for (const l of of.at) for (let i = 0; i < l.steps; i++) {
    if (!from) { g.bind(l.b); g.gl.clearColor(0, 0, 0, 0); g.gl.clear(g.gl.COLOR_BUFFER_BIT); from = l.b.tex[0]! }
    const to: Target = from === l.a.tex[0] ? l.b : l.a
    g.quad(step, to, { uWho: who, uT: from, uTexel: [l.cell / 1000, l.cell / 800], uCell: l.cell }); from = to.tex[0]!
  }
  g.quad(g.pass('leonardo:turn', TURN_FS), of.turn, { uWho: who, uT: from!, uTexel: [4 / 1000, 4 / 800], uCell: 4 })
  return of.turn.tex[0]!
}
