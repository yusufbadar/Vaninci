/**
 * What lives by the pond: the duck, swimming or on its feet, and the snail. See menagerie.ts for the grid and the shared paint.
 *
 * Nothing has to be named; what the recogniser does say goes first:
 *   duck   bill, beak, head, eye, body, wing, tail, leg, foot, water
 *   snail  shell, head, eye, tentacle, body, mouth, tail
 */
import { mix, shade } from '../color.ts'
import type { Easel } from '../compose.ts'
import { box, curve, ellipse, path } from '../shapes.ts'
import { Material, type Box, type CleanStroke, type Flow, type Path, type RGB, type SceneObject } from '../types.ts'
import { stand } from './animals.ts'
import { at, blob, clamp, crayon, frame, into, lerp, mid, ribbon, shadeSide, strokesOf, sweep, turnRight, weigh } from './beings.ts'
import { SMALL, asDrawn, cx, cy, extras, facedSoFar, fur, gem, gridOf, grown, heart, hideOf, kin, lot, ringsOf, runs, settle, type Fur, type Grid, type Hide } from './menagerie.ts'
import { stream } from './plain.ts'

/** The largest discs that fit into a form, each deeper than what lies round it. */
function discs(g: Grid, least: number): { x: number; y: number; r: number }[] {
  const out: { x: number; y: number; r: number }[] = [], w = g.w
  for (let j = 2; j < g.h - 2; j++) for (let i = 2; i < w - 2; i++) { const k = j * w + i, d = g.deep[k]!; if (d < least) continue; if (g.deep[k - 1]! > d || g.deep[k + 1]! > d || g.deep[k - w]! > d || g.deep[k + w]! > d || g.deep[k - w - 1]! > d || g.deep[k - w + 1]! > d || g.deep[k + w - 1]! > d || g.deep[k + w + 1]! > d) continue; out.push({ x: i, y: j, r: d }) }
  return out
}
const named = (strokes: CleanStroke[], ...roles: string[]) => strokes.filter((s) => roles.includes(s.role))
const line = (h: Hide, p: Path, width: number, color: RGB, w: (k: number) => number = (k) => 0.3 + 0.7 * Math.sin(Math.PI * k)) => h.pen.own({ pts: p, press: weigh(p, w), width, color, object: h.i, role: 'detail' })

/* ------------------------------------------------------------------ the duck, read */

export interface Duck { F: number; hx: number; hy: number; r: number; /** the tip of the bill, and how wide it gapes there */ bill: [number, number]; gape: number; body: Box; tail: [number, number] | null; feet: [number, number][]; wing: Box | null; afloat: boolean; eye: [number, number] | null; mine: Set<CleanStroke>; waves: CleanStroke[] }
const CLEAR = 0.45, OPEN = 0.8, GAIN = 1.25
/** How far the bill gapes, in radii of the head: only when two tips stand out one above the other, with air between them. */
function opened(g: Grid, hu: number, hv: number, R: number, F: number, out: number): number {
  let parted = 0, wide = 0
  for (let d = Math.ceil(R * 1.12); d <= out * R + 2; d++) {
    const i = Math.round(hu + F * d); if (i < 0 || i >= g.w) break
    // both tips are thin: under a bill held low the breast goes on downwards
    const lies = runs(g, i, true).filter(([a, z]) => z > hv - R * 1.3 && a < hv + R * 1.4 && z < hv + R * 1.7 && z - a < R); let air = 0
    for (let k = 1; k < lies.length; k++) air = Math.max(air, lies[k]![0] - lies[k - 1]![1] - 1)
    if (air > 0 && air < R * 1.6) { parted++; wide = Math.max(wide, air) }
  }
  return parted > 1 && wide > 1 ? clamp(wide / R, 0.25, 1.4) : 0
}
export function readDuck(o: SceneObject, all: CleanStroke[], trial?: { lean: number }): Duck {
  const so = trial ? { F: 0, before: 0 } : facedSoFar('duck', all, CLEAR, (list, q) => { const t = { lean: 0 }; readDuck({ ...o, box: q }, list, t); return t.lean })
  /* water drawn under it is not part of it */
  const whole = o.box, waves = all.filter((s) => s.role === 'water' || (!s.role && !s.closed && s.box.w > whole.w * 0.24 && s.box.h < whole.h * 0.24 && s.box.h < s.box.w * 0.45 && mid(s)[1] > whole.y + whole.h * 0.66 && (s.prim.type === 'wave' || s.prim.type === 'zigzag' || s.box.x < whole.x + 4 || s.box.x + s.box.w > whole.x + whole.w - 4) && all.length > 2)), flesh = waves.length && waves.length < all.length ? all.filter((s) => !waves.includes(s)) : all
  const bx = flesh === all ? whole : (() => { const q = flesh.map((s) => s.box), x = Math.min(...q.map((z) => z.x)), y = Math.min(...q.map((z) => z.y)); return { x, y, w: Math.max(...q.map((z) => z.x + z.w)) - x, h: Math.max(...q.map((z) => z.y + z.h)) - y } })()
  const b: Box = { x: bx.x, y: bx.y, w: Math.max(bx.w, 1), h: Math.max(bx.h, 1) }, g = gridOf(flesh, b), S = Math.max(b.w, b.h), H = g.h - 6, W = g.w - 6, D = discs(g, 2), most = Math.max(2, ...D.map((d) => d.r)), mine = new Set<CleanStroke>()
  const eyes = flesh.filter((s) => Math.max(s.box.w, s.box.h) < S * 0.09 && (s.closed || s.box.w < s.box.h * 2 + 3) && (!s.role || s.role === 'eye' || s.role === 'pupil')).map((s) => mid(s) as [number, number]), heads = named(flesh, 'head').map((s) => s.box), bills = named(flesh, 'bill', 'beak')
  /* the body: thick and low; the head: whatever is thick above it */
  const trunk = D.slice().sort((p, q) => q.r / most + (q.y / H) * 0.5 - p.r / most - (p.y / H) * 0.5)[0] ?? { x: g.w / 2, y: 3 + H * 0.65, r: Math.max(3, H * 0.2) }
  // a head that widens into the neck is no disc of its own: from every peak down until the sides stop it
  const peaks: { x: number; y: number; r: number }[] = [], crest = new Int16Array(g.w).fill(999); for (let i = 0; i < g.w; i++) for (let j = 0; j < g.h; j++) if (g.on[j * g.w + i]) { crest[i] = j; break }
  for (let i = 3; i < g.w - 3; i++) { const c = crest[i]!; if (c > 900) continue; let peak = true; for (let k = Math.max(0, i - 7); k <= Math.min(g.w - 1, i + 7); k++) if (crest[k]! < c || (crest[k] === c && k < i)) peak = false; if (!peak) continue; let e = i; while (crest[e + 1] === c) e++; const u = (i + e) >> 1; let j = c, d = 0; for (; j < g.h; j++) { const q = g.deep[j * g.w + u]!; if (q < (j - c + 1) * 0.7) break; d = q }
    if (d > 2.2) peaks.push({ x: u, y: c + d, r: d }); else if (c < trunk.y - trunk.r * 1.9) { const q = (S / g.c) * 0.095; peaks.push({ x: u, y: c + q, r: q }) } }
  let head: { x: number; y: number; r: number } | null = null, score = -1
  for (const d of [...D, ...peaks]) {
    if (d.r < Math.max(2.2, trunk.r * 0.2) || d.y > trunk.y - trunk.r * 0.3 || Math.hypot(d.x - trunk.x, d.y - trunk.y) < trunk.r * 0.8) continue
    let v = ((trunk.y - d.y) / H) * 1.5 + clamp(d.r / trunk.r, 0, 1) * 1.2; for (const [x, y] of eyes) if (Math.hypot(x - cx(g, d.x), y - cy(g, d.y)) < d.r * g.c * 1.0) { v += 0.35; break }
    if (v > score) { score = v; head = d }
  }
  const alone = !head || Math.hypot(head.x - trunk.x, head.y - trunk.y) < trunk.r * 0.5, open = alone && trunk.y < 3 + H * 0.5 && trunk.r < H * 0.5 && W > trunk.r * 3.2; if (open) head = trunk
  let hx: number, hy: number, r: number
  if (heads[0]) { [hx, hy] = heart(heads[0]); r = (heads[0].w + heads[0].h) / 4 } else if (head) { hx = cx(g, head.x); hy = cy(g, head.y); r = head.r * g.c } else {
    // only lines so far: the head is at the highest of them
    let k = 0; while (k < g.w * g.h && !g.on[k]) k++; r = S * 0.11; hx = cx(g, k % g.w); hy = cy(g, Math.floor(k / g.w)) + r
  }
  r = clamp(r, S * 0.055, S * 0.3)
  /* the bill: what reaches out sideways from the head without a break */
  const hu = (hx - g.x) / g.c, hv = (hy - g.y) / g.c, R = r / g.c, band = (d: number) => 0.95 + 0.22 * Math.max(0, d / R - 1), reach = (s: number) => { let far = R, gap = 0; for (let d = Math.ceil(R * 0.8); d < R * 5.5 && gap < 3; d++) { const i = Math.round(hu + s * d); if (i < 0 || i >= g.w) break; let any = false; const low = Math.min(g.h - 1, hv + R * band(d) * 0.9); for (let j = Math.max(0, Math.floor(hv - R * band(d))); j <= low && !any; j++) if (g.on[j * g.w + i]) { let z = j; while (z < g.h && g.on[z * g.w + i]) z++; if (d < R * 1.05 || (z - j < R * (d < R * 1.9 ? 2.1 : 1.5) && z < hv + R * 1.65)) any = true; else j = z } if (any) { far = d; gap = 0 } else gap++ } return far / R }
  const right = reach(1), left = reach(-1)
  // the middle of all that lies lower than the head
  let u0 = 1e9, u1 = -1e9; for (let j = Math.ceil(hv + R * 1.4); j < g.h; j++) for (let i = 0; i < g.w; i++) if (g.on[j * g.w + i]) { u0 = Math.min(u0, i); u1 = Math.max(u1, i) }
  const under = u1 < u0 ? trunk.x : (u0 + u1) / 2
  // the tip of a bill has nothing under it; a back or a breast goes on below
  const free = (s: number, far: number) => { const i = Math.round(hu + s * (far * R + 2)); if (i < 0 || i >= g.w) return far; for (let j = Math.ceil(hv); j < g.h; j++) if (g.on[j * g.w + i]) return 1 + (far - 1) * OPEN; return far }
  let v = clamp((free(1, right) - free(-1, left)) * 0.7, -1.2, 1.2) + clamp((hu - (trunk.x + under) / 2) / Math.max(4, W * 0.2), -1, 1) * 0.95; for (const s of bills) v += Math.sign(mid(s)[0] - hx) * 3; for (const s of named(flesh, 'tail')) v -= Math.sign(mid(s)[0] - hx) * 2
  v *= Math.min(1, grown(flesh, b) * GAIN); if (trial) trial.lean = v
  const F = settle(so, v, CLEAR), none: Duck = { F, hx, hy, r, bill: [hx + F * r * 2, hy], gape: 0, body: b, tail: null, feet: [], wing: null, afloat: true, eye: null, mine, waves }; if (trial) return none
  const out = clamp(F > 0 ? right : left, 1, 4.6); let y0 = 1e9, y1 = -1e9, ym = 0, n = 0
  for (let d = Math.floor(out * R) - 2; d <= out * R; d++) { const i = Math.round(hu + F * d); for (let j = Math.max(0, Math.floor(hv - R * band(d))); j <= Math.min(g.h - 1, hv + R * band(d) * 0.9); j++) if (i >= 0 && i < g.w && g.on[j * g.w + i]) { y0 = Math.min(y0, j); y1 = Math.max(y1, j); ym += j; n++ } }
  const said = bills.length ? bills.flatMap((s) => Array.from({ length: s.pts.length / 2 }, (_, k) => [s.pts[k * 2]!, s.pts[k * 2 + 1]!] as [number, number])).sort((p, q) => (q[0] - p[0]) * F)[0]! : null, bill: [number, number] = said ?? (out > 1.25 && n ? [hx + F * out * r, cy(g, ym / n)] : [hx + F * r * 2, hy + r * 0.25]), gape = opened(g, hu, hv, R, F, said ? Math.min(4.6, Math.abs(said[0] - hx) / r) : out)
  /* the body without neck and tail */
  let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; const roof = trunk.y - trunk.r * 1.05
  for (const d of D) if (d.r > trunk.r * 0.42 && d.y > Math.max(roof, hv + R * 0.7)) { a0 = Math.min(a0, d.x - d.r); a1 = Math.max(a1, d.x + d.r); b0 = Math.min(b0, d.y - d.r); b1 = Math.max(b1, d.y + d.r) }
  if (a1 < a0) { a0 = trunk.x - trunk.r; a1 = trunk.x + trunk.r; b0 = trunk.y - trunk.r; b1 = trunk.y + trunk.r }
  else { const walk = (dir: number) => [-0.35, 0, 0.35].map((k) => { const j = Math.round(trunk.y + trunk.r * k); let i = Math.round(trunk.x); while (i + dir > 1 && i + dir < g.w - 2 && g.on[j * g.w + i + dir]) i += dir; return i }).sort((p, q) => p - q)[1]!, front = walk(F); if (F > 0) a1 = Math.max(a1, Math.min(front, a1 + trunk.r * 1.6)); else a0 = Math.min(a0, Math.max(front, a0 - trunk.r * 1.6)) }
  if (D.length && (open || trunk.r < Math.max(H, W) * 0.09)) { const u = F > 0 ? [3, hu + R] : [hu - R, 3 + W]; a0 = u[0]!; a1 = u[1]!; let k0 = 99, k1 = 0; for (let j = Math.floor(3 + H * 0.88); j < g.h; j++) for (let i = 0; i < g.w; i++) if (g.on[j * g.w + i]) { k0 = Math.min(k0, i); k1 = Math.max(k1, i) } b1 = 3 + H * (k1 - k0 < W * 0.25 && hv + R * 3 < 3 + H * 0.78 ? 0.78 : 1); b0 = Math.min(b1 - R * 1.6, hv + R * 1.5) }
  // two legs close together are one stem in the grid: the body ends where the form grows narrow for good
  const wide = (j: number) => { let i0 = -1, i1 = -1; for (let i = 0; i < g.w; i++) if (g.on[j * g.w + i]) { if (i0 < 0) i0 = i; i1 = i } return i0 < 0 ? 0 : i1 - i0 + 1 }; let full = 0, stem = -1
  for (let j = Math.max(0, Math.floor(trunk.y - trunk.r)); j < 3 + H; j++) { const z = wide(j); full = Math.max(full, z); if (z < full * 0.42) { if (stem < 0) stem = j } else stem = -1 }
  const stands = stem > trunk.y && 3 + H - stem > H * 0.12; if (stands) b1 = Math.min(b1, stem)
  if (!D.length) { a0 = 3; a1 = 3 + W; b0 = 3 + H * 0.45; b1 = 3 + H * 0.9 }
  const body: Box = { x: cx(g, a0), y: cy(g, b0), w: Math.max(r * 1.2, (a1 - a0) * g.c), h: Math.max(r, (b1 - b0) * g.c) }, by = body.y + body.h, back = F > 0 ? body.x : body.x + body.w
  /* what reaches out behind, and what stands below */
  let tail: Duck['tail'] = null, far = body.w * 0.04; for (let j = Math.max(0, Math.floor(hv - R)); j < Math.min(g.h, b1 + 1); j++) for (let i = 0; i < g.w; i++) if (g.on[j * g.w + i]) { const x = cx(g, i), y = cy(g, j), d = (back - x) * F + Math.max(0, body.y + body.h * 0.4 - y) * 0.3; if ((back - x) * F > -body.w * 0.12 && d > far) { far = d; tail = [x, y] } }
  const cols: number[] = [], lows: number[] = []; for (let i = 0; i < g.w; i++) { let y = -1; for (let j = Math.ceil(b1 + 2); j < g.h; j++) if (g.on[j * g.w + i]) y = j; if (y >= 0) { cols.push(i); lows.push(y) } }
  const deep = lows.length ? Math.max(...lows) : 0; for (let k = cols.length - 1; k >= 0; k--) if (lows[k]! < b1 + (deep - b1) * 0.4) { cols.splice(k, 1); lows.splice(k, 1) }
  const legs = named(flesh, 'leg', 'foot'), feet: [number, number][] = []
  if (deep - b1 > H * 0.07) for (let k = 0, from = 0; k < cols.length; k++) if (k === cols.length - 1 || cols[k + 1]! - cols[k]! > 3) { const q = lows.slice(from, k + 1), y = Math.max(...q), xm = (cols[from]! + cols[k]!) / 2; if (cols[k]! - cols[from]! < Math.max(11, W * 0.32) && xm > a0 - (a1 - a0) * 0.25 && xm < a1 + (a1 - a0) * 0.25 && y > b1 + (deep - b1) * 0.45 && feet.length < 4) { if (cols[k]! - cols[from]! > 6) for (const u of [0.2, 0.8]) feet.push([cx(g, lerp(cols[from]!, cols[k]!, u)), cy(g, y)]); else feet.push([cx(g, xm), cy(g, y)]) } from = k + 1 }
  if (!feet.length && stands && cols.length) for (const u of [0.2, 0.8]) feet.push([cx(g, lerp(cols[0]!, cols[cols.length - 1]!, u)), cy(g, deep)])
  if (!feet.length) for (const s of legs.slice(0, 2)) feet.push([mid(s)[0], s.box.y + s.box.h])
  /* a wing, where lines were drawn on the body */
  const on = flesh.filter((s) => (s.role === 'wing') || (!s.role && s.box.w < body.w * 0.85 && s.box.h < body.h * 1.1 && s.box.w + s.box.h > body.h * 0.35 && s.box.x > body.x - body.w * 0.05 && s.box.x + s.box.w < body.x + body.w * 1.08 && mid(s)[1] > body.y && s.box.y + s.box.h < by + body.h * 0.06 && s.box.y > hy + r * 0.8)); for (const s of on) mine.add(s)
  const wing = on.length ? box(on.flatMap((s) => [s.box.x, s.box.y, s.box.x + s.box.w, s.box.y + s.box.h])) : null, eye = eyes.filter(([x, y]) => Math.hypot(x - hx, y - hy) < r * 1.1).sort((p, q) => (q[0] - p[0]) * F)[0] ?? null
  return { F, hx, hy, r, bill, gape, body, tail, feet: feet.slice(0, 2), wing, afloat: waves.length > 0 || !feet.length, eye, mine, waves }
}

/* ------------------------------------------------------------------ the duck, painted */

interface Plumage { body: RGB; low: RGB; breast: RGB; head: RGB; headLow: RGB; wing: RGB; wingLow: RGB; mirror: RGB | null; ring: RGB | null; bill: RGB; leg: RGB; tail: RGB }
function plumage(e: Easel, own: RGB | null, fate: number): Plumage {
  const white = mix(e.role('eyeWhite'), e.role('cloud'), 0.5), dim = mix(e.role('cloudShade'), e.role('shadow'), 0.28), horn = mix(e.role('fruit'), e.role('sun'), 0.55), dark = e.role('furShade')
  // a clear yellow ochre, so that the bill stands out from white feathers and from a cloud
  const ochre = mix(e.role('sun'), mix(e.role('fruit'), e.role('fur'), 0.4), 0.42)
  if (own) { const low = mix(shade(own, -0.18), e.role('shadow'), 0.22); return { body: own, low, breast: mix(own, white, 0.28), head: mix(own, white, 0.08), headLow: low, wing: shade(own, -0.05), wingLow: mix(low, e.role('shadow'), 0.15), mirror: null, ring: null, bill: ochre, leg: horn, tail: shade(own, -0.08) } }
  if (fate < 0.55) { const green = mix(e.role('foliageDark'), e.role('waterDeep'), 0.42); return { body: mix(white, e.role('stone'), 0.42), low: mix(dim, dark, 0.3), breast: mix(dark, e.role('fruit'), 0.3), head: shade(mix(green, e.role('foliage'), 0.42), 0.02), headLow: mix(green, e.role('pupil'), 0.45), wing: mix(e.role('stone'), dark, 0.42), wingLow: mix(dark, e.role('shadow'), 0.35), mirror: mix(e.role('waterDeep'), e.role('cloth'), 0.45), ring: white, bill: ochre, leg: horn, tail: mix(dark, e.role('pupil'), 0.5) } }
  if (fate < 0.82) return { body: white, low: dim, breast: white, head: white, headLow: dim, wing: mix(white, e.role('cloudShade'), 0.3), wingLow: mix(dim, e.role('shadow'), 0.12), mirror: null, ring: null, bill: ochre, leg: horn, tail: mix(white, e.role('cloudShade'), 0.25) }
  const tan = mix(e.role('fur'), white, 0.12); return { body: tan, low: mix(dark, tan, 0.25), breast: mix(tan, e.role('petalAlt'), 0.2), head: mix(tan, white, 0.12), headLow: mix(dark, tan, 0.35), wing: mix(e.role('fur'), dark, 0.45), wingLow: mix(dark, e.role('shadow'), 0.2), mirror: mix(e.role('waterDeep'), e.role('cloth'), 0.45), ring: null, bill: mix(ochre, dark, 0.14), leg: horn, tail: mix(e.role('fur'), dark, 0.5) }
}

export function duck(e: Easel, o: SceneObject, i: number) {
  const im = e.scene.imagination, { flesh: list, own } = kin(e, o), fate = lot(e, o), C = plumage(e, own, im < 0.35 ? 0.7 : fate), h = hideOf(e, o, i, own, C.body, C.low), { S } = h
  if (im < 0.12 || !list.length) return asDrawn(e, o, i, h, list)
  const span = Math.max(o.box.w, o.box.h), near = (s: CleanStroke) => list.some((z) => z !== s && s.box.x < z.box.x + z.box.w + span * 0.04 && s.box.x + s.box.w > z.box.x - span * 0.04 && s.box.y < z.box.y + z.box.h + span * 0.04 && s.box.y + s.box.h > z.box.y - span * 0.04), spare = strokesOf(e, o).filter((s) => s.thin && !list.includes(s) && (['water', 'bill', 'beak', 'leg', 'foot', 'eye'].includes(s.role) || (!s.role && s.box.y > o.box.y + 2 && Math.max(s.box.w, s.box.h) < span * 0.3 && near(s)))), wet = [...list, ...spare], Q = readDuck(o, wet), beakInk = spare.filter((s) => s.role !== 'water' && Math.hypot(mid(s)[0] - Q.bill[0], mid(s)[1] - Q.bill[1]) < Q.r * 1.6), horn = crayon(e, beakInk); if (horn) C.bill = horn
  const { F, r } = Q, q = Q.body, L = clamp(q.w / 2, r * 1.15, r * 7), H = clamp(q.h / 2, L * 0.34, L * 0.86), low = q.y + q.h, bodyX = q.x + q.w / 2, f = frame(bodyX, low - H, F * L, H, 0), w = clamp(H * 0.07, 1.8, 6.5), fine = H > 14, pt = (u: number, v: number) => at(f, u, v)
  const land = !Q.afloat, scene = e.scene, sea = scene.mood === 'seascape', lake = !sea && scene.objects.some((z) => z.kind === 'water' && z.box.x < bodyX && z.box.x + z.box.w > bodyX && z.box.y < low + H * 0.4 && z.box.y + z.box.h > low - H), dig = !land && !sea && !lake && scene.mood === 'landscape' && low > e.ground.y + 8 && im > 0.3, swims = !land && (sea || lake || dig), wl = low - H * 0.42
  /* tail and body in one line, the tail turned up */
  const drawn = Q.tail && into(f, ...Q.tail), tu = drawn ? clamp(drawn[0], -1.9, -1.12) : -1.34, tv = drawn ? clamp(drawn[1], -2.1, 0.05) : -0.62, neck = into(f, Q.hx, Q.hy), nu = clamp(neck[0], 0.1, 0.86)
  const hull = blob(f, [nu + 0.1, -0.74, 0.92, -0.42, 1.04, 0.08, 0.9, 0.6, 0.5, 0.94, -0.06, 1.0, -0.56, 0.78, -0.94, 0.26, lerp(-0.94, tu, 0.62), lerp(0.1, tv, 0.62), tu, tv, lerp(-0.8, tu, 0.5), lerp(-0.5, tv, 0.62), -0.62, -0.62, Math.min(0.0, nu - 0.4), -0.76], 5), part = e.part(), along: Flow = { mode: 'contour', force: 0.6 }, on = (p: Path[], c: RGB, z: Fur = {}) => fur(e, p, c, { part, bulge: 0.8, detail: 0.55, flow: along, ...z })
  if (dig) { const w0 = L * 2.5, half = clamp(w0 * 0.13, 12, 60); stream(e, bodyX - L * 1.55, bodyX + L * 1.55, wl - half * 0.26 + H * 0.1, [hull], C.low) } else if (!swims) stand(e, bodyX, land ? Math.max(...Q.feet.map((z) => z[1])) : low, L * 2.1, H * 0.24)
  /* legs with webbed feet, one step apart */
  if (land) {
    const foot = Q.feet.slice().sort((a, b) => (a[0] - b[0]) * S), G = Math.max(...foot.map((z) => z[1])); if (foot.length < 2) foot.push([foot[0]![0] + (foot[0]![0] > bodyX ? -1 : 1) * L * 0.34, G - H * 0.06])
    foot.forEach(([x, y0], k) => {
      const y = lerp(y0, G, 0.7), c = k ? mix(C.leg, C.low, 0.32) : C.leg, d = clamp(H * 0.085, 1.6, 9), u = clamp(into(f, x, y)[0], -0.5, 0.5), top = pt(lerp(u, -0.02, 0.45), 0.8), l = clamp(H * 0.42, 6, 60), knee = [lerp(top[0], x, 0.5) - F * d * 1.2, lerp(top[1], y, 0.52)], shank = turnRight(ribbon(curve([...top, ...knee, x, y - d * 0.6], false, 5), (t) => d * (1.5 - 0.7 * Math.min(1, t * 2)))), web = blob(frame(x, y, F * l, l * 0.34, 0), [-0.2, -0.3, 0.1, -0.62, 0.5, -0.24, 1.0, 0.06, 0.94, 0.3, 0.62, 0.2, 0.52, 0.46, 0.2, 0.24, -0.12, 0.34, -0.28, 0.05], 3)
      fur(e, [shank], c, { to: mix(c, C.low, 0.45), grad: [top[0] - S * d, 0, top[0] + S * d, 0], bulge: 0.8, detail: 0.9 }); h.pen.shape(shank, w * 0.7, h.ink); fur(e, [web], shade(c, 0.03), { to: mix(c, C.low, 0.3), grad: [x, y - l * 0.2, x + F * l, y + l * 0.1], bulge: 0.5, detail: 0.9 }); h.pen.shape(web, w * 0.7, h.ink)
    })
  }
  /* the body: light above and in front, shaded below */
  on([hull], C.body, { to: mix(C.body, C.low, 0.72), grad: [...pt(-S * F * 0.2, -0.8), ...pt(S * F * 0.25, 1.0)] }); h.pen.shape(hull, w, h.ink)
  if (fine) {
    on([blob(f, [-0.5, 0.36, 0.1, 0.52, 0.62, 0.5, 0.74, 0.62, 0.42, 0.88, -0.06, 0.95, -0.5, 0.74, -0.78, 0.4], 4)], mix(C.body, C.low, 0.55), { to: mix(C.body, C.low, 0.92), grad: [...pt(0, 0.4), ...pt(0, 1)] })
    // the tail: dark feathers laid over each other
    on([blob(f, [-0.76, 0.02, lerp(-0.94, tu, 0.62), lerp(0.1, tv, 0.62), tu, tv, lerp(-0.8, tu, 0.5), lerp(-0.5, tv, 0.62), -0.7, -0.5], 4)], C.tail, { to: mix(C.tail, C.low, 0.6), grad: [...pt(-0.8, -0.4), ...pt(-0.95, 0.2)], bulge: 0.6 })
    for (const k of [0.3, 0.62]) line(h, sweep(f, [-0.74, lerp(-0.42, 0.02, k), lerp(-0.74, tu, 0.55), lerp(-0.42, 0.06, k) + tv * 0.36, lerp(-0.74, tu, 0.9), lerp(-0.2, 0.0, k) + tv * 0.76], 5), w * 0.55, mix(h.ink, C.low, 0.3), (t) => 1 - 0.6 * t)
  }
  on([blob(f, [Math.max(nu + 0.02, 0.62), -0.66, 0.92, -0.42, 1.04, 0.08, 0.9, 0.6, 0.62, 0.88, 0.5, 0.5, 0.42, 0.08, nu - 0.2, -0.34], 4)], C.breast, { to: mix(C.breast, C.low, 0.6), grad: [...pt(0.66 - S * F * 0.3, -0.5), ...pt(0.66 + S * F * 0.35, 0.8)] })
  /* the folded wing, in layers */
  const wb = Q.wing, wf = wb && im < 0.999 ? frame(clamp(wb.x + wb.w / 2, bodyX - L * 0.4, bodyX + L * 0.3), clamp(wb.y + wb.h / 2, f.y - H * 0.35, f.y + H * 0.3), F * clamp(wb.w / 2, L * 0.46, L * 0.86), clamp(wb.h / 2, H * 0.36, H * 0.72), 0) : frame(...pt(-0.2, -0.08), F * L * 0.74, H * 0.56, 0), wp = e.part(), lay: Flow = { mode: 'angle', at: [Math.atan2(-0.24 * H, -F * L)], force: 0.85 }
  const wing = blob(wf, [0.86, -0.5, 0.98, -0.06, 0.8, 0.44, 0.4, 0.78, -0.1, 0.8, -0.56, 0.44, -1.18, -0.4, -0.7, -0.52, -0.1, -0.82, 0.46, -0.84], 5)
  fur(e, [wing], C.wing, { to: mix(C.wing, C.wingLow, 0.75), grad: [...at(wf, 0, -0.8), ...at(wf, -0.1, 0.8)], part: wp, bulge: 0.6, detail: 0.6, flow: lay }); h.pen.shape(wing, w * 0.9, h.ink)
  if (fine) {
    fur(e, [blob(wf, [0.0, 0.1, -0.3, 0.02, -0.72, -0.16, -1.1, -0.36, -0.56, 0.4, -0.12, 0.74, 0.3, 0.7, 0.3, 0.36], 4)], mix(C.wing, C.wingLow, 0.7), { to: C.wingLow, grad: [...at(wf, -0.1, 0), ...at(wf, -0.5, 0.6)], part: wp, bulge: 0.5, detail: 0.7, flow: lay })
    if (C.mirror) { fur(e, [blob(wf, [0.34, 0.24, 0.3, 0.62, -0.18, 0.66, -0.4, 0.42, -0.14, 0.2], 3)], mix(C.body, h.pale, 0.6), { part: wp, bulge: 0.4, detail: 0.85 }); fur(e, [blob(wf, [0.26, 0.28, 0.23, 0.56, -0.15, 0.59, -0.31, 0.4, -0.1, 0.25], 3)], shade(C.mirror, 0.07), { to: shade(C.mirror, -0.08), grad: [...at(wf, 0, 0.2), ...at(wf, 0, 0.62)], part: wp, bulge: 0.4, detail: 0.85 }) }
    // small feathers above, long ones behind
    const soft = mix(C.wingLow, h.ink, 0.35); for (const [a, b] of [[0.56, -0.34], [0.26, -0.44], [-0.04, -0.4], [0.62, 0.06], [0.3, -0.06], [0.0, -0.08]] as const) line(h, sweep(wf, [a + 0.13, b - 0.17, a - 0.1, b - 0.02, a + 0.08, b + 0.2], 4), w * 0.5, soft)
    for (const k of [0, 1, 2]) line(h, sweep(wf, [-0.12 - 0.08 * k, 0.6 - 0.24 * k, -0.52 - 0.06 * k, 0.26 - 0.2 * k, -0.94, -0.22 - 0.06 * k], 5), w * 0.6, soft, (t) => 1 - 0.6 * t)
  }
  /* neck and head in one, set on the breast */
  const hf = frame(Q.hx, Q.hy, F * r, r, 0), hp = e.part(), base0 = pt(clamp(nu + 0.02, 0.3, 0.62), -0.12), root0 = pt(clamp(nu - 0.06, 0.22, 0.5), 0.3), close = base0[1] - Q.hy < r * 1.25, base = close ? [lerp(Q.hx, base0[0], 0.5), Q.hy + r * 0.95] : base0, root = close ? [lerp(Q.hx, base0[0], 0.7), Q.hy + r * 1.35] : root0, gapY = base[1] - Q.hy, sway = clamp(gapY * 0.12, 0, r * 0.6), wide = clamp(H * 0.62, r * 0.72, r * (close ? 0.92 : 1.5)), tw = r * clamp(0.82 - (gapY / r) * 0.05, 0.56, 0.82), spine = curve([Q.hx - F * r * 0.12, Q.hy + r * 0.1, Q.hx - F * (r * 0.2 + sway * 0.4), lerp(Q.hy, base[1], 0.34), lerp(Q.hx, base[0], 0.6) + F * sway * 0.5, lerp(Q.hy, base[1], 0.7), ...base, ...root], false, 6), throat = turnRight(ribbon(spine, (t) => lerp(tw, wide, clamp((t - 0.25) / 0.6, 0, 1) ** 1.5) * (t > 0.9 ? 1 - (t - 0.9) * 4 : 1)))
  const n = spine.length / 2, cut = clamp(Math.round(n * (C.ring ? 0.62 : 1)), 3, n), tone = (a: RGB, b: RGB, x: number, d: number): Fur => ({ to: b, grad: [x - S * d * 0.7, Q.hy, x + S * d * 0.95, Q.hy + d * 0.3] })
  fur(e, [throat], C.ring ? C.breast : mix(C.head, C.breast, 0.5), { ...tone(C.body, mix(C.breast, C.low, 0.55), lerp(Q.hx, base[0], 0.6), wide), part: hp, bulge: 0.8, detail: 0.6, flow: { mode: 'angle', at: [Math.PI / 2], force: 0.7 } }); h.pen.over(throat)
  const N = throat.length / 2; h.pen.line(throat.slice(0, Math.floor(N * 0.4) * 2), w * 0.9, h.ink, false); h.pen.line(throat.slice(Math.ceil(N * 0.62) * 2), w * 0.9, h.ink, false)
  const upper = turnRight(ribbon(spine.slice(0, cut * 2), (t) => lerp(tw, wide, clamp(((t * cut) / n - 0.25) / 0.6, 0, 1) ** 1.5) * 1.02))
  if (C.ring) fur(e, [upper], C.head, { ...tone(C.head, C.headLow, Q.hx, r), part: hp, bulge: 0.8, detail: 0.6, flow: { mode: 'angle', at: [Math.PI / 2], force: 0.7 } })
  if (C.ring && r > 5) { const k = Math.min(n - 2, cut - 1), x = spine[k * 2]!, y = spine[k * 2 + 1]!, a = Math.atan2(spine[k * 2 + 3]! - spine[k * 2 - 1]!, spine[k * 2 + 2]! - spine[k * 2 - 2]!), z = lerp(tw, wide, clamp((k / n - 0.25) / 0.6, 0, 1) ** 1.5) * 1.03, band = frame(x, y, clamp(r * 0.12, 1.5, 12), z, a); fur(e, [blob(band, [-1, -1, 0.1, -1.0, 1.4, -0.5, 1.7, 0, 1.4, 0.5, 0.1, 1.0, -1, 1, -0.1, 0.5, 0.3, 0, -0.1, -0.5], 3)], C.ring, { to: mix(C.ring, C.low, 0.5), grad: [x - S * z, y, x + S * z, y], part: hp, bulge: 0.7, detail: 0.8 }) }
  /* the bill, under the cheek; it opens when it was drawn open */
  const [bx, by] = Q.bill, br = at(hf, 0.72, 0.14), len = clamp(Math.hypot(bx - br[0], by - br[1]), r * 0.75, r * 2.3), dir = clamp(Math.atan2(by - br[1], (bx - br[0]) * F), -0.5, 0.75), turn = (d: number) => frame(br[0], br[1], len, r * 0.62 * F, F > 0 ? d : Math.PI - d), wideOpen = Q.gape ? clamp(Q.gape * 0.4, 0.14, 0.42) : 0, dusk = mix(shade(C.bill, -0.14), e.role('furShade'), 0.22), bp = e.part()
  const nether = blob(turn(dir + wideOpen + 0.03), [-0.1, 0.0, 0.4, 0.12, 0.86, 0.2, 0.92, 0.34, 0.7, 0.44, 0.3, 0.52, -0.1, 0.62], 4); fur(e, [nether], mix(C.bill, dusk, 0.55), { to: dusk, grad: [br[0], br[1], br[0], br[1] + r * 0.5], part: bp, bulge: 0.6, detail: 0.85 }); h.pen.shape(nether, w * 0.8, h.ink)
  const uf = turn(dir - wideOpen * 0.5), beak = blob(uf, [-0.12, -0.72, 0.2, -0.5, 0.52, -0.2, 0.84, -0.16, 1.0, 0.0, 1.0, 0.2, 0.84, 0.3, 0.46, 0.22, 0.1, 0.32, -0.12, 0.5], 5); fur(e, [beak], shade(C.bill, 0.03), { to: dusk, grad: [...at(uf, 0.3, -0.5), ...at(uf, 0.35, 0.45)], part: bp, bulge: 0.8, detail: 0.8, flow: { mode: 'angle', at: [F > 0 ? dir : Math.PI - dir], force: 0.7 } }); h.pen.shape(beak, w * 0.9, h.ink)
  if (r > 10) { fur(e, [blob(frame(...at(uf, 0.36, -0.2), len * 0.055, r * 0.035, uf.rot), [-1, 0, 0, -1, 1, 0, 0, 1], 3)], mix(dusk, h.ink, 0.6), { bulge: 0, detail: 1 }); fur(e, [blob(uf, [0.9, -0.1, 1.0, 0.0, 1.0, 0.2, 0.9, 0.24], 3)], mix(dusk, h.ink, 0.25), { part: bp, detail: 0.9 }) }
  const skull = blob(hf, [-0.98, 0.0, -0.84, -0.56, -0.36, -0.96, 0.24, -0.98, 0.72, -0.66, 0.94, -0.14, 0.92, 0.34, 0.6, 0.74, 0.1, 0.94, -0.5, 0.84, -0.88, 0.48], 5)
  fur(e, [skull], C.head, { ...tone(C.head, C.headLow, Q.hx, r), part: hp, bulge: 0.9, detail: 0.6, flow: { mode: 'swirl', at: at(hf, 0.2, 0.1), force: 0.5 } }); const edge = skull.length / 2; h.pen.over(skull); h.pen.line(skull.slice(0, Math.floor(edge * 0.68) * 2), w * 0.95, h.ink, false)
  if (r > 9) { fur(e, [blob(frame(...at(hf, -0.1 - S * F * 0.3, -0.42), r * 0.42, r * 0.24, -0.3 * F), [-1, 0, -0.4, -0.8, 0.5, -0.7, 1, 0, 0.4, 0.7, -0.5, 0.8], 3)], mix(C.head, h.pale, 0.3), { part: hp, bulge: 0.7, detail: 0.7 }); if (!C.ring && !own && fate >= 0.82) fur(e, [blob(hf, [-0.7, -0.3, -0.1, -0.36, 0.5, -0.24, 0.84, -0.02, 0.4, -0.06, -0.1, -0.12, -0.6, -0.06], 3)], C.headLow, { part: hp, detail: 0.8 }) }
  // the corner of the bill turns up into the cheek
  if (r > 8) line(h, sweep(hf, [0.98, 0.34, 0.66, 0.34, 0.46, 0.2], 4), w * 0.7, h.ink, (k) => 1 - 0.6 * k)
  const look = Q.eye ? into(hf, ...Q.eye) : [0.3, -0.2], [ex, ey] = at(hf, clamp(look[0]!, 0.05, 0.5), clamp(look[1]!, -0.42, 0.1)); gem(e, h, { x: ex, y: ey }, clamp(r * 0.15, 1.4, 17), 1, 0, F, mix(e.role('furShade'), e.role('iris'), 0.25), mix(C.head, C.headLow, 0.35))
  h.pen.draw(e, i)
  /* the water closes round the breast */
  if (swims) {
    const near = dig ? mix(e.role('water'), e.role('waterDeep'), 0.45) : e.land(wl + H * 0.3), light = mix(e.role('waterLight'), near, 0.15), x0 = pt(-1.12, 0)[0], x1 = pt(1.14, 0)[0], p = [x0, wl, lerp(x0, x1, 0.2), wl + H * 0.07, lerp(x0, x1, 0.5), wl + H * 0.09, lerp(x0, x1, 0.8), wl + H * 0.06, x1, wl, lerp(x0, x1, 0.9), wl + H * 0.42, lerp(x0, x1, 0.62), wl + H * 0.6, lerp(x0, x1, 0.34), wl + H * 0.6, lerp(x0, x1, 0.1), wl + H * 0.4]
    e.fill({ paths: [curve(p, true, 5)], color: mix(near, C.low, 0.3), color2: near, grad: [0, wl, 0, wl + H * 0.5], mat: Material.water, detail: 0.7, flow: { mode: 'angle', at: [0], force: 0.85 } }, false)
    for (const [k, u, l] of [[0, 0.5, 0.62], [1, 0.62, 0.4], [2, 0.36, 0.5], [3, 0.55, 0.3]] as const) { const x = lerp(x0, x1, u), y = wl + H * (0.1 + 0.17 * k), d = (l * Math.abs(x1 - x0)) * (k ? 0.62 : 0.86); e.line({ pts: curve([x - d, y - (k ? 0 : H * 0.1), x - d * 0.4, y + 1.5, x + d * 0.4, y + 1.5, x + d, y - (k ? 0 : H * 0.1)], false, 4), width: clamp(H * 0.05, 2.2, 6), color: light, alpha: 0.85, role: 'accent', object: i }) }
  }
  for (const s of Q.waves) e.line({ pts: s.pts, from: s.raw, press: s.press, width: Math.max(4, s.size), color: s.neutral ? mix(e.role('waterLight'), e.role('water'), 0.35) : e.look.tint(s.color), role: 'accent', object: i })
  const used = new Set<CleanStroke>([...Q.mine, ...Q.waves, ...beakInk, ...list.filter((s) => s.box.w < o.box.w * 0.3 && s.box.h < o.box.h * 0.3 && !s.closed)]); extras(e, o, h, list.filter((s) => !Q.waves.includes(s)), used, o.box, hf, [...SMALL, 'bill', 'beak', 'wing', 'water', 'foot'])
}

/* ------------------------------------------------------------------ the snail, read */

export interface Snail { F: number; /** the shell */ x: number; y: number; ax: number; ay: number; /** how its line winds and how often */ turn: number; turns: number; G: number; tail: number; head: [number, number]; r: number; horns: [number, number][]; balls: boolean; face: [number, number][]; shellInk: CleanStroke[] }
/** How far a line turns altogether, in full turns, and whether it goes inwards. */
function winds(s: CleanStroke): { t: number; inward: boolean } {
  const p = s.pts, n = p.length / 2, [mx, my] = mid(s); let t = 0; const step = Math.max(1, Math.floor(n / 60)); let a0 = NaN
  for (let k = step; k < n; k += step) { const a = Math.atan2(p[k * 2 + 1]! - p[(k - step) * 2 + 1]!, p[k * 2]! - p[(k - step) * 2]!); if (!Number.isNaN(a0)) { let d = a - a0; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; t += d } a0 = a }
  return { t: t / (Math.PI * 2), inward: Math.hypot(p[0]! - mx, p[1]! - my) > Math.hypot(p[n * 2 - 2]! - mx, p[n * 2 - 1]! - my) }
}
export function readSnail(o: SceneObject, strokes: CleanStroke[], trial?: { lean: number }): Snail {
  const so = trial ? { F: 0, before: 0 } : facedSoFar('snail', strokes, CLEAR, (list, q) => { const t = { lean: 0 }; readSnail({ ...o, box: q }, list, t); return t.lean })
  const b = o.box, g = gridOf(strokes, b), S = Math.max(b.w, b.h), D = discs(g, 2), top = D.slice().sort((p, q) => q.r - p.r)[0], shells = named(strokes, 'shell'), G = b.y + b.h
  /* the shell: the thickest part, or the line that winds most */
  const coil = strokes.map((s) => ({ s, w: winds(s) })).filter(({ s, w }) => Math.abs(w.t) > 1.25 && Math.max(s.box.w, s.box.h) > S * 0.2).sort((p, q) => Math.abs(q.w.t) * q.s.box.h - Math.abs(p.w.t) * p.s.box.h)[0]
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const grow = (q: Box) => { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x + q.w); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y + q.h) }
  if (shells.length) for (const s of shells) grow(s.box)
  else if (top && top.r * g.c > S * 0.11) { for (const d of D) if (d.r > top.r * 0.55 && (Math.abs(d.x - top.x) < top.r * 0.6 ? Math.abs(d.y - top.y) < top.r * 3 : Math.hypot(d.x - top.x, d.y - top.y) < top.r * 0.9)) grow({ x: cx(g, d.x - d.r), y: cy(g, d.y - d.r), w: d.r * 2 * g.c, h: d.r * 2 * g.c }) }
  else if (coil) grow(coil.s.box)
  else grow({ x: b.x + b.w * 0.15, y: b.y, w: b.w * 0.55, h: b.h * 0.85 })
  // shell and body in one line: the shell is where it winds
  if (coil && !shells.length && x1 - x0 > (y1 - y0) * 1.28) {
    const p = coil.s.pts, n = p.length, d = coil.w.inward ? -2 : 2; let k = coil.w.inward ? n - 2 : 0, t = 0, a0 = NaN, u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9
    for (; k >= 0 && k < n && Math.abs(t) < 2; k += d) { u0 = Math.min(u0, p[k]!); u1 = Math.max(u1, p[k]!); v0 = Math.min(v0, p[k + 1]!); v1 = Math.max(v1, p[k + 1]!); const z = k + d * 2; if (z < 0 || z >= n) continue; const a = Math.atan2(p[z + 1]! - p[k + 1]!, p[z]! - p[k]!); if (!Number.isNaN(a0)) { let q = a - a0; while (q > Math.PI) q -= Math.PI * 2; while (q < -Math.PI) q += Math.PI * 2; t += q / (Math.PI * 2) } a0 = a }
    if (u1 - u0 > S * 0.2 && v1 - v0 > (y1 - y0) * 0.55) { x0 = u0; x1 = u1; y0 = v0; y1 = v1 }
  }
  const ax = Math.max((x1 - x0) / 2, S * 0.09), ay = clamp((y1 - y0) / 2, ax * 0.55, ax * 2.6), x = (x0 + x1) / 2, y = Math.min(y1, G) - ay
  /* the head side: higher, with horns, reaching out */
  const side = (s: number) => { let far = 0, hi = G; for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) if (g.on[j * g.w + i]) { const d = (cx(g, i) - x) * s - ax * 1.08; if (d > 0) { far = Math.max(far, d); hi = Math.min(hi, cy(g, j)) } } return { far, hi } }, R = side(1), L = side(-1)
  let v = ((R.far - L.far) / ax) * 0.45 + ((L.hi - R.hi) / (2 * ay)) * 1.3; for (const s of named(strokes, 'head', 'eye', 'tentacle', 'mouth')) v += Math.sign(mid(s)[0] - x) * 1.5; for (const s of named(strokes, 'tail')) v -= Math.sign(mid(s)[0] - x)
  // small marks beside the shell are eyes, short lines standing up are horns
  for (const s of strokes) if (!s.role && Math.abs(mid(s)[0] - x) > ax * 1.02 && Math.max(s.box.w, s.box.h) < S * 0.3 && s.box.y < G - (G - b.y) * 0.3) v += Math.sign(mid(s)[0] - x) * 0.35
  v = clamp(v, -2, 2) * grown(strokes, b); if (trial) trial.lean = v
  const F = settle(so, v, CLEAR), w = coil?.w ?? null, turn = w ? Math.sign(w.t) * (w.inward ? 1 : -1) : -F, turns = w ? clamp(Math.abs(w.t), 1.5, 3.4) : 2.5, near = F > 0 ? R : L, back = F > 0 ? L : R, tail = x - F * (ax + clamp(back.far, ax * 0.28, ax * 1.5))
  const shellInk = shells.length ? shells : strokes.filter((s) => s.box.w < ax * 2.5 && Math.abs(mid(s)[0] - x) < ax * 0.6 && Math.abs(mid(s)[1] - y) < ay * 0.7 && s.box.h > ay * 0.5), plain: Snail = { F, x, y, ax, ay, turn, turns, G, tail, head: [x + F * ax * 1.5, y], r: ax * 0.3, horns: [], balls: false, face: [], shellInk }
  if (trial) return plain
  /* the head: the highest thick place beside the shell */
  const beads = ringsOf(strokes, b, 0.0005).filter((q) => Math.max(q.b.w, q.b.h) < S * 0.12 && (heart(q.b)[0] - x) * F > ax * 0.9).map((q) => ({ at: heart(q.b), d: Math.max(q.b.w, q.b.h) })).filter(({ at: [u, v], d }) => { let n = 0; for (let k = 0; k < 12; k++) { const a = (k * Math.PI) / 6, q = Math.max(d * 1.1, g.c * 2.5), i = Math.round((u + Math.cos(a) * q - g.x) / g.c), j = Math.round((v + Math.sin(a) * q - g.y) / g.c); if (i >= 0 && j >= 0 && i < g.w && j < g.h && g.on[j * g.w + i]) n++ } return n < 7 }).map((q): [number, number] => [q.at[0], q.at[1]]), pairs = beads.length > 1 && !named(strokes, 'head').length
  const said = named(strokes, 'head')[0]; let hx = x + F * (ax + Math.max(ax * 0.42, Math.min(near.far * 0.6, ax * 0.8))), hy = G - Math.max(ay * 0.95, (G - near.hi) * 0.62), r = clamp(Math.min(ax, ay) * 0.3, S * 0.05, S * 0.12)
  if (said) { [hx, hy] = heart(said.box); r = clamp((said.box.w + said.box.h) / 4, S * 0.05, S * 0.16) } else {
    const thick = D.filter((d) => d.r > 2.2 && !beads.some((z) => Math.hypot(z[0] - cx(g, d.x), z[1] - cy(g, d.y)) < S * 0.06) && (cx(g, d.x) - x) * F > ax * 0.98 && d.r < (top?.r ?? 99) * 0.9), up = thick.sort((p, q) => p.y - q.y || q.r - p.r)[0]
    if (up && cy(g, up.y) < G - ay * 0.2) { r = clamp(up.r * g.c * 1.15, S * 0.045, S * 0.13); hx = cx(g, up.x); hy = cy(g, up.y) } else if (near.far > ax * 0.2) {
      // only lines there: where the horns grow from, or their middle
      let lo = -1, sx = 0, n = 0; for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) if (g.on[j * g.w + i] && (cx(g, i) - x) * F > ax * 1.15 && cy(g, j) < G - r * 1.2) { sx += cx(g, i); n++; lo = Math.max(lo, cy(g, j)) }
      if (n > 3) { hx = lerp(sx / n, x + F * (ax + near.far), 0.2); hy = clamp(lerp(near.hi, lo, 0.62), G - ay * 2.2, G - r * 1.6) }
    }
  }
  // eyes on stalks stand over the head
  if (pairs) { hx = lerp(hx, beads.reduce((n, q) => n + q[0], 0) / beads.length - F * r * 0.4, 0.8); hy = Math.min(G - r * 1.35, Math.max(...beads.map((q) => q[1])) + r * 2.1) }
  hx = F > 0 ? Math.max(hx, x + ax + r * 0.7) : Math.min(hx, x - ax - r * 0.7); hy = Math.min(hy, G - r * 1.35)
  /* the horns: ends that stand above the head */
  const tips: [number, number][] = [], balls = beads.filter((q) => q[1] < hy - r * 0.4 && Math.abs(q[0] - hx) < r * 5)
  if (balls.length) tips.push(...balls); else for (const s of strokes) if (!shellInk.includes(s) && (s.role === 'tentacle' || !s.role || s.role === 'eye')) { const p = s.pts, n = p.length; let k = 0; for (let q = 0; q < n; q += 2) if (p[q + 1]! < p[k + 1]!) k = q; for (const q of [0, n - 2, k]) { const [tx, ty] = [p[q]!, p[q + 1]!]; if (ty < hy - r * 1.25 && Math.abs(tx - hx) < r * 5.5 && (tx - x) * F > ax * 0.98 && !tips.some((z) => Math.hypot(z[0] - tx, z[1] - ty) < r * 0.5)) tips.push([tx, ty]) } }
  tips.sort((p, q) => p[0] - q[0]); const horns = tips.length > 2 ? [tips[0]!, tips[tips.length - 1]!] : tips, face = strokes.filter((s) => Math.max(s.box.w, s.box.h) < r * 0.7 && Math.hypot(mid(s)[0] - hx, mid(s)[1] - hy) < r * 1.2).map((s) => mid(s) as [number, number])
  return { ...plain, head: [hx, hy], r, horns, balls: balls.length > 0, face }
}

/* ------------------------------------------------------------------ the snail, painted */

export function snail(e: Easel, o: SceneObject, i: number) {
  const im = e.scene.imagination, all = strokesOf(e, o).filter((s) => s.thin && !['hat', 'bow', 'scarf', 'ball'].includes(s.role)), { flesh: main, own } = kin(e, o), fate = lot(e, o), S = shadeSide(e), size = Math.max(o.box.w, o.box.h), floats = (s: CleanStroke) => s.role !== 'shell' && s.role !== 'eye' && s.role !== 'tentacle' && (s.closed || Math.hypot(s.pts[0]! - s.pts[s.pts.length - 2]!, s.pts[1]! - s.pts[s.pts.length - 1]!) < size * 0.04) && s.box.y + s.box.h < o.box.y + o.box.h * 0.45 && Math.min(s.box.w, s.box.h) > size * 0.08 && !all.some((z) => z !== s && z.box.y < s.box.y + s.box.h - size * 0.01 && z.box.y + z.box.h > s.box.y && z.box.x < s.box.x + s.box.w && z.box.x + z.box.w > s.box.x), list = all.filter((s) => (main.includes(s) || Math.max(s.box.w, s.box.h) > size * 0.3 || Math.max(s.box.w, s.box.h) < size * 0.1) && !(all.length > 2 && floats(s)))
  const natural = [mix(e.role('petal'), e.role('fur'), 0.55), mix(e.role('roof'), e.role('fur'), 0.55), mix(e.role('fur'), e.role('stone'), 0.45)][Math.min(2, Math.floor((im < 0.35 ? 0 : fate) * 3))]!, clay = mix(mix(e.role('stone'), e.role('fur'), 0.42), e.role('eyeWhite'), 0.12), dim = mix(e.role('furShade'), e.role('shadow'), 0.4)
  if (im < 0.12 || !list.length) return asDrawn(e, o, i, hideOf(e, o, i, own, natural, dim), list)
  const Q = readSnail(o, list), { F, r, G } = Q, house = crayon(e, Q.shellInk), rest = crayon(e, list.filter((s) => !Q.shellInk.includes(s) && Math.max(s.box.w, s.box.h) > size * 0.1)), same = !!house && (!rest || String(house) === String(rest)), sk = hideOf(e, o, i, house, natural, mix(e.role('furShade'), e.role('fur'), 0.15)), h = { ...hideOf(e, o, i, same ? mix(house, e.role('eyeWhite'), 0.42) : rest, clay, dim), pen: sk.pen }, { t } = h
  const T = clamp(Q.ay * 0.3, r * 0.5, r * 1.6), bottom = Math.min(Q.y + Q.ay, G - T * 0.55), ay = Math.max((bottom - (Q.y - Q.ay)) / 2, Q.ax * 0.45), sy = bottom - ay, ax = Q.ax, sx = Q.x, [hx, hy] = Q.head, w = clamp(Math.min(ax, ay) * 0.05, 1.8, 6.5), fine = r > 7
  if (G < 806) stand(e, (Q.tail + hx) / 2, G - 1, Math.abs(hx - Q.tail) + r, Math.max(3, T * 0.5))
  /* the soft body: along the ground, under the shell and up to the head */
  const skin = e.part(), up = sy + ay * 0.78, X = (k: number) => lerp(sx + F * ax * 0.8, hx, k), soft = curve([Q.tail, G - T * 0.08, lerp(Q.tail, sx - F * ax * 0.5, 0.55), lerp(G - T * 0.72, up, 0.12), sx - F * ax * 0.45, Math.min(G - T * 1.15, up + ay * 0.12), sx + F * ax * 0.45, Math.min(G - T * 1.5, up), X(0.42), lerp(G - T * 1.4, hy, 0.3), lerp(X(0.7), hx - F * r * 0.9, 0.7), lerp(G - T, hy, 0.72), hx - F * r * 0.86, hy - r * 0.2, hx - F * r * 0.3, hy - r * 0.92, hx + F * r * 0.5, hy - r * 0.78, hx + F * r * 1.02, hy - r * 0.1, hx + F * r * 0.86, hy + r * 0.56, hx + F * r * 0.5, lerp(hy + r, G - T, 0.36), hx + F * r * 0.52, lerp(hy + r, G - T, 0.8), hx + F * r * 1.0, G - T * 0.3, hx + F * r * 0.8, G, lerp(hx, sx, 0.5), G - T * 0.03, sx, G, lerp(Q.tail, sx, 0.4), G], true, 5)
  const horn = (tip: [number, number], away: boolean) => {
    const root: [number, number] = [hx + F * r * (away ? 0.34 : -0.08), hy - r * 0.62], d = Math.hypot(tip[0] - root[0], tip[1] - root[1]) || 1, k = Math.min(1, (r * 3.4) / d), [tx, ty] = [lerp(root[0], tip[0], k), lerp(root[1], tip[1], k)], stalk = turnRight(ribbon(curve([...root, lerp(root[0], tx, 0.45) - F * r * 0.06, lerp(root[1], ty, 0.52), tx, ty], false, 6), (q) => r * lerp(0.2, 0.1, q))), c = away ? mix(t.half, t.dark, 0.3) : t.light, R = clamp(r * 0.2, 1.8, 14)
    fur(e, [stalk], c, { to: away ? t.dark : t.half, grad: [root[0] - S * r * 0.2, 0, root[0] + S * r * 0.2, 0], part: skin, bulge: 0.8, detail: 0.85, flow: { mode: 'angle', at: [Math.atan2(ty - root[1], tx - root[0])], force: 0.7 } }); h.pen.shape(stalk, w * 0.8, h.ink)
    const ball = ellipse(tx, ty, R, R, 0, 16); fur(e, [ball], away ? mix(c, t.dark, 0.2) : mix(t.light, h.pale, 0.3), { to: t.half, grad: [tx - S * R, ty - R, tx + S * R, ty + R], bulge: 1, detail: 0.9 }); h.pen.shape(ball, w * 0.8, h.ink)
    if (!Q.face.length) { fur(e, [ellipse(tx + F * R * 0.2, ty - R * 0.05, R * 0.58, R * 0.62, 0, 12)], mix(e.role('pupil'), t.deep, 0.25), { bulge: 0.8, detail: 1 }); if (R > 3) fur(e, [ellipse(tx + F * R * 0.2 - S * R * 0.2, ty - R * 0.28, R * 0.17, R * 0.17, 0, 8)], e.role('eyeWhite'), { bulge: 0, detail: 1 }) }
  }
  const spread: [number, number][] = [[hx + F * r * 1.35, hy - r * 2.3], [hx - F * r * 0.1, hy - r * 2.6]], horns = Q.horns.length > 1 ? Q.horns.slice().sort((p, q) => (q[0] - p[0]) * F) : Q.horns.length ? (() => { const a = Q.horns[0]!, side = (a[0] - hx) * F > r * 0.4 ? -1 : 1; const pair: [number, number][] = side > 0 ? [[a[0] + F * r * 1.25, a[1] + r * 0.15], a] : [a, [a[0] - F * r * 1.25, a[1] - r * 0.1]]; return pair })() : im > 0.25 ? spread : []
  if (horns[0]) horn([horns[0][0], horns[0][1]], true)
  fur(e, [soft], t.light, { to: mix(t.half, t.dark, 0.5), grad: [hx - S * r, hy - r, hx + S * r * 0.4, G], part: skin, bulge: 0.8, detail: 0.55, flow: { mode: 'contour', force: 0.7 } }); h.pen.shape(soft, w, h.ink)
  if (fine) {
    // the sole, a frill along the ground, and the furrows of the neck
    const sole = turnRight(ribbon(curve([lerp(Q.tail, sx, 0.12), G - T * 0.14, sx - F * ax * 0.3, G - T * 0.2, lerp(sx, hx, 0.6), G - T * 0.2, hx + F * r * 0.66, G - T * 0.17], false, 6), (k) => T * 0.15 * Math.min(1, 5 * k, 6 * (1 - k)))); fur(e, [sole], mix(t.light, h.pale, 0.45), { to: t.base, grad: [0, G - T * 0.4, 0, G], part: skin, bulge: 0.5, detail: 0.8 })
    for (const [k, u] of [[0, -0.4], [1, -0.02], [2, 0.3]] as const) line(h, curve([hx + F * r * u, hy + r * (0.5 + 0.12 * k), lerp(hx + F * r * u, X(0.5), 0.3), lerp(hy + r, G - T, 0.5), lerp(hx, X(0.2), 0.62) + F * r * u * 0.8, G - T * (0.95 - 0.12 * k)], false, 5), w * 0.55, mix(h.ink, t.dark, 0.4))
    const dots: Path[] = [], pale: Path[] = []; for (let k = 0; k < 14; k++) { const q = (k + 0.5) / 14, a = Math.sin(k * 12.9898) * 43758.5453, z = a - Math.floor(a), neck = q > 0.55, px = neck ? lerp(X(0.35), hx, (q - 0.55) / 0.45) + (z - 0.5) * r * 0.7 : lerp(Q.tail, sx - F * ax * 0.7, 0.35 + q), py = neck ? lerp(G - T, hy + r * 0.2, (q - 0.55) / 0.45) + (z - 0.5) * r * 0.4 : G - T * (0.3 + 0.3 * z); (k % 2 ? dots : pale).push(ellipse(px, py, r * (0.07 + 0.05 * z), r * (0.05 + 0.03 * z), 0, 8)) } fur(e, dots, mix(t.half, t.dark, 0.55), { part: skin, bulge: 0.3, detail: 0.9 }); fur(e, pale, mix(t.light, h.pale, 0.6), { part: skin, bulge: 0.3, detail: 0.9 })
    // two short feelers under the muzzle, and a small content mouth
    const feel = turnRight(ribbon(curve([hx + F * r * 0.86, hy + r * 0.2, hx + F * r * 1.12, hy + r * 0.34, hx + F * r * 1.3, hy + r * 0.62], false, 4), (k) => r * lerp(0.1, 0.07, k))); fur(e, [feel], t.base, { to: t.half, grad: [hx, hy, hx + F * r * 1.3, hy + r * 0.6], part: skin, bulge: 0.7, detail: 0.9 }); h.pen.shape(feel, w * 0.6, h.ink)
    line(h, curve([hx + F * r * 0.92, hy + r * 0.3, hx + F * r * 0.62, hy + r * 0.44, hx + F * r * 0.34, hy + r * 0.24], false, 5), w * 0.75, h.ink, (k) => 1 - 0.5 * k)
  }
  if (horns[1]) horn([horns[1][0], horns[1][1]], false)
  if (Q.face.length) { const xs = Q.face.filter((p) => p[1] < hy + r * 0.25).map((p) => p[0]); for (const u of xs.length > 1 ? [-0.3, 0.42] : [0.3]) gem(e, h, { x: hx + F * r * u, y: hy - r * 0.18 }, clamp(r * 0.15, 1.4, 12), 1, 0, F, e.role('iris'), t.base) }
  shell(e, sk, Q, sx, sy, ax, ay, w)
  h.pen.draw(e, i)
  const used = new Set(list); extras(e, o, h, all.filter((s) => list.includes(s)), used, o.box, frame(sx, sy, ax, ay), [...SMALL, 'shell', 'tentacle', 'head', 'tail'])
}
/** The house: it winds the way it was drawn and as often; one that stands high is a turret. */
function shell(e: Easel, h: Hide, Q: Snail, x: number, y: number, ax: number, ay: number, w: number) {
  const { t, S } = h, part = e.part(), dark = mix(t.dark, h.mark, 0.4), big = Math.min(ax, ay) > 16
  if (ay > ax * 1.42) {
    const f = frame(x, y, Q.F * ax, ay, 0), n = 5, at0 = (k: number) => -1 + 1.72 * (k / n) ** 0.82, half = (v: number) => 0.1 + 0.9 * clamp((v + 1) / 1.72, 0, 1) ** 0.92, right: number[] = [], left: number[] = []
    for (let k = 0; k < n; k++) { const a = at0(k), b = at0(k + 1), m = (a + b) / 2; right.push(half(a) * 0.95, a + 0.02, half(m) * 1.05, m); left.unshift(-half(m) * 1.05, m, -half(a) * 0.95, a + 0.02) }
    const form = blob(f, [0, -1.02, ...right, 0.98, 0.76, 0.62, 0.98, 0, 1.0, -0.62, 0.98, -0.98, 0.76, ...left], 4); fur(e, [form], t.light, { to: mix(t.half, t.dark, 0.6), grad: [x - S * ax * 0.6, y, x + S * ax * 0.9, y + ay * 0.2], part, bulge: 0.9, detail: 0.6, flow: { mode: 'angle', at: [0.12 * Q.F], force: 0.7 } }); h.pen.shape(form, w, h.ink)
    for (let k = 1; k < n; k++) { const v = at0(k), a = half(v) * 0.98, p = sweep(f, [-a, v - 0.02, -a * 0.4, v + 0.07 * (1 + k * 0.2), a * 0.4, v + 0.06 * (1 + k * 0.2), a, v - 0.05], 5); if (big) fur(e, [turnRight(ribbon(sweep(f, [-a, v + 0.03, -a * 0.4, v + 0.13, a * 0.4, v + 0.12, a, v], 5), (q) => ay * 0.035 * (0.5 + Math.sin(Math.PI * q))))], mix(t.half, dark, 0.45), { part, bulge: 0.6, detail: 0.75 }); h.pen.line(p, w * 0.8, h.ink, false) }
    return
  }
  const F = Q.F, f = frame(x, y, F * ax, ay, 0), dir = Math.sign(Q.turn * F) || -1, a0 = 0.27 * Math.PI, n = clamp(Q.turns, 1.6, 3.2), at1 = (tau: number, k = 1): number[] => { const a = a0 + dir * tau * Math.PI * 2, rho = 0.985 * 0.55 ** tau * k, c = 1 - 0.55 ** tau; return at(f, Math.cos(a) * rho + 0.06 * c, Math.sin(a) * rho + 0.03 * c) }, run = (from: number, to: number, k: (tau: number) => number, m = 44) => { const p: number[] = []; for (let q = 0; q <= m; q++) { const tau = lerp(from, to, q / m); p.push(...at1(tau, k(tau))) } return path(p) }
  const form = blob(f, [1, 0, 0.94, 0.42, 0.7, 0.76, 0.34, 0.96, -0.1, 1.0, -0.56, 0.84, -0.9, 0.46, -1, 0, -0.92, -0.44, -0.62, -0.8, -0.16, -1, 0.34, -0.95, 0.74, -0.7, 0.95, -0.36], 4), eye = at1(n, 0), whorl: Flow = { mode: 'swirl', at: [eye[0]!, eye[1]!], force: 0.85 }
  fur(e, [form], t.light, { to: mix(t.half, t.dark, 0.55), grad: [x - S * ax * 0.6, y - ay * 0.75, x + S * ax * 0.65, y + ay * 0.8], part, bulge: 0.9, detail: 0.55, flow: whorl }); h.pen.shape(form, w, h.ink)
  if (!big) { h.pen.line(run(0.02, Math.min(n, 1.8), () => 1, 24), w * 0.8, h.ink, false); return }
  /* each winding lies on the one before: the inner ones rise, a shadow runs along the seam */
  const seam = (a: number, b: number) => 0.985 * (0.55 ** a - 0.55 ** b)
  for (const from of [0.55, 1.35]) if (from + 1 < n + 0.6) { const ring = run(from, from + 1, () => 1, 26), k = Math.hypot(ring[0]! - eye[0]!, ring[1]! - eye[1]!); fur(e, [turnRight(ring)], mix(t.light, t.base, 0.25 * from), { to: mix(t.half, dark, 0.45), grad: [eye[0]! - S * k * 0.7, eye[1]! - k * 0.8, eye[0]! + S * k * 0.7, eye[1]! + k * 0.8], part: e.part(), bulge: 0.95, detail: 0.6, flow: whorl }) }
  const size = Math.min(ax, ay), band = (at2: number, wide: number, from: number, to: number) => turnRight(ribbon(run(from, to, (tau) => 1 + ((0.55 - 1) * at2)), (q) => size * wide * 0.985 * 0.55 ** lerp(from, to, q) * Math.min(1, 6 * q + 0.2, 8 * (1 - q) + 0.1)))
  fur(e, [band(0.1, 0.1, 0.04, n - 0.15)], mix(dark, t.deep, 0.35), { to: mix(t.half, dark, 0.8), grad: [x + S * ax, y + ay, x - S * ax, y - ay], part, bulge: 0.6, detail: 0.75, flow: whorl })
  if (h.fate < 0.6 || h.own) fur(e, [band(0.5, 0.05, 0.12, Math.min(1.2, n - 0.4))], mix(t.base, dark, 0.6), { part, bulge: 0.7, detail: 0.8, flow: whorl })
  fur(e, [band(0.78, 0.045, 0.1, Math.min(1.3, n - 0.4))], mix(t.light, h.pale, 0.32), { part, bulge: 0.8, detail: 0.8, flow: whorl })
  // lines of growth, across the winding
  for (let k = 0; k < 15; k++) { const tau = 0.06 + (k / 15) * 1.25, p = path([...at1(tau, 0.96), ...at1(tau + 0.018, 0.78), ...at1(tau + 0.012, 0.6)]); if (seam(tau, tau + 1) * size > 9) line(h, curve(p, false, 3), w * 0.42, mix(h.ink, t.dark, 0.55)) }
  const spiral = run(0, n, () => 1, 70); h.pen.own({ pts: spiral, press: weigh(spiral, (k) => 1 - 0.55 * k), width: w * 0.95, color: h.ink, object: h.i, role: 'contour' })
}
