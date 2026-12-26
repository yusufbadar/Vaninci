/**
 * The engine reads the drawing; a portraitist corrects it in two places. A big face whose shoulders are two loose
 * lines is a portrait, not a view with two roads. Two marks over a curve are a face, though nobody drew the head.
 */
import type { CleanStroke, Path, Scene, SceneObject } from '../../types.ts'
import { pastured } from './herd.ts'
import { shut } from '../../objects/lump.ts'
import { gathered, seated } from './gather.ts'
import { type Poly, area, bounds, clamp, envelope, flipped, inside, length, lerp, simplify } from './geom.ts'

/** Read as a road, a hill or a loose line, but it starts at the neck of a big face. */
const shoulder = (f: SceneObject, o: SceneObject) => (o.kind === 'path' || o.kind === 'line' || o.kind === 'hill' || o.kind === 'mountain') && o.box.y > f.box.y + f.box.h * 0.78 && o.box.x < f.box.x + f.box.w + f.box.h * 0.6 && o.box.x + o.box.w > f.box.x - f.box.h * 0.6
const mid = (q: CleanStroke) => [q.box.x + q.box.w / 2, q.box.y + q.box.h / 2] as const

/** Which strokes smile at us: a mouth, and an eye on either side above it. */
function smile(scene: Scene): { mouth: number; eyes: [number, number]; rest: number[] } | null {
  const all = scene.strokes.map((q, i) => ({ q, i })).filter(({ q }) => q.tool !== 'eraser' && q.role !== 'horizon')
  if (all.length < 3 || all.length > 9 || all.some(({ q }) => !q.thin)) return null
  const m = all.reduce((a, z) => (z.q.box.w > a.q.box.w ? z : a)), b = m.q.box, cx = b.x + b.w / 2
  if (b.w < 40 || b.h > b.w * 1.05 || length(m.q.pts) > b.w * 3) return null
  const above = all.filter(({ q, i }) => { const [x, y] = mid(q); return i !== m.i && y < b.y + b.h * 0.4 && x > b.x - b.w * 0.15 && x < b.x + b.w * 1.15 && Math.max(q.box.w, q.box.h) < b.w * 0.55 }).sort((p, z) => mid(p.q)[0] - mid(z.q)[0]), l = above[0], r = above[above.length - 1]
  if (!l || !r || l === r) return null
  const [lx, ly] = mid(l.q), [rx, ry] = mid(r.q), gap = rx - lx
  if (lx > cx - b.w * 0.06 || rx < cx + b.w * 0.06 || Math.abs(ly - ry) > gap * 0.45) return null
  // everything else must lie between the eyes and the mouth: a nose, a tooth, a second lip
  const rest = all.filter((z) => z !== m && z !== l && z !== r)
  if (rest.some(({ q }) => { const [x, y] = mid(q); return x < b.x - b.w * 0.2 || x > b.x + b.w * 1.2 || y < Math.min(ly, ry) - gap * 0.5 || y > b.y + b.h + gap * 0.3 })) return null
  return { mouth: m.i, eyes: [l.i, r.i], rest: rest.map((z) => z.i) }
}

/** A ring with lines hanging from it, all touching: somebody was taken for raindrops. */
function drenched(scene: Scene): { at: number; mine: number[]; head: number[] } | null {
  const at = scene.objects.findIndex((o) => o.kind === 'rain')
  if (at < 0 || scene.objects.some((o) => o.kind === 'figure')) return null
  const list = scene.objects[at]!.strokes.filter((i) => scene.strokes[i]!.role !== 'cloud'), box = (i: number) => scene.strokes[i]!.box
  for (const i of list) {
    const q = scene.strokes[i]!, b = q.box, r = Math.max(b.w, b.h) / 2
    if (!q.closed || r < 9 || r > 70 || Math.min(b.w, b.h) < r * 1.2) continue
    const mine = [i], near = (a: number, z: number) => { const p = scene.strokes[a]!.pts, m = scene.strokes[z]!.pts; for (let u = 0; u < p.length; u += 4) for (let v = 0; v < m.length; v += 4) if (Math.hypot(p[u]! - m[v]!, p[u + 1]! - m[v + 1]!) < r * 0.55 + 4) return true; return false }
    for (let grew = true; grew && mine.length < 9; ) { grew = false; for (const j of list) if (!mine.includes(j) && box(j).y + box(j).h > b.y + b.h * 0.6 && Math.max(box(j).w, box(j).h) < r * 7 && mine.some((m) => near(m, j))) { mine.push(j); grew = true } }
    if (mine.length > 2 && Math.max(...mine.map((j) => box(j).y + box(j).h)) > b.y + b.h * 1.9) return { at, mine, head: [b.x + b.w / 2, b.y + b.h / 2, r] }
  }
  return null
}

/** The largest small ring toward one end of a fish, and what lies inside it. */
function eyeOfFish(scene: Scene, o: SceneObject): number[] | null {
  const B = o.parts.body ? { x: o.parts.body[0]! - o.parts.body[2]!, w: o.parts.body[2]! * 2 } : o.box, cx = B.x + B.w / 2
  const rings = o.strokes.filter((i) => { const q = scene.strokes[i]!, b = q.box, m = Math.max(b.w, b.h); return q.closed && m < B.w * 0.26 && Math.min(b.w, b.h) > m * 0.55 && m > 5 && Math.abs(b.x + b.w / 2 - cx) > B.w * 0.14 && Math.abs(b.x + b.w / 2 - cx) < B.w * 0.5 }).sort((a, z) => scene.strokes[z]!.box.w - scene.strokes[a]!.box.w)
  // scales come in crowds; an eye is alone, or has one ring in it
  const big = rings[0] === undefined ? null : scene.strokes[rings[0]]!.box
  if (!big || rings.length > 3 || rings.some((i) => { const b = scene.strokes[i]!.box; return b.x < big.x - 2 || b.x + b.w > big.x + big.w + 2 })) return null
  return rings
}

/** A house whose parts nobody named: its largest loop is the wall, one on top of that the roof, small ones a door and windows. A ring on a stick beside it is a tree of its own. */
function named(scene: Scene): Scene {
  for (const [at, o] of scene.objects.entries()) {
    if (o.kind !== 'house' || o.parts.wall || o.strokes.some((i) => ['wall', 'roof', 'side', 'gable', 'outline'].includes(scene.strokes[i]!.role))) continue
    const all = o.strokes.filter((i) => scene.strokes[i]!.thin && scene.strokes[i]!.tool !== 'eraser'), box = (i: number) => scene.strokes[i]!.box, A = (i: number) => box(i).w * box(i).h, my = (i: number) => box(i).y + box(i).h / 2, mx = (i: number) => box(i).x + box(i).w / 2
    const loops = all.filter((i) => shut(scene.strokes[i]!) && Math.min(box(i).w, box(i).h) > 6).sort((p, q) => A(q) - A(p)), first = loops[0]
    if (first === undefined || A(first) < o.box.w * o.box.h * 0.12) continue
    const mate = loops.slice(1).find((i) => { const p = box(i), q = box(first); return A(i) > A(first) * 0.2 && Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x) > Math.min(p.w, q.w) * 0.6 && Math.abs(my(i) - my(first)) > Math.max(p.h, q.h) * 0.45 })
    const wall = mate !== undefined && my(mate) > my(first) ? mate : first, roof = mate === undefined ? undefined : wall === first ? mate : first, W = box(wall), role = new Map<number, string>(), parts: Record<string, number[]> = { ...o.parts }
    // wall and roof in one line: narrow at the top
    const e = envelope([scene.strokes[wall]!], W.y, W.y + W.h, 12), gable = roof === undefined && e.hi[1]! - e.lo[1]! < W.w * 0.55
    role.set(wall, gable ? 'outline' : 'wall')
    if (!gable) parts.wall = [W.x, W.y, W.w, W.h]
    const U = { x0: W.x, y0: W.y, x1: W.x + W.w, y1: W.y + W.h }
    if (roof !== undefined) { const R = box(roof), p = scene.strokes[roof]!.pts; let n = 0, x = 0; for (let i = 0; i < p.length; i += 2) if (p[i + 1]! < R.y + R.h * 0.08) { x += p[i]!; n++ }; role.set(roof, 'roof'); parts.peak = [n ? x / n : R.x + R.w / 2, R.y]; U.x0 = Math.min(U.x0, R.x); U.x1 = Math.max(U.x1, R.x + R.w); U.y0 = Math.min(U.y0, R.y) }
    const inner = loops.filter((i) => !role.has(i) && mx(i) > W.x && mx(i) < W.x + W.w && my(i) > W.y && my(i) < W.y + W.h), door = inner.filter((i) => box(i).y + box(i).h > W.y + W.h * 0.88 && box(i).h > box(i).w * 0.9).sort((p, q) => box(q).y + box(q).h - box(p).y - box(p).h)[0]
    for (const i of inner) role.set(i, i === door ? 'door' : 'window')
    if (door !== undefined) { const d = box(door); parts.door = [d.x, d.y, d.w, d.h] }
    for (const i of all) if (!role.has(i) && mx(i) > U.x0 && mx(i) < U.x1 && my(i) < U.y0 + (U.y1 - U.y0) * 0.25 && box(i).w < W.w * 0.24) { const c = box(i); if (!parts.chimney) { parts.chimney = [c.x, c.y, c.w, c.h]; role.set(i, 'chimney') } }
    const wide = (U.x1 - U.x0) * 0.03, out = all.filter((i) => !role.has(i) && (mx(i) < U.x0 - wide || mx(i) > U.x1 + wide)), ring = out.find((i) => loops.includes(i)), stick = ring === undefined ? undefined : out.find((i) => i !== ring && box(i).h > box(i).w * 2 && mx(i) > box(ring).x && mx(i) < box(ring).x + box(ring).w && my(i) > my(ring))
    let objects = scene.objects.map((z, i): SceneObject => (i === at ? { ...z, parts } : z)), planted: number[] = []
    if (ring !== undefined && stick !== undefined) {
      planted = [ring, stick]; const p = box(ring), q = box(stick), x = Math.min(p.x, q.x), y = Math.min(p.y, q.y), w = Math.max(p.x + p.w, q.x + q.w) - x, h = Math.max(p.y + p.h, q.y + q.h) - y
      const home = { x: Math.min(...o.strokes.filter((i) => !planted.includes(i)).map((i) => box(i).x)), y: o.box.y, w: 0, h: o.box.h }; home.w = Math.max(...o.strokes.filter((i) => !planted.includes(i)).map((i) => box(i).x + box(i).w)) - home.x
      objects = [...objects.map((z, i): SceneObject => (i === at ? { ...z, box: home, strokes: z.strokes.filter((j) => !planted.includes(j)) } : z)), { kind: 'tree', conf: 0.6, box: { x, y, w, h }, strokes: planted, outline: null, tint: null, parts: {}, z: o.z + 0.5 }]
    }
    scene = { ...scene, objects, strokes: scene.strokes.map((q, i) => (planted.includes(i) ? { ...q, object: scene.objects.length, role: i === ring ? 'crown' : 'trunk' } : role.has(i) ? { ...q, role: role.get(i)! } : q)) }
  }
  return scene
}

/** A head without a closed outline whose skull the engine found all the same: the line that runs round it is its outline, a wider one the hair, and what hangs beside a face are ears. */
function headed(scene: Scene): Scene {
  for (const [at, o] of scene.objects.entries()) {
    const k = o.parts.skull
    if (o.kind !== 'face' || !k || k.length < 14) continue
    const [sx, sy, rx, ry] = k as [number, number, number, number], role = new Map<number, string>(), blind = !o.outline && !o.parts.mouth && !o.parts.eyeL, mx = (q: CleanStroke) => q.box.x + q.box.w / 2, my = (q: CleanStroke) => q.box.y + q.box.h / 2
    let outline = o.outline
    for (const i of o.strokes) {
      const q = scene.strokes[i]!, b = q.box
      if (!q.thin) continue
      if (q.role === 'hair' && Math.abs(mx(q) - sx) > rx * 0.85 && b.w < rx * 1.3 && b.h < ry * 1.7 && b.y + b.h > sy - ry * 0.5) role.set(i, 'ear')
      if (!blind || q.role !== '') continue
      if (b.x < sx - rx * 1.15 && b.x + b.w > sx + rx * 1.15 && b.y < sy - ry * 0.7) role.set(i, 'hair')
      else if (!outline && b.w > rx * 1.4 && b.w < rx * 2.6 && b.h > ry * 1.2 && b.h < ry * 2.5 && Math.abs(mx(q) - sx) < rx * 0.4) { outline = q.pts; role.set(i, 'outline') }
      else if (Math.abs(mx(q) - sx) < rx * 0.7 && b.w < rx * 1.2) role.set(i, my(q) < k[5]! + ry * 0.14 && b.w < rx * 0.5 ? 'eye' : my(q) > k[9]! - ry * 0.14 ? 'mouth' : 'nose')
    }
    if (!role.size && !blind) continue
    const parts = blind ? { ...o.parts, eyeL: [k[4]!, k[5]!], eyeR: [k[6]!, k[7]!], mouth: k.slice(8, 14) } : o.parts
    scene = { ...scene, objects: scene.objects.map((z, i): SceneObject => (i === at ? { ...z, parts, outline } : z)), strokes: scene.strokes.map((q, i) => (role.has(i) ? { ...q, role: role.get(i)! } : q)) }
  }
  return scene
}

/** Two or three bright rings on strings that hang in the air are balloons, not trees. */
function aloft(scene: Scene): Scene {
  const toy = scene.objects.map((o) => {
    if (o.kind !== 'tree' || o.strokes.length !== 2) return false
    const [a, z] = o.strokes.map((i) => scene.strokes[i]!) as [CleanStroke, CleanStroke], [ring, rope] = a.closed ? [a, z] : [z, a], [r, g, b] = ring.color
    return ring.closed && !rope.closed && !ring.neutral && !(g > r * 1.05 && g > b * 1.05) && rope.box.y + rope.box.h < scene.horizon - 30 && rope.box.w < rope.box.h
  }), n = toy.filter(Boolean).length
  if (n < 2) return scene
  return { ...scene, objects: scene.objects.map((o, i): SceneObject => (toy[i] ? { ...o, kind: 'balloon', parts: {} } : o)), strokes: scene.strokes.map((q) => (toy[q.object] ? { ...q, role: q.closed ? 'outline' : 'rope' } : q)) }
}

/** The scene as he sees it, and the numbers of the objects that something else took over. */
/** A closed body with one open arc hanging on its side is a cup with its handle: the body, and the arc. */
function mugs(scene: Scene): [number, number][] {
  const out: [number, number][] = []
  for (const [at, o] of scene.objects.entries()) {
    const p = o.outline, b = o.box, S = Math.max(b.w, b.h)
    if (o.kind !== 'form' || !p || S < 40 || b.w > b.h * 2.4 || b.h > b.w * 2.6) continue
    const touches = (x: number, y: number) => { for (let i = 0, k = p.length - 2; i < p.length; k = i, i += 2) { const dx = p[i]! - p[k]!, dy = p[i + 1]! - p[k + 1]!, t = Math.max(0, Math.min(1, ((x - p[k]!) * dx + (y - p[k + 1]!) * dy) / (dx * dx + dy * dy || 1))); if (Math.hypot(p[k]! + dx * t - x, p[k + 1]! + dy * t - y) < S * 0.14) return true } return false }
    const arm = scene.objects.findIndex(({ kind, box: c, strokes: own }, i) => {
      const q = scene.strokes[own[0]!], beyond = c.x + c.w / 2 > b.x + b.w / 2 ? c.x + c.w - b.x - b.w : b.x - c.x
      return i !== at && kind === 'line' && own.length === 1 && !!q && q.thin && !q.closed && q.pts.length > 10 && beyond > b.w * 0.12 && c.w < b.w * 0.8 && c.h > b.h * 0.2 && c.h < b.h * 1.05 && touches(q.pts[0]!, q.pts[1]!) && touches(q.pts[q.pts.length - 2]!, q.pts[q.pts.length - 1]!)
    })
    if (arm >= 0) out.push([at, arm])
  }
  return out
}

/** What letters are taken for: K for a path, D for a cup, X, M and A for mountains and firs, a small n for a house. */
const ALIKE = new Set<string>(['conifer', 'path', 'cup', 'mountain', 'hill', 'water', 'butterfly', 'bird', 'house', 'grass'])
/** What stays itself between letters: I (heart) U. */
const TOKENS = new Set<string>(['heart', 'star', 'sun', 'flower', 'face'])
const loose_ = (kind: string) => kind === 'line' || kind === 'form'
interface Letter { own: number[]; x0: number; x1: number; y0: number; y1: number; long: number; shut: boolean }
/**
 * What is writing: strokes gathered into letters, made one by one from left to right, about as tall as each other and
 * standing on one line. Gives the strokes of every word.
 */
function words(scene: Scene): number[][] {
  const { strokes, objects } = scene, runs: Letter[][] = [[]]
  if (strokes.length < 3 || strokes.length > 400) return []
  for (const [i, q] of strokes.entries()) {
    const kind = q.object >= 0 ? objects[q.object]!.kind : 'line', { x, y, w, h } = q.box, run = runs[runs.length - 1]!, c = run[run.length - 1]
    if (q.role === 'horizon' || TOKENS.has(kind)) continue
    const H = run.reduce((a, l) => Math.max(a, l.y1 - l.y0), h)
    // a line under the word is no letter, and nothing that has a name of its own is
    if (!q.thin || q.tool === 'eraser' || !(loose_(kind) || ALIKE.has(kind)) || w > Math.max(H * 1.7, 200)) { runs.push([]); continue }
    const near = !!c && y < c.y1 + H * 0.35 && y + h > c.y0 - H * 0.35, ends = Math.hypot(q.pts[0]! - q.pts[q.pts.length - 2]!, q.pts[1]! - q.pts[q.pts.length - 1]!), long = length(q.pts)
    const shut = q.closed || (ends < Math.max(w, h) * 0.25 && long > Math.max(w, h) * 2.2), fresh: Letter = { own: [i], x0: x, x1: x + w, y0: y, y1: y + h, long, shut }
    if (!c) run.push(fresh)
    // (two big strokes are one letter only if they cross, as in an X; whoever writes closely sets an O right against an N)
    else if (near && Math.min(c.x1, x + w) - Math.max(c.x0, x) > (Math.min(w, c.x1 - c.x0) > H * 0.3 && Math.min(h, c.y1 - c.y0) > H * 0.5 ? Math.min(w, c.x1 - c.x0) * 0.45 : H * -0.04)) { c.own.push(i); c.x0 = Math.min(c.x0, x); c.x1 = Math.max(c.x1, x + w); c.y0 = Math.min(c.y0, y); c.y1 = Math.max(c.y1, y + h); c.long += long; c.shut ||= shut }
    else if (near && x > c.x0 && x - c.x1 < H * 0.9) run.push(fresh)
    else runs.push([fresh])
  }
  return runs.filter((run) => {
    const n = run.length, H = run.reduce((a, l) => Math.max(a, l.y1 - l.y0), 0), few = n * 0.26, count = (f: (l: Letter) => boolean) => run.reduce((a, l) => a + (f(l) ? 1 : 0), 0)
    const made = run.reduce((a, l) => a + l.own.length, 0)
    // (two letters are a word if there is something to them: Hi)
    if (n < 2 || n > 24 || H < 26 || H > 420 || made > n * 3.2 || (n === 2 && (made < 4 || run.some((l) => l.shut || l.own.some((i) => strokes[i]!.object >= 0 && !loose_(objects[strokes[i]!.object]!.kind)))))) return false
    const mx = run.reduce((a, l) => a + l.x0 + l.x1, 0) / 2 / n, my = run.reduce((a, l) => a + l.y1, 0) / n
    let xx = 0, xy = 0
    for (const l of run) { const u = (l.x0 + l.x1) / 2 - mx; xx += u * u; xy += u * (l.y1 - my) }
    const rise = xy / (xx || 1)
    if (Math.abs(rise) > 0.42 || count((l) => Math.abs(l.y1 - my - rise * ((l.x0 + l.x1) / 2 - mx)) > H * 0.17) > few || count((l) => l.y1 - l.y0 < H * 0.4) > few) return false
    // (a row of the same sign is a fence, a flock or a range of hills, and a row of closed shapes is a row of things)
    return !run.some((l) => l.x1 - l.x0 > H * 1.6 || l.long > H * 6.4) && count((l) => l.shut) <= n * 0.6 && count((l) => l.own.length === 1 && l.y1 - l.y0 > (l.x1 - l.x0) * 4) <= n * 0.8 && new Set(run.map((l) => `${l.own.length} ${l.shut} ${Math.round((l.x1 - l.x0) / H * 3)} ${Math.round((l.y1 - l.y0) / H * 3)}`)).size > 1
  }).map((run) => run.flatMap((l) => l.own))
}
/** The things a word is made of, unless one of them is a piece of something larger. */
const madeOf = (scene: Scene, word: number[]): number[] | null => { const at = [...new Set(word.map((i) => scene.strokes[i]!.object).filter((o) => o >= 0))]; return at.every((o) => scene.objects[o]!.strokes.every((i) => word.includes(i))) ? at : null }
/** The words the shared reading found: it knows the shapes of letters, where `words` goes by how they stand. What either of them reads is writing. */
function told(scene: Scene): number[][] {
  const by = new Map<number, number[]>()
  for (const o of scene.objects) { const n = o.parts.word?.[0]; if (n !== undefined) by.set(n, [...(by.get(n) ?? []), ...o.strokes]) }
  return [...by.values()]
}
/** Everything that is a letter. */
export const script = (scene: Scene): Set<SceneObject> => new Set([...told(scene), ...words(scene)].flatMap((w) => { const at = madeOf(scene, w); return at && at.every((o) => loose_(scene.objects[o]!.kind)) ? at.map((o) => scene.objects[o]!) : [] }))
/** Letters that were taken for things get their own name back. */
function spelled(scene: Scene): { scene: Scene; spelt: number[] } {
  const { strokes, objects } = scene
  if (!objects.some((o) => ALIKE.has(o.kind))) return { scene, spelt: [] }
  // (a D is open where a cup has a closed bowl, and three strokes that are one mountain are no word)
  const letter = (o: SceneObject) => loose_(o.kind) || (ALIKE.has(o.kind) && ((o.kind !== 'cup' && o.kind !== 'house') || (o.strokes.length < 3 && o.strokes.every((i) => !strokes[i]!.closed))))
  const spelt = words(scene).flatMap((w) => { const at = madeOf(scene, w); return at && at.length > 1 && at.every((o) => letter(objects[o]!)) ? at : [] }).filter((o) => ALIKE.has(objects[o]!.kind))
  if (!spelt.length) return { scene, spelt }
  const named = objects.some((o, i) => !spelt.includes(i) && !loose_(o.kind) && o.kind !== 'mass' && !TOKENS.has(o.kind))
  return { spelt, scene: { ...scene, mood: named ? scene.mood : 'abstract', objects: objects.map((o, i): SceneObject => (spelt.includes(i) ? { ...o, kind: 'line', conf: 0.4, outline: null, tint: null, parts: {} } : o)), strokes: strokes.map((q) => (spelt.includes(q.object) ? { ...q, role: '' } : q)) } }
}

/** A line that comes back almost to where it began, and touches a shape nobody named, goes round something too: an ear, a sack, the body of a hare. */
function bagged(scene: Scene): Scene {
  const forms = scene.objects.filter((o) => o.kind === 'form')
  if (!forms.length || !scene.objects.some((o) => o.kind === 'line')) return scene
  const word = script(scene), full = new Set<number>()
  for (const [at, o] of scene.objects.entries()) {
    const q = scene.strokes[o.strokes[0] ?? -1]
    if (o.kind !== 'line' || o.strokes.length !== 1 || word.has(o) || !q || !q.thin || q.tool === 'eraser') continue
    const b = q.box, L = Math.max(b.w, b.h), n = q.pts.length, gap = Math.hypot(q.pts[0]! - q.pts[n - 2]!, q.pts[1]! - q.pts[n - 1]!)
    if (Math.min(b.w, b.h) < 26 || n < 12 || gap > L * 0.62 || length(q.pts) > (b.w + b.h) * 2.3 || Math.abs(area(q.pts)) < b.w * b.h * 0.5) continue
    if (forms.some(({ box: f }) => f.x < b.x + b.w + 8 && f.x + f.w > b.x - 8 && f.y < b.y + b.h + 8 && f.y + f.h > b.y - 8)) full.add(at)
  }
  if (!full.size) return scene
  return { ...scene, objects: scene.objects.map((o, i): SceneObject => (full.has(i) ? { ...o, kind: 'form', outline: scene.strokes[o.strokes[0]!]!.pts } : o)), strokes: scene.strokes.map((q) => (full.has(q.object) ? { ...q, closed: true, role: 'outline' } : q)) }
}

/** Whether a point lies on the edge of a shape, as nearly as a hand hits it. */
function touches(p: ArrayLike<number>, x: number, y: number, near: number): boolean {
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const ax = p[j]!, ay = p[j + 1]!, dx = p[i]! - ax, dy = p[i + 1]! - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1)
    if (Math.hypot(ax + dx * t - x, ay + dy * t - y) < near) return true
  }
  return false
}
/**
 * A bloom drawn over a pot without a stalk hung in the air. It is drawn in a little and gets a stalk that goes down into
 * the opening, painted after the pot (`rim` tells the painter so).
 */
function potted(scene: Scene): Scene {
  const pots = scene.objects.filter((o) => o.kind === 'vase' || o.kind === 'cup')
  if (!pots.length || !scene.objects.some((o) => o.kind === 'flower')) return scene
  const objects = scene.objects.map((o): SceneObject => {
    const h = o.parts.head
    if (o.kind !== 'flower' || !h || o.parts.stem?.length || o.strokes.some((i) => ['stem', 'leaf'].includes(scene.strokes[i]!.role))) return o
    const [x, y, r] = h as [number, number, number], low = o.box.y + o.box.h, pot = pots.find(({ box: b }) => x > b.x + b.w * 0.12 && x < b.x + b.w * 0.88 && b.y > y + 16 && low > b.y - Math.max(40, r) && low < b.y + b.h * 0.5)
    if (!pot) return o
    const b = pot.box, rim = b.y + Math.min(b.h * 0.05, b.w * 0.05), fx = lerp(x, b.x + b.w / 2, 0.45), r_ = Math.min(r, (b.y - y) * 0.64)
    return { ...o, z: Math.max(o.z, pot.z + 0.5), parts: { ...o.parts, head: [x, y, r_], ...(o.parts.core && { core: [o.parts.core[0]!, o.parts.core[1]!, Math.min(o.parts.core[2]!, r_ * 0.36)] }), foot: [fx, rim], rim: [rim] } }
  })
  return objects.some((o, i) => o !== scene.objects[i]) ? { ...scene, objects } : scene
}

/**
 * What stands on a shape with both feet, or hangs from it, and is at least half as wide goes round something too: the next tier of a cake, drawn in
 * one stroke or in up to three that join. The tier after that stands on this one. (A handle is at the side, or narrower.)
 */
function tiered(scene: Scene): Scene {
  const { objects, strokes } = scene, under: { p: ArrayLike<number>; w: number; S: number }[] = objects.filter((o) => o.kind === 'form' && o.outline).map((o) => ({ p: o.outline!, w: o.box.w, S: Math.max(o.box.w, o.box.h) })), free = new Map<number, Poly>()
  if (!under.length) return scene
  const word = script(scene)
  for (const [at, o] of objects.entries()) { const q = strokes[o.strokes[0] ?? -1]; if (o.kind === 'line' && o.strokes.length === 1 && q && q.thin && q.tool !== 'eraser' && !word.has(o) && Math.max(q.box.w, q.box.h) > 24) free.set(at, Array.from(q.pts)) }
  if (!free.size || free.size > 80) return scene
  const made = new Map<number, Poly>(), part = new Map<number, number>()
  for (const f of under) for (const at of [...free.keys()]) {
    if (!free.has(at)) continue
    const near = clamp(f.S * 0.06, 9, 28), foot = (p: Poly, i: number) => touches(f.p, p[i]!, p[i + 1]!, near), run = [at]
    let p = free.get(at)!
    if (!foot(p, 0)) { if (!foot(p, p.length - 2)) continue; p = flipped(p) }
    while (run.length < 3 && !foot(p, p.length - 2)) {
      const x = p[p.length - 2]!, y = p[p.length - 1]!, by = (q: Poly, i: number) => Math.hypot(q[i]! - x, q[i + 1]! - y) < near, next = [...free].find(([i, q]) => !run.includes(i) && (by(q, 0) || by(q, q.length - 2)))
      if (!next) break
      run.push(next[0])
      p = [...p, ...(by(next[1], 0) ? next[1] : flipped(next[1]))]
    }
    const n = p.length, wide = Math.abs(p[n - 2]! - p[0]!), b = bounds(p)
    if (!foot(p, n - 2) || under.some((u) => inside(u.p, b.cx, b.cy)) || wide < f.w * 0.5 || Math.abs(p[n - 1]! - p[1]!) > wide * 0.5 || Math.abs(area(p)) < Math.max(b.w * b.h * 0.5, wide * 18) || length(p) > (b.w + b.h) * 2.3) continue
    // (with something in it, it is half a head rather, and the eyes are in there)
    if (strokes.some(({ object, box: { x, y, w, h } }) => !run.includes(object) && w < wide * 0.5 && inside(p, x + w / 2, y + h / 2) && !touches(p, x + w / 2, y + h / 2, 9))) continue
    for (const i of run) { free.delete(i); part.set(i, at) }
    made.set(at, p)
    under.push({ p, w: b.w, S: Math.max(b.w, b.h) })
  }
  if (!made.size) return scene
  // (the first of its strokes carries the whole outline)
  const first = new Map([...made].map(([at, p]) => [objects[at]!.strokes[0]!, Float32Array.from(p)])), boxOf = (p: Path) => { const b = bounds(p); return { x: b.x0, y: b.y0, w: b.w, h: b.h } }
  return { ...scene, objects: objects.map((o, i): SceneObject => { const p = made.has(i) && first.get(o.strokes[0]!); return p ? { ...o, kind: 'form', box: boxOf(p), outline: p } : part.has(i) ? { ...o, kind: 'mass', strokes: [] } : o }), strokes: strokes.map((q, i): CleanStroke => { const p = first.get(i); return p ? { ...q, pts: p, raw: p, press: new Float32Array(p.length / 2).fill(1), box: boxOf(p), closed: true, role: 'outline' } : part.has(q.object) ? { ...q, object: part.get(q.object)! } : q }) }
}

const families = new WeakMap<Scene, Map<SceneObject, SceneObject>>()
/** The horizon as somebody drew it, from left to right and never back; null if the picture had to guess one. */
export function skyline(scene: Scene): Poly | null {
  const q = scene.strokes.filter((l) => l.role === 'horizon' && l.thin && l.tool !== 'eraser' && l.box.w > 160).sort((a, z) => z.box.w - a.box.w)[0]
  if (!q) return null
  const p = simplify(q.pts, 1.5), n = p.length, run = p[0]! > p[n - 2]! ? flipped(p) : p, out: Poly = [run[0]!, run[1]!]
  for (let i = 2; i < n; i += 2) if (run[i]! > out[out.length - 2]! + 1) out.push(run[i]!, run[i + 1]!)
  return out.length >= 4 ? out : null
}
/** Unnamed shapes that touch are one creature or one toy: the first of them, whose colours all of them share. Those that lie across each other stay strangers. */
export function kin(scene: Scene, o: SceneObject): SceneObject | null {
  let m = families.get(scene)
  if (!m) {
    families.set(scene, (m = new Map()))
    const all = scene.objects.filter((q) => q.kind === 'form' && !q.parts.frame && q.outline).slice(0, 60), root = (q: SceneObject): SceneObject => { const r = m!.get(q); return !r || r === q ? q : root(r) }
    for (let i = 0; i < all.length; i++) for (let j = 0; j < i; j++) {
      const p = all[i]!, z = all[j]!, a = p.box, b = z.box, w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)
      if (w < -10 || h < -10 || (w > 0 && h > 0 && w * h > Math.min(a.w * a.h, b.w * b.h) * 0.42)) continue
      let near = false
      for (let u = 0; u < p.outline!.length && !near; u += 6) for (let v = 0; v < z.outline!.length; v += 6) if (Math.hypot(p.outline![u]! - z.outline![v]!, p.outline![u + 1]! - z.outline![v + 1]!) < 14) { near = true; break }
      if (near) { const r = root(p), t = root(z); m.set(r, t); m.set(t, t); if (!m.has(p)) m.set(p, t); if (!m.has(z)) m.set(z, t) }
    }
    for (const q of m.keys()) m.set(q, root(q))
  }
  return m.get(o) ?? null
}

/** Hair that stands on end: loose strokes that begin at the skull and point away from it. (Taken for a crown or a shawl otherwise.) */
function tufted(scene: Scene): Scene {
  const up = new Set<number>()
  for (const o of scene.objects) {
    if (o.kind !== 'face' || !o.outline) continue
    const b = bounds(o.outline), far = (x: number, y: number) => Math.hypot((x - b.cx) / (b.w / 2), (y - b.cy) / (b.h / 2)), found = o.strokes.filter((i) => {
      const q = scene.strokes[i]!, n = q.pts.length
      if (!q.thin || q.closed || !['hair', 'detail', '', 'hat'].includes(q.role) || n < 4) return false
      let [x0, y0, x1, y1] = [q.pts[0]!, q.pts[1]!, q.pts[n - 2]!, q.pts[n - 1]!]
      if (far(x0, y0) > far(x1, y1)) [x0, y0, x1, y1] = [x1, y1, x0, y0]
      const r = far(x0, y0), dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy) || 1, ux = x0 - b.cx, uy = y0 - b.cy
      return r > 0.78 && r < 1.75 && far(x1, y1) > r + 0.16 && y0 < b.y0 + b.h * 0.7 && d > b.h * 0.1 && length(q.pts) < d * 1.7 && (dx * ux + dy * uy) / d / (Math.hypot(ux, uy) || 1) > 0.3
    })
    if (found.length > 1) for (const i of found) up.add(i)
  }
  return up.size ? { ...scene, strokes: scene.strokes.map((q, i) => (up.has(i) ? { ...q, role: 'lock' } : q)) } : scene
}

/** `apart`: the things themselves were built by somebody else and may not change their kind. */
/** Where a level line at `y` runs inside an outline: from, to, from, to .. */
function spans(p: Poly, y: number): [number, number][] {
  const x: number[] = [], out: [number, number][] = []
  for (let i = 0, n = p.length; i < n; i += 2) { const y0 = p[i + 1]!, y1 = p[(i + 3) % n]!; if (y0 > y !== y1 > y) x.push(lerp(p[i]!, p[(i + 2) % n]!, (y - y0) / (y1 - y0))) }
  x.sort((a, z) => a - z)
  for (let i = 0; i + 1 < x.length; i += 2) if (x[i + 1]! - x[i]! > 3) out.push([x[i]!, x[i + 1]!])
  return out
}

/** Somebody drawn in one line under a head: a wide hem is a dress, a gap between two feet is legs, and what sticks out on top is arms. */
function bodied(scene: Scene): Scene {
  let next = scene
  for (const [at, o] of scene.objects.entries()) {
    const head = o.parts.head
    if (o.kind !== 'figure' || o.parts.body || !head) continue
    const [hx, hy, hr] = [head[0]!, head[1]!, head[2]!], own = o.strokes.map((i) => ({ i, q: scene.strokes[i]! })), trunk = own.filter(({ q }) => !q.role && shut(q) && q.box.h > hr * 1.6 && q.box.y + q.box.h / 2 > hy + hr).sort((a, z) => z.q.box.w * z.q.box.h - a.q.box.w * a.q.box.h)[0]
    if (!trunk) continue
    const p = simplify(trunk.q.pts, 3, true), b = bounds(p), feet = spans(p, b.y1 - b.h * 0.14), waist = spans(p, b.y0 + b.h * 0.42), wide = (s: [number, number][]) => (s.length ? s[s.length - 1]![1] - s[0]![0] : 0)
    if (!feet.length || !waist.length) continue
    const nx = clamp(hx, b.x0 + b.w * 0.2, b.x1 - b.w * 0.2), ny = Math.max(b.y0, hy + hr), gown = feet.length === 1 && wide(feet) > wide(waist) * 1.18 && wide(feet) > hr * 1.5, sides = [waist[0]![0], waist[waist.length - 1]![1]] as const, role = new Map<number, string>([[trunk.i, gown ? 'dress' : 'body']])
    // the hands: whatever reaches furthest out in the upper half, drawn with the body or beside it
    const hand = (j: -1 | 1): [number, number] => {
      let best: [number, number] = [j < 0 ? sides[0] : sides[1], lerp(ny, b.y1, 0.52)], far = b.w * 0.09
      for (let i = 0; i < p.length; i += 2) { const d = j < 0 ? sides[0] - p[i]! : p[i]! - sides[1]; if (p[i + 1]! < b.y0 + b.h * 0.6 && d > far) { far = d; best = [p[i]!, p[i + 1]!] } }
      for (const { i, q } of own) if (i !== trunk.i && !q.role && !shut(q) && q.box.y + q.box.h / 2 < b.y0 + b.h * 0.6 && j * (q.box.x + q.box.w / 2 - b.cx) > b.w * 0.2) { role.set(i, 'arm'); const n = q.pts.length, a: [number, number] = [q.pts[0]!, q.pts[1]!], z: [number, number] = [q.pts[n - 2]!, q.pts[n - 1]!]; best = j * (a[0] - z[0]) > 0 ? a : z }
      return best
    }
    const [lx, ly] = hand(-1), [rx, ry] = hand(1), below = own.filter(({ i, q }) => i !== trunk.i && !q.role && !shut(q) && q.box.y + q.box.h > b.y1 && q.box.y > b.y1 - b.h * 0.25).map(({ i, q }) => { const n = q.pts.length, up = q.pts[1]! > q.pts[n - 1]!; role.set(i, 'leg'); return (up ? [q.pts[0]!, q.pts[1]!] : [q.pts[n - 2]!, q.pts[n - 1]!]) as [number, number] }).sort((a, z) => a[0] - z[0])
    // from the feet upward: where the two legs meet
    let fork = b.y1 - b.h * 0.14
    if (feet.length > 1) while (fork > b.y0 + b.h * 0.3 && spans(p, fork).length > 1) fork -= b.h * 0.03
    const hip: [number, number] = feet.length > 1 ? [(feet[0]![1] + feet[1]![0]) / 2, fork] : [(sides[0] + sides[1]) / 2, lerp(ny, b.y1, gown ? 0.55 : 0.8)], floor = o.box.y + o.box.h, mid = (s: [number, number]) => (s[0] + s[1]) / 2
    const [fl, fr] = below.length > 1 ? [below[0]!, below[below.length - 1]!] : feet.length > 1 ? [[mid(feet[0]!), b.y1] as [number, number], [mid(feet[feet.length - 1]!), b.y1] as [number, number]] : [[hip[0] - wide(feet) * 0.2, floor] as [number, number], [hip[0] + wide(feet) * 0.2, floor] as [number, number]]
    const parts = { ...o.parts, body: [nx, ny, ...hip], arms: [nx, lerp(ny, b.y1, 0.08), lx, ly, nx, lerp(ny, b.y1, 0.08), rx, ry], legs: [...hip, ...fl, ...hip, ...fr], ...(gown ? { skirt: [nx, ny, feet[0]![0], b.y1, feet[0]![1], b.y1] } : {}) }
    next = { ...next, objects: next.objects.map((z, i) => (i === at ? { ...z, parts } : z)), strokes: next.strokes.map((q, i) => (role.has(i) ? { ...q, role: role.get(i)! } : q)) }
  }
  return next
}

/** Left corner, middle and right corner, the way the reader records the mouth of a face. */
function corners(q: CleanStroke): number[] {
  const b = q.box, n = q.pts.length, low: number[] = []
  for (let i = 0; i < n; i += 2) if (Math.abs(q.pts[i]! - b.x - b.w / 2) < b.w * 0.14) low.push(q.pts[i + 1]!)
  const y = low.length ? low.reduce((a, v) => a + v, 0) / low.length : b.y + b.h / 2, l = q.pts[0]! < q.pts[n - 2]! ? 0 : n - 2
  if (q.closed || Math.abs(q.pts[0]! - q.pts[n - 2]!) < b.w * 0.5) return [b.x, b.y + b.h * 0.4, b.x + b.w / 2, b.y + b.h * 0.6, b.x + b.w, b.y + b.h * 0.4]
  return [q.pts[l]!, q.pts[l + 1]!, b.x + b.w / 2, y, q.pts[n - 2 - l]!, q.pts[n - 1 - l]!]
}
/** A stick figure has a face as well: the reader names its eyes and its smile, but hands them on only for heads that fill the picture. */
function looked(scene: Scene): Scene {
  let next = scene
  for (const [at, o] of scene.objects.entries()) {
    const h = o.parts.head
    if (o.kind !== 'figure' || !h || o.parts.mouth) continue
    const on = o.strokes.map((i) => scene.strokes[i]!).filter((q) => q.thin && Math.hypot(mid(q)[0] - h[0]!, mid(q)[1] - h[1]!) < h[2]! * 1.05), eyes = on.filter((q) => q.role === 'eye').sort((a, z) => mid(a)[0] - mid(z)[0]), l = eyes[0], r = eyes[eyes.length - 1], m = on.filter((q) => q.role === 'mouth').sort((a, z) => z.box.w - a.box.w)[0], parts = { ...o.parts }
    if (l && r && mid(r)[0] - mid(l)[0] > h[2]! * 0.2) { parts.eyeL = [...mid(l)]; parts.eyeR = [...mid(r)] }
    if (m && m.box.w > h[2]! * 0.2) parts.mouth = corners(m)
    if (parts.eyeL || parts.mouth) next = { ...next, objects: next.objects.map((z, i) => (i === at ? { ...z, parts } : z)) }
  }
  return next
}

export function reread(given: Scene, apart = false): { scene: Scene; gone: Set<number> } {
  const { scene: read, spelt } = spelled(given)
  let scene = gathered(seated(pastured(looked(potted(tufted(tiered(bagged(bodied(headed(aloft(named(read))))))))))))
  const arms: number[] = []
  if (!apart) for (const [at, arm] of mugs(scene)) {
    const { box: a } = scene.objects[at]!, { box: c, strokes: own } = scene.objects[arm]!, x = Math.min(a.x, c.x), y = Math.min(a.y, c.y), box = { x, y, w: Math.max(a.x + a.w, c.x + c.w) - x, h: Math.max(a.y + a.h, c.y + c.h) - y }
    arms.push(arm)
    scene = { ...scene, objects: scene.objects.map((z, i): SceneObject => (i === at ? { ...z, kind: 'cup', box, strokes: [...z.strokes, ...own], parts: { ...z.parts, body: [a.x, a.y, a.w, a.h] } } : i === arm ? { ...z, kind: 'mass', strokes: [] } : z)), strokes: scene.strokes.map((q, i) => (own.includes(i) ? { ...q, object: at, role: 'handle' } : q)) }
  }
  for (const [at, o] of scene.objects.entries()) {
    const ring = o.kind === 'fish' ? eyeOfFish(scene, o) : null
    if (!ring) continue
    const { x, y, w, h } = scene.strokes[ring[0]!]!.box
    scene = { ...scene, objects: scene.objects.map((z, i) => (i === at ? { ...z, parts: { ...z.parts, eye: [x + w / 2, y + h / 2, (w + h) / 4] } } : z)), strokes: scene.strokes.map((q, i) => (i === ring[0] ? { ...q, role: 'eye' } : ring.includes(i) ? { ...q, role: 'pupil' } : q.object === at && q.role === 'eye' && !q.closed ? { ...q, role: 'mouth' } : q)) }
  }
  const wet = drenched(scene)
  if (wet) {
    const { at, mine, head } = wet, boxes = mine.map((i) => scene.strokes[i]!.box), x = Math.min(...boxes.map((b) => b.x)), y = Math.min(...boxes.map((b) => b.y)), w = Math.max(...boxes.map((b) => b.x + b.w)) - x, h = Math.max(...boxes.map((b) => b.y + b.h)) - y, own = scene.objects.length
    const who: SceneObject = { kind: 'figure', conf: 0.6, box: { x, y, w, h }, strokes: mine, outline: null, tint: null, parts: { head }, z: Math.max(...scene.objects.map((o) => o.z)) + 1 }
    scene = { ...scene, objects: [...scene.objects.map((o, i) => (i === at ? { ...o, strokes: o.strokes.filter((q) => !mine.includes(q)) } : o)), who], strokes: scene.strokes.map((q, i) => (mine.includes(i) ? { ...q, object: own, role: i === mine[0] ? 'head' : 'body' } : q)) }
  }
  // two short lines crossed on the roof of a house are its cross, not a star
  const crosses: number[] = []
  for (const [at, o] of scene.objects.entries()) {
    if (o.kind !== 'house') continue
    const b = o.box, up = scene.objects.flatMap(({ kind, box: q, strokes: own }, i) => (i !== at && kind === 'star' && own.length === 2 && own.every((j) => !scene.strokes[j]!.closed) && q.x + q.w / 2 > b.x && q.x + q.w / 2 < b.x + b.w && Math.abs(q.y + q.h - b.y) < Math.max(12, b.h * 0.08) && q.w < b.w * 0.5 ? [i] : []))[0]
    if (up === undefined) continue
    const mine = scene.objects[up]!.strokes, q = scene.objects[up]!.box, y = Math.min(b.y, q.y)
    crosses.push(up)
    scene = { ...scene, objects: scene.objects.map((z, i): SceneObject => (i === at ? { ...z, box: { ...b, y, h: b.y + b.h - y }, strokes: [...z.strokes, ...mine] } : i === up ? { ...z, kind: 'mass', strokes: [] } : z)), strokes: scene.strokes.map((z, i) => (mine.includes(i) ? { ...z, object: at, role: 'cross' } : z)) }
  }
  // thin curls right above the mouth of a cup are its steam, whatever else they look like
  const vapour: number[] = []
  for (const [at, o] of scene.objects.entries()) {
    if (o.kind !== 'cup') continue
    const b = o.box, up = scene.objects.flatMap(({ kind, box: q }, i) => (i !== at && (kind === 'lightning' || kind === 'line') && q.x + q.w / 2 > b.x - b.w * 0.05 && q.x + q.w / 2 < b.x + b.w * 1.05 && q.y + q.h < b.y + b.h * 0.2 && q.y + q.h > b.y - b.h * 0.9 && q.w < b.w * 0.7 && q.h > q.w * 0.6 ? [i] : [])), mine = up.flatMap((i) => scene.objects[i]!.strokes)
    if (!up.length) continue
    vapour.push(...up)
    scene = { ...scene, objects: scene.objects.map((z, i): SceneObject => (i === at ? { ...z, strokes: [...z.strokes, ...mine] } : up.includes(i) ? { ...z, kind: 'mass', strokes: [] } : z)), strokes: scene.strokes.map((q, i) => (mine.includes(i) ? { ...q, object: at, role: 'steam' } : q)) }
  }
  const gone = new Set<number>([...spelt, ...vapour, ...crosses, ...arms]), { objects, strokes, mood } = scene
  const settle = (at: number, face: SceneObject, take: number[], role: (i: number) => string, as: Scene['mood']): Scene => {
    for (const i of take) { const o = strokes[i]!.object; if (o >= 0) gone.add(o) }
    return { ...scene, mood: as, objects: objects.map((o, i) => (i === at ? face : gone.has(i) ? { ...o, kind: 'mass', strokes: [] } : o)), strokes: strokes.map((q, i) => (take.includes(i) ? { ...q, object: at, role: role(i) } : q)) }
  }
  const at = objects.findIndex((o) => o.kind === 'face' && o.box.h > 250), f = objects[at]
  if (f && mood !== 'still' && mood !== 'seascape') {
    const limbs = objects.filter((o) => o !== f && shoulder(f, o))
    if ((limbs.length || mood !== 'portrait') && objects.every((o) => o === f || limbs.includes(o) || ((o.kind === 'line' || o.kind === 'form') && o.box.w * o.box.h < f.box.w * f.box.h * 0.6))) { const next = settle(at, f, limbs.flatMap((o) => o.strokes), () => 'shoulder', 'portrait'); gone.delete(at); return { scene: next, gone } }
  }
  // (only among things that have no name: an eye with lashes is no face crying out)
  if (mood === 'abstract' && !objects.some((o) => o.kind === 'face' || o.kind === 'figure' || (o.conf > 0.55 && !['line', 'form', 'mass'].includes(o.kind)))) {
    const s = smile(scene)
    if (s) {
      const take = [s.mouth, ...s.eyes, ...s.rest], home = Math.max(0, strokes[s.mouth]!.object), [l, r] = s.eyes.map((i) => mid(strokes[i]!)) as [readonly [number, number], readonly [number, number]], boxes = take.map((i) => strokes[i]!.box), x = Math.min(...boxes.map((b) => b.x)), y = Math.min(...boxes.map((b) => b.y)), w = Math.max(...boxes.map((b) => b.x + b.w)) - x, h = Math.max(...boxes.map((b) => b.y + b.h)) - y
      const face: SceneObject = { kind: 'face', conf: 0.6, box: { x, y, w, h }, strokes: take, outline: null, tint: null, parts: { eyeL: [...l], eyeR: [...r] }, z: objects[home]?.z ?? 0 }
      return { scene: settle(home, face, take, (i) => (i === s.mouth ? 'mouth' : s.eyes.includes(i) ? 'eye' : 'nose'), w > 180 ? 'portrait' : 'abstract'), gone }
    }
  }
  // a ring among the stars is the moon, however it was scribbled
  if (scene.night > 0.5 && !objects.some((o) => o.kind === 'moon')) {
    const at = objects.findIndex((o) => { const { x, y, w, h } = o.box, q = strokes[o.strokes[0] ?? -1]; return o.kind === 'form' && y + h / 2 < scene.horizon * 0.62 && w > 50 && h > 50 && w < 260 && w / h < 1.6 && h / w < 1.6 && x > 0 && !!q && q.closed })
    if (at >= 0) {
      const { x, y, w, h } = objects[at]!.box, r = (w + h) / 4, inner = objects.flatMap((o, i) => (i !== at && o.kind === 'line' && o.box.x > x && o.box.x + o.box.w < x + w && o.box.y > y && o.box.y + o.box.h < y + h ? [i] : []))
      for (const i of inner) gone.add(i)
      return { scene: { ...scene, objects: objects.map((o, i): SceneObject => (i === at ? { ...o, kind: 'moon', conf: 0.6, parts: { ...o.parts, disc: [x + w / 2, y + h / 2, r] } } : gone.has(i) ? { ...o, kind: 'mass', strokes: [] } : o)), strokes: strokes.map((q) => (inner.includes(q.object) ? { ...q, object: at, role: 'crater' } : q)) }, gone }
    }
  }
  return { scene, gone }
}
