/** Messages between the page and the painter's thread. */
import type { ArtistId, Box, Drawing, Kind, Mark } from './types.ts'

export interface StillRequest {
  drawing: Drawing; artist: ArtistId; mode?: string; imagination?: number; width: number; height: number
  /** of a JPEG, from 0 to 1. Left out it is good enough for a page */
  quality?: number
  /** a JPEG may not weigh more than this many bytes; its quality is lowered until it fits */
  most?: number
  /** the drawing itself as well, this many pixels wide */
  paper?: number
  /** a picture for link cards instead: the doodle beside the painting, in the size of card.ts */
  card?: boolean
}

/** A film: pictures of one drawing as it grows, all in the same hand and of the same size. */
export interface ReelRequest { artist: ArtistId; mode?: string; imagination?: number; not?: Drawing['not']; width: number; height: number }

export type ToEngine =
  | { type: 'canvas'; canvas: OffscreenCanvas }
  | { type: 'size'; width: number; height: number }
  /** `cut` changes hands at once, without painting over the old picture; the next one is there at once too. */
  | { type: 'style'; artist: ArtistId; mode?: string; cut?: boolean }
  /** someone is about to pick this artist: fetch and compile now, so that the change itself is instant */
  | { type: 'prepare'; artist: ArtistId; mode?: string }
  /**
   * the finished marks after a load, undo, redo, clear or stroke end: the first `keep` are those of last time (none if left out),
   * `marks` follow them. As long as there are none, and no live stroke, the canvas is bare: as white as the paper. So it is
   * when all of them were rubbed out again
   */
  | { type: 'marks'; keep?: number; marks: Mark[]; instant?: boolean }
  /** the stroke under the pen right now, without its later points; null when lifted or cancelled. `mirror` draws its twin too */
  | { type: 'live'; mark: Mark | null; mirror?: boolean }
  /** more x, y, pressure triples for the live stroke */
  | { type: 'more'; pts: Float32Array }
  /** the live stroke's last point moved (shape tools drag a corner about) */
  | { type: 'drag'; x: number; y: number }
  /** `calm`: no brushwork while changing hands, for people who asked for less motion */
  | { type: 'options'; imagination?: number; alive?: boolean; calm?: boolean; ignore?: string[] }
  | { type: 'visible'; on: boolean }
  /** paint a picture off screen, answered with `still` */
  | ({ type: 'still'; id: number; as: 'bitmap' | 'png' | 'jpeg' } & StillRequest)
  /** a film begins, or with null it is over; the live picture rests as long as it lasts */
  | { type: 'reel'; of: ReelRequest | null }
  /**
   * the film's next picture, `dt` seconds after the last, answered with `still`. `add`: marks finished since then,
   * `live`: the stroke under the pen, `into`: a buffer from an earlier picture, to be used again
   */
  | { type: 'frame'; id: number; dt: number; add: Mark[]; live: Mark | null; into?: ArrayBuffer }
  /** are you there? answered with `pong` */
  | { type: 'ping' }

/**
 * What can go wrong, by what helps:
 * browser  this browser or its graphics chip cannot paint: nothing does
 * artist   the code of the artist just picked did not arrive: ask for it again
 * lost     the painter itself did not arrive, or never says a word: load the page again
 * stuck    the graphics chip keeps refusing, or the painter hung over this drawing: wait, change it, pick another artist, or load the page again
 * `painted` after any of them means that all is well again.
 */
export type Trouble = 'browser' | 'artist' | 'lost' | 'stuck'

/** What the engine believes it is looking at, for the interface. `key` identifies it between edits. */
export interface Seen { kind: Kind; conf: number; box: Box; key: string }

export type FromEngine =
  | { type: 'ready' }
  /** the first frame in a newly chosen hand is on the canvas */
  | { type: 'painted'; artist: ArtistId; mode: string }
  /** `rubbed`: there are marks, but nothing of them is left on the paper */
  | { type: 'seen'; things: Seen[]; rubbed?: boolean }
  | { type: 'still'; id: number; bitmap?: ImageBitmap; blob?: Blob; paper?: Blob; pixels?: ArrayBuffer; error?: string }
  | { type: 'pace'; ms: number; quality: number }
  | { type: 'failed'; reason: Trouble }
  /** a `still` is being painted now; should nothing more be heard, it is the one to blame */
  | { type: 'at'; id: number }
  /** the first picture in a hand comes next. It waits for shaders, on a weak graphics chip for a minute and more: that is not hanging */
  | { type: 'warming' }
  | { type: 'pong' }
