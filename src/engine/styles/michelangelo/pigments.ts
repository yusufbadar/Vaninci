/** His paintbox. Hexes measured on the scans unless docs/research/michelangelo.md marks them as judgement. */
import type { RGB } from '../../types.ts'
import type { Look, Role } from '../../style.ts'
import type { Age } from '../../objects/plain.ts'
import type { Pelt } from '../../objects/animals.ts'
import { chroma, fromLab, hex, hue, mix, toLab } from '../../color.ts'

export type ModeId = 'fresco' | 'chalk' | 'marble'

/** [fresco day, fresco night, chalk day, chalk night, marble]. In marble a colour only names a finish; night is the lamp's business. */
type Row = [string, string, string, string, string]
const BOX: Record<Role, Row> = {
  skyHigh: ['#b3c0c9', '#343b57', '#d7ba95', '#ba785a', '#b1a59d'], skyLow: ['#e3dbc4', '#77798a', '#d7ba95', '#cd9270', '#b1a59d'], cloud: ['#ebe4dc', '#a7a1a6', '#d7ba95', '#d6b08b', '#c8bfb8'],
  cloudShade: ['#b9aeb0', '#4f4c5c', '#d6aa86', '#c48565', '#9b8e88'], sun: ['#d99057', '#d99057', '#d7ba95', '#d7ba95', '#ded8d3'], sunGlow: ['#ecae72', '#b76339', '#d7b590', '#d6a782', '#c8bfb8'],
  moon: ['#cfbabc', '#e6ddd0', '#d7ba95', '#d7ba95', '#ded8d3'], moonGlow: ['#a48f8f', '#a48f8f', '#d7b28d', '#d6aa86', '#c8bfb8'], star: ['#e6c36a', '#e6c36a', '#d7ba95', '#d7ba95', '#ded8d3'],
  ground: ['#88734a', '#463a24', '#d6a581', '#c68868', '#b1a59d'], groundFar: ['#9a9a72', '#4c4f3c', '#d7b28d', '#cd9371', '#b1a59d'], grass: ['#6b8251', '#304429', '#d5a07c', '#c38464', '#c8bfb8'],
  hill: ['#92a262', '#465531', '#d6a581', '#c68868', '#c8bfb8'], hillFar: ['#748a98', '#344657', '#d7b28d', '#cd9371', '#b1a59d'], mountain: ['#637b8c', '#2b3e51', '#d6a883', '#c78a69', '#b1a59d'],
  snow: ['#e8e0c6', '#75746e', '#d7ba95', '#d7b28d', '#e9e5e0'], path: ['#bfb69f', '#605e57', '#d7b590', '#ce9573', '#c8bfb8'], sand: ['#d5ccb7', '#6c6966', '#d7b48f', '#cd9472', '#c8bfb8'],
  water: ['#93a19c', '#3f4c58', '#d6aa86', '#c98c6b', '#c8bfb8'], waterLight: ['#d5d6c8', '#9fa8ad', '#d7ba95', '#d6ad88', '#ded8d3'], waterDeep: ['#637b8c', '#252c3c', '#cd9270', '#be7d5f', '#9b8e88'],
  foliage: ['#6b8251', '#304429', '#c78a6a', '#bb795b', '#c8bfb8'], foliageLight: ['#92a262', '#465531', '#d6a581', '#c68868', '#c8bfb8'], foliageDark: ['#474f40', '#202721', '#af6b50', '#a66149', '#9b8e88'],
  trunk: ['#6c592f', '#372c14', '#c08061', '#b67256', '#c8bfb8'], stem: ['#577347', '#253c23', '#c48565', '#b97759', '#c8bfb8'], petal: ['#deb6bf', '#745c6c', '#d6ad88', '#ca8e6d', '#ded8d3'],
  petalAlt: ['#e1a47e', '#785242', '#d09875', '#c08061', '#d7cfca'], pollen: ['#dd9b3e', '#774d14', '#b77457', '#ad684f', '#c8bfb8'], fruit: ['#b65a13', '#652700', '#c38364', '#b87558', '#ded8d3'],
  mushroom: ['#a44332', '#5b1815', '#c78a6a', '#bb795b', '#ded8d3'], wall: ['#c18342', '#6c6c60', '#d7b590', '#cd9371', '#c8bfb8'], wallShade: ['#7c4c1e', '#59543c', '#b37254', '#a7624a', '#9b8e88'],
  roof: ['#c98a43', '#5c1b00', '#b87557', '#ac6a50', '#c1b7b0'], door: ['#6c592f', '#372c14', '#ae6b52', '#9c5841', '#9b8e88'], window: ['#40301c', '#20160b', '#8b4532', '#823f2d', '#4b392c'],
  windowLit: ['#f0bd54', '#f0bd54', '#d6b08b', '#d7ba95', '#ded8d3'], stone: ['#c4be99', '#636253', '#d2a07b', '#c48363', '#b1a59d'], brick: ['#b2633a', '#612d19', '#c88c6b', '#bc7a5c', '#c1b7b0'],
  wood: ['#7c6239', '#40301a', '#c78a6a', '#bb795b', '#c8bfb8'], metal: ['#71421a', '#3c1e07', '#bc7b5d', '#b26e53', '#d7cfca'], hull: ['#8d3816', '#4e1404', '#c38364', '#b87558', '#c8bfb8'],
  sail: ['#e8e1d6', '#757478', '#d7b590', '#ce9573', '#ded8d3'], mast: ['#5a412b', '#2e1e14', '#bc7b5d', '#b26e53', '#c8bfb8'], skin: ['#c49a6f', '#6d5743', '#d6b08b', '#cb916f', '#ded8d3'],
  skinShade: ['#796233', '#3e3116', '#bc7b5d', '#b26e53', '#9b8e88'], cheek: ['#d39a78', '#714d3f', '#d5a07c', '#c38464', '#ded8d3'], lip: ['#b4644a', '#622d24', '#c08061', '#b67256', '#d7cfca'],
  eyeWhite: ['#d9d1bc', '#6e6c68', '#d7ba95', '#d6ad88', '#ded8d3'], iris: ['#596b66', '#273639', '#bc7b5d', '#b26e53', '#c8bfb8'], pupil: ['#2a211a', '#14100e', '#994f36', '#94492f', '#4b392c'],
  hair: ['#a87a35', '#593c14', '#c38364', '#b87558', '#c8bfb8'], cloth: ['#c47415', '#6b3700', '#d09875', '#c08061', '#d7cfca'], clothAlt: ['#89995e', '#41502f', '#c48565', '#b97759', '#c8bfb8'],
  fur: ['#955f3e', '#502d1d', '#c78a6a', '#bb795b', '#c8bfb8'], furShade: ['#56321f', '#2d150c', '#b26f53', '#a9644b', '#9b8e88'], fish: ['#9facc2', '#4c5870', '#d29b77', '#c18162', '#ded8d3'],
  wing: ['#d2c8c7', '#6a6770', '#d5a07c', '#c38464', '#d7cfca'], heart: ['#a44332', '#5b1815', '#be7c5e', '#b36f54', '#ded8d3'], wallpaper: ['#cec7a5', '#68675a', '#d7ba95', '#d5a07c', '#b1a59d'],
  wallpaperAlt: ['#b0a474', '#59543c', '#d7b28d', '#ce9573', '#a89c94'], table: ['#c3bc98', '#626152', '#d6a782', '#c78968', '#c8bfb8'], tableEdge: ['#8a7a4a', '#463e24', '#c38364', '#b87558', '#9b8e88'],
  vase: ['#b49961', '#5d4e30', '#d09875', '#c08061', '#ded8d3'], shadow: ['#56452a', '#2b2113', '#c08061', '#b67256', '#6b5951'], formA: ['#c47415', '#6b3700', '#d5a07c', '#c38464', '#ded8d3'],
  formB: ['#89995e', '#41502f', '#cd9270', '#be7d5f', '#d7cfca'], formC: ['#9e646f', '#552f3d', '#c48565', '#b97759', '#c8bfb8'], formD: ['#5d6a8f', '#2a3454', '#be7c5e', '#b36f54', '#c1b7b0'],
  formE: ['#dd9b3e', '#774d14', '#d6a782', '#c78968', '#ded8d3'], formF: ['#ae9e9b', '#585057', '#d09875', '#c08061', '#c8bfb8'], contour: ['#40301c', '#1d1613', '#994f36', '#94492f', '#4b392c'],
  paper: ['#d6ceb8', '#6c6b66', '#d7ba95', '#d7ba95', '#b1a59d'],
}

/** OKLCH hue of a crayon -> the pigment he had for it (section 3, read again off the scans made after the cleaning) */
const STOPS: [number, RGB][] = ([[0, '#c07f88'], [25, '#ad3d2b'], [45, '#b95d33'], [62, '#c8741f'], [80, '#d8942f'], [105, '#e0a63f'], [122, '#9aa04f'], [142, '#5f8046'], [175, '#4f7c68'], [225, '#5f7c92'], [264, '#44579a'], [295, '#705a86'], [328, '#8d4a5f'], [360, '#c07f88']] as [number, string][]).map(([h, c]) => [h, hex(c)])

function pigment(c: RGB): RGB {
  const l = toLab(c), C = chroma(c), h = hue(c)
  if (C < 0.03) return hex(l[0] > 0.85 ? '#d6d0af' : l[0] < 0.3 ? '#40301c' : '#74848b')
  let own: RGB
  if (h > 35 && h < 90 && l[0] < 0.6) own = hex('#7c5c34') // brown
  else {
    let i = 0
    while (i < STOPS.length - 2 && STOPS[i + 1]![0] < h) i++
    const a = STOPS[i]!, b = STOPS[i + 1]!
    own = mix(a[1], b[1], (h - a[0]) / (b[0] - a[0]))
  }
  const p = toLab(own), a = l[1] + (p[1] - l[1]) * 0.7, b = l[2] + (p[2] - l[2]) * 0.7
  const cap = Math.min(1, (h > 345 || h < 115 ? 0.15 : 0.115) / (Math.hypot(a, b) || 1))
  return fromLab([p[0] + 0.45 * (l[0] - p[0]), a * cap, b * cap])
}

/** OKLCH hue of a crayon -> the coloured marble that comes nearest, as in the Medici chapels: pale and deep variety. Lapis is for blues no quarry has. */
const QUARRY: [number, RGB, RGB][] = ([[0, '#dda3a0', '#96303f'], [28, '#dc9181', '#a5362a'], [50, '#dc9c66', '#b75f27'], [72, '#e0ae62', '#c07d2c'], [92, '#ecc873', '#d9a02f'], [115, '#cfc777', '#a8a03f'], [138, '#93b57f', '#4a7a45'], [158, '#8ab394', '#2f6b4c'], [195, '#8fb7b5', '#2f6f72'], [235, '#a2bcd2', '#35689b'], [264, '#a3b3d6', '#304f98'], [295, '#b3a4cc', '#64488f'], [328, '#cf9fbf', '#8d3f74'], [360, '#dda3a0', '#96303f']] as [number, string, string][]).map(([h, a, b]) => [h, hex(a), hex(b)])
/** A pencil line leaves the stone white; black paint is black Belgian, grey is bardiglio. */
export function quarry(c: RGB): RGB {
  const l = toLab(c), C = chroma(c), h = hue(c)
  if (C < 0.03) return hex(l[0] < 0.42 ? '#2b2a2d' : l[0] < 0.78 ? '#8b8f97' : '#e6e3e1')
  if (h > 32 && h < 92 && l[0] < 0.55) return mix(hex('#6b4124'), hex('#93592c'), Math.max(0, (l[0] - 0.32) / 0.23)) // brown: onyx
  let i = 0
  while (i < QUARRY.length - 2 && QUARRY[i + 1]![0] < h) i++
  const a = QUARRY[i]!, b = QUARRY[i + 1]!, t = (h - a[0]) / (b[0] - a[0]), pale = Math.min(1, Math.max(0, (l[0] - 0.62) / 0.2)) * Math.min(1, Math.max(0, 1.75 - C / 0.11))
  return mix(mix(a[2], b[2], t), mix(a[1], b[1], t), pale)
}

/** Red chalk is one colour from bare paper to full pressure; d is the pressure. Black is dark, but a coloured crayon becomes only a tone: he had to keep the paper for the light. */
const CHALK = ['#d7ba95', '#d5a07c', '#c48565', '#b77457', '#a7624a', '#94492f'].map((c) => hex(c))
export function chalk(d: number): RGB { const t = Math.min(0.9999, Math.max(0, d)) * 5, i = Math.floor(t); return mix(CHALK[i]!, CHALK[i + 1]!, t - i) }

const lookFor = (mode: ModeId): Look & Age & Pelt => {
  const k = mode === 'fresco' ? 0 : mode === 'chalk' ? 2 : 4
  const role = (r: Role, night: number): RGB => { const row = BOX[r]; if (mode === 'marble') return hex(row[4]); return night <= 0 ? hex(row[k]!) : night >= 1 ? hex(row[k + 1]!) : mix(hex(row[k]!), hex(row[k + 1]!), night) }
  return {
    role,
    tint: mode === 'fresco' ? pigment
      : mode === 'chalk' ? (c) => { const d = (0.805 - toLab(c)[0]) / 0.31; return chalk(chroma(c) > 0.05 ? 0.10 + 0.42 * d : d) }
        : quarry,
    contour: (c, night) => (mode === 'fresco' ? mix(role('contour', night), c, 0.18) : role('contour', night)),
    handmade: true, // boards, spokes and canvas: he knew no engine
    unspotted: true,
  }
}
const LOOKS: Record<ModeId, Look> = { fresco: lookFor('fresco'), chalk: lookFor('chalk'), marble: lookFor('marble') }
/** A drawing may name a manner he does not have; then it is painted in his first. */
export const modeOf = (mode: string): ModeId => (Object.hasOwn(LOOKS, mode) ? (mode as ModeId) : 'marble')
export const lookOf = (mode: string): Look => LOOKS[modeOf(mode)]
