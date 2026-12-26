/** Pablo Picasso: synthetic cubism by default; also the Blue Period and analytic facets. See picasso/ for the hand. */
import type { Style } from '../style.ts'
import { cubist } from './picasso/cubist.ts'
import { CREAM, lookOf } from './picasso/paintbox.ts'
import { type Hand, studioOf } from './picasso/render.ts'
import { BRICKS, PASSAGE, CUBIST_BODY, CUBIST_SCUMBLE } from './picasso/brushwork.ts'
import { analytic } from './picasso/analytic.ts'
import { evening } from './picasso/evening.ts'
import { DUSK_AMBIENT, DUSK_FINISH } from './picasso/dusk.ts'
import { type HogCoat, hogOf } from './picasso/hog.ts'

const CUBIST: Hand = {
  of: 'cubist', skins: true, reach: 90, light: { uRake: 0.75, uWeave: 1.6, uHairs: 0.62 }, takes: [6.1, 3.6],
  coats: [({ g, kit }, into) => {
    const studio = studioOf(g)
    studio.layIn(into)
    studio.strokes(kit, into, CUBIST_BODY, { cols: 76, rows: 60, size: [84, 17], pass: 0 })
    studio.strokes(kit, into, CUBIST_SCUMBLE, { cols: 44, rows: 35, size: [120, 26], pass: 1 })
  }],
}

const ANALYTIC: Hand = {
  of: 'analytic', cold: 1, reach: 28, soft: 0.5, light: { uRake: 0.45, uWeave: 1.4, uHairs: -1 }, takes: [5, 2.1],
  coats: [({ g, kit }, into) => {
    const studio = studioOf(g)
    studio.layIn(into, 0.6)
    studio.strokes(kit, into, BRICKS, { cols: 74, rows: 63, size: [16.5, 6.6], pass: 0 }, 0.10)
    studio.strokes(kit, into, BRICKS, { cols: 130, rows: 108, size: [11, 3.9], pass: 1 }, 0.07)
    studio.strokes(kit, into, PASSAGE, { cols: 170, rows: 142, size: [14, 6.5], pass: 2 })
  }],
}

const DUSK: readonly HogCoat[] = [
  { cols: 58, size: [84, 38], pass: 1, lod: 2, joints: 1, air: true },
  { cols: 74, size: [46, 21], pass: 6, lod: 2, joints: 1, air: true },
  { cols: 38, size: [30, 6], pass: 4, lod: 2, joints: 1, air: true },
  { cols: 84, size: [70, 20], pass: 2, lod: 1, joints: 6 },
  { cols: 140, size: [26, 8], pass: 3, lod: 0, joints: 4 },
  { cols: 104, size: [34, 5], pass: 5, lod: 0.5, joints: 5 },
]
const BLUE: Hand = {
  of: 'blue', reach: 0, soft: 0.8, old: true, finish: DUSK_FINISH, takes: [7.4, 1.4, 1.5],
  renews: ({ g, kit, su }) => hogOf(g).wet(kit, su),
  // the wide first coat takes as long as all the others
  coats: [
    ({ g, kit, su }, into, linen) => { const hog = hogOf(g); hog.layIn(kit, into, linen, su); hog.plans(kit, su, DUSK); hog.coats(kit, into, linen, 0, 1) },
    ({ g, kit }, into, linen) => hogOf(g).coats(kit, into, linen, 1),
  ],
}

export const picasso: Style = {
  id: 'picasso',
  name: 'Pablo Picasso',
  modes: [
    { id: 'cubist', name: 'Cubist', note: 'Bold flat planes, black lines, two views of one face' },
    { id: 'blue', name: 'Blue Period', note: 'Quiet figures in a few deep blues' },
    { id: 'analytic', name: 'Early Cubist', note: 'Small tilted facets in ochre and grey' },
  ],
  look: lookOf,
  own: true,
  ambient: (mode) => (mode === 'blue' ? DUSK_AMBIENT : 'vec2 ambient(vec2 p, int mat){ return vec2(1.0, 0.0); }'),
  compose: (scene, base, look, mode) => (mode === 'blue' ? evening : mode === 'analytic' ? analytic : cubist)(scene, base, look),
  paint: (c) => studioOf(c.g).paint(c, c.mode === 'blue' ? BLUE : c.mode === 'analytic' ? ANALYTIC : CUBIST, CREAM),
}
