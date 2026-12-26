/** What the one Durable Object holds: the database, the app that answers from it, and what has to be done by itself. The object is in worker.ts. */
import type { PageName } from '../files.ts'
import { createGallery, type Setup } from '../gallery.ts'
import { cleanJpeg } from '../jpeg.ts'
import { newSecret } from '../keys.ts'
import { HOUSE_PICTURE } from '../page.ts'
import { type Kept, openWall, TRACES } from '../wall.ts'
import { openStorage } from './database.ts'
import type { Env, ObjectState } from './types.ts'

export const HOUR = 60 * 60_000
/** Megabytes. On the free plan one object may hold 1 GB. */
const MAX_MB = 900

/** What build.ts writes down for us beside the site: the two pages that we fill in, and the first drawings. */
export const BEHIND = '/behind/'
/** Drawings of our own as they hang in a new gallery. Their pictures lie beside them, by id. */
export type First = Omit<Kept, 'at' | 'key' | 'preview'>[]

/** From the settings in wrangler.jsonc. A mistake there costs what it is about, never the gallery. */
export function settings({ SITE_URL, MAX_MB: most, ADMIN_KEY }: Partial<Env>): Pick<Setup, 'home' | 'room' | 'adminKey' | 'address'> {
  const good = !!ADMIN_KEY && ADMIN_KEY.length >= 16 && ADMIN_KEY !== 'sixteen-or-more-characters'
  if (ADMIN_KEY && !good) console.warn('ADMIN_KEY is too short or the example from the README, so there is no review desk. Make up your own: openssl rand -hex 24')
  return {
    home: SITE_URL && URL.canParse(SITE_URL) ? new URL(SITE_URL).origin : undefined,
    room: (/^\d+$/.test(most ?? '') ? Number(most) : MAX_MB) * 1_000_000,
    adminKey: good ? ADMIN_KEY : undefined,
    // Cloudflare writes this header itself, whatever the visitor sent under that name, and nobody gets here but through Cloudflare.
    address: (c) => c.req.header('cf-connecting-ip'),
  }
}

export async function openGallery({ storage }: ObjectState, env: Env) {
  const { database, allowances, setting, set } = openStorage(storage), store = openWall(database)
  async function behind(name: string) {
    const file = await env.ASSETS.fetch(new Request(`https://site${BEHIND}${name}`))
    if (!file.ok) throw new Error(`${BEHIND}${name} is missing. Run "npm run build:cloudflare" and put the site online again.`)
    return file
  }

  let secret = setting('secret')
  if (!secret) set('secret', secret = newSecret())
  // Once, and not again when somebody has taken them all down. Interrupted halfway, it goes on where it was, because the ids are
  // always the same. The pictures are large, so they come one at a time, by alarm.
  if (setting('bare') === null) {
    const first = await (await behind('first.json')).json() as First
    for (const art of first) store.hangAgain({ ...art, at: Date.now(), key: null, preview: null })
    set('bare', JSON.stringify(first.map(({ id }) => id)))
  }
  const [gallery, art] = await Promise.all(['gallery.txt', 'art.txt'].map(async (name) => (await behind(name)).text()))
  const pages: Partial<Record<PageName, string>> = { gallery, art }
  const app = createGallery({
    ...settings(env), store, secret, allowances,
    // Cloudflare sends the files, and every new build starts a new object.
    files: { look: () => {}, build: () => 0, page: (name) => pages[name] ?? null, has: (url) => url === HOUSE_PICTURE, send: () => null },
  })

  /** What is due now, and how long (in ms) nothing will be after that. */
  async function work(): Promise<number> {
    const [id, ...bare] = JSON.parse(setting('bare')!) as string[]
    if (!id) { store.forget(Date.now() - TRACES); allowances.forget(Date.now()); return HOUR }
    const card = cleanJpeg(Buffer.from(await (await behind(`${id}.jpg`)).arrayBuffer()).toString('base64'))
    if (card) store.addPicture(id, card)
    set('bare', JSON.stringify(bare))
    return 0
  }
  if (await storage.getAlarm() === null) await storage.setAlarm(Date.now())
  return { app, work }
}
