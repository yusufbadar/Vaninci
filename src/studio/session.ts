/**
 * The studio's one drawing: joins the paper, the painter, the store, the address bar and local storage.
 * It lives outside React, so leaving for the gallery and coming back finds everything as it was.
 */
import type { Drawing, Mark } from '../engine/types.ts'
import { LIMITS, pack, unpack } from '../engine/codec.ts'
import { MASTERS, master, modeOf } from '../app/masters.ts'
import { listen, painter } from '../app/painter.ts'
import { reload } from '../app/reload.ts'
import { setQuery } from '../app/router.ts'
import { Board, type BoardSettings, type BoardTool } from './board.ts'
import { DESK, type Found, Keeper, remembered, shelf } from './keep.ts'
import { modeNow, now, OPACITY, set, START, watch, widthOf, type StudioState } from './store.ts'

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

const SHAPES = ['line', 'rect', 'ellipse', 'triangle', 'star']

/** The paper outlives the page it lies on, so undo still works after a walk through the gallery. */
let board: Board | null = null
let sheet: HTMLElement | null = null

/** Guesses the visitor waved away, by the mark each began with. An undone stroke takes its correction along, and Redo brings it back. */
const waved = new WeakMap<Mark, Set<string>>()
const corrections = (marks: readonly Mark[]) => marks.flatMap((m, i) => [...(waved.get(m) ?? [])].map((kind) => `${kind}:${i}`))
const correct = (marks: readonly Mark[], keys: readonly string[]) => {
  for (const key of keys) { const [kind, i] = key.split(':'), m = marks[Number(i)]; if (m) waved.set(m, new Set([...(waved.get(m) ?? []), kind!])) }
}
function corrected() { const ignore = corrections(board?.marks ?? []); if (ignore.join() !== now().ignore.join()) set({ ignore }) }

/** The gallery piece a mark came from. Undo back to a drawing of one's own, and it has none. */
const origins = new WeakMap<Mark, string>()
export const grownFrom = (): string | null => { for (const m of board?.marks ?? []) { const id = origins.get(m); if (id) return id } return null }
const comesFrom = (marks: readonly Mark[], id: string | null) => { if (id) for (const m of marks) origins.set(m, id) }

/** What is on the paper, with everything that belongs to it: for a link, a file, the wall and the next visit. */
export const drawing = (): Drawing => { const marks = [...(board?.marks ?? [])]; return { v: 1, marks, not: corrections(marks) } }

const toolOf = (s: StudioState): BoardTool => (s.slot === 'shape' ? s.shape : s.slot)
const settings = (s: StudioState): BoardSettings => ({ tool: toolOf(s), color: s.color, size: widthOf(s.slot, s.sizes[s.slot]), opacity: OPACITY[s.slot], mirror: s.mirror })

/** What the painter was last told. Repeating an unchanged setting would make it look at the drawing again. Null while the studio opens. */
let told: Partial<StudioState> & { mode?: string } | null = {}
function follow(cut = false) {
  if (!told) return
  const s = now(), { engine } = painter(), mode = modeNow(s), was = told
  told = { ...s, mode }
  if (was.artist !== s.artist || was.mode !== mode) {
    engine.style(s.artist, mode, cut)
    if (s.painter === 'ready') set({ coming: true })
  }
  if (was.imagination !== s.imagination || was.alive !== s.alive || was.ignore !== s.ignore) engine.options({ imagination: s.imagination, alive: s.alive, ...(was.ignore !== s.ignore ? { ignore: s.ignore } : {}) })
  if (was.slot !== s.slot || was.shape !== s.shape || was.color !== s.color || was.sizes !== s.sizes || was.mirror !== s.mirror) board?.set(settings(s))
}

/* ------------------------------------------------------------------ keeping it */

const keeper = new Keeper(shelf('localStorage'), shelf('sessionStorage'))
/** Somebody else's drawing, as long as nobody has changed it. */
let lent: readonly Mark[] | null = null
/** A sentence for the visitor, for as long as it takes to read it. The time runs from the first frame anybody can see: a link opened in the background waits until its tab is looked at. */
let silence = 0, seen = 0
export function tell(text: string, link?: { href: string; text: string }) {
  set({ notice: { text, link } })
  clearTimeout(silence)
  cancelAnimationFrame(seen)
  seen = requestAnimationFrame(() => { silence = window.setTimeout(() => { if (!now().notice?.busy) set({ notice: null }) }, 12_000) })
}
/** when the oldest change happened that has not been written down */
let since = 0, soon = 0, deskSoon = 0
/** how many are on their way into storage */
let writing = 0

/** Something on the paper changed. A pause is a good moment to write it down, but somebody who hatches without one is not made to wait. */
function note() {
  since ||= performance.now()
  clearTimeout(soon)
  soon = window.setTimeout(write, Math.max(0, Math.min(350, since + 1500 - performance.now())))
}
function write() {
  if (!board) return
  since = 0
  writing++
  void keeper.save(drawing(), grownFrom(), board.marks === lent).then((kept) => { writing--; warn(kept) })
}
let warned = false
function warn(kept: boolean) {
  if (kept || warned) return
  warned = true
  tell('This browser keeps nothing. Share or download your painting before you leave.')
}
/** The page may be gone in a moment. */
function flush() {
  if (!(since || writing) || !board) return
  clearTimeout(soon)
  keeper.flush(drawing(), grownFrom(), board.marks === lent)
  write() // and packed, if there is time after all
}
function noteDesk() {
  clearTimeout(deskSoon)
  deskSoon = window.setTimeout(() => {
    const { slot, shape, color, custom, sizes, mirror, artist, modes, imagination, alive } = now()
    try { localStorage.setItem(DESK, JSON.stringify({ slot: draws(slot) ? slot : hand, shape, color, custom, sizes, mirror, artist, modes, imagination, alive })) } catch { /* full, switched off or private */ }
  }, 350)
}

/** What leaves a line of its own. The site opens with blank paper: there is nothing to rub out or to copy a colour from, and a first touch must not flood it. */
const draws = (slot: StudioState['slot']) => slot !== 'eraser' && slot !== 'pick' && slot !== 'fill'

/** White on white paper cannot be seen. */
const pale = (c: number) => Math.min(c >> 16, (c >> 8) & 255, c & 255) > 225

const share = (x: unknown): x is number => typeof x === 'number' && x >= 0 && x <= 1

function desk(): Partial<StudioState> {
  try {
    const d = remembered<Partial<StudioState>>(DESK, {})
    // only keep what still makes sense: names may have changed since the last visit
    const out: Partial<StudioState> = {}
    if (d.slot && Object.hasOwn(START.sizes, d.slot) && draws(d.slot)) out.slot = d.slot
    if (d.shape && SHAPES.includes(d.shape)) out.shape = d.shape
    for (const k of ['color', 'custom'] as const) if (Number.isInteger(d[k]) && d[k]! >= 0 && d[k]! <= 0xffffff) out[k] = d[k]!
    if (out.color !== undefined && pale(out.color)) delete out.color
    if (share(d.imagination)) out.imagination = d.imagination
    for (const k of ['mirror', 'alive'] as const) if (typeof d[k] === 'boolean') out[k] = d[k]!
    if (d.sizes) out.sizes = Object.fromEntries(Object.entries(START.sizes).map(([slot, k]) => { const v: unknown = d.sizes![slot as StudioState['slot']]; return [slot, share(v) ? v : k] })) as StudioState['sizes']
    if (d.artist && MASTERS.some((m) => m.id === d.artist)) out.artist = d.artist
    if (d.modes) out.modes = Object.fromEntries(MASTERS.map((m) => [m.id, modeOf(m, d.modes![m.id]).id]))
    return out
  } catch { return {} }
}

/** A private link carries the whole drawing: #d=<artist>.<mode>.<imagination>.<data> */
export async function link(): Promise<string> {
  const s = now(), url = new URL('/', location.href)
  url.hash = `d=${s.artist}.${modeNow(s)}.${Math.round(s.imagination * 100)}.${await pack(drawing())}`
  return url.href
}
export const tooLongForALink = (href: string) => href.length > LIMITS.text

interface Guest { drawing: Drawing; look: Partial<StudioState>; remix: string | null }

/** A drawing named in the address: a private link, or a gallery piece to start from. Null when there is none; a sentence when it cannot be had. */
function guest(): Promise<Guest | string> | null {
  const look = (artist: string, mode: string, imagination: number) => { const m = master(artist); return { artist: m.id, modes: { ...now().modes, [m.id]: modeOf(m, mode).id }, imagination: Math.max(0, Math.min(1, imagination)) } }
  if (location.hash.startsWith('#d=')) {
    // chats and sentences leave a full stop or a bracket behind the link
    const hash = /^#d=(\w+)\.(\w+)\.(\d{1,3})\.([\w-]+)[^\w-]*$/.exec(location.hash.replace(/(%[\dA-F]{2})+$/i, '')), damaged = 'This link is damaged. Ask for it again.'
    history.replaceState(history.state, '', location.pathname + location.search)
    return hash ? unpack(hash[4]!).then((d) => ({ drawing: d, look: look(hash[1]!, hash[2]!, Number(hash[3]) / 100), remix: null }), () => damaged) : Promise.resolve(damaged)
  }
  const id = new URLSearchParams(location.search).get('remix')
  if (id === null) return null
  setQuery({ remix: null })
  const away = 'The painting to remix did not arrive. Check your connection and try again.', gone = 'The painting to remix was taken down. There are more in the gallery.'
  if (!/^[\w-]{4,40}$/.test(id)) return Promise.resolve(gone)
  return (async () => {
    try {
      const r = await fetch(`/api/art/${id}`, { signal: AbortSignal.timeout(30_000) })
      if (!r.ok) return r.status === 404 || r.status === 410 ? gone : away
      const a = await r.json() as { artist: string; mode: string; imagination: number; data: string }
      return { drawing: await unpack(a.data), look: look(a.artist, a.mode, a.imagination), remix: id }
    } catch { return away }
  })()
}

/* ------------------------------------------------------------------ opening the studio */

/** /?artist=monet&mode=sunrise, from the Masters page or a link. Taken once: a reload shows what was picked after it. */
function asked(): Partial<StudioState> {
  const q = new URLSearchParams(location.search), mode = q.get('mode'), m = MASTERS.find((x) => x.id === q.get('artist'))
  if (!q.has('artist')) return {}
  setQuery({ artist: null, mode: null })
  return m ? { artist: m.id, ...(mode ? { modes: { ...now().modes, [m.id]: modeOf(m, mode).id } } : {}) } : {}
}

/** Writes down there who paints. */
export function address() { setQuery({ artist: now().artist, mode: modeNow(now()) }) }

let begun = false
function begin() {
  if (begun) return
  begun = true
  const base = desk()
  if (calm() && base.alive === undefined) base.alive = false
  set(base)
  const media = matchMedia('(prefers-reduced-motion: reduce)')
  painter().engine.options({ calm: media.matches })
  media.addEventListener('change', () => painter().engine.options({ calm: media.matches }))
  // a private link opened in a tab that already shows the studio; what is on the paper has been saved
  addEventListener('hashchange', () => { if (location.hash.startsWith('#d=')) reload() })
  listen({
    painted: (what) => { if (what.artist === now().artist && what.mode === modeNow(now())) set({ painter: 'ready', coming: false, trouble: null }) },
    seen: (things, rubbed) => set({ seen: things, rubbed }),
    failed: (trouble) => set({ trouble, coming: false }),
    back: () => board?.redraw(),
  })
  watch(() => { if (board) follow(); noteDesk() })
  // closed, reloaded, or put away by a phone that never says so again
  addEventListener('pagehide', flush)
  // on the window, so that it comes after the board has ended a stroke that was under the hand, which it hears on the document
  addEventListener('visibilitychange', () => { if (document.hidden) flush() })
}

let mine: Promise<Found> | null = null
let knocking: Promise<Guest | string> | null = null
let visits = 0
const later = (ms: number) => new Promise<undefined>((ok) => setTimeout(ok, ms))

/** Put paper on the desk. Returns how to take it away again; the marks stay. */
export function open(host: HTMLElement): () => void {
  begin()
  const { engine } = painter()
  // Another page may have borrowed the painter: hide its canvas until our own picture is on it again.
  const back = now().painter === 'ready'
  const wish = asked()
  told = null
  set({ ...wish, ...(back ? { painter: 'waiting' } : {}) })
  told = {}
  follow(back)
  sheet ??= Object.assign(document.createElement('div'), { className: 'paper__own' })
  host.append(sheet)
  const first = !board, b = board ??= new Board(sheet, settings(now()), {
    live: (mark, mirror) => {
      engine.live(mark, mirror)
      const blank = !mark && now().can.empty
      if (blank !== now().blank) set({ blank })
    },
    more: (pts) => engine.more(pts),
    drag: (x, y) => engine.drag(x, y),
    change: (marks, why) => {
      engine.marks(marks, why === 'load')
      corrected()
      note()
    },
    history: (can) => set({ can, blank: can.empty && !board?.busy }),
    // back to the tool from before, and by the rule for any new colour: an eraser is put down
    pick: (color) => { set({ slot: before }); act.color(color) },
  })
  // the painter may have been busy with somebody else's drawing
  if (first) mine = keeper.open(); else { b.set(settings(now())); engine.marks([...b.marks], true) }
  void arrive(b, ++visits)
  return () => { visits++; sheet?.remove() }
}

/** The paper is blank whenever the site opens. What was drawn before lies under it, one Undo away: nothing they drew is ever lost. */
async function arrive(b: Board, visit: number) {
  // whoever is asked for last is the one they want; one who is still on the way may come if nobody else was asked
  knocking = guest() ?? knocking
  // a guest who is quick to arrive is not kept waiting behind the visitor's own drawings
  const [own, quick] = await Promise.all([mine, knocking && Promise.race([knocking, later(120)])])
  if (visit !== visits) return
  mine = null
  if (own?.top) {
    const { top, under, from, borrowed } = own, all = [top, ...under].reverse()
    comesFrom(top.marks, from)
    for (const d of all) correct(d.marks, d.not ?? [])
    // the page was loaded again by the site, or by a browser that had put the tab away to save memory: all is as it was
    if ((own.stays || (document as Document & { wasDiscarded?: boolean }).wasDiscarded) && now().blank) {
      for (const d of all) b.load(d.marks)
      if (borrowed) lent = b.marks; else keeper.adopt()
    } else {
      if (borrowed) lent = top.marks
      b.under(all.map((d) => d.marks))
    }
  }
  if (knocking) {
    if (!quick) set({ notice: { text: 'Fetching the painting…', busy: true } })
    const visitor = quick ?? await knocking
    // not under somebody's pen, and not before what they drew has been written down
    while (visit === visits && (b.busy || since)) if (b.busy) await later(100); else { since = 0; clearTimeout(soon); await keeper.save(drawing(), grownFrom(), b.marks === lent) }
    if (visit !== visits) return
    knocking = null
    set({ notice: null })
    if (typeof visitor === 'string') return tell(visitor)
    // a guest's drawing lies on top of your own: Undo brings yours back
    const yours = b.marks.length > 0
    set({ ...visitor.look, title: null })
    correct(visitor.drawing.marks, visitor.drawing.not ?? [])
    comesFrom(visitor.drawing.marks, visitor.remix)
    b.load(visitor.drawing.marks)
    lent = b.marks
    keeper.part(b.marks)
    if (yours) tell('Your own drawing is one Undo away.')
  }
}

/* ------------------------------------------------------------------ what the buttons do */

/** `before`: what the pipette was taken up instead of; `hand`: what they last drew with. */
let before = START.slot, hand = START.slot, asking = false
export const act = {
  tool(slot: StudioState['slot']) { const was = now().slot; if (draws(was)) hand = was; if (slot !== 'pick') before = slot; else if (was !== 'pick') before = was; set({ slot }) },
  shape(shape: StudioState['shape']) { before = 'shape'; set({ shape, slot: 'shape' }) },
  /** Choosing a colour means wanting to draw with it, so an eraser or pipette in hand is put down. */
  color(color: number, own = false) { set((s) => ({ color, ...(own ? { custom: color } : {}), slot: s.slot === 'eraser' || s.slot === 'pick' ? (before === 'eraser' ? hand : before) : s.slot })) },
  size(k: number) { set((s) => ({ sizes: { ...s.sizes, [s.slot]: Math.max(0, Math.min(1, k)) } })) },
  artist(id: StudioState['artist'], mode?: string) {
    // whoever did not arrive is not wanted any more
    set((s) => ({ artist: id, modes: mode ? { ...s.modes, [id]: mode } : s.modes, trouble: s.trouble === 'artist' ? null : s.trouble }))
    address()
  },
  prepare(id: StudioState['artist']) { painter().engine.prepare(id, now().modes[id]) },
  undo() { board?.undo() },
  redo() { board?.redo() },
  /** On bare paper an eraser does nothing, and neither does white: whoever clears the sheet wants to draw. */
  clear() { board?.clear(); set((s) => ({ title: null, slot: s.slot === 'eraser' || s.slot === 'pick' ? hand : s.slot, color: pale(s.color) ? START.color : s.color })) },
  /** "That is no house." */
  wave(keys: string[]) { correct(board?.marks ?? [], keys); corrected(); note() },
  /** All guesses may come back. */
  unwave() { for (const m of board?.marks ?? []) waved.delete(m); corrected(); note() },
  /** Something of the painter's did not arrive. Ask for it once more; after that only a fresh page helps, if the site can be reached at all. */
  async again() {
    const { trouble } = now(), s = now()
    set({ trouble: null })
    if (trouble === 'artist' && !asking) { asking = true; return painter().engine.style(s.artist, modeNow(s), true) }
    flush()
    try { await fetch('/', { method: 'HEAD', cache: 'no-store' }); reload() } catch { set({ trouble }) }
  },
}
