/** The scene as a whole: what kind of picture it is, where the land begins, the hour of day and where the light comes from. */
import { BEASTS } from '../beasts.ts'
import { toLab } from '../color.ts'
import type { CleanStroke, Kind, Light, Mood, Scene, SceneObject } from '../types.ts'

const kinds = (os: SceneObject[], ...k: Kind[]) => os.filter((o) => k.includes(o.kind))
const foot = (o: SceneObject) => o.box.y + o.box.h
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)

const STANDING: Kind[] = ['house', 'castle', 'bridge', 'fence', 'path', 'tree', 'conifer', 'palm', 'flower', 'grass', 'mushroom', 'car', 'bicycle', 'figure', 'snowman', ...([...BEASTS] as Kind[]), 'duck', 'snail', 'tent', 'campfire']
const TABLE: Kind[] = ['vase', 'apple', 'cup', 'candle', 'guitar', 'cake', 'icecream']
const HANGING: Kind[] = ['sun', 'moon', 'star', 'cloud', 'bird', 'rainbow', 'rain', 'lightning', 'balloon', 'airplane', 'butterfly', 'umbrella']
const SKIES: Kind[] = ['sun', 'moon', 'cloud', 'rainbow', 'rain', 'lightning']
const UNKNOWN: Kind[] = ['form', 'line', 'mass', 'heart', 'eye']
/** Stars and nothing else: the sky at night, however big they are. */
const starry = (os: SceneObject[]) => os.length > 0 && os.every((o) => o.kind === 'star')
/** Among other things a star as big as a house is a drawing of a star, not the sky at night. */
const emblem = (o: SceneObject) => o.kind === 'star' && Math.hypot(o.box.w, o.box.h) > 320

const skyward = (os: SceneObject[]) => os.some((o) => SKIES.includes(o.kind) || (o.kind === 'star' && !emblem(o)))
/** Is there a sky behind it? Yes in a landscape, and behind a large head too as soon as a sun, a moon or a cloud is drawn beside it: no room has one of those on the wall. */
export const openAir = (s: Pick<Scene, 'mood' | 'objects'>): boolean => s.mood === 'landscape' || s.mood === 'seascape' || (s.mood === 'portrait' && skyward(s.objects))

/** Nothing is left on the paper: nobody drew yet, or all of it was rubbed out again. */
export const rubbedOut = (strokes: readonly CleanStroke[]) => !strokes.some((s) => s.tool !== 'eraser')

export function moodOf(os: SceneObject[], strokes: CleanStroke[], sea: boolean): Mood {
  if (rubbedOut(strokes)) return 'empty'
  if (starry(os)) return 'landscape'
  const known = os.filter((o) => !UNKNOWN.includes(o.kind) && !emblem(o)), land = strokes.some((s) => s.role === 'horizon' || s.role === 'ground' || s.role === 'sky')
  const heads = kinds(os, 'face', 'cat', 'dog'), stands = kinds(os, ...STANDING).filter((o) => !heads.includes(o)), table = kinds(os, ...TABLE)
  const big = heads.find((o) => o.box.h > 290 || o.box.w * o.box.h > 90000)
  // an animal under a sun or a cloud stands in the fields, however large it was drawn; a face is a portrait even there (see openAir)
  if (big && !stands.length && !kinds(os, 'mountain', 'hill', 'boat').length && (heads.some((o) => o.kind === 'face') || !skyward(os))) return 'portrait'
  if (heads.length === known.length && kinds(os, 'face').length) return 'portrait'
  if (table.length && stands.every((o) => o.kind === 'flower') && !kinds(os, 'mountain', 'hill', 'boat', 'sun', 'moon', 'cloud').length) return 'still'
  if (!known.length) return sea ? 'seascape' : land ? 'landscape' : 'abstract'
  const water = kinds(os, 'water').some((o) => (!o.outline || o.box.w > 560) && o.box.w > 1.6 * o.box.h && (o.box.w > 560 || o.box.y > 420)), dry = stands.length || kinds(os, 'mountain', 'hill').length
  // a palm tree over waves, and no land in sight, stands on an island
  if (water && !land && kinds(os, 'palm').length && stands.every((o) => o.kind === 'palm' || o.kind === 'grass')) return 'seascape'
  if (sea || kinds(os, 'boat', 'fish').length || (water && !dry)) return dry && !kinds(os, 'boat').length && !sea ? 'landscape' : 'seascape'
  return 'landscape'
}

/** Where the land or the sea begins when nobody drew it. */
export function horizonOf(os: SceneObject[], mood: Mood): number {
  const stand = kinds(os, ...STANDING, ...TABLE), hills = kinds(os, 'mountain', 'hill')
  if (mood === 'seascape') {
    const boats = kinds(os, 'boat'), fish = kinds(os, 'fish'), waves = kinds(os, 'water')
    let y = 480
    if (boats.length) y = Math.min(...boats.map((o) => (o.parts.hull ? o.parts.hull[1]! : foot(o) - o.box.h * 0.25) - 12))
    else if (fish.length) y = Math.min(400, ...fish.map((o) => o.box.y - 80))
    if (waves.length) y = Math.min(y, ...waves.map((o) => o.box.y - 14))
    return clamp(y, 90, 640)
  }
  if (hills.length) {
    // the land takes over where the nearest range comes down
    const y = Math.max(...hills.map(foot)) - 8
    return clamp(stand.length ? Math.min(y, Math.max(...stand.map(foot)) - 6) : y, 260, 680)
  }
  if (stand.length) return clamp(Math.min(480, ...stand.map((o) => foot(o) - Math.min(40, 14 + 0.12 * o.box.h))), 230, 640)
  return kinds(os, ...HANGING).length ? 570 : 480
}

export function nightOf(os: SceneObject[], strokes: CleanStroke[]): number {
  if (strokes.some((s) => s.role === 'sky' && toLab(s.color)[0] < 0.42)) return 1
  return starry(os) || (kinds(os, 'moon', 'star').some((o) => !emblem(o)) && !kinds(os, 'sun').length) ? 1 : 0
}

export function lightsOf(os: SceneObject[]): Light[] {
  const out: Light[] = []
  for (const o of os) {
    const b = o.box, p = o.parts
    if (o.kind === 'sun' || o.kind === 'moon') { const d = p.disc ?? [b.x + b.w / 2, b.y + b.h / 2, Math.min(b.w, b.h) / 2]; out.push({ x: d[0]!, y: d[1]!, r: d[2]!, kind: o.kind }) }
    if (o.kind === 'star') { const d = p.disc; out.push({ x: d ? d[0]! : b.x + b.w / 2, y: d ? d[1]! : b.y + b.h / 2, r: Math.max(3, Math.min(b.w, b.h) * 0.3), kind: 'star' }) }
    if (o.kind === 'candle' && p.flame) out.push({ x: p.flame[0]! + p.flame[2]! / 2, y: p.flame[1]! + p.flame[3]! / 2, r: p.flame[3]! / 2, kind: 'lamp' })
    if (o.kind === 'campfire') { const f = p.flame ?? [b.x, b.y, b.w, b.h * 0.72]; out.push({ x: f[0]! + f[2]! / 2, y: f[1]! + f[3]! * 0.6, r: f[3]! * 0.4, kind: 'lamp' }) }
  }
  return out
}

/** The direction light falls from: the sun or the moon if there is one, then a candle, else a window on the left. */
export function keyOf(lights: Light[]): [number, number, number] {
  const main = lights.find((l) => l.kind === 'sun') ?? lights.find((l) => l.kind === 'moon'), lamp = lights.find((l) => l.kind === 'lamp')
  if (!main && !lamp) return [-0.45, -0.6, 0.66]
  const x = ((main ?? lamp)!.x - 500) / 500, y = main ? -0.75 : -0.5, l = Math.hypot(x, y, 0.85)
  return [x / l, y / l, 0.85 / l]
}

/** How far back a kind belongs, whatever its place on the paper. */
const BACK: Partial<Record<Kind, number>> = { star: -6000, moon: -5800, sun: -5800, rainbow: -5000, cloud: -4000, lightning: -3900, rain: -3800, balloon: -900, airplane: -900, bird: -800, mountain: -3000, hill: -2400, water: -1600, path: -1200 }

/** What stands on a table is in front of it, although its foot is higher up on the paper; so is a cat on a chair. */
export function onTables(os: SceneObject[]) {
  for (const t of os.filter((q) => q.kind === 'table' || q.kind === 'chair').slice(0, 24)) for (const o of os) {
    const at = (foot(o) - t.box.y) / Math.max(1, t.box.h), x = o.box.x + o.box.w / 2, [from, to] = t.kind === 'table' ? [-0.12, 0.55] : [0.3, 0.75]
    if (o.kind !== t.kind && o.kind !== 'line' && !BACK[o.kind] && o.z < t.z && o.box.w < 0.9 * t.box.w && at > from && at < to && x > t.box.x && x < t.box.x + t.box.w) o.z = t.z + 0.5
  }
}

/** Paint order: far to near, and whatever is drawn inside another shape comes after it. */
export function depth(os: SceneObject[], mood: Mood) {
  os.forEach((o, i) => {
    const first = o.strokes[0] ?? i
    o.z = o.kind === 'line' ? 2000 + first : mood === 'abstract' && !BACK[o.kind] ? first : (BACK[o.kind] ?? 0) + foot(o) + first * 0.001
  })
  onTables(os)
  // what is in a frame is not lifted out of it: that is how the painter knows a frame from a solid thing
  const hosts = os.filter((o) => o.outline && !o.parts.frame && !['mountain', 'hill', 'water', 'cloud'].includes(o.kind)), sized = (l: SceneObject[]) => l.map((o) => ({ o, size: o.box.w * o.box.h })), over = sized(hosts)
  for (const { o, size } of sized(os).sort((a, b) => b.size - a.size)) for (const { o: h, size: room } of over) {
    if (h === o || size > 0.85 * room || o.z > h.z) continue
    const x = o.box.x + o.box.w / 2, y = o.box.y + o.box.h / 2
    if (x > h.box.x && x < h.box.x + h.box.w && y > h.box.y && y < h.box.y + h.box.h && inside(h.outline!, x, y)) o.z = h.z + 0.5
  }
}

export function inside(p: ArrayLike<number>, x: number, y: number): boolean {
  let hit = false
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1]! > y !== p[j + 1]! > y && x < ((p[j]! - p[i]!) * (y - p[i + 1]!)) / (p[j + 1]! - p[i + 1]!) + p[i]!) hit = !hit
  return hit
}
