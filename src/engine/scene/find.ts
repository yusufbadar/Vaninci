/** What the part finders share: how a find is written down, and a few ways of looking at a stroke. */
import type { Path } from '../types.ts'
import { midX, midY, reversals, type Edges, type Geo } from './geom.ts'
import { biggest, type Group } from './group.ts'

export interface Found {
  /** 1 everything that makes this thing is there .. 0 nothing is */
  fit: number
  /** which stroke plays which part */
  roles: Map<Geo, string>
  parts: Record<string, number[]>
  /** the silhouette: one stroke (or several joined), or a path made here */
  outline: Geo | Path | null
}

export type Finder = (g: Group) => Found | null

export const roundish = (k: Geo) => k.triR < 0.64 && k.quadR < 0.86 && k.solid > 0.8
export const disc = (k: Geo) => [midX(k), midY(k), (k.w + k.h) / 4]
export const rect = (k: Geo) => [k.box[0], k.box[1], k.w, k.h]
export const bySize = (ks: Geo[]) => ks.slice().sort((a, b) => b.hullA - a.hullA)
export const longest = (g: Group) => g.m.reduce((a, b) => (b.len > a.len ? b : a))

export function found(fit: number, outline: Found['outline'], parts: Record<string, number[]>, ...roles: [string, Geo[]][]): Found {
  const f: Found = { fit, outline, parts, roles: new Map() }
  for (const [role, ks] of roles) for (const k of ks) for (const s of k.of ?? [k]) if (!f.roles.has(s)) f.roles.set(s, role)
  return f
}

/** Everything drawn: single strokes, loops closed by several strokes, and longer open chains. */
export const pieces = (g: Group) => [...g.m, ...g.loops.filter((l) => l.of), ...g.joined]
export const madeOf = (k: Geo, s: Geo) => k === s || !!k.of?.includes(s)
export const outer = (g: Group) => biggest(g.loops) ?? g.joined.reduce<Geo | null>((a, b) => (!a || b.hullA > a.hullA ? b : a), null) ?? longest(g)
export function span(ks: Geo[]): Edges {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity
  for (const k of ks) { a = Math.min(a, k.box[0]); b = Math.min(b, k.box[1]); c = Math.max(c, k.box[2]); d = Math.max(d, k.box[3]) }
  return [a, b, c, d]
}
export function apex(k: Geo): [number, number] { let t = 0; for (let i = 1; i < k.n; i++) if (k.y[i]! < k.y[t]!) t = i; return [k.x[t]!, k.y[t]!] }

/** Peaks of the distance from a centre along a stroke: rays or petals drawn as one running line. */
export function spikes(k: Geo, cx: number, cy: number, i0 = 0): number {
  const r = new Float64Array(k.n - i0)
  let s = 0
  for (let i = i0; i < k.n; i++) s += r[i - i0] = Math.hypot(k.x[i]! - cx, k.y[i]! - cy)
  return Math.ceil(reversals(r, (0.1 * s) / r.length) / 2)
}

/** Where a stroke that starts with a round loop finishes that loop and carries on; 0 if it does not. */
export function leadLoop(k: Geo): number {
  const lim = 0.1 * k.diag, head = Math.max(2, Math.floor(k.n * 0.06))
  for (let j = Math.floor(k.n * 0.22); j < k.n * 0.75; j++) {
    let d = Infinity
    for (let i = 0; i < head; i++) d = Math.min(d, Math.hypot(k.x[j]! - k.x[i]!, k.y[j]! - k.y[i]!))
    if (d > lim) continue
    let A = 0, L = 0
    for (let i = 0; i <= j; i++) { const q = i === j ? 0 : i + 1; A += k.x[i]! * k.y[q]! - k.x[q]! * k.y[i]!; L += Math.hypot(k.x[q]! - k.x[i]!, k.y[q]! - k.y[i]!) }
    if ((2 * Math.PI * Math.abs(A)) / (L * L) > 0.6) return j
  }
  return 0
}

/** Does the first come within a hair of the second? What counts as a hair grows with the first. */
export function touches(a: Geo, b: Geo, lim = 0.12 * a.diag + 6): boolean {
  if (a.box[2] < b.box[0] - lim || a.box[0] > b.box[2] + lim || a.box[3] < b.box[1] - lim || a.box[1] > b.box[3] + lim) return false
  for (let i = 0; i < a.n; i++) for (let j = 0; j < b.n; j++) if (Math.abs(a.x[i]! - b.x[j]!) < lim && Math.abs(a.y[i]! - b.y[j]!) < lim) return true
  return false
}

/** Left and right edge of the ink in `n` level bands, and its width as a share of the widest band. */
export function bands(ks: Geo[], box: Edges, n = 10): { lo: number[]; hi: number[]; w: number[] } {
  const lo = new Array<number>(n).fill(Infinity), hi = new Array<number>(n).fill(-Infinity), h = box[3] - box[1] || 1
  const at = (y: number) => Math.min(n - 1, Math.max(0, Math.floor(((y - box[1]) / h) * n)))
  for (const k of ks) for (let i = 1; i < k.n; i++) {
    const a = at(k.y[i - 1]!), b = at(k.y[i]!)
    for (let r = Math.min(a, b); r <= Math.max(a, b); r++) { lo[r] = Math.min(lo[r]!, k.x[i]!, k.x[i - 1]!); hi[r] = Math.max(hi[r]!, k.x[i]!, k.x[i - 1]!) }
  }
  const w = lo.map((l, i) => Math.max(0, hi[i]! - l)), m = Math.max(...w) || 1
  return { lo, hi, w: w.map((v) => v / m) }
}
