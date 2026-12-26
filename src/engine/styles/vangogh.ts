/** Vincent van Gogh. The parts live in ./vangogh: paintbox, currents (direction), strokes, hand (pipeline), scenery. */
import type { Composition } from '../types.ts'
import type { Gfx } from '../gl.ts'
import type { PaintContext, Style } from '../style.ts'
import { hex, toLab } from '../color.ts'
import { DAB_FLOATS, FOOTPRINT_GLSL, FOOTPRINTS, Hand, LINEN, type Layer } from './vangogh/hand.ts'
import { DRY, GROW } from './vangogh/arrivals.ts'
import { ambientOf } from './vangogh/currents.ts'
import { lineDabs, penLines } from './vangogh/lines.ts'
import { JULY, lookOf, type ModeId } from './vangogh/paintbox.ts'
import { PAPER, REED_FINISH, REED_GLSL } from './vangogh/reed.ts'
import { enrich, extraOf, MAX_GLOWS } from './vangogh/scenery.ts'
import { paintGLSL } from './vangogh/strokes.ts'

const hands = new WeakMap<Gfx, Hand>()
const handOf = (g: Gfx) => { let h = hands.get(g); if (!h) hands.set(g, (h = new Hand(g))); return h }

/** The composition painted last, for each painter: a rehearsal has one of its own, and is no beginning. */
const begun = new WeakMap<Gfx, Composition>()

/** Lines are rebuilt only while they slide into place. */
let drawn: { comp: Composition; morph: number; first: Float32Array; again: Float32Array; over: Float32Array } | null = null
function linesOf(comp: Composition, morph: number, seed: number, night: number, reed: boolean) {
  if (drawn?.comp !== comp || drawn.morph !== morph) {
    // he drew a contour first, painted up to it and over it, and went along parts of it once more
    const first = reed ? new Float32Array(0) : lineDabs(comp.lines, morph, seed, night, true), again: number[] = []
    for (let i = 0; i < first.length; i += DAB_FLOATS) if ((first[i + DAB_FLOATS - 2]! * 7.7) % 1 < 0.62) for (let k = 0; k < DAB_FLOATS; k++) again.push(first[i + k]!)
    drawn = { comp, morph, first, again: Float32Array.from(again), over: reed ? penLines(comp.lines, morph, seed) : lineDabs(comp.lines, morph, seed, night, false) }
  }
  return drawn
}

const FINISH = /* glsl */ `${LINEN}
uniform float uRake;
void main(){
  vec4 r = texture(uRelief, uv); vec3 c = toLinear(texture(uPaint, uv).rgb); float thin = clamp(1.0 - r.g, 0.0, 1.0), near = clamp(1.5 / uUnit - 1.2, 0.0, 1.2) / 1.2;
  /* linen shows its threads through a stain, and disappears under body colour */
  float t = mix(0.5, linen(p), near); c *= mix(1.0, 0.70 + 0.60 * t, thin * near);
  /* light rakes in from the upper left: slopes, a short shadow behind each ridge, a wet glint on the crests */
  float wide = max(2.0, 3.6 / uUnit), e = texture(uRelief, uv + vec2(uPx.x * wide, 0.0)).r, w = texture(uRelief, uv - vec2(uPx.x * wide, 0.0)).r, s = texture(uRelief, uv + vec2(0.0, uPx.y * wide)).r, n = texture(uRelief, uv - vec2(0.0, uPx.y * wide)).r;
  vec2 g = (relief(uv, 1.0) + 1.5 * vec2(e - w, s - n) / (2.0 * wide)) / uUnit, l = rake(g, uRake, 26.0), px = vec2(-0.62, -0.78) * uPx / uUnit;
  float shadow = max(texture(uRelief, uv + px * max(1.3, uUnit)).r, texture(uRelief, uv + px * max(2.4, uUnit * 1.6)).r - 0.12) - r.r;
  c *= mix(1.0, l.x, 0.72) * (1.0 - 0.42 * smoothstep(0.10, 0.75, shadow)); c += 0.16 * l.y * smoothstep(0.42, 1.0, r.r) * vec3(1.0, 0.98, 0.93);
  /* and stays out of the hollows between thick strokes */
  c *= 1.0 - clamp((0.25 * (e + w + s + n) - r.r) * 0.75, -0.07, 0.30);
  o = vec4(toSRGB(c), 1.0);
}`

const lab = (c: string) => toLab(hex(c))
/** the tubes his air is mixed from: deep, pale, cloud, cloud shade, stream glint, mauve */
const AIR: Record<ModeId, [day: string[], night: string[]]> = {
  saintremy: [JULY.tubes, ['#1b2f62', '#9dbfcc', '#c3d0b4', '#6c85a0', '#d0d692', '#8c7870']],
  arles: [['#154f80', '#79abc4', '#e8e7d8', '#9db4c8', '#dfe0a8', '#6b8f8a'], ['#28478a', '#6f97c4', '#c9d3c8', '#5f82b4', '#d8d68c', '#4c7f88']],
  reed: [['#4a78b8', '#a9bfdc', '#ecebdc', '#92a3d4', '#eae3a4', '#b3a6a8'], ['#22315c', '#8d9da9', '#b9c6a8', '#6c85a0', '#c8cd86', '#8c7870']],
}
function tubes(mode: ModeId, night: number, today?: string[] | null) {
  const [usual, n] = AIR[mode], d = today ?? usual, out = new Float32Array(18)
  for (let i = 0; i < 6; i++) { const a = lab(d[i]!), b = lab(n[i]!); for (let k = 0; k < 3; k++) out[i * 3 + k] = a[k]! + (b[k]! - a[k]!) * night }
  return out
}

/** Stroke layers: a broad lay-in, the main strokes, lights and darks, then fine work where the drawing is detailed. */
const PAINT: Layer[] = [
  { cols: 50, rows: 40, size: [56, 16], pass: 0, lod: 0, seg: 4, jitter: 0.8 },
  { cols: 106, rows: 85, size: [28, 5.6], pass: 1, lod: 1, seg: 4, jitter: 1.4 },
  { cols: 66, rows: 53, size: [28, 5.6], pass: 2, lod: 1, seg: 4, jitter: 1.4 },
  { cols: 170, rows: 136, size: [14, 4], pass: 3, seg: 2, jitter: 1.4, fine: true },
]
const PEN: Layer[] = [
  { cols: 96, rows: 77, size: [26, 6], pass: 1, lod: 1, seg: 4, jitter: 1 },
  { cols: 150, rows: 120, size: [16, 3], pass: 0, lod: 1, seg: 4, jitter: 0.9 },
  { cols: 170, rows: 136, size: [11, 2.4], pass: 2, seg: 2, jitter: 1, fine: true },
]
/** Other artists borrow this style as a stand-in with modes of their own; those paint like Saint-Remy. */
const modeOf = (m: string): ModeId => (m === 'arles' || m === 'reed' ? m : 'saintremy')

export const vangogh: Style = {
  id: 'vangogh',
  name: 'Vincent van Gogh',
  modes: [
    { id: 'saintremy', name: 'Swirling sky', note: 'Rolling skies and thick, turning strokes' },
    { id: 'arles', name: 'Bold colour', note: 'Yellow against blue under a hard sun' },
    { id: 'reed', name: 'Reed pen', note: 'Brown ink on paper: dots, dashes and swirls' },
  ],
  look: (mode) => lookOf(modeOf(mode)),
  ambient: (mode) => ambientOf(modeOf(mode)),
  alive: true,
  compose(scene, base, look, mode): Composition { return enrich(scene, base, look, modeOf(mode)) },
  paint({ g, kit, fields, comp, scene, su: given, paint, out, morph, mode }: PaintContext) {
    const more = extraOf(comp), now = g.now()
    const jump = begun.get(g) !== comp && morph >= 1
    begun.set(g, comp)
    if (more && jump) { more.settle(); more.born = more.left = -1e9 }
    const grow = more ? Math.min(1, (now - more.born) / GROW) : 1, night = more?.night ?? scene.night, su = { ...given, uNight: night, uHorizon: more?.horizon ?? scene.horizon }
    const hand = handOf(g), id = modeOf(mode), reed = id === 'reed', brush = kit.brushes('vangogh', FOOTPRINT_GLSL, FOOTPRINTS)
    // small pictures get fewer, larger strokes so that each one stays a stroke
    const zoom = paint.w >= 640 ? 1 : paint.w >= 400 ? 1.25 : 1.6
    // only there does a loose line by day become a night
    const air = id === 'saintremy' && (g.rehearses || (night > 0.5 && scene.night < 0.5)) && hand.air(fields, { ...given, uNight: night })
    const prog = hand.program(id, reed ? REED_GLSL : paintGLSL(id)), extra = { uTube: tubes(id, night, more?.tubes), uStorm: Number(more?.storm ?? false), uSkyline: scene.horizon, ...(air && { uFlow: air }), uGlow: more ? (grow < 1 ? more.glows.map((v, i) => (i % 4 === 3 && more.fresh[i >> 2] ? v * grow : v)) : more.glows) : new Float32Array(MAX_GLOWS * 4), uGlowLab: more?.glowLab ?? new Float32Array(MAX_GLOWS * 3), uGlows: more?.glowCount ?? 0 }
    const lines = linesOf(comp, morph, scene.seed, night, reed), canvas = hand.easel(paint, [id, scene.seed, more?.mood ?? scene.mood, night > 0.5, more?.tubes?.[0]].join(), su.uHorizon, su.uTime, jump)
    for (const l of reed ? PEN : PAINT) {
      if (l.pass === 1) hand.dabs(1, lines.first, brush, fields, 0, zoom, 5)
      hand.strokes(prog, brush, fields, comp, l, su, zoom, extra)
      if (l.pass === 3) hand.dabs(4, lines.again, brush, fields, 0, zoom, 5)
    }
    if (more) {
      hand.dabs(0, more.dabs, brush, fields, su.uTime, zoom, 3, Math.max(0.001, grow))
      hand.dabs(3, more.leaving, brush, fields, su.uTime, zoom, 3, 1 - (now - more.left) / DRY)
    }
    hand.before()
    hand.dabs(2, lines.over, brush, fields, 0, zoom, 5)
    if (more?.front.length) hand.dabs(5, more.front, brush, fields, 0, zoom, reed ? 9 : 4)
    if (reed) hand.prime(canvas, fields, hex(PAPER), 0)
    else hand.prime(canvas, fields, hex(night > 0.5 ? '#b8a076' : '#cfb888'), 1, id === 'arles' ? 1 : 0.84)
    hand.lay(canvas, reed ? 0.14 : 0.45, !reed)
    if (reed) kit.finish('vangogh:reed', REED_FINISH, canvas, out, su)
    else kit.finish('vangogh', FINISH, canvas, out, su, { uRake: id === 'arles' ? 0.95 : 1.1, uLinen: hand.linen })
  },
}
