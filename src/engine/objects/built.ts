/**
 * Things people build: house, castle, bridge, fence.
 *
 * parts (all optional, board units; what is missing is read from the strokes or chosen by the painter):
 *
 *   house    wall     x, y, w, h        front wall, eaves to foot
 *            peak     x, y              top of the roof
 *            roof     x, y, x, y ...    corners of the roof, left eave over the top to right eave
 *            split    x                 where a second wall begins, when they drew the house from a corner
 *            door     x, y, w, h
 *            windows  x, y, w, h  each
 *            chimney  x, y, w, h
 *            smoke    x, y, x, y ...    from the chimney upward
 *   castle   towers   x, y, w, h  each  battlements included
 *            wall     x, y, w, h        the wall between them
 *            gate     x, y, w, h
 *            windows  x, y, w, h  each
 *            flag     x, y, w, h        a pole with its cloth
 *            flags    x, y  each        tops of poles, when there are several
 *   bridge   deck     x, y, x, y ...    the way across, left to right
 *            arches   x, y, w, h  each  openings under it
 *            towers   x, y, w, h  each  when it hangs from cables
 *   fence    posts    x, y, w, h  each
 *            rails    x, y, x, y  each  a straight rail
 *
 * roles on strokes, when known: wall, roof, door, window, chimney, smoke, tower, gate, flag, deck, arch, rail, post, cable.
 */
import { mix, shade } from '../color.ts'
import type { Easel } from '../compose.ts'
import { box, curve, ellipse, path } from '../shapes.ts'
import { Material, type Box, type CleanStroke, type RGB, type SceneObject } from '../types.ts'
import { MOST, across, arrive, band, biggest, calm, clamp, come, cornersOf, cutOf, dice, ends, floor, floorShadow, four, grown, heapsOf, highs, holdsQuad, lamp, lamplight, lerp, mean, odd, on, opening, ordered, pane, profile, ramp, recede, rest, reversed, rise, ruled, shift, silhouette, simplify, span, spar, straight, stream, toPolygon, tone, turnsOf, type Cut, type Opening, type Quad, upright, within, yAt } from './plain.ts'

/* ------------------------------------------------------------------ reading a house */

interface Plan {
  wall: Quad
  /** from left eave over the top to right eave; empty for a flat roof */
  roof: number[]
  /** 0..1 along the wall, where they drew the corner of the house */
  split: number | null
  /** which side of that corner is a gable: -1 left, 1 right, 0 not known */
  gabled: number
  door: Opening | null
  windows: Opening[]
  chimney: Quad | null
  smoke: ArrayLike<number>[]
  /** the cross on a church: foot, top, and the reach of its arms */
  cross: { x: number; y0: number; y1: number; a: number; z: number; arm: number } | null
  /** lower buildings that lean on this one: which side, how far out, how high */
  wings: { side: 1 | -1; x: number; y: number }[]
  used: Set<number>
  /** the crayon each part was drawn with, or coloured in with */
  dye: Partial<Record<'wall' | 'roof' | 'door' | 'window' | 'chimney', RGB>>
}

/** How far the ink reaches to either side, row by row from the top. */
function flanks(strokes: CleanStroke[], b: Box, n: number): [Float32Array, Float32Array] {
  const lo = new Float32Array(n).fill(1e9), hi = new Float32Array(n).fill(-1e9), put = (r: number, x: number) => { if (x < lo[r]!) lo[r] = x; if (x > hi[r]!) hi[r] = x }
  const row = (y: number) => ((y - b.y) / Math.max(1, b.h)) * n
  for (const s of strokes) for (let k = 0; k < s.pts.length; k += 2) {
    const x = s.pts[k]!, y = s.pts[k + 1]!
    put(clamp(Math.floor(row(y)), 0, n - 1), x)
    if (k + 3 >= s.pts.length) continue
    const u = s.pts[k + 2]!, v = s.pts[k + 3]!
    if (v === y) continue
    for (let r = Math.max(0, Math.ceil(row(Math.min(y, v)) - 0.5)); r <= Math.min(n - 1, Math.floor(row(Math.max(y, v)) - 0.5)); r++) put(r, x + ((u - x) * (b.y + ((r + 0.5) / n) * b.h - y)) / (v - y))
  }
  // rows without ink take their neighbour's
  for (let r = n - 2; r >= 0; r--) if (lo[r]! > 1e8) { lo[r] = lo[r + 1]!; hi[r] = hi[r + 1]! }
  for (let r = 1; r < n; r++) if (lo[r]! > 1e8) { lo[r] = lo[r - 1]!; hi[r] = hi[r - 1]! }
  return [lo, hi]
}

/** An edge without its dents, from the top down to row `last`. way 1 for a right edge, -1 for a left one. */
function bridged(v: Float32Array, last: number, way: number): number[] {
  const above: number[] = [], below: number[] = new Array(last + 1)
  for (let r = 0, m = -1e9; r <= last; r++) above.push((m = Math.max(m, v[r]! * way)))
  for (let r = last, m = -1e9; r >= 0; r--) below[r] = m = Math.max(m, v[r]! * way)
  return above.map((a, r) => Math.min(a, below[r]!) * way)
}

/** Walls stand upright at the foot: follow both sides up from there until they leave the line. */
function findWall(bones: CleanStroke[], B: Box, lo: Float32Array, hi: Float32Array): Quad {
  const n = lo.length, from = Math.round(n * 0.76), Y = (r: number) => B.y + (r / n) * B.h
  const fit = (v: Float32Array): [number, number] => {
    let sx = 0, sy = 0, sxx = 0, sxy = 0, m = 0
    for (let r = from; r < n * 0.95; r++) { sx += r; sy += v[r]!; sxx += r * r; sxy += r * v[r]!; m++ }
    const d = clamp((m * sxy - sx * sy) / (m * sxx - sx * sx || 1), -(B.w * 0.45) / n, (B.w * 0.45) / n)
    return [(sy - d * sx) / m, d]
  }
  const [l0, l1] = fit(lo), [r0, r1] = fit(hi), wide = Math.max(20, r0 + r1 * from - l0 - l1 * from), tol = Math.max(2.6, wide * 0.045)
  // follow the line of the foot, or the line the edge has kept lately: whichever gets higher before it is lost
  const climb = (v: Float32Array, a: number, d: number) => { const off = (r: number) => Math.abs(v[r]! - a - d * r) > tol * 1.7; let r = from; while (r > 0 && !(off(r - 1) && (r < 2 || off(r - 2)))) r--; return Math.min(r, creep(v)) }
  const creep = (v: Float32Array) => {
    for (let r = from; r > 0; r--) {
      let sx = 0, sy = 0, sxx = 0, sxy = 0, m = 0
      for (let k = r; k < Math.min(n * 0.95, r + 12); k++) { sx += k; sy += v[k]!; sxx += k * k; sxy += k * v[k]!; m++ }
      const d = clamp((m * sxy - sx * sy) / (m * sxx - sx * sx || 1), -(B.w * 0.6) / n, (B.w * 0.6) / n), off = (k: number) => Math.abs(v[k]! - (sy - d * sx) / m - d * k) > tol
      if (off(r - 1) && (r < 2 || off(r - 2)) && (r < 4 || off(r - 4))) return r
    }
    return 0
  }
  let left = Y(climb(lo, l0, l1)), right = Y(climb(hi, r0, r1))
  // a line drawn across under the roof settles it
  let best = 0.42 * B.h
  for (const s of bones) {
    const c = simplify(s.closed ? [...s.pts, s.pts[0]!, s.pts[1]!] : s.pts, B.h * 0.05)
    for (let k = 0; k + 3 < c.length; k += 2) {
      const x = (c[k]! + c[k + 2]!) / 2, y = (c[k + 1]! + c[k + 3]!) / 2, dx = c[k + 2]! - c[k]!, d = (c[k + 3]! - c[k + 1]!) / (dx || 1e-3), off = Math.abs(y - (left + right) / 2)
      if (Math.abs(dx) < wide * 0.72 || Math.abs(d) > 0.4 || y > B.y + B.h * 0.82 || y < B.y + B.h * 0.1 || off > best) continue
      best = off
      const r = ((y - B.y) / B.h) * n
      left = y + (l0 + l1 * r - x) * d; right = y + (r0 + r1 * r - x) * d
    }
  }
  if (Math.abs(left - right) > B.h * 0.22) left = right = Math.max(left, right) // one side ran up into the roof
  // corners come from the ink itself, a little inside the lines above and below
  const row = (y: number) => clamp(Math.round(((y - B.y) / B.h) * n), 0, n - 1), mid = (v: Float32Array, r: number) => { const w = [v[clamp(r - 1, 0, n - 1)]!, v[clamp(r, 0, n - 1)]!, v[clamp(r + 1, 0, n - 1)]!].sort((x, y) => x - y); return w[1]! }
  const foot = ordered(bones.flatMap((s) => [...s.pts])), fl = Math.max(foot[7], B.y + B.h * 0.9), fr = Math.max(foot[5], B.y + B.h * 0.9)
  const low = Math.max(row(Math.max(left, right)) + 2, row(Math.min(fl, fr)) - 3)
  return [mid(lo, Math.min(low, row(left) + 3)), left, mid(hi, Math.min(low, row(right) + 3)), right, mid(hi, low), fr, mid(lo, low), fl]
}

export function readHouse(e: Easel, o: SceneObject): Plan {
  const P = o.parts, all = o.strokes.map((k) => ({ k, s: e.scene.strokes[k]! })), strokes = all.map(({ s }) => s), used = new Set<number>()
  const b = o.box, cross = crossOf(strokes, b), holy = new Set(cross?.of), roled = (...names: string[]) => strokes.filter((s) => names.includes(s.role) && !holy.has(s)), smokes = new Set(roled('smoke')), stacks = new Set(roled('chimney'))
  for (const { k, s } of all) if (holy.has(s)) used.add(k)
  // the bones of the house are its long strokes
  let bones = strokes.filter((s) => !holy.has(s) && (s.role === 'wall' || s.role === 'roof' || (s.thin && !smokes.has(s) && !stacks.has(s) && !['door', 'window', 'flag'].includes(s.role) && (s.box.w > b.w * 0.42 || s.box.h > b.h * 0.42))))
  if (!bones.length) bones = strokes
  const n = 44
  let B = box(bones.flatMap((s) => [...s.pts])), [lo, hi] = flanks(bones, B, n)
  const Y = (r: number) => (r === 0 ? B.y : B.y + ((r + 0.5) / n) * B.h)

  let wall: Quad
  const corner = seenFromCorner(P, roled('side'), roled('roof'))
  if (corner) wall = corner.wall
  else if (P.wall && P.wall[2]! > B.w * 0.45) {
    // lean it the way they drew it: each corner goes to the ink beside it
    const w = four(P.wall)[0]!, reach = 0.12 * Math.hypot(w.w, w.h), ink = roled('wall').length ? roled('wall') : bones
    wall = cornersOf(w)
    for (let c = 0; c < 8; c += 2) { let best = reach, x = wall[c]!, y = wall[c + 1]!; for (const s of ink) for (let k = 0; k < s.pts.length; k += 2) { const d = Math.hypot(s.pts[k]! - wall[c]!, s.pts[k + 1]! - wall[c + 1]!); if (d < best) { best = d; x = s.pts[k]!; y = s.pts[k + 1]! } } wall[c] = x; wall[c + 1] = y }
  } else wall = findWall(bones, B, lo, hi)
  const W = Math.max(8, (wall[2] - wall[0] + wall[4] - wall[6]) / 2), H = Math.max(8, (wall[7] - wall[1] + wall[5] - wall[3]) / 2), eaves = (wall[1] + wall[3]) / 2, foot = (wall[5] + wall[7]) / 2
  // what goes down into the walls is no chimney
  for (const c of stacks) if (c.box.y + c.box.h > eaves + H * 0.3) stacks.delete(c)

  // a slope may be a short line of its own, from the eaves toward the top
  const slopes = strokes.filter((s) => !bones.includes(s) && s.thin && !s.closed && !smokes.has(s) && !stacks.has(s) && s.role === '' && s.box.y + s.box.h < eaves + H * 0.2 && s.box.y < eaves - H * 0.12 && s.box.w > W * 0.2 && [0, s.pts.length - 2].some((k) => Math.min(Math.hypot(s.pts[k]! - wall[0], s.pts[k + 1]! - wall[1]), Math.hypot(s.pts[k]! - wall[2], s.pts[k + 1]! - wall[3])) < W * 0.32))
  if (slopes.length) { bones = [...bones, ...slopes]; B = box(bones.flatMap((s) => [...s.pts])); [lo, hi] = flanks(bones, B, n) }

  // everything the bones do above the eaves is roof
  let roof: number[] = []
  if (P.roof && P.roof.length >= 6) roof = P.roof.slice()
  else if (eaves - B.y > Math.max(8, H * 0.1)) {
    const last = clamp(Math.round(((eaves - B.y) / B.h) * n + n * 0.045), 0, n - 1), up: number[] = []
    let a = last, z = last
    for (let r = Math.max(0, last - Math.round(n * 0.12)); r <= last; r++) { if (lo[r]! < lo[a]! - 2) a = r; if (hi[r]! > hi[z]! + 2) z = r }
    // between a slope and the line under it a row may hold only one of the two: bridge such dents
    const L = bridged(lo, a, -1), R = bridged(hi, z, 1)
    for (let r = a; r >= 0; r--) up.push(L[r]!, Y(r))
    for (let r = 0; r <= z; r++) up.push(R[r]!, Y(r))
    // three or four corners if at all possible, else it was meant to be round
    const room = Math.min(W, (eaves - B.y) * 1.4)
    for (const t of [0.1, 0.14, 0.19, 0.08]) { roof = simplify(up, Math.max(5, room * t)); if (roof.length <= 8) break }
  } else if (P.peak) roof = [wall[0], wall[1], P.peak[0]!, P.peak[1]!, wall[2], wall[3]]

  // the roof sits on the wall: slopes that stop short are run down to it
  if (roof.length) {
    const out = W * 0.05, gap = Math.max(6, H * 0.1)
    if (roof[1]! < wall[1] - gap) roof.unshift(Math.min(roof[0]!, wall[0]) - out, wall[1]); else roof[0] = Math.min(roof[0]!, wall[0] - out)
    const k = roof.length - 2
    if (roof[k + 1]! < wall[3] - gap) roof.push(Math.max(roof[k]!, wall[2]) + out, wall[3]); else roof[k] = Math.max(roof[k]!, wall[2] + out)
  }
  // what looked like a bone but hangs inside the wall is a door or a window
  const gable = [wall[6], wall[7], wall[0], wall[1], ...roof, wall[2], wall[3], wall[4], wall[5]]
  bones = bones.filter((s) => {
    const hangs = s.box.y > eaves + H * 0.14 && s.box.w < W * 0.72, room = Math.min(s.box.x - Math.min(wall[0], wall[6]), Math.max(wall[2], wall[4]) - s.box.x - s.box.w) / W
    return s.role === 'wall' || s.role === 'roof' || !((hangs && room > 0.05) || (s.closed && s.box.h < H * 0.75 && s.box.y > eaves + 3 && room > 0.02))
  })
  // the small strokes, by heaps
  const heaps = heapsOf(e, o, (s) => !bones.includes(s) && !smokes.has(s) && !stacks.has(s) && !holy.has(s), Math.min(12, W * 0.04))
  const windows = four(P.windows).map((w) => opening(w, strokes))
  let door = P.door ? opening(four(P.door)[0]!, strokes) : null, chimney = stacks.size ? ordered([...stacks].flatMap((s) => [...s.pts])) : P.chimney && !cross && P.chimney[1]! + P.chimney[3]! < eaves + H * 0.3 ? cornersOf(four(P.chimney)[0]!) : null
  const smoke: ArrayLike<number>[] = smokes.size ? [...smokes].map((s) => s.pts) : P.smoke && !cross ? [P.smoke] : []
  for (const { b: q, ids } of heaps) {
    const cx = q.x + q.w / 2, cy = q.y + q.h / 2, inside = within(gable, cx, cy), take = () => ids.forEach((k) => used.add(k))
    if (inside) {
      if (P.windows || P.door) { if ([...windows, ...(door ? [door] : [])].some((w) => { const v = box(w.q), m = Math.min(v.w, v.h) * 0.25; return cx > v.x - m && cx < v.x + v.w + m && cy > v.y - m && cy < v.y + v.h + m })) take() }
      else if (q.w > W * 0.05 && q.h > H * 0.07 && q.w < W * 0.95) {
        const role = ids.map((k) => e.scene.strokes[k]!.role), it = opening(q, strokes)
        if (!door && !role.includes('window') && (role.includes('door') || (q.y + q.h > foot - H * 0.17 && q.h > Math.min(H * 0.26, W * 0.42)))) door = it; else windows.push(it)
        take()
      }
    } else if (cy < eaves) {
      const lines = ids.map((k) => e.scene.strokes[k]!), rod = lines.every((s) => straight(s) > 0.94) && lines.filter((s) => s.box.w < s.box.h * 0.4).length < 2
      if (rod) continue // a cross, a vane, a pole: they drew it better than we could guess
      if (!chimney && q.h > H * 0.08 && q.w < W * 0.45 && q.y + q.h > B.y - H * 0.05) { chimney = ordered(ids.flatMap((k) => [...e.scene.strokes[k]!.pts])); take() }
      else if (!P.smoke && cy < B.y + (eaves - B.y) * 0.5) { for (const k of ids) smoke.push(e.scene.strokes[k]!.pts); take() }
    }
  }

  // a long upright inside the wall is the corner of a house drawn from an angle
  let gabled = corner?.gabled ?? 0
  let split: number | null = corner ? corner.split : P.split ? clamp((P.split[0]! - wall[6]) / W, 0.12, 0.88) : null
  if (split === null && roof.length) {
    // so is a slope that comes down inside the roof, and a roof that runs on far past one end of the wall
    const h = Math.max(1, eaves - Math.min(...roof.filter((_, k) => k % 2))), left = wall[0] - roof[0]!, right = roof[roof.length - 2]! - wall[2]
    if (Math.max(left, right) > W * 0.45 && Math.min(left, right) < W * 0.3) {
      const over = W * 0.07
      if (right > left) { const x = roof[roof.length - 2]! - over, y = roof[roof.length - 1]!; split = W / (x - wall[6]); wall = [wall[0], wall[1], x, y, x, wall[5] - (wall[3] - y) * 0.4, wall[6], wall[7]] }
      else { const x = roof[0]! + over, y = roof[1]!; split = 1 - W / (wall[4] - x); wall = [x, y, wall[2], wall[3], wall[4], wall[5], x, wall[7] - (wall[1] - y) * 0.4] }
    } else for (const { k, s } of all) {
      if (split !== null || !s.thin || used.has(k) || s.box.h < h * 0.7 || s.box.y > eaves - h * 0.6 || s.box.w > W * 0.75) continue
      const c = simplify(s.closed ? [...s.pts, s.pts[0]!, s.pts[1]!] : s.pts, Math.max(6, W * 0.07))
      for (let j = 0; j + 3 < c.length; j += 2) {
        const [x0, y0, x1, y1] = c[j + 1]! < c[j + 3]! ? [c[j]!, c[j + 1]!, c[j + 2]!, c[j + 3]!] : [c[j + 2]!, c[j + 3]!, c[j]!, c[j + 1]!], u = (x1 - wall[6]) / W
        // the outer slopes of the roof do not count
        if (y1 - y0 < h * 0.6 || y1 < eaves - h * 0.3 || y0 > eaves - h * 0.55 || u < 0.2 || u > 0.8 || Math.abs(x1 - x0) < W * 0.08) continue
        split = u; gabled = x1 > x0 ? -1 : 1; used.add(k)
      }
    }
  }
  if (split === null && !P.wall) for (const s of bones) {
    const c = simplify(s.closed ? [...s.pts, s.pts[0]!, s.pts[1]!] : s.pts, Math.max(5, W * 0.05))
    for (let k = 0; k + 3 < c.length; k += 2) { const dx = Math.abs(c[k + 2]! - c[k]!), dy = Math.abs(c[k + 3]! - c[k + 1]!), u = ((c[k]! + c[k + 2]!) / 2 - (wall[0] + wall[6]) / 2) / W; if (dy > H * 0.6 && dx < dy * 0.3 && u > 0.2 && u < 0.8 && Math.max(c[k + 1]!, c[k + 3]!) > foot - H * 0.25 && Math.min(c[k + 1]!, c[k + 3]!) < eaves + H * 0.18) split = u }
  }
  // a lower building that leans on this one
  const wings: Plan['wings'] = []
  for (const { k, s } of all) {
    const q = s.box, high = roof.length ? Math.min(...odd(roof)) : eaves
    if (used.has(k) || !s.thin || smokes.has(s) || stacks.has(s) || ['roof', 'door', 'window', 'wall'].includes(s.role) || q.h < H * 0.3 || q.y + q.h < foot - H * 0.25 || q.y < lerp(high, eaves, 0.3)) continue
    for (const side of [1, -1] as const) {
      const edge = side > 0 ? Math.max(wall[2], wall[4]) : Math.min(wall[0], wall[6]), out = side > 0 ? q.x + q.w - edge : edge - q.x, gap = side > 0 ? q.x - edge : edge - q.x - q.w
      if (out < W * 0.22 || gap > W * 0.12 || wings.some((w) => w.side === side)) continue
      wings.push({ side, x: side > 0 ? q.x + q.w : q.x, y: q.y }); used.add(k)
      break
    }
  }
  // strokes the walls and the roof already show
  const tol = Math.max(12, Math.min(W, H * 1.5) * 0.15), shown: ArrayLike<number>[] = [[wall[6], wall[7], wall[0], wall[1], ...roof, wall[2], wall[3], wall[4], wall[5]], wall, roof.length ? roof : wall]
  if (split !== null) shown.push([...on(wall, split, 0), ...on(wall, split, 1)])
  const seen = (s: CleanStroke) => { let hit = 0; for (let j = 0; j < 14; j++) { const at = Math.round((j / 13) * (s.pts.length / 2 - 1)) * 2; if (shown.some((q) => toPolygon(q, s.pts[at]!, s.pts[at + 1]!)[2] < tol)) hit++ } return hit >= 12 }
  for (const { k, s } of all) if (smokes.has(s) || stacks.has(s) || s.role === 'door' || s.role === 'window' || (corner && ['roof', 'side'].includes(s.role)) || (bones.includes(s) && seen(s))) used.add(k)
  // which part a crayon was meant for: broad strokes colour whatever they lie on, lines colour what they draw
  const dye: Plan['dye'] = {}, whole = path([...roof, wall[2], wall[3], wall[0], wall[1]])
  for (const broad of [false, true]) for (const { k, s } of all) {
    if (s.neutral || s.thin === broad || s.tool === 'eraser') continue
    const votes: Record<string, number> = {}
    for (let j = 0; j < 9; j++) {
      const at = Math.round((j / 8) * (s.pts.length / 2 - 1)) * 2, x = s.pts[at]!, y = s.pts[at + 1]!, hit = (q: Quad | undefined) => !!q && within(grown(q, 4), x, y)
      const part = stacks.has(s) || hit(chimney ?? undefined) ? 'chimney' : hit(door?.q) ? 'door' : windows.some((w) => hit(w.q)) ? 'window' : roof.length && (y < eaves - 3 || within(whole, x, y)) ? 'roof' : 'wall'
      votes[part] = (votes[part] ?? 0) + 1
    }
    const part = (s.role in { wall: 1, roof: 1, door: 1, window: 1, chimney: 1 } ? s.role : Object.keys(votes).sort((a, z) => votes[z]! - votes[a]!)[0]!) as keyof Plan['dye']
    if (!s.thin) used.add(k)
    if (broad || !dye[part]) dye[part] = e.tinted(s.color)
  }
  return { wall, roof, split, gabled, door, windows, chimney, smoke, cross, wings, used, dye }
}

/** They drew the front with its gable, and beside it the long wall and the long roof: one house from there to the far corner, with an edge between the two walls. */
function seenFromCorner(P: SceneObject['parts'], sides: CleanStroke[], roofs: CleanStroke[]): { wall: Quad; split: number; gabled: number } | null {
  if (!P.wall || !sides.length) return null
  const [x, y, w, h] = P.wall as [number, number, number, number], b = box(sides.flatMap((s) => [...s.pts])), dir = b.x + b.w / 2 > x + w / 2 ? 1 : -1, near = dir > 0 ? x + w : x
  // the far upright: of all that goes down beside the front, what is furthest out
  const low = sides.filter((s) => s.box.y + s.box.h > y + h * 0.4 && s.box.y < y + h * 0.6)
  if (!low.length) return null
  const far = dir > 0 ? Math.max(...low.map((s) => s.box.x + s.box.w)) : Math.min(...low.map((s) => s.box.x)), out = Math.abs(far - near)
  if ((far - near) * dir < w * 0.25) return null
  let top = Infinity, foot = -Infinity
  for (const s of low) for (let k = 0; k < s.pts.length; k += 2) if (Math.abs(s.pts[k]! - far) < out * 0.1) { top = Math.min(top, s.pts[k + 1]!); foot = Math.max(foot, s.pts[k + 1]!) }
  if (foot - top < h * 0.3) return null
  const over = roofs.length ? box(roofs.flatMap((s) => [...s.pts])) : null
  return {
    wall: dir > 0 ? [x, y, far, top, far, foot, x, y + h] : [far, top, x + w, y, x + w, y + h, far, foot],
    split: dir > 0 ? w / (far - x) : (x - far) / (x + w - far),
    gabled: over && over.w < w * 1.5 ? -dir : 0,
  }
}

/** A short line across an upright one, high above everything else. */
function crossOf(strokes: CleanStroke[], b: Box) {
  const line = (s: CleanStroke) => s.thin && !s.closed && straight(s) > 0.9
  for (const u of strokes) {
    if (!line(u) || u.box.w > u.box.h * 0.4 || u.box.y > b.y + b.h * 0.2 || u.box.h > b.h * 0.55 || u.box.h < b.h * 0.05) continue
    const x = u.box.x + u.box.w / 2, arms = strokes.filter((v) => v !== u && line(v) && v.box.h < v.box.w * 0.5 && v.box.w < Math.max(u.box.h * 1.5, 12) && v.box.x < x + u.box.h * 0.12 && v.box.x + v.box.w > x - u.box.h * 0.12 && v.box.y + v.box.h / 2 > u.box.y + u.box.h * 0.1 && v.box.y + v.box.h / 2 < u.box.y + u.box.h * 0.82)
    if (!arms.length) continue
    const a = Math.min(x, ...arms.map((v) => v.box.x)), z = Math.max(x, ...arms.map((v) => v.box.x + v.box.w)), arm = mean(arms.flatMap((v) => [0, v.box.y + v.box.h / 2]))
    if (z - x > u.box.h * 0.12 && x - a > u.box.h * 0.12) return { x, y0: u.box.y + u.box.h, y1: u.box.y, a, z, arm, of: [u, ...arms] }
  }
  return null
}

/* ------------------------------------------------------------------ house */

/** Everything the visitor drew, on walls that stand; then depth, weather and somebody living there. */
export function house(e: Easel, o: SceneObject, i: number) {
  const p = readHouse(e, o), r = dice(e, o), q = upright(p.wall, 0.75 * arrive(e, 0, 0.5)), roof = p.roof
  const [lx, ly, rx, ry, , rf, , lf] = q, W = Math.max(8, (q[2] - q[0] + q[4] - q[6]) / 2), foot = (rf + lf) / 2, H = Math.max(8, foot - (ly + ry) / 2)
  const wall = p.dye.wall ?? e.role('wall'), top = roof.length ? Math.min(...roof.filter((_, k) => k % 2)) : Math.min(ly, ry), size = Math.min(W, H + 20)
  const { L, away, eye, back } = recede(e, top, foot), right = away > 0
  const same = p.dye.roof && p.dye.wall && p.dye.roof.every((v, k) => Math.abs(v - p.dye.wall![k]!) < 0.03), tile = p.dye.roof && !same ? p.dye.roof : p.dye.wall && same ? mix(e.role('roof'), p.dye.wall, 0.3) : e.role('roof')
  const eaveAt = (x: number) => (slab ? lerp(slab.edge[1]!, slab.edge[slab.edge.length - 1]!, clamp((x - slab.edge[0]!) / Math.max(1, slab.edge[slab.edge.length - 2]! - slab.edge[0]!), 0, 1)) : 1e9), slab = readRoof(roof, W, r)
  const deep = p.split === null ? clamp(W * 0.36, 9, Math.min(150, H * 0.8 + 20)) * arrive(e, 0.2, 0.7) : 0, line = clamp(size * 0.045, 3.4, 6.5), ink = e.look.contour(wall, e.scene.night), yl = slab ? eaveAt(lx) : ly, yr = slab ? eaveAt(rx) : ry

  // ground: shadow, path, and the light that falls out of the door at night
  const hull = [...(slab ? slab.edge : [lx, ly, rx, ry]), q[4], rf, q[6], lf], far = deep > 1 ? hull.flatMap((v, k) => (k % 2 ? [] : back(v, hull[k + 1]!, deep))) : []
  floorShadow(e, deep > 1 ? silhouette([...hull, ...far]) : path(hull), foot, 0.4 + 0.6 * arrive(e, 0.1, 0.4))
  const rooms = furnish(e, p, q, W, H, o.box.x + o.box.w / 2, r)
  if (rooms.door) doorstep(e, rooms.door.q, foot, rooms.door.grow)

  // the second wall, in shade, and its side of the roof
  const nx = right ? rx : lx, ny = right ? yr : yl, bx = right ? q[4] : q[6], by = right ? rf : lf
  let side: Quad | null = null
  if (deep > 1.5) {
    const t = back(nx, ny, deep), f = back(bx, by, deep)
    side = right ? [nx - 3, ny, ...t, ...f, bx - 3, by] : [...t, nx + 3, ny, bx + 3, by, ...f]
    // it goes on up under the roof, whose lower edge starts further out and so runs above the line from corner to corner
    const under = (x: number, y: number) => { if (!slab) return y; const [ax, ay] = right ? slab.edge.slice(-2) as [number, number] : [slab.edge[0]!, slab.edge[1]!], [zx, zy] = back(ax, ay, deep * (1 + HANG)); return Math.min(y, lerp(ay, zy, (x - ax) / (zx - ax || 1)) - 3) }
    face(e, side.map((v, k, s) => (k === 1 || k === 3 ? under(s[k - 1]!, v) : v)) as Quad, wall, -0.8, W, r, 20)
    if (deep > 24 && H > 40) { const g = arrive(e, 0.5, 0.85), v = roof.length ? 0.3 : 0.22, w: Quad = [...on(side, 0.32, v), ...on(side, 0.68, v), ...on(side, 0.68, v + 0.3), ...on(side, 0.32, v + 0.3)] as Quad; pane(e, i, w, { wall: tone(e, wall, -0.8), t: -0.7, grow: g, sill: deep > 40 }) }
  }
  if (p.chimney && !inFront(p.chimney, roof)) stack(e, i, p, p.chimney, away, roof, r, 1)
  else if (!p.chimney && !p.cross && slab && W > 56 && p.split === null) stack(e, i, p, inventedStack(slab, W, H, L.side, r), away, roof, r, arrive(e, 0.5, 0.85))
  if (slab && deep > 1.5) farRoof(e, i, slab, tile, wall, deep, right, back, r)

  for (const w of p.wings) wing(e, i, w, q, wall, tile, line, right, r)

  // the front
  if (p.split === null) face(e, [lx, yl - (slab ? 2 : 0), rx, yr - (slab ? 2 : 0), q[4], rf, q[6], lf], wall, 0.25, W, r, 0)
  else {
    const s = p.split, dip = W * 0.035 * arrive(e, 0.2, 0.6), m0: [number, number] = slab ? [on(q, s, 0)[0], eaveAt(on(q, s, 0)[0]) + dip * 0.4] : on(q, s, 0), m1 = on(q, s, 1)
    face(e, [lx, yl, ...m0, m1[0], m1[1] + dip, q[6], lf], wall, right ? 0.25 : -0.8, W * s, r, 0)
    face(e, [...m0, rx, yr, q[4], rf, m1[0], m1[1] + dip], wall, right ? -0.8 : 0.25, W * (1 - s), r, 20)
    e.line({ pts: path([...m0, m1[0], m1[1] + dip]), width: line, color: ink, object: i })
  }
  weather(e, i, q, wall, W, H, r, [...rooms.windows, ...(rooms.door ? [rooms.door] : [])])
  if (slab) nearRoof(e, i, slab, tile, wall, q, p, W, H, right, r)
  else parapet(e, i, q, side, wall, W, H, eye, right, back, deep)
  if (p.chimney && inFront(p.chimney, roof)) stack(e, i, p, p.chimney, away, null, r, 1)

  // what is in the walls
  const shut = p.dye.door ?? e.role('door'), leaf = p.dye.window ?? mix(shut, e.role('metal'), 0.25), crowd = rooms.windows.length > 5
  for (const w of rooms.windows) {
    const cx = (w.q[0] + w.q[4]) / 2, u = (cx - (lx + q[6]) / 2) / W, dark = p.split !== null && u > p.split === right, from = p.split !== null && u > p.split ? p.split : 0, to = p.split !== null && u <= p.split ? p.split : 1, up = (w.q[1] + w.q[5]) / 2 < Math.min(ly, ry), on_ = up && slab ? tile : wall
    const room = Math.min(u - from, to - u) * W - (w.q[2] - w.q[0])
    pane(e, i, w.q, { cut: w.round ? 'round' : w.arch || p.cross ? 'arch' : 'square', wall: on_, t: dark ? -0.75 : 0.1, grow: w.grow, sill: !up, shutters: crowd || up || w.round || dark || room < 0 ? null : leaf })
  }
  if (rooms.door) entrance(e, i, p.cross ? { ...rooms.door, arch: true } : rooms.door, wall, shut, H, L.side, r)
  // the cross is iron, and stands on the ridge
  if (p.cross) {
    const { x, y1, a, z, arm } = p.cross, base = slab ? Math.max(slopeAt(slab, x) + 3, p.cross.y0 - H * 0.3) : Math.min(ly, ry) + 2, im = arrive(e, 0, 0.5), t = clamp(Math.min(W, base - y1) * 0.07, 4, 10), iron = mix(e.look.contour(tile, e.scene.night), e.role('metal'), 0.12), half = lerp((z - a) / 2, clamp((z - a) / 2, (base - y1) * 0.2, (base - y1) * 0.4), im), mid = lerp((a + z) / 2, x, 0.8 * im), bar = lerp(arm, clamp(arm, lerp(y1, base, 0.2), lerp(y1, base, 0.5)), im)
    const air = e.behind(clamp(y1, 0, e.ground.y))
    spar(e, x, base, x, y1, t, iron, air); spar(e, mid - half, bar, mid + half, bar, t * 0.92, iron, air)
    e.line({ pts: path([x + (r(310) - 0.5) * 2, base, x, y1]), width: t, color: iron, object: i })
    e.line({ pts: path([mid - half, bar + (r(311) - 0.5) * 2, mid + half, bar]), width: t * 0.92, color: iron, object: i })
    if (t > 5) e.line({ pts: path([x - L.side * -t * 0.12, base - 3, x - L.side * -t * 0.12, y1 + 3]), width: t * 0.3, color: tone(e, e.role('metal'), 0.6), alpha: 0.7, role: 'accent', object: i })
  }

  // edges, and what grows at the foot of a wall
  const press = (k: number) => Float32Array.from([k, 1, 0.8, k, 1])
  e.line({ pts: path(ruled([lx, yl, q[6], lf], r, 70, false)), width: line, color: ink, press: right ? undefined : press(0.9), object: i })
  e.line({ pts: path(ruled([rx, yr, q[4], rf], r, 72, false)), width: line * (right && deep > 1.5 ? 0.8 : 1), color: ink, object: i })
  if (side && deep > 5) e.line({ pts: path(right ? [side[2], side[3], side[4], side[5]] : [side[0], side[1], side[6], side[7]]), width: line, color: ink, alpha: ramp(5, 16, deep), object: i })
  footing(e, i, q, side, W, H, right, rooms.door?.q ?? null, r)
  const within_ = box(hull), seam = (s: CleanStroke) => s.box.x > within_.x - 9 && s.box.y > within_.y - 9 && s.box.x + s.box.w < within_.x + within_.w + 9 && s.box.y + s.box.h < within_.y + within_.h + 9
  // what else they drew on the house is a joint, a beam or a crack in it, not a wire over it
  for (const k of o.strokes) {
    const s = e.scene.strokes[k]!, on_ = s.box.y + s.box.h / 2 < Math.min(ly, ry) && slab ? tile : wall
    if (s.thin && !p.used.has(k) && seam(s)) e.line({ pts: s.pts, from: s.raw, press: s.press, width: clamp(W * 0.012, 3, 4.6), color: s.neutral ? tone(e, on_, -1.15) : shade(e.tinted(s.color), -0.12), closed: s.closed, role: 'detail', object: i })
  }
  rest(e, o, i, wall, (k, s) => p.used.has(k) || seam(s))
}

/** A lower building under a roof that leans on the house. */
function wing(e: Easel, i: number, v: Plan['wings'][number], q: Quad, wall: RGB, tile: RGB, line: number, right: boolean, r: (k: number) => number) {
  const a = v.side > 0 ? Math.max(q[2], q[4]) - 3 : Math.min(q[0], q[6]) + 3, foot = v.side > 0 ? q[5] : q[7], w = Math.abs(v.x - a), h = foot - v.y, im = arrive(e, 0.05, 0.5)
  if (w < 6 || h < 8) return
  const fall = Math.min(h * 0.3, w * 0.45) * im, ya = v.y - fall * 0.55, yz = v.y + fall * 0.45, x = v.x, dark = v.side > 0 === right, t = dark ? -0.4 : 0.12, ink = e.look.contour(wall, e.scene.night), over = w * 0.08 * im, slope = (yz - ya) / w, th = clamp(h * 0.13, 5, 18)
  const front: Quad = v.side > 0 ? [a, ya, x, yz, x, foot, a, foot] : [x, yz, a, ya, a, foot, x, foot]
  face(e, front, wall, t, w, r, 90)
  if (w > 34 && h > 44) { const s = Math.min(w * 0.36, h * 0.3), cx = (a + x) / 2, cy = lerp((ya + yz) / 2, foot, 0.48); pane(e, i, [cx - s * 0.42, cy - s / 2, cx + s * 0.42, cy - s / 2, cx + s * 0.42, cy + s / 2, cx - s * 0.42, cy + s / 2], { wall, t, grow: arrive(e, 0.25, 0.65), sill: true }) }
  const xo = x + v.side * over, yo = yz + slope * over
  if (h > 22) e.fill({ paths: [path([a, ya + th * 0.8, x, yz + th * 0.8, x, yz + th * 1.7, a, ya + th * 1.7])], color: tone(e, wall, t - 0.6), mat: Material.wall, detail: 0.8 })
  e.fill({ paths: [path([a - v.side * 2, ya - th * 0.35, xo, yo - th * 0.35, xo, yo + th * 0.75, a - v.side * 2, ya + th * 0.75])], color: tone(e, tile, dark ? -0.15 : 0.4), color2: tone(e, tile, dark ? -0.5 : 0), grad: [a, ya, xo, yo], mat: Material.wood, detail: 0.6, flow: { mode: 'angle', at: [Math.atan2(yo - ya, xo - a)], force: 0.9 } })
  const roofInk = e.look.contour(tile, e.scene.night)
  e.line({ pts: path([a, ya - th * 0.35, xo, yo - th * 0.35, xo, yo + th * 0.75, a, ya + th * 0.75]), width: line * 0.9, color: roofInk, object: i })
  e.line({ pts: path(ruled([x, yz + th * 0.7, x, foot], r, 92, false)), width: line, color: ink, object: i })
}

type Grown = Opening & { grow: number }

/** Doors and windows: theirs first, then ours where there is room for them. */
function furnish(e: Easel, p: Plan, q: Quad, W: number, H: number, road: number, r: (k: number) => number): { door: Grown | null; windows: Grown[] } {
  const foot = (x: number) => lerp(q[7], q[5], clamp((x - q[6]) / Math.max(1, q[4] - q[6]), 0, 1)), tidy = (w: Opening): Grown => { const t = upright(w.q, 0.7 * arrive(e, 0, 0.5)).slice() as Quad, a = t[2] - t[0], b = (t[5] + t[7] - t[1] - t[3]) / 2; return { ...w, q: b < a * 0.45 ? grown(t, 0, (a * 0.55 - b) / 2) : t, grow: 1 } }
  const windows = p.windows.map(tidy), taken: Box[] = windows.map((w) => box(w.q))
  let door: Grown | null = p.door ? tidy(p.door) : null
  // a door stands on the ground, and a window is either in the wall or in the roof
  if (door) for (const k of [4, 6]) { const y = foot(door.q[k]!), near = Math.abs(door.q[k + 1]! - y) < H * 0.22; door.q[k + 1] = near ? y : lerp(door.q[k + 1]!, y, arrive(e, 0, 0.4)) }
  if (p.roof.length) for (const w of windows) {
    const b = box(w.q), u = clamp((b.x + b.w / 2 - q[0]) / Math.max(1, q[2] - q[0]), 0, 1), at = Math.max(lerp(q[1], q[3], u), lerp(p.roof[1]!, p.roof[p.roof.length - 1]!, u)), top = at + H * 0.1, over = top - b.y, im = arrive(e, 0, 0.5)
    if (over <= 0 || b.y + b.h < at + H * 0.02) continue
    if (b.y + b.h / 2 < at) { const up = (b.y + b.h - at + H * 0.05) * im; for (let k = 1; k < 8; k += 2) w.q[k] -= up }
    else { const low = foot(b.x) - H * 0.1, down = Math.min(over, Math.max(0, low - b.y - b.h)) * im; for (let k = 1; k < 8; k += 2) w.q[k] += down; w.q[1] += (over - down) * im; w.q[3] += (over - down) * im }
  }
  if (door) taken.push(box(door.q))
  const free = (b: Box, m: number) => !taken.some((t) => b.x < t.x + t.w + m && b.x + b.w > t.x - m && b.y < t.y + t.h + m && b.y + b.h > t.y - m), late = arrive(e, 0.15, 0.6)
  if (late <= 0 || W < 22) return { door, windows }
  const place = (u: number, v: number, w: number, h: number): Quad => { const a = w / 2 / W, b = h / H; return [...on(q, u - a, v), ...on(q, u + a, v), ...on(q, u + a, v + b), ...on(q, u - a, v + b)] as Quad }
  const s = p.split, main = s === null ? [0, 1] : lamp(e).side < 0 ? [0, s] : [s, 1], U = (u: number) => lerp(main[0]!, main[1]!, u), span = W * (main[1]! - main[0]!)
  if (!door) {
    const h = Math.min(H * 0.6, span * 0.52, 190), w = h * (0.46 + 0.08 * r(30))
    for (const u of [s === null ? clamp((road - q[6]) / W, 0.3, 0.7) : 0.5, 0.5, 0.3, 0.7, 0.2, 0.8]) {
      const at = place(U(u), 1 - h / H, w, h), b = box(at)
      if (!free(b, W * 0.035) || b.x < q[6] + W * 0.05 || b.x + b.w > q[4] - W * 0.05) continue
      door = { q: at, round: false, arch: r(32) < 0.35, grow: late }; taken.push(b); break
    }
  }
  if (!p.windows.length && span > 46) {
    const tall = H / span, rows = tall > 2.4 ? [0.1, 0.36, 0.62] : tall > 1.15 ? [0.12, 0.52] : [0.24], h = Math.min(H * (rows.length > 1 ? 0.2 : 0.32), span * 0.3), w = h * (0.74 + 0.2 * r(33)), cols = span > 230 ? [0.14, 0.38, 0.62, 0.86] : span < 84 ? [0.5] : [0.22, 0.78]
    for (const v of rows) for (const u of cols) { const at = place(U(u), v, w, h), b = box(at); if (windows.length < 8 && free(b, W * 0.05)) windows.push({ q: at, round: false, arch: false, grow: arrive(e, 0.3, 0.7) }) }
  }
  return { door, windows }
}

/** A stretch of wall: plaster in the light or out of it, on a course of stone. */
function face(e: Easel, q: Quad, c: RGB, t: number, W: number, r: (k: number) => number, slot: number) {
  const low = tone(e, c, t - 0.22), foot = (q[5] + q[7]) / 2, H = Math.max(1, foot - (q[1] + q[3]) / 2), g = arrive(e, 0.3, 0.65) * ramp(46, 90, Math.min(W, H * 1.4))
  e.fill({ paths: [path(ruled(q, r, slot))], color: tone(e, c, t), color2: t < 0 ? mix(low, floor(e, foot), 0.22) : low, grad: [q[0], q[1], q[6], q[7]], mat: Material.wall, detail: 0.45 })
  if (g > 0.05) {
    const stone = tone(e, mix(c, e.role('stone'), 0.75), t - 0.25), v = 1 - 0.075 * g
    e.fill({ paths: [path([...on(q, -0.008, v), ...on(q, 0.5, v + 0.008), ...on(q, 1.008, v), q[4], q[5], q[6], q[7]])], color: come(low, stone, g), mat: Material.stone, detail: 0.8, flow: { mode: 'angle', at: [Math.atan2(q[5] - q[7], q[4] - q[6])], force: 0.7 } })
  }
}

/** Plaster that has come off, and the bricks under it. */
function weather(e: Easel, i: number, q: Quad, c: RGB, W: number, H: number, r: (k: number) => number, holes: Grown[]) {
  const g = arrive(e, 0.55, 0.95) * ramp(80, 130, Math.min(W, H * 1.3))
  if (g < 0.05) return
  const brick = tone(e, mix(c, e.role('brick'), 0.5), -0.05), taken = holes.map((h) => box(h.q))
  let left = 2
  for (let k = 0; k < 7 && left; k++) {
    const u = 0.07 + 0.86 * r(80 + k * 3), v = 0.12 + 0.68 * r(81 + k * 3), a = W * (0.05 + 0.05 * r(82 + k * 3)) * g, b = a * 0.62, [x, y] = on(q, u, v)
    if (taken.some((t) => x > t.x - a * 2 && x < t.x + t.w + a * 2 && y > t.y - b * 2 && y < t.y + t.h + b * 2)) continue
    left--
    const p: number[] = []
    for (let j = 0; j < 7; j++) { const t = (j / 7) * Math.PI * 2, m = 0.7 + 0.5 * r(110 + k * 7 + j); p.push(clamp(x + Math.cos(t) * a * m, Math.min(q[0], q[6]) + 2, Math.max(q[2], q[4]) - 2), y + Math.sin(t) * b * m) }
    e.fill({ paths: [path(p)], color: come(c, brick, g), mat: Material.stone, detail: 0.85, flow: { mode: 'angle', at: [0], force: 0.8 } })
    for (let j = 0; j < 3; j++) { const w = a * 0.5, bx = x + (j - 1) * w * 1.15 + (j % 2) * 3, by = y + ((j % 2) - 0.5) * b * 0.9; e.line({ pts: path([bx - w * 0.4, by, bx + w * 0.4, by]), width: clamp(b * 0.3, 2.6, 5), color: shade(brick, -0.09), alpha: 0.8 * g, role: 'detail', object: i }) }
  }
}

/* ---- roofs */

interface Slab {
  /** left eave, over the top, to right eave */
  edge: number[]
  /** the ridge: both ends, the same point when the roof comes to a peak */
  a: [number, number]
  b: [number, number]
  h: number
  soft: boolean
}

export function readRoof(roof: number[], W: number, r: (k: number) => number): Slab | null {
  if (roof.length < 6) return null
  const n = roof.length / 2, eave = (roof[1]! + roof[n * 2 - 1]!) / 2
  let top = 1e9, at = 0
  for (let k = 0; k < n; k++) if (roof[k * 2 + 1]! < top) { top = roof[k * 2 + 1]!; at = k }
  const h = Math.max(4, eave - top)
  let a = at, b = at
  while (a > 1 && roof[a * 2 - 1]! < top + h * 0.26) a--
  while (b < n - 2 && roof[b * 2 + 3]! < top + h * 0.26) b++
  const A: [number, number] = [roof[a * 2]!, roof[a * 2 + 1]!], B: [number, number] = [roof[b * 2]!, roof[b * 2 + 1]!], soft = n > 5
  if (B[0] - A[0] < W * 0.2) { const m: [number, number] = [(A[0] + B[0]) / 2, top]; const p = soft || a === b ? roof : [...roof.slice(0, a * 2), ...m, ...roof.slice(b * 2 + 2)]; return { edge: soft ? Array.from(curve(p, false, 4)) : ruled(p, r, 60, false, 0.016), a: a === b ? A : m, b: a === b ? A : m, h, soft } }
  return { edge: soft ? Array.from(curve(roof, false, 4)) : ruled(roof, r, 60, false, 0.016), a: A, b: B, h, soft }
}

/** How much longer the far side of a roof is than the wall below it. */
const HANG = 0.12
/** The side of the roof that belongs to the second wall. */
function farRoof(e: Easel, i: number, s: Slab, c: RGB, wall: RGB, deep: number, right: boolean, back: (x: number, y: number, d: number) => [number, number], r: (k: number) => number) {
  const n = s.edge.length / 2, peak = right ? s.b : s.a, one = Math.abs(s.a[0] - s.b[0]) < 2, near: number[] = [], far: number[] = []
  for (let k = 0; k < n; k++) {
    const j = right ? n - 1 - k : k, x = s.edge[j * 2]!, y = s.edge[j * 2 + 1]!, f = clamp((s.edge[right ? n * 2 - 1 : 1]! - y) / s.h, 0, 1), over = 1 + HANG * (1 - f)
    near.push(x, y); far.push(...back(x, y, deep * over * (one ? 1 - 0.62 * f : 1 - f)))
    if (right ? x <= peak[0] + 1 : x >= peak[0] - 1) break
  }
  const m = near.length - 2, dark = tone(e, c, -0.75), fall = Math.atan2(far[1]! - far[m + 1]!, far[0]! - far[m]!)
  // an upright or leaning end is a gable, not a slope
  const gable = !one && (right ? peak[0] > near[0]! - deep * 0.3 : peak[0] < near[0]! + deep * 0.3)
  e.fill({ paths: [path([...near, ...reversed(far)])], color: gable ? tone(e, wall, -0.75) : dark, color2: gable ? tone(e, wall, -0.85) : tone(e, c, -0.95), grad: [peak[0], peak[1], far[0]!, far[1]!], mat: gable ? Material.wall : Material.wood, detail: 0.5, flow: { mode: 'angle', at: [gable ? Math.PI / 2 : fall], force: 0.8 } })
  const ink = e.look.contour(c, e.scene.night), w = clamp(s.h * 0.05, 3.2, 6.5), g = ramp(4, 14, deep)
  e.line({ pts: path(reversed(far)), width: w, color: ink, alpha: g, object: i })
  e.line({ pts: path([near[0]!, near[1]! + 1, far[0]!, far[1]! + 1]), width: w * 1.25, color: shade(ink, -0.02), alpha: g, object: i })
  if (!gable && deep > 30 && s.h > 34) for (const f of [0.3, 0.58]) { const j = Math.round((m / 2) * f) * 2; e.line({ pts: path([lerp(near[j]!, far[j]!, 0.1), lerp(near[j + 1]!, far[j + 1]!, 0.1), lerp(near[j]!, far[j]!, 0.88), lerp(near[j + 1]!, far[j + 1]!, 0.88) + 1]), width: 3, color: shade(dark, -0.06), alpha: 0.6 * g * (0.6 + 0.4 * r(130 + j)), role: 'detail', object: i }) }
}

function nearRoof(e: Easel, i: number, s: Slab, c: RGB, wall: RGB, q: Quad, { split, gabled }: Plan, W: number, H: number, right: boolean, r: (k: number) => number) {
  const n = s.edge.length, x0 = s.edge[0]!, y0 = s.edge[1]!, x1 = s.edge[n - 2]!, y1 = s.edge[n - 1]!, w = clamp(s.h * 0.05, 3.4, 7), ink = e.look.contour(c, e.scene.night), im = arrive(e, 0.05, 0.4)
  // the eaves throw a band of shade on the wall: a darker piece of it, no wider than it is, for Material.shadow is what lies on the ground and may be spread or left out
  const hang = clamp(H * 0.09, 3, 15) * im
  if (hang > 2.5) { const a = on(q, 0, 0), b = on(q, 1, 0), base = Math.max(y0, a[1]), other = Math.max(y1, b[1]), at = (u: number, y: number): [number, number] => { const [t, l] = [on(q, u, 0), on(q, u, 1)], x = lerp(t[0], l[0], clamp((y - t[1]) / Math.max(1, l[1] - t[1]), 0, 1)); return [u ? Math.min(x, x1) : Math.max(x, x0), y] }; e.fill({ paths: [path([...at(0, base - 4), ...at(1, other - 4), ...at(1, other + hang * (right ? 1.25 : 0.8)), ...at(0, base + hang * (right ? 0.8 : 1.25))])], color: tone(e, wall, -0.7), mat: Material.wall, detail: 0.7, flow: { mode: 'angle', at: [Math.atan2(other - base, x1 - x0)], force: 0.8 } }) }
  const apex: [number, number] = [(s.a[0] + s.b[0]) / 2, Math.min(s.a[1], s.b[1])], flat = Math.abs(s.b[0] - s.a[0]), slabs: { p: number[]; t: number; c: RGB; m?: boolean }[] = []
  if (split === null) slabs.push({ p: [...s.edge, ...on([x0, y0, x1, y1, x1, y1, x0, y0], 0.5, 0)].map((v, k) => (k === n + 1 ? v + W * 0.012 : v)), t: 0.3, c })
  else {
    // two faces that meet at the corner they drew
    const mx = on(q, split, 0)[0], m: [number, number] = [mx, lerp(y0, y1, clamp((mx - x0) / Math.max(1, x1 - x0), 0, 1)) + W * 0.014 * im], half = (from: number, to: number) => { const out: number[] = []; for (let k = 0; k < n; k += 2) if (s.edge[k]! >= from && s.edge[k]! <= to) out.push(s.edge[k]!, s.edge[k + 1]!); return out }
    const near = right ? 0.3 : -0.75, far = right ? -0.75 : 0.3, dl = gabled || Math.abs(s.a[0] - (x0 + m[0]) / 2), dr = gabled ? 0 : Math.abs(s.b[0] - (x1 + m[0]) / 2)
    if (flat < W * 0.2) { slabs.push({ p: [...half(-1e9, apex[0]), ...apex, ...m], t: near, c }, { p: [...m, ...apex, ...half(apex[0], 1e9)], t: far, c }) }
    else if (dl < dr) slabs.push({ p: [...half(-1e9, s.a[0]), ...s.a, ...m], t: near, c: wall, m: true }, { p: [...m, ...s.a, ...half(s.a[0], 1e9)], t: far + (far < 0 ? 0.3 : 0), c })
    else slabs.push({ p: [...m, ...s.b, ...half(s.b[0], 1e9)], t: far, c: wall, m: true }, { p: [...half(-1e9, s.b[0]), ...s.b, ...m], t: near + (near < 0 ? 0.3 : 0), c })
    const e0 = flat < W * 0.2 ? apex : dl < dr ? s.a : s.b
    e.line({ pts: path([...e0, ...m]), width: w, color: ink, object: i })
  }
  for (const f of slabs) {
    const b = box(f.p), fan = f.m || flat > b.w * 0.75
    e.fill({ paths: [path(f.p)], color: tone(e, f.c, f.t), color2: tone(e, f.c, f.t - 0.45), grad: [b.x + b.w * (right ? 0.3 : 0.7), b.y, b.x + b.w * (right ? 0.7 : 0.3), b.y + b.h], mat: f.m ? Material.wall : Material.wood, bulge: s.soft ? 0.25 : 0.08, detail: 0.45, flow: fan ? { mode: 'angle', at: [f.m ? 0.02 : Math.PI / 2 + 0.06], force: 0.8 } : { mode: 'rays', at: [apex[0], apex[1] - flat * 0.9 - 4], force: 0.85 } })
    // courses of tile or thatch, never ruled all the way across
    const rows = f.m || s.h < 30 ? 0 : clamp(Math.round(s.h / 24), 1, 4)
    for (let k = 1; k <= rows; k++) {
      const y = b.y + b.h * (k / (rows + 1) + 0.03 * (r(140 + k) - 0.5)), at = span(f.p, y)
      if (!at || at[1] - at[0] < 16) continue
      const u = 0.06 + 0.12 * r(150 + k), v = 0.94 - 0.14 * r(160 + k), sag = 2 + b.h * 0.012, X = (t: number) => lerp(at[0], at[1], t)
      e.line({ pts: path([X(u), y, X(lerp(u, v, 0.33)), y + sag, X(lerp(u, v, 0.66)), y + sag, X(v), y]), press: Float32Array.from([0.5, 1, 0.7, 0.4]), width: clamp(s.h * 0.035, 2.8, 4.5), color: tone(e, f.c, f.t - 0.95), alpha: 0.75 * im, role: 'detail', object: i })
    }
  }
  // the eave has thickness; the slope that meets the light catches it
  const bend = split === null ? 0.5 : clamp((on(q, split, 0)[0] - x0) / Math.max(1, x1 - x0), 0, 1)
  e.line({ pts: path(ruled([x0, y0, lerp(x0, x1, bend), lerp(y0, y1, bend) + W * 0.013, x1, y1], r, 64, false, 0.01)), width: w * 1.35, color: ink, object: i })
  e.line({ pts: path(s.edge), width: w, color: ink, press: Float32Array.from({ length: n / 2 }, (_, k) => (s.edge[k * 2]! < apex[0] === right ? 0.72 : 1)), object: i })
  if (s.h > 24 && im > 0.1) {
    const lit: number[] = []
    for (let k = 0; k < n; k += 2) if (s.edge[k]! < apex[0] - 2 === right && Math.abs(s.edge[k]! - apex[0]) > 2) lit.push(s.edge[k]! + (right ? 1 : -1) * w * 0.9, s.edge[k + 1]! + w * 0.9)
    if (lit.length > 4) e.line({ pts: path(lit), width: w * 0.8, color: tone(e, c, 0.95), alpha: 0.75 * im, role: 'accent', object: i })
  }
}

/** A flat roof: a coping that casts its own shade, and the top itself when we look down on it. */
function parapet(e: Easel, i: number, q: Quad, side: Quad | null, c: RGB, W: number, H: number, eye: number, right: boolean, back: (x: number, y: number, d: number) => [number, number], deep: number) {
  const im = arrive(e, 0.1, 0.5), h = clamp(H * 0.05, 4, 13) * im, w = clamp(W * 0.03, 3.4, 6.5), ink = e.look.contour(c, e.scene.night), [x0, y0, x1, y1] = q
  if (deep > 2 && eye < Math.min(y0, y1) - 6) e.fill({ paths: [path([x0, y0, ...back(x0, y0, deep), ...back(x1, y1, deep), x1, y1])], color: tone(e, c, 0.7), mat: Material.stone, detail: 0.6, flow: { mode: 'angle', at: [0.1] } })
  if (h > 2.5) {
    e.fill({ paths: [path([...on(q, 0, 0), ...on(q, 1, 0), ...on(q, 1, (h * 2.2) / H), ...on(q, 0, (h * 1.7) / H)])], color: tone(e, c, -0.6), mat: Material.wall, detail: 0.75, flow: { mode: 'angle', at: [0], force: 0.8 } })
    const o = W * 0.025, cap: Quad = [x0 - o, y0 - h * 0.6, x1 + o, y1 - h * 0.6, x1 + o, y1 + h * 0.6, x0 - o, y0 + h * 0.6]
    if (side && deep > 5) { const a: Quad = right ? [cap[2], cap[3], ...back(cap[2], cap[3], deep * 1.05), ...back(cap[4], cap[5], deep * 1.05), cap[4], cap[5]] : [...back(cap[0], cap[1], deep * 1.05), cap[0], cap[1], cap[6], cap[7], ...back(cap[6], cap[7], deep * 1.05)]; e.fill({ paths: [path(a)], color: tone(e, mix(c, e.role('stone'), 0.6), -0.7), mat: Material.stone, detail: 0.8 }); e.line({ pts: path([a[0], a[1], a[2], a[3]]), width: w, color: ink, object: i }) }
    e.fill({ paths: [path(cap)], color: tone(e, mix(c, e.role('stone'), 0.6), 0.45), mat: Material.stone, detail: 0.8, flow: { mode: 'angle', at: [0], force: 0.8 } })
    e.line({ pts: path([cap[6], cap[7], cap[4], cap[5]]), width: w * 0.8, color: ink, object: i })
    e.line({ pts: path([cap[6], cap[7], cap[0], cap[1], cap[2], cap[3], cap[4], cap[5]]), width: w, color: ink, object: i })
  } else e.line({ pts: path([x0, y0, x1, y1]), width: w, color: ink, object: i })
}

/* ---- chimneys */

/** Drawn with its foot well inside the roof: it stands on the near slope. */
function inFront(c: Quad, roof: number[]): boolean {
  if (roof.length < 6) return false
  const x = (c[4] + c[6]) / 2, y = (c[5] + c[7]) / 2, s = Math.min(...roof.filter((_, k) => k % 2)), h = Math.max(1, (roof[1]! + roof[roof.length - 1]!) / 2 - s)
  return within([...roof], x, y) && within([...roof], x, y - h * 0.16)
}

function inventedStack(s: Slab, W: number, H: number, side: number, r: (k: number) => number): Quad {
  const w = clamp(W * 0.105, 9, 26), h = clamp(H * 0.26, 14, 52), long = Math.abs(s.a[0] - s.b[0]) > w * 3, end = s.edge[side < 0 ? s.edge.length - 2 : 0]!
  const x = long ? lerp(s.a[0], s.b[0], side < 0 ? 0.8 : 0.2) : lerp(s.a[0], end, 0.24 + 0.2 * r(170)), y0 = slopeAt(s, x - w / 2), y1 = slopeAt(s, x + w / 2), y = Math.max(y0, y1), top = Math.min(y0, y1) - h
  return [x - w / 2, top, x + w / 2, top, x + w / 2, y, x - w / 2, y]
}

/** Height of the roof's upper edge above x. */
function slopeAt(s: Slab, x: number): number {
  let y = 1e9
  for (let k = 0; k + 3 < s.edge.length; k += 2) { const a = s.edge[k]!, b = s.edge[k + 2]!; if (a > x !== b > x) y = Math.min(y, lerp(s.edge[k + 1]!, s.edge[k + 3]!, (x - a) / (b - a))) }
  return y < 1e9 ? y : s.edge[1]!
}

/** Bricks in two tones, a cap, and smoke that leaves with the wind. */
function stack(e: Easel, i: number, p: Plan, q0: Quad, away: number, roof: number[] | null, r: (k: number) => number, g: number) {
  if (g < 0.03) return
  const q = upright(q0, 0.5 * arrive(e, 0, 0.5), 0.75), w = Math.max(5, (q[2] - q[0] + q[4] - q[6]) / 2), c = p.dye.chimney ?? e.role('brick'), top = (q[1] + q[3]) / 2, low = (q[5] + q[7]) / 2, h = Math.max(6, low - top)
  // it grows out of the roof while it is being invented, and its foot goes down behind the slope
  if (roof) { const sink = Math.max(8, h * 0.5); q[5] += sink; q[7] += sink }
  const drop = (1 - g) * h; q[1] += drop; q[3] += drop
  const d = w * 0.45 * away * arrive(e, 0.15, 0.55), right = away > 0, cap = clamp(h * 0.13, 3, 8), over = w * 0.13
  if (Math.abs(d) > 2) e.fill({ paths: [path(right ? [q[2] - 1, q[3], q[2] + d, q[3] - w * 0.06, q[4] + d, q[5], q[4] - 1, q[5]] : [q[0] + 1, q[1], q[0] + d, q[1] - w * 0.06, q[6] + d, q[7], q[6] + 1, q[7]])], color: tone(e, c, -0.8), mat: Material.stone, detail: 0.8 })
  e.fill({ paths: [path(q)], color: tone(e, c, 0.25), color2: tone(e, c, -0.2), grad: [q[0], q[1], q[6], q[7]], mat: Material.stone, detail: 0.8, flow: { mode: 'angle', at: [0.04], force: 0.6 } })
  const ink = e.look.contour(c, e.scene.night), l = clamp(w * 0.16, 2.8, 5)
  e.line({ pts: path([q[6], Math.min(q[7], low), q[0], q[1], q[2], q[3], q[4], Math.min(q[5], low)]), width: l, color: ink, alpha: g, object: i })
  e.line({ pts: path([q[0] - over + Math.min(0, d), q[1] + cap * 0.3, q[2] + over + Math.max(0, d), q[3] + cap * 0.3]), width: cap * 1.5, color: ink, alpha: g, object: i })
  e.line({ pts: path([q[0] - over * 0.7, q[1] - cap * 0.05, q[2] + over * 0.7, q[3] - cap * 0.05]), width: cap * 0.8, color: tone(e, c, 0.6), alpha: g, role: 'accent', object: i })
  if (w > 15) for (let k = 0; k < 3; k++) { const v = 0.28 + k * 0.2; e.line({ pts: path([...on(q, k % 2 ? 0.45 : 0.12, v), ...on(q, k % 2 ? 0.9 : 0.55, v)]), width: 2.8, color: tone(e, c, -0.6), alpha: 0.7 * g, role: 'detail', object: i }) }
  // smoke
  const x = (q[0] + q[2]) / 2, y = (q[1] + q[3]) / 2 - cap, wind = r(180) < 0.5 ? -1 : 1, air = (y1: number) => e.behind(y1)
  const puff = (pts: ArrayLike<number>, w0: number, w1: number, a: number) => {
    const n = pts.length, haze = mix(e.role('cloud'), air(pts[n - 1]!), 0.25)
    e.fill({ paths: [path(band(pts, (t) => lerp(w0, w1, t) * (0.6 + 0.4 * Math.sin(Math.min(1, t * 1.15) * Math.PI)) * (1 + 0.16 * Math.sin(t * 17 + r(181) * 6))))], color: mix(air(pts[1]!), haze, 0.9 * a), color2: mix(air(pts[n - 1]!), haze, 0.3 * a), grad: [pts[0]!, pts[1]!, pts[n - 2]!, pts[n - 1]!], mat: Material.cloud, bulge: 0.4, detail: 0.6, flow: { mode: 'contour', force: 0.8 } })
  }
  if (p.smoke.length) for (const s of p.smoke) { const n = s.length, first = Math.hypot(s[0]! - x, s[1]! - y) <= Math.hypot(s[n - 2]! - x, s[n - 1]! - y) ? Array.from(s) : reversed(s), step = Math.max(1, Math.round(first.length / 2 / 22)), thin: number[] = []; for (let k = 0; k < first.length / 2; k += step) thin.push(first[k * 2]!, first[k * 2 + 1]!); puff(thin, w * 0.4, clamp(w * 1.1, 8, 30), 1) }
  else {
    const a = arrive(e, 0.55, 0.9) * g, len = clamp(h * 2.4, 34, 150) * (0.7 + 0.3 * a)
    if (a > 0.02 && w > 8) puff(curve([x, y, x + wind * len * 0.1, y - len * 0.28, x - wind * len * 0.02, y - len * 0.52, x + wind * len * 0.26, y - len * 0.78, x + wind * len * 0.62, y - len], false, 4), w * 0.45, w * 1.5, a)
  }
}

/* ---- doors, and the ground before them */

function entrance(e: Easel, i: number, d: Grown, wall: RGB, c: RGB, H: number, lit: number, r: (k: number) => number) {
  const g = d.grow, q = d.q.slice() as Quad, h0 = q[7] - q[1]
  if (g < 0.02) return
  q[1] = q[7] - h0 * (0.5 + 0.5 * g); q[3] = q[5] - (d.q[5] - d.q[3]) * (0.5 + 0.5 * g)
  const w = Math.max(4, Math.hypot(q[2] - q[0], q[3] - q[1])), h = Math.max(6, (q[7] - q[1] + q[5] - q[3]) / 2), cut: Cut = d.arch || d.round ? 'arch' : 'square', b = clamp(w * 0.11, 2, 7), ink = e.look.contour(c, e.scene.night), im = arrive(e, 0.1, 0.5), col = come(wall, c, g)
  if (w < 10) return e.line({ pts: path([...on(q, 0.5, 0.1), ...on(q, 0.5, 0.96)]), width: w, color: col, alpha: g, role: 'detail', object: i })
  if (b > 2.4) e.fill({ paths: [path(cutOf(grown(q, b, b, 0), cut))], color: come(wall, tone(e, mix(wall, e.role('stone'), 0.6), 0.4), g), mat: Material.stone, detail: 0.9 })
  e.fill({ paths: [path(cutOf(q, cut))], color: shade(col, 0.03), color2: shade(col, -0.05), grad: [q[0], q[1], q[6], q[7]], mat: Material.wood, detail: 0.85, flow: { mode: 'angle', at: [Math.PI / 2], force: 0.9 } })
  // it lies deep in the wall
  if (im > 0.1 && w > 16) {
    const u = (0.13 * im), a = lit < 0 ? [0, u] : [1 - u, 1]
    e.fill({ paths: [path([...on(q, a[0]!, cut === 'arch' ? 0.3 : 0), ...on(q, a[1]!, cut === 'arch' ? 0.24 : 0), ...on(q, a[1]!, 1), ...on(q, a[0]!, 1)])], color: tone(e, c, -0.8), mat: Material.shadow, detail: 0.9, flow: { mode: 'angle', at: [Math.PI / 2] } })
  }
  if (w > 20) for (const u of w > 44 ? [0.28, 0.52, 0.76] : [0.38, 0.68]) e.line({ pts: path([...on(q, u, cut === 'arch' ? 0.18 : 0.05), ...on(q, u + 0.01, 0.97)]), width: 2.8, color: shade(col, -0.08), alpha: 0.75 * g * im, role: 'detail', object: i })
  if (w > 14) { const [x, y] = on(q, lit < 0 ? 0.82 : 0.18, 0.54); e.line({ pts: path([x, y - 1.5, x, y + 1.5]), width: clamp(w * 0.1, 3.5, 7), color: e.role('pollen'), alpha: g, role: 'accent', object: i }) }
  const night = lamplight(e)
  if (night > 0.1 && w > 18 && cut === 'square') { const p: Quad = [...on(q, 0.3, 0.12), ...on(q, 0.74, 0.12), ...on(q, 0.74, 0.32), ...on(q, 0.3, 0.32)] as Quad; e.fill({ paths: [path(p)], color: mix(col, e.role('windowLit'), night * g), mat: Material.object, glow: 0.6 * night * g, detail: 0.95 }) }
  const rim = cutOf(grown(q, b * 0.8, b * 0.8, 0), cut)
  e.line({ pts: path(cut === 'square' ? [rim[6]!, rim[7]!, rim[0]!, rim[1]!, rim[2]!, rim[3]!, rim[4]!, rim[5]!] : rim.slice(2)), width: clamp(w * 0.085, 2.8, 5), color: ink, alpha: g, object: i })
  if (H > 50 && w > 14) {
    const s = h * 0.055 * im, x0 = q[6] - w * 0.2, x1 = q[4] + w * 0.2
    if (s > 1.5) { e.fill({ paths: [path([x0, q[7] - s * 0.4, x1, q[5] - s * 0.4, x1 + w * 0.06, q[5] + s, x0 - w * 0.06, q[7] + s])], color: come(wall, tone(e, e.role('stone'), 0.5), g), mat: Material.stone, detail: 0.9 }); e.line({ pts: path([x0 - w * 0.06, q[7] + s, x1 + w * 0.06, q[5] + s]), width: clamp(s, 3, 6), color: tone(e, e.role('stone'), -0.8), alpha: g, object: i }) }
  }
}

/** At night the light falls out of the door onto the ground before it. */
function doorstep(e: Easel, q: Quad, foot: number, grow: number) {
  const w = Math.max(8, q[4] - q[6]), glow = lamplight(e) * grow, near = floor(e, foot), long = w * 2.1
  if (glow > 0.05 && w > 9) e.shade({ paths: [path([q[6], q[7], q[4], q[5], q[4] + w * 1.3, foot + long, q[6] - w * 1.3, foot + long])], color: mix(near, e.role('windowLit'), 0.55 * glow), color2: near, grad: [(q[4] + q[6]) / 2, foot, (q[4] + q[6]) / 2, foot + long], mat: Material.ground, detail: 0.5, flow: { mode: 'angle', at: [Math.PI / 2], force: 0.6 } })
}

/** Where a wall meets the earth things grow: it belongs there and was not put down yesterday. */
function footing(e: Easel, i: number, q: Quad, side: Quad | null, W: number, H: number, right: boolean, door: Quad | null, r: (k: number) => number) {
  if (e.scene.mood !== 'landscape' || q[7] < e.ground.at((q[4] + q[6]) / 2) - 4) return
  const g = arrive(e, 0.35, 0.8), leaf = e.role('foliage')
  if (g < 0.03) return
  const bush = (x: number, y: number, w: number, h: number, slot: number) => {
    if (w < 9) return
    const p: number[] = [x + w / 2, y + 2, x - w / 2, y + 2]
    for (let k = 0; k <= 5; k++) { const a = Math.PI * (1 - k / 5), m = 0.82 + 0.36 * r(slot + k); p.push(x + Math.cos(a) * w * 0.5 * m, y - Math.sin(a) * h * m * g) }
    e.fill({ paths: [curve(p, true, 3)], color: tone(e, leaf, 0.35), color2: tone(e, leaf, -0.8), grad: [x - w * 0.2 * (right ? 1 : -1), y - h, x + w * 0.2 * (right ? 1 : -1), y], mat: Material.foliage, bulge: 0.8, detail: 0.7 })
  }
  const lx = q[6], rx = q[4], end = side && right ? side[4] : side ? side[6] : right ? rx : lx, endY = side ? (right ? side[5] : side[7]) : right ? q[5] : q[7]
  bush(right ? lx + W * 0.02 : rx - W * 0.02, (right ? q[7] : q[5]) + 3, W * (0.2 + 0.08 * r(200)), H * (0.17 + 0.1 * r(201)), 202)
  if (side) bush(end, endY + 3, W * 0.2, H * (0.2 + 0.12 * r(210)), 211)
  const clear = (x: number) => !door || x < door[6] - 6 || x > door[4] + 6, blades = Math.round(clamp(W / 13, 3, 14)), c = e.role('grass')
  for (let k = 0; k < blades; k++) {
    const x = lerp(lx, rx, (k + 0.2 + 0.6 * r(220 + k)) / blades), y = lerp(q[7], q[5], (x - lx) / Math.max(1, rx - lx)) + 4, h = clamp(H * 0.07, 4, 13) * (0.6 + 0.8 * r(240 + k)) * g
    if (clear(x)) e.line({ pts: path([x, y, x + (r(260 + k) - 0.5) * h, y - h]), width: 3.4, color: shade(c, (r(280 + k) - 0.6) * 0.1), alpha: g, press: Float32Array.from([1, 0.45]), role: 'detail', object: i })
  }
}

/* ------------------------------------------------------------------ castle */

interface Stone {
  x0: number
  x1: number
  /** height of its top, teeth not counted, at either end */
  y0: number
  y1: number
  tower: boolean
  /** tip of a pointed roof */
  tip: [number, number] | null
  teeth: number
  grow: number
}

interface Flag { x: number; y: number; base: number | null; cloth: RGB | null; way: number }

/**
 * A castle is its skyline: read it from left to right and cut it where it steps up or down. Towers and walls the finder
 * names count for more, unless they explain less of the drawing than the skyline does.
 */
function readCastle(e: Easel, o: SceneObject) {
  const P = o.parts, b = o.box, foot = b.y + b.h, strokes = o.strokes.map((k) => e.scene.strokes[k]!), n = 60, used = new Set<number>(), idOf = (s: CleanStroke) => o.strokes[strokes.indexOf(s)]!
  /* flags fly above everything and are no part of the walls */
  const upright1 = (s: CleanStroke) => s.thin && !s.closed && s.box.h < b.h * 0.42 && s.box.w < Math.max(b.w * 0.03, s.box.h * 0.34) && straight(s) > 0.93
  const poles = biggest(strokes.filter((s) => upright1(s) && (s.role === 'flag' || s.box.y + s.box.h < b.y + b.h * 0.42)), MOST.towers, (s) => s.box.h)
  const cloths = strokes.filter((s) => !poles.includes(s) && (s.role === 'flag' || (s.box.w < b.w * 0.2 && s.box.h < b.h * 0.2 && poles.some((q) => { const x = q.box.x + q.box.w / 2; return Math.min(Math.abs(s.box.x - x), Math.abs(s.box.x + s.box.w - x)) < b.w * 0.03 && s.box.y > q.box.y - q.box.h * 0.4 && s.box.y + s.box.h / 2 < q.box.y + q.box.h * 0.75 }))))
  const flags: Flag[] = poles.map((s) => {
    const m = s.pts.length, top = s.pts[1]! < s.pts[m - 1]! ? 0 : m - 2, x = s.pts[top]!, mine = cloths.filter((q) => Math.abs(q.box.x + q.box.w / 2 - x) < b.w * 0.2), dyed = mine.find((q) => !q.neutral) ?? (s.neutral ? undefined : s), c = mine[0]
    return { x, y: Math.min(s.pts[top + 1]!, ...mine.map((q) => q.box.y)), base: s.box.y + s.box.h, cloth: dyed ? e.tinted(dyed.color) : null, way: c ? Math.sign(c.box.x + c.box.w / 2 - x) : 0 }
  })
  if (!flags.length) for (const c of cloths) flags.push({ x: c.box.x, y: c.box.y, base: c.box.y + c.box.h, cloth: c.neutral ? null : e.tinted(c.color), way: 1 })
  const given = P.flags ?? (P.flag ? [P.flag[0]! + (P.flag[2]! < P.flag[3]! * 0.3 ? P.flag[2]! / 2 : 0), P.flag[1]!] : [])
  for (let k = 0; k + 1 < given.length; k += 2) if (!flags.some((f) => Math.abs(f.x - given[k]!) < b.w * 0.12)) flags.push({ x: given[k]!, y: given[k + 1]!, base: null, cloth: null, way: 0 })
  for (const s of [...poles, ...cloths]) used.add(idOf(s))

  /* the skyline, column by column */
  const sky = new Float32Array(n).fill(1e9), col = (x: number) => clamp(Math.floor(((x - b.x) / Math.max(1, b.w)) * n), 0, n - 1), tops: (CleanStroke | null)[] = Array.from({ length: n }, () => null)
  for (const s of strokes) {
    if (!s.thin || poles.includes(s) || cloths.includes(s)) continue
    for (let k = 0; k + 3 < s.pts.length; k += 2) {
      const x0 = s.pts[k]!, y0 = s.pts[k + 1]!, x1 = s.pts[k + 2]!, y1 = s.pts[k + 3]!, m = Math.abs(col(x1) - col(x0)) + 1
      for (let j = 0; j <= m; j++) { const c = col(lerp(x0, x1, j / m)), y = lerp(y0, y1, j / m); if (y < sky[c]!) { sky[c] = y; tops[c] = s } }
    }
  }
  // the line they stand on is no wall
  for (let c = 0; c < n; c++) if (sky[c]! > foot - b.h * 0.1) { sky[c] = 1e9; tops[c] = null }
  const bare = Array.from(sky, (v) => v > 1e8)
  if (bare.every(Boolean)) sky.fill(b.y)
  // where nothing is drawn a lower wall joins what stands on either side
  for (let c = 0; c < n; c++) {
    if (sky[c]! < 1e8) continue
    let z = c
    while (z < n && sky[z]! > 1e8) z++
    const l = c ? sky[c - 1]! : sky[Math.min(n - 1, z)]!, r = z < n ? sky[z]! : l, low = Math.max(Math.max(l, r) + b.h * 0.18, b.y + b.h * 0.5)
    for (let k = c; k < z; k++) sky[k] = z - c > 3 && c && z < n ? Math.min(low, foot - b.h * 0.25) : lerp(l, r, (k - c + 1) / (z - c + 1))
    c = z
  }
  // teeth and tips are too thin to count as towers
  const pass = (v: Float32Array, w: number, up: boolean) => v.map((_, k) => { let m = v[k]!; for (let j = Math.max(0, k - w); j <= Math.min(n - 1, k + w); j++) m = up ? Math.min(m, v[j]!) : Math.max(m, v[j]!); return m })
  const calm = pass(pass(sky, 2, false), 2, true), at = (c: number) => b.x + (c / n) * b.w
  /** how many merlons stand on this stretch */
  const teethOf = (a: number, z: number) => {
    let teeth = 0, dir = 0, ext = sky[a]!
    for (let k = a; k <= z; k++) { const v = sky[k]!; if (dir <= 0 && v > ext + b.h * 0.035) { if (dir < 0) teeth++; dir = 1; ext = v } else if (dir >= 0 && v < ext - b.h * 0.035) { dir = -1; ext = v } else ext = dir > 0 ? Math.max(ext, v) : dir < 0 ? Math.min(ext, v) : ext }
    return dir < 0 ? teeth + 1 : teeth
  }
  const bySky = () => {
    const out: Stone[] = [], cut: [number, number][] = [], level = ([a, z]: [number, number]) => { const v = Array.from(calm.slice(a, z + 1)).sort((p, q) => p - q); return v[Math.floor(v.length * 0.6)]! }
    let from = 0, sum = calm[0]!
    for (let c = 1; c < n; c++) { const mid = sum / (c - from), far = (k: number) => Math.abs(calm[Math.min(n - 1, k)]! - mid) > b.h * 0.13; if (far(c) && far(c + 1)) { cut.push([from, c - 1]); from = c; sum = 0 } sum += calm[c]! }
    cut.push([from, n - 1])
    for (let guard = 0; guard < 40 && cut.length > 1; guard++) {
      let thin = -1
      for (let k = 0; k < cut.length; k++) if (cut[k]![1] - cut[k]![0] + 1 < n * 0.1 && (thin < 0 || cut[k]![1] - cut[k]![0] < cut[thin]![1] - cut[thin]![0])) thin = k
      if (thin < 0) break
      const y = level(cut[thin]!), l = thin ? Math.abs(level(cut[thin - 1]!) - y) : 1e9, r = thin < cut.length - 1 ? Math.abs(level(cut[thin + 1]!) - y) : 1e9, to = l <= r ? thin - 1 : thin
      cut.splice(to, 2, [cut[to]![0], cut[to + 1]![1]])
    }
    // three broad merlons of one height are still one wall
    if (cut.length >= 5 && cut.length % 2) {
      const v = cut.map(level), hi = v.filter((_, k) => k % 2 === 0), lo = v.filter((_, k) => k % 2), spread = (q: number[]) => Math.max(...q) - Math.min(...q), high = Math.min(...hi), low = Math.max(...lo)
      if (spread(hi) < b.h * 0.12 && spread(lo) < b.h * 0.12 && high < Math.min(...lo) && low - high < (foot - high) * 0.4) return [{ x0: b.x, x1: b.x + b.w, y0: low, y1: low, tower: false, tip: null, teeth: hi.length, grow: 1 }]
    }
    cut.forEach((c, k) => {
      const y = level(c), l = k ? level(cut[k - 1]!) : y, r = k < cut.length - 1 ? level(cut[k + 1]!) : y, seg = Array.from(sky.slice(c[0], c[1] + 1)), m = seg.length, wide = (m / n) * b.w, teeth = teethOf(c[0], c[1])
      // one tall peak is a pointed roof, several small ones are battlements
      const top = Math.min(...seg), tip = seg.indexOf(top), edge = Math.min(seg.slice().sort((p, q) => p - q)[Math.floor(m * 0.8)]!, top + (foot - top) * 0.55), tower = cut.length > 1 && wide < b.w * 0.62 && Math.max(l, r) > y + b.h * 0.08
      const peak = teeth === 1 && tower && edge - top > b.h * 0.1 && tip > m * 0.12 && tip < m * 0.88
      out.push({ x0: at(c[0]), x1: at(c[1] + 1), y0: peak ? edge : y, y1: peak ? edge : y, tower, tip: peak ? [at(c[0] + tip + 0.5), top] : null, teeth: peak ? 0 : teeth, grow: 1 })
    })
    return out
  }
  const byName = () => {
    const out: Stone[] = [], named = biggest(four(P.towers).filter((t) => t.w > 3 && t.h > b.h * 0.15), MOST.towers, (t) => t.w * t.h), walls = four(P.wall)
    for (const t of named) {
      const a = col(t.x - t.w * 0.06), z = col(t.x + t.w * 1.06)
      let up = a
      for (let k = a; k <= z; k++) if (sky[k]! < sky[up]!) up = k
      const high = sky[up]!, tip = t.y - high > b.h * 0.08 && t.y - high > t.w * 0.25 && up > a && up < z
      out.push({ x0: t.x, x1: t.x + t.w, y0: t.y, y1: t.y, tower: true, tip: tip ? [at(up + 0.5), high] : null, teeth: tip ? 0 : teethOf(a, z), grow: 1 })
    }
    for (const w of walls) out.push({ x0: w.x, x1: w.x + w.w, y0: w.y, y1: w.y, tower: false, tip: null, teeth: 0, grow: 1 })
    if (!walls.length) for (let k = 1; k < named.length; k++) {
      const x0 = named[k - 1]!.x + named[k - 1]!.w, x1 = named[k]!.x, v = Array.from(calm.slice(col(x0) + 1, Math.max(col(x0) + 2, col(x1)))).sort((p, q) => p - q), y = Math.min(v[v.length >> 1]!, foot - b.h * 0.22)
      if (x1 - x0 > b.w * 0.05) out.push({ x0: x0 - 3, x1: x1 + 3, y0: y, y1: y, tower: false, tip: null, teeth: 0, grow: 1 })
    }
    return out
  }
  /** how far a set of stones is from what they drew, 0 for the same skyline */
  const off = (S: Stone[]) => {
    let sum = 0, m = 0
    for (let c = 0; c < n; c++) {
      if (bare[c]) continue
      const x = at(c + 0.5)
      let y = foot
      for (const s of S) if (x >= s.x0 - 2 && x <= s.x1 + 2) y = Math.min(y, !s.tip ? lerp(s.y0, s.y1, (x - s.x0) / Math.max(1, s.x1 - s.x0)) : x < s.tip[0] ? lerp(s.y0, s.tip[1], clamp((x - s.x0) / Math.max(1, s.tip[0] - s.x0), 0, 1)) : lerp(s.tip[1], s.y1, clamp((x - s.tip[0]) / Math.max(1, s.x1 - s.tip[0]), 0, 1)))
      sum += Math.min(0.5, Math.abs(y - calm[c]!) / b.h, Math.abs(y - sky[c]!) / b.h); m++
    }
    return m ? sum / m : 0
  }
  const A = byName(), B = bySky(), stones = A.length && off(A) <= off(B) + 0.035 ? A : B
  // a tower all by itself
  if (stones.length === 1 && foot - stones[0]!.y0 > (stones[0]!.x1 - stones[0]!.x0) * 1.15) stones[0]!.tower = true
  const wall = stones.filter((s) => !s.tower).sort((p, q) => q.x1 - q.x0 - p.x1 + p.x0)[0] ?? stones.slice().sort((p, q) => q.x1 - q.x0 - p.x1 + p.x0)[0]!

  /* gate and windows: what is small and lies inside */
  const openings: Opening[] = four(P.windows).map((w) => opening(w, strokes)), like = (p: Box, q: Box) => { const w = Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x), h = Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y); return w > 0 && h > 0 ? (w * h) / Math.max(p.w * p.h, q.w * q.h) : 0 }
  let gate = P.gate ? opening(four(P.gate)[0]!, strokes) : null
  const bulk = (s: CleanStroke) => s.box.w > b.w * 0.46 || s.box.h > b.h * 0.66 || (stones === A && (s.role === 'tower' || s.role === 'wall')) || s.role === 'roof' || stones.some((t) => like(s.box, { x: t.x0, y: Math.min(t.y0, t.y1), w: t.x1 - t.x0, h: foot - Math.min(t.y0, t.y1) }) > 0.55)
  for (const { b: q, ids } of heapsOf(e, o, (s) => !poles.includes(s) && !cloths.includes(s) && !bulk(s), b.w * 0.03)) {
    const cx = q.x + q.w / 2, cy = q.y + q.h / 2, st = stones.find((t) => cx > t.x0 && cx < t.x1), role = ids.map((k) => e.scene.strokes[k]!.role), low = q.y + q.h > foot - b.h * 0.17
    if (P.gate && gate && like(q, four(P.gate)[0]!) > 0.3) { ids.forEach((k) => used.add(k)); continue }
    if (!st || cy < Math.min(st.y0, st.y1) || (q.w > Math.max((st.x1 - st.x0) * 0.72, low ? b.w * 0.42 : 0) && !role.includes('gate')) || q.w < b.w * 0.02) continue
    const it = opening(q, strokes)
    if (!gate && (role.includes('gate') || role.includes('door') || (low && q.h > b.h * 0.16 && q.w > q.h * 0.32))) gate = it; else if (!P.windows && q.h > b.h * 0.05 && !low) openings.push(it); else continue
    ids.forEach((k) => used.add(k))
  }
  // whatever made the skyline has become stone
  strokes.forEach((s) => { if (tops.reduce((m, t) => m + (t === s ? 1 : 0), 0) >= 4 && (s.box.w > b.w * 0.2 || s.box.h > b.h * 0.3 || s.role === 'roof' || s.role === 'wall' || s.role === 'tower')) used.add(idOf(s)) })
  return { stones, wall, gate, windows: openings, flags, used, foot }
}

export function castle(e: Easel, o: SceneObject, i: number) {
  const p = readCastle(e, o), b = o.box, r = dice(e, o), L = lamp(e), right = L.side < 0, foot = p.foot, im = arrive(e, 0.05, 0.5)
  const c = o.tint ? e.tinted(o.tint) : mix(e.role('stone'), e.role('wall'), 0.42), cone = o.tint ? mix(e.role('roof'), c, 0.25) : e.role('roof'), w0 = p.wall, stones = p.stones.slice(), line = clamp(Math.min(b.w, b.h) * 0.022, 3.2, 6.5), ink = e.look.contour(c, e.scene.night)
  // a wall never sinks into the ground between its towers
  const tall = stones.filter((s) => s.tower)
  if (tall.length) for (const s of stones) if (!s.tower) { const least = foot - 0.36 * Math.min(...tall.map((t) => foot - Math.max(t.y0, t.y1))); s.y0 = lerp(s.y0, Math.min(s.y0, least), im); s.y1 = lerp(s.y1, Math.min(s.y1, least), im) }
  const W = w0.x1 - w0.x0, H = foot - Math.min(w0.y0, w0.y1), alone = stones.length === 1 && w0.tower
  // a wall alone gets a tower at each end
  if (stones.length === 1 && !alone) {
    const g = arrive(e, 0.25, 0.7), t = clamp(W * 0.2, 14, H * 0.55), up = Math.min(b.h * 0.16, t * 0.7)
    if (g > 0.02 && W > 60) for (const x of [w0.x0 - t * 0.12, w0.x1 - t * 0.88]) stones.push({ x0: x, x1: x + t, y0: lerp(foot, w0.y0 - up, g), y1: lerp(foot, w0.y1 - up, g), tower: true, tip: null, teeth: 0, grow: g })
  }
  const shape = stones.flatMap((s) => [s.x0, s.y0, ...(s.tip ?? []), s.x1, s.y1, s.x1, foot, s.x0, foot])
  floorShadow(e, silhouette(shape), foot, 0.4 + 0.6 * im)
  if (p.gate) doorstep(e, p.gate.q, foot, 1)
  // the keep stands behind, paler with distance
  const keep = arrive(e, 0.5, 0.9), kw = clamp(W * 0.36, 30, 120)
  if (keep > 0.03 && W > 150 && stones.filter((s) => s.tower).length > 1) {
    const kx = (w0.x0 + w0.x1) / 2 + (r(1) - 0.5) * W * 0.2, base = Math.max(w0.y0, w0.y1), ky = lerp(base, Math.max(Math.min(...stones.map((s) => Math.min(s.y0, s.y1))) - H * 0.06, base - kw * 1.25), keep), far = mix(c, e.behind(ky), 0.32)
    bastion(e, i, { x0: kx - kw / 2, x1: kx + kw / 2, y0: ky, y1: ky, tower: false, tip: null, teeth: 0, grow: keep }, base + 12, far, cone, line * 0.8, r, 500, false)
  }
  for (const s of stones) if (!s.tower) bastion(e, i, s, foot, c, cone, line, r, 40 + Math.round(s.x0) % 7, true)
  // the gate and its light
  const gw = clamp(Math.min(W * 0.3, H * 0.5), 8, 90), gh = gw * 1.35, gx = clamp(alone ? (w0.x0 + w0.x1) / 2 - L.side * W * 0.08 : o.box.x + o.box.w / 2, w0.x0 + gw * 0.8, w0.x1 - gw * 0.8), g = p.gate ? 1 : arrive(e, 0.15, 0.55), hole: Quad = [gx - gw / 2, foot - gh, gx + gw / 2, foot - gh, gx + gw / 2, foot, gx - gw / 2, foot]
  const way = () => { if (g > 0.02 && (p.gate || W > gw * 1.5)) portal(e, i, p.gate ? upright(p.gate.q, 0.6 * im) : hole, foot, c, g, right) }, mid = p.gate ? (p.gate.q[0] + p.gate.q[2]) / 2 : gx, front = stones.some((s) => s.tower && mid > s.x0 && mid < s.x1)
  if (!front) way()
  for (const s of stones) if (s.tower) bastion(e, i, s, foot, c, cone, line, r, 60 + Math.round(s.x0) % 7, true)
  if (front) way()
  // windows they drew; slits where they drew none
  const crowd = p.windows.length > 6
  for (const w of p.windows) pane(e, i, upright(w.q, 0.6 * im), { cut: w.round ? 'round' : 'arch', wall: c, t: 0, frame: tone(e, c, 0.6), bars: !crowd, sill: false })
  const slits = arrive(e, 0.2, 0.6), lit = lamplight(e)
  if (!p.windows.length && slits > 0.03) for (const s of stones) {
    const w = s.x1 - s.x0, h = foot - (s.y0 + s.y1) / 2
    if (w < 16 || h < 40) continue
    for (const [u, v] of s.tower ? (alone ? [[0.5, 0.26], [0.36, 0.52]] as const : [[0.44, 0.32], [0.5, 0.62]] as const) : w > 150 ? [[0.2, 0.42], [0.8, 0.42]] as const : []) {
      const x = lerp(s.x0, s.x1, u + 0.08 * (r(Math.round(s.x0) % 40) - 0.5)), y = lerp((s.y0 + s.y1) / 2, foot, v), l = clamp(w * 0.2, 7, 22)
      if (lit > 0.1) e.fill({ paths: [ellipse(x, y, l * 0.32, l * 0.7, 0, 12)], color: mix(tone(e, c, -0.9), e.role('windowLit'), lit * slits), glow: 0.7 * lit * slits, mat: Material.object, detail: 0.95 })
      else e.line({ pts: path([x, y - l * 0.6, x, y + l * 0.6]), width: clamp(w * 0.07, 3.4, 8), color: come(c, shade(ink, -0.02), slits), alpha: slits, role: 'detail', object: i })
    }
  }
  for (const f of p.flags) pennant(e, i, f, stones, c, r, 1)
  if (!p.flags.length) { const t = stones.filter((s) => s.tip).map((s) => s.tip!), a = arrive(e, 0.45, 0.85); if (a > 0.05) for (const [x, y] of t.length ? t : keep > 0.5 && W > 150 && !alone ? [] : [[(stones[0]!.x0 + stones[0]!.x1) / 2, stones[0]!.y0] as [number, number]]) pennant(e, i, { x, y: y - clamp(b.h * 0.12, 12, 34) * a, base: null, cloth: null, way: 0 }, stones, c, r, a) }
  footing(e, i, [b.x, b.y, b.x + b.w, b.y, b.x + b.w, foot, b.x, foot], null, b.w * 0.8, H, right, p.gate?.q ?? hole, r)
  // whatever else was drawn inside the walls stays as a joint in the stone
  const edges = stones.flatMap((s) => [s.x0, foot, s.x0, s.y0, ...(s.tip ?? []), s.x1, s.y1, s.x1, foot]), tol = Math.max(14, Math.min(b.w, b.h) * 0.12)
  const seen = (s: CleanStroke) => { let hit = 0; for (let j = 0; j < 14; j++) { const at = Math.round((j / 13) * (s.pts.length / 2 - 1)) * 2, x = s.pts[at]!, y = s.pts[at + 1]!; if (toPolygon(edges, x, y)[2] < tol || y > foot - tol) hit++ } return hit >= 11 }
  const mine = (k: number, s: CleanStroke) => p.used.has(k) || (s.box.w > b.w * 0.12 && seen(s)) || (s.box.h > b.h * 0.25 && seen(s))
  rest(e, o, i, c, mine)
}

/** A stretch of wall or a tower, up to its battlements or its pointed roof. */
function bastion(e: Easel, i: number, s: Stone, foot: number, c: RGB, cone: RGB, line: number, r: (k: number) => number, slot: number, stones: boolean) {
  const w = s.x1 - s.x0, L = lamp(e), right = L.side < 0, im = arrive(e, 0.05, 0.5), y = (s.y0 + s.y1) / 2, h = foot - y, ink = e.look.contour(c, e.scene.night)
  if (h < 3 || w < 4) return
  const round = s.tower ? im : 0, over = s.tower ? w * 0.07 * im : 0, ring = clamp(w * (s.tower ? 0.34 : 0.16), 6, Math.min(h * 0.3, s.tower ? 34 : 24)), sag = w * 0.07 * round, foot0 = w * 0.03 * round
  const arc = (x0: number, x1: number, ya: number, yb: number, k: number) => { const out: number[] = []; for (let j = 0; j <= 6; j++) { const t = j / 6; out.push(lerp(x0, x1, t), lerp(ya, yb, t) + k * 4 * t * (1 - t)) } return out }
  const [xa, xb] = right ? [s.x0, s.x1] : [s.x1, s.x0]
  e.fill({ paths: [path([s.x0, s.y0, s.x1, s.y1, s.x1 + foot0, foot, ...reversed(arc(s.x0 - foot0, s.x1 + foot0, foot, foot, sag * 0.8))])], color: tone(e, c, s.tower ? 0.5 : 0.25), color2: tone(e, c, s.tower ? -0.55 : -0.12), grad: s.tower ? [xa, y, lerp(xa, xb, 0.92), y] : [xa, y, xb, foot], mat: Material.stone, bulge: s.tower ? 0.9 * round : 0, detail: 0.45, flow: { mode: 'angle', at: [0], force: 0.5 } })
  if (s.tower && w > 14 && im > 0.1) e.fill({ paths: [path([lerp(xa, xb, 0.7), y, xb, y, xb + (right ? foot0 : -foot0), foot, lerp(xa, xb, 0.74), foot + sag * 0.6])], color: come(c, tone(e, c, -0.8), im), color2: come(c, mix(tone(e, c, -0.75), floor(e, foot), 0.25), im), grad: [xb, y, xb, foot], mat: Material.stone, detail: 0.5, flow: { mode: 'angle', at: [Math.PI / 2], force: 0.5 } })
  const edge = (x: number, ya: number, x2: number) => e.line({ pts: path([x, ya, (x + x2) / 2 + (r(slot + 20) - 0.5) * 2, (ya + foot) / 2, x2, foot]), width: line, color: ink, object: i })
  edge(s.x0, s.y0, s.x0 - foot0); edge(s.x1, s.y1, s.x1 + foot0)
  if (s.tip) {
    // a pointed roof: one side to the light, one from it, eaves that hang over
    const o = w * 0.13 * im + 2, [tx, ty] = s.tip, e0 = [s.x0 - o, s.y0 + 2] as const, e1 = [s.x1 + o, s.y1 + 2] as const, low = arc(e0[0], e1[0], e0[1], e1[1], w * 0.1 * im), dark = right ? low.slice(6) : low.slice(0, 8), rh = y - ty
    e.fill({ paths: [path(arc(s.x0, s.x1, s.y0, s.y1, w * 0.1).concat(reversed(arc(s.x0, s.x1, s.y0 + rh * 0.12 + 4, s.y1 + rh * 0.12 + 4, w * 0.1))))], color: tone(e, c, -0.85), mat: Material.stone, detail: 0.8 })
    e.fill({ paths: [path([tx, ty, ...reversed(low)])], color: tone(e, cone, 0.45), color2: tone(e, cone, 0), grad: [e0[0], e0[1], e1[0], e1[1]], mat: Material.wood, bulge: 0.6, detail: 0.55, flow: { mode: 'rays', at: [tx, ty - 6], force: 0.85 } })
    if (im > 0.1) e.fill({ paths: [path([tx, ty, ...reversed(dark)])], color: come(cone, tone(e, cone, -0.75), im), mat: Material.wood, detail: 0.55, flow: { mode: 'rays', at: [tx, ty - 6], force: 0.85 } })
    const roofInk = e.look.contour(cone, e.scene.night)
    e.line({ pts: path([e0[0], e0[1], tx, ty, e1[0], e1[1]]), width: line, color: roofInk, object: i }); e.line({ pts: path(low), width: line * 1.1, color: roofInk, object: i })
  } else {
    // the parapet stands out over the wall and throws a band of shade on it
    const n = clamp(s.teeth > 1 ? s.teeth : Math.round(w / clamp(w * 0.3, 13, 30)), 2, 9), x0 = s.x0 - over, x1 = s.x1 + over, th = clamp(ring * 0.62, 4, 22), duty = 0.58, top: number[] = [], at = (t: number) => lerp(s.y0, s.y1, t) + sag * 0.7 * 4 * t * (1 - t)
    const unit = 1 / (n - 1 + duty)
    for (let k = 0; k < n; k++) { const a = k * unit, z = a + duty * unit, j = (r(slot + k) - 0.5) * th * 0.16, up = th * (0.35 + 0.65 * im); top.push(lerp(x0, x1, a), at(a) - up + j, lerp(x0, x1, z), at(z) - up + j); if (k < n - 1) top.push(lerp(x0, x1, z), at(z), lerp(x0, x1, z - duty * unit + unit), at(a + unit)) }
    const low = arc(x0, x1, s.y0 + ring, s.y1 + ring, sag)
    if (h > 26) e.fill({ paths: [path([...arc(s.x0, s.x1, s.y0 + ring - 2, s.y1 + ring - 2, sag), ...reversed(arc(s.x0, s.x1, s.y0 + ring * 1.45, s.y1 + ring * 1.45, sag))])], color: tone(e, c, -0.75), mat: Material.stone, detail: 0.75, flow: { mode: 'angle', at: [0], force: 0.7 } })
    e.fill({ paths: [path([...top, ...reversed(low)])], color: tone(e, c, 0.65), color2: tone(e, c, s.tower ? -0.6 : 0.1), grad: [right ? x0 : x1, y, right ? x1 : x0, y], mat: Material.stone, detail: 0.7, bulge: s.tower ? 0.3 * round : 0, flow: { mode: 'angle', at: [0], force: 0.6 } })
    e.line({ pts: path(low), width: line * 0.8, color: ink, object: i })
    e.line({ pts: path([x0, s.y0 + ring, ...top, x1, s.y1 + ring]), width: line, color: ink, object: i })
  }
  // a few joints between stones, never a grid
  const g = arrive(e, 0.3, 0.7) * ramp(34, 70, Math.min(w, h))
  if (stones && g > 0.05) for (let k = 0; k < clamp(Math.round((w * h) / 2600), 2, s.tower ? 5 : 8); k++) {
    const u = 0.1 + 0.8 * r(slot + 200 + k), v = 0.3 + 0.62 * r(slot + 230 + k), x = lerp(s.x0, s.x1, u), yy = lerp(y, foot, v), l = clamp(w * 0.13, 8, 22), hh = l * 0.5
    e.line({ pts: path([clamp(x - l / 2, s.x0 + 3, s.x1), yy, clamp(x + l / 2, s.x0, s.x1 - 3), yy, clamp(x + l / 2, s.x0, s.x1 - 3), yy + hh]), width: 2.8, color: tone(e, c, -0.95), alpha: 0.55 * g, role: 'detail', object: i })
  }
}

/** A gate: an arch of wedge stones, a door in the dark, a portcullis. */
function portal(e: Easel, i: number, q0: Quad, foot: number, wall: RGB, g: number, right: boolean) {
  const q = q0.slice() as Quad
  q[5] = q[7] = foot
  q[1] = lerp(foot, q[1], 0.4 + 0.6 * g); q[3] = lerp(foot, q[3], 0.4 + 0.6 * g)
  const w = q[2] - q[0], b = clamp(w * 0.14, 3, 10), im = arrive(e, 0.1, 0.5), lit = lamplight(e), wood = e.role('door'), deep = mix(mix(e.role('shadow'), wall, 0.2), e.role('windowLit'), 0.5 * lit), ink = e.look.contour(wall, e.scene.night)
  if (w < 9) return e.line({ pts: path([...on(q, 0.5, 0.2), ...on(q, 0.5, 0.96)]), width: w, color: come(wall, deep, g), alpha: g, role: 'detail', object: i })
  e.fill({ paths: [path(cutOf(grown(q, b, b, 0), 'arch'))], color: come(wall, tone(e, wall, 0.7), g), color2: come(wall, tone(e, wall, -0.1), g), grad: [q[right ? 0 : 2], q[1], q[right ? 2 : 0], q[1]], mat: Material.stone, detail: 0.8 })
  e.fill({ paths: [path(cutOf(q, 'arch'))], color: come(wall, deep, g), mat: Material.shadow, detail: 0.7, glow: 0.4 * lit * g })
  // one leaf of the door stands open
  if (w > 18) { const a = right ? 0.08 : 0.5, z = right ? 0.5 : 0.92; e.fill({ paths: [path([...on(q, a, 0.3), ...on(q, (a + z) / 2, 0.14), ...on(q, z, 0.06), ...on(q, z, 1), ...on(q, a, 1)])], color: come(wall, tone(e, wood, 0.1), g), color2: come(wall, tone(e, wood, -0.5), g), grad: [q[0], 0, q[2], 0], mat: Material.wood, detail: 0.85, flow: { mode: 'angle', at: [Math.PI / 2], force: 0.9 } }); if (w > 30) for (const v of [0.4, 0.72]) e.line({ pts: path([...on(q, a + 0.03, v), ...on(q, z - 0.03, v)]), width: 3, color: tone(e, wood, -0.9), alpha: g * im, role: 'detail', object: i }) }
  const rim = cutOf(grown(q, b, b, 0), 'arch'), inner = cutOf(q, 'arch')
  e.line({ pts: path(rim.slice(2)), width: clamp(w * 0.07, 3, 5), color: ink, alpha: g, object: i })
  e.line({ pts: path(inner.slice(2)), width: clamp(w * 0.05, 2.6, 4), color: ink, alpha: g, object: i })
  if (w > 26) for (let k = 1; k < 8; k += 1) { const a = 4 + k * 2; e.line({ pts: path([inner[a]!, inner[a + 1]!, rim[a]!, rim[a + 1]!]), width: 2.8, color: ink, alpha: 0.8 * g, role: 'detail', object: i }) }
}

/** A flag on its pole: the way they let it blow, or away from the light. */
function pennant(e: Easel, i: number, f: Flag, stones: Stone[], c: RGB, r: (k: number) => number, g: number) {
  const { x } = f, under = stones.find((s) => x > s.x0 - 8 && x < s.x1 + 8), seat = under ? (under.tip ? under.tip[1] : Math.min(under.y0, under.y1)) : f.y + 30, y = Math.min(f.y, seat - 14 * g), base = f.base === null ? seat : under ? Math.max(f.base, seat - 2) : f.base, h = Math.max(8, base - y), d = f.way || (lamp(e).side < 0 ? 1 : -1), l = clamp(h * 0.95, 9, 48) * g, cloth = f.cloth ?? e.role('heart')
  if (g < 0.05) return
  spar(e, x, base + 3, x, y, clamp(h * 0.12, 4, 7), mix(e.look.contour(c, e.scene.night), e.role('wood'), 0.35), e.behind(clamp(y, 0, e.ground.y)), g)
  e.line({ pts: path([x, base + 3, x + (r(300) - 0.5) * 2, y]), width: clamp(h * 0.1, 3, 5), color: e.look.contour(c, e.scene.night), alpha: g, object: i })
  if (l < 8) return
  e.fill({ paths: [curve([x, y, x + d * l * 0.45, y + l * 0.02, x + d * l, y + l * 0.3, x + d * l * 0.5, y + l * 0.36, x, y + l * 0.5], true, 3)], color: tone(e, cloth, 0.3), color2: tone(e, cloth, -0.4), grad: [x, y, x + d * l, y], mat: Material.cloth, detail: 0.9, flow: { mode: 'angle', at: [0.2 * d], force: 0.8 } })
}

/* ------------------------------------------------------------------ bridge */

type Inked = { k: number; s: CleanStroke }
/** Something upright that carries the way across: its two sides, above and at the foot, and the strokes it was drawn with. */
interface Pier { a: [number, number]; z: [number, number]; ks: number[] }
/** Uprights that start at the way across (`top`) and reach down from it. Two close together are the two sides of one pier. */
function legs(strokes: Inked[], top: (x: number) => number, b: Box): Pier[] {
  const all = strokes.filter(({ s }) => !s.closed && s.box.h > Math.max(b.h * 0.12, s.box.w * 1.1) && straight(s) > 0.85).map(({ k, s }) => { const p = s.pts, m = p.length - 2, t = p[1]! < p[m + 1]! ? 0 : m; return { k, x: p[t]!, y: p[t + 1]!, X: p[m - t]!, Y: p[m - t + 1]! } }).filter((q) => { const y = top(q.x); return q.y > y - b.h * 0.12 && q.y < y + b.h * 0.25 && q.Y > y + b.h * 0.14 }).sort((p, q) => p.x + p.X - q.x - q.X), out: Pier[] = []
  for (let j = 0; j < all.length && out.length < 6; j++) { const p = all[j]!, q = all[j + 1], l = p.Y - p.y; if (q && q.x > p.x && q.X > p.X && (q.x + q.X - p.x - p.X) / 2 < b.w * 0.1 && Math.abs(q.Y - q.y - l) < l * 0.5) { out.push({ a: [p.x, q.x], z: [p.X, q.X], ks: [p.k, q.k] }); j++ } else out.push({ a: [p.x, p.x], z: [p.X, p.X], ks: [p.k] }) }
  return out
}
/** As they stand when they are built: never thinner than a bridge of this length needs, wider at the foot, and only half as crooked. */
function built(e: Easel, list: Pier[], top: (x: number) => number, foot: number, w: number): Quad[] {
  const im = arrive(e, 0.05, 0.5), least = clamp(w * 0.03, 5, 22) / 2
  return list.map(({ a, z }) => { const m = (a[0] + a[1] + z[0] + z[1]) / 4, xa = lerp((a[0] + a[1]) / 2, m, 0.5 * im), xz = lerp((z[0] + z[1]) / 2, m, 0.5 * im), u = Math.max(least, (a[1] - a[0]) / 2), v = Math.max(least * 1.35, (z[1] - z[0]) / 2), y = top(xa) - 2; return [xa - u, y, xa + u, y, xz + v, foot + 2, xz - v, foot + 2] })
}
function piers(e: Easel, i: number, list: Quad[], c: RGB, line: number) {
  const dark = lamp(e).side < 0
  for (const q of list) {
    e.fill({ paths: [path(q)], color: tone(e, c, 0.35), color2: tone(e, c, -0.45), grad: [0, q[1], 0, q[5]], mat: Material.stone, detail: 0.7 })
    e.fill({ paths: [path([...on(q, dark ? 0.6 : 0, 0), ...on(q, dark ? 1 : 0.4, 0), ...on(q, dark ? 1 : 0.4, 1), ...on(q, dark ? 0.6 : 0, 1)])], color: tone(e, c, -0.8), mat: Material.stone, detail: 0.7 })
    for (const k of [0, 1]) e.line({ pts: path([q[k * 2]!, q[1], q[6 - k * 2]!, q[5]]), width: line * 0.8, color: e.look.contour(c, e.scene.night), object: i })
  }
}

/** Straight sides to one point, not a bow. */
const sharp = (p: number[]) => { const n = p.length / 2, top = Math.min(...odd(p)), low = (p[1]! + p[n * 2 - 1]!) / 2, at = odd(p).indexOf(top), a = Math.floor(at / 2), b = Math.floor((at + n - 1) / 2); return ((low - p[a * 2 + 1]!) + (low - p[b * 2 + 1]!)) / 2 < (low - top) * 0.64 }
/**
 * Over the water and down the other side. Two arcs make a hump of stone, or of planks when they drew the rungs;
 * peaks carry cables; a level line stands on piers.
 */
export function bridge(e: Easel, o: SceneObject, i: number) {
  const P = o.parts, b = o.box, r = dice(e, o), im = arrive(e, 0.05, 0.5), strokes = o.strokes.map((k) => ({ k, s: e.scene.strokes[k]! })).filter(({ s }) => s.thin), used = new Set<number>(), n = 20
  const x0 = b.x, x1 = b.x + b.w, wet = (s: CleanStroke) => s.box.w > b.w * 0.4 && turnsOf(s.pts, b.h * 0.03) > 5 && s.box.y > b.y + b.h * 0.6
  const long = strokes.filter(({ s }) => s.box.w > b.w * 0.55 && s.role !== 'cable' && !wet(s)).map((q) => ({ ...q, line: across(ends(q.s), Math.max(x0, q.s.box.x), Math.min(x1, q.s.box.x + q.s.box.w), n) })).sort((p, q) => mean(p.line) - mean(q.line))
  const peaks = (p: number[]) => highs(p, b.h * 0.22).length
  const wood = o.tint ? e.tinted(o.tint) : e.role('wood'), stone = o.tint ? e.tinted(o.tint) : mix(e.role('stone'), e.role('wall'), 0.3), line = clamp(b.w * 0.014, 3.2, 6.5)
  // what is the way across, and what is under it?
  let deck = P.deck ? across(P.deck, P.deck[0]!, P.deck[P.deck.length - 2]!, n) : null, low: number[] | null = null, rail: number[] | null = null
  const hump = long.filter((q) => rise(q.line) > b.w * 0.05 && peaks(q.line) < 2), level = long.filter((q) => rise(q.line) <= b.w * 0.05 && peaks(q.line) < 2), hung = long.find((q) => peaks(q.line) >= 2) ?? null
  const teeth = strokes.filter(({ s }) => s.box.w < b.w * 0.55 && s.box.h > b.h * 0.25 && s.box.w > b.w * 0.12 && s.box.h > s.box.w * 0.5 && straight(s) < 0.9 && s.box.y + s.box.h > b.y + b.h * 0.5), rungs = strokes.filter(({ s }) => s.box.w < b.w * 0.3 && straight(s) > 0.8 && s.box.h > b.h * 0.08)
  for (const { k, s } of strokes) if (wet(s) && im > 0.3) used.add(k)
  // one sharp peak over a level road is a mast with stays
  const mast = hump.length === 1 && level.length && rungs.length > 1 && hump[0]!.line[n + 1]! < mean(level[0]!.line) && sharp(hump[0]!.line) ? hump[0]! : null
  // a cable sags from something high; and of the finder's towers only those are any over which nothing runs on: what stands under a cable or a rail is a hanger or a post
  const road = deck ?? level[level.length - 1]?.line ?? null, lines = strokes.filter(({ s }) => !s.closed && s.box.w > b.w * 0.25 && !wet(s)).map((q) => ({ ...q, line: across(ends(q.s), q.s.box.x, q.s.box.x + q.s.box.w, n) }))
  const slack = lines.filter(({ s, line: p }) => s.box.h > b.h * 0.4 && p[n + 1]! > (p[1]! + p[n * 2 + 1]!) / 2 + s.box.h * 0.1), high = road ? slack.flatMap(({ line: p }): [number, number][] => [[p[0]!, p[1]!], [p[n * 2]!, p[n * 2 + 1]!]]).filter(([x, y]) => y < yAt(road, x) - b.h * 0.5) : []
  const below = (x: number, y: number) => lines.some(({ line: p }) => { const d = b.w * 0.05, a = p[0]!, z = p[n * 2]!; if (x < a - d * 0.6 || x > z + d * 0.6) return false; const m = yAt(p, x); return m < y + b.h * 0.12 && Math.min(x - d < a ? 1e9 : yAt(p, x - d), x + d > z ? 1e9 : yAt(p, x + d)) < m + b.h * 0.04 })
  const given = P.towers ? four(P.towers).map((q): [number, number] => [q.x + q.w / 2, q.y]) : [], free = given.filter(([x, y]) => !below(x, y)), towers: [number, number][] = []
  // (where most of them are posts, the last one is a post as well)
  for (const [x, y] of [...(high.length < 2 && free.length * 2 < given.length ? [] : free), ...(high.length > 1 ? high : [])].sort((p, q) => p[0] - q[0])) { const last = towers[towers.length - 1]; if (last && x - last[0] < b.w * 0.1) { last[0] = (last[0] + x) / 2; last[1] = Math.min(last[1], y) } else towers.push([x, y]) }
  if (towers.length || hung || mast || (teeth.length >= 2 && level.length)) {
    const base = road ?? hump[hump.length - 1]?.line ?? [x0, b.y + b.h, x1, b.y + b.h], t = hung ? highs(hung.line, b.h * 0.22) : towers.length ? towers : mast ? highs(mast.line, 1).slice(0, 1) : teeth.map(({ s }): [number, number] => { let k = 0; for (let j = 0; j < s.pts.length; j += 2) if (s.pts[j + 1]! < s.pts[k + 1]!) k = j; return [s.pts[k]!, s.pts[k + 1]!] })
    if (hung) used.add(hung.k)
    if (mast) used.add(mast.k)
    if (high.length > 1) for (const { k } of slack) used.add(k)
    // what stands under the road carries it
    const carry = legs(strokes.filter(({ k, s }) => !used.has(k) && !level.some((q) => q.s === s)), (x) => yAt(base, x), b), through = t.map(([x]) => strokes.some(({ s }) => s.box.w < b.w * 0.14 && Math.abs(s.box.x + s.box.w / 2 - x) < b.w * 0.07 && s.box.y < yAt(base, x) - b.h * 0.1 && s.box.y + s.box.h > yAt(base, x) + b.h * 0.1))
    // their towers have become ours
    for (const { k, s } of strokes) if (s.box.w < b.w * 0.14 && t.some(([x]) => Math.abs(s.box.x + s.box.w / 2 - x) < b.w * 0.07)) used.add(k)
    for (const q of [...teeth, ...level]) used.add(q.k)
    for (const q of rungs) used.add(q.k)
    return suspended(e, o, i, across(base, x0, x1, n), t.map(([x, y], k) => ({ x, y, stands: carry.length > 0 && !through[k] })).sort((p, q) => p.x - q.x), carry, wood, stone, line, r, used)
  }
  // bows under a level way: stone, with as many openings
  const bows = strokes.filter(({ s }) => !s.closed && s.role !== 'cable' && s.box.w > b.w * 0.13 && s.box.h > Math.max(s.box.w * 0.12, 8) && highs(ends(s), s.box.h * 0.5).length === 1).sort((p, q) => p.s.box.x - q.s.box.x), way = bows.length ? level.filter((q) => mean(q.line) < Math.min(...bows.map(({ s }) => s.box.y)) + b.h * 0.14 && q.line[0]! < bows[0]!.s.box.x + b.w * 0.06 && q.line[n * 2]! > Math.max(...bows.map(({ s }) => s.box.x + s.box.w)) - b.w * 0.06).pop() : undefined
  if (way) {
    const over = way.line.slice(), foot = Math.max(...bows.map(({ s }) => s.box.y + s.box.h)), under: number[] = [], tol = b.w * 0.1
    used.add(way.k)
    // slopes that lead up to it
    for (const { k, s } of strokes) {
      const p = ends(s), z = p.length
      if (used.has(k) || s.closed || straight(s) < 0.85 || s.box.h < 8) continue
      if (p[0]! < over[0]! - b.w * 0.04 && p[1]! > p[z - 1]! + 8 && Math.hypot(p[z - 2]! - over[0]!, p[z - 1]! - over[1]!) < tol) over.unshift(p[0]!, Math.min(p[1]!, foot)); else if (p[z - 2]! > over[over.length - 2]! + b.w * 0.04 && p[z - 1]! > p[1]! + 8 && Math.hypot(p[0]! - over[over.length - 2]!, p[1]! - over[over.length - 1]!) < tol) over.push(p[z - 2]!, Math.min(p[z - 1]!, foot)); else continue
      used.add(k)
    }
    let last = -1e9
    for (const { k, s } of bows) {
      used.add(k)
      if (s.box.x < last - s.box.w * 0.3) continue
      const p = across(ends(s), Math.max(s.box.x, last + 6), s.box.x + s.box.w, 12)
      if (under.length) under.push(last + 2, foot, p[0]! - 2, foot)
      p[1] = p[p.length - 1] = foot; under.push(...p); last = s.box.x + s.box.w
    }
    // what lies in the stone, and the line it stands on
    for (const { k, s } of strokes) { const x = s.box.x + s.box.w / 2, y = s.box.y + s.box.h / 2; if (y > yAt(over, x) - b.h * 0.1 && (y < foot + b.h * 0.12 || wet(s)) && !(s.closed && s.box.w > b.w * 0.3)) used.add(k) }
    // an upright in an opening is a pier that carries the vault
    const carry = legs(strokes.filter(({ s }) => s.box.h > (foot - b.y) * 0.3 && s.box.x > under[0]! + b.w * 0.03 && s.box.x + s.box.w < under[under.length - 2]! - b.w * 0.03 && s.box.y + s.box.h > foot - b.h * 0.14), (x) => yAt(under, x), b)
    const m = bows.length > 1 ? 48 : 28
    masonry(e, o, i, calm(across(over, over[0]!, over[over.length - 2]!, m), 0.5 * im), calm(across(under, under[0]!, under[under.length - 2]!, m), 0.25 * im), null, stone, line, r)
    piers(e, i, built(e, carry, (x) => yAt(under, x), foot, b.w), stone, line)
    return rest(e, o, i, stone, (k) => used.has(k), { moved: (k) => carry.some((q) => q.ks.includes(k)) })
  }
  // the finder's way across may be the lower of two arcs: then the upper one is the rail
  if (hump.length >= 2 && deck && Math.abs(mean(deck) - mean(hump[hump.length - 1]!.line)) < Math.abs(mean(deck) - mean(hump[0]!.line)) * 0.6) deck = null
  if (hump.length >= 2) { deck ??= hump[0]!.line; low = hump[hump.length - 1]!.line; used.add(hump[0]!.k); used.add(hump[hump.length - 1]!.k); for (const q of hump.slice(1, -1)) if (Math.abs(mean(q.line) - mean(deck)) < b.h * 0.12) used.add(q.k) }
  else if (hump.length && level.length && hump[0]!.line[n + 1]! < mean(level[0]!.line) - b.h * 0.12) {
    // an arch above a level road: the road hangs from it
    used.add(hump[0]!.k); for (const q of level) used.add(q.k); for (const q of rungs) used.add(q.k)
    const way = across(level[0]!.line, x0, x1, n)
    return tied(e, o, i, across(hump[0]!.line, x0, x1, n), way, legs(strokes.filter(({ k, s }) => k !== hump[0]!.k && !level.some((q) => q.s === s)), (x) => yAt(way, x), b), wood, stone, line, r, used)
  } else if (hump.length) { const h = hump[0]!, over = level.find((q) => mean(q.line) < mean(h.line)), stand = rungs.filter(({ s }) => { const x = s.box.x + s.box.w / 2, y = yAt(h.line, clamp(x, h.line[0]!, h.line[n * 2]!)); return Math.abs(s.box.y + s.box.h - y) < b.h * 0.16 && s.box.y < y - b.h * 0.12 }); used.add(h.k); if (!over && stand.length > 2) { deck ??= h.line; rail = shift(h.line, 0, -stand.map(({ s }) => s.box.h).sort((p, q) => p - q)[stand.length >> 1]! * 0.92); for (const q of stand) used.add(q.k) } else if (over) { if (deck && rungs.length > 2 && Math.abs(mean(deck) - mean(h.line)) < b.h * 0.07) deck = null; deck ??= over.line; used.add(over.k); low = h.line } else { const t = clamp(b.w * 0.1, 12, 46); if (mean(h.line) < b.y + b.h * 0.6 || !deck) { deck ??= h.line; low = deck.map((v, k) => (k % 2 ? v + t * (0.75 + 0.5 * Math.abs((k - 1) / (2 * n) * 2 - 1)) : v)) } } }
  else if (level.length) { deck ??= level[level.length - 1]!.line; if (level.length > 1) rail = level[0]!.line; for (const q of level) used.add(q.k) }
  deck ??= [x0, b.y + b.h * 0.4, x1, b.y + b.h * 0.4]
  deck = calm(across(deck, deck[0]!, deck[deck.length - 2]!, n), 0.5 * im)
  if (low) low = calm(across(low, low[0]!, low[low.length - 2]!, n), 0.5 * im)
  const spans = rungs.filter(({ s }) => { const x = s.box.x + s.box.w / 2, y = s.box.y + s.box.h / 2; return y > yAt(deck!, x) - b.h * 0.3 && y < (low ? yAt(low, x) : b.y + b.h) + b.h * 0.15 })
  const carry = low && spans.length < 3 ? legs(strokes.filter(({ k }) => !used.has(k)), (x) => yAt(low!, x), b) : []
  if (low && spans.length < 3) {
    // (one that is as wide as the vault is the vault, and through that one sees the country)
    const vault = low
    masonry(e, o, i, deck, vault, P.arches ? four(P.arches).filter((a) => a.w < (vault[n * 2]! - vault[0]!) * 0.6) : null, stone, line, r)
    piers(e, i, built(e, carry, (x) => yAt(vault, x), Math.max(b.y + b.h, vault[1]!, vault[n * 2 + 1]!), b.w), stone, line)
    for (const p of carry) for (const k of p.ks) used.add(k)
  }
  else { for (const q of spans) used.add(q.k); const mids = low ? hump.slice(1, -1).map((q) => { used.add(q.k); return calm(across(q.line, q.line[0]!, q.line[q.line.length - 2]!, n), 0.5 * im) }) : []; boards(e, o, i, low ? deck : rail, low ?? deck, spans.map(({ s }) => s.box.x + s.box.w / 2), wood, line, r, mids) }
  rest(e, o, i, stone, (k) => used.has(k), { moved: (k, s) => carry.some((p) => p.ks.includes(k)) || (!!rail && s.box.w < b.w * 0.2 && s.box.h > s.box.w) })
}

/** A hump of cut stone: the vault in shade underneath, wedge stones round the opening, a parapet to lean on. */
function masonry(e: Easel, o: SceneObject, i: number, deck: number[], low: number[], arches: Box[] | null, c: RGB, line: number, r: (k: number) => number) {
  const n = deck.length / 2 - 1, b = o.box, im = arrive(e, 0.05, 0.5), w = deck[n * 2]! - deck[0]!, { away } = recede(e, b.y, b.y + b.h), foot = Math.max(b.y + b.h, low[1]!, low[n * 2 + 1]!), ink = e.look.contour(c, e.scene.night), d = clamp(w * 0.09, 6, 44) * im
  // it reaches the ground at both ends
  const la = low[0]!, lb = low[n * 2]!, body = [deck[0]!, foot, ...deck, deck[n * 2]!, foot, ...(lb < deck[n * 2]! - 4 ? [lb, foot] : []), ...reversed(low), ...(la > deck[0]! + 4 ? [la, foot] : [])]
  floorShadow(e, path([deck[0]!, foot, ...deck, deck[n * 2]!, foot]), foot, 0.35 * im)
  stream(e, la - w * 0.02, lb + w * 0.02, foot - 4, [body], c)
  // the underside of the vault, seen because we do not stand straight in front of it
  if (d > 2) e.fill({ paths: [path([...shift(low, 0, -2), ...reversed(shift(low, away * d, d * 0.22))])], color: tone(e, c, -0.95), color2: tone(e, c, -0.6), grad: [0, Math.min(...odd(low)), 0, foot], mat: Material.stone, detail: 0.6 })
  e.fill({ paths: [path(body)], color: tone(e, c, 0.4), color2: tone(e, c, -0.4), grad: [b.x, b.y, b.x + b.w * 0.2, foot], mat: Material.stone, bulge: 0.12, detail: 0.5, flow: { mode: 'contour', force: 0.6 } })
  for (const a of arches ?? []) if (a.w > 10) { const q: Quad = cornersOf(a); e.fill({ paths: [path(cutOf(q, 'arch'))], color: tone(e, c, -0.95), mat: Material.shadow, detail: 0.6 }); e.line({ pts: path(cutOf(q, 'arch').slice(2)), width: line, color: ink, object: i }) }
  // a ring of wedge stones, and the parapet
  const ring = clamp(w * 0.035, 5, 18) * im
  if (ring > 4) { e.fill({ paths: [path([...low, ...reversed(shift(low, 0, -ring))])], color: tone(e, c, 0.7), color2: tone(e, c, 0.1), grad: [la, 0, lb, 0], mat: Material.stone, detail: 0.8 }); for (let k = 1; k < 12; k++) { const t = k / 12, x = lerp(la, lb, t), y = yAt(low, x), lean = (t - 0.5) * ring * 0.9; e.line({ pts: path([x, y, x + lean, y - ring]), width: 2.8, color: ink, alpha: 0.65 * im * ramp(120, 200, w), role: 'detail', object: i }) } }
  const cap = clamp(w * 0.028, 5, 15)
  e.fill({ paths: [path(band(shift(deck, 0, cap * 0.2), cap))], color: tone(e, c, 0.95), color2: tone(e, c, 0.3), grad: [deck[0]!, 0, deck[n * 2]!, 0], mat: Material.stone, detail: 0.7 })
  e.line({ pts: path(shift(deck, 0, -cap * 0.35)), width: line, color: ink, object: i }); e.line({ pts: path(shift(deck, 0, cap * 0.8)), width: line * 0.7, color: ink, alpha: 0.9, object: i })
  e.line({ pts: path(low), width: line * 1.1, color: ink, object: i })
  for (const s of [0, 1]) { const x = s ? deck[n * 2]! : deck[0]!, y = s ? deck[n * 2 + 1]! : deck[1]!, a = s ? 1 : -1, pw = clamp(w * 0.05, 7, 26) * im; if (pw > 5 && foot - y > 8) { const q: Quad = [x - pw * 0.5 + a * pw * 0.2, y - cap * 1.5, x + pw * 0.5 + a * pw * 0.2, y - cap * 1.5, x + pw * 0.5 + a * pw * 0.2, foot + 2, x - pw * 0.5 + a * pw * 0.2, foot + 2]; e.fill({ paths: [path(q)], color: tone(e, c, a === away ? -0.45 : 0.55), color2: tone(e, c, a === away ? -0.7 : 0.05), grad: [0, y, 0, foot], mat: Material.stone, detail: 0.7 }); e.line({ pts: path([q[6], q[7], q[0], q[1], q[2], q[3], q[4], q[5]]), width: line * 0.85, color: ink, alpha: im, object: i }) } }
  joints(e, i, c, r, (u, v) => { const x = lerp(deck[0]!, deck[n * 2]!, u), t = yAt(deck, x) + cap * 1.6, z = x > la && x < lb ? yAt(low, x) - ring - 4 : foot; return z - t > 12 ? [x, lerp(t, z, v)] : null }, w, im)
  banks(e, i, deck[0]!, deck[n * 2]!, foot, w, r)
}

/** Planks between two banks: a rail on posts where they drew them, light showing through. */
function boards(e: Easel, o: SceneObject, i: number, rail: number[] | null, deck: number[], posts: number[], c: RGB, line: number, r: (k: number) => number, mids: number[][] = []) {
  const n = deck.length / 2 - 1, xa = deck[0]!, xb = deck[n * 2]!, w = xb - xa, im = arrive(e, 0.05, 0.5), foot = Math.max(o.box.y + o.box.h, deck[1]!, deck[n * 2 + 1]!), ink = e.look.contour(c, e.scene.night), high = rise(deck) > w * 0.05, t = clamp(w * (high ? 0.05 : 0.036), 6, high ? 34 : 20), { away } = recede(e, o.box.y, foot), d = clamp(w * 0.07, 6, 34) * im
  const up = clamp(w * 0.13, 16, 60), g = rail ? 1 : arrive(e, 0.15, 0.55), top = rail ?? shift(deck, 0, -up * (0.4 + 0.6 * g)), marks = posts.length > 1 ? posts : Array.from({ length: clamp(Math.round(w / 62), 3, 9) }, (_, k, m = clamp(Math.round(w / 62), 3, 9)) => lerp(xa, xb, (k + 0.5) / m)), pw = clamp(w * 0.02, 5, 13)
  floorShadow(e, path([...deck, xb, deck[n * 2 + 1]! + t, xa, deck[1]! + t]), foot + (high ? 0 : t), 0.4 * im)
  stream(e, xa + w * 0.06, xb - w * 0.06, high ? foot - 2 : Math.max(foot, mean(deck) + t * 3) - 2, [[...top, ...reversed(shift(deck, 0, t))]], c)
  // legs down to the water when the road is level
  if (!high && im > 0.05) for (const u of [0.2, 0.8]) for (const far of [1, 0]) { const x = lerp(xa, xb, u) + far * away * d, y = yAt(deck, lerp(xa, xb, u)), z = Math.max(y + t * 3.4 * im, foot + (far ? 0 : t)), q = [x - pw * 0.6, y, x + pw * 0.6, y, x + pw * 0.6, z, x - pw * 0.6, z]; e.fill({ paths: [path(q)], color: tone(e, c, far ? -0.95 : -0.2), mat: Material.wood, detail: 0.8, flow: { mode: 'angle', at: [Math.PI / 2], force: 0.8 } }); if (!far) e.line({ pts: path([q[0]!, q[1]!, q[6]!, q[7]!]), width: line * 0.7, color: ink, object: i }) }
  // the rail on the far side, then the planks between, then ours
  const back = (p: number[]) => shift(p, away * d, -d * 0.32)
  if (d > 3 && g > 0.05) { e.fill({ paths: [path(band(back(top), pw * 0.8))], color: come(e.behind(top[1]!), tone(e, c, -0.6), g), mat: Material.wood, detail: 0.8 }); for (const x of marks.slice(0, 9)) e.line({ pts: path([x + away * d, yAt(top, x) - d * 0.32, x + away * d, yAt(deck, x) - d * 0.32]), width: pw * 0.7, color: tone(e, c, -0.7), alpha: g, role: 'detail', object: i }) }
  if (d > 2) e.fill({ paths: [path([...deck, ...reversed(back(deck))])], color: tone(e, c, 0.7), color2: tone(e, c, 0.2), grad: [xa, 0, xb, 0], mat: Material.wood, detail: 0.7, flow: { mode: 'angle', at: [Math.atan2(-0.32, away)], force: 0.85 } })
  e.fill({ paths: [path(band(shift(deck, 0, t * 0.5), t))], color: tone(e, c, 0.25), color2: tone(e, c, -0.45), grad: [xa, 0, xb, 0], mat: Material.wood, detail: 0.7, flow: { mode: 'contour', force: 0.9 } })
  if (d > 6) for (let k = 1; k < 14; k++) { const x = lerp(xa, xb, k / 14), y = yAt(deck, x); e.line({ pts: path([x, y, x + away * d, y - d * 0.32]), width: 2.6, color: tone(e, c, -0.7), alpha: 0.55 * im, role: 'detail', object: i }) }
  e.line({ pts: path(deck), width: line * 0.8, color: ink, object: i }); e.line({ pts: path(shift(deck, 0, t)), width: line, color: ink, object: i })
  if (g > 0.05) {
    // a garden bridge: thin uprights close together between deck and rail, and the arcs drawn between them as middle rails
    const many = high ? clamp(Math.round(w / 21), 6, 40) : 0, thin = clamp(w * 0.0075, 2.6, 6) * g, bars = Array.from({ length: many }, (_, k) => lerp(xa, xb, (k + 0.5) / many)).filter((x) => yAt(deck, x) - yAt(top, x) > 14 && marks.every((m) => Math.abs(m - x) > pw * 0.9))
    if (bars.length) e.fill({ paths: bars.map((x) => path([x - thin / 2, yAt(top, x), x + thin / 2, yAt(top, x), x + thin / 2, yAt(deck, x) + t * 0.2, x - thin / 2, yAt(deck, x) + t * 0.2])), color: come(e.behind(yAt(top, bars[0]!)), tone(e, c, 0.3), g), mat: Material.wood, detail: 0.95, flow: { mode: 'angle', at: [Math.PI / 2], force: 0.95 } })
    for (const m of mids) e.fill({ paths: [path(band(m, pw * 0.62))], color: come(e.behind(m[1]!), tone(e, c, 0.55), g), color2: come(e.behind(m[1]!), tone(e, c, 0), g), grad: [xa, 0, xb, 0], mat: Material.wood, detail: 0.85, flow: { mode: 'contour', force: 0.9 } })
    for (const x of marks.slice(0, 12)) { const y0 = yAt(top, x) - pw * 0.6, y1 = yAt(deck, x) + t * 0.4, j = (r(Math.round(x) % 40) - 0.5) * pw * 0.5, q = [x - pw / 2 + j, y0, x + pw / 2 + j, y0, x + pw / 2, y1, x - pw / 2, y1]; e.fill({ paths: [path(q)], color: come(e.behind(y0), tone(e, c, 0.5), g), color2: come(e.behind(y0), tone(e, c, -0.2), g), grad: [x - pw / 2, 0, x + pw / 2, 0], mat: Material.wood, detail: 0.9, flow: { mode: 'angle', at: [Math.PI / 2], force: 0.9 } }); e.line({ pts: path([q[2]!, y0, q[4]!, y1]), width: 3, color: ink, alpha: g, object: i }); e.line({ pts: path([q[0]!, y0, q[6]!, y1]), width: 2.6, color: ink, alpha: 0.7 * g, object: i }) }
    e.fill({ paths: [path(band(top, pw * 1.15))], color: come(e.behind(top[1]!), tone(e, c, 0.75), g), color2: come(e.behind(top[1]!), tone(e, c, 0.1), g), grad: [xa, 0, xb, 0], mat: Material.wood, detail: 0.8, flow: { mode: 'contour', force: 0.9 } })
    e.line({ pts: path(shift(top, 0, -pw * 0.5)), width: line * 0.85, color: ink, alpha: g, object: i }); e.line({ pts: path(shift(top, 0, pw * 0.6)), width: line * 0.7, color: ink, alpha: g, object: i })
  }
  banks(e, i, xa, xb, foot, w, r)
}

/** Towers, cables that sag between them, and the road hanging from them. */
function suspended(e: Easel, o: SceneObject, i: number, base: number[], tips: { x: number; y: number; /** on the road, and does not go down to the water */ stands: boolean }[], carry: Pier[], wood: RGB, stone: RGB, line: number, r: (k: number) => number, used: Set<number>) {
  const b = o.box, n = base.length / 2 - 1, xa = base[0]!, xb = base[n * 2]!, w = xb - xa, im = arrive(e, 0.05, 0.5), deck = calm(base, 0.5 * im), ink = e.look.contour(stone, e.scene.night), t = clamp(w * 0.026, 5, 14), foot = Math.max(b.y + b.h, mean(deck)) + clamp(w * 0.09, 12, 60) * im, pw = clamp(w * 0.034, 7, 24), end = (p: { x: number; stands: boolean }) => (p.stands ? yAt(deck, p.x) + t * 0.5 : foot), held = built(e, carry, (x) => yAt(deck, x) + t * 0.6, foot, w)
  stream(e, xa, xb, foot - 6, [...tips.map((p) => [p.x - pw * 0.6, p.y, p.x + pw * 0.6, p.y, p.x + pw * 0.6, end(p), p.x - pw * 0.6, end(p)]), ...held, [...deck, ...reversed(shift(deck, 0, t))]], stone)
  const ropes: number[][] = [], stops: [number, number][] = [[xa, yAt(deck, xa) - t], ...tips.map((p): [number, number] => [p.x, p.y]), [xb, yAt(deck, xb) - t]]
  for (let k = 0; k + 1 < stops.length; k++) { const [ax, ay] = stops[k]!, [bx, by] = stops[k + 1]!; if (bx - ax < w * 0.05) continue; const low = yAt(deck, (ax + bx) / 2) - t * 1.6, p: number[] = [], inner = k > 0 && k + 2 < stops.length, sag = inner ? low - (ay + by) / 2 : (bx - ax) * 0.12; for (let j = 0; j <= 10; j++) { const u = j / 10; p.push(lerp(ax, bx, u), lerp(ay, by, u) + sag * 4 * u * (1 - u) * (inner ? 1 : 0.6)) } ropes.push(p) }
  for (const p of ropes) for (let k = 1; k < 10; k++) { const x = p[k * 2]!, y = p[k * 2 + 1]!, d = yAt(deck, x); if (d - y > 12) e.line({ pts: path([x, y, x, d]), width: 2.6, color: ink, alpha: 0.7 * im, role: 'detail', object: i }) }
  piers(e, i, held, stone, line)
  for (const p of tips) {
    const { x, y } = p, z = end(p), q: Quad = [x - pw * 0.42, y - 4, x + pw * 0.42, y - 4, x + pw * 0.62, z, x - pw * 0.62, z], right = lamp(e).side < 0
    e.fill({ paths: [path(q)], color: tone(e, stone, 0.5), color2: tone(e, stone, -0.2), grad: [0, y, 0, z], mat: Material.stone, detail: 0.6, flow: { mode: 'angle', at: [Math.PI / 2], force: 0.5 } })
    e.fill({ paths: [path([...on(q, right ? 0.66 : 0, 0), ...on(q, right ? 1 : 0.34, 0), ...on(q, right ? 1 : 0.34, 1), ...on(q, right ? 0.66 : 0, 1)])], color: tone(e, stone, -0.7), mat: Material.stone, detail: 0.7 })
    e.line({ pts: path([q[6], q[7], q[0], q[1], q[2], q[3], q[4], q[5]]), width: line, color: ink, object: i })
    e.line({ pts: path([x - pw * 0.7, y - 5, x + pw * 0.7, y - 5]), width: line * 1.5, color: tone(e, stone, 0.6), role: 'accent', object: i })
  }
  e.fill({ paths: [path(band(deck, t * 1.3))], color: tone(e, wood, 0.35), color2: tone(e, wood, -0.4), grad: [xa, 0, xb, 0], mat: Material.wood, detail: 0.7, flow: { mode: 'contour', force: 0.9 } })
  e.line({ pts: path(shift(deck, 0, -t * 0.6)), width: line * 0.8, color: ink, object: i }); e.line({ pts: path(shift(deck, 0, t * 0.7)), width: line * 1.1, color: ink, object: i })
  for (const p of ropes) e.line({ pts: path(p), width: line * 1.05, color: ink, object: i })
  banks(e, i, xa, xb, foot - 8, w, r)
  rest(e, o, i, stone, (k) => used.has(k) || carry.some((p) => p.ks.includes(k)), { moved: (k) => carry.some((p) => p.ks.includes(k)) })
}

/** A bow over a level road, the road hanging from it. */
function tied(e: Easel, o: SceneObject, i: number, bow: number[], road: number[], carry: Pier[], c: RGB, stone: RGB, line: number, r: (k: number) => number, used: Set<number>) {
  const n = bow.length / 2 - 1, w = bow[n * 2]! - bow[0]!, im = arrive(e, 0.05, 0.5), deck = calm(road, 0.5 * im), arch = calm(bow, 0.5 * im), t = clamp(w * 0.034, 6, 18), foot = Math.max(o.box.y + o.box.h, mean(deck) + t * 3.2 * im), ink = e.look.contour(c, e.scene.night), { away } = recede(e, o.box.y, foot), d = clamp(w * 0.06, 5, 28) * im
  stream(e, bow[0]! + w * 0.04, bow[n * 2]! - w * 0.04, foot - 2, [[...arch, ...reversed(shift(deck, 0, t))]], c)
  // on what they drew, and otherwise near both ends
  const held = built(e, carry, (x) => yAt(deck, x), foot, w)
  piers(e, i, held, stone, line)
  for (const u of [0.06, 0.94]) { const x = lerp(deck[0]!, deck[n * 2]!, u), y = yAt(deck, x), pw = t * 1.3; if (held.some((q) => Math.abs((q[0] + q[2]) / 2 - x) < w * 0.3)) continue; const q: Quad = [x - pw, y, x + pw, y, x + pw * 1.15, foot, x - pw * 1.15, foot]; e.fill({ paths: [path(q)], color: tone(e, stone, u < 0.5 === away > 0 ? 0.4 : -0.5), color2: tone(e, stone, -0.6), grad: [0, y, 0, foot], mat: Material.stone, detail: 0.7 }); e.line({ pts: path([q[0], q[1], q[6], q[7]]), width: line * 0.8, color: ink, object: i }); e.line({ pts: path([q[2], q[3], q[4], q[5]]), width: line * 0.8, color: ink, object: i }) }
  if (d > 3) e.fill({ paths: [path(band(shift(arch, away * d, -d * 0.2), t * 0.8))], color: tone(e, c, -0.8), mat: Material.wood, detail: 0.7, flow: { mode: 'contour', force: 0.9 } })
  if (d > 2) e.fill({ paths: [path([...deck, ...reversed(shift(deck, away * d, -d * 0.25))])], color: tone(e, c, 0.6), mat: Material.wood, detail: 0.7 })
  for (let k = 2; k < n - 1; k += 2) { const x = arch[k * 2]!, y = arch[k * 2 + 1]!, z = yAt(deck, x); if (z - y > 10) e.line({ pts: path([x, y, x, z]), width: clamp(w * 0.009, 3, 5), color: ink, alpha: 0.85 * im, role: 'detail', object: i }) }
  e.fill({ paths: [path(band(deck, t * 1.2))], color: tone(e, c, 0.2), color2: tone(e, c, -0.4), grad: [deck[0]!, 0, deck[n * 2]!, 0], mat: Material.wood, detail: 0.7, flow: { mode: 'contour', force: 0.9 } })
  e.fill({ paths: [path(band(arch, t))], color: tone(e, c, 0.7), color2: tone(e, c, -0.3), grad: [arch[0]!, 0, arch[n * 2]!, 0], mat: Material.wood, detail: 0.7, flow: { mode: 'contour', force: 0.9 } })
  for (const s of [-1, 1]) { e.line({ pts: path(shift(arch, 0, (s * t) / 2)), width: line * 0.85, color: ink, object: i }); e.line({ pts: path(shift(deck, 0, s * t * 0.6)), width: line * (s > 0 ? 1.1 : 0.8), color: ink, object: i }) }
  banks(e, i, bow[0]!, bow[n * 2]!, foot, w, r)
  rest(e, o, i, c, (k) => used.has(k), { moved: (k) => carry.some((p) => p.ks.includes(k)) })
}

/** Joints between stones wherever `at` finds stone. */
function joints(e: Easel, i: number, c: RGB, r: (k: number) => number, at: (u: number, v: number) => [number, number] | null, w: number, im: number) {
  for (let k = 0; k < 9; k++) { const p = at(0.05 + 0.9 * r(400 + k), 0.15 + 0.7 * r(420 + k)); if (!p) continue; const l = clamp(w * 0.03, 8, 20); e.line({ pts: path([p[0] - l / 2, p[1], p[0] + l / 2, p[1], p[0] + l / 2, p[1] + l * 0.45]), width: 2.8, color: tone(e, c, -0.9), alpha: 0.55 * im, role: 'detail', object: i }) }
}

/** Earth and green heaped against both ends. */
function banks(e: Easel, i: number, xa: number, xb: number, foot: number, w: number, r: (k: number) => number) {
  const g = arrive(e, 0.3, 0.75)
  if (g < 0.03 || e.scene.mood !== 'landscape' || foot < e.ground.y) return
  for (const [x, s] of [[xa, -1], [xb, 1]] as const) {
    const a = w * (0.1 + 0.05 * r(440 + s)), h = clamp(w * 0.055, 8, 32) * g, leaf = e.role('foliage'), y = foot + 4
    e.fill({ paths: [curve([x + s * a * 1.1, y, x - s * a * 0.55, y, x - s * a * 0.4, y - h * 0.7, x, y - h * 1.15, x + s * a * 0.45, y - h * 0.8, x + s * a * 0.9, y - h * 0.45], true, 3)], color: tone(e, leaf, 0.25), color2: tone(e, leaf, -0.8), grad: [x, y - h, x, y], mat: Material.foliage, bulge: 0.6, detail: 0.65 })
  }
}

/* ------------------------------------------------------------------ fence */

interface Picket { x: number; top: number; low: number; w: number; lean: number; tip: 'point' | 'round' | 'flat' }

/** How far the middle of a board's top stands above its corners. */
function crownOf(p: ArrayLike<number>, b: Box): number {
  let l = b.y + b.h, r = l
  for (let k = 0; k < p.length; k += 2) { const u = (p[k]! - b.x) / Math.max(1, b.w); if (u < 0.16) l = Math.min(l, p[k + 1]!); else if (u > 0.84) r = Math.min(r, p[k + 1]!) }
  return Math.min(Math.min(l, r) - b.y + Math.abs(l - r) * 0.35, b.w * 1.2)
}

/** Boards with a grain and a bevel, on two rails, one or two of them gone crooked. */
export function fence(e: Easel, o: SceneObject, i: number) {
  const P = o.parts, b = o.box, r = dice(e, o), im = arrive(e, 0.05, 0.5), strokes = o.strokes.map((k) => ({ k, s: e.scene.strokes[k]! })).filter(({ s }) => s.thin), used = new Set<number>(), foot = b.y + b.h
  const c = o.tint ? e.tinted(o.tint) : mix(e.role('wood'), e.role('snow'), 0.42), right = lamp(e).side < 0
  const rails: number[][] = [], pickets: Picket[] = []
  // a rail of a few points is a mistake of the finder's
  if (P.rails) for (let k = 0; k + 3 < P.rails.length && rails.length < MOST.rails; k += 4) if (Math.abs(P.rails[k + 2]! - P.rails[k]!) > b.w * 0.12) rails.push(P.rails.slice(k, k + 4))
  const held = (s: CleanStroke) => strokes.filter(({ s: q }) => q !== s && q.box.h > s.box.h * 2 && q.box.w < q.box.h * 0.6 && q.box.x > s.box.x - 6 && q.box.x + q.box.w < s.box.x + s.box.w + 6 && q.box.y < s.box.y + s.box.h && q.box.y + q.box.h > s.box.y + s.box.h).length > 2
  const flat = strokes.filter(({ s }) => s.box.w > b.w * 0.4 && s.box.h < Math.max(s.box.w * 0.3, 12) && !s.closed && (turnsOf(s.pts, b.h * 0.12) < 2 || (s.box.h < b.h * 0.3 && held(s))))
  if (!rails.length) for (const { k, s } of flat.slice(0, MOST.rails)) { rails.push(across(ends(s), s.box.x, s.box.x + s.box.w, 8)); used.add(k) }
  else for (const { k } of flat) used.add(k)
  // a long flat loop across the boards is a plank drawn by its outline
  const planks = strokes.filter(({ k, s }) => !used.has(k) && s.closed && s.box.w > b.w * 0.55 && s.box.h < s.box.w * 0.16 && s.box.h < b.h * 0.4 && strokes.length > 2)
  for (const { k, s } of planks) {
    const [hi, lo] = profile([[...s.pts, s.pts[0]!, s.pts[1]!]], s.box.x, s.box.x + s.box.w, 8), mid = hi.map((v, j) => (j % 2 ? (v + lo[j]!) / 2 : v))
    if (rails.length < MOST.rails && !rails.some((p) => Math.abs(yAt(p, s.box.x + s.box.w / 2) - yAt(mid, s.box.x + s.box.w / 2)) < s.box.h * 0.5 + 6)) { rails.push(mid); used.add(k) }
  }
  // a run of points drawn in one line, or boards drawn one by one
  const rest_ = strokes.filter(({ k }) => !used.has(k))
  {
    // two slants that meet, or one that leans on a post, are the point of a broad board
    const slant = rest_.filter(({ s }) => !s.closed && s.box.w > b.w * 0.07 && s.box.w < b.w * 0.4 && s.box.h < b.h * 0.42 && s.box.h > s.box.w * 0.25 && s.box.y < b.y + b.h * 0.4 && straight(s) > 0.86).map(({ k, s }) => { const p = s.pts, m = p.length, t = p[1]! < p[m - 1]! ? 0 : m - 2, l = m - 2 - t; return { k, x: p[t]!, y: p[t + 1]!, fx: p[l]!, fy: p[l + 1]! } }), legs = rest_.filter(({ s }) => s.box.h > b.h * 0.42 && s.box.w < b.w * 0.2).map(({ k, s }) => { const p = s.pts, m = p.length, t = p[1]! < p[m - 1]! ? 0 : m - 2; return { k, x: p[t]!, y: p[t + 1]!, mid: s.box.x + s.box.w / 2 } })
    for (const p of slant) {
      if (used.has(p.k) || pickets.length >= MOST.boards) continue
      const way = Math.sign(p.fx - p.x), q = slant.find((q) => q !== p && !used.has(q.k) && Math.sign(q.fx - q.x) === -way && Math.abs(q.x - p.x) < b.w * 0.08 && Math.abs(q.y - p.y) < b.h * 0.1), leg = q ? null : legs.find((l) => (l.mid - p.x) * way < b.w * 0.02 && Math.abs(l.x - p.x) < b.w * 0.1 && Math.abs(l.y - p.y) < b.h * 0.09)
      if (!q && !leg) continue
      const z = q ? q.fx : leg!.mid
      pickets.push({ x: (p.fx + z) / 2, top: Math.min(p.y, q?.y ?? 1e9), low: foot, w: Math.abs(p.fx - z), lean: 0, tip: 'point' })
      used.add(p.k); if (q) used.add(q.k)
      for (const l of legs) if (l === leg || [p.fx, z].some((x) => Math.abs(l.mid - x) < b.w * 0.07)) used.add(l.k)
    }
    // roofs of boards: one running line of points, or little carets; the uprights next to them are the edges of those boards
    for (const { k, s } of rest_) {
      const long = s.box.w > b.w * 0.4
      if (used.has(k) || pickets.length >= MOST.boards) continue
      if (!long && (s.box.h > b.h * 0.42 || s.box.w < b.w * 0.07 || s.box.y > b.y + b.h * 0.4 || s.closed)) continue
      const t = highs(ends(s), Math.min(b.h * 0.06, s.box.h * 0.3)).sort((p, q) => p[0] - q[0])
      if (t.length < (long ? 2 : 1)) continue
      const half = t.length > 1 ? (t[t.length - 1]![0] - t[0]![0]) / (t.length - 1) / 2 : s.box.w / 2
      used.add(k)
      for (const [x, y] of t.slice(0, MOST.boards - pickets.length)) pickets.push({ x, top: y, low: foot, w: half * 1.45, lean: 0, tip: 'point' })
    }
    const roofed = new Set(pickets)
    for (const { k, s } of rest_) {
      if (used.has(k) || s.box.h < b.h * 0.24 || s.box.w > b.w * 0.4) continue
      const near = pickets.find((q) => Math.abs(q.x - s.box.x - s.box.w / 2) < Math.max(q.w * (roofed.has(q) && s.box.w < q.w * 0.7 ? 0.95 : 0.6), 8))
      if (near) { near.low = Math.max(near.low, s.box.y + s.box.h); used.add(k); continue }
      if (pickets.length >= MOST.boards) continue
      const wide = s.box.w > s.box.h * 0.12 && straight(s) < 0.9, p = s.pts, m = p.length, crown = crownOf(p, s.box), a = p[1]! < p[m - 1]! ? [p[0]!, p[m - 2]!] : [p[m - 2]!, p[0]!]
      pickets.push({ x: s.box.x + s.box.w / 2, top: s.box.y, low: s.box.y + s.box.h, w: wide ? s.box.w : 0, lean: wide ? 0 : a[0]! - a[1]!, tip: wide ? (crown > s.box.w * 0.18 ? (holdsQuad(p) < 0.84 ? 'round' : 'point') : 'flat') : 'point' })
      used.add(k)
    }
  }
  // nothing of that kind: then what the finder calls posts
  if (pickets.length < 2) for (const q of four(P.posts).slice(0, MOST.boards)) if (!pickets.some((t) => Math.abs(t.x - q.x - q.w / 2) < Math.max(8, q.w * 0.6))) pickets.push({ x: q.x + q.w / 2, top: q.y, low: q.y + q.h, w: q.w > q.h * 0.12 ? q.w : 0, lean: 0, tip: 'point' })
  for (const q of pickets) if (q.w) for (const { k, s } of rest_) { const x = s.box.x + s.box.w / 2; if (!used.has(k) && s.box.h > s.box.w * 2 && Math.abs(x - q.x) < q.w * 0.7) used.add(k) }
  pickets.sort((p, q) => p.x - q.x)
  // short lines between two boards hold them together
  if (pickets.length > 1) for (const { k, s } of rest_) {
    if (rails.length >= MOST.rails * 2) break
    if (used.has(k) || s.closed || s.box.h > s.box.w * 0.4 || s.box.w < b.w * 0.06 || s.box.w > b.w * 0.4) continue
    const x = s.box.x + s.box.w / 2, y = s.box.y + s.box.h / 2, z = pickets.find((q) => q.x > x), a = pickets.slice().reverse().find((q) => q.x <= x)
    if (a && z && y > Math.min(a.top, z.top)) { rails.push([a.x, y, (a.x + z.x) / 2, y, z.x, y]); used.add(k) }
  }
  // boards of one fence are cut alike
  const cuts = pickets.filter((q) => q.w).map((q) => q.tip), cut = (['round', 'flat', 'point'] as const).reduce((a, t) => (cuts.filter((c) => c === t).length > cuts.filter((c) => c === a).length ? t : a), 'point')
  for (const q of pickets) q.tip = cut
  // loose slants above the posts are the points of their boards
  if (pickets.length > 1) for (const { k, s } of rest_) {
    if (used.has(k) || s.closed || s.box.h > b.h * 0.42 || s.box.w > b.w * 0.4) continue
    const x = s.box.x + s.box.w / 2, near = pickets.reduce((a, q) => (Math.abs(q.x - x) < Math.abs(a.x - x) ? q : a))
    if (s.box.y + s.box.h > near.top + (near.low - near.top) * 0.3 || Math.abs(near.x - x) > b.w * 0.16) continue
    near.top = Math.min(near.top, s.box.y + s.box.h * 0.3); used.add(k)
  }
  // where a rail runs on with nothing to hold it, posts go in
  if (pickets.length > 2) {
    const steps = pickets.slice(1).map((q, k) => q.x - pickets[k]!.x).sort((p, q) => p - q), step = Math.max(14, steps[Math.floor(steps.length / 2)]!), mid = pickets[Math.floor(pickets.length / 2)]!, more: Picket[] = [], fill = (a: number, z: number) => { const n = Math.floor((z - a) / step - 0.4); for (let k = 1; k <= n && im > 0.2; k++) more.push({ ...mid, x: a + ((z - a) * k) / (n + 0.6), lean: 0, w: mid.w }) }
    for (const p of rails) { const l = p[0]!, z = p[p.length - 2]!; if (pickets[0]!.x - l > step * 1.8 && !more.length) fill(l - step * 0.4, pickets[0]!.x); if (z - pickets[pickets.length - 1]!.x > step * 1.8 && !more.length) fill(pickets[pickets.length - 1]!.x, z + step * 0.4) }
    pickets.push(...more.slice(0, 14)); pickets.sort((p, q) => p.x - q.x)
  }
  // boards nobody drew fill the rails
  if (pickets.length < 2) { const n = clamp(Math.round(b.w / clamp(b.h * 0.42, 22, 60)), 3, 12); pickets.length = 0; for (let k = 0; k < n; k++) pickets.push({ x: lerp(b.x, b.x + b.w, (k + 0.5) / n), top: b.y, low: foot, w: 0, lean: 0, tip: 'point' }) }
  const gap = (pickets[pickets.length - 1]!.x - pickets[0]!.x) / Math.max(1, pickets.length - 1), own = clamp(gap * 0.42, 5, Math.max(8, b.h * 0.2)), tops = pickets.map((q) => q.top).sort((p, q) => p - q), H = Math.max(10, foot - tops[Math.floor(tops.length / 2)]!)
  for (const q of pickets) {
    if (!q.w) q.w = own * (0.6 + 0.4 * im); else q.w = Math.min(q.w, gap > 1 ? gap * 0.86 : q.w)
    // the ground is level, whatever the pencil did
    q.low = lerp(q.low, foot + (r(Math.round(q.x) % 50) - 0.5) * H * 0.04, 0.75 * im); q.lean *= 1 - 0.4 * im
  }
  const g = arrive(e, 0.1, 0.45), x0 = pickets[0]!.x - own, x1 = pickets[pickets.length - 1]!.x + own
  if (!rails.length && g > 0.02) for (const v of H > 60 ? [0.3, 0.7] : [0.45]) { const y = foot - H * (1 - v); rails.push([x0, y + (r(500) - 0.5) * H * 0.05, (x0 + x1) / 2, y + H * 0.012, x1, y + (r(501) - 0.5) * H * 0.05]) }
  const invented = !strokes.some(({ k }) => flat.some((f) => f.k === k)) && !P.rails && !planks.length ? g : 1, line = clamp(Math.min(H * 0.045, own * 0.42), 2.8, 5.5), ink = e.look.contour(c, e.scene.night), t = clamp(H * 0.09, 5, 16), fine = pickets.length <= 16
  floorShadow(e, path([x0, foot, x0, foot - H * 0.92, x1, foot - H * 0.92, x1, foot]), foot, 0.55 * im)
  // rails somebody drew across the boards lie on them, with a shadow under each; those we add are behind
  const front = !!P.rails || planks.length > 0 || strokes.some(({ k }) => flat.some((f) => f.k === k)), bars = () => {
    for (const p of rails) {
      const q = band(p, t), n = p.length / 2, side = (d: number) => e.line({ pts: path(shift(p, 0, d)), width: line * 0.85, color: ink, alpha: invented, object: i })
      e.fill({ paths: [path(q)], color: come(e.behind(p[1]!), tone(e, c, front ? 0.85 : -0.35), invented), color2: come(e.behind(p[1]!), tone(e, c, front ? 0.35 : -0.6), invented), grad: [p[0]!, p[1]!, p[n * 2 - 2]!, p[n * 2 - 1]!], mat: Material.wood, detail: 0.85, flow: { mode: 'contour', force: 0.9 } })
      side(-t / 2); side(t / 2)
    }
    if (front && t > 5.5 && rails.length) e.fill({ paths: rails.map((p) => path(band(shift(p, 0, t * 0.62), t * 0.42))), color: tone(e, c, -0.95), mat: Material.wood, detail: 0.85, flow: { mode: 'contour', force: 0.9 } })
  }
  if (!front) bars()
  for (const [k, q] of pickets.entries()) {
    const h = q.low - q.top, w = q.w * (1 + 0.08 * (r(520 + k) - 0.5)), a = q.x + q.lean / 2, z = q.x - q.lean / 2, hang = (r(540 + k) - 0.5) * w * 0.3 * im, rise = Math.min(w * 0.62, h * 0.2) * (q.tip === 'flat' ? 0 : 1), y = q.top, up = 0.9 + 0.2 * r(560 + k)
    const head = q.tip === 'round' ? [a - w / 2 + hang, y + rise, a - w * 0.36 + hang, y + rise * 0.3, a + hang, y, a + w * 0.36 + hang, y + rise * 0.3, a + w / 2 + hang, y + rise] : [a - w / 2 + hang, y + rise * up, a + hang, y, a + w / 2 + hang, y + rise * up]
    const shape = [...head, z + w / 2, q.low, z - w / 2, q.low], lit = tone(e, c, 0.45 + 0.35 * (r(580 + k) - 0.5)), dark = tone(e, c, -0.3)
    e.fill({ paths: [path(shape)], color: right ? lit : dark, color2: right ? dark : lit, grad: [q.x - w / 2, 0, q.x + w / 2, 0], mat: Material.wood, bulge: 0.15, detail: 0.85, flow: { mode: 'angle', at: [Math.PI / 2 + (a - z) / Math.max(1, h)], force: 0.9 } })
    // the edge turned from the light has thickness; a grain line runs down some boards
    const s = right ? 1 : -1, m = head.length
    e.line({ pts: path([z - w / 2, q.low, ...head, z + w / 2, q.low]), width: line, color: ink, object: i })
    if (fine && w > 11 && im > 0.1) { e.line({ pts: path([(right ? head[m - 2]! : head[0]!) - s * line * 0.9, y + rise * 1.2, z + (s * w) / 2 - s * line * 0.9, q.low - 2]), width: line * 1.1, color: tone(e, c, -0.8), alpha: 0.85 * im, role: 'detail', object: i }); if (r(600 + k) < 0.6) { const u = (r(620 + k) - 0.5) * w * 0.4; e.line({ pts: path([a + u, y + h * (0.3 + 0.2 * r(640 + k)), z + u, y + h * (0.6 + 0.3 * r(660 + k))]), width: 2.6, color: tone(e, c, -0.6), alpha: 0.6 * im, role: 'detail', object: i }) } }
  }
  if (front) bars()
  // nails where board and rail meet
  if (gap > 26) for (const p of rails) for (const q of pickets) { if (q.x < p[0]! - own || q.x > p[p.length - 2]! + own) continue; const y = yAt(p, q.x); e.line({ pts: path([q.x - 1, y, q.x + 1, y + 1]), width: 3, color: ink, alpha: 0.8 * im * invented, role: 'detail', object: i }) }
  footing(e, i, [x0, foot - H, x1, foot - H, x1, foot, x0, foot], null, (x1 - x0) * 0.72, H * 1.1, right, null, r)
  rest(e, o, i, c, (k) => used.has(k))
}
