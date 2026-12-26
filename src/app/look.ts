/**
 * Light for everybody, whatever the device says; dark for those who choose it in Settings. A few lines in index.html
 * put the choice on before the page is first painted, so they have to know the same key and the same attribute.
 */
import { useSyncExternalStore } from 'react'

export type Look = 'light' | 'dark'
const KEY = 'vaninci:look', ears = new Set<() => void>()

const lookNow = (): Look => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')
function wear(look: Look) {
  const page = document.documentElement
  page.dataset.theme = look
  page.style.colorScheme = look
  ears.forEach((f) => f())
}

/** At once and without a cross-fade: while one runs, the browser takes no press, and the second one would close the menu. */
export function choose(look: Look) {
  // a browser that keeps nothing wears it until the page is closed
  try { if (look === 'dark') localStorage.setItem(KEY, look); else localStorage.removeItem(KEY) } catch { /* not kept */ }
  wear(look)
}

/** Chosen in another tab, or everything the browser kept was cleared there */
const elsewhere = (e: StorageEvent) => { if (e.key === KEY || e.key === null) wear(e.newValue === 'dark' ? 'dark' : 'light') }

export const useLook = () => useSyncExternalStore((f) => {
  if (!ears.size) addEventListener('storage', elsewhere)
  ears.add(f)
  return () => { ears.delete(f); if (!ears.size) removeEventListener('storage', elsewhere) }
}, lookNow, () => 'light' as Look)
