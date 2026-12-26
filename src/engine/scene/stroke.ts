/** From our notes on a mark to the stroke everyone else sees. */
import type { CleanStroke } from '../types.ts'
import type { Ink } from './clean.ts'

export const strokeOf = (k: Ink, mark: number): CleanStroke => ({
  mark, pts: k.pts, raw: k.raw, press: k.press, closed: k.closed, prim: k.prim, color: k.color, neutral: k.neutral,
  size: k.mark.s, opacity: k.mark.o, tool: k.mark.t, thin: k.thin, object: -1, role: '', box: k.box,
  ...(k.covers ? { regions: k.covers.paths } : {}),
})
