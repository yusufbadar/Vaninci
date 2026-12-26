/** What grows, in the blue years: thin petals and thin leaves laid with a nearly dry brush, no body in them, only light on one side. */
import { type Flow, Material, type RGB, type SceneObject } from '../../types.ts'
import { type Poly, along, band, between, bounds, centre, clamp, curve, key, leaf, length, lerp, moved, oval, simplify, size, within } from './geom.ts'
import { cutout, paintOf, playing, shapeOf } from './cuts.ts'
import { type Dusk, ball, cast } from './evening.ts'
import { dab, topAt } from './quiet.ts'
import { hex, mix, shade, toLab } from './stage.ts'
import { lightness } from './colour.ts'
import { bloomOf, rows, trunkOf } from './things.ts'

const round = (p: Poly): Poly => [...p, p[0]!, p[1]!]

/** Corners cut twice: as round as one pull of the brush, but for the point at `keep`. */
function soften(p: Poly, keep: number): Poly {
  for (let pass = 0; pass < 2; pass++) {
    const q: Poly = [], n = p.length, toward = (i: number, j: number, m: number) => p[i + m]! * 0.73 + p[(j + n) % n + m]! * 0.27
    let at = 0
    for (let i = 0; i < n; i += 2) if (i === keep) { at = q.length; q.push(p[i]!, p[i + 1]!) } else q.push(toward(i, i - 2, 0), toward(i, i - 2, 1), toward(i, i + 2, 0), toward(i, i + 2, 1))
    p = q; keep = at
  }
  return p
}

/** A narrow leaf in two tones, the half away from the light almost blue. */
function sprig(s: Dusk, p: Poly, x0: number, y0: number, x1: number, y1: number, c: RGB, w: number, k: number) {
  const a = Math.atan2(y1 - y0, x1 - x0), flow: Flow = { mode: 'angle', at: [a], force: 0.8 }, L = Math.hypot(x1 - x0, y1 - y0), fat = Math.max(2, size(p) / L), nx = -Math.sin(a), ny = Math.cos(a), up = ny * 1 + nx * s.lee > 0 ? -1 : 1
  s.fill(p, mix(c, s.deep, 0.5), { mat: Material.object, detail: 0.8, flow })
  // two pulls: one in the light, one that is nearly the blue behind it
  dab(s, x0, y0, x1 + (x1 - x0) * 0.02, y1 + (y1 - y0) * 0.02, fat * 0.7, mix(c, s.deep, 0.28), key(k, 1), 0.35)
  dab(s, lerp(x0, x1, 0.12) + nx * up * fat * 0.2, lerp(y0, y1, 0.12) + ny * up * fat * 0.2, lerp(x0, x1, 0.93) + nx * up * fat * 0.1, lerp(y0, y1, 0.93) + ny * up * fat * 0.1, fat * 0.55, shade(c, 0.07), key(k, 2), 0.5)
  if (w > 3) s.edge([x0, y0, lerp(x0, x1, 0.8), lerp(y0, y1, 0.8)], w * 0.5, { key: key(k, 3), taper: 0.8, alpha: 0.5 })
}

/** A tree is one dark body on one dark leg: the crown as it was drawn, only slower, with one side given to the shade. Returns the colour of its wood. */
export function tree(s: Dusk, o: SceneObject, k: number): RGB {
  const b = o.box, S = Math.max(b.w, b.h), e = s.lee, cp = o.parts.crown, drawn = playing(s, o, 'crown', 'outline').map((q) => cutout(q, 0.012)).filter((q): q is Poly => !!q).sort((p, q) => size(q) - size(p)), out = shapeOf(s, o)
  const first = drawn[0] ?? (cp ? oval(cp[0]!, cp[1]!, cp[2]!, cp[3]!) : bounds(out).h > b.h * 0.8 ? oval(b.x + b.w / 2, b.y + b.h * 0.34, b.w / 2, b.h * 0.34) : out), c = bounds(first), w = clamp(S * 0.0135, 1.6, 6.4)
  const [tx, , foot, tw] = trunkOf(s, o, c.cx, c.y1 - c.h * 0.1, Math.max(b.y + b.h, c.y1 + c.h * 0.4), c.w * 0.16), hw = clamp(tw, S * 0.045, S * 0.15) / 2, lean = between(k, 1, -0.05, 0.05) * c.h, chosen = playing(s, o, 'trunk').some((q) => !q.neutral)
  const wood = chosen ? mix(paintOf(s, o, s.role('trunk'), 'trunk'), s.deep, 0.35) : s.dusk(hex(['#3b3f3a', '#35434a', '#46413a'][Math.floor(between(k, 2, 0, 2.99))]!), s.night * 0.5)
  if (S > 50) cast(s, tx, foot, hw * 5)
  // it stands on roots: broad at the ground, and it goes on inside the leaves
  const leg = band(curve([tx + lean, lerp(c.cy, c.y1, 0.4), tx + lean * 0.5, lerp(c.y1, foot, 0.35), tx, foot]), (t) => hw * 2 * (0.86 + 0.14 * t + 0.5 * t ** 9))
  s.fill(leg, shade(wood, 0.07), { mat: Material.wood, bulge: 0.4, part: s.volume(), detail: 0.6, to: mix(wood, s.deep, 0.6), grad: [tx - e * hw, foot, tx + e * hw, foot], flow: { mode: 'angle', at: [1.5], force: 0.7 } }); s.edge([...leg, leg[0]!, leg[1]!], w * 0.95, { key: key(k, 3), taper: 0 })
  const tinted = o.tint || drawn.length && playing(s, o, 'crown', 'outline', 'leaf').some((q) => !q.neutral), raw = mix(paintOf(s, o, s.role('foliage'), 'crown', 'outline', 'leaf'), hex('#1e4753'), tinted ? 0.22 : 0.55), L = lightness(s.behind(c.cx, c.cy)), near = L - lightness(raw), green = near < 0.09 ? shade(raw, near - 0.09) : raw, V = s.volume()
  for (const [i, q] of (drawn.length ? drawn.filter((p) => size(p) > size(first) * 0.2).slice(0, 7) : [first]).entries()) {
    const p = curve(simplify(q, S * 0.011, true), true, 4), g = bounds(p), leaves = { mat: Material.foliage, part: V, bulge: 0.34, detail: 0.3 } as const
    s.fill(p, shade(green, 0.03), leaves)
    // the shade takes the lower half on one side in one piece, and there is one deeper hollow in it over the trunk
    for (const h of within(p, moved(p, e * g.w * 0.26, g.h * 0.2))) s.fill(h, shade(green, -0.04), leaves)
    for (const h of within(p, oval(tx + lean, g.y1 - g.h * 0.02, g.w * 0.34, g.h * 0.2))) s.fill(h, mix(green, s.deep, 0.6), leaves)
    // light, rubbed on from the other side with a wide dry brush
    if (g.w > 46) for (let n = 0; n < 6; n++) { const a = between(k, 20 + n + i * 9, -3.5, -1.75), side = e < 0 ? -1 : 1, t = between(k, 30 + n + i * 9, 0.4, 0.84), x = g.cx + side * Math.cos(a) * g.w * 0.5 * t, y = g.cy + Math.sin(a) * g.h * 0.5 * t, l = g.w * between(k, 40 + n + i * 9, 0.07, 0.13); dab(s, x - l, y + l * 0.5, x + l, y - l * 0.35, g.w * between(k, 50 + n + i * 9, 0.07, 0.12), shade(green, n % 3 ? 0.075 : 0.12), key(k, 60 + n + i * 9), 0.62, 0.6) }
    s.edge([...p, p[0]!, p[1]!], w, { key: key(k, 70 + i), taper: 0 })
  }
  const fruits = rows(o.parts.fruit, 3)
  for (const [i, f] of (fruits.length ? fruits : playing(s, o, 'fruit').map((q) => { const g = bounds(Array.from(q.pts)); return [g.cx, g.cy, (g.w + g.h) / 4] })).entries()) { const r = Math.max(4, f[2]!), red = mix(paintOf(s, { ...o, tint: null }, s.role('fruit'), 'fruit'), hex('#7c4138'), 0.35), p = ball(f[0]!, f[1]!, r); s.fill(p, red, { mat: Material.object, bulge: 0.5, detail: 0.9, to: mix(red, s.deep, 0.5), grad: [f[0]! - e * r, f[1]! - r, f[0]! + e * r, f[1]! + r] }); s.edge([...p, p[0]!, p[1]!], clamp(r * 0.14, 1.2, 3), { key: key(k, 80 + i), taper: 0 }) }
  return wood
}

/** The crayon itself where it is some red: his blues would swallow it, and a dusty rose is what the blue years keep for the one warm thing. */
const q0 = (s: Dusk, o: SceneObject): RGB | null => { const c = o.tint ?? playing(s, o, 'petal').find((q) => !q.neutral)?.color; return c && toLab(c)[1] > 0.05 ? mix(c, hex('#a8696f'), 0.45) : null }
export function flower(s: Dusk, o: SceneObject, k: number) {
  const { cx, cy, r, rc, line, leaves, cup, petals, heart, pot, clay } = bloomOf(s, o, k), w = clamp(r * 0.026, 1.3, 4)
  const own = paintOf(s, o, s.role('petal'), 'petal'), dyed = !!o.tint || playing(s, o, 'petal').some((q) => !q.neutral), red = q0(s, o), c = dyed ? mix(red ? mix(own, red, 0.55) : own, hex('#dcd8c4'), 0.14) : shade(mix(own, hex('#dcd8c4'), 0.5), 0.05), green = mix(paintOf(s, { ...o, tint: null }, s.role('stem'), 'stem', 'leaf'), hex('#2f5a58'), 0.4)
  if (pot) {
    // a clay pot, one soft turn from light to dark, and the dark of its mouth
    const b = bounds(pot), q = round(pot), j = key(k, 90), body = mix(clay ? s.tint(clay) : s.role('vase'), hex('#33565f'), 0.55), rim = oval(b.cx, b.y0 + b.h * 0.035, b.w * 0.5, clamp(b.h * 0.07, 3, 16), 0, 26), v = clamp(b.h * 0.014, 1.8, 5)
    s.shadow(oval(b.cx + s.lee * b.w * 0.5, b.y1 - 2, b.w * 0.95, clamp(b.h * 0.1, 5, 26)), b.cx, b.y1, b.w * 0.8)
    s.fill(q, shade(body, 0.05), { mat: Material.object, bulge: 0.7, part: s.volume(), detail: 0.4, to: shade(body, -0.13), grad: [b.cx - s.lee * b.w * 0.5, b.cy, b.cx + s.lee * b.w * 0.5, b.cy], flow: { mode: 'angle', at: [1.5], force: 0.8 } })
    s.fill(rim, mix(body, s.deep, 0.7), { mat: Material.object, detail: 0.8 }); s.edge([...rim, rim[0]!, rim[1]!], v * 0.9, { key: key(j, 1), taper: 0, alpha: 0.85 }); s.edge(q, v * 1.2, { key: key(j, 2), taper: 0 })
  }
  // a thin stem, lit along one side
  const run = curve(Array.from(line), false, 5), sw = clamp(r * 0.085, 2.6, 11), L = length(run)
  s.line(run, sw * 1.5, mix(green, s.deep, 0.62), { key: key(k, 1), swell: 0.3, taper: 0.1, dry: 0.15, alpha: 0.95 }); s.line(run.map((v, i) => (i & 1 ? v : v - s.lee * sw * 0.24)), sw * 0.6, shade(green, 0.08), { key: key(k, 2), swell: 0.5, taper: 0.4, dry: 0.4, alpha: 0.85 })
  const blades = rows(o.parts.leaves, 4)
  if (leaves.length) for (const [i, p] of leaves.entries()) { const b = bounds(p), e = Math.abs(b.x0 - cx) > Math.abs(b.x1 - cx) ? -1 : 1; sprig(s, p, e > 0 ? b.x0 : b.x1, b.y1, e > 0 ? b.x1 : b.x0, b.y0, green, w, key(k, 5, i)) }
  else for (const [i, l] of (blades.length ? blades : s.scene.imagination > 0.3 && L > r * 1.1 ? [0.55, 0.74].map((t, i) => { const [x, y] = along(run, t), side = i ? 1 : -1, reach = Math.min(L * 0.36, r * 1.05); return [x, y, x + side * reach * 0.9, y - reach * between(k, 6 + i, 0.1, 0.5)] }) : []).entries()) { const [x0, y0, x1, y1] = l as [number, number, number, number]; sprig(s, leaf(x0, y0, x1, y1, Math.hypot(x1 - x0, y1 - y0) * 0.27, 0.55, 8), x0, y0, x1, y1, green, w, key(k, 5, i)) }
  if (cup) {
    // a closed cup: one tone going down into the blue, and a few pulls of the brush from the rim to the stalk
    const b = bounds(cup), low = mix(own, s.deep, 0.5), few = r > 16 ? 6 : 3
    s.fill(cup, shade(c, -0.06), { mat: Material.object, detail: 0.8, to: low, grad: [b.cx - s.lee * b.w * 0.3, b.y0, b.cx + s.lee * b.w * 0.3, b.y1], flow: { mode: 'angle', at: [1.5], force: 0.8 } })
    for (let i = 0; i < few; i++) { const u = (i + 0.5) / few - 0.5, j = key(k, 30 + i), top = topAt(cup, b.cx + u * b.w * 0.94) ?? b.y0 + b.h * 0.1, light = -u * s.lee; dab(s, b.cx + u * b.w * 0.96, top + r * 0.05, b.cx + u * b.w * 0.55, lerp(top, b.y1, between(j, 1, 0.55, 0.9)), (b.w / few) * between(j, 2, 0.8, 1.2), light > 0.1 ? shade(c, 0.03) : light > -0.2 ? mix(c, low, 0.35) : mix(c, low, 0.7), j, 0.35) }
    return
  }
  // The petals turned from the lamp first. None has an outline: a dark breath of paint, and over it a few dabs from the
  // tip inward, palest where they were set down (the bunch on the table of 1901 is nothing but such dabs).
  const turned = petals.map((q, i) => {
    const [x, y] = centre(q), a = Math.atan2(y - cy, x - cx), few = simplify(q, r * 0.05, true)
    // (round, whatever corners the line has: only at the heart it comes to a point)
    let near = 0; for (let n = 2; n < few.length; n += 2) if (Math.hypot(few[n]! - cx, few[n + 1]! - cy) < Math.hypot(few[near]! - cx, few[near + 1]! - cy)) near = n
    return { p: soften(few, near), i, a, x, y, lit: -Math.cos(a) * s.lee * 0.75 - Math.sin(a) * 0.65 }
  }).sort((a, z) => a.lit - z.lit), shadow = mix(own, hex('#2c5a72'), 0.55)
  for (const { p, i, a, x, y, lit } of turned) {
    const j = key(k, 20, i), tone = shade(mix(c, shadow, clamp(0.42 - lit * 0.42)), between(j, 1, -0.03, 0.03)), ex = Math.cos(a), ey = Math.sin(a), D = Math.hypot(x - cx, y - cy) || 1
    let from = 1e9, till = -1e9, half = 0; for (let n = 0; n < p.length; n += 2) { const t = (p[n]! - cx) * ex + (p[n + 1]! - cy) * ey; from = Math.min(from, t); till = Math.max(till, t); half = Math.max(half, Math.abs((p[n]! - x) * ey - (p[n + 1]! - y) * ex)) }
    s.fill(p.map((v, n) => (n & 1 ? cy + (v - cy) * 0.97 : cx + (v - cx) * 0.97)), mix(shadow, s.deep, 0.35), { mat: Material.object, detail: 0.7, to: mix(tone, shadow, 0.4), grad: [cx + ex * D * 0.6, cy + ey * D * 0.6, cx + ex * till, cy + ey * till], flow: { mode: 'angle', at: [a], force: 0.85 } })
    const count = r < 14 ? 1 : Math.round(clamp(half / (r * 0.085), 2, 5)), fat = (half * 2) / count
    for (let n = 0; n < count; n++) {
      const v = count === 1 ? 0 : ((n + 0.5) / count) * 1.7 - 0.85, dark = v * (ex * 0.6 - ey * s.lee) > 0.35, out = till * (1 - 0.24 * v * v) * between(j, 8 + n, 0.93, 1.04), in_ = lerp(from, till, between(j, 11 + n, 0.12, 0.4)), side = v * half * 0.86, pinch = side * 0.45
      dab(s, cx + ex * (out - fat * 0.3) - ey * side, cy + ey * (out - fat * 0.3) + ex * side, cx + ex * in_ - ey * pinch, cy + ey * in_ + ex * pinch, fat * between(j, 14 + n, 0.9, 1.3), dark ? mix(tone, shadow, 0.55) : shade(tone, between(j, 17 + n, -0.02, 0.075)), key(j, 20 + n), 0.42)
    }
  }
  // the heart: the one warm spot, a few touches of ochre and umber over a dark ground
  const ochre = mix(paintOf(s, { ...o, tint: null }, s.role('pollen'), 'core'), hex('#b99a52'), 0.35), umber = mix(hex('#5a4a32'), s.deep, 0.25)
  s.fill(heart, mix(ochre, umber, 0.72), { mat: Material.object, detail: 0.7, to: mix(umber, s.deep, 0.35), grad: [cx - s.lee * rc * 0.5, cy - rc * 0.6, cx + s.lee * rc * 0.8, cy + rc * 0.8] })
  const n_ = rc > 9 ? 13 : 4
  for (let i = 0; i < n_; i++) { const a = i * 2.4 + between(k, 40 + i, -0.4, 0.4), q = rc * Math.sqrt((i + 0.4) / n_) * 0.82, x = cx + Math.cos(a) * q, y = cy + Math.sin(a) * q, t = between(k, 48 + i, -0.7, 0.9), l = rc * between(k, 56 + i, 0.16, 0.36), shy = (x - cx) * s.lee + (y - cy) * 0.6 > rc * 0.2; dab(s, x - Math.cos(t) * l, y - Math.sin(t) * l, x + Math.cos(t) * l, y + Math.sin(t) * l, Math.max(1.8, rc * between(k, 64 + i, 0.34, 0.6)), mix(shade(ochre, between(k, 72 + i, -0.05, 0.05)), umber, shy ? 0.75 : i % 3 === 1 ? 0.6 : 0.15), key(k, 80 + i), 0.45, 0.85) }
}

