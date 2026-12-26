/**
 * A word in his hand. Over the Labours of Hercules at Windsor he wrote what each group is, "questo e il secondo leone",
 * in a slanted italic. Here he writes down what he takes the doodle for.
 */
import type { SceneObject } from '../../types.ts'
import { curve } from '../../shapes.ts'
import { rng } from '../../color.ts'

/** Pen strokes of each letter: x to the right, y down, 1 is the height of an o, 0 the line it stands on; the last number is how far the hand moves on. */
const LETTERS: Record<string, [strokes: number[][], step: number]> = {
  a: [[[0.62, -0.92, 0.30, -1.0, 0.05, -0.58, 0.12, -0.06, 0.38, -0.08, 0.62, -0.62, 0.66, -0.98, 0.62, -0.2, 0.74, 0.0, 0.92, -0.16]], 0.90],
  b: [[[0.18, -2.0, 0.09, -0.9, 0.11, -0.1, 0.40, 0.0, 0.66, -0.4, 0.55, -0.94, 0.30, -0.88, 0.11, -0.55]], 0.80],
  c: [[[0.60, -0.84, 0.36, -1.0, 0.08, -0.6, 0.14, -0.12, 0.40, 0.0, 0.70, -0.2]], 0.70],
  d: [[[0.60, -0.9, 0.30, -1.0, 0.05, -0.55, 0.15, -0.05, 0.42, -0.1, 0.62, -0.7, 0.72, -2.0, 0.62, -0.3, 0.75, 0.0, 0.95, -0.16]], 0.92],
  e: [[[0.08, -0.46, 0.44, -0.58, 0.55, -0.88, 0.32, -1.0, 0.08, -0.6, 0.14, -0.1, 0.40, 0.0, 0.70, -0.2]], 0.70],
  f: [[[0.80, -1.86, 0.55, -2.05, 0.38, -1.5, 0.25, -0.3, 0.10, 0.75, -0.12, 0.9], [0.05, -1.0, 0.62, -1.02]], 0.58],
  g: [[[0.62, -0.9, 0.30, -1.0, 0.05, -0.6, 0.15, -0.1, 0.42, -0.15, 0.62, -0.75, 0.60, 0.3, 0.38, 0.85, 0.02, 0.72]], 0.84],
  h: [[[0.20, -2.0, 0.10, 0.0, 0.13, -0.55, 0.40, -1.0, 0.60, -0.8, 0.58, -0.2, 0.70, 0.0, 0.88, -0.14]], 0.88],
  i: [[[0.06, -0.82, 0.20, -1.0, 0.17, -0.2, 0.30, 0.0, 0.46, -0.14], [0.27, -1.42, 0.31, -1.34]], 0.42],
  l: [[[0.10, -1.62, 0.27, -2.0, 0.17, -0.3, 0.30, 0.0, 0.46, -0.14]], 0.42],
  m: [[[0.02, -0.84, 0.15, -1.0, 0.11, 0.0, 0.16, -0.6, 0.40, -1.0, 0.52, -0.75, 0.48, 0.0, 0.53, -0.6, 0.78, -1.0, 0.92, -0.75, 0.88, -0.15, 1.0, 0.0, 1.16, -0.14]], 1.15],
  n: [[[0.02, -0.84, 0.15, -1.0, 0.11, 0.0, 0.16, -0.6, 0.42, -1.0, 0.58, -0.75, 0.55, -0.15, 0.68, 0.0, 0.85, -0.14]], 0.84],
  o: [[[0.42, -1.0, 0.10, -0.7, 0.10, -0.15, 0.38, 0.0, 0.66, -0.35, 0.60, -0.86, 0.36, -1.0]], 0.74],
  p: [[[0.05, -0.82, 0.18, -1.0, 0.13, 0.0, 0.06, 0.98], [0.15, -0.58, 0.42, -1.0, 0.68, -0.7, 0.58, -0.1, 0.30, 0.02, 0.13, -0.16]], 0.78],
  q: [[[0.62, -0.9, 0.30, -1.0, 0.05, -0.6, 0.15, -0.1, 0.42, -0.15, 0.62, -0.75, 0.56, 0.98]], 0.76],
  r: [[[0.02, -0.82, 0.16, -1.0, 0.12, 0.0, 0.17, -0.6, 0.36, -0.98, 0.56, -0.9]], 0.54],
  s: [[[0.55, -0.85, 0.32, -1.0, 0.14, -0.78, 0.42, -0.45, 0.40, -0.08, 0.15, 0.0, 0.0, -0.16]], 0.56],
  t: [[[0.30, -1.5, 0.20, -0.25, 0.34, 0.0, 0.54, -0.14], [0.0, -0.98, 0.52, -1.02]], 0.50],
  u: [[[0.02, -0.82, 0.14, -1.0, 0.11, -0.2, 0.30, 0.0, 0.52, -0.3, 0.60, -1.0, 0.57, -0.2, 0.70, 0.0, 0.87, -0.14]], 0.86],
  v: [[[0.0, -0.84, 0.12, -1.0, 0.24, -0.08, 0.30, 0.0, 0.55, -0.55, 0.52, -1.02]], 0.62],
  z: [[[0.05, -0.95, 0.50, -0.98, 0.05, -0.02, 0.30, 0.02, 0.60, -0.06]], 0.62],
}

/** What he calls things. The snowman is from life: he built one for Piero de' Medici in January 1494. */
const NAMES: Partial<Record<string, string>> = {
  house: 'questa e una casa', castle: 'questo e un castello', bridge: 'questo e un ponte', tree: 'questo e un albero', conifer: 'questo e un abete', palm: 'questa e una palma', flower: 'questo e un fiore', mushroom: 'questo e un fungo',
  mountain: 'questo e il monte', hill: 'questo e il colle', boat: 'questa e una barca', fish: 'questo e un pesce', bird: 'questo e un uccello', butterfly: 'questa e una farfalla', cat: 'questo e il gatto', dog: 'questo e il cane',
  figure: 'questa e una figura', face: 'questo e un volto', eye: 'questo e un occhio', hand: 'questa e la mano', heart: 'questo e il cuore', car: 'questo e un carro', bicycle: 'questo ha due ruote', airplane: 'questo vola',
  umbrella: 'questo e per la pioggia', guitar: 'questo e un liuto', bottle: 'questo e il vino', glass: 'questo e il vino', apple: 'questa e una mela', vase: 'questo e un vaso', balloon: 'questo sale in cielo', snowman: 'questo e un uomo di neve',
}

/** The words for a thing, or nothing if he could not say what it is. */
export const wordsFor = (o: SceneObject | undefined, people = 1): string => (o && o.conf > 0.5 ? (o.kind === 'figure' && people > 1 ? (people > 2 ? 'questa e la famiglia' : 'questi sono in due') : NAMES[o.kind] ?? '') : '')

/** How much room the words need, for an o one unit high. */
export const roomFor = (words: string) => [...words].reduce((w, l) => w + (l === ' ' ? 0.62 : LETTERS[l]?.[1] ?? 0) + 0.10, 0)

/** The strokes of the pen, first letter at (x, y) on the line, `h` the height of an o. No two letters come out alike. */
export function write(words: string, x: number, y: number, h: number, seed: number): Float32Array[] {
  const rnd = rng(seed * 17 + 3), out: Float32Array[] = []
  let at = 0
  for (const l of words) {
    const g = LETTERS[l]
    if (!g) { at += 0.72; continue }
    const k = 0.92 + 0.16 * rnd(), lift = 0.07 * (rnd() - 0.5), lean = 0.26 + 0.07 * (rnd() - 0.5)
    for (const s of g[0]) { const q: number[] = []; for (let i = 0; i < s.length; i += 2) { const u = at + s[i]! + 0.035 * (rnd() - 0.5), v = s[i + 1]! * k + lift; q.push(x + (u - v * lean) * h, y + (v - 0.028 * u) * h) } out.push(curve(q, false, 4)) }
    at += g[1] * (0.97 + 0.10 * rnd()) + 0.10
  }
  return out
}
