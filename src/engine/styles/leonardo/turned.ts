/**
 * What stands round an upright axis: towers, trunks, cups, candles, vases. The shared relief rises from every edge alike, so it
 * sinks towards the foot of a column as it does towards its sides, and the shade on it becomes a cone. Here such a body gets
 * the relief it would have from the potter's wheel: round across, and leaning only where its outline swells or narrows.
 */
import type { Gfx, Target, Tex } from '../../gl.ts'
import { HEAD } from '../../glsl/common.ts'
import { Material as M, type Box, type Fill, type Kind, type Path, type Scene } from '../../types.ts'
import { across } from './nature.ts'
import { area, boxOf, within } from './sheet.ts'

/** heights at which an outline is measured */
const N = 25
/** what of a thing is round, by its kind: the stuffs, and the least swelling the builder gives it */
const ROUND = new Map<Kind, [mats: number[], bulge: number]>([
  ['castle', [[M.stone, M.wood], 0.3]], ['balloon', [[M.wood], 0.4]], ['tree', [[M.wood], 0.6]], ['conifer', [[M.wood], 0.6]], ['palm', [[M.wood], 0.6]], ['mushroom', [[M.object], 0.7]],
  ['vase', [[M.object], 0.5]], ['cup', [[M.object], 0.5]], ['candle', [[M.object], 0.5]],
])

/** Rows of an outline: where the axis is beside the middle of the box, how far the edge is from it, and how fast both change. */
export interface Body { box: Box; rows: Float32Array; steep: number }
export interface Turned { bodies: Map<Fill, Body>; /** flat strips of shade and shine down one side: our own light does that */ strips: Set<Fill> }

const measured = new WeakMap<Fill, Body | null>()
function bodyOf(f: Fill, kind: Kind): Body | null {
  let b = measured.get(f)
  if (b === undefined) measured.set(f, (b = measure(f.paths, boxOf(f.paths), Math.sqrt(2 * (kind === 'castle' ? 0.9 : f.bulge!)), kind === 'castle' ? 0.5 : 0.8)))
  return b
}
function measure(ps: Path[], box: Box, steep: number, least: number): Body | null {
  if (box.w < 14 || box.h < 22 || box.w > box.h * 4) return null
  // the rim and the foot of a column are rings seen a little from above: their shallow arcs are not a narrowing of it
  const edges = (y: number): [number, number] => { let l = Infinity, r = -Infinity; for (const p of ps) { const e = across(p, y); l = Math.min(l, e[0]); r = Math.max(r, e[1]) } return [l, r] }
  const arc = (from: number, way: number) => { const w = (e: number) => { const [l, r] = edges(from + way * e); return r > l ? r - l : 0 }, deep = Math.min(box.h * 0.3, box.w * 0.13), full = w(deep); for (let e = 1; e < deep; e += 1.5) if (w(e) > full * 0.93) return e; return w(deep * 0.75) > full * 0.93 ? deep : 0 }, top = arc(box.y, 1), low = arc(box.y + box.h, -1)
  const mid = new Float32Array(N), half = new Float32Array(N), rows = new Float32Array(N * 4), cx = box.x + box.w / 2
  let full = 0
  for (let k = 0; k < N; k++) {
    const [l, r] = edges(Math.min(box.y + box.h - Math.max(low, box.h * 0.005), Math.max(box.y + Math.max(top, box.h * 0.005), box.y + (box.h * k) / (N - 1))))
    if (r > l) { mid[k] = (l + r) / 2 - cx; half[k] = (r - l) / 2; full += r - l } else if (k) { mid[k] = mid[k - 1]!; half[k] = half[k - 1]! }
  }
  // a handle or a forked branch is not full from edge to edge; of a crown there may be merlons only
  if (least && Math.abs(area(ps[0]!)) < least * full * (box.h / N)) return null
  // the hand that drew it trembled, the wheel does not
  for (const a of [mid, half]) for (let pass = 0; pass < 2; pass++) { let before = a[0]!; for (let k = 1; k < N - 1; k++) { const here = a[k]!; a[k] = 0.25 * before + 0.5 * here + 0.25 * a[k + 1]!; before = here } }
  const step = box.h / (N - 1)
  for (let k = 0; k < N; k++) { const a = Math.max(0, k - 1), b = Math.min(N - 1, k + 1); rows.set([mid[k]!, half[k]!, (mid[b]! - mid[a]!) / ((b - a) * step), Math.max(-2.5, Math.min(2.5, (half[b]! - half[a]!) / ((b - a) * step)))], k * 4) }
  return { box, rows, steep }
}

const found = new WeakMap<Fill[], Turned>()
/** Which pieces of a picture stand round an axis, and which of them only pretend that a flat wall is round. */
export function turnedOf(scene: Scene, fills: Fill[]): Turned {
  const known = found.get(fills); if (known) return known
  const bodies = new Map<Fill, Body>(), strips = new Set<Fill>(), of = new Map<number, [Fill, Body][]>()
  // a balloon is sewn of many pieces and yet one body
  for (const [i, o] of scene.objects.entries()) if (o.kind === 'balloon') {
    const cloth = fills.filter((f) => f.object === i && f.mat === M.cloth), gores = cloth.filter((f) => (f.bulge ?? 0) > 0.2), one = gores[0]; if (!one) continue
    const box = boxOf(gores.flatMap((f) => f.paths)); let body = measured.get(one)
    if (body === undefined || body?.box.w !== box.w || body.box.h !== box.h || body.box.x !== box.x) measured.set(one, (body = measure(gores.flatMap((f) => f.paths), box, 1.3, 0)))
    if (body) for (const f of cloth) { const b = boxOf(f.paths); if (f.paths.length === 1 && b.w < box.w * 0.35 && b.h > box.h * 0.12 && b.y > box.y + 8 && b.y + b.h < box.y + box.h * 0.6) strips.add(f); else bodies.set(f, body) }
  }
  for (const f of fills) {
    const kind = f.object === undefined ? undefined : scene.objects[f.object]?.kind, [mats, least] = (kind && ROUND.get(kind)) ?? [[], 0]
    if (!mats.includes(f.mat)) continue
    const mine = of.get(f.object!) ?? [], b = boxOf(f.paths), on = mine.findLast(([, q]) => within(b, q.box, 7) && b.w * b.h < q.box.w * q.box.h * 0.96)
    if (on) {
      const { box } = on[1], tall = b.h > box.h * 0.55, slim = b.w < box.w * 0.62, flat = (f.bulge ?? 0) < 0.3 || f.part !== undefined || (kind === 'balloon' && b.w > box.w * 0.8)
      if (flat && slim && (tall || kind !== 'castle')) strips.add(f)
      else if (flat) bodies.set(f, on[1])
      continue
    }
    if ((f.bulge ?? 0) < least || f.paths.length !== 1) continue
    const body = bodyOf(f, kind!); if (!body) continue
    bodies.set(f, body); of.set(f.object!, [...mine, [f, body]])
  }
  const t = { bodies, strips }; found.set(fills, t); return t
}

const TURN_FS = `${HEAD} in vec2 uv; in vec2 p; uniform sampler2D uForm, uGoal, uIds, uRows; out vec4 o;
void main(){
  o = texture(uForm, uv);
  int part = int(texelFetch(uIds, ivec2(clamp(p, vec2(0.0), BOARD - 1.0)), 0).g * 255.0 + 0.5); vec4 a = texelFetch(uRows, ivec2(part, 0), 0); /* top, height, middle, how round */
  if (a.y < 1.0) return;
  float t = clamp((p.y - a.x) / a.y, 0.0, 1.0) * ${(N - 1).toFixed(1)}; int j = int(min(t, ${(N - 2).toFixed(1)}));
  vec4 k = mix(texelFetch(uRows, ivec2(part, j + 1), 0), texelFetch(uRows, ivec2(part, j + 2), 0), t - float(j));
  float r = max(k.y, 1.0), u = clamp((p.x - a.z - k.x) / r, -0.995, 0.995), z = sqrt(1.0 - u * u), whole = texture(uGoal, uv).b;
  /* a new one swells out of the sheet as everything else does */
  float grown = whole > 0.002 ? clamp(o.b / whole, 0.0, 1.0) : 1.0;
  o.xyz = mix(o.xyz, vec3(normalize(vec3(u * a.w, -(k.w + u * k.z) * a.w, z)).xy, a.w * r * z / 100.0), grown);
}`

/** The lathe: keeps the outlines of the round things on the sheet and gives them their relief. */
export class Lathe {
  private readonly g: Gfx
  private readonly table: Tex
  private readonly out: Target
  private readonly rows = new Float32Array(256 * (N + 1) * 4)
  private used = false
  constructor(g: Gfx) { this.g = g; this.table = g.texture(256, N + 1, 'rgba16f', { nearest: true }); this.out = g.target(250, 200, ['rgba16f']) }
  /** `regions` as they are numbered in the picture. */
  load(regions: readonly { f: Fill; part: number }[], { bodies }: Turned) {
    const { g: { gl }, rows } = this, was = this.used
    this.used = false
    if (was) rows.fill(0)
    for (const { f, part } of regions) {
      const b = bodies.get(f); if (!b) continue
      this.used = true
      rows.set([b.box.y, b.box.h, b.box.x + b.box.w / 2, b.steep], part * 4)
      for (let k = 0; k < N; k++) rows.set(b.rows.subarray(k * 4, k * 4 + 4), ((k + 1) * 256 + part) * 4)
    }
    if (!was && !this.used) return
    gl.bindTexture(gl.TEXTURE_2D, this.table.id); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, N + 1, gl.RGBA, gl.FLOAT, rows)
  }
  /** The relief `form`, on its way to `goal`, with the round things turned. */
  spin(form: Tex, goal: Tex, ids: Tex): Tex {
    if (!this.used && !this.g.rehearses) return form
    this.g.quad(this.g.pass('leonardo:turned', TURN_FS), this.out, { uForm: form, uGoal: goal, uIds: ids, uRows: this.table })
    return this.out.tex[0]!
  }
}
