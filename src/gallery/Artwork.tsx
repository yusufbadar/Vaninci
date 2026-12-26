import { useEffect, useRef, useState } from 'react'
import './gallery.css'
import { boot, hydrating } from '../app/boot.ts'
import { copy } from '../app/copy.ts'
import { Footer } from '../app/Footer.tsx'
import { Header } from '../app/Header.tsx'
import { Icon } from '../app/Icon.tsx'
import { Link } from '../app/Link.tsx'
import { Sheet } from '../app/Lost.tsx'
import { master, modeOf } from '../app/masters.ts'
import { listen, painter } from '../app/painter.ts'
import { closePop, Pop } from '../app/Pop.tsx'
import { navigate } from '../app/router.ts'
import { useCanvas } from '../app/useCanvas.ts'
import { unpack } from '../engine/codec.ts'
import type { Mark } from '../engine/types.ts'
import { Board } from '../studio/board.ts'
import { DESK, remembered } from '../studio/keep.ts'
import { FilmButton, PictureButton } from '../studio/Keepsakes.tsx'
import { set } from '../studio/store.ts'
import { Glass } from '../ui/Glass.tsx'
import { beside, known, love, meet, one, own, report, takeDown, type Art } from './api.ts'
import { Card, Hook } from './Card.tsx'
import { Picture } from './Picture.tsx'
import { useBlind } from './stills.ts'

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const LOVED = 'vaninci:loved'
const lovedBefore = () => remembered<string[]>(LOVED, [])
/** Hold still or move: one choice for the studio and for every painting here. */
const moves = () => remembered<{ alive?: boolean }>(DESK, {}).alive ?? !calm()

export function Artwork({ id }: { id: string }) {
  const [art, setArt] = useState<Art | null>(() => (hydrating() ? null : known(id)))
  const [state, setState] = useState<'loading' | 'gone' | 'failed'>('loading')
  const [turn, setTurn] = useState(0), [note, setNote] = useState('')
  // hidden after reports: its publisher still has the key, and may take it down for good
  const mine = !hydrating() && own(id)
  const remove = async () => { try { await takeDown(id); navigate('/gallery') } catch (e) { setNote((e as Error).message) } }
  useEffect(() => {
    let here = true
    const sent = boot<Art>((x) => x.id === id)
    if (sent) { setArt(meet(sent)); return }
    one(id).then((a) => { if (here) setArt(a) }, (e: Error & { status?: number }) => { if (here) setState(e.status === 404 || e.status === 410 ? 'gone' : 'failed') })
    return () => { here = false }
  }, [id, turn]) // eslint-disable-line
  useEffect(() => { if (art) document.title = `${art.title}${art.by && ` by ${art.by}`} | Vaninci` }, [art])
  // otherwise the tab keeps the name of the page before
  useEffect(() => { if (state === 'gone' || (!art && state === 'failed')) document.title = `This painting ${state === 'gone' ? 'isn’t here' : 'didn’t load'} | Vaninci` }, [art, state])

  return (
    <div className="page">
      <Header page="art" />
      <main className="wrap">
        {art && state !== 'gone' ? <Piece key={art.id} art={art} gone={() => setState('gone')} />
          : state === 'loading' ? <div className="piece" aria-busy="true"><span className="picture piece__painting" /></div>
          : <div className="quiet-page">
              {/* "Try again" took itself away: the keyboard goes on from what came of it */}
              <h1 className="t-page" tabIndex={-1} ref={(h) => { if (turn && document.activeElement === document.body) h?.focus({ preventScroll: true }) }}>{state === 'gone' ? 'This painting isn’t here.' : 'This painting didn’t load.'}</h1>
              {state === 'gone' && <p className="t-lead">{mine ? 'It was reported, and nobody can see it now. You published it, so you can take it down for good.' : 'It was taken down, or the address is incomplete.'}</p>}
              {note && <p role="alert">{note}</p>}
              <p className="quiet-page__ways">{state === 'gone' && mine && <button type="button" className="pill pill--line pill--lg" onClick={remove}>Take it down</button>}{state === 'gone' ? <Link className="pill pill--line pill--lg" href="/gallery">See the gallery</Link> : <button type="button" className="pill pill--line pill--lg" onClick={() => { setState('loading'); setTurn((n) => n + 1) }}>Try again</button>}</p>
              {state === 'gone' && !mine && <Sheet />}
            </div>}
      </main>
      <Footer />
    </div>
  )
}

function Piece({ art, gone }: { art: Art; gone: () => void }) {
  const m = master(art.artist), mode = modeOf(m, art.mode)
  const place = useRef<HTMLDivElement>(null), sheet = useRef<HTMLDivElement>(null)
  const board = useRef<Board | null>(null), marks = useRef<Mark[]>([]), film = useRef<AbortController | null>(null)
  const [live, setLive] = useState(false), [playing, setPlaying] = useState(false), [filming, setFilming] = useState(false), [note, setNote] = useState(''), [sorry, setSorry] = useState('')
  const [alive, setAlive] = useState(moves), blind = useBlind()
  useCanvas(place)

  // The live painting is laid over the still one, so that it can move and be painted again from the first line.
  useEffect(() => {
    const { engine } = painter(), stop = new AbortController()
    const b = board.current = new Board(sheet.current!, { tool: 'pencil', color: 0, size: 4, opacity: 1, mirror: false }, {
      live: (mark, mirror) => engine.live(mark, mirror), more: (p) => engine.more(p), drag: (x, y) => engine.drag(x, y), change: (all, why) => engine.marks(all, why === 'load' && all.length > 0),
    })
    const deaf = listen({ painted: (w) => { if (w.artist === art.artist && w.mode === mode.id && marks.current.length) setLive(true) }, back: () => b.redraw() })
    void unpack(art.data).then((d) => {
      if (stop.signal.aborted) return
      marks.current = d.marks
      engine.options({ imagination: art.imagination, alive: moves(), calm: calm(), ignore: d.not ?? [] })
      b.load(d.marks, { undoable: false })
      engine.style(art.artist, mode.id, true)
    }, () => setNote('This drawing is damaged and cannot be painted.'))
    return () => { stop.abort(); film.current?.abort(); deaf(); b.dispose(); board.current = null }
  }, [art.data, art.artist, art.imagination, mode.id])

  const hold = () => {
    const on = !alive
    setAlive(on)
    set({ alive: on })
    painter().engine.options({ alive: on })
    try { localStorage.setItem(DESK, JSON.stringify({ ...remembered(DESK, {}), alive: on })) } catch { /* then only until the page closes */ }
  }
  const replay = async () => {
    if (film.current) return film.current.abort()
    const stop = film.current = new AbortController()
    setPlaying(true)
    place.current?.parentElement?.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' })
    const how = await board.current!.play(marks.current, { speed: 1.4, signal: stop.signal })
    film.current = null
    if (how === 'stopped') board.current?.load(marks.current, { undoable: false })
    setPlaying(false)
  }
  const scene = { title: art.title, artist: art.artist, mode: mode.id, imagination: art.imagination, drawing: () => unpack(art.data), onError: setNote }

  return <>
    <article className="piece">
      <div className="piece__painting">
        <Picture art={art} alt={`${art.title}, painted in the manner of ${m.name}`} eager name="piece" />
        <div ref={place} className="piece__live" data-on={live || undefined} aria-hidden="true" />
        {live && mode.moves && <Glass className="piece__hold"><button type="button" className="onglass" aria-label={alive ? 'Hold the painting still' : 'Let the painting move'} data-tip={alive ? 'Hold still' : 'Let it move'} onClick={hold}><Icon name={alive ? 'pause' : 'play'} filled={!alive} /></button></Glass>}
      </div>
      <div className="piece__facts">
        <div className="piece__head">
          <h1 className="t-title" dir="auto">{art.title}</h1>
          <p className="t-lead muted">In the manner of {m.name}, {mode.name}</p>
        </div>
        {blind && <p>This browser cannot paint, so you see the drawing itself.</p>}
        <div className="piece__acts">
          <Link className="pill pill--lg" href={`/?remix=${art.id}`} aria-describedby="remix">Remix</Link>
          <p id="remix" className="piece__how muted">Draw on top of it. This one stays as it is.</p>
          <Love art={art} onError={setNote} />
          <CopyLink id={art.id} onError={setNote} />
          <PictureButton {...scene} disabled={blind || filming}>Download</PictureButton>
          <FilmButton {...scene} disabled={blind} onBusy={(on) => { if (on) film.current?.abort(); setFilming(on) }} />
        </div>
        <p className="piece__note" role="alert">{note}</p>
        <figure className="piece__doodle">
          <div ref={sheet} className="piece__sheet" inert />
          <figcaption><button type="button" className="textual" onClick={replay} disabled={!live || filming}><Icon name={playing ? 'close' : 'replay'} />{playing ? 'Stop' : 'Watch it being made'}</button></figcaption>
        </figure>
        <p className="muted">{art.by ? <>Drawn by {art.by}<br /></> : null}<time dateTime={new Date(art.at).toISOString()}>{new Date(art.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</time></p>
        {art.remixOf && <p><Link className="under" href={`/a/${art.remixOf}`}>See the painting this one grew from</Link></p>}
        <Report art={art} gone={gone} onError={setSorry} />
        <p className="piece__note" role="alert">{sorry}</p>
      </div>
    </article>
    <More id={art.id} ready={live || blind || !!note} />
  </>
}

/** What hangs beside it, so that a painting is not the end of the way. It waits until the live painting stands. */
function More({ id, ready }: { id: string; ready: boolean }) {
  const place = useRef<HTMLElement>(null), [arts, setArts] = useState<Art[] | null>(null), MOST = 4
  useEffect(() => {
    if (!ready) return
    let here = true
    const eye = new IntersectionObserver((e) => { if (!e.some((x) => x.isIntersecting)) return; eye.disconnect(); beside(id, MOST).then((all) => { if (here) setArts(all) }, () => { if (here) setArts([]) }) }, { rootMargin: '600px' })
    eye.observe(place.current!)
    return () => { here = false; eye.disconnect() }
  }, [id, ready])
  if (arts && !arts.length) return null
  return (
    <section ref={place} className="more" aria-labelledby="more" aria-busy={!arts}>
      <h2 id="more" className="t-title">More from the gallery</h2>
      <ul className="cards">{arts ? arts.map((a) => <li key={a.id}><Card art={a} eager={false} /></li>) : Array.from({ length: MOST }, (_, i) => <li key={i}><Hook n={i} /></li>)}</ul>
    </section>
  )
}

function Love({ art, onError }: { art: Art; onError: (t: string) => void }) {
  const [on, setOn] = useState(false), [n, setN] = useState(art.loves), busy = useRef(false)
  useEffect(() => setOn(lovedBefore().includes(art.id)), [art.id])
  // the wall's copy is shown at once; the gallery's answer may count more
  useEffect(() => { if (!busy.current) setN(art.loves) }, [art.loves])
  const press = async () => {
    if (busy.current) return
    busy.current = true
    const to = !on
    setOn(to); setN(Math.max(0, n + (to ? 1 : -1))); onError('')
    try {
      setN((await love(art.id, to)).loves)
      const others = lovedBefore().filter((x) => x !== art.id)
      try { localStorage.setItem(LOVED, JSON.stringify([...others, ...(to ? [art.id] : [])].slice(-500))) } catch { /* it counts all the same */ }
    } catch (e) { setOn(!to); setN(n); onError((e as Error).message) }
    busy.current = false
  }
  return <button type="button" className="pill pill--line pill--lg" aria-pressed={on} data-tip={on ? 'Take it back' : undefined} onClick={press}><Icon name="heart" filled={on} />{on ? 'Loved' : 'Love'}{n > 0 && <span className="num">{n}</span>}</button>
}

function CopyLink({ id, onError }: { id: string; onError: (t: string) => void }) {
  const [on, setOn] = useState(false)
  const take = async () => { if (await copy(new URL(`/a/${id}`, location.href).href)) { setOn(true); setTimeout(() => setOn(false), 2500) } else onError('Copying was blocked. Take the link from the address bar.') }
  return <><button type="button" className="pill pill--line pill--lg" onClick={take}>{on ? 'Copied' : 'Copy link'}</button><span className="sr" role="status">{on ? 'Link copied.' : ''}</span></>
}

const REASONS = [['hate', 'Hateful or threatening'], ['sexual', 'Sexual'], ['violence', 'Violent'], ['stolen', 'It is mine, or about me'], ['spam', 'Advertising'], ['other', 'Something else']] as const

function Report({ art, gone, onError }: { art: Art; gone: () => void; onError: (t: string) => void }) {
  const [said, setSaid] = useState(false), [mine, setMine] = useState(false), [sure, setSure] = useState(false), keepIt = useRef<HTMLButtonElement>(null)
  useEffect(() => setMine(own(art.id)), [art.id])
  // the button that was pressed goes away, both ways: the keyboard goes to the one that took its place
  const offer = useRef<HTMLButtonElement>(null), asked = useRef(false), thanks = useRef<HTMLSpanElement>(null)
  useEffect(() => { if (sure) keepIt.current?.focus(); else if (asked.current) offer.current?.focus(); asked.current = sure }, [sure])
  useEffect(() => { if (said && document.activeElement === document.body) thanks.current?.focus() }, [said])
  const tell = async (reason: string) => { closePop('report'); try { await report(art.id, reason); setSaid(true) } catch (e) { onError((e as Error).message) } }
  const remove = async () => { try { await takeDown(art.id); gone(); if (location.pathname === `/a/${art.id}`) navigate('/gallery') } catch (e) { setSure(false); onError((e as Error).message) } }
  // "Keep it" stands where "Take it down" stood, so that a double click takes nothing down
  return (
    <div className="piece__small">
      {said ? <span ref={thanks} tabIndex={-1} className="muted" role="status">Report received.</span> : <button type="button" className="textual textual--quiet" popoverTarget="report">Report</button>}
      {mine && (sure ? <>
        <button ref={keepIt} type="button" className="textual textual--quiet" onClick={() => setSure(false)}>Keep it</button>
        <button type="button" className="textual textual--grave" onClick={remove}>Take it down for good</button>
      </> : <button ref={offer} type="button" className="textual textual--quiet" onClick={() => setSure(true)}>Take it down</button>)}
      <Pop id="report" label="What is wrong with it?" width={260} align="start">
        <p className="pop__ask t-ui muted" aria-hidden="true">What is wrong with it?</p>
        {REASONS.map(([id, text]) => <button key={id} type="button" className="pop__row" onClick={() => tell(id)}>{text}</button>)}
      </Pop>
    </div>
  )
}
