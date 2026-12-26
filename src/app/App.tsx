import { useEffect, useRef, useState, type ComponentType } from 'react'
import { setHydrating } from './boot.ts'
import { useLook } from './look.ts'
import { anew, FRAME, load, pageNow, TITLES } from './pages.ts'
import { match, usePath } from './router.ts'

/** Shows the current page; while the next one's code is on its way the old one stays up. */
export function App({ first }: { first?: ComponentType<{ id: string }> }) {
  const route = match(usePath())
  const id = route.page === 'art' ? route.id : ''
  const [shown, setShown] = useState(() => ({ name: route.page, id, Page: first ?? pageNow(route.page) }))
  const now = pageNow(route.page)
  const view = now ? { name: route.page, id, Page: now } : shown
  useEffect(() => setHydrating(false), [])
  const look = useLook()
  useEffect(() => { document.title = TITLES[view.name] ?? document.title }, [view.name])
  useEffect(() => { document.querySelector('meta[name="theme-color"]')?.setAttribute('content', FRAME(view.name)[look === 'dark' ? 1 : 0]) }, [view.name, look])
  // another page: the keyboard and the screen reader go on from its heading
  const arrived = useRef(false)
  useEffect(() => {
    if (!arrived.current) { arrived.current = true; return }
    const h = document.querySelector<HTMLElement>('main h1') ?? document.querySelector<HTMLElement>('main')
    if (h && (document.activeElement ?? document.body) === document.body) { h.tabIndex = -1; h.focus({ preventScroll: true }) }
  }, [view.name, view.id])
  useEffect(() => {
    let current = true
    load(route.page).then((Page) => { if (current) setShown({ name: route.page, id, Page }) }, (e: unknown) => { if (current && !anew()) setShown(() => { throw e }) })
    return () => { current = false }
  }, [route.page, id])
  return view.Page ? <view.Page key={view.name + view.id} id={view.id} /> : null
}
