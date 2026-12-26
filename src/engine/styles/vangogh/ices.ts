/** Ice cream nobody coloured is no yellow on a yellow wall: rose, the pink of his oleanders, and the next one the pale green he set beside it. */
import { chroma, hex, hue, mix, toLab } from '../../color.ts'
import { Material, type Composition, type Fill, type RGB, type Scene } from '../../types.ts'
import { boxOf } from './marks.ts'

/** Shade, body and light of each. */
const FLAVOURS = [['#97485f', '#e58b92', '#fad3c6'], ['#58784f', '#a5c47a', '#e0edbd']].map((t) => t.map((c) => hex(c)))
const yellow = (c: RGB) => chroma(c) > 0.03 && hue(c) > 60 && hue(c) < 118

export function ices(scene: Scene, comp: Composition) {
  let next = 0
  scene.objects.forEach((o, i) => {
    if (o.kind !== 'icecream' || o.tint) return
    // the cone comes first and its rim last; whatever is painted after that is ice
    const own = comp.fills.flatMap((f, k) => (f.object === i && f.mat === Material.object && f.paths.length ? [k] : [])), rim = own.findLastIndex((k) => comp.fills[k]!.detail === 0.8 && comp.fills[k]!.bulge === 0.4), ice = own.slice(rim + 1), scoops = ice.filter((k) => comp.fills[k]!.bulge === 0.85)
    if (rim < 0) return
    const pots = (scoops.length ? scoops : ice.slice(0, 1)).map((k) => ({ b: boxOf(comp.fills[k]!.paths[0]!), dye: yellow(comp.fills[k]!.color) ? FLAVOURS[next++ % 2]! : null }))
    const tone = (c: RGB, [low, body, light]: RGB[]): RGB => { const L = toLab(c)[0]; return L > 0.88 ? mix(body!, light!, chroma(c) < 0.09 ? 1 : 0.12) : mix(low!, body!, Math.min(1, Math.max(0, (L - 0.48) / 0.40))) }
    for (const k of ice) {
      const f: Fill = comp.fills[k]!, b = boxOf(f.paths[0]!), x = (b[0] + b[2]) / 2, y = (b[1] + b[3]) / 2, pot = pots.findLast((q) => x > q.b[0] && x < q.b[2] && y > q.b[1] && y < q.b[3] + 24) ?? pots[0]
      // chips and nuts keep their own
      if (pot?.dye && (f.detail ?? 0) < 0.98) comp.fills[k] = { ...f, color: tone(f.color, pot.dye), color2: f.color2 && tone(f.color2, pot.dye) }
    }
  })
}
