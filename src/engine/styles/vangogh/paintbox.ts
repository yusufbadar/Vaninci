/**
 * Van Gogh's paintbox. Every hex comes from docs/research/vangogh.md: cluster averages measured on scans, lifted
 * a little because raking light in the finish darkens them again.
 */
import { chroma, deltaE, hex, hue, lch, lightness, mix, shade, toLab } from '../../color.ts'
import type { Look, Role } from '../../style.ts'
import type { RGB } from '../../types.ts'

export type ModeId = 'saintremy' | 'arles' | 'reed'

type Box = Record<Role, string>

const REMY_DAY: Box = {
  skyHigh: '#4a7bab', skyLow: '#93bbb3', cloud: '#e3e4d4', cloudShade: '#a5b1d2', sun: '#f0d552', sunGlow: '#e2c04a', moon: '#dcbf38', moonGlow: '#d5dba4', star: '#e9dfa0',
  ground: '#b8952e', groundFar: '#8a9a48', grass: '#74893c', hill: '#5f7f86', hillFar: '#8aa0b0', mountain: '#56748f', snow: '#e4e6da', path: '#b39668', sand: '#d3bd82',
  water: '#4583ab', waterLight: '#a9cbbd', waterDeep: '#24508a', foliage: '#4f7556', foliageLight: '#93b088', foliageDark: '#1f3a2f', trunk: '#6a5a40', stem: '#6f9a3e',
  petal: '#e0b52e', petalAlt: '#4f62a8', pollen: '#7d5a1c', fruit: '#c8702c', mushroom: '#bf4a2e',
  wall: '#e0cf8c', wallShade: '#9aa582', roof: '#c07a3c', door: '#2d6b47', window: '#2b4a5c', windowLit: '#f0cf4e', stone: '#a9a58a', brick: '#b0603a', wood: '#94703e', metal: '#7d93a0',
  hull: '#b5482c', sail: '#e8dfc0', mast: '#5c4a30', skin: '#d3c288', skinShade: '#98995a', cheek: '#c9875a', lip: '#ac4a35', eyeWhite: '#d5dbbd', iris: '#4f8a7c', pupil: '#1c2f33', hair: '#a9702f',
  cloth: '#2f527c', clothAlt: '#8fab9c', fur: '#b98339', furShade: '#6f5030', fish: '#c9a14a', wing: '#d8a93c', heart: '#bf3f2c',
  wallpaper: '#8fb3a5', wallpaperAlt: '#b9d6c5', table: '#c8a432', tableEdge: '#8f7a22', vase: '#cfae3e', shadow: '#3c5573',
  formA: '#dcb83a', formB: '#cc7a35', formC: '#4a78ac', formD: '#6fa078', formE: '#cdd594', formF: '#6a6ba3', contour: '#2a4565', paper: '#cdb68a',
}
const REMY_NIGHT: Box = {
  skyHigh: '#28468f', skyLow: '#6f9aab', cloud: '#a9b8a6', cloudShade: '#5f7f96', sun: '#dcb83a', sunGlow: '#c99a2c', moon: '#dcbc34', moonGlow: '#cdd68f', star: '#e9dfa0',
  ground: '#213f56', groundFar: '#2a4a78', grass: '#3f6648', hill: '#2c4c88', hillFar: '#4f739c', mountain: '#27406f', snow: '#9fb3c4', path: '#8a8672', sand: '#8f8a68',
  water: '#23508a', waterLight: '#e0e6b4', waterDeep: '#122f5c', foliage: '#3f5a62', foliageLight: '#869c9a', foliageDark: '#1b2326', trunk: '#3a3026', stem: '#4b6a45',
  petal: '#d9b545', petalAlt: '#5a6fb5', pollen: '#5e4a22', fruit: '#b8602e', mushroom: '#a8452f',
  wall: '#7e8f96', wallShade: '#3f4f63', roof: '#8a5a40', door: '#20324a', window: '#e6c33f', windowLit: '#f2cf45', stone: '#6b7980', brick: '#7f4a38', wood: '#5d4c38', metal: '#5c7486',
  hull: '#6f3a30', sail: '#b9bfae', mast: '#2b2a28', skin: '#b9a574', skinShade: '#5f7a66', cheek: '#b07a4c', lip: '#8f4a3c', eyeWhite: '#b7c2a8', iris: '#3f7570', pupil: '#10202a', hair: '#8a5a2c',
  cloth: '#27406a', clothAlt: '#5f8088', fur: '#8c673a', furShade: '#46403a', fish: '#a58a4c', wing: '#b08f45', heart: '#9f3a30',
  wallpaper: '#3f6a80', wallpaperAlt: '#6a97a0', table: '#97862c', tableEdge: '#5a5226', vase: '#a98f35', shadow: '#141c33',
  formA: '#cfae38', formB: '#b0642e', formC: '#33539a', formD: '#4f7a68', formE: '#a9b57c', formF: '#4a4c86', contour: '#0f1930', paper: '#b39c72',
}
const ARLES_DAY: Partial<Box> = {
  skyHigh: '#1a5f8c', skyLow: '#5f9cba', sun: '#f4e27a', sunGlow: '#e0a93a', ground: '#c9b06a', path: '#c2a968', wall: '#e3c983', wallShade: '#bccb98', roof: '#c8743a', door: '#1f7a45',
  wallpaper: '#f3e98c', wallpaperAlt: '#e6dc81', table: '#c4a22b', contour: '#8a5a34',
}
const ARLES_NIGHT: Partial<Box> = {
  skyHigh: '#3a64a0', skyLow: '#4a77b2', star: '#e6e2c8', windowLit: '#e88f2c', window: '#e88f2c', wall: '#d6c962', wallShade: '#79836e', path: '#8d8a7c', ground: '#a97f48', contour: '#1c2838',
}

const BOXES: Record<ModeId, [day: Box, night: Box]> = {
  saintremy: [REMY_DAY, REMY_NIGHT],
  arles: [{ ...REMY_DAY, ...ARLES_DAY }, { ...REMY_NIGHT, ...ARLES_NIGHT }],
  reed: [REMY_DAY, REMY_NIGHT],
}

/** Crayon hue in OKLab degrees -> the tube he would squeeze (research, section 3, mid column). */
const TUBES: [hue: number, tube: RGB][] = ([[0, '#c9808a'], [28, '#bf402b'], [55, '#d07f2e'], [98, '#e0b93a'], [118, '#a9ad3c'], [143, '#5f8f56'], [175, '#3f8f7a'], [225, '#4a8aa8'], [262, '#3f6ba6'], [300, '#6a66a4'], [335, '#a8688f'], [360, '#c9808a']] as const).map(([h, c]) => [h, hex(c)])

const mixed = new WeakMap<RGB, RGB>()
/** Keep the crayon's hue recognisable, move it onto a tube colour. A full sheet asks for the same strokes again at every look. */
export function tint(c: RGB): RGB {
  let t = mixed.get(c)
  if (!t) mixed.set(c, (t = squeeze(c)))
  return [...t]
}
function squeeze(c: RGB): RGB {
  const l = toLab(c), C = chroma(c), h = hue(c)
  if (C < 0.035) {
    if (l[0] > 0.9) return hex('#e4e2cf')
    if (l[0] < 0.3) return hex('#1c2a44')
    return lch(0.3 + l[0] * 0.52, 0.03, 215) // his greys are green-blue
  }
  let i = 0
  while (i < TUBES.length - 2 && TUBES[i + 1]![0] < h) i++
  const a = TUBES[i]!, b = TUBES[i + 1]!, tube = mix(a[1], b[1], (h - a[0]) / (b[0] - a[0]))
  // light and dark crayons stay lighter and darker than the tube; pastel stays paler
  const pale = Math.min(1, Math.max(0, (l[0] - 0.62) / 0.3)) * Math.min(1, Math.max(0, (0.13 - C) / 0.09))
  return shade(mix(mix(c, tube, 0.72), hex('#e6e0c4'), pale * 0.45), (l[0] - lightness(tube)) * 0.4)
}

/**
 * What stands behind a head, a vase or a loose shape is the other half of the pair: blue-green behind sunflowers,
 * yellow behind irises (research, section 3). The wall that stands off best from the first two colours the visitor
 * picks up wins; later colours change nothing, so the picture settles early.
 */
type Wall = { pair: [string, string]; likes: number }
const WALLS: Record<ModeId, Wall[]> = {
  saintremy: [{ pair: ['#8fb3a5', '#b9d6c5'], likes: 0.05 }, { pair: ['#d2ad3a', '#e6cd70'], likes: 0 }],
  arles: [{ pair: ['#f2e286', '#e9d679'], likes: 0.04 }, { pair: ['#8fc4ae', '#c3ddb2'], likes: 0 }],
  reed: [],
}
/** Behind a sitter: the deep blue of the self-portrait of 1889, the one yellow of L'Arlesienne, the one mint of La Mousme. */
const DEEP: Wall = { pair: ['#17486a', '#40789a'], likes: 0.10 }, YELLOW: Wall = { pair: ['#e6c544', '#efd464'], likes: 0 }, MINT: Wall = { pair: ['#aad5bc', '#bfe2cb'], likes: 0 }

export interface Sitter { person: boolean; skin: RGB }

export function wallFor(mode: ModeId, mood: string, colors: RGB[], night: number, sitters: Sitter[] = []): [RGB, RGB] | null {
  if (sitters.length && mode !== 'reed') {
    const off = (w: Wall) => { const m = mix(hex(w.pair[0]), hex(w.pair[1]), 0.5); return w.likes + Math.min(...sitters.map((s) => deltaE(s.skin, m))) }
    const golden = colors.some((c) => chroma(c) > 0.07 && Math.abs(hue(c) - 92) < 28), wall = mode === 'arles' ? (sitters.some((s) => (s.person ? golden : chroma(s.skin) > 0.085)) ? MINT : YELLOW) : [DEEP, ...WALLS.saintremy].reduce((a, b) => (off(b) > off(a) ? b : a))
    return wall.pair.map((h) => shade(hex(h), (mode === 'arles' ? -0.24 : -0.10) * night)) as [RGB, RGB]
  }
  const own: RGB[] = []
  for (const c of colors) if (chroma(c) > 0.04 && own.length < 2 && own.every((o) => Math.abs(((hue(o) - hue(c) + 540) % 360) - 180) > 40)) own.push(c)
  const walls = WALLS[mode], score = (w: (typeof walls)[number]) => w.likes + Math.min(1, ...own.map((c) => deltaE(tint(c), mix(hex(w.pair[0]), hex(w.pair[1]), 0.5)))), best = mode === 'arles' && mood === 'portrait' ? walls[1] : own.length ? [...walls].sort((a, b) => score(b) - score(a))[0] : walls[0]
  if (!best) return null
  // a loose shape has nothing else to lean on, so its wall may be a stronger colour
  const deep = mood === 'abstract' && best === walls[0] && mode === 'saintremy' ? 0.055 : 0
  return best.pair.map((h) => shade(hex(h), -0.24 * night - deep, deep ? 1.25 : 1)) as [RGB, RGB]
}

/**
 * No painter has the same weather for a year. Each drawing has its own day outside Saint-Rémy, sky and land together:
 * the two ends of the sky, the six tubes of its strokes, grass and corn. Measured (k-means on museum scans): Green
 * Wheat Fields of May 1890, the Reaper of September 1889, Olive Trees and Two Poplars of that autumn. July, the first,
 * is the paint box itself.
 */
export interface Day { sky: [string, string]; tubes: string[]; land: [grass: string, corn: string] }
export const JULY: Day = { sky: [REMY_DAY.skyHigh, REMY_DAY.skyLow], tubes: ['#2a5aa0', '#a6c2dc', '#efecd9', '#8f9fd2', '#e9e29c', '#b3a6a8'], land: [REMY_DAY.grass, REMY_DAY.ground] }
export const MAY: Day = { sky: ['#7fbdb4', '#c9dccb'], tubes: ['#66aaa9', '#bfdcd4', '#f0eee0', '#a9bfe0', '#e8e7bf', '#b7b5d4'], land: ['#529057', '#83a657'] }
export const REAPER: Day = { sky: ['#bdd197', '#d3d492'], tubes: ['#afd1a0', '#ccd594', '#dcd7a5', '#b9cca8', '#e2d476', '#e1c272'] /* one lightness, .835: only the hue goes from stroke to stroke, his sky there is calm */, land: ['#b39f42', '#d2a83e'] }
export const AUTUMN: Day = { sky: ['#3a7fb2', '#a9c3bb'], tubes: ['#1f5f9a', '#9cc0c6', '#e6e0c6', '#8fa3bd', '#e2d59c', '#b79a86'], land: ['#7f8a4c', '#a27a49'] }
/** Rain or lightning was drawn: the air of Wheatfield with Crows, July 1890. Lightness 0.26 to 0.64 at hue 254, near black above; its clouds are pale and green, hue 200; corn at hue 95. */
export const STORM: Day = { sky: ['#2a558c', '#5585b9'], tubes: ['#15304f', '#7199ba', '#9dbfbe', '#54809a', '#86abba', '#11253d'], land: ['#74803a', '#bfa32b'] }
/** The dark and the light of a cloud under that sky, and of the one that rains. */
export const HEAVY = { cloud: ['#4f7a92', '#a3c3c0'], rain: ['#1d3450', '#5b7f95'], fall: ['#5480a6', '#7fa6b9'] } as const
/** Arles lays the air on flat, so there the top itself has to be black. */
export const FLAT_STORM: [string, string] = ['#1b3a63', '#4f80b2']
/** The two ends of an ordinary sky in each manner. */
export const FAIR: Record<ModeId, [string, string]> = { saintremy: JULY.sky, arles: [ARLES_DAY.skyHigh!, ARLES_DAY.skyLow!], reed: JULY.sky }
/** Which day it is follows from the drawing; the reaper's needs a sun. */
export const dayFor = (luck: number, sun: boolean): Day => (luck < 0.40 ? JULY : luck < 0.64 ? MAY : luck < 0.82 ? AUTUMN : sun ? REAPER : JULY)

/** A colour that lay between two tubes, carried over to two others; whatever set it apart from the first pair goes along. */
export function carry(from: readonly [RGB, RGB], to: readonly [RGB, RGB], keep = 1): (c: RGB) => [number, number, number] {
  const a = toLab(from[0]), b = toLab(from[1]), a1 = toLab(to[0]), b1 = toLab(to[1]), d = b.map((v, i) => v - a[i]!), dd = d.reduce((n, v) => n + v * v, 1e-6)
  return (c) => {
    const l = toLab(c), t = Math.min(1.3, Math.max(-0.3, l.reduce((n, v, i) => n + (v - a[i]!) * d[i]!, 0) / dd))
    return l.map((v, i) => a1[i]! + (b1[i]! - a1[i]!) * t + (v - a[i]! - d[i]! * t) * keep) as [number, number, number]
  }
}

const cache = new Map<string, RGB>()

export function lookOf(mode: ModeId): Look {
  const [day, night] = BOXES[mode]
  return {
    role(r, n) {
      const key = `${mode}:${r}:${n}`
      let c = cache.get(key)
      if (!c) { if (cache.size > 4000) cache.clear(); cache.set(key, (c = mix(hex(day[r]), hex(night[r]), n))) }
      return c
    },
    tint,
    /** ultramarine with a little of the thing itself: never black, never grey */
    contour(c, n) {
      const base = mix(hex(mode === 'arles' ? '#3a3f4c' : '#1e3557'), hex('#0f1930'), n), l = toLab(c)
      // warm things in Arles get a red-brown edge, leaves a dark green one
      const warm = l[2] > 0.06 && l[1] > -0.02, leaf = l[1] < -0.04 && l[2] > 0
      const own = warm && mode === 'arles' ? hex('#7a4526') : leaf ? hex('#16332f') : base
      return mix(own, c, 0.1)
    },
  }
}
