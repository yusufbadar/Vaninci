/**
 * Claude Monet. Light instead of line: no contours, no swirls, everything built from separate dry touches.
 * palette.ts his colours, stage.ts what he adds to a doodle, hand.ts what one touch does, studio.ts how
 * paint sits on canvas. Numbers come from docs/research/monet.md, measured on his paintings.
 */
import { BEASTS } from '../beasts.ts'
import { hex, toLab } from '../color.ts'
import type { PaintContext, Style } from '../style.ts'
import type { Composition, Light, Scene } from '../types.ts'
import { MAX_LIGHTS, type SceneUniforms } from '../fields.ts'
import { FINISH, HAND, TUBES } from './monet/hand.ts'
import { look, type Mode } from './monet/palette.ts'
import { small, trails } from './monet/lines.ts'
import { luckOf, stage, stageOf } from './monet/stage.ts'
import { Studio, type Touches, SUBJECTS } from './monet/studio.ts'

const MODES: Mode[] = ['giverny', 'sunrise', 'haystack']
const GROUND: Record<Mode, [string, number]> = { giverny: ['d6ccb4', 0.62], sunrise: ['a89f8d', 0.8], haystack: ['cdbfae', 0.72] }
/** how much paint piles up: the harbour is one thin sitting, the stacks were worked over for weeks */
const CRUST: Record<Mode, number> = { giverny: 0.7, sunrise: 0.1, haystack: 1 }
/** strokes run where the drawing has no opinion; most surfaces decide for themselves in hand.ts */
const AMBIENT = /* glsl */ `vec2 ambient(vec2 p, int mat){ float a = mat == 4 ? 0.0 : mat == 6 || mat == 5 ? -1.3 : mat == 7 ? -1.2 : -0.4; return vec2(cos(a), sin(a)); }`

/** a sun he added himself lights the picture like a drawn one */
function withSun(su: SceneUniforms, l: Light) {
  const uLights = su.uLights.slice(), n = Math.min(su.uLightCount, MAX_LIGHTS - 1)
  uLights.set([l.x, l.y, l.r, 0], n * 4)
  return { uLights, uLightCount: n + 1 }
}
/** and what the engine took for a sun lights nothing any more */
const only = (su: SceneUniforms, l: Light[]): SceneUniforms => { const uLights = su.uLights.slice(); let n = 0; for (let i = 0; i < su.uLightCount; i++) if (l.some((q) => Math.hypot(q.x - uLights[i * 4]!, q.y - uLights[i * 4 + 1]!) < 1)) uLights.copyWithin(n++ * 4, i * 4, i * 4 + 4); return { ...su, uLights, uLightCount: n } }
/** worked out once per picture; lines only once they have settled */
const lines = new WeakMap<Composition, Touches>(), smalls = new WeakMap<Composition, Touches>()
/** stretches of sky (offsets into the cloud noise in hand.ts), chosen by eye; where the first stroke began decides which one hangs over the board */
const DUSKS = [0.91, 84.4, 31.1, 71.9, 107.2, 20.7, 93.6, 118.8], SKIES: Record<Mode, number[]> = { giverny: [42.2, 53.4, 84.4, 47.9, 36.6, 101.3, 20.7, 71.9], sunrise: DUSKS,
  /* twelve evenings, told apart by what cloudsOf() reads out of the number: golden, rose, violet; steep, layered, wide */ haystack: [139, 115.2, 75.1, 26.1, 159.1, 186.6, 12.8, 1.8, 103.5, 153, 5, 44.9] }
const skyOf = (scene: Scene, m: Mode) => SKIES[m][luckOf(scene) % SKIES[m].length]!

export const monet: Style = {
  id: 'monet',
  name: 'Claude Monet',
  modes: [
    { id: 'giverny', name: 'Water garden', note: 'Garden and pond in full light' },
    { id: 'sunrise', name: 'Sunrise', note: 'Harbour fog, one burning sun' },
    { id: 'haystack', name: 'Winter sunset', note: 'Pink light on snow, blue shadows' },
  ],
  look: (mode) => look(mode as Mode),
  ambient: () => AMBIENT,
  alive: true,
  compose: (scene, base, l, mode) => stage(scene, base, l, mode as Mode),
  paint({ g, kit, fields, scene, comp, su, paint, out, morph, mode }: PaintContext) {
    const m = mode as Mode, l = look(m), studio = Studio.of(g), set = stageOf(comp)
    if (!set) return
    if (set.lights) su = only(su, set.lights)
    const unit = 1000 / paint.w, uniforms = { ...su, uHorizon: set.horizon, ...(set.light ? withSun(su, set.light) : {}) }
    const tooth = studio.tooth(kit, fields, su, paint.w, paint.h)
    const hang = { uHang: [...set.hang, ...Array<number>(64 - set.hang.length).fill(0)], uHangs: set.hang.length >> 2 }
    studio.reflect(fields, comp, set.horizon, set.open, set.tide ? { ...set.tide } : null, hang)
    let fine = smalls.get(comp)
    if (!fine) smalls.set(comp, (fine = small(comp, scene, l, m, set.plants)))
    const { gone, ...wind } = studio.settle(comp, [fine, set.afloat], skyOf(scene, m), scene.seed % 1000, morph >= 1)
    const world = { ...hang, ...set.veil, ...wind, uFace: [...set.faces, ...Array<number>(48 - set.faces.length).fill(0)], uFaces: set.faces.length < 12 ? -set.faces.length / 8 : set.faces.length / 12, uWetSun: set.wetSun ? 1 : 0, uTubes: TUBES.flatMap((r) => toLab(l.role(r, scene.night))), uPlace: set.place, uMode: MODES.indexOf(m), uCloudy: scene.objects.some((o) => o.kind === 'cloud') ? 0.1 : 0.5, uStorm: scene.objects.some((o) => o.kind === 'lightning') ? 1 : scene.objects.some((o) => o.kind === 'rain') ? 0.7 : 0 }
    const seg = set.faces.length || scene.objects.some((o) => BEASTS.has(o.kind)) ? [0, 5, 4, 3] : [] // hair and fur are long bent strokes: with two pieces each would have a corner
    const layer = (pass: number, cols: number, rows: number, size: [number, number], lod: number, uTime = su.uTime) => studio.strokes(`monet:hand`, HAND, { cols, rows, size, pass, lod, seg: seg[pass] || 2 }, fields, { ...uniforms, uTime }, world, kit.density, SUBJECTS)
    let row = morph >= 1 ? lines.get(comp) : undefined
    if (!row) { row = trails(comp, scene, l, m, set, morph); if (morph >= 1) lines.set(comp, row) }
    const [tone, keep] = GROUND[m]
    studio.under(comp, paint, `${mode} ${kit.density}`, su.uTime, morph >= 1 && wind.uTurn >= 1, (time) => {
      studio.ground(fields, hex(tone), keep)
      layer(0, 44, 35, [60, 22], 3, time)
      layer(5, 80, 64, [30, 15], 2, time)
      layer(1, 130, 104, [24, 7.5], 1, time)
    })
    studio.touches(row, fields, su.uTime, 'reflect')
    layer(2, 120, 96, [17, 5.5], 1)
    layer(3, 100, 80, [20, 6], 1)
    layer(4, 120, 96, [9, 4], 0)
    studio.touches(gone, fields, su.uTime, 'fade')
    studio.touches(fine, fields, su.uTime, 'fade')
    studio.touches(row, fields, su.uTime)
    studio.touches(set.afloat, fields, su.uTime, 'fade')
    // threads finer than a pixel cannot be told apart: then a half-empty brush simply covers half
    studio.lay(kit, paint, tooth, 0.16 + 0.55 * Math.min(1, Math.max(0, (unit - 0.35) / 2.2)), CRUST[m])
    kit.finish('monet', FINISH, paint, out, su, { uTooth: tooth, uWeave: 1, uCrust: CRUST[m] })
  },
}
