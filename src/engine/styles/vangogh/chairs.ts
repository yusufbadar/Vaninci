/**
 * His chairs, the yellow one with the rush seat and the two in the Bedroom, and the table beside them: every post is one broad, loaded pull
 * with a dark blue-green line down each side of it, chrome yellow for a chair and ochre for a table, and seat and top are single masses. The
 * builder's narrow shadows and woven threads only thin that out.
 */
import { fromLab, hex, mix, toLab } from '../../color.ts'
import { resample } from '../../shapes.ts'
import { Material, type Composition, type Fill, type Line, type RGB, type Scene } from '../../types.ts'
import { boxOf } from './marks.ts'

const EDGE = hex('#1b444c'), WOOD = { chair: [toLab(hex('#a8702a')), toLab(hex('#f2c640'))], table: [toLab(hex('#94552a')), toLab(hex('#e2a23c'))] } as const
/** Wood nobody coloured runs from the shade to the light. */
const loaded = (c: RGB, [low, high]: (typeof WOOD)['chair' | 'table']): RGB => { const t = Math.min(1, Math.max(0, (toLab(c)[0] - 0.40) / 0.26)); return fromLab([0, 1, 2].map((k) => low[k]! + (high[k]! - low[k]!) * t) as [number, number, number]) }
type Box = ReturnType<typeof boxOf>
const upon = (b: Box, a: Box) => b[0] > a[0] - 3 && b[2] < a[2] + 3 && b[1] > a[1] - 5 && b[3] < a[3] + 5

export function chairs(scene: Scene, comp: Composition, pen: boolean, behind: (l: Line, fills: Fill[]) => Line[]) {
  scene.objects.forEach((o, i) => {
    if (o.kind !== 'chair' && o.kind !== 'table') return
    const wood = WOOD[o.kind], own = comp.fills.flatMap((f, k) => (f.object === i && f.paths.length === 1 && (f.mat === Material.wood || f.mat === Material.object) ? [k] : [])); if (own.length < 4) return
    const top = o.kind === 'table' ? undefined : own.map((k) => comp.fills[k]!).filter((f) => f.mat === Material.object).sort((p, q) => (q.detail ?? 0) < (p.detail ?? 0) ? 1 : -1).find((f) => (f.detail ?? 0) <= 0.7 && !f.bulge)
    if (!pen) {
      for (const k of own) { const f = comp.fills[k]!, rush = f.mat !== Material.wood && top && f !== top && (f.detail ?? 0) > 0.8; if (rush) comp.fills[k] = { ...f, color: mix(f.color, top.color, 0.72), color2: mix(f.color2 ?? f.color, top.color2 ?? top.color, 0.72) }; else if (f.mat === Material.wood && !o.tint) comp.fills[k] = { ...f, color: loaded(f.color, wood), color2: loaded(f.color2 ?? f.color, wood) } }
      comp.lines = comp.lines.filter((l) => l.object !== i)
    }
    // each pull has its edges, as far as nothing stands before them, a cup neither; a lit strip upon a post is part of that post
    const edges: Line[] = [], boxes = own.map((k) => boxOf(comp.fills[k]!.paths[0]!)), others = comp.fills.flatMap((g, j) => ((g.object ?? -1) >= 0 && g.object !== i && g.mat > Material.foliage && g.mat !== Material.shadow && j > own[0]! ? [{ g, j }] : []))
    own.forEach((k, n) => {
      const f = comp.fills[k]!, b = boxes[n]!, before = o.kind === 'table' ? boxes.slice(0, n) : boxes.slice(Math.max(0, n - 1), n)
      if ((f.detail ?? 0) > 0.8 || Math.min(b[2] - b[0], b[3] - b[1]) < 6 || (f.mat === Material.wood && before.some((a) => upon(b, a)))) return
      const p = f.paths[0]!, line: Line = { pts: resample(Float32Array.from([...p, p[0]!, p[1]!]), 7), width: pen ? 3 : 3.8, color: o.tint && !pen ? mix(o.tint, EDGE, 0.75) : EDGE, role: 'contour', object: i }
      edges.push(...behind(line, [...own.slice(n + 1).filter((_, m) => !upon(boxes[n + 1 + m]!, b)).map((j) => comp.fills[j]!), ...others.flatMap(({ g, j }) => (j > k ? [g] : []))]))
    })
    if (pen) comp.lines = comp.lines.filter((l) => l.object !== i || l.role !== 'contour')
    comp.lines.push(...edges)
  })
}
