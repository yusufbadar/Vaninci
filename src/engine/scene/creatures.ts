/** Part finders for people and animals. */
import type { Path } from '../types.ts'
import { holds, isPeak, isQuad, isTri, measure, midX, midY, type Edges, type Geo } from './geom.ts'
import { bands, bySize, disc, found, longest, madeOf, pieces, rect, roundish, span, touches, type Finder, type Found } from './find.ts'
import { biggest, group, within, type Group, type Within } from './group.ts'
import { clothed, features, type Look } from './people.ts'

/** Left corner, middle and right corner of a mouth. */
function lips(k: Geo): number[] {
  let l = 0, r = 0
  for (let i = 1; i < k.n; i++) { if (k.x[i]! < k.x[l]!) l = i; if (k.x[i]! > k.x[r]!) r = i }
  const mx = (k.x[l]! + k.x[r]!) / 2
  let y = 0, c = 0
  for (let i = 0; i < k.n; i++) if (Math.abs(k.x[i]! - mx) < 0.12 * k.w + 1e-6) { y += k.y[i]!; c++ }
  return [k.x[l]!, k.y[l]!, mx, c ? y / c : midY(k), k.x[r]!, k.y[r]!]
}

/** What is left on and around a head once eyes, nose and mouth are taken: brows, glasses, a beard, ears, a hat, hair. */
function trimmings(g: Group, look: Look, hub: Geo | null, eyes: Geo[]): Record<string, Geo[]> {
  const t: Record<string, Geo[]> = { pupil: [], brow: [], glasses: [], teeth: [], beard: [], ear: [], hat: [], hair: [] }, [l, r] = look.eyes, own = new Set([...eyes, ...(look.mouth ? [look.mouth.k] : []), ...(look.nose ? [look.nose.k] : [])])
  for (const k of eyes) if (k !== l.k && k !== r.k) t[k.diag < Math.max(l.k.diag, r.k.diag) ? 'pupil' : 'glasses']!.push(k)
  for (const k of g.m) {
    if (own.has(k) || (hub && madeOf(hub, k))) continue
    const x = midX(k), y = midY(k), over = [l.k, r.k].some((e) => Math.abs(x - midX(e)) < 0.8 * Math.max(e.w, k.w) && y < e.box[1] + 0.2 * e.h && k.w > 1.4 * k.h && k.h < 1.6 * e.h + 6)
    if (over && (!hub || y > hub.box[1] + 0.06 * hub.h)) t.brow!.push(k)
    else if (look.mouth && look.mouth.k.closed && holds(look.mouth.k, x, y)) t.teeth!.push(k)
    else if (!hub) continue
    else if (y > hub.box[1] + 0.72 * hub.h && Math.abs(x - midX(hub)) < 0.4 * hub.w && k.box[3] > hub.box[3] - 0.05 * hub.h) t.beard!.push(k)
    else if (Math.abs(x - midX(hub)) > 0.42 * hub.w && Math.abs(y - midY(hub)) < 0.3 * hub.h && k.h > 0.08 * hub.h && k.h < 0.5 * hub.h && k.w < 0.4 * hub.w && k.bow > 0.15) t.ear!.push(k)
    else if (k.box[3] < hub.box[1] + 0.3 * hub.h && k.w > 0.6 * hub.w && k.h > 0.18 * hub.h && (isQuad(k) || isTri(k) || (k.closed && k.solid > 0.8))) t.hat!.push(k)
    else if (k.box[1] < hub.box[1] + 0.3 * hub.h && k.diag > 0.08 * hub.diag) t.hair!.push(k)
  }
  const more = hub && strand(hub, t.hair!)
  if (more) for (const k of g.m) if (more(k) && !own.has(k) && !madeOf(hub, k) && !Object.values(t).some((l) => l.includes(k))) t.hair!.push(k)
  return t
}

/** Hair that stands on end goes all round a head: tells whether a line beside it is one more of these. */
export function strand(hub: Geo, hair: Geo[]): ((k: Geo) => boolean) | null {
  const size = hair.filter((k) => !k.closed).map((k) => k.diag).sort((a, b) => a - b), mid = size[size.length >> 1]!
  return size.length < 3 ? null : (k) => !k.closed && k.diag > 0.3 * mid && k.diag < 2.5 * mid && !holds(hub, midX(k), midY(k)) && midY(k) < hub.box[3]
}

/** The whole eye rather than its pupil: a ring round either, alike, and nothing that joins the two, as in a pair of glasses. */
function saucer(g: Group, look: Look, hub: Geo | null): Look {
  const [l, r] = look.eyes, ring = (e: Within) => g.m.filter((k) => k !== e.k && k !== hub && k !== look.mouth?.k && k.closed && k.diag > 1.2 * e.k.diag && k.diag < 0.45 * (hub ?? g).diag && holds(k, midX(e.k), midY(e.k))).sort((p, q) => p.diag - q.diag)[0], a = ring(l), b = ring(r)
  if (!a || !b || a === b || Math.max(a.diag, b.diag) > 1.8 * Math.min(a.diag, b.diag) || b.box[0] - a.box[2] < 0.08 * (a.w + b.w)) return look
  if (g.m.some((k) => k !== a && k !== b && k.w < 3 * a.w && k.box[0] < a.box[2] + 0.1 * a.w && k.box[2] > b.box[0] - 0.1 * b.w && midY(k) > Math.min(a.box[1], b.box[1]) && midY(k) < Math.max(a.box[3], b.box[3]))) return look
  return { ...look, eyes: [{ ...l, k: a }, { ...r, k: b }] }
}

function sitter(g: Group, seen: Look, fit: number, outline: Found['outline'], hub: Geo | null): Found {
  const look = saucer(g, seen, hub)
  const at = (c: Within) => [midX(c.k), midY(c.k)], [l, r] = look.eyes, parts: Record<string, number[]> = { eyeL: at(l), eyeR: at(r) }
  if (look.mouth) parts.mouth = lips(look.mouth.k)
  if (look.nose) parts.nose = rect(look.nose.k)
  const eyes = g.m.filter((k) => look.eyes.some((e) => k === e.k || (k !== look.mouth?.k && k !== look.nose?.k && k.diag <= 1.7 * e.k.diag && Math.abs(midX(k) - midX(e.k)) < 0.6 * e.k.w + 2 && Math.abs(midY(k) - midY(e.k)) < 0.6 * e.k.h + 2)))
  const t = trimmings(g, look, hub, eyes)
  if (look.hair || t.hair!.length) parts.hair = [1]
  return found(fit, outline, parts, ['outline', hub ? [hub] : []], ['pupil', t.pupil!], ['glasses', t.glasses!], ['eye', eyes], ['mouth', look.mouth ? [look.mouth.k] : []], ['nose', look.nose ? [look.nose.k] : []], ...Object.entries(t))
}

/** The widest thing low down is a mouth, and two small marks side by side above it are eyes; no head round them. Asked again after every stroke, so remembered. */
export function bareFace(g: Group): Bare | null {
  let b = bare.get(g)
  if (b === undefined) bare.set(g, (b = upright(g) ?? tilted(g)))
  return b
}
const bare = new WeakMap<Group, Bare | null>()

interface Bare { eyes: [Geo, Geo]; mouth: Geo; nose: Geo | null }

/** Two eyes that are not level: turn the paper until they are, and look again. */
function tilted(g: Group): Bare | null {
  if (g.m.length < 3 || g.m.length > 6 || g.diag < 50) return null // no mouth is narrower than that, however the paper is turned
  const small = g.m.filter((k) => eyelike(k) && k.diag < 0.3 * g.diag)
  for (let i = 0; i < small.length; i++) for (let j = i + 1; j < small.length; j++) {
    const [a, b] = midX(small[i]!) < midX(small[j]!) ? [small[i]!, small[j]!] : [small[j]!, small[i]!], t = Math.atan2(midY(b) - midY(a), midX(b) - midX(a))
    if (Math.abs(t) < 0.18 || Math.abs(t) > 0.8) continue
    const c = Math.cos(-t), s = Math.sin(-t), turned = g.m.map((k) => measure(k.x.map((x, q) => x * c - k.y[q]! * s), k.y.map((y, q) => k.x[q]! * s + y * c))), f = upright(group(turned)), back = (k: Geo) => g.m[turned.indexOf(k)]
    const l = f && back(f.eyes[0]), r = f && back(f.eyes[1]), mouth = f && back(f.mouth)
    if (l && r && mouth && small.includes(l) && small.includes(r)) return { eyes: [l, r], mouth, nose: (f!.nose && back(f!.nose)) ?? null }
  }
  return null
}

/** A dot, a small ring or a short upright line. */
const eyelike = (k: Geo) => k.diag < 16 || k.closed || (k.h > 1.5 * k.w && k.straight > 0.9)

/** An eye drawn as a ring, however large. */
const ringed = (k: Geo) => (k.closed || k.gap < 0.12) && k.solid > 0.8 && k.w < 1.8 * k.h && k.h < 2 * k.w

/** `head`: the line these marks lie in, if there is one; then they may be smaller, and further apart. */
function upright(g: Group, head?: Geo): Bare | null {
  if (g.m.length < 3 || g.m.length > (head ? 10 : 7)) return null
  // a grin is often drawn as two bows that meet at the corners
  const grin = g.loops.filter((l) => l.of && l.w > 1.25 * l.h).sort((a, b) => b.w - a.w)[0], ks = grin ? [...g.m.filter((k) => !grin.of!.includes(k)), grin] : g.m
  const wide = ks.slice().sort((a, b) => b.w - a.w), saucers = wide.length > 2 && ringed(wide[0]!) && ringed(wide[1]!) && wide[0]!.diag < 1.7 * wide[1]!.diag // two large eyes over a small mouth
  const dash = (k: Geo) => !!head && !k.closed && k.w > 3 * k.h && k.straight > 0.9 // eyes that are shut
  for (const mouth of saucers ? wide.slice(0, 4).filter((k) => !ringed(k)) : wide.slice(0, 2)) {
    // wide open, or turned down at the corners: then the eyes have to be beyond doubt
    const gapes = mouth.closed && roundish(mouth) && mouth.w > 0.7 * mouth.h && mouth.w < 1.5 * mouth.h
    if ((mouth.w < (head ? 1 : 1.25) * mouth.h && !gapes) || mouth.w < (head ? 24 : 50)) continue
    // it sags: the middle of its lower edge hangs below both corners (a grin that is shut counts by that edge too)
    const [ax, ay, , , bx, by] = lips(mouth) as [number, number, number, number, number, number]
    const sad = !gapes && mouth.box[3] - Math.max(ay, by) < 0.12 * mouth.w && mouth.straight < 0.97, strict = gapes || sad
    if (sad && (mouth.closed || mouth.revY > 1 || Math.min(ay, by) - mouth.box[1] < 0.15 * mouth.w || mouth.w > 360)) continue
    const W = head ? Math.max(mouth.w, 0.5 * head.w) : mouth.w, side = (k: Geo) => (ringed(k) ? 1 : 0.35) * W
    const high = ks.filter((k) => k !== mouth && midY(k) < (strict ? mouth.box[1] : Math.min(ay, by) + 0.1 * mouth.h) && k.diag < (strict ? 0.6 * mouth.w : ringed(k) ? 1.6 * mouth.w : (dash(k) ? 0.8 : 0.45) * W) && (!strict || eyelike(k)) && midX(k) > ax - side(k) && midX(k) < bx + side(k))
    // candles stand on their cake; eyes keep clear of the mouth
    const clear = (k: Geo) => { for (let i = 0; i < k.n; i++) for (let j = 0; j < mouth.n; j++) if (Math.hypot(k.x[i]! - mouth.x[j]!, k.y[i]! - mouth.y[j]!) < 0.07 * mouth.w) return false; return true }
    let best: [Geo, Geo] | null = null, cost = 1
    for (let i = 0; i < high.length; i++) for (let j = i + 1; j < high.length; j++) {
      const a = high[i]!, b = high[j]!, dx = Math.abs(midX(a) - midX(b)), dy = Math.abs(midY(a) - midY(b)), size = (Math.max(a.diag, b.diag) + 8) / (Math.min(a.diag, b.diag) + 8)
      // large eyes are rings, alike and level, with room between them
      const large = Math.max(a.diag, b.diag) > (strict ? 0.6 * mouth.w : 0.45 * W) && !(dash(a) && dash(b) && dx > 0.6 * (a.w + b.w)), reach = large ? Math.max(W, dx) : W
      if (large && (!ringed(a) || !ringed(b) || size > 1.7 || dy > 0.25 * dx || dx < 0.52 * (a.w + b.w) || mouth.closed || midY(mouth) < Math.max(a.box[3], b.box[3]) - 0.1 * mouth.h)) continue
      const off = Math.abs((midX(a) + midX(b)) / 2 - midX(mouth)) / reach, drop = midY(mouth) - (midY(a) + midY(b)) / 2
      if (dx < 0.18 * mouth.w || dx > (large ? 2.4 * mouth.w : 1.3 * W) || dy > (head ? 0.5 : 0.3) * dx + 6 || off > 0.22 || size > 2.6 || drop > Math.max(2.2 * reach, head ? 0.55 * head.h : 0) || drop < 0.15 * mouth.w) continue
      if (strict && (dy > 0.2 * dx || off > 0.16 || size > 1.8 || a.closed !== b.closed || dx < 0.35 * mouth.w || drop < 0.4 * dx || drop > 1.9 * dx)) continue
      const c = off + dy / dx + 0.1 * (size - 1)
      if (c < cost && clear(a) && clear(b)) { cost = c; best = midX(a) < midX(b) ? [a, b] : [b, a] }
    }
    if (!best) continue
    const eyes = best, room = Math.max(W, eyes[0].diag, head ? 0.3 * head.h : 0), rest = ks.filter((k) => k !== mouth && !eyes.includes(k)), nose = rest.find((k) => midX(k) > midX(eyes[0]) && midX(k) < midX(eyes[1]) && midY(k) > Math.min(midY(eyes[0]), midY(eyes[1])) && k.box[3] < mouth.box[3] && k.diag < 0.6 * room) ?? null
    // whatever else is there has to belong to a face as well
    const x0 = Math.min(mouth.box[0], eyes[0].box[0]) - 0.3 * W, x1 = Math.max(mouth.box[2], eyes[1].box[2]) + 0.3 * W, y0 = Math.min(eyes[0].box[1], eyes[1].box[1]) - 0.7 * W, y1 = mouth.box[3] + 0.3 * W
    if (rest.every((k) => k.diag < 0.8 * room && k.box[0] > x0 && k.box[2] < x1 && k.box[1] > y0 && k.box[3] < y1)) return { eyes, mouth, nose }
  }
  return null
}

/** A line that goes round a face from temple to temple, or from one side of the neck to the other: a head left open at the top or at the bottom. */
function bowl(k: Geo): boolean {
  if (k.closed || k.w < 60 || k.h < 0.7 * k.w || k.h > 2.4 * k.w || k.cross > 1 || k.revY > 2 || k.hullA < 0.55 * k.w * k.h) return false
  const e = k.n - 1, v = (i: number) => (k.y[i]! - k.box[1]) / k.h
  return (v(0) < 0.42 && v(e) < 0.42 && Math.abs(k.x[0]! - k.x[e]!) > 0.4 * k.w) || (v(0) > 0.6 && v(e) > 0.6)
}

/** Eyes and a smile as on bare paper, and one line that goes round them: a head, shut or not. If there are more such lines the innermost is the head, and the others are hair. */
export function headed(g: Group): { head: Geo; bare: Bare } | null {
  let h = heads.get(g)
  if (h === undefined) heads.set(g, (h = headIn(g)))
  return h
}
const heads = new WeakMap<Group, { head: Geo; bare: Bare } | null>()
function headIn(g: Group): { head: Geo; bare: Bare } | null {
  if (g.m.length < 4 || g.m.length > 30) return null
  for (const head of bySize([...g.loops, ...g.m.filter(bowl)]).slice(0, 3).reverse()) {
    // hair, ears and a neck may stand out from it, but not a whole body
    if (head.solid < (head.closed ? 0.8 : 0) || isTri(head) || head.w > 1.9 * head.h || head.h > (head.closed ? 3.4 : 2.4) * head.w) continue
    const hair = g.loops.some((l) => l.hullA > 1.1 * head.hullA && holds(l, midX(head), midY(head)))
    if (g.w > (hair ? 3 : 2.3) * head.w || g.h > (hair ? 2.6 : 1.9) * head.h) continue
    const inn = g.m.filter((k) => !madeOf(head, k) && k.diag < 0.8 * head.diag && holds(head, midX(k), midY(k)))
    const bare = inn.length > 2 && inn.length < 11 ? upright(group(inn), head) : null
    if (!bare) continue
    const [l, r] = bare.eyes, U = (x: number) => (x - head.box[0]) / head.w, V = (y: number) => (y - head.box[1]) / head.h
    if (Math.abs(U((midX(l) + midX(r)) / 2) - 0.5) > 0.24 || Math.abs(U(midX(bare.mouth)) - 0.5) > 0.24 || V(midY(bare.mouth)) < 0.45 || midX(r) - midX(l) < 0.12 * head.w || bare.mouth.w < 0.12 * head.w || bare.mouth.w > 0.85 * head.w) continue
    return { head, bare }
  }
  return null
}

const face: Finder = (g) => {
  const hub = biggest(g.loops), look = hub && hub.solid > 0.8 && hub.hullA > 0.25 * g.w * g.h ? features(within(g, hub)) : null, whole = headed(g)
  if (whole && (!look?.mouth || (whole.head !== hub && whole.head.hullA < 0.9 * hub!.hullA && holds(hub!, midX(whole.head), midY(whole.head))))) {
    const { head, bare } = whole, as = (k: Geo): Within => ({ k, u: (midX(k) - head.box[0]) / head.w, v: (midY(k) - head.box[1]) / head.h, s: k.diag / head.diag })
    return sitter(g, { eyes: [as(bare.eyes[0]), as(bare.eyes[1])], mouth: as(bare.mouth), nose: bare.nose ? as(bare.nose) : null, hair: false }, 1, head, head)
  }
  if (hub && look) return sitter(g, look, look.mouth ? 1 : look.nose ? 0.7 : 0.45, hub, hub)
  const bare = bareFace(g)
  // a head turned away, or not finished yet
  if (!bare) return hub && hub.solid > 0.8 && hub.hullA > 0.6 * g.w * g.h ? found(0.2, hub, {}, ['outline', [hub]]) : null
  const as = (k: Geo): Within => ({ k, u: (midX(k) - g.box[0]) / g.w, v: (midY(k) - g.box[1]) / g.h, s: k.diag / g.diag }), [l, r] = bare.eyes
  // the painter builds the head round the features; this is only how much room it takes
  const cx = (midX(l) + midX(r)) / 2, ey = (midY(l) + midY(r)) / 2, h = midY(bare.mouth) - ey, rx = Math.max(0.78 * g.w, 0.95 * h), ry = Math.max(1.35 * h, 0.8 * rx), o: number[] = []
  for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2 - Math.PI / 2; o.push(cx + Math.cos(a) * rx, ey + 0.32 * h + Math.sin(a) * ry) }
  return sitter(g, { eyes: [as(l), as(r)], mouth: as(bare.mouth), nose: bare.nose ? as(bare.nose) : null, hair: false }, 0.8, Float32Array.from(o), null)
}

/** The outer edge seen from the middle, all strokes together: a head with its ears. */
function silhouette(ks: Geo[], cx: number, cy: number, n = 72): Path {
  const r = new Float64Array(n), o: number[] = []
  for (const k of ks) for (let i = 1; i < k.n; i++) for (let t = 0; t < 1; t += 0.25) {
    const x = k.x[i - 1]! + (k.x[i]! - k.x[i - 1]!) * t - cx, y = k.y[i - 1]! + (k.y[i]! - k.y[i - 1]!) * t - cy, a = Math.floor(((Math.atan2(y, x) / Math.PI + 1) / 2) * n) % n
    r[a] = Math.max(r[a]!, Math.hypot(x, y))
  }
  for (let a = 0; a < n; a++) if (r[a]) { const t = ((a + 0.5) / n) * 2 * Math.PI - Math.PI; o.push(cx + Math.cos(t) * r[a]!, cy + Math.sin(t) * r[a]!) }
  return Float32Array.from(o)
}

const headOf = (k: Geo) => [midX(k), midY(k), k.w / 2, k.h / 2]

const cat: Finder = (g) => {
  const four = quadruped(g)
  if (four && four.pointed) return four.found
  const hub = biggest(g.loops)
  if (!hub || hub.hullA < 0.2 * g.w * g.h) return null
  const cx = midX(hub), cy = midY(hub), look = features(within(g, hub))
  // ears: points on the head's own outline, or small peaks standing on it
  const ears = g.m.filter((k) => !madeOf(hub, k) && midY(k) < hub.box[1] + 0.25 * hub.h && k.box[1] < hub.box[1] + 0.12 * hub.h && k.w < 0.6 * hub.w && k.diag > 0.1 * hub.diag && (isTri(k) || isPeak(k)))
  // as if the head were held straight: the eyes tell how far it leans
  const [el, er] = look ? look.eyes.map((e) => e.k) as [Geo, Geo] : [hub, hub], t = look ? Math.atan2(midY(er) - midY(el), midX(er) - midX(el)) : 0, lean = Math.abs(t) < 0.7 ? t : 0, c = Math.cos(lean), s = Math.sin(lean), room = look ? 0.82 : 0.57
  const px = (i: number) => cx + (hub.x[i]! - cx) * c + (hub.y[i]! - cy) * s, py = (i: number) => cy - (hub.x[i]! - cx) * s + (hub.y[i]! - cy) * c
  const own = hub.corners.filter((i) => py(i) < cy - 0.3 * hub.h), dip = hub.pockets.find((p) => Math.abs(p.ang - lean + Math.PI / 2) < room && p.depth > 0.03)
  const left = ears.some((k) => midX(k) < cx) || (dip && own.some((i) => px(i) < cx)), right = ears.some((k) => midX(k) >= cx) || (dip && own.some((i) => px(i) >= cx))
  // a head and nothing but a head, with two short points in its outline, two eyes alike and a mouth
  const plain = !ears.length && !!dip && !!left && !!right && !!look?.mouth && dip.depth * hub.diag < 0.42 * hub.h && hub.hullA > 0.6 * g.w * g.h && g.m.length < 10 && hub.solid > 0.72 && eyelike(el) && eyelike(er) && Math.max(el.diag, er.diag) < 1.7 * Math.min(el.diag, er.diag) + 3 && Math.max(el.diag, er.diag) < 0.25 * hub.diag
  const whisk = g.m.filter((k) => !madeOf(hub, k) && k.straight > 0.8 && k.w > k.h && Math.abs(midX(k) - cx) > 0.15 * hub.w && midY(k) > cy - 0.2 * hub.h)
  // some draw a whisker right across the muzzle
  const across = g.m.filter((k) => !madeOf(hub, k) && k.straight > 0.93 && k.w > 0.6 * hub.w && k.w > 4 * k.h && midY(k) > cy - 0.1 * hub.h && midY(k) < hub.box[3])
  const fit = (left && right ? 0.5 : 0) + (look ? 0.25 : 0) + (whisk.length >= 2 || plain ? 0.25 : 0), head = ears.length ? silhouette([...(hub.of ?? [hub]), ...ears], cx, cy) : hub
  const f = look ? sitter(g, look, fit, head, hub) : found(fit, head, {}, ['outline', [hub]])
  for (const k of ears) f.roles.set(k, 'ear')
  for (const k of whisk) if (!f.roles.has(k) || ['hair', 'ear', 'beard', 'brow'].includes(f.roles.get(k)!)) f.roles.set(k, 'whisker')
  for (const k of across) f.roles.set(k, 'whisker')
  delete f.parts.hair
  f.parts.head = headOf(hub)
  return f
}

/** A long body, two or more legs under it, a smaller head at one end. */
export function quadruped(g: Group): { found: Found; pointed: boolean } | null {
  if (g.m.length < 3 || g.m.length > 40) return null
  // head and legs stick out of a body: a shape that fills the whole picture is a box with something in it
  if (g.loops.some((k) => k.hullA > 0.85 * g.w * g.h)) return null
  for (const body of bySize(pieces(g).filter((k) => (k.closed || k.gap < 0.2) && k.w > 1.15 * k.h && k.w > 0.36 * g.w && k.solid > 0.7)).slice(0, 3)) {
    const [bx0, by0, bx1, by1] = body.box, rest = pieces(g).filter((k) => !madeOf(body, k) && !(body.of && k.of && k.of.some((s) => body.of!.includes(s)))), legs: Geo[] = []
    let feet = 0
    for (const k of rest) {
      if (k.of || k.box[3] < by1 + 0.22 * body.h || k.box[1] < midY(body) - 0.25 * body.h || k.box[1] > by1 + 0.25 * body.h || midX(k) < bx0 - 0.12 * body.w || midX(k) > bx1 + 0.12 * body.w) continue
      if (k.closed && roundish(k) && k.h < 1.25 * k.w) continue // a wheel
      const line = k.h > 1.3 * k.w && k.straight > 0.7, legged = line || (k.h > 0.45 * k.w && k.w < 0.55 * body.w && (k.closed || Math.max(k.y[0]!, k.y[k.n - 1]!) < k.box[1] + 0.5 * k.h))
      if (!legged) continue
      legs.push(k)
      feet += line ? 1 : 2
    }
    if (feet < 3 || legs.length < 2) continue
    const lx0 = Math.min(...legs.map((k) => k.box[0])), lx1 = Math.max(...legs.map((k) => k.box[2]))
    if (lx1 - lx0 < 0.36 * body.w) continue
    // wide legs at one level, not a comb of rays round a disc
    if (rest.some((k) => !legs.includes(k) && !k.of && k.straight > 0.9 && k.h > 1.3 * k.w && k.box[3] < by0 + 0.2 * body.h && midX(k) > bx0 + 0.3 * body.w && midX(k) < bx1 - 0.3 * body.w && k.h > 0.4 * body.h)) continue
    const heads = rest.filter((k) => !legs.includes(k) && (k.closed || k.gap < 0.3) && k.solid > 0.6 && k.diag > 0.16 * body.diag && k.diag < 0.95 * body.diag && midY(k) < midY(body) + 0.3 * body.h && (midX(k) < bx0 + 0.24 * body.w || midX(k) > bx1 - 0.24 * body.w))
    const head = bySize(heads)[0]
    if (!head) continue
    const side = midX(head) > midX(body) ? 1 : -1, near = (k: Geo) => Math.abs(midX(k) - midX(head)) < 0.75 * head.w + 0.1 * body.w && Math.abs(midY(k) - midY(head)) < 0.95 * head.h + 0.05 * body.h
    if (heads.some((k) => k !== head && k.diag > 0.7 * head.diag && !near(k))) continue // one at either end: something else
    const loose = g.m.filter((k) => !madeOf(body, k) && !madeOf(head, k) && !legs.includes(k)), ears = loose.filter((k) => near(k) && k.box[1] < head.box[1] + 0.12 * head.h && k.diag > 0.15 * head.diag && k.diag < 1.3 * head.diag && midY(k) < midY(head) && !holds(head, midX(k), midY(k)))
    const tail = loose.filter((k) => !ears.includes(k) && !k.closed && (side > 0 ? midX(k) < bx0 + 0.15 * body.w : midX(k) > bx1 - 0.15 * body.w) && midY(k) < by1), inHead = loose.filter((k) => !ears.includes(k) && holds(head, midX(k), midY(k)))
    const eyes = inHead.filter((k) => midY(k) < midY(head) + 0.08 * head.h && k.diag < 0.4 * head.diag), rest2 = inHead.filter((k) => !eyes.includes(k)), mouth = rest2.filter((k) => k.w > 1.3 * k.h).sort((a, b) => b.w - a.w)[0], nose = rest2.filter((k) => k !== mouth)
    const neck = loose.filter((k) => !ears.includes(k) && !tail.includes(k) && !inHead.includes(k) && k.box[1] < head.box[3] + 0.3 * head.h && k.box[3] > by0 - 0.3 * body.h && Math.abs(midX(k) - (midX(head) + (side > 0 ? bx1 : bx0)) / 2) < 0.4 * body.w)
    const f = found(1, null, { head: headOf(head) }, ['body', [body]], ['head', [head]], ['leg', legs], ['ear', ears], ['tail', tail], ['eye', eyes], ['mouth', mouth ? [mouth] : []], ['nose', nose], ['body', neck])
    if (eyes.length) f.parts.eyeL = [midX(eyes[0]!), midY(eyes[0]!)]
    if (eyes.length > 1) f.parts.eyeR = [midX(eyes[1]!), midY(eyes[1]!)]
    // two pointed ears and whiskers make it a cat
    const sharp = ears.filter((k) => isTri(k) || (isPeak(k) && k.corners.length === 1)).length, whisk = loose.filter((k) => near(k) && k.straight > 0.9 && k.w > 1.5 * k.h && k.diag < 1.2 * head.diag && !ears.includes(k) && Math.abs(midY(k) - midY(head)) < 0.5 * head.h).length
    return { found: f, pointed: sharp >= 2 || whisk >= 3 }
  }
  return null
}

/** A roundish head with something hanging from it, or sticking out, on either side: alike in size and at one height. */
function eared(g: Group): { hub: Geo; ears: Geo[] } | null {
  const all = pieces(g)
  for (const hub of bySize(g.loops.filter((k) => k.solid > 0.75 && k.hullA > 0.12 * g.w * g.h && k.h > 0.6 * k.w && !isQuad(k))).slice(0, 3)) {
    const at = (s: number) => bySize(all.filter((k) => s * (midX(k) - midX(hub)) > 0.36 * hub.w && k.h > 0.25 * hub.h && k.h < 1.7 * hub.h && k.w < 1.1 * hub.w && k.hullA > 0.18 * k.w * k.h && k.hullA > 0.05 * hub.hullA && k.hullA < 1.3 * hub.hullA && k.box[1] < midY(hub) + 0.1 * hub.h && (k.closed || k.gap < 0.5) && !madeOf(hub, k) && !k.of?.some((q) => madeOf(hub, q)) && touches(k, hub, 0.1 * hub.diag)))[0]
    const l = at(-1), r = at(1)
    if (l && r && Math.max(l.diag, r.diag) < 2 * Math.min(l.diag, r.diag) && Math.abs(midY(l) - midY(r)) < 0.45 * hub.h) return { hub, ears: [l, r] }
  }
  return null
}

/** How many legs stand out below an animal drawn in one line. */
function legsUnder(k: Geo): number {
  if (k.w < 1.05 * k.h || k.solid > 0.88) return 0
  const lowest = bands([{ ...k, x: k.y, y: k.x }], [k.box[1], k.box[0], k.box[3], k.box[2]], 30).hi, deep = 0.13 * k.h, half = k.box[1] + 0.6 * k.h
  let n = 0, foot = -Infinity, arch = Infinity, down = true
  for (const y of lowest) {
    if (down) { if (y > foot) foot = y; else if (y < foot - deep) { if (foot > half) n++; down = false; arch = y } }
    else if (y < arch) arch = y
    else if (y > arch + deep) { down = true; foot = y }
  }
  return n + (down && foot > half ? 1 : 0)
}

const dog: Finder = (g) => {
  const four = quadruped(g)
  if (four) { if (four.pointed) four.found.fit = 0.7; return four.found }
  const hub = biggest(g.loops)
  if (!hub) return null
  // a head with two ears that hang down beside it
  const look = hub.solid > 0.75 ? features(within(g, hub)) : null, cx = midX(hub), square = isQuad(hub) // letters in a box are no ears
  const flap = pieces(g).filter((k) => !madeOf(hub, k) && k.h > 0.28 * hub.h && k.h < 1.25 * hub.h && k.w < 0.75 * hub.w && Math.abs(midX(k) - cx) > 0.36 * hub.w && k.box[3] > hub.box[1] + 0.32 * hub.h && k.box[1] > hub.box[1] - 0.45 * hub.h && k.hullA > 0.2 * k.w * k.h && !k.of?.some((s) => madeOf(hub, s)) && (!square || k.box[0] < hub.box[0] - 0.03 * hub.w || k.box[2] > hub.box[2] + 0.03 * hub.w))
  const both = flap.some((k) => midX(k) < cx) && flap.some((k) => midX(k) > cx), other = both ? null : eared(g)
  // not beyond doubt, but enough if the table thinks of a dog too
  if (other) {
    const face = features(within(g, other.hub)), f = face ? sitter(g, face, 0.65, other.hub, other.hub) : found(0.65, other.hub, {}, ['outline', [other.hub]])
    for (const k of other.ears) for (const s of k.of ?? [k]) f.roles.set(s, 'ear')
    delete f.parts.hair
    f.parts.head = headOf(other.hub)
    return f
  }
  const line = longest(g)
  if (!both && line.w > 0.7 * g.w && legsUnder(line) > 1) return found(0.62, line, {}, ['outline', [line]])
  const f = look ? sitter(g, look, both && (look.mouth || look.nose) ? 1 : both ? 0.7 : 0.3, hub, hub) : found(both ? 0.4 : 0.3, hub, {}, ['outline', [hub]])
  for (const k of flap) for (const s of k.of ?? [k]) f.roles.set(s, 'ear')
  delete f.parts.hair
  f.parts.head = headOf(hub)
  return f
}

/** Where a stroke first crosses itself with a real loop in between. */
function knot(k: Geo): [number, number] | null {
  let best: [number, number] | null = null, most = 0
  for (let i = 0; i < k.n - 4; i++) for (let j = i + 4; j < k.n - 1; j++) {
    const ax = k.x[i]!, ay = k.y[i]!, bx = k.x[i + 1]!, by = k.y[i + 1]!, cx = k.x[j]!, cy = k.y[j]!, dx = k.x[j + 1]!, dy = k.y[j + 1]!
    if (Math.min(ax, bx) > Math.max(cx, dx) || Math.max(ax, bx) < Math.min(cx, dx) || Math.min(ay, by) > Math.max(cy, dy) || Math.max(ay, by) < Math.min(cy, dy)) continue
    const s = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) => (qx - px) * (ry - py) - (qy - py) * (rx - px)
    if (s(ax, ay, bx, by, cx, cy) * s(ax, ay, bx, by, dx, dy) > 0 || s(cx, cy, dx, dy, ax, ay) * s(cx, cy, dx, dy, bx, by) > 0) continue
    const size = Math.min(j - i, k.n - (j - i))
    if (size > most) { most = size; best = [i, j] }
  }
  return best
}

/** An ellipse along the line from tail to nose. */
function along(x: number[], y: number[], tx: number, ty: number): number[] {
  const cx = (Math.min(...x) + Math.max(...x)) / 2, cy = (Math.min(...y) + Math.max(...y)) / 2
  let t = Math.atan2(cy - ty, cx - tx)
  if (t > Math.PI / 2) t -= Math.PI; else if (t < -Math.PI / 2) t += Math.PI
  if (Math.abs(t) < 0.12) t = 0
  const c = Math.cos(t), s = Math.sin(t), u = x.map((v, i) => (v - cx) * c + (y[i]! - cy) * s), w = x.map((v, i) => (y[i]! - cy) * c - (v - cx) * s)
  return [cx, cy, (Math.max(...u) - Math.min(...u)) / 2, (Math.max(...w) - Math.min(...w)) / 2, t]
}

interface Neck { /** which way the tail points, -1 is left */ side: number; body: [number[], number[]]; at: [number, number] }
const necks = new WeakMap<Geo, Neck | null>()

/** Where an outline narrows between the body of a fish and its tail. */
function pinched(k: Geo): Neck | null {
  let n = necks.get(k)
  if (n === undefined) necks.set(k, (n = k.closed || k.gap < 0.15 ? hollows(k) ?? narrows(k) : null))
  return n
}

/** Two hollows across from each other, a filled body on one side of them and on the other a tail that spreads, whichever way it leans. */
function hollows(k: Geo): Neck | null {
  const P = k.pockets, size = k.i1 - k.i0 + 1
  let best: Neck | null = null, least = Infinity
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
    const a = Math.min(P[i]!.at, P[j]!.at), b = Math.max(P[i]!.at, P[j]!.at), n = Math.hypot(k.x[a]! - k.x[b]!, k.y[a]! - k.y[b]!), nx = (k.x[a]! + k.x[b]!) / 2, ny = (k.y[a]! + k.y[b]!) / 2
    if (n >= least || b - a < 6 || size - (b - a) < 6) continue
    const half = (from: number, to: number) => { const xs: number[] = [], ys: number[] = []; for (let q = from; q !== to; q = q === k.i1 ? k.i0 : q + 1) { xs.push(k.x[q]!); ys.push(k.y[q]!) } xs.push(k.x[to]!); ys.push(k.y[to]!); return { xs, ys, A: Math.abs(xs.reduce((s, x, q) => { const r = (q + 1) % xs.length; return s + x * ys[r]! - xs[r]! * ys[q]! }, 0)) / 2 } }
    const one = half(a, b), two = half(b, a), [B, T] = one.A > two.A ? [one, two] : [two, one]
    if (T.A < 0.04 * B.A || T.A > 0.75 * B.A) continue
    // from the neck to the middle of the body: fish swim, they do not stand
    const mean = (v: number[]) => (Math.min(...v) + Math.max(...v)) / 2, dx = mean(B.xs) - nx, dy = mean(B.ys) - ny, d = Math.hypot(dx, dy) || 1, c = dx / d, s = dy / d
    if (Math.abs(s) > 0.72) continue
    const lay = (h: typeof B) => h.xs.map((x, q) => [(x - nx) * c + (h.ys[q]! - ny) * s, (h.ys[q]! - ny) * c - (x - nx) * s] as [number, number]), across = (p: [number, number][]) => Math.max(...p.map((q) => q[1])) - Math.min(...p.map((q) => q[1]))
    const body = lay(B), tail = lay(T), L = Math.max(...body.map((q) => q[0])), W = across(body), S = across(tail), D = -Math.min(...tail.map((q) => q[0]))
    if (n > 0.66 * W || S < 1.25 * n || L < 0.75 * W || D > L || across(tail.filter((q) => q[0] < -0.45 * D)) < 0.75 * S || measure(B.xs, B.ys).solid < 0.88) continue
    least = n
    best = { side: -Math.sign(dx) || 1, body: [B.xs, B.ys], at: [nx, ny] }
  }
  return best
}

/** The same, told by its width from end to end: less of a waist, but level. */
function narrows(k: Geo): Neck | null {
  if (k.w < 1.25 * k.h || k.solid < 0.6) return null
  const N = 20, h = bands([{ ...k, x: k.y, y: k.x }], [k.box[1], k.box[0], k.box[3], k.box[2]], N).w
  for (const side of [-1, 1]) {
    const v = side < 0 ? h : h.slice().reverse()
    let at = 1
    for (let i = 2; i < 9; i++) if (v[i]! < v[at]!) at = i
    const tail = Math.max(...v.slice(0, at)), deep = Math.max(...v.slice(at + 1)), where = v.indexOf(deep, at + 1)
    if (tail < 1.35 * v[at]! || deep < 1.7 * v[at]! || tail > 1.15 * deep || tail < 0.28 * deep || v[N - 1]! > 0.6 * deep || where < at + 2 || where > N - 3) continue
    const x = side < 0 ? k.box[0] + ((at + 0.5) / N) * k.w : k.box[2] - ((at + 0.5) / N) * k.w, xs: number[] = [], ys: number[] = []
    for (let i = 0; i < k.n; i++) if ((x - k.x[i]!) * side > 0) { xs.push(k.x[i]!); ys.push(k.y[i]!) }
    if (xs.length > 7) return { side, body: [xs, ys], at: [x, (Math.min(...ys) + Math.max(...ys)) / 2] }
  }
  return null
}

/** Is it a good deal taller at the end that points away than where it is joined on? */
function fans(ks: Geo[], box: Edges, side: number): boolean {
  const { lo, hi } = bands(ks.map((k) => ({ ...k, x: k.y, y: k.x })), [box[1], box[0], box[3], box[2]], 9), tall = (i: number) => Math.max(0, hi[i]! - lo[i]!), at = (from: number) => Math.max(...[0, 1, 2].map((i) => tall(from + i)))
  return side < 0 ? at(0) > 1.25 * Math.min(tall(8) || tall(7), tall(7) || tall(8)) : at(6) > 1.25 * Math.min(tall(0) || tall(1), tall(1) || tall(0))
}

/**
 * A body that nearly shuts, and a line that starts at one end of it and goes over the other: the fish everybody draws in one go,
 * drawn in two. As one line it crosses itself where the tail begins.
 */
function ribbon(k: Geo, all: Geo[]): Geo[] {
  if (k.gap < 0.03 || k.gap > 0.3 || k.w < 1.05 * k.h || k.n < 8) return []
  const out: Geo[] = [], lim = 0.05 * k.diag, e = k.n - 1
  for (const s of all) {
    if (s === k || s.closed || madeOf(s, k) || s.diag < 0.2 * k.diag || s.diag > 0.8 * k.diag) continue
    for (const from of [0, s.n - 1]) for (const at of [0, e]) {
      if (Math.hypot(s.x[from]! - k.x[at]!, s.y[from]! - k.y[at]!) > lim) continue
      const xs = [...k.x], ys = [...k.y], sx = [...s.x], sy = [...s.y]
      if (at === 0) { xs.reverse(); ys.reverse() }
      if (from) { sx.reverse(); sy.reverse() }
      const one = measure([...xs, ...sx], [...ys, ...sy])
      one.of = [k, ...(s.of ?? [s])]
      out.push(one)
    }
  }
  return out
}

const fish: Finder = (g) => {
  const all = [...pieces(g)].sort((a, b) => b.diag - a.diag)
  let body: number[] | null = null, tail = 0, hull: Geo | null = null, fin: Geo[] = [], odd = false, sees = false
  // one line that runs round the body, crosses over and spreads into the tail
  for (const k of [...all.slice(0, 2), ...all.slice(0, 2).flatMap((q) => ribbon(q, all))]) {
    if (body || k.diag < 0.7 * g.diag || !k.cross || k.cross > 4 || k.w < 0.95 * k.h) continue
    const at = knot(k)
    if (!at) continue
    const [i, j] = at, loop = [[], []] as [number[], number[]], ends = [[], []] as [number[], number[]]
    for (let q = 0; q < k.n; q++) { const [a, b] = q > i && q <= j ? loop : ends; a.push(k.x[q]!); b.push(k.y[q]!) }
    const wide = (v: number[]) => Math.max(...v) - Math.min(...v), size = (v: [number[], number[]]) => wide(v[0]) * wide(v[1]), [B, T] = size(loop) > size(ends) ? [loop, ends] : [ends, loop]
    if (T[0].length < 4 || wide(B[0]) < 0.9 * wide(B[1])) continue
    const tx = (Math.min(...T[0]) + Math.max(...T[0])) / 2, ty = (Math.min(...T[1]) + Math.max(...T[1])) / 2, b = along(B[0], B[1], tx, ty)
    if (Math.abs(tx - b[0]!) < 0.55 * b[2]! || wide(T[0]) > 1.1 * wide(B[0]) || size(T) < 0.03 * size(B)) continue
    body = b; tail = Math.sign(tx - b[0]!); hull = k; odd = k.w < 1.2 * k.h
  }
  // or a body and a tail put to one end of it
  if (!hull) for (const k of bySize([...g.loops, ...g.m.filter((s) => !s.closed && s.gap < 0.2 && s.solid > 0.9 && s.circ > 0.6)]).slice(0, 2)) {
    if (sees || k.w < 0.9 * k.h || k.solid < 0.78 || k.w < 0.42 * g.w) continue
    const [x0, , x1] = k.box, y = midY(k), parts = pieces(g).filter((s) => !madeOf(k, s) && !s.of?.some((q) => madeOf(k, q))), ends = parts.filter((s) => Math.abs(midY(s) - y) < (s.h > k.h ? 0.5 : 0.42) * k.h && s.h > 0.28 * k.h && s.h < 2.4 * k.h && s.w < 1.4 * k.w && (s.closed || s.hullA > 0.18 * s.w * s.h))
    const left = ends.filter((s) => s.box[0] < x0 - 0.04 * k.w && midX(s) < x0 + 0.06 * k.w && s.box[2] > x0 - 0.1 * k.w), right = ends.filter((s) => s.box[2] > x1 + 0.04 * k.w && midX(s) > x1 - 0.06 * k.w && s.box[0] < x1 + 0.1 * k.w)
    if (!left.length === !right.length) continue
    const side = left.length ? -1 : 1, ks = left.length ? left : right, fan = fans(ks, span(ks), side), usual = g.loops.includes(k) && k.w > 1.12 * k.h && ks.some((s) => s.h < 1.6 * k.h && s.w < (fan ? 0.9 : 0.7) * k.w)
    // a tail out of the ordinary has to open out like a fan, and nothing else may hang on the body
    if (!usual && (!fan || parts.some((s) => !ks.some((q) => madeOf(q, s) || madeOf(s, q)) && s.diag > 0.5 * k.diag && !holds(k, midX(s), midY(s))))) continue
    // of two that would do, the body is the one with the eye
    const eye = g.m.some((e) => e !== k && e.diag < 0.45 * k.h && (midX(e) - midX(k)) * side < 0 && holds(k, midX(e), midY(e)))
    if (hull && !eye) continue
    // a tail that hangs lower than the middle, or higher, had better look like one
    if (!(fan && eye) && !ks.some((s) => Math.abs(midY(s) - y) < (s.h > k.h ? 0.5 : 0.34) * k.h)) continue
    fin = ks; tail = side; odd = !usual; sees = eye; hull = k
    body = along(Array.from(k.x), Array.from(k.y), tail < 0 ? x0 : x1, y)
  }
  // or one line round both, pinched where the tail begins
  const pinch = !body && all[0] && all[0].w > 0.8 * g.w && all[0].h > 0.6 * g.h && g.m.filter((k) => !madeOf(all[0]!, k) && !holds(all[0]!, midX(k), midY(k))).length < 4 ? pinched(all[0]) : null
  if (pinch) { body = along(...pinch.body, ...pinch.at); tail = pinch.side; hull = all[0]! }
  if (!body || !hull) { const k = biggest(g.loops) ?? g.joined[0] ?? null; return found(0.3, k, {}, ['outline', k ? [k] : []]) }
  const [cx, cy, rx, ry] = body as [number, number, number, number], own = hull, rest = g.m.filter((k) => !madeOf(own, k) && !fin.some((f) => madeOf(f, k))), front = (k: Geo) => ((midX(k) - cx) / rx) * -tail
  const inn = rest.filter((k) => Math.hypot((midX(k) - cx) / rx, (midY(k) - cy) / ry) < 1), eye = inn.filter((k) => front(k) > 0.1 && k.diag < 0.45 * ry * 2 && midY(k) < cy + 0.45 * ry).sort((a, b) => b.diag - a.diag), e = eye[0]
  const eyes = e ? inn.filter((k) => Math.hypot(midX(k) - midX(e), midY(k) - midY(e)) < 0.6 * e.diag + 3 && k.diag <= e.diag) : [], mouth = rest.filter((k) => !eyes.includes(k) && !k.closed && front(k) > 0.55 && k.diag < 0.9 * ry * 2 && midY(k) > cy - 0.3 * ry), fins = rest.filter((k) => !eyes.includes(k) && !mouth.includes(k) && Math.abs(midY(k) - cy) > 0.75 * ry && Math.abs(midX(k) - cx) < 0.9 * rx)
  const scale = inn.filter((k) => !eyes.includes(k) && !mouth.includes(k))
  return found(e && !odd ? 1 : 0.8, hull, { body, ...(e ? { eye: [midX(e), midY(e), Math.max(3, (e.w + e.h) / 4)] } : {}) }, ['outline', [hull]], ['fin', fin], ['eye', eyes], ['mouth', mouth], ['scale', scale], ['fin', fins])
}

const butterfly: Finder = (g) => {
  const body = g.m.filter((k) => k.h > 2 * k.w && k.h > 0.28 * g.h && Math.abs(midX(k) - g.cx) < 0.15 * g.w && k.w < 0.3 * g.w).sort((a, b) => b.h - a.h)[0], ax = body ? midX(body) : g.cx
  const wings = pieces(g).filter((k) => k !== body && !(body && k.of?.includes(body)) && k.hullA > 0.03 * g.w * g.h && k.diag > 0.2 * g.diag), left = wings.filter((k) => midX(k) < ax - 0.08 * g.w && k.box[2] < ax + 0.2 * g.w), right = wings.filter((k) => midX(k) > ax + 0.08 * g.w && k.box[0] > ax - 0.2 * g.w)
  const area = (ks: Geo[]) => ks.filter((k) => !k.of).reduce((s, k) => s + k.hullA, 0) || ks.reduce((s, k) => s + k.hullA, 0), l = area(left), r = area(right), even = l > 0 && r > 0 && l / r > 0.38 && l / r < 2.6
  // all four wings in one go: several loops through one middle
  const one = !even ? g.m.find((k) => k !== body && k.w > 0.75 * g.w && k.cross >= 2 && k.cross <= 9 && Math.abs(midX(k) - ax) < 0.12 * g.w && k.box[0] < ax - 0.3 * g.w && k.box[2] > ax + 0.3 * g.w) : undefined
  const feel = g.m.filter((k) => k !== body && !left.includes(k) && !right.includes(k) && k !== one && k.h > 0.6 * k.w * 0.8 && k.diag < 0.35 * g.diag && Math.abs(midX(k) - ax) < 0.28 * g.w && (body ? k.box[3] < body.box[1] + 0.25 * body.h || k.box[1] > body.box[3] - 0.25 * body.h : k.box[1] < g.box[1] + 0.2 * g.h))
  const down = body && feel.length ? feel.filter((k) => midY(k) > midY(body)).length > feel.length / 2 : false, head = g.m.filter((k) => k !== body && k.closed && roundish(k) && k.diag < 0.2 * g.diag && Math.abs(midX(k) - ax) < 0.08 * g.w && body && Math.abs((down ? body.box[3] : body.box[1]) - midY(k)) < 0.16 * g.h)
  const parts: Record<string, number[]> = body ? { body: down ? [ax, body.box[3], ax, body.box[1]] : [ax, body.box[1], ax, body.box[3]] } : {}
  const wing = [...left, ...right, ...(one ? [one] : [])], on = g.m.filter((k) => k !== body && !wing.includes(k) && !feel.includes(k) && !head.includes(k) && wing.some((w) => holds(w, midX(k), midY(k))))
  return found((even || one) && body ? 1 : even && left.length > 1 && right.length > 1 ? 0.8 : one && feel.length > 1 ? 0.7 : 0.2, null, parts, ['body', body ? [body] : []], ['head', head], ['antenna', feel], ['wing', wing], ['wing', on])
}

/** The butterfly from the textbook: a thin body, two wings on either side of it, feelers, and nothing else. */
export function isTextbook(f: Found | null, g: Group): boolean {
  if (!f || f.fit < 1 || f.roles.size < g.m.length) return false
  const of = (r: string) => [...f.roles].filter(([, role]) => role === r).map(([k]) => k), wings = of('wing').filter((k) => k.closed || k.gap < 0.3), body = of('body')[0]
  if (!body || of('antenna').length < 2 || wings.length !== 4) return false
  const y = midY(body), left = wings.filter((k) => midX(k) < midX(body))
  return left.length === 2 && wings.some((k) => midY(k) < y) && wings.some((k) => midY(k) > y)
}

/** Two wings and nothing else: a shallow m or v. Anything more detailed is a bird seen from the side. */
export function isGull(g: Group): boolean {
  if (g.m.length > 2 || g.w < 1.25 * g.h) return false
  if (g.m.length === 2) { const [a, b] = midX(g.m[0]!) < midX(g.m[1]!) ? g.m : [g.m[1]!, g.m[0]!]; return a!.straight > 0.6 && b!.straight > 0.6 && !a!.closed && !b!.closed && Math.abs(a!.w - b!.w) < 0.6 * Math.max(a!.w, b!.w) && a!.box[2] - b!.box[0] < 0.35 * g.w && Math.abs(midY(a!) - midY(b!)) < 0.5 * g.h && (isPeak(a!) || isPeak(b!) || (a!.y[0]! < a!.y[a!.n - 1]!) !== (b!.y[0]! < b!.y[b!.n - 1]!)) }
  const k = g.m[0]!, e = k.n - 1
  if (k.closed || k.cross || k.revX || k.straight < 0.45) return false
  // the dip between the wings lies near the middle, with a hump on either side
  let dip = -1, low = -Infinity
  for (let i = Math.floor(e * 0.3); i <= e * 0.7; i++) if (k.y[i]! > low) { low = k.y[i]!; dip = i }
  let l = Infinity, r = Infinity
  for (let i = 0; i < dip; i++) l = Math.min(l, k.y[i]!)
  for (let i = dip + 1; i <= e; i++) r = Math.min(r, k.y[i]!)
  return low - l > 0.4 * k.h && low - r > 0.4 * k.h && Math.abs(k.x[dip]! - midX(k)) < 0.17 * k.w && k.revY <= 3
}

/** A beak: small, pointed, sticking out sideways from a head. Returns its tip. */
function beakOn(k: Geo, head: Geo): [number, number, number, number] | null {
  if (k.diag > 0.9 * head.diag || k.diag < 0.08 * head.diag || k.straight > 0.9 || Math.abs(midY(k) - midY(head)) > 0.45 * head.h) return null
  const side = midX(k) > midX(head) ? 1 : -1, edge = side > 0 ? head.box[2] : head.box[0], out = side > 0 ? k.box[2] - edge : edge - k.box[0]
  if (out < 0.07 * head.w || Math.abs(midX(k) - midX(head)) < 0.32 * head.w || !(isTri(k) || k.corners.length === 1 || (k.closed && k.w > 1.1 * k.h) || k.triR > 0.6)) return null
  let t = 0
  for (let i = 1; i < k.n; i++) if ((k.x[i]! - k.x[t]!) * side > 0) t = i
  // the tip has to be the point, with the open side toward the head
  if (Math.abs(k.y[t]! - midY(k)) > 0.45 * k.h + 1) return null
  return [side > 0 ? k.box[0] : k.box[2], midY(k), k.x[t]!, k.y[t]!]
}

const bird: Finder = (g) => {
  if (isGull(g)) return found(1, null, {}, ['wing', g.m])
  // a body or a head may be left open where something else covers it
  const loops = bySize([...g.loops, ...g.m.filter((k) => !k.closed && k.gap < 0.36 && k.circ > 0.7 && k.solid > 0.88 && !g.loops.some((l) => l.of?.includes(k)))]).filter((k) => k.solid > 0.7), body = loops[0]
  if (!body || body.hullA < 0.1 * g.w * g.h) return found(0.3, body ?? null, {}, ['outline', body ? [body] : []])
  // a head of its own at one upper end of the body, or none
  const heads = loops.slice(1).filter((k) => roundish(k) && k.diag > 0.2 * body.diag && k.diag < 0.95 * body.diag && midY(k) < midY(body) + 0.1 * body.h && !holds(body, midX(k), midY(k)) && k.box[1] < body.box[1] + 0.35 * body.h), head = heads[0], hub = head ?? body
  // a pair of ears
  if ((heads.length > 1 && heads[1]!.diag > 0.55 * heads[0]!.diag) || (head && head.diag > 0.78 * body.diag && Math.abs(midY(head) - midY(body)) < 0.25 * body.h)) return found(0.2, body, {}, ['outline', [body]])
  let beak: [number, number, number, number] | null = null, bill: Geo[] = []
  for (const k of [...g.m, ...g.joined]) { if (beak || madeOf(hub, k) || madeOf(body, k)) continue; const b = beakOn(k, hub); if (b) { beak = b; bill = [k] } }
  if (!beak && body.w > 2.9 * body.h) return found(0.2, body, {}, ['outline', [body]]) // more of a dachshund
  const dot = beak || head ? undefined : g.m.find((k) => k.diag < 0.3 * body.diag && midY(k) < midY(body) && holds(body, midX(k), midY(k))) // it looks that way
  const side = Math.sign(beak ? beak[2] - midX(hub) : midX(head ?? dot ?? body) - midX(body)) || 1, rest = g.m.filter((k) => !madeOf(body, k) && !(head && madeOf(head, k)) && !bill.some((b) => madeOf(b, k)))
  // the belly may be a line of its own
  const belly = rest.filter((k) => !k.closed && k.diag > 0.5 * body.diag && k.w > 1.1 * k.h && k.box[1] < body.box[3] && k.box[3] > body.box[3] && touches(k, body)), [tx0, , tx1, low] = span([body, ...belly])
  const down = rest.filter((k) => !k.closed && k.box[3] > low + 0.12 * body.h && k.box[1] > midY(body) && k.box[1] < low + 0.2 * body.h && k.w < 0.5 * body.w && midX(k) > tx0 - 0.05 * body.w && midX(k) < tx1 + 0.05 * body.w), legs = down.filter((k) => !belly.includes(k) && k.h > 0.6 * Math.max(...down.map((l) => l.h))), feet = rest.filter((k) => !legs.includes(k) && legs.some((l) => Math.hypot(midX(k) - midX(l), midY(k) - l.box[3]) < 0.4 * l.h || (k.diag < 0.8 * l.h && touches(k, l, 8))))
  const eye = rest.filter((k) => k.diag < 0.4 * hub.diag && holds(hub, midX(k), midY(k)) && (midX(k) - midX(hub)) * side > -0.3 * hub.w && midY(k) < midY(hub) + 0.2 * hub.h), more = rest.filter((k) => ![...legs, ...feet, ...eye, ...belly].includes(k))
  const ring = more.filter((k) => k.circ > 0.5 && k.diag > 0.45 * body.diag), tail = more.filter((k) => (midX(k) - midX(body)) * -side > 0.42 * body.w && !ring.some((r) => r === k || holds(r, midX(k), midY(k)))), wing = more.filter((k) => !tail.includes(k) && (holds(body, midX(k), midY(k)) || k.box[1] < midY(body)) && (k.diag > 0.15 * body.diag || ring.some((r) => holds(r, midX(k), midY(k)))))
  const stand = legs.length === 1 || legs.length === 2, odd = more.length - tail.length - wing.length, shut = body.closed && (!head || head.closed || !!head.of) || !!body.of
  // head, beak and tail in one line, with an eye near one end of it, high up, and a leg or two below
  const profile = !beak && !head && shut && eye.length > 0 && eye.length < 3 && stand && !odd && more.length < 3 && Math.abs(midX(eye[0]!) - midX(body)) > 0.18 * body.w && midY(eye[0]!) < midY(body)
  // two eyes side by side look at us from a cat; and what is left open has to have everything else
  const fit = features(within(g, hub)) ? 0.2 : !shut && !(eye.length && stand && beak) ? 0.25 : beak && head && (eye.length || stand || tail.length || wing.length) && legs.length < 3 && odd < 3 && more.length < 9 ? 1 : beak && eye.length && stand && odd < 3 && more.length < 9 ? 1 : profile || (beak && (stand || eye.length || head)) ? 0.8 : head && legs.length === 2 ? 0.7 : 0.25
  const parts: Record<string, number[]> = { body: headOf(body) }
  if (head) parts.head = disc(head)
  if (beak) parts.beak = beak
  if (eye.length) parts.eye = [midX(eye[0]!), midY(eye[0]!)]
  if (legs.length) parts.legs = legs.flatMap((k) => { const e = k.y[0]! < k.y[k.n - 1]! ? 0 : k.n - 1; return [k.x[e]!, k.y[e]!, k.x[k.n - 1 - e]!, k.y[k.n - 1 - e]!] })
  return found(fit, head ? null : body, parts, [head ? 'body' : 'outline', [body]], ['body', belly], ['head', head ? [head] : []], ['beak', bill], ['eye', eye], ['leg', [...legs, ...feet]], ['tail', tail], ['wing', wing])
}

const figure: Finder = (g) => {
  const stick = sticks(g), robe = stick && stick.fit >= 1 ? null : clothed(g)
  return robe && robe.fit > (stick?.fit ?? 0) ? robe : stick
}

/**
 * A head, a body under it, limbs that leave the body. Which upright is the body? Mostly the longest one that hangs from the head,
 * but under a large head a leg may be longer: whichever makes the whole of a person of it.
 */
const sticks: Finder = (g) => {
  const first = built(g, 0)
  let best = first?.of ?? null
  for (let n = 1; first && n < first.spines && (best?.fit ?? 0) < 1; n++) { const next = built(g, n)?.of; if (next && next.fit > (best?.fit ?? 0)) best = next }
  return best
}

function built(g: Group, nth: number): { of: Found | null; spines: number } | null {
  const head = g.loops.filter((k) => roundish(k) && k.pockets.length < 4 && k.box[1] < g.box[1] + 0.2 * g.h && k.h < 0.5 * g.h && k.diag > 0.08 * g.diag).sort((a, b) => b.hullA - a.hullA)[0]
  if (!head) return null
  const hx = midX(head), r = (head.w + head.h) / 4, chin = head.box[3], inside = g.m.filter((k) => !madeOf(head, k) && holds(head, midX(k), midY(k)) && k.box[3] < chin + 0.3 * r), rest = g.m.filter((k) => !madeOf(head, k) && !inside.includes(k))
  // hair hangs down beside the face, a hat sits on top of it
  const locks = rest.filter((k) => !k.closed && k.box[1] < midY(head) + 0.2 * r && k.box[1] > head.box[1] - 0.5 * r && k.box[3] > midY(head) && k.box[3] < chin + 3.2 * r && k.h > 0.8 * r && k.h > 1.2 * k.w && Math.abs(midX(k) - hx) > 0.6 * r && Math.abs(midX(k) - hx) < 1.9 * r)
  const top = rest.filter((k) => !locks.includes(k) && midY(k) < head.box[1] + 0.35 * r && k.box[3] < midY(head)), limbsOf = rest.filter((k) => !locks.includes(k) && !top.includes(k))
  const face = features(within(g, head)), eyes = inside.filter((k) => face ? face.eyes.some((e) => Math.hypot(midX(k) - midX(e.k), midY(k) - midY(e.k)) < 0.3 * r) : k.diag < 0.5 * r && midY(k) < midY(head) + 0.1 * r), mouth = inside.filter((k) => !eyes.includes(k) && midY(k) > midY(head))
  // a dress or a boxy body, or else the longest upright that hangs from the head
  const torso = biggest(g.loops.filter((k) => k !== head && Math.abs(midX(k) - hx) < 1.2 * r && k.box[1] < chin + r && k.box[1] > chin - 1.2 * r && k.h > r))
  const topOf = (k: Geo) => (k.y[0]! < k.y[k.n - 1]! ? 0 : k.n - 1), uprights = limbsOf.filter((k) => !k.closed && k.h > 0.9 * r && k.h > 1.1 * k.w && Math.hypot(k.x[topOf(k)]! - hx, k.y[topOf(k)]! - chin) < 1.5 * r).sort((a, b) => b.h * b.straight - a.h * a.straight), spine = uprights[nth], spines = torso ? 1 : Math.min(5, uprights.length)
  const body = torso ?? spine, trim: [string, Geo[]][] = [['eye', eyes], ['mouth', mouth], ['hair', locks], [top.some((k) => k.w > r && (k.closed || k.hullA > 0.3 * k.w * k.h)) ? 'hat' : 'hair', top]]
  if (!body || body.box[3] - chin < 0.8 * r) return { of: bust(g, head, limbsOf, trim), spines }
  let nx = hx, ny = chin, px = midX(body), py = body.box[3]
  if (body === spine) { const e = topOf(body), f = body.n - 1 - e; nx = body.x[e]!; ny = Math.max(chin - 0.3 * r, body.y[e]!); px = body.x[f]!; py = body.y[f]! }
  const tall = py - ny, wide = (torso ? torso.w / 2 : 0) + 0.7 * r, limbs: { k: Geo; leg: boolean }[] = [], arms: number[] = [], legs: number[] = []
  if (tall < 0.8 * r) return { of: null, spines }
  for (const k of limbsOf) {
    if (madeOf(body, k) || k.len < 0.5 * r) continue
    // the joint is where the stroke comes nearest to the body's axis
    let j = 0, near = Infinity
    for (let i = 0; i < k.n; i++) { const t = Math.max(0, Math.min(1, (k.y[i]! - ny) / tall)), d = Math.hypot(k.x[i]! - (nx + (px - nx) * t), k.y[i]! - (ny + tall * t)); if (d < near) { near = d; j = i } }
    // legs may start a little below the body
    if (near > (k.y[j]! > py ? Math.max(wide, 1.15 * r) : wide)) continue
    // a stroke that comes back to where it began is one limb, not two: the crossed legs of somebody who sits
    const loop = k.closed || k.gap < 0.2, t = Math.max(0, Math.min(1, (k.y[j]! - ny) / tall)), leg = t > 0.78 && (loop ? k.box[3] : Math.max(k.y[0]!, k.y[k.n - 1]!)) > py + 0.3 * r
    let used = false, far = 0
    for (let i = 1; i < k.n; i++) if (Math.hypot(k.x[i]! - k.x[j]!, k.y[i]! - k.y[j]!) > Math.hypot(k.x[far]! - k.x[j]!, k.y[far]! - k.y[j]!)) far = i
    for (const i of loop ? [far] : [0, k.n - 1]) if (Math.hypot(k.x[i]! - k.x[j]!, k.y[i]! - k.y[j]!) > 0.6 * r) { used = true; (leg ? legs : arms).push(leg ? px : nx + (px - nx) * t, leg ? py : ny + tall * t, k.x[i]!, k.y[i]!) }
    if (used) limbs.push({ k, leg })
  }
  const parts: Record<string, number[]> = { head: [hx, midY(head), r], body: [nx, ny, px, py] }
  if (arms.length) parts.arms = arms.slice(0, 8)
  if (legs.length) parts.legs = legs.slice(0, 8)
  // narrow at the shoulders, wide at the hem
  const w = torso ? bands(torso.of ?? [torso], torso.box).w : [], dress = !!torso && (isTri(torso) || w[1]! + w[2]! < 0.75 * (w[7]! + w[8]!)) && w[8]! > w[1]!
  if (torso && dress) {
    const low = torso.box[3] - 0.18 * torso.h
    let a = Infinity, b = -Infinity, ay = 0, by = 0
    for (let i = 0; i < torso.n; i++) if (torso.y[i]! > low) { if (torso.x[i]! < a) { a = torso.x[i]!; ay = torso.y[i]! } if (torso.x[i]! > b) { b = torso.x[i]!; by = torso.y[i]! } }
    parts.skirt = [midX(torso), torso.box[1], a, ay, b, by]
  }
  const fit = legs.length >= 8 && arms.length >= 8 ? 1 : legs.length >= 8 || (legs.length && arms.length) ? 0.8 : arms.length >= 8 ? 0.4 : 0.15
  return { spines, of: found(fit, null, parts, ['head', [head]], ...trim, [dress ? 'dress' : 'body', [body]], ['arm', limbs.filter((l) => !l.leg).map((l) => l.k)], ['leg', limbs.filter((l) => l.leg).map((l) => l.k)]) }
}

/** A head on shoulders, cut off at the chest: somebody sitting for a portrait. */
function bust(g: Group, head: Geo, rest: Geo[], trim: [string, Geo[]][]): Found | null {
  const hx = midX(head), r = (head.w + head.h) / 4, chin = head.box[3], chest = rest.filter((k) => k.box[1] > midY(head) - 0.2 * r && k.box[1] < chin + 1.4 * r && Math.abs(midX(k) - hx) < 2.6 * r)
  if (!chest.length || chest.length < rest.length * 0.7) return null
  const [x0, y0, x1, y1] = span(chest)
  // as wide as the head and more, on both sides of it, and close below
  if (x1 - x0 < 1.9 * r || hx - x0 < 0.7 * r || x1 - hx < 0.7 * r || y1 - chin < 0.7 * r || y0 > chin + 0.6 * r || y1 - y0 > 6 * r || x1 - x0 > 7 * r) return null
  // shoulders slope down from the neck: ink on either side reaches lower than where it starts
  const slopes = (s: number) => chest.some((k) => { let far = 0; for (let i = 1; i < k.n; i++) if ((k.x[i]! - k.x[far]!) * s > 0) far = i; return (k.x[far]! - hx) * s > 0.7 * r && k.y[far]! > chin - 0.1 * r })
  if (!slopes(-1) || !slopes(1)) return null
  return found(0.7, null, { head: [hx, midY(head), r], body: [hx, chin, hx, y1], bust: [1] }, ['head', [head]], ...trim, ['body', chest])
}

/** One deep notch at the top, a point at the bottom, both sides full. */
const heart: Finder = (g) => {
  const k = biggest(g.loops)
  if (!k || k.diag < 0.85 * g.diag) return null
  const notch = k.pockets.filter((p) => p.ang < -0.7 && p.ang > -2.44 && p.depth > 0.03), { w } = bands(k.of ?? [k], k.box)
  return found(notch.length === 1 && k.pockets.length < 4 && k.solid > 0.72 && w[1]! > 0.6 && w[9]! < 0.5 && w[7]! < 0.85 && w[8]! < w[6]! && g.m.length <= 3 ? 1 : 0.1, k, {}, ['outline', [k]])
}

const snowman: Finder = (g) => {
  const c = bySize(g.loops).filter((k) => roundish(k) && Math.abs(midX(k) - g.cx) < 0.25 * g.w && (k.w > 0.18 * g.w || (k.w > 0.13 * g.w && k.h > 0.12 * g.h))).sort((a, b) => a.box[1] - b.box[1]), balls: Geo[] = []
  // each ball sits on the next one down
  for (const k of c) { const up = balls[balls.length - 1]; if (!up || (k.box[1] > midY(up) && k.box[1] < up.box[3] + 0.3 * k.h && k.w > 0.7 * up.w)) balls.push(k) }
  // the lowest one is often left open where it meets the one above
  const last = balls[balls.length - 1], base = last && g.m.filter((k) => !k.closed && k.circ > 0.42 && k.gap < 0.4 && k.w > 1.05 * last.w && k.w < 3 * last.w && midY(k) > last.box[3] - 0.1 * last.h && k.box[1] < last.box[3] + 0.3 * last.h && Math.abs(midX(k) - midX(last)) < 0.5 * k.w)[0]
  if (base && !balls.some((b) => madeOf(b, base))) balls.push(base)
  const head = balls[0]
  if (!head || balls.length < 2 || balls.length > 4) return found(0.2, null, {}, ['ball', c])
  const rest = g.m.filter((k) => !balls.some((b) => madeOf(b, k))), inHead = rest.filter((k) => holds(head, midX(k), midY(k))), look = features(within(g, head)), eyes = inHead.filter((k) => (look ? look.eyes.some((e) => Math.hypot(midX(e.k) - midX(k), midY(e.k) - midY(k)) < 0.14 * head.w) : midY(k) < midY(head) && k.diag < 0.25 * head.diag))
  const low = inHead.filter((k) => !eyes.includes(k)), mouth = low.filter((k) => midY(k) > midY(head) + 0.12 * head.h && (k.w > 0.2 * head.w || low.length > 3)), nose = low.filter((k) => !mouth.includes(k))
  const by = (k: Geo, b: Geo) => { const x = midX(b), y = midY(b), r = (b.w + b.h) / 4; for (let i = 0; i < k.n; i++) if (Math.abs(Math.hypot(k.x[i]! - x, k.y[i]! - y) - r) < 0.35 * r) return true; return false }
  const hat = rest.filter((k) => !inHead.includes(k) && midY(k) < head.box[1] + 0.25 * head.h && k.box[3] < midY(head) && k.box[3] > head.box[1] - 0.9 * head.h && Math.abs(midX(k) - midX(head)) < 0.75 * head.w), button = rest.filter((k) => balls.slice(1).some((b) => holds(b, midX(k), midY(k)) && Math.abs(midX(k) - midX(b)) < 0.2 * b.w) && k.diag < 0.3 * head.diag)
  const arm = rest.filter((k) => !inHead.includes(k) && !hat.includes(k) && !button.includes(k) && k.diag > 0.25 * head.diag && midY(k) > head.box[3] - 0.5 * head.h && balls.slice(1).some((b) => by(k, b) && (midX(k) < midX(b) - 0.32 * b.w || midX(k) > midX(b) + 0.32 * b.w) && k.box[3] < b.box[3] + 0.2 * b.h))
  const scarf = rest.filter((k) => ![...inHead, ...hat, ...button, ...arm].includes(k) && Math.abs(midY(k) - head.box[3]) < 0.3 * head.h)
  const top = hat.length ? span(hat) : null
  return found(1, null, { balls: balls.flatMap(disc), ...(top ? { hat: [top[0], top[1], top[2] - top[0], top[3] - top[1]] } : {}) }, ['ball', balls], ['hat', hat], ['eye', eyes], ['nose', nose], ['mouth', mouth], ['button', button], ['arm', arm], ['scarf', scarf])
}

const eye: Finder = (g) => {
  const lid = biggest(g.loops), iris = lid ? bySize(g.loops).find((k) => k !== lid && roundish(k) && holds(lid, midX(k), midY(k)) && k.diag > 0.2 * lid.diag) : undefined
  if (!lid) return null
  const rest = g.m.filter((k) => !madeOf(lid, k) && k !== iris), pupil = iris ? rest.filter((k) => holds(iris, midX(k), midY(k)) && k.diag < 0.75 * iris.diag) : [], p = pupil[0], brow = rest.filter((k) => !k.closed && k.w > 0.6 * lid.w && k.w > 2 * k.h && k.box[3] < lid.box[1] + 0.25 * lid.h && midY(k) < lid.box[1])
  const lash = rest.filter((k) => !brow.includes(k) && !pupil.includes(k) && !k.closed && k.diag < 0.45 * lid.diag && !holds(lid, midX(k), midY(k)))
  return found(iris && lid.w > 1.25 * lid.h ? 1 : 0.2, lid, { ...(iris ? { iris: disc(iris) } : {}), ...(p ? { pupil: [midX(p), midY(p)] } : {}) }, ['outline', [lid]], ['iris', iris ? [iris] : []], ['pupil', pupil], ['brow', brow], ['lash', lash])
}

export const CREATURES = { face, figure, cat, dog, fish, butterfly, bird, heart, snowman, eye } satisfies Record<string, Finder>
