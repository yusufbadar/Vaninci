/**
 * His paints. The role tables and the blue and analytic formulas are the researcher's (docs/research/picasso.md,
 * sections 2 and 3): hex values measured on the canvases, day and night.
 */
import type { RGB } from '../../types.ts'
import type { Look, Role } from '../../style.ts'
import { chroma, fromLab, hex, hue, lightness, mix, shade, toLab } from './colour.ts'

export type ModeId = 'cubist' | 'blue' | 'analytic' | 'line'

const CUBIST: Record<Role, [string, string]> = {
  skyHigh:['#3d7aca','#182266'], skyLow:['#8fbada','#3d5f8a'], cloud:['#ecf0e7','#989daf'], cloudShade:['#b7a3dc','#4a4a7c'], sun:['#f2c230','#e8a53a'], sunGlow:['#e6545a','#b8434c'],
  moon:['#ecf0e7','#f1ecd2'], moonGlow:['#8fbada','#8fbada'], star:['#f2c230','#f6d45a'], ground:['#ceac6c','#533327'], groundFar:['#937b41','#3b4f4b'], grass:['#4f9a5c','#1f4f46'],
  hill:['#789d8b','#2c5560'], hillFar:['#3d5f8a','#4a4a7c'], mountain:['#6f66a8','#3a4470'], snow:['#ecf0e7','#b9c3dc'], path:['#e0ab9b','#86606a'], sand:['#e3c684','#7e6a4c'],
  water:['#5894b3','#1f4a78'], waterLight:['#8fbada','#5894b3'], waterDeep:['#3d5f8a','#182266'], foliage:['#2f8a5b','#1c5149'], foliageLight:['#9cc08a','#4d8a6a'], foliageDark:['#2f3f25','#15332f'],
  trunk:['#533327','#2f1f1c'], stem:['#345738','#15332f'], petal:['#e6545a','#b8434c'], petalAlt:['#dac9dd','#7a6cb0'], pollen:['#f2c230','#e0ad2c'], fruit:['#e6545a','#a83c44'],
  mushroom:['#e6545a','#a83c44'], wall:['#ecf0e7','#8f93b5'], wallShade:['#9a80c9','#4a4a7c'], roof:['#e6545a','#963f3e'], door:['#3d7aca','#1f3f78'], window:['#3d5f8a','#182266'],
  windowLit:['#f2c230','#f6d45a'], stone:['#989daf','#51587a'], brick:['#924f30','#5c3226'], wood:['#ae7d35','#6b4a26'], metal:['#959992','#4b515c'], hull:['#b62a11','#7a2418'],
  sail:['#ecf0e7','#a9b0cc'], mast:['#533327','#2f1f1c'], skin:['#f0c9a0','#c09a7c'], skinShade:['#5894b3','#3d5f8a'], cheek:['#e6545a','#b8434c'], lip:['#b62a11','#8c2a1e'],
  eyeWhite:['#ecf0e7','#d5d9dd'], iris:['#3d7aca','#5894b3'], pupil:['#1e1a17','#100e0e'], hair:['#1e1a17','#12121c'], cloth:['#3d7aca','#1f3f78'], clothAlt:['#e6545a','#963f3e'],
  fur:['#cba33f','#7e5f2c'], furShade:['#533327','#2f1f1c'], fish:['#f0a040','#a85a2c'], wing:['#b7a3dc','#7a6cb0'], heart:['#e6545a','#b8434c'], wallpaper:['#789d8b','#2c5560'],
  wallpaperAlt:['#dac9dd','#5a4f7a'], table:['#ceac6c','#6b4a26'], tableEdge:['#533327','#2f1f1c'], vase:['#3d7aca','#1f3f78'], shadow:['#1e1a17','#100e0e'], formA:['#e6545a','#a83c44'],
  formB:['#f2c230','#c2962c'], formC:['#3d7aca','#1f4a90'], formD:['#b7a3dc','#6f66a8'], formE:['#789d8b','#2c5f56'], formF:['#e0ab9b','#8e6470'], contour:['#1e1a17','#0e0d10'],
  paper:['#d3cac4','#4a4a60'],
}
const BLUE: Record<Role, [string, string]> = {
  skyHigh:['#205e6a','#0f2e3b'], skyLow:['#5b7d7a','#1e3c4f'], cloud:['#819688','#2d4e56'], cloudShade:['#3f636d','#1f3d4c'], sun:['#c9cfae','#9fae98'], sunGlow:['#809485','#507677'],
  moon:['#cfd8c4','#cfd8c4'], moonGlow:['#67847c','#5b7d7a'], star:['#9dc1bc','#9dc1bc'], ground:['#2d4e56','#233034'], groundFar:['#26575c','#25363c'], grass:['#43666a','#25363c'],
  hill:['#1c4c53','#0f3745'], hillFar:['#316367','#1f3d4c'], mountain:['#395b60','#1e3c4f'], snow:['#9dc1bc','#67847c'], path:['#67847c','#395b60'], sand:['#809485','#464b3e'],
  water:['#1e3c4f','#0d2b38'], waterLight:['#43666a','#2d4e56'], waterDeep:['#0f2e3b','#0d1c22'], foliage:['#12424d','#0f3745'], foliageLight:['#497373','#26575c'], foliageDark:['#0f2e3b','#0d1c22'],
  trunk:['#39433c','#20272d'], stem:['#334544','#20282c'], petal:['#8f7f86','#5d5a68'], petalAlt:['#9dc1bc','#5b7d7a'], pollen:['#b7ac78','#7d7a5c'], fruit:['#7a6a55','#4a463e'],
  mushroom:['#809485','#507677'], wall:['#67847c','#395b60'], wallShade:['#395b60','#1f3d4c'], roof:['#1e3c4f','#0d2b38'], door:['#0f2e3b','#0d1c22'], window:['#0d2b38','#0d1c22'],
  windowLit:['#b7ac78','#c9b877'], stone:['#497373','#2d4e56'], brick:['#5a5f58','#383f40'], wood:['#464b3e','#2b302c'], metal:['#5b7d7a','#395b60'], hull:['#20272d','#101418'],
  sail:['#819688','#5b7d7a'], mast:['#39433c','#20272d'], skin:['#809485','#507771'], skinShade:['#5c7670','#2d4e56'], cheek:['#8a8a80','#5f6e6c'], lip:['#6a5f68','#4a4853'],
  eyeWhite:['#92b7b2','#67847c'], iris:['#12424d','#0d2b38'], pupil:['#101418','#0b0e11'], hair:['#101418','#0b0e11'], cloth:['#214855','#0f2e3b'], clothAlt:['#083648','#0d1c22'],
  fur:['#39433c','#2b302c'], furShade:['#20272d','#101418'], fish:['#5b7d7a','#395b60'], wing:['#819688','#497373'], heart:['#7d5a62','#54424c'], wallpaper:['#26575c','#12424d'],
  wallpaperAlt:['#1c4c53','#0f3745'], table:['#39433c','#233034'], tableEdge:['#20272d','#0d1c22'], vase:['#5b7d7a','#395b60'], shadow:['#0d1c22','#0b1216'], formA:['#205e6a','#12424d'],
  formB:['#809485','#507771'], formC:['#1e3c4f','#0d2b38'], formD:['#464b3e','#2b302c'], formE:['#5b7d7a','#395b60'], formF:['#9dc1bc','#67847c'], contour:['#0d1c22','#0b0e11'],
  paper:['#395b60','#20282c'],
}
const ANALYTIC: Record<Role, [string, string]> = {
  skyHigh:['#978f85','#4a4336'], skyLow:['#cfc5b4','#736c60'], cloud:['#e7e0d2','#aaa092'], cloudShade:['#847e73','#5f584b'], sun:['#d09347','#b39265'], sunGlow:['#c9af8a','#947a55'],
  moon:['#e7e0d2','#cfc5b4'], moonGlow:['#aaa092','#847e73'], star:['#cfc5b4','#cfc5b4'], ground:['#b39265','#6b6154'], groundFar:['#b3a38f','#7c7466'], grass:['#919079','#565b48'],
  hill:['#908470','#57493b'], hillFar:['#b3a197','#5f6062'], mountain:['#847e73','#4a4336'], snow:['#e7dfcf','#aaa092'], path:['#cab191','#847e73'], sand:['#c4a277','#7c7466'],
  water:['#736c60','#4a4336'], waterLight:['#aaa092','#736c60'], waterDeep:['#5f6062','#3b3d41'], foliage:['#4f6d65','#2f433e'], foliageLight:['#96937d','#5f6a58'], foliageDark:['#345738','#2f3f25'],
  trunk:['#785c44','#4a3a2c'], stem:['#706650','#453f33'], petal:['#c8a072','#8e7250'], petalAlt:['#cfc5b4','#978f85'], pollen:['#d09347','#9a6f3c'], fruit:['#ba7e4d','#7c5636'],
  mushroom:['#b3a197','#6f665e'], wall:['#c9af8a','#7c7466'], wallShade:['#5e5750','#3f3a33'], roof:['#85603f','#54402f'], door:['#4a4336','#2a2520'], window:['#5f6062','#33353a'],
  windowLit:['#d09347','#d09347'], stone:['#aaa092','#6b6154'], brick:['#946e44','#5c4630'], wood:['#a8855a','#6a5339'], metal:['#94918d','#5f6062'], hull:['#785c44','#4a3a2c'],
  sail:['#e7e0d2','#aaa092'], mast:['#57493b','#362e24'], skin:['#cfc5b4','#978f85'], skinShade:['#847e73','#4a4336'], cheek:['#c8a072','#8e7250'], lip:['#946e44','#5c4630'],
  eyeWhite:['#e7e0d2','#bbb1a1'], iris:['#5f584b','#362e24'], pupil:['#191412','#191412'], hair:['#4a4336','#2a2520'], cloth:['#94918d','#5f6062'], clothAlt:['#a79782','#6b6154'],
  fur:['#785c44','#4a3a2c'], furShade:['#4a4336','#2f281f'], fish:['#cfc5b4','#847e73'], wing:['#bbb1a1','#7c7466'], heart:['#975021','#5f3a22'], wallpaper:['#aaa092','#5f584b'],
  wallpaperAlt:['#978f85','#4a4336'], table:['#b5956c','#6b6154'], tableEdge:['#57493b','#362e24'], vase:['#785c44','#4a3a2c'], shadow:['#362e24','#191412'], formA:['#c4a277','#7c7466'],
  formB:['#94918d','#5f6062'], formC:['#e7e0d2','#aaa092'], formD:['#785c44','#4a3a2c'], formE:['#b39265','#6b6154'], formF:['#736c60','#4a4336'], contour:['#362e24','#191412'],
  paper:['#bbb1a1','#5f584b'],
}

const TABLES: Record<ModeId, Record<Role, [string, string]>> = { cubist: CUBIST, blue: BLUE, analytic: ANALYTIC, line: CUBIST }

/* ------------------------------------------------------------------ colours in families */

/** The steps one coloured thing is cut into, and the colour of a shape that crosses it. */
export interface Ladder { light: RGB; main: RGB; dark: RGB; partner: RGB }

/** hue, then light / main / dark / partner. Reds beside sage, greens beside pink, blues beside sand (research, section 3). */
const HUES: [number, string, string, string, string][] = [
  [5, '#efc3c4', '#d98f9b', '#a4525f', '#3b4f4b'], // pink
  [24, '#ee8f86', '#d8423f', '#8c2b2a', '#7d9f8d'], // red
  [36, '#eda083', '#c9482a', '#7d2c1a', '#8fbada'], // vermilion
  [56, '#f2b87c', '#df7a32', '#97491f', '#8fbada'], // orange
  [88, '#f6df8c', '#ecbd36', '#b0842c', '#9b93b4'], // yellow
  [120, '#d3d692', '#a3ad45', '#5f6a2c', '#dac9dd'], // olive
  [152, '#a9c79a', '#3f8c5c', '#274b3a', '#e0ab9b'], // green
  [196, '#a6cfcb', '#3d8c92', '#1f4c55', '#e8b48c'], // teal
  [232, '#a9d0e0', '#569bba', '#2a5470', '#ceac6c'], // sky
  [257, '#8fbada', '#3a72c0', '#1c2b66', '#ceac6c'], // blue
  [296, '#cfc1e6', '#8d75bd', '#46366f', '#d6b83c'], // violet
  [335, '#e3bfdc', '#b877ab', '#6c3a66', '#cbb14a'], // magenta
  [365, '#efc3c4', '#d98f9b', '#a4525f', '#3b4f4b'],
]
export const BLACK = hex('#1f1b18'), CREAM = hex('#ece9dd'), WHITE = hex('#f1efe6'), UMBER = hex('#45291e'), LILAC_GREY = hex('#9d9fb4')

/** Between two neighbours on the wheel, for one of the four steps. */
function step(h: number, k: 1 | 2 | 3 | 4): RGB {
  let i = 0
  if (h < 5) h += 360
  while (i < HUES.length - 2 && HUES[i + 1]![0] < h) i++
  const a = HUES[i]!, b = HUES[i + 1]!
  return mix(hex(a[k]), hex(b[k]), Math.min(1, Math.max(0, (h - a[0]) / (b[0] - a[0]))))
}

/** Which steps go with a colour. The colour itself stays main, so what the visitor picked is what they see. */
export function ladder(c: RGB): Ladder {
  const [L] = toLab(c), C = chroma(c), h = hue(c)
  if (C < 0.045) {
    if (L > 0.82) return { light: WHITE, main: c, dark: LILAC_GREY, partner: hex('#3a72c0') } // white is shaded with lilac grey, never beige
    if (L < 0.33) return { light: hex('#4a4f52'), main: c, dark: hex('#0f0f10'), partner: CREAM }
    return { light: shade(c, 0.17), main: c, dark: shade(c, -0.22), partner: hex('#d8423f') }
  }
  const main = step(h, 2), by = (k: 1 | 3): RGB => { const a = toLab(step(h, k)), m = toLab(main), x = toLab(c); return fromLab([Math.min(0.94, Math.max(0.16, x[0] + (a[0] - m[0]) * (k === 1 && x[0] > 0.8 ? 0.5 : 1))), x[1] + (a[1] - m[1]), x[2] + (a[2] - m[2])]) }
  return { light: by(1), main: c, dark: by(3), partner: step(h, 4) }
}

/* ------------------------------------------------------------------ the three looks */

/** A crayon colour pulled onto his paints: same hue, nearly the same lightness, no more neon. */
function tintCubist(c: RGB): RGB {
  const [L] = toLab(c), C = chroma(c)
  if (C < 0.03) return L > 0.88 ? CREAM : L < 0.3 ? BLACK : fromLab([L, 0.002, -0.006])
  const pig = step(hue(c), 2), pale = Math.min(1, C / 0.09)
  return shade(mix(c, mix(shade(c, 0), pig, pale), 0.8), (L - lightness(pig)) * 0.45 * pale)
}
/** Blue Period: everything seen through one evening, but warm things stay a little warm. */
function tintBlue(c: RGB): RGB {
  const l = toLab(c)
  return capped([0.10 + 0.68 * l[0], 0.30 * l[1] - 0.029, 0.30 * l[2] - 0.021], 0.07)
}
/** Analytic: the box holds earths and greys only, but a red stays an Indian red, a blue a slate, a green an olive. */
function tintAnalytic(c: RGB): RGB {
  const l = toLab(c), h = hue(c), C = chroma(c)
  if (C < 0.03) return fromLab([0.20 + 0.70 * l[0], 0.004, 0.018])
  const most = h > 12 && h < 52 ? 0.112 : h >= 52 && h < 105 ? 0.092 : h >= 105 && h < 190 ? 0.052 : 0.042, k = (most * (1 - Math.exp(-C / 0.09))) / C
  return fromLab([0.22 + 0.56 * l[0], k * l[1] + 0.003, k * l[2] + 0.012])
}
const capped = (l: [number, number, number], most: number): RGB => { const c = Math.hypot(l[1], l[2]), k = c > most ? most / c : 1; return fromLab([l[0], l[1] * k, l[2] * k]) }

const looks = new Map<string, Look>()
export function lookOf(mode: string): Look {
  // a published drawing may carry any word here; what is no mode of ours is painted in the first one
  const id = (Object.hasOwn(TABLES, mode) ? mode : 'cubist') as ModeId, table = TABLES[id]
  let l = looks.get(id)
  if (l) return l
  l = {
    role: (r, night) => { const [a, b] = table[r] ?? table.stone; return night <= 0 ? hex(a) : night >= 1 ? hex(b) : mix(hex(a), hex(b), night) },
    tint: id === 'blue' ? tintBlue : id === 'analytic' ? tintAnalytic : tintCubist,
    contour: (c, night) => {
      const ink = hex(table.contour[night > 0.5 ? 1 : 0])
      if (id === 'blue') return mix(ink, c, 0.15)
      if (id === 'analytic') return mix(ink, c, 0.25)
      return lightness(c) < 0.35 ? CREAM : ink
    },
  }
  looks.set(id, l)
  return l
}
