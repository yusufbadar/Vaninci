/**
 * An open fire. No glass and no rim: thick red, orange, yellow and cream, laid wet over each other from the outside in, and past the edge
 * single dabs that have come loose. By day a flame is no lighter than the sky, so something dark has to stand behind it: its own smoke,
 * violet and brown like that of the Train in the Snow (1875).
 */
import { chroma, hue, lch, mix } from '../../color.ts'
import type { Look } from '../../style.ts'
import { Material, type Fill, type Line, type Path, type RGB, type Scene } from '../../types.ts'
import { Mark } from './brushes.ts'
import type { Mode } from './palette.ts'
import { boxOf, within, type Four } from './shapes.ts'
import type { Touches } from './studio.ts'

interface Tongue { p: Path; b: Four; /** foot and tip */ foot: [number, number]; tip: [number, number]; /** half its width where it is widest */ deep: number }

const toEdge = (p: Path, x: number, y: number) => {
  let d = 1e9
  for (let k = 0, w = p.length - 2; k < p.length; w = k, k += 2) { const ax = p[w]!, ay = p[w + 1]!, dx = p[k]! - ax, dy = p[k + 1]! - ay, u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / Math.max(1e-6, dx * dx + dy * dy))); d = Math.min(d, Math.hypot(ax + dx * u - x, ay + dy * u - y)) }
  return d
}

/** Paints the fires of a scene by hand and returns what that replaces: every flame but a dark red ground under it, and the lines round them. */
export function fires(t: Touches, scene: Scene, look: Look, fills: Fill[], lines: Line[], mode: Mode): { gone: Set<Fill | Line>; ground: Map<Fill, Fill> } {
  const gone = new Set<Fill | Line>(), ground = new Map<Fill, Fill>(), role = (r: Parameters<Look['role']>[0]) => look.role(r, scene.night), day = 1 - scene.night
  scene.objects.forEach((o, i) => {
    if (o.kind !== 'campfire') return
    const all = fills.filter((f) => f.object === i && f.mat === Material.light && f.flow?.mode === 'flame'), sparks = fills.filter((f) => f.object === i && f.mat === Material.light && f.flow?.mode !== 'flame')
    if (!all.length) return
    const outer = all.filter((f) => (f.detail ?? 0) <= 0.7), tongues: Tongue[] = (outer.length ? outer : all).flatMap((f) => f.paths).flatMap((p) => {
      const b = boxOf({ paths: [p] }), w = b[2] - b[0], h = b[3] - b[1]; if (w < 3 || h < 3) return []
      let hi = 0; for (let k = 2; k < p.length; k += 2) if (p[k + 1]! < p[hi + 1]!) hi = k
      let deep = 1; for (let k = 1; k < 9; k++) for (let q = 1; q < 9; q++) { const x = b[0] + (w * k) / 9, y = b[1] + (h * q) / 9; if (within(p, x, y)) deep = Math.max(deep, toEdge(p, x, y)) }
      return [{ p, b, foot: [(b[0] + b[2]) / 2, b[3]] as [number, number], tip: [p[hi]!, p[hi + 1]!] as [number, number], deep }]
    })
    if (!tongues.length) return
    const hearts = all.filter((f) => (f.detail ?? 0) > 0.7 && (f.detail ?? 0) < 0.9).flatMap((f) => f.paths), at = Math.max(...all.map((f) => fills.indexOf(f))), front = fills.slice(at + 1).filter((f) => f.object === i && f.mat !== Material.light && f.mat !== Material.shadow).map((f) => ({ f, b: boxOf(f) }))
    const hidden = (x: number, y: number) => front.some(({ f, b }) => x > b[0] && x < b[2] && y > b[1] && y < b[3] && f.paths.some((p) => within(p, x, y)))
    const X0 = Math.min(...tongues.map((q) => q.b[0])), Y0 = Math.min(...tongues.map((q) => q.b[1])), X1 = Math.max(...tongues.map((q) => q.b[2])), Y1 = Math.max(...tongues.map((q) => q.b[3])), W = X1 - X0, H = Y1 - Y0, S = Math.max(4.5, Math.min(13, Math.sqrt(W * H) * 0.046)), cx = (X0 + X1) / 2
    // a crayon keeps its colour: a green fire burns green
    const own = o.tint && chroma(look.tint(o.tint)) > 0.05 ? look.tint(o.tint) : undefined, turn = (L: number, C: number, h: number) => (own ? lch(L, C * Math.min(1, chroma(own) / 0.13), h + (Math.abs(((hue(own) - 52 + 540) % 360) - 180) > 34 ? hue(own) - 52 : 0)) : lch(L, C, h))
    const down = mode === 'sunrise' ? 0.05 : 0, red = turn(0.53 - down, 0.150, 32), orange = turn(0.65 - down, 0.150, 47), gold = turn(0.77 - down, 0.135, 70), cream = turn(0.90 - down, 0.085, 88), coal = mix(red, role('shadow'), 0.45)
    all.forEach((f) => gone.add(f)); for (const l of lines) if (l.object === i) { const b = boxOf({ paths: [l.pts] }), m = (l.pts.length >> 2) * 2; if (tongues.some((q) => toEdge(q.p, l.pts[0]!, l.pts[1]!) < 5 && toEdge(q.p, l.pts[m]!, l.pts[m + 1]!) < 5) && b[1] < Y1) gone.add(l) }
    for (const f of outer.length ? outer : all) { gone.delete(f); ground.set(f, { ...f, mat: Material.object, color: red, color2: coal, glow: 0, bulge: 0, detail: 0.7 }) }
    const rnd = t.from(scene.seed + 1290 + i * 31)
    // smoke: thin, and only above the tips; round the flames it would be a halo
    const dark = mix(mix(role('shadow'), role('hair'), 0.42), role('foliageDark'), 0.25), thin = mix(role('shadow'), role('skyLow'), 0.35), dim = day * (mode === 'sunrise' ? 0.55 : 0.86), drift = scene.key[0] > 0 ? -1 : 1
    if (dim > 0.1) {
      for (let k = 0; k < 15; k++) { const u = (k + 0.5) / 15, r = rnd(), x = cx + drift * (W * 0.10 + H * 0.85 * u * u) + (r - 0.5) * W * (0.20 + 0.34 * u), y = Y0 - S * 3 - H * 0.80 * u; if (y > 10) t.put({ x, y, len: S * (8 + 6 * rnd()), wid: S * (2.0 + 2.6 * u), ang: -0.9 * drift + (drift < 0 ? Math.PI : 0) + (rnd() - 0.5) * 1.5, bend: rnd() - 0.5, brush: Mark.scrub, c: mix(dark, thin, 0.55 + 0.45 * u), c2: thin, alpha: (0.34 - 0.22 * u) * dim, dry: 0.6, height: 0.4, move: 3 }) }
    }
    // red over the whole of it, orange within, yellow deeper, cream at the heart low down; each layer ends where the next one begins
    const spots: { x: number; y: number; d: number; a: number; h: number }[] = [], step = S * 1.15
    for (let y = Y1 - step * 0.3, row = 0; y > Y0; y -= step, row++) for (let x = X0 + (row % 2) * step * 0.5; x < X1; x += step) {
      const px = x + (rnd() - 0.5) * step * 0.7, py = y + (rnd() - 0.5) * step * 0.7, q = tongues.findLast((k) => px > k.b[0] && px < k.b[2] && py > k.b[1] && py < k.b[3] && within(k.p, px, py)); if (!q || hidden(px, py)) continue
      const h = (q.b[3] - py) / Math.max(1, q.b[3] - q.b[1]), way = Math.atan2(q.tip[1] - py - q.deep * 0.8, (q.tip[0] - px) * (0.25 + 0.6 * h)), d = toEdge(q.p, px, py) / q.deep
      spots.push({ x: px, y: py, h, a: way + 0.42 * Math.sin((py / S) * 0.42 + (px / S) * 0.16), d: d * (1.12 - 0.62 * h) + (hearts.some((p) => within(p, px, py)) ? 0.30 : 0) })
    }
    const lay = (from: number, c: RGB, c2: RGB, k: number, share: number, dry: number) => { for (const s of spots) { const r = rnd(), q = rnd(), z = rnd(), w = k * (0.75 + 0.75 * z) * (1.15 - 0.35 * s.h); if (s.d + (r - 0.5) * 0.34 < from || q > share) continue; const len = S * (3.0 + 3.6 * z * r) * w; t.put({ x: s.x, y: s.y - (s.h * (Y1 - Y0) < len * 0.5 ? len * 0.4 : 0), len, wid: S * (0.85 + 0.45 * q) * w, ang: s.a + (r - 0.5) * 0.25, bend: 0.9 * Math.cos((s.y / S) * 0.42 + (s.x / S) * 0.16) + (q - 0.5) * 0.4, brush: r < 0.6 ? Mark.comma : Mark.touch, c: mix(c, c2, 0.75 * q), c2: mix(c, c2, 0.5), dry, height: 0.75, move: 2 }) } }
    lay(-1, red, orange, 1.2, 1, 0.12); lay(0.16, orange, gold, 1.1, 0.70, 0.2); lay(0.05, mix(red, role('petal'), 0.35), red, 0.8, 0.10, 0.35); lay(0.40, gold, orange, 1.05, 0.66, 0.2); lay(0.72, cream, gold, 1, 0.55, 0.2); lay(0.12, orange, red, 0.75, 0.13, 0.4); lay(0.30, red, orange, 0.62, 0.05, 0.4)
    // single dabs break the edge, and a few fly off the tips
    for (const q of tongues) {
      for (let k = 0, m = Math.max(6, Math.round((q.b[2] - q.b[0] + q.b[3] - q.b[1]) / (S * 2.1))); k < m; k++) { const j = Math.floor(rnd() * (q.p.length >> 1)) * 2, x = q.p[j]!, y = q.p[j + 1]!, r = rnd(); if (y > q.b[3] - S || hidden(x, y)) continue; t.put({ x: x + (r - 0.5) * S * 1.1, y: y - S * (0.2 + 0.5 * r), len: S * (1.7 + 1.3 * rnd()), wid: S * (0.6 + 0.35 * r), ang: Math.atan2(q.tip[1] - y - q.deep, (q.tip[0] - x) * 0.7) + (rnd() - 0.5) * 0.6, bend: rnd() - 0.5, brush: Mark.comma, c: r < 0.5 ? red : r < 0.85 ? orange : gold, dry: 0.3, height: 1.2, move: 2 }) }
      for (let k = 0; k < 3; k++) { const r = rnd(); t.put({ x: q.tip[0] + (rnd() - 0.5) * S * 2.4, y: q.tip[1] - S * (0.8 + 2.4 * r + k), len: S * (1.5 - 0.3 * k), wid: S * 0.55, ang: -1.5708 + (rnd() - 0.5) * 0.9, brush: Mark.comma, c: k ? red : orange, alpha: 0.95, dry: 0.3, height: 1.1, move: 3 }) }
    }
    for (const f of sparks) { gone.add(f); f.paths.forEach((p, k) => { const [x0, y0, x1, y1] = boxOf({ paths: [p] }), w = Math.max(3.2, x1 - x0); t.put({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, len: w * 1.7, wid: w, ang: -1.2 + k * 0.9, brush: Mark.touch, c: k % 3 ? orange : gold, dry: 0.25, height: 1.2, move: 3 }) }) }
  })
  return { gone, ground }
}
