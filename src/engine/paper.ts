/**
 * The drawing itself as a small picture: the sheet of paper in the corner of a painting on the wall.
 * Plain and quick, for sizes at which nobody can tell a pencil from a pen; the board's own look is src/studio/raster.ts.
 */
import { floods } from './flood.ts'
import { markPath } from './shapes.ts'
import { BOARD_W, type Drawing, type Path } from './types.ts'

const THIN = 1.3

export function drawPaper(ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D, d: Drawing, width: number) {
  const k = width / BOARD_W, poured = floods(d.marks)
  const trace = (p: Path, closed: boolean) => {
    ctx.moveTo(p[0]!, p[1]!)
    for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i]!, p[i + 1]!)
    if (closed) ctx.closePath()
    else if (p.length === 2) ctx.lineTo(p[0]! + 0.01, p[1]!) // a dot
  }
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, width, width * 0.8)
  ctx.scale(k, k)
  ctx.lineCap = ctx.lineJoin = 'round'
  d.marks.forEach((m, i) => {
    ctx.fillStyle = ctx.strokeStyle = m.t === 'eraser' ? '#fff' : `#${m.c.toString(16).padStart(6, '0')}`
    ctx.globalAlpha = m.t === 'spray' ? m.o * 0.45 : m.o
    ctx.beginPath()
    // fill() closes every outline by itself, and closePath() on thousands of them takes seconds
    if (m.t === 'fill') { for (const p of poured.get(i)?.paths ?? []) trace(p, false); ctx.fill(); return }
    const { pts, closed } = markPath(m)
    trace(pts, closed)
    ctx.lineWidth = Math.max(m.s, THIN / k)
    ctx.stroke()
  })
}
