/**
 * The tests of server-api.test.ts once more, word for word, against what runs at Cloudflare: the Worker in front, the object behind
 * it, and a stand-in for its storage that refuses what Cloudflare refuses.
 */
import { beforeEach, vi } from 'vitest'
import type { Options } from '../server/app.ts'
import { openStorage } from '../server/cloudflare/database.ts'
import { settings } from '../server/cloudflare/object.ts'
import { assets, cache, storage } from '../server/cloudflare/testkit.ts'
import type { Env } from '../server/cloudflare/types.ts'
import worker from '../server/cloudflare/worker.ts'
import { createGallery } from '../server/gallery.ts'
import { openWall } from '../server/wall.ts'
import './server-api.test.ts'

vi.mock('cloudflare:workers', () => ({ DurableObject: class {} }))

vi.mock('../server/store.ts', async (original) => {
  const node = await original<typeof import('../server/store.ts')>()
  return { ...node, openStore: (file: string) => (file === ':memory:' ? { file, ...openWall(openStorage(storage()).database) } : node.openStore(file)) }
})
vi.mock('../server/app.ts', async (original) => {
  const node = await original<typeof import('../server/app.ts')>()
  return {
    createApp(options: Options) {
      if (options.store.file !== ':memory:' || options.proxies) return node.createApp(options)
      const app = createGallery({ ...settings({}), secret: 'a test secret', ...options }), env: Env = { ASSETS: assets({}), GALLERY: { idFromName: (name) => name, get: () => ({ fetch: async (request) => app.fetch(request) }) } }
      return {
        // A visitor as testkit.ts makes them, with the address where Cloudflare puts it.
        async request(url: string, init: RequestInit, { incoming }: { incoming?: { socket: { remoteAddress: string } } } = {}) {
          // Nothing is kept here between two requests: these tests change things and look again at once. server-cloudflare.test.ts is about the cache.
          vi.stubGlobal('caches', { default: cache() })
          const request = new Request(url, init)
          if (incoming) request.headers.set('cf-connecting-ip', incoming.socket.remoteAddress)
          return worker.fetch(request, env, { waitUntil: () => {} })
        },
      }
    },
  }
})

/** What is different there on purpose. server-cloudflare.test.ts says what holds instead. */
const NOT_THERE = new Map([
  ['are compressed when that helps and the browser can read it', 'Cloudflare does that itself'],
  ['gets nothing but the pictures made for it, also when it is a neighbour or puts us in a frame', 'the front page is a plain file'],
])
beforeEach(({ task, skip }) => { const why = NOT_THERE.get(task.name); if (why) skip(why) })
