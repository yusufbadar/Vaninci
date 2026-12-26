/**
 * A drawing as a short string: quarter-unit points, delta coded, deflated, base64url.
 * Used for links, the gallery API and local autosave, in the page and on the server.
 * `decode` trusts nothing: everything the server stores has been through it.
 */
import type { Drawing, Kind, Mark, Tool } from './types.ts'

/** Order is part of the format. Append only. */
const TOOLS: Tool[] = ['pencil', 'pen', 'brush', 'marker', 'spray', 'eraser', 'fill', 'line', 'rect', 'ellipse', 'triangle', 'star']
/** Likewise: everything the painter may take a line for, and so everything a visitor may say it is not. */
export const KINDS = [
  'sun', 'moon', 'star', 'cloud', 'bird', 'rainbow', 'rain', 'lightning', 'balloon', 'house', 'castle', 'bridge', 'fence', 'path', 'tree', 'conifer', 'palm', 'flower', 'grass', 'mushroom', 'apple',
  'vase', 'mountain', 'hill', 'water', 'boat', 'car', 'bicycle', 'airplane', 'face', 'figure', 'cat', 'dog', 'fish', 'butterfly', 'snowman', 'eye', 'heart', 'cup', 'umbrella', 'candle', 'guitar',
  'rabbit', 'horse', 'bear', 'elephant', 'duck', 'snail', 'chair', 'table', 'tent', 'campfire', 'cake', 'icecream', 'cow',
] as const satisfies readonly Kind[]

export interface Limits { marks: number; points: number; ink: number; paint: number; fills: number; not: number; bytes: number; text: number }
/**
 * What one drawing may hold. `ink` is the way the pen went, in board units, and `paint` the area it covered: a few hundred
 * bytes can describe a line that runs back and forth for a hundred kilometres, and whoever opens it would have to paint all
 * of it. A child that fills the sky with quick zigzags gets as far as half of this.
 */
export const LIMITS: Limits = { marks: 1500, points: 60_000, ink: 1_000_000, paint: 40_000_000, fills: 200, not: 60, bytes: 400_000, text: 90_000 }
const Q = 4
const MIN = -200, MAX = 1200
const bad = (why: string) => new Error(`Not a valid drawing: ${why}`)
const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v)

export function encode(d: Drawing): Uint8Array<ArrayBuffer> {
  // the second version differs from the first in the list at its end; whoever waved nothing away still writes the first
  const not = (d.not ?? []).map((key) => { const [kind, mark] = key.split(':'); return [KINDS.indexOf(kind as (typeof KINDS)[number]), Number(mark)] as const }).filter(([k, m]) => k >= 0 && Number.isInteger(m) && m >= 0 && m < d.marks.length).slice(0, LIMITS.not)
  const out: number[] = [not.length ? 2 : 1]
  const uint = (v: number) => { while (v > 127) { out.push((v & 127) | 128); v >>>= 7 } out.push(v) }
  const int = (v: number) => uint(v < 0 ? -v * 2 - 1 : v * 2)
  uint(d.marks.length)
  for (const m of d.marks) {
    const n = Math.floor(m.p.length / 3)
    const even = m.p.every((v, i) => i % 3 !== 2 || Math.abs(v - 0.5) < 0.008)
    out.push(TOOLS.indexOf(m.t) | (even ? 0 : 16) | (m.o < 1 ? 32 : 0), (m.c >> 16) & 255, (m.c >> 8) & 255, m.c & 255)
    uint(Math.round(clamp(m.s, 0.5, 400) * 2))
    if (m.o < 1) out.push(Math.round(clamp(m.o, 0, 1) * 254))
    uint(n)
    let x = 0, y = 0, w = 0
    for (let i = 0; i < n; i++) {
      const nx = Math.round(clamp(m.p[i * 3]!, MIN, MAX) * Q), ny = Math.round(clamp(m.p[i * 3 + 1]!, MIN, MAX) * Q)
      int(nx - x); int(ny - y)
      x = nx; y = ny
      if (!even) { const nw = Math.round(clamp(m.p[i * 3 + 2]!, 0, 1) * 63); int(nw - w); w = nw }
    }
  }
  if (not.length) { uint(not.length); for (const [kind, mark] of not) { out.push(kind); uint(mark) } }
  return Uint8Array.from(out)
}

/** How far the pen travelled along x, y, pressure triples. */
export function wayOf(p: readonly number[]): number {
  let way = 0
  for (let i = 3; i < p.length; i += 3) way += Math.hypot(p[i]! - p[i - 3]!, p[i + 1]! - p[i - 2]!)
  return way
}

const TWO_CORNERS = new Set<Tool>(['rect', 'ellipse', 'triangle', 'star'])
/** The ink a mark takes. These shapes keep only two corners; what is drawn between them is up to 2.8 times as long. */
export const inkOf = (m: Pick<Mark, 't' | 'p'>): number => wayOf(m.p) * (TWO_CORNERS.has(m.t) ? 2.8 : 1)

export function decode(bytes: Uint8Array, limits: Limits = LIMITS): Drawing {
  let at = 0, points = 0, ink = 0, paint = 0, fills = 0
  const byte = () => { if (at >= bytes.length) throw bad('it stops early'); return bytes[at++]! }
  const uint = () => { let v = 0, s = 0, b: number; do { b = byte(); v += (b & 127) * 2 ** s; s += 7; if (s > 35) throw bad('number too long') } while (b & 128); return v }
  const int = () => { const v = uint(); return v % 2 ? -(v + 1) / 2 : v / 2 }
  const version = byte()
  if (version !== 1 && version !== 2) throw bad('unknown version')
  const count = uint()
  if (count > limits.marks) throw bad('too many marks')
  const marks: Mark[] = []
  for (let k = 0; k < count; k++) {
    const head = byte(), t = TOOLS[head & 15]
    if (!t || head > 63) throw bad('unknown tool')
    const c = (byte() << 16) | (byte() << 8) | byte()
    const s = clamp(uint() / 2, 0.5, 400), o = head & 32 ? Math.round((byte() / 254) * 100) / 100 : 1, n = uint()
    points += n
    if (n < 1 || points > limits.points) throw bad('too many points')
    if (t === 'fill' && ++fills > limits.fills) throw bad('too many fills')
    const p: number[] = []
    let x = 0, y = 0, w = 0
    for (let i = 0; i < n; i++) {
      x += int(); y += int()
      if (head & 16) w += int()
      p.push(clamp(x / Q, MIN, MAX), clamp(y / Q, MIN, MAX), head & 16 ? clamp(w / 63, 0, 1) : 0.5)
    }
    const way = inkOf({ t, p })
    ink += way
    paint += way * s
    if (ink > limits.ink || paint > limits.paint) throw bad('too much ink')
    marks.push({ t, c, s, o, p })
  }
  const not: string[] = []
  if (version === 2) {
    const n = uint()
    if (n > limits.not) throw bad('too many corrections')
    for (let i = 0; i < n; i++) { const kind = KINDS[byte()], mark = uint(); if (!kind || mark >= count) throw bad('unknown correction'); not.push(`${kind}:${mark}`) }
  }
  if (at !== bytes.length) throw bad('left-over bytes')
  return not.length ? { v: 1, marks, not } : { v: 1, marks }
}

/** Bytes as letters that survive in an address, and back. */
export function toText(bytes: Uint8Array): string {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}
export function fromText(text: string): Uint8Array<ArrayBuffer> {
  if (!/^[A-Za-z0-9_-]+$/.test(text)) throw bad('unexpected characters')
  return Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
}

export async function pack(d: Drawing): Promise<string> {
  return toText(new Uint8Array(await new Response(new Blob([encode(d)]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()))
}

export async function unpack(text: string, limits: Limits = LIMITS): Promise<Drawing> {
  if (text.length > limits.text) throw bad('too large')
  const raw = fromText(text)
  const reader = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
  const parts: Uint8Array[] = []
  let size = 0
  for (;;) {
    let step: ReadableStreamReadResult<Uint8Array>
    try { step = await reader.read() } catch { throw bad('it does not unpack') }
    if (step.done) break
    size += step.value.length
    if (size > limits.bytes) { await reader.cancel().catch(() => {}); throw bad('too large') }
    parts.push(step.value)
  }
  const all = new Uint8Array(size)
  let k = 0
  for (const p of parts) { all.set(p, k); k += p.length }
  return decode(all, limits)
}

/** Ramer-Douglas-Peucker on x, y, pressure triples. Run once when the pen lifts, so what is painted is what is shared. */
export function simplify(p: number[], tolerance = 0.6): number[] {
  const n = p.length / 3
  if (n < 3) return p.slice()
  const keep = new Uint8Array(n)
  keep[0] = keep[n - 1] = 1
  const stack = [0, n - 1]
  while (stack.length) {
    const b = stack.pop()!, a = stack.pop()!
    const ax = p[a * 3]!, ay = p[a * 3 + 1]!, aw = p[a * 3 + 2]!, dx = p[b * 3]! - ax, dy = p[b * 3 + 1]! - ay, dw = p[b * 3 + 2]! - aw, l2 = dx * dx + dy * dy
    let worst = tolerance, at = -1
    for (let i = a + 1; i < b; i++) {
      const px = p[i * 3]! - ax, py = p[i * 3 + 1]! - ay, t = l2 > 0 ? clamp((px * dx + py * dy) / l2, 0, 1) : 0
      const d = Math.max(Math.hypot(px - dx * t, py - dy * t), Math.abs(p[i * 3 + 2]! - aw - dw * t) * 8)
      if (d > worst) { worst = d; at = i }
    }
    if (at > 0) { keep[at] = 1; stack.push(a, at, at, b) }
  }
  const out: number[] = []
  for (let i = 0; i < n; i++) if (keep[i]) out.push(p[i * 3]!, p[i * 3 + 1]!, p[i * 3 + 2]!)
  return out
}
