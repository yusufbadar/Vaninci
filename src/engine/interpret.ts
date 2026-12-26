/** Drawing + artist -> everything the painter needs. Pure, synchronous, a millisecond or two. */
import { compose } from './compose.ts'
import type { InkMark } from './fields.ts'
import { fetchBuilders } from './objects/index.ts'
import { analyze, type AnalyzeOptions } from './scene/analyze.ts'
import type { Picture } from './painter.ts'
import type { Seen } from './protocol.ts'
import type { Look, Style } from './style.ts'
import { Material, type Composition, type Drawing, type Scene } from './types.ts'

export interface InterpretOptions extends AnalyzeOptions { mode?: string }

export function interpret(drawing: Drawing, style: Style, o: InterpretOptions = {}): Picture & { seen: Seen[] } {
  const scene = analyze(drawing, o)
  const mode = o.mode ?? style.modes[0]!.id
  const look = lookOf(style, mode)
  const base = style.own ? later(() => compose(scene, look)) : compose(scene, look)
  return { scene, comp: style.compose?.(scene, base, look, mode) ?? base, ink: inkOf(scene, look), seen: seenIn(scene) }
}

/** What the shared builders make of a scene, as soon as somebody asks for it. It takes longer than all the rest. */
function later(make: () => Composition): Composition {
  let made: Composition | null = null
  const it = () => (made ??= make())
  return { get fills() { return it().fills }, get lines() { return it().lines }, get over() { return it().over } }
}

/** Fetches the builders of what is in a picture, if they were still missing: null when they were not, otherwise whether they came. Without a picture: all there are. */
export const buildersFor = (p?: Picture) => fetchBuilders(p?.scene.objects.map((o) => o.kind))

/** `interpret` for a picture that is painted only once, so nothing in it may be missing. */
export async function complete(drawing: Drawing, style: Style, o?: InterpretOptions): Promise<Picture & { seen: Seen[] }> {
  const p = interpret(drawing, style, o), late = buildersFor(p)
  if (late && !await late) throw new Error('A part of the painter did not arrive')
  return late ? interpret(drawing, style, o) : p
}

/** One look per hand, so that whatever was worked out with it is found again. */
const looks = new WeakMap<Style, Map<string, Look>>()
function lookOf(style: Style, mode: string): Look {
  let own = looks.get(style)
  if (!own) looks.set(style, (own = new Map()))
  let look = own.get(mode)
  if (!look) own.set(mode, (look = style.look(mode)))
  return look
}

/** What to tell the visitor we recognised. Unknown shapes are not worth mentioning. */
function seenIn(scene: Scene): Seen[] {
  return scene.objects.filter((o) => o.kind !== 'form' && o.kind !== 'line' && o.kind !== 'mass').map((o) => ({ kind: o.kind, conf: o.conf, box: o.box, key: keyOf(o.kind, scene.strokes[o.strokes[0]!]?.mark ?? 0) }))
}

/** Marks are only ever appended or undone, so kind + first mark names an object for good. */
export const keyOf = (kind: string, firstMark: number) => `${kind}:${firstMark}`

/** The visitor's own areas of paint: broad strokes and fills, in the artist's pigments. */
function inkOf(scene: Scene, look: Look): InkMark[] {
  const out: InkMark[] = []
  for (const s of scene.strokes) {
    const erase = s.tool === 'eraser'
    // a sky or a meadow that was brushed in gave its colour to the whole sky or land already; laid on top it would bury the clouds
    if (!erase && (s.thin || s.role === 'sky' || s.role === 'ground')) continue
    const kind = s.object >= 0 ? scene.objects[s.object]!.kind : 'mass'
    if (!erase && kind !== 'mass' && kind !== 'line' && kind !== 'form') continue
    const widths = new Float32Array(s.pts.length / 2)
    for (let i = 0; i < widths.length; i++) widths[i] = s.size * s.press[i]!
    out.push({ pts: s.pts, widths, color: look.tint(s.color), alpha: Math.max(0.55, s.opacity), mat: Material.paint, erase })
  }
  return out
}
