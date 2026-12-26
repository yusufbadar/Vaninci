/**
 * Drawn waves in oil. The line is the crest of one long ridge of water: sharp tops, hollow and nearly level between them, and at
 * both ends it comes down to the sea. The ridge is cut into pieces of 33 heights; the shader (breaker in oil.ts) lays light along
 * the crest, the dark hollow under it, and foam on the highest tops.
 */
import type { Path } from '../../types.ts'
import { clamp, curveAt, ease, lerp, on } from './hand.ts'

export interface Breaker { part: number; /** the stroke it was cut from */ line: number; object: number; path: Path; /** heights of the crest at 33 places */ rim: number[]; x: number; w: number; /** the sea it stands on, at its left and at its right end */ foot: [number, number]; /** how high the tops stand */ high: number }

/** A range of the line, cut at every dip that lies clearly lower than the tops on both its sides. */
function cuts(high: number[], a: number, b: number): [number, number][] {
  const left: number[] = []; for (let k = a, m = 0; k <= b; k++) left.push((m = Math.max(m, high[k]!)))
  let at = -1, deep = 2.5; for (let k = b - 1, right = high[b]!; k > a; k--) { const least = Math.min(left[k - a]!, right); if (least - high[k]! > deep && high[k]! < 0.72 * least) { deep = least - high[k]!; at = k } right = Math.max(right, high[k]!) }
  return at < 0 ? [[a, b]] : [...cuts(high, a, at), ...cuts(high, at, b)]
}

export function breakersOf(line: ArrayLike<number>, stroke: number, object: number, part: number): Breaker[] {
  let x0 = Infinity, x1 = -Infinity, way = 0; for (let i = 0; i < line.length; i += 2) { x0 = Math.min(x0, line[i]!); x1 = Math.max(x1, line[i]!); if (i) way += Math.abs(line[i]! - line[i - 2]!) }
  // a scribble to and fro means the sea itself, not one great wave
  if (x1 - x0 < 24 || way > 1.8 * (x1 - x0)) return []
  // a line may run back over itself: the sea has only its highest place over every spot
  const n = clamp(Math.round((x1 - x0) / 2.5), 12, 400), step = (x1 - x0) / n, ys = new Array<number>(n + 1).fill(Infinity)
  for (let k = 0, m = n * 8; k <= m; k++) { curveAt(line, k / m); const i = clamp(Math.round((on.x - x0) / step), 0, n); ys[i] = Math.min(ys[i]!, on.y) }
  for (let i = 0, last = -1; i <= n; i++) if (Number.isFinite(ys[i]!)) { for (let k = last + 1; k < i; k++) ys[k] = last < 0 ? ys[i]! : lerp(ys[last]!, ys[i]!, (k - last) / (i - last)); last = i }
  for (let i = 1; i <= n; i++) if (!Number.isFinite(ys[i]!)) ys[i] = ys[i - 1]!
  // what lies nearly flat is a long swell, not a breaker
  let climb = 0; for (let i = 1; i <= n; i++) climb += Math.abs(ys[i]! - ys[i - 1]!)
  if (climb < 0.24 * (x1 - x0)) return []
  const mean = (a: number[], w: number) => a.map((_, i) => { let s = 0, c = 0; for (let k = Math.max(0, i - w); k <= Math.min(n, i + w); k++) { s += a[k]!; c++ } return s / c }), w0 = Math.max(1, Math.round(n * 0.012)), near = Math.max(5, Math.round(n * 0.07))
  const round = mean(mean(mean(ys, w0), w0), w0), low = round.map((_, i) => { let m = -Infinity; for (let k = Math.max(0, i - near); k <= Math.min(n, i + near); k++) m = Math.max(m, round[k]!); return m }), floor = mean(low, near).map((y, i) => Math.max(y, round[i]!))
  const up = floor.map((y, i) => y - round[i]!), tall = Math.max(...up); if (tall < 4) return []
  // no wave is higher than a quarter of its breadth; it stands up sharp, lies hollow at its sides, and the sea it stands on is level
  const breadth = (x1 - x0) / cuts(up, 0, n).length, high = Math.min(tall, 0.22 * breadth, 26), level = floor.reduce((a, b) => a + b, 0) / (n + 1), flat = floor.map((y) => lerp(level, y, 0.35)), sea = flat.map((y) => y + 0.55 * high), crest = flat.map((y, i) => y - high * (0.42 + 0.58 * (up[i]! / tall) ** 1.1) * ease(0, 0.13 * n, i) * ease(n, 0.87 * n, i))
  const many = Math.max(1, Math.ceil((x1 - x0) / (32 * clamp(breadth / 7, 3, 9)))), at = (list: number[], q: number) => { const j = Math.min(n - 1, Math.floor(q)); return lerp(list[j]!, list[j + 1]!, q - j) }
  return Array.from({ length: many }, (_, k) => {
    const a = (k / many) * n, b = ((k + 1) / many) * n, x = x0 + a * step, w = (b - a) * step, foot: [number, number] = [at(sea, a), at(sea, b)], rim = Array.from({ length: 33 }, (_, i) => at(crest, lerp(a, b, i / 32)))
    return { part: part + k, line: stroke, object, path: Float32Array.from([...rim.flatMap((y, i) => [x + (w * i) / 32, y]), x + w, foot[1], x, foot[0]]), rim, x, w, foot, high }
  })
}
