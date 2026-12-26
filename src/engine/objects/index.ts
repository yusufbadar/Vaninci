/**
 * Object builders, by kind. A builder adds fills, lines and details to the easel.
 * The finished site has parcels.ts in the place of this file: the same builders, fetched when they are needed. A new kind goes into both.
 */
import type { Easel } from '../compose.ts'
import type { Kind, SceneObject } from '../types.ts'
import * as sky from './sky.ts'
import * as land from './land.ts'
import * as built from './built.ts'
import * as travel from './travel.ts'
import * as things from './things.ts'
import * as everyday from './everyday.ts'
import * as sweets from './sweets.ts'
import * as camp from './camp.ts'
import * as beings from './beings.ts'
import * as animals from './animals.ts'
import * as bears from './bears.ts'
import * as elephants from './elephant.ts'
import * as menagerie from './menagerie.ts'
import * as plain from './plain.ts'
import * as pond from './pond.ts'
import * as cows from './cow.ts'

export type Builder = (e: Easel, o: SceneObject, index: number) => void

export const BUILDERS: Partial<Record<Kind, Builder>> = {
  sun: sky.sun, moon: sky.moon, star: sky.star, cloud: sky.cloud, rain: sky.rain, lightning: sky.lightning, rainbow: sky.rainbow,
  mountain: land.mountain, hill: land.hill, water: land.water, tree: land.tree, conifer: land.conifer, flower: land.flower, grass: land.grass,
  palm: land.palm, mushroom: land.mushroom, apple: land.apple, path: land.pathway,
  // made things
  airplane: travel.airplane,
  bicycle: travel.bicycle,
  balloon: travel.balloon,
  guitar: things.guitar,
  umbrella: things.umbrella,
  candle: things.candle,
  cup: things.cup,
  car: travel.car,
  house: built.house, castle: built.castle, bridge: built.bridge, fence: built.fence, boat: travel.boat, vase: things.vase,
  chair: everyday.chair, table: everyday.table,
  cake: sweets.cake, icecream: sweets.icecream,
  tent: camp.tent, campfire: camp.campfire,
  face: beings.face, figure: beings.figure, snowman: beings.snowman, eye: beings.eye,
  cat: animals.cat, dog: animals.dog, fish: animals.fish, butterfly: animals.butterfly, bird: animals.bird,
  rabbit: menagerie.rabbit, horse: menagerie.horse, bear: bears.bear, elephant: elephants.elephant, duck: pond.duck, snail: pond.snail, cow: cows.cow,
  // a box round somebody is the frame of a portrait
  form: (e, o, i) => (o.parts.frame ? beings.gilded : plain.form)(e, o, i), mass: plain.mass, line: plain.line, heart: plain.heart,
}

/** Here they all come at once. Null: nothing has to be waited for. */
export const fetchBuilders = (_kinds?: Iterable<Kind>): Promise<boolean> | null => null
