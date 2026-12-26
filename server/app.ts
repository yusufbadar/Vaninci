/** The gallery for Node: with the built files from a folder, and the secret kept beside the database. */
import path from 'node:path'
import type { HttpBindings } from '@hono/node-server'
import { openDist, sendFile } from './files.ts'
import { createGallery, type Setup } from './gallery.ts'
import { keptSecret } from './secrets.ts'
import type { Store } from './store.ts'

export interface Options extends Omit<Setup, 'secret' | 'address' | 'files'> {
  store: Store
  /** folder of the built site */
  dist?: string
  /** made and kept beside the database when not given */
  secret?: string
}

export function createApp({ dist, secret, ...options }: Options) {
  const { store, now = Date.now } = options, built = dist ? openDist(dist, now) : null
  return createGallery({
    ...options,
    secret: secret ?? keptSecret(store.file === ':memory:' ? null : path.dirname(store.file)),
    address: (c) => (c.env as Partial<HttpBindings> | undefined)?.incoming?.socket?.remoteAddress,
    files: built ? { ...built, has: (url) => !!built.find(url), send: (c) => { const file = built.find(c.req.path); return file ? sendFile(c, file) : null } } : undefined,
  })
}
