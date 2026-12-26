/** What the server already put in the page, and whether React is still taking that page over. */
let taking = false
export const hydrating = () => taking
export const setHydrating = (on: boolean) => { taking = on }

/**
 * Data the server sent along with the page, so that the first picture needs no second request.
 * Whoever recognises it takes it: later visits to the same page ask for fresh data.
 */
export function boot<T extends object>(mine: (x: Partial<T>) => boolean): T | null {
  const el = document.getElementById('boot')
  if (!el) return null
  try {
    const data = JSON.parse(el.textContent) as T
    if (!mine(data)) return null
    el.remove()
    return data
  } catch { return null }
}
