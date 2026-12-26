/** Bundled by tools/shot.mjs and run inside headless Chrome. Not part of the site. */
import { Painter } from '../src/engine/painter.ts'
import { loadStyle } from '../src/engine/styles/index.ts'
import { interpret } from '../src/engine/interpret.ts'
import { CARD, CARD_PAINTING, drawCard } from '../src/engine/card.ts'
import { DOODLES } from '../tests/fixtures/doodles.ts'
import type { ArtistId, Drawing } from '../src/engine/types.ts'

const canvas = document.createElement('canvas')
const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' })!
const painter = new Painter(gl)

interface Job { style: ArtistId; mode?: string; doodle: string; w: number; h: number; imagination?: number; time?: number; drawing?: Drawing; staged?: boolean }

/** The bare marks, as a visitor's drawing arrives. With --staged the hints written into the test doodles count instead of our own reading. */
const drawn = (j: Job): Drawing | undefined => { const d = j.drawing ?? DOODLES[j.doodle]; return d && !j.staged ? { v: 1, marks: d.marks } : d }

function drawInput(ctx: CanvasRenderingContext2D, d: Drawing, x: number, y: number, w: number) {
  ctx.save()
  ctx.fillStyle = '#fff'
  ctx.fillRect(x, y, w, w * 0.8)
  ctx.translate(x, y)
  ctx.scale(w / 1000, w / 1000)
  ctx.lineCap = ctx.lineJoin = 'round'
  for (const m of d.marks) {
    ctx.strokeStyle = ctx.fillStyle = m.t === 'eraser' ? '#fff' : '#' + m.c.toString(16).padStart(6, '0')
    ctx.globalAlpha = m.o
    ctx.lineWidth = m.s
    ctx.beginPath()
    for (let i = 0; i < m.p.length; i += 3) i ? ctx.lineTo(m.p[i]!, m.p[i + 1]!) : ctx.moveTo(m.p[0]!, m.p[1]!)
    ctx.stroke()
  }
  ctx.restore()
}

async function render(j: Job): Promise<number> {
  const style = await loadStyle(j.style)
  const drawing = drawn(j)
  if (!drawing) throw new Error(`No doodle ${j.doodle}; have ${Object.keys(DOODLES).join(', ')}`)
  canvas.width = j.w
  canvas.height = j.h
  painter.setStyle(style, j.mode)
  const t0 = performance.now()
  painter.show(interpret(drawing, style, { mode: j.mode, imagination: j.imagination ?? 1 }), true)
  const cpu = performance.now() - t0
  painter.frame(10, j.time ?? 0, j.w, j.h)
  const err = gl.getError()
  if (err) throw new Error(`GL error 0x${err.toString(16)} in ${j.style}/${j.doodle}`)
  return cpu
}

Object.assign(globalThis, {
  /** the picture other sites show for a link, about 150 kB at most */
  async link(j: Job) {
    await render({ ...j, w: CARD_PAINTING.width, h: CARD_PAINTING.height })
    const out = document.createElement('canvas')
    out.width = CARD.width
    out.height = CARD.height
    drawCard(out.getContext('2d')!, canvas, drawn(j)!)
    let quality = 0.9, url = out.toDataURL('image/jpeg', quality)
    while (url.length > 200_000 && quality > 0.5) url = out.toDataURL('image/jpeg', quality -= 0.06)
    return url
  },
  doodles: () => Object.keys(DOODLES),
  /** one picture */
  async one(j: Job) { await render(j); return canvas.toDataURL('image/png') },
  /** many pictures on one sheet, each with the visitor's drawing in the corner */
  async sheet(jobs: Job[], cols: number, inset = true) {
    const w = jobs[0]!.w, h = jobs[0]!.h, pad = 10
    const out = document.createElement('canvas')
    out.width = cols * (w + pad) + pad
    out.height = Math.ceil(jobs.length / cols) * (h + pad) + pad
    const ctx = out.getContext('2d')!
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, out.width, out.height)
    for (const [i, j] of jobs.entries()) {
      await render(j)
      const x = pad + (i % cols) * (w + pad), y = pad + Math.floor(i / cols) * (h + pad)
      ctx.drawImage(canvas, x, y)
      if (inset) { const s = Math.round(w * 0.24); drawInput(ctx, drawn(j)!, x + 6, y + 6, s); ctx.strokeStyle = '#0003'; ctx.strokeRect(x + 6, y + 6, s, s * 0.8) }
    }
    return out.toDataURL('image/png')
  },
  /**
   * milliseconds: scene on the CPU, and a full repaint with the GPU drained. Every picture lies a little further to the right,
   * so that nothing an artist keeps from the last one helps with the next
   */
  async bench(j: Job, n = 40) {
    await render(j)
    const style = await loadStyle(j.style), drawing = drawn(j)!
    const px = new Uint8Array(4)
    const cpu: number[] = [], full: number[] = [], still: number[] = []
    for (let i = 0; i < n; i++) {
      const moved = { ...drawing, marks: drawing.marks.map((m) => ({ ...m, p: m.p.map((v, k) => (k % 3 ? v : v + (i + 1) * 0.5)) })) }
      const t0 = performance.now()
      const pic = interpret(moved, style, { mode: j.mode, imagination: 1 })
      const t1 = performance.now()
      painter.show(pic)
      painter.frame(0.016, i * 0.016, j.w, j.h)
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
      const t2 = performance.now()
      painter.frame(0.016, i * 0.016, j.w, j.h)
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
      cpu.push(t1 - t0); full.push(t2 - t1); still.push(performance.now() - t2)
    }
    const mid = (a: number[]) => +a.sort((x, y) => x - y)[a.length >> 1]!.toFixed(2)
    const p95 = (a: number[]) => +a.sort((x, y) => x - y)[Math.floor(a.length * 0.95)]!.toFixed(2)
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    return { scene: mid(cpu), change: mid(full), change95: p95(full), frame: mid(still), frame95: p95(still), gpu: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '' }
  },
})
