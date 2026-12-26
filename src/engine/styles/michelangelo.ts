/** Michelangelo: a relief in marble, fresco on wet plaster, red chalk on a worn sheet. All three start from the same bodies. */
import type { PaintContext, Style } from '../style.ts'
import { type Carved, sculpt } from './michelangelo/stage.ts'
import { studioOf } from './michelangelo/studio.ts'
import { lookOf, modeOf } from './michelangelo/pigments.ts'

export const michelangelo: Style = {
  id: 'michelangelo',
  name: 'Michelangelo',
  modes: [
    { id: 'marble', name: 'Marble', note: 'A carved relief under raking light' },
    { id: 'fresco', name: 'Fresco', note: 'Solid bodies and turning colour on cracked plaster' },
    { id: 'chalk', name: 'Red chalk', note: 'A study sheet with curved hatching' },
  ],
  // the lamp goes slowly round the stone
  alive: ['marble'],
  eases: false,
  look: (mode) => lookOf(mode),
  // how strokes run where the drawing has no opinion (research section 5)
  ambient: () => /* glsl */ `
vec2 aim(float a){ return vec2(cos(a), sin(a)); }
vec2 ambient(vec2 p, int mat){
  float w = vnoise(p * 0.012, 3u) - 0.5;
  if (mat <= 3) return aim(0.42 * w);
  if (mat == 4) return aim(0.10 * sin(p.y * 0.05 + uSeed));
  if (mat == 5 || mat == 6) return aim(0.14 + 0.24 * w);
  if (mat == 7) return aim(-1.1 + 1.6 * w);
  if (mat == 8 || mat == 9) return aim(-1.571 + 0.06 * w);
  if (mat == 12) return aim(1.45 + 0.4 * w);
  return aim(-0.86 + 0.30 * w);
}`,
  compose: (scene, base, look, mode) => sculpt(scene, base, look, modeOf(mode)),
  paint(given: PaintContext) {
    const mode = modeOf(given.mode), ctx: PaintContext = { ...given, mode, scene: (given.comp as Carved).scene ?? given.scene }, studio = studioOf(ctx.g, ctx.fields)
    const hand = mode === 'marble' ? studio.marble : mode === 'chalk' ? studio.chalk : studio.fresco
    // stone is cut shallow and keeps its flats; paint and chalk may round a form fully
    studio.sit(ctx, hand, mode === 'marble' ? { weight: [0.55, 0.45], tops: [1.5, 2.1], beyond: 40 } : { weight: [0.55, 0.45], tops: [1.9, 3.2], beyond: 8 })
    hand.paint(ctx, studio)
  },
}
