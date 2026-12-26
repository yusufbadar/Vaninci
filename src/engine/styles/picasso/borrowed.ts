/**
 * Things he has no recipe of his own for, now or later. The shared builders know where the legs of a chair or the
 * tiers of a cake go; here each such part becomes one sheet of flat paint in his colours, folded along its own axis,
 * laid over the others with a contour. (After a draft by the builder of the everyday things.)
 */
import { Material, type RGB, type SceneObject } from '../../types.ts'
import { type Axis, type Bounds, type Poly, axis, between, bounds, centre, chance, clamp, inside, key, moved, simplify, size, toward } from './geom.ts'
import { echo, facet, paintOf, strokesOf, weight } from './cuts.ts'
import { beast, bodyOf } from './beasts.ts'
import type { Ladder } from './paintbox.ts'
import { thing } from './plain.ts'
import { type Stage, hex, toLab } from './stage.ts'
import { type Recipe, loose } from './things.ts'

/** What lies round a thing and is no part of it: its shadow, the air, the ground it warms. */
const ROUND = new Set<number>([Material.shadow, Material.ground, Material.field, Material.backdrop, Material.sky, Material.cloud])
/** `on`: boards, stripes and buttons that lie on this part and nowhere else */
export interface Piece { p: Poly; b: Bounds; a: number; c: RGB; L: number; mat: number; family: number; on: Piece[] }

const holds = (o: Bounds, i: Bounds, by: number) => i.x0 >= o.x0 - by && i.x1 <= o.x1 + by && i.y0 >= o.y0 - by && i.y1 <= o.y1 + by
const shared = (a: Bounds, b: Bounds) => { const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0); return w > 0 && h > 0 ? (w * h) / Math.max(a.w * a.h, b.w * b.h, 1) : 0 }

/** The parts of a thing, back to front. */
export function piecesOf(s: Stage, o: SceneObject): Piece[] {
  const at = s.scene.objects.indexOf(o), S = Math.max(o.box.w, o.box.h), out: Piece[] = [], kin: { mat: number; lab: readonly number[] }[] = []
  for (const f of s.base?.alone?.(at) ?? s.base?.fills ?? []) {
    if (f.object !== at || ROUND.has(f.mat)) continue
    for (const q of f.paths) {
      if (q.length < 6) continue
      const b = bounds(q), a = size(q)
      if (b.w > 990 || a < Math.max(14, S * S * 0.0007)) continue
      const p = simplify(q, Math.max(1, Math.hypot(b.w, b.h) * 0.013), true)
      if (p.length < 6) continue
      const lab = toLab(f.color)
      // the builders lay a body and then its lit side a hair smaller: to him that is one sheet, in the colour that shows
      const twin = out.slice(-4).reverse().find((z) => z.mat === f.mat && shared(z.b, b) > (Math.min(b.w, b.h) < S * 0.08 ? 0.5 : 0.8) && a > z.a * 0.5 && a < z.a * 1.6)
      if (twin) { if (a > twin.a) { twin.p = p; twin.b = b; twin.a = a } twin.c = f.color; twin.L = lab[0]; continue }
      // parts of one stuff and nearly one colour get one paint, or a chair would have a leg of every colour
      let family = kin.findIndex((k) => k.mat === f.mat && Math.hypot(k.lab[1]! - lab[1], k.lab[2]! - lab[2]) < 0.05 && Math.abs(k.lab[0]! - lab[0]) < 0.32)
      if (family < 0) family = kin.push({ mat: f.mat, lab }) - 1
      const piece: Piece = { p, b, a, c: f.color, L: lab[0], mat: f.mat, family, on: [] }
      const host = out.slice(-9).reverse().find((z) => a < z.a * 0.8 && holds(z.b, b, S * 0.012) && inside(z.p, b.cx, b.cy))
      if (host && (a > host.a * 0.05 || Math.abs(host.L - lab[0]) > 0.16)) { if (host.on.length < 6) host.on.push(piece) } else if (!host) out.push(piece)
    }
  }
  return out.length > 40 ? out.sort((p, q) => q.a - p.a).slice(0, 40) : out
}

/** His paints for whatever stands in a room or a field. */
const PAINTS = ['#ece9dd', '#d8c9a2', '#cba33f', '#ecbd36', '#c9552f', '#d8423f', '#a8673a', '#6e4226', '#1f1b18', '#1c2b66', '#2f63b4', '#8fbada', '#8fa6bd', '#7d8a93', '#33705a', '#5f9560', '#d98f9b', '#e0ab9b', '#b9b2a5'], LABS = PAINTS.map((q) => toLab(hex(q)))
/** The one that means the same as the builder's colour, though not always the nearest, and never one that is taken. */
function paintFor(s: Stage, c: RGB, k: number, taken: Set<number>): RGB {
  // (at night the builder's colour is dark already: it is held against his paints as they look at night)
  const [L, a, b] = toLab(c), box = s.night > 0.1 ? PAINTS.map((q) => toLab(s.dusk(hex(q)))) : LABS
  let best = 1e9, at = 0
  for (const [i, q] of box.entries()) { const d = (Math.abs(q[0] - L) * 0.55 + Math.hypot(q[1] - a, q[2] - b) * 1.5 + (taken.has(i) ? 0.3 : 0)) * between(k, i, 0.75, 1.3); if (d < best) { best = d; at = i } }
  taken.add(at)
  return s.c(PAINTS[at]!)
}

export const borrowed: Recipe = (s, o, k) => {
  const S = Math.max(o.box.w, o.box.h), all = S < 24 ? [] : piecesOf(s, o)
  // nobody has built it yet, or it is only its own outline: then what was drawn is cut
  if (all.length + all.reduce((n, q) => n + Math.min(2, q.on.length), 0) < 3) return thing(s, o, k)
  // whoever looks at us is an animal. (A wheel is as round as an eye, but nobody has eyes that low.)
  if (!o.parts.wheels && bodyOf(s, o)?.eyes.some((e) => e.cy < o.box.y + o.box.h * 0.7)) return beast(s, o, k)
  const w = weight(S), dyed = o.tint || strokesOf(s, o).some((q) => !q.neutral), taken = new Set<number>(), paints = new Map<number, Ladder>()
  const every = all.flatMap((q) => [q, ...q.on]), mean = new Map<number, number>()
  for (const q of every) if (!mean.has(q.family)) { const mates = every.filter((z) => z.family === q.family); mean.set(q.family, mates.reduce((t, z) => t + z.L * z.a, 0) / mates.reduce((t, z) => t + z.a, 0)) }
  // a fire is red outside, yellow within and nearly white at its heart
  const fire = every.filter((q) => q.mat === Material.light), round = (o: Piece, i: Piece) => o !== i && i.a < o.a * 0.8 && holds(o.b, i.b, S * 0.02), hot = (q: Piece) => { const out = fire.filter((z) => round(z, q)).length; return out > 1 ? '#f3e2a0' : out ? '#ecbd36' : fire.some((z) => round(q, z)) ? '#d8502f' : q.L > 0.86 ? '#f3e2a0' : q.L > 0.6 ? '#ecbd36' : '#e08a2c' }
  const ladderOf = (q: Piece): Ladder => {
    if (q.mat === Material.light) return s.steps(s.flame(hot(q)))
    let l = paints.get(q.family)
    if (!l) paints.set(q.family, (l = s.steps(dyed && !paints.size ? paintOf(s, o, q.c) : dyed ? q.c : paintFor(s, q.c, key(k, 71, q.family), taken))))
    return l
  }
  // what the builders laid darker lies in the shade here too
  const toneOf = (q: Piece, st: Ladder) => { const off = q.L - mean.get(q.family)!; return q.mat === Material.light ? st.main : off < -0.07 ? st.dark : off > 0.07 ? st.light : st.main }
  const most = all.reduce((m, q) => (q.a > m.a ? q : m)), large = all.filter((q) => q.a > S * S * 0.025 && q.mat !== Material.light).sort((p, q) => q.a - p.a)
  // (behind a fire there is the evening: a dark sheet would close the gaps between its tongues)
  if (most.a > S * S * 0.03 && !fire.length) echo(s, most.p, key(k, 60), 0.8)
  for (const [i, q] of all.entries()) {
    const j = key(k, 100 + i), st = ladderOf(q), c = toneOf(q, st), x: Axis = axis(q.p), slim = x.l > x.w * 3.2, line = w * (q.a > S * S * 0.03 ? 1 : 0.75)
    // laid by hand: nothing sits quite where the ruler had it
    const p = S > 110 ? moved(q.p, between(j, 8, -0.006, 0.006) * S, between(j, 9, -0.004, 0.004) * S) : q.p
    if (slim || Math.max(q.b.w, q.b.h) < 34) {
      s.plane(p, c, { key: j, under: st.dark, dir: x.a, rough: 0.5 })
      // a post has a lit side and one in the shade
      if (x.w > 6 && x.l > 40) for (const r of toward(p, x.cx, x.cy, Math.cos(x.a), Math.sin(x.a), x.cx + s.lee * 99, x.cy + 99)) s.plane(r, c === st.dark ? s.black : st.dark, { key: key(j, 2), under: c, dir: x.a, rough: 0.65 })
    } else {
      const f = facet(s, p, c, { k: j, w: 0, steps: { ...st, dark: c === st.dark ? s.black : st.dark }, lean: between(j, 1, -0.45, 0.45), at: centre(p), slip: 0.006, third: q.a > S * S * 0.08 && !q.on.length && chance(j, 3) < 0.6 })
      // one of the large parts is ruled and one is woven, no more, or none would be heard
      const n = large.indexOf(q), on = f[chance(j, 4) < 0.5 ? 0 : 1] ?? null
      if (S > 130 && q.on.length < 3) { if (n === 1) s.stripes(on, x.a + between(j, 5, 0.9, 1.6), S * 0.05, w * 0.55, null, { late: 0.3, taper: 0.4 }); else if (n === 2) s.dots(on, S * 0.075, S * 0.013, s.black) }
    }
    // what lies on it keeps its place and turns against it: light on dark, dark on light
    for (const [m, z] of q.on.entries()) {
      const g = key(j, 20 + m), own = ladderOf(z); let t = toneOf(z, own)
      if (z.mat !== Material.light && Math.abs(toLab(t)[0] - toLab(c)[0]) < 0.1) t = z.family === q.family ? (z.L >= q.L ? st.light : st.dark) : toLab(c)[0] > 0.5 ? own.dark : own.light
      const y = moved(z.p, p[0]! - q.p[0]!, p[1]! - q.p[1]!), r = axis(z.p)
      s.plane(y, t, { key: g, under: c, dir: r.a, rough: 0.6 })
      if (z.a > S * S * 0.012 && r.l < r.w * 4) for (const h of toward(y, ...centre(y), Math.sin(0.3), -Math.cos(0.3), z.b.cx + s.lee * 999, z.b.cy)) s.plane(h, toLab(t)[0] > 0.5 ? s.steps(t).dark : s.steps(t).light, { key: key(g, 1), under: t, dir: r.a + 0.5, rough: 0.7 })
      if (z.a > S * S * 0.004 || Math.abs(toLab(t)[0] - toLab(c)[0]) < 0.2) s.contour(y, line * 0.6, key(g, 2), { gaps: 0.2 })
    }
    s.contour(p, line, key(j, 7), { gaps: 0.06 })
  }
  loose(s, o, clamp(w * 0.75, 2.4, 7))
}
