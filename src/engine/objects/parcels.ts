/**
 * What index.ts says, for the finished site. Sky, land and plain lines come with the painter; everything else follows in parcels
 * of its own, so that the first painting does not wait for cats and castles. vite.config.ts puts this file in the place of
 * index.ts. Until a parcel is here, the builder of plain lines stands in for what is in it (see compose.ts).
 */
import type { Kind } from '../types.ts'
import type { Builder } from './index.ts'
import * as land from './land.ts'
import * as plain from './plain.ts'
import * as sky from './sky.ts'

export const BUILDERS: Partial<Record<Kind, Builder>> = {
  sun: sky.sun, moon: sky.moon, star: sky.star, cloud: sky.cloud, rain: sky.rain, lightning: sky.lightning, rainbow: sky.rainbow,
  mountain: land.mountain, hill: land.hill, water: land.water, tree: land.tree, conifer: land.conifer, flower: land.flower, grass: land.grass,
  palm: land.palm, mushroom: land.mushroom, apple: land.apple, path: land.pathway,
  form: plain.form, mass: plain.mass, line: plain.line, heart: plain.heart,
}

interface Parcel { kinds: readonly Kind[]; open: () => Promise<Partial<Record<Kind, Builder>>>; coming?: Promise<boolean> | null }
/** Every kind has to have a builder of the same name in there. */
const parcel = <K extends Kind>(kinds: readonly K[], open: () => Promise<Record<K, Builder>>): Parcel => ({ kinds, open: async () => { const m = await open(); return Object.fromEntries(kinds.map((k) => [k, m[k]])) } })

const PARCELS = [
  parcel(['house', 'castle', 'bridge', 'fence'], () => import('./built.ts')),
  parcel(['airplane', 'bicycle', 'balloon', 'car', 'boat'], () => import('./travel.ts')),
  parcel(['guitar', 'umbrella', 'candle', 'cup', 'vase'], () => import('./things.ts')),
  parcel(['chair', 'table'], () => import('./everyday.ts')),
  parcel(['cake', 'icecream'], () => import('./sweets.ts')),
  parcel(['tent', 'campfire'], () => import('./camp.ts')),
  parcel(['rabbit', 'horse'], () => import('./menagerie.ts')),
  parcel(['bear'], () => import('./bears.ts')),
  parcel(['elephant'], () => import('./elephant.ts')),
  parcel(['duck', 'snail'], () => import('./pond.ts')),
  parcel(['cow'], () => import('./cow.ts')),
  // a box round somebody is the frame of a portrait, so forms are complete only when somebody can be in them
  parcel(['face', 'figure', 'snowman', 'eye', 'cat', 'dog', 'fish', 'butterfly', 'bird', 'form'], async () => {
    const [beings, animals] = await Promise.all([import('./beings.ts'), import('./animals.ts')])
    return { ...beings, ...animals, form: ((e, o, i) => (o.parts.frame ? beings.gilded : plain.form)(e, o, i)) satisfies Builder }
  }),
]
/** A connection that dropped is tried again after so long (in ms), when somebody asks. */
const PATIENCE = 3000

/** Fetches the builders of these kinds, or all of them. Null when nothing is missing, otherwise whether everything came. */
export function fetchBuilders(kinds?: Iterable<Kind>): Promise<boolean> | null {
  const wanted = kinds && new Set(kinds), late = PARCELS.filter((p) => p.kinds.some((k) => !BUILDERS[k] && (!wanted || wanted.has(k))))
  if (!late.length) return null
  return Promise.all(late.map((p) => (p.coming ??= p.open().then((b) => { Object.assign(BUILDERS, b); return true }, () => { setTimeout(() => { p.coming = null }, PATIENCE); return false })))).then((came) => came.every(Boolean))
}
