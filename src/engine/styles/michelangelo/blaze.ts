/**
 * A fire as on the altar in the Sacrifice of Noah: no sheet of paper with a jagged edge but thin curling tongues, each by
 * itself, and dark between them. The builders have found out which lines are fire and where the wood lies; the outline
 * somebody drew stays, and its tips stay where they are.
 */
import { Material, type Composition, type Fill, type Path, type RGB, type Scene, type SceneObject } from '../../types.ts'
import { curve, resample } from '../../shapes.ts'
import { fromLab, hex, mix, rng, toLab } from '../../color.ts'
import { area, boxAll, boxOf, clamp, hides, laidOf, lerp, ramp, type Clay, type Cut, type P } from './clay.ts'

const flames = (f: Fill) => f.mat === Material.light && f.flow?.mode === 'flame' && f.paths.length === 1

/** The tips of an outline: what rises above its neighbours on both sides by a good part of the whole. */
function tips(p: Path, h: number): P[] {
  const q = resample(p, Math.max(3, h / 46), true), n = q.length / 2, y = (k: number) => q[(((k % n) + n) % n) * 2 + 1]!, out: P[] = []
  for (let k = 0; k < n; k++) {
    if (y(k) > y(k - 1) || y(k) >= y(k + 1)) continue
    const fall = (way: number) => { let low = y(k); for (let j = 1; j < n; j++) { const v = y(k + j * way); if (v < y(k)) break; low = Math.max(low, v) } return low - y(k) }
    if (Math.min(fall(1), fall(-1)) > 0.075 * h) out.push([q[k * 2]!, y(k)])
  }
  return out.sort((a, b) => a[0] - b[0])
}

export function blaze(c: Clay, scene: Scene, o: SceneObject, base: Composition): boolean {
  const mine = base.fills.filter((f) => f.object === c.object), fire = mine.filter(flames), whole = fire.filter((f) => f.bulge)
  if (!whole.length) return false
  const all = boxAll(whole.map((f) => f.paths[0]!)), first = mine.indexOf(whole[0]!), foot = Math.max(...fire.slice(0, fire.indexOf(whole[0]!) + 1).map((f) => { const b = boxOf(f.paths[0]!); return b.y + b.h })), size = Math.hypot(all.w, all.h)
  if (size < 34) return false
  const own = rng((scene.strokes[o.strokes[0] ?? 0]?.mark ?? 1) * 131 + 7), fresco = c.mode === 'fresco', rim = fire.map((f) => f.paths[0]!)
  /** a line that runs along the edge of the fire */
  const onRim = (l: Path, near = 4) => { let hit = 0, n = 0; for (let k = 0; k < l.length; k += Math.max(2, 2 * Math.floor(l.length / 12))) { n++; if (rim.some((p) => { for (let i = 0; i < p.length; i += 2) if (Math.hypot(p[i]! - l[k]!, p[i + 1]! - l[k + 1]!) < near) return true; return false })) hit++ } return hit > n * 0.7 }
  const dyed = o.strokes.map((k) => scene.strokes[k]!).find((s) => !s.neutral && s.box.y < all.y + all.h * 0.4 && onRim(s.pts, 6 + size * 0.02)), dye = dyed && toLab(c.look.tint(dyed.color))
  // it is its own light: neither the hour nor the moon changes its colours. Whoever drew a blue fire gets a blue one
  const hue = (day: string): RGB => { const v = fresco ? hex(day) : c.c(day); if (!dye) return v; const [l] = toLab(v); return fromLab(c.mode === 'marble' ? dye : [fresco ? lerp(l, dye[0], 0.35) : l, dye[1] * (l > 0.8 ? 0.7 : 1), dye[2] * (l > 0.8 ? 0.7 : 1)]) }
  const ember = hue(fresco ? '#6a2614' : '#1c100c'), red = hue('#d2521f'), gold = hue('#f3a936'), pale = hue('#fbdc7c'), mat = fresco ? Material.light : Material.object
  const paths = [...whole, ...fire.slice(0, Math.max(0, fire.indexOf(whole[0]!)))].map((f) => f.paths[0]!)
  /** from where to where the fire reaches at this height, round this place */
  const across = (x: number, y: number): [number, number] | null => {
    let best: [number, number] | null = null, off = 1e9
    for (const p of paths) {
      const b = boxOf(p)
      if (y <= b.y || y >= b.y + b.h) continue
      const at: number[] = []
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const a = p[j + 1]!, z = p[i + 1]!; if (a > y !== z > y) at.push(p[j]! + ((p[i]! - p[j]!) * (y - a)) / (z - a)) }
      at.sort((a, z) => a - z)
      for (let i = 0; i + 1 < at.length; i += 2) { const d = Math.max(0, at[i]! - x, x - at[i + 1]!); if (best && d === 0 && off === 0) best = [Math.min(best[0], at[i]!), Math.max(best[1], at[i + 1]!)]; else if (d < off) { best = [at[i]!, at[i + 1]!]; off = d } }
    }
    return best
  }
  interface Tongue { root: P; tip: P; w: number; sway: number; phase: number; /** 0 behind, 1 before */ near: number; side: number; held: boolean; /** a flame that was drawn alone keeps its own outline */ as?: Path }
  const made: Tongue[] = []
  // the tool only reaches what no later tongue or log lies over
  const tooled: { cut: Cut; after: number }[] = [], press = (cut: Cut) => tooled.push({ cut, after: c.fills.length })
  const lay = (t: Tongue) => {
    const n = 17, L: number[] = [], R: number[] = [], h = t.root[1] - t.tip[1]
    for (let k = 0; k < n; k++) {
      const u = k / (n - 1), y = lerp(t.root[1], t.tip[1], u), ease = u * u * (3 - 2 * u), env = Math.sin(Math.PI * Math.min(1, u * 1.04)) ** 0.8
      let x = lerp(t.root[0], t.tip[0], ease) + t.sway * env * Math.sin(Math.PI * (1.75 * u + t.phase))
      const w = t.w * (u < 0.26 ? lerp(0.62, 1, ramp(0, 0.26, u)) : (1 - ((u - 0.26) / 0.74) ** 1.25) ** 0.92), room = t.held ? across(x, Math.min(y, foot - 1)) : null
      if (room && t.side) { const edge = t.side < 0 ? room[0] + w : room[1] - w; x = lerp(x, edge, 0.85 * ramp(1, 0.55, u)) }
      let a = x - w, b = x + w
      if (t.as && room) { a = room[0]; b = room[1] }
      else if (room) { room[0] -= t.w * 0.3 * u; room[1] += t.w * 0.3 * u; a = clamp(a, room[0], room[1]); b = clamp(b, room[0], room[1]); if (b - a < w * 0.7) { const m = clamp(x, room[0], room[1]); a = Math.max(room[0], m - w * 0.6); b = Math.min(room[1], m + w * 0.6) } }
      L.push(a, y); R.push(b, y)
    }
    // where the outline has a notch the tongue bends, it does not break
    if (!t.as) for (const e of [L, R]) for (let pass = 0; pass < 3; pass++) for (let k = 1, was = e[0]!; k < n - 1; k++) { const v = e[k * 2]!; e[k * 2] = v * 0.4 + 0.3 * (was + e[k * 2 + 2]!); was = v }
    const ring = [...L, ...Array.from({ length: n }, (_, k) => [R[(n - 1 - k) * 2]!, R[(n - 1 - k) * 2 + 1]!]).flat()], low = t.near > 0.5 ? pale : gold, high = t.near > 0.5 ? gold : red
    const f = c.body([t.as ?? curve(ring, true, 2)], low, mat, { color2: high, grad: [t.root[0], t.root[1], t.tip[0], lerp(t.root[1], t.tip[1], 0.86)], bulge: 0.95, detail: 0.85, glow: 0.35, as: { fold: 0 } })
    c.edge(f.paths[0]!, t.near > 0.5 ? 0.85 : 1, [], { color: fresco ? mix(hue('#8a2f14'), low, 0.15) : undefined })
    if (h < 24 || t.w < 4) return
    // the strands of a lock: a sharp valley beside the crest, along the whole of the curve; with chalk one side of it lies in the dark
    const part = (v: number, from: number, to: number) => { const p: number[] = []; for (let k = 0; k < n; k++) { const u = k / (n - 1); if (u < from || u > to) continue; p.push(lerp(L[k * 2]!, R[k * 2]!, 0.5 + v * 0.5), L[k * 2 + 1]!) } return p }
    if (c.mode === 'chalk') { const s = c.sun < 0 ? 1 : -1, a = part(0.98 * s, 0.03, 0.94), z = part(0.12 * s, 0.03, 0.94), rim: number[] = [...a]; for (let k = z.length - 2; k >= 0; k -= 2) rim.push(z[k]!, z[k + 1]!); if (rim.length > 11) c.on(f, [rim], ember, { soft: true }); return }
    if (fresco) for (const [v, a, b] of [[-0.42, 0.12, 0.74], [0.24, 0.05, 0.62]] as const) { const p = part(v, a, b); if (p.length > 5) c.draw(curve(p, false, 3), 0.75, { color: mix(high, ember, 0.35), alpha: 0.55 }) }
    else for (const [v, a, b] of [[-0.40, 0.10, 0.80], [0.34, 0.04, 0.66]] as const) { const p = part(v, a, b); if (p.length > 5) press({ pts: curve(p, false, 3), width: Math.max(2.4, t.w * 0.42), h: -Math.min(9, t.w * 0.34), tool: 'groove', taper: 0.7 }) }
    if (!fresco) for (const v of [-1, 1]) press({ pts: curve(part(v, 0, 0.9), false, 3), width: Math.max(4, t.w * 0.40), h: -Math.min(22, t.w * 0.80), tool: 'groove', taper: 0.75 })
    press({ pts: curve(part(-0.05, 0.06, 0.82), false, 3), width: t.w * 0.9, h: Math.min(12, t.w * 0.42), tool: 'dome' })
  }
  for (const f of whole) {
    const p = f.paths[0]!, b = boxOf(p), found = tips(p, b.h), root = Math.max(b.y + b.h * 0.985, whole.length < 3 ? foot : Math.min(foot, b.y + b.h * 1.4)), mx = b.x + b.w / 2
    if (!found.length) found.push([mx, b.y])
    if (b.w < 0.52 * b.h && found.length < 2 && Math.abs(area(p)) < 0.62 * b.w * b.h) { made.push({ root: [clamp(mx, b.x + b.w * 0.3, b.x + b.w * 0.7), root], tip: found[0]!, w: b.w * 0.34, sway: 0, phase: 0, near: 0, side: 0, held: true, as: p }); continue }
    // as many as have room side by side: a tip that was drawn has one, and so has every wide gap between two tips
    const n = Math.round(clamp(b.w / (0.13 * b.h + 0.10 * b.w), 3, 8)), step = b.w / n, top = (x: number) => { let y = b.y; while (y < b.y + b.h && !(() => { const a = across(x, y); return a && a[0] <= x && a[1] >= x })()) y += b.h / 40; return y }
    const xs: { tip: P; drawn: boolean }[] = found.map((tip) => ({ tip, drawn: true }))
    for (let k = 0; k < n; k++) { const x = b.x + (k + 0.5) * step; if (xs.every((q) => Math.abs(q.tip[0] - x) > step * 0.72)) { const y = top(x), h = b.y + b.h - y; xs.push({ tip: [x, y + h * (0.03 + 0.12 * own())], drawn: false }) } }
    xs.sort((a, z) => a.tip[0] - z.tip[0])
    const low = (x: number) => lerp(mx, x, 0.72)
    const back = xs.map(({ tip }, k): Tongue => ({ root: [clamp(low(tip[0]), b.x + step * 0.4, b.x + b.w - step * 0.4), root], tip, w: step * (0.58 + 0.10 * own()), sway: (root - tip[1]) * (0.085 + 0.05 * own()) * (tip[0] < mx ? -1 : 1), phase: 0.1 * own(), near: 0, side: xs.length > 2 ? (k === 0 ? -1 : k === xs.length - 1 ? 1 : 0) : 0, held: true }))
    made.push(...back.sort((a, z) => a.tip[1] - z.tip[1]))
    for (let k = 0; k + 1 < xs.length + 1; k++) { const x = b.x + b.w * ((k + 0.5 + 0.3 * (own() - 0.5)) / xs.length), h = (b.y + b.h - top(x)) * (0.42 + 0.22 * own()); if (h > 14) made.push({ root: [low(x), root + 1], tip: [x + step * 0.4 * (own() - 0.5), b.y + b.h - h], w: step * 0.44, sway: h * 0.13 * (own() < 0.5 ? -1 : 1), phase: 0.15 * own(), near: 1, side: 0, held: true }) }
  }
  // every line lies with the stone or the log that it is an edge of, so that the fire hides what is behind it
  const share = (l: Path, p: Path) => { let hit = 0, n = 0; const q = laidOf(p); for (let k = 0; k < l.length; k += Math.max(2, 2 * Math.floor(l.length / 8))) { n++; const x = l[k]!, y = l[k + 1]!; if (hides(q, x, y)) { hit++; continue } for (let i = 0; i < p.length; i += 2) if (Math.hypot(p[i]! - x, p[i + 1]! - y) < 6) { hit++; break } } return hit / n }
  const lines = base.lines.filter((l) => l.object === c.object && !onRim(l.pts)).map((l) => { let at = -1, most = 0.3; mine.forEach((f, k) => { if (flames(f) || f.mat === Material.shadow || f.paths.length !== 1) return; const v = share(l.pts, f.paths[0]!); if (v >= most) { most = v; at = k } }); return { l, at } }), ink = (at: number) => { for (const q of lines) if (q.at === at) c.draw(q.l.pts, q.l.width / c.pen, { color: q.l.color, role: q.l.role, alpha: q.l.alpha, press: q.l.press }) }
  for (const [k, f] of mine.entries()) {
    if (k === first) {
      // the dark that they rise from
      if (c.mode !== 'marble') for (const w of whole) { const p = w.paths[0]!, b = boxOf(p), x = b.x + b.w / 2, y = b.y + b.h; if (b.w >= 0.52 * b.h) c.body([p.map((v, i) => (i & 1 ? y + (v - y) * 0.50 : x + (v - x) * 0.86))], ember, mat, { bulge: 0.3, detail: 0.5, as: { fold: 0 } }) }
      for (const t of made.slice(0, 34).sort((a, z) => a.near - z.near)) lay(t)
    }
    if (!flames(f)) {
      // sparks are left in the air, not on the fire; and a fill without a path would be the whole board
      const paths = f.mat === Material.light && f.paths.length > 1 ? f.paths.filter((p) => !whole.some((w) => hides(laidOf(w.paths[0]!), p[0]!, p[1]!))) : f.paths
      if (paths.length) c.fills.push(paths.length < f.paths.length ? { ...f, paths } : f)
      ink(k)
      continue
    }
    const b = boxOf(f.paths[0]!)
    if (k > first && b.h < all.h * 0.4 && !whole.some((w) => w === f) && f.paths[0]!.length < 40 && mine.slice(first, k).some((w) => w.mat === Material.wood && hides(laidOf(w.paths[0]!), b.x + b.w / 2, b.y + b.h * 0.8))) lay({ root: [b.x + b.w / 2, b.y + b.h], tip: [b.x + b.w * (0.3 + 0.4 * own()), b.y - b.h * 0.12], w: b.w * 0.42, sway: b.h * 0.12 * (own() < 0.5 ? -1 : 1), phase: 0, near: 1, side: 0, held: false })
  }
  ink(-1)
  for (const { cut, after } of tooled) {
    const p = cut.pts, n = p.length / 2, over = c.fills.slice(after).filter((f) => !f.as?.on).flatMap((f) => f.paths.map(laidOf))
    for (let a = 0; a < n; ) { let b = a; while (b < n && !over.some((l) => hides(l, p[b * 2]!, p[b * 2 + 1]!))) b++; if (b - a > 2) c.cuts.push(b - a === n ? cut : { ...cut, pts: p.slice(a * 2, b * 2) }); a = Math.max(a, b) + 1 }
  }
  return true
}
