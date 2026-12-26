/** Leonardo's paintbox: every colour is measured or built in docs/research/leonardo.md. */
import type { Age } from '../../objects/plain.ts'
import { chroma, fromLab, hex, hue, lightness, mix, toLab } from '../../color.ts'
import type { Look, Role } from '../../style.ts'
import type { RGB } from '../../types.ts'

type Table = Record<Role, string>

const NOTEBOOK_DAY: Table = {
  skyHigh: '#dfd6c4', skyLow: '#e8decb', cloud: '#efe6d4', cloudShade: '#cfc3ae', sun: '#dbc08a', sunGlow: '#ead3a2', moon: '#f1e8d6', moonGlow: '#d9d2c0', star: '#f4ecdb', ground: '#d9c6a5', groundFar: '#e1d5bf',
  grass: '#b9b79e', hill: '#d3bc9b', hillFar: '#dfd2bd', mountain: '#c7b391', snow: '#f3ecdf', path: '#e6d9c2', sand: '#deceaf', water: '#9fb0ac', waterLight: '#c9c9ba', waterDeep: '#618b97', foliage: '#a9a883',
  foliageLight: '#c6c19d', foliageDark: '#7d8466', trunk: '#a1875e', stem: '#8d8a63', petal: '#e7c3ab', petalAlt: '#dbc08a', pollen: '#cfa45f', fruit: '#c6764d', mushroom: '#cdaf8a', wall: '#e6d8c1', wallShade: '#cbb591',
  roof: '#dfb795', door: '#a1875e', window: '#b9ab8f', windowLit: '#ead3a2', stone: '#d2c6b1', brick: '#cf9a78', wood: '#bba27c', metal: '#b1aa9a', hull: '#a98a60', sail: '#efe5d2', mast: '#846a42', skin: '#ecd9c2',
  skinShade: '#d3ad8a', cheek: '#e3ab8a', lip: '#c9805c', eyeWhite: '#f1e8d8', iris: '#8a774f', pupil: '#3a2907', hair: '#b08a5a', cloth: '#d8c9ad', clothAlt: '#c79b7d', fur: '#cbb088', furShade: '#a1875e', fish: '#b4b6a6',
  wing: '#d9cdb4', heart: '#c6764d', wallpaper: '#e3d8c4', wallpaperAlt: '#d9ccb3', table: '#d0b78f', tableEdge: '#a98d63', vase: '#cfb99a', shadow: '#b39c78', formA: '#deceaf', formB: '#d3bc9b', formC: '#b9b79e',
  formD: '#c9c4ae', formE: '#e7c3ab', formF: '#cbb591', contour: '#4a3513', paper: '#e6dcc8',
}
const NOTEBOOK_NIGHT: Table = {
  skyHigh: '#8b7d63', skyLow: '#b5a688', cloud: '#cfc3aa', cloudShade: '#9c8d72', sun: '#e3c489', sunGlow: '#cdb27f', moon: '#f6eedd', moonGlow: '#cbbd9f', star: '#fbf4e5', ground: '#a99673', groundFar: '#b8a988',
  grass: '#8f8a68', hill: '#a38e6a', hillFar: '#ae9f80', mountain: '#978361', snow: '#ddd3bf', path: '#c2b293', sand: '#b8a680', water: '#7d8c89', waterLight: '#c9c7b5', waterDeep: '#456a78', foliage: '#7c7a58',
  foliageLight: '#9b9670', foliageDark: '#565a43', trunk: '#7a6440', stem: '#6d6a49', petal: '#c79f88', petalAlt: '#b89d68', pollen: '#a97f43', fruit: '#a05a37', mushroom: '#a58a68', wall: '#bfae8f', wallShade: '#937e5c',
  roof: '#9c6848', door: '#725832', window: '#6e6146', windowLit: '#f0d291', stone: '#a89b84', brick: '#a2714f', wood: '#8f764d', metal: '#888072', hull: '#7b6240', sail: '#cfc3aa', mast: '#5f4a27', skin: '#d3bd9f',
  skinShade: '#a98462', cheek: '#bf8768', lip: '#a2603f', eyeWhite: '#e3d8c3', iris: '#604d26', pupil: '#2a1c05', hair: '#7f613a', cloth: '#ae9d7e', clothAlt: '#9a7156', fur: '#9d8460', furShade: '#725832', fish: '#8b9085',
  wing: '#b3a588', heart: '#a8562d', wallpaper: '#b5a688', wallpaperAlt: '#a69675', table: '#a38a62', tableEdge: '#7a6440', vase: '#a18c6b', shadow: '#6f5c3b', formA: '#b8a680', formB: '#a38e6a', formC: '#8f8f74',
  formD: '#9d9a85', formE: '#bb9681', formF: '#937e5c', contour: '#2e2006', paper: '#cfc2a8',
}
const SFUMATO_DAY: Table = {
  skyHigh: '#708b67', skyLow: '#b2b377', cloud: '#cdc4a4', cloudShade: '#7f8b75', sun: '#fbe7ab', sunGlow: '#e8ce90', moon: '#ebe5cf', moonGlow: '#97a38c', star: '#f2ebd1', ground: '#825934', groundFar: '#797654',
  grass: '#4e502c', hill: '#504e28', hillFar: '#5c735d', mountain: '#416c5d', snow: '#b8c1b1', path: '#a07844', sand: '#b2935e', water: '#547262', waterLight: '#9da37b', waterDeep: '#173d38', foliage: '#3e4020',
  foliageLight: '#6e6b42', foliageDark: '#23200b', trunk: '#482f19', stem: '#464423', petal: '#d9b69b', petalAlt: '#caa468', pollen: '#d9b165', fruit: '#b25630', mushroom: '#b0936f', wall: '#bca884', wallShade: '#755f43',
  roof: '#8f5033', door: '#533520', window: '#312718', windowLit: '#eac582', stone: '#8f856e', brick: '#93573b', wood: '#6a4b2f', metal: '#666457', hull: '#513622', sail: '#d3c2a0', mast: '#46301d', skin: '#e2c387',
  skinShade: '#795030', cheek: '#c59366', lip: '#9b5c3b', eyeWhite: '#c8bd9d', iris: '#4a321b', pupil: '#160d07', hair: '#492e1b', cloth: '#333f26', clothAlt: '#995425', fur: '#806343', furShade: '#3f2717', fish: '#6f867d',
  wing: '#9fa188', heart: '#9f4325', wallpaper: '#342d1c', wallpaperAlt: '#282112', table: '#563c26', tableEdge: '#2c1b0f', vase: '#868162', shadow: '#1a0f06', formA: '#cbad76', formB: '#5d6849', formC: '#69887c',
  formD: '#99542e', formE: '#c9bd9a', formF: '#553d25', contour: '#27160a', paper: '#dfc896',
}
const SFUMATO_NIGHT: Table = {
  skyHigh: '#051c1f', skyLow: '#2d4331', cloud: '#48513f', cloudShade: '#14231b', sun: '#fbe7ab', sunGlow: '#a28048', moon: '#efe8ce', moonGlow: '#60674e', star: '#e9debd', ground: '#442505', groundFar: '#39381d',
  grass: '#232507', hill: '#282c13', hillFar: '#283f33', mountain: '#274240', snow: '#565d50', path: '#533506', sand: '#5b4317', water: '#283f35', waterLight: '#666d53', waterDeep: '#082925', foliage: '#1b1d04',
  foliageLight: '#343210', foliageDark: '#0f0c01', trunk: '#251202', stem: '#211f04', petal: '#6e5440', petalAlt: '#684b19', pollen: '#70510c', fruit: '#611c00', mushroom: '#594328', wall: '#5e4f33', wallShade: '#3b2a14',
  roof: '#4d1d04', door: '#2b1404', window: '#171004', windowLit: '#edbb6a', stone: '#463e2d', brick: '#4f220a', wood: '#371f08', metal: '#302e24', hull: '#291505', sail: '#685c42', mast: '#241204', skin: '#caa468',
  skinShade: '#44250e', cheek: '#99683f', lip: '#723d22', eyeWhite: '#918567', iris: '#261402', pupil: '#090401', hair: '#261103', cloth: '#141d09', clothAlt: '#512000', fur: '#422b12', furShade: '#200e03', fish: '#2f413a',
  wing: '#4c4d3a', heart: '#570f00', wallpaper: '#140f05', wallpaperAlt: '#0b0601', table: '#2c1906', tableEdge: '#160802', vase: '#413d25', shadow: '#070201', formA: '#675024', formB: '#293219', formC: '#2a4239',
  formD: '#531e00', formE: '#635a3f', formF: '#2b1906', contour: '#0e0501', paper: '#927d57',
}
/** The same country under a younger varnish: as Saint Anne looks since her cleaning, and as Ginevra does. Sampled on both. */
const CLEANED: Partial<Table>[] = [{}, {
  skyHigh: '#8c9ea4', skyLow: '#d2cfb8', hillFar: '#a4aaa3', mountain: '#7e8780', water: '#9ba59f', waterLight: '#cfccb6', waterDeep: '#535f62', hill: '#837a52', grass: '#574e28', ground: '#84552a', path: '#b18847',
  foliageDark: '#2c1d0e', stone: '#b3a888', shadow: '#1c120a', sunGlow: '#e0d2ac',
}, {
  skyHigh: '#8fabb6', skyLow: '#b9c6c2', hillFar: '#8cb0bc', mountain: '#4f7c8e', water: '#7c9da6', waterLight: '#bccdcb', waterDeep: '#2c4f5a', hill: '#74632f', grass: '#4f4316', ground: '#653f14', path: '#a37a36',
  foliageDark: '#2a1807', stone: '#a89e80', shadow: '#150e05', sunGlow: '#d3d4ba',
}]
/** What a role looks like in a picture of this age: 0 under honey, 1 and 2 cleaned. By night they all look alike. */
export function aged(look: Look, age: number, r: Role, night: number): RGB { const c = CLEANED[age]?.[r]; return c ? mix(hex(c), look.role(r, night), Math.min(1, night)) : look.role(r, night) }

const SILVER_DAY: Table = {
  skyHigh: '#768f99', skyLow: '#879ea7', cloud: '#c9c6ba', cloudShade: '#6a838d', sun: '#e9e6db', sunGlow: '#a7b9c0', moon: '#edeade', moonGlow: '#9cb0b8', star: '#f3f0e4', ground: '#6d8690', groundFar: '#8098a2',
  grass: '#67808a', hill: '#708993', hillFar: '#839ba4', mountain: '#95aab2', snow: '#e3e0d4', path: '#8aa1aa', sand: '#8ea4ac', water: '#708993', waterLight: '#d2cfc4', waterDeep: '#566f78', foliage: '#5f7881',
  foliageLight: '#9cb0b8', foliageDark: '#435b64', trunk: '#516972', stem: '#59727b', petal: '#d2cfc4', petalAlt: '#a7b9c0', pollen: '#d9d6ca', fruit: '#6a838d', mushroom: '#a0b3ba', wall: '#bcb9ae', wallShade: '#627b84',
  roof: '#657d87', door: '#4e666f', window: '#546c75', windowLit: '#e6e3d7', stone: '#92a7af', brick: '#6d8690', wood: '#627b84', metal: '#839ba4', hull: '#546c75', sail: '#d9d6ca', mast: '#435b64', skin: '#c5c3b7',
  skinShade: '#657d87', cheek: '#8ea4ac', lip: '#5f7881', eyeWhite: '#dfdcd1', iris: '#435b64', pupil: '#193038', hair: '#59727b', cloth: '#92a7af', clothAlt: '#67808a', fur: '#738c96', furShade: '#516972', fish: '#99adb5',
  wing: '#c2bfb4', heart: '#5f7881', wallpaper: '#7c969f', wallpaperAlt: '#738c96', table: '#6d8690', tableEdge: '#566f78', vase: '#99adb5', shadow: '#4b636c', formA: '#a0b3ba', formB: '#6a838d', formC: '#8aa1aa',
  formD: '#5f7881', formE: '#c2bfb4', formF: '#768f99', contour: '#3b3730', paper: '#7c969f',
}
const SILVER_NIGHT: Table = {
  skyHigh: '#445c64', skyLow: '#4f656d', cloud: '#817e74', cloudShade: '#3c545c', sun: '#e9e6db', sunGlow: '#67777d', moon: '#edeade', moonGlow: '#5f7178', star: '#f3f0e4', ground: '#3e565e', groundFar: '#4a626a',
  grass: '#3a525a', hill: '#405860', hillFar: '#4d636c', mountain: '#5a6d74', snow: '#b7b4a9', path: '#52676f', sand: '#546971', water: '#405860', waterLight: '#88857a', waterDeep: '#2f464e', foliage: '#344c54',
  foliageLight: '#5f7178', foliageDark: '#223941', trunk: '#2b424a', stem: '#304850', petal: '#88857a', petalAlt: '#67777d', pollen: '#8c897f', fruit: '#3c545c', mushroom: '#61737a', wall: '#79766c', wallShade: '#364e56',
  roof: '#385058', door: '#294048', window: '#2d444c', windowLit: '#e6e3d7', stone: '#576b73', brick: '#3e565e', wood: '#364e56', metal: '#4d636c', hull: '#2d444c', sail: '#8c897f', mast: '#223941', skin: '#7f7c72',
  skinShade: '#385058', cheek: '#546971', lip: '#344c54', eyeWhite: '#908e83', iris: '#223941', pupil: '#051c23', hair: '#304850', cloth: '#576b73', clothAlt: '#3a525a', fur: '#425a62', furShade: '#2b424a', fish: '#5c6f76',
  wing: '#7d7a70', heart: '#344c54', wallpaper: '#486068', wallpaperAlt: '#425a62', table: '#3e565e', tableEdge: '#2f464e', vase: '#5c6f76', shadow: '#273e46', formA: '#61737a', formB: '#3c545c', formC: '#52676f',
  formD: '#344c54', formE: '#7d7a70', formF: '#445c64', contour: '#181611', paper: '#486068',
}

/** hue in OKLab degrees, then the pigment thin, normal and thick: his own reds, greens and blues, not the crayon's */
type Crayon = [hue: number, light: string, mid: string, deep: string]
const PEN_WASH: Crayon[] = [
  [5, '#f0cdb8', '#e0a98c', '#b5643b'], [28, '#e79b74', '#c6764d', '#96451c'], [58, '#e9b98a', '#cf9460', '#9a5f30'], [98, '#ead3a2', '#dbc08a', '#bd9f68'],
  [145, '#b9b79e', '#8d9279', '#62756b'], [195, '#93a69c', '#6d867f', '#4a6a6b'], [255, '#618b97', '#4d7989', '#386b8a'], [310, '#b9a3a0', '#8f7476', '#5f474c'],
]
const OIL: Crayon[] = [
  [5, '#e6c0a0', '#c9946c', '#7b4d23'], [28, '#dd6730', '#ae471c', '#6c2b0d'], [58, '#e79f43', '#d28835', '#884f22'], [98, '#f1c96b', '#d9b04f', '#9c741e'],
  [145, '#868859', '#586137', '#242406'], [195, '#8aa79a', '#5f8078', '#2f5550'], [255, '#96b6d7', '#83a2c4', '#5b7587'], [310, '#8f7a80', '#5f4a52', '#33262c'],
]
/** brown, and white - grey - black */
const EARTH = { pen: ['#d3bc9b', '#a1875e', '#725832'], oil: ['#a17640', '#8f6234', '#592806'] }
const GREYS = { pen: ['#f1e8d6', '#8a867d', '#604d26'], oil: ['#eee6cb', '#81959b', '#1a1816'] }

const ramp = (three: readonly string[], L: number): RGB => {
  const [a, b, c] = three.map(hex) as [RGB, RGB, RGB]
  return L > 0.66 ? mix(b, a, Math.min(1, (L - 0.66) / 0.24)) : mix(b, c, Math.min(1, (0.66 - L) / 0.34))
}
const step = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) }

/** The pigment nearest to a crayon, with something of the crayon's own hue left in it. */
function pigment(c: RGB, oil: boolean): RGB {
  const L = lightness(c), C = chroma(c), h = hue(c), set = oil ? OIL : PEN_WASH, kind = oil ? 'oil' : 'pen'
  const grey = ramp(GREYS[kind], L * 1.02 - 0.02)
  if (C < 0.02) return grey
  let i = set.findIndex((s) => s[0] > h)
  if (i < 0) i = 0
  const b = set[i]!, a = set[(i + set.length - 1) % set.length]!, span = (b[0] - a[0] + 360) % 360, t = step(0, 1, ((h - a[0] + 360) % 360) / span)
  let p = mix(ramp(a.slice(1) as string[], L), ramp(b.slice(1) as string[], L), t)
  // a dull orange is a brown
  const brown = step(0.135, 0.085, C) * step(20, 40, h) * step(110, 92, h)
  if (brown > 0) p = mix(p, ramp(EARTH[kind], L), brown)
  const want = toLab(p), own = toLab(c), k = 0.3 * Math.min(1, (oil ? 0.13 : 0.1) / C)
  return mix(grey, fromLab([want[0], want[1] * 0.75 + own[1] * k, want[2] * 0.75 + own[2] * k]), step(0.02, 0.06, C))
}

const tables: Record<string, [Table, Table]> = { notebook: [NOTEBOOK_DAY, NOTEBOOK_NIGHT], sfumato: [SFUMATO_DAY, SFUMATO_NIGHT], silverpoint: [SILVER_DAY, SILVER_NIGHT] }

const metals = new WeakSet<Look>()
/** Is this the paintbox of the metal point? */
export const isMetal = (look: Look) => metals.has(look)

/** What is built is built as in his day: boards, spokes and canvas. */
export function lookOf(mode: string): Look & Age {
  const [day, dark] = tables[mode] ?? tables.notebook!
  const known = new Map<string, RGB>()
  const role = (r: Role, night: number): RGB => {
    const k = Math.round(Math.min(1, Math.max(0, night)) * 16), key = r + k
    let c = known.get(key)
    if (!c) known.set(key, (c = k === 0 ? hex(day[r]) : k === 16 ? hex(dark[r]) : mix(hex(day[r]), hex(dark[r]), k / 16)))
    return c
  }
  if (mode === 'silverpoint') { const look: Look & Age = {
    handmade: true, role,
    // metal has no colour: what the visitor chose is a breath of dry chalk
    tint: (c) => { const [L, a, b] = toLab(c); return fromLab([0.46 + 0.42 * L, a * 0.55, b * 0.55]) },
    contour: (_c, night) => role('contour', night),
  }; metals.add(look); return look }
  if (mode === 'sfumato') return {
    handmade: true, role,
    tint: (c) => pigment(c, true),
    // no outline anywhere: this only darkens an eyelid or the parting of the lips
    contour: (c) => { const [L, a, b] = toLab(c); return fromLab([L * 0.5, a * 0.8, b * 0.8]) },
  }
  return { handmade: true, role, tint: (c) => pigment(c, false), contour: (_c, night) => role('contour', night) }
}
