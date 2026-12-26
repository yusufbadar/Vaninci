/** What the studio remembers. A plain object with listeners: nothing re-renders unless the part it reads changes. */
import { useSyncExternalStore } from 'react'
import type { Seen, Trouble } from '../engine/protocol.ts'
import type { ArtistId } from '../engine/types.ts'
import { MASTERS, master, modeOf } from '../app/masters.ts'
import type { Slot } from './ToolArt.tsx'

export type ShapeTool = 'line' | 'rect' | 'ellipse' | 'triangle' | 'star'

export interface StudioState {
  slot: Slot
  shape: ShapeTool
  color: number
  /** the visitor's own colour in the last swatch */
  custom: number
  /** every tool keeps its own size, 0..1 along the slider */
  sizes: Record<Slot, number>
  mirror: boolean
  artist: ArtistId
  /** the mode last used with each artist */
  modes: Record<string, string>
  imagination: number
  /** the painting moves by itself */
  alive: boolean
  seen: Seen[]
  ignore: string[]
  can: { undo: boolean; redo: boolean; empty: boolean }
  /** nothing on the paper, not even a stroke that is just being drawn: both canvases are white */
  blank: boolean
  /** something was drawn, and all of it was rubbed out again: the paper is as white as a blank one, with an Undo */
  rubbed: boolean
  painter: 'waiting' | 'ready'
  /** another artist or manner was picked, and the wall still shows the one before */
  coming: boolean
  /** what keeps the painter from painting, if anything does */
  trouble: Trouble | null
  /** a sentence for the visitor on the paper; `busy` while something is on its way */
  notice: { text: string; busy?: boolean; link?: { href: string; text: string } } | null
  /** the title typed for the drawing on the paper; null: the suggested one will do */
  title: string | null
  /** the painting fills the window */
  large: boolean
  /** the size slider is being moved: show the true width on the paper */
  sizing: boolean
  /** what the visitor is pointing at under the painting */
  spot: Seen['box'][] | null
}

export const START: StudioState = {
  slot: 'pencil', shape: 'ellipse', color: 0x111111, custom: 0x8a5cf6,
  sizes: { pencil: 0.2, pen: 0.2, brush: 0.5, marker: 0.55, spray: 0.6, eraser: 0.6, fill: 0.5, pick: 0.5, shape: 0.2 },
  mirror: false, artist: 'vangogh', modes: Object.fromEntries(MASTERS.map((m) => [m.id, m.modes[0]!.id])), imagination: 0.8, alive: true,
  seen: [], ignore: [], can: { undo: false, redo: false, empty: true }, blank: true, rubbed: false, painter: 'waiting', coming: false, trouble: null, notice: null, title: null, large: false, sizing: false, spot: null,
}

let state = START
const subs = new Set<() => void>()

export const now = () => state
export function set(patch: Partial<StudioState> | ((s: StudioState) => Partial<StudioState>)) {
  state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) }
  subs.forEach((f) => f())
}
export const watch = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
/** `pick` must return something stable: a field, or a primitive worked out from fields. */
export const useStudio = <T,>(pick: (s: StudioState) => T): T => useSyncExternalStore(watch, () => pick(state), () => pick(START))

/* ------------------------------------------------------------------ sizes */

/** Smallest and largest width of each tool in board units (the board is 1000 wide). */
const SPAN: Record<Slot, [number, number]> = {
  pencil: [2, 18], pen: [2, 22], brush: [8, 120], marker: [10, 90], spray: [30, 220], eraser: [12, 180], fill: [1, 1], pick: [1, 1], shape: [2, 22],
}
export const hasSize = (slot: Slot) => slot !== 'fill' && slot !== 'pick'
/** Width in board units; the scale is geometric so that small sizes are easy to choose. */
export const widthOf = (slot: Slot, k: number) => { const [a, b] = SPAN[slot]; return Math.round(a * (b / a) ** k * 2) / 2 }
export const OPACITY: Record<Slot, number> = { pencil: 1, pen: 1, brush: 1, marker: 0.6, spray: 0.8, eraser: 1, fill: 1, pick: 1, shape: 1 }

export const modeNow = (s: StudioState) => modeOf(master(s.artist), s.modes[s.artist]).id
