/**
 * Loose lines that lie together and have no name are one thing all the same: a hare in ten strokes, a table in four.
 * What they go round is found in the core (objects/lump.ts); here it becomes one object of the scene.
 */
import { type Lump, MOST, boxed, close, lump, span } from '../../objects/lump.ts'
import type { CleanStroke, Scene, SceneObject } from '../../types.ts'
import { type Poly, bounds, clamp, key, length, resample, simplify } from './geom.ts'
import { script } from './reading.ts'

export { type Lump, lump, tangled } from '../../objects/lump.ts'

const lumps = new WeakMap<SceneObject, Lump>()
export const lumpOf = (o: SceneObject): Lump | undefined => lumps.get(o)
/** Shapes that have become part of another one: what the shared builders made of them is not painted. */
export const merged = new WeakSet<SceneObject>()

/** Lines that go round nothing: every one of them is a narrow board. Null for a crowd, and for what is too small to be one. */
export function wires(given: readonly CleanStroke[]): Lump | null {
  const list = given.filter((q) => q.thin && q.tool !== 'eraser' && q.pts.length >= 4)
  if (!list.length || list.length > 40) return null
  const b = bounds(list.flatMap((q) => Array.from(q.pts))), S = Math.max(b.w, b.h), all = list.reduce((n, q) => n + length(q.pts), 0)
  if (S < 60 || all > S * 9) return null
  const small = list.filter((q) => span(q) < Math.max(20, S * 0.08)), long = list.filter((q) => !small.includes(q)), thick = clamp(1.5 - 0.09 * (all / S), 0.75, 1.3)
  if (!long.length) return null
  return { body: [], parts: [], limbs: long.map((q) => ({ line: simplify(q.closed ? [...q.pts, q.pts[0]!, q.pts[1]!] : q.pts, S * 0.008), w: clamp(7 + S * 0.03 + span(q) * 0.02, 8, 30) * thick, k: key(q.raw[0] ?? 0, q.raw[1] ?? 0, 1), q })), flat: -1, marks: small, rim: [], full: 0, box: b, S, tint: list.find((q) => !q.neutral)?.color ?? null }
}

/** Two posts and a rail standing on a table are no writing: it is a chair, and this is its back. */
export function seated(scene: Scene): Scene {
  const { objects, strokes } = scene
  for (const [at, t] of objects.entries()) {
    if (t.kind !== 'table' || !t.strokes.length) continue
    const b = t.box, near = b.w * 0.1, back = objects.flatMap((o, i) => (o.kind === 'line' && o.strokes.length && o.box.x > b.x - near && o.box.x + o.box.w < b.x + b.w + near && o.box.y + o.box.h < b.y + b.h * 0.3 && o.box.y > b.y - b.w * 1.4 ? [i] : []))
    const posts = back.map((i) => objects[i]!.box).filter((z) => z.h > z.w * 3 && z.h > b.w * 0.25 && Math.abs(z.y + z.h - b.y) < Math.max(18, b.w * 0.12)), top = Math.min(...posts.map((z) => z.y)), rail = back.some((i) => { const z = objects[i]!.box; return z.w > z.h * 2.5 && z.w > b.w * 0.18 && Math.abs(z.y + z.h / 2 - top) < Math.max(22, b.w * 0.14) })
    if (posts.length < 2 || !rail) continue
    const ids = [...t.strokes, ...back.flatMap((i) => objects[i]!.strokes)].sort((x, y) => x - y), all = lump(ids.map((i) => strokes[i]!))
    if (!all?.body.length) continue
    const whole: SceneObject = { ...t, kind: 'chair', box: boxed(ids.flatMap((i) => Array.from(strokes[i]!.pts))), strokes: ids, outline: Float32Array.from(all.body[0]!), tint: all.tint, parts: {} }
    lumps.set(whole, { ...all, timber: true })
    return { ...scene, objects: objects.map((z, i): SceneObject => { if (i === at) return whole; if (!back.includes(i)) return z; const gone: SceneObject = { ...z, kind: 'mass', strokes: [] }; merged.add(gone); return gone }), strokes: strokes.map((q, i) => (ids.includes(i) ? { ...q, object: at, role: '' } : q)) }
  }
  return scene
}

/** Loose lines and nameless shapes of a board without a name, gathered into things. Letters stay letters. */
export function gathered(scene: Scene): Scene {
  const { objects, strokes } = scene
  if (scene.mood !== 'abstract' || scene.imagination <= 0.15 || !objects.some((o) => o.kind === 'line')) return scene
  const word = script(scene), own = objects.map((o, i) => ({ o, i })).filter(({ o }) => (o.kind === 'line' || (o.kind === 'form' && !o.parts.frame)) && o.strokes.length && !word.has(o) && o.strokes.every((n) => strokes[n]!.thin && strokes[n]!.tool !== 'eraser'))
  if (!own.length || own.length > MOST) return scene
  const near = own.map(({ o }) => { const p: Poly = o.strokes.flatMap((n) => Array.from(strokes[n]!.pts)), b = bounds(p), L = o.strokes.reduce((n, i) => n + length(strokes[i]!.pts), 0); return { b, r: o.strokes.flatMap((n) => resample(strokes[n]!.pts, Math.max(6, L / 40))) } })
  const root = own.map((_, i) => i), find = (i: number): number => (root[i] === i ? i : (root[i] = find(root[i]!)))
  for (let i = 0; i < own.length; i++) for (let j = 0; j < i; j++) if (find(i) !== find(j) && close(near[i]!, near[j]!)) root[Math.max(find(i), find(j))] = Math.min(find(i), find(j))
  let next = scene
  for (let r = 0; r < own.length; r++) {
    const mine = own.filter((_, i) => find(i) === r)
    if (!mine.some(({ o }) => o.kind === 'line')) continue
    const ids = mine.flatMap(({ o }) => o.strokes).sort((a, b) => a - b), all = lump(ids.map((i) => strokes[i]!))
    // (one line alone has to go most of the way round)
    if (!all || (ids.length < 2 && all.full < 0.36)) continue
    // (a shape the builders know carries the thing, or their paint for it would stay behind)
    const { i: at, o } = mine.find((m) => m.o.kind === 'form') ?? mine[0]!, { x0: x, y0: y, w, h } = all.box, whole: SceneObject = { ...o, kind: 'form', box: { x, y, w, h }, strokes: ids, outline: all.body[0] ? Float32Array.from(all.body[0]) : null, tint: all.tint, parts: {} }
    lumps.set(whole, all)
    next = { ...next, objects: next.objects.map((z, i): SceneObject => { if (i === at) return whole; if (!mine.some((m) => m.i === i)) return z; const gone: SceneObject = { ...z, kind: 'mass', strokes: [] }; merged.add(gone); return gone }), strokes: next.strokes.map((q, i) => (ids.includes(i) ? { ...q, object: at, role: '' } : q)) }
  }
  return next
}
