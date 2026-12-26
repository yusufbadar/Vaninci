/**
 * Shared contracts of the painting engine.
 *
 * Nothing in src/engine may import React or touch the DOM: the engine runs inside a worker,
 * in the page (fallback), in the gallery and in tests.
 *
 * Board space: x 0..1000 to the right, y 0..800 DOWN. Every length is in board units, so a
 * painting looks the same at 300 px and at 4000 px. Angles are radians in that space.
 */
export const BOARD_W = 1000
export const BOARD_H = 800

/** sRGB, 0..1 per channel. */
export type RGB = [number, number, number]
/** x0,y0,x1,y1,... */
export type Path = Float32Array

export interface Box { x: number; y: number; w: number; h: number }

/* ------------------------------------------------------------------ the drawing */

export type Tool =
  | 'pencil' | 'pen' | 'brush' | 'marker' | 'spray' | 'eraser' | 'fill'
  | 'line' | 'rect' | 'ellipse' | 'triangle' | 'star'

/** One thing the visitor did. Shape tools hold two points: where the drag began and ended. */
export interface Mark {
  t: Tool
  /** 0xRRGGBB */
  c: number
  /** width in board units */
  s: number
  /** opacity 0..1 */
  o: number
  /** x, y, pressure triples; pressure 0..1 */
  p: number[]
}

export interface Drawing {
  v: 1
  marks: Mark[]
  /** guesses the visitor waved away ("that is no house"), as `kind:mark`; see keyOf in interpret.ts */
  not?: string[]
}

export type ArtistId = 'vangogh' | 'leonardo' | 'picasso' | 'monet' | 'michelangelo'

/* ------------------------------------------------------------------ what we think it is */

export type Kind =
  | 'sun' | 'moon' | 'star' | 'cloud' | 'bird' | 'rainbow' | 'rain' | 'lightning' | 'balloon'
  | 'house' | 'castle' | 'bridge' | 'fence' | 'path'
  | 'tree' | 'conifer' | 'palm' | 'flower' | 'grass' | 'mushroom' | 'apple' | 'vase'
  | 'mountain' | 'hill' | 'water'
  | 'boat' | 'car' | 'bicycle' | 'airplane'
  | 'face' | 'figure' | 'cat' | 'dog' | 'fish' | 'butterfly' | 'snowman' | 'eye' | 'heart'
  | 'cup' | 'umbrella' | 'candle' | 'guitar'
  | 'rabbit' | 'horse' | 'bear' | 'elephant' | 'duck' | 'snail'
  | 'chair' | 'table' | 'tent' | 'campfire' | 'cake' | 'icecream'
  | 'cow'
  /** a closed outline we do not recognise */
  | 'form'
  /** an area the visitor painted or bucket-filled */
  | 'mass'
  /** an open line we do not recognise */
  | 'line'

export type Primitive =
  | { type: 'dot'; x: number; y: number }
  | { type: 'line'; x0: number; y0: number; x1: number; y1: number }
  | { type: 'arc'; cx: number; cy: number; r: number; a0: number; a1: number }
  | { type: 'ellipse'; cx: number; cy: number; rx: number; ry: number; rot: number }
  | { type: 'polygon'; corners: Path }
  | { type: 'zigzag' | 'wave' | 'spiral' | 'scribble' | 'bumpy' | 'star' }
  | { type: 'free' }

/** A visitor's stroke after its shake is taken out. */
export interface CleanStroke {
  /** index into drawing.marks */
  mark: number
  /** cleaned path, evenly resampled, about 6 units apart */
  pts: Path
  /** the shaky original, same number of points, so the painting can ease from one to the other */
  raw: Path
  /** width multiplier per point, 0..1 */
  press: Float32Array
  closed: boolean
  prim: Primitive
  color: RGB
  /** true when the visitor chose no colour (black or near-black line) */
  neutral: boolean
  size: number
  opacity: number
  tool: Tool
  /** a line (true) or an area of paint (false) */
  thin: boolean
  /** index into scene.objects, or -1 */
  object: number
  /** what part it plays there: outline, ray, roof, trunk, canopy, eye, mouth, mast ... */
  role: string
  box: Box
  /** a bucket fill: the contours of what it covers, holes included (non-zero winding) */
  regions?: Path[]
}

export interface SceneObject {
  kind: Kind
  /** 0..1; below 0.5 the analyser reports 'form' or 'line' instead */
  conf: number
  box: Box
  /** indices into scene.strokes */
  strokes: number[]
  /** closed silhouette, when there is one */
  outline: Path | null
  /** the colour the visitor used for it, or null when it was only black line */
  tint: RGB | null
  /** named points and sizes the painter needs, e.g. face: eyeL, eyeR, mouth; boat: mast */
  parts: Record<string, number[]>
  /** paint order; larger is nearer the viewer */
  z: number
}

export type Mood = 'empty' | 'abstract' | 'landscape' | 'seascape' | 'portrait' | 'still'

export interface Light { x: number; y: number; r: number; kind: 'sun' | 'moon' | 'star' | 'lamp' }

export interface Scene {
  strokes: CleanStroke[]
  objects: SceneObject[]
  mood: Mood
  /** 0 day .. 1 night */
  night: number
  /** y of the horizon; always set, may be off the board for portraits */
  horizon: number
  /** true when the visitor drew the horizon, false when we chose it */
  horizonDrawn: boolean
  /** lights that are visible in the picture */
  lights: Light[]
  /** direction light falls FROM, unit vector in board space plus z toward the viewer */
  key: [number, number, number]
  /** 0 = paint only what was drawn, 1 = complete the scene freely */
  imagination: number
  seed: number
  /** how many of the last strokes are still under the pen */
  live?: number
  /** Where the first mark begins, as it was drawn: a ring that closes begins somewhere else once it is tidied, and the land must not jump then. */
  from?: readonly [number, number]
}

/* ------------------------------------------------------------------ what gets painted */

/** What a region is made of. Styles choose brushwork, flow and colour play per material. */
export const Material = {
  backdrop: 0, sky: 1, cloud: 2, light: 3, water: 4, ground: 5, field: 6, foliage: 7,
  stone: 8, wall: 9, wood: 10, skin: 11, cloth: 12, object: 13, paint: 14, shadow: 15,
} as const
export type MaterialId = (typeof Material)[keyof typeof Material]
export const MATERIALS = 16

/**
 * How brush strokes should run inside a region.
 * ambient  the style's own current for that material
 * angle    one direction: [radians]
 * swirl    around a point: [x, y]
 * rays     away from a point: [x, y]; also ground that runs to a vanishing point
 * flame    upward, leaning in to an axis: [axisX, baseY, tipY]
 * contour  parallel to the region's own outline, following its volume
 */
export type Flow =
  | { mode: 'ambient' }
  | { mode: 'angle'; at: [number]; force?: number }
  | { mode: 'swirl'; at: [number, number]; force?: number }
  | { mode: 'rays'; at: [number, number]; force?: number }
  | { mode: 'flame'; at: [number, number, number]; force?: number }
  | { mode: 'contour'; force?: number }

/** A filled region. Regions are painted in list order, later over earlier. */
export interface Fill {
  type: 'fill'
  /** one or more closed contours; winding rule is non-zero unless evenOdd is set */
  paths: Path[]
  evenOdd?: boolean
  color: RGB
  /** second colour of a gradient; runs along `grad` */
  color2?: RGB
  /** linear [x0,y0,x1,y1], or radial [cx,cy,r0,r1] when `radial` */
  grad?: [number, number, number, number]
  radial?: boolean
  mat: MaterialId
  /** 0 flat .. 1 as round as a ball. The engine inflates the outline into a height field. */
  bulge?: number
  /** 0 broad brushwork .. 1 finest */
  detail?: number
  flow?: Flow
  /** 0..1 how strongly it emits light (sun, moon, lit window) */
  glow?: number
  /** regions with the same part number share one volume; default: each fill is its own */
  part?: number
  /** index into scene.objects of the thing it belongs to; compose() fills it in, the backdrop has none */
  object?: number
}

/** A painted line: contour, twig, ray, whisker. Drawn with real strokes on top of the fills. */
export interface Line {
  pts: Path
  /** where the points start before easing into place; same length as pts */
  from?: Path
  /** width in board units at pressure 1 */
  width: number
  press?: Float32Array
  color: RGB
  /** 0..1 */
  alpha?: number
  closed?: boolean
  /** meaning, so a style can treat them differently */
  role: 'contour' | 'ink' | 'detail' | 'accent' | 'guide'
  mat?: MaterialId
  /** index into scene.objects or -1 */
  object?: number
}

/** Everything a style needs in order to paint one frame. Pure data, made on the CPU. */
export interface Composition {
  /** back to front */
  fills: Fill[]
  lines: Line[]
  /** fills painted over the visitor's own paint: eyes, windows, highlights */
  over: Fill[]
}
