/**
 * Pictures for the wall. The server sends strokes; the painter's thread turns them into pictures here,
 * nearest to the eye first, and each is kept as a small file so that scrolling back costs nothing.
 */
import { useSyncExternalStore } from 'react'
import { unpack } from '../engine/codec.ts'
import type { ArtistId } from '../engine/types.ts'
import { listen, painter } from '../app/painter.ts'

export interface Sitter { id: string; artist: ArtistId; mode: string; imagination: number; data: string }

const KEEP = 160
/** Addresses of the painting and of the drawing it was made from. Without a `paper` the first one is the drawing itself: this browser cannot paint. */
export interface Pair { painting: string; paper: string | null }
const done = new Map<string, Pair>()
interface Job { key: string; art: Sitter; width: number; near: () => number; tries: number; ok: (pair: Pair) => void; no: (e: Error) => void }
const waiting = new Set<Job>()
let working = false

const keyOf = (a: Sitter, width: number) => `${a.id}:${a.artist}:${a.mode}:${a.imagination}:${width}`
export const ready = (a: Sitter, width: number) => done.get(keyOf(a, width))

/** `near` says how far the picture is from the middle of the window right now; the nearest is painted next. */
export function paint(art: Sitter, width: number, near: () => number, signal: AbortSignal): Promise<Pair> {
  const key = keyOf(art, width), have = done.get(key)
  if (have) { done.delete(key); done.set(key, have); return Promise.resolve(have) }
  return new Promise((ok, no) => {
    const job: Job = { key, art, width, near, tries: 0, ok, no }
    waiting.add(job)
    signal.addEventListener('abort', () => { waiting.delete(job) }, { once: true })
    void work()
  })
}

/** No graphics, or no painter. Known for certain, so nobody waits for either. */
let blind = false
let heard: (() => void) | null = null
const subs = new Set<() => void>()
const subscribe = (f: () => void) => {
  subs.add(f)
  heard ??= listen({ failed: (why) => { if (why === 'browser' || why === 'lost') { blind = true; subs.forEach((g) => g()) } } })
  return () => { subs.delete(f) }
}
/** True once it is certain that this browser cannot paint. */
export const useBlind = () => useSyncExternalStore(subscribe, () => blind, () => false)

function keep(key: string, pair: Pair) {
  done.set(key, pair)
  // Forget the oldest. Pictures already on the page keep showing: the browser holds what it has decoded.
  while (done.size > KEEP) { const [old, p] = done.entries().next().value!; done.delete(old); URL.revokeObjectURL(p.painting); if (p.paper) URL.revokeObjectURL(p.paper) }
  return pair
}

async function painting({ art, width }: Job): Promise<Pair> {
  // the sheet in the corner grows to about half the picture under the mouse
  const made = await painter().engine.pair({ drawing: await unpack(art.data), artist: art.artist, mode: art.mode, imagination: art.imagination, width, height: Math.round(width * 0.8), paper: Math.round(width / 2) })
  return { painting: URL.createObjectURL(made.painting), paper: URL.createObjectURL(made.paper) }
}
/** Needs neither the painter nor a graphics chip. */
async function drawingItself({ art, width }: Job): Promise<Pair> {
  const [{ drawPaper }, drawing] = await Promise.all([import('../engine/paper.ts'), unpack(art.data)]), c = document.createElement('canvas')
  c.width = Math.min(1000, width)
  c.height = Math.round(c.width * 0.8)
  drawPaper(c.getContext('2d')!, drawing, c.width)
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok({ painting: URL.createObjectURL(b), paper: null }) : no(new Error('The drawing could not be packed'))), 'image/png'))
}

async function work() {
  if (working) return
  working = true
  while (waiting.size) {
    let next: Job | null = null, best = Infinity
    for (const j of waiting) { const d = j.near(); if (d < best) { best = d; next = j } }
    const job = next!
    waiting.delete(job)
    try { job.ok(keep(job.key, await painting(job))) } catch {
      // a graphics chip that is busy elsewhere has time a moment later
      if (!blind && !job.tries++) { waiting.add(job); await new Promise((r) => setTimeout(r, 1000)); continue }
      try { job.ok(keep(job.key, await drawingItself(job))) } catch (e) { job.no(e instanceof Error ? e : new Error(String(e))) }
    }
  }
  working = false
}
