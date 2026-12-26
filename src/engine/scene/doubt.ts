/** Names that do not pay. A wrong one costs more than a right one gives: what is right less than three times in four is better left unsaid. */
import { bands, longest, touches } from './find.ts'
import { holds, midX, midY, type Geo } from './geom.ts'
import { biggest } from './group.ts'
import type { Ink } from './clean.ts'
import { crested } from './heads.ts'
import { lookAt, type Look } from './look.ts'
import { SURE, type Thing } from './split.ts'

const saidOf = (look: Look, kind: string) => look.best.find((b) => b.kind === kind)?.conf ?? 0

/** Whoever has a face, or arms and legs, has them whatever else is in the picture; and all sorts of things hang on a Christmas tree. */
const PLAIN = new Set<string>(['face', 'figure', 'conifer'])
/** How sure of it the table has to be when it sees everything: two lines that meet and a wave are in nearly every drawing. */
const NEEDS: Record<string, number> = { mountain: 0.8, water: 0.5 }

/**
 * One name in the whole drawing, and strokes that hang on that thing and have no part in it: then it is mostly a part of something else,
 * a wheel of a bus, the smile of a lion. If the table does not think of it when it sees all of that together, the name goes. Returns what is loose.
 */
export function doubted(inks: Ink[], things: Thing[], loose: number[]): number[] {
  const t = things.length === 1 ? things[0]! : null
  if (!t || PLAIN.has(t.kind) || crested(t.look.g) === t.kind) return loose
  // what stands on a table is no part of it, and neither is the saucer a part of the cup
  const under = (k: Geo) => t.kind === 'cup' && k.w > 3 * k.h && midY(k) > t.look.g.box[3] - 0.12 * t.look.g.h
  const top = t.look.g.box[1] + 0.15 * t.look.g.h, laid = (t.extra ?? []).filter(([i, role]) => role === 'detail' && !t.ids.includes(i)).map(([i]) => i), idle = [...loose, ...laid].filter((i) => (t.kind !== 'table' || inks[i]!.geo.box[3] > top) && !under(inks[i]!.geo)), all = [...t.ids], pad = Math.max(12, 0.05 * t.look.g.diag)
  // what joined it later has changed it beyond recognition: a cake with candles is no house with chimneys
  const others = Math.max(0, ...t.look.best.filter((b) => b.kind !== t.kind).map((b) => b.conf))
  if (t.grown && saidOf(t.look, t.kind) - others < 0.35) { things.length = 0; return [...loose, ...laid, ...t.ids].sort((a, b) => a - b) }
  if (!idle.length || all.length + idle.length > 40) return loose
  for (let n = 0; n < all.length; n++) for (const i of idle) if (!all.includes(i) && (laid.includes(i) || touches(inks[i]!.geo, inks[all[n]!]!.geo, pad))) all.push(i)
  if (all.length === t.ids.length) return loose
  const whole = lookAt(all.sort((a, b) => a - b).map((i) => inks[i]!)), [first, next] = whole.best
  if (saidOf(whole, t.kind) > (NEEDS[t.kind] ?? 0.3) || (first?.kind === t.kind && first.conf > 2 * (next?.conf ?? 0) && !NEEDS[t.kind])) return loose
  things.length = 0
  return [...loose, ...laid, ...t.ids].sort((a, b) => a - b)
}

/** Patches: marks that turn round themselves, spread over the back of an animal drawn in one line. */
export function patched(look: Look): boolean {
  const line = biggest(look.g.m)
  if (!line || line.w < line.h) return false
  const at = look.g.m.filter((k) => k !== line && k.len > 1.5 * k.diag && k.diag < 0.4 * line.diag && midY(k) < line.box[1] + 0.7 * line.h && holds(line, midX(k), midY(k))).map(midX)
  return at.length > 1 && Math.max(...at) - Math.min(...at) > 0.3 * line.w
}

/** Two feet or more below it: narrow, and on one level. The jaw of a horse and the end of its neck are neither. */
export function standing(k: Geo): boolean {
  const N = 30, low = bands([{ ...k, x: k.y, y: k.x }], [k.box[1], k.box[0], k.box[3], k.box[2]], N).hi, feet: number[] = []
  for (let i = 0; i < N; i++) {
    const v = low[i]!
    if (v < k.box[3] - 0.3 * k.h || v < (low[i - 1] ?? -Infinity) || v <= (low[i + 1] ?? -Infinity)) continue
    let a = i, b = i
    while (a > 0 && low[a - 1]! > v - 0.13 * k.h) a--
    while (b < N - 1 && low[b + 1]! > v - 0.13 * k.h) b++
    if (b - a + 1 < 0.28 * N && !feet.some((f) => f >= a)) feet.push(b)
  }
  return feet.length > 1
}

/** The others on four legs or two. When the table thinks of one of them as well, nine in ten "dogs" were none. */
const OTHERS = ['cat', 'horse', 'cow', 'rabbit', 'bear', 'elephant', 'bird', 'duck']

/** Is it a dog after all? Hanging ears or legs of their own speak for it; an outline alone has to look like many a dog. */
export function hound(look: Look): 'dog' | 'cow' | null {
  const said = saidOf(look, 'dog'), rival = Math.max(...OTHERS.map((k) => saidOf(look, k)))
  if (saidOf(look, 'cow') > 0.015 && saidOf(look, 'cow') >= rival && patched(look)) return 'cow'
  const f = look.find('dog'), roles = f ? [...f.roles.values()] : []
  // four legs of its own, and much more a dog than the other
  if (rival >= 0.12) return f && f.fit >= 1 && roles.filter((r) => r === 'leg').length > 3 && said > 1.5 * rival ? 'dog' : null
  if (roles.includes('ear') || roles.filter((r) => r === 'leg').length > 2) return 'dog'
  // an outline alone, and the table sees something else on four legs in it
  if (said < 0.4 || (said >= SURE && said < 0.88 && saidOf(look, '-beast') > 0.05)) return null
  return said < 0.5 && f?.fit === 0.62 && !standing(longest(look.g)) ? null : 'dog'
}
