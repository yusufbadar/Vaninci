/**
 * Windows as his buildings have them: not a pane stuck on the wall, but an opening with a frame of grey stone round it, a lintel that
 * throws a shadow, a sill to stand on, and the thickness of the wall to be seen inside. One that was drawn on the roof gets a dormer.
 */
import { type Composition, type Line, type Path, type RGB, type Scene } from '../../types.ts'
import { fromLab, hex, mix, toLab } from '../../color.ts'
import { type P, type Shaped, Material, boxOf, holds, mid } from './clay.ts'

const PALE = hex('#cbc3ab'), STONE = hex('#aaa28c'), DUSK = hex('#756c59'), DEEP = hex('#40352a'), INK: RGB = [0.24, 0.16, 0.10], NIGHT = hex('#2a3148')

/** The corners in order, set nearly upright: masons work with a plumb line, whatever the hand did. */
function corners(p: Path): [P, P, P, P] {
  const q = [0, 1, 2, 3].map((i): P => [p[i * 2]!, p[i * 2 + 1]!]), top = (f: (v: P) => number) => q.reduce((a, b) => (f(b) > f(a) ? b : a)), b = boxOf(p), set = (v: P, x: number, y: number): P => mid(v, [x, y], 0.75)
  return [set(top(([x, y]) => -x - y), b.x, b.y), set(top(([x, y]) => x - y), b.x + b.w, b.y), set(top(([x, y]) => x + y), b.x + b.w, b.y + b.h), set(top(([x, y]) => y - x), b.x, b.y + b.h)]
}

/** The windows of every house, set into its walls; the lines of the old ones go with them. */
export function casements(scene: Scene, fills: Shaped[], lines: Composition['lines']): { fills: Shaped[]; lines: Line[] } {
  const gone: { object: number; x0: number; y0: number; x1: number; y1: number }[] = [], ink: Line[] = [], night = scene.night, sun = scene.key[0] > 0 ? 1 : -1, tone = (c: RGB, k = 0): RGB => { const v = toLab(night > 0 ? mix(c, NIGHT, night * 0.62) : c); return fromLab([v[0] + k, v[1], v[2]]) }
  const out: Shaped[] = []
  for (let k = 0; k < fills.length; k++) {
    const f = fills[k]!, next = fills[k + 1], i = f.object ?? -1, small = (g: Shaped | undefined): g is Shaped => !!g && g.object === i && g.paths.length === 1 && g.paths[0]!.length === 8 && !g.as
    const b = scene.objects[i]?.kind === 'house' && small(f) && f.mat === Material.wood ? boxOf(f.paths[0]!) : null
    if (!b || !small(next) || next.mat !== Material.object || !fits(boxOf(next.paths[0]!), b) || b.w < 17 || b.h < 17 || doorway(fills, f, b)) { out.push(f); continue }
    const [a, z, y, x] = corners(f.paths[0]!), on = (u: number, v: number): P => mid(mid(a, z, u), mid(x, y, u), v), quad = (u0: number, v0: number, u1: number, v1: number): Path => Float32Array.from([...on(u0, v0), ...on(u1, v0), ...on(u1, v1), ...on(u0, v1)]), poly = (...p: P[]): Path => Float32Array.from(p.flat())
    // shutters, laid just before it, are not of his time
    let left = b.x, right = b.x + b.w
    for (;;) { const s = out[out.length - 1]; if (!small(s) || s.mat !== Material.wood) break; const q = boxOf(s.paths[0]!); if (q.w > b.w || Math.abs(q.y + q.h / 2 - b.y - b.h / 2) > b.h * 0.4 || q.h > b.h * 1.3 || (Math.abs(q.x + q.w - b.x) > b.w * 0.5 && Math.abs(q.x - b.x - b.w) > b.w * 0.5)) break; left = Math.min(left, q.x); right = Math.max(right, q.x + q.w); out.pop() }
    let pane = next, last = k + 1
    while (small(fills[last + 1]) && fills[last + 1]!.mat === Material.object && fits(boxOf(fills[last + 1]!.paths[0]!), b)) last++
    const own = fills.filter((g) => g.object === i && g.paths.length === 1), cx = b.x + b.w / 2, cy = b.y + b.h / 2, wall = own.filter((g) => g.mat === Material.wall && boxOf(g.paths[0]!).h > b.h * 1.2 && holds(g.paths[0]!, cx, cy)).pop(), roof = own.filter((g) => g.mat === Material.wood && boxOf(g.paths[0]!).w > b.w * 1.8 && holds(g.paths[0]!, cx, cy)).pop()
    const lay = (paths: Path[], color: RGB, mat: Shaped['mat'] = Material.stone, more: Partial<Shaped> = {}) => out.push({ type: 'fill', object: i, paths, color, mat, detail: 0.85, ...more }), line = (p: Path, width: number, alpha = 1, closed = true) => ink.push({ pts: closed ? Float32Array.of(...p, p[0]!, p[1]!) : p, width, alpha, color: INK, role: 'detail', object: i })
    const dormer = !!roof && (!wall || fills.indexOf(roof) > fills.indexOf(wall)), room = dormer ? 1 : Math.min(1, spare(fills, f, b) / (0.20 * b.w)), w = dormer ? 0.17 : 0.20 * room, h = (w * b.w) / b.h, lee = sun > 0 ? 0 : 1, t = Math.max(1.4, Math.min(2.4, b.w * 0.05))
    if (dormer) {
      // front, two slopes and the cheek turned from the light; its foot disappears in the tiles
      const face = (wall ?? own.find((g) => g.mat === Material.wall && boxOf(g.paths[0]!).w > b.w * 2))?.color ?? STONE, slate = toLab(roof.color), u0 = -0.34, u1 = 1.34, v1 = 1 + h * 1.5, brow = -h * 1.3, peak = brow - 0.62 * (b.w / b.h), e = 0.20, far = sun > 0 ? [u0 - 0.55, u0] as const : [u1, u1 + 0.55] as const
      lay([poly(on(far[0] - 0.12 * sun, v1 + 0.10), on(far[1], v1 + 0.16), on(far[1], brow + 0.12), on(far[0] + 0.30 * sun, brow + 0.42))], fromLab([slate[0] - 0.20, slate[1], slate[2] * 0.8]), Material.wood)
      lay([poly(on(u0, brow), on(0.5, peak + 0.06), on(u1, brow), on(u1, v1), on(u0, v1))], mix(face, PALE, 0.25), Material.wall)
      lay([poly(on(0.5, peak - 0.10), on(0.5, peak + 0.13), on(u0 - e, brow + 0.20), on(u0 - e, brow - 0.02))], fromLab([slate[0] + (lee === 0 ? -0.15 : 0.07), slate[1], slate[2]]), Material.wood)
      lay([poly(on(0.5, peak - 0.10), on(u1 + e, brow - 0.02), on(u1 + e, brow + 0.20), on(0.5, peak + 0.13))], fromLab([slate[0] + (lee === 1 ? -0.15 : 0.07), slate[1], slate[2]]), Material.wood)
      line(poly(on(u0 - e, brow + 0.20), on(u0 - e, brow - 0.02), on(0.5, peak - 0.10), on(u1 + e, brow - 0.02), on(u1 + e, brow + 0.20)), t, 0.8, false); line(poly(on(u0, brow + 0.14), on(u0, v1)), t * 0.8, 0.6, false); line(poly(on(u1, brow + 0.14), on(u1, v1)), t * 0.8, 0.6, false)
      gone.push({ object: i, x0: on(u0 - e, 0)[0], y0: on(0, peak)[1], x1: on(u1 + e, 0)[0], y1: on(0, v1)[1] })
    } else {
      // what lintel, jamb and sill throw on the wall, away from the light
      const shade = wall ? toLab(wall.color) : [0.4, 0.02, 0.05] as RGB, d = -sun * w * 0.9
      lay([quad(-w + d * (sun > 0 ? 1 : 0), -h * 1.2, 1 + w + d * (sun > 0 ? 0 : 1), 1 + h * 2.3)], fromLab([shade[0] - 0.11, shade[1], shade[2] * 0.9]), wall?.mat ?? Material.wall)
    }
    // the four stones of the frame, each with its own light
    lay([poly(on(-w, -h * 0.4), on(0, 0), on(0, 1), on(-w, 1 + h * 0.2))], tone(lee === 0 ? DUSK : PALE)); lay([poly(on(1, 0), on(1 + w, -h * 0.4), on(1 + w, 1 + h * 0.2), on(1, 1))], tone(lee === 1 ? DUSK : PALE))
    if (dormer) lay([poly(on(-w, -h), on(1 + w, -h), on(1 + w * 0.6, 0), on(-w * 0.6, 0))], tone(PALE)); else { lay([quad(-w, -h * 1.1, 1 + w, 0.02)], tone(STONE)); lay([quad(-w * 1.7, -h * 1.8, 1 + w * 1.7, -h * 0.95)], tone(PALE, 0.02)); lay([quad(-w * 1.5, -h * 0.95, 1 + w * 1.5, -h * 0.62)], tone(DUSK, -0.08)) }
    lay([quad(-w * 1.5, 1 - 0.01, 1 + w * 1.5, 1 + h * 0.7)], tone(PALE, 0.03)); lay([quad(-w * 1.35, 1 + h * 0.7, 1 + w * 1.35, 1 + h * 1.25)], tone(DUSK))
    // the opening: dark above and on the side the light comes from, bright where it strikes the thickness of the wall
    const r = 0.17, near: Path = sun > 0 ? poly(on(1 - r, r * 0.9), on(1, 0), on(1, 1), on(1 - r, 1)) : poly(on(0, 0), on(r, r * 0.9), on(r, 1), on(0, 1)), lit: Path = sun > 0 ? poly(on(0, 0), on(r, r * 0.9), on(r, 1), on(0, 1)) : poly(on(1 - r, r * 0.9), on(1, 0), on(1, 1), on(1 - r, 1))
    const lamp = night > 0.4 ? mix(pane.color, hex('#5a2c10'), 0.45) : null; lay([quad(0, 0, 1, 1)], lamp ? mix(lamp, DEEP, 0.45) : tone(DEEP, -0.02), Material.object); pane = { ...pane, paths: [quad(r, r * 0.9, 1 - r, 1)], color: night > 0.4 ? pane.color : mix(pane.color, hex('#231a14'), 0.55), color2: undefined, grad: undefined }
    out.push(pane); lay([lit], lamp ?? tone(STONE, 0.02)); lay([near], lamp ? mix(lamp, DEEP, 0.3) : tone(DEEP, 0.05))
    if (b.w > 26) { const g = tone(hex('#8d7f66')); lay([quad(0.5 - 0.035, r * 0.9, 0.5 + 0.035, 1), quad(r, 0.50 - 0.028, 1 - r, 0.50 + 0.028)], g, Material.wood) }
    line(quad(-w, dormer ? -h : -h * 1.1, 1 + w, 1), t * 0.8, 0.55); line(quad(0, 0, 1, 1), t, 0.9); if (!dormer) line(quad(-w * 1.7, -h * 1.8, 1 + w * 1.7, -h * 0.95), t * 0.8, 0.6); line(quad(-w * 1.5, 1, 1 + w * 1.5, 1 + h * 0.7), t * 0.8, 0.6)
    gone.push({ object: i, x0: left, y0: b.y, x1: right, y1: b.y + b.h })
    k = last
  }
  if (!gone.length) return { fills, lines: [...lines] }
  const inside = (l: Line) => gone.some((g) => { if (g.object !== l.object) return false; const b = boxOf(l.pts); return b.x > g.x0 - 7 && b.y > g.y0 - 9 && b.x + b.w < g.x1 + 7 && b.y + b.h < g.y1 + 9 })
  return { fills: out, lines: [...lines.filter((l) => l.role === 'ink' || !inside(l)), ...ink] }
}
type Box = ReturnType<typeof boxOf>
/** A door has its foot where the wall has its own. */
const doorway = (fills: readonly Shaped[], f: Shaped, b: Box) => b.h > b.w * 1.15 && fills.some((g) => g.object === f.object && g.mat === Material.wall && g.paths.length === 1 && holds(g.paths[0]!, b.x + b.w / 2, b.y + b.h * 0.3) && ((q) => q.h > b.h * 1.1 && q.y + q.h - b.y - b.h < Math.max(8, q.h * 0.09))(boxOf(g.paths[0]!)))
/** How broad a frame may be before it touches the next one. */
function spare(fills: readonly Shaped[], f: Shaped, b: Box): number {
  let least = 1e3
  fills.forEach((g, k) => {
    if (g === f || g.object !== f.object || g.mat !== Material.wood || g.paths.length !== 1 || g.paths[0]!.length !== 8 || fills[k + 1]?.mat !== Material.object) return
    const q = boxOf(g.paths[0]!), dx = Math.max(q.x - b.x - b.w, b.x - q.x - q.w), dy = Math.max(q.y - b.y - b.h, b.y - q.y - q.h)
    if (dy < 0 && dx > 0) least = Math.min(least, dx / 4.6); else if (dx < 0 && dy > 0) least = Math.min(least, dy / 4.4)
  })
  return least
}
const fits = (p: { x: number; y: number; w: number; h: number }, q: { x: number; y: number; w: number; h: number }) => p.x > q.x - 2 && p.y > q.y - 2 && p.x + p.w < q.x + q.w + 2 && p.y + p.h < q.y + q.h + 2
