/** Each page is its own chunk. React.lazy would forget that a chunk is already here and flash, so we keep them ourselves. */
import type { ComponentType } from 'react'
import { reload } from './reload.ts'
import { match, type Route } from './router.ts'

type Page = ComponentType<{ id: string }>
const LOADERS: Record<Route['page'], () => Promise<Page>> = {
  studio: () => import('../studio/Studio.tsx').then((m) => m.Studio),
  gallery: () => import('../gallery/Gallery.tsx').then((m) => m.Gallery),
  art: () => import('../gallery/Artwork.tsx').then((m) => m.Artwork),
  masters: () => import('../masters/Masters.tsx').then((m) => m.Masters),
  privacy: () => import('./Privacy.tsx').then((m) => m.Privacy),
  credits: () => import('./Credits.tsx').then((m) => m.Credits),
  lost: () => import('./Lost.tsx').then((m) => m.Lost),
}
/** The server puts the same words in the pages it sends: server/page.ts. A painting names itself. */
export const TITLES: Partial<Record<Route['page'], string>> = {
  studio: 'Vaninci', gallery: 'The gallery | Vaninci', masters: 'The five masters | Vaninci',
  privacy: 'Privacy | Vaninci', credits: 'Credits | Vaninci', lost: 'Nothing hangs here | Vaninci',
}
/** What the browser paints its own frame with, light and dark: --color-stage in the studio, --color-paper everywhere else. */
export const FRAME = (name: Route['page']): [light: string, dark: string] => (name === 'studio' ? ['#f5f5f5', '#1d1d1f'] : ['#ffffff', '#161617'])
const ready = new Map<string, Page>()
const loading = new Map<string, Promise<Page>>()

export const pageNow = (name: Route['page']) => ready.get(name)

export function load(name: Route['page']): Promise<Page> {
  let p = loading.get(name)
  if (!p) {
    p = LOADERS[name]().then((c) => { ready.set(name, c); return c })
    p.catch(() => loading.delete(name))
    loading.set(name, p)
  }
  return p
}

/**
 * After an update of the site an open tab asks for files that are gone. Loading everything anew helps,
 * but once: if the files stay away the page says so instead of reloading for ever.
 */
export function anew(): boolean {
  const KEY = 'vaninci:anew'
  try {
    if (Date.now() - Number(sessionStorage.getItem(KEY)) < 60_000) return false
    sessionStorage.setItem(KEY, String(Date.now()))
  } catch { return false }
  reload()
  return true
}

export const preload = (href: string) => { void load(match(new URL(href, location.href).pathname).page).catch(() => {}) }
