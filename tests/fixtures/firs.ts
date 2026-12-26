/** Christmas trees the way people draw them: in one zigzag, as three triangles, or as a single one, with all that hangs on them. */
import type { Mark } from '../../src/engine/types.ts'
import { arc, hand } from './doodles.ts'

const GREEN = 0x2f8f46, RED = 0xd0352b, YELLOW = 0xf2b91d, BLUE = 0x2f6fd0, BLACK = 0x111111, BROWN = 0x7a4a22
const ball = (x: number, y: number, c: number) => hand(arc(x, y, 15, 15, 0, 6.3, 16), { c, shake: 1.5 })
/** a star along its outline, or the kind that is drawn in one go across the middle */
const star = (c: number, across = false) => hand(Array.from({ length: across ? 6 : 11 }, (_, i) => { const a = -Math.PI / 2 + (i * (across ? 4 : 1) * Math.PI) / 5, r = !across && i % 2 ? 15 : 36; return [500 + r * Math.cos(a), 96 + r * Math.sin(a)] }).flat(), { c, shake: 1.5 })
const zigzag = (c: number) => hand([500, 130, 420, 270, 460, 268, 360, 410, 415, 405, 290, 580, 710, 580, 588, 405, 642, 410, 540, 268, 580, 270, 500, 130], { c, shake: 3 })
const trunk = (c: number) => hand([470, 590, 470, 670, 530, 670, 530, 590], { c })
const PLACES = [[470, 330], [540, 370], [430, 480], [520, 500], [600, 530], [380, 545]] as const, balls = (...c: number[]) => PLACES.map(([x, y], i) => ball(x, y, c[i % c.length]!))
const chains = [hand([440, 300, 500, 330, 565, 295], { c: YELLOW }), hand([385, 440, 500, 480, 620, 430], { c: YELLOW }), hand([330, 570, 500, 545, 675, 565], { c: YELLOW })]
const presents = [hand([300, 690, 300, 620, 400, 620, 400, 690, 300, 690], { c: RED }), hand([610, 700, 610, 640, 690, 640, 690, 700, 610, 700], { c: BLUE })]

/** Name, marks, and how many balls and chains there are. */
export const firs: [string, Mark[], number, number][] = [
  ['in one zigzag', [zigzag(GREEN), trunk(BROWN), star(YELLOW), ...balls(RED, BLUE, YELLOW)], 6, 0],
  ['all in black', [zigzag(BLACK), trunk(BLACK), star(BLACK), ...balls(BLACK)], 6, 0],
  ['three triangles', [hand([500, 130, 415, 280, 585, 280, 500, 130], { c: GREEN }), hand([500, 230, 375, 420, 625, 420, 500, 230], { c: GREEN }), hand([500, 350, 320, 590, 680, 590, 500, 350], { c: GREEN }), trunk(BROWN), star(YELLOW, true), ...balls(RED, BLUE, YELLOW)], 6, 0],
  ['one triangle with chains', [hand([500, 140, 300, 590, 700, 590, 500, 140], { c: GREEN }), trunk(BROWN), star(YELLOW), ...balls(RED, BLUE, YELLOW), ...chains], 6, 3],
  ['with presents', [zigzag(GREEN), trunk(BROWN), star(YELLOW), ...balls(RED, BLUE, YELLOW), ...presents], 6, 0],
]
