/**
 * What this browser keeps of a visitor's drawings, so that nothing they drew is lost to a reload, a closed tab, a second
 * tab or a friend's link. A visit begins with a blank sheet, and these lie under it. Three places, for drawings as text:
 *
 *   mine    localStorage    theirs, changed last in whatever tab. In a new tab Undo brings it back first.
 *   here    sessionStorage  what lies on the paper of this tab, somebody else's untouched drawing too. After a reload it is the first.
 *   under   localStorage    theirs, from before others took their place, the last one first. Each Undo brings back the next.
 *
 * Every drawing has a name of its own, written beside it: of each one only the latest state waits under the others, however
 * often two tabs, or Undo and Redo, take turns.
 *
 * Storage can be full, switched off or private; drawing goes on regardless.
 */
import { STAY } from '../app/reload.ts'
import { decode, encode, fromText, type Limits, pack, toText, unpack } from '../engine/codec.ts'
import type { Drawing, Mark } from '../engine/types.ts'

export type Shelf = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

const MINE = 'vaninci:drawing', WHICH = 'vaninci:which', UNDER = 'vaninci:under', FROM = 'vaninci:from', LENT = 'vaninci:lent'
/** The limits are there for what comes from others. What was drawn here is read back whatever its size. */
const OWN: Limits = { marks: 1e4, points: 1e6, ink: 1e8, paint: 1e10, fills: 1e4, not: 1e3, bytes: 8e6, text: 8e6 }
/** Begins a drawing that was written down in a hurry, without packing it. */
const RAW = '.'
/** So many may wait under the one on the paper. */
const PILE = 4

/** A drawing as text and its name, on the pile written as name~text. Older versions of the site gave none. */
interface Sheet { id: string; text: string }
const newName = () => Math.random().toString(36).slice(2, 9)

const read = async (text: string | null): Promise<Drawing | null> => {
  if (!text) return null
  try { return text.startsWith(RAW) ? decode(fromText(text.slice(1)), OWN) : await unpack(text, OWN) } catch { return null }
}

export interface Found {
  /** what was on the paper last */
  top: Drawing | null
  /** what Undo brings back after it, step by step */
  under: Drawing[]
  /** the gallery piece it was made from */
  from: string | null
  /** somebody else's drawing that nobody has touched yet */
  borrowed: boolean
  /** The site loaded its page again in the middle of a visit: `top` belongs on the paper, as if nothing had happened. */
  stays: boolean
}

export class Keeper {
  private readonly all: Shelf
  private readonly tab: Shelf
  /** What this tab left in `mine`, or put on its paper from there. Anything else in that place is another drawing and must not be lost. */
  private own: Sheet | null = null
  /** What `open` found: its name, and what lay in `mine` if that was the same drawing. */
  private found: { id: string; own: Sheet | null } | null = null
  /** The name of the drawing on the paper, and of each drawing that was on it, by its first mark. */
  private on = newName()
  private readonly names = new WeakMap<Mark, string>()
  /** What this tab last read or wrote under each name. Anything else that goes by such a name was drawn in another tab. */
  private readonly known = new Map<string, string>()
  private turn = 0

  constructor(all: Shelf, tab: Shelf) { this.all = all; this.tab = tab }

  async open(): Promise<Found> {
    const stays = this.get(this.tab, STAY) !== null
    this.put(this.tab, STAY, null)
    return { ...await this.look(), stays }
  }
  private async look(): Promise<Omit<Found, 'stays'>> {
    await this.tidy()
    const here = this.sheet(this.tab), mine = this.sheet(this.all), pile = this.pile()
    const see = async (s: Sheet | null) => { const d = await read(s?.text ?? null); if (d?.marks[0]) { this.names.set(d.marks[0], s!.id); this.known.set(s!.id, s!.text) } return d }
    const all = async (sheets: (Sheet | null)[]) => (await Promise.all(sheets.map(see))).filter((d) => d !== null)
    const shown = await see(here)
    if (shown && here!.text !== mine?.text) { this.found = { id: here!.id, own: null }; return { top: shown, under: await all([mine, ...pile].filter((s) => s?.text !== here!.text)), from: this.get(this.tab, FROM), borrowed: this.get(this.tab, LENT) !== null } }
    const top = shown ?? await see(mine)
    if (mine) { const id = shown ? here!.id : mine.id; this.found = { id, own: { id, text: mine.text } } }
    if (top) return { top, under: await all(pile.filter((s) => s.text !== mine?.text)), from: this.get(this.all, FROM), borrowed: false }
    // the paper was cleared, or a newer version of the site wrote what this one cannot read: the drawings from before are still
    // theirs, and what cannot be read is kept for whoever can
    for (const sheet of pile) {
      const old = await see(sheet), rest = pile.filter((s) => s !== sheet)
      if (!old) continue
      if (!this.turn) { this.found = { id: sheet.id, own: sheet }; this.put(this.all, MINE, sheet.text); this.put(this.all, WHICH, sheet.id); this.stack(mine ? [mine, ...rest] : rest); this.put(this.all, FROM, null) }
      return { top: old, under: await all(rest), from: null, borrowed: false }
    }
    return { top: null, under: [], from: null, borrowed: false }
  }
  /** What was written down in a hurry is packed now, so that the same drawing is the same text wherever it lies. */
  private async tidy() {
    const mine = this.get(this.all, MINE), hasty = mine?.startsWith(RAW) ? await read(mine) : null
    if (!hasty) return
    const text = await pack(hasty)
    if (this.turn || this.get(this.all, MINE) !== mine) return
    if (this.get(this.tab, MINE) === mine) this.put(this.tab, MINE, text)
    this.put(this.all, MINE, text)
  }
  /** What `open` found lies on the paper now, so from here on the two are one. */
  adopt() { if (this.found) { this.own = this.found.own; this.on = this.found.id } }
  /** Another drawing lies on the paper now, and these are its marks. */
  part(marks: readonly Mark[] = []) { this.on = newName(); if (marks[0]) this.names.set(marks[0], this.on) }
  private nameOf(d: Drawing) {
    const first = d.marks[0]
    if (first) { this.on = this.names.get(first) ?? this.on; this.names.set(first, this.on) }
    return this.on
  }

  /** `borrowed`: see Found. Such a drawing stays with this paper and does not take the place of theirs. False when nothing can be kept here. */
  async save(d: Drawing, from: string | null, borrowed: boolean): Promise<boolean> {
    const turn = ++this.turn, id = this.nameOf(d), text = d.marks.length ? await pack(d) : null
    // one that was overtaken has nothing to say
    return turn !== this.turn || this.write(d, id, text, from, borrowed)
  }

  /** The page is going away: no time to pack. */
  flush(d: Drawing, from: string | null, borrowed: boolean) {
    this.turn++
    this.write(d, this.nameOf(d), d.marks.length ? RAW + toText(encode(d)) : null, from, borrowed)
  }

  /** False when the drawing itself found no room. A name or a mark beside it may still go in, and says nothing about that. */
  private write(d: Drawing, id: string, text: string | null, from: string | null, borrowed: boolean): boolean {
    const there = this.sheet(this.all), pile = this.pile()
    // the name this tab knows it by, if nobody else has changed it since
    const own = this.own && there?.text === this.own.text ? this.own.id : there && this.known.get(there.id) === there.text ? there.id : null
    if (!borrowed) {
      id = pile.find((s) => s.text === text)?.id ?? id // Undo went back to one of those below
      // another tab went on with the same drawing, wherever it lies by now: from here on they are two
      if ([there, ...pile].some((s) => s?.id === id && s.text !== text && s.text !== this.known.get(id))) { this.on = id = newName(); if (d.marks[0]) this.names.set(d.marks[0], id) }
    }
    const here = this.put(this.tab, MINE, text)
    this.put(this.tab, WHICH, text && id)
    this.put(this.tab, FROM, from)
    this.put(this.tab, LENT, borrowed ? '1' : null)
    if (borrowed) return here
    const rest = pile.filter((s) => s.text !== text && s.id !== id)
    // what lies there is another one: another tab was here, a friend's drawing took over, or Undo and Redo went from one to the other
    if (there && there.text !== text && own !== id) { const last = { ...there, id: own ?? there.id }; this.stack([last, ...rest.filter((s) => s.text !== last.text && (s.id !== last.id || s.text !== this.known.get(s.id)))]) }
    else if (rest.length < pile.length) this.stack(rest)
    // what did not go in is not there: the next save must still know the older one as this tab's own
    if (!this.put(this.all, MINE, text)) return false
    this.put(this.all, WHICH, text && id)
    this.put(this.all, FROM, from)
    this.own = text ? { id, text } : null
    if (text) this.known.set(id, text)
    return true
  }

  private sheet(s: Shelf): Sheet | null { const text = this.get(s, MINE); return text ? { text, id: /^\w+$/.exec(this.get(s, WHICH) ?? '')?.[0] ?? newName() } : null }
  private pile(): Sheet[] {
    return (this.get(this.all, UNDER) ?? '').split(' ').filter(Boolean).map((s) => { const at = s.indexOf('~'); return at < 0 ? { id: newName(), text: s } : { id: s.slice(0, at), text: s.slice(at + 1) } })
  }
  /** Where there is no room for all of them, the oldest go first. */
  private stack(sheets: Sheet[]) {
    for (let n = Math.min(PILE, sheets.length); n > 0; n--) if (this.put(this.all, UNDER, sheets.slice(0, n).map((s) => `${s.id}~${s.text}`).join(' '))) return
    this.put(this.all, UNDER, null)
  }

  private get(s: Shelf, key: string): string | null { try { return s.getItem(key) } catch { return null } }
  private put(s: Shelf, key: string, value: string | null) { try { if (value === null) s.removeItem(key); else s.setItem(key, value); return true } catch { return false } }
}

/** Tools, artist, manners and whether paintings may move, as the visitor left them. */
export const DESK = 'vaninci:desk'

const NOWHERE: Shelf = { getItem: () => null, setItem() { throw new Error('There is no storage') }, removeItem() {} }
/** Where cookies are forbidden, even asking for the storage throws. */
export const shelf = (which: 'localStorage' | 'sessionStorage'): Shelf => { try { return window[which] } catch { return NOWHERE } }

/** A list or a table this browser remembers. An older version of the site, or somebody's extension, may have left anything there. */
export function remembered<T extends object>(key: string, empty: T): T {
  try {
    const x: unknown = JSON.parse(localStorage.getItem(key) ?? 'null')
    return x && typeof x === 'object' && Array.isArray(x) === Array.isArray(empty) ? x as T : empty
  } catch { return empty }
}
