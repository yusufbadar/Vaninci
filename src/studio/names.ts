/** What the painter calls the things it sees. */
import type { Seen } from '../engine/protocol.ts'
import type { Kind } from '../engine/types.ts'

const ODD: Partial<Record<Kind, [one: string, many: string]>> = {
  figure: ['person', 'people'], fish: ['fish', 'fish'], conifer: ['fir tree', 'fir trees'], palm: ['palm tree', 'palm trees'], grass: ['grass', 'grass'], water: ['water', 'water'],
  rain: ['rain', 'rain'], lightning: ['lightning', 'lightning'], butterfly: ['butterfly', 'butterflies'], bicycle: ['bicycle', 'bicycles'], snowman: ['snowman', 'snowmen'], airplane: ['plane', 'planes'], icecream: ['ice cream', 'ice creams'],
}
export const nameOf = (kind: Kind, n = 1) => ODD[kind]?.[n > 1 ? 1 : 0] ?? (n > 1 ? `${kind}s` : kind)

/** A first title for the wall, the way a museum would label it: "House, tree and moon". */
export function titleOf(seen: Seen[]): string {
  const words = groups(seen).slice(0, 3).map((g) => g.label.replace(/^\d+ /, '').toLowerCase()), last = words.pop()
  if (!last) return ''
  const text = words.length ? `${words.join(', ')} and ${last}` : last
  return text[0]!.toUpperCase() + text.slice(1)
}

export interface Group { kind: Kind; keys: string[]; label: string; boxes: Seen['box'][] }

/** What a picture is about comes before the sky over it, and that before the ground it stands on. */
const LATER: Partial<Record<Kind, number>> = { sun: 1, moon: 1, star: 1, cloud: 1, bird: 1, rain: 1, rainbow: 1, lightning: 1, hill: 2, grass: 2, water: 2 }
const size = (s: Seen) => s.box.w * s.box.h

/** "3 birds", not three chips saying bird. Subject first, larger before smaller. */
export function groups(seen: Seen[]): Group[] {
  const by = new Map<Kind, Seen[]>()
  for (const s of [...seen].sort((a, b) => (LATER[a.kind] ?? 0) - (LATER[b.kind] ?? 0) || size(b) - size(a))) by.set(s.kind, [...(by.get(s.kind) ?? []), s])
  return [...by].map(([kind, all]) => {
    const name = nameOf(kind, all.length), text = all.length > 1 && name !== nameOf(kind, 1) ? `${all.length} ${name}` : name
    return { kind, keys: all.map((s) => s.key), label: text[0]!.toUpperCase() + text.slice(1), boxes: all.map((s) => s.box) }
  })
}
