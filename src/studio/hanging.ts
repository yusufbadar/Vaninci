/**
 * Publishing, from the press of the button to the answer. It outlives the dialog: whoever closes that in the middle is told
 * in the studio how it ended, and the next dialog knows that this very painting hangs already.
 */
import type { ArtistId, Drawing } from '../engine/types.ts'
import { publish, removed } from '../gallery/api.ts'
import { tell } from './session.ts'
import { now, set } from './store.ts'

export interface Hung { id: string; title: string; kept: boolean }
interface Painting { artist: ArtistId; mode: string; imagination: number; drawing: Drawing }
interface Sent { what: Painting; job: Promise<Hung>; hung: Hung | null }

const NOT = 'Not published. '
let last: Sent | null = null, dialogs = 0

/** A dialog is open and will show how it ends; returns how to say that it is closed. */
export function watch(): () => void { dialogs++; return () => { dialogs-- } }

const same = (a: Painting, b: Painting) => a.artist === b.artist && a.mode === b.mode && a.imagination === b.imagination
  && String(a.drawing.not) === String(b.drawing.not) && a.drawing.marks.length === b.drawing.marks.length && a.drawing.marks.every((m, i) => m === b.drawing.marks[i])

/** This very painting, if it is on its way to the wall or hangs there. One more dab, and it is a new one. */
export const sent = (now: Painting): Sent | null => (last && same(last.what, now) && !(last.hung && removed.has(last.hung.id)) ? last : null)

export function hang(o: Painting & { title: string; by: string; remixOf: string | null }): Promise<Hung> {
  if (now().notice?.text.startsWith(NOT)) set({ notice: null }) // said about the try before
  const job = publish(o).then((r) => ({ title: o.title, ...r })), mine: Sent = last = { what: o, job, hung: null }
  job.then(
    (h) => { mine.hung = h; if (!dialogs) tell(`“${h.title}” hangs in the gallery now.`, { href: `/a/${h.id}`, text: 'See it there' }) },
    (e: Error) => { if (last === mine) last = null; if (!dialogs) tell(NOT + e.message) },
  )
  return job
}
