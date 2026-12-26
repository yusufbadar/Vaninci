/** In the tab's own memory: the next time the studio opens, the drawing lies on the paper as it did. */
export const STAY = 'vaninci:stay'

/** Loads the page again on the site's own account. A visit begins with a blank sheet, but this is the same visit going on. */
export function reload() {
  try { sessionStorage.setItem(STAY, '1') } catch { /* then the drawing is one press away */ }
  location.reload()
}
