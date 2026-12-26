/**
 * Leaves the way he painted them on the tree of the Fall and in the garlands of the ignudi: a dark mass, and on it large single
 * leaves that lie over one another like tiles, the light ones toward the light, the last ones standing off the rim against the sky.
 */
import type { Composition, Path, RGB, Scene, SceneObject } from '../../types.ts'
import { box, curve } from '../../shapes.ts'
import { fromLab, mix, rng, toLab } from '../../color.ts'
import { type Clay, type P, type Shaped, Material, area, boxOf, clamp, holds, lerp, unit } from './clay.ts'

/** Two nuts side by side and one below them are the eyes and the nose of a face: on a palm they hang in one bunch, on the side away from the light. */
export function bunched(scene: Scene, base: Composition, stone: boolean): Composition {
  let now = base
  scene.objects.forEach((o, i) => {
    if (o.kind !== 'palm') return
    const own = base.fills.filter((f) => f.object === i), k = own.findIndex((f, n) => f.mat === Material.object && f.bulge === 1 && f.paths.length === 2 && own[n + 1]?.mat === Material.object && own[n + 1]!.bulge === 1 && own[n + 1]!.paths.length === 1), two = own[k], one = own[k + 1]
    if (!two || !one) return
    const at = [...two.paths, ...one.paths].map((p) => { const b = boxOf(p); return { x: b.x + b.w / 2, y: b.y + b.h / 2, r: b.h / 2 } }), [a, b, c] = at as [typeof at[0], typeof at[0], typeof at[0]], s = (b.x - a.x) / 1.1, cx = a.x + 0.58 * s, cy = a.y - 0.44 * s
    // only those that the builders hung there themselves
    if (s < 4 || Math.abs(c.x - cx + 0.06 * s) > 1.5 || Math.abs(c.y - cy - 0.8 * s) > 1.5) return
    const way = scene.key[0] > 0 ? -1 : 1, to = [[0.24, 0.40], [0.80, 0.46], [0.54, 0.86]].map(([u, v], n): P => [cx + way * u! * s - at[n]!.x, cy + v! * s - at[n]!.y]), shift = (p: Path, n: number): Path => p.map((v, q) => v + to[n]![q & 1]!)
    // in a coloured palm they are of its own stone, only darker
    const bark = own.find((f) => f.mat === Material.wood)?.color, hue = (v: RGB) => (stone && bark && o.strokes.some((q) => !scene.strokes[q]!.neutral) ? mix(bark, [0.16, 0.10, 0.06], 0.35) : v)
    now = { ...now, fills: now.fills.map((f) => (f === two ? { ...f, color: hue(f.color), paths: f.paths.map(shift) } : f === one ? { ...f, color: hue(f.color), paths: [shift(f.paths[0]!, 2)] } : f)), lines: now.lines.map((l) => {
      if (l.object !== i) return l
      const n = [2, 0, 1].find((q) => l.pts.every((_, h) => h & 1 || Math.hypot(l.pts[h]! - at[q]!.x, l.pts[h + 1]! - at[q]!.y) < at[q]!.r * 1.25))
      return n === undefined ? l : { ...l, pts: shift(l.pts, n), from: undefined }
    }) }
  })
  return now
}

/** From the stalk to the tip: half width at each step, in parts of the widest. */
const LEAF = [0, 0.55, 0.92, 1, 0.82, 0.46, 0] as const

/** How many leaves a picture bears; a wood of trees keeps its plain crowns. */
export const FOLIAGE = 150

/** One leaf from its stalk, in direction `turn`: `bend` curls it sideways, `wide` is half its breadth. */
function leafOf(c: Clay, [x, y]: P, turn: number, len: number, wide: number, bend: number, color: RGB) {
  const [dx, dy] = [Math.cos(turn), Math.sin(turn)], left: number[] = [], right: number[] = [], rib: number[] = []
  LEAF.forEach((w, i) => { const u = i / (LEAF.length - 1), s = bend * len * u * u, px = x + dx * len * u - dy * s, py = y + dy * len * u + dx * s; rib.push(px, py); left.push(px + dy * wide * w, py - dx * wide * w); if (w) right.unshift(px - dy * wide * w, py + dx * wide * w) })
  const f = c.body([curve([...left, ...right], true, 2)], color, Material.foliage, { bulge: 0.42, detail: 0.7, as: { fold: 0 } })
  c.edge(f.paths[0]!, 0.62)
  if (c.mode === 'marble') c.crease(curve(rib.slice(2, -2), false, 3), len * 0.10, len * 0.022); else c.draw(curve(rib.slice(2, -2), false, 3), 0.42, { alpha: 0.6 })
}

/**
 * A line by itself in stone. It stays what it was while it was drawn, a lock standing out of the ground (stage.ts), and every other one that runs
 * freely, or stands on the land, is the stem of a laurel. False for whatever is more than that: a coil, a tangle, a word, one line among others.
 */
export function sprig(c: Clay, scene: Scene, o: SceneObject): boolean {
  const s = scene.strokes[o.strokes[0] ?? -1], b = o.box
  if (o.strokes.length !== 1 || !s || !s.thin || s.tool === 'eraser') return false
  // a path to a door runs into the house: it stays a plain ridge in the land
  if (scene.objects.some((q, i) => i !== c.object && q.box.x < b.x + b.w + 30 && b.x < q.box.x + q.box.w + 30 && q.box.y < b.y + b.h + 30 && b.y < q.box.y + q.box.h + 30)) return scene.mood === 'landscape' && o.box.y + o.box.h > scene.horizon
  const p = s.pts, n = p.length / 2, run = new Float32Array(n), step = Math.max(1, Math.round(n / 40))
  for (let i = 1; i < n; i++) run[i] = run[i - 1]! + Math.hypot(p[i * 2]! - p[i * 2 - 2]!, p[i * 2 + 1]! - p[i * 2 - 1]!)
  const len = run[n - 1] ?? 0
  let bend = 0, sharp = 0
  for (let i = step; i < n - step; i += step) { const ux = p[i * 2]! - p[(i - step) * 2]!, uy = p[i * 2 + 1]! - p[(i - step) * 2 + 1]!, vx = p[(i + step) * 2]! - p[i * 2]!, vy = p[(i + step) * 2 + 1]! - p[i * 2 + 1]!; const turn = Math.abs(Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)); bend += turn; sharp = Math.max(sharp, turn) }
  if (len > 40 && bend > 5.4) return false
  // no branch has a corner in it
  if (sharp > 0.85) return true
  const rnd = rng(Math.round(s.raw[0]!) * 31 + Math.round(s.raw[1]!) * 17 + s.mark), chance = rnd(), tall = b.h > b.w * 0.85, foot = b.y + b.h, planted = tall && scene.mood === 'landscape' && Math.abs(foot - scene.horizon) < 40
  if (len < 130 || Math.hypot(p[n * 2 - 2]! - p[0]!, p[n * 2 - 1]! - p[1]!) < 0.62 * len || !(planted || chance < 0.5)) return true
  // it grows from its lower end
  const back = p[n * 2 - 1]! > p[1]!, at = (t: number): { q: P; d: P } => { const w = (back ? 1 - t : t) * len; let i = 1; while (i < n - 1 && run[i]! < w) i++; const f = clamp((w - run[i - 1]!) / (run[i]! - run[i - 1]! || 1)), a = Math.max(0, i - 3) * 2, z = Math.min(n - 1, i + 2) * 2, d = unit([p[z]! - p[a]!, p[z + 1]! - p[a + 1]!]); return { q: [lerp(p[i * 2 - 2]!, p[i * 2]!, f), lerp(p[i * 2 - 1]!, p[i * 2 + 1]!, f)], d: back ? [-d[0], -d[1]] : d } }
  const color = s.neutral ? c.c('#efe7d8') : c.look.tint(s.color), size = clamp(len * 0.10 + 24, 38, 72), pairs = clamp(Math.floor((len * 0.80) / (size * 0.60)), 3, 18), from = planted ? 0.26 : 0.12, turn = (d: P) => Math.atan2(d[1], d[0])
  // from the tip down, so that every leaf lies over the stalks of the next pair
  const { q, d } = at(1)
  leafOf(c, [q[0] - d[0] * size * 0.25, q[1] - d[1] * size * 0.25], turn(d), size * 0.80, size * 0.13, 0.1, color)
  for (let k = pairs - 1; k >= 0; k--) for (const side of rnd() < 0.5 ? [1, -1] : [-1, 1]) {
    const t = from + (0.96 - from) * ((k + 0.5 + side * 0.22 + 0.16 * (rnd() - 0.5)) / pairs), { q, d } = at(t), l = size * (1.08 - 0.36 * t) * (0.88 + 0.24 * rnd()), a = turn(d) + side * (0.98 - 0.30 * t + 0.24 * (rnd() - 0.5))
    if (rnd() < 0.16) { const r = size * 0.13, x = q[0] + Math.cos(a + side * 0.5) * size * 0.36, y = q[1] + Math.sin(a + side * 0.5) * size * 0.36, ring: number[] = []; for (let j = 0; j < 14; j++) ring.push(x + Math.cos((j / 14) * 6.2832) * r, y + Math.sin((j / 14) * 6.2832) * r); c.edge(c.body([curve(ring, true, 2)], color, Material.object, { bulge: 1, detail: 0.7, as: { fold: 0 } }).paths[0]!, 0.6) }
    leafOf(c, q, a, l, l * (0.165 + 0.03 * rnd()), -side * (0.16 + 0.18 * rnd()), color)
  }
  return true
}

export function boughs(c: Clay, scene: Scene, crown: Shaped, over: Shaped[], seed: number, most: number): number {
  const p = crown.paths[0]!, n = p.length / 2, b = box(p), rnd = rng(seed * 131 + 17), size = Math.min(b.w, b.h), L = clamp(size * 0.20, 15, 46), cx = b.x + b.w / 2, cy = b.y + b.h / 2, way = area(p) >= 0 ? 1 : -1, [l0, a0, b0] = toLab(crown.color), stone = c.mode === 'marble', [kx, ky] = unit([scene.key[0], scene.key[1]])
  const leaf = (q: P, turn: number, len: number, light: number) => { const bend = (rnd() - 0.5) * 0.30, wide = len * (0.23 + 0.05 * rnd()); leafOf(c, q, turn, len, wide, bend, stone ? crown.color : fromLab([clamp(l0 + light, 0.2, 0.93), a0 * (1 - 0.6 * Math.max(0, light)) - 0.03 * Math.max(0, light), b0 * (1 - 1.6 * Math.max(0, light))])) }
  let run = 0, len = 0, count = 0
  for (let i = 0; i < n; i++) len += Math.hypot(p[((i + 1) % n) * 2]! - p[i * 2]!, p[((i + 1) % n) * 2 + 1]! - p[i * 2 + 1]!)
  const round = Math.min(Math.round(len / (L * 0.72)), Math.round(most * 0.62)), at: { q: P; t: number }[] = []
  for (let k = 0, i = 0; k < round; k++) {
    const want = ((k + 0.35 * (rnd() - 0.5)) / round) * len
    for (; i < n - 1; i++) { const s = Math.hypot(p[(i + 1) * 2]! - p[i * 2]!, p[(i + 1) * 2 + 1]! - p[i * 2 + 1]!); if (run + s >= want) break; run += s }
    const g = ((i + n - 2) % n) * 2, h = ((i + 3) % n) * 2, [tx, ty] = unit([p[h]! - p[g]!, p[h + 1]! - p[g + 1]!]), ox = ty * way, oy = -tx * way
    at.push({ q: [p[i * 2]! - ox * L * 0.42, p[i * 2 + 1]! - oy * L * 0.42], t: Math.atan2(oy + 0.42, ox + 0.0001) + (rnd() - 0.5) * 0.9 })
  }
  // every other one lies under its neighbours
  for (const odd of [0, 1]) at.forEach(({ q, t }, k) => { if (k % 2 !== odd) return; const lit = (q[0] - cx) * kx / b.w + (q[1] - cy) * ky / b.h; leaf(q, t, L * (0.85 + 0.4 * rnd()), clamp(0.10 * lit - 0.05 + 0.10 * (rnd() - 0.5), -0.10, 0.10)); count++ })
  c.fills.push(crown, ...over)
  // the lower ones first, so that each tip covers the stalk of the next
  const spots: { q: P; d: number }[] = [], step = L * 0.98
  for (let j = 0, y = b.y + L * 0.3; y < b.y + b.h; y += step * 0.86, j++) for (let x = b.x + (j % 2) * step * 0.5; x < b.x + b.w; x += step) {
    const q: P = [x + (rnd() - 0.5) * step * 0.55, y + (rnd() - 0.5) * step * 0.5]
    if (holds(p, q[0], q[1])) spots.push({ q, d: Math.hypot(q[0] - cx, (q[1] - (b.y + b.h * 0.20)) * 1.1) })
  }
  spots.sort((u, v) => v.d - u.d)
  const skip = Math.max(1, spots.length / Math.max(1, most - count))
  spots.forEach(({ q, d }, k) => {
    const r = rnd(), s = rnd(), z = rnd()
    if (Math.floor(k / skip) === Math.floor((k - 1) / skip) || s < 0.16) return
    const lit = (q[0] - cx) * kx / b.w + (q[1] - cy) * ky / b.h, turn = d < size * 0.10 ? r * 6.28 : Math.atan2(q[1] - (b.y + b.h * 0.20) + 0.30 * size, q[0] - cx) + (r - 0.5) * 1.0
    leaf([q[0] - Math.cos(turn) * L * 0.4, q[1] - Math.sin(turn) * L * 0.4], turn, L * (0.85 + 0.35 * z), clamp(0.05 + 0.20 * lit + 0.22 * (s - 0.5), -0.08, 0.24))
    count++
  })
  return count
}
