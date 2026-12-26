/** Something to look at before the first visitor has published: drawings of our own, and signed as ours. */
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { cleanJpeg, type Preview } from './jpeg.ts'
import { fixedId } from './keys.ts'
import { checkArt, HOUSE } from './rules.ts'
import type { Store } from './store.ts'

/** The list in the file, or an empty one when the file is missing or broken: a gallery without our drawings is still a gallery. */
export function readSeeds(file: string): unknown[] {
  if (!existsSync(file)) return []
  try {
    const items: unknown = JSON.parse(readFileSync(file, 'utf8'))
    if (Array.isArray(items)) return items
  } catch { /* said below */ }
  console.warn(`${file} is not a list of drawings. The gallery opens without them.`)
  return []
}

/** What other sites show for a link to one of ours, painted beforehand with `npm run shot -- --seeds --link`. */
function readCard(file: string): Preview | null {
  if (!existsSync(file)) return null
  const card = cleanJpeg(readFileSync(file, 'base64'))
  if (!card) console.warn(`${file} is not a JPEG of at most 1200 x 960 and 200 kB. The drawing hangs without it.`)
  return card
}

/**
 * Hangs { title, artist, mode, imagination, data }[] in an empty gallery and says how many. They pass the same checks as
 * everybody's drawings. The id is made of artist and title, so links survive a new database and a better drawing.
 * `cards` is a folder with a picture for each, named after the id.
 */
export async function seed(store: Store, items: unknown[], cards = '', now = Date.now): Promise<number> {
  if (store.count()) return 0
  let hung = 0
  for (const item of items.toReversed()) { // the newest hangs first, and the list is written the way it should be seen
    try {
      const art = await checkArt({ ...(item as object), by: '' }), id = fixedId(`${art.artist} ${art.title}`)
      if (store.get(id)) throw new Error('It is in the list twice.')
      store.add({ ...art, by: HOUSE, remixOf: null, id, key: null, at: now(), preview: cards ? readCard(path.join(cards, `${id}.jpg`)) : null })
      hung++
    } catch (e) {
      console.warn(`Left out the seed "${(item as { title?: unknown } | null)?.title ?? 'without a title'}". ${(e as Error).cause ?? (e as Error).message}`)
    }
  }
  return hung
}
