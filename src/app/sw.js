/**
 * Keeps the studio for the next visit, so that it opens without a connection: on a train, on a plane, in front of a cypress.
 * Pages come from the server whenever it answers, so nobody is stuck with an old version. The gallery is never kept.
 *
 * tools/prerender.mjs writes this file to dist/sw.js and fills in the two lines below. To take the whole thing back one
 * day, publish a sw.js that only says: self.registration.unregister()
 */
const FILES = [/* files */], KEPT = 'vaninci-' + '/* build */'
/** Nobody waits longer for a server that may not be there (in ms). */
const PATIENCE = 4000

self.addEventListener('install', (e) => e.waitUntil((async () => {
  const box = await caches.open(KEPT)
  // Most of it is in the browser already, under names that never change; only the page itself is asked for anew.
  await Promise.all([box.addAll(FILES), box.add(new Request('/', { cache: 'no-cache' }))])
  await self.skipWaiting()
})()))

self.addEventListener('activate', (e) => e.waitUntil((async () => {
  await self.registration.navigationPreload?.enable()
  // The version before this one stays: a tab that is still open may ask for its files.
  const ours = (await caches.keys()).filter((k) => k.startsWith('vaninci-') && k !== KEPT)
  await Promise.all(ours.slice(0, -1).map((k) => caches.delete(k)))
  await self.clients.claim()
})()))

self.addEventListener('fetch', (e) => {
  const { method, mode, url } = e.request, { origin, pathname } = new URL(url)
  if (method !== 'GET' || origin !== location.origin) return
  if (pathname.startsWith('/assets/')) e.respondWith(caches.match(url, { ignoreVary: true }).then((kept) => kept ?? fetch(e.request)))
  else if (mode === 'navigate' && !/^\/(api|og)\/|\.\w+$/.test(pathname)) e.respondWith(page(e))
})

/** Whatever the address, the page kept for the studio finds out itself what belongs there. */
async function page(e) {
  const asked = (async () => (await e.preloadResponse) ?? fetch(e.request))()
  const answer = await Promise.race([asked.catch(() => null), new Promise((late) => setTimeout(late, PATIENCE, null))])
  if (answer && answer.status < 500) return answer
  // this version's page: without the name, the oldest one that is kept would answer
  return (await caches.match('/', { ignoreVary: true, cacheName: KEPT })) ?? asked
}
