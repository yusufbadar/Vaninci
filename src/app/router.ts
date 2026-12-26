/** Seven addresses do not need a routing library. */
import { startTransition, useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'

export type Route = { page: 'studio' | 'gallery' | 'masters' | 'privacy' | 'credits' | 'lost' } | { page: 'art'; id: string }

export function match(path: string): Route {
  const p = path.replace(/\/+$/, '') || '/'
  if (p === '/') return { page: 'studio' }
  if (p === '/gallery' || p === '/masters' || p === '/privacy' || p === '/credits') return { page: p.slice(1) as 'gallery' }
  const art = /^\/a\/([\w-]{4,40})$/.exec(p)
  return art ? { page: 'art', id: art[1]! } : { page: 'lost' }
}

const subs = new Set<() => void>()
const tell = () => subs.forEach((f) => f())

/* ------------------------------------------------------------------ places */

// The browser remembers where a page was scrolled to as well, but it looks for the place before the wall is back on it.
const PLACES = 'vaninci:places', HANDS = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const
let places: Record<string, number> = {}, entry = '', back = false
/** True when this page was reached with Back or Forward, or loaded again: show it as it was left. */
export const cameBack = () => back
const stamp = () => ({ k: entry = Math.random().toString(36).slice(2, 10) })
const leave = () => { places[entry] = Math.round(scrollY) }

/** Scrolls to where the page was left as soon as it is long enough again, unless the visitor starts scrolling first. */
function find(y: number) {
  const until = performance.now() + 5000
  let own = false
  const stop = () => { own = true; for (const h of HANDS) removeEventListener(h, stop) }
  for (const h of HANDS) addEventListener(h, stop, { passive: true })
  const look = () => {
    if (own) return
    const long = document.documentElement.scrollHeight - innerHeight >= y - 1
    if (long) scrollTo({ top: y, behavior: 'instant' })
    if (long || performance.now() > until) stop(); else requestAnimationFrame(look)
  }
  requestAnimationFrame(look)
}

if (typeof window !== 'undefined') {
  history.scrollRestoration = 'manual'
  const [visit] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
  back = visit?.type === 'reload' || visit?.type === 'back_forward'
  const known = (history.state as { k?: string } | null)?.k
  if (known) entry = known; else history.replaceState({ ...history.state, ...stamp() }, '')
  try { places = JSON.parse(sessionStorage.getItem(PLACES) ?? '{}') as typeof places } catch { /* the browser keeps nothing */ }
  if (back && places[entry]) find(places[entry]!)
  addEventListener('pagehide', () => { leave(); try { sessionStorage.setItem(PLACES, JSON.stringify(places)) } catch { /* then it starts at the top */ } })
  // before anybody draws the other page: afterwards this one's place is gone
  addEventListener('popstate', (e) => { leave(); entry = (e.state as { k?: string } | null)?.k ?? ''; back = true; find(places[entry] ?? 0) })
}

/* ------------------------------------------------------------------ addresses */

/** Set by the prerenderer, which has no address bar. */
let fixed: string | null = null
export const renderAt = (path: string | null) => { fixed = path }
const here = () => fixed ?? location.pathname

function moved(f: () => void) {
  subs.add(f)
  addEventListener('popstate', f)
  return () => { subs.delete(f); removeEventListener('popstate', f) }
}
export const usePath = (): string => useSyncExternalStore(moved, here, here)
/** What follows the ?, for a page that lives by it: it changes with Back, Forward and a link to the page itself. */
export const useSearch = (): string => useSyncExternalStore(moved, () => location.search, () => '')

/** A step inside a page, which Back undoes. Whoever takes it listens to popstate and looks at history.state. */
export function step(state: object) { leave(); history.pushState({ ...stamp(), ...state }, '') }

/** Changes what is on the page with a cross-fade, where the browser can do that and nobody minds. */
export function fade(change: () => void) {
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return change()
  // the next one may cut this one short, which the browser reports as an error
  document.startViewTransition(change).ready.catch(() => {})
}

/** where a cross-fade is on its way to: many people click everything twice */
let going = ''

/** Go somewhere in the site. */
export function navigate(to: string, o: { replace?: boolean } = {}) {
  const url = new URL(to, location.href)
  if (url.href === location.href || url.href === going) return
  const samePage = url.pathname === location.pathname
  const go = () => {
    leave()
    back = false
    history[o.replace ? 'replaceState' : 'pushState'](stamp(), '', url)
    tell()
  }
  if (samePage) return startTransition(go)
  going = url.href
  fade(() => { going = ''; flushSync(go); scrollTo(0, 0) })
}

/** Change what follows the ? without adding to the browser's history or drawing the page again. */
export function setQuery(patch: Record<string, string | null>) {
  const url = new URL(location.href)
  for (const [k, v] of Object.entries(patch)) if (v === null) url.searchParams.delete(k); else url.searchParams.set(k, v)
  history.replaceState(history.state, '', url)
}
