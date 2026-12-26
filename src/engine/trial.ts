/**
 * What a hand practises on before anything is drawn: a long line, two shapes, a broad brush and a dab of the eraser. It needs
 * every shader that any drawing needs, so that whatever is drawn first is painted at once, and no builder that has to be
 * fetched first (tests/rehearse.test.ts looks after both).
 */
import type { Drawing, Mark, Tool } from './types.ts'

const LINES: [Tool, number, number[]][] = [
  ['pencil', 4, [40, 560, 260, 470, 520, 540, 760, 500, 960, 570]],
  ['pencil', 4, [200, 330, 200, 160, 400, 160, 400, 330, 200, 330]],
  ['pencil', 4, [600, 330, 700, 180, 800, 330, 600, 330]],
  ['brush', 60, [100, 700, 300, 690, 500, 710, 700, 690, 900, 700]],
  ['eraser', 40, [440, 700, 520, 690, 600, 700]],
]
const trial = (lines: typeof LINES): Drawing => ({ v: 1, marks: lines.map(([t, s, xy]) => ({ t, c: 0x2f5d8a, s, o: 1, p: xy.flatMap((v, i) => (i % 2 ? [v, 0.5] : [v])) })) })
export const TRIAL = trial(LINES)
/** What is rehearsed: a drawing, and the strokes still under the pen. */
export interface Trial { drawing: Drawing; live: Mark[] }
/** First that one, and then how it gives way to something else altogether: a single loose line, as most visits begin with, that grows and is done. */
export const TRIALS: Trial[] = [
  { drawing: TRIAL, live: [] },
  ...[[240, 300, 420, 330, 600, 290], [240, 300, 420, 330, 600, 290, 720, 310]].map((xy) => ({ drawing: trial([]), live: trial([['pencil', 4, xy]]).marks })),
  { drawing: trial([['pencil', 4, [240, 300, 420, 330, 600, 290, 720, 310]]]), live: [] },
]
