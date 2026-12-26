/** What the style models with its own hands instead of taking the shared builders' version. */
import { alike } from '../../alike.ts'
import type { CleanStroke, Scene, SceneObject } from '../../types.ts'
import { box } from '../../shapes.ts'
import { mix } from '../../color.ts'
import type { Look } from '../../style.ts'
import { Clay, clamp, holds } from './clay.ts'
import { sprig } from './boughs.ts'
import { figure, isChild, readPose } from './figure.ts'
import { outcrop, trunkAt } from './stones.ts'
import { boss, colossus, crested, holding, massif, nimbus, plain, pot, seat, shower } from './forms.ts'
import { footing, portrait } from './portrait.ts'
import { reach } from './reach.ts'
import { rests, socket } from './shut.ts'
import { lonely, settled, sinopia } from './sinopia.ts'
import { inscribe, stick, wordOf } from './script.ts'
import type { ModeId } from './pigments.ts'

/** People are modelled one by one. In a crowd that is for the largest; the rest stay the plain forms the builders made of them. */
const MOST = 12

/** People and loose lines as they were modelled for the pictures before: a stroke drawn elsewhere leaves them as they are. */
interface Known { clay: Clay; o: SceneObject; strokes: CleanStroke[]; about: string }
const known: Known[] = []
/** A leg does not end at the belly, it goes on under the skin. */
function rooted(s: CleanStroke, q: SceneObject): CleanStroke {
  const p = s.pts, n = p.length, e = q.outline, cx = q.box.x + q.box.w / 2, cy = q.box.y + q.box.h / 2
  if (!e) return s
  const off = (x: number, y: number) => { let d = 1e9; for (let k = 0; k < e.length; k += 2) d = Math.min(d, Math.hypot(e[k]! - x, e[k + 1]! - y)); return d }, first = off(p[0]!, p[1]!) <= off(p[n - 2]!, p[n - 1]!), x = p[first ? 0 : n - 2]!, y = p[first ? 1 : n - 1]!
  // along the line itself, a little toward the middle
  const w = Math.min(n / 2 - 1, 6) * 2, fx = p[first ? w : n - 2 - w]!, fy = p[first ? w + 1 : n - 1 - w]!, l = Math.hypot(x - fx, y - fy) || 1, m = Math.hypot(cx - x, cy - y) || 1, dx = (0.75 * (x - fx)) / l + (0.25 * (cx - x)) / m, dy = (0.75 * (y - fy)) / l + (0.25 * (cy - y)) / m, more: number[] = []
  for (let k = 1; k <= 8; k++) { const u = x + dx * k * 4, v = y + dy * k * 4; more.push(u, v); if (holds(e, u, v) && off(u, v) > 14) break }
  const add = more.length / 2, pts = new Float32Array(n + more.length), press = new Float32Array(n / 2 + add).fill(s.press[first ? 0 : n / 2 - 1] ?? 1)
  if (first) { for (let k = 0; k < add; k++) { pts[(add - 1 - k) * 2] = more[k * 2]!; pts[(add - 1 - k) * 2 + 1] = more[k * 2 + 1]! } pts.set(p, more.length); press.set(s.press, add) } else { pts.set(p); pts.set(more, n); press.set(s.press) }
  return { ...s, pts, raw: pts, press }
}
const face = ({ kind, box, outline, tint, parts }: SceneObject) => [kind, box, outline, tint, parts]
/** `about` is whatever else of the scene the modelling looks at. */
function once(scene: Scene, look: Look, mode: ModeId, i: number, about: string, make: () => Clay, strokes = scene.objects[i]!.strokes.map((k) => scene.strokes[k]!)): Clay {
  const o = scene.objects[i]!
  const at = known.findIndex((k) => k.clay.object === i && k.clay.look === look && k.clay.mode === mode && k.about === about && k.clay.scene.night === scene.night && alike(k.clay.scene.key, scene.key) && alike(k.strokes, strokes) && alike(face(k.o), face(o)))
  const k = at < 0 ? { clay: make(), o, strokes, about } : known.splice(at, 1)[0]!
  known.unshift(k)
  if (known.length > 128) known.pop()
  return k.clay
}

/** `more`: further areas that the lines of an object shut in (shut.ts). */
export function cast(scene: Scene, look: Look, mode: ModeId, more?: ReadonlyMap<number, Float32Array[]>): Map<number, Clay> {
  const out = new Map<number, Clay>()
  // nobody has drawn yet: two hands, on numbers that no object has
  if (scene.mood === 'empty') { for (const i of [0, 1] as const) { const c = new Clay(scene, look, mode, i, 3.2); reach(c, i); out.set(i, c) } return out }
  const near = new Set(scene.objects.map((o, i) => ({ i, o })).filter(({ o }) => o.kind === 'figure' || o.kind === 'face').sort((a, b) => b.o.box.w * b.o.box.h - a.o.box.w * a.o.box.h || a.i - b.i).slice(0, MOST).map(({ i }) => i))
  const solid = (scene.mood === 'abstract' || scene.mood === 'still') && scene.objects.some((o) => o.kind !== 'line' && !wordOf(scene, o)) && scene.objects.filter((o) => o.kind === 'line').length < 40
  const crowd = scene.objects.filter((o) => o.kind === 'figure').length > 1
  scene.objects.forEach((o, i) => {
    const word = wordOf(scene, o)
    let at = -1
    if (word) {
      // a word is made in one piece, by its first letter; in stone it is cut with the lines (stage.ts)
      out.set(i, mode === 'marble' || word.first !== i ? new Clay(scene, look, mode, i, 2) : once(scene, look, mode, i, `${word.weight.toFixed(2)}`, () => { const c = new Clay(scene, look, mode, i, clamp(word.weight * 0.1, 1.4, 2.6)); inscribe(c, scene, word); return c }, word.strokes))
    } else if (o.kind === 'figure' && o.box.h > 60 && near.has(i)) {
      out.set(i, once(scene, look, mode, i, `${isChild(scene, o)}/${crowd}/${scene.imagination > 0.35}`, () => { const pose = readPose(scene, o), c = new Clay(scene, look, mode, i, Math.min(3.4, Math.max(1.3, (pose.foot - pose.top) * 0.0034))); figure(c, pose); return c }))
    } else if (o.kind === 'face' && Math.min(o.box.w, o.box.h) > 26 && near.has(i)) {
      const ground = footing(scene, mode)
      out.set(i, once(scene, look, mode, i, `${ground}`, () => { const c = new Clay(scene, look, mode, i, Math.min(4.2, Math.max(1.6, o.box.h * 0.0085))); portrait(c, scene, o, ground); return c }))
    } else if (o.kind === 'heart' || o.kind === 'form') {
      const fresh = () => new Clay(scene, look, mode, i, Math.min(4, Math.max(1.6, Math.hypot(o.box.w, o.box.h) * 0.011))), under = o.kind === 'form' ? out.get(seat(scene, i))?.fills[0] : undefined
      if (under && !under.as?.on) { const c = fresh(); boss(c, o, under); out.set(i, c); return }
      const all = [o, ...(more?.get(i) ?? []).map((p) => ({ ...o, outline: p, box: box(p) }))]
      const c = once(scene, look, mode, i, all.map((q) => `${holding(scene, q, i)}/${q.outline?.length}/${q.box.x}/${q.box.y}`).join(), () => { const c = fresh(); for (const q of all) plain(c, scene, q); return c })
      if (c.fills.length) out.set(i, c)
    } else if (o.parts.string) {
      // held in a hand (grasped in figure.ts): a cord, and no beam
      const c = new Clay(scene, look, mode, i, 1.4), s = scene.strokes[o.strokes[0]!]!
      stick(c, s, clamp(s.size, 4, 7), s.neutral ? c.c('#6b4a30') : look.tint(s.color))
      out.set(i, c)
    } else if (o.kind === 'line' && !o.strokes.length) {
      // it went into the shape that it is an edge of
      out.set(i, new Clay(scene, look, mode, i, 2))
    } else if (o.kind === 'cloud') {
      const c = new Clay(scene, look, mode, i, Math.min(3.4, Math.max(1.5, Math.hypot(o.box.w, o.box.h) * 0.010)))
      if (nimbus(c, scene, o)) out.set(i, c)
    } else if (o.kind === 'rain') {
      const c = new Clay(scene, look, mode, i, 2.4)
      if (shower(c, scene, o)) out.set(i, c)
    } else if (o.kind === 'vase') {
      const c = new Clay(scene, look, mode, i, Math.min(4, Math.max(1.6, Math.hypot(o.box.w, o.box.h) * 0.010)))
      if (pot(c, scene, o)) out.set(i, c)
    } else if (o.kind === 'line' && (at = socket(scene, i)) >= 0) {
      const c = new Clay(scene, look, mode, i, 2), s = scene.strokes[o.strokes[0]!]!, q = scene.objects[at]!, host = out.get(at)?.fills[0]?.color ?? (q.tint ? look.tint(q.tint) : c.c('#8f8a78'))
      stick(c, rooted(s, q), clamp(Math.hypot(q.box.w, q.box.h) * 0.055, 8, 17), s.neutral ? mix(host, c.c('#6e4a2c'), 0.45) : look.tint(s.color))
      c.root = at
      out.set(i, c)
    } else if (o.kind === 'line' && mode !== 'marble' && solid && o.strokes.every((k) => scene.strokes[k]!.thin && scene.strokes[k]!.tool !== 'eraser') && Math.hypot(o.box.w, o.box.h) < 560 && !rests(scene, o)) {
      // beside things with a body a loose line is one too
      const c = new Clay(scene, look, mode, i, 2)
      for (const k of o.strokes) { const s = scene.strokes[k]!; stick(c, s, clamp(s.size * 2, 9, 14), s.neutral ? c.c('#7d5c3a') : look.tint(s.color)) }
      out.set(i, c)
    } else if (o.kind === 'line' && mode !== 'marble') {
      const mark = rests(scene, o)
      out.set(i, once(scene, look, mode, i, `${lonely(scene)}/${mark}/${settled(scene, mode) && scene.horizon}`, () => { const c = new Clay(scene, look, mode, i, 1); sinopia(c, scene, o, mark); return c }))
    } else if (o.parts.crag) {
      out.set(i, once(scene, look, mode, i, `${scene.seed}/${!!trunkAt(scene, o)}`, () => { const c = new Clay(scene, look, mode, i, 2); outcrop(c, scene, o); return c }))
    } else if (o.kind === 'mountain' || o.kind === 'hill' || (mode === 'marble' && o.kind === 'line' && crested(scene, o))) {
      const c = new Clay(scene, look, mode, i, 3)
      if (massif(c, scene, o)) out.set(i, c)
    } else if (o.kind === 'line') {
      const c = new Clay(scene, look, mode, i, 2.4)
      if (sprig(c, scene, o)) out.set(i, c)
    } else if (o.kind === 'eye' && scene.objects.length < 4 && o.box.w > 150) {
      const c = new Clay(scene, look, mode, i, Math.min(5, Math.max(2, o.box.w * 0.009)))
      colossus(c, scene, o)
      out.set(i, c)
    }
  })
  return out
}
