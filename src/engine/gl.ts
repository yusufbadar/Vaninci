/** A small, typed WebGL2 layer: textures, targets, programs with cached uniforms. */
export type GL = WebGL2RenderingContext
export type Format = 'rgba8' | 'rgba16f' | 'rg16f' | 'r16f' | 'r8'

export interface Tex { id: WebGLTexture; w: number; h: number; format: Format; layers?: number }
export interface Target { fbo: WebGLFramebuffer; w: number; h: number; tex: Tex[]; stencil: WebGLRenderbuffer | null }

export type UniformValue = number | boolean | Tex | ArrayLike<number>
export type Uniforms = Record<string, UniformValue>

const FORMATS: Record<Format, [internal: number, format: number, type: number]> = {
  rgba8: [0x8058, 0x1908, 0x1401],
  rgba16f: [0x881a, 0x1908, 0x140b],
  rg16f: [0x822f, 0x8227, 0x140b],
  r16f: [0x822d, 0x1903, 0x140b],
  r8: [0x8229, 0x1903, 0x1401],
}

const isTex = (v: UniformValue): v is Tex => typeof v === 'object' && 'id' in v

export class Program {
  readonly id: WebGLProgram
  private uniforms: Map<string, { loc: WebGLUniformLocation; type: number; unit: number }> | null = null
  private readonly shaders: WebGLShader[]
  private readonly g: Gfx
  readonly label: string
  readonly vs: string
  readonly fs: string
  /** the ways in which it has drawn unseen, see Gfx.finish */
  readonly drew = new Set<string>()

  constructor(g: Gfx, label: string, vs: string, fs: string) {
    this.g = g
    this.label = label
    this.vs = vs
    this.fs = fs
    const { gl } = g
    this.id = gl.createProgram()!
    this.shaders = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([type, src]) => {
      const s = gl.createShader(type as number)!
      gl.shaderSource(s, (src as string).trimStart())
      gl.compileShader(s)
      gl.attachShader(this.id, s)
      return s
    })
    gl.linkProgram(this.id)
  }

  /** True once the driver has finished; polling this never blocks when the browser compiles in parallel. */
  get ready(): boolean {
    const { gl, parallel } = this.g
    return this.uniforms !== null || !parallel || !!gl.getProgramParameter(this.id, parallel.COMPLETION_STATUS_KHR)
  }

  private reflect() {
    const { gl } = this.g
    if (!gl.getProgramParameter(this.id, gl.LINK_STATUS) && !gl.isContextLost()) {
      const logs = this.shaders.map((s) => {
        const log = gl.getShaderInfoLog(s)
        if (!log) return ''
        const lines = gl.getShaderSource(s)!.split('\n')
        const at = [...log.matchAll(/ERROR: \d+:(\d+)/g)].slice(0, 4).map((m) => {
          const n = Number(m[1])
          return lines.slice(Math.max(0, n - 2), n + 1).map((l, i) => `${n - 1 + i}| ${l}`).join('\n')
        })
        return `${log}\n${at.join('\n--\n')}`
      })
      throw new Error(`[${this.label}] ${gl.getProgramInfoLog(this.id)}\n${logs.join('\n')}`)
    }
    this.uniforms = new Map()
    const count = gl.getProgramParameter(this.id, gl.ACTIVE_UNIFORMS) as number
    let unit = 0
    for (let i = 0; i < count; i++) {
      const info = gl.getActiveUniform(this.id, i)!
      const name = info.name.replace(/\[0\]$/, '')
      const loc = gl.getUniformLocation(this.id, info.name)
      if (!loc) continue
      const sampler = info.type === gl.SAMPLER_2D || info.type === gl.SAMPLER_2D_ARRAY
      this.uniforms.set(name, { loc, type: info.type, unit: sampler ? unit++ : -1 })
    }
    for (const s of this.shaders) gl.deleteShader(s)
  }

  use(values: Uniforms) {
    const { gl } = this.g
    if (!this.uniforms) this.reflect()
    gl.useProgram(this.id)
    for (const name in values) {
      const u = this.uniforms!.get(name)
      if (!u) continue
      const v = values[name]!
      if (typeof v !== 'object') {
        if (u.type === gl.FLOAT) gl.uniform1f(u.loc, Number(v))
        else if (u.type === gl.UNSIGNED_INT) gl.uniform1ui(u.loc, Number(v))
        else gl.uniform1i(u.loc, Number(v))
      } else if (isTex(v)) {
        gl.activeTexture(gl.TEXTURE0 + u.unit)
        gl.bindTexture(v.layers ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, v.id)
        gl.uniform1i(u.loc, u.unit)
      } else {
        switch (u.type) {
          case gl.FLOAT: gl.uniform1fv(u.loc, v as Float32List); break
          case gl.FLOAT_VEC2: gl.uniform2fv(u.loc, v as Float32List); break
          case gl.FLOAT_VEC3: gl.uniform3fv(u.loc, v as Float32List); break
          case gl.FLOAT_VEC4: gl.uniform4fv(u.loc, v as Float32List); break
          case gl.INT_VEC2: gl.uniform2iv(u.loc, v as Int32List); break
          case gl.INT_VEC3: gl.uniform3iv(u.loc, v as Int32List); break
          case gl.INT_VEC4: gl.uniform4iv(u.loc, v as Int32List); break
          case gl.INT: gl.uniform1iv(u.loc, v as Int32List); break
          case gl.FLOAT_MAT3: gl.uniformMatrix3fv(u.loc, false, v as Float32List); break
        }
      }
    }
  }

  /** Give every sampler something to hold, so that the program can draw without a picture: `flat` or `stack`, as it wants. */
  hold(flat: Tex, stack: Tex) {
    const { gl } = this.g
    this.use({})
    for (const { loc, type, unit } of this.uniforms!.values()) if (unit >= 0) {
      const layers = type === gl.SAMPLER_2D_ARRAY
      gl.activeTexture(gl.TEXTURE0 + unit)
      gl.bindTexture(layers ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, (layers ? stack : flat).id)
      gl.uniform1i(loc, unit)
    }
  }

  dispose() { this.g.gl.deleteProgram(this.id) }
}

/** Fullscreen-pass vertex shader: `uv` 0..1 with v pointing DOWN the board, `p` in board units. */
export const QUAD_VS = `#version 300 es
out vec2 uv; out vec2 p;
uniform float uFlip;
void main(){
  vec2 c = vec2(float((gl_VertexID & 1) << 2), float((gl_VertexID & 2) << 1));
  uv = c * 0.5; p = uv * vec2(1000.0, 800.0);
  vec2 q = c - 1.0;
  gl_Position = vec4(q.x, uFlip > 0.5 ? -q.y : q.y, 0.0, 1.0);
}`

/** One way in which a program draws, as far as a driver has to know it: it finishes a program anew for each of them. */
interface Way {
  mode: number
  many: boolean
  /** null: the canvas itself */
  on: Sheet | null
  /** null: paint replaces paint */
  blend: { func: [number, number, number, number]; equation: [number, number] } | null
  mask: [boolean, boolean, boolean, boolean]
  points: Map<number, { size: number; type: number; norm: boolean; stride: number; at: number; each: number }>
}
/** What is drawn on: the kinds of its textures, and which of them take paint. */
interface Sheet { formats: Format[]; stencil: boolean; buffers: number[] | null }
const nameOf = ({ points, ...way }: Way) => JSON.stringify([way, ...points])

/** Answers like a graphics context and does nothing but write down in which way things would have been drawn. */
function muted(gl: GL, drawn: (way: Way) => void): GL {
  const caps = new Set<number>(), none = { points: new Map() as Way['points'] }, kinds = new Map(Object.entries(FORMATS).map(([k, [internal]]) => [internal, k as Format]))
  let func: [number, number, number, number] = [gl.ONE, gl.ZERO, gl.ONE, gl.ZERO], equation: [number, number] = [gl.FUNC_ADD, gl.FUNC_ADD], mask: Way['mask'] = [true, true, true, true], sheet: Sheet | null = null, array = none, texture: { kind?: Format } = {}
  const draw = (many: boolean) => (mode: number) => { drawn({ mode, many, on: sheet, blend: caps.has(gl.BLEND) ? { func, equation } : null, mask, points: array.points }) }
  const store = (_: number, _levels: number, internal: number) => { texture.kind = kinds.get(internal) }, attach = (at: number, t: typeof texture) => { sheet!.formats[at - gl.COLOR_ATTACHMENT0] = t.kind! }
  const point = (i: number) => array.points.get(i) ?? { size: 4, type: gl.FLOAT, norm: false, stride: 0, at: 0, each: 0 }
  const answers: Record<string, unknown> = {
    checkFramebufferStatus: () => gl.FRAMEBUFFER_COMPLETE, getExtension: (name: string) => gl.getExtension(name), isContextLost: () => false, getError: () => 0,
    enable: (c: number) => caps.add(c), disable: (c: number) => caps.delete(c),
    blendFunc: (a: number, b: number) => { func = [a, b, a, b] }, blendFuncSeparate: (...f: typeof func) => { func = f },
    blendEquation: (e: number) => { equation = [e, e] }, blendEquationSeparate: (...e: typeof equation) => { equation = e },
    colorMask: (...m: Way['mask']) => { mask = m },
    createTexture: () => ({}), bindTexture: (_: number, t: typeof texture) => { texture = t }, texStorage2D: store, texStorage3D: store,
    framebufferTexture2D: (_: number, at: number, _kind: number, t: typeof texture) => attach(at, t), framebufferTextureLayer: (_: number, at: number, t: typeof texture) => attach(at, t), framebufferRenderbuffer: () => { sheet!.stencil = true },
    createFramebuffer: (): Sheet => ({ formats: [], stencil: false, buffers: null }), bindFramebuffer: (_: number, f: Sheet | null) => { sheet = f }, drawBuffers: (b: number[]) => { if (sheet) sheet.buffers = b },
    createVertexArray: () => ({ points: new Map() }), bindVertexArray: (a: typeof none | null) => { array = a ?? none },
    vertexAttribPointer: (i: number, size: number, type: number, norm: boolean, stride: number, at: number) => array.points.set(i, { size, type, norm, stride, at: stride ? at % stride : at, each: point(i).each }),
    vertexAttribDivisor: (i: number, each: number) => array.points.set(i, { ...point(i), each }),
    drawArrays: draw(false), drawElements: draw(false), drawArraysInstanced: draw(true), drawElementsInstanced: draw(true),
  }
  const nothing = () => ({})
  return new Proxy(gl, { get: (t, k) => { const v = Reflect.get(t, k, t) as unknown; return typeof v === 'function' ? (answers[k as string] ?? nothing) : v } })
}

export class Gfx {
  readonly gl: GL
  readonly parallel: { COMPLETION_STATUS_KHR: number } | null
  readonly aniso: { TEXTURE_MAX_ANISOTROPY_EXT: number } | null
  /** attribute-less drawing */
  readonly blank: WebGLVertexArrayObject
  private programs = new Map<string, Program>()
  /** everything still alive on the graphics card */
  private readonly textures = new Set<WebGLTexture>()
  private readonly targets = new Set<Target>()
  /** the tables of this studio, and the studio of this table, see `table` */
  private readonly tables = new Set<Gfx>()
  private readonly house: Gfx | null
  /** in a rehearsal: who has the programs made; which one is in use; every way in which each would draw; and those that were ordered */
  private readonly stage: Gfx | null
  private using = ''
  private readonly ways = new Map<string, Map<string, Way>>()
  private ordered: Program[] = []
  /** what the driver was given last, until it says that it is through with it; and how much it gets at a time */
  private sent: { sync: WebGLSync; at: number } | null = null
  private portion = 1
  private left = 0
  /** how many programs the driver is still making */
  making = 0
  /** what will draw on the canvas itself, and has not yet */
  private due: [Program, Way][] = []
  /** the smallest sheets of every kind, to draw on where nobody sees it */
  private readonly stamps = new Map<string, Target>()

  constructor(gl: GL, stage: Gfx | null = null, house: Gfx | null = null) {
    this.gl = gl
    this.stage = stage
    this.house = house
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) {
      throw new Error('This browser cannot render to float textures')
    }
    gl.getExtension('OES_texture_float_linear')
    this.parallel = gl.getExtension('KHR_parallel_shader_compile')
    this.aniso = gl.getExtension('EXT_texture_filter_anisotropic')
    this.blank = gl.createVertexArray()!
    gl.disable(gl.DEPTH_TEST)
    gl.disable(gl.CULL_FACE)
    gl.disable(gl.DITHER)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
  }

  /**
   * A table of its own for one hand. Whatever is made at it stays with it, so that all of it can be given back at once: `dispose`
   * it, and what the hand has kept under its name is forgotten as well. The programs belong to the studio.
   */
  table(): Gfx {
    const g = new Gfx(this.gl, null, this)
    this.tables.add(g)
    return g
  }

  /**
   * A second self that draws nothing. Whatever is painted with it only has its shaders made, for the real one, and the driver
   * works on all of them at the same time while everything else goes on: `order` them after the rehearsal, then ask `finish`.
   */
  rehearsal(): Gfx {
    const g: Gfx = new Gfx(muted(this.gl, (way) => {
      let all = g.ways.get(g.using)
      if (!all) g.ways.set(g.using, (all = new Map()))
      const name = nameOf(way)
      if (!all.has(name)) all.set(name, { ...way, on: way.on && { ...way.on, formats: [...way.on.formats] }, points: new Map(way.points) })
    }), this)
    return g
  }

  /** True for a self that draws nothing. A hand can go through whatever it may need later, though this picture does not: it costs nothing here. */
  get rehearses(): boolean { return !!this.stage }
  /** in a rehearsal: how far it has come, in ms */
  hour = 0
  /** What a hand looks at when something has to fade though the picture itself may stand still, in ms. In a rehearsal time passes as fast as the pictures do. */
  now(): number { return this.stage ? this.hour : performance.now() }

  /** Has the driver begin with everything the rehearsal has used so far. The longest comes first: whatever takes the most time must not start last. */
  order() {
    const long = (p: Program) => p.vs.length + p.fs.length
    this.ordered = [...this.programs.values()].sort((a, b) => long(b) - long(a)).map((p) => this.stage!.program(p.label, p.vs, p.fs))
    for (const p of this.ordered) for (const name of p.drew) this.ways.get(p.label)?.delete(name)
  }

  /**
   * How many of them the driver is still at. Asking holds nobody up. The last part of its work a driver keeps back until a program
   * really draws, and then does it for one after the other, and again whenever a program draws in another way. So whatever is ready
   * draws here at once, in every way it will later but where nobody sees it, while the driver is still making the others. `bare`:
   * the canvas is, so what will draw on it can be tried there right away.
   */
  finish(bare = false): number {
    const stage = this.stage!, { gl } = stage
    if (this.sent) {
      if (gl.getSyncParameter(this.sent.sync, gl.SYNC_STATUS) !== gl.SIGNALED) return this.left
      // the page is shown by the same driver: what takes it long comes one by one, so that the page can move in between
      this.portion = performance.now() - this.sent.at < 12 ? this.portion * 2 : 1
      gl.deleteSync(this.sent.sync)
      this.sent = null
    }
    let left = 0, room = this.portion
    this.making = 0
    for (const p of this.ordered) {
      const ways = this.ways.get(p.label)
      if (!p.ready) { left++; this.making++; continue }
      for (const [name, way] of ways ?? []) {
        if (!room) { left++; break }
        ways!.delete(name)
        p.drew.add(name)
        if (!way.on && !bare) { stage.due.push([p, way]); continue }
        room--
        try { stage.touch(p, way) } catch { /* it could not be made: the real picture will say why */ }
      }
    }
    if (room < this.portion) {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
      if (sync) { this.sent = { sync, at: performance.now() }; left++ }
      gl.flush()
    }
    return (this.left = left)
  }

  /**
   * A canvas is not of the same kind as any sheet, so whatever draws on it has to try that on the canvas itself: a few dots in a
   * corner, right before a picture that covers them.
   */
  dots() { for (const [p, way] of this.due.splice(0)) try { this.touch(p, way) } catch { /* the real picture will say why */ } }

  private touch(p: Program, { mode, many, on, blend, mask, points }: Way) {
    const { gl } = this
    if (on) {
      const kind = `${on.formats} ${on.stencil}`
      let stamp = this.stamps.get(kind)
      if (!stamp) this.stamps.set(kind, (stamp = this.target(4, 4, on.formats, on.stencil)))
      this.bind(stamp)
      gl.drawBuffers(on.buffers ?? stamp.tex.map((_, i) => gl.COLOR_ATTACHMENT0 + i))
    } else this.bind(null, 4, 4)
    if (blend) { gl.enable(gl.BLEND); gl.blendFuncSeparate(...blend.func); gl.blendEquationSeparate(...blend.equation) } else gl.disable(gl.BLEND)
    gl.colorMask(...mask)
    p.hold((this.empty ??= [this.texture(1, 1, 'rgba8'), this.texture(1, 1, 'rgba8', { layers: 1 })])[0], this.empty[1])
    const array = points.size ? gl.createVertexArray()! : this.blank, zeros = points.size ? gl.createBuffer()! : null
    gl.bindVertexArray(array)
    if (zeros) { gl.bindBuffer(gl.ARRAY_BUFFER, zeros); gl.bufferData(gl.ARRAY_BUFFER, 4096, gl.STATIC_DRAW) }
    for (const [i, { size, type, norm, stride, at, each }] of points) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, type, norm, stride, at); gl.vertexAttribDivisor(i, each) }
    if (many) gl.drawArraysInstanced(mode, 0, 3, 1); else gl.drawArrays(mode, 0, 3)
    if (!on) this.clear(0, [1, 1, 1, 1])
    if (zeros) { gl.deleteVertexArray(array); gl.deleteBuffer(zeros) }
    // as every painter expects to find it
    gl.disable(gl.BLEND)
    gl.blendEquation(gl.FUNC_ADD)
    gl.colorMask(true, true, true, true)
  }
  private empty: [Tex, Tex] | null = null

  /** Programs are cached by label, so styles can ask for shared ones freely. */
  program(label: string, vs: string, fs: string): Program {
    if (this.house) return this.house.program(label, vs, fs)
    let p = this.programs.get(label)
    // in a rehearsal nothing is made yet, it is only said which one is in use
    if (!p) this.programs.set(label, (p = this.stage ? ({ id: {}, label, vs, fs, ready: true, use: () => { this.using = label }, dispose() {} } as unknown as Program) : new Program(this, label, vs, fs)))
    else if (p.vs !== vs || p.fs !== fs) throw new Error(`Two different programs are called "${label}"`)
    return p
  }

  pass(label: string, fs: string): Program { return this.program(label, QUAD_VS, fs) }

  texture(w: number, h: number, format: Format, o: { mips?: boolean; nearest?: boolean; repeat?: boolean; layers?: number; data?: ArrayBufferView } = {}): Tex {
    const { gl } = this
    const id = gl.createTexture()!
    const kind = o.layers ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D
    const [internal, fmt, type] = FORMATS[format]
    const levels = o.mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1
    gl.bindTexture(kind, id)
    if (o.layers) gl.texStorage3D(kind, levels, internal, w, h, o.layers)
    else gl.texStorage2D(kind, levels, internal, w, h)
    if (o.data) gl.texSubImage2D(kind, 0, 0, 0, w, h, fmt, type, o.data)
    const mag = o.nearest ? gl.NEAREST : gl.LINEAR
    gl.texParameteri(kind, gl.TEXTURE_MAG_FILTER, mag)
    gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, o.mips ? gl.LINEAR_MIPMAP_LINEAR : mag)
    const wrap = o.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE
    gl.texParameteri(kind, gl.TEXTURE_WRAP_S, wrap)
    gl.texParameteri(kind, gl.TEXTURE_WRAP_T, wrap)
    this.textures.add(id)
    return { id, w, h, format, layers: o.layers }
  }

  mips(t: Tex) {
    const { gl } = this
    const kind = t.layers ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(kind, t.id)
    gl.generateMipmap(kind)
  }

  target(w: number, h: number, formats: (Format | { format: Format; nearest?: boolean; mips?: boolean })[], stencil = false): Target {
    const { gl } = this
    const fbo = gl.createFramebuffer()!
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
    const tex = formats.map((f, i) => {
      const spec = typeof f === 'string' ? { format: f } : f
      const t = this.texture(w, h, spec.format, spec)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t.id, 0)
      return t
    })
    gl.drawBuffers(tex.map((_, i) => gl.COLOR_ATTACHMENT0 + i))
    let rb: WebGLRenderbuffer | null = null
    if (stencil) {
      rb = gl.createRenderbuffer()!
      gl.bindRenderbuffer(gl.RENDERBUFFER, rb)
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH24_STENCIL8, w, h)
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, rb)
    }
    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER)
    const made: Target = { fbo, w, h, tex, stencil: rb }
    this.targets.add(made)
    if (status !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) { this.freeTarget(made); throw new Error(`Framebuffer incomplete: ${status}`) }
    return made
  }

  freeTexture(t: Tex) { if (this.textures.delete(t.id)) this.gl.deleteTexture(t.id) }

  freeTarget(t: Target) {
    if (!this.targets.delete(t)) return
    this.gl.deleteFramebuffer(t.fbo)
    t.tex.forEach((x) => this.freeTexture(x))
    if (t.stencil) this.gl.deleteRenderbuffer(t.stencil)
  }

  /** How much is held right now, on all tables; the tests watch that it does not grow. */
  get held() {
    const all = { textures: this.textures.size, targets: this.targets.size, programs: this.programs.size }
    for (const t of this.tables) { const { textures, targets } = t.held; all.textures += textures; all.targets += targets }
    return all
  }

  /** Bind a target (null is the canvas) and set the viewport. */
  bind(t: Target | null, w = t?.w ?? this.gl.drawingBufferWidth, h = t?.h ?? this.gl.drawingBufferHeight) {
    const { gl } = this
    gl.bindFramebuffer(gl.FRAMEBUFFER, t?.fbo ?? null)
    gl.viewport(0, 0, w, h)
  }

  /** Clear attachment i to a value without touching the others. */
  clear(i: number, rgba: [number, number, number, number]) { this.gl.clearBufferfv(this.gl.COLOR, i, rgba) }

  /** Run a fullscreen pass. */
  quad(prog: Program, target: Target | null, uniforms: Uniforms) {
    const { gl } = this
    this.bind(target)
    gl.disable(gl.BLEND)
    prog.use({ uFlip: target ? 0 : 1, ...uniforms })
    gl.bindVertexArray(this.blank)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  /** Paint over what is there: new paint hides old by its own alpha, in every attachment. */
  blendOver() {
    const { gl } = this
    gl.enable(gl.BLEND)
    gl.blendEquation(gl.FUNC_ADD)
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  }

  dispose() {
    this.house?.tables.delete(this)
    for (const t of [...this.tables]) t.dispose()
    for (const p of this.programs.values()) p.dispose()
    for (const t of [...this.targets]) this.freeTarget(t)
    for (const id of this.textures) this.gl.deleteTexture(id)
    this.gl.deleteVertexArray(this.blank)
    this.programs.clear()
    this.textures.clear()
  }
}

/** Two targets that swap: read from `.read`, draw into `.write`, then `.swap()`. */
export class PingPong {
  read: Target
  write: Target
  constructor(a: Target, b: Target) { this.read = a; this.write = b }
  swap() { const t = this.read; this.read = this.write; this.write = t }
}
