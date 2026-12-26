/** What may hang on the wall. Every refusal is one plain sentence that says what to do next. */
import { LIMITS, pack, unpack } from '../src/engine/codec.ts'
import type { ArtistId, Drawing } from '../src/engine/types.ts'
import { cleanJpeg } from './jpeg.ts'
import { hasLink, isRude, oneLine, readsAs } from './text.ts'
import type { Draft, Kept } from './wall.ts'

export const HOUSE = 'Vaninci'
export const ARTISTS: Record<ArtistId, string> = { vangogh: 'Vincent van Gogh', leonardo: 'Leonardo da Vinci', picasso: 'Pablo Picasso', monet: 'Claude Monet', michelangelo: 'Michelangelo' }
/** The ways each of them paints. The page has a list of its own in src/app/masters.ts, which is not there where only the server runs; a test keeps the two alike. */
export const MODES: Record<ArtistId, string[]> = {
  vangogh: ['saintremy', 'arles', 'reed'], leonardo: ['notebook', 'sfumato', 'silverpoint'], picasso: ['cubist', 'blue', 'analytic'],
  monet: ['giverny', 'sunrise', 'haystack'], michelangelo: ['marble', 'fresco', 'chalk'],
}
export const REASONS = ['hate', 'sexual', 'violence', 'private', 'stolen', 'spam', 'other']

export interface Refusal extends Error { status: number; headers?: Record<string, string> }
export const refuse = (status: number, message: string, headers?: Record<string, string>): Refusal => Object.assign(new Error(message), { status, headers })
/** The message is for the visitor, the cause for whoever runs the gallery. */
const no = (message: string, cause?: string) => Object.assign(refuse(400, message), { cause })
const ONCE_MORE = 'That didn’t publish. Your drawing is safe in your browser. Load the page again and publish once more.'

export const isArtist = (x: unknown): x is ArtistId => typeof x === 'string' && Object.hasOwn(ARTISTS, x)
export const PICK_ARTIST = 'Pick one of the five masters: vangogh, leonardo, picasso, monet or michelangelo.'

function words(value: unknown, what: 'title' | 'name', most: number): string {
  if (typeof value !== 'string') throw no(`The ${what} has to be text.`)
  // Before anything else looks at it: putting accents in order takes time by the square of their number.
  if (value.length > 40 * most) throw no(`Keep the ${what} to ${most} characters.`)
  const text = oneLine(value)
  if ([...text].length > most) throw no(`Keep the ${what} to ${most} characters.`)
  if (hasLink(text)) throw no(`The ${what} cannot hold a link. Take it out and try again.`)
  if (isRude(text)) throw no(what === 'title' ? 'Please choose other words for the title.' : 'Please choose another name.')
  return text
}

/** Unpacked and packed again, so that what we keep is a drawing and nothing but a drawing. */
async function strokes(data: unknown): Promise<string> {
  let drawing: Drawing
  try { drawing = await unpack(data as string) } catch (e) {
    throw /too (large|many|much)/.test(String(e)) ? no('The drawing is too large to publish. Make it simpler and try again.') : no(ONCE_MORE, 'The drawing could not be read.')
  }
  if (!drawing.marks.some((m) => m.t !== 'eraser')) throw no('There is nothing on the paper yet. Draw something first.')
  const clean = await pack(drawing)
  // A better packer than ours may have squeezed it under the limit; packed by us it would be refused by every visitor's browser.
  if (clean.length > LIMITS.text) throw no('The drawing is too large to publish. Make it simpler and try again.')
  return clean
}

/** Checks what somebody sent and gives back only what we asked for. */
export async function checkArt(b: Record<string, unknown>): Promise<Omit<Draft, 'id' | 'key' | 'at'>> {
  const title = words(b.title ?? '', 'title', 60), by = words(b.by ?? '', 'name', 40), { artist, mode, imagination } = b
  if (!title) throw no('Give your drawing a title.')
  if (readsAs(by, HOUSE)) throw no('Only the drawings we made ourselves are signed Vaninci. Please use another name.')
  if (!isArtist(artist)) throw no(PICK_ARTIST)
  if (typeof mode !== 'string' || !MODES[artist].includes(mode)) throw no('That way of painting is not known. Reload the page and try again.', `${ARTISTS[artist]} paints in these ways: ${MODES[artist].join(', ')}.`)
  if (typeof imagination !== 'number' || !(imagination >= 0 && imagination <= 1)) throw no('Imagination has to be a number from 0 to 1.')
  const data = await strokes(b.data)
  const preview = b.preview ? cleanJpeg(typeof b.preview === 'string' ? b.preview : '') : null
  if (b.preview && !preview) throw no(ONCE_MORE, 'The preview is not a JPEG that can be shown.')
  return { title, by, artist, mode, imagination: Math.round(imagination * 1000) / 1000, data, remixOf: typeof b.remixOf === 'string' ? b.remixOf : null, preview }
}

/** A drawing from a copy of a gallery (`Kept`, with its bytes as text). It passes the same checks again; only our own may be signed as ours. */
export async function checkCopy(b: Record<string, unknown>): Promise<Kept> {
  const { id, key, by, loves, at, remixOf } = b, ours = key === null && by === HOUSE, whole = (x: unknown): x is number => Number.isSafeInteger(x) && (x as number) >= 0
  const isId = (x: unknown): x is string => typeof x === 'string' && /^[\w-]{4,40}$/.test(x)
  if (!isId(id) || !whole(loves) || !whole(at) || !(key === null || (typeof key === 'string' && /^[\w-]{43}$/.test(key)))) throw no('This is not a drawing from a copy of a gallery.')
  const art = await checkArt({ ...b, by: ours ? '' : by })
  return { ...art, by: ours ? HOUSE : art.by, id, loves, at, remixOf: isId(remixOf) ? remixOf : null, hidden: b.hidden === true, cleared: b.cleared === true, key: key === null ? null : Buffer.from(key, 'base64url') }
}
