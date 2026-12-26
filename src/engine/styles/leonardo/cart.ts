/**
 * The wagon. Whoever draws a car gets what he would have understood by it: the body and the openings stay where they were
 * drawn, but the body is nailed together from boards and runs on spoked wheels, like the cart that moves by itself on
 * sheet 812 of the Codex Atlanticus. For the pen and the metal point; the oil has its own in oil.ts.
 */
import type { Easel } from '../../compose.ts'
import { crayon } from '../../objects/beings.ts'
import { box, path } from '../../shapes.ts'
import type { Look } from '../../style.ts'
import { type Composition, type Fill, Material as M, type Path, type Scene } from '../../types.ts'
import { clamp, contour, ease, hash, hatch, lerp, type Nib, RAD, runs, trace, unit } from './hand.ts'
import type { Stage } from './head.ts'
import { across, compass, inside } from './nature.ts'
import { GALL, Mask, sign } from './quill.ts'
import { area } from './sheet.ts'
import type { Sitter } from './sitters.ts'

/** What the shared builder made, known by the way each piece turns and swells; null when there is no body or no wheel. */
function read(base: Composition, i: number): { body: Path; wheels: Path[]; panes: Path[] } | null {
  const own = base.fills.filter((f) => f.object === i && f.mat === M.object), swells = (f: Fill, b: number) => Math.abs((f.bulge ?? 0) - b) < 0.01
  const body = own.find((f) => f.paths.length === 1 && swells(f, 0.42)), tyres = own.find((f) => f.flow?.mode === 'contour' && swells(f, 0.35)), glass = own.find((f) => f.flow?.mode === 'angle' && Math.abs(f.flow.at[0]! + 0.9) < 0.01)
  return body && tyres?.paths.length ? { body: body.paths[0]!, wheels: tyres.paths, panes: glass?.paths ?? [] } : null
}

export function wagon(scene: Scene, base: Composition, i: number, look: Look, e: Easel): Sitter | null {
  const g = read(base, i); if (!g) return null
  const o = scene.objects[i]!, b = box(g.body); if (b.w < 60 || b.h < 16) return null
  const seed = hash(o.box.x / 12, o.box.y / 12, 23), paper = look.role('paper', 0), dye = crayon(e, o.strokes.map((k) => scene.strokes[k]!)), color = dye ?? paper
  const fill = (paths: Path[], c = paper): Fill => ({ type: 'fill', paths, color: c, mat: M.object, bulge: 0.2, object: i })
  const body = fill([g.body], color), panes = g.panes.map((p) => fill([p])), wheels = g.wheels.map((p) => fill([p])), fills = [body, ...panes, ...wheels]
  const discs = g.wheels.map((p) => { const c = box(p); return { x: c.x + c.w / 2, y: c.y + c.h / 2, r: (c.w + c.h) / 4 } })
  // what else they drew on it or beside it is still theirs
  const more = o.strokes.map((k) => scene.strokes[k]!).filter((z) => { const n = z.pts.length / 2; let off = 0; for (let k = 0; k < n; k++) { const x = z.pts[k * 2]!, y = z.pts[k * 2 + 1]!; if (x < b.x - 8 || x > b.x + b.w + 8 || y < b.y - 10 || (y > b.y + b.h + 6 && !discs.some((w) => Math.hypot(x - w.x, y - w.y) < w.r * 1.25))) off++ } return off > n * 0.6 })
  return {
    object: i, fills, own: fills.map((f) => (dye && f === body ? 1 : 0)), study: (s, x, y, r) => gear(s, x, y, r, seed),
    draw(s, partOf) {
      const id = partOf(body), ids = fills.map(partOf)
      s.ink.keep(['cart', sign([g.body, ...g.panes, ...g.wheels, ...more.map((z) => z.pts as Path)]), ids, s.angle, s.metal].join(), () => {
        const pen = s.firm * lerp(0.5, 1, ease(90, 420, b.w)), nib = (w: number, load: number, n: number, mask: number): Nib => ({ w: pen * w, load: s.load * load, color: GALL, mask, seed: hash(seed, n), light: s.light }), wood = Mask.inside(id)
        const edge = (p: Path, part: number, w: number, n: number, search: number) => contour(s.ink, runs(p, true), true, { w: pen * w, load: s.load, seed: hash(seed, n), mask: (inner) => Mask.edge(part, inner), out: area(p) > 0 ? 1 : -1, light: s.light, search, stray: 2.6, over: 7 })
        edge(g.body, id, 1, 1, s.metal ? 3 : 2)

        /* boards: none is as wide as the next, and each has its joint in another place */
        const gap = clamp(b.h / 5, 8, 24), rows: number[] = []
        for (let k = 1, y = b.y + gap * 0.85; y < b.y + b.h - gap * 0.35; k++, y += gap * lerp(0.86, 1.16, unit(seed, 40 + k))) {
          const [l, r] = across(g.body, y); if (r - l < 14) continue
          rows.push(y)
          const t = (unit(seed, 60 + k) - 0.5) * 2.6, at = (u: number, d: number) => [lerp(l, r, u), y + d]
          trace(s.ink, [l + 1, y, ...at(0.35, t), ...at(0.7, -t * 0.5), r - 1, y + t * 0.4], nib(0.52, 0.95, 40 + k, wood), [0.7, 1, 0.7, 0.9], 6)
          const j = lerp(l, r, lerp(0.12, 0.88, unit(seed, 80 + k))); trace(s.ink, [j, y, j + 0.8, y + gap * 0.96], nib(0.42, 0.85, 80 + k, wood), [0.8, 0.9], 5)
          // the grain, now and then
          for (let q = 0; q < 2; q++) if (gap > 11 && unit(seed, k, q) < 0.6) { const a = unit(seed, k, q, 1) * 0.7, z = a + lerp(0.10, 0.28, unit(seed, k, q, 2)), h = gap * lerp(0.28, 0.72, unit(seed, k, q, 3)); trace(s.ink, [...at(a, h), ...at((a + z) / 2, h + 1.6), ...at(z, h)], nib(0.28, 0.6, 100 + k * 3 + q, wood), [0.1, 0.8, 0.1], 5) }
        }
        /* battens hold the boards together, and every board is nailed to them */
        for (const [k, u] of [0.055, 0.5, 0.945].entries()) {
          const x = b.x + b.w * (u + (k === 1 ? 0.06 * (unit(seed, 30) - 0.5) : 0)), half = clamp(b.w * 0.016, 2.2, 6)
          for (const d of [-1, 1]) trace(s.ink, [x + d * half, b.y - 2, x + d * half + 0.6, b.y + b.h * 0.5, x + d * half, b.y + b.h + 2], nib(d * s.light[0] < 0 ? 0.62 : 0.44, d * s.light[0] < 0 ? 1.1 : 0.8, 130 + k * 2 + d, wood), [0.8, 1, 0.9], 6)
          if (half > 2.6) for (const y of rows) compass(s.ink, x + 0.4, y + gap * 0.42, 0.9, nib(0.42, 1.25, 140 + k + Math.round(y), wood))
        }

        /* an opening is dark inside, most of all under its upper edge */
        for (const [k, p] of g.panes.entries()) {
          const m = partOf(panes[k]!), c = box(p); edge(p, m, 0.72, 10 + k, 1)
          hatch(s.ink, [p], false, { angle: s.angle * RAD, pitch: clamp(c.h * 0.10, 3.6, 5.6), w: s.hatch * 0.9, mask: Mask.inside(m), seed: hash(seed, 20 + k), light: s.light, volume: 0, bow: 0.04, tone: (x, y) => 0.80 - 0.62 * clamp((y - c.y) / c.h) - 0.16 * clamp((x - c.x) / c.w), len: 60 })
        }

        /* shade: toward the sill and away from the light */
        hatch(s.ink, [g.body], false, { angle: s.angle * RAD, pitch: clamp(b.h * 0.05, 4.4, 6.6), w: s.hatch * 0.9, mask: wood, seed: hash(seed, 3), light: s.light, volume: 0, bow: 0.05, tone: (x, y) => 0.95 * clamp((y - b.y) / b.h - 0.52) * 1.5 + 0.30 * clamp(((x - b.x) / b.w - 0.5) * -Math.sign(s.light[0] || -1) * 2) - 0.12, len: 70 }, g.panes)

        for (const [k, w] of discs.entries()) wheel(s, w, partOf(wheels[k]!), k, nib)
        for (const [k, z] of more.entries()) contour(s.ink, runs(z.pts as Path, z.closed), z.closed, { w: pen * 0.8, load: s.load, seed: hash(seed, 400 + k), mask: () => Mask.edge(Math.max(...ids)), light: s.light, search: 1, stray: 2.5, over: 5 })
      })
    },
  }
  function wheel(s: Stage, { x, y, r }: { x: number; y: number; r: number }, part: number, k: number, nib: (w: number, load: number, n: number, mask: number) => Nib) {
    const m = Mask.edge(part), n = r > 30 ? 10 : r > 15 ? 8 : 6, a0 = unit(seed, 150 + k) * 0.7, N = 160 + k * 60, at = (a: number, l: number): [number, number] => [x + Math.cos(a) * r * l, y + Math.sin(a) * r * l], turn = Math.PI * 2, spokes: Path[] = []
    compass(s.ink, x, y, r * 0.985, nib(0.95, 1.2, N, m), turn * unit(seed, N), turn + 0.3)
    if (r > 14) compass(s.ink, x + 0.7, y - 0.6, r * 0.965, nib(0.42, 0.75, N + 1, m), turn * unit(seed, N + 1), turn * 0.7)
    if (r > 9) compass(s.ink, x, y, r * 0.82, nib(0.58, 0.95, N + 2, m), turn * unit(seed, N + 2))
    for (let j = 0; j < n; j++) {
      const a = a0 + (j / n) * turn
      if (r < 15) { trace(s.ink, [...at(a, 0.16), ...at(a, 0.85)], nib(0.5, 1, N + 5 + j, m), [0.9, 0.8], 4); continue }
      // a spoke has a light and a dark edge, and is a little stouter at the hub
      const l = [at(a - 0.17, 0.21), at(a - 0.034, 0.82)] as const, d = [at(a + 0.17, 0.21), at(a + 0.034, 0.82)] as const, dark = (d[0][0] - l[0][0]) * s.light[0] + (d[0][1] - l[0][1]) * s.light[1] < 0 ? d : l
      for (const q of [l, d]) trace(s.ink, [...q[0], ...q[1]], nib(q === dark ? 0.66 : 0.42, q === dark ? 1.15 : 0.85, N + 5 + j * 2 + (q === d ? 1 : 0), m), [0.9, 0.8, 0.9], 5)
      spokes.push(path([...l[0], ...l[1], ...d[1], ...d[0]]))
      // the rim is made of as many curved pieces as there are spokes
      const f = a + Math.PI / n; trace(s.ink, [...at(f, 0.83), ...at(f + 0.01, 0.97)], nib(0.42, 0.9, N + 30 + j, m), [0.8, 0.9], 3)
    }
    compass(s.ink, x, y, r * 0.2, nib(0.62, 1.1, N + 3, m)); if (r > 11) compass(s.ink, x, y, r * 0.085, nib(0.5, 1.15, N + 4, m))
    // short strokes across the rim where it turns from the light
    const away = Math.atan2(-s.light[1], -s.light[0]); if (r > 13) for (let q = -1.05; q < 1.05; q += 3.6 / r) trace(s.ink, [...at(away + q, 0.975), ...at(away + q + 0.03, lerp(0.92, 0.84, 1 - Math.abs(q)))], nib(0.36, 0.85, N + 45 + Math.round(q * 40), m), [1, 0.2], 3)
    // between the upper spokes one looks under the wagon
    if (r > 15) hatch(s.ink, [g!.wheels[k]!], false, { angle: s.angle * RAD, pitch: clamp(r * 0.12, 3.8, 5.6), w: s.hatch * 0.85, mask: Mask.inside(part), seed: hash(seed, N + 50), light: s.light, volume: 0, bow: 0, tone: (px, py) => (Math.hypot(px - x, py - y) < r * 0.80 && inside(g!.body, px, py) ? 0.62 : -1), len: 50 }, spokes)
  }
}

/** A toothed wheel that drives a lantern pinion, as on every other page about machines. */
function gear(s: Stage, x: number, y: number, r: number, seed: number) {
  const nib = (w: number, load: number, n: number): Nib => ({ w: s.firm * w, load: s.load * load, color: GALL, mask: Mask.open, seed: hash(seed, 700 + n) }), turn = Math.PI * 2, R = r * 0.58, cx = x - r * 0.24, cy = y + r * 0.10, n = 22, at = (a: number, l: number) => [cx + Math.cos(a) * R * l, cy + Math.sin(a) * R * l], rim: number[] = []
  for (let k = 0; k <= n; k++) { const a = (k / n) * turn, d = turn / n; rim.push(...at(a, 1), ...at(a + d * 0.10, 1.13), ...at(a + d * 0.42, 1.13), ...at(a + d * 0.52, 1)) }
  // teeth have corners, so each side is a stroke
  for (let k = 0; k + 3 < rim.length; k += 2) trace(s.ink, rim.slice(k, k + 4), nib(0.52, 1.05, k), [0.9, 0.9], 3)
  compass(s.ink, cx, cy, R * 0.82, nib(0.5, 0.95, 100), 0.4, 6.4); compass(s.ink, cx, cy, R * 0.20, nib(0.55, 1.05, 101), 2); compass(s.ink, cx, cy, R * 0.07, nib(0.5, 1.1, 102))
  for (let k = 0; k < 4; k++) for (const d of [-1, 1]) { const a = 0.5 + (k * turn) / 4; trace(s.ink, [...at(a + d * 0.32, 0.21), ...at(a + d * 0.075, 0.82)], nib(d > 0 ? 0.6 : 0.42, d > 0 ? 1.1 : 0.85, 110 + k * 2 + d), [0.9, 0.8], 4) }
  const px = cx + Math.cos(-0.5) * (R * 1.13 + r * 0.20), py = cy + Math.sin(-0.5) * (R * 1.13 + r * 0.20), q = r * 0.24
  compass(s.ink, px, py, q, nib(0.58, 1.1, 120), 1); compass(s.ink, px, py, q * 0.22, nib(0.5, 1.05, 121), 3)
  for (let k = 0; k < 7; k++) compass(s.ink, px + Math.cos((k / 7) * turn) * q * 0.72, py + Math.sin((k / 7) * turn) * q * 0.72, q * 0.13, nib(0.44, 1, 122 + k))
  // the shaft of the pinion, and the way both turn
  for (const d of [-1, 1]) trace(s.ink, [px + q * 0.96, py + d * q * 0.16, px + q * 2.0, py + d * q * 0.16 - 1], nib(0.45, 0.95, 131 + d), [0.9, 0.3], 4)
  compass(s.ink, cx, cy, R * 1.32, nib(0.36, 0.75, 135), 2.5, 1.0)
}
