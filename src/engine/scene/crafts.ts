/** Part finders for things people make: buildings, whatever carries them about, and what stands on a table. */
import { apex, bands, bySize, disc, found, longest, madeOf, outer, pieces, rect, roundish, span, type Finder, type Found } from './find.ts'
import { holds, isPeak, isQuad, isTri, midX, midY, rdp, type Geo } from './geom.ts'
import { biggest, type Group } from './group.ts'

const house: Finder = (g) => {
  const all = pieces(g), body = bySize(all.filter((k) => (isQuad(k) || (k.closed && k.quadR > 0.72 && k.triR < 0.66)) && k.gap < 0.42 && k.w > 0.3 * g.w && k.h > 0.22 * g.h && midY(k) > g.cy))[0]
  const roofs = all.filter((k) => k !== body && (isPeak(k) || (isTri(k) && k.gap < 0.47 && k.solid > 0.7)) && k.w > 0.35 * g.w && midY(k) < g.cy + 0.12 * g.h && k.h < 0.8 * g.h)
  if (body) {
    const r = roofs.find((r) => Math.abs(r.box[3] - body.box[1]) < 0.22 * g.h && Math.abs(midX(r) - midX(body)) < 0.3 * Math.max(r.w, body.w) && r.w > 0.5 * body.w && r.w < 2.1 * body.w)
    if (r) return rooms(g, 1, rect(body), apex(r), [body], [r])
    const lines = g.m.filter((k) => !madeOf(body, k) && k.straight > 0.85 && k.box[3] < body.box[1] + 0.2 * g.h && k.h > 0.1 * g.h && k.w > 0.12 * g.w)
    if (lines.length >= 2) return rooms(g, 0.8, rect(body), apex(lines.reduce((a, b) => (b.box[1] < a.box[1] ? b : a))), [body], lines)
  }
  const up = g.m.filter((k) => k.h > 1.5 * k.w && k.straight > 0.85 && k.h > 0.3 * g.h && midY(k) > g.cy), roof = roofs[0]
  if (roof && up.length >= 2) { const x0 = Math.min(...up.map(midX)), x1 = Math.max(...up.map(midX)); return rooms(g, 0.8, [x0, roof.box[3], x1 - x0, g.box[3] - roof.box[3]], apex(roof), up, [roof]) }
  // one running line round the whole front
  const k = longest(g), one = k.diag > 0.7 * g.diag ? gabled(k) : null
  if (!one) return null
  const [x0, y, w] = one.wall as [number, number, number, number]
  // the line between wall and roof, drawn afterwards
  const eaves = g.m.filter((v) => v !== k && v.w > 0.6 * w && v.h < 0.25 * k.h && v.straight > 0.85 && Math.abs(midY(v) - y) < 0.2 * k.h && v.box[0] > x0 - 0.2 * w)
  const f = rooms(g, 0.8, one.wall, one.peak, [k, ...eaves], [])
  // on its own the shape could be a pencil or a tag; with a door, or windows, it is a house
  if (f.parts.door || (f.parts.windows && (f.parts.windows.length > 4 || barred(g, k)))) f.fit = 1
  return f
}

/** Two straight walls on one floor, and between their tops a line that climbs to a peak and comes down again. */
function gabled(k: Geo): { wall: number[]; peak: [number, number] } | null {
  if (!k.closed && k.gap > 0.34) return null
  const v = rdp(k.x, k.y, 0, k.n - 1, 0.03 * k.diag), n = v.length, sides: { x: number; top: number; foot: number }[] = []
  for (let i = 0; i < n; i++) {
    const a = v[i]!, b = v[(i + 1) % n]!, dx = Math.abs(k.x[b]! - k.x[a]!), dy = Math.abs(k.y[b]! - k.y[a]!)
    if (i === n - 1 && !k.closed) break
    if (dx > 0.3 * dy || dy < 0.12 * k.h) continue
    const x = (k.x[a]! + k.x[b]!) / 2, top = Math.min(k.y[a]!, k.y[b]!), foot = Math.max(k.y[a]!, k.y[b]!), near = sides.find((q) => Math.abs(q.x - x) < 0.14 * k.w)
    if (near) { near.top = Math.min(near.top, top); near.foot = Math.max(near.foot, foot) } else sides.push({ x, top, foot })
  }
  const l = sides.find((q) => q.x < k.box[0] + 0.2 * k.w && q.foot - q.top > 0.28 * k.h), r = sides.find((q) => q.x > k.box[2] - 0.2 * k.w && q.foot - q.top > 0.28 * k.h), p = apex(k)
  if (!l || !r || Math.min(l.foot, r.foot) < k.box[3] - 0.16 * k.h) return null
  const eaves = (l.top + r.top) / 2, up = eaves - p[1]
  if (up < 0.1 * k.h || p[1] > Math.min(l.top, r.top) - 0.05 * k.h || p[0] < l.x + 0.12 * k.w || p[0] > r.x - 0.12 * k.w) return null
  // both slopes run straight from the wall to the peak: a bottle and a pear do not
  for (let i = 0; i < k.n; i++) {
    if (k.y[i]! > Math.max(l.top, r.top) || k.x[i]! < l.x || k.x[i]! > r.x) continue
    const [ax, ay] = k.x[i]! < p[0] ? [l.x, l.top] : [r.x, r.top], t = (k.x[i]! - ax) / (p[0] - ax || 1)
    if (Math.abs(k.y[i]! - (ay + (p[1] - ay) * t)) > 0.13 * k.h + 0.2 * up) return null
  }
  return { wall: [l.x, eaves, r.x - l.x, k.box[3] - eaves], peak: p }
}

/** A window with bars in it. */
const barred = (g: Group, wall: Geo) => g.loops.some((w) => w !== wall && !madeOf(wall, w) && w.diag < 0.5 * wall.diag && g.m.some((k) => !madeOf(w, k) && !k.closed && k.straight > 0.9 && k.diag < 1.8 * w.diag && holds(w, midX(k), midY(k))))

/** A door stands on the floor; whatever else is a box inside the wall is a window. */
function rooms(g: Group, fit: number, wall: number[], peak: number[], walls: Geo[], roof: Geo[]): Found {
  const [x, y, w, h] = wall as [number, number, number, number], shell = new Set([...walls, ...roof].flatMap((v) => v.of ?? [v])), inner: Geo[] = [], door: Geo[] = [], panes: Geo[] = []
  for (const k of pieces(g)) {
    if ((k.of ?? [k]).some((s) => shell.has(s))) continue
    if (k.box[0] > x - 0.04 * w && k.box[2] < x + 1.04 * w && k.box[1] > peak[1]! && k.box[3] < y + 1.08 * h && k.w < 0.7 * w && k.diag > 0.08 * w) inner.push(k)
  }
  inner.sort((a, b) => b.w * b.h - a.w * a.h)
  const inside = (k: Geo, v: Geo) => k.box[0] > v.box[0] - 0.03 * w && k.box[2] < v.box[2] + 0.03 * w && k.box[1] > v.box[1] - 0.03 * h && k.box[3] < v.box[3] + 0.03 * h
  for (const k of inner) {
    if ([...door, ...panes].some((v) => inside(k, v))) continue // bars, a knob
    const box = k.closed || (k.hullA > 0.55 * k.w * k.h && k.w > 0.06 * w)
    if (box && !door.length && k.box[3] > y + 0.86 * h && k.h > 0.8 * k.w && midY(k) > y + 0.35 * h) door.push(k)
    else if (k.closed) panes.push(k)
  }
  // bars that stick out of their window a little
  const small = (v: Geo) => g.m.filter((k) => k !== v && !shell.has(k) && (inside(k, v) || (!k.closed && holds(v, midX(k), midY(k)) && k.diag < 1.6 * v.diag))), rest = g.m.filter((k) => !shell.has(k) && !inner.some((v) => madeOf(v, k)))
  const chimney = pieces(g).filter((k) => !(k.of ?? [k]).some((s) => shell.has(s) || inner.includes(s)) && k.w < 0.4 * w && k.h > 0.6 * k.w && k.hullA > 0.35 * k.w * k.h && k.gap < 0.6 && midX(k) > x - 0.1 * w && midX(k) < x + 1.1 * w && k.box[3] < y + 0.05 * h && k.box[1] < peak[1]! + 0.6 * (y - peak[1]!)).sort((a, b) => b.hullA - a.hullA)[0]
  const smoke = chimney ? rest.filter((k) => !madeOf(chimney, k) && k.box[3] < chimney.box[1] + 0.3 * chimney.h && Math.abs(midX(k) - midX(chimney)) < 0.6 * w) : []
  // the far side of a house seen from its corner
  const side = rest.filter((k) => !(chimney && madeOf(chimney, k)) && !smoke.includes(k) && k.diag > 0.3 * g.diag && k.box[0] < x + 1.1 * w && k.box[2] > x - 0.1 * w)
  const parts: Record<string, number[]> = { wall, peak }, d = door[0]
  if (d) parts.door = [d.box[0], d.box[1], d.w, y + h - d.box[1]]
  if (panes.length) parts.windows = panes.slice(0, 12).flatMap(rect)
  if (chimney) parts.chimney = rect(chimney)
  return found(fit, null, parts, ['roof', roof], ['wall', walls], ['door', door.flatMap((v) => [v, ...small(v)])], ['window', panes.flatMap((v) => [v, ...small(v)])], ['chimney', chimney ? [chimney] : []], ['smoke', smoke], ['side', side])
}

/** Teeth along the top of a wall: up, across, down, across, at two steady levels. Counts the level pieces: 5 make three teeth. */
export function teeth(k: Geo): number {
  if (k.n < 24 || k.straight > 0.97) return 0
  const v = rdp(k.x, k.y, 0, k.n - 1, 0.022 * k.diag), flat: { y: number; w: number; up: number }[] = []
  let up = 0
  for (let i = 1; i < v.length; i++) {
    const a = v[i - 1]!, b = v[i]!, dx = k.x[b]! - k.x[a]!, dy = k.y[b]! - k.y[a]!, y = (k.y[a]! + k.y[b]!) / 2
    if (Math.abs(dy) > 1.5 * Math.abs(dx)) { up -= dy; continue }
    const last = flat[flat.length - 1]
    if (last && Math.abs(up) < 0.012 * k.diag) { last.y = (last.y * last.w + y * Math.abs(dx)) / (last.w + Math.abs(dx) || 1); last.w += Math.abs(dx) } else flat.push({ y, w: Math.abs(dx), up })
    up = 0
  }
  let best = 0, run = 1
  for (let i = 1; i < flat.length; i++) {
    const h = Math.abs(flat[i]!.y - flat[i - 1]!.y), turned = i < 2 || flat[i]!.up * flat[i - 1]!.up < 0
    const ok = flat[i]!.w < 0.36 * k.w && h > 0.018 * k.diag && h < 0.5 * k.diag && turned && (run < 2 || Math.abs(flat[i]!.y - flat[i - 2]!.y) < 0.5 * h)
    run = ok ? run + 1 : 1
    if (run > best) best = run
  }
  return best > 2 ? best : 0
}

/** Where the height of a stroke turns, small wobbles left out: first and last sample included. */
function turns(k: Geo, lim: number): number[] {
  const out = [0]
  let dir = 0, e = 0
  for (let i = 1; i < k.n; i++) {
    const d = k.y[i]! - k.y[e]!
    if (dir ? d * dir > 0 : Math.abs(d) > lim) { dir ||= Math.sign(d); e = i } else if (dir && Math.abs(d) > lim) { out.push(e); dir = -dir; e = i }
  }
  if (e) out.push(e)
  return out
}

/** A row of battlements: how many levels it steps through, from where to where, how high its tops are and how deep the gaps. */
export interface Crest { n: number; x0: number; x1: number; top: number; low: number }

/**
 * A wobbly hand rounds battlements off, but they stay small steps of one size along the top, up and down again, next to a side
 * that goes straight down. Waves and mountains have the steps without the side, fingers are longer, clouds have no straight side.
 */
export function crests(k: Geo): Crest[] {
  if (k.n < 24 || k.straight > 0.97 || k.cross > 1) return []
  const t = turns(k, 0.02 * k.diag), out: Crest[] = [], X = (j: number) => k.x[t[j]!]!, Y = (j: number) => k.y[t[j]!]!, last = t.length - 1
  /** how far the pen drops, straight and close to upright, from one turn to the next */
  const side = (i: number, j: number) => {
    if (j < 0 || j > last) return 0
    const dy = Y(j) - Y(i), dx = Math.abs(X(j) - X(i))
    let len = 0
    for (let q = Math.min(t[i]!, t[j]!) + 1; q <= Math.max(t[i]!, t[j]!); q++) len += Math.hypot(k.x[q]! - k.x[q - 1]!, k.y[q]! - k.y[q - 1]!)
    return dy > 0 && dx < 0.4 * dy && Math.hypot(dx, dy) > 0.9 * len ? dy : 0
  }
  let firm = false
  for (let a = 0; a < last - 1;) {
    const way = Math.sign(X(a + 2) - X(a))
    let b = a, sum = 0, top = Infinity, low = -Infinity
    for (; b < last; b++) {
      const h = Math.abs(Y(b + 1) - Y(b)), mean = b > a ? sum / (b - a) : h, run = X(b + 1) - X(b), t0 = Math.min(top, Y(b), Y(b + 1)), l0 = Math.max(low, Y(b), Y(b + 1))
      if (h > 0.14 * k.diag || h > 2.4 * mean || h < 0.42 * mean || run * way < -0.03 * k.w || Math.abs(run) > 0.42 * k.w || l0 - t0 > 2.1 * Math.max(mean, 0.7 * h)) break
      if (b > a && Math.abs(Y(b + 1) - Y(b - 1)) > 0.75 * Math.max(mean, h)) break
      sum += h; top = t0; low = l0
    }
    if (b - a < 2) { a++; continue }
    const xs: number[] = []
    for (let i = a; i <= b; i++) xs.push(X(i))
    out.push({ n: b - a + 1, x0: Math.min(...xs), x1: Math.max(...xs), top, low })
    if (top < k.box[1] + 0.45 * k.h && Math.max(side(a, a - 1), side(b, b + 1)) > Math.max((1.7 * sum) / (b - a), 0.3 * k.h)) firm = true
    a = b
  }
  return firm ? out : []
}

const castle: Finder = (g) => {
  const crest = new Map(g.m.filter((k) => k.w > 0.1 * g.w).map((k) => [k, crests(k)] as const).filter(([, c]) => c.length)), rows = [...crest.values()].flat()
  const top = g.m.filter((k) => k.w > 0.12 * g.w && (teeth(k) >= 3 || crest.get(k)?.some((c) => c.n >= 5))), crown = Math.max(0, ...top.map(teeth), ...rows.map((c) => c.n)), all = pieces(g)
  const wall = biggest(all.filter((k) => k.w > 0.42 * g.w && k.hullA > 0.18 * g.w * g.h && k.h < 0.95 * g.h && midY(k) > g.cy - 0.1 * g.h)), roof = wall ? wall.box[1] : g.cy, foot = wall ? wall.box[3] : g.box[3]
  const part = (k: Geo) => !(wall && (k === wall || madeOf(wall, k) || k.of?.some((s) => madeOf(wall, s))))
  // narrow blocks that rise above the wall or stand at its ends
  const boxy = all.filter((k) => part(k) && k.w < 0.46 * g.w && k.h > 0.3 * g.h && k.h > 1.1 * k.w && (k.closed || k.gap < 0.42) && k.quadR > 0.72 && k.box[3] > g.cy)
  const tower = boxy.filter((k) => k.box[1] < roof - 0.04 * g.h || (wall && (midX(k) < wall.box[0] + 0.14 * wall.w || midX(k) > wall.box[2] - 0.14 * wall.w))).filter((k, _, l) => !l.some((o) => o !== k && o.of?.includes(k)))
  // a pole on a tower with a cloth to one side of it
  const high = Math.min(roof, ...tower.map((t) => t.box[1])), pole = g.m.filter((k) => k.h > 5 * k.w && k.straight > 0.95 && k.box[3] < high + 0.1 * g.h && k.box[1] < high - 0.03 * g.h && k.h < 0.45 * g.h)
  const cloth = g.m.filter((k) => !pole.includes(k) && pole.some((q) => Math.min(Math.abs(k.box[0] - midX(q)), Math.abs(k.box[2] - midX(q))) < 0.05 * g.w && midY(k) < midY(q) + 0.1 * q.h && k.box[1] > q.box[1] - 0.3 * q.h && k.diag < 1.2 * q.h)), flown = (k: Geo) => [...pole, ...cloth].some((f) => madeOf(k, f))
  const roofs = all.filter((k) => part(k) && !tower.includes(k) && !flown(k) && (isTri(k) || isPeak(k)) && k.w < 0.5 * g.w && k.w > 0.08 * g.w && k.box[3] < roof + 0.12 * g.h && midY(k) < g.cy)
  const capped = tower.filter((t) => roofs.some((r) => Math.abs(midX(r) - midX(t)) < 0.4 * t.w + 0.03 * g.w && Math.abs(r.box[3] - t.box[1]) < 0.12 * g.h)), wide = tower.length ? Math.max(...tower.map(midX)) - Math.min(...tower.map(midX)) : 0
  // the way in: an opening on the ground, somewhere in the middle
  const gate = all.filter((k) => part(k) && !tower.includes(k) && k.box[3] > foot - 0.12 * g.h && k.box[1] > roof + 0.06 * g.h && k.w < 0.42 * g.w && k.w > 0.05 * g.w && k.h > 0.1 * g.h && Math.abs(midX(k) - g.cx) < 0.3 * g.w && (isPeak(k) || k.closed || k.gap < 0.42)).sort((a, b) => b.hullA - a.hullA)[0]
  const planks = gate ? g.m.filter((k) => !madeOf(gate, k) && holds(gate, midX(k), midY(k))) : [], windows = g.loops.filter((k) => part(k) && !tower.includes(k) && k !== gate && !planks.includes(k) && !roofs.includes(k) && k.diag < 0.2 * g.diag && midY(k) > Math.min(roof, ...tower.map((t) => t.box[1])))
  const fit = crown >= 5 || (crown >= 3 && tower.length && gate) || (capped.length >= 2 && wide > 0.35 * g.w && g.w > 0.6 * g.h) || (wall && tower.length >= 2 && gate && wide > 0.6 * wall.w) ? 1 : crown >= 3 && (tower.length || gate || windows.length) ? 0.8 : crown >= 3 || roofs.length >= 3 ? 0.7 : tower.length >= 2 && wide > 0.4 * g.w && (gate || wall) ? 0.6 : 0.15
  const parts: Record<string, number[]> = {}
  if (tower.length) parts.towers = tower.sort((a, b) => midX(a) - midX(b)).flatMap((k) => [k.box[0], k.box[1], k.w, Math.max(k.box[3], foot) - k.box[1]])
  if (gate) parts.gate = parts.door = [gate.box[0], gate.box[1], gate.w, foot - gate.box[1]]
  if (windows.length) parts.windows = windows.slice(0, 12).flatMap(rect)
  if (wall) parts.wall = rect(wall)
  if (pole.length) parts.flags = pole.flatMap((k) => apex(k))
  if (pole.length) { const [a, b, c, d] = span([pole[0]!, ...cloth.filter((k) => Math.abs(midX(k) - midX(pole[0]!)) < 0.2 * g.w)]); parts.flag = [a, b, c - a, d - b] }
  const out = biggest(g.loops)
  return found(fit, out && out.hullA > 0.6 * g.w * g.h ? out : null, parts, ['tower', tower], ['roof', roofs], ['gate', gate ? [gate, ...planks] : []], ['window', windows], ['flag', [...pole, ...cloth]], ['wall', [...top, ...(wall ? [wall] : [])]])
}

const bow = (k: Geo) => !k.closed && k.w > 1.1 * k.h && k.h > 0.12 * k.w && isPeak(k)

/** How high a line runs at one place along the way. */
function heightAt(k: Geo, x: number): number {
  let best = 0, d = Infinity
  for (let i = 0; i < k.n; i++) { const e = Math.abs(k.x[i]! - x); if (e < d) { d = e; best = i } }
  return k.y[best]!
}

const bridge: Finder = (g) => {
  const wide = pieces(g).filter((k) => !k.closed && k.w > 0.62 * g.w && k.h < 0.5 * k.w && !k.revX).sort((a, b) => midY(a) - midY(b)), level = wide.filter((k) => k.h < 0.16 * k.w)
  // posts stand on the deck and carry the rail
  const stands = (k: Geo) => g.m.filter((v) => v.h > 1.2 * v.w && v.h < 0.6 * k.w && !madeOf(k, v) && midX(v) > k.box[0] && midX(v) < k.box[2] && Math.abs(heightAt(k, midX(v)) - v.box[3]) < Math.max(10, 0.5 * v.h)).length
  const most = wide.length > 1 ? wide.map((k) => [stands(k), k] as const).sort((a, b) => b[0] - a[0])[0]! : null, deck = most && most[0] >= 3 ? most[1] : level[0] ?? wide[0]
  if (!deck) return null
  const rest = g.m.filter((k) => !madeOf(deck, k)), dy = midY(deck), arch = rest.filter((k) => (bow(k) || (!k.closed && k.revY >= 2 && k.w > 0.5 * g.w && k.h > 0.08 * g.w)) && k.w > 0.1 * g.w && k.box[3] > dy - 0.02 * g.h && k.box[3] > g.cy), tower = rest.filter((k) => k.h > 1.6 * k.w && k.box[1] < deck.box[1] - 0.14 * g.h && k.box[3] > dy - 0.05 * g.h && k.h > 0.35 * g.h)
  const post = rest.filter((k) => !tower.includes(k) && !arch.includes(k) && k.h > 1.2 * k.w && k.h < 0.95 * g.h), rail = rest.filter((k) => !tower.includes(k) && !arch.includes(k) && k.w > 0.62 * g.w && k.h < 0.5 * k.w), cable = rest.filter((k) => !post.includes(k) && !tower.includes(k) && !arch.includes(k) && !rail.includes(k) && tower.length && k.box[1] < dy && k.w > 0.1 * g.w)
  // slopes that lead up to the deck at either end
  const ramp = rest.filter((k) => ![...arch, ...tower, ...post, ...rail, ...cable].includes(k) && !k.closed && k.straight > 0.85 && k.w > 0.08 * g.w && Math.abs(k.box[1] - deck.box[3]) < 0.25 * g.h), flat = g.w > 1.25 * g.h
  const fit = !flat ? 0.2 : arch.length && level.length ? 1 : tower.length >= 2 && (cable.length || level.length) ? 1 : (rail.length || wide.length > 1) && post.length >= 3 ? 1 : arch.length >= 2 ? 0.7 : wide.length > 1 && post.length ? 0.6 : 0.2, way: number[] = []
  for (let i = 0; i <= 8; i++) { const q = Math.round((i / 8) * (deck.n - 1)), j = deck.x[0]! <= deck.x[deck.n - 1]! ? q : deck.n - 1 - q; way.push(deck.x[j]!, deck.y[j]!) }
  return found(fit, null, { deck: way, ...(arch.length ? { arches: arch.flatMap(rect) } : {}), ...(tower.length ? { towers: tower.flatMap(rect) } : {}) }, ['deck', [deck]], ['arch', arch], ['tower', tower], ['cable', cable], ['rail', rail], ['deck', ramp], ['post', post])
}

const fence: Finder = (g) => {
  const up = g.m.filter((k) => k.h > 1.4 * k.w && k.h > 0.4 * g.h), tall = up.map((k) => k.h).sort((a, b) => a - b)[up.length >> 1] ?? 0, post = up.filter((k) => k.h > 0.6 * tall && k.h < 1.6 * tall), rail = g.m.filter((k) => !k.closed && k.w > 0.45 * g.w && k.h < 0.3 * k.w && k.revY < 3 && midY(k) > g.box[1] + 0.08 * g.h && midY(k) < g.box[3] - 0.03 * g.h)
  // a row of pickets in one go
  const run = longest(g), comb = run.w > 0.8 * g.w ? Math.max(teeth(run), run.revY >> 1) : 0, xs = post.map(midX), spread = xs.length ? Math.max(...xs) - Math.min(...xs) : 0
  const fit = post.length >= 3 && rail.length && spread > 0.4 * g.w ? 1 : post.length >= 2 && rail.length >= 2 ? 0.8 : comb >= 3 && rail.length ? 0.8 : post.length >= 4 && post.some((k) => k.closed || isPeak(k)) ? 0.5 : 0.2
  return found(fit, null, { ...(post.length > 1 ? { posts: post.sort((a, b) => midX(a) - midX(b)).flatMap(rect) } : {}), ...(rail.length ? { rails: rail.flatMap((k) => { const e = k.n - 1, l = k.x[0]! < k.x[e]! ? 0 : e; return [k.x[l]!, k.y[l]!, k.x[e - l]!, k.y[e - l]!] }) } : {}) }, ['rail', rail], ['post', [...post, ...(comb >= 3 ? [run] : [])]])
}

/* ------------------------------------------------------------------ travel */

/** The open or closed bowl a boat floats on. `far`: masts need not touch it. */
const bowl = (k: Geo) => k.w > 1.3 * k.h && (k.closed || (k.y[k.n >> 1]! > k.y[0]! && k.y[k.n >> 1]! > k.y[k.n - 1]!))

const boat: Finder = (g) => {
  const hull = bySize(pieces(g).filter((k) => bowl(k) && k.w > 0.5 * g.w && k.box[1] > g.box[1] + 0.3 * g.h && k.h > 0.06 * g.h))[0]
  if (!hull) {
    const { w } = bands(g.m, g.box, 12)
    if (g.m.length > 2 || w[9]! < 0.7 || w[0]! > 0.4) return null
    let c = 11
    while (c > 5 && w[c - 1]! > 0.75) c--
    const y = g.box[1] + (g.h * c) / 12
    return found(0.5, null, { hull: [g.box[0], y, g.w, g.box[3] - y], mast: [apex(longest(g))[0], g.box[1]] }, ['hull', g.m])
  }
  const up = g.m.filter((k) => !madeOf(hull, k) && k.box[3] < hull.box[1] + 0.35 * hull.h + 0.08 * g.h && k.box[1] < hull.box[1] - 0.1 * g.h && k.box[0] > hull.box[0] - 0.12 * g.w && k.box[2] < hull.box[2] + 0.12 * g.w)
  const mast = up.filter((k) => k.h > 1.8 * k.w && k.straight > 0.85).sort((a, b) => b.h - a.h), sail = up.filter((k) => !mast.includes(k) && k.hullA > 0.004 * g.w * g.h)
  if (!up.length || (!mast.length && !sail.length)) return null
  const rest = g.m.filter((k) => !madeOf(hull, k) && !up.includes(k)), wave = rest.filter((k) => !k.closed && k.w > 1.5 * k.h && midY(k) > hull.box[3] - 0.25 * hull.h), holes = g.loops.filter((k) => !k.of && k !== hull && k.diag < 0.4 * hull.diag && holds(hull, midX(k), midY(k)))
  const pole = mast[0], flag = pole ? sail.filter((k) => k.diag < 0.3 * pole.h && k.box[1] < pole.box[1] + 0.12 * pole.h) : [], cabin = sail.filter((k) => !flag.includes(k) && isQuad(k) && k.h < 0.5 * g.h && k.box[3] > hull.box[1] - 0.08 * g.h && k.w > 0.15 * hull.w && !mast.some((m) => m.box[3] > k.box[3] - 0.3 * k.h && Math.abs(midX(m) - midX(k)) < 0.6 * k.w)), cloth = sail.filter((k) => !flag.includes(k) && !cabin.includes(k))
  const oar = rest.filter((k) => !wave.includes(k) && !holes.includes(k) && !k.closed && k.straight > 0.9 && k.diag > 0.3 * hull.w), tops = mast.length ? mast.slice(0, 3).sort((a, b) => midX(a) - midX(b)).flatMap((k) => apex(k)) : [apex(biggest(cloth.length ? cloth : sail)!)[0], span(up)[1]]
  const parts: Record<string, number[]> = { hull: rect(hull), mast: tops }
  if (cabin.length) parts.cabin = rect(cabin[0]!)
  if (holes.length) parts.windows = holes.slice(0, 8).flatMap(rect)
  if (flag.length) parts.flag = [midX(pole!), pole!.box[1]]
  return found(cloth.length ? 1 : cabin.length ? 0.8 : 0.4, null, parts, ['hull', [hull]], ['mast', mast], ['flag', flag], ['cabin', cabin], ['sail', cloth], ['window', holes], ['wave', wave], ['oar', oar])
}

const wheels = (g: Group): Geo[] => {
  const low = bySize(g.loops).filter((k) => roundish(k) && midY(k) > g.cy - 0.05 * g.h && k.w < 0.6 * g.w), a = low[0], b = a && low.find((k) => k !== a && Math.abs(midX(k) - midX(a)) > 0.8 * k.w && k.diag > 0.5 * a.diag && Math.abs(midY(k) - midY(a)) < Math.max(0.6 * a.h, 0.4 * Math.abs(midX(k) - midX(a))))
  return a && b ? [a, b].sort((p, q) => midX(p) - midX(q)) : a ? [a] : []
}
/** Hubs, spokes and tyres go with their wheel. */
const inWheel = (g: Group, pair: Geo[]) => g.m.filter((k) => pair.some((w) => madeOf(w, k) || (Math.hypot(midX(k) - midX(w), midY(k) - midY(w)) < 0.3 * w.w && k.w < 1.15 * w.w && k.h < 1.15 * w.h)))

const car: Finder = (g) => {
  const pair = wheels(g), tyre = inWheel(g, pair), body = biggest(pieces(g).filter((k) => !tyre.includes(k) && !pair.includes(k) && k.w > 0.5 * g.w)), glass = g.loops.filter((k) => !tyre.includes(k) && !pair.includes(k) && !(body && (k === body || madeOf(body, k) || k.of?.some((s) => madeOf(body, s)))) && midY(k) < g.cy + 0.1 * g.h && k.w < 0.6 * g.w && k.diag > 0.06 * g.diag)
  const high = body && pair.length === 2 && body.box[1] < pair[0]!.box[1] - 0.2 * pair[0]!.h && body.w > midX(pair[1]!) - midX(pair[0]!)
  return found(high ? 1 : pair.length === 2 ? 0.6 : pair.length ? 0.4 : 0, body && body.gap < 0.45 ? body : null, { ...(pair.length ? { wheels: pair.flatMap(disc) } : {}), ...(body ? { body: rect(body) } : {}), ...(glass.length ? { windows: glass.slice(0, 6).flatMap(rect) } : {}) }, ['wheel', [...pair, ...tyre]], ['body', body ? [body] : []], ['window', glass])
}

const bicycle: Finder = (g) => {
  const pair = wheels(g), tyre = inWheel(g, pair), rest = g.m.filter((k) => !tyre.includes(k) && !pair.some((w) => madeOf(w, k)))
  if (pair.length < 2) return found(pair.length ? 0.3 : 0, null, {}, ['wheel', tyre], ['frame', rest])
  const [a, b] = pair as [Geo, Geo], gap = midX(b) - midX(a), big = (a.w + b.w) / 2, parts: Record<string, number[]> = { wheels: pair.flatMap(disc) }
  // the bars rise over the front wheel, the saddle sits between the two
  const high: [number, number][] = []
  for (const k of rest) for (const i of [0, k.n - 1]) if (k.y[i]! < Math.min(a.box[1], b.box[1]) + 0.35 * big) high.push([k.x[i]!, k.y[i]!])
  const u = (x: number) => (x - midX(a)) / gap, bars = high.filter(([x]) => u(x) < 0.22 || u(x) > 0.78).sort((p, q) => p[1] - q[1])[0], seat = high.filter(([x]) => u(x) >= 0.22 && u(x) <= 0.7 && (!bars || Math.abs(x - bars[0]) > 0.25 * gap)).sort((p, q) => p[1] - q[1])[0]
  if (bars) parts.bars = bars
  if (seat) parts.saddle = seat
  const saddle = seat ? rest.filter((k) => k.w > 1.5 * k.h && k.w < 0.5 * gap && Math.hypot(midX(k) - seat[0], midY(k) - seat[1]) < 0.2 * gap) : []
  return found(rest.length && big > 0.24 * g.w ? 1 : 0.4, null, parts, ['wheel', [...pair, ...tyre]], ['saddle', saddle], ['frame', rest])
}

const airplane: Finder = (g) => {
  const body = pieces(g).filter((k) => k.w > 0.6 * g.w && k.w > 1.5 * k.h && (k.closed || k.gap < 0.3)).sort((a, b) => b.hullA - a.hullA)[0] ?? null
  if (!body) return found(0.3, biggest(g.loops) ?? g.joined[0] ?? null, {}, ['outline', g.loops.slice(0, 1)])
  const [x0, y0, x1, y1] = body.box, rest = pieces(g).filter((k) => !madeOf(body, k) && !k.of?.some((s) => madeOf(body, s))), out = rest.filter((k) => (k.box[1] < y0 - 0.12 * body.h || k.box[3] > y1 + 0.12 * body.h) && midX(k) > x0 && midX(k) < x1 && k.h > 0.3 * body.h)
  const end = (k: Geo) => Math.min(midX(k) - x0, x1 - midX(k)) < 0.24 * body.w, tail = out.filter((k) => end(k) && k.box[1] < y0 && k.w < 0.4 * body.w), wing = out.filter((k) => !tail.includes(k) && k.diag > 0.14 * body.diag), windows = g.loops.filter((k) => k !== body && holds(body, midX(k), midY(k)) && k.diag < 0.25 * body.diag)
  const back = tail.length ? Math.sign(tail.reduce((s, k) => s + midX(k) - midX(body), 0)) : wing.length ? Math.sign(wing.reduce((s, k) => { const e = (k.box[1] < y0 ? 0 : 1), far = e ? Math.max(...k.y) : Math.min(...k.y); let i = 0; for (let j = 1; j < k.n; j++) if (Math.abs(k.y[j]! - far) < Math.abs(k.y[i]! - far)) i = j; return s + k.x[i]! - midX(k) }, 0)) || -1 : -1
  const parts: Record<string, number[]> = { nose: [back < 0 ? x1 : x0, midY(body)], tail: [back < 0 ? x0 : x1, midY(body)], ...(windows.length ? { windows: windows.slice(0, 10).flatMap(rect) } : {}) }
  return found(wing.length && (tail.length || windows.length > 1 || wing.length > 1) ? 1 : wing.length || tail.length ? 0.6 : 0.3, body, parts, ['outline', [body]], ['wing', wing], ['tail', tail], ['window', windows])
}

/** A hot-air balloon in one line: a round bag, a step in on both sides, and a basket with straight sides and a flat floor. */
function bagAndBasket(k: Geo): { bag: Box4; basket: Box4 } | null {
  if (k.gap > 0.12 || k.solid < 0.78 || k.h < 1.05 * k.w) return null
  const N = 20, { lo, hi, w } = bands([k], k.box, N)
  let c = N
  while (c > 0 && w[c - 1]! < 0.62) c--
  const deep = N - c, legs = w.slice(c + 1, N - 1), cut = k.box[1] + (k.h * c) / N
  if (deep < 3 || deep > 0.46 * N || !legs.length || Math.min(...legs) < 0.2 || Math.max(...legs) - Math.min(...legs) > 0.16) return null
  const x0 = Math.min(...lo.slice(c + 1)), x1 = Math.max(...hi.slice(c + 1)), high = cut - k.box[1]
  // the step in is sudden; a pear, a bulb or a skull narrows little by little
  if (w[c - 1]! - w[c + 1]! < 0.22 || Math.abs((x0 + x1) / 2 - midX(k)) > 0.16 * k.w || high < 0.7 * k.w || high > 1.35 * k.w) return null
  // the bag is as good as round: widest near its middle, and as wide above as below
  const wide = w.indexOf(Math.max(...w)), half = Math.round(c / 2)
  if (wide < 0.25 * c || wide > 0.8 * c || w[1]! < 0.4 || w[half]! < 0.9) return null
  return { bag: [k.box[0], k.box[1], k.w, high], basket: [x0, cut, x1 - x0, k.box[3] - cut] }
}
type Box4 = [number, number, number, number]

const balloon: Finder = (g) => {
  const whole = outer(g), both = whole.diag > 0.85 * g.diag ? bagAndBasket(whole) : null
  if (both) {
    const [x, y, w, h] = both.bag, n = 28, ring = new Float32Array(2 * n + 2)
    for (let i = 0; i <= n; i++) { const a = (2 * Math.PI * i) / n; ring[2 * i] = x + w / 2 + Math.sin(a) * (w / 2); ring[2 * i + 1] = y + h / 2 - Math.cos(a) * (h / 2) }
    return found(1, ring, { basket: both.basket }, ['outline', [whole]], ['seam', g.m.filter((k) => !madeOf(whole, k))])
  }
  const bag = biggest(g.loops.filter((k) => midY(k) < g.cy + 0.02 * g.h))
  if (!bag) return found(0.2, biggest(g.loops), {})
  const below = pieces(g).filter((k) => !madeOf(bag, k) && k.box[1] > bag.box[3] - 0.05 * g.h && k.h < 0.35 * g.h && k.w < 0.7 * bag.w && k.hullA > 0.3 * k.w * k.h && !k.of?.some((s) => madeOf(bag, s))).sort((a, b) => b.hullA - a.hullA)[0]
  // the knot of a toy: small, right under the bag, and its string goes on far below it
  const knot = !!below && below.w < 0.35 * bag.w && below.h < 0.3 * bag.h && below.box[1] < bag.box[3] + 0.1 * bag.h && g.m.some((k) => !k.closed && !madeOf(bag, k) && !madeOf(below, k) && k.box[3] > below.box[3] + 0.4 * bag.h), basket = knot ? undefined : below
  const rest = g.m.filter((k) => !madeOf(bag, k) && !(below && madeOf(below, k))), rope = rest.filter((k) => !k.closed && midY(k) > bag.box[3] - 0.08 * g.h && k.box[1] > bag.box[1] + 0.4 * bag.h && k.h > 0.6 * k.w), seam = rest.filter((k) => !rope.includes(k) && holds(bag, midX(k), midY(k)))
  const one = !basket && rope.length === 1 && roundish(bag) && rope[0]!.h > 0.3 * bag.h // a toy on a string
  return found(basket ? 1 : one ? 0.6 : 0.2, bag, basket ? { basket: rect(basket) } : {}, ['outline', [bag]], ['basket', basket ? [basket] : []], [one ? 'string' : 'rope', knot && below ? [...rope, below] : rope], ['seam', seam])
}

/* ------------------------------------------------------------------ on the table */

/** Thrown on a wheel: the same on both sides of one upright axis, level at the mouth and at the foot, with a neck or a waist. */
function turned(k: Geo): boolean {
  if (k.h < 0.9 * k.w || k.gap > 0.45) return false
  const N = 16, { lo, hi, w } = bands(k.of ?? [k], k.box, N), axis = lo.reduce((s, l, i) => s + (l + hi[i]!) / 2, 0) / N
  for (let i = 1; i < N - 1; i++) if (Math.abs((lo[i]! + hi[i]!) / 2 - axis) > 0.075 * k.w) return false
  // a level end keeps its width right up to the edge, a round one closes
  const wide = (y: number) => {
    let a = Infinity, b = -Infinity
    for (let i = 1; i < k.n; i++) {
      const p = k.y[i - 1]!, q = k.y[i]!
      if ((p - y) * (q - y) > 0) continue
      const x = p === q ? k.x[i]! : k.x[i - 1]! + ((y - p) / (q - p)) * (k.x[i]! - k.x[i - 1]!)
      a = Math.min(a, x); b = Math.max(b, x)
    }
    return b > a ? (b - a) / k.w : 0
  }
  const [y0, y1, h] = [k.box[1], k.box[3], k.h], mouth = wide(y0 + 0.03 * h), foot = wide(y1 - 0.03 * h), belly = Math.max(...w.slice(4, 14)), neck = Math.min(...w.slice(1, 7))
  return mouth > 0.24 && foot > 0.24 && mouth > 0.72 * wide(y0 + 0.13 * h) && foot > 0.72 * wide(y1 - 0.13 * h) && (neck < 0.86 * belly || w[N - 2]! < 0.8 * belly)
}

const vase: Finder = (g) => {
  const k = outer(g), { w } = bands(k.of ?? [k], k.box), waist = Math.min(w[1]!, w[2]!, w[3]!, w[4]!) < 0.85 * Math.max(w[5]!, w[6]!, w[7]!, w[8]!) || w[9]! < 0.8, main = k.h > 0.9 * k.w && k.diag > 0.75 * g.diag && k.gap < 0.45
  return found(main ? (turned(k) ? 1 : waist ? 0.8 : 0.6) : 0.2, k, {}, ['outline', [k]])
}

/** A bowl on a thin stem on a foot. */
function glass(g: Group): Found | null {
  const top = pieces(g).filter((k) => midY(k) < g.cy && k.w > 0.5 * g.w && k.h > 0.2 * g.h && k.h < 0.75 * g.h && (k.closed || k.box[3] - Math.max(k.y[0]!, k.y[k.n - 1]!) > 0.6 * k.h)).sort((a, b) => b.hullA - a.hullA)[0]
  if (!top) return null
  const rest = g.m.filter((k) => !madeOf(top, k)), stem = rest.find((k) => k.h > 2 * k.w && k.h > 0.18 * g.h && Math.abs(midX(k) - midX(top)) < 0.22 * top.w && Math.abs(k.box[1] - top.box[3]) < 0.14 * g.h), foot = rest.find((k) => k !== stem && k.w > 1.6 * k.h && k.w > 0.25 * top.w && k.box[3] > g.box[3] - 0.12 * g.h && Math.abs(midX(k) - midX(top)) < 0.35 * top.w)
  return stem && foot ? found(1, null, { body: rect(top), stem: [midX(stem), stem.box[1], midX(stem), foot.box[1]] }, ['bowl', [top]], ['stem', [stem]], ['foot', [foot]]) : null
}

const cup: Finder = (g) => {
  const wine = glass(g)
  if (wine) return wine
  const body = outer(g), ear = g.m.find((k) => !madeOf(body, k) && k.h > 0.2 * body.h && k.h < 0.95 * body.h && (midX(k) > body.box[2] - 0.05 * body.w || midX(k) < body.box[0] + 0.05 * body.w)), rest = g.m.filter((k) => !madeOf(body, k) && k !== ear)
  const steam = rest.filter((k) => k.box[3] < body.box[1] + 0.08 * body.h && k.h > k.w), rim = rest.filter((k) => !steam.includes(k) && k.w > 0.7 * body.w && Math.abs(midY(k) - body.box[1]) < 0.22 * body.h), handle = ear ? rest.filter((k) => Math.abs(midX(k) - midX(ear)) < 0.5 * ear.w && Math.abs(midY(k) - midY(ear)) < 0.4 * ear.h) : []
  return found(ear ? 1 : 0.3, body, { body: rect(body) }, ['outline', [body]], ['handle', ear ? [ear, ...handle] : []], ['rim', rim], ['steam', steam])
}

const candle: Finder = (g) => {
  const body = biggest(pieces(g).filter((k) => k.h > 1.2 * k.w && midY(k) > g.cy - 0.05 * g.h && k.h > 0.4 * g.h)), flame = body ? biggest(g.loops.filter((k) => k !== body && k.box[3] < body.box[1] + 0.15 * g.h && k.w < 1.15 * body.w)) : null
  const wick = body ? g.m.filter((k) => !madeOf(body, k) && k !== flame && k.h > 1.2 * k.w && k.w < 0.3 * body.w && k.box[3] < body.box[1] + 0.12 * g.h) : [], core = flame ? g.m.filter((k) => k !== flame && holds(flame, midX(k), midY(k)) && !wick.includes(k)) : []
  return found(body && flame ? 1 : 0.2, body, { ...(body ? { body: rect(body) } : {}), ...(flame ? { flame: rect(flame) } : {}) }, ['outline', body ? [body] : []], ['flame', flame ? [flame, ...core] : []], ['wick', wick])
}

/** A cap or dome with something upright under it. */
export const topped = (cap: string, stem: string, wide: boolean): Finder => (g) => {
  const top = biggest(pieces(g).filter((k) => midY(k) < g.cy + 0.05 * g.h && k.w > 0.6 * g.w && k.w > 0.8 * k.h)), low = top ? g.m.filter((k) => !madeOf(top, k) && k.box[3] > g.box[3] - 0.15 * g.h && k.h > 0.25 * g.h) : []
  if (!top || !low.length) return found(0.2, biggest(g.loops), {}, [cap, top ? [top] : []])
  const [x0, , x1] = span(low), spots = g.loops.filter((k) => k !== top && k.diag < 0.4 * top.diag && holds(top, midX(k), midY(k))), rib = g.m.filter((k) => !madeOf(top, k) && !low.includes(k) && !spots.includes(k) && (holds(top, midX(k), midY(k)) || (k.w > 0.5 * top.w && Math.abs(midY(k) - top.box[3]) < 0.2 * g.h)))
  return found(x1 - x0 > 0.2 * top.w === wide ? 1 : 0.5, top.closed ? top : null, {}, [cap, [top]], [stem, low], ['spot', spots], [wide ? 'gill' : 'rib', rib])
}

const guitar: Finder = (g) => {
  const body = biggest(g.loops)
  if (!body) return found(0.3, null, {})
  const neck = g.m.filter((k) => !madeOf(body, k) && k.diag > 0.3 * g.diag && k.len > 2.2 * Math.min(k.w, k.h)), hole = g.loops.find((k) => k !== body && roundish(k) && holds(body, midX(k), midY(k)) && k.diag < 0.55 * body.diag)
  return found(body.diag < 0.85 * g.diag && neck.length ? (hole || body.solid < 0.9 ? 1 : 0.6) : 0.4, body, hole ? { hole: disc(hole) } : {}, ['outline', [body]], ['hole', hole ? [hole] : []], ['neck', neck])
}

export const CRAFTS = { house, castle, bridge, fence, boat, car, bicycle, airplane, balloon, vase, cup, candle, umbrella: topped('dome', 'handle', false), guitar } satisfies Record<string, Finder>
