/**
 * A stroke nobody can name stays on the wall as he would have set it down there: a line of red chalk that swells
 * where a form would turn from the light, searched for a second time beside it, with the shade hatched in.
 */
import type { Look } from '../../style.ts'
import type { CleanStroke, Line, RGB, Scene, SceneObject } from '../../types.ts'
import { curve } from '../../shapes.ts'
import { fromLab, hex, rng, toLab } from '../../color.ts'
import { Clay, type P, clamp, lerp, ramp, unit } from './clay.ts'
import type { ModeId } from './pigments.ts'

const RED = '#8c351b'
/** a crayon has to stand on pale plaster */
const firm = (c: RGB): RGB => { const [l, a, b] = toLab(c); return fromLab([Math.min(l, 0.60), a * 1.08, b * 1.08]) }

const length = (p: ArrayLike<number>) => { let l = 0; for (let i = 2; i < p.length; i += 2) l += Math.hypot(p[i]! - p[i - 2]!, p[i + 1]! - p[i - 1]!); return l }
/** which way the shade falls */
const shady = (scene: Scene) => unit([-scene.key[0], -scene.key[1]])
/** the direction of a stroke at one of its points */
function heading(s: CleanStroke, len: number) {
  const n = s.pts.length / 2, step = Math.max(1, Math.round((n * 20) / len))
  return (i: number): P => { const a = clamp(i - step, 0, n - 1) * 2, b = clamp(i + step, 0, n - 1) * 2; return unit([s.pts[b]! - s.pts[a]!, s.pts[b + 1]! - s.pts[a + 1]!]) }
}
/** so short that it is a dot */
const DOT = 14, dotOf = (s: CleanStroke) => Math.max(6.5, s.size * 0.65)

/** In a finished landscape an unknown line belongs to the land: one calm stroke of the brush, inside the painted frame; on paper a line without shade. */
export const settled = (scene: Scene, mode: ModeId) => mode !== 'marble' && (scene.mood === 'landscape' || scene.mood === 'seascape') && !lonely(scene)
/** The longest piece of a stroke that lies inside the painted frame. */
function framed(s: CleanStroke): CleanStroke {
  const n = s.pts.length / 2, raw = s.raw.length === s.pts.length ? s.raw : s.pts
  let from = 0, to = 0
  for (let i = 0, a = 0; i <= n; i++) if (i === n || s.pts[i * 2]! < 47 || s.pts[i * 2]! > 953 || s.pts[i * 2 + 1]! < 47 || s.pts[i * 2 + 1]! > 753) { if (i - a > to - from) { from = a; to = i } a = i + 1 }
  return to - from === n ? s : { ...s, pts: s.pts.slice(from * 2, to * 2), raw: raw.slice(from * 2, to * 2) }
}

/** The strong first line, which is all there is of a stroke while it is still being drawn. */
export function trace(own: CleanStroke, scene: Scene, look: Look, mode: ModeId, calm = false): Line {
  const s = calm && mode === 'fresco' ? framed(own) : own
  // red is lost on a night sky: there he takes the white chalk
  const dark = mode === 'fresco' && scene.night > 0.5, pale = (q: RGB): RGB => { const [l, a, b] = toLab(q); return fromLab([Math.max(l, 0.80), a, b]) }
  const color = dark ? (s.neutral ? hex('#eadfc8') : pale(look.tint(s.color))) : s.neutral ? new Clay(scene, look, mode, -1, 1).c(!calm || mode === 'chalk' ? RED : s.box.y < scene.horizon - 30 ? '#6e4a2c' : scene.mood === 'seascape' ? '#dfe5e2' : '#b29a68') : firm(look.tint(s.color)), len = length(s.pts), n = s.pts.length / 2, ink = { color, role: 'ink' } as const
  if (len < DOT && own.pts.length === s.pts.length) {
    // he would have leaned on the chalk and turned it
    const r = dotOf(s), q: number[] = []
    for (let i = 0; i <= 16; i++) { const a = i * 0.72, k = r * (1 - i / 16); q.push(s.pts[0]! + Math.cos(a) * k, s.pts[1]! + Math.sin(a) * k) }
    return { ...ink, pts: Float32Array.from(q), width: r * 1.25, alpha: 1, press: new Float32Array(17).fill(1) }
  }
  const away = shady(scene), way = heading(s, len)
  return { ...ink, pts: s.pts, from: s.raw, width: clamp(s.size * 1.7, 11, 17), alpha: calm && mode === 'fresco' ? 0.8 : 0.95, press: Float32Array.from({ length: n }, (_, i) => { const [tx, ty] = way(i); return (0.52 + 0.48 * ramp(-0.5, 0.9, Math.abs(tx * away[1] - ty * away[0]))) * (0.80 + 0.20 * Math.sin(i * 0.21 + s.mark)) * (0.55 + 0.45 * Math.min(1, Math.min(i, n - 1 - i) / (n * 0.10 + 1))) }) }
}

/** a sheet with nothing on it but a line or two */
export const lonely = (scene: Scene) => scene.objects.length < 4 && scene.objects.every((o) => o.kind === 'line')

/** `mark`: it lies on a shape, which has a shade of its own already. */
export function sinopia(c: Clay, scene: Scene, o: SceneObject, mark = false) {
  const away = shady(scene), runs = o.strokes.map((k) => scene.strokes[k]!).filter((s) => s.tool !== 'eraser'), total = runs.reduce((a, s) => a + length(s.pts), 0)
  // a line by itself: he looks for the body that it is the edge of
  const lone = lonely(scene) && total > 130, gap = Math.max(lone ? 5.2 : 6.5, total / 190)
  for (const s of runs) {
    const still = settled(scene, c.mode), calm = still || mark, line = trace(s, scene, c.look, c.mode, still), { color, width: w } = line, rnd = rng(s.mark + 11), n = s.pts.length / 2, len = length(s.pts)
    const touch = (q: number[], width: number, alpha: number, press?: Float32Array, smooth = 0) => c.draw(smooth ? curve(q, false, smooth) : q, width, { color, role: 'ink', alpha, press })
    if (line.pts.length < 4) continue
    c.draw(line.pts, w, line)
    if (len < DOT || mark || (calm && c.mode === 'fresco')) continue
    // which side is in the shade may not flicker along the line, so it is decided by where the light falls on each bend
    const way = heading(s, len), turn = (i: number) => { const [tx, ty] = way(i); return tx * away[1] - ty * away[0] }
    // the second line is freer than the first: it leaves it, crosses it and runs past its ends
    for (const [from, to, off] of len > 90 ? [[-0.03, 0.46, 1], [0.52, 1.03, -1]] as const : [[-0.10, 1.08, 1]] as const) {
      const q: number[] = [], m = Math.max(4, Math.round((len * (to - from)) / 26))
      for (let j = 0; j <= m; j++) { const t = lerp(from, to, j / m), i = clamp(Math.round(t * (n - 1)), 0, n - 1), [tx, ty] = way(i), over = (t < 0 ? t : t > 1 ? t - 1 : 0) * len, d = off * (w * 0.55 + 2.5 + 3.2 * Math.sin(j * 1.3 + s.mark * 2.1)); q.push(s.pts[i * 2]! + tx * over - ty * d, s.pts[i * 2 + 1]! + ty * over + tx * d) }
      touch(q, 2.6, 0.62, undefined, 4)
    }
    // on a sheet with a landscape he searches for the line, and leaves the shade to the land
    if (calm) continue
    let sum = 0
    for (let i = 0; i < n; i++) sum += turn(i)
    const lee = sum < -0.02 * n ? -1 : 1
    if (lone && len > 90) {
      // the flat of the chalk along the shaded side, rubbed out toward the open
      const step = Math.max(1, Math.floor(n / 60)), deep = clamp(len * 0.09, 14, 40)
      for (const [from, to, d, a] of [[0.05, 0.95, 0.36, 0.26], [0.14, 0.84, 0.72, 0.15], [0.26, 0.72, 1.08, 0.08]] as const) {
        const q: number[] = []
        for (let i = Math.round(from * (n - 1)), z = Math.round(to * (n - 1)); i <= z; i += step) { const [tx, ty] = way(i), off = deep * d * (0.55 + 0.45 * Math.sin(((i / (n - 1) - from) / (to - from)) * Math.PI)) * lee; q.push(s.pts[i * 2]! - ty * off, s.pts[i * 2 + 1]! + tx * off) }
        touch(q, deep * 0.9, a, undefined, 3)
      }
    }
    let run = 0, next = gap * 0.6
    for (let i = 1; i < n; i++) {
      const dx = s.pts[i * 2]! - s.pts[i * 2 - 2]!, dy = s.pts[i * 2 + 1]! - s.pts[i * 2 - 1]!, l = Math.hypot(dx, dy)
      while (run + l >= next) {
        const f = l ? (next - run) / l : 0, x = s.pts[i * 2 - 2]! + dx * f, y = s.pts[i * 2 - 1]! + dy * f, k = turn(i), [tx, ty] = way(i), side = lone ? lee : k < 0 ? -1 : 1, lie = lone ? Math.max(Math.abs(k), 0.42) : Math.abs(k), nx = -ty * side, ny = tx * side, t = next / len
        // the shade comes in patches, deepest in the middle of each, as if a form lay under the line
        const patch = 0.5 + 0.5 * Math.sin(next * 0.026 + s.mark * 1.7), fade = ramp(0.08, 0.5, lie) * (0.30 + 0.70 * patch) * Math.min(1, Math.min(t, 1 - t) * 9 + 0.25), L = (20 + 34 * fade) * (0.85 + 0.3 * rnd()) * clamp(len / 170, 0.55, lone ? 1.65 : 1.2)
        next += gap * (0.75 + 0.5 * rnd()) * lerp(1.7, 0.9, fade)
        if (fade < 0.12) continue
        // every hatch of one sheet leans the same way, up to the right, whatever the line does under it
        const lean = -0.92 + 0.12 * Math.sin(x * 0.011 + y * 0.008 + s.mark), D: P = [Math.cos(lean), Math.sin(lean)], out = D[0] * nx + D[1] * ny, d: P = out < 0 ? [-D[0], -D[1]] : D, along = Math.abs(out) < 0.34
        if (along && rnd() < 0.5) continue
        const e = along ? w * 0.6 + 4 + 9 * Math.floor(rnd() * 3) : w * 0.1, h = along ? L * 1.1 : L, x0 = x + nx * e - (along ? d[0] * h * 0.5 : 0), y0 = y + ny * e - (along ? d[1] * h * 0.5 : 0), bow = 1.8
        touch([x0, y0, x0 + d[0] * h * 0.5 + d[1] * bow, y0 + d[1] * h * 0.5 - d[0] * bow, x0 + d[0] * h, y0 + d[1] * h], 3.6, 0.40 + 0.42 * fade, Float32Array.from({ length: 7 }, (_, j) => 1 - 0.72 * (j / 6) ** 1.5), 3)
        // where it is deepest a second, shorter one crosses it
        if (fade > 0.62 && rnd() < 0.5) { const g: P = unit([nx * 0.9 + d[1] * 0.4, ny * 0.9 - d[0] * 0.4]); touch([x + g[0] * w * 0.2, y + g[1] * w * 0.2, x + g[0] * L * 0.28, y + g[1] * L * 0.28, x + g[0] * L * 0.56, y + g[1] * L * 0.56], 3.2, 0.46, undefined, 3) }
      }
      run += l
    }
  }
}
