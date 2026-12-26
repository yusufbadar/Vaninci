/**
 * What chats and social sites show for a link: the doodle, what became of it, and our name.
 * 1200 x 630 is the size all of them take without cutting anything off.
 */
import { DOTS, LETTERS, LETTERS_W, LETTERS_X, LINE, LINE_W, RING, STROKE } from '../brand.ts'
import { drawPaper } from './paper.ts'
import type { Drawing } from './types.ts'

type Ctx = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D

export const CARD = { width: 1200, height: 630 }
const EDGE = 28
/** the painting fills the height, the doodle gets what is left of the width */
export const CARD_PAINTING = { width: 716, height: 573 }
const DOODLE_W = CARD.width - CARD_PAINTING.width - 3 * EDGE

/** Our name in ink. Its V stands 7.4 of 64 units in from `x` and 8.5 down from `y`. */
export function name(ctx: Ctx, x: number, y: number, height: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(height / 64, height / 64)
  ctx.fillStyle = ctx.strokeStyle = '#111'
  ctx.lineCap = 'round'
  ctx.lineWidth = LINE_W
  ctx.stroke(new Path2D(LINE))
  ctx.fill(new Path2D(STROKE))
  ctx.translate(LETTERS_X, 0)
  ctx.lineCap = 'butt'
  ctx.lineWidth = LETTERS_W
  ctx.stroke(new Path2D(LETTERS))
  ctx.beginPath()
  ctx.arc(RING.x, RING.y, RING.r, 0, 7)
  ctx.stroke()
  for (const dot of DOTS.x) { ctx.beginPath(); ctx.arc(dot, DOTS.y, DOTS.r, 0, 7); ctx.fill() }
  ctx.restore()
}

/** A picture with round corners and a hairline round it. */
function hang(ctx: Ctx, x: number, y: number, w: number, h: number, inside: () => void) {
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, 18)
  ctx.clip()
  ctx.translate(x, y)
  inside()
  ctx.restore()
  ctx.beginPath()
  ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, 17.5)
  ctx.lineWidth = 1
  ctx.strokeStyle = 'rgb(0 0 0 / 0.12)'
  ctx.stroke()
}

/** `painting` is as large as CARD_PAINTING says. */
export function drawCard(ctx: Ctx, painting: CanvasImageSource, d: Drawing) {
  const top = (CARD.height - CARD_PAINTING.height) / 2, bottom = CARD.height - top
  ctx.fillStyle = '#f5f5f5'
  ctx.fillRect(0, 0, CARD.width, CARD.height)
  hang(ctx, CARD.width - EDGE - CARD_PAINTING.width, top, CARD_PAINTING.width, CARD_PAINTING.height, () => ctx.drawImage(painting, 0, 0))
  hang(ctx, EDGE, bottom - DOODLE_W * 0.8, DOODLE_W, DOODLE_W * 0.8, () => drawPaper(ctx, d, DOODLE_W))
  name(ctx, EDGE - 2, top, 60)
}
