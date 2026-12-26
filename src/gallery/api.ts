/** Talking to the public wall. Every sentence thrown from here is meant to be read by a person. */
import { painter } from '../app/painter.ts'
import { pack, toText } from '../engine/codec.ts'
import type { ArtistId, Drawing } from '../engine/types.ts'
import { remembered } from '../studio/keep.ts'

export interface Art { id: string; title: string; by: string; artist: ArtistId; mode: string; imagination: number; data: string; loves: number; remixOf: string | null; at: number }

/** Everything this visit has heard of, so that opening a painting from the wall needs no waiting. */
const met = new Map<string, Art>()
export const known = (id: string) => met.get(id) ?? null
export const meet = (a: Art) => { met.set(a.id, a); return a }
export interface Shelf { items: Art[]; next: string | null }
/** The wall as it was last seen, in its order: whoever opens a painting there finds its neighbours under it. */
let shelf: Art[] = []
export const shelve = (items: Art[], on = false) => { items.forEach(meet); shelf = on ? [...shelf, ...items] : items }

const KEYS = 'vaninci:keys'
/** What this visit has published, for browsers that keep nothing. */
const fresh: Record<string, string> = {}
/** The keys to what this browser has published: id to delete key. */
export const keys = () => ({ ...remembered<Record<string, string>>(KEYS, {}), ...fresh })
/** False where nothing can be kept (a private window, a full or forbidden memory). */
const keep = (all: Record<string, string>) => { try { localStorage.setItem(KEYS, JSON.stringify(all)); return true } catch { return false } }
/** Published from this browser? Some words are in every object of the language, and an address may be one of them. */
export const own = (id: string) => Object.hasOwn(keys(), id)
/** Paintings that were taken down since the wall was fetched. */
export const removed = new Set<string>()
// another tab of this browser took one down
if (typeof window !== 'undefined') addEventListener('storage', (e) => {
  if (e.key !== KEYS || !e.oldValue || !e.newValue) return
  const still = remembered<Record<string, string>>(KEYS, {})
  try { for (const id in JSON.parse(e.oldValue)) if (!Object.hasOwn(still, id)) { removed.add(id); delete fresh[id] } } catch { /* what was there made no sense */ }
})

const AWAY = 'The gallery didn’t answer. Try again.'
/** Nobody waits longer for the gallery (in ms). */
const PATIENCE = 18_000
/** `away`: what to say when no answer comes. A refusal by the server brings its own words. */
async function ask<T>(path: string, init?: RequestInit, away = AWAY): Promise<T> {
  let r: Response, body: T & { error?: string } | null
  // the answer can break off in the middle just as well
  try { r = await fetch(`/api${path}`, { ...init, signal: AbortSignal.timeout(PATIENCE) }); body = r.headers.get('content-type')?.includes('json') ? await r.json() : null } catch (e) { throw Object.assign(new Error(away), { slow: (e as Error).name === 'TimeoutError' }) }
  if (!r.ok || !body) throw Object.assign(new Error(body?.error ?? away), { status: r.status })
  return body
}
const send = (body: unknown, method = 'POST'): RequestInit => ({ method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

/** Publishing does not wait longer for the picture that goes with it (in ms). */
const PICTURE = 8000
/** The doodle beside its painting, for the cards that chats and social sites make of a link. Without one the link still works. */
async function preview(o: { artist: ArtistId; mode: string; imagination: number; drawing: Drawing }): Promise<string | undefined> {
  try {
    const late = new Promise<never>((_, no) => setTimeout(() => no(new Error('The picture takes too long')), PICTURE))
    const bytes = new Uint8Array(await (await Promise.race([painter().engine.card({ ...o, most: 190_000 }), late])).arrayBuffer())
    let text = ''
    for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
    return btoa(text)
  } catch { return undefined }
}

/** A drawing that was sent without an answer, and its key. Sent again under the same key, it hangs once even if it had arrived. */
let unanswered: { data: string; key: string } | null = null
/** A line too slow for the picture may still carry the drawing. */
let slow = false
const newKey = () => toText(crypto.getRandomValues(new Uint8Array(24)))

/** `kept`: this browser will know later that the painting is its own. */
export async function publish(o: { title: string; by: string; artist: ArtistId; mode: string; imagination: number; drawing: Drawing; remixOf: string | null }): Promise<{ id: string; kept: boolean }> {
  const { drawing, ...rest } = o, [data, picture] = await Promise.all([pack(drawing), slow ? undefined : preview(o)])
  // the same key only for the same drawing, and never for two that are on their way at once
  const key = unanswered?.data === data ? unanswered.key : newKey()
  unanswered = null
  try {
    const { id } = await ask<{ id: string; key: string }>('/art', send({ ...rest, remixOf: rest.remixOf ?? undefined, data, preview: picture, key }), 'The gallery didn’t answer. Your drawing is safe. Try again.')
    fresh[id] = key
    return { id, kept: keep(keys()) }
  } catch (e) {
    const no = e as { status?: number; slow?: boolean }
    if (!no.status) unanswered = { data, key } // a refusal is an answer too
    slow = !!no.slow
    throw e
  }
}
export const list = (o: { sort: 'new' | 'loved'; artist?: string; cursor?: string | null }) => {
  const q = new URLSearchParams({ sort: o.sort })
  if (o.artist) q.set('artist', o.artist)
  if (o.cursor) q.set('cursor', o.cursor)
  return ask<Shelf>(`/art?${q}`).then((r) => { shelve(r.items, !!o.cursor); return r })
}
/** The next paintings on the wall after this one, and round again from its beginning, so that one leads to another through all of them. */
export async function beside(id: string, n: number): Promise<Art[]> {
  const next = () => { const at = shelf.findIndex((a) => a.id === id); return [...shelf.slice(at + 1), ...shelf.slice(0, Math.max(0, at))].filter((a) => !removed.has(a.id)).slice(0, n) }
  if (next().length < n) await list({ sort: 'new' })
  return next()
}
/** What this browser has published and what still hangs, newest first. */
export async function yours(): Promise<Shelf> {
  const ids = Object.keys(keys()), found: Art[] = []
  let away: Error | null = null
  // a handful at a time: the gallery answers everybody else as well
  // one hiccup on the way is no reason to show nothing
  const twice = (id: string) => one(id).catch((e: Error & { status?: number; slow?: boolean }) => { if (e.status === 404 || e.slow) throw e; return one(id) })
  const next = async () => { for (let id = ids.pop(); id && !away; id = ids.pop()) await twice(id).then((a) => found.push(a), (e: Error & { status?: number }) => { if (e.status !== 404) away = e }) }
  await Promise.all(Array.from({ length: 6 }, next))
  if (away) throw away
  return { items: found.sort((a, b) => b.at - a.at), next: null }
}
export const one = (id: string) => ask<Art>(`/art/${id}`).then(meet, (e: Error & { status?: number }) => { if (e.status === 404) removed.add(id); throw e })
/** Give a love, or take it back. */
export const love = (id: string, on: boolean) => ask<{ loves: number }>(`/art/${id}/love`, send({}, on ? 'POST' : 'DELETE'), on ? 'That love didn’t arrive. Try again.' : AWAY)
  .then((r) => { const a = met.get(id); if (a) a.loves = r.loves; return r })
export const report = (id: string, reason: string) => ask<{ ok: boolean }>(`/art/${id}/report`, send({ reason }), 'Your report didn’t arrive. Try again.')
export async function takeDown(id: string) {
  // not there any more: an earlier try worked, only its answer got lost
  await ask<{ ok: boolean }>(`/art/${id}`, { method: 'DELETE', headers: { 'x-key': keys()[id] ?? '' } }).catch((e: Error & { status?: number }) => { if (e.status !== 404) throw e })
  removed.add(id)
  delete fresh[id]
  const { [id]: _, ...others } = keys()
  keep(others)
}
