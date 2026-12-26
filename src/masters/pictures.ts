/**
 * The paintings on this page. The painter's thread makes them one at a time, nearest to the eye first, and
 * only while their place is near the window. When the page closes, everything is given back.
 */
import { useEffect, useSyncExternalStore, type RefObject } from 'react'
import { listen, painter } from '../app/painter.ts'
import type { ArtistId } from '../engine/types.ts'
import { drawing, type SketchName } from './drawings.ts'
import type { Cut } from './Sketch.tsx'

export interface Order { sketch: SketchName; artist: ArtistId; mode?: string; cut?: Cut }
interface Wish { order: Order; width: number; near: () => number }

const done = new Map<string, { url: string; width: number }>()
const wishes = new Map<object, Wish>()
const subs = new Set<() => void>()
/** the last large board, kept while a second detail of it may still be wanted */
let board: { name: string; whole: number; image: ImageBitmap } | null = null
let working = false, visit = 0, misses = 0, blind = false
/** counts the jobs, so that a board that comes after its job was given up is closed and not kept */
let job = 0
let deaf: (() => void) | null = null

const boardOf = (o: Order) => `${o.sketch}:${o.artist}:${o.mode ?? ''}`
const keyOf = (o: Order) => `${boardOf(o)}:${o.cut?.join() ?? ''}`
const tell = () => subs.forEach((f) => f())
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }

function wipe() { board?.image.close(); board = null }
function giveUp() { blind = true; wishes.clear(); wipe(); tell() }

/** Ask for a picture `width` pixels wide. Returns how to take the wish back. */
function wish(w: Wish): () => void {
  const me = {}
  wishes.set(me, w)
  deaf ??= listen({ failed: (why) => { if (why === 'browser' || why === 'lost') giveUp() } })
  void work()
  return () => { wishes.delete(me) }
}

function next(): Wish | null {
  let best: Wish | null = null, least = Infinity
  for (const [me, w] of wishes) {
    if ((done.get(keyOf(w.order))?.width ?? 0) >= w.width) { wishes.delete(me); continue }
    const d = w.near()
    if (d < least) { least = d; best = w }
  }
  return best
}

const breath = () => new Promise<void>((ok) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(() => ok(), { timeout: 300 }) : setTimeout(ok, 30)))
/** The painter's thread can die without a word on a machine that is short of memory. */
const patience = <T,>(p: Promise<T>): Promise<T> => new Promise((ok, no) => { const t = setTimeout(() => no(new Error('No answer from the painter')), 40_000); p.then((v) => { clearTimeout(t); ok(v) }, (e) => { clearTimeout(t); no(e as Error) }) })

/** Small machines get a smaller board to cut details from. */
const largest = () => (matchMedia('(pointer: coarse)').matches || ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) < 8 ? 2000 : 2800)

/** How wide the whole painting must be for this detail of it to be sharp. */
const boardFor = ({ order, width }: Wish) => Math.min(largest(), Math.max(1600, Math.ceil((width * 1000) / order.cut![2] / 80) * 80))

async function paint(w: Wish): Promise<Blob> {
  const { engine } = painter(), { order, width } = w, { artist, mode, cut } = order, base = { drawing: drawing(order.sketch), artist, mode, imagination: 1 }
  if (!cut) return engine.image({ ...base, width, height: Math.round(width * 0.8) }, 'jpeg')
  // all the details that are wanted of one painting are cut from one board, so it is painted once
  const name = boardOf(order)
  let whole = boardFor(w)
  for (const other of wishes.values()) if (other.order.cut && boardOf(other.order) === name) whole = Math.max(whole, boardFor(other))
  if (board?.name !== name || board.whole < whole) {
    const mine = ++job
    wipe()
    const image = await engine.bitmap({ ...base, width: whole, height: Math.round(whole * 0.8) })
    if (mine !== job) { image.close(); throw new Error('Too late') }
    board = { name, whole, image }
  }
  const k = board.whole / 1000, c = document.createElement('canvas')
  c.width = Math.round(cut[2] * k)
  c.height = Math.round(cut[3] * k)
  c.getContext('2d')!.drawImage(board.image, -Math.round(cut[0] * k), -Math.round(cut[1] * k))
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('The picture could not be saved'))), 'image/jpeg', 0.9))
}

async function work() {
  if (working) return
  working = true
  for (;;) {
    await breath()
    const mine = visit, w = next()
    if (!w || blind) break
    try {
      const blob = await patience(paint(w))
      if (mine !== visit) continue
      const key = keyOf(w.order), old = done.get(key)
      done.set(key, { url: URL.createObjectURL(blob), width: w.width })
      misses = 0
      tell()
      if (old) setTimeout(() => URL.revokeObjectURL(old.url), 1000)
    } catch {
      job++
      if (mine !== visit) continue
      wipe()
      if (++misses > 2) giveUp(); else await new Promise((r) => setTimeout(r, 1500))
    }
  }
  wipe()
  working = false
}

/** Leaving the page: give everything back. */
export function takeDown() {
  visit++
  misses = 0
  blind = false
  for (const s of done.values()) URL.revokeObjectURL(s.url)
  done.clear()
  wishes.clear()
  if (!working) wipe()
  deaf?.()
  deaf = null
}

/** The address of a finished picture, or nothing yet. */
export const usePicture = (o: Order) => useSyncExternalStore(subscribe, () => done.get(keyOf(o))?.url, () => undefined)
/** True once it is certain that this browser cannot paint. */
export const useBlind = () => useSyncExternalStore(subscribe, () => blind, () => false)

/** Have a picture painted while `place` is within `reach` windows of the visible one. `wide` tells how wide it is shown. */
export function useWish(place: RefObject<HTMLElement | null>, order: Order, wide: () => number, reach = 1) {
  const key = keyOf(order)
  useEffect(() => {
    const el = place.current!
    let back: (() => void) | null = null, close = false, late = 0
    const ask = () => {
      back?.()
      back = null
      // on plain screens the picture is painted larger than shown, which makes the strokes crisper
      const px = close ? wide() * Math.min(Math.max(devicePixelRatio || 1, 1.5), 2) : 0
      if (px < 2) return
      const near = () => { const r = el.getBoundingClientRect(); return Math.abs(r.top + r.height / 2 - innerHeight / 2) }
      // widths in steps, so that a window a few pixels wider does not paint everything again
      back = wish({ order, width: Math.min(1600, Math.ceil(px / 80) * 80), near })
    }
    const eye = new IntersectionObserver((e) => { close = e.at(-1)!.isIntersecting; ask() }, { rootMargin: `${reach * 100}% 0px` })
    const size = new ResizeObserver(() => { clearTimeout(late); late = window.setTimeout(ask, 250) })
    // the details of one room are asked for together, so that those of the same painting share a board
    eye.observe(el.closest('.room') ?? el)
    size.observe(el)
    return () => { eye.disconnect(); size.disconnect(); clearTimeout(late); back?.() }
  }, [key, reach]) // the key stands for the order
}
