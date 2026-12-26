/** What a handful of strokes looks like as one thing: shape first, then what colour and place on the paper add to that. */
import { toLab } from '../color.ts'
import { BOARD_H, type Kind, type RGB } from '../types.ts'
import { features } from './features.ts'
import { group, type Group } from './group.ts'
import { NAMES, rank, weigh, type Guess } from './match.ts'
import { FIND, type Found } from './parts.ts'
import type { Ink } from './clean.ts'

/** The sums of match.ts are log odds as they are (the slopes in TRUST lie close to one). */
const SCALE = 1

/** Strokes with nothing else near them are seldom half a drawing. */
const WHOLE = NAMES.map((k) => (k === '-scrap' ? -1.7 : 0))

/** Geometry is worked out at once, likeness only when somebody asks. */
export class Look {
  readonly inks: Ink[]
  readonly g: Group
  private v: Float64Array | null = null
  private first: Guess[] | null = null
  private second: Guess[] | null = null
  private readonly seen = new Map<string, Found | null>()

  constructor(inks: Ink[]) { this.inks = inks; this.g = group(inks.map((k) => k.geo)) }

  /** Log likelihood of every kind, colour and place included. */
  private weights(): Float64Array {
    if (!this.v) { const l = lean(this.inks, this.g), v = weigh(features(this.g)); for (let i = 0; i < v.length; i++) v[i]! += l[i]! * SCALE; this.v = v }
    return this.v
  }

  /** Likeliest kinds, best first, for strokes that keep to themselves. The star tool leaves no doubt. */
  get best(): Guess[] { return (this.first ??= this.inks.length === 1 && this.inks[0]!.mark.t === 'star' ? [{ kind: 'star', conf: 1, score: 12 }] : rank(this.weights(), WHOLE, (k) => this.fit(k))) }

  /** The same for strokes picked out of a larger heap, which most of the time are only a part of something. */
  get among(): Guess[] { return (this.second ??= this.inks.length === 1 && this.inks[0]!.mark.t === 'star' ? this.best : rank(this.weights(), null, (k) => this.fit(k))) }

  /** The same strokes asked again, knowing what else is in the picture. */
  again(extra: Record<string, number>): Guess[] { return this.first?.[0]?.conf === 1 ? this.first : rank(this.weights(), NAMES.map((k, i) => (extra[k] ?? 0) * SCALE + WHOLE[i]!), (k) => this.fit(k)) }

  /** Where the parts are if this is one of that kind. Asked for over and over, so remembered. */
  find(kind: string): Found | null {
    let f = this.seen.get(kind)
    if (f === undefined) this.seen.set(kind, (f = FIND[kind as Kind]?.(this.g) ?? null))
    return f
  }

  /** How much of a kind's anatomy is there; below 0 when we would not know what to look for. */
  fit(kind: string): number { return FIND[kind as Kind] ? (this.find(kind)?.fit ?? 0) : -1 }
}

type Tone = 'yellow' | 'orange' | 'red' | 'pink' | 'brown' | 'green' | 'blue' | 'purple' | 'grey' | 'none'

/** The crayon a child would call it. */
export function toneOf(c: RGB): Tone {
  const [L, a, b] = toLab(c), C = Math.hypot(a, b), h = ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360
  if (C < 0.045) return L < 0.42 ? 'none' : 'grey'
  if (h >= 35 && h < 100 && L < 0.62 && C < 0.15) return 'brown'
  if (h >= 82 && h < 116) return L > 0.62 ? 'yellow' : 'green'
  if (h >= 46 && h < 82) return 'orange'
  if (h >= 12 && h < 46) return L > 0.74 ? 'pink' : 'red'
  if (h >= 116 && h < 178) return 'green'
  if (h >= 178 && h < 285) return 'blue'
  return h >= 285 && h < 330 ? 'purple' : 'pink'
}

/** Log odds that a colour adds to a kind. Nobody draws a yellow sea, and few a green sun. */
const COLOUR: Record<Exclude<Tone, 'none'>, Record<string, number>> = {
  yellow: { sun: 2.5, moon: 1.5, star: 1.5, lightning: 1, candle: 0.5, flower: 0.3, duck: 1, campfire: 0.7, '-circle': -0.5, heart: -1, tree: -1.5, conifer: -2, water: -3, cloud: -2, mountain: -1.5, rain: -2, face: 0.3 },
  orange: { sun: 2, campfire: 1.5, flower: 0.5, fish: 0.8, cat: 0.5, tree: 0.3, butterfly: 0.4, moon: -0.5, water: -2.5, cloud: -1, rain: -2, conifer: -1.5 },
  red: { heart: 1, apple: 1, campfire: 1, tent: 0.3, flower: 0.8, mushroom: 0.5, house: 0.3, car: 0.4, sun: 0.3, boat: 0.2, tree: -1, conifer: -2, water: -2.5, moon: -2, cloud: -2, rain: -2 },
  pink: { heart: 1, flower: 1, icecream: 0.7, cake: 0.7, rabbit: 0.3, tree: -0.3, sun: -1, water: -2, conifer: -2, moon: -1, mountain: -0.5 },
  brown: { house: 0.5, mountain: 0.5, dog: 0.5, horse: 0.7, bear: 0.7, cow: 0.4, rabbit: 0.3, chair: 0.5, table: 0.5, snail: 0.3, campfire: 0.3, cat: 0.3, boat: 0.5, fence: 0.7, guitar: 0.8, mushroom: 0.3, tree: 0.2, palm: 0.2, water: -1.5, sun: -1.5, moon: -1.5, cloud: -1, heart: -1 },
  green: { tree: 1.5, conifer: 1.5, palm: 1, grass: 2, mountain: 0.5, flower: 0.3, apple: 0.3, sun: -2.5, moon: -2, cloud: -1.5, water: -1, heart: -0.7, rain: -1, star: -0.5 },
  blue: { water: 2, rain: 1.5, cloud: 1, fish: 0.7, bird: 0.5, boat: 0.3, car: 0.3, eye: 0.3, sun: -3, tree: -2, conifer: -1.5, moon: -0.3, grass: -2.5, candle: -0.5 },
  purple: { flower: 0.6, butterfly: 0.4, mountain: 0.3, sun: -2, tree: -1, water: -1, grass: -1.5 },
  grey: { cloud: 0.8, mountain: 0.6, elephant: 1, rabbit: 0.5, moon: 0.5, rain: 0.5, car: 0.2, sun: -1, tree: -0.5, grass: -1 },
}

/** What people come here to draw, against how often it turned up in the drawings the table was made from. */
const TASTE: Record<string, number> = {
  sun: 0.7, moon: 0.7, star: 0.5, cloud: 0.7, rain: 0.2, mountain: 0.7, water: 0.5, grass: 0.3, tree: 1, palm: 0.2, conifer: 0.2, flower: 0.6, house: 0.9, castle: -0.2,
  bridge: -0.2, fence: -0.3, boat: 0.6, car: 0.2, bicycle: 0.2, airplane: 0.2, face: 0.7, figure: 0.6, eye: 0.2, cat: 0.6, bird: 0.8, fish: 0.5, butterfly: 0.2, snowman: 0.2,
  vase: 0.2, candle: 0.2, cup: -0.1, guitar: 0.2, heart: 0.7, dog: 0.7, duck: -1,
}

/** High in the picture (+) or down on the ground (-). */
const PLACE: Record<string, number> = {
  sun: 1, moon: 1.2, star: 0.8, cloud: 1.2, bird: 0.6, rainbow: 0.5, balloon: 0.5, airplane: 0.6, lightning: 1,
  water: -1.2, grass: -1.2, house: -0.4, boat: -0.3, car: -0.6, bicycle: -0.5, fence: -0.6, vase: -0.3, tree: -0.2, flower: -0.3, mushroom: -0.6, figure: -0.3,
  tent: -0.5, campfire: -0.6, cow: -0.4, horse: -0.4, elephant: -0.4, rabbit: -0.3, snail: -0.5, duck: -0.3, chair: -0.3, table: -0.3,
}

/** Log odds that size adds: [when small on the paper, when it fills it]. Nobody draws a mountain as big as a thumb. */
const SIZE: Record<string, [number, number]> = {
  star: [0.8, -1.2], bird: [0.7, -1], sun: [-0.3, -0.6], moon: [0, -0.5], cloud: [-0.5, -0.3], lightning: [-0.8, -0.3], rainbow: [-3, 0.6], mountain: [-3, 0.8], palm: [-1.5, 0.3], bridge: [-1.5, 0.4], castle: [-1, 0.4], fence: [-0.8, 0.3],
  house: [-0.2, 0.2], tree: [-0.4, 0.3], flower: [0.2, -0.1], water: [-1, 0.6], face: [-0.8, 0.8], cat: [-0.4, 0.4], dog: [-0.4, 0.2], guitar: [-0.5, 0.2], umbrella: [-0.3, 0], balloon: [0, -0.3], eye: [-0.3, 0.2],
}

const small = Float32Array.from(NAMES, (k) => SIZE[k]?.[0] ?? 0), large = Float32Array.from(NAMES, (k) => SIZE[k]?.[1] ?? 0)
const taste = Float32Array.from(NAMES, (k) => TASTE[k] ?? 0), place = Float32Array.from(NAMES, (k) => PLACE[k] ?? 0)
const colour = Object.fromEntries(Object.entries(COLOUR).map(([t, m]) => [t, Float32Array.from(NAMES, (k) => m[k] ?? 0)])) as Record<Exclude<Tone, 'none'>, Float32Array>

/** 0 at a, 1 at b, straight between. */
const share = (a: number, b: number, v: number) => Math.max(0, Math.min(1, (v - a) / (b - a)))

/** Something red, pink, yellow or purple on top of a green stalk. */
const petal = Float32Array.from(NAMES, (k) => ({ flower: 3, tree: -2.5, balloon: -2, cloud: -3, mushroom: -1, umbrella: -1 })[k] ?? 0)
function bloom(inks: Ink[], g: Group): boolean {
  if (inks.length < 2) return false
  let top = 0, stalk = 0
  for (const k of inks) {
    const t = k.neutral ? 'none' : toneOf(k.color)
    if (t === 'green') { if (k.geo.box[3] > g.box[1] + 0.8 * g.h) stalk++ } else if (t === 'red' || t === 'pink' || t === 'yellow' || t === 'orange' || t === 'purple' || t === 'blue') { if (k.geo.box[1] < g.box[1] + 0.35 * g.h && k.geo.diag > 0.25 * g.w) top++ }
  }
  return top > 0 && stalk > 0
}

function lean(inks: Ink[], g: Group): Float32Array {
  const out = Float32Array.from(taste)
  let all = 0
  for (const k of inks) all += k.geo.len + 1
  for (const k of inks) {
    const t = k.neutral ? 'none' : toneOf(k.color)
    if (t !== 'none') { const m = colour[t], w = (k.geo.len + 1) / all; for (let i = 0; i < out.length; i++) out[i]! += m[i]! * w }
  }
  // place only says something about things that leave room for others
  const room = share(560, 360, g.diag), up = Math.max(-1, Math.min(1, (0.46 - g.cy / BOARD_H) * 4)) * room, tiny = share(190, 80, g.diag), huge = share(480, 800, g.diag)
  for (let i = 0; i < out.length; i++) out[i]! += place[i]! * up + small[i]! * tiny + large[i]! * huge
  if (bloom(inks, g)) for (let i = 0; i < out.length; i++) out[i]! += petal[i]!
  return out
}

/** How likely the table takes these strokes for one of that kind: 0 when three others come first. */
export const thought = (look: Look, ...kinds: string[]) => Math.max(0, ...look.best.filter((b) => kinds.includes(b.kind)).map((b) => b.conf))
/**
 * A rule knows the parts of a thing, the table what thousands of doodles of it look like, and a name needs both. Where the table
 * gave less than this, the rules for these kinds were right 4 times in 60, on doodles kept aside.
 */
const LEAST: Record<string, number> = { fence: 0.5, umbrella: 0.3, rainbow: 0.3, tree: 0.2, mountain: 0.2, bridge: 0.08, mushroom: 0.05 }
export const unlikely = (kind: string, look: Look, least = LEAST[kind] ?? 0) => (kind === 'tree' ? thought(look, 'tree', 'conifer', 'palm') : thought(look, kind)) < least

const known = new WeakMap<Ink, Look[]>()

/** Looks are remembered with their last stroke: while a drawing grows, most of them are asked for again and again. */
export function lookAt(inks: Ink[]): Look {
  const key = inks[inks.length - 1]!
  let list = known.get(key)
  const hit = list?.find((l) => l.inks.length === inks.length && l.inks.every((k, i) => k === inks[i]))
  if (hit) return hit
  const look = new Look(inks.slice())
  if (!list) known.set(key, (list = []))
  list.push(look)
  return look
}
