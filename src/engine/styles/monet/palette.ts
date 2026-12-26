/** His paintbox. Hexes marked M in docs/research/monet.md section 4 were measured on the canvases. */
import { chroma, hex, hue, lch, lightness, mix, shade, toLab } from '../../color.ts'
import type { Habits } from '../../compose.ts'
import type { Look, Role } from '../../style.ts'
import type { RGB } from '../../types.ts'

export type Mode = 'giverny' | 'sunrise' | 'haystack'
type Box = Record<Role, string>

/** roles in the order they are written below, so that a paintbox reads like a list of tubes */
const ROLES: Role[] = [
  'skyHigh', 'skyLow', 'cloud', 'cloudShade', 'sun', 'sunGlow', 'moon', 'moonGlow', 'star',
  'ground', 'groundFar', 'grass', 'hill', 'hillFar', 'mountain', 'snow', 'path', 'sand',
  'water', 'waterLight', 'waterDeep',
  'foliage', 'foliageLight', 'foliageDark', 'trunk', 'stem', 'petal', 'petalAlt', 'pollen', 'fruit', 'mushroom',
  'wall', 'wallShade', 'roof', 'door', 'window', 'windowLit', 'stone', 'brick', 'wood', 'metal',
  'hull', 'sail', 'mast', 'skin', 'skinShade', 'cheek', 'lip', 'eyeWhite', 'iris', 'pupil', 'hair', 'cloth', 'clothAlt',
  'fur', 'furShade', 'fish', 'wing', 'heart', 'wallpaper', 'wallpaperAlt', 'table', 'tableEdge', 'vase', 'shadow',
  'formA', 'formB', 'formC', 'formD', 'formE', 'formF', 'contour', 'paper',
]
const box = (s: string): Box => { const c = s.trim().split(/\s+/); return Object.fromEntries(ROLES.map((r, i) => [r, '#' + c[i]!])) as Box }

const BOXES: Record<Mode, { day: Box; night: Box }> = {
  giverny: {
    day: box(`
      76a1c1 b3cbd0 e2d9c0 aabfc4 f3e3a0 ecd9b0 ece6cf c3cbd0 ece6cf
      8fa25f 9da06a 7c9359 8a9f93 abbcc6 93a5ba cad1ce c6b58e d2c4a0
      4b7e9e 8fb0bb 365f75
      587e59 acb979 2e4336 7a6a70 5e7953 e3c0bd a07fae e0c04e c4543f c98a6e
      d0b194 9b93a8 b07a63 6f8f8a 5f7fa6 f0cf86 cbc5b1 b08167 8c756f 8fa3b5
      b05e3c d3cbb5 b98f58 d4ab8e 9a7a86 c07f78 b25a52 c9c8d2 5f7190 3c4560 7c6248 7d93b8 e0dccb
      ae9069 7a6a62 c98c66 c9a2b4 c4543f 8bb1b5 9ca7cd a06a5e 8c6674 6b84a8 4f6496
      d9b25f c4694f 5f8fbe 7fa068 d8a3a6 8a7fb5 4a5578 e6dfce`),
    // "effet du soir": blue-violet dusk, h 265-285, never black
    night: box(`
      34406f 6a7ba6 8e97b8 56618c e6a069 c98a74 efe6c4 a9b0b8 e8e2c0
      3f5a55 4b6377 3d5f4f 3c5270 55688f 46597f 8893b3 6b6f85 7f7f8a
      2f4a75 7f93b5 1f2f57
      2b4a4a 56786a 182b38 3b3a4c 37594d b9b3cf 8f4a5e b89a4e 8a3f43 9a5652
      7d84a6 4f5a82 6d4b5f 2c3f63 e6b35a f2c46a 66708f 6f4a55 544a56 66799a
      2f3c55 98a0bd 3f3c4b a98a86 5f5f80 a5686c 8f4c55 a9b0c6 3d5478 1c2440 47404f 4a5f93 7a7fa8
      6f6068 3f4060 8a7a8f 9a92b8 94414e 4a5f80 6a7a98 6a6c86 454a66 4f6a95 1f2a50
      a08c5a 8a4a4e 4a6ba3 4f7363 9a7f95 66609a 1f2748 4a5270`),
  },
  sunrise: {
    day: box(`
      a98f7c 7d8688 b08873 748280 ca634b a9876e cdc3a3 9aa09a cdc3a3
      697d77 728588 647b75 627e7e 76858e 6f838c a3aba6 8f8a78 9a8c7c
      818c75 8a9888 466051
      527772 738972 263d30 3f5247 466051 b98a80 a96a58 b9894e ca634b b5694f
      87908a 5f7a76 7a6f68 4c6255 5c7c84 d98a55 7b8783 8d7163 4c5a50 70898a
      233f38 9aa094 3f5f62 a98a78 66706c b5745f a85a48 a3a89f 41605f 233f38 5a4c40 3f5f62 87908a
      907e68 5f534b b5745f a98f7c ca634b 7d8688 a98f7c 6b7c7a 4c5c5e 5c7c84 3a5a55
      b08a64 c0634b 5f8288 6c8470 b08a80 77829a 2f4a46 a89f8d`),
    // his early moonlit harbours: slate and one cream light
    night: box(`
      2b3a56 4a5a72 6d7c93 1e2a44 c9734f 7a6468 e3dabb 8f9490 cfc8ad
      26304a 37435c 2a3b4c 2f3c59 475272 3a4869 8a92ac 5a5d6b 62606a
      2c3f5c a9b2b0 1a2742
      2a333d 4b5860 171a26 23242f 33403f 8f8a9c 6f4a52 a98a55 8f4a41 7f504a
      5a6073 393f52 3b3a48 23283a d9a35e efbd6e 4f5566 4d414b 2f2d38 5f6a7c
      15151e 7c8294 23242f 8a7670 474a5f 84585a 74444a 8a90a3 33405a 14151f 23242f 3a4560 6a7083
      4c4750 2b2d3d 6f6672 77788c 8f443f 36394c 4d4f5f 474e64 25242f 4a5a78 14151f
      8f7a55 8a4b45 465f7c 4a6058 85707a 5a5880 12131c 3a3c48`),
  },
  haystack: {
    day: box(`
      cc9656 c4786a d9b08a 838091 f0b45e dd9a56 ded3c4 a89aa8 e5d9b8
      9c8fa9 86859c 8f8aa5 928fa3 7382a5 6f7fa6 a595a9 8893b3 a98f8f
      7b86b0 c49a8c 4c66a1
      5e6a80 8b8a9c 3e4668 5a4a55 5f6a72 d7b2b4 c07461 cf9651 b4553f b8624c
      b08f8c 6f7299 9aa3c4 5d5461 5c6c9c f0b45e 8f8598 8a5a52 664d4c 7c86a6
      5e5453 c9b3b0 5a4a50 c08f80 77709a c0705f a84f48 c2b7c4 4c66a1 3a3350 664d4c 617cb2 a18ba3
      7d6560 54516e c48f7a cfa58a b84a3c 8f8aa5 b39aa5 a08f93 6a5a66 6f82b5 4c66a1
      c98a55 b8604f 617cb2 7f8f86 b58f9e 7d77a3 8e4a4a cdbfae`),
    night: box(`
      3f4a7a 8a7fa0 8f88a8 4f5684 e08a5a b5746f ece0cc a39cb0 e8dcc0
      5f6c9c 6d76a0 56638f 545f8c 6b76a3 5a6796 7a88b5 6a77a6 77759a
      3f5490 8f8fb8 2c3a6e
      39446a 626c92 232b4c 3a3450 3f4f68 a89cc0 8a5468 b98f5e 8a4450 8f5358
      7d7a9c 4a5380 5f6ea0 322f4c eeb060 f6c070 65688c 5f4560 403750 5f6c96
      332f48 8f90b0 3a3450 a5868c 575a88 9f6470 864a58 a3a6c4 3c4f86 20223e 3a3450 48609c 7d7aa0
      5f5266 3a3c60 8a7088 94809f 8f4150 545f8c 77759a 65688c 3c4068 50689f 263468
      a07c5c 8a4c58 4a66a5 53707a 967a95 655f9a 3b2a4a 5a5f80`),
  },
}

/** Crayon hue -> the pigment he would have reached for (section 4.2). */
const STOPS: [number, RGB][] = ([[0, 'c98b98'], [25, 'c4543f'], [45, 'cf7a48'], [70, 'd9a457'], [100, 'dcc766'], [122, 'a3b061'], [145, '5f8f60'], [170, '5f9c86'], [205, '6a9fae'], [240, '5f8fbe'], [264, '4f6fb0'], [300, '8a78b0'], [330, 'a878a4'], [360, 'c98b98']] as const).map(([h, c]) => [h, hex(c)])

function pigment(c: RGB): RGB {
  const l = toLab(c), C = chroma(c), h = hue(c)
  if (C < 0.03) {
    if (l[0] < 0.3) return hex('3a4160') // he owned no black: it turns blue-violet
    if (l[0] > 0.92) return hex('ebe7da')
    return lch(0.3 + 0.62 * l[0], 0.028, 285)
  }
  if (h > 40 && h < 75 && l[0] > 0.3 && l[0] < 0.5) return hex('7d6058')
  let i = 0
  while (i < STOPS.length - 2 && STOPS[i + 1]![0] < h) i++
  const a = STOPS[i]!, b = STOPS[i + 1]!, pig = mix(a[1], b[1], (h - a[0]) / (b[0] - a[0]))
  const m = mix(c, pig, 0.65)
  // squeeze lightness into the band his dabs live in, keeping some of theirs
  return shade(m, 0.3 + 0.62 * l[0] - lightness(m) + (lightness(pig) - (0.3 + 0.62 * l[0])) * 0.45)
}

function tint(mode: Mode, c: RGB): RGB {
  const p = pigment(c), l = toLab(p), C = Math.hypot(l[1], l[2]), h = hue(p)
  if (mode === 'sunrise') return h > 15 && h < 60 && C > 0.07 ? lch(0.62, Math.max(0.12, C * 0.85), h) : lch(0.61 + (l[0] - 0.61) * 0.62, C * 0.5, h) // one hot accent in a grey-green world
  if (mode === 'haystack') return mix(shade(p, 0, 0.85), l[0] > 0.6 ? hex('c4786a') : hex('617cb2'), 0.15)
  return p
}

/** The same key for touches laid by hand as `key_` in hand.ts gives to the others. */
export const keyed = (c: RGB): RGB => { const L = lightness(c); return shade(c, Math.max(0.60 + (L - 0.68) * (L < 0.68 ? 1.35 : 1.12), 0.20 + 0.12 * L) - L) }

const cache = new Map<string, RGB>()
export const look = (mode: Mode): Look & Habits => {
  const { day, night } = BOXES[mode]
  return {
    deepWater: 'near', // research 7, rule 1: water darkens and gains colour toward the viewer
    role(r, n) {
      const k = `${mode}${r}${n.toFixed(2)}`
      let c = cache.get(k)
      if (!c) cache.set(k, (c = mix(hex(day[r]), hex(night[r]), n)))
      return c
    },
    tint: (c) => tint(mode, c),
    // no outlines, only a darker, bluer note of the thing itself
    contour: (c, n) => mix(mix(hex(day.contour), hex(night.contour), n), c, mode === 'haystack' ? 0.2 : 0.3),
  }
}
