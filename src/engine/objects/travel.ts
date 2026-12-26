/**
 * Things that carry people: boat, car, bicycle, airplane, balloon.
 *
 * parts (all optional, board units; what is missing is read from the strokes or chosen by the painter):
 *
 *   boat      hull     x, y, w, h        gunwale to keel
 *             mast     x, y              top of the mast; several masts one after the other
 *             cabin    x, y, w, h
 *             windows  x, y, w, h  each
 *             flag     x, y              top of its pole
 *   car       wheels   cx, cy, r  each   left to right
 *             body     x, y, w, h
 *             windows  x, y, w, h  each
 *   bicycle   wheels   cx, cy, r  each   left to right
 *             saddle   x, y
 *             bars     x, y              handlebars
 *             pedals   x, y
 *   airplane  nose     x, y
 *             tail     x, y
 *             windows  x, y, w, h  each
 *   balloon   basket   x, y, w, h        missing when it is a toy on a string
 *
 * roles on strokes, when known: hull, mast, sail, cabin, window, flag, oar, wave, body, wheel, frame, saddle, bars,
 * wing, tail, outline (the bag of a balloon), basket, rope, string.
 */
import { mix } from '../color.ts'
import type { Easel } from '../compose.ts'
import { curve, ellipse, path } from '../shapes.ts'
import { Material, type Box, type CleanStroke, type Path, type RGB, type SceneObject } from '../types.ts'
import { arrive, askew, band, blossom, calm, choice, clamp, clear, come, cornersOf, dice, dyeOf, floor, floorShadow, four, handmade, highs, holdsQuad, inkOf, lamp, lamplight, leaf, leaning, lerp, levelled, mean, odd, opening, outside, pane, polygon, profile, ramp, rest, reversed, ringlike, rows, shapeOf, shift, simplify, span, spar, spindle, straight, stream, toPolygon, tone, turnedBy, turnsOf, type Ink, type Opening, type Quad, upright, walls, yAt } from './plain.ts'

/* ------------------------------------------------------------------ reading a boat */

interface Mast { /** foot and head */ x0: number; y0: number; x1: number; y1: number; drawn: boolean }
interface Sail { mast: Mast; /** corners, or a smooth edge, beginning at the head */ p: number[]; cut: boolean; side: number; flag: boolean; reach: number; ids: number[]; /** the spar along its upper edge */ gaff?: [number, number, number, number] }
interface Vessel {
  /** gunwale and keel, left to right, at the same x */
  top: number[]
  keel: number[]
  masts: Mast[]
  sails: Sail[]
  cabin: Quad | null
  windows: Opening[]
  funnels: Quad[]
  oars: number[][]
  smoke: CleanStroke[]
  waves: Ink[]
  hull: number[]
  used: Set<number>
}

/** The hull is the wide thing at the bottom; whatever stands on it is mast, sail or cabin. */
function readBoat(e: Easel, o: SceneObject): Vessel | null {
  const P = o.parts, b = o.box, ink = inkOf(e, o), used = new Set<number>(), n = 20
  if (!ink.length) return null
  const wavy = ({ s }: Ink) => s.role === 'wave' || (!s.closed && s.box.h < s.box.w * 0.45 && turnsOf(s.pts, Math.max(3, b.h * 0.02)) > 3 && s.box.y > b.y + b.h * 0.45)
  // lines that run off to one side of the hull, or past it on both, are the sea
  const flat = ({ s }: Ink) => !s.role && !s.closed && s.box.h < s.box.w * 0.16, solid = ink.filter((q) => !flat(q) && !wavy(q) && q.s.box.w > b.w * 0.2 && q.s.box.y + q.s.box.h > b.y + b.h * 0.8 && q.s.box.h < q.s.box.w * 1.1)
  const beside = (q: Ink) => flat(q) && solid.some(({ s }) => s.box.w > q.s.box.w * 0.25 && ((q.s.box.y + q.s.box.h > s.box.y - s.box.h * 0.2 && Math.abs(q.s.box.x + q.s.box.w / 2 - s.box.x - s.box.w / 2) > s.box.w * 0.46) || (q.s.box.x < s.box.x - s.box.w * 0.12 && q.s.box.x + q.s.box.w > s.box.x + s.box.w * 1.12)))
  const waves = ink.filter((q) => wavy(q) || beside(q)), dry = ink.filter((q) => !waves.includes(q)), body = dry.length ? dry : ink
  let base = body.filter(({ s }) => s.role === 'hull')
  if (!base.length) {
    const widest = Math.max(...body.map((q) => q.s.box.w), 1), low = body.filter(({ s }) => s.box.w > widest * 0.5).sort((p, q) => q.s.box.y + q.s.box.h - p.s.box.y - p.s.box.h)
    base = [low[0] ?? body[0]!]
  }
  // whatever closes it, runs along it or lies inside its outline belongs to it
  const hb = { ...base.reduce((a, q) => (q.s.box.w > a.s.box.w ? q : a)).s.box }, grow = ({ s }: Ink) => { const x = Math.min(hb.x, s.box.x), y = Math.max(Math.min(hb.y, s.box.y), hb.y - hb.w * 0.12); hb.w = Math.max(hb.x + hb.w, s.box.x + s.box.w) - x; hb.h = Math.max(hb.y + hb.h, s.box.y + s.box.h) - y; hb.x = x; hb.y = y }
  for (const q of base) grow(q)
  for (let pass = 0; pass < 2; pass++) for (const q of body) {
    const { box: k, role } = q.s, cy = k.y + k.h / 2
    if (base.includes(q) || (role && role !== 'hull' && role !== 'outline') || k.h > Math.max(hb.h * 1.3, hb.w * 0.3, b.w * 0.26) || k.x > hb.x + hb.w * 1.04 || k.x + k.w < hb.x - hb.w * 0.04) continue
    const low = k.y + k.h > hb.y + hb.h * 0.3 && k.y < hb.y + hb.h, ends = !q.s.closed && (k.x < hb.x || k.x + k.w > hb.x + hb.w)
    if (k.w < hb.w * 0.3 ? low && ends && k.y > hb.y - hb.w * 0.03 : low || (k.w > hb.w * 0.45 && Math.abs(cy - hb.y - hb.h / 2) < hb.h * 0.5 + hb.w * 0.1)) { base.push(q); grow(q) }
  }
  // hull and rig in one stroke: cut it where it stops being wide
  const hullInk: ArrayLike<number>[] = [], rig: { k: number; p: ArrayLike<number>; alone: boolean }[] = []
  for (const { k, s } of base) {
    used.add(k)
    const whole = s.closed ? [...s.pts, s.pts[0]!, s.pts[1]!] : s.pts
    // something else already rises above it: then this is a hull and nothing but a hull, however high its ends
    const over = body.some((q) => !base.includes(q) && q.s.box.y < s.box.y - b.h * 0.12 && q.s.box.y + q.s.box.h < s.box.y + s.box.h * 0.8)
    if (over || s.box.h < s.box.w * 0.34 || s.box.h < b.h * 0.5) { hullInk.push(whole); continue }
    const [lo, hi] = rows([whole], s.box.y, s.box.y + s.box.h, 26), w = Array.from(lo, (v, r) => Math.max(0, hi[r]! - v)), wide = Math.max(...w)
    let r = w.lastIndexOf(wide)
    while (r > 1 && (w[r - 1]! > wide * 0.5 || w[r - 2]! > wide * 0.5)) r--
    if (r < 8) { hullInk.push(whole); continue }
    const cut = s.box.y + ((r + 0.2) / 26) * s.box.h
    let run: number[] = [], low = s.pts[1]! >= cut
    const put = () => { if (run.length >= 4) (low ? hullInk.push(run) : rig.push({ k, p: run, alone: false })) }
    for (let j = 0; j < s.pts.length; j += 2) { const below = s.pts[j + 1]! >= cut; if (below !== low) { run.push(s.pts[j]!, s.pts[j + 1]!); put(); run = []; low = below } run.push(s.pts[j]!, s.pts[j + 1]!) }
    put()
  }
  if (!hullInk.length) hullInk.push(base[0]!.s.pts)
  let x0 = 1e9, x1 = -1e9
  for (const p of hullInk) for (let j = 0; j < p.length; j += 2) { x0 = Math.min(x0, p[j]!); x1 = Math.max(x1, p[j]!) }
  if (P.hull) { x0 = lerp(x0, P.hull[0]!, 0.5); x1 = lerp(x1, P.hull[0]! + P.hull[2]!, 0.5) }
  const W = Math.max(8, x1 - x0)
  let [top, keel] = profile(hullInk, x0, x1, n)
  const depth = Math.max(...keel.map((v, k) => (k % 2 ? v - top[k]! : 0))), chord = (u: number) => lerp(top[1]!, top[n * 2 + 1]!, u), hang = keel.reduce((a, v, k) => (k % 2 ? a + v - chord((k - 1) / (2 * n)) : a), 0) / (n + 1), open = top.reduce((a, v, k) => (k % 2 ? a + v - chord((k - 1) / (2 * n)) : a), 0) / (n + 1)
  if (depth < W * 0.05 && hang < W * 0.04) { const l = top; keel = l.map((v, k) => (k % 2 ? v + W * 0.1 * (1 - Math.abs((k - 1) / n - 1) ** 2.6) : v)); top = l.map((v, k) => (k % 2 ? v - W * 0.08 : v)) } // one line under a sail: the boat lies along it
  else if (open > hang * 0.55 && hang > W * 0.04) top = top.map((v, k) => { if (!(k % 2)) return v; const u = (k - 1) / (2 * n); return Math.min(chord(u) + hang * 0.3 * 4 * u * (1 - u), keel[k]! - 1) }) // only the belly
  const deck = (x: number) => yAt(top, x), level = mean(top)
  for (const q of body) if (!base.includes(q)) rig.push({ k: q.k, p: q.s.closed ? [...q.s.pts, q.s.pts[0]!, q.s.pts[1]!] : q.s.pts, alone: !q.s.closed && straight(q.s) > 0.93 })
  // round holes in the hull are portholes
  const windows: Opening[] = four(P.windows).map((w) => opening(w, body.map((q) => q.s))), oars: number[][] = []
  for (let j = rig.length - 1; j >= 0; j--) {
    const { k, p, alone } = rig[j]!, s = e.scene.strokes[k]!, cx = s.box.x + s.box.w / 2, cy = s.box.y + s.box.h / 2
    if (used.has(k)) continue
    if ((s.role === 'oar' && s.box.y + s.box.h > deck(cx) - W * 0.22) || (alone && s.box.y + s.box.h > yAt(keel, cx) - depth * 0.2 && s.box.y < deck(cx) + depth * 0.1 && s.box.w > W * 0.1 && s.box.h > depth * 0.5)) { oars.push(p[1]! < p[p.length - 1]! ? Array.from(p) : reversed(p)); used.add(k) }
    else if (cy > deck(cx) + depth * 0.12 && (ringlike(s) || (straight(s) < 0.6 && Math.min(s.box.w, s.box.h) > Math.max(s.box.w, s.box.h) * 0.4)) && s.box.w < W * 0.2 && s.box.h < depth * 0.75) { if (!P.windows) windows.push(opening(s.box, [s])); used.add(k) }
    else if (cy < deck(cx) + depth * 0.2) continue
    rig.splice(j, 1)
  }
  // a cabin is a box standing on the deck
  const boxy = (p: ArrayLike<number>, q: { x: number; y: number; w: number; h: number }) => { const [lo, hi] = rows([p], q.y, q.y + q.h, 10), w = (r: number) => Math.max(0, hi[r]! - lo[r]!); return Math.min(w(2), w(3), w(7)) > q.w * 0.68 }
  const named = rig.filter(({ k }) => e.scene.strokes[k]!.role === 'cabin'), told = P.cabin && (!named.length || named.some(({ k, p }) => boxy(p, e.scene.strokes[k]!.box))) ? four(P.cabin) : [], cabins: Quad[] = told.map(cornersOf), funnels: Quad[] = []
  for (let pass = 0; pass < 2; pass++) for (let j = rig.length - 1; j >= 0; j--) {
    const { k, p } = rig[j]!, s = e.scene.strokes[k]!, q = s.box, cx = q.x + q.w / 2, foot = q.y + q.h
    if (used.has(k) || q.h < W * 0.05 || !boxy(p, q) || (s.closed && holdsQuad(s.raw) < 0.76)) continue
    const at = cabins[0]
    if (s.role === 'cabin' || (!at && !told.length && q.w > W * 0.15 && q.w < W * 0.96 && q.h < q.w * 1.5 && Math.abs(foot - deck(cx)) < W * 0.075)) cabins.push(upright([q.x, q.y, q.x + q.w, q.y, q.x + q.w, Math.max(foot, deck(q.x + q.w) + 2), q.x, Math.max(foot, deck(q.x) + 2)], 0))
    else if (at && cx > at[0] && cx < at[2] && q.y > at[1] - 4 && foot < at[5] + 4 && q.w < (at[2] - at[0]) * 0.6) { if (!P.windows) windows.push(opening(q, [s])) }
    else if (Math.abs(foot - (at && cx > at[0] - 4 && cx < at[2] + 4 ? at[1] : deck(cx))) < W * 0.06 && q.w < W * 0.2 && at) funnels.push([q.x, q.y, q.x + q.w, q.y, q.x + q.w, foot, q.x, foot])
    else continue
    used.add(k); rig.splice(j, 1)
  }
  const cabin = cabins[0] ?? null
  if (cabin) for (let j = rig.length - 1; j >= 0; j--) { const { k } = rig[j]!, s = e.scene.strokes[k]!, cx = s.box.x + s.box.w / 2, cy = s.box.y + s.box.h / 2; if (!used.has(k) && ringlike(s) && cx > cabin[0] && cx < cabin[2] && cy > cabin[1] && s.box.w < (cabin[2] - cabin[0]) * 0.6) { windows.push(opening(s.box, [s])); used.add(k); rig.splice(j, 1) } }
  // smoke begins where a funnel ends
  const smoke: CleanStroke[] = []
  for (let j = rig.length - 1; j >= 0; j--) { const { k } = rig[j]!, s = e.scene.strokes[k]!, x = s.box.x + s.box.w / 2, low = s.box.y + s.box.h; if (!used.has(k) && (s.role === 'smoke' || (!s.closed && funnels.some((f) => low < f[1] + (f[7] - f[1]) * 0.3 && Math.abs(x - (f[0] + f[2]) / 2) < (f[2] - f[0]) * 0.8 + s.box.w * 0.5)))) { smoke.push(s); used.add(k); rig.splice(j, 1) } }
  // masts: the long uprights that come down to the deck
  let head = 1e9
  for (const { p } of rig) for (let j = 1; j < p.length; j += 2) head = Math.min(head, p[j]!)
  const tall = Math.max(1, level - head), found: (Mast & { score: number; alone: boolean; gap: number })[] = []
  // a sail that hangs clear of the deck still has a mast along its upright edge
  for (const reach of [0.42, 1.2]) if (!found.length) for (const { p, alone } of rig) {
    const c = simplify(p, Math.max(4, tall * 0.04))
    for (let j = 0; j + 3 < c.length; j += 2) {
      const up = c[j + 1]! < c[j + 3]!, ax = up ? c[j]! : c[j + 2]!, ay = up ? c[j + 1]! : c[j + 3]!, bx = up ? c[j + 2]! : c[j]!, by = up ? c[j + 3]! : c[j + 1]!, dy = by - ay, dx = Math.abs(bx - ax), gap = Math.abs((cabin && bx > cabin[0] && bx < cabin[2] ? cabin[1] : deck(bx)) - by)
      if (dy < tall * 0.3 || dx > dy * 0.45 || gap > tall * reach || bx < x0 - W * 0.05 || bx > x1 + W * 0.05) continue
      const lean = (bx - ax) / dy, yb = cabin && bx > cabin[0] && bx < cabin[2] ? cabin[1] : deck(bx)
      found.push({ x0: bx + lean * (yb - by), y0: yb, x1: ax, y1: ay, drawn: true, alone, gap, score: dy - gap * 0.8 - dx * 0.6 + (alone ? tall * 0.25 : 0) })
    }
  }
  found.sort((p, q) => q.score - p.score)
  const masts: Mast[] = found.slice(0, 1)
  for (const m of found.slice(1)) if (masts.length < 3 && m.alone && m.gap < tall * 0.2 && m.score > found[0]!.score * 0.5 && masts.every((q) => Math.abs(q.x0 - m.x0) > W * 0.16)) masts.push(m)
  if (!masts.length && P.mast) for (let k = 0; k + 1 < P.mast.length; k += 2) masts.push({ x0: P.mast[k]!, y0: deck(P.mast[k]!), x1: P.mast[k]!, y1: P.mast[k + 1]!, drawn: true })
  if (!masts.length && rig.length && tall > W * 0.12) { let sx = 0, m = 0; for (const { p } of rig) for (let j = 0; j < p.length; j += 2) { sx += p[j]!; m++ } const x = clamp(sx / m, x0 + W * 0.1, x1 - W * 0.1); masts.push({ x0: x, y0: deck(x), x1: x, y1: head, drawn: false }) }
  // a sail that sits on top of its mast hides the rest of it
  for (const m of masts) for (const { p } of rig) {
    let low = -1e9, top = 0, near = 1e9
    for (let j = 0; j < p.length; j += 2) { low = Math.max(low, p[j + 1]!); near = Math.min(near, Math.hypot(p[j]! - m.x1, p[j + 1]! - m.y1)); if (p[j + 1]! < p[top + 1]!) top = j }
    const up = m.y1 - p[top + 1]!, on_ = m.x1 + ((m.x1 - m.x0) / Math.max(1, m.y0 - m.y1)) * up
    if (up < tall * 0.15 || near > tall * 0.12 || low > m.y1 + (m.y0 - m.y1) * 0.3) continue
    m.x1 = Math.abs(p[top]! - on_) < up * 0.5 ? p[top]! : on_; m.y1 = p[top + 1]!
  }
  masts.sort((p, q) => p.x0 - q.x0)
  // sails: how far the ink reaches from the mast, row by row, on either side
  const sails: Sail[] = []
  masts.forEach((m, j) => {
    const left = j ? (masts[j - 1]!.x0 + m.x0) / 2 : -1e9, right = j < masts.length - 1 ? (masts[j + 1]!.x0 + m.x0) / 2 : 1e9, own = masts.length > 1 ? rig.filter((q) => { let sx = 0; for (let a = 0; a < q.p.length; a += 2) sx += q.p[a]!; const x = sx / (q.p.length / 2), ends = [q.p[0]!, q.p[q.p.length - 2]!].filter((v) => Math.abs(v - m.x0) < W * 0.05).length, other = masts.some((t) => t !== m && [q.p[0]!, q.p[q.p.length - 2]!].filter((v) => Math.abs(v - t.x0) < W * 0.05).length > ends); return ends ? !other : !other && x > left && x < right }) : rig
    if (!own.length) return
    const y0 = Math.min(...own.map(({ p }) => Math.min(...odd(p)))), y1 = Math.min(Math.max(...own.map(({ p }) => Math.max(...odd(p)))), m.y0 - (m.y0 - y0) * 0.05), N = 30, [lo, hi] = rows(own.map((q) => q.p), y0, y1, N), row = (r: number) => y0 + ((r + 0.5) / N) * (y1 - y0), mx = (y: number) => lerp(m.x1, m.x0, clamp((y - m.y1) / Math.max(1, m.y0 - m.y1), 0, 1))
    for (const side of [-1, 1]) {
      const out = Array.from(lo, (v, r) => (hi[r]! < v ? 0 : Math.max(0, side * ((side > 0 ? hi[r]! : v) - mx(row(r)))))), far = Math.max(...out)
      if (far < W * 0.065) continue
      // one sail for every stretch of the mast where the ink stands off it
      const runs: [number, number, number][] = []
      for (let r = 0; r < N; r++) { if (out[r]! <= far * 0.12) continue; let q = r, reach = 0; while (q < N && out[q]! > far * 0.12) reach = Math.max(reach, out[q++]!); if (q - r > 2 && reach > W * 0.065) runs.push([r, q - 1, reach]); r = q }
      for (const [a, z, reach] of runs.sort((p, q) => (q[1] - q[0]) * q[2] - (p[1] - p[0]) * p[2]).slice(0, 2)) {
        const step = (y1 - y0) / N, p: number[] = [mx(row(a) - step), row(a) - step * 0.5]
        for (let r = a; r <= z; r++) p.push(mx(row(r)) + side * out[r]!, row(r))
        p.push(mx(row(z) + step), row(z) + step * 0.5)
        const s = shapeOf(path(p)), corners = polygon(s), high = row(z) - row(a), flag = high < (m.y0 - m.y1) * 0.3 && row(a) < m.y1 + (m.y0 - m.y1) * 0.2 && reach < W * 0.24, top_ = row(a) - step, low_ = row(z) + step
        sails.push({ mast: m, p: corners ?? Array.from(s.p), cut: !!corners, side, flag, reach, ids: own.filter((q) => { let hit = 0, all = 0; for (let c = 0; c < q.p.length; c += 2) { all++; const y = q.p[c + 1]!; if (y > top_ && y < low_ && side * (q.p[c]! - mx(y)) > reach * 0.12) hit++ } return hit > all * 0.25 }).map((q) => q.k) })
      }
    }
  })
  // what the masts and the sails already show
  const edges = sails.map((s) => [...s.p, s.p[0]!, s.p[1]!]), tol = Math.max(10, tall * 0.07)
  for (const { k, p } of rig) {
    let hit = 0, all = 0
    for (let j = 0; j < p.length; j += Math.max(2, Math.floor(p.length / 32) * 2)) { all++; const x = p[j]!, y = p[j + 1]!; if (edges.some((q) => toPolygon(q, x, y)[2] < tol) || masts.some((m) => { const t = clamp((y - m.y1) / Math.max(1, m.y0 - m.y1), 0, 1); return Math.abs(x - lerp(m.x1, m.x0, t)) < tol && y > m.y1 - tol })) hit++ }
    if (hit > all * 0.8) used.add(k)
  }
  for (const { k } of waves) used.add(k)
  // nobody sails that steep: a hull drawn far too slanted is righted, and all that stands on it goes along
  let sxy = 0, sxx = 0
  const mid = (x0 + x1) / 2
  for (let k = 0; k < top.length; k += 2) { sxy += (top[k]! - mid) * (top[k + 1]! - level); sxx += (top[k]! - mid) ** 2 }
  const slant = sxy / (sxx || 1), back = (slant - Math.sign(slant) * Math.min(Math.abs(slant), 0.2)) * 0.85 * arrive(e, 0.05, 0.5)
  if (back) {
    const set = (q: number[]) => { for (let k = 0; k < q.length; k += 2) q[k + 1] = q[k + 1]! - back * (q[k]! - mid) }
    top = top.slice(); keel = keel.slice(); set(top); set(keel)
    for (const m of masts) m.y0 -= back * (m.x0 - mid)
    for (const q of [...cabins, ...funnels, ...windows.map((w) => w.q)]) set(q)
  }
  hoist(sails, masts, (x) => (cabin && x > cabin[0] && x < cabin[2] ? cabin[1] : yAt(top, x)), (k) => { const q = rig.find((q) => q.k === k); return q?.alone ? q.p : null }, W, arrive(e, 0.05, 0.5))
  return { top, keel, masts, sails, cabin, windows, funnels, oars, smoke, waves, hull: base.map((q) => q.k), used }
}

/**
 * Strokes over a hull say where mast and leech are, not how small the sail is: cloth goes as high as the mast allows and comes
 * down to a hand's breadth over the deck, and no sail stands higher than its mast.
 */
function hoist(sails: Sail[], masts: Mast[], deck: (x: number) => number, loose: (k: number) => ArrayLike<number> | null, W: number, g: number) {
  if (g <= 0) return
  for (const m of masts) {
    const own = sails.filter((s) => s.mast === m && !s.flag)
    if (!own.length) continue
    const lean = (m.x0 - m.x1) / Math.max(1, m.y0 - m.y1), at = (y: number) => m.x0 + lean * (y - m.y0)
    for (const s of own.slice()) for (const q of own) {
      if (s === q || s.side !== q.side) continue
      const a = odd(s.p), b = odd(q.p), a0 = Math.min(...a), a1 = Math.max(...a), b0 = Math.min(...b), b1 = Math.max(...b), h = m.y0 - m.y1
      if (a1 - a0 > h * 0.3 || b1 - b0 > h * 0.36 || b0 - a1 < h * 0.2) continue
      const tip = (p: number[]) => { let k = 0; for (let j = 0; j < p.length; j += 2) if (s.side * p[j]! > s.side * p[k]!) k = j; return [p[k]!, p[k + 1]!] as const }, [ax, ay] = tip(s.p), [bx, by] = tip(q.p), y = Math.min(by, deck(bx) - h * 0.1)
      s.p = [at(a0), a0, ax, ay, bx, y, at(y), Math.min(m.y0 - h * 0.08, y + h * 0.02)]; s.cut = true; s.gaff = [at(a0), a0, ax, ay]; s.reach = Math.max(s.reach, q.reach); s.ids = [...s.ids, ...q.ids]
      own.splice(own.indexOf(q), 1); sails.splice(sails.indexOf(q), 1)
      break
    }
    // one straight stroke beside the mast: the leech of a sail with a gaff, or of a pointed one where it leans on the mast
    for (const s of own) {
      const p = s.ids.length === 1 ? loose(s.ids[0]!) : null
      if (!p) continue
      const e = p.length - 2, down = p[1]! < p[e + 1]!, a = down ? [p[0]!, p[1]!] : [p[e]!, p[e + 1]!], b = down ? [p[e]!, p[e + 1]!] : [p[0]!, p[1]!], ra = s.side * (a[0]! - at(a[1]!)), rb = s.side * (b[0]! - at(b[1]!)), h = b[1]! - a[1]!
      if (h < Math.abs(b[0]! - a[0]!) * 0.8 || Math.max(ra, rb) < W * 0.08) continue
      const gaff = ra > Math.max(rb * 0.3, W * 0.05), y = gaff ? a[1]! + Math.min(h * 0.3, ra * 0.32) : a[1]!
      s.p = [at(y), y, ...(gaff ? a : []), ...(rb > W * 0.05 ? b : []), at(b[1]!), b[1]! - h * 0.02]
      s.cut = true
      if (gaff) s.gaff = [at(y), y, a[0]!, a[1]!]
    }
    const H0 = m.y0 - m.y1, head = Math.min(...own.map((s) => Math.min(...odd(s.p))))
    if (head < m.y1 + H0 * 0.02) { const y = lerp(m.y1, head - H0 * 0.03, g); m.x1 = at(y); m.y1 = y }
    const H = m.y0 - m.y1
    for (const s of own) {
      const ys = odd(s.p), y0 = Math.min(...ys), y1 = Math.max(...ys), beside = own.filter((q) => q !== s && q.side === s.side), low = Math.min(...[0, 0.5, 1].map((u) => deck(at(m.y0) + s.side * s.reach * u))) - H * 0.12, tip = m.y1 + H * 0.05
      const foot = y1 < low && !beside.some((q) => mean(q.p) > mean(s.p)) ? lerp(y1, low, g) : y1, top = y0 > tip && !beside.some((q) => mean(q.p) < mean(s.p)) ? lerp(y0, tip, g * 0.7) : y0
      if (foot === y1 && top === y0) continue
      const set = (q: number[]) => { for (let k = 0; k < q.length; k += 2) { const y = lerp(top, foot, (q[k + 1]! - y0) / Math.max(1, y1 - y0)); q[k] = q[k]! + at(y) - at(q[k + 1]!); q[k + 1] = y } }
      s.p = s.p.slice(); set(s.p); if (s.gaff) set(s.gaff)
    }
  }
}

/* ------------------------------------------------------------------ painting a boat */

/** Planks, a strake of light paint, an inside to look into, wind in the sails, and water that closes round the hull. */
export function boat(e: Easel, o: SceneObject, i: number) {
  const v = readBoat(e, o)
  if (!v) return
  const r = dice(e, o), L = lamp(e), im = arrive(e, 0.05, 0.5), b = o.box, n = v.top.length / 2 - 1, x0 = v.top[0]!, x1 = v.top[n * 2]!, W = Math.max(8, x1 - x0), line = clamp(W * 0.014, 3, 6), sailing = v.masts.length > 0
  // the gunwale: a long easy curve through what they drew, never hollow
  let sb = 0, suu = 0, a0 = 0, cc = 0, m4 = 0
  const us = v.top.filter((_, k) => !(k % 2)).map((_, k) => (k / n) * 2 - 1), ty = odd(v.top), my = mean(v.top)
  us.forEach((u, k) => { const y = ty[k]! - my; sb += u * y; suu += u * u; cc += (u * u - 0.37) * y; m4 += (u * u - 0.37) ** 2 })
  sb /= suu; cc = Math.min(cc / m4, -W * 0.014 * im); a0 = my - cc * 0.37; sb *= 1 - 0.35 * im
  const soft = calm(v.top, 0.6 * im), top = soft.map((y, k) => (k % 2 ? lerp(y, a0 + sb * us[(k - 1) / 2]! + cc * us[(k - 1) / 2]! ** 2, 0.72 * im) : y))
  const keel0 = calm(v.keel, 0.5 * im, 3), keel = keel0.map((y, k) => (k % 2 ? Math.max(y, top[k]! + 1.5) : y)), foot = Math.max(...odd(keel)), H = Math.max(4, foot - mean(top)), mx = (x0 + x1) / 2
  // how wet it is: the sea closes round the hull, a pond is dug for a boat on land
  const sea = e.scene.mood === 'seascape', lake = !sea && e.scene.objects.some((q) => q.kind === 'water' && q.box.x < x1 && q.box.x + q.box.w > x0 && q.box.y < foot + 10 && q.box.y + q.box.h > foot - H), dig = !sea && !lake && e.scene.mood === 'landscape' && foot > e.ground.y + 8, wet = sea || lake ? arrive(e, 0.06, 0.4) : dig ? arrive(e, 0.3, 0.6) : 0
  const wl0 = lerp(foot, Math.min(foot - H * 0.14, Math.max(b.y + b.h - (o.parts.hull ? o.parts.hull[3]! * 0.16 : 6), foot - H * 0.32)), wet), wl = (x: number) => wl0 + Math.sin(x / 19 + wl0) * Math.min(2, H * 0.025) * wet
  const inHull = (x: number, y: number) => x > x0 && x < x1 && y > yAt(top, x) - H * 0.1 && y < foot + H * 0.1
  const known = o.strokes.some((k) => e.scene.strokes[k]!.role === 'hull'), paintH = dyeOf(e, o, v.hull, inHull) ?? (!known && o.tint && v.sails.length === 0 ? e.tinted(o.tint) : null), c = paintH ?? e.role('hull'), wood = mix(e.role('wood'), c, 0.15), ink = e.look.contour(c, e.scene.night)
  const wetTop = e.land(wl0 + 4), under: number[] = keel.map((y, k) => (k % 2 ? Math.min(y, wl(keel[k - 1]!)) : y))
  for (let k = 1; k < under.length; k += 2) under[k] = Math.max(under[k]!, Math.min(top[k]! + 1.5, wl0 + 1))
  const body = [...top, ...reversed(under)]
  if (dig) stream(e, x0 - W * 0.12, x1 + W * 0.12, wl0 - clamp(W * 1.24 * 0.13, 12, 60) * 0.26, [body], c)
  if (wet < 1) floorShadow(e, path([...top, ...reversed(keel)]), foot, 0.55 * im * (1 - wet))
  // the dark water right under the planks
  if (wet > 0.05) { const d = Math.min(H * (o.parts.hull ? 0.3 : 0.42), 40) * wet, p: number[] = []; for (let k = 0; k <= 10; k++) { const u = k / 10; p.push(lerp(x0 + W * 0.02, x1 - W * 0.02, u), wl0 - 2) } for (let k = 10; k >= 0; k--) { const u = k / 10; p.push(lerp(x0 - W * 0.01, x1 + W * 0.01, u), wl0 + d * Math.sqrt(4 * u * (1 - u)) * (0.85 + 0.3 * Math.sin(k * 2.1 + wl0))) } e.fill({ paths: [path(p)], color: mix(wetTop, mix(e.role('shadow'), c, 0.35), 0.62 * wet), color2: mix(wetTop, mix(e.role('waterDeep'), c, 0.3), 0.45 * wet), grad: [0, wl0, 0, wl0 + d], mat: Material.water, detail: 0.7, flow: { mode: 'angle', at: [0], force: 0.9 } }) }

  // inside: the far gunwale, and the boards one sits on
  const D = clamp(W * (sailing || v.cabin ? 0.04 : 0.075), 0, 30) * im, far = top.map((y, k) => (k % 2 ? y - D * Math.max(0, 1 - Math.abs(us[(k - 1) / 2]!) ** 2.4) ** 0.8 : y)), gw = clamp(W * 0.022, 3, 11)
  if (D > 3) {
    const deckC = sailing || v.cabin ? tone(e, wood, 0.35) : tone(e, wood, -0.75)
    e.fill({ paths: [path([...far, ...reversed(top)])], color: deckC, color2: tone(e, deckC, L.side < 0 ? 0.35 : -0.35), grad: [x0, 0, x1, 0], mat: Material.wood, detail: 0.75, flow: { mode: 'angle', at: [Math.atan2(top[n * 2 + 1]! - top[1]!, W)], force: 0.9 } })
    if (!sailing && !v.cabin && W > 70) for (const u of [0.3, 0.52, 0.72]) { const x = x0 + W * u, w = W * 0.045, y = yAt(top, x), f = yAt(far, x); e.fill({ paths: [path([x - w, f + 1, x + w * 0.7, f + 1, x + w, y + 1, x - w * 0.7, y + 1])], color: tone(e, wood, 0.75), color2: tone(e, wood, 0.1), grad: [x - w, 0, x + w, 0], mat: Material.wood, detail: 0.9, flow: { mode: 'angle', at: [Math.PI / 2], force: 0.7 } }) }
    e.fill({ paths: [path(band(far, gw * 0.7))], color: tone(e, wood, 0.55), mat: Material.wood, detail: 0.85, flow: { mode: 'contour', force: 0.9 } })
    e.line({ pts: path(far), width: line * 0.7, color: ink, alpha: 0.9 * im, object: i })
  }
  for (const s of v.smoke) plume(e, s.pts, W * 0.05)
  if (v.cabin) wheelhouse(e, i, v, top, c, W, r)
  if (sailing) rigging(e, o, i, v, top, far, W, r, line, wood)

  // the hull: round planks, turned away from the light at one end, light thrown up from the water
  const slope = Math.atan2(top[n * 2 + 1]! - top[1]!, W), right = L.side < 0
  e.fill({ paths: [path(body)], color: tone(e, c, 0.45), color2: tone(e, c, -0.4), grad: [mx, my, mx - L.x * H * 0.35, foot], mat: Material.wood, bulge: 0.42, detail: 0.5, flow: { mode: 'angle', at: [slope], force: 0.9 } })
  const slice = (u0: number, u1: number, v0: (u: number) => number, v1: (u: number) => number, m = 12) => { const a: number[] = [], z: number[] = []; for (let k = 0; k <= m; k++) { const u = lerp(u0, u1, k / m), x = x0 + W * u, t = yAt(top, x), d = yAt(under, x) - t; a.push(x, t + d * v0(u)); z.push(x, t + d * v1(u)) } return path([...a, ...reversed(z)]) }
  if (im > 0.05 && H > 12) {
    // the end that curves away
    const turn: number[] = [], e0 = right ? 0.66 : 0.34, e1 = right ? 1 : 0
    for (let k = 0; k <= 8; k++) { const t = k / 8, u = e0 + (right ? 1 : -1) * 0.13 * t * t, x = x0 + W * u; turn.push(x, lerp(yAt(top, x), yAt(under, x), t)) }
    const back: number[] = []
    for (let k = 0; k <= 10; k++) { const x = x0 + W * lerp(right ? 0.79 : 0.21, e1, k / 10); back.push(x, yAt(under, x)) }
    for (let k = 10; k >= 0; k--) { const x = x0 + W * lerp(e0, e1, k / 10); back.push(x, yAt(top, x)) }
    e.fill({ paths: [path([...turn, ...back])], color: come(c, tone(e, c, -0.7), im), color2: come(c, tone(e, c, -0.95), im), grad: [x0 + W * e0, 0, x0 + W * e1, 0], mat: Material.wood, bulge: 0.25, detail: 0.55, flow: { mode: 'angle', at: [slope + (right ? -0.12 : 0.12)], force: 0.9 } })
    if (wet > 0.05 && H > 20) e.fill({ paths: [slice(0.05, 0.95, () => 0.86, () => 0.99)], color: come(c, mix(tone(e, c, -0.4), e.role('waterLight'), 0.4), wet), mat: Material.wood, detail: 0.75, flow: { mode: 'angle', at: [slope], force: 0.9 } })
    // one strake painted light
    const trim = mix(e.role('snow'), c, 0.22), g = arrive(e, 0.2, 0.55)
    if (H > 22) { const s0 = right ? 0 : 0.3, s1 = right ? 0.7 : 1; e.fill({ paths: [slice(0.004, 0.996, () => 0.13, () => 0.27, 16)], color: come(c, tone(e, trim, right ? 0.3 : -0.6), g), color2: come(c, tone(e, trim, right ? -0.6 : 0.3), g), grad: [x0 + W * s0, 0, x0 + W * s1, 0], mat: Material.wood, detail: 0.75, flow: { mode: 'angle', at: [slope], force: 0.95 } }) }
  }
  // seams between the planks
  const g = arrive(e, 0.15, 0.55) * ramp(24, 46, H)
  if (g > 0.05) for (const t of H > 70 ? [0.42, 0.58, 0.74] : [0.46, 0.7]) { const p: number[] = []; for (let k = 0; k <= 10; k++) { const u = 0.03 + 0.94 * (k / 10), x = x0 + W * u, a = yAt(top, x), d = yAt(under, x) - a; if (d > H * 0.18) p.push(x, a + d * t) } if (p.length > 6) e.line({ pts: curve(p, false, 2), width: clamp(W * 0.008, 2.6, 4), color: tone(e, c, -1), alpha: 0.6 * g, role: 'detail', object: i }) }
  for (const w of v.windows) if (!v.cabin || (w.q[1] + w.q[7]) / 2 > yAt(top, (w.q[0] + w.q[2]) / 2)) pane(e, i, upright(w.q, 0.6 * im), { cut: w.round ? 'round' : 'square', wall: c, t: 0, frame: mix(e.role('snow'), c, 0.3), bars: false, sill: false })
  // the rail along the top
  if (im > 0.05) e.fill({ paths: [path(band(shift(top, 0, gw * 0.25), gw))], color: tone(e, wood, right ? 0.9 : 0.1), color2: tone(e, wood, right ? 0 : 0.9), grad: [x0, 0, x1, 0], mat: Material.wood, detail: 0.85, flow: { mode: 'contour', force: 0.95 } })
  e.line({ pts: path(shift(top, 0, -gw * 0.3 * im)), width: line, color: ink, object: i })
  if (im > 0.2 && W > 60) e.line({ pts: path(shift(top, 0, gw * 0.8)), width: line * 0.7, color: ink, alpha: im, object: i })
  // its edge, as far as the water
  let run: number[] = [top[0]!, top[1]!]
  const dry = (k: number) => keel[k * 2 + 1]! <= wl(keel[k * 2]!) + 0.6 || wet < 0.05
  for (let k = 0; k <= n; k++) { if (dry(k)) run.push(under[k * 2]!, under[k * 2 + 1]!); else { if (run.length) run.push(under[k * 2]!, under[k * 2 + 1]!); if (run.length >= 4) e.line({ pts: path(run), width: line, color: ink, object: i }); run = [] } if (!run.length && k < n && !dry(k) && dry(k + 1)) run.push(under[k * 2]!, under[k * 2 + 1]!) }
  if (!run.length) run.push(under[n * 2]!, under[n * 2 + 1]!)
  e.line({ pts: path([...run, top[n * 2]!, top[n * 2 + 1]!]), width: line, color: ink, object: i })
  // oars: theirs, or one shipped for a rowing boat
  const oar = arrive(e, 0.4, 0.8)
  if (v.oars.length) for (const p of v.oars) paddle(e, i, [p[0]!, p[1]!, p[p.length - 2]!, p[p.length - 1]!], wood, W, 1)
  else if (!sailing && !v.cabin && oar > 0.05 && W > 90) { const s = right ? -1 : 1; paddle(e, i, [mx - s * W * 0.02, my - D * 0.6 - W * 0.05 * oar, mx + s * W * 0.33, wl0 + W * 0.035], wood, W, oar) }

  /* water */
  if (wet > 0.03) {
    e.line({ pts: path(Array.from({ length: 13 }, (_, k) => { const x = lerp(under[0]! + W * 0.03, under[n * 2]! - W * 0.03, k / 12); return [x, wl(x) + 1] }).flat()), width: clamp(H * 0.09, 3, 6), color: mix(e.role('waterDeep'), e.role('shadow'), 0.35), alpha: 0.75 * wet, role: 'detail', object: i })
    const light = mix(e.role('waterLight'), wetTop, 0.12), k1 = W > 60 ? 7 : 4
    for (let k = 0; k < k1; k++) { const s = k % 2 ? 1 : -1, u = 0.5 + s * (0.3 + 0.32 * r(700 + k)), l = W * (0.1 + 0.13 * r(720 + k)) * (0.6 + 0.4 * wet), x = x0 + W * u, y = wl0 + H * (0.03 + 0.42 * (k / k1) + 0.05 * r(740 + k)) + 2; e.line({ pts: curve([x - l, y + 1.5, x - l * 0.3, y - 1.5, x + l * 0.35, y + 1.5, x + l, y - 1], false, 3), width: clamp(H * 0.07, 3, 6), color: k % 3 === 2 ? mix(e.role('waterDeep'), wetTop, 0.25) : light, alpha: 0.85 * wet, role: 'accent', object: i }) }
  }
  for (const { s } of v.waves) e.line({ pts: s.pts, from: s.raw, press: s.press, width: Math.max(5, s.size), color: s.neutral ? (wet > 0.3 ? mix(e.role('waterLight'), e.role('snow'), 0.2) : e.look.contour(e.role('water'), e.scene.night)) : e.tinted(s.color), role: 'accent', object: i })
  rest(e, o, i, c, (k) => v.used.has(k))
}

/** An oar: a round shaft and a blade that catches the light. */
function paddle(e: Easel, i: number, [ax, ay, bx, by]: number[], c: RGB, W: number, g: number) {
  const w = clamp(W * 0.02, 4, 8), dx = bx! - ax!, dy = by! - ay!, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, q = clamp(l * 0.24, 10, 60), s = w * 1.25
  e.line({ pts: path([ax!, ay!, bx! - ux * q * 0.8, by! - uy * q * 0.8]), width: w + 2.4, color: e.look.contour(c, e.scene.night), alpha: g, object: i })
  e.line({ pts: path([ax!, ay!, bx! - ux * q * 0.8, by! - uy * q * 0.8]), width: w - 0.6, color: tone(e, c, 0.7), alpha: g, role: 'accent', object: i })
  e.fill({ paths: [curve([bx! - ux * q, by! - uy * q, bx! - ux * q * 0.6 - uy * s, by! - uy * q * 0.6 + ux * s, bx! - uy * s, by! + ux * s, bx! + uy * s, by! - ux * s, bx! - ux * q * 0.6 + uy * s, by! - uy * q * 0.6 - ux * s], true, 3)], color: tone(e, c, 0.6), color2: tone(e, c, -0.4), grad: [bx! - ux * q, by! - uy * q, bx!, by!], mat: Material.wood, detail: 0.9, flow: { mode: 'angle', at: [Math.atan2(uy, ux)], force: 0.9 } })
}

/** Mast, sails filled by the wind, a boom, stays to both ends, a pennant. */
function rigging(e: Easel, o: SceneObject, i: number, v: Vessel, top: number[], far: number[], W: number, r: (k: number) => number, line: number, wood: RGB) {
  const L = lamp(e), im = arrive(e, 0.05, 0.5), n = top.length / 2 - 1, mastC = mix(e.role('mast'), wood, 0.2), mw = clamp(W * 0.031, 4, 11), sky = e.behind(v.masts[0]!.y1), known = o.strokes.some((k) => e.scene.strokes[k]!.role === 'hull')
  // stays first: they run behind the cloth
  const rope = arrive(e, 0.35, 0.7) * ramp(90, 150, W)
  if (rope > 0.05) for (const [j, m] of v.masts.entries()) for (const s of [-1, 1]) { if ((s < 0 && j > 0) || (s > 0 && j < v.masts.length - 1)) continue; const at = s < 0 ? 0 : n; e.line({ pts: path([m.x1, m.y1 + 4, top[at * 2]! - s * W * 0.02, top[at * 2 + 1]!]), width: 2.6, color: e.look.contour(mastC, e.scene.night), alpha: 0.65 * rope, role: 'detail', object: i }) }
  let flags = 0
  for (const [j, s] of v.sails.entries()) {
    const m = s.mast, own = dyeOf(e, o, s.ids, (x, y) => toPolygon(s.p, x, y)[0] > 0.5 || insideOf(s.p, x, y)) ?? (!known && !o.strokes.some((k) => e.scene.strokes[k]!.role) && o.tint && v.hull.every((k) => e.scene.strokes[k]!.neutral) ? e.tinted(o.tint) : null)
    if (s.flag) { flags++; const h = Math.max(...odd(s.p)) - Math.min(...odd(s.p)), y = Math.min(...odd(s.p)); streamer(e, i, m.x1, y, s.side, s.reach, h, own ?? e.role('heart'), 1); continue }
    const c = own ?? (j % 2 ? mix(e.role('sail'), e.role('wood'), 0.1) : e.role('sail')), lit = s.side === L.side, edge = e.look.contour(c, e.scene.night), mastAt = (y: number) => lerp(m.x1, m.x0, clamp((y - m.y1) / Math.max(1, m.y0 - m.y1), 0, 1)), b0 = Math.min(...odd(s.p)), b1 = Math.max(...odd(s.p)), h = b1 - b0
    // straight along the mast, bellied everywhere else
    const k0 = s.p.length / 2, p: number[] = [], cx = s.p.reduce((a, x, k) => (k % 2 ? a : a + x), 0) / k0, cy = mean(s.p)
    if (s.cut) for (let k = 0; k < k0; k++) {
      const ax = s.p[k * 2]!, ay = s.p[k * 2 + 1]!, bx = s.p[((k + 1) % k0) * 2]!, by = s.p[((k + 1) % k0) * 2 + 1]!, l = Math.hypot(bx - ax, by - ay) || 1, near = (x: number, y: number) => Math.abs(x - mastAt(y)) < Math.max(8, s.reach * 0.14), luff = near(ax, ay) && near(bx, by)
      let nx = (by - ay) / l, ny = -(bx - ax) / l
      if (nx * ((ax + bx) / 2 - cx) + ny * ((ay + by) / 2 - cy) < 0) { nx = -nx; ny = -ny }
      const bow = luff ? 0 : l * 0.075 * im
      for (let q = 0; q < 6; q++) { const t = q / 6, z = Math.sin(Math.PI * t ** 0.9) * bow; p.push(lerp(ax, bx, t) + nx * z, lerp(ay, by, t) + ny * z) }
    } else p.push(...s.p)
    const shape = path(p), lean = Math.atan2(h, s.side * s.reach * 0.6)
    e.fill({ paths: [shape], color: tone(e, c, lit ? 0.7 : 0.25), color2: tone(e, c, lit ? 0 : -0.45), grad: [mastAt(cy) + s.side * s.reach, 0, mastAt(cy), 0], mat: Material.cloth, bulge: 0.38, detail: 0.5, flow: { mode: 'angle', at: [lean], force: 0.55 } })
    // the hollow by the mast, and one fold where the wind leaves it
    if (im > 0.05 && h > 34) {
      const hollow: number[] = [], back: number[] = []
      for (let k = 0; k <= 8; k++) { const y = lerp(b0 + h * 0.06, b1 - h * 0.02, k / 8), q = span(shape, y); if (!q) continue; const near = s.side > 0 ? Math.max(q[0], mastAt(y) - 2) : Math.min(q[1], mastAt(y) + 2), out = s.side > 0 ? q[1] : q[0]; hollow.push(near, y); back.push(lerp(near, out, 0.24 + 0.1 * Math.sin((Math.PI * k) / 8)), y) }
      if (hollow.length > 6) e.fill({ paths: [path([...hollow, ...reversed(back)])], color: come(c, tone(e, c, -0.75), im), color2: come(c, tone(e, c, -0.4), im), grad: [mastAt(cy), 0, mastAt(cy) + s.side * s.reach * 0.3, 0], mat: Material.cloth, detail: 0.6, flow: { mode: 'angle', at: [lean], force: 0.55 } })
      // seams across the cloth
      const g = arrive(e, 0.25, 0.6) * ramp(46, 90, h)
      if (g > 0.05) for (const t of h > 150 ? [0.3, 0.5, 0.7, 0.87] : [0.42, 0.72]) { const y = lerp(b0, b1, t), q = span(shape, y); if (q && q[1] - q[0] > 16) e.line({ pts: curve([q[0] + 3, y, (q[0] + q[1]) / 2, y + (q[1] - q[0]) * 0.07, q[1] - 3, y - (q[1] - q[0]) * 0.02], false, 4), width: clamp(W * 0.007, 2.6, 3.6), color: tone(e, c, -0.8), alpha: 0.55 * g, role: 'detail', object: i }) }
    }
    e.line({ pts: path([...p, p[0]!, p[1]!]), width: line, color: edge, closed: true, object: i })
    // a boom carries the foot of it
    let clew = 0
    for (let k = 0; k < s.p.length; k += 2) if (s.side * (s.p[k]! - mastAt(s.p[k + 1]!)) + (s.p[k + 1]! - b0) * 0.6 > s.side * (s.p[clew]! - mastAt(s.p[clew + 1]!)) + (s.p[clew + 1]! - b0) * 0.6) clew = k
    const boom = arrive(e, 0.2, 0.55), by = s.p[clew + 1]!, bx = s.p[clew]!
    if (boom > 0.05 && s.cut && by > b0 + h * 0.55 && b1 < m.y0 + 4 && W > 60) { const y0 = Math.min(b1, m.y0 - 2); spar(e, mastAt(y0), y0 + 1, bx + s.side * W * 0.02, by + 2, mw * 0.72, mastC, sky, boom); e.line({ pts: path([mastAt(y0), y0 + 1, bx + s.side * W * 0.02, by + 2]), width: mw * 0.72 + 2, color: e.look.contour(mastC, e.scene.night), alpha: boom, object: i }); e.line({ pts: path([mastAt(y0), y0 + 1, bx + s.side * W * 0.02, by + 2]), width: mw * 0.5, color: tone(e, mastC, 0.45), alpha: boom, role: 'accent', object: i }) }
    if (s.gaff && boom > 0.05 && W > 60) { const [xa, ya, xb, yb] = s.gaff, x = xb + (xb - xa) * 0.05, y = yb + (yb - ya) * 0.05; spar(e, xa, ya, x, y, mw * 0.6, mastC, sky, boom); e.line({ pts: path([xa, ya, x, y]), width: mw * 0.6 + 2, color: e.look.contour(mastC, e.scene.night), alpha: boom, object: i }); e.line({ pts: path([xa, ya, x, y]), width: mw * 0.42, color: tone(e, mastC, 0.45), alpha: boom, role: 'accent', object: i }) }
  }
  for (const [j, m] of v.masts.entries()) {
    const y0 = Math.min(m.y0, (yAt(top, m.x0) + yAt(far, m.x0)) / 2 + 2), up = m.y1 - (m.drawn ? 0 : 4)
    spar(e, m.x0, y0, m.x1, up, mw, mastC, sky, 1)
    e.line({ pts: path([m.x0, y0, m.x1, up]), width: mw + 2.6, color: e.look.contour(mastC, e.scene.night), object: i })
    e.line({ pts: path([m.x0, y0 - 1, m.x1, up + 1.5]), width: mw - 0.8, color: tone(e, mastC, 0.35), role: 'accent', object: i })
    if (im > 0.2 && mw > 5) { const s = L.side * mw * 0.22; e.line({ pts: path([m.x0 - s, y0 - 2, m.x1 - s, up + 3]), width: 2.6, color: tone(e, mastC, -0.8), alpha: 0.7 * im, role: 'detail', object: i }) }
    // no sail was drawn on it: it is furled along the boom
    const furled = arrive(e, 0.4, 0.8), h = m.y0 - m.y1
    if (furled > 0.05 && W > 70 && h > W * 0.25 && !v.sails.some((s) => s.mast === m && !s.flag)) {
      const s = m.x0 > (top[0]! + top[n * 2]!) / 2 ? -1 : 1, l = W * 0.34, y = m.y0 - h * 0.16, t = clamp(W * 0.05, 6, 22), c = e.role('sail'), p = [m.x0, y, m.x0 + s * l * 0.5, y - 1, m.x0 + s * l, y - 3]
      spar(e, m.x0, y + t * 0.55, m.x0 + s * l * 1.06, y - 3 + t * 0.5, mw * 0.72, mastC, sky, furled)
      e.fill({ paths: [path(band(curve(p, false, 5), (u) => t * (1.25 - 0.7 * u) * (0.9 + 0.2 * Math.sin(u * 19))))], color: come(sky, tone(e, c, 0.5), furled), color2: come(sky, tone(e, c, -0.6), furled), grad: [0, y - t / 2, 0, y + t / 2], mat: Material.cloth, bulge: 0.5, detail: 0.8 })
      for (const u of [0.2, 0.45, 0.7]) e.line({ pts: path([m.x0 + s * l * u, y - t * 0.6, m.x0 + s * l * u + 2, y + t * 0.5]), width: 2.6, color: e.look.contour(c, e.scene.night), alpha: 0.8 * furled, role: 'detail', object: i })
    }
    const wind = arrive(e, 0.5, 0.85)
    if (!flags && wind > 0.05 && j === Math.floor(v.masts.length / 2) && W > 80) streamer(e, i, m.x1, m.y1 + 1, v.sails.find((s) => s.mast === m)?.side ?? (r(3) < 0.5 ? -1 : 1), clamp(h * 0.2, 12, 46) * wind, clamp(h * 0.07, 6, 16), e.role('heart'), wind)
  }
}

/** Smoke along the line they drew, wider and paler as it rises. */
function plume(e: Easel, p0: ArrayLike<number>, w: number) {
  const p = p0[1]! > p0[p0.length - 1]! ? Array.from(p0) : reversed(p0), b = e.behind(p[1]!), c = mix(b, e.role('cloud'), 0.62), z = mix(e.behind(p[p.length - 1]!), e.role('cloud'), 0.3)
  e.fill({ paths: [path(band(p, (t) => w * (0.5 + 1.3 * t) * (0.85 + 0.2 * Math.sin(t * 17)) * Math.min(1, (1 - t) * 7 + 0.15)))], color: c, color2: z, grad: [p[0]!, p[1]!, p[p.length - 2]!, p[p.length - 1]!], mat: Material.cloud, bulge: 0.35, detail: 0.6, flow: { mode: 'contour', force: 0.8 } })
}

const insideOf = (p: ArrayLike<number>, x: number, y: number) => { const q = span(p, y); return !!q && x > q[0] && x < q[1] }

/** A flag in the wind. */
function streamer(e: Easel, i: number, x: number, y: number, side: number, l: number, h: number, c: RGB, g: number) {
  if (l < 7) return
  const w = h * 0.16, p = curve([x, y, x + side * l * 0.33, y + w, x + side * l * 0.68, y - w * 0.4, x + side * l, y + h * 0.42, x + side * l * 0.66, y + h * 0.74, x + side * l * 0.33, y + h * 0.92 + w * 0.6, x, y + h], true, 3)
  e.fill({ paths: [p], color: tone(e, c, 0.35), color2: tone(e, c, -0.45), grad: [x, 0, x + side * l, 0], mat: Material.cloth, bulge: 0.2, detail: 0.85, flow: { mode: 'angle', at: [0.15 * side], force: 0.8 } })
  if (l > 24) e.line({ pts: path([...p, p[0]!, p[1]!]), width: 2.8, color: e.look.contour(c, e.scene.night), alpha: g, closed: true, object: i })
}

/** A cabin on the deck: a wall in the light, a roof that hangs over, somebody's lamp in the window. */
function wheelhouse(e: Easel, i: number, v: Vessel, top: number[], c: RGB, W: number, r: (k: number) => number) {
  const q = upright(v.cabin!, 0.7 * arrive(e, 0.05, 0.5)), L = lamp(e), right = L.side < 0, im = arrive(e, 0.05, 0.5), w = q[2] - q[0], h = q[7] - q[1], wall = mix(e.role('snow'), e.role('wall'), 0.45), roof = mix(e.role('roof'), c, 0.25), ink = e.look.contour(wall, e.scene.night), line = clamp(w * 0.03, 3, 5.5), d = clamp(w * 0.16, 0, 26) * im
  const foot = (x: number) => yAt(top, x) + 6
  q[5] = foot(q[4]); q[7] = foot(q[6])
  for (const f of v.funnels) {
    const p = upright(f, 0.8 * im), red = e.role('roof'), fw = p[2] - p[0]
    p[5] = p[7] = Math.max(p[5], q[1] + 3)
    e.fill({ paths: [path(p)], color: tone(e, red, right ? 0.5 : -0.5), color2: tone(e, red, right ? -0.7 : 0.4), grad: [p[0], 0, p[2], 0], mat: Material.object, bulge: 0.6, detail: 0.7 })
    e.fill({ paths: [path([p[0] - 1, p[1], p[2] + 1, p[3], p[2] + 1, p[3] + fw * 0.35, p[0] - 1, p[1] + fw * 0.35])], color: tone(e, e.role('shadow'), 0.1), mat: Material.object, detail: 0.85 })
    e.line({ pts: path([p[6], p[7], p[0], p[1], p[2], p[3], p[4], p[5]]), width: line, color: ink, object: i })
  }
  // the end wall, turned from the light
  const s = right ? 1 : -1, xa = right ? q[2] : q[0], ya = right ? q[3] : q[1], yb = right ? q[5] : q[7]
  if (d > 3) e.fill({ paths: [path([xa, ya, xa + s * d, ya + d * 0.1, xa + s * d, Math.min(foot(xa + s * d), yb), xa, yb])], color: tone(e, wall, -0.95), mat: Material.wall, detail: 0.7 })
  e.fill({ paths: [path(q)], color: tone(e, wall, 0.5), color2: tone(e, wall, -0.25), grad: [0, q[1], 0, q[7]], mat: Material.wall, detail: 0.6, flow: { mode: 'angle', at: [0], force: 0.6 } })
  e.line({ pts: path([q[6], q[7], q[0], q[1]]), width: line, color: ink, object: i }); e.line({ pts: path([q[2], q[3], q[4], q[5]]), width: line, color: ink, object: i })
  // windows: theirs, or a row of them
  const own = v.windows.filter((o) => (o.q[1] + o.q[7]) / 2 < yAt(top, (o.q[0] + o.q[2]) / 2)), g = arrive(e, 0.25, 0.6)
  for (const o of own) pane(e, i, upright(o.q, 0.6 * im), { cut: o.round ? 'round' : 'square', wall, frame: mix(roof, wall, 0.3), bars: false, sill: false })
  if (!own.length && g > 0.03 && h > 20) { const m = clamp(Math.round(w / Math.max(26, h * 0.75)), 1, 5), z = Math.min(h * 0.42, (w / m) * 0.62); for (let k = 0; k < m; k++) { const x = q[0] + (w * (k + 0.5)) / m, y = q[1] + h * 0.2 + z * 0.5; pane(e, i, [x - z / 2, y - z / 2, x + z / 2, y - z / 2, x + z / 2, y + z / 2, x - z / 2, y + z / 2], { cut: r(40) < 0.4 ? 'round' : 'square', wall, frame: mix(roof, wall, 0.3), grow: g, bars: false, sill: false }) } }
  const t = clamp(h * 0.14, 4, 16), o = t * 0.8
  e.fill({ paths: [path([q[0] - o - (right ? 0 : d), q[1] - t * 0.7, q[2] + o + (right ? d : 0), q[3] - t * 0.7, q[2] + o * 1.2 + (right ? d : 0), q[3] + t * 0.35, q[0] - o * 1.2 - (right ? 0 : d), q[1] + t * 0.35])], color: tone(e, roof, 0.55), color2: tone(e, roof, -0.3), grad: [right ? q[0] : q[2], 0, right ? q[2] + d : q[0] - d, 0], mat: Material.wood, detail: 0.8, flow: { mode: 'angle', at: [0], force: 0.9 } })
  e.line({ pts: path([q[0] - o * 1.2 - (right ? 0 : d), q[1] + t * 0.35, q[2] + o * 1.2 + (right ? d : 0), q[3] + t * 0.35]), width: line, color: ink, object: i })
  e.line({ pts: path([q[0] - o * 1.2 - (right ? 0 : d), q[1] + t * 0.35, q[0] - o - (right ? 0 : d), q[1] - t * 0.7, q[2] + o + (right ? d : 0), q[3] - t * 0.7, q[2] + o * 1.2 + (right ? d : 0), q[3] + t * 0.35]), width: line * 0.85, color: ink, object: i })
}

/* ------------------------------------------------------------------ wheels */

interface Wheel { x: number; y: number; r: number; /** as tall as it was drawn, against its width */ tall: number; drawn: boolean }

/** Half its height, as drawn. */
const reach = (w: Wheel) => (2 * w.r * w.tall) / (1 + w.tall)

/** Round marks low down carry the rest; whatever lies inside them is hub and spokes. */
function readWheels(o: SceneObject, ink: Ink[], most: number): { wheels: Wheel[]; used: Set<number> } {
  const P = o.parts.wheels, b = o.box, used = new Set<number>(), wheels: Wheel[] = [], rings = ink.filter(({ s }) => ringlike(s) && s.box.w < b.w * 0.62 && s.box.w > b.w * 0.05 && s.box.w < s.box.h * 2.2 && s.box.h < s.box.w * 2.6 && s.box.y + s.box.h / 2 > b.y + b.h * 0.42)
  const add = (x: number, y: number, r: number, tall = 1) => { if (r > 1 && !wheels.some((w) => Math.abs(w.x - x) < (w.r + r) * 0.62)) wheels.push({ x, y, r, tall, drawn: true }) }
  if (P) for (let k = 0; k + 2 < P.length; k += 3) { const near = rings.find(({ s }) => Math.hypot(s.box.x + s.box.w / 2 - P[k]!, s.box.y + s.box.h / 2 - P[k + 1]!) < P[k + 2]! * 0.4); add(P[k]!, P[k + 1]!, P[k + 2]!, near ? clamp(near.s.box.h / Math.max(1, near.s.box.w), 0.6, 1.7) : 1) }
  const big = Math.max(...wheels.map((w) => w.r), 0)
  for (const { s } of rings.sort((p, q) => q.s.box.w * q.s.box.h - p.s.box.w * p.s.box.h)) { const r = (s.box.w + s.box.h) / 4, x = s.box.x + s.box.w / 2, y = s.box.y + s.box.h / 2; if (wheels.length < most && (!wheels.length || (r > Math.max(big, wheels[0]!.r) * 0.55 && Math.abs(y - wheels[0]!.y) < Math.max(r, wheels[0]!.r) * 1.2 + Math.abs(x - wheels[0]!.x) * 0.36))) add(x, y, r, clamp(s.box.h / Math.max(1, s.box.w), 0.6, 1.7)) }
  for (const { k, s } of ink) if (s.role === 'wheel' || wheels.some((w) => Math.hypot(s.box.x + s.box.w / 2 - w.x, s.box.y + s.box.h / 2 - w.y) < w.r * 0.8 && s.box.w < w.r * 3.2 && s.box.h < w.r * 3.2)) used.add(k)
  return { wheels: wheels.sort((p, q) => p.x - q.x), used }
}

/** Corners eased into curves: how sheet metal goes round a bend. */
function eased(q: ArrayLike<number>, r: number): number[] {
  const n = q.length / 2, out: number[] = [q[0]!, q[1]!]
  for (let k = 1; k < n - 1; k++) {
    const x = q[k * 2]!, y = q[k * 2 + 1]!, ax = q[k * 2 - 2]! - x, ay = q[k * 2 - 1]! - y, bx = q[k * 2 + 2]! - x, by = q[k * 2 + 3]! - y, la = Math.hypot(ax, ay) || 1, lb = Math.hypot(bx, by) || 1, d = Math.min(r, la * 0.48, lb * 0.48)
    for (let j = 0; j <= 4; j++) { const t = j / 4, u = (1 - t) * (1 - t) * d, v = t * t * d; out.push(x + (ax / la) * u + (bx / lb) * v, y + (ay / la) * u + (by / lb) * v) }
  }
  out.push(q[n * 2 - 2]!, q[n * 2 - 1]!)
  return out
}

/* ------------------------------------------------------------------ car */

interface Motor {
  /** roof line and sill, left to right, at the same x */
  top: number[]
  sill: number[]
  /** where the glass ends and the doors begin */
  belt: number
  /** the cabin at that height, left and right */
  cab: [number, number]
  /** where they put a post between two windows */
  posts: number[]
  windows: Opening[]
  wheels: Wheel[]
  /** 1: it drives to the right */
  way: number
  drawn: number[]
  used: Set<number>
  /** small shut shapes on the doors: a handle, a badge, a lamp */
  trim: Box[]
  /** how steeply it climbs, and the point it is turned about */
  tilt: number
  at: [number, number]
  foot: number
}

/** A hump on two circles: the roof line is the character of a car, everything else can be read off it. */
function readCar(e: Easel, o: SceneObject): Motor | null {
  const b = o.box, P = o.parts, n = 40, at: [number, number] = [b.x + b.w / 2, b.y + b.h / 2]
  let ink = inkOf(e, o)
  if (!ink.length) return null
  const { wheels, used } = readWheels(o, ink, 4)
  // a real slope is kept, a shaky one is not
  const f = wheels[0], l = wheels[wheels.length - 1], lean = wheels.length > 1 && l!.x - f!.x > b.w * 0.25 ? Math.atan2(l!.y + reach(l!) - f!.y - reach(f!), l!.x - f!.x) : 0, tilt = lean * ramp(0.07, 0.15, Math.abs(lean))
  if (tilt) { ink = levelled(ink, at[0], at[1], tilt); for (const w of wheels) { const x = w.x - at[0], y = w.y - at[1], c = Math.cos(-tilt), s = Math.sin(-tilt); w.x = at[0] + x * c - y * s; w.y = at[1] + x * s + y * c } }
  const known = ink.some(({ s }) => s.role === 'body'), rest = ink.filter(({ k }) => !used.has(k)), spread = Math.max(...rest.map(({ s }) => s.box.w), 1)
  let body = rest.filter(({ s }) => (known ? s.role === 'body' : s.box.w > spread * 0.55 && s.role !== 'window'))
  if (!body.length) body = rest.length ? rest : ink
  // other strokes that carry its edge on: a hood drawn afterwards, a bumper, the roof of the cabin
  const edge = () => body.map(({ s }) => s.box).reduce((p, q) => { const x = Math.min(p.x, q.x), y = Math.min(p.y, q.y); return { x, y, w: Math.max(p.x + p.w, q.x + q.w) - x, h: Math.max(p.y + p.h, q.y + q.h) - y } })
  let B = edge()
  for (const q of rest) { const s = q.s.box; if (!body.includes(q) && q.s.role !== 'window' && !ringlike(q.s) && s.h > B.h * 0.14 && (s.x < B.x - b.w * 0.015 || s.x + s.w > B.x + B.w + b.w * 0.015 || (s.y < B.y - B.h * 0.12 && s.w > B.w * 0.14)) && s.x < B.x + B.w + b.w * 0.03 && s.x + s.w > B.x - b.w * 0.03) body = [...body, q] }
  B = edge()
  for (const q of body) used.add(q.k)
  const x0 = B.x, W = Math.max(8, B.w), x1 = x0 + W, [hi, lo] = profile(body.map(({ s }) => (s.closed || s.box.w > W * 0.5 ? [...s.pts, s.pts[0]!, s.pts[1]!] : s.pts)), x0, x1, n)
  // the sill runs straight; arches for the wheels and gaps in the floor do not count
  const deep = odd(lo).slice(2, -2).sort((p, q) => q - p), floor0 = deep[Math.floor(deep.length * 0.2)] ?? B.y + B.h, roofY = Math.min(...odd(hi)), H0 = Math.max(6, floor0 - roofY)
  const low = lo.map((v, k) => (k % 2 ? Math.max(v, floor0 - H0 * 0.07) : v))
  const sill = low.map((v, k) => (k % 2 ? lerp(v, floor0, 0.7) : v)), up = odd(hi).map((y) => clamp((floor0 - y) / H0, 0, 1)), free = () => rest.filter(({ k }) => !used.has(k))
  // the line somebody drew to shut the floor between the wheels
  for (const { k, s } of free()) if (!s.closed && s.box.h < Math.max(H0 * 0.16, s.box.w * 0.22) && s.box.y + s.box.h / 2 > floor0 - H0 * 0.16) used.add(k)
  // hood and boot against cabin: split the heights where the two groups lie farthest apart
  let cut = 0, best = -1
  for (let j = 1; j < 20; j++) { const t = j / 20, a = up.filter((v) => v <= t), z = up.filter((v) => v > t); if (a.length < 4 || z.length < 4) continue; const d = z.reduce((s, v) => s + v, 0) / z.length - a.reduce((s, v) => s + v, 0) / a.length, v = d * d * a.length * z.length; if (v > best) { best = v; cut = t } }
  const flat = up.filter((v) => v <= cut && v > 0.12).sort((p, q) => p - q), hood = flat[Math.floor(flat.length * 0.7)] ?? 0.5
  // what they drew in the cabin: a level stretch is the belt, an upright one a post; one stroke may be both
  let mark = 0, weight = 0
  const posts: number[] = [], gaps = tilt || !(P.windows || free().some(({ s }) => ringlike(s) && s.box.w > W * 0.06 && s.box.y + s.box.h / 2 < floor0 - H0 * 0.35)) ? [] : free().filter(({ s }) => !s.closed && !ringlike(s) && straight(s) < 0.86 && s.box.w > W * 0.06 && s.box.w < W * 0.34 && s.box.h > H0 * 0.14 && s.box.h < H0 * 0.55 && s.box.w < s.box.h * 2.6 && s.box.y > roofY && s.box.y + s.box.h < roofY + H0 * 0.66 && s.box.x > x0 + W * 0.05 && s.box.x + s.box.w < x1 - W * 0.05)
  for (const { k, s } of free()) {
    if (gaps.some((q) => q.k === k)) continue
    if (s.closed || ringlike(s) || s.box.x < x0 - W * 0.03 || s.box.x + s.box.w > x1 + W * 0.03 || s.box.y + s.box.h / 2 > floor0 - H0 * 0.18) continue
    const q = simplify(s.pts, W * 0.03)
    let hit = 0
    for (let j = 0; j + 3 < q.length; j += 2) { const dx = Math.abs(q[j + 2]! - q[j]!), dy = Math.abs(q[j + 3]! - q[j + 1]!), my = (q[j + 1]! + q[j + 3]!) / 2; if (dx > W * 0.12 && dy < dx * 0.35 && my > roofY + H0 * 0.2 && my < floor0 - H0 * 0.2) { hit += dx; if (dx > weight) { weight = dx; mark = my } } else if (dy > H0 * 0.14 && dx < dy * 0.6) { hit += dy; posts.push((q[j]! + q[j + 2]!) / 2) } }
    if (hit > (s.box.w + s.box.h) * 0.45) used.add(k)
  }
  const belt = weight ? mark : floor0 - H0 * clamp(hood + 0.02, 0.4, 0.66), inside: number[] = []
  // from the highest point outward, as far as the roof stays above the belt
  let peak = 0
  for (let k = 0; k <= n; k++) if (up[k]! > up[peak]! + 0.02) peak = k
  for (let k = peak; k >= 0 && hi[k * 2 + 1]! < belt - H0 * 0.08; k--) inside.unshift(k)
  for (let k = peak + 1; k <= n && hi[k * 2 + 1]! < belt - H0 * 0.08; k++) inside.push(k)
  const cab: [number, number] = inside.length > 2 ? [hi[inside[0]! * 2]!, hi[inside[inside.length - 1]! * 2]!] : [x0 + W * 0.25, x1 - W * 0.25]
  // windows of theirs; a few specks are not worth the name, then the painter puts in his own
  const boxes = tilt ? [] : four(P.windows), loose = free().filter(({ s }) => ringlike(s) && s.box.w > W * 0.04 && s.box.w < W * 0.6 && s.box.h > H0 * 0.07 && s.box.x > x0 - W * 0.02 && s.box.x + s.box.w < x1 + W * 0.02), holes = [...(boxes.length ? boxes : loose.map(({ s }) => s.box)), ...gaps.map(({ s }) => s.box)].filter((q, k, all) => !all.slice(0, k).some((p) => q.x < p.x + p.w * 0.7 && q.x + q.w > p.x + p.w * 0.3)), windows: Opening[] = [], trim: Box[] = []
  let glass = 0
  for (const h of holes) {
    const own = ink.filter(({ k, s }) => !body.some((q) => q.k === k) && s.box.x > h.x - h.w * 0.2 && s.box.x + s.box.w < h.x + h.w * 1.2 && s.box.y > h.y - h.h * 0.25 && s.box.y + s.box.h < h.y + h.h * 1.25)
    for (const q of own) used.add(q.k)
    if (h.y + h.h / 2 < belt + H0 * 0.16) { windows.push(opening(h, own.map(({ s }) => s))); glass += h.w * h.h } else if (h.y + h.h / 2 < floor0 - H0 * 0.12) trim.push(h)
  }
  if (glass < 0.1 * (cab[1] - cab[0]) * (belt - roofY)) windows.length = 0
  // a car without wheels has them all the same: where the floor makes room for them, or where they always are
  if (wheels.length < 2) {
    const room = highs(calm(lo, 0.4, 2), H0 * 0.1).filter(([x]) => x > x0 + W * 0.06 && x < x1 - W * 0.06), r = wheels[0]?.r ?? clamp(W * 0.115, H0 * 0.14, H0 * 0.3), y = wheels[0]?.y ?? floor0 + r * 0.12, spots = room.length >= 2 ? [room[0]![0], room[room.length - 1]![0]] : [x0 + W * 0.21, x1 - W * 0.2]
    if (!wheels.length) for (const x of spots) wheels.push({ x, y, r, tall: 1, drawn: false })
    else { const have = wheels[0]!.x; wheels.push({ x: have < x0 + W / 2 ? Math.max(spots[1]!, have + r * 2.6) : Math.min(spots[0]!, have - r * 2.6), y, r, tall: wheels[0]!.tall, drawn: false }); wheels.sort((p, q) => p.x - q.x) }
  }
  // scraps that lie on a wheel are part of it
  for (const { k, s } of free()) if (wheels.some((w) => Math.hypot(s.box.x + s.box.w / 2 - w.x, s.box.y + s.box.h / 2 - w.y) < w.r && Math.max(s.box.w, s.box.h) < w.r * 2.6)) used.add(k)
  const a = cab[0] - x0, z = x1 - cab[1], slope = (x: number, d: number) => Math.abs(yAt(hi, x + d * W * 0.08) - yAt(hi, x))
  // the longer hood is in front; if both are alike, the flatter windscreen is
  const way = Math.abs(a - z) > W * 0.05 ? (z > a ? 1 : -1) : Math.abs(slope(cab[0], 1) - slope(cab[1], -1)) > H0 * 0.12 ? (slope(cab[1], -1) < slope(cab[0], 1) ? 1 : -1) : dice(e, o)(11) < 0.5 ? 1 : -1
  return { top: hi, sill, belt, cab, posts: posts.filter((x) => x > cab[0] + W * 0.05 && x < cab[1] - W * 0.05).sort((p, q) => p - q).filter((x, k, all) => !k || x - all[k - 1]! > W * 0.06), windows, wheels, way, drawn: body.map((q) => q.k), used, trim, tilt, at, foot: b.y + b.h }
}

export function car(e0: Easel, o: SceneObject, i: number) {
  const v = readCar(e0, o)
  if (!v) return
  const a = v.tilt * (1 - 0.3 * arrive(e0, 0.05, 0.5)), e = askew(e0, v.at[0], v.at[1], a)
  const r = dice(e, o), L = lamp(e), im = arrive(e, 0.05, 0.5), n = v.top.length / 2 - 1, x0 = v.top[0]!, x1 = v.top[n * 2]!, W = Math.max(8, x1 - x0), roofY = Math.min(...odd(v.top)), sill0 = mean(v.sill), axle = v.wheels.reduce((t, w) => t + w.y - w.r * 0.1, 0) / v.wheels.length, drop = clamp(axle - sill0, 0, (sill0 - roofY) * 0.5) * im, sillY = sill0 + drop, H = Math.max(6, sillY - roofY), line = clamp(W * 0.012, 3, 6)
  // before there were motors it is a wagon
  const old = handmade(e)
  // a body that hovers above its wheels is let down onto the axles
  const loose = calm(v.top, 0.55, 2), clean = eased(simplify(loose, W * 0.02), W * 0.055), top = loose.map((y, k) => (k % 2 ? lerp(y, yAt(clean, loose[k - 1]!), 0.85 * im) : y)), sill = v.sill.map((y, k) => (k % 2 ? lerp(y + drop, sillY, 0.6 * im) : y))
  const T = (x: number) => yAt(top, x), S = (x: number) => yAt(sill, x), belt = v.belt, way = v.way, front = way > 0 ? x1 : x0, back = way > 0 ? x0 : x1, foot = Math.max(...v.wheels.map((w) => w.y + w.r * lerp(w.tall, 1, 0.6 * im)))
  const body = path([...top, ...reversed(sill)]), c = dyeOf(e, o, v.drawn, (x, y) => x > x0 && x < x1 && y > T(x) - 4 && y < S(x) + 4) ?? (o.strokes.some((k) => e.scene.strokes[k]!.role) || !o.tint ? null : e.tinted(o.tint)) ?? choice(e, old ? ['wood', 'door', 'hull', 'roof'] : ['roof', 'door', 'cloth', 'hull', 'formB', 'clothAlt'], r(1), o.box.y + o.box.h * 0.35)
  const ink = e.look.contour(c, e.scene.night), dark = mix(e.role('shadow'), ink, 0.45), metal = mix(e.role('metal'), e.role('snow'), 0.25), lit = lamplight(e), wheelsAt = v.wheels.map((w) => ({ ...w, r: w.r, y: w.drawn ? lerp(w.y, foot - w.r, 0.6 * im) : foot - w.r }))
  if (!a) road(e, o, foot, W, W * 0.1)
  else knoll(e0, wheelsAt[0]!.x, wheelsAt[wheelsAt.length - 1]!.x, foot, W, a, v.at)
  floorShadow(e, [body, ...wheelsAt.map((w) => ellipse(w.x, w.y, w.r, w.r, 0, 20))], foot, 0.85)
  // right under it no light gets in at all
  const g0 = floor(e, foot), xa = wheelsAt[0]!.x - wheelsAt[0]!.r * 0.8, xb = wheelsAt[wheelsAt.length - 1]!.x + wheelsAt[wheelsAt.length - 1]!.r * 0.8
  e.shade({ paths: [ellipse((xa + xb) / 2, foot - 1, (xb - xa) / 2 + W * 0.03, clamp(W * 0.03, 3, 15), 0, 28)], color: mix(g0, e.role('shadow'), 0.75), mat: Material.shadow, detail: 0.6 })
  const under = Math.min(foot - 3, Math.max(sillY + 2, foot - wheelsAt[0]!.r * 0.72))
  if (under > sillY + 3) e.fill({ paths: [path([xa, sillY - H * 0.12, xb, sillY - H * 0.12, xb - W * 0.02, under, xa + W * 0.02, under])], color: tone(e, dark, -0.4), mat: Material.object, detail: 0.6 })
  if (im > 0.2 && W > 60 && !old) e.fill({ paths: wheelsAt.map((w) => ellipse(w.x - way * w.r * 0.34, w.y - w.r * 0.1, w.r * 0.82, w.r * 0.88, 0, 20)), color: tone(e, dark, -0.5), mat: Material.object, detail: 0.7 })

  /* sheet metal */
  const mx = (x0 + x1) / 2, level = Math.atan2(sill[n * 2 + 1]! - sill[1]!, W)
  e.fill({ paths: [body], color: tone(e, c, 0.45), color2: tone(e, c, -0.4), grad: [mx + L.x * W * 0.12, roofY, mx - L.x * W * 0.12, sillY], mat: Material.object, bulge: 0.42, detail: 0.5, flow: { mode: 'angle', at: [level], force: 0.6 } })
  const strip = (a: number, z: number, u: (x: number) => number, d: (x: number) => number, m = 22) => { const p: number[] = [], q: number[] = []; for (let k = 0; k <= m; k++) { const x = lerp(a, z, k / m), y = u(x); p.push(x, y); q.push(x, Math.max(y + 0.5, d(x))) } return path([...p, ...reversed(q)]) }
  if (old) boarded(e, i, v, T, S, c, W, H, line, r)
  else if (im > 0.05 && H > 20) {
    const crease = lerp(belt, sillY, 0.42), t = clamp(H * 0.075, 3, 14)
    // doors turn under toward the sill and pick up the colour of the road
    e.fill({ paths: [strip(x0 + W * 0.004, x1 - W * 0.004, (x) => Math.max(crease, T(x) + H * 0.05), S)], color: come(c, tone(e, c, -0.35), im), color2: come(c, mix(tone(e, c, -0.85), g0, 0.22), im), grad: [0, crease, 0, sillY], mat: Material.object, bulge: 0.25, detail: 0.6, flow: { mode: 'angle', at: [level], force: 0.8 } })
    // roof, hood and boot look up at the sky
    e.fill({ paths: [strip(x0 + W * 0.012, x1 - W * 0.012, (x) => T(x) + 0.5, (x) => T(x) + t * (1 + 0.25 * L.side * ((x - mx) / W)))], color: come(c, mix(tone(e, c, 0.9), e.behind(roofY), 0.2), im), color2: come(c, tone(e, c, 0.35), im), grad: L.side < 0 ? [x0, 0, x1, 0] : [x1, 0, x0, 0], mat: Material.object, detail: 0.7, flow: { mode: 'contour', force: 0.9 } })
    if (H > 44) e.fill({ paths: [strip(x0 + W * 0.02, x1 - W * 0.02, (x) => Math.max(crease - t * 0.5, T(x) + t * 1.2), (x) => crease + t * 0.12)], color: come(c, tone(e, c, 0.85), im), color2: come(c, tone(e, c, 0.1), im), grad: L.side < 0 ? [x0, 0, x1, 0] : [x1, 0, x0, 0], mat: Material.object, detail: 0.8, flow: { mode: 'angle', at: [level], force: 0.9 } })
  }
  glazing(e, i, v, T, c, W, H, line, im, r)
  if (!old) cabinDoors(e, i, v, T, S, c, ink, W, H, line, im)

  /* lamps, bumpers */
  const g = arrive(e, 0.12, 0.45), high = lerp(Math.max(belt, T(front - way * W * 0.03)), sillY, 0.36), lampR = clamp(H * 0.085, 3.5, 17), fx = front - way * (lampR * 0.75 + 1), low = lerp(belt, sillY, 0.84), bh = clamp(H * 0.09, 3, 14)
  if (g > 0.03 && W > 44 && !old) {
    for (const [x, s] of [[front, way], [back, -way]] as const) { const l = W * 0.085, w0 = x + s * bh * 0.55; e.fill({ paths: [curve([w0 - s * l, low - bh * 0.5, w0 - s * bh * 0.4, low - bh * 0.5, w0, low, w0 - s * bh * 0.4, low + bh * 0.5, w0 - s * l, low + bh * 0.45], true, 3)], color: come(c, tone(e, metal, 0.7), g), color2: come(c, tone(e, metal, -0.6), g), grad: [0, low - bh * 0.5, 0, low + bh * 0.5], mat: Material.object, bulge: 0.5, detail: 0.85 }) }
    const warm = mix(e.role('windowLit'), e.role('sunGlow'), 0.4)
    e.fill({ paths: [ellipse(fx, high, lampR * 1.22, lampR * 1.22, 0, 18)], color: come(c, tone(e, metal, 0.2), g), mat: Material.object, detail: 0.85 })
    e.fill({ paths: [ellipse(fx + way * lampR * 0.12, high, lampR * 0.88, lampR * 0.92, 0, 18)], color: come(c, mix(tone(e, e.role('snow'), 0.3), warm, 0.35 + 0.65 * lit), g), mat: lit > 0.4 ? Material.light : Material.object, detail: 0.9, ...(lit > 0.1 ? { glow: 0.8 * lit * g } : {}) })
    e.fill({ paths: [ellipse(back + way * lampR * 0.5, high, lampR * 0.42, lampR * 0.8, 0, 14)], color: come(c, tone(e, e.role('heart'), lit > 0.3 ? 0.8 : 0.1), g), mat: lit > 0.4 ? Material.light : Material.object, detail: 0.9, ...(lit > 0.1 ? { glow: 0.35 * lit * g } : {}) })
    // at night it throws its light down the road
    if (lit > 0.15) { const l = W * 0.9, y = foot + 2, a = floor(e, y); e.shade({ paths: [path([fx, high + 2, fx + way * l, y - H * 0.05, fx + way * l * 1.05, y + H * 0.14, fx + way * W * 0.05, y + H * 0.03])], color: mix(a, warm, 0.72 * lit * g), color2: mix(a, warm, 0.03), grad: [fx, 0, fx + way * l, 0], mat: Material.ground, detail: 0.4 }) }
  }
  if (old) spoked(e, i, wheelsAt, dark, foot, im, W)
  else tyres(e, i, wheelsAt, c, dark, metal, foot, im, W)
  for (const w of wheelsAt) { if (im > 0.05 && w.r > 7 && !old) { const p: number[] = []; for (let j = 0; j <= 14; j++) { const a = Math.PI * (1.02 + (0.96 * j) / 14); p.push(w.x + Math.cos(a) * w.r * 1.13, w.y + Math.sin(a) * w.r * 1.13) } e.line({ pts: path(p), width: clamp(w.r * 0.14, 3, 9), color: tone(e, c, 0.55), alpha: im, role: 'accent', object: i }) } }
  e.line({ pts: path([sill[0]!, sill[1]!, ...top, sill[n * 2]!, sill[n * 2 + 1]!]), width: line, color: ink, object: i })
  e.line({ pts: path(sill), width: line, color: ink, object: i })
  // a handle, a badge
  if (v.trim.length) e.fill({ paths: v.trim.slice(0, 6).map((b) => cutOf2(cornersOf(b), false)).map(path), color: tone(e, metal, 0.6), color2: tone(e, metal, -0.3), grad: [0, belt, 0, sillY], mat: Material.object, bulge: 0.4, detail: 0.9 })
  for (const b of v.trim.slice(0, 6)) { const p = cutOf2(cornersOf(b), false); e.line({ pts: path([...p, p[0]!, p[1]!]), width: Math.max(2.8, line * 0.7), color: ink, closed: true, object: i }) }
  rest(e0, o, i, c, (k) => v.used.has(k))
}

/** Whatever climbs has a rise under it, unless they drew one. */
function knoll(e: Easel, xa: number, xb: number, foot: number, W: number, a: number, [cx, cy]: [number, number]) {
  const g = arrive(e, 0.15, 0.55), c = Math.cos(a), s = Math.sin(a), turn = (x: number, y: number): [number, number] => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c], p = turn(xa, foot), q = turn(xb, foot), up = a < 0 ? q : p, low = a < 0 ? p : q, d = a < 0 ? 1 : -1
  if (g < 0.03 || e.scene.mood !== 'landscape' || low[1] < e.ground.y + 8 || Math.abs(e.ground.at((p[0] + q[0]) / 2) - (p[1] + q[1]) / 2) < W * 0.12) return
  const base = low[1] + W * 0.05, h = (base - up[1]) * g, crest = curve([low[0] - d * W * 0.5, base + 2, low[0] - d * W * 0.12, base - h * 0.03, low[0], base - (base - low[1]) * g, (low[0] + up[0]) / 2, base - (base - (low[1] + up[1]) / 2) * g, up[0], base - h, up[0] + d * W * 0.2, base - h * 1.02, up[0] + d * W * 0.55, base - h * 0.52, up[0] + d * W * 0.95, base + 2], false, 4), soil = e.land(base), turf = mix(e.role('grass'), soil, 0.35)
  e.shade({ paths: [crest], color: tone(e, turf, lamp(e).side === -d ? 0.35 : 0.05), color2: mix(turf, soil, 0.75), grad: [0, base - h, 0, base + 2], mat: Material.ground, bulge: 0.12, detail: 0.4, flow: { mode: 'contour', force: 0.7 } })
}

/** Something to drive on: a lane right across the picture, as wide as the thing needs it. */
function road(e: Easel, o: SceneObject, foot: number, W: number, h0: number) {
  const g = arrive(e, 0.25, 0.7), h = clamp(h0, 9, 44)
  if (g < 0.03 || e.scene.mood !== 'landscape' || foot < e.ground.y + h * 0.7 || W < 40 || e.scene.objects.some((k) => k.kind === 'path')) return
  // only one, however many drive on it
  const first = e.scene.objects.filter((k) => k.kind === 'car' || k.kind === 'bicycle').sort((p, q) => q.box.w - p.box.w || p.box.x - q.box.x)[0]
  if (first && first !== o) return
  const near: number[] = [], far: number[] = [], wave = (x: number) => Math.sin(x / 210 + foot) * 7 + Math.sin(x / 83 + foot * 2) * 2.4, c = e.role('path')
  for (let k = 0; k <= 18; k++) { const x = -30 + (1060 * k) / 18, y = foot + wave(x) - wave(first ? first.box.x + first.box.w / 2 : 500); far.push(x, y - h * 0.62); near.push(x, y + h * 0.7) }
  const soil = e.land(foot)
  e.shade({ paths: [path([...shift(far, 0, -3), ...reversed(shift(near, 0, 4))])], color: come(soil, mix(e.role('grass'), e.role('shadow'), 0.28), 0.7 * g), mat: Material.ground, detail: 0.5, flow: { mode: 'angle', at: [0], force: 0.8 } })
  e.shade({ paths: [path([...far, ...reversed(near)])], color: come(soil, tone(e, c, 0.35), g), color2: come(soil, tone(e, c, -0.25), g), grad: [0, foot - h * 0.6, 0, foot + h * 0.7], mat: Material.ground, detail: 0.45, flow: { mode: 'angle', at: [0], force: 0.9 } })
  // ruts
  for (const v of [-0.14, 0.34]) e.shade({ paths: [path(band(far.map((y, k) => (k % 2 ? y + h * (0.62 + v) : y)), h * 0.12))], color: come(soil, tone(e, c, -0.7), 0.7 * g), mat: Material.ground, detail: 0.6, flow: { mode: 'angle', at: [0], force: 0.9 } })
}

/** Glass from the belt up to the roof, cut by posts; the sky slides across it, somebody sits inside. */
function glazing(e: Easel, i: number, v: Motor, T: (x: number) => number, c: RGB, W: number, H: number, line: number, im: number, r: (k: number) => number) {
  const lit = lamplight(e), ink = e.look.contour(c, e.scene.night), old = handmade(e), glass = mix(old ? tone(e, mix(e.role('window'), mix(e.role('shadow'), ink, 0.5), 0.6), -0.4) : mix(e.role('window'), e.role('skyLow'), 0.28), e.role('windowLit'), 0.14 * lit), g = v.windows.length ? 1 : arrive(e, 0.08, 0.4)
  if (g < 0.03 || H < 14) return
  const t = clamp(H * 0.085, 3, 15), panes: number[][] = [], [a, z] = v.cab, low = v.belt - Math.max(1, H * 0.015)
  if (v.windows.length) for (const w of v.windows) panes.push(cutOf2(upright(w.q, 0.45 * im), w.round).map((y, k, p) => (k % 2 ? Math.max(y, T(p[k - 1]!) + t * 0.8) : clamp(y, v.top[0]! + t * 0.7, v.top[v.top.length - 2]! - t * 0.7))))
  else {
    // where roof and belt leave enough room between them
    const xs: number[] = []
    for (let k = 0; k <= 40; k++) { const x = lerp(a, z, k / 40); if (low - T(x) - t > H * 0.07) xs.push(x) }
    if (xs.length < 4) return
    const xa = xs[0]! + t * 0.35, xb = xs[xs.length - 1]! - t * 0.35, tall = low - Math.min(...xs.map(T)) - t, m = v.posts.length ? v.posts.length + 1 : clamp(Math.round((xb - xa) / (tall * 1.25)), 1, 4), at = v.posts.length ? [xa, ...v.posts, xb] : Array.from({ length: m + 1 }, (_, k) => lerp(xa, xb, k / m + (k > 0 && k < m ? (r(60 + k) - 0.5) * 0.05 - v.way * 0.03 : 0)))
    for (let k = 0; k < m; k++) { const l = at[k]! + (k ? t * 0.42 : 0), q = at[k + 1]! - (k < m - 1 ? t * 0.42 : 0); if (q - l < t * 0.8) continue; const p: number[] = []; for (let j = 0; j <= 8; j++) { const x = lerp(l, q, j / 8); p.push(x, Math.min(low - 1, T(x) + t)) } panes.push([l, low, ...p, q, low]) }
  }
  if (!panes.length) return
  const y0 = Math.min(...panes.flatMap(odd)), y1 = Math.max(...panes.flatMap(odd)), x0 = Math.min(...panes.flatMap((p) => p.filter((_, k) => !(k % 2)))), x1 = Math.max(...panes.flatMap((p) => p.filter((_, k) => !(k % 2))))
  e.fill({ paths: panes.map(path), color: come(c, tone(e, glass, -0.15), g), color2: come(c, tone(e, glass, -0.95), g), grad: [x0, y0, x0 + (y1 - y0) * 0.4, y1], mat: Material.object, detail: 0.75, flow: { mode: 'angle', at: [-0.9], force: 0.6 } })
  // head and shoulders behind the glass, on the front seat
  const who = arrive(e, 0.45, 0.8), h = y1 - y0
  if (who > 0.05 && h > 26) {
    const sx = v.way > 0 ? lerp(x0, x1, 0.66) : lerp(x0, x1, 0.34), room = panes.find((p) => sx > Math.min(p[0]!, p[p.length - 2]!) + h * 0.16 && sx < Math.max(p[0]!, p[p.length - 2]!) - h * 0.16)
    if (room) { const q = h * 0.17, coat = mix(e.role('cloth'), glass, 0.35), skin = mix(e.role('skin'), glass, 0.3), hy = y1 - h * 0.45; e.fill({ paths: [curve([sx - q * 1.7, y1 - 1, sx - q * 1.3, y1 - h * 0.24, sx, y1 - h * 0.31, sx + q * 1.3, y1 - h * 0.24, sx + q * 1.7, y1 - 1], false, 3)], color: come(glass, coat, who), color2: come(glass, tone(e, coat, -0.6), who), grad: [sx - q, 0, sx + q, 0], mat: Material.cloth, detail: 0.85 }); e.fill({ paths: [ellipse(sx + v.way * q * 0.08, hy, q * 0.82, q, 0, 16)], color: come(glass, skin, who), color2: come(glass, tone(e, skin, -0.7), who), grad: [sx + v.way * q, 0, sx - v.way * q, 0], mat: Material.skin, detail: 0.9 }); e.fill({ paths: [curve([sx - v.way * q * 1.05, hy + q * 0.3, sx - v.way * q * 0.95, hy - q * 0.9, sx + v.way * q * 0.1, hy - q * 1.25, sx + v.way * q * 1.25, hy - q * 0.42, sx + v.way * q * 0.1, hy - q * 0.36, sx - v.way * q * 0.45, hy + q * 0.35], true, 3)], color: come(glass, mix(e.role('hair'), glass, 0.2), who), mat: Material.object, detail: 0.9 }) }
  }
  // the sky, slanting across
  const shine = old ? 0 : arrive(e, 0.15, 0.5) * ramp(16, 30, h)
  if (shine > 0.05) { const s: number[][] = []; for (const p of panes) { const l = Math.min(p[0]!, p[p.length - 2]!), q = Math.max(p[0]!, p[p.length - 2]!), w = q - l, up = (x: number) => { let y = y0; for (let k = 2; k + 3 < p.length; k += 2) if (p[k]! <= x && p[k + 2]! >= x) y = lerp(p[k + 1]!, p[k + 3]!, (x - p[k]!) / (p[k + 2]! - p[k]! || 1)); return y }; if (w < h * 0.35) continue; const u = l + w * 0.24, d = Math.min(w * 0.2, h * 0.24), k0 = h * 0.28; if (u + d + k0 < q) s.push([u + k0, up(u + k0) + 1.5, u + d + k0, up(u + d + k0) + 1.5, u + d, y1 - 2, u, y1 - 2]) } if (s.length) e.fill({ paths: s.map(path), color: come(glass, mix(glass, e.role('snow'), 0.42), shine), color2: come(glass, mix(glass, e.role('snow'), 0.12), shine), grad: [0, y0, 0, y1], mat: Material.object, detail: 0.8, flow: { mode: 'angle', at: [-1], force: 0.8 } }) }
  for (const p of panes) e.line({ pts: path([...p, p[0]!, p[1]!]), width: Math.max(2.8, line * 0.8), color: ink, alpha: g, closed: true, object: i })
}

const cutOf2 = (q: Quad, round: boolean): number[] => (round ? Array.from(ellipse((q[0] + q[2]) / 2, (q[1] + q[5]) / 2, (q[2] - q[0]) / 2, (q[5] - q[1]) / 2, 0, 20)) : eased([...q, q[0], q[1], q[2], q[3]], Math.min(q[2] - q[0], q[5] - q[1]) * 0.2).slice(2, -2))

/** Gaps between the doors and a handle for each. */
function cabinDoors(e: Easel, i: number, v: Motor, T: (x: number) => number, S: (x: number) => number, c: RGB, ink: RGB, W: number, H: number, line: number, im: number) {
  const g = arrive(e, 0.2, 0.55) * ramp(60, 110, W)
  if (g < 0.05) return
  const [a, z] = v.cab, w = z - a, taken = (x: number) => v.wheels.some((q) => Math.abs(q.x - x) < q.r * 1.15), n = w > H * 1.7 ? 3 : 2, seams: number[] = []
  for (let k = 0; k <= n; k++) { const x = lerp(a + w * 0.07, z - w * 0.07, k / n); seams.push(x) }
  for (const x of seams) { const y1 = taken(x) ? Math.min(...v.wheels.filter((q) => Math.abs(q.x - x) < q.r * 1.15).map((q) => q.y - Math.sqrt(Math.max(0, (q.r * 1.15) ** 2 - (q.x - x) ** 2)))) : S(x) - H * 0.05, y0 = Math.max(v.belt + H * 0.03, T(x) + H * 0.06); if (y1 - y0 > H * 0.1) e.line({ pts: curve([x, y0, x - v.way * W * 0.004, (y0 + y1) / 2, x - v.way * W * 0.012, y1], false, 2), width: Math.max(2.6, line * 0.62), color: mix(ink, c, 0.25), alpha: 0.85 * g, role: 'detail', object: i }) }
  const y = lerp(v.belt, S((a + z) / 2), 0.2), l = clamp(W * 0.035, 5, 20)
  for (let k = 0; k < n; k++) { const x = (v.way > 0 ? seams[k]! + l * 1.2 : seams[k + 1]! - l * 1.2); e.line({ pts: path([x - l / 2, y, x + l / 2, y + 0.5]), width: clamp(H * 0.03, 3, 6), color: tone(e, mix(e.role('metal'), e.role('snow'), 0.4), 0.4), alpha: g * im, role: 'accent', object: i }) }
}

/** Boards instead of sheet metal: joints that run along it below the windows, and battens nailed across. */
function boarded(e: Easel, i: number, v: Motor, T: (x: number) => number, S: (x: number) => number, c: RGB, W: number, H: number, line: number, r: (k: number) => number) {
  const g = arrive(e, 0.1, 0.45), x0 = v.top[0]!, x1 = v.top[v.top.length - 2]!, n = clamp(Math.round((H * 0.55) / 17), 2, 5), joints: number[][] = []
  if (g < 0.05 || H < 20 || W < 40) return
  const low = (x: number) => Math.max(v.belt, T(x) + H * 0.05)
  for (let k = 1; k < n; k++) { const p: number[] = []; for (let j = 0; j <= 12; j++) { const x = lerp(x0 + W * 0.012, x1 - W * 0.012, j / 12), y = lerp(v.belt, S(x), k / n) + (r(90 + k * 13 + j) - 0.5) * 1.8; if (y > T(x) + H * 0.05) p.push(x, y) } if (p.length > 6) joints.push(p) }
  const ink = e.look.contour(c, e.scene.night)
  for (const p of joints) e.line({ pts: curve(p, false), width: clamp(H * 0.013, 2.4, 3.4), color: ink, alpha: 0.85 * g, role: 'detail', object: i })
  const w = clamp(W * 0.02, 4, 12), at = [x0 + W * 0.04, ...(W > 110 ? [lerp(v.cab[0], v.cab[1], 0.5) + (r(130) - 0.5) * W * 0.03] : []), x1 - W * 0.04].filter((x) => S(x) - low(x) > H * 0.12), slat = (x: number, k: number): number[] => [x - w / 2, low(x) + 1, x + w / 2, low(x) + 1, x + w / 2 + (r(140 + k) - 0.5) * 2, S(x) - 1, x - w / 2, S(x) - 1]
  for (const [n, x] of at.entries()) { const q = slat(x, n); for (const k of [0, 1]) e.line({ pts: path([q[k * 2]!, q[1]!, q[6 - k * 2]!, q[5]!]), width: Math.max(2.4, line * 0.55), color: ink, alpha: 0.8 * g, role: 'detail', object: i }) }
}

/** Spokes of wood, `m` to a wheel, `t` thick at the rim. */
const staves = (w: Wheel, m: number, t: number, high: number): Path[] => Array.from({ length: m }, (_, k) => { const a = ((k + 0.3) / m) * Math.PI * 2 + w.x * 0.03, c = Math.cos(a), s = Math.sin(a), p = (d: number, u: number): P2 => [w.x + c * d - s * u, w.y + (s * d + c * u) * high]; return path([...p(w.r * 0.12, -t * 1.2), ...p(w.r * 0.84, -t), ...p(w.r * 0.84, t), ...p(w.r * 0.12, t * 1.2)]) })
/** Wheels of a wheelwright: bent ash, spokes, a nave, and air between them. */
function spoked(e: Easel, i: number, wheels: Wheel[], dark: RGB, foot: number, im: number, W: number) {
  const g = arrive(e, 0.05, 0.4), wood = mix(e.role('wood'), dark, 0.3), high = (w: Wheel) => lerp(w.tall, 1, 0.75 * im), disc = (w: Wheel, k: number, m = 28) => ellipse(w.x, w.y, w.r * k, w.r * k * high(w), 0, m), top = Math.min(...wheels.map((w) => w.y - w.r)), ink = e.look.contour(wood, e.scene.night)
  e.fill({ paths: wheels.map((w) => disc(w, 1)), color: tone(e, wood, 0.45), color2: tone(e, wood, -0.35), grad: [0, top, 0, foot], mat: Material.object, bulge: 0.35, detail: 0.75, flow: { mode: 'contour', force: 0.8 } })
  const big = wheels.filter((w) => w.r > 9)
  if (big.length && g > 0.03) {
    e.fill({ paths: big.map((w) => disc(w, 0.78)), color: come(wood, tone(e, mix(ink, dark, 0.35), -0.2), g), mat: Material.object, detail: 0.85 })
    e.fill({ paths: big.flatMap((w) => staves(w, w.r > 26 ? 10 : w.r > 15 ? 8 : 6, Math.max(1.3, w.r * 0.045), high(w))), color: come(wood, tone(e, wood, 0.6), g), mat: Material.wood, detail: 0.95 })
    e.fill({ paths: big.map((w) => disc(w, 0.19, 16)), color: come(wood, tone(e, wood, 0.8), g), color2: come(wood, tone(e, wood, -0.3), g), grad: [0, big[0]!.y - big[0]!.r * 0.2, 0, big[0]!.y + big[0]!.r * 0.2], mat: Material.object, bulge: 0.6, detail: 0.95 })
  }
  const ring = (w: Wheel, k: number, width: number, alpha: number) => { const p = disc(w, k); e.line({ pts: path([...p, p[0]!, p[1]!]), width, color: ink, alpha, closed: true, object: i }) }
  for (const w of wheels) { ring(w, 1, clamp(W * 0.011, 2.8, 5), 1); if (w.r > 13) { ring(w, 0.78, 2.6, 0.8 * g); ring(w, 0.19, 2.6, 0.9 * g) } }
}

/** Tyres that carry weight, rims that catch the light. */
function tyres(e: Easel, i: number, wheels: Wheel[], c: RGB, dark: RGB, metal: RGB, foot: number, im: number, W: number) {
  const L = lamp(e), high = (w: Wheel) => lerp(w.tall, 1, 0.75 * im), wide = (w: Wheel) => 1, disc = (w: Wheel, k: number, m = 26) => { const p = ellipse(w.x, w.y, w.r * k * wide(w), w.r * k * high(w), 0, m); if (k > 0.9) for (let j = 1; j < p.length; j += 2) p[j] = Math.min(p[j]!, foot - w.r * 0.045 * im); return p }
  const top = Math.min(...wheels.map((w) => w.y - w.r)), rubber = mix(dark, e.role('metal'), 0.12)
  e.fill({ paths: wheels.map((w) => disc(w, 1)), color: tone(e, rubber, 0.35), color2: tone(e, rubber, -0.4), grad: [0, top, 0, foot], mat: Material.object, bulge: 0.35, detail: 0.75, flow: { mode: 'contour', force: 0.8 } })
  if (Math.max(...wheels.map((w) => w.r)) < 6) return
  e.fill({ paths: wheels.map((w) => disc(w, 0.57)), color: come(rubber, tone(e, mix(metal, rubber, 0.16), 0.35), im), color2: come(rubber, tone(e, mix(metal, rubber, 0.3), -0.75), im), grad: [wheels[0]!.x, top + wheels[0]!.r * 0.4, wheels[0]!.x, foot - wheels[0]!.r * 0.4], mat: Material.object, bulge: 0.6, detail: 0.85 })
  const big = wheels.filter((w) => w.r > 13), g = arrive(e, 0.1, 0.45)
  if (big.length && g > 0.05) {
    // five openings in the rim, then the cap in the middle in the colour of the car
    e.fill({ paths: big.flatMap((w) => Array.from({ length: 5 }, (_, k) => { const a = (k / 5) * Math.PI * 2 + w.x * 0.05; return ellipse(w.x + Math.cos(a) * w.r * 0.39, w.y + Math.sin(a) * w.r * 0.39 * high(w), w.r * 0.13, w.r * 0.085, a + Math.PI / 2, 10) })), color: come(metal, tone(e, rubber, 0), g), mat: Material.object, detail: 1 })
    e.fill({ paths: big.map((w) => disc(w, 0.19, 14)), color: come(metal, tone(e, c, 0.5), g), color2: come(metal, tone(e, c, -0.4), g), grad: [0, big[0]!.y - big[0]!.r * 0.2, 0, big[0]!.y + big[0]!.r * 0.2], mat: Material.object, bulge: 0.6, detail: 1 })
  }
  const ink = e.look.contour(rubber, e.scene.night)
  for (const w of wheels) {
    const p = disc(w, 1)
    e.line({ pts: path([...p, p[0]!, p[1]!]), width: clamp(W * 0.011, 2.8, 5), color: ink, closed: true, object: i })
    if (w.r > 12) { const a0 = Math.atan2(L.y, L.x), q: number[] = []; for (let k = 0; k <= 8; k++) { const a = a0 - 0.75 + (1.5 * k) / 8; q.push(w.x + Math.cos(a) * w.r * 0.81, w.y + Math.sin(a) * w.r * 0.81 * high(w)) } e.line({ pts: path(q), width: clamp(w.r * 0.09, 2.6, 6), color: tone(e, rubber, 1), alpha: 0.8 * im, role: 'accent', object: i }) }
  }
}

/* ------------------------------------------------------------------ balloon */

const mx_ = (b: Box) => b.x + b.w / 2, my_ = (b: Box) => b.y + b.h / 2
const joined = (a: Box, b: Box): Box => { const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y); return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y } }

interface Aerostat { wall: number[]; bag: Box; basket: Box | null; ropes: number; string: number[] | null; seams: number; bagInk: Ink[]; basketInk: Ink[]; used: Set<number> }
function readBalloon(e: Easel, o: SceneObject): Aerostat | null {
  const used = new Set<number>()
  let ink = inkOf(e, o)
  if (!ink.length) return null
  // the knot of a toy came with its string: we tie our own
  const loop = ink.find(({ s }) => s.role === 'outline')?.s.box, knot = loop ? ink.filter(({ s }) => s.role === 'string' && s.box.w < loop.w * 0.35 && s.box.h < loop.h * 0.3 && s.box.y < loop.y + loop.h * 1.1) : []
  if (knot.length && ink.some((q) => q.s.role === 'string' && !knot.includes(q))) { ink = ink.filter((q) => !knot.includes(q)); for (const q of knot) used.add(q.k) }
  // a basket is wider than a rope, whatever anybody called it
  const b = ink.map(({ s }) => s.box).reduce(joined), given = four(o.parts.basket)[0] ?? null, P = given && given.w > b.w * 0.07 && given.w > given.h * 0.3 ? given : null, cord = (s: CleanStroke) => !s.closed && s.box.h > s.box.w * 1.8 && straight(s) > 0.88
  // the lowest compact thing, smaller than what carries it
  const low = ink.filter(({ s }) => (s.role === 'basket' && !cord(s)) || (P ? s.role !== 'outline' && s.box.x > P.x - P.w * 0.2 && s.box.x + s.box.w < P.x + P.w * 1.2 && my_(s.box) > P.y && s.box.y > P.y - P.h * 0.5 : s.role !== 'string' && !cord(s) && ink.length > 1 && s.box.y > b.y + b.h * 0.5 && s.box.y + s.box.h > b.y + b.h * 0.8 && s.box.w > b.w * 0.1 && (ringlike(s) || straight(s) < 0.82)))
  if (low.length && !P) { const u = low.map(({ s }) => s.box).reduce(joined); for (const q of ink) if (!low.includes(q) && !q.s.role && q.s.box.x > u.x - u.w * 0.25 && q.s.box.x + q.s.box.w < u.x + u.w * 1.25 && my_(q.s.box) > u.y - u.h * 0.15) low.push(q) }
  const others = ink.filter((q) => !low.includes(q)), pool = others.length ? others : ink, big = pool.find(({ s }) => s.role === 'outline') ?? pool.slice().sort((p, q) => q.s.box.w * q.s.box.h - p.s.box.w * p.s.box.h)[0]!
  const B = big.s.box, inner = ({ s }: Ink) => s.box.x > B.x + B.w * 0.1 && s.box.x + s.box.w < B.x + B.w * 0.9 && s.box.y > B.y - B.h * 0.05 && s.box.y + s.box.h < B.y + B.h * 1.06, seams = pool.filter((q) => q !== big && (q.s.role === 'seam' || (inner(q) && q.s.box.h > B.h * 0.2)))
  const bagInk = pool.filter((q) => q === big || (!seams.includes(q) && q.s.role !== 'rope' && q.s.role !== 'string' && q.s.box.h > B.h * 0.3 && q.s.box.y < B.y + B.h * 0.66)), bag = bagInk.map(({ s }) => s.box).reduce(joined)
  // drawn in one go, the bag ends where the basket begins
  const y1 = P && P.y > bag.y + bag.h * 0.4 ? Math.min(bag.y + bag.h, P.y) : bag.y + bag.h, wall = walls(bagInk.map(({ s }) => (s.closed ? [...s.pts, s.pts[0]!, s.pts[1]!] : s.pts)), bag.y, y1, 30)
  const hang = pool.filter((q) => !bagInk.includes(q) && !seams.includes(q)), basket = P ?? (low.length ? low.map(({ s }) => s.box).reduce(joined) : null), lone = !basket && hang.length === 1 && hang[0]!.s.box.y > bag.y + bag.h * 0.6 && !ringlike(hang[0]!.s) ? hang[0]! : null
  for (const q of [...bagInk, ...low, ...seams]) used.add(q.k)
  for (const q of hang) if (q === lone || q.s.role === 'rope' || q.s.role === 'string' || (q.s.box.y > bag.y + bag.h * 0.5 && (q.s.box.w < bag.w * 0.6 || q.s.box.h < bag.h * 0.3))) used.add(q.k)
  return wall.length ? { wall, bag: { ...bag, h: y1 - bag.y }, basket, ropes: hang.filter(({ s }) => s.box.h > s.box.w * 0.7).length, string: lone ? Array.from(lone.s.pts) : null, seams: seams.filter(({ s }) => s.box.h > s.box.w).length, bagInk, basketInk: low, used } : null
}

export function balloon(e: Easel, o: SceneObject, i: number) {
  const v = readBalloon(e, o)
  if (!v) return
  // without a basket it is a toy on a string, unless it is as large as a real one and flies over a country
  if (!v.basket && (v.string || v.ropes < 2) && !(outside_(e) && v.bag.h > 230 && !v.string)) return toy(e, o, i, v)
  const im = arrive(e, 0.05, 0.5), r = dice(e, o), L = lamp(e), known = o.strokes.some((k) => e.scene.strokes[k]!.role), W = v.bag.w, S0 = spindle(v.wall, 0, lerp(1, 0.4, im)), lit = lamplight(e), line = clamp(W * 0.012, 3, 5.5)
  const basket: Box = v.basket ?? { x: S0.at(0.5, 0)[0] - W * 0.14, y: v.bag.y + v.bag.h + W * 0.26, w: W * 0.28, h: W * 0.2 }, own = v.basket ? 1 : arrive(e, 0.05, 0.35)
  /* the bag: theirs above its widest line, below it the cloth is drawn together toward the burner */
  const y0 = v.bag.y, H0 = v.bag.h, y1 = y0 + H0, gap = Math.max(0, basket.y - y1), mh = clamp(basket.w * 0.44, W * 0.085, W * 0.19), ye = Math.min(y1 + clamp(gap * 0.42, 0, W * 0.3) * im, Math.max(y0 + v.bag.h * 0.5, basket.y - mh * 0.16)), bx = mx_(basket)
  let t0 = 0.3
  for (let k = 0; k <= 20; k++) if (S0.half(k / 20) > S0.half(t0) * 0.985) t0 = k / 20
  const yq = Math.min(lerp(y0, y1, t0), lerp(y0, ye, 0.62)), wide = S0.half((yq - y0) / v.bag.h), left: number[] = [], right: number[] = [], mids: number[] = [], halves: number[] = [], spot = (k: number) => lerp(1 - Math.cos((k / 26) * Math.PI * 0.5), k / 26, 0.35)
  for (let k = 0; k <= 26; k++) {
    const y = lerp(y0, ye, spot(k)), t = Math.min(1, (y - y0) / v.bag.h), s = clamp((y - yq) / Math.max(1, ye - yq), 0, 1), cone = lerp(wide, mh, s ** 1.5), h0 = S0.half(Math.min(t, 0.985)), h = y <= yq ? h0 : lerp(h0, cone, (h0 > cone ? 0.72 : 0.95) * im), x = lerp(S0.at(t, 0)[0], bx, y > y1 ? (0.6 * (y - y1)) / Math.max(1, basket.y - y1) : 0)
    // the crown is round, not cut off
    mids.push(k, x); halves.push(k, k ? lerp(h, Math.min(h, wide * Math.sqrt(clamp(spot(k) * 9, 0, 1))), im) : 0)
  }
  { const a = calm(mids, 0.5 * im, 14), z = calm(halves, 0.45 * im, 3); for (let k = 0; k <= 26; k++) { const y = lerp(y0, ye, spot(k)), x = a[k * 2 + 1]!, h = z[k * 2 + 1]!; left.push(x - h, y); right.push(x + h, y) } }
  const S = spindle([...left, ...reversed(right)], 0, 1, 40), cx = S.at(0.4, 0)[0], H = ye - y0, high = clamp((e.ground.y - (y0 + H * 0.6)) / 320, -0.4, 1), hoop = -0.24 * high
  /* cloth in gores, light and dark by turns */
  const c = dyeOf(e, o, v.bagInk.map((q) => q.k), (x, y) => { const q = span(path(v.wall), y); return !!q && x > q[0] && x < q[1] }) ?? (!known && o.tint ? e.tinted(o.tint) : choice(e, ['roof', 'heart', 'formB', 'clothAlt', 'formE'], r(1), o.box.y + o.box.h * 0.35)), ink = e.look.contour(c, e.scene.night)
  const kind = r(2), g = arrive(e, 0.12, 0.5), pale = mix(c, e.role('snow'), 0.8), gold = mix(c, e.role('sun'), 0.78), other = come(c, kind < 0.5 ? pale : gold, g), n = v.seams > 1 ? clamp(v.seams + 1, 3, 10) : clamp(Math.round(W / 30), 4, 8), warm = e.role('windowLit'), at = (k: number) => Math.sin((k / n - 0.5) * Math.PI)
  const from: [number, number] = [cx + L.x * W * 0.42, y0 + H * 0.04], to: [number, number] = [cx - L.x * W * 0.42, y0 + H * 0.96]
  for (let k = 0; k < n; k++) {
    const u0 = at(k), u1 = at(k + 1), mid = (u0 + u1) / 2, col = n % 2 === 0 && kind > 0.8 ? [c, other, pale][k % 3]! : k % 2 ? other : c, face = clamp(mid * L.x * 1.25 - 0.1 * L.y, -1, 1), glow = lit * 0.5 * (1 - 0.6 * Math.abs(mid))
    e.fill({ paths: [path(S.band(u0, u1, 0, 1, 18))], color: mix(tone(e, col, clamp(face * 0.75 + 0.35 * im, -1, 1)), warm, glow * 0.4), color2: mix(tone(e, col, clamp(face * 0.75 - 0.55 * im, -1, 1)), warm, glow), grad: [...from, ...to], mat: Material.cloth, bulge: 0.3 * im, detail: 0.55, flow: { mode: 'contour', force: 0.85 }, ...(glow > 0.05 ? { glow } : {}) })
  }
  // a wide belt round its widest line, set with discs
  const ring = arrive(e, 0.3, 0.7) * ramp(60, 110, W), tq = clamp((yq - y0) / H, 0.3, 0.56)
  if (ring > 0.04) {
    const a = tq - 0.05, z = tq + 0.075, belt = kind < 0.5 ? mix(c, e.role('shadow'), 0.28) : mix(c, e.role('snow'), 0.72), strip = [...S.ring(a, -0.998, 0.998, hoop, 16), ...reversed(S.ring(z, -0.998, 0.998, hoop, 16))], dir: [number, number, number, number] = L.side < 0 ? [cx - W * 0.4, 0, cx + W * 0.5, 0] : [cx + W * 0.4, 0, cx - W * 0.5, 0]
    e.fill({ paths: [path(strip)], color: come(c, tone(e, belt, 0.5), ring), color2: come(c, tone(e, belt, -0.75), ring), grad: dir, mat: Material.cloth, detail: 0.7, flow: { mode: 'angle', at: [0], force: 0.7 }, ...(lit > 0.1 ? { glow: 0.3 * lit } : {}) })
    if (W > 90) e.fill({ paths: Array.from({ length: n }, (_, k) => { const u = (at(k) + at(k + 1)) / 2, q = S.ring((a + z) / 2, u, u + 0.001, hoop, 1), h = (z - a) * H * 0.27; return ellipse(q[0]!, q[1]!, h * Math.max(0.3, Math.sqrt(1 - u * u)), h, 0, 14) }), color: come(c, tone(e, gold, 0.45), ring), color2: come(c, tone(e, gold, -0.7), ring), grad: dir, mat: Material.cloth, detail: 0.9 })
  }
  // where the light strikes it
  if (im > 0.1 && W > 50) { const s = -L.side, p = S.band(-0.7 * s, -0.42 * s, 0.14, 0.4, 7), q = tone(e, kind < 0.5 ? c : other, 0.95); e.fill({ paths: [path(p)], color: come(c, mix(q, e.role('snow'), 0.42), 0.75 * im), color2: come(c, q, 0.6 * im), grad: [S.at(0.14, -0.6 * s)[0], y0 + H * 0.14, S.at(0.4, -0.5 * s)[0], y0 + H * 0.42], mat: Material.cloth, detail: 0.75, flow: { mode: 'contour', force: 0.8 } }) }
  for (let k = 1; k < n; k++) { const u = at(k), q: number[] = []; for (let j = 0; j <= 14; j++) q.push(...S.at(0.012 + (j / 14) * 0.975, u)); e.line({ pts: path(q), width: Math.max(2.6, line * 0.6), color: ink, alpha: 0.7 * (v.seams > k - 1 ? 1 : im), role: 'detail', object: i }) }
  // the crown closes it above
  const [tx, ty] = S.at(0.012, 0), tr = S.half(0.012) * 1.04, th = Math.max(1.5, tr * 0.34)
  e.fill({ paths: [ellipse(tx, ty + th * 0.2, tr, th, 0, 20)], color: tone(e, other, 0.6), color2: tone(e, other, -0.2), grad: [tx + L.x * tr, 0, tx - L.x * tr, 0], mat: Material.cloth, detail: 0.85 })
  /* the mouth, seen from below, with fire in it */
  const [ox, oy] = S.at(0.995, 0), rx = S.half(0.985), ry = Math.max(2, rx * (0.2 + 0.12 * Math.max(0, high))), fire = Math.max(0.35 * im, lit)
  if (rx > 4) e.fill({ paths: [ellipse(ox, oy, rx, ry, 0, 24)], color: mix(tone(e, mix(c, e.role('shadow'), 0.4), -0.6), warm, 0.75 * fire), color2: tone(e, mix(c, e.role('shadow'), 0.45), -0.8), grad: [ox, oy, 1, rx], radial: true, mat: Material.cloth, detail: 0.8, ...(lit > 0.1 ? { glow: 0.6 * lit } : {}) })
  e.line({ pts: path([...S.band(-1, -1, 0, 0.995, 24).slice(0, 50), ...Array.from({ length: 9 }, (_, j) => { const a = Math.PI * (1 - j / 8); return [ox + Math.cos(a) * rx, Math.min(oy + Math.sin(a) * ry, Math.max(oy, basket.y))] }).flat(), ...reversed(S.band(1, 1, 0, 0.995, 24).slice(0, 50)), ...Array.from({ length: 7 }, (_, j) => { const a = -(Math.PI * (j + 0.6)) / 7.2; return [tx + Math.cos(a) * tr, ty + th * 0.2 + Math.sin(a) * th] }).flat()]), width: line, color: ink, closed: true, object: i })
  if (rx > 9) e.line({ pts: path(Array.from({ length: 11 }, (_, j) => { const a = Math.PI * (1 + j / 10); return [ox + Math.cos(a) * rx, oy + Math.sin(a) * ry] }).flat()), width: line * 0.75, color: ink, alpha: im, object: i })
  gondola(e, i, v, basket, own, [ox, oy, rx, ry], W, L, lit, r)
  // far below, its shadow on the fields
  if (outside_(e) && basket.y + basket.h < e.ground.y - 6) { const f = arrive(e, 0.25, 0.7) * (1 - e.scene.night * 0.6), y = lerp(e.ground.y, 800, 0.3), w = W * 0.34, x = clamp(cx - L.x * 60, 40, 960), a = e.soil(x, y); if (f > 0.04 && e.scene.mood === 'landscape') e.shade({ paths: [ellipse(x, y, w, w * 0.17, 0, 24)], color: mix(a, e.role('shadow'), 0.2 * f), color2: mix(a, e.role('shadow'), 0.01 * f), grad: [x, y, w * 0.1, w], radial: true, mat: Material.shadow, detail: 0.3 }) }
  else floorShadow(e, [path(S.band(-1, 1)), path([basket.x, basket.y, basket.x + basket.w, basket.y, basket.x + basket.w, basket.y + basket.h, basket.x, basket.y + basket.h])], basket.y + basket.h, 0.7)
  rest(e, o, i, c, (k, s) => v.used.has(k) || !s.thin, { cord: mix(e.role('trunk'), e.role('shadow'), 0.3) })
}
const outside_ = (e: Easel) => e.scene.mood === 'landscape' || e.scene.mood === 'seascape'

/** Ropes, burner, wicker basket, and somebody who looks over the edge. */
function gondola(e: Easel, i: number, v: Aerostat, b: Box, g: number, [ox, oy, rx, ry]: number[], W: number, L: ReturnType<typeof lamp>, lit: number, r: (k: number) => number) {
  if (g < 0.03) return
  const im = arrive(e, 0.05, 0.5), dyed = v.basketInk.find(({ s }) => !s.neutral), c = dyed ? e.tinted(dyed.s.color) : mix(e.role('wood'), e.role('sun'), 0.22), ink = e.look.contour(c, e.scene.night), line = clamp(W * 0.01, 2.8, 5), w = b.w, h = clamp(b.h, w * 0.35, w * 1.6), x0 = b.x, x1 = b.x + w, y0 = b.y, y1 = b.y + h, air = e.behind(clamp(y0, 0, 790)), mx = (x0 + x1) / 2
  const free = y0 - (oy! + ry!), rope = mix(e.role('trunk'), e.role('shadow'), 0.3), n = clamp(v.ropes || 4, 2, 5)
  if (free > 2) for (let k = 0; k < n; k++) { const u = (k / (n - 1)) * 2 - 1, back = Math.abs(u) < 0.9, a = [ox! + u * rx! * 0.97, oy! + Math.sqrt(1 - u * u * 0.94) * ry! * 0.9 * (back ? 1 : 0.2)]; e.line({ pts: path([a[0]!, a[1]!, mx + u * w * 0.47, y0 + h * 0.03]), width: clamp(W * 0.008, 2.6, 4), color: back ? mix(rope, air, 0.25) : rope, alpha: g * (v.ropes ? 1 : arrive(e, 0.02, 0.25)), role: back ? 'detail' : 'contour', object: i }) }
  // the burner, and its flame that keeps the whole thing up
  const f = arrive(e, 0.2, 0.55) * g
  if (f > 0.04 && free > 12 && w > 16) {
    const q = clamp(w * 0.13, 3, 12), by = y0 - free * 0.22, l = Math.min(free * 0.7 + ry! * 1.2, w * 0.9), mx = lerp(x0 + w / 2, ox!, 0.3)
    e.fill({ paths: [leaf(mx, by, Math.atan2(oy! - by, (ox! - mx) * 0.6), l, q * 1.9)], color: come(air, mix(e.role('sun'), e.role('heart'), 0.3), f), color2: come(air, e.role('sunGlow'), f), grad: [0, by - l, 0, by], mat: Material.light, detail: 0.9, glow: 0.8 * f, flow: { mode: 'flame', at: [mx, by, by - l], force: 0.8 } })
    e.fill({ paths: [path([mx - q, by, mx + q, by, mx + q * 0.7, by + q * 0.9, mx - q * 0.7, by + q * 0.9])], color: come(air, tone(e, e.role('metal'), -0.2), f), mat: Material.object, detail: 0.9 })
  }
  // people
  const p = arrive(e, 0.4, 0.75) * g
  if (p > 0.05 && w > 30 && free > w * 0.22) for (let k = 0; k < (w > 50 ? 2 : 1); k++) {
    const q = clamp(w * 0.1, 4, 13), x = mx + w * (w > 50 ? (k ? 0.24 : -0.2) : 0.1 * (r(30) - 0.5)), y = y0 - q * (1.15 + 0.35 * r(31 + k)), cloth = e.role(k ? 'clothAlt' : 'cloth')
    e.fill({ paths: [curve([x - q * 1.25, y0 + q * 0.6, x - q * 1.1, y + q * 1.25, x, y + q * 0.75, x + q * 1.1, y + q * 1.25, x + q * 1.25, y0 + q * 0.6], true, 3)], color: come(air, tone(e, cloth, 0.3), p), color2: come(air, tone(e, cloth, -0.4), p), grad: [x + L.x * q, 0, x - L.x * q, 0], mat: Material.cloth, bulge: 0.4, detail: 0.9 })
    e.fill({ paths: [ellipse(x, y, q * 0.82, q * 0.95, 0, 14)], color: come(air, tone(e, e.role('skin'), 0.3), p), color2: come(air, tone(e, e.role('skinShade'), -0.2), p), grad: [x + L.x * q, y - q * 0.5, x - L.x * q, y + q * 0.5], mat: Material.skin, bulge: 0.6, detail: 0.95 })
    e.fill({ paths: [curve([x - q * 0.95, y - q * 0.05, x - q * 0.8, y - q * 0.95, x, y - q * 1.25, x + q * 0.8, y - q * 0.95, x + q * 0.95, y - q * 0.05, x, y - q * 0.45], true, 3)], color: come(air, tone(e, k ? e.role('hair') : mix(e.role('hair'), e.role('sun'), 0.4), 0), p), mat: Material.object, detail: 0.95 })
  }
  // wicker: rounded below, a padded edge above
  const k = w * 0.12 * im, side = (s: number) => [mx + s * w * 0.5, y0, mx + s * w * lerp(0.5, 0.47, im), lerp(y0, y1, 0.55), mx + s * w * lerp(0.5, 0.43, im), y1 - k * 0.4], body = path([...side(-1), mx - w * 0.5 + k * 1.6, y1, mx + w * 0.5 - k * 1.6, y1, ...reversed(side(1))]), glow = 0.25 * lit
  e.fill({ paths: [body], color: come(air, mix(tone(e, c, 0.5), e.role('windowLit'), glow), g), color2: come(air, tone(e, c, -0.75), g), grad: [mx + L.x * w * 0.45, y0, mx - L.x * w * 0.45, y1], mat: Material.wood, bulge: 0.4, detail: 0.7, flow: { mode: 'angle', at: [0], force: 0.7 } })
  const weave = arrive(e, 0.15, 0.5) * g
  if (weave > 0.05 && w > 26 && h > 16) { const nx = clamp(Math.round(w / 9), 3, 9), ny = clamp(Math.round(h / 8), 2, 6), q: Float32Array[] = []; for (let a = 0; a < nx; a++) for (let z = 0; z < ny; z++) if ((a + z) % 2) { const t = (z + 0.62) / (ny + 0.35), hw = w * lerp(0.48, 0.42, t), x = mx - hw + ((a + 0.12) / nx) * hw * 2, y = lerp(y0, y1, 0.16 + 0.8 * ((z + 0.12) / ny)), ww = (hw * 1.52) / nx, hh = (h * 0.6) / ny; q.push(path([x, y, x + ww, y, x + ww, y + hh, x, y + hh])) } e.fill({ paths: q, color: come(c, tone(e, c, -0.55), weave), color2: come(c, tone(e, c, -0.95), weave), grad: [mx + L.x * w * 0.4, y0, mx - L.x * w * 0.4, y1], mat: Material.wood, detail: 0.9, flow: { mode: 'angle', at: [0], force: 0.8 } }) }
  e.line({ pts: path([...body, body[0]!, body[1]!]), width: line, color: ink, alpha: g, closed: true, object: i })
  const e1 = clamp(h * 0.15, 3.5, 12) * lerp(0.6, 1, im), trim = mix(c, e.role('trunk'), 0.6)
  e.fill({ paths: [path(band([x0 - e1 * 0.35, y0 + e1 * 0.3, x1 + e1 * 0.35, y0 + e1 * 0.3], e1))], color: come(air, tone(e, trim, 0.55), g), color2: come(air, tone(e, trim, -0.5), g), grad: L.side < 0 ? [x0, 0, x1, 0] : [x1, 0, x0, 0], mat: Material.wood, bulge: 0.6, detail: 0.9 })
  e.line({ pts: path([x0 - e1 * 0.35, y0 + e1 * 0.85, x1 + e1 * 0.35, y0 + e1 * 0.85]), width: Math.max(2.6, line * 0.7), color: ink, alpha: g * im, role: 'detail', object: i })
}

/** A balloon from the fair: shining skin, a knot, a string that has let go. */
function toy(e: Easel, o: SceneObject, i: number, v: Aerostat) {
  const im = arrive(e, 0.05, 0.5), r = dice(e, o), L = lamp(e), known = o.strokes.some((k) => e.scene.strokes[k]!.role), S = spindle(v.wall, 0, lerp(1, 0.45, im)), W = v.bag.w, H = v.bag.h, y1 = v.bag.y + H, s = -L.side, line = clamp(W * 0.018, 3, 5.5), cx = S.at(0.45, 0)[0], [kx, ky] = [S.at(1, 0)[0], y1]
  const c = dyeOf(e, o, v.bagInk.map((q) => q.k), (x, y) => { const q = span(path(v.wall), y); return !!q && x > q[0] && x < q[1] }) ?? (!known && o.tint ? e.tinted(o.tint) : choice(e, ['heart', 'formB', 'formE', 'clothAlt', 'formA'], r(1), o.box.y + o.box.h * 0.35)), ink = e.look.contour(c, e.scene.night), f = clamp(W * 0.075, 4, 15)
  // it narrows to the knot; the crown stays round
  const left: number[] = [], right: number[] = []
  for (let k = 0; k <= 26; k++) { const t = k / 26, h = S.half(clamp(t, 0.015, 0.985)) * lerp(1, Math.min(Math.sqrt(clamp(k / 2.4, 0, 1)), Math.sqrt(clamp((26.4 - k) / 2.8, 0, 1))), Math.max(im, 0.85)), x = S.at(t, 0)[0]; left.push(x - h, v.bag.y + t * H); right.push(x + h, v.bag.y + t * H) }
  const body = path([...left, ...reversed(right)]), T = spindle(body, 0, 1), air = e.behind(clamp(y1 + 20, 0, 790)), cord = mix(e.look.contour(air, e.scene.night), air, 0.25)
  // the string
  const len = clamp(H * 1.05, 40, Math.max(40, 770 - y1)), own = v.string ? (v.string[1]! < v.string[v.string.length - 1]! ? v.string : reversed(v.string)) : null, bow = (r(3) < 0.5 ? -1 : 1) * len * 0.09, tail = own ? tied(own, kx, ky + f * 0.7) : Array.from(curve([kx, ky + f * 0.7, kx + bow, ky + len * 0.3, kx - bow * 0.9, ky + len * 0.62, kx + bow * 0.7, ky + len * 0.9, kx + bow * 0.2, ky + len], false, 4)), g = own ? 1 : arrive(e, 0.08, 0.4)
  if (g > 0.04) e.line({ pts: path(own ? tail : tail.slice(0, Math.max(4, Math.round((tail.length / 2) * g) * 2))), width: clamp(W * 0.012, 2.8, 4), color: cord, alpha: g, object: i })
  if (!afloatAt(e, y1)) floorShadow(e, body, Math.max(...odd(tail)), 0.6)
  e.fill({ paths: [path([kx - f * 0.18, ky - f * 0.35, kx + f * 0.18, ky - f * 0.35, kx + f * 0.62, ky + f * 0.8, kx, ky + f * 0.62, kx - f * 0.62, ky + f * 0.8])], color: tone(e, c, -0.1), color2: tone(e, c, -0.7), grad: [0, ky, 0, ky + f], mat: Material.object, detail: 0.9 })
  e.fill({ paths: [body], color: tone(e, c, 0.75), color2: tone(e, c, -0.4), grad: [cx + L.x * W * 0.22, v.bag.y + H * 0.42 + L.y * H * 0.2, W * 0.06, Math.max(W, H) * 0.68], radial: true, mat: Material.object, bulge: 0.7, detail: 0.5, flow: { mode: 'contour', force: 0.6 } })
  if (im > 0.05 && W > 16) {
    // it is thin: light comes through on the far side
    const p: number[] = [], q: number[] = []
    for (let k = 0; k <= 12; k++) { const a = lerp(0.42, 0.93, k / 12), z = Math.sin((Math.PI * k) / 12); p.push(...T.at(a, 0.93 * s)); q.push(...T.at(a, (0.93 - 0.42 * z) * s)) }
    e.fill({ paths: [path([...p, ...reversed(q)])], color: come(c, mix(tone(e, c, 0.55), e.role('sunGlow'), 0.22), im), color2: come(c, tone(e, c, -0.15), im), grad: [T.at(0.7, 0.95 * s)[0], 0, T.at(0.7, 0.45 * s)[0], 0], mat: Material.object, detail: 0.7, flow: { mode: 'contour', force: 0.8 } })
    // the window in it
    const h: number[] = [], z: number[] = []
    for (let k = 0; k <= 8; k++) { const t = lerp(0.14, 0.42, k / 8), m = Math.sin((Math.PI * (k + 0.6)) / 9.2); h.push(...T.at(t, -(0.74 + 0.04 * m) * s)); z.push(...T.at(t, -(0.74 - 0.26 * m) * s)) }
    e.fill({ paths: [path([...h, ...reversed(z)])], color: come(c, mix(tone(e, c, 1), e.role('snow'), 0.82), im), color2: come(c, mix(tone(e, c, 1), e.role('snow'), 0.35), im), grad: [0, v.bag.y + H * 0.14, 0, v.bag.y + H * 0.42], mat: Material.object, detail: 0.85, flow: { mode: 'contour', force: 0.8 } })
  }
  e.line({ pts: path([...body, body[0]!, body[1]!]), width: line, color: ink, closed: true, object: i })
  rest(e, o, i, c, (k, q) => v.used.has(k) || !q.thin)
}
/** Their string begins somewhere at the edge of the bag: it comes over to the knot in one bow and ends where they let it end. */
function tied(own: ArrayLike<number>, x: number, y: number): number[] {
  const n = own.length / 2 - 1, dx = x - own[0]!, dy = y - own[1]!
  return Array.from(own, (v, i) => v + (i & 1 ? dy : dx) * (1 - (i >> 1) / n) ** 2)
}
const afloatAt = (e: Easel, y: number) => outside_(e) && y < e.ground.y - 6

/* ------------------------------------------------------------------ bicycle */

interface Cycle { R: Wheel; F: Wheel; way: number; saddle: [number, number]; bars: [number, number]; /** did they draw these two? */ sat: boolean; held: boolean; tilt: number; at: [number, number]; frame: Ink[]; rims: number[]; used: Set<number> }
function readBicycle(e: Easel, o: SceneObject): Cycle | null {
  const b = o.box, P = o.parts, at: [number, number] = [mx_(b), my_(b)]
  let ink = inkOf(e, o)
  if (!ink.length) return null
  const { wheels, used } = P.wheels ? readWheels(o, ink, 2) : pairOf(o, ink)
  if (!wheels.length) { const r = clamp(b.w * 0.25, 8, 150); for (const u of [0.25, 0.75]) wheels.push({ x: b.x + b.w * u, y: b.y + b.h - r, r, tall: 1, drawn: false }) }
  if (wheels.length < 2) { const w = wheels[0]!, d = Math.max(w.r * 2.5, b.w - w.r * 2), s = w.x < at[0] ? 1 : -1; wheels.push({ ...w, x: w.x + s * d, drawn: false }); wheels.sort((p, q) => p.x - q.x) }
  const [l, z] = [wheels[0]!, wheels[wheels.length - 1]!], lean = Math.atan2(z.y + reach(z) - l.y - reach(l), Math.max(1, z.x - l.x)), tilt = clamp(lean, -0.7, 0.7) * ramp(0.1, 0.22, Math.abs(lean)), level = (x: number, y: number) => { const q = tilt ? turnedBy([x, y], at[0], at[1], -tilt) : [x, y]; return [q[0]!, q[1]!] as [number, number] }
  if (tilt) { ink = levelled(ink, at[0], at[1], tilt); for (const w of wheels) [w.x, w.y] = level(w.x, w.y) }
  const r = (l.r + z.r) / 2, hub = (l.y + z.y) / 2, mid = (l.x + z.x) / 2, frame = ink.filter(({ k }) => !used.has(k)), rims = ink.filter(({ k }) => used.has(k)).map((q) => q.k)
  // the tips of what stands up: one is where the hands go, the other where one sits. A lower tip next to a higher one is the same post
  const tips: { x: number; y: number; loop: boolean; base: number }[] = [], posts: typeof tips = []
  for (const { s } of frame) {
    const p = s.pts, m = p.length, loop = ringlike(s) && s.box.w < r * 1.6, base = p[1]! > p[m - 1]! ? p[0]! : p[m - 2]!
    let top = 0, dip = -1e9
    // the middle of a crossbar, not its end
    const keep = () => { const y = p[top + 1]!; if (y > hub - r * 1.2) return; let a = top, z = top; while (a > 0 && p[a - 1]! < y + r * 0.35) a -= 2; while (z + 2 < m && p[z + 3]! < y + r * 0.35) z += 2; let x0 = 1e9, x1 = -1e9; for (let k = a; k <= z; k += 2) { x0 = Math.min(x0, p[k]!); x1 = Math.max(x1, p[k]!) } tips.push({ x: (x0 + x1) / 2, y, loop, base }) }
    for (let k = 2; k < p.length; k += 2) { if (dip < -1e8) { if (p[k + 1]! < p[top + 1]!) top = k; else if (p[k + 1]! > p[top + 1]! + r * 0.5) { keep(); dip = p[k + 1]! } } else { dip = Math.max(dip, p[k + 1]!); if (p[k + 1]! < dip - r * 0.5) { top = k; dip = -1e9 } } }
    if (dip < -1e8) keep()
  }
  for (const t of tips.sort((p, q) => p.y - q.y)) if (posts.length < 2 && !posts.some((q) => Math.abs(q.x - t.x) < r * 0.9)) posts.push(t)
  posts.sort((p, q) => p.x - q.x)
  const [p, q] = posts, high = hub - r * 1.2, P1 = P.bars && level(P.bars[0]!, P.bars[1]!), P2_ = P.saddle && level(P.saddle[0]!, P.saddle[1]!), sure = P1 && P2_ && P1[1] < high && P2_[1] < high && P1[1] < P2_[1] + r * 0.95 && Math.abs(P1[0] - P2_[0]) > r * 0.5
  const way = sure ? (P1[0] > P2_[0] ? 1 : -1) : p && q ? (p.loop !== q.loop ? (p.loop ? 1 : -1) : p.y < q.y - r * 0.45 ? -1 : 1) : p ? (p.base > mid ? 1 : -1) : 1
  const F = way > 0 ? z : l, R = way > 0 ? l : z, bars: P2 | null = sure ? P1 : q ? (way > 0 ? [q.x, q.y] : [p!.x, p!.y]) : p ? [p.x, p.y] : null, saddle: P2 | null = sure ? P2_ : q ? (way > 0 ? [p!.x, p!.y] : [q.x, q.y]) : null, D = Math.abs(F.x - R.x)
  const bar: P2 = bars ? [F.x - way * clamp((F.x - bars[0]) * way, -r, Math.min(r * 3.2, D * 0.62)), clamp(bars[1], hub - r * 5.6, hub - r * 1.75)] : [F.x - way * r * 0.62, hub - r * 2.15], seat: P2 = saddle ? [R.x + way * clamp((saddle[0] - R.x) * way, -r * 0.5, D * 0.62), clamp(saddle[1], hub - r * 4.4, hub - r * 1.6)] : [R.x + way * Math.min(D * 0.27, r * 0.95), hub - r * 1.95]
  return { R, F, way, saddle: seat, bars: bar, sat: !!saddle, held: !!bars, tilt, at, frame, rims, used }
}

/** Two wheels are the pair of rings that lie farthest apart, stand on one line and are alike. */
function pairOf(o: SceneObject, ink: Ink[]): { wheels: Wheel[]; used: Set<number> } {
  const b = o.box, used = new Set<number>(), bent = (s: CleanStroke) => straight(s) < 0.62 && Math.min(s.box.w, s.box.h) > Math.max(s.box.w, s.box.h) * 0.38
  let best: [Ink, Ink] | null = null, high = -1e9
  // whole rings first; if there are not two of them, wide arcs will do
  for (const like of [ringlike, bent]) {
    if (best) break
    const rings = ink.filter(({ s }) => like(s) && s.box.w < b.w * 0.64 && s.box.w > b.w * 0.07 && s.box.w < s.box.h * 2.3 && s.box.h < s.box.w * 2.8 && my_(s.box) > b.y + b.h * 0.36)
    for (const p of rings) for (const q of rings) {
      if (mx_(q.s.box) <= mx_(p.s.box)) continue
      const a = (p.s.box.w + p.s.box.h) / 4, z = (q.s.box.w + q.s.box.h) / 4, d = mx_(q.s.box) - mx_(p.s.box), foot = Math.abs(p.s.box.y + p.s.box.h - q.s.box.y - q.s.box.h)
      if (d < (a + z) * 0.62) continue
      const v = d + (a + z) * 0.9 - 1.3 * foot - 2 * Math.abs(a - z) - 0.6 * (2 * b.y + 2 * b.h - p.s.box.y - p.s.box.h - q.s.box.y - q.s.box.h)
      if (v > high) { high = v; best = [p, q] }
    }
  }
  if (!best) return readWheels(o, ink, 2)
  // a small ring in the middle of a larger one is only its hub
  const outer = (p: Ink): Ink => ink.filter((q) => q !== p && bent(q.s) && q.s.box.w > p.s.box.w * 1.15 && q.s.box.h > p.s.box.h * 1.15 && q.s.box.w < b.w * 0.6 && Math.hypot(mx_(q.s.box) - mx_(p.s.box), my_(q.s.box) - my_(p.s.box)) < (q.s.box.w + q.s.box.h) * 0.24).sort((q, z) => z.s.box.w * z.s.box.h - q.s.box.w * q.s.box.h)[0] ?? p
  const pair = (best as [Ink, Ink]).map(outer), wheels = pair.map(({ s }): Wheel => ({ x: mx_(s.box), y: my_(s.box), r: (s.box.w + s.box.h) / 4, tall: clamp(s.box.h / Math.max(1, s.box.w), 0.6, 1.7), drawn: true }))
  for (const q of ink) if (pair.includes(q) || wheels.some((w) => Math.hypot(mx_(q.s.box) - w.x, my_(q.s.box) - w.y) < w.r * 0.75 && q.s.box.w < w.r * 3 && q.s.box.h < w.r * 3)) used.add(q.k)
  return { wheels, used }
}

export function bicycle(e0: Easel, o: SceneObject, i: number) {
  const v = readBicycle(e0, o)
  if (!v) return
  const im = arrive(e0, 0.05, 0.5), a = v.tilt * (1 - 0.3 * im), e = askew(e0, v.at[0], v.at[1], a), rnd = dice(e, o), L = lamp(e), { way } = v, lit = lamplight(e), night = e.scene.night
  const r0 = (v.R.r + v.F.r) / 2, same = Math.abs(v.R.r - v.F.r) < r0 * 0.45 ? 0.8 * im : 0, wheels = [v.R, v.F].map((w) => ({ ...w, r: lerp(w.r, r0, same), tall: lerp(w.tall, 1, im) })), foot = Math.max(...wheels.map((w) => w.y + reach(w))), at = (w: Wheel): Wheel => ({ ...w, y: lerp(w.y, foot - w.r, 0.7 * im) }), [R, F] = wheels.map(at) as [Wheel, Wheel], r = r0, W = Math.abs(F.x - R.x) + r * 2
  const c = dyeOf(e, o, v.frame.map((q) => q.k), () => false) ?? dyeOf(e, o, v.rims, () => false) ?? (o.tint && !o.strokes.some((k) => e.scene.strokes[k]!.role) ? e.tinted(o.tint) : choice(e, ['heart', 'hull', 'door', 'formB', 'roof', 'clothAlt'], rnd(1), o.box.y + o.box.h * 0.2, o.box.y + o.box.h * 0.45))
  const old = handmade(e), ink = e.look.contour(c, night), rubber = old ? mix(e.role('wood'), e.role('shadow'), 0.5) : mix(e.role('shadow'), e.look.contour(e.role('metal'), night), 0.4), metal = old ? mix(e.role('wood'), e.role('sail'), 0.35) : mix(e.role('metal'), e.role('snow'), 0.4), steel = clear(metal, e.behind(clamp(v.bars[1], 0, e.ground.y)), 0.12), w = clamp(r * 0.125, 4, 14), g = arrive(e, 0.05, 0.45)
  /* the skeleton: two triangles and a fork */
  const hub = (R.y + F.y) / 2, B: P2 = [lerp(R.x, F.x, 0.41), hub + r * 0.1], bars: P2 = [lerp(v.bars[0], F.x - way * r * 0.58, 0.2 * im), lerp(v.bars[1], clamp(v.bars[1], hub - r * 3, hub - r * 1.9), 0.2 * im)], seat: P2 = [lerp(v.saddle[0], B[0] - way * r * 0.42, 0.25 * im), lerp(v.saddle[1], clamp(v.saddle[1], hub - r * 2.4, hub - r * 1.8), 0.25 * im)]
  const top = (t: number): P2 => [lerp(B[0], seat[0], t), lerp(B[1], seat[1], t)], S: P2 = top(0.76), steer = clamp((r * 1.62) / Math.max(1, Math.hypot(bars[0] - F.x, bars[1] - F.y)), 0.5, 0.82), H: P2 = [lerp(F.x, bars[0], steer), lerp(F.y, bars[1], steer)], h: P2 = [lerp(H[0], F.x, 0.26), lerp(H[1], F.y, 0.26)], bend: P2 = [lerp(H[0], F.x, 0.68) - way * r * 0.07, lerp(H[1], F.y, 0.68)]
  const bones: P2[][] = [[B, S], [S, seat], [S, H], [B, h], [R2(R), B], [R2(R), S], [H, h, bend, R2(F)], [H, bars]], [hx, hy] = bars, u = r * 0.5, drop = rnd(6) < 0.35
  const grip = drop ? [hx, hy, hx + way * u * 0.75, hy + u * 0.02, hx + way * u * 1.05, hy + u * 0.4, hx + way * u * 0.75, hy + u * 0.8, hx + way * u * 0.3, hy + u * 0.82] : [hx, hy, hx + way * u * 0.32, hy - u * 0.22, hx + way * u * 0.1, hy - u * 0.42, hx - way * u * 0.5, hy - u * 0.4, hx - way * u * 0.98, hy - u * 0.12], line = Array.from(curve(grip, false, 4)), pull: P2[][] = [...bones, [bars, [hx + way * u, hy]], [bars, [hx - way * u, hy - u * 0.12]], [[seat[0] - u, seat[1]], [seat[0] + u, seat[1]]]]
  /* ground, shadow */
  if (!a) road(e, o, foot, W, r * 0.5); else knoll(e0, Math.min(R.x, F.x), Math.max(R.x, F.x), foot, W, a, v.at)
  const hoop = (q: Wheel, k: number, m = 30) => { const p = ellipse(q.x, q.y, q.r * k, q.r * k * ((2 * q.tall) / (1 + q.tall)), 0, m); return path([...p, p[0]!, p[1]!]) }
  floorShadow(e, [...[R, F].map((q) => path(band(hoop(q, 0.94, 20), r * 0.16))), ...bones.slice(0, 6).map((p) => path(band(p.flat(), w)))], foot, 0.8)
  for (const q of [R, F]) e.shade({ paths: [ellipse(q.x, foot, r * 0.4, clamp(r * 0.075, 2.5, 9), 0, 16)], color: mix(floor(e, foot), e.role('shadow'), 0.7), mat: Material.shadow, detail: 0.6 })
  /* wheels: rubber, rim, spokes that all run through the hub. What carries weight is a body under its line: some painters leave lines out */
  e.fill({ paths: [R, F].flatMap((q) => { const z = clamp(q.r * 0.135, 4, 16) / 2 / q.r; return [hoop(q, 0.94 + z), path(reversed(hoop(q, 0.94 - z)))] }), color: mix(rubber, metal, 0.36), mat: Material.object, bulge: 0.6, detail: 0.62, flow: { mode: 'contour', force: 1 } })
  if (old) { const big = [R, F].filter((q) => q.r > 16); if (big.length) e.fill({ paths: big.flatMap((q) => staves(q, q.r > 40 ? 8 : 6, Math.max(1.4, q.r * 0.028), (2 * q.tall) / (1 + q.tall))), color: come(rubber, tone(e, metal, 0.1), im), mat: Material.wood, detail: 0.95 }) }
  for (const q of [R, F]) {
    const thick = clamp(q.r * 0.135, 4, 16)
    e.line({ pts: hoop(q, 0.94), width: thick, color: rubber, closed: true, object: i })
    if (q.r < 12 || old) continue
    e.line({ pts: hoop(q, 0.94 - 0.105), width: clamp(q.r * 0.055, 2.6, 6), color: come(rubber, metal, im), alpha: im, closed: true, role: 'accent', object: i })
    const m = q.r > 46 ? 7 : q.r > 26 ? 5 : 4, p: number[] = [], k0 = 0.8 * q.r, tall = (2 * q.tall) / (1 + q.tall)
    for (let k = 0; k < m; k++) { const s = k % 2 ? -1 : 1, z = ((k + rnd(20)) / m) * Math.PI; for (const u of [s, 0, -s]) p.push(q.x + Math.cos(z) * k0 * u, q.y + Math.sin(z) * k0 * tall * u) }
    e.line({ pts: path(p), width: clamp(q.r * 0.022, 2.4, 3.6), color: tone(e, metal, 0.4), alpha: 0.85 * arrive(e, 0, 0.35), role: 'detail', object: i })
    if (im > 0.1 && q.r > 18) { const z = Math.atan2(L.y, L.x), u: number[] = []; for (let k = 0; k <= 8; k++) { const t = z - 0.8 + (1.6 * k) / 8; u.push(q.x + Math.cos(t) * q.r * 0.97, q.y + Math.sin(t) * q.r * 0.97 * tall) } e.line({ pts: path(u), width: clamp(thick * 0.3, 2.4, 4.5), color: tone(e, mix(rubber, metal, 0.35), 0.9), alpha: 0.8 * im, role: 'accent', object: i }) }
  }
  /* tubes */
  const welds = new Map<string, { paths: Path[]; col: RGB; t: number; y: number }>()
  const weld = () => { for (const { paths, col, t, y } of welds.values()) e.fill({ paths, color: come(e.behind(clamp(y, 0, 790)), tone(e, col, 0.1), t / paths.length), mat: Material.object, bulge: 0.6, detail: 0.95, flow: { mode: 'contour', force: 0.95 } }); welds.clear() }
  const tube = (p: ArrayLike<number>, k: number, col: RGB, t: number) => {
    if (t < 0.03) return
    const q = path(Array.from(p)), z = w * k, id = col.join() + Math.round(t * 5), all = welds.get(id) ?? { paths: [], col, t: 0, y: q[1]! }
    all.paths.push(path(band(q, z))); all.t += t; welds.set(id, all)
    e.line({ pts: q, width: z + clamp(w * 0.38, 2.4, 4.5), color: e.look.contour(col, night), alpha: t, object: i })
    e.line({ pts: q, width: z, color: tone(e, col, -0.05), alpha: t, role: 'accent', object: i })
    if (z > 5.5 && im > 0.1) e.line({ pts: path(shift(q, L.x * z * 0.2, L.y * z * 0.2)), width: Math.max(2.4, z * 0.32), color: tone(e, mix(col, e.role('snow'), 0.25), 0.9), alpha: 0.9 * t * im, role: 'accent', object: i })
  }
  // what they drew of the frame is drawn to its proper place, and shows as long as it is not there yet
  const near = (x: number, y: number): [number, number, number] => { let best: [number, number, number] = [x, y, 1e9]; for (const p of pull) for (let k = 0; k + 1 < p.length; k++) { const q = p[k]!, z = p[k + 1]!, dx = z[0] - q[0], dy = z[1] - q[1], t = clamp(((x - q[0]) * dx + (y - q[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1), px = q[0] + dx * t, py = q[1] + dy * t, d = Math.hypot(x - px, y - py); if (d < best[2]) best = [px, py, d] } return best }
  const pullTo = (x: number, y: number): P2 => { const a = Math.exp(-(((x - v.bars[0]) ** 2 + (y - v.bars[1]) ** 2) / (1.8 * r * r))), z = Math.exp(-(((x - v.saddle[0]) ** 2 + (y - v.saddle[1]) ** 2) / (1.8 * r * r))); return [x + a * (bars[0] - v.bars[0]) + z * (seat[0] - v.saddle[0]), y + a * (bars[1] - v.bars[1]) + z * (seat[1] - v.saddle[1])] }
  for (const { k, s } of v.frame) {
    v.used.add(k)
    const p = simplify(s.closed ? [...s.pts, s.pts[0]!, s.pts[1]!] : s.pts, r * 0.05), to: number[] = []
    let d = 0
    for (let j = 0; j < p.length; j += 2) { const q = near(...pullTo(p[j]!, p[j + 1]!)); to.push(q[0], q[1]); d += (q[2] * 2) / p.length }
    const held = s.box.x > Math.min(R.x, F.x) - r * 1.2 && s.box.x + s.box.w < Math.max(R.x, F.x) + r * 1.2 && s.box.y > Math.min(hy, seat[1]) - r * 0.7, t = im * (held ? ramp(1.9, 1.2, d / r) : ramp(1.15, 0.7, d / r))
    if (im > 0.6 && Math.max(s.box.w, s.box.h) < r * 0.3) continue
    if (t < 0.97) tube(p.map((x, j) => lerp(x, to[j]!, t)), s.closed ? 0.6 : 0.85, c, 1 - g * ramp(0.6, 0.97, t))
  }
  tube([...B, R.x, R.y, ...S], 0.72, c, g)
  // chain, and the crank behind
  const cr = r * 0.2, crank = -0.75 * way + (way < 0 ? Math.PI : 0), arm = r * 0.4
  if (g > 0.05 && r > 16) {
    for (const s of [-1, 1]) e.line({ pts: path([B[0], B[1] + s * cr * 0.95, R.x, R.y + s * cr * 0.42]), width: clamp(w * 0.28, 2.4, 3.6), color: rubber, alpha: 0.9 * g, role: 'detail', object: i })
    e.line({ pts: path([...B, B[0] - Math.cos(crank) * arm, B[1] - Math.sin(crank) * arm]), width: Math.max(3, w * 0.45), color: tone(e, metal, -0.7), alpha: g, object: i })
  }
  tube([...B, ...seat], 0.95, c, g); tube([...S, ...H], 1, c, g); tube([...B, ...h], 1, c, g)
  tube(curve([...H, ...h, ...bend, F.x, F.y], false, 4), 0.85, c, g); tube([...H, ...bars], 0.7, steel, g); weld()
  if (g > 0.05 && r > 16) {
    e.line({ pts: path((() => { const p = ellipse(B[0], B[1], cr, cr, 0, 18); return [...p, p[0]!, p[1]!] })()), width: Math.max(3, w * 0.42), color: tone(e, metal, 0.1), alpha: g, closed: true, object: i })
    const px = B[0] + Math.cos(crank) * arm, py = B[1] + Math.sin(crank) * arm
    e.line({ pts: path([...B, px, py]), width: Math.max(3.4, w * 0.5), color: tone(e, metal, 0.6), alpha: g, role: 'accent', object: i })
    for (const s of [1, -1]) { const x = B[0] + s * Math.cos(crank) * arm, y = B[1] + s * Math.sin(crank) * arm; e.line({ pts: path([x - r * 0.14, y, x + r * 0.14, y]), width: Math.max(4, w * 0.75), color: rubber, alpha: g, object: i }) }
    for (const q of [R, F]) e.fill({ paths: [ellipse(q.x, q.y, r * 0.085, r * 0.085, 0, 12)], color: tone(e, metal, 0.2), mat: Material.object, bulge: 0.5, detail: 0.95 })
  }
  // mudguards
  const m = old ? 0 : arrive(e, 0.45, 0.8)
  if (m > 0.05 && r > 20) for (const [q, from, to] of [[R, -2.95, -0.75], [F, -2.5, -0.5]] as const) { const p: number[] = []; for (let k = 0; k <= 14; k++) { const t = lerp(from, to, k / 14); p.push(q.x + way * Math.cos(t) * q.r * 1.1, q.y + Math.sin(t) * q.r * 1.1) } tube(p, 0.42, mix(c, metal, 0.12), m) }
  weld()
  /* saddle and bars */
  const leather = mix(e.role('trunk'), e.role('roof'), 0.3), sg = v.sat ? 1 : g, [sx, sy] = seat
  if (sg > 0.04) {
    const p = curve([sx - way * u * 0.95, sy - u * 0.1, sx - way * u * 0.6, sy - u * 0.32, sx + way * u * 0.1, sy - u * 0.12, sx + way * u * 1.05, sy - u * 0.16, sx + way * u * 1.1, sy + u * 0.03, sx + way * u * 0.2, sy + u * 0.16, sx - way * u * 0.5, sy + u * 0.36, sx - way * u * 0.9, sy + u * 0.2], true, 3), air = e.behind(clamp(sy, 0, 790))
    e.fill({ paths: [p], color: come(air, tone(e, leather, 0.55), sg), color2: come(air, tone(e, leather, -0.6), sg), grad: [0, sy - u * 0.3, 0, sy + u * 0.35], mat: Material.wood, bulge: 0.6, detail: 0.9 })
    e.line({ pts: path([...p, p[0]!, p[1]!]), width: Math.max(2.8, w * 0.34), color: ink, alpha: sg, closed: true, object: i })
  }
  const bg = v.held ? 1 : g
  if (bg > 0.04) { tube(line, 0.5, steel, bg); e.line({ pts: path(line.slice(-12)), width: Math.max(4, w * 0.8), color: tone(e, leather, -0.2), alpha: bg, object: i }) }
  weld()
  // a lamp for the way home
  const f = old ? 0 : arrive(e, 0.3, 0.65)
  if (f > 0.05 && r > 24) {
    const x = H[0] + way * r * 0.26, y = H[1] + r * 0.02, q = r * 0.115, warm = mix(e.role('windowLit'), e.role('sunGlow'), 0.4), air = e.behind(clamp(y, 0, 790))
    e.fill({ paths: [path([x - way * q * 1.3, y - q * 0.5, x, y - q * 1.1, x, y + q * 1.1, x - way * q * 1.3, y + q * 0.5])], color: come(air, tone(e, metal, 0.1), f), mat: Material.object, detail: 0.95 })
    e.fill({ paths: [ellipse(x + way * q * 0.1, y, q * 0.45, q * 1.1, 0, 14)], color: come(air, mix(tone(e, e.role('snow'), 0.3), warm, 0.4 + 0.6 * lit), f), mat: lit > 0.4 ? Material.light : Material.object, detail: 0.95, ...(lit > 0.1 ? { glow: 0.9 * lit * f } : {}) })
    if (lit > 0.15) { const l = r * 2.6, y1 = foot + 2, gr = floor(e, y1); e.shade({ paths: [path([x, y, x + way * l, y1 - r * 0.1, x + way * l * 1.05, y1 + r * 0.22, x + way * r * 0.9, y1 + r * 0.05])], color: mix(gr, warm, 0.6 * lit * f), color2: mix(gr, warm, 0.03), grad: [x, 0, x + way * l, 0], mat: Material.ground, detail: 0.4 }) }
  }
  // somebody has been to the market
  const k = arrive(e, 0.68, 0.95)
  if (k > 0.05 && r > 34 && !drop) {
    const x0 = Math.min(hx + way * r * 0.12, hx + way * r * 0.82), bw = r * 0.7, y0 = hy + r * 0.02, bh = r * 0.44, air = e.behind(clamp(y0, 0, 790)), cane = mix(e.role('wood'), e.role('sun'), 0.25), x = (u: number) => x0 + bw * u
    e.fill({ paths: [0.14, 0.4, 0.62, 0.86].map((u, j) => leaf(x(u), y0 + 2, -Math.PI / 2 + (u - 0.5) * 1.5, r * (0.4 + 0.12 * rnd(50 + j)), r * 0.16)), color: come(air, tone(e, e.role('foliage'), 0.1), k), mat: Material.foliage, detail: 0.9 })
    for (const [j, u] of [0.22, 0.52, 0.8].entries()) { const y = y0 - r * (0.16 + 0.14 * rnd(60 + j)), q = r * 0.13; e.fill({ paths: [blossom(x(u), y, q, j)], color: come(air, tone(e, e.role(j % 2 ? 'petalAlt' : 'petal'), 0.4), k), mat: Material.object, bulge: 0.3, detail: 0.95 }) }
    e.fill({ paths: [path([x(0), y0, x(1), y0, x(0.86), y0 + bh, x(0.14), y0 + bh])], color: come(air, tone(e, cane, 0.5), k), color2: come(air, tone(e, cane, -0.7), k), grad: L.side < 0 ? [x(0), y0, x(1), y0 + bh] : [x(1), y0, x(0), y0 + bh], mat: Material.wood, bulge: 0.35, detail: 0.85, flow: { mode: 'angle', at: [0], force: 0.8 } })
    for (const t of [0.05, 0.4, 0.72]) e.line({ pts: path([x(0.14 * t), y0 + bh * t, x(1 - 0.14 * t), y0 + bh * t]), width: t < 0.1 ? Math.max(3.4, r * 0.06) : 2.6, color: tone(e, cane, t < 0.1 ? 0.4 : -0.9), alpha: k, role: 'detail', object: i })
    e.line({ pts: path([x(0), y0, x(0.14), y0 + bh, x(0.86), y0 + bh, x(1), y0]), width: Math.max(2.6, w * 0.3), color: e.look.contour(cane, night), alpha: k, object: i })
  }
  // tubes that were pulled into the frame are not drawn a second time
  const lx = Math.min(R.x, F.x, v.bars[0], v.saddle[0]) - r * 0.5, rx = Math.max(R.x, F.x, v.bars[0], v.saddle[0]) + r * 0.5, ty = Math.min(v.bars[1], v.saddle[1]) - r * 0.7
  rest(e0, o, i, c, (q, s) => v.used.has(q) || !s.thin, { moved: (_, s) => { const x = mx_(s.box), y = my_(s.box); return Math.hypot(s.box.w, s.box.h) > r * 0.4 && x > lx && x < rx && y > ty } })
}
type P2 = [number, number]
const R2 = (w: Wheel): P2 => [w.x, w.y]

/* ------------------------------------------------------------------ airplane */

interface Plate { /** closed outline */ p: number[]; /** -1 left of the body, 1 right of it, 0 across it */ side: number; tail: boolean; ids: number[] }
interface Plane { /** turn from upright (nose up) to the way it flies */ a: number; at: [number, number]; nose: number; tail: number; /** x of the middle and half the thickness of the body, nose to tail */ mid: number[]; half: number[]; plates: Plate[]; whole: number[] | null; windows: number; /** where they drew them */ panes: Box[]; cockpit: boolean; body: number[]; used: Set<number>; loose: Ink[] }
/** Everything is read nose up, however it flies. */
function readAirplane(e: Easel, o: SceneObject): Plane | null {
  const own = inkOf(e, o), P = o.parts, at: [number, number] = [mx_(o.box), my_(o.box)], used = new Set<number>()
  if (!own.length) return null
  const size = (q: Ink) => { const p = q.s.pts; let a = 0; for (let k = 0, j = p.length - 2; k < p.length; j = k, k += 2) a += p[j]! * p[k + 1]! - p[k]! * p[j + 1]!; return Math.abs(a / 2) }
  // the body lends its direction; if everything is one outline, the whole does
  const lengthOf = (q: Ink) => Math.hypot(q.s.box.w, q.s.box.h), worth = (q: Ink) => lengthOf(q) * (shutLoop(q.s) ? 1.12 : 1) * (q.s.role === 'outline' ? 1.12 : q.s.role === 'wing' || q.s.role === 'tail' ? 0.4 : 1), main = own.slice().sort((p, q) => worth(q) - worth(p))[0]!, core = [main], turn = (p: number, q: number) => { const d = Math.abs(p - q) % Math.PI; return Math.min(d, Math.PI - d) }
  for (const q of own) if (q !== main && lengthOf(q) > lengthOf(main) * 0.55 && turn(leaning([q.s.pts]), leaning([main.s.pts])) < 0.3 && !shutLoop(q.s) && !shutLoop(main.s)) core.push(q)
  // drawn in many short pieces: only together do they go round anything
  const bits = own.filter(({ s }) => !shutLoop(s)), pieces = !shutLoop(main.s) && bits.length > 1 && bits.reduce((t, q) => t + lengthOf(q), 0) > 0.5 * own.reduce((t, q) => t + lengthOf(q), 0)
  if (pieces) core.splice(0, core.length, ...bits)
  let a = P.nose && P.tail ? Math.atan2(P.nose[0]! - P.tail[0]!, P.tail[1]! - P.nose[1]!) : leaning((lengthOf(main) > Math.max(o.box.w, o.box.h) * 0.6 ? core : own).map(({ s }) => s.pts))
  // a cross in one line has two axes: of two that are alike, the level one is the body
  if (!P.nose && (pieces || own.filter((q) => lengthOf(q) > lengthOf(main) * 0.3).length === 1)) {
    const along = levelled(core, at[0], at[1], a).map(({ s }) => s.box).reduce(joined)
    if (along.h < along.w * 1.6 && Math.abs(Math.sin(a)) < 0.7) a += a > 0 ? -Math.PI / 2 : Math.PI / 2
  }
  const read = (t: number) => { const ink = levelled(own, at[0], at[1], t), c = ink.filter(({ k }) => core.some((q) => q.k === k)), b = c.map(({ s }) => s.box).reduce(joined), n = 40, [lo, hi] = rows(c.map(({ s }) => (shutLoop(s) ? [...s.pts, s.pts[0]!, s.pts[1]!] : s.pts)), b.y, b.y + b.h, n); return { ink, c, b, lo, hi, n } }
  let R = read(a)
  if (!P.nose) {
    // small plates stand at the tail, large ones lean back toward it
    let vote = 0
    const thick = Array.from(R.lo, (l, k) => R.hi[k]! - l), th = thick.slice().sort((p, q) => p - q)[R.n >> 1]!
    for (const { k, s } of R.ink) { if (core.some((q) => q.k === k)) continue; const t = (my_(s.box) - R.b.y) / R.b.h, l = Math.hypot(s.box.w, s.box.h), m = mx_(R.b); if (l < R.b.h * 0.12 || Math.max(s.box.x + s.box.w - m, m - s.box.x) < th * 0.62) continue; if (Math.abs(t - 0.5) > 0.3) vote += (l < R.b.h * 0.45 ? 1.2 : 0.3) * Math.sign(t - 0.5); const cx = mx_(R.b), far = Math.abs(s.box.x - cx) > Math.abs(s.box.x + s.box.w - cx) ? s.box.x : s.box.x + s.box.w; let y0 = 0, y1 = 0, n0 = 0, n1 = 0; for (let j = 0; j < s.pts.length; j += 2) { const u = Math.abs(s.pts[j]! - far) / Math.max(1, s.box.w); if (u < 0.3) { y1 += s.pts[j + 1]!; n1++ } else if (u > 0.7) { y0 += s.pts[j + 1]!; n0++ } } if (n0 && n1) vote += clamp((y1 / n1 - y0 / n0) / (R.b.h * 0.2), -1, 1) }
    // an outline that spreads at one end has its tail there
    const flare = (from: number, to: number) => Math.max(...thick.slice(from, to)) / Math.max(1, th)
    const d = flare(R.n - 9, R.n) - flare(0, 9)
    if (Math.abs(d) > 0.35) vote += clamp(d, -1.2, 1.2)
    if (Math.abs(Math.sin(a)) < 0.45) vote += Math.cos(a) > 0 ? 0.6 : -0.6
    // nobody can tell: it flies to the right, or up
    if (Math.abs(vote) < 0.15) vote = Math.sin(a) > -0.15 ? 1 : -1
    if (vote < 0) { a += Math.PI; R = read(a) }
  }
  const { ink, c, b, lo, hi, n } = R, w = Array.from({ length: n }, (_, k) => Math.max(0, hi[k]! - lo[k]!)), some = w.slice(3, n - 3).filter((v) => v > 1).sort((p, q) => p - q), slim = some[Math.floor(some.length * 0.3)] ?? b.w, thick = clamp(slim * 1.12, b.h * 0.075, b.h * 0.4), mid: number[] = [], half: number[] = []
  const good = (k: number) => w[k]! > 0 && w[k]! < thick * 1.45, cs: [number, number][] = []
  for (let k = 0; k < n; k++) if (good(k)) cs.push([(k + 0.5) / n, (lo[k]! + hi[k]!) / 2])
  // the middle line runs straight through where the wings are
  const m0 = cs.length ? cs.reduce((s, q) => s + q[1], 0) / cs.length : mx_(b), t0 = cs.length ? cs.reduce((s, q) => s + q[0], 0) / cs.length : 0.5
  let sxy = 0, sxx = 0
  for (const [t, x] of cs) { sxy += (t - t0) * (x - m0); sxx += (t - t0) ** 2 }
  const slope = sxx > 0.01 ? clamp(sxy / sxx, -b.h * 0.2, b.h * 0.2) : 0
  for (let k = 0; k <= 24; k++) { const t = k / 24, j = clamp(Math.floor(t * n), 0, n - 1), own_ = good(j) ? w[j]! / 2 : thick / 2; mid.push(m0 + slope * (t - t0)); half.push(Math.min(own_, thick / 2)) }
  // open pieces: what they reach on either side of the middle, and just the body where there is nothing
  const hull = () => { const l: number[] = [], h: number[] = []; for (let k = 0; k < n; k++) { const y = b.y + ((k + 0.5) / n) * b.h, m = m0 + slope * ((k + 0.5) / n - t0), t = thick / 2; l.push(lo[k]! < m - t * 0.5 ? lo[k]! : m - t, y); h.push(hi[k]! > m + t * 0.5 && hi[k]! > -1e8 ? hi[k]! : m + t, y) } return [...l, ...reversed(h)] }
  const spread = w.some((v) => v > thick * 2.1), whole = spread ? (c.length === 1 && shutLoop(c[0]!.s) ? Array.from(c[0]!.s.pts) : hull()) : null, plates: Plate[] = [], loose: Ink[] = []
  for (const q of c) used.add(q.k)
  let windows = 0, cockpit = false
  const panes: Box[] = []
  for (const q of ink) {
    if (used.has(q.k)) continue
    const s = q.s, x = mx_(s.box), t = (my_(s.box) - b.y) / b.h, mx = m0 + slope * (t - t0), l = Math.hypot(s.box.w, s.box.h)
    if (s.role === 'window' || (l < thick * 1.25 && Math.abs(x - mx) < thick * 0.6)) { windows++; panes.push(s.box); if (t < 0.2) cockpit = true; used.add(q.k); continue }
    // a wing is a line that comes back to the body, or almost
    let run = 0
    for (let k = 2; k < s.pts.length; k += 2) run += Math.hypot(s.pts[k]! - s.pts[k - 2]!, s.pts[k + 1]! - s.pts[k - 1]!)
    const back = shutLoop(s) || (run > l * 1.5 && s.pts.length > 6)
    if (!back || size({ k: 0, s }) < thick * thick * 0.12) { loose.push(q); continue }
    const p = Array.from(s.pts), sd = x < mx ? -1 : 1
    { let near = 1e9, far = -1e9; for (let k = 0; k < p.length; k += 2) { const d = sd * (p[k]! - mx); near = Math.min(near, d); far = Math.max(far, d) } const gap = near - thick * 0.3; if (gap > 0) for (let k = 0; k < p.length; k += 2) { const d = sd * (p[k]! - mx); p[k] = p[k]! - sd * gap * (1 - (d - near) / Math.max(1, far - near)) ** 1.6 } }
    plates.push({ p, side: Math.abs(x - mx) < thick * 0.2 && l > thick * 2 ? 0 : x < mx ? -1 : 1, tail: s.role === 'tail' || (s.role !== 'wing' && t > 0.72 && l < b.h * 0.55), ids: [q.k] }); used.add(q.k)
  }
  return { a, at, nose: b.y, tail: b.y + b.h, mid, half, plates, whole, windows, panes, cockpit, body: c.map((q) => q.k), used, loose }
}
const shutLoop = (s: CleanStroke) => { const p = s.pts, n = p.length; return s.closed || Math.hypot(p[0]! - p[n - 2]!, p[1]! - p[n - 1]!) < Math.hypot(s.box.w, s.box.h) * 0.45 }

export function airplane(e0: Easel, o: SceneObject, i: number) {
  const v = readAirplane(e0, o)
  if (!v) return
  const im = arrive(e0, 0.05, 0.5), e = askew(e0, v.at[0], v.at[1], v.a), ca = Math.cos(v.a), sa = Math.sin(v.a), L0 = lamp(e0), L = { x: L0.x * ca + L0.y * sa, y: -L0.x * sa + L0.y * ca }, r = dice(e, o), lit = lamplight(e), known = o.strokes.some((k) => e.scene.strokes[k]!.role)
  // which side of the body is up in the world: only then has it a flank with windows, a fin, a belly
  const up = -Math.sign(sa) || 1, flank = ramp(0.35, 0.7, Math.abs(sa)), len = v.tail - v.nose, thick = Math.max(...v.half) * 2, line = clamp(len * 0.011, 3, 5.5), side = L.x < 0 ? -1 : 1
  // before there were engines it is a hull of planks, with canvas over ribs for wings
  const old = handmade(e), own = dyeOf(e0, o, v.body, (x, y) => { const q = turnedBy([x, y], v.at[0], v.at[1], -v.a), t = (q[1]! - v.nose) / len; return t > 0 && t < 1 && Math.abs(q[0]! - v.mid[Math.floor(t * 24)]!) < thick / 2 }) ?? (!known && o.tint ? e.tinted(o.tint) : null), c = own ?? (old ? mix(e.role('wood'), e.role('sail'), 0.2) : mix(e.role('metal'), e.role('snow'), 0.78)), canvas = own ? mix(own, e.role('sail'), 0.45) : mix(e.role('sail'), e.role('wood'), 0.1), ink = e.look.contour(c, e.scene.night), trim = e.role((['heart', 'roof', 'hull', 'formB', 'door'] as const)[Math.floor(r(1) * 5)]!)
  /* the tube: round at the nose, drawn out toward the tail */
  const at = (t: number, u: number): P2 => { const f = clamp(t, 0, 1) * 24, k = Math.min(23, Math.floor(f)), x = lerp(v.mid[k]!, v.mid[k + 1]!, f - k), h0 = lerp(v.half[k]!, v.half[k + 1]!, f - k), front = Math.sqrt(clamp(1 - (1 - clamp(t / 0.16, 0, 1)) ** 2, 0, 1)), rear = lerp(1, 0.32, ramp(0.62, 1, t)), h = lerp(h0, (thick / 2) * Math.min(front, rear), 0.75 * im); return [x + u * h + up * flank * im * thick * 0.13 * ramp(0.6, 1, t), v.nose + t * len] }
  const tube = (u0: number, u1: number, a0 = 0, a1 = 1, n = 22) => { const p: number[] = [], q: number[] = []; for (let k = 0; k <= n; k++) { const t = lerp(a0, a1, k / n); p.push(...at(t, u0)); q.push(...at(t, u1)) } return [...p, ...reversed(q)] }, body = path(tube(-1, 1)), air = e0.behind(clamp(turnedBy(at(0.5, 0), v.at[0], v.at[1], v.a)[1]!, 0, 790))
  /* plates: wings and tail */
  const smooth = (p: number[]) => { const q = simplify(p, len * 0.018); return path(im > 0.1 ? eased([...q, q[0]!, q[1]!], len * 0.03) : p) }, dense = (p: ArrayLike<number>) => { const out: number[] = []; for (let k = 0; k + 3 < p.length; k += 2) { const n = Math.max(1, Math.ceil(Math.hypot(p[k + 2]! - p[k]!, p[k + 3]! - p[k + 1]!) / 7)); for (let j = 0; j < n; j++) out.push(lerp(p[k]!, p[k + 2]!, j / n), lerp(p[k + 1]!, p[k + 3]!, j / n)) } out.push(p[p.length - 2]!, p[p.length - 1]!); return out }
  const plate = (p: number[], far: boolean, paint: RGB, g: number, tail = false, before: ArrayLike<number>[] = []) => {
    if (g < 0.03 || p.length < 6) return
    const col = old ? canvas : paint
    const q = smooth(p), b = { x: Math.min(...even(q)), y: Math.min(...odd(q)), X: Math.max(...even(q)), Y: Math.max(...odd(q)) }, w = b.X - b.x, h = b.Y - b.y, out = (b.x + b.X) / 2 < at(0.5, 0)[0] ? -1 : 1, root = out < 0 ? b.X : b.x, tip = out < 0 ? b.x : b.X, k = far ? -0.35 : 0.25, along = { mode: 'angle' as const, at: [Math.atan2(h * 0.25, out * w)] as [number], force: 0.8 }
    // the slab has a thickness, which one sees from below
    if (!tail && len > 90 && !old) e.fill({ paths: [path(shift(q, up * -flank * thick * 0.09, thick * 0.05))], color: come(air, tone(e, col, -0.95), g), mat: Material.object, detail: 0.7, flow: along })
    e.fill({ paths: [q], color: come(air, tone(e, col, k + 0.5 * (out === side ? 1 : 0.3)), g), color2: come(air, tone(e, col, k - 0.4), g), grad: [tip, b.y, root, b.Y], mat: old ? Material.cloth : Material.object, bulge: 0.18, detail: 0.6, flow: along })
    if (old) {
      // ribs of cane that fan out from a spar
      const t = clamp(len * 0.012, 2, 5), cane = tone(e, mix(e.role('wood'), col, 0.15), k - 0.35), n = tail ? 2 : 5, bars: Path[] = [], spar: number[] = [], z = g * arrive(e, 0.1, 0.45)
      for (let j = 1; j <= n; j++) { const x = lerp(root, tip, j / (n + 0.7)), y = spanX(q, x); if (y && y[1] - y[0] > t * 3) bars.push(path(band([x - (tip - root) * 0.05, y[0] + 1, x, (y[0] + y[1]) / 2, x + (tip - root) * 0.02, y[1] - 1], t * 0.8))) }
      for (let j = 0; j <= 8; j++) { const x = lerp(root, tip, 0.02 + 0.94 * (j / 8)), y = spanX(q, x); if (y) spar.push(x, y[0] + t * 0.6) }
      if (z > 0.05 && Math.min(w, h) > 14) { if (bars.length) e.fill({ paths: bars, color: come(col, cane, z), mat: Material.wood, detail: 0.95 }); if (spar.length > 4) e.fill({ paths: [path(band(spar, t * 1.7))], color: come(col, cane, z), mat: Material.wood, detail: 0.9 }) }
    } else if (im > 0.1 && len > 100 && !tail && !(b.x < at(0.5, 0)[0] - thick * 0.6 && b.X > at(0.5, 0)[0] + thick * 0.6)) {
      // the leading edge catches the light, the flaps behind lie in shade
      const cut = (s0: number, s1: number) => { const a: number[] = [], z: number[] = []; for (let j = 0; j <= 10; j++) { const x = lerp(root, tip, 0.06 + 0.88 * (j / 10)), y = spanX(q, x); if (y) { a.push(x, lerp(y[0], y[1], s0)); z.push(x, lerp(y[0], y[1], s1)) } } return a.length > 4 ? path([...a, ...reversed(z)]) : null }, lead = cut(0.02, 0.2), flap = cut(0.74, 0.97)
      if (lead) e.fill({ paths: [lead], color: come(air, tone(e, col, k + 0.85), g * im), color2: come(air, tone(e, col, k + 0.35), g * im), grad: [tip, 0, root, 0], mat: Material.object, detail: 0.8, flow: along })
      if (flap) e.fill({ paths: [flap], color: come(air, tone(e, col, k - 0.75), g * im), mat: Material.object, detail: 0.8, flow: along })
      // coloured tips
      const cap = arrive(e, 0.3, 0.65), x0 = lerp(root, tip, 0.86), y0 = spanX(q, x0)
      if (cap > 0.05 && y0) { const a: number[] = [], z: number[] = []; for (let j = 0; j <= 5; j++) { const x = lerp(x0, tip, j / 5.15), y = spanX(q, x); if (y) { a.push(x, y[0]); z.push(x, y[1]) } } if (a.length > 2) e.fill({ paths: [path([...a, ...reversed(z)])], color: come(col, tone(e, trim, k + 0.4), cap), mat: Material.object, detail: 0.85, flow: along }) }
    }
    if (!before.length) e.line({ pts: path([...q, q[0]!, q[1]!]), width: line * 0.9, color: ink, alpha: g, closed: true, object: i })
    else for (const u of outside(dense([...q, q[0]!, q[1]!]), ...before)) e.line({ pts: path(u), width: line * 0.9, color: ink, alpha: g, object: i })
  }
  /** Swept back from the body at t, `l` long. */
  const swept = (s: number, t: number, l: number, chord: number, back: number, taper = 0.45): number[] => { const [x, y] = at(t, s * 0.55), X = x + s * l; return [x, y, X, y + back, X, y + back + chord * taper, x, y + chord] }
  const wings = v.plates.filter((p) => !p.tail), tails = v.plates.filter((p) => p.tail), has = (s: number) => !!v.whole || wings.some((p) => p.side === s || p.side === 0), g = arrive(e, 0.12, 0.5), nearSide = -up
  /* behind it all: the trail it leaves */
  const jet = !old && (len / Math.max(1, thick) > 4.4 || wings.length === 0)
  const trail = arrive(e, 0.4, 0.75) * (outside_(e0) && jet && len > 110 ? 1 : 0)
  if (trail > 0.04 && afloatAt(e0, turnedBy(at(1, 0), v.at[0], v.at[1], v.a)[1]!)) for (const u of [-0.5, 0.75]) { const l = Math.min(len * 1.9, 460), q: number[] = []; for (let k = 0; k <= 9; k++) q.push(at(1, 0)[0] + u * thick * (0.55 + 0.05 * k), v.tail + len * 0.06 + (k / 9) * l); e.fill({ paths: [path(band(q, (t) => thick * (0.16 + 0.42 * t) * (0.85 + 0.3 * Math.sin(t * 23 + u * 9))))], color: mix(air, e.role('cloud'), 0.8 * trail), color2: mix(air, e.role('cloud'), 0.06 * trail), grad: [0, v.tail, 0, v.tail + l], mat: Material.cloud, bulge: 0.3, detail: 0.6, flow: { mode: 'angle', at: [Math.PI / 2], force: 0.8 } }) }
  if (!afloatAt(e0, o.box.y + o.box.h)) floorShadow(e0, [turnedBy(body, v.at[0], v.at[1], v.a), ...v.plates.map((p) => turnedBy(p.p, v.at[0], v.at[1], v.a))], o.box.y + o.box.h, 0.7)
  // the far wing first
  const farWing = wings.filter((p) => p.side === up && flank > 0.5), nearWings = wings.filter((p) => !farWing.includes(p)), over = flank > 0.5
  for (const p of farWing) plate(p.p, true, c, 1, false, [body])
  if (!has(up)) plate(swept(up, 0.4, len * lerp(0.34, 0.26, flank), len * 0.17, len * (0.12 + 0.1 * flank)), over, c, g, false, [body])
  if (!over) { for (const p of nearWings) plate(p.p, false, c, 1, false, [body]); if (!has(nearSide)) plate(swept(nearSide, 0.4, len * 0.34, len * 0.17, len * 0.12), false, c, g, false, [body]) }
  // tail plane and fin
  if (over) { for (const p of tails) plate(p.p, p.side === up, p.side === up ? mix(c, trim, 0.75 * g) : c, 1, true, [body]); if (!tails.length && !v.whole) { plate(swept(up, 0.8, thick * 0.95 + len * 0.05, len * 0.15, len * 0.1, 0.5), true, mix(c, trim, 0.85), g, true, [body]) } } else { for (const p of tails) plate(p.p, false, c, 1, true, [body]); if (!tails.length && !v.whole) for (const s of [-1, 1]) plate(swept(s, 0.86, len * 0.13, len * 0.09, len * 0.05), s !== side, c, g, true, [body]) }
  if (v.whole) plate(v.whole, false, c, 1, false, [body])
  const front = over ? [...nearWings.map((p) => smooth(p.p)), ...(has(nearSide) ? [] : g > 0.5 ? [path(swept(nearSide, 0.42, len * 0.3, len * 0.19, len * 0.16))] : [])] : []

  /* body */
  const x0 = at(0.4, 0)[0] - thick / 2, x1 = x0 + thick, grad: [number, number, number, number] = L.x < 0 ? [x0, 0, x1, 0] : [x1, 0, x0, 0], fore = { mode: 'angle' as const, at: [Math.PI / 2] as [number], force: 0.8 }
  e.fill({ paths: [body], color: tone(e, c, 0.85), color2: tone(e, c, -0.6), grad, mat: old ? Material.wood : Material.object, bulge: 0.5, detail: 0.6, flow: fore })
  if (im > 0.05 && thick > 9) {
    e.fill({ paths: [path(tube(-side * 0.35, -side * 0.98, 0.03, 0.98))], color: come(c, tone(e, c, -0.35), im), color2: come(c, mix(tone(e, c, -0.9), air, 0.25), im), grad, mat: Material.object, bulge: 0.2, detail: 0.7, flow: fore })
    if (thick > 14 && !old) e.fill({ paths: [path(tube(side * 0.72, side * 0.42, 0.06, 0.9))], color: come(c, mix(tone(e, c, 1), e.role('snow'), 0.6), im), mat: Material.object, detail: 0.8, flow: fore })
  }
  const st = arrive(e, 0.2, 0.55)
  if (old) {
    // planks along it, and hoops that hold them
    const z = arrive(e, 0.1, 0.45), hoop = (t: number) => curve([...at(t, -0.98), ...at(t + 0.014, -0.4), ...at(t + 0.014, 0.4), ...at(t, 0.98)])
    if (z > 0.05 && thick > 16) { for (const v of thick > 34 ? [-0.62, -0.2, 0.22, 0.62] : [-0.36, 0.36]) { const p: number[] = []; for (let k = 0; k <= 14; k++) p.push(...at(lerp(0.05, 0.96, k / 14), v)); e.line({ pts: path(p), width: clamp(thick * 0.03, 2.4, 3.4), color: ink, alpha: 0.85 * z, role: 'detail', object: i }) } for (const t of [0.2, 0.44, 0.68, 0.88]) e.line({ pts: hoop(t), width: clamp(thick * 0.045, 2.6, 4.4), color: ink, alpha: 0.9 * z, role: 'detail', object: i }) }
  } else if (st > 0.05 && thick > 12) {
    // a painted line along the flank, a coloured nose
    if (over) e.fill({ paths: [path(tube(-up * 0.2, -up * 0.42, 0.05, 0.97))], color: come(c, tone(e, trim, 0.35), st), color2: come(c, tone(e, trim, -0.2), st), grad: [0, v.nose, 0, v.tail], mat: Material.object, detail: 0.85, flow: fore })
    e.fill({ paths: [path(tube(-1, 1, 0, 0.055, 8))], color: come(c, tone(e, trim, 0.6), st), color2: come(c, tone(e, trim, -0.5), st), grad, mat: Material.object, bulge: 0.4, detail: 0.85 })
  }
  // windows: a row on the flank, or a glass nose seen from above
  const wg = v.windows ? 1 : arrive(e, 0.12, 0.45), glass = mix(mix(e.role('window'), e.role('skyLow'), 0.2), e.role('windowLit'), lit), more = lit > 0.1 ? { glow: 0.8 * lit * wg } : {}
  if (old) {
    // holes to look out of, only where they drew them
    if (v.panes.length) { const holes = v.panes.slice(0, 11).map((b) => ellipse(mx_(b), my_(b), clamp(b.w / 2, 2.4, thick * 0.26), clamp(b.h / 2, 2.4, thick * 0.26), 0, 14)); e.fill({ paths: holes, color: mix(e.role('shadow'), glass, 0.25 + 0.6 * lit), mat: lit > 0.5 ? Material.light : Material.object, detail: 1, ...more }); for (const p of holes) e.line({ pts: path([...p, p[0]!, p[1]!]), width: Math.max(2.6, line * 0.7), color: ink, closed: true, role: 'detail', object: i }) }
  } else if (wg > 0.05 && thick > 11) {
    if (over) {
      const s = clamp(thick * 0.105, 2, 9), n = clamp(Math.round((len * 0.56) / (s * 4.2)), 3, 11)
      e.fill({ paths: Array.from({ length: n }, (_, k) => { const [x, y] = at(lerp(0.24, 0.78, k / (n - 1)), up * 0.18); return ellipse(x, y, s * 1.05, s * 0.82, 0, 12) }), color: come(c, glass, wg), mat: lit > 0.5 ? Material.light : Material.object, detail: 1, ...more })
      e.fill({ paths: [path([...at(0.075, up * 0.72), ...at(0.1, up * 0.92), ...at(0.17, up * 0.93), ...at(0.17, up * 0.28), ...at(0.09, up * 0.25)])], color: come(c, tone(e, glass, 0.4), wg), color2: come(c, tone(e, glass, -0.4), wg), grad: [0, v.nose, 0, v.nose + len * 0.18], mat: Material.object, detail: 0.95, ...more })
    } else e.fill({ paths: [curve([...at(0.1, -0.6), ...at(0.07, 0), ...at(0.1, 0.6), ...at(0.19, 0.5), ...at(0.2, 0), ...at(0.19, -0.5)], true, 3)], color: come(c, tone(e, glass, 0.4), wg), color2: come(c, tone(e, glass, -0.5), wg), grad, mat: Material.object, detail: 0.95, ...more })
  }
  if (front.length) for (const u of outside(dense([...body, body[0]!, body[1]!]), ...front)) e.line({ pts: path(u), width: line, color: ink, object: i })
  else e.line({ pts: path([...body, body[0]!, body[1]!]), width: line, color: ink, closed: true, object: i })
  /* the near wing lies over the body, an engine under it */
  const engine = (x: number, y: number, k: number) => { const w = thick * 0.2 * k, l = len * 0.13 * k, p = curve([x - w * 0.8, y, x + w * 0.8, y, x + w, y + l * 0.3, x + w * 0.62, y + l, x - w * 0.62, y + l, x - w, y + l * 0.3], true, 3), q = arrive(e, 0.35, 0.7); if (q < 0.05 || thick < 18 || !jet) return; e.fill({ paths: [p], color: come(air, tone(e, mix(c, trim, 0.5), 0.6), q), color2: come(air, tone(e, mix(c, trim, 0.5), -0.7), q), grad: [x + side * w, 0, x - side * w, 0], mat: Material.object, bulge: 0.5, detail: 0.85, flow: fore }); e.fill({ paths: [ellipse(x, y + 1, w * 0.78, l * 0.09, 0, 14)], color: come(air, tone(e, e.role('shadow'), -0.3), q), mat: Material.object, detail: 0.95 }); for (const u of outside(dense([...p, p[0]!, p[1]!]), ...front)) e.line({ pts: path(u), width: line * 0.7, color: ink, alpha: q, object: i }) }
  if (over) {
    for (const p of nearWings) { const x = mx_(boxOf(p.p)), y = Math.min(...odd(p.p)); if (p.side === nearSide) engine(lerp(at(0.5, nearSide)[0], x, 0.75), y + len * 0.02, 1); plate(p.p, false, c, 1) }
    if (!has(nearSide)) { const p = swept(nearSide, 0.42, len * 0.3, len * 0.19, len * 0.16); engine(at(0.42, nearSide)[0] + nearSide * len * 0.11, at(0.42, 0)[1] - len * 0.02, g); plate(p, false, c, g) }
  }
  /* a propeller where there are no jets */
  const pr = arrive(e, 0.15, 0.5) * (jet || old ? 0 : 1)
  if (pr > 0.05 && thick > 14) {
    const [x, y] = at(0, 0), l = thick * 0.95, y0 = y - thick * 0.05
    e.fill({ paths: [ellipse(x, y0, l, l * 0.12, 0, 26)], color: mix(air, e.role('snow'), 0.45 * pr), mat: Material.object, detail: 0.7 })
    e.fill({ paths: [leaf(x, y0, 0.06, l * 0.98, l * 0.2), leaf(x, y0, Math.PI + 0.06, l * 0.98, l * 0.2)], color: come(air, tone(e, e.role('wood'), 0.1), pr), color2: come(air, tone(e, e.role('wood'), -0.5), pr), grad: [x - l, 0, x + l, 0], mat: Material.wood, detail: 0.95 })
    e.fill({ paths: [ellipse(x, y0 - thick * 0.03, thick * 0.13, thick * 0.17, 0, 14)], color: tone(e, trim, 0.4), color2: tone(e, trim, -0.4), grad: [x + side * thick * 0.13, 0, x - side * thick * 0.13, 0], mat: Material.object, bulge: 0.6, detail: 0.95 })
  }
  // lights at the wing tips when it is dark
  if (lit > 0.1 && len > 70 && !old) { const tips = wings.length ? wings.map((p) => { let q: P2 = [0, 0], d = -1; const m = at(0.5, 0)[0]; for (let k = 0; k < p.p.length; k += 2) if (Math.abs(p.p[k]! - m) > d) { d = Math.abs(p.p[k]! - m); q = [p.p[k]!, p.p[k + 1]!] } return q }) : []; for (const [k, [x, y]] of tips.slice(0, 2).entries()) e.fill({ paths: [ellipse(x, y, len * 0.014 + 1.5, len * 0.014 + 1.5, 0, 10)], color: k ? e.role('foliageLight') : e.role('heart'), mat: Material.light, detail: 1, glow: lit }) }
  for (const { k, s } of v.loose) { v.used.add(k); e.line({ pts: s.pts, width: Math.max(line, s.size * 0.8), color: s.neutral ? ink : e.tinted(s.color), closed: s.closed, object: i }) }
  rest(e0, o, i, c, (k, s) => v.used.has(k) || !s.thin)
}
const even = (p: ArrayLike<number>) => { const out: number[] = []; for (let k = 0; k < p.length; k += 2) out.push(p[k]!); return out.length ? out : [0] }
const boxOf = (p: ArrayLike<number>): Box => { const x = Math.min(...even(p)), y = Math.min(...odd(p)); return { x, y, w: Math.max(...even(p)) - x, h: Math.max(...odd(p)) - y } }
/** Upper and lower edge of a closed shape at x. */
function spanX(p: ArrayLike<number>, x: number): P2 | null {
  let lo = 1e9, hi = -1e9
  for (let k = 0; k < p.length; k += 2) { const q = (k + 2) % p.length, a = p[k]!, b = p[q]!; if (a > x === b > x) continue; const y = p[k + 1]! + ((p[q + 1]! - p[k + 1]!) * (x - a)) / (b - a); if (y < lo) lo = y; if (y > hi) hi = y }
  return hi > lo ? [lo, hi] : null
}
