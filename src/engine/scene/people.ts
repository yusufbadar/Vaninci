/** People: what makes a face, and somebody whose body is an outline (a robe, a gingerbread man, an angel) and not a stick. */
import { bySize, found, madeOf, pieces, roundish, type Found } from './find.ts'
import { holds, midX, midY, type Geo } from './geom.ts'
import { biggest, within, type Group, type Within } from './group.ts'

export interface Look { eyes: [Within, Within]; mouth: Within | null; nose: Within | null; hair: boolean }

/** Two small marks side by side in the upper half, and something wide below them. */
export function features(inn: Within[]): Look | null {
  const up = inn.filter((c) => c.v < 0.62 && c.s < 0.45)
  let eyes: [Within, Within] | null = null, best = 9
  for (let i = 0; i < up.length; i++) for (let j = i + 1; j < up.length; j++) {
    const a = up[i]!, b = up[j]!, dv = Math.abs(a.v - b.v), off = Math.abs((a.u + b.u) / 2 - 0.5)
    if (dv > 0.2 || Math.abs(a.u - b.u) < 0.12 || off > 0.22) continue
    const cost = dv + off + 0.1 * Math.abs(Math.log2((a.s + 0.02) / (b.s + 0.02))) - 0.25 * Math.min(a.s, b.s) // the whole eye rather than its pupil
    if (cost < best) { best = cost; eyes = a.u < b.u ? [a, b] : [b, a] }
  }
  if (!eyes) return null
  const [l, r] = eyes, floor = Math.max(l.k.box[3], r.k.box[3]), taken = (c: Within) => c === l || c === r || [l, r].some((e) => Math.abs(c.u - e.u) < 0.12 && Math.abs(c.v - e.v) < 0.12)
  const mouth = inn.filter((c) => !taken(c) && c.v > 0.5 && c.k.w > 0.8 * c.k.h && Math.abs(c.u - 0.5) < 0.28 && c.k.box[3] > floor).sort((a, b) => b.k.w - a.k.w)[0] ?? null
  const nose = inn.find((c) => !taken(c) && c !== mouth && Math.abs(c.u - 0.5) < 0.16 && c.v > (l.v + r.v) / 2 - 0.05 && (!mouth || c.v < mouth.v)) ?? null
  return { eyes, mouth, nose, hair: inn.some((c) => !taken(c) && c !== mouth && c.v < Math.min(l.v, r.v) - 0.08 && c.s > 0.2) }
}

/** A clock, a ball or a doughnut: a ring with a hole in it, two hands that meet in the middle, or a seam from edge to edge. */
export function dial(g: Group): boolean {
  const hub = biggest(g.loops)
  if (!hub || hub.hullA < 0.5 * g.w * g.h) return false
  const D = hub.diag, U = (x: number) => (x - hub.box[0]) / hub.w, V = (y: number) => (y - hub.box[1]) / hub.h, off = (x: number, y: number) => Math.hypot(U(x) - 0.5, V(y) - 0.5), inn = g.m.filter((k) => !madeOf(hub, k) && holds(hub, midX(k), midY(k)))
  // noses are smaller, and an open mouth sits lower
  const [r, next] = inn.filter((k) => k.closed && k.solid > 0.75).sort((a, b) => b.diag - a.diag), alone = !!r && !(next && next.diag > 0.6 * r.diag) && !inn.some((k) => k !== r && holds(r, midX(k), midY(k)))
  if (alone && r.diag > 0.3 * D && Math.abs(U(midX(r)) - 0.5) < 0.13 && V(midY(r)) > 0.32 && V(midY(r)) < 0.6) return true
  if (inn.some((k) => elbow(k, D, (x, y) => Math.abs(U(x) - 0.5) < 0.2 && V(y) > 0.4 && V(y) < 0.71) && !(V(k.box[3]) > 0.6 && smiles(inn, k)))) return true
  if (features(within(g, hub))?.mouth) return false
  if (alone && r.diag > 0.28 * D && off(midX(r), midY(r)) < 0.2) return true
  const start = (k: Geo) => off(k.x[0]!, k.y[0]!) < 0.12, end = (k: Geo) => off(k.x[k.n - 1]!, k.y[k.n - 1]!) < 0.12
  if (inn.filter((k) => !k.closed && k.straight > 0.93 && k.diag > 0.15 * D && start(k) !== end(k)).length > 1) return true
  const rim = (x: number, y: number) => { for (let i = 0; i < hub.n; i++) if (Math.hypot(hub.x[i]! - x, hub.y[i]! - y) < 0.07 * D) return true; return false }
  return inn.some((k) => !k.closed && k.straight > 0.75 && k.diag > 0.5 * D && off(k.x[k.n >> 1]!, k.y[k.n >> 1]!) < 0.22 && rim(k.x[0]!, k.y[0]!) && rim(k.x[k.n - 1]!, k.y[k.n - 1]!))
}

/** Two marks alike and level above it, one on either side: then it is a mouth after all. */
function smiles(inn: Geo[], mouth: Geo): boolean {
  const up = inn.filter((k) => k !== mouth && k.box[3] < mouth.box[1] + 0.4 * mouth.h && k.diag < 0.5 * mouth.w), cx = midX(mouth)
  return up.length > 1 && up.length < 7 && up.some((a) => up.some((b) => midX(a) < cx && midX(b) > cx && Math.abs(midX(a) + midX(b) - 2 * cx) < 0.3 * mouth.w && Math.abs(midY(a) - midY(b)) < 0.25 * (midX(b) - midX(a)) && midX(b) - midX(a) > 0.3 * mouth.w && (a.diag + 8) / (b.diag + 8) < 2 && (b.diag + 8) / (a.diag + 8) < 2))
}

/** Both hands of a clock in one stroke: two long straight legs and a corner between them where `mid` wants it. */
function elbow(k: Geo, D: number, mid: (x: number, y: number) => boolean): boolean {
  if (k.closed || k.diag < 0.2 * D) return false
  const e = k.n - 1, ax = k.x[0]!, ay = k.y[0]!, bx = k.x[e]!, by = k.y[e]!
  let at = 0, far = 0
  for (let i = 1; i < e; i++) { const v = Math.abs((bx - ax) * (k.y[i]! - ay) - (by - ay) * (k.x[i]! - ax)); if (v > far) { far = v; at = i } }
  if (at < 2 || at > e - 2 || !mid(k.x[at]!, k.y[at]!)) return false
  const leg = (p: number, q: number) => { let l = 0; for (let i = p + 1; i <= q; i++) l += Math.hypot(k.x[i]! - k.x[i - 1]!, k.y[i]! - k.y[i - 1]!); const d = Math.hypot(k.x[q]! - k.x[p]!, k.y[q]! - k.y[p]!); return d > 0.95 * l ? d : 0 }
  const a = leg(0, at), b = leg(at, e)
  if (Math.min(a, b) < 0.15 * D) return false
  const c = ((ax - k.x[at]!) * (bx - k.x[at]!) + (ay - k.y[at]!) * (by - k.y[at]!)) / (a * b)
  return c > -0.62 // not nearly straight on: that is a mouth
}

/** A mouth, and a pupil in each eye: hardly anything else looks back like that. */
export function stares(f: Found | null): boolean {
  const { eyeL: l, eyeR: r, mouth } = f?.parts ?? {}
  if (!f || f.fit < 1 || !l || !r || !mouth) return false
  const reach = 0.25 * Math.hypot(l[0]! - r[0]!, l[1]! - r[1]!), pupils = [...f.roles].filter(([, role]) => role === 'pupil').map(([k]) => k)
  return [l, r].every((e) => pupils.some((k) => Math.hypot(midX(k) - e[0]!, midY(k) - e[1]!) < reach))
}

/** Two rings side by side in the upper half of a head, alike, with a pupil in each: that is somebody, mouth or no mouth. */
export function gazes(g: Group): boolean {
  const head = biggest(g.loops)
  if (!head || head.solid < 0.85 || head.w < 0.6 * g.w) return false
  const inn = within(g, head).filter((c) => c.s < 0.5), on = (e: Within, c: Within) => c !== e && c.k.diag < 0.8 * e.k.diag && holds(e.k, midX(c.k), midY(c.k))
  const eyes = inn.filter((c) => (c.k.closed || c.k.gap < 0.2) && c.k.solid > 0.8 && c.v < 0.62 && c.k.w > 0.5 * c.k.h && c.k.w < 2 * c.k.h && inn.some((p) => on(c, p)) && !inn.some((e) => on(e, c)))
  return eyes.some((a) => eyes.some((b) => {
    const dx = midX(b.k) - midX(a.k)
    return dx > 0.55 * (a.k.w + b.k.w) && Math.abs(midY(a.k) - midY(b.k)) < 0.3 * dx && Math.max(a.s, b.s) < 1.7 * Math.min(a.s, b.s) && Math.abs((a.u + b.u) / 2 - 0.5) < 0.18
  }))
}

/**
 * A round head and an outline for a body under it. Each sign alone would also fit a ball on a vase, so they are counted:
 * armpits and a crotch in the outline, legs and arms of their own, a ring over the head, wings, a wide hem, a face.
 */
export function clothed(g: Group): Found | null {
  if (g.m.length < 2 || g.m.length > 40) return null
  const all = pieces(g)
  let best: Found | null = null, most = 0
  for (const head of bySize(g.loops.filter((k) => roundish(k) && k.pockets.length < 4 && k.h < 0.55 * g.h && k.diag > 0.08 * g.diag && midY(k) < g.box[1] + 0.5 * g.h)).slice(0, 4)) {
    const hx = midX(head), hy = midY(head), r = (head.w + head.h) / 4, chin = head.box[3], rest = all.filter((k) => !madeOf(head, k) && !k.of?.some((s) => madeOf(head, s)))
    // ears on top of the head: an animal, whatever it stands on
    const ear = (s: number) => rest.some((k) => s * (midX(k) - hx) > 0.35 * r && s * (midX(k) - hx) < 1.3 * r && midY(k) < hy - 0.55 * r && midY(k) > head.box[1] - 0.8 * r && k.hullA > 0.1 * r * r && k.w < 1.3 * r && k.h > 0.5 * k.w)
    if (ear(-1) && ear(1)) continue
    const body = bySize(rest.filter((k) => (k.closed || k.gap < 0.4) && k.h > 2.1 * r && k.w > r && k.h > 0.75 * k.w && k.box[1] < chin + 1.1 * r && k.box[1] > hy && Math.abs(midX(k) - hx) < 0.3 * k.w + 0.4 * r && k.hullA > 0.35 * k.w * k.h))[0]
    if (!body) continue
    const [bx0, by0, bx1, by1] = body.box, free = rest.filter((k) => !madeOf(body, k) && !k.of), low = by0 + 0.6 * body.h
    const halo = free.find((k) => (k.closed || k.gap < 0.45) && k.w > 1.25 * k.h && k.w > 0.6 * r && k.w < 4.5 * r && Math.abs(midX(k) - hx) < 0.9 * r && k.box[3] < hy - 0.3 * r && k.box[1] > head.box[1] - 3.5 * r)
    // a wing grows from the shoulder; what starts at the head is the sail of a windmill
    const root = (k: Geo) => { let q = 0; for (let i = 1; i < k.n; i++) if (Math.abs(k.x[i]! - hx) < Math.abs(k.x[q]! - hx)) q = i; return k.y[q]! }
    const wing = (s: number) => free.filter((k) => k !== halo && root(k) > hy + 0.3 * r && s * (midX(k) - midX(body)) > 0.25 * body.w && k.hullA > 0.6 * r * r && k.hullA > 0.3 * k.w * k.h && k.w > 0.6 * r && k.box[1] < by0 + 0.5 * body.h && k.box[3] < by1 + 0.3 * r && midY(k) > hy - r && (s > 0 ? k.box[0] < bx1 + 0.6 * r && k.box[2] > bx1 + 0.4 * r : k.box[2] > bx0 - 0.6 * r && k.box[0] < bx0 - 0.4 * r))
    // wings are a pair: one on either side, alike in size and height
    const left = wing(-1), right = wing(1), l = bySize(left)[0], w = bySize(right)[0]
    const wings = l && w && left.length < 3 && right.length < 3 && l.hullA < 4 * w.hullA && w.hullA < 4 * l.hullA && Math.abs(midY(l) - midY(w)) < 0.5 * body.h && Math.abs((l.box[0] + w.box[2]) / 2 - hx) < 0.3 * (w.box[2] - l.box[0]) ? [...left, ...right] : []
    const legs = free.filter((k) => k !== halo && !wings.includes(k) && k.box[1] > low && k.box[3] > by1 + 0.3 * r && k.w < (k.closed ? 0.5 : 1.3) * k.h && midX(k) > bx0 - 0.2 * r && midX(k) < bx1 + 0.2 * r)
    // an arm starts at the side of the body, high up, and leads away from it
    const arm = (s: number) => free.filter((k) => {
      if (k === halo || wings.includes(k) || legs.includes(k) || k.closed || k.straight < 0.6) return false
      const a = s * (k.x[0]! - k.x[k.n - 1]!) < 0 ? 0 : k.n - 1, b = k.n - 1 - a, edge = s > 0 ? bx1 : bx0
      return k.y[a]! > Math.max(by0 - 0.5 * r, chin - 0.1 * r) && k.y[a]! < low && s * (k.x[a]! - edge) > -0.55 * body.w && s * (k.x[a]! - edge) < 0.5 * r && s * (k.x[b]! - edge) > 0.4 * r
    })
    const arms = [...arm(-1), ...arm(1)], pit = (lo: number, hi: number, deep: number) => body.pockets.some((p) => p.ang > lo && p.ang < hi && p.depth > deep)
    const inn = within(g, head), face = features(inn), hem = flare(body) > 1.6, ball = roundish(body) && body.circ > 0.84 && body.w > 0.7 * body.h
    let signs = (halo ? (halo.box[3] < head.box[1] + 0.35 * r ? 2 : 1) : 0) + (wings.length ? 2 : left.length + right.length ? 0.5 : 0) + (legs.length > 1 ? 2 : legs.length ? 0.5 : 0) + (arm(-1).length && arm(1).length ? 1.5 : arms.length ? 0.5 : 0)
    signs += (pit(-2.8, -1.65, 0.08) && pit(-1.5, -0.35, 0.08) ? 1.5 : 0) + (pit(0.95, 2.2, 0.12) && crossings(body, 0.88) === 4 ? 1.5 : 0) + (hem ? 1 : 0) + (face ? 1 : 0) - (ball ? 1 : 0)
    // a butterfly has a thin body, a spider too many legs
    if (wings.length && !ball && body.w > 0.55 * body.h) signs++
    if (legs.length > 4 || arms.length > 6) signs -= 2
    // sails and petals sit on the head; and people do not come with much else around them
    if (free.some((k) => k !== halo && !wings.includes(k) && root(k) < hy + 0.3 * r && k.hullA > r * r && k.hullA > 0.3 * k.w * k.h && Math.abs(midX(k) - hx) > 1.1 * r)) signs -= 2
    const odd = free.filter((k) => k !== halo && ![...wings, ...legs, ...arms].includes(k) && Math.abs(midX(k) - hx) > 1.2 * r && (midX(k) < bx0 || midX(k) > bx1 || midY(k) > by1) && k.diag > 0.4 * r).length
    if (odd > 2) signs -= odd > 4 ? 2 : 1
    if (signs <= most) continue
    most = signs
    const eyes = face ? face.eyes.map((e) => e.k) : [], mouth = face?.mouth ? [face.mouth.k] : []
    best = found(signs >= 3 ? 1 : 0.4, null, { head: [hx, hy, r] }, ['head', [head]], ['eye', eyes], ['mouth', mouth], ['halo', halo ? [halo] : []], ['wing', wings], ['', [body, ...legs, ...arms, ...inn.map((c) => c.k)]])
  }
  return best
}

/** How often a level line crosses the outline, so far down: twice for a robe, four times for a pair of legs. */
function crossings(k: Geo, v: number): number {
  const y = k.box[1] + v * k.h
  let c = 0
  for (let i = 0; i < k.n - (k.closed ? 0 : 1); i++) if (k.y[i]! < y !== k.y[(i + 1) % k.n]! < y) c++
  return c
}

/** How much wider something is at its foot than at its shoulders. */
function flare(k: Geo): number {
  const at = (v: number) => { const y0 = k.box[1] + (v - 0.08) * k.h, y1 = y0 + 0.16 * k.h; let a = Infinity, b = -Infinity; for (let i = 0; i < k.n; i++) if (k.y[i]! >= y0 && k.y[i]! <= y1) { a = Math.min(a, k.x[i]!); b = Math.max(b, k.x[i]!) } return b > a ? b - a : 0 }
  return at(0.9) / Math.max(at(0.15), 0.1 * k.w)
}
