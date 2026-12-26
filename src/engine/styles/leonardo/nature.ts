/** The marks he kept for particular things: leaves, hair, water, clouds, rays. All are plain strokes of the pen. */
import type { Box, Path } from '../../types.ts'
import { clamp, drift, ease, hash, lerp, type Nib, Run, runs, stroke, trace, unit } from './hand.ts'
import { GALL, type Ink, Mask } from './quill.ts'

export type Vec = readonly [number, number]

export function inside(p: Path, x: number, y: number): boolean {
  let hit = false
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const y0 = p[i + 1]!, y1 = p[j + 1]!
    if (y0 > y !== y1 > y && x < ((p[j]! - p[i]!) * (y - y0)) / (y1 - y0) + p[i]!) hit = !hit
  }
  return hit
}

/** The middle line of a long thin shape whose two sides run there and back: a ray, a stem, a blade, a ripple. */
export function spine(p: Path): Run | null {
  const n = p.length >> 1
  if (n < 4) return null
  // where the there and the back meet is the pair of points farthest apart
  let a = 0, b = n >> 1, far = 0
  for (let i = 0; i < n; i += Math.max(1, n >> 5)) for (let j = i + 1; j < n; j += Math.max(1, n >> 5)) { const d = Math.hypot(p[i * 2]! - p[j * 2]!, p[i * 2 + 1]! - p[j * 2 + 1]!); if (d > far) { far = d; a = i; b = j } }
  const r = new Run(), m = 8, up = b - a, down = n - up
  for (let k = 0; k <= m; k++) {
    const t = k / m, i = (a + t * up) % n, j = (a + n - t * down) % n
    const px = (v: number, c: number) => { const f = Math.floor(v), g = v - f; return lerp(p[(f % n) * 2 + c]!, p[((f + 1) % n) * 2 + c]!, g) }
    r.push((px(i, 0) + px(j, 0)) / 2, (px(i, 1) + px(j, 1)) / 2)
  }
  return r.x.length > 1 ? r : null
}

/** Mean width against length, to know a ribbon from a body. */
export function slim(p: Path): { width: number; long: number } {
  let a = 0, l = 0
  for (let i = 0, n = p.length; i < n; i += 2) { const x = p[i]!, y = p[i + 1]!, u = p[(i + 2) % n]!, v = p[(i + 3) % n]!; a += x * v - u * y; l += Math.hypot(u - x, v - y) }
  const A = Math.abs(a / 2)
  return { width: (2 * A) / (l || 1), long: l / 2 }
}

/** Scallops along an edge: the outline of leaves in a mass, or of a cloud. Lifted every few loops, open to the light. */
export function scallops(ink: Ink, p: Path, o: { size: number; nib: Nib; light: Vec; seed: number; /** 0 only where it is dark .. 1 all round */ round: number; depth?: number; twice?: boolean }) {
  const all = runs(p, true)
  let turn = 0
  for (let i = 0, n = p.length; i < n; i += 2) turn += p[i]! * p[(i + 3) % n]! - p[(i + 2) % n]! * p[i + 1]!
  const out = turn > 0 ? 1 : -1, depth = o.depth ?? 0.44
  let line = new Run(), left = 0
  const lift = () => { if (line.x.length > 3) stroke(ink, line, 0, line.L, { ...o.nib, seed: hash(o.seed, line.x[0]!, line.y[0]!) }, undefined, [2, 5], 2.8); line = new Run() }
  all.forEach((r, q) => {
    let s = 0, k = 0
    while (s < r.L - o.size * 0.3) {
      const a = o.size * (0.62 + 0.8 * unit(o.seed, q, k)), e = Math.min(r.L, s + a)
      r.at((s + e) / 2)
      const nx = r.ty * out, ny = -r.tx * out, lit = nx * o.light[0] + ny * o.light[1], keep = lit < 0.15 ? 1 : lerp(o.round, 1, ease(0.9, 0.1, lit))
      if (unit(o.seed, q, k, 7) > keep) lift()
      else {
        const mx = r.px, my = r.py, h = a * depth * (0.7 + 0.6 * unit(o.seed, q, k, 3))
        r.at(s); const ax = r.px, ay = r.py
        r.at(e); const bx = r.px, by = r.py, lean = (unit(o.seed, q, k, 4) - 0.5) * a * 0.35, tx = (bx - ax) / a, ty = (by - ay) / a
        // a loop that starts a little inside, swells outward and comes back past its own start
        for (let i = 0; i <= 6; i++) { const t = i / 6, w = Math.sin(Math.PI * t), g = Math.sin(2 * Math.PI * t) * 0.16 * a; line.push(lerp(ax, bx, t) + nx * h * w - tx * g + (w * lean) * tx + (mx - (ax + bx) / 2) * w - nx * (1 - w) * a * 0.10, lerp(ay, by, t) + ny * h * w - ty * g + (w * lean) * ty + (my - (ay + by) / 2) * w - ny * (1 - w) * a * 0.10) }
        if (--left < 0) { lift(); left = 2 + Math.floor(5 * unit(o.seed, q, k, 5)) }
      }
      s = e; k++
    }
    lift()
  })
  if (o.twice) {
    // a second, broken row further in gives the mass its thickness
    const c = new Float32Array(p.length)
    let cx = 0, cy = 0
    for (let i = 0; i < p.length; i += 2) { cx += p[i]!; cy += p[i + 1]! }
    cx /= p.length / 2; cy /= p.length / 2
    for (let i = 0; i < p.length; i += 2) { c[i] = lerp(p[i]!, cx + -o.light[0] * 0, 0.2); c[i + 1] = lerp(p[i + 1]!, cy, 0.2) }
    scallops(ink, c, { ...o, seed: o.seed + 17, round: 0, size: o.size * 0.85, nib: { ...o.nib, w: o.nib.w * 0.85, load: o.nib.load * 0.8 }, twice: false })
  }
}

/**
 * A mass of leaves without an outline: bundles of short strokes that spring from the bough and droop, thick and
 * dark on the side away from the light, a few thin ones and little loops of leaf on the bright rim.
 */
export function crown(ink: Ink, p: Path, b: Box, o: { nib: Nib; light: Vec; seed: number; root: Vec; cell: number; open: number; tall: boolean }) {
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2, { cell } = o
  for (let j = Math.floor(b.y / cell); j * cell < b.y + b.h; j++) for (let i = Math.floor(b.x / cell); i * cell < b.x + b.w; i++) {
    const u = (k: number) => unit(i, j, o.seed % 97, k), x = (i + u(0)) * cell, y = (j + u(1)) * cell
    if (!inside(p, x, y)) continue
    const dx = (x - cx) / (b.w / 2 + 1), dy = (y - cy) / (b.h / 2 + 1), shade = -(dx * o.light[0] + dy * o.light[1]), far = Math.hypot(dx, dy) || 1, rim = !inside(p, x + (dx / far) * cell * 1.25, y + (dy / far) * cell * 1.25)
    if (u(2) > (rim ? 0.78 : 1 - o.open) * ease(-0.75, 0.45, shade + (rim ? 0.45 : 0)) + 0.06) continue
    const side = x < o.root[0] ? -1 : 1, out = Math.atan2(y - o.root[1], x - o.root[0]), a = o.tall ? (side > 0 ? 0.32 : Math.PI - 0.32) + (u(3) - 0.5) * 0.3 : out + (u(3) - 0.5) * 0.7
    if (rim && shade < 0.1 || u(9) < 0.14) {
      // loops of leaf, open toward the middle
      const r = cell * (0.16 + 0.1 * u(4)), many = 2 + Math.floor(2.5 * u(5)), run = new Run(), t = Math.atan2(dy, dx), tx = -Math.sin(t), ty = Math.cos(t)
      for (let m = 0; m < many; m++) for (let k = 0; k <= 5; k++) { const v = k / 5, w = Math.sin(Math.PI * v), at = (m - many / 2 + v) * r * 1.6; run.push(x + tx * at + (dx / far) * (w * r * 1.3 + cell * 0.3 - 0.1 * r * m), y + ty * at + (dy / far) * (w * r * 1.3 + cell * 0.3)) }
      stroke(ink, run, 0, run.L, { ...o.nib, w: o.nib.w * 0.85, load: o.nib.load * (shade < -0.2 ? 0.62 : 0.9), seed: hash(i, j, 9) }, undefined, [2, 6], 2.4)
      continue
    }
    const many = 4 + Math.floor(5 * u(5)), gap = 2.7 + 1.1 * u(6), len = cell * (0.95 + 0.9 * u(7)), deep = clamp(0.55 + 0.6 * shade), nx = -Math.sin(a), ny = Math.cos(a)
    for (let m = 0; m < many; m++) {
      const v = many > 1 ? m / (many - 1) - 0.5 : 0, w = (k: number) => unit(i, j, m, k), l = len * (0.62 + 0.38 * Math.cos(v * 2.4)) * (0.75 + 0.5 * w(1)), s0 = (w(2) - 0.5) * cell * 0.3, sag = l * (0.10 + 0.16 * w(3)), fan = v * 0.22, run = new Run()
      for (let k = 0; k <= 4; k++) { const t = k / 4, d = s0 + l * (t - 0.4), c = Math.cos(a + fan), q = Math.sin(a + fan); run.push(x + nx * v * many * gap + c * d, y + ny * v * many * gap + q * d + sag * t * t) }
      stroke(ink, run, 0, run.L, { ...o.nib, w: o.nib.w * lerp(0.75, 1.35, deep), load: o.nib.load * lerp(0.6, 1.25, deep), seed: hash(i, j, m, 5) }, undefined, [1.5, l * 0.6], 5)
    }
  }
}

/** One leaf: its rib and the veins that leave it on both sides. */
export function leaf(ink: Ink, p: Path, o: { nib: Nib; light: Vec; seed: number }) {
  const run = spine(p)
  if (!run || run.L < 16) return
  stroke(ink, run, run.L * 0.02, run.L * 0.94, { ...o.nib, w: o.nib.w * 1.25 }, undefined, [2, run.L * 0.4])
  const n = Math.round(clamp(run.L / 9, 3, 12))
  for (let i = 1; i < n; i++) for (const side of [-1, 1]) {
    const s = (run.L * (i + 0.2 * unit(o.seed, i, side + 1))) / n
    run.at(s)
    const ax = run.px, ay = run.py, tx = run.tx, ty = run.ty, q = new Run()
    for (let k = 0; k <= 5; k++) { const d = k * run.L * 0.05, x = ax + tx * d * 0.9 - ty * side * d * (0.8 - 0.06 * k), y = ay + ty * d * 0.9 + tx * side * d * (0.8 - 0.06 * k); if (!inside(p, x, y)) break; q.push(x, y) }
    if (q.x.length > 1) stroke(ink, q, 0, q.L * 0.92, { ...o.nib, w: o.nib.w * 0.7, load: o.nib.load * 0.72, seed: o.seed + i * 2 + (side > 0 ? 1 : 0) }, undefined, [1, 8], 4)
  }
}

/** Fine lines that fan out from where a petal is attached and stop half way. */
/** The heart of a flower: florets in a spiral, small commas that open outward, close on the side of the shade and few in the light. */
export function florets(ink: Ink, p: Path, c: Box, o: { nib: Nib; light: Vec; seed: number }) {
  const cx = c.x + c.w / 2, cy = c.y + c.h / 2, rx = c.w / 2, ry = c.h / 2, R = Math.min(rx, ry), many = Math.round(clamp(R * R * 0.12, 9, 110)), l = clamp(R * 0.10, 1.1, 3.4)
  for (let i = 0; i < many; i++) {
    const t = Math.sqrt((i + 0.6) / many), a = i * 2.39996 + 0.3 * unit(o.seed, i), x = cx + Math.cos(a) * rx * t * 0.93, y = cy + Math.sin(a) * ry * t * 0.93, lit = (Math.cos(a) * o.light[0] + Math.sin(a) * o.light[1]) * t
    if (unit(o.seed, i, 1) < 0.62 * lit + 0.05 || !inside(p, x, y)) continue
    const s = l * (0.8 + 0.5 * unit(o.seed, i, 2)), X = Math.cos(a), Y = Math.sin(a)
    trace(ink, [x - Y * s - X * s * 0.4, y + X * s - Y * s * 0.4, x + X * s * 0.5, y + Y * s * 0.5, x + Y * s - X * s * 0.4, y - X * s - Y * s * 0.4], { ...o.nib, load: o.nib.load * (1 - 0.35 * lit), seed: hash(o.seed, i) }, [0.6, 1, 0.5], 3, 0.2)
  }
}

export function ribs(ink: Ink, p: Path, root: Vec, o: { nib: Nib; seed: number }) {
  const n = p.length
  let bx = p[0]!, by = p[1]!, best = Infinity, fx = bx, fy = by, far = 0
  for (let i = 0; i < n; i += 2) { const d = Math.hypot(p[i]! - root[0], p[i + 1]! - root[1]); if (d < best) { best = d; bx = p[i]!; by = p[i + 1]! } if (d > far) { far = d; fx = p[i]!; fy = p[i + 1]! } }
  const L = Math.hypot(fx - bx, fy - by), a = Math.atan2(fy - by, fx - bx), many = Math.round(clamp(L / 9, 3, 9))
  if (L < 18) return
  for (let i = 0; i < many; i++) {
    const v = (i + 0.5) / many - 0.5, l = L * (0.38 + 0.34 * unit(o.seed, i)) * (1 - 0.5 * Math.abs(v)), run = new Run()
    for (let k = 0; k <= 5; k++) { const t = k / 5, c = a + v * (1.25 - 0.55 * t); const x = bx + Math.cos(c) * (3 + l * t) - Math.sin(a) * v * L * 0.16, y = by + Math.sin(c) * (3 + l * t) + Math.cos(a) * v * L * 0.16; if (!inside(p, x, y)) { if (run.x.length) break; continue } run.push(x, y) }
    if (run.x.length > 1) stroke(ink, run, 0, run.L, { ...o.nib, seed: o.seed + i }, undefined, [2, run.L * 0.6], 5)
  }
  // most petals turn their rim over: a second edge inside the tip, and a little shade under it
  if (L < 30 || unit(o.seed, 40) > 0.75) return
  const lean = (unit(o.seed, 41) - 0.5) * 0.24, wide = lerp(0.24, 0.38, unit(o.seed, 42)), deep = lerp(0.10, 0.19, unit(o.seed, 43)), lip: number[] = []
  for (let k = 0; k <= 10; k++) {
    const t = k / 10, c = a + lean + (t * 2 - 1) * wide, x = Math.cos(c), y = Math.sin(c); let r = L * 1.14
    while (r > L * 0.45 && !inside(p, bx + x * r, by + y * r)) r -= L * 0.02
    r *= 1 - deep * Math.sin(Math.PI * t) ** 0.8 * lerp(0.75, 1.25, unit(o.seed, 44) < 0.5 ? t : 1 - t)
    lip.push(bx + x * r, by + y * r)
    if (k > 1 && k < 9) { const l = L * lerp(0.05, 0.13, unit(o.seed, 50 + k)); trace(ink, [bx + x * r, by + y * r, bx + x * (r - l), by + y * (r - l)], { ...o.nib, w: o.nib.w * 0.85, seed: o.seed + 60 + k }, [0.9, 0.1], 3) }
  }
  trace(ink, lip, { ...o.nib, w: o.nib.w * 1.5, load: o.nib.load * 1.2, seed: o.seed + 49 }, [0.3, 1, 0.9, 0.3], 4)
}

/**
 * Hair: strokes that leave the crown and run down both sides between the skull and the outline, swinging
 * together in locks, one heavy line to a lock; a few escape past the edge.
 */
export function hair(ink: Ink, p: Path, skull: Vec, o: { nib: Nib; seed: number; light: Vec }) {
  const [cx, cy] = skull, n = p.length, A = 96
  // how far the hair reaches from the middle of the skull, inner and outer, all the way round
  const inner = new Float32Array(A), outer = new Float32Array(A)
  for (let a = 0; a < A; a++) {
    const t = (a / A) * Math.PI * 2 - Math.PI / 2, c = Math.cos(t), s = Math.sin(t)
    let lo = Infinity, hi = 0, hits = 0
    for (let i = 0; i < n; i += 2) {
      const j = (i + 2) % n, ax = p[i]! - cx, ay = p[i + 1]! - cy, bx = p[j]! - cx, by = p[j + 1]! - cy, va = ax * -s + ay * c, vb = bx * -s + by * c
      if (va > 0 === vb > 0) continue
      const u = ((ax * c + ay * s) * vb - (bx * c + by * s) * va) / (vb - va)
      if (u > 0) { hits++; lo = Math.min(lo, u); hi = Math.max(hi, u) }
    }
    outer[a] = hi; inner[a] = hits % 2 ? 0 : lo === Infinity ? 0 : lo
  }
  const at = (f: Float32Array, a: number) => { const x = ((a % A) + A) % A, i = Math.floor(x), t = x - i; return lerp(f[i]!, f[(i + 1) % A]!, t) }
  let R = 0
  for (const v of outer) R = Math.max(R, v)
  const thick = Math.max(6, at(outer, 0) - at(inner, 0)), strands = Math.round(clamp(thick / 3.4, 6, 34)), step = 1.6
  for (const way of [1, -1]) for (let k = 0; k < strands; k++) {
    const lock = Math.floor(k / 4), v0 = (k + 0.5 + 0.5 * (unit(o.seed, way + 2, k) - 0.5)) / strands, heavy = k % 4 === 0, phase = 6.28 * unit(o.seed, way + 2, lock, 3)
    let a = -2 * unit(o.seed, way + 2, k, 4), piece = 0
    while (a < A / 2) {
      const run = new Run(), len = 7 + 15 * unit(o.seed, way + 2, k, piece, 5)
      let shut = false
      for (let q = 0; q * step < len; q++) {
        const b = a + q * step, lo = at(inner, way * b), hi = at(outer, way * b)
        if (hi - lo < 2.5) { shut = true; break }
        const wave = 0.085 * Math.sin(b * 0.42 + phase) * Math.min(1, (b + 3) / 14) * (0.8 + 0.4 * Math.sin(b * 0.17 + lock)), v = clamp(v0 + wave, -0.02, 1.03), r = lerp(lo, hi, v), t = ((way * b) / A) * Math.PI * 2 - Math.PI / 2
        run.push(cx + Math.cos(t) * r, cy + Math.sin(t) * r)
      }
      if (run.x.length > 2 && unit(o.seed, way + 2, k, piece, 6) < (heavy ? 0.96 : 0.8)) {
        run.at(run.L / 2)
        const lit = clamp(0.5 + 0.5 * ((run.px - cx) * o.light[0] + (run.py - cy) * o.light[1]) / (R || 1))
        stroke(ink, run, 0, run.L, { ...o.nib, w: o.nib.w * (heavy ? 1.5 : 0.85) * lerp(1.15, 0.75, lit), load: o.nib.load * (heavy ? 1.15 : 0.85) * lerp(1.2, 0.62, lit), seed: hash(o.seed, way + 2, k, piece) }, undefined, [7, 24], 6)
      }
      if (shut) break
      a += len * (0.8 + 0.25 * unit(o.seed, way + 2, k, piece, 7)); piece++
    }
  }
}

/** A curl of water or cloud, wound up from its middle. */
export function curl(ink: Ink, x: number, y: number, r: number, turns: number, start: number, way: 1 | -1, nib: Nib, squash = 1) {
  const run = new Run(), n = Math.ceil(turns * 14)
  for (let i = 0; i <= n; i++) { const t = i / n, a = start + way * t * turns * Math.PI * 2, k = r * (0.12 + 0.88 * t ** 0.85); run.push(x + Math.cos(a) * k, y + Math.sin(a) * k * squash) }
  stroke(ink, run, 0, run.L, nib, undefined, [3, 12], 4)
}

/** The parts of a line that nothing nearer hides. */
export function shown(r: Run, hidden: (x: number, y: number) => boolean, step = 3): Run[] {
  const out: Run[] = []
  let line = new Run()
  for (let i = 0, n = Math.max(2, Math.ceil(r.L / step)); i <= n; i++) {
    r.at((r.L * i) / n)
    if (hidden(r.px, r.py)) { if (line.x.length > 2) out.push(line); line = new Run() } else line.push(r.px, r.py)
  }
  if (line.x.length > 2) out.push(line)
  return out
}

/**
 * Air the way he drew it in his studies of water and storms: every billow is a wave. A bundle of lines streams in level
 * along the base, rises, goes over the top and rolls up; no two are the same size, and nearer ones hide the ones behind.
 * `wind` is the side they roll to, the same all over the page.
 */
export function billows(ink: Ink, p: Path, b: Box, o: { nib: Nib; light: Vec; seed: number; wind: 1 | -1; /** scenery gets fewer lines */ slight: boolean; /** rolled in as in the Deluge; as a rule he leaves a few open arcs */ curl: boolean }) {
  const u = (...k: number[]) => unit(o.seed, ...k), { wind } = o, low = b.y + b.h * 0.92
  // the drawn outline says how high the cloud stands at every place
  const top = (x: number) => { let y = low; for (let i = 0, n = p.length; i < n; i += 2) { const j = (i + 2) % n, x0 = p[i]!, x1 = p[j]!; if (x0 > x !== x1 > x) y = Math.min(y, lerp(p[i + 1]!, p[j + 1]!, (x - x0) / (x1 - x0))) } return y }
  const many = Math.round(clamp(b.w / (b.h * 0.58), 2, o.slight ? 3 : 5)), rolls: { x: number; y: number; r: number; k: number; tall: number }[] = []
  for (let i = 0; i < many; i++) {
    const x = b.x + (b.w * (i + 0.5 + 0.55 * (u(i, 1) - 0.5))) / many, y = top(x), tall = low - y
    if (tall < 8) continue
    const r = Math.min(tall * (0.30 + 0.30 * u(i, 2)), (b.w / many) * (0.52 + 0.62 * u(i, 3)))
    rolls.push({ x: x + wind * r * 0.1, y: y + r * 0.9, r, k: i, tall })
  }
  if (!o.curl) for (const q of rolls.sort((c, d) => d.tall - c.tall).slice(0, 3)) for (const again of [0, 1]) {
    // open at the foot, broken where the light comes through, and gone over once
    const v = (m: number) => u(q.k, 80 + again, m), R = Math.min(q.tall * 0.72, (b.w / Math.min(3, rolls.length)) * 0.62), y = low - q.tall + R * 0.95, run = new Run(), from = Math.PI * (1.00 + 0.12 * v(1)), to = Math.PI * (1.86 + 0.16 * v(2))
    for (let i = 0; i <= 20; i++) { const a = lerp(from, to, i / 20), k = R * (1 + 0.20 * (drift(a * 1.9 + again * 0.3, hash(o.seed, q.k)) - 0.5)) + again * 1.8; run.push(q.x + Math.cos(a) * k * 1.10, y + Math.sin(a) * k * 0.94) }
    const L = run.L, hole = L * (0.28 + 0.40 * v(3)), wide = L * (0.08 + 0.16 * v(4)), n: Nib = { ...o.nib, w: o.nib.w * (again ? 0.6 : 0.95), load: o.nib.load * (again ? 0.45 : 0.9), out: 1, light: o.light, seed: hash(o.seed, q.k, again) }
    if (hole > 9) stroke(ink, run, again ? L * 0.1 : 0, hole, n, undefined, [Math.min(22, hole * 0.4), 14]); if (L - hole - wide > 9) stroke(ink, run, hole + wide, L, { ...n, seed: n.seed + 1 }, undefined, [12, Math.min(30, L * 0.3)])
  }
  // the largest stands in front
  else rolls.sort((c, d) => c.r - d.r).forEach((q, n) => {
    const hidden = (x: number, y: number) => { for (let k = n + 1; k < rolls.length; k++) { const f = rolls[k]!; if ((x - f.x) ** 2 + ((y - f.y) / 0.9) ** 2 < (f.r * 0.97) ** 2) return true } return false }
    // only the largest shows its eye; the others are seen from outside
    const lines = Math.round(clamp(q.r / 5, 2, o.slight ? 3 : 6)), eye = n === rolls.length - 1, deep = Math.max(4, low - q.y), foot = Math.min(deep, q.r * 0.8), cx = q.x - wind * (q.r + foot), tail = q.r * (0.5 + 1.1 * u(q.k, 4))
    for (let j = 0; j < lines; j++) {
      const v = (m: number) => u(q.k, 20 + j, m), run = new Run(), r = q.r * (1 - 0.80 * (j / (lines + 0.4)) - 0.04 * v(1)), out = q.r - r, half = Math.PI / 2
      // level, then up: a quarter turn the other way
      const lead = j ? 0.25 + 0.75 * v(2) : 1
      if (lead > 0.75) run.push(cx - wind * tail * (0.5 + 0.5 * v(3)), q.y + deep + out * 0.55 + 1.5 * (v(4) - 0.5))
      for (let i = 0; i <= 6; i++) { const t = i / 6; if (t < (1 - lead) * 0.9) continue; const a = half * (1 - t); run.push(cx + wind * Math.cos(a) * (foot + out), q.y + Math.sin(a) * (deep + out * 0.55)) }
      // over the top, down in front, and in
      const end = half * (2 + (j ? 1.55 - 0.16 * j + 0.5 * v(5) : eye ? 3.7 : 2.7) + 0.2 * v(6)), start = half * 2, from = 3.25 * half
      for (let i = 1, m = Math.ceil((end - 0) * 5); i <= m; i++) {
        const a = start + (end * i) / m, w = clamp((a - from) / (half * 3.2)), k = r * (1 - 0.74 * w ** 0.9) * (1 + 0.06 * (drift(a * 1.3 + j * 0.21, o.seed + q.k) - 0.5))
        run.push(q.x + wind * (Math.cos(a) * k + q.r * 0.14 * w), q.y + Math.sin(a) * k * 0.9 + q.r * 0.06 * w)
      }
      for (const [m, piece] of shown(run, hidden).entries()) if (piece.L > 5) stroke(ink, piece, 0, piece.L, { ...o.nib, w: o.nib.w * (j ? 0.66 : 1), load: o.nib.load * (j ? 0.72 : 1), out: wind, light: o.light, seed: hash(o.seed, q.k, j, m) }, undefined, [Math.min(26, piece.L * 0.35), Math.min(34, piece.L * 0.4)], 4)
    }
  })
  // below, a line or two streams on
  for (let j = 0; j < (o.slight ? 1 : 3); j++) {
    const v = (m: number) => u(60 + j, m), len = b.w * (0.24 + 0.4 * v(1)), x0 = b.x + b.w * (0.1 + 0.5 * v(2)), y = low + 5 + j * 4.4 + 2 * v(3), run = new Run()
    for (let i = 0; i <= 10; i++) { const t = i / 10; run.push(x0 + len * t, y - Math.sin(t * Math.PI) * 2.4 * (v(6) - 0.3) + 1.2 * Math.sin(t * 6 + 6 * v(7))) }
    stroke(ink, run, 0, run.L, { ...o.nib, w: o.nib.w * 0.6, load: o.nib.load * (0.5 + 0.3 * v(8)), seed: hash(o.seed, j, 3) }, undefined, [len * 0.25, len * 0.3], 5)
  }
}
/**
 * What he looked for in rock: from the crest cracks run down in steps, steep and level in turn, each with a few short
 * strokes on the side away from the light. The faces between them stay paper.
 */
export function crags(ink: Ink, crest: Path, b: Box, o: { nib: Nib; light: Vec; seed: number; angle: number; within: (x: number, y: number) => boolean }) {
  const r = runs(crest, false), L = r.reduce((a, q) => a + q.L, 0), many = Math.round(clamp(L / 62, 3, 16)), dark = o.light[0] < 0 ? 1 : -1
  for (let i = 0; i < many; i++) {
    const u = (...k: number[]) => unit(o.seed, i, ...k)
    let s = (L * (i + 0.15 + 0.7 * u(1))) / many, k = 0
    while (k < r.length - 1 && s > r[k]!.L) s -= r[k++]!.L
    r[k]!.at(s)
    let x = r[k]!.px, y = r[k]!.py + b.h * 0.34 * u(9) ** 2
    const fall = u(2) < 0.5 ? -1 : 1, steps = 3 + Math.floor(5 * u(3)), size = clamp(b.h * 0.085, 7, 30), run = new Run()
    run.push(x, y)
    for (let j = 0; j < steps; j++) {
      const ledge = j % 2 === (i & 1), dx = fall * size * (ledge ? 0.5 + 0.7 * u(j, 4) : 0.12 + 0.35 * u(j, 5)), dy = size * (ledge ? 0.10 + 0.3 * u(j, 6) : 0.7 + 0.9 * u(j, 7))
      if (!o.within(x + dx, y + dy + 4)) break
      // a few strokes hang from each step on its dark side
      const n = Math.round(clamp(size / 4.2, 2, 6))
      if (u(j, 8) < 0.72) for (let m = 0; m < n; m++) { const t = (m + 0.5) / n, X = x + dx * t + dark * 1.5, Y = y + dy * t, l = size * (0.45 + 0.75 * u(j, m, 9)), c = Math.cos(o.angle) * l, d = Math.sin(o.angle) * l; if (o.within(X + dark * Math.abs(c), Y + d)) trace(ink, [X, Y, X + dark * Math.abs(c) * 0.5, Y + d * 0.55, X + dark * Math.abs(c), Y + d], { ...o.nib, w: o.nib.w * 0.8, load: o.nib.load * (1 - 0.06 * j), seed: hash(o.seed, i, j, m) }, [1, 0.8, 0.25], 5) }
      run.push(x + dx * 0.5, y + dy * (ledge ? 0.25 : 0.6)); run.push(x + dx, y + dy)
      x += dx; y += dy
    }
    if (run.L > 10) stroke(ink, run, 0, run.L, { ...o.nib, load: o.nib.load * 1.1, seed: hash(o.seed, i, 77) }, (d) => (drift(d / 9, o.seed + i) - 0.5) * 2.4, [3, run.L * 0.6], 4)
  }
}

/** A rick of hay: two soft sides, and straw that falls from the top, close in the shade and hardly there in the light. */
export function rick(ink: Ink, b: Box, o: { nib: Nib; light: Vec; seed: number }) {
  const cx = b.x + b.w * 0.49, half = b.w / 2, u = (...k: number[]) => unit(o.seed, ...k)
  // half the width from the top (0) to the ground (1)
  const wide = (t: number) => half * (t < 0.6 ? 0.98 * Math.sin((t / 0.6) * 1.35) ** 0.82 : lerp(0.98, 0.84, (t - 0.6) / 0.4)), at = (v: number, t: number): [number, number] => [cx + v * wide(t), b.y + b.h * t]
  const fall = (v: number, a: number, e: number, nib: Nib, press: number[]) => { const q: number[] = []; for (let i = 0; i <= 6; i++) q.push(...at(v, a + ((e - a) * i) / 6)); trace(ink, q, nib, press, 4) }
  for (const v of [-1, 1]) { const dark = v * o.light[0] < 0; fall(v, 0.02, dark ? 1 : 0.86 - 0.2 * u(v + 2), { ...o.nib, w: o.nib.w * (dark ? 1.25 : 0.8), seed: hash(o.seed, v + 5) }, dark ? [0.5, 0.9, 1.1, 0.7] : [0.5, 0.7, 0.3]) }
  const n = Math.round(clamp(b.w / 3.6, 7, 22))
  for (let i = 0; i < n; i++) {
    const v = ((i + 0.5 + 0.6 * (u(i, 1) - 0.5)) / n) * 2 - 1, dark = ease(-0.45, 0.9, -v * Math.sign(o.light[0] || -1))
    if (u(i, 2) > 0.3 + 0.75 * dark) continue
    const a = 0.05 + 0.5 * u(i, 3) * (1 - 0.6 * dark), e = Math.min(1.02, a + 0.22 + 0.55 * u(i, 4) * (0.5 + 0.5 * dark))
    fall(v, a, e, { ...o.nib, w: o.nib.w * lerp(0.5, 0.85, dark), load: o.nib.load * lerp(0.6, 1, dark), seed: hash(o.seed, i, 7) }, [0.6, 1, 0.3])
  }
  for (let i = 0; i < 4; i++) { const l = b.w * (0.35 + 0.5 * u(i, 8)), x = cx - l / 2 + (u(i, 9) - 0.35) * b.w * 0.5; trace(ink, [x, b.y + b.h + 1 + i * 1.8, x + l, b.y + b.h + 1.6 + i * 1.8], { ...o.nib, w: o.nib.w * 0.7, load: o.nib.load * 0.8, seed: hash(o.seed, i, 11) }, [0.4, 1, 0.3]) }
}

export type Coat = (x: number, y: number, nx: number, ny: number) => number

/**
 * Fur breaks an outline: tufts of short strokes that leave it at 20 to 35 degrees and lie the way the coat lies, with
 * bare line between them. `lie` points along the coat, from the nose to the tail and down.
 */
export function fur(ink: Ink, r: Run, o: { nib: Nib; seed: number; out: number; lie: Vec; size: number; light: Vec; /** 0..1 at a place of the outline and its direction out of the body: how readily there is a tuft */ thick?: Coat }) {
  let s = 5 * unit(o.seed, 1)
  for (let k = 0; s < r.L - 3 && k < 400; k++) {
    if (o.thick) { r.at(s); if (unit(o.seed, k, 9) > o.thick(r.px, r.py, r.ty * o.out, -r.tx * o.out)) { s += 14 + 14 * unit(o.seed, k, 8); continue } }
    const u = (n: number) => unit(o.seed, k, n), many = 3 + Math.floor(4 * u(0))
    for (let m = 0; m < many && s < r.L - 2; m++) {
      const w = (n: number) => unit(o.seed, k, m, n + 10)
      r.at(s)
      const way = r.tx * o.lie[0] + r.ty * o.lie[1] < 0 ? -1 : 1, nx = r.ty * o.out, ny = -r.tx * o.out, lit = nx * o.light[0] + ny * o.light[1], a = (20 + 15 * w(1)) * (Math.PI / 180), l = o.size * (0.62 + 0.7 * w(2)), tx = r.tx * way, ty = r.ty * way, x = r.px - nx * 1.6 - tx * l * 0.25, y = r.py - ny * 1.6 - ty * l * 0.25
      const p = (t: number, lift: number) => [x + tx * l * t + nx * l * Math.sin(a) * lift, y + ty * l * t + ny * l * Math.sin(a) * lift] as const
      trace(ink, [...p(0, 0), ...p(0.5, 0.42), ...p(1, 1.05)], { ...o.nib, w: o.nib.w * (lit > 0.2 ? 0.7 : 1), load: o.nib.load * (lit > 0.2 ? 0.75 : 1.05), seed: hash(o.seed, k, m) }, [0.7, 1, 0.25], 3)
      s += 2.6 + 2.6 * w(3)
    }
    r.at(Math.min(s, r.L))
    s += (r.ty * o.out * o.light[0] - r.tx * o.out * o.light[1] > 0.2 ? 14 : 5) + 16 * u(1)
  }
}

/** A star is three strokes through one point. */
export function asterisk(ink: Ink, x: number, y: number, r: number, nib: Nib) {
  const a0 = unit(nib.seed, 1) * 1
  for (let i = 0; i < 3; i++) { const a = a0 + (i * Math.PI) / 3 + 0.16 * (unit(nib.seed, i, 2) - 0.5), l = r * (0.85 + 0.35 * unit(nib.seed, i, 3)); rule(ink, x - Math.cos(a) * l, y - Math.sin(a) * l, x + Math.cos(a) * l, y + Math.sin(a) * l, { ...nib, seed: nib.seed + i }) }
}

/** Level lines on water: long and broken, closer with distance, lifting over one another where there is a swell. */
export function ripples(ink: Ink, b: Box, o: { part: number; horizon: number; seed: number; hush: number; w: number; load: number; swell: number }) {
  const y0 = Math.max(b.y, o.horizon), y1 = Math.min(806, b.y + b.h)
  let y = o.horizon + 5
  for (let row = 0; y < y1 && row < 90; row++) {
    const near = clamp((y - o.horizon) / Math.max(60, 800 - o.horizon)), gap = lerp(5.5, 19, near), long = lerp(70, 150, near)
    if (y > y0) for (let k = Math.floor((b.x - 40) / long); k * long < b.x + b.w + 20; k++) {
      const u = (n: number) => unit(row, k, o.seed, n)
      if (u(0) > o.hush * (1 - 0.35 * near)) continue
      const x0 = (k + u(1) * 0.8) * long, len = long * (0.4 + 1.1 * u(2)), run = new Run(), amp = o.swell * lerp(0.6, 3.4, near), wave = lerp(26, 62, near) * (0.8 + 0.5 * u(3)), yy = y + (u(4) - 0.5) * gap * 0.7
      for (let i = 0; i <= 12; i++) { const x = x0 + (len * i) / 12; run.push(x, yy + amp * Math.sin((x / wave) * 6.283 + row * 1.9) * Math.sin((Math.PI * i) / 12) ** 0.5) }
      stroke(ink, run, 0, run.L, { w: o.w * lerp(0.62, 1, near), load: o.load * (0.7 + 0.5 * u(5)), color: GALL, mask: Mask.inside(o.part), seed: hash(row, k, 3) }, undefined, [7, 22], 7)
    }
    y += gap
  }
}

/** The leaf of a water lily seen flat: an oval cut open to its middle, ribs from there, its near edge heavier. */
export function pad(ink: Ink, b: Box, nib: Nib, seed: number) {
  const u = (n: number) => unit(seed, n), cx = b.x + b.w * 0.5, cy = b.y + b.h * 0.5, rx = b.w * 0.5, ry = Math.max(b.h * 0.5, b.w * 0.17), gap = 0.16 + 0.12 * u(1), at = (u(2) < 0.5 ? 0.35 : Math.PI - 0.35) + (u(3) - 0.5) * 1.6, mx = cx + 0.12 * rx * Math.cos(at), my = cy - 0.08 * ry
  const rim = (a: number, k = 1) => [cx + Math.cos(a) * rx * k * (1 + 0.03 * Math.sin(3 * a + 6 * u(4))), cy + Math.sin(a) * ry * k] as const, ring = new Run(), n = Math.max(14, Math.round(rx * 0.7))
  ring.push(mx, my); for (let i = 0; i <= n; i++) ring.push(...rim(at + gap + ((Math.PI * 2 - 2 * gap) * i) / n)); ring.push(mx, my)
  stroke(ink, ring, 0, ring.L, nib, undefined, [2, 6], 3)
  const near = new Run(); for (let i = 0; i <= 10; i++) near.push(...rim(0.5 + 0.22 * i, 1.03)); stroke(ink, near, 0, near.L, { ...nib, w: nib.w * 1.5, seed: nib.seed + 1 }, undefined, [near.L * 0.4, near.L * 0.4], 4)
  if (rx > 11) for (let i = 0, m = rx > 24 ? 6 : 4; i < m; i++) { const a = at + gap + ((Math.PI * 2 - 2 * gap) * (i + 0.6 + 0.4 * u(9 + i))) / (m + 0.4), run = new Run(), [ex, ey] = rim(a, 0.62 + 0.24 * u(20 + i)); run.push(mx, my); run.push((mx + ex) / 2 + (u(30 + i) - 0.5) * 2, (my + ey) / 2); run.push(ex, ey); stroke(ink, run, 0, run.L, { ...nib, w: nib.w * 0.55, load: nib.load * 0.7, seed: nib.seed + 5 + i }, undefined, [1, run.L * 0.6], 4) }
}

/** Curved blades in a fan, rooted at x, y. */
export function tuft(ink: Ink, x: number, y: number, size: number, seed: number, nib: Nib) {
  const n = 4 + Math.floor(5 * unit(seed, 1))
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? (i / (n - 1)) * 2 - 1 : 0, a = -Math.PI / 2 + t * 0.75 + (unit(seed, i, 2) - 0.5) * 0.3, l = size * (0.55 + 0.6 * unit(seed, i, 3)), bow = t * 0.55 + (unit(seed, i, 4) - 0.5) * 0.4, run = new Run()
    for (let k = 0; k <= 5; k++) { const u = k / 5, b = a + bow * u; run.push(x + t * size * 0.16 + Math.cos(b) * l * u, y + Math.sin(b) * l * u) }
    stroke(ink, run, 0, run.L, { ...nib, seed: hash(seed, i) }, undefined, [2, l * 0.8], 5)
  }
}

/** Left and right edge of an outline at a height. */
export const across = (p: Path, y: number): [number, number] => {
  let l = Infinity, r = -Infinity
  for (let i = 0, n = p.length / 2; i < n; i++) {
    const j = (i + 1) % n, ay = p[i * 2 + 1]!, by = p[j * 2 + 1]!; if ((ay > y) === (by > y)) continue
    const x = p[i * 2]! + ((p[j * 2]! - p[i * 2]!) * (y - ay)) / (by - ay); l = Math.min(l, x); r = Math.max(r, x)
  }
  return [l, r]
}

/** Arcs of a pair of compasses: even, thin, and closed a little past where they began. */
export function compass(ink: Ink, x: number, y: number, r: number, nib: Nib, a0 = 0, sweep = Math.PI * 2 + 0.12) {
  const run = new Run(), n = Math.max(12, Math.ceil(Math.abs(sweep) * Math.max(6, r * 0.13)))
  for (let i = 0; i <= n; i++) { const a = a0 + (sweep * i) / n; run.push(x + Math.cos(a) * r, y + Math.sin(a) * r) }
  stroke(ink, run, 0, run.L, nib, undefined, [2, 5], Math.min(7, Math.max(1, r * 0.35)))
}

/** A ruled line, its ends run past where they were needed. */
export function rule(ink: Ink, x0: number, y0: number, x1: number, y1: number, nib: Nib, past = 0) {
  const run = new Run()
  run.push(x0, y0); run.push(x1, y1)
  stroke(ink, run, -past, run.L + past, nib, (s) => (drift(s / 60, nib.seed) - 0.5) * 0.8, [2, 6], 11)
}
