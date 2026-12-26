/** Compares the description of a group with what thousands of doodles have in common: what is it most like, and how far can that be trusted? */
import { native } from '../native.ts'
import { SIZE } from './features.ts'
import { BASE, CENTRE, OUTPUTS, REACH, SCALE, SQUARES, STEP, TABLE, TRUST } from './weights.ts'

/** The kinds the table knows, each once. A leading dash marks shapes we know only to keep quiet about; the last two are everything else, and scraps of anything. */
export const NAMES = [...new Set(OUTPUTS)]
const OWNER = OUTPUTS.map((k) => NAMES.indexOf(k)), NONE = NAMES.length - 2, SUMS = OUTPUTS.length - 1

/** What is added up: the table, row by row; which rows, and how many times each; and the sums. The rows come in fours. */
export interface Sheet { table: Float64Array; row: Uint32Array; value: Float64Array; sums: Float64Array; add(n: number): void }
const ROWS = SIZE + SQUARES.length

/** The sums in TypeScript: the reference, and the way to do it where there is no WebAssembly. */
export function plain(): Sheet {
  const table = new Float64Array(ROWS * SUMS), row = new Uint32Array(ROWS + 3), value = new Float64Array(ROWS + 3), sums = new Float64Array(SUMS)
  return { table, row, value, sums, add(n) {
    // four rows at a time: most of the work is reading and writing the sums
    for (let i = 0; i < n; i += 4) {
      const a = row[i]!, b = row[i + 1]!, c = row[i + 2]!, d = row[i + 3]!, p = value[i]!, q = value[i + 1]!, r = value[i + 2]!, s = value[i + 3]!
      for (let k = 0; k < SUMS; k++) sums[k]! += table[a + k]! * p + table[b + k]! * q + table[c + k]! * r + table[d + k]! * s
    }
  } }
}

/** The same in Rust (`add` in native/src/lib.rs), several times as fast. Null where WebAssembly cannot run, or has too little room. */
export function swift(): Sheet | null {
  const code = native()
  if (!code || code.place(10) !== SUMS || code.place(11) < ROWS) return null
  const m = code.memory.buffer
  return { table: new Float64Array(m, code.place(0), ROWS * SUMS), row: new Uint32Array(m, code.place(1), ROWS + 3), value: new Float64Array(m, code.place(2), ROWS + 3), sums: new Float64Array(m, code.place(3), SUMS), add: code.add }
}

/** Fills in the table and gives the function that tells how much speaks for every entry of NAMES, against a mere scrap: log odds, by nothing but sums and products. */
export function weigher({ table, row, value, sums, add }: Sheet): (F: Float32Array) => Float64Array {
  const code = new Int8Array(128), start = Float64Array.from(BASE), square = new Int16Array(SIZE).fill(-1)
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'.split('').forEach((c, i) => { code[c.charCodeAt(0)] = i - 31 })
  for (let i = 0; i < table.length; i++) table[i] = code[TABLE.charCodeAt(i)]! * STEP
  // it is about (value - centre) * scale, and the square of that; turned into sums about the value itself, what a doodle does not have costs nothing
  for (let a = 0; a < SIZE; a++) for (let k = 0, o = a * SUMS; k < SUMS; k++) { table[o + k]! *= SCALE[a]!; start[k]! -= table[o + k]! * CENTRE[a]! }
  SQUARES.forEach((a, i) => {
    square[a] = i
    const c = CENTRE[a]!, s = SCALE[a]! * SCALE[a]!
    for (let k = 0, o = (SIZE + i) * SUMS; k < SUMS; k++) { const w = 0.3 * table[o + k]!; table[o + k] = w * s; table[a * SUMS + k]! -= 2 * w * s * c; start[k]! += w * (s * c * c - 1) }
  })
  const low = Float64Array.from(CENTRE, (c, a) => c - REACH / SCALE[a]!), high = Float64Array.from(CENTRE, (c, a) => c + REACH / SCALE[a]!)
  return (F) => {
    let n = 0
    for (let a = 0; a < SIZE; a++) {
      let f = F[a]!
      if (f === 0) continue
      if (f > high[a]!) f = high[a]!; else if (f < low[a]!) f = low[a]!
      row[n] = a * SUMS; value[n++] = f
      const s = square[a]!
      if (s >= 0) { row[n] = (SIZE + s) * SUMS; value[n++] = f * f }
    }
    for (; n % 4; n++) { row[n] = 0; value[n] = 0 }
    sums.set(start)
    add(n)
    const out = new Float64Array(NAMES.length).fill(-1e9)
    out[NAMES.length - 1] = 0
    for (let k = 0; k < SUMS; k++) { const o = OWNER[k]!; if (sums[k]! > out[o]!) out[o] = sums[k]! }
    return out
  }
}

let best: ReturnType<typeof weigher> | undefined
/** The table is unpacked at the first use: that takes under a millisecond, but not while the page loads. */
export const weigh = (F: Float32Array) => (best ??= weigher(swift() ?? plain()))(F)

/** Powers of two from -64 to 64. */
const POWERS = Float64Array.from({ length: 129 }, (_, i) => { let v = 1; for (let k = 64; k < i; k++) v *= 2; for (let k = i; k < 64; k++) v /= 2; return v })
/** e to the power of x and its reverse, by sums and products alone: Math.exp and Math.log may end in another digit in another browser, and a name must not hang on that. */
function exp(x: number): number {
  if (x < -40) return 0
  const v = x > 40 ? 40 : x, k = Math.round(v * 1.4426950408889634), r = v - k * 0.6931471805599453
  return (1 + r * (1 + r * (0.5 + r * (0.16666666666666666 + r * (0.041666666666666664 + r * (0.008333333333333333 + r * (0.001388888888888889 + r * (0.0001984126984126984 + r * 0.0000248015873015873)))))))) * POWERS[k + 64]!
}
function log(x: number): number {
  let k = 0
  while (x < 0.7) { x *= 2; k-- }
  while (x > 1.4) { x /= 2; k++ }
  const y = (x - 1) / (x + 1), z = y * y
  return 2 * y * (1 + z * (0.3333333333333333 + z * (0.2 + z * (0.14285714285714285 + z * (0.1111111111111111 + z * (0.09090909090909091 + z * 0.07692307692307693)))))) + k * 0.6931471805599453
}

export interface Guess { kind: string; /** how likely it is to be right, 0..1 */ conf: number; /** log odds against everything else */ score: number }

/**
 * The likeliest kinds, best first. `lean` holds what colour, place and company add to each kind, as log odds;
 * `fit` tells how much of the parts of a kind were found, 0..1 (below 0 when there is nothing to look for).
 */
export function rank(ll: ArrayLike<number>, lean: ArrayLike<number> | null, fit: (kind: string) => number, most = 3): Guess[] {
  const n = ll.length, v = new Float64Array(n)
  let top = -Infinity, sum = 0
  for (let i = 0; i < n; i++) { v[i] = ll[i]! + (lean ? lean[i]! : 0); if (v[i]! > top) top = v[i]! }
  for (let i = 0; i < n; i++) sum += v[i] = exp(v[i]! - top)
  const out: Guess[] = []
  for (let i = 0; i < NONE; i++) {
    const p = v[i]! / sum
    if (p < 0.002) continue
    const kind = NAMES[i]!, score = Math.max(-12, Math.min(12, log(Math.max(v[i]!, 1e-9)) - log(Math.max(sum - v[i]!, 1e-9)))), t = TRUST[kind]
    // shapes we stay quiet about have no trust of their own: they only have to beat the others
    if (!t) { out.push({ kind, score, conf: p }); continue }
    const f = fit(kind)
    out.push({ kind, score, conf: 1 / (1 + exp(-t[0] - t[1] * score - (f < 0 ? 0 : f < 0.25 ? t[2] : f < 0.6 ? t[3] : 0))) })
  }
  return out.sort((a, b) => b.conf - a.conf).slice(0, most)
}
