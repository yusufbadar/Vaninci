/** What Rust works out is what TypeScript works out, bit for bit; and without WebAssembly nothing is missing. */
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { rng } from '../src/engine/color.ts'
import { CODE, SOURCE } from '../src/engine/native-code.ts'
import { native } from '../src/engine/native.ts'
import { inkOf } from '../src/engine/scene/clean.ts'
import { describe as features, SIZE } from '../src/engine/scene/features.ts'
import { plain, swift, weigh, weigher } from '../src/engine/scene/match.ts'
import { people } from './fixtures/people.ts'

/** Descriptions of real strokes, alone and in company, and some that no stroke has. */
function* given(): Generator<Float32Array> {
  for (const [k, { marks }] of Object.values(people).entries()) {
    const geos = marks.map((m) => inkOf(m).geo)
    for (let i = k % 3; i < geos.length; i += 3) for (const n of [1, 3, 6]) if (i + n <= geos.length) yield features(geos.slice(i, i + n))
  }
  const r = rng(11)
  for (let i = 0; i < 40; i++) yield new Float32Array(SIZE).map(() => (r() < 0.3 ? 0 : (r() - 0.5) * 10 ** (r() * 6 - 3)))
  yield new Float32Array(SIZE)
  yield new Float32Array(SIZE).fill(-0)
  yield new Float32Array(SIZE).fill(1e30)
  yield new Float32Array(SIZE).map((_, i) => (i % 5 ? 0.1 : NaN))
}
const first = (a: ArrayLike<number>, b: ArrayLike<number>) => { for (let i = 0; i < a.length; i++) if (!Object.is(a[i], b[i])) return `${i}: ${a[i]} is not ${b[i]}`; return a.length === b.length ? null : 'not the same length' }

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules() })

describe('the code in Rust', () => {
  it('was made from the source in native/, and is small', () => {
    const file = (name: string) => readFileSync(path.join(import.meta.dirname, '../native', name)), again = 'run `npm run native` again', source = createHash('sha256')
    for (const f of ['Cargo.toml', 'src/lib.rs']) source.update(file(f))
    expect(SOURCE, again).toBe(source.digest('hex'))
    expect(CODE === file('vaninci.wasm').toString('base64'), again).toBe(true)
    expect(CODE.length).toBeLessThan(20_000)
  })
  it('adds up the table just as TypeScript does', () => {
    const slow = plain(), fast = swift()
    expect(fast, 'the table has outgrown the room in native/src/lib.rs').not.toBeNull()
    const a = weigher(slow), b = weigher(fast!)
    let n = 0
    for (const F of given()) { expect(first(a(F), b(F))).toBeNull(); expect(first(slow.sums, fast!.sums)).toBeNull(); n++ }
    expect(n).toBeGreaterThan(200)
  })
  it('is not missed where a policy forbids it, or where there is no WebAssembly', async () => {
    expect(native()).not.toBeNull()
    const some = [...given()].filter((_, i) => i % 20 === 0), known = some.map((F) => weigh(F))
    for (const none of [undefined, { Module: class { constructor() { throw new EvalError("Refused to compile: 'wasm-unsafe-eval' is not allowed") } } }]) {
      vi.stubGlobal('WebAssembly', none)
      vi.resetModules()
      const other = await import('../src/engine/scene/match.ts')
      expect((await import('../src/engine/native.ts')).native()).toBeNull()
      expect(other.swift()).toBeNull()
      expect(some.map((F, i) => first(other.weigh(F), known[i]!)).filter(Boolean)).toEqual([])
    }
  })
})
