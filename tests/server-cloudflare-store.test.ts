/** The tests of server-store.test.ts once more, word for word: every gallery in memory is one in the storage of an object now. */
import { beforeEach, vi } from 'vitest'
import { openStorage } from '../server/cloudflare/database.ts'
import { storage } from '../server/cloudflare/testkit.ts'
import { openWall } from '../server/wall.ts'
import './server-store.test.ts'

vi.mock('../server/store.ts', async (original) => {
  const node = await original<typeof import('../server/store.ts')>()
  return { ...node, openStore: (file: string) => (file === ':memory:' ? { file, ...openWall(openStorage(storage()).database) } : node.openStore(file)) }
})

beforeEach(({ task, skip }) => { if (task.name === 'loses nothing, and the error names the reason') skip('that disk is Cloudflare’s') })
