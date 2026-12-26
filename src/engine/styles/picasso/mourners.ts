/**
 * The people of the Blue Period: long, thin and bowed, heavy lids in deep sockets, one long line for brow and nose,
 * dark hair as a single mass, bony hands. The visitor's outline, eyes and smile stay; they only grow quieter.
 */
import { type CleanStroke, Material, type RGB, type SceneObject } from '../../types.ts'
import { type Poly, band, between, bounds, chance, choose, clamp, curve, key, lerp, oval, turned } from './geom.ts'
import { skullOf } from './beings.ts'
import { strokesOf } from './cuts.ts'
import { type Dusk, ball } from './evening.ts'
import { fromLab, hex, mix, shade, toLab } from './stage.ts'
import { type Person, gesture, headgear, locksOf, spikes, whoIs, young } from './people.ts'
import { type Bust, type Flesh, portrait } from './visage.ts'
import { hand } from './hands.ts'
import { moulding } from './things.ts'

export type Portray = (s: Dusk, o: SceneObject, k: number) => void

const FLESH: [string, string, string, string, string, string, string, string][] = [
  ['#d6d3b4', '#b9bfa2', '#97a891', '#5f8283', '#356070', '#173f52', '#4f4d5c', '#8d7c80'],
  ['#dccfa4', '#c0b389', '#9d9b80', '#66807c', '#3a616a', '#1a4050', '#5b4a51', '#9b7f76'],
  ['#c9d3c0', '#a6bcae', '#82a09b', '#537c86', '#2f5a6c', '#153b50', '#474d61', '#7d7884'],
]
function flesh(s: Dusk, k: number, tint: RGB | null): Flesh {
  const t = choose(k, 90, FLESH).map((q) => hex(q)), base = t[2]!, own = tint ? s.tint(tint) : null
  // a face the visitor coloured keeps that colour through all its steps
  const c = t.map((q) => { let l = toLab(q); if (own) { const o = toLab(own), b = toLab(base); const f = Math.min(1, l[0] / 0.6) * (o[1] > b[1] + 0.03 ? 0.42 : 0.8); l = [l[0] + (o[0] - b[0]) * 0.3, l[1] + (o[1] - b[1]) * f, l[2] + (o[2] - b[2]) * f] } return s.night > 0 ? fromLab([l[0] * (1 - 0.12 * s.night), l[1] - 0.004 * s.night, l[2] - 0.012 * s.night]) : fromLab(l) })
  return { hi: c[0]!, light: c[1]!, base: c[2]!, half: c[3]!, shade: c[4]!, deep: c[5]!, lip: c[6]!, lip2: c[7]! }
}
/** dark ones first; the last four are pale, for whoever stands before the dark */
const CLOTH: [string, string][] = [['#1f4a5e', '#6f9196'], ['#143a4e', '#5b7f84'], ['#2a5562', '#9dbab4'], ['#173a63', '#7a9fae'], ['#24454a', '#4d7683'], ['#8fb3ba', '#2f5f78'], ['#b3cdbd', '#3c6e85'], ['#7d8a6c', '#24454a'], ['#6f9fb5', '#173a63']]
/** a sitter close by wears black more often than not */
const SUNDAY: [string, string][] = [['#10293a', '#5b7f84'], ['#1a222b', '#6f9196'], ['#231f1d', '#7d8a6c'], ['#0f2433', '#8fa9ab']]
/** Somebody who stands there alone wears the long dark robe; among others each gets a colour of their own, or nobody could tell them apart. */
const lonely = (s: Dusk, o: SceneObject): boolean => s.scene.imagination > 0.3 && !s.scene.objects.some((q) => q !== o && q.kind === 'figure')
const ROBES: [string, string][] = [['#12303f', '#4d7683'], ['#17324f', '#5b7f9a'], ['#1b3a40', '#5f8580'], ['#22303a', '#6a838a']]
function sombre(s: Dusk, k: number, o: SceneObject): [string, string] {
  const b = o.box, L = (h: string) => toLab(hex(h))[0], back = toLab(s.behind(b.x + b.w / 2, b.y + b.h * 0.45))[0], clear = ROBES.filter((c) => Math.abs(L(c[0]) - back) > 0.09)
  return choose(k, 61, clear.length ? clear : ROBES)
}
/** What to wear: it has to stand clear of the wall or the sky behind, and of whoever stands beside. */
function wear(s: Dusk, k: number, o: SceneObject): [string, string] {
  if (o.kind === 'figure' && lonely(s, o)) return sombre(s, k, o)
  const b = o.box, L = (h: string) => toLab(hex(h))[0], back = toLab(s.behind(b.x + b.w / 2, b.y + b.h * (o.kind === 'face' ? 0.95 : 0.45)))[0], near = o.kind === 'face', clear = (near ? [...SUNDAY, ...CLOTH] : CLOTH).filter((c) => Math.abs(L(c[0]) - back) > (near ? 0.11 : 0.15)), list = clear.length > 1 ? clear : CLOTH
  const all = s.scene.objects.filter((q) => q.kind === 'figure'), at = all.indexOf(o)
  // (a head on its own among people standing is not one of them)
  return at >= 0 && all.length > 1 ? list[(Math.floor(chance(s.keyOf(all[0]!), 61) * list.length) + at * 2 + (at >> 1)) % list.length]! : choose(k, 61, list)
}

function sitter(s: Dusk, k: number, o: SceneObject, v?: Person): Bust {
  // long hair or a skirt in the drawing settles who it is
  const h = locksOf(s.scene, o, o.parts.head?.[1] ?? o.parts.skull?.[1] ?? o.box.y + o.box.h * 0.5), locks = h.long || o.strokes.some((i) => ['dress', 'skirt'].includes(s.scene.strokes[i]!.role)) || !!o.parts.skirt, man = v ? v.man && !h.long : !locks && chance(k, 60) < (h.drawn ? 0.75 : 0.42), c = wear(s, k, o), own = hex(choose(k, 65, ['#0f1f2b', '#122634', '#16232b', '#0d1b29', '#2b2a24', '#6a6428']))
  return { hair: man ? (v?.bare ? 'crop' : choose(k, 62, ['crop', 'cap', 'crop'] as const)) : choose(k, 62, h.long ? (['long'] as const) : locks ? (['long', 'bun', 'long'] as const) : (['bun', 'long', 'mantle', 'bun'] as const)), beard: man && chance(k, 63) < 0.6, shut: chance(k, 64) < 0.42, cloth: [s.dusk(hex(c[0]), s.night * 0.4), s.dusk(hex(c[1]), s.night * 0.4)], dark: h.color ? mix(own, shade(s.tint(h.color), -0.14), 0.62) : own }
}

const grown = (b: { x: number; y: number; w: number; h: number }, d: number) => bounds([b.x - d, b.y - d, b.x + b.w + d, b.y + b.h + d])
export const face: Portray = (s, o, k) => {
  const f = skullOf(s, o), b = bounds(f.out), im = s.scene.imagination
  if (Math.min(b.w, b.h) < 10) return
  // shoulders drawn under the face, or a picture frame round it, make it a sitter; the coat ends where the picture does
  const torso = strokesOf(s, o).filter((q) => q.role === 'body' || q.role === 'arm'), hung = s.scene.objects.find((q) => q !== o && q.parts.frame && q.box.x < b.x0 && q.box.x + q.box.w > b.x1 && q.box.y < b.y0 && q.box.y + q.box.h > b.y1), win = hung && (s.openings.get(hung) ?? grown(hung.box, -moulding(hung.box) * 0.8))
  const low = win ? win.y1 - 1 : torso.length && s.scene.mood !== 'portrait' ? Math.max(b.y1 + b.h * 0.9, ...torso.map((q) => q.box.y + q.box.h)) : 830, wide = win ? Math.min(b.cx - win.x0, win.x1 - b.cx) : 999
  if (win) {
    // a picture of its own inside the frame: evening air over a dark shore
    const q = win, { x0, y0, x1, y1 } = win, y = lerp(y0, y1, between(k, 95, 0.5, 0.66)), air = s.dusk(hex(choose(k, 96, ['#3f7484', '#4d7f86', '#2f6488'])), s.night * 0.4), at = { mat: Material.object, detail: 0.35, flow: { mode: 'angle' as const, at: [0.08] as [number], force: 0.7 } }
    s.fill([x0, y0, x1, y0, x1, y1, x0, y1], air, { ...at, to: shade(air, -0.10), grad: [x0, y, x0, y0] }); s.fill(curve([x0, y, lerp(x0, x1, 0.35), y - q.h * 0.03, lerp(x0, x1, 0.7), y + q.h * 0.02, x1, y - q.h * 0.015, x1, y1, x0, y1], true, 5, new Set([0, 3, 4, 5])), shade(air, -0.17), { ...at, to: shade(air, -0.24), grad: [x0, y, x0, y1] })
  }
  const hats = headgear(s.scene, o, b), tufts = spikes(s.scene, o, b), dyed = tufts.find((t) => !t.q.neutral), wild = tufts.length > 0, sat = sitter(s, k, o, hats.length || wild ? { man: !o.strokes.some((i) => s.scene.strokes[i]!.role === 'hair' && s.scene.strokes[i]!.box.y + s.scene.strokes[i]!.box.h > b.cy + b.h * 0.1), child: false, hats, bare: true } : undefined), who: Bust = wild ? { ...sat, hair: 'crop', dark: dyed ? mix(sat.dark, shade(s.tint(dyed.q.color), -0.14), 0.62) : sat.dark } : sat
  const warp = portrait(s, k, { ...f, hats, tufts: tufts.map((t) => t.p) }, flesh(s, k, o.tint), who, im > 0.3 && ((s.scene.mood === 'portrait' && b.w > 130) || ((win || torso.length) && b.w > 30 && low > b.y1 + b.h * 0.3)) ? [low, wide] : null, im)
  // spectacles, freckles, whatever else they drew on it
  // (teeth belong to a mouth that is no longer so wide)
  const lips = f.mouth, tooth = (q: CleanStroke) => !!lips && q.box.h < b.h * 0.25 && q.box.x > lips[0]! - 6 && q.box.x + q.box.w < lips[4]! + 6 && q.box.y + q.box.h > Math.min(lips[1]!, lips[3]!, lips[5]!) - b.h * 0.06 && q.box.y < Math.max(lips[1]!, lips[3]!, lips[5]!) + b.h * 0.12
  if (o.outline) for (const q of strokesOf(s, o)) if (q.thin && !tooth(q) && !['outline', 'eye', 'eyeL', 'eyeR', 'pupil', 'brow', 'mouth', 'nose', 'hair', 'lock', 'body', 'arm', 'hat', 'ear', 'shoulder'].includes(q.role) && !hats.some((h) => h.q === q)) { const p: Poly = []; for (let i = 0; i < q.pts.length; i += 2) p.push(...warp(q.pts[i]!, q.pts[i + 1]!)); s.edge(p, clamp(b.w * 0.012, 2, 6), { closed: q.closed }) }
}

/** A tube from joint to joint, thick to thin. */
const tube = (p: number[], w0: number, w1: number): Poly => band(curve(p, false, 5), (t) => lerp(w0, w1, t) * (1 + 0.12 * Math.sin(Math.PI * t)))

/** Where somebody stands, and how broad they are. */
export function stance(o: SceneObject): { px: number; foot: number; W: number } {
  const b = o.box, P = o.parts, [, hy, hr] = P.head ? [P.head[0]!, P.head[1]!, P.head[2]!] : [b.x + b.w / 2, b.y + b.h * 0.12, b.h * 0.1], foot = b.y + b.h, S = foot - hy + hr
  return { px: P.body && P.body.length >= 4 ? P.body[2]! : P.head ? P.head[0]! : b.x + b.w / 2, foot, W: clamp(hr * 0.8, S * 0.05, S * 0.095) }
}
/** Where a garment begins and ends at a height, so that a fold never leaves it. */
const rimOf = (p: Poly, y: number, or: [number, number]): [number, number] => { let a = 1e9, z = -1e9; for (let i = 0, n = p.length; i < n; i += 2) { const y0 = p[i + 1]!, y1 = p[(i + 3) % n]!; if (y0 > y === y1 > y) continue; const x = lerp(p[i]!, p[(i + 2) % n]!, (y - y0) / (y1 - y0)); a = Math.min(a, x); z = Math.max(z, x) } return a < z ? [a, z] : or }

/** Someone standing on their thin legs, the head let down on the chest: she in a long garment, he in a shirt and trousers that end above bare feet. */
export const figure: Portray = (s, o, k) => {
  const b = o.box, P = o.parts, im = s.scene.imagination, [hx, hy, hr] = P.head ? [P.head[0]!, P.head[1]!, P.head[2]!] : [b.x + b.w / 2, b.y + b.h * 0.12, b.h * 0.1], [nx, nape, px, hip] = P.body && P.body.length >= 4 ? [P.body[0]!, P.body[1]!, P.body[2]!, P.body[3]!] : [hx, hy + hr, hx, b.y + b.h * 0.62]
  const foot = b.y + b.h, S = foot - hy + hr, F = flesh(s, k, null), was = whoIs(s.scene, o, k), alone = lonely(s, o), v = alone && was.man && !was.hats.length ? { ...was, man: false } : was, who = sitter(s, k, o, alone ? was : v), own = o.tint ? s.tint(o.tint) : null, main = own ? mix(own, who.cloth[0], 0.25) : who.cloth[0], other = own ? shade(own, 0.12) : who.cloth[1], lee = s.lee, large = b.h > 260, kid = im > 0.3 && young(o), W = clamp(hr * 0.8, S * 0.05, S * (kid ? 0.11 : 0.095)), w = clamp(S * 0.0084, 1.6, 5.2)
  // his people stand six to seven heads tall (La Vie 6.6 to 7.2), a doodle three: the head gives up its room to the trunk, and the hips move up to where legs begin
  const small = lerp(1, clamp(S / (hr * (kid ? 11 : v.child ? 12.4 : 16)), 0.26, lerp(1, 0.74, im)), clamp(im * 1.4)), ny = nape - hr * (1 - small) * 1.75, py = lerp(hip, Math.min(hip, foot - S * (kid ? 0.38 : v.child ? 0.44 : 0.49)), clamp(im * 1.2))
  const arms = P.arms && P.arms.length >= 8 ? [P.arms.slice(0, 4), P.arms.slice(4, 8)] : [[nx, ny + W, nx - W * 1.6, lerp(ny, py, 0.95)], [nx, ny + W, nx + W * 1.6, lerp(ny, py, 0.95)]], legs = P.legs && P.legs.length >= 8 ? [P.legs.slice(0, 4), P.legs.slice(4, 8)] : [[px, py, px - W * 0.6, foot], [px, py, px + W * 0.6, foot]]
  // the whole body leans into one long curve and the head hangs forward from it
  const d = chance(k, 2) < 0.5 ? 1 : -1, bend = im * between(k, 6, 0.55, 1.0) * W * (kid ? 0.2 : 1), sx0 = nx - d * bend * 0.25, sy0 = ny + W * 0.1, wx = lerp(nx, px, 0.5) - d * bend, wy = lerp(ny, py, 0.55), jx = nx + d * bend * 0.55, jy = lerp(hy, sy0 - hr * small * 1.36, im * 0.9)
  const hem = v.man ? Math.min(py + W * between(k, 3, 0.75, 1.1), lerp(py, foot, 0.34)) : lerp(py, foot, v.child || kid ? between(k, 3, 0.5, 0.62) : between(k, 3, alone ? 0.66 : 0.58, alone ? 0.8 : 0.74)), byX = [...legs].sort((a, z) => a[2]! - z[2]!) as [number[], number[]], span = [byX[0][2]!, byX[1][2]!] as const
  // bare legs and long feet
  for (const [i, l] of byX.entries()) {
    const j = i ? 1 : -1, x0 = px + j * W * 0.40, tx = l[2]!, ty = Math.min(foot, l[3]!), kx = lerp(x0, tx, 0.5) + d * W * 0.12, q = tube([x0, py, kx, lerp(py, ty, 0.52), lerp(kx, tx, 0.6), lerp(py, ty, 0.78), tx, ty - W * 0.12], W * 0.5, W * 0.21), dark = j === lee
    s.fill(q, dark ? F.half : F.light, { mat: Material.skin, bulge: 0.85, detail: large ? 0.55 : 0.85, to: dark ? F.shade : F.base, grad: [x0 - lee * W, py, x0 + lee * W, py] }); s.edge([...q, q[0]!, q[1]!], w * 0.9, { key: key(k, 10 + i), alpha: 0.75 })
    const f = curve([tx - j * W * 0.18, ty - W * 0.28, tx + j * W * 0.20, ty - W * 0.24, tx + j * W * 0.62, ty - W * 0.09, tx + j * W * 1.08, ty - W * 0.02, tx + j * W * 1.04, ty + W * 0.08, tx - j * W * 0.24, ty + W * 0.10], true, 5); s.fill(f, dark ? F.half : F.light, { mat: Material.skin, bulge: 0.5, detail: 0.85 }); s.edge([...f, f[0]!, f[1]!], w * 0.85, { key: key(k, 12 + i), alpha: 0.75 })
    if (!v.man) continue
    // trousers, too wide and too short: one leg in the light, one in the shade
    const leg = shade(mix(main, other, 0.42), dark ? -0.075 : 0.035), end = v.child || kid ? 0.56 : between(k, 80 + i, 0.76, 0.84), run = [x0 - j * W * 0.02, py - W * 0.35, lerp(x0, kx, 0.9) + j * W * 0.06, lerp(py, ty, 0.42), lerp(kx, tx, (end - 0.42) / 0.62), lerp(py, ty, end)], tr = tube(run, W * 0.62, W * 0.44), sheen = { mat: Material.cloth, part: s.volume(), bulge: 0.85, detail: large ? 0.4 : 0.7, flow: { mode: 'angle' as const, at: [Math.atan2(ty - py, tx - x0)] as [number], force: 0.7 } }
    s.fill(tr, leg, { ...sheen, to: shade(leg, -0.11), grad: [x0 - lee * W * 0.6, py, x0 + lee * W * 0.7, py] })
    for (let n = 0; n < (large ? 4 : 2); n++) { const u = between(k, 82 + n + i * 7, 0.06, 0.4), t = Math.min(end - 0.03, u + between(k, 90 + n + i * 7, 0.28, 0.5)), e = between(k, 98 + n + i * 7, 0.22, 0.78), h = W * between(k, 106 + n + i * 7, 0.1, 0.2), l: number[] = [], r: number[] = []
      for (let m = 0; m <= 6; m++) { const v = m / 6, y = lerp(py, ty, lerp(u, t, v)), [a, z] = rimOf(tr, y, [x0, x0]), c = lerp(a, z, e), g = h * 0.5 * Math.sin(Math.PI * (0.08 + 0.84 * v)); l.push(Math.max(a + 0.5, c - g), y); r.unshift(Math.min(z - 0.5, c + g), y) }
      s.fill([...l, ...r], shade(leg, n & 1 ? 0.09 : -0.12), { ...sheen, detail: 0.6 }) }
    s.edge([...tr, tr[0]!, tr[1]!], w * 1.15, { key: key(k, 114 + i), alpha: 0.85 })
  }
  const V = s.volume(), cloth = { mat: Material.cloth, part: V, bulge: 0.85, detail: large ? 0.35 : 0.65 } as const, wide = v.man ? 0.12 : v.child || kid ? 0.35 : 0.55, L = Math.min(px - W * 1.0, lerp(px, span[0], wide) - W * 0.45), R = Math.max(px + W * 1.0, lerp(px, span[1], wide) + W * 0.45)
  const robe = curve([sx0 - W * 0.30, sy0 - W * 0.05, sx0 - W * 0.95, sy0 + W * 0.62, wx - W * 0.86, wy, px - W * 0.98, py, L, hem, lerp(L, R, 0.33), hem + W * 0.18, lerp(L, R, 0.7), hem - W * 0.05, R, hem + W * 0.07, px + W * 0.98, py, wx + W * 0.86, wy, sx0 + W * 0.95, sy0 + W * 0.62, sx0 + W * 0.30, sy0 - W * 0.05], true, 5, new Set([0, 4, 7, 11]))
  s.fill(robe, shade(main, 0.05), { ...cloth, to: shade(main, -0.13), grad: [px - lee * W * 1.2, py, px + lee * W * 1.4, py] })
  const rim = (y: number) => rimOf(robe, y, [px - W, px + W])
  const fold = (t: number, y0: number, wide: number): Poly => { const l: number[] = [], r: number[] = []; for (let i = 0; i <= 8; i++) { const u = i / 8, y = lerp(y0, hem - W * 0.06, u), [a, z] = rim(y), c = lerp(a, z, lerp(0.5, t, 0.45 + 0.55 * u)), h = wide * 0.5 * Math.sin(Math.PI * Math.min(0.86, 0.06 + u * 0.8)); l.push(Math.max(a, c - h), y); r.unshift(Math.min(z, c + h), y) } return [...l, ...r] }
  // long folds
  for (let i = 0; i < (large ? 7 : 3); i++) { const n = large ? 7 : 3, t = (i + 0.5) / n; s.fill(fold(t, lerp(ny, py, 0.3 + chance(k, 20 + i) * 0.35), W * between(k, 30 + i, 0.18, 0.40)), shade(main, i & 1 ? 0.095 : -0.13), { ...cloth, detail: 0.55, flow: { mode: 'angle', at: [Math.PI / 2 + (0.5 - t) * 0.3], force: 0.8 } }) }
  if (large) for (const t of [0.2, 0.45, 0.72]) { const at = (u: number, y: number) => { const [a, z] = rim(y); return [lerp(a, z, lerp(0.5, t, u)), y] }; s.edge(curve([...at(0.5, lerp(ny, py, 0.75)), ...at(0.8, lerp(py, hem, 0.4)), ...at(1, hem - W * 0.1)]), w * 0.9, { key: key(k, 50 + Math.round(t * 20)), alpha: 0.55, taper: 0.85 }) }
  s.edge([...robe, robe[0]!, robe[1]!], w * 1.35, { key: key(k, 14) })
  /* arms where the visitor put them: a sleeve, a bare forearm, a long hand */
  for (const [i, a] of [...arms].sort((p, q) => (q[2]! - p[2]!) * lee).entries()) {
    const j = Math.sign(a[2]! - nx) || (i ? 1 : -1), ax = sx0 + j * W * 0.72, ay = Math.min(a[1]!, sy0 + W * 0.55), hxx = a[2]!, hyy = gesture(s.scene, o, a, ay)[3]!, len = Math.hypot(hxx - ax, hyy - ay) || 1, sag = Math.min(W * 0.8, len * 0.18), ex = lerp(ax, hxx, 0.52) + j * sag * 0.35, ey = lerp(ay, hyy, 0.52) + sag * 0.7, dark = j === lee, to = Math.atan2(hyy - ey, hxx - ex)
    const fore = tube([ex, ey, lerp(ex, hxx, 0.55), lerp(ey, hyy, 0.55) + sag * 0.12, hxx, hyy], W * 0.29, W * 0.22); s.fill(fore, dark ? F.half : F.light, { mat: Material.skin, bulge: 0.85, detail: 0.8, to: dark ? F.shade : F.base, flow: { mode: 'angle', at: [to], force: 0.7 } }); s.edge([...fore, fore[0]!, fore[1]!], w * 0.85, { key: key(k, 40 + i), alpha: 0.75 })
    const sleeve = tube([ax - j * W * 0.22, ay - W * 0.10, lerp(ax, ex, 0.6) + j * W * 0.06, lerp(ay, ey, 0.55), lerp(ex, hxx, 0.2), lerp(ey, hyy, 0.2)], W * 0.44, W * 0.38); s.fill(sleeve, shade(main, dark ? -0.08 : 0.06), { mat: Material.cloth, bulge: 0.85, detail: 0.5, flow: { mode: 'angle', at: [Math.atan2(ey - ay, ex - ax)], force: 0.7 } }); s.edge(sleeve, w, { key: key(k, 42 + i), alpha: 0.8, taper: 0.5 })
    if (W > 11) hand(s, key(k, 44 + i), hxx, hyy, W * 1.42, to, j, F, w * 0.7); else s.fill(ball(hxx, hyy, W * 0.28), F.light, { mat: Material.skin, bulge: 0.8, detail: 0.9 })
  }
  // a shawl over the shoulders, crossed on the breast
  if (im > 0.3 && !v.man && chance(k, 4) < 0.6) {
    const q = curve([sx0, sy0 - W * 0.12, sx0 - W * 0.86, sy0 + W * 0.26, wx - W * 1.10, lerp(ny, py, 0.38), wx - W * 0.62, lerp(ny, py, 0.64), wx + W * 0.12, lerp(ny, py, 0.48), wx + W * 0.8, lerp(ny, py, 0.62), wx + W * 1.08, lerp(ny, py, 0.36), sx0 + W * 0.86, sy0 + W * 0.24], true, 5, new Set([3, 5])); s.fill(q, mix(other, main, 0.42), { mat: Material.cloth, bulge: 0.75, detail: 0.5, to: mix(main, other, 0.10), grad: [nx - lee * W, ny, nx + lee * W, ny] })
    s.edge([...q, q[0]!, q[1]!], w, { key: key(k, 15), alpha: 0.8 }); for (const j of [-1, 0, 1]) s.edge(curve([sx0 + j * W * 0.3, sy0 + W * 0.3, wx + j * W * 0.62, lerp(ny, py, 0.27), wx + j * W * 0.55, lerp(ny, py, 0.48)]), w * 0.8, { key: key(k, 16 + j), alpha: 0.5 })
  }
  // neck and head
  const neck = tube([sx0, sy0 + W * 0.3, lerp(sx0, jx, 0.5), lerp(sy0, jy, 0.4), jx, jy + hr * small * 0.5], W * 0.36, W * 0.31); s.fill(neck, F.half, { mat: Material.skin, bulge: 0.6, detail: 0.8 }); s.edge([...neck, neck[0]!, neck[1]!], w * 0.8, { key: key(k, 17), alpha: 0.6 })
  const shift = (q?: number[]) => q?.map((v, i) => (i & 1 ? jy + (v - hy) * small : jx + (v - hx) * small)), hats = v.hats.map((h) => h.p)
  portrait(s, key(k, 5), { out: oval(jx, jy, hr * 0.92 * small, hr * 1.06 * small, 0, 28), eyeL: shift(P.eyeL), eyeR: shift(P.eyeR), mouth: shift(P.mouth) }, F, { ...who, hair: hats.length && who.hair !== 'bun' ? 'crop' : kid && who.hair === 'mantle' ? 'long' : who.hair, beard: who.beard && !kid, shut: who.shut || alone, child: kid }, null, im)
  for (const [i, h] of hats.entries()) { const q = turned(shift(h)!, jx, jy, d * 0.12 * im); s.fill(q, mix(who.dark, main, 0.35), { mat: Material.cloth, bulge: 0.5, detail: 0.6 }); s.edge([...q, q[0]!, q[1]!], w * 1.1, { key: key(k, 60 + i) }) }
}
