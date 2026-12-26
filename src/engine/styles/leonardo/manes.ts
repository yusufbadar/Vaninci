/** The mane of a horse. The builder cuts its lower edge into teeth, which is right for a flat colour; under a pen or a fine brush it is hair: rooted in the crest, falling in locks, open below. */
import { type Fill, Material as M, type Path } from '../../types.ts'
import { clamp, hash, lerp, unit } from './hand.ts'
import { spans } from './worked.ts'

export const isMane = (f: Fill) => f.mat === M.object && f.bulge === 0.55 && f.detail === 0.75 && f.flow?.mode === 'angle' && f.flow.force === 0.85 && f.paths.length === 1
export interface Hair { p: number[]; /** 0..1: which lock it belongs to, how deep it lies */ lock: number; deep: number }

/** Hairs from the crest down, `gap` apart, every seven or so drawn together into a lock; and the crest itself. */
export function hairsOf(f: Fill, gap: number, seed: number): { hairs: Hair[]; crest: number[] } {
  const p: Path = f.paths[0]!, a = f.flow!.mode === 'angle' ? f.flow!.at[0]! : 0, c = Math.cos(a), s = Math.sin(a), hairs: Hair[] = [], crest: number[] = []; let v0 = 1e9, v1 = -1e9
  for (let i = 0; i < p.length; i += 2) { const v = p[i + 1]! * c - p[i]! * s; v0 = Math.min(v0, v); v1 = Math.max(v1, v) }
  const many = Math.max(6, Math.round((v1 - v0) / gap)), locks = clamp(Math.round((v1 - v0) / 15), 4, 12), at = (u: number, v: number) => [u * c - v * s, u * s + v * c] as const
  for (let i = 0; i < many; i++) {
    const v = lerp(v0, v1, (i + 0.15 + 0.7 * unit(seed, i)) / many), all = spans(p, a, v), z = all[0]; if (!z) continue
    const [u0] = z, L = all.at(-1)![1] - u0; if (L < 4) continue
    crest.push(...at(u0, v))
    const n = Math.floor(((v - v0) / (v1 - v0)) * locks), mid = lerp(v0, v1, (n + 0.5) / locks), l = L * lerp(0.72, 1.06, unit(seed, i, 1)), sway = 0.09 * L * (unit(hash(seed, n), 2) - 0.3), to = lerp(v, mid, 0.62)
    hairs.push({ lock: unit(seed, n, 3), deep: unit(seed, i, 4), p: [...at(u0, v), ...at(u0 + l * 0.35, lerp(v, to, 0.15) - sway), ...at(u0 + l * 0.70, lerp(v, to, 0.55) + sway * 0.6), ...at(u0 + l, to + sway)] })
  }
  return { hairs, crest }
}
