/**
 * What stands behind the subject. Five to nine big quiet shapes that could be a corner of a room, a window, a
 * beach: enough to say where we are, never enough to compete. Every measure comes from the seed.
 */
import type { RGB, SceneObject } from '../../types.ts'
import { type Bounds, type Poly, between, centre, chance, choose, clamp, curve, hull, key, lerp, moved, oval, size, split, toward, within } from './geom.ts'
import { type Cut, type Guide, type Pane, carve, guidesOf, lay } from './panes.ts'
import { Skin, type Plane } from './sheet.ts'
import { type Stage, lightness, mix } from './stage.ts'

/** Colours that were seen together on one canvas (research, section 2, re-measured from the scans). */
interface Scheme { wall: string; wall2: string; dark: string; glass: string; glass2: string; low: string; floor: string; hot: string; motif: string }
export const SCHEMES: Scheme[] = [
  { wall: '#8b8781', wall2: '#c4b79e', dark: '#2a2220', glass: '#93b3bf', glass2: '#4f7f9c', low: '#b0905f', floor: '#553c33', hot: '#cf3f30', motif: '#ece9dd' },
  { wall: '#c8c1bf', wall2: '#85868f', dark: '#23272c', glass: '#a6c0ca', glass2: '#4a7598', low: '#7d7460', floor: '#3d4654', hot: '#2f63a8', motif: '#5b5f6c' },
  { wall: '#5d4031', wall2: '#857b60', dark: '#1d1613', glass: '#8ba3ab', glass2: '#41606f', low: '#94704b', floor: '#38291f', hot: '#d0492b', motif: '#d6c08e' },
  { wall: '#a48469', wall2: '#74837a', dark: '#231a1e', glass: '#a9c4cc', glass2: '#5c8b9c', low: '#484050', floor: '#97784b', hot: '#e3ab2e', motif: '#ece2c4' },
  { wall: '#d0c29e', wall2: '#82917f', dark: '#251d19', glass: '#a9c2bf', glass2: '#4c7c80', low: '#6a4a3a', floor: '#4a4350', hot: '#c9482a', motif: '#8a6f45' },
]
export const schemeOf = (s: Stage) => SCHEMES[Math.floor(chance(key(s.seed, 5), 1) * SCHEMES.length)]!

/**
 * A corner of a room for a sitter whose head fills `h`: two walls, one papered and changing colour on the way down, a
 * dark door that makes the lit cheek jump forward, a window, and the chair. Their edges point at the sitter.
 */
export function room(s: Stage, h: Bounds, floor = 640, drawn = false): void {
  const k = key(s.seed, 11), f = schemeOf(s), c = (v: string) => s.c(v), side = chance(k, 1) < 0.5 ? 1 : -1, w = 7, cx = h.cx, r = clamp(h.w / 2, 90, 260)
  const lean = between(k, 2, -26, 26), corner = clamp(cx - side * r * between(k, 3, 0.15, 0.55), 180, 820), sideX = side > 0 ? 1030 : -30
  s.plane(side > 0 ? [-20, -20, corner + lean, -20, corner - lean, 820, -20, 820] : [corner + lean, -20, 1020, -20, 1020, 820, corner - lean, 820], c(f.wall2), { under: c(f.dark), dir: 1.5, key: key(k, 10), rough: 0.6 })
  /* the papered wall: three colours one below the other, one paper */
  const first = s.plane([corner + lean, -20, sideX, -20, sideX, 820, corner - lean, 820], c(f.wall), { under: c(f.dark), dir: 1.2, key: key(k, 11), rough: 0.55 })
  let last = first
  const y0 = between(k, 40, 170, 260), y1 = y0 + between(k, 41, 150, 230), tints = [s.steps(c(f.wall)).dark, c(f.floor), c(f.dark)], turn = Math.floor(chance(k, 42) * 3)
  for (const [i, y] of [y0, y1].entries()) for (const q of first ? toward(first.p, corner, y, side, between(k, 43 + i, -0.16, 0.16), corner, 9999) : []) last = s.plane(q, tints[(turn + i) % 3]!, { under: c(f.wall), dir: 1.3 + i * 0.2, key: key(k, 45 + i), rough: 0.6 }) ?? last
  if (chance(k, 4) < 0.78) s.paper(first, last, between(k, 47, 84, 108), 4.2, key(k, 48)); else s.stripes(first, 1.571 + lean * 0.002, 46, 9, c(f.motif), { late: 0.03, hi: last })

  const dx = cx + side * r * between(k, 5, 0.55, 0.8), dw = between(k, 6, 120, 180)
  s.shape([dx - side * 20, -20, dx + side * dw, -20, dx + side * (dw - 24), 820, dx + side * 14, 820], c(f.dark), { under: c(f.low), dir: 1.55, key: key(k, 12), rough: 0.8, skin: Skin.crackle }, w * 0.8)

  /* a window on the other side, in a black frame, its panes never the same blue */
  const wx = cx - side * r * between(k, 7, 1.15, 1.35), ww = between(k, 8, 170, 230), top = between(k, 9, 30, 90), bot = floor - between(k, 13, 90, 170), q = (u: number, v: number): [number, number] => [wx - side * u * ww + (v - 0.5) * lean * 0.8, lerp(top, bot, v) + side * u * between(k, 14, -26, 26)]
  s.shape([...q(-0.12, -0.05), ...q(1.12, -0.05), ...q(1.12, 1.05), ...q(-0.12, 1.05)], c(f.dark), { under: c(f.low), dir: 1.5, key: key(k, 15), rough: 0.7 }, w)
  const mid = between(k, 16, 0.4, 0.6), bar = between(k, 17, 0.3, 0.55), night = s.night > 0.4
  for (const [u0, u1, v0, v1, n] of [[0, mid - 0.04, 0, bar - 0.03, 0], [mid + 0.04, 1, 0, bar + 0.05, 1], [0, mid - 0.04, bar + 0.03, 1, 2], [mid + 0.04, 1, bar + 0.11, 1, 3]] as const) {
    const pane = s.plane([...q(u0, v0), ...q(u1, v0), ...q(u1, v1), ...q(u0, v1)], c(n === 0 || n === 3 ? f.glass : f.glass2), { under: s.cream, dir: 1.5 + n * 0.1, key: key(k, 20 + n), rough: 0.95 })
    if (pane && n === 1) for (const t of split(pane.p, ...q((u0 + u1) / 2, (v0 + v1) / 2), 1, side * 0.7)[0]) s.plane(t, night ? c('#d9b45a') : s.cream, { under: c(f.glass), dir: 0.6, key: key(k, 25), rough: 1 })
    if (pane && n === 2 && chance(k, 26) < 0.6) s.stripes(pane, between(k, 27, -0.1, 0.1), 30, 5, s.cream, { late: 0.4, dry: 0.4 })
  }

  /* the wainscot jumps where it passes behind the sitter: two moments of looking */
  // (a floor the visitor drew stays where they put it)
  const ya = floor + (drawn ? -3 : between(k, 30, -26, 10)), yz = drawn ? floor + 4 : ya + between(k, 31, 24, 60) * (chance(k, 32) < 0.5 ? 1 : -1)
  const a = s.shape([-20, ya, cx, ya + 6, cx, 820, -20, 820], c(f.low), { under: c(f.dark), dir: 0.06, key: key(k, 33), rough: 0.6, skin: Skin.sand }, w * 0.8), z = s.shape([cx, yz, 1020, yz - 8, 1020, 820, cx, 820], c(f.floor), { under: c(f.dark), dir: -0.05, key: key(k, 34), rough: 0.6 }, w * 0.8)
  if (chance(k, 35) < 0.5) s.stripes(side > 0 ? a : z, 1.5, 46, 6, null, { late: 0.2 })
  if (h.w > 150 && h.y1 < 700 && s.scene.imagination > 0.4) chair(s, h, key(k, 50), f)
}

/** The back of an armchair showing on both sides of the shoulders: a rail, two knobs, spindles. */
function chair(s: Stage, h: Bounds, k: number, f: Scheme) {
  const reach = Math.min(h.w * 0.98, 390), y = h.y1 - h.h * between(k, 1, -0.02, 0.1), tilt = between(k, 2, -0.09, 0.09) * h.w, wood = s.c(choose(k, 3, ['#b98a3e', '#8a4a2c', f.low, '#2b211c'])), st = s.steps(wood), w = 7, wide = clamp(h.w * 0.085, 16, 34)
  for (const e of [-1, 1]) {
    const x = h.cx + e * reach, y0 = y + e * tilt, post: Poly = [x - wide * 0.5, y0, x + wide * 0.5, y0, x + wide * 0.62 + e * 8, 830, x - wide * 0.62 + e * 8, 830]
    const seat = s.plane([h.cx, y + wide, x, y0 + wide, x + e * 8, 830, h.cx, 830], s.c(e < 0 ? f.hot : f.dark), { key: key(k, 4 + e), under: wood, dir: 1.5, rough: 0.65 })
    s.stripes(seat, 1.571 + e * 0.04, h.w * 0.115, w * 1.25, e < 0 ? s.black : s.cream, { late: 0 })
    s.shape(post, wood, { key: key(k, 7 + e), under: s.black, dir: 1.55, rough: 0.6 }, w)
    for (const q of split(post, x, y0, 0, 1)[s.lee > 0 ? 0 : 1]) s.plane(q, st.dark, { key: key(k, 10 + e), under: wood, dir: 1.55, rough: 0.6 })
    s.shape(oval(x, y0 - wide * 0.7, wide * 0.82, wide * 0.9), st.light, { key: key(k, 13 + e), under: s.black }, w * 0.9)
  }
  const rail: Poly = curve([h.cx - reach, y - tilt - wide * 0.1, h.cx, y - h.h * 0.05, h.cx + reach, y + tilt - wide * 0.1, h.cx + reach, y + tilt + wide * 0.9, h.cx, y - h.h * 0.05 + wide, h.cx - reach, y - tilt + wide * 0.9], true, 5, new Set([0, 2, 3, 5]))
  s.shape(rail, wood, { key: key(k, 16), under: s.black, dir: 0.05, rough: 0.6 }, w)
}

interface View { x: number; y: number; w: number; h: number; k: number; side: number }
/** A window thrown open: sky, a strip of sea, a rail, and one leaf of the shutter swung in. */
function opening(s: Stage, v: View, f: Scheme) {
  const c = (h: string) => s.c(h), { k, side } = v, lean = between(k, 1, -0.05, 0.05) * v.h, q = (u: number, t: number): [number, number] => [v.x + u * v.w + (t - 0.5) * lean, v.y + t * v.h + (u - 0.5) * between(k, 2, -0.06, 0.06) * v.w], sea = between(k, 3, 0.52, 0.66), w = 6.5
  s.shape([...q(-0.09, -0.06), ...q(1.09, -0.06), ...q(1.09, 1.04), ...q(-0.09, 1.04)], c(f.dark), { under: c(f.low), dir: 1.5, key: key(k, 4), rough: 0.7 }, w)
  // outside: water, or roofs, or hills, or nothing but sky. A balcony goes with the roofs and the sky, never with the sea: that window was his
  const view = Math.floor(chance(k, 40) * 4), low = view === 3 ? 1 : sea, block = (u0: number, t0: number, u1: number, t1: number, color: RGB, j: number) => s.plane([...q(u0, t0), ...q(u1, t1), ...q(u1, 1), ...q(u0, 1)], color, { under: c(f.dark), dir: 1.4, key: key(k, 41, j), rough: 0.75 })
  const sky = s.plane([...q(0, 0), ...q(1, 0), ...q(1, low), ...q(0, low)], c(f.glass), { under: s.cream, dir: 1.3, key: key(k, 5), rough: 0.95 })
  if (sky) for (const t of toward(sky.p, ...q(0.5, low * 0.5), 1, -0.9 * side, ...q(0.5, -2))) s.plane(t, s.cream, { under: c(f.glass), dir: 0.5, key: key(k, 7), rough: 1 })
  if (view === 0) {
    const water = s.plane([...q(0, sea), ...q(1, sea), ...q(1, 1), ...q(0, 1)], c(f.glass2), { under: s.c('#1c2b66'), dir: 0.05, key: key(k, 6), rough: 0.8 }), u = between(k, 8, 0.2, 0.75)
    s.stripes(water, 0.02, v.h * 0.07, 4, s.cream, { late: 0.35, dry: 0.5 })
    s.shape([...q(u, sea + 0.05), ...q(u + 0.02, sea - 0.24), ...q(u + 0.17, sea + 0.04)], s.cream, { under: c(f.hot), dir: 1.2, key: key(k, 9) }, w * 0.55); s.plane([...q(u, sea + 0.04), ...q(u + 0.01, sea - 0.17), ...q(u - 0.09, sea + 0.05)], c(f.hot), { under: s.cream, dir: 1.2, key: key(k, 42) })
  } else if (view === 1) {
    const tones = ['#e6d3ae', '#c08a55', '#9d9fb8', '#d9b48a'], tiled = ['#a5532f', '#3a2a22', '#8a4a3a'], from = Math.floor(chance(k, 43) * 4)
    for (let i = 0, u = 0; i < 3; i++) {
      const j = key(k, 44, i), z = i === 2 ? 1 : u + between(j, 1, 0.26, 0.42), t = sea - between(j, 2, -0.08, 0.16), up = between(j, 3, 0.07, 0.13), m = lerp(u, z, between(j, 4, 0.52, 0.72)), front = s.c(tones[(from + i) % 4]!)
      block(u, t, z, t, front, i); block(s.lee > 0 ? m : u, t, s.lee > 0 ? z : m, t, s.steps(front).dark, 10 + i)
      s.shape([...q(u - 0.01, t), ...q(lerp(u, z, 0.24), t - up), ...q(z, t - up * 0.9), ...q(z, t)], s.c(tiled[(from + i) % 3]!), { under: s.black, dir: 0.4, key: key(j, 5), rough: 0.7 }, w * 0.5)
      const x = lerp(u, z, s.lee > 0 ? 0.24 : 0.7); s.plane([...q(x, t + 0.09), ...q(x + 0.055, t + 0.09), ...q(x + 0.055, t + 0.2), ...q(x, t + 0.2)], c(f.dark), { under: front, key: key(j, 6), dir: 1.5 })
      u = z
    }
  } else if (view === 2) {
    const e = chance(k, 45) < 0.5 ? 0 : 1, U = (u: number) => (e ? 1 - u : u)
    s.shape([...q(U(0), sea - 0.02), ...q(U(0.34), sea - 0.2), ...q(U(0.62), sea - 0.06), ...q(U(1), sea - 0.13), ...q(U(1), 1), ...q(U(0), 1)], s.c('#7f7ba0'), { under: s.c('#3c3560'), dir: 0.5, key: key(k, 46), rough: 0.8 }, w * 0.5)
    const near = s.shape([...q(U(0), sea + 0.16), ...q(U(0.55), sea + 0.03), ...q(U(1), sea + 0.12), ...q(U(1), 1), ...q(U(0), 1)], s.c('#5f8a5a'), { under: s.c('#2f4a34'), dir: 0.2, key: key(k, 47), rough: 0.8 }, w * 0.5)
    if (near) for (const t of toward(near.p, ...q(0.5, sea + 0.2), 0.8, e ? -1 : 1, ...q(U(1), 1))) s.stripes(s.plane(t, s.c('#d6b260'), { under: s.c('#8a5a2c'), dir: 0.3, key: key(k, 48), rough: 0.8 }), 0.5 * side, v.h * 0.06, 4, s.c('#8a4a2c'), { late: 0.3, dry: 0.45 })
  } else for (const t of toward([...q(0, 0.55), ...q(1, 0.4), ...q(1, 1), ...q(0, 1)], ...q(0.45, 0.6), 0.5 * side, 1, ...q(side > 0 ? 9 : -9, 0.8))) s.plane(t, c(f.glass2), { under: c(f.glass), dir: 0.9, key: key(k, 49), rough: 0.9 })
  if (view & 1) {
    const rail = lerp(sea, 1, 0.45), n = 7
    for (let i = 1; i < n; i++) s.ink([...q(i / n, rail), ...q(i / n, 1)], 4.5, { key: key(k, 10 + i), dry: 0.15 })
    s.ink([...q(0, rail), ...q(1, rail)], 6, { key: key(k, 20) })
  }
  s.ink([...q(0.5 + between(k, 21, -0.08, 0.08), 0), ...q(0.5, 1)], w * 1.25, { key: key(k, 22) })
  s.ink([...q(0, 0.3), ...q(1, 0.3 + between(k, 23, -0.05, 0.05))], w, { key: key(k, 24) })
  // the shutter
  const e = side > 0 ? 1.09 : -0.09, o = side * between(k, 25, 0.24, 0.36), leaf_ = s.shape([...q(e, -0.06), ...q(e + o, -0.13), ...q(e + o, 1.1), ...q(e, 1.04)], c(f.hot), { under: c(f.dark), dir: 1.5, key: key(k, 26), rough: 0.6 }, w)
  s.stripes(leaf_, -0.14 * side, v.h * 0.062, 4.5, null, { late: 0.02 })
}

/** Walls that meet, with a paper that stops short of the corner. */
function walls(s: Stage, f: Scheme, k: number, floor: number) {
  const c = (h: string) => s.c(h), side = chance(k, 1) < 0.5 ? 1 : -1, x = 500 + side * between(k, 2, 60, 210), lean = between(k, 3, -24, 24)
  const near = s.plane([-20, -20, x + lean, -20, x - lean, floor + 60, -20, floor + 60], c(f.wall2), { under: c(f.dark), dir: 1.4, key: key(k, 4), rough: 0.6 }), far = s.plane([x + lean, -20, 1020, -20, 1020, floor + 60, x - lean, floor + 60], c(f.wall), { under: c(f.dark), dir: 1.7, key: key(k, 5), rough: 0.6 })
  const host = side > 0 ? near : far, b = host!.b, cut = lerp(b.x0, b.x1, between(k, 6, 0.4, 0.62)), t = chance(k, 7)
  const paper = s.plane(toward(host!.p, cut, 300, between(k, 8, -0.08, 0.08), 1, side > 0 ? -999 : 1999, 300)[0] ?? [], s.steps(host!.color).dark, { under: host!.color, dir: 1.5, key: key(k, 9), rough: 0.6 })
  if (t < 0.35) s.stripes(paper, 1.56, 36, 8, c(f.motif), { late: 0.03 }); else if (t < 0.7) s.leaves(paper, 60, c(f.motif), 0.35); else s.lozenges(paper, 80, 116, [c(f.motif), c(f.hot), host!.color], 0.05, 4)
  return { x, side }
}

/** A table tipped up so that nothing on it can hide, a cloth over one corner, a chair pushed in. */
export function table(s: Stage, cx: number, y: number, drawn = false): Plane | null {
  const k = key(s.seed, 31), f = schemeOf(s), c = (h: string) => s.c(h), w = 7
  const { x, side } = walls(s, f, k, y)
  const wx = side > 0 ? between(k, 10, 640, 700) : between(k, 10, 60, 120), wide = between(k, 11, 210, 270)
  if (chance(k, 12) < 0.72) opening(s, { x: wx, y: between(k, 13, 34, 80), w: wide, h: clamp(y - between(k, 14, 90, 170), 160, 420), k: key(k, 15), side: side > 0 ? -1 : 1 }, f)
  // one black upright holds the wall together
  const dx = x - side * between(k, 16, 20, 90), dw = between(k, 17, 60, 120); s.shape([dx, -20, dx + dw, -20, dx + dw - 16, y + 60, dx + 12, y + 60], c(f.dark), { under: c(f.low), dir: 1.55, key: key(k, 18), rough: 0.8, skin: Skin.crackle }, w * 0.7)
  s.shape([-20, y + (drawn ? 3 : 40), 1020, y + (drawn ? -3 : 18), 1020, 830, -20, 830], c(f.floor), { under: c(f.dark), dir: 0.05, key: key(k, 19), rough: 0.6 }, w * 0.8)
  const l = between(k, 20, 70, 150), r = between(k, 21, 860, 940), tip = between(k, 22, -22, 22) * (drawn ? 0.15 : 1), top: Poly = [l + 70, y - tip, r - 60, y + tip, r + 40, 760 + tip, l - 50, 770 - tip]
  s.plane([l + 20, 790, r + 10, 780, r - 20, 830, l + 30, 830], c(f.dark), { under: c(f.low), key: key(k, 23), rough: 0.6 })
  const t = s.shape(top, c(f.low), { under: c(f.dark), dir: 0.04, key: key(k, 24), rough: 0.6, skin: Skin.sand }, w * 1.15)
  // the wood changes along a diagonal, as if two tables were seen
  for (const q of toward(top, cx - side * between(k, 25, 60, 200), y, side * between(k, 26, 0.3, 0.7), 1, cx - side * 999, y + 100)) { const z = s.plane(q, s.steps(c(f.low)).dark, { under: c(f.low), dir: 0.1, key: key(k, 27), rough: 0.65 }); if (chance(k, 28) < 0.55) s.stripes(z, 0.06, 24, 3.6, c(f.low), { late: 0.3, dry: 0.5 }) }
  // the cloth
  const e = side, qx = cx + e * between(k, 29, 130, 260), cloth: Poly = [qx - 120, y + 60 + tip, qx + 130, y + 30, qx + 190, y + 170, qx + 60, 800, qx - 40, y + 210, qx - 160, y + 190], cl = s.shape(cloth, s.cream, { under: c(f.glass), dir: 0.5, key: key(k, 30), rough: 0.9 }, w)
  const p = chance(k, 32); if (p < 0.5) s.checks(cl, 44, c(f.hot), 0.35 * e); else s.stripes(cl, 1.1 * e, 30, 7, c(f.glass2), { late: 0.03 })
  for (const q of toward(cloth, qx, y + 120, 1, 0.55 * e, qx, 9999)) for (const r_ of toward(q, qx + 40, y + 120, 0.2, 1, qx - 999, y)) s.plane(r_, s.c('#9d9fb8'), { under: s.cream, dir: 0.9, key: key(k, 33), rough: 0.8 })
  return t
}

/**
 * For drawings that are not a picture of anything the whole board becomes the picture: a wall, a floor and one dark
 * upright, cut again by the drawing's own longest edges run on to the frame.
 */
export function studio(s: Stage, floor: number | null = null): void {
  const k = key(s.seed, 41), f = schemeOf(s), tones = [f.wall, f.dark, f.wall2, f.glass, f.low, '#ece9dd', f.floor, '#8f8f98'], e = chance(k, 1) < 0.5 ? 1 : -1, im = s.scene.imagination
  const pick = (w: number[]) => (old: number, j: number) => { let r = chance(j, 9) * w.reduce((q, v, i) => q + (i === old ? 0 : v), 0); for (let i = 0; i < w.length; i++) { if (i === old) continue; r -= w[i]!; if (r <= 0) return i } return (old + 1) % w.length }, any = pick([2.2, 1.8, 2, 1.8, 1.6, 1.3, 1.2, 1.6])
  const x = 500 + e * between(k, 2, 90, 240), y = floor ?? between(k, 3, 560, 680)
  let panes: Pane[] = [{ p: [-20, -20, 1020, -20, 1020, 820, -20, 820], c: 0, k }]
  const own: Guide[] = [{ x: e > 0 ? -20 : 1020, y, a: (e > 0 ? 0 : Math.PI) + (floor === null ? between(k, 4, -0.05, 0.05) : 0), k: key(k, 5), hops: floor === null ? 1 : 4 }, { x, y: y - 2, a: -Math.PI / 2 + between(k, 6, -0.07, 0.07), k: key(k, 7), hops: 1 }, { x: x - e * between(k, 8, 90, 150), y: y - 2, a: -Math.PI / 2 + between(k, 9, -0.05, 0.05), k: key(k, 10), hops: 1 }, { x: e > 0 ? 1020 : -20, y: between(k, 11, 180, 330), a: (e > 0 ? Math.PI : 0) + between(k, 12, -0.08, 0.08), k: key(k, 13), hops: 1 }]
  const first = [6, 2, 1, 3], seams: Cut[] = []
  own.forEach((g, i) => { if (im > 0.15 || i < 1) panes = carve(panes, g, 9000, (old, j) => (first[i] === old ? any(old, j) : first[i]!), seams) })
  const drawn = im > 0.2 ? guidesOf(s, 6) : []
  for (const g of drawn) panes = carve(panes, g, 9000, any, seams)
  const laid = lay(s, panes, seams, (i) => s.c(tones[i]!), (q) => ({ dir: between(q.k, 1, 1.0, 2.2), rough: 0.7, skin: q.c === 1 ? Skin.crackle : q.c === 4 ? Skin.sand : 0 }))
  // two of them carry a pattern, and it stops where they stop; the largest quiet ones remember a guitar, a bottle, a door
  let busy = 0, told = 0
  for (const [i, q] of panes.entries()) {
    const p = laid[i], S = size(q.p)
    if (!p || q.c === 1 || S < 24000) continue
    if (busy < 2 && S < 230000 && chance(q.k, 3) < 0.45) {
      busy++
      const t = chance(q.k, 4), st = s.steps(p.color)
      if (t < 0.4) s.stripes(p, 1.55, 40, 9, chance(q.k, 5) < 0.5 ? st.dark : s.c(f.motif), { late: 0.05 }); else if (t < 0.65) s.paper(p, p, 74, 4, q.k); else if (t < 0.85) s.lozenges(p, 88, 124, [st.dark, st.light, s.c(f.hot)], 0.05, 5); else s.dots(p, 48, 5, null)
    } else if (told < 3 && S > 70000 && im > 0.3) { memory(s, p, q.k, Math.floor(chance(k, 14) * 3) + told++) }
  }
}

/** The floor under a chair: three sheets that fan out from behind it, one of them ruled into boards, and the long dark wedge each thing throws. */
export function boards(s: Stage, list: SceneObject[], y: number) {
  const k = key(s.seed, 44), f = schemeOf(s), c = (h: string) => s.c(h), e = s.lee, cx = list.reduce((t, o) => t + o.box.x + o.box.w / 2, 0) / list.length, lean = between(k, 1, -9, 9), base: Poly = [-20, y - lean, 1020, y + lean, 1020, 820, -20, 820]
  // light wood under dark wood and the other way about, or its legs would be lost
  const tone = c(lightness(c(f.floor)) > lightness(c(f.low)) ? f.floor : f.low), st = s.steps(tone), all = s.shape(base, tone, { under: c(f.dark), dir: 0.05, key: key(k, 2), rough: 0.65 }, 6.5)
  if (!all) return
  const at = clamp(cx - e * between(k, 3, 110, 210), 90, 910), to = clamp(cx + e * between(k, 4, 190, 300), 90, 910)
  for (const q of toward(base, at, y, -e * between(k, 5, 0.5, 0.95), 1, at - e * 999, y + 99)) { const z = s.plane(q, st.dark, { under: tone, dir: 1.2, key: key(k, 6), rough: 0.7 }); if (chance(k, 7) < 0.6) s.stripes(z, Math.PI / 2 + e * between(k, 8, 0.5, 0.75), 52, 5, null, { late: 0.1, dry: 0.3 }) }
  for (const q of toward(base, to, y, e * between(k, 9, 0.45, 0.9), 1, to + e * 999, y + 99)) s.plane(q, st.light, { under: tone, dir: 1.9, key: key(k, 10), rough: 0.7 })
  s.ink([at, y, at - e * (820 - y) * 0.7, 820], 5, { key: key(k, 11), dry: 0.2 })
  for (const o of list) {
    const b = o.box, j = key(s.keyOf(o), 90), foot = b.y + b.h, S = Math.max(b.w, b.h), long = S * between(j, 1, 0.75, 1.05), far = clamp(foot - S * between(j, 2, 0.1, 0.2), y + 6, 800), x0 = e > 0 ? b.x + b.w * 0.1 : b.x + b.w * 0.9
    const wedge: Poly = [x0, foot - 3, b.x + b.w * (e > 0 ? 1 : 0), foot + 2, x0 + e * (b.w * 0.8 + long), lerp(far, foot, 0.45), x0 + e * (b.w * 0.7 + long * 0.8), far, x0 + e * b.w * 0.3, Math.max(y + 4, foot - b.w * 0.34)]
    for (const q of within(base, hull(wedge))) s.plane(q, s.night > 0.5 ? s.black : mix(c(f.dark), s.black, 0.4), { under: st.dark, dir: 0.1, key: key(j, 3), rough: 0.75 })
  }
}

/** A thing half remembered on an empty wall: one tone off the wall itself, held by a thin line. */
function memory(s: Stage, on: Plane, k: number, what: number) {
  const x0 = Math.max(0, on.b.x0), x1 = Math.min(1000, on.b.x1), y0 = Math.max(0, on.b.y0), y1 = Math.min(800, on.b.y1), w = x1 - x0, h = y1 - y0, L = lightness(on.color), st = s.steps(on.color)
  const tone = mix(on.color, L > 0.55 ? st.dark : st.light, 0.34), deep = mix(on.color, L > 0.55 ? st.dark : s.black, 0.62), kind = what % 3, e = chance(k, 21) < 0.5 ? 1 : -1
  const put = (p: Poly, c: RGB, j: number) => { for (const q of within(p, on.p)) s.plane(q, c, { under: on.color, dir: on.dir + 0.4, key: key(k, 30 + j), rough: 0.8 }) }, line = (p: Poly, v: number, j: number) => s.ink(p, v, { lo: on, key: key(k, 40 + j), dry: 0.35, taper: 0.2 })
  if (kind === 0) {
    // half a guitar
    const x = lerp(x0, x1, between(k, 22, 0.3, 0.7)), r = Math.min(w * 0.42, h * 0.3, 170), cy = lerp(y0, y1, 0.62), P = (u: number, v: number): [number, number] => [x + e * u * r, cy + v * r], side = curve([...P(0, 1), ...P(0.7, 0.86), ...P(1.0, 0.25), ...P(0.72, -0.3), ...P(0.5, -0.62), ...P(0.68, -1.0), ...P(0.58, -1.42), ...P(0, -1.55)], false, 6)
    put(side, tone, 0); put(oval(x, cy - r * 0.42, r * 0.3), deep, 1); line(side, 5, 0)
    for (let i = 0; i < 4; i++) line([x + e * (i - 1.2) * r * 0.075, cy + r * 0.7, x + e * (i - 1.2) * r * 0.06, Math.max(y0 + 8, cy - r * 2.6)], 2.6, 2 + i)
    line([...P(-0.05, 0.5), ...P(0.42, 0.46)], 7, 7)
  } else if (kind === 1) {
    // the panels of a door
    const a = Math.min(w, h) * 0.14, m = lerp(y0, y1, between(k, 23, 0.42, 0.6))
    for (const [i, [t, b]] of ([[y0 + a, m - a * 0.35], [m + a * 0.35, y1 - a]] as const).entries()) if (b - t > 60) { const p: Poly = [x0 + a, t, x1 - a, t + 4 * e, x1 - a, b, x0 + a, b - 4 * e]; put(p, i ? tone : mix(on.color, tone, 0.6), i); line([...p, p[0]!, p[1]!], 4, i); s.line([x0 + a + 13, b - 12, x0 + a + 12, t + 13, x1 - a - 12, t + 15], 3, s.steps(on.color).light, { lo: on, key: key(k, 50 + i), dry: 0.4 }) }
  } else {
    // a bottle and the glass beside it, in two tones
    const r = Math.min(w * 0.16, h * 0.16, 62), x = lerp(x0, x1, between(k, 24, 0.25, 0.75)), b = lerp(y0, y1, 0.92), t = b - Math.min(h * 0.86, r * 6.4), sh = lerp(t, b, 0.42), body: Poly = curve([x - r, b, x - r, sh, x - r * 0.36, lerp(t, sh, 0.55), x - r * 0.36, t, x + r * 0.36, t, x + r * 0.36, lerp(t, sh, 0.55), x + r, sh, x + r, b], true, 4, new Set([0, 3, 4, 7]))
    put(body, deep, 0); for (const q of split(body, x, b, 0.03, 1)[e > 0 ? 0 : 1]) put(q, tone, 1)
    // only the side in shadow is drawn
    const half_ = body.length / 4 | 0; line(e > 0 ? body.slice(half_ * 2 - 2) : body.slice(0, half_ * 2 + 2), 5, 0)
    const gx = x + e * r * 2.9, g: Poly = [gx - r * 0.95, b - r * 3, gx + r * 0.95, b - r * 3.1, gx + r * 0.7, b, gx - r * 0.7, b]; put(g, mix(on.color, s.cream, 0.45), 2); put([gx - r * 0.82, b - r * 1.5, gx + r * 0.82, b - r * 1.7, gx + r * 0.7, b, gx - r * 0.7, b], tone, 3); line([g[0]!, g[1]!, g[6]!, g[7]!, g[4]!, g[5]!], 3.6, 1)
  }
}

/* ------------------------------------------------------------------ the empty board */

/** A guitar in two halves that were not cut from the same cloth. From its foot (x0, y0) to its head (x1, y1). */
export function guitar(s: Stage, x0: number, y0: number, x1: number, y1: number, wide: number, k: number, w: number, tint?: RGB, own?: { p: Poly; l: number; hole?: ArrayLike<number> }) {
  const L = Math.hypot(x1 - x0, y1 - y0), ax = (x1 - x0) / L, ay = (y1 - y0) / L, B = own?.l ?? L * 0.56, P = (u: number, v: number): [number, number] => [x0 + ax * u - ay * v, y0 + ay * u + ax * v], h = wide / 2
  const half = (e: number, slip: number): Poly => { const q = curve([...P(0.0 + slip, 0), ...P(B * 0.02 + slip, e * h * 0.62), ...P(B * 0.2 + slip, e * h), ...P(B * 0.42 + slip, e * h * 0.84), ...P(B * 0.58 + slip, e * h * 0.55), ...P(B * 0.74 + slip, e * h * 0.72), ...P(B * 0.9 + slip, e * h * 0.66), ...P(B + slip, e * h * 0.2), ...P(B + slip, 0)], false, 6); return q }
  const honey = tint ?? s.c('#cf9440'), st = s.steps(honey), slip = between(k, 1, 0.03, 0.07) * L * (chance(k, 2) < 0.5 ? 1 : -1) * (own ? 0.3 : 1), e = s.lee, dir = Math.atan2(ay, ax)
  thrownOn(s, [...P(L * 0.04, e * h * 1.5), ...P(B * 0.55, e * h * 1.35), ...P(B * 1.1, e * h * 0.9), ...P(B * 0.9, 0), ...P(-L * 0.05, 0)], k)
  // neck first, so that the body sits on it
  const nw = wide * 0.085, neck: Poly = [...P(B * 0.7, -nw), ...P(L * 0.9, -nw * 0.8), ...P(L * 0.9, nw * 0.8), ...P(B * 0.7, nw)], nk = s.shape(neck, s.c('#2b1d17'), { key: key(k, 3), under: honey, dir, rough: 0.5 }, w * 0.8)
  s.stripes(nk, dir + 1.571, L * 0.035, w * 0.4, s.cream, { late: 0 })
  s.shape([...P(L * 0.89, -nw * 1.7), ...P(L * 1.0, -nw * 1.3), ...P(L * 1.02, nw * 1.6), ...P(L * 0.89, nw * 1.3)], s.c('#8c3a2e'), { key: key(k, 4), under: s.black, dir }, w * 0.8)
  for (const [i, v] of [-1, 1].entries()) for (let j = 0; j < 3; j++) s.ink([...P(L * (0.91 + j * 0.035), v * nw * 1.3), ...P(L * (0.91 + j * 0.035), v * nw * 2.5)], w * 0.8, { key: key(k, 5 + i, j), taper: 0 })
  // the visitor's own box, sawn down the middle
  const cut = own && split(own.p, x0, y0, ax, ay).map((l) => l.sort((p, q) => size(q) - size(p))[0]), side = (v: number) => cut?.find((q) => q && ((centre(q)[1] - y0) * ax - (centre(q)[0] - x0) * ay) * v > 0)
  const lit = s.shape(side(-e) ?? half(-e, 0), honey, { key: key(k, 10), under: s.c('#97491f'), dir: dir + 0.1, rough: 0.5 }, w), dark = s.shape(moved(side(e) ?? half(e, slip), side(e) ? ax * slip : 0, side(e) ? ay * slip : 0), chance(k, 11) < 0.5 ? s.c('#2f63a8') : st.dark, { key: key(k, 12), under: s.black, dir: dir - 0.3, rough: 0.6 }, w)
  s.stripes(lit, dir, wide * 0.055, w * 0.45, st.dark, { late: 0.35, dry: 0.55 })
  if (chance(k, 13) < 0.5) s.dots(dark, wide * 0.13, wide * 0.02, s.cream); else s.stripes(dark, dir + 1.2, wide * 0.09, w * 0.6, null, { late: 0.2 })
  // the hole, its ring, the bridge and the strings
  const at = own?.hole, [sx, sy] = at ? [at[0]!, at[1]!] : P(B * 0.6, 0), r = at ? at[2]! / 1.35 : wide * 0.145; s.shape(oval(sx, sy, r * 1.35), s.cream, { key: key(k, 14), under: honey }, w * 0.7); s.plane(oval(sx, sy, r), s.black, { key: key(k, 15), under: st.dark })
  s.shape([...P(B * 0.17, -h * 0.36), ...P(B * 0.225, -h * 0.36), ...P(B * 0.225, h * 0.36), ...P(B * 0.17, h * 0.36)], s.c('#2b1d17'), { key: key(k, 16), under: honey }, 0)
  for (let i = 0; i < 4; i++) { const v = (i - 1.5) * nw * 0.42; s.line([...P(B * 0.2, v * 1.5), ...P(L * 0.93, v)], Math.max(1.6, w * 0.32), i & 1 ? s.black : s.cream, { key: key(k, 20 + i), swell: 0, dry: 0.1, taper: 0 }) }
}
const thrownOn = (s: Stage, p: Poly, k: number) => { s.plane(p, s.c('#231d1b'), { under: s.c('#33705a'), dir: 0.3, key: key(k, 99), rough: 0.8 }) }

/** What he would have had lying about. Which things, on which side and how tipped is up to the seed. */
export function stillLife(s: Stage) {
  const k = key(s.seed, 51), y = between(k, 1, 400, 440)
  table(s, 500, y)
  const e = chance(k, 2) < 0.5 ? 1 : -1, X = (u: number) => 500 + e * u, w = 7.5
  // newspaper: a plane of paper with ruled lines, no words anyone could read
  const np = s.shape([X(-250), y + 60, X(-20), y + 30, X(30), y + 250, X(-210), y + 285], s.cream, { key: key(k, 3), under: s.c('#c9a05e'), dir: 0.1, rough: 0.8 }, w * 0.8)
  s.stripes(np, -0.13 * e, 15, 3, s.c('#5b5650'), { late: 0.45, dry: 0.6 })
  guitar(s, X(-260), y + 300, X(70), y - 250, 235, key(k, 4), w)
  // bottle
  const bx = X(170), by = y + 170, bh = between(k, 5, 300, 350), bw = 82, green = s.c(['#2f6b52', '#1f3f6b', '#5b2f3c'][Math.floor(chance(k, 6) * 3)]!), bt = curve([bx - bw / 2, by, bx - bw / 2, by - bh * 0.55, bx - bw * 0.2, by - bh * 0.74, bx - bw * 0.17, by - bh, bx + bw * 0.17, by - bh, bx + bw * 0.2, by - bh * 0.74, bx + bw / 2, by - bh * 0.55, bx + bw / 2, by], true, 4, new Set([0, 1, 3, 4, 6, 7]))
  s.plane([bx + s.lee * 20, by - bh * 0.6, bx + s.lee * 150, by - bh * 0.44, bx + s.lee * 130, by + 30, bx, by + 14], s.c('#231d1b'), { key: key(k, 7), under: s.c('#46366f'), rough: 0.8, dir: 1.4 })
  s.plane(bt, green, { key: key(k, 8), under: s.black, dir: 1.5, rough: 0.5 })
  for (const q of toward(bt, bx + s.lee * 6, by, 0.02, 1, bx + s.lee * 999, by)) s.plane(q, s.c('#1b1a1c'), { key: key(k, 9), under: green, dir: 1.55, rough: 0.5 })
  const lab = s.shape([bx - bw * 0.52, by - bh * 0.42, bx + bw * 0.52, by - bh * 0.44, bx + bw * 0.52, by - bh * 0.15, bx - bw * 0.52, by - bh * 0.13], s.c('#ecbd36'), { key: key(k, 10), under: s.cream, dir: 0, rough: 0.6 }, w * 0.7)
  for (const q of toward(lab!.p, bx + s.lee * 6, by, 0.02, 1, bx + s.lee * 999, by)) s.plane(q, s.cream, { key: key(k, 11), under: s.c('#ecbd36'), rough: 0.7 })
  s.ink([bx - bw * 0.3, by - bh * 0.34, bx - bw * 0.05, by - bh * 0.24, bx + bw * 0.12, by - bh * 0.35, bx + bw * 0.34, by - bh * 0.25], w * 0.7, { key: key(k, 12) })
  s.contour(bt, w, key(k, 13))
  s.ink([bx - bw * 0.18, by - bh * 0.9, bx + bw * 0.18, by - bh * 0.91], w * 0.7, { key: key(k, 14) })
  // a dish with fruit, seen from the side and from above at once
  const dx = X(330), dy = y + 150, dr = 108
  s.shape([dx - 14, dy, dx + 14, dy, dx + 30, dy + 74, dx + 58, dy + 88, dx - 58, dy + 88, dx - 30, dy + 74], s.cream, { key: key(k, 15), under: s.c('#9d9fb8'), dir: 1.5 }, w * 0.8)
  const bowl = oval(dx, dy - 14, dr, 46, -0.05 * e); s.shape(bowl, s.c('#8fbada'), { key: key(k, 16), under: s.cream, dir: 0.1, rough: 0.7 }, w); for (const q of toward(bowl, dx, dy - 14, 1, 0.08, dx, 9999)) s.plane(q, s.cream, { key: key(k, 17), under: s.c('#8fbada'), rough: 0.8 })
  const fruit = [['#d8423f', -52, -44, 36], ['#ecbd36', 10, -58, 40], ['#5f9560', 60, -40, 33]] as const
  for (const [i, [h, fx, fy, r]] of fruit.entries()) { const o = oval(dx + fx * e, dy + fy, r, r * 0.95), c = s.c(h), st = s.steps(c); s.plane(o, c, { key: key(k, 18 + i), under: st.dark, rough: 0.5, dir: 0.9 }); for (const q of toward(o, dx + fx * e + s.lee * r * 0.15, dy, 0.35 * s.lee, 1, dx + s.lee * 999, dy)) s.plane(q, st.dark, { key: key(k, 22 + i), under: c, rough: 0.6, dir: 1.3 }); s.ink(o, w * 0.8, { closed: true, key: key(k, 26 + i) }); s.ink([dx + fx * e, dy + fy - r * 0.8, dx + fx * e + 4, dy + fy - r * 1.2], w * 0.7, { key: key(k, 30 + i) }) }
  s.ink(curve([dx - dr, dy - 12, dx - dr * 0.5, dy + 26, dx, dy + 33, dx + dr * 0.5, dy + 26, dx + dr, dy - 12]), w, { key: key(k, 34) })
}
