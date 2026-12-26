/** What an artist module provides. See docs/ENGINE.md for a walk-through. */
import type { Fields, SceneUniforms } from './fields.ts'
import type { Gfx, Target } from './gl.ts'
import type { Kit } from './kit.ts'
import type { ArtistId, Composition, RGB, Scene } from './types.ts'

/** Things a scene can contain that need a colour when the visitor gave none. */
export type Role =
  | 'skyHigh' | 'skyLow' | 'cloud' | 'cloudShade' | 'sun' | 'sunGlow' | 'moon' | 'moonGlow' | 'star'
  | 'ground' | 'groundFar' | 'grass' | 'hill' | 'hillFar' | 'mountain' | 'snow' | 'path' | 'sand'
  | 'water' | 'waterLight' | 'waterDeep'
  | 'foliage' | 'foliageLight' | 'foliageDark' | 'trunk' | 'stem' | 'petal' | 'petalAlt' | 'pollen' | 'fruit' | 'mushroom'
  | 'wall' | 'wallShade' | 'roof' | 'door' | 'window' | 'windowLit' | 'stone' | 'brick' | 'wood' | 'metal'
  | 'hull' | 'sail' | 'mast'
  | 'skin' | 'skinShade' | 'cheek' | 'lip' | 'eyeWhite' | 'iris' | 'pupil' | 'hair' | 'cloth' | 'clothAlt'
  | 'fur' | 'furShade' | 'fish' | 'wing' | 'heart'
  | 'wallpaper' | 'wallpaperAlt' | 'table' | 'tableEdge' | 'vase' | 'shadow'
  | 'formA' | 'formB' | 'formC' | 'formD' | 'formE' | 'formF'
  | 'contour' | 'paper'

/** The artist's paintbox: how colours are chosen before a single stroke is laid. */
export interface Look {
  /** colour of an uncoloured thing; night 0..1 */
  role(role: Role, night: number): RGB
  /** what this artist would reach for, given a visitor's crayon colour */
  tint(c: RGB): RGB
  /** colour of a contour drawn round something of colour c */
  contour(c: RGB, night: number): RGB
}

export interface PaintContext {
  g: Gfx
  kit: Kit
  fields: Fields
  scene: Scene
  comp: Composition
  /** uniforms for style shaders, already filled in */
  su: SceneUniforms
  /** cleared before every frame: [rgba8 colour, rg16f relief + gloss], sized like the output */
  paint: Target
  /** where the finished picture goes; null is the visible canvas */
  out: Target | null
  /** 0..1 while cleaned-up lines slide from the visitor's shaky ones into place */
  morph: number
  mode: string
}

export interface Mode { id: string; name: string; /** one short sentence shown in the interface */ note: string }

export interface Style {
  id: ArtistId
  name: string
  /** the first one is the default */
  modes: Mode[]
  look(mode: string): Look
  /** GLSL `vec2 ambient(vec2 p, int mat)`: how strokes run where the drawing has no opinion */
  ambient(mode: string): string
  /** rework the standard composition: add haloes, facets, reflections, construction lines ... */
  compose?(scene: Scene, base: Composition, look: Look, mode: string): Composition
  /** `compose` builds its things itself and seldom looks at `base`: then that is only made when it does */
  own?: boolean
  paint(ctx: PaintContext): void
  /** The picture moves by itself while nobody draws (drifting sky, glinting water). A list names the modes in which it does. */
  alive?: boolean | readonly string[]
  /** false: paints once for each change, from the maps as they will be (`flowGoal`, `sharp`, `ids`, `guide`); `flow`, `form` and `albedo` are then not made */
  eases?: false
}

/** Does a painting in this mode move by itself? */
export const moves = ({ alive }: Style, mode?: string): boolean => alive === true || (!!alive && !!mode && alive.includes(mode))

/** The mode of this name, or the artist's first: a drawing from elsewhere may ask for anything. */
export const validMode = (style: Style, id?: string): string => (style.modes.some((m) => m.id === id) ? id! : style.modes[0]!.id)
