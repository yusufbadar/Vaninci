import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import './gallery.css'
import { boot } from '../app/boot.ts'
import { Footer } from '../app/Footer.tsx'
import { Header } from '../app/Header.tsx'
import { Link } from '../app/Link.tsx'
import { MASTERS, master } from '../app/masters.ts'
import { cameBack, match, setQuery, useSearch } from '../app/router.ts'
import type { ArtistId } from '../engine/types.ts'
import { keys, list, removed, shelve, yours, type Art, type Shelf } from './api.ts'
import { Card, Hook } from './Card.tsx'
import { useBlind } from './stills.ts'

type Sort = 'new' | 'loved'
/** Everybody's, one artist's, or what this browser has published */
type By = ArtistId | '' | 'yours'
/** Hardly anybody has published. Everybody else is not shown a tab for it. */
const published = () => Object.keys(keys()).length > 0
/** `of`: the order and the artist it shows. Just after another choice that is still the one before. */
interface Wall { of: string; items: Art[]; next: string | null; state: 'loading' | 'ready' | 'failed' }
/** Every wall as it was left, so that coming back from a painting finds the same one. */
const left = new Map<string, Wall>()

const asked = () => {
  const q = typeof location === 'undefined' ? new URLSearchParams() : new URLSearchParams(location.search), a = q.get('artist')
  return { sort: (q.get('sort') === 'loved' ? 'loved' : 'new') as Sort, artist: (MASTERS.some((m) => m.id === a) || (a === 'yours' && published()) ? a : '') as By }
}

export function Gallery(_: { id: string }) {
  const [view, setView] = useState<{ sort: Sort; artist: By }>({ sort: 'new', artist: '' })
  const key = `${view.sort}:${view.artist}`
  const [wall, setWall] = useState<Wall>({ of: key, items: [], next: null, state: 'loading' })
  const turn = useRef(0), returned = useRef(cameBack()), blind = useBlind(), [mine, setMine] = useState(false)

  // the address is only read after the first render, which must match what the server sent; and again when it changes
  // under this page: "Gallery" in the bar, Back between two walls
  const search = useSearch()
  useEffect(() => {
    if (match(location.pathname).page !== 'gallery') return // on the way to another page
    const a = asked()
    setView((v) => (v.sort === a.sort && v.artist === a.artist ? v : a))
    setMine(published())
  }, [search])
  useEffect(() => {
    const a = asked()
    if (`${a.sort}:${a.artist}` !== key) return // the address asks for another wall, and it is on its way
    const sent = a.artist === 'yours' ? null : boot<Shelf>((x) => !!x.items)
    if (sent) { shelve(sent.items); setWall({ ...sent, of: key, state: 'ready' }); return }
    const before = returned.current ? left.get(key) : undefined, now = ++turn.current
    returned.current = false
    left.delete(key)
    if (before?.items.length) { setWall({ ...before, state: 'ready', items: before.items.filter((a) => !removed.has(a.id)) }); return }
    const slow = window.setTimeout(() => setWall({ of: key, items: [], next: null, state: 'loading' }), 400)
    ;(view.artist === 'yours' ? yours() : list({ sort: view.sort, artist: view.artist })).then(
      (r) => { if (now === turn.current) setWall({ of: key, items: r.items.filter((a) => !removed.has(a.id)), next: r.next, state: 'ready' }) },
      // not another artist's paintings under this one's name
      () => { if (now === turn.current) setWall({ of: key, items: [], next: null, state: 'failed' }) },
    ).finally(() => clearTimeout(slow))
    return () => clearTimeout(slow)
  }, [key, view])
  const tabs = useRef<HTMLDivElement>(null)
  useEffect(() => { const row = tabs.current!, on = row.querySelector('.tab:has(:checked)') as HTMLElement | null; if (on) row.scrollTo({ left: on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2 }) }, [view.artist, mine])
  const latest = useRef(wall)
  latest.current = wall
  useEffect(() => () => { if (latest.current.of === key) left.set(key, latest.current) }, [key])

  const change = (patch: Partial<typeof view>) => {
    const next = { ...view, ...patch }
    setQuery({ sort: next.sort === 'new' ? null : next.sort, artist: next.artist || null })
    setView(next)
  }
  /** where the new paintings begin: the button is switched off or gone when they come, so the keyboard goes on from the first of them */
  const fresh = useRef<number | null>(null)
  useEffect(() => {
    if (fresh.current === null || wall.state === 'loading') return
    if (document.activeElement === document.body) document.querySelectorAll<HTMLElement>('a.card')[fresh.current]?.focus({ preventScroll: true })
    fresh.current = null
  }, [wall])
  const more = async () => {
    if (wall.of !== key) return // another wall is on its way
    const now = turn.current
    fresh.current = wall.items.length
    setWall((w) => ({ ...w, state: 'loading' }))
    try { const r = await list({ sort: view.sort, artist: view.artist, cursor: wall.next }); if (now === turn.current) setWall((w) => ({ ...w, items: [...w.items, ...r.items.filter((a) => !w.items.some((b) => b.id === a.id))], next: r.next, state: 'ready' })) }
    catch { if (now === turn.current) setWall((w) => ({ ...w, state: 'failed' })) }
  }
  /** the button that was pressed goes away: the keyboard goes on from the chosen name, in the row or in the menu */
  const back = () => [...document.querySelectorAll<HTMLElement>('.tab :checked, .pick--who select')].find((e) => e.checkVisibility())?.focus()
  const again = () => { setView({ ...view }); back() }
  const names = [...MASTERS, ...(mine ? [{ id: 'yours' as By, short: 'Yours' }] : [])]
  const who = view.artist && view.artist !== 'yours' ? master(view.artist) : null

  return (
    <div className="page">
      <Header page="gallery" />
      <main className="wrap wall">
        <div className="wall__head">
          <h1 className="t-page">Everyone’s a master.</h1>
          <p className="t-lead muted">Doodles, painted five ways. The ones signed Vaninci are ours. Remix any of them.</p>
          <p><Link className="pill pill--lg" href="/">Draw your own</Link></p>
          {blind && <p className="t-ui">This browser cannot paint, so you see the drawings themselves. Everything else is here.</p>}
        </div>
        <section aria-label="Paintings">
          <div className="wall__bar">
            <div ref={tabs} className="tabs" role="radiogroup" aria-label="Painted by">
              {[{ id: '' as By, short: 'All' }, ...names].map((m) => (
                <label key={m.id} className="tab"><input className="sr" type="radio" name="by" checked={view.artist === m.id} onChange={() => change({ artist: m.id })} /><span>{m.short}</span></label>
              ))}
            </div>
            <label className="pick pick--who"><span className="sr">Painted by</span>
              <select value={view.artist} onChange={(e) => change({ artist: e.target.value as By })}><option value="">All artists</option>{names.map((m) => <option key={m.id} value={m.id}>{m.short}</option>)}</select>
            </label>
            <label className="pick" hidden={view.artist === 'yours'}><span className="sr">Order</span>
              <select value={view.sort} onChange={(e) => change({ sort: e.target.value as Sort })}><option value="new">Newest first</option><option value="loved">Most loved</option></select>
            </label>
          </div>
          <p className="sr" role="status">{wall.state !== 'ready' ? '' : `${wall.items.length} ${wall.items.length === 1 ? 'painting' : 'paintings'}${wall.next ? ', and more to come' : ''}`}</p>
          {wall.state === 'failed' && !wall.items.length && <div className="wall__note"><p className="t-lead" role="alert">The gallery didn’t load.</p><button type="button" className="pill pill--line pill--lg" onClick={again}>Try again</button></div>}
          {wall.state === 'ready' && !wall.items.length && (view.artist === 'yours'
            ? <div className="wall__note"><p className="t-lead">Nothing of yours hangs here.</p><Link className="pill pill--line pill--lg" href="/">Draw</Link></div>
            : who
            ? <div className="wall__note"><p className="t-lead">Nothing in the manner of {who.short} yet.</p><button type="button" className="pill pill--line pill--lg" onClick={() => { flushSync(() => change({ artist: '' })); back() }}>Show all</button></div>
            : <div className="wall__note"><p className="t-lead">No paintings yet. Hang the first one.</p><Link className="pill pill--line pill--lg" href="/">Draw</Link></div>)}
          <ul className="cards" aria-busy={wall.state === 'loading'}>
            {wall.items.map((a, i) => <li key={a.id}><Card art={a} eager={i < 3} /></li>)}
            {wall.state === 'loading' && !wall.items.length && Array.from({ length: 9 }, (_, i) => <li key={i}><Hook n={i} /></li>)}
          </ul>
          {wall.next && <div className="wall__more">
            {wall.state === 'failed' && <p className="wall__away" role="alert">The next paintings didn’t load.</p>}
            <button type="button" className="pill pill--line pill--lg" disabled={wall.state === 'loading'} onClick={more}>{wall.state === 'loading' ? 'Loading…' : wall.state === 'failed' ? 'Try again' : 'Show more'}</button>
          </div>}
        </section>
      </main>
      <Footer />
    </div>
  )
}
