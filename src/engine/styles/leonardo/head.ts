/** What a drawn head says: where the eyes and the mouth are and what they feel. `visage.ts` draws the sitter, `flesh.ts` paints it. */
import { at, type Frame, type Head, into, mid } from '../../objects/beings.ts'
import type { Path } from '../../types.ts'
import { clamp, lerp, unit } from './hand.ts'
import type { Vec } from './nature.ts'
import type { Ink } from './quill.ts'

export interface Eye { u: number; v: number; gx: number; gy: number; /** 1 laughing, -1 asleep */ shut: number; wide: number }
export interface Face {
  f: Frame
  r: Float32Array
  eyes: Eye[]
  /** half the width of an eye, in half widths of the head */
  we: number
  ve: number
  /** the foot of the nose, and how far its tip is off the middle */
  vn: number
  nu: number
  mu: number
  vm: number
  /** half the width of the mouth, the height of its line at nine places, how far it is open there */
  mw: number
  mid: number[]
  gap: number[]
  smile: number
  open: number
  brows: Path[]
  seed: number
  /** the visitor's own hair: how far down it hangs, or null when they drew none */
  hang: number | null
  beard: boolean
}

/** The drawn features, moved no more than they must be to belong to a living head. */
export function readFace(h: Head, seed: number): Face {
  const { f, lips, by } = h, raw = h.eyes.map((e) => ({ e, p: into(f, e.x, e.y) })), k = f.ay / f.ax
  const list = raw.length > 2 ? [raw[0]!, raw[raw.length - 1]!] : raw, c = list.reduce((s, q) => s + q.p[0], 0) / list.length, dv = list.length > 1 ? clamp(list[1]!.p[1] - list[0]!.p[1], -0.12, 0.12) : 0
  const half = list.length > 1 ? clamp((list[1]!.p[0] - list[0]!.p[0]) / 2, 0.30, 0.50) : 0.4, cu = clamp(c, -0.16, 0.16), ve = clamp(list.reduce((s, q) => s + q.p[1], 0) / list.length, -0.26, 0.14) * 0.8
  const we = clamp(half * 0.52, 0.17, 0.235)
  const eyes = (list.length > 1 ? list : [list[0]!, list[0]!]).map((q, i): Eye => ({ u: cu + (i ? half : -half) * 1, v: ve + (i ? dv : -dv) / 2, gx: q.e.gx, gy: q.e.gy, shut: q.e.shut, wide: q.e.w ? clamp((q.e.h / q.e.w) * 1.1, 0.55, 1.15) : 0.72 }))
  const [mx, my] = into(f, ...at(lips.f, 0, clamp(lips.mid[4]!, -0.6, 0.6) * 0.5)), vm = clamp(my, ve + 0.5, 0.74), mu = clamp(mx, -0.2, 0.2), mw = clamp((lips.f.ax / f.ax) * 0.86, 0.24, 0.5)
  // nobody's mouth bends as far as a smiley's: half of it stays in the line, the rest goes to the cheeks and the lids
  const deep = Math.max(...lips.mid.map(Math.abs), 0.01), tame = Math.min(0.55, 0.22 / deep), smile = clamp(lips.smile * 2.4, -1, 1)
  const nose = h.nose, vn = clamp(nose && nose.length > 1 ? lerp(into(f, nose[0]!, nose[1]! + (nose[3] ?? 0) / 2)[1], lerp(ve, vm, 0.66), 0.5) : lerp(ve, vm, 0.66), ve + 0.26, vm - 0.14)
  const hairs = by.get('hair') ?? [], low = hairs.length ? Math.max(...hairs.map((s) => into(f, mid(s)[0], s.box.y + s.box.h)[1])) : null
  return { f, r: h.r, eyes, we, ve, vn, nu: lerp(cu, mu, 0.6), mu, vm, mw: mw * (1 + 0.12 * Math.max(0, smile)), mid: lips.mid.map((v) => clamp(v * tame, -0.3, 0.3) * k ** 0), gap: lips.gap.map((g) => clamp(g * 0.7, 0, 0.8)), smile, open: lips.open, brows: (by.get('brow') ?? []).map((s) => s.pts), seed, hang: low, beard: by.has('beard') }
}

/** The table a sitter is drawn on. */
export interface Stage { ink: Ink; light: Vec; key: readonly number[]; firm: number; hatch: number; load: number; angle: number; /** 0 pen .. 1 metal */ metal: number }

export type Cut = 'long' | 'curls'
/** Which way the hair falls when nobody said: long on most, short curls on some. */
export const cutOf = (q: Face): Cut => (q.hang !== null ? (q.hang > 0.25 ? 'long' : 'curls') : unit(q.seed, 70) < 0.66 ? 'long' : 'curls')
