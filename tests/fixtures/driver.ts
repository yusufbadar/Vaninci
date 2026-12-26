/** Graphics drivers for the tests: they paint nothing, but they count and write down what they are asked for. */
import type { ArtistId } from '../../src/engine/types.ts'

export const ARTISTS: ArtistId[] = ['vangogh', 'leonardo', 'picasso', 'monet', 'michelangelo']
const DONE = 0x91b1

/** A graphics driver that paints nothing. It counts what it is asked for, refuses any shader with one of these pieces in it, and may never say that it is done, or need `pace` ms for every single one. */
export function driver(o: { refuses?: string[]; silent?: boolean; pace?: number } = {}) {
  let busy = 0
  const seen = { programs: 0, draws: 0, widest: 0 }, numbers = new Map<string, number>(), refuses = o.refuses ?? []
  const number = (name: string) => numbers.get(name) ?? numbers.set(name, numbers.size + 1).size
  interface Shader { type: number; source: string }
  interface Made { shaders: Shader[]; done: number }
  const bad = (s: Shader) => refuses.some((r) => s.source.includes(r))
  const answers: Record<string, unknown> = {
    drawingBufferWidth: 320, drawingBufferHeight: 256,
    getExtension: (name: string) => (name === 'KHR_parallel_shader_compile' ? { COMPLETION_STATUS_KHR: DONE } : {}),
    isContextLost: () => false,
    createShader: (type: number): Shader => ({ type, source: '' }),
    shaderSource: (s: Shader, source: string) => { s.source = source },
    getShaderSource: (s: Shader) => s.source,
    getShaderInfoLog: (s: Shader) => (bad(s) ? "ERROR: 0:7: 'swirl' : no matching overloaded function found" : ''),
    createProgram: (): Made => { seen.programs++; busy = Math.max(busy, performance.now()) + (o.pace ?? 0); return { shaders: [], done: busy } },
    attachShader: (p: Made, s: Shader) => { p.shaders.push(s) },
    getProgramInfoLog: () => '',
    getProgramParameter: (p: Made, what: number) => (what === DONE ? !o.silent && performance.now() >= p.done : what === number('LINK_STATUS') ? !p.shaders.some(bad) : 0),
    checkFramebufferStatus: () => number('FRAMEBUFFER_COMPLETE'),
    getSyncParameter: () => number('SIGNALED'),
    viewport: (_x: number, _y: number, w: number) => { seen.widest = Math.max(seen.widest, w) },
    drawArrays: () => { seen.draws++ }, drawArraysInstanced: () => { seen.draws++ }, drawElements: () => { seen.draws++ },
  }
  const gl = new Proxy({} as Record<string, unknown>, {
    get(_, name) {
      if (typeof name !== 'string') return undefined
      if (name in answers) return answers[name]
      if (/^COLOR_ATTACHMENT\d+$/.test(name)) return 1000 + Number(name.slice(16)) // these follow one another
      return /^[A-Z][A-Z0-9_]*$/.test(name) ? number(name) : () => ({})
    },
  }) as unknown as WebGL2RenderingContext
  return { gl, seen, refuses }
}

/** The same driver, writing down in which way every program draws: on what, how paint covers paint, and what its points look like. */
export function witness() {
  const of = driver(), ways = new Map<string, Set<string>>(), caps = new Set<number>(), ends = new WeakMap<object, unknown[]>()
  let program = '', sheet: { formats: unknown[]; buffers: unknown } | null = null, texture: { format?: unknown } = {}, blend: unknown[] = [], mask: unknown[] = [true, true, true, true], array: Map<unknown, unknown[]> = new Map()
  const { gl } = of, names = new WeakMap<object, string>(), draw = (many: boolean) => (mode: number) => {
    of.seen.draws++
    const way = JSON.stringify([mode, many, sheet ? sheet.formats : 'canvas', sheet && (sheet.buffers ?? [gl.COLOR_ATTACHMENT0]), caps.has(gl.BLEND) && blend, mask, [...array].map(([i, p]) => [i, ...p])])
    ways.set(program, (ways.get(program) ?? new Set()).add(way))
  }
  const write: Record<string, unknown> = {
    enable: (c: number) => caps.add(c), disable: (c: number) => caps.delete(c), colorMask: (...m: unknown[]) => { mask = m },
    blendFunc: (a: number, b: number) => { blend = [a, b, a, b, ...blend.slice(4)] }, blendFuncSeparate: (...f: unknown[]) => { blend = [...f, ...blend.slice(4)] },
    blendEquation: (e: number) => { blend = [...blend.slice(0, 4), e, e] }, blendEquationSeparate: (...e: unknown[]) => { blend = [...blend.slice(0, 4), ...e] },
    createTexture: () => ({}), bindTexture: (_: number, t: typeof texture) => { texture = t }, texStorage2D: (_: number, _l: number, format: unknown) => { texture.format = format },
    createFramebuffer: () => ({ formats: [], buffers: null }), bindFramebuffer: (_: number, f: typeof sheet) => { sheet = f }, drawBuffers: (b: unknown) => { if (sheet) sheet.buffers = b },
    texStorage3D: (_: number, _l: number, format: unknown) => { texture.format = format },
    framebufferTexture2D: (_: number, at: number, _k: number, t: typeof texture) => { sheet!.formats[at - gl.COLOR_ATTACHMENT0] = t.format },
    framebufferTextureLayer: (_: number, at: number, t: typeof texture) => { sheet!.formats[at - gl.COLOR_ATTACHMENT0] = t.format },
    framebufferRenderbuffer: () => { sheet!.formats.push('stencil') },
    createVertexArray: () => ({}), bindVertexArray: (a: object | null) => { array = (a && (ends.get(a) as unknown as typeof array)) || new Map(); if (a) ends.set(a, array as unknown as unknown[]) },
    vertexAttribPointer: (i: number, size: number, type: number, norm: boolean, stride: number, at: number) => { array.set(i, [size, type, norm, stride, stride ? at % stride : at, array.get(i)?.[5] ?? 0]) },
    vertexAttribDivisor: (i: number, each: number) => { array.set(i, [...(array.get(i) ?? [4, 0, false, 0, 0]).slice(0, 5), each]) },
    useProgram: (p: object) => { program = names.get(p) ?? '?' },
    drawArrays: draw(false), drawElements: draw(false), drawArraysInstanced: draw(true), drawElementsInstanced: draw(true),
  }
  const make = gl.createProgram.bind(gl), attach = gl.attachShader.bind(gl)
  Object.assign(write, {
    createProgram: () => { const p = make()!; names.set(p, ''); return p },
    attachShader: (p: WebGLProgram, s: WebGLShader) => { attach(p, s); names.set(p, names.get(p)! + (s as unknown as { source: string }).source) },
  })
  return { ...of, ways, gl: new Proxy(gl, { get: (t, k) => write[k as string] ?? Reflect.get(t, k) }) }
}
