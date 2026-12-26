/**
 * Things and animals of the shared builders in his blue years. What they bring is finished like a toy: glints, claws,
 * sprinkles, dripping icing. He gives an animal three planes, a line that opens where the light falls, and a dark hollow
 * for an eye; a table is as brown as the one guitar, and a fire is a small dull ochre thing, pale only at its heart.
 */
import { BEASTS } from '../../beasts.ts'
import { Material, type RGB, type SceneObject } from '../../types.ts'
import { type Body, bodyOf } from './beasts.ts'
import { type Piece, piecesOf } from './borrowed.ts'
import { type Dusk, cast, night } from './evening.ts'
import { type Bounds, type Poly, axis, bounds, chance, choose, clamp, curve, hull, inside, key, length, lerp, oval, resample, scaled, simplify, toward, within } from './geom.ts'
import { dab } from './quiet.ts'
import { fromLab, hex, mix, shade, toLab } from './stage.ts'

const DARK = hex('#0c2230'), FAR = hex('#17384c')
const holds = (o: Bounds, i: Bounds, by = 2) => i.x0 >= o.x0 - by && i.x1 <= o.x1 + by && i.y0 >= o.y0 - by && i.y1 <= o.y1 + by
const closed = (p: Poly): Poly => [...p, p[0]!, p[1]!]

/** The outline of `p` where nothing in `others` covers it, in runs. The rest of it lies inside the animal and needs no line. */
export function open(p: Poly, others: Poly[]): Poly[] {
  const ring = closed(p), q = resample(ring, Math.max(1, length(ring) / 56)), n = (q.length >> 1) - 1, free: boolean[] = [], runs: Poly[] = []
  for (let i = 0; i < n; i++) free.push(!others.some((o) => inside(o, q[i * 2]!, q[i * 2 + 1]!)))
  if (free.every(Boolean)) return [closed(p)]
  let from = 0
  while (from < n && !(free[from] && !free[(from + n - 1) % n])) from++
  if (from === n) return []
  for (let i = 0, run: Poly = []; i <= n; i++) { const j = (from + i) % n; if (i < n && free[j]) run.push(q[j * 2]!, q[j * 2 + 1]!); else { if (run.length > 5) runs.push(run); run = [] } }
  return runs
}

const COATS: Record<string, string[]> = { bear: ['#6d675c', '#64706f'], elephant: ['#6d8389', '#76857f'], cow: ['#8d9a90', '#7b7263', '#8a9c9f'], horse: ['#82938f', '#736a5e', '#6a8289'], rabbit: ['#7f8e8d', '#7b776a'], duck: ['#b3baa8', '#9aa9a4'], snail: ['#87937f', '#8d8a74'] }

/** Is there an animal in it that can be painted this way? */
export const lives = (s: Dusk, o: SceneObject): Body | null => { if (!BEASTS.has(o.kind) && o.kind !== 'duck' && o.kind !== 'snail') return null; const b = bodyOf(s, o); return b && b.S > 40 && b.parts.some((q) => q.job === 'torso') ? b : null }

export function animal(s: Dusk, o: SceneObject, k: number, body: Body) {
  const { parts, S } = body, torso = parts.find((q) => q.job === 'torso')!, skull = parts.find((q) => q.job === 'skull'), eyes = body.eyes.filter((q) => !skull || holds(skull.b, q, S * 0.03)).slice(0, 2), floor = Math.max(...parts.map((q) => q.b.y1)), e = s.lee, own = o.tint ?? o.strokes.map((i) => s.scene.strokes[i]!).find((q) => !q.neutral)?.color
  const coat = own ? mix(s.tint(own), hex('#8fa0a0'), 0.35) : night(s, hex(choose(k, 1, COATS[o.kind] ?? ['#7f9294', '#80786a']))), low = mix(shade(coat, -0.13), hex('#2f5a6a'), 0.35), dark = mix(shade(coat, -0.24), FAR, 0.4), w = clamp(S * 0.0115, 1.6, 6), V = s.volume()
  const stands = (b: Bounds) => b.y1 > floor - S * 0.09 && b.h > S * 0.12 && b.h > b.w * 0.8, shell = o.kind === 'snail' ? parts.filter((q) => q.b.h > q.b.w * 0.65 && q.a > torso.a * 0.3).sort((p, q) => q.a - p.a)[0] : undefined
  for (const q of parts) if (stands(q.b) || q === torso) cast(s, q.b.cx, Math.min(q.b.y1, floor) - 1, q === torso ? q.b.w * 0.7 : Math.max(q.b.w * 0.8, S * 0.05))
  // which of the parts are planes of his: what lies inside another (a haunch, a chest, the inside of an ear, a cheek) is not, unless it is large and dark
  const laid = parts.filter((q) => q === torso || q === skull || q === shell || !parts.some((z) => z !== q && z.a > q.a * 1.15 && holds(z.b, q.b, S * 0.012) && inside(z.p, q.b.cx, q.b.cy)) || (q.L < torso.L - 0.1 && q.a > torso.a * 0.2 && !stands(q.b))).filter((q) => q.a > S * S * 0.004 || q.job === 'ear')
  const forms = laid.map((q) => curve(simplify(q.p, S * 0.008, true), true, 3))
  for (const [i, q] of laid.entries()) {
    const p = forms[i]!, j = key(k, 20 + i), b = q.b, face = q === skull, foot = stands(b) && q !== torso
    const c = q === shell ? night(s, hex(own ? '#8d8a74' : '#74674f')) : q === torso || face || q.job === 'leg' || (shell === torso && q.a > torso.a * 0.2) ? coat : q.job === 'far' ? (foot || b.h < b.w * 0.8 ? low : dark) : q.job === 'ear' ? (q.L < (skull?.L ?? 1) - 0.07 ? low : shade(coat, -0.04)) : q.job === 'tail' ? (q.L > torso.L + 0.06 ? shade(coat, 0.09) : dark) : q.job === 'snout' ? (q.L < (skull?.L ?? 1) - 0.07 ? low : shade(coat, 0.05)) : coat
    s.fill(p, face ? shade(c, 0.03) : c, { mat: Material.object, part: q.job === 'ear' || face ? s.volume() : V, bulge: 0.22, detail: 0.3 })
    // one shade, laid as a plane: under the belly, down the far side of a leg, below the brow
    if (q === torso && q !== shell) for (const r of within(p, [b.x0 - 9, lerp(b.y0, b.y1, 0.6), b.cx, lerp(b.y0, b.y1, 0.74), b.x1 + 9, lerp(b.y0, b.y1, 0.58), b.x1 + 9, b.y1 + 9, b.x0 - 9, b.y1 + 9])) s.fill(r, low, { mat: Material.object, part: V, bulge: 0.2, detail: 0.3 })
    else if (q.job === 'leg' || q === shell || (face && b.w > S * 0.16)) for (const r of toward(p, b.cx + e * b.w * 0.14, b.cy, 0.12 * e, 1, b.cx + e * 999, b.cy)) s.fill(r, q === shell ? shade(c, -0.09) : mix(c, low, face ? 0.6 : 1), { mat: Material.object, part: V, bulge: 0.2, detail: 0.3 })
    if (q === shell) { const R = Math.min(b.w, b.h) * 0.42, d = skull && skull.b.cx < b.cx ? -1 : 1; s.edge(Array.from({ length: 26 }, (_, n) => { const t = n / 25, a = t * 10.5; return [b.cx + d * Math.cos(a) * R * (1 - t * 0.86), b.cy + b.h * 0.03 + Math.sin(a) * R * (1 - t * 0.86)] }).flat(), w * 0.6, { key: key(j, 3), taper: 0.6 }) }
    // the line runs round the whole animal; over its own body the head keeps a thinner one
    const rest = forms.filter((_, n) => n !== i)
    for (const [n, run] of open(p, rest).entries()) {
      const L = length(run), at = chance(key(j, n), 1) * 0.5 + 0.25, m = run.length >> 1, cut = Math.floor(m * at) * 2
      // and once it lets go, where the light is
      if (L > S * 0.55 && cut > 4 && run.length - cut > 12) { s.edge(run.slice(0, cut), w, { key: key(j, n, 1), taper: 0.35 }); s.edge(run.slice(cut + 4), w, { key: key(j, n, 2), taper: 0.35 }) } else s.edge(run, foot ? w * 0.85 : w, { key: key(j, n, 1), taper: L > S * 0.2 ? 0.25 : 0.4 })
    }
    if (face || q.job === 'ear' || q === shell) s.edge(closed(p), w * 0.55, { key: key(j, 2), taper: 0.3, alpha: 0.7 })
  }
  // no pupil and no glint: a shadow under a lid
  const two = eyes.length > 1 && skull, wide = skull ? Math.min(skull.b.w, skull.b.h) : S * 0.1
  for (const [i, q] of eyes.entries()) {
    const r = clamp(Math.min(q.w, q.h) * 0.4, 2, Math.max(3, wide * 0.075)), d = two ? (q.cx < (eyes[0]!.cx + eyes[1]!.cx) / 2 ? -1 : 1) : 0
    if (r > 5) dab(s, q.cx - r * 1.9, q.cy - r * 0.4, q.cx + r * 1.9, q.cy - r * 0.3, r * 2.4, low, key(k, 80 + i), 0.5, 0.6)
    s.fill(oval(q.cx, q.cy, r * 1.35, r * 0.82, d * 0.18), mix(DARK, coat, 0.1), { mat: Material.object, detail: 0.8 })
    if (r > 3.5) s.edge(curve([q.cx - r * 1.9, q.cy + r * 0.15, q.cx, q.cy - r * 1.05, q.cx + r * 1.9, q.cy + r * 0.2]), clamp(r * 0.28, 1.2, 3.4), { key: key(k, 84 + i), taper: 0.5 })
  }
  if (body.muzzle) {
    const { p, b, holes } = body.muzzle, c = mix(coat, night(s, hex('#8b7f74')), 0.55)
    s.fill(p, c, { mat: Material.object, bulge: 0.25, detail: 0.3 }); s.edge(closed(p), w * 0.5, { key: key(k, 87), taper: 0.3, alpha: 0.7 })
    for (const h of holes) s.fill(oval(h.cx, h.cy, Math.max(1.6, h.w * 0.5), Math.max(1.4, h.h * 0.42)), mix(DARK, coat, 0.15), { mat: Material.object, detail: 0.7 })
    s.edge([b.x0 + b.w * 0.2, b.y1 - b.h * 0.2, b.cx, b.y1 - b.h * 0.16, b.x1 - b.w * 0.2, b.y1 - b.h * 0.21], w * 0.45, { key: key(k, 88), taper: 0.5 })
  } else if (two && o.kind !== 'elephant' && o.kind !== 'snail' && wide > 40) {
    const [a, z] = [eyes[0]!, eyes[1]!], x = (a.cx + z.cx) / 2, y = lerp((a.cy + z.cy) / 2, skull.b.y1, 0.46), r = wide * 0.045
    s.fill([x - r * 1.2, y - r * 0.6, x + r * 1.2, y - r * 0.6, x + r * 0.2, y + r], mix(DARK, coat, 0.25), { mat: Material.object, detail: 0.7 })
    s.edge([x, y + r, x, y + r * 2.4], w * 0.35, { key: key(k, 88) }); s.edge([x - r * 2.6, y + r * 2.7, x, y + r * 2.4, x + r * 2.6, y + r * 2.8], w * 0.4, { key: key(k, 89), taper: 0.5 })
  } else if (body.nose && skull && !two) { const n = body.nose, r = clamp(Math.min(n.w, n.h) * 0.4, 1.6, wide * 0.06); s.fill(oval(n.cx, n.cy, r * 1.2, r * 0.85), mix(DARK, coat, 0.2), { mat: Material.object, detail: 0.7 }) }
}

/** What the visitor drew beside the thing (a rope, a leash, grass) stays a line. */
function leftover(s: Dusk, o: SceneObject, forms: Poly[], w: number) {
  const around = forms.map((p) => { const b = bounds(p); return scaled(p, b.cx, b.cy, 1.1) })
  for (const i of o.strokes) {
    const q = s.scene.strokes[i]!
    if (!q.thin || q.tool === 'eraser' || length(q.pts) < 14) continue
    const p = resample(q.pts, length(q.pts) / 12); let off = 0
    for (let n = 0; n < p.length; n += 2) if (!around.some((r) => inside(r, p[n]!, p[n + 1]!))) off++
    if (off > (p.length >> 1) * 0.6) s.edge(simplify(q.pts, 1.6), Math.max(1.3, w), { key: key(q.raw[0]!, q.raw[1]!), taper: 0.35 })
  }
}

/** A plate stays round and a tent stays pointed: only an outline without a real corner is smoothed. */
function eased(p: Poly): Poly {
  const n = p.length >> 1
  if (n < 7) return p
  for (let i = 0; i < n; i++) { const a = ((i + n - 1) % n) * 2, b = i * 2, c = ((i + 1) % n) * 2, x = p[b]! - p[a]!, y = p[b + 1]! - p[a + 1]!, u = p[c]! - p[b]!, v = p[c + 1]! - p[b + 1]!; if (x * u + y * v < 0.45 * Math.hypot(x, y) * Math.hypot(u, v)) return p }
  return curve(p, true, 4)
}
/** Icing without its drips: a band with one lower edge, where most of it ends. */
function wiped(p: Poly): Poly {
  const h = hull(p), b = bounds(p), low: number[] = []
  for (let i = 1; i < p.length; i += 2) if (p[i]! > b.cy) low.push(p[i]!)
  const y = low.sort((q, z) => q - z)[low.length >> 1] ?? b.y1
  return within(h, [b.x0 - 9, b.y0 - 9, b.x1 + 9, b.y0 - 9, b.x1 + 9, y - 2, b.cx, y + b.h * 0.06, b.x0 - 9, y])[0] ?? p
}

/** The brown of the guitar, the one brown thing in those rooms: three steps of it. */
const TIMBER = ['#3b332d', '#52463a', '#67574a'], ICED = new Set<string>(['cake', 'icecream']), FIRE = ['#7d5d38', '#a98450', '#d8c594']
export const quiet = (s: Dusk, o: SceneObject): Piece[] | null => { const S = Math.max(o.box.w, o.box.h); if (S < 24) return null; const all = piecesOf(s, o); return all.length < 3 ? null : all }

export function made(s: Dusk, o: SceneObject, k: number, all: Piece[]) {
  const S = Math.max(o.box.w, o.box.h), e = s.lee, w = clamp(S * 0.0095, 1.5, 4.6), own = o.tint, forms: Poly[] = []
  const wood = all.filter((q) => q.mat === Material.wood), mean = wood.reduce((t, q) => t + q.L * q.a, 0) / Math.max(1, wood.reduce((t, q) => t + q.a, 0))
  const calm = (q: Piece): RGB => {
    if (q.mat === Material.wood && !own) return night(s, hex(TIMBER[q.L > mean + 0.06 ? 2 : q.L < mean - 0.08 ? 0 : 1]!))
    const [L, a, b] = toLab(own ? mix(s.tint(own), q.c, 0.5) : q.c), C = Math.hypot(a, b), much = C > 1e-4 ? Math.min(1, (own ? 0.07 : 0.028) / C) : 1
    return night(s, mix(fromLab([clamp(lerp(0.26, 0.72, L), 0.3, 0.7), a * much, b * much]), hex('#5f8089'), own ? 0.15 : 0.3))
  }
  const fire = all.flatMap((q) => [q, ...q.on]).filter((q) => q.mat === Material.light), F = fire.length ? bounds(fire.flatMap((q) => q.p)) : null, large = !!F && F.h > S * 0.3
  const flame = (q: Piece) => {
    // laid without a line and without an edge: the outer flame melts into the evening
    const p = large ? scaled(q.p, F!.cx, F!.y1, 0.78) : q.p, deep = fire.filter((z) => z !== q && z.a > q.a * 1.25 && holds(z.b, q.b, S * 0.02)).length, c = hex(FIRE[large ? Math.min(2, deep) : 1]!)
    if (q.a < S * S * 0.0016 && large) return
    forms.push(q.p)
    s.fill(simplify(p, S * 0.006, true), c, { to: deep || !large ? shade(c, 0.04) : mix(c, s.behind(q.b.cx, q.b.y0), 0.62), grad: [0, lerp(q.b.y1, q.b.y0, deep ? 0 : 0.35), 0, bounds(p).y0], mat: Material.object, detail: 0.3 })
    if (large && deep === 1 && fire.every((z) => z === q || z.a < q.a || !holds(q.b, z.b, S * 0.02))) { const b = bounds(p); s.fill(simplify(scaled(p, b.cx, b.y1, 0.52), S * 0.006, true), hex(FIRE[2]!), { mat: Material.object, detail: 0.3 }) }
  }
  for (const [i, q] of all.entries()) {
    if (q.mat === Material.light) { flame(q); for (const z of q.on) if (z.mat === Material.light) flame(z); continue }
    const x = axis(q.p), slim = x.l > x.w * 3.2, j = key(k, 30 + i), b = q.b
    // cherries, stones the size of a pea, pegs: he would not have seen them
    if (q.a < S * S * (slim ? 0.0012 : 0.0024)) continue
    const round = length(closed(q.p)) / Math.max(1, length(closed(hull(q.p)))), p = round > 1.14 && ICED.has(o.kind) ? wiped(q.p) : eased(simplify(q.p, S * (round > 1.14 ? 0.03 : 0.008), true))
    if (p.length < 6) continue
    const c = calm(q), part = s.volume()
    forms.push(p)
    s.fill(p, c, { mat: q.mat === Material.wood ? Material.wood : Material.object, part, bulge: slim ? 0.15 : 0.25, detail: 0.3, flow: slim ? { mode: 'angle', at: [x.a], force: 0.8 } : undefined })
    if (slim ? x.w > 7 : q.a > S * S * 0.02 && b.h > S * 0.12) for (const r of slim ? toward(p, x.cx, x.cy, Math.cos(x.a), Math.sin(x.a), x.cx + e * 99, x.cy + 40) : toward(p, b.cx + e * b.w * 0.16, b.cy, 0.1 * e, 1, b.cx + e * 999, b.cy)) s.fill(r, mix(shade(c, -0.08), hex('#2a4c5a'), 0.22), { mat: Material.object, part, bulge: 0.15, detail: 0.3 })
    // of what lies on it only what is large and really another thing: a door, a band, not a stripe on a candle
    if (!slim) for (const z of q.on) if (z.mat === Material.light) flame(z); else if (z.a > q.a * 0.09 && Math.abs(z.L - q.L) > 0.13 && q.on.filter((r) => r.family === z.family).length < 3) { const r = simplify(z.p, S * 0.02, true); if (r.length >= 6) { s.fill(r, calm(z), { mat: Material.object, part, bulge: 0.15, detail: 0.3 }); s.edge(closed(r), w * 0.5, { key: key(j, z.family), taper: 0.3, alpha: 0.7 }) } }
    s.edge(closed(p), slim || Math.min(b.w, b.h) < 20 ? clamp(w * 0.62, 1.3, 2.6) : w, { key: j, taper: 0.12 })
  }
  leftover(s, o, forms, w * 0.6)
}
