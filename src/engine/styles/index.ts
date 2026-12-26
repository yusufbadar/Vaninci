/** The roster. Each artist is its own chunk, fetched the first time someone picks them. */
import type { ArtistId } from '../types.ts'
import type { Style } from '../style.ts'

const LOADERS: Record<ArtistId, () => Promise<Style>> = {
  vangogh: () => import('./vangogh.ts').then((m) => m.vangogh),
  leonardo: () => import('./leonardo.ts').then((m) => m.leonardo),
  picasso: () => import('./picasso.ts').then((m) => m.picasso),
  monet: () => import('./monet.ts').then((m) => m.monet),
  michelangelo: () => import('./michelangelo.ts').then((m) => m.michelangelo),
}
const loaded = new Map<ArtistId, Promise<Style>>()

export function loadStyle(id: ArtistId): Promise<Style> {
  let p = loaded.get(id)
  if (!p) {
    p = LOADERS[id]()
    p.catch(() => loaded.delete(id)) // a dropped connection should not stick
    loaded.set(id, p)
  }
  return p
}
