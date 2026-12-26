import { afterEach, expect, it, vi } from 'vitest'
import type { Gfx } from '../src/engine/gl.ts'

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules() })

async function made(userAgent: string) {
  vi.stubGlobal('navigator', { userAgent })
  vi.resetModules()
  const { planner } = await import('../src/engine/plan.ts')
  let got = { vs: '', fs: '' }
  planner({ program: (_: string, vs: string, fs: string) => (got = { vs, fs }), pass: (_: string, fs: string) => (got = { vs: '', fs }) } as unknown as Gfx, 'x', '#version 300 es', 'void plan(int i){}', 256)
  return got
}

it('thinks at a point and strictly on Windows, where the compiler would take a minute otherwise', async () => {
  const { vs, fs } = await made('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/159.0.0.0')
  expect(vs).toMatch(/void plan\(int i\)[\s\S]*gl_PointSize = 1\.0[\s\S]*isnan/)
  expect(fs).not.toContain('plan(')
})

it('thinks where it writes everywhere else', async () => {
  for (const name of ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_3 like Mac OS X)', 'Mozilla/5.0 (Linux; Android 16)']) {
    const { vs, fs } = await made(name)
    expect(vs).toBe('')
    expect(fs).toMatch(/void plan\(int i\)[\s\S]*gl_FragCoord/)
  }
})

it('leaves no stroke of Monet without a program', async () => {
  const { SUBJECT_OF, sharesOf } = await import('../src/engine/styles/monet/studio.ts'), of = new Function('mat', 'uPass', `return ${SUBJECT_OF}`) as (mat: number, pass: number) => number
  for (let pass = 0; pass <= 5; pass++) for (let mat = 0; mat <= 15; mat++) expect(sharesOf(pass), `pass ${pass}, material ${mat}`).toContain(of(mat, pass))
})
