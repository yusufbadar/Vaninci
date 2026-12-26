/**
 * The painter's thread. This first file only sends for the painter, and nothing may ever import from it: WebKit, the engine
 * of Safari, does not know a worker's first file under its address. It would run it a second time for whoever asks, and from
 * then on every message would reach a second painter, one without a canvas. tools/prerender.mjs stops a build where that happens.
 */
import type { ToEngine } from './protocol.ts'

const scope = self as unknown as { postMessage(m: unknown, transfer: Transferable[]): void; onmessage: ((e: MessageEvent<ToEngine>) => void) | null }
const early: ToEngine[] = []
scope.onmessage = (e) => { early.push(e.data) }
import('./session.ts').then(({ Session }) => {
  const session = new Session((m, transfer) => scope.postMessage(m, transfer ?? []))
  scope.onmessage = (e) => session.handle(e.data)
  for (const m of early) session.handle(m)
}).catch((e: unknown) => setTimeout(() => { throw e })) // thrown out here the page hears of it, as an error of the thread
