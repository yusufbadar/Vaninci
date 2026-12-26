/** What lies on top at every place of the page. A line of the pen ends where something nearer begins; it is not cut off there. */
import { Material as M, type Path } from '../../types.ts'
import type { Run } from './hand.ts'
import type { Region } from './sheet.ts'

/** The page in squares of 2.5 units. */
const W = 400, H = 320, C = 2.5
export type Span = readonly [number, number]
/** Shade, light and air cover nothing. */
const CLEAR = new Set<number>([M.shadow, M.light, M.sky, M.backdrop, M.cloud])
const bands = new WeakMap<Path[], Int16Array>()

/** An area row by row: row, from, to (to is not part of it). */
function bandsOf(ps: Path[], evenOdd: boolean): Int16Array {
  let known = bands.get(ps)
  if (known) return known
  const out: number[] = [], one = (list: Path[]) => {
    const rows: number[][] = []
    let y0 = H, y1 = -1
    for (const p of list) for (let i = 0, n = p.length; i < n; i += 2) {
      const j = (i + 2) % n
      let ax = p[i]! / C, ay = p[i + 1]! / C, bx = p[j]! / C, by = p[j + 1]! / C
      if (ay > by) { [ax, bx] = [bx, ax]; [ay, by] = [by, ay] }
      for (let y = Math.max(0, Math.ceil(ay - 0.5)), e = Math.min(H - 1, Math.ceil(by - 0.5) - 1); y <= e; y++) { (rows[y] ??= []).push(ax + ((y + 0.5 - ay) / (by - ay)) * (bx - ax)); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
    }
    for (let y = y0; y <= y1; y++) { const r = rows[y]; if (!r) continue; r.sort((a, b) => a - b); for (let k = 0; k + 1 < r.length; k += 2) { const a = Math.max(0, Math.ceil(r[k]! - 0.5)), b = Math.min(W, Math.ceil(r[k + 1]! - 0.5)); if (b > a) out.push(y, a, b) } }
  }
  if (evenOdd) one(ps); else for (const p of ps) one([p])
  bands.set(ps, (known = Int16Array.from(out)))
  return known
}

export class Sight {
  private readonly top = new Uint16Array(W * H)
  private readonly regions: Region[]
  constructor(regions: Region[]) {
    this.regions = regions
    regions.forEach((r, n) => { if (r.back || CLEAR.has(r.f.mat) || !r.f.paths.length) return; const b = bandsOf(r.f.paths, !!r.f.evenOdd); for (let k = 0; k < b.length; k += 3) this.top.fill(n + 1, b[k]! * W + b[k + 1]!, b[k]! * W + b[k + 2]!) })
  }
  /** Is this place of `r` under something that came later and is not part of the same body? */
  hides(r: Region, x: number, y: number): boolean {
    const i = Math.floor(x / C), j = Math.floor(y / C), n = i < 0 || j < 0 || i >= W || j >= H ? 0 : this.top[j * W + i]!
    if (!n) return false
    const q = this.regions[n - 1]!
    return q.k > r.k && q.part !== r.part && !(q.f.object === r.f.object && q.f.mat === r.f.mat && q.part <= r.face)
  }
  /**
   * The stretches of every run along the edge of `r` that can be seen. `out`: 1 when the region lies to the right of the
   * way, -1 to the left, 0 for a line inside it. Short covered stretches are drawn through, and a glimpse of a line is
   * not worth beginning.
   */
  along(r: Region, runs: readonly Run[], out: number): Span[][] {
    const { b } = r
    if (!this.regions.some((q) => q.k > r.k && !q.back && q.part !== r.part && !CLEAR.has(q.f.mat) && q.b.x < b.x + b.w && b.x < q.b.x + q.b.w && q.b.y < b.y + b.h && b.y < q.b.y + q.b.h)) return runs.map((q) => [[0, q.L]])
    return runs.map((q) => {
      const n = Math.max(2, Math.ceil(q.L / 4)), spans: [number, number][] = []
      let from = -1
      for (let i = 0; i <= n; i++) {
        const s = (q.L * i) / n; q.at(s)
        // covered is what is covered at the line itself too: right behind a window's frame lies its pane
        const hid = this.hides(r, q.px - out * q.ty * 4, q.py + out * q.tx * 4) && (!out || this.hides(r, q.px - out * q.ty * 0.8, q.py + out * q.tx * 0.8))
        if (!hid && from < 0) from = s
        if ((hid || i === n) && from >= 0) { spans.push([from, hid ? (q.L * (i - 1)) / n : q.L]); from = -1 }
      }
      const joined: [number, number][] = []
      for (const s of spans) { const last = joined.at(-1); if (last && s[0] - last[1] < 15) last[1] = s[1]; else joined.push(s) }
      return joined.filter((s) => s[1] - s[0] > Math.min(13, q.L * 0.6))
    })
  }
}
