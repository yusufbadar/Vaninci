/**
 * One painter for the whole site. Its thread, shaders and brushes are kept while people move between
 * pages, so coming back to the studio is instant and the gallery never needs a second graphics context.
 */
import { Engine, type EngineEvents } from '../engine/client.ts'
import type { Trouble } from '../engine/protocol.ts'

let made: { readonly engine: Engine; readonly canvas: HTMLCanvasElement } | null = null
const listeners = new Set<EngineEvents>()
/** What is wrong right now, for whoever begins to listen after it was said. */
let trouble: Trouble | null = null

export function painter() {
  if (made) return made
  const canvas = document.createElement('canvas')
  canvas.className = 'painting__canvas'
  canvas.setAttribute('aria-hidden', 'true')
  const engine = new Engine(canvas, {
    painted: (what) => { trouble = null; listeners.forEach((l) => l.painted?.(what)) },
    seen: (...what) => listeners.forEach((l) => l.seen?.(...what)),
    pace: (ms, quality) => listeners.forEach((l) => l.pace?.(ms, quality)),
    failed: (reason) => { trouble = reason; listeners.forEach((l) => l.failed?.(reason)) },
    back: () => listeners.forEach((l) => l.back?.()),
  })
  made = { engine, get canvas() { return engine.canvas! } }
  return made
}

/** Hear from the painter; returns how to stop. */
export function listen(events: EngineEvents): () => void {
  listeners.add(events)
  if (trouble) events.failed?.(trouble)
  return () => { listeners.delete(events) }
}
