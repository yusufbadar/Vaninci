import { useEffect, useRef, type RefObject } from 'react'
import './masters.css'
import { Footer } from '../app/Footer.tsx'
import { Header } from '../app/Header.tsx'
import { Link } from '../app/Link.tsx'
import { master } from '../app/masters.ts'
import { SKETCHES } from './drawings.ts'
import { HANDS, type Hand } from './hands.ts'
import { Making } from './Making.tsx'
import { Painting, Sheet, useAlt } from './Painting.tsx'
import { takeDown, useBlind, useWish, type Order } from './pictures.ts'
import { Plates, Sketch } from './Sketch.tsx'

export function Masters(_: { id: string }) {
  useEffect(() => takeDown, [])
  return (
    <div className="page">
      <Plates names={SKETCHES.slice(0, 1)} />
      <Header page="masters" />
      <main className="masters">
        <Five />
        <div className="wrap rooms">{HANDS.map((h) => <Room key={h.id} hand={h} />)}</div>
        <Making />
        <Choose />
        <Sources />
      </main>
      {/* the other sketches come after the words, so that a slow connection shows the page first */}
      <Plates names={SKETCHES.slice(1)} />
      <Footer />
    </div>
  )
}

/** The sketch in the hand that the studio shows first when it opens with this artist. */
const night = (h: Hand): Order => ({ sketch: 'night', artist: h.id, mode: master(h.id).modes[0]!.id })

/** The one moment: the same sketch, repainted in the same frame by the hand you are reading about. */
function Five() {
  const wall = useRef<HTMLDivElement>(null), blind = useBlind()
  return (
    <div className="wrap five">
      <div className="five__grid">
        <header className="five__head">
          <div className="five__panel">
            <h1 className="t-display">One sketch, five hands.</h1>
            <p className="t-lead">Twelve wobbly lines become a painting in the manner of each master.</p>
            <Link className="pill pill--lg" href="/">Draw your own</Link>
            {blind && <p className="muted" role="status">This browser cannot paint, so the pictures stay sketches. Everything else is here.</p>}
          </div>
        </header>
        <div ref={wall} className="five__wall">
          <span className="canvas canvas--paper" role="img" aria-label="A rough drawing in black pencil: a tall tree, a small house and a line of hills, with a moon and three stars."><Sketch of="night" /></span>
          {HANDS.map((h) => <Sheet key={h.id} of={night(h)} className="canvas five__sheet" />)}
        </div>
        <ol className="five__notes" role="list">
          {HANDS.map((h) => <Note key={h.id} hand={h} wall={wall} />)}
        </ol>
      </div>
    </div>
  )
}

function Note({ hand, wall }: { hand: Hand; wall: RefObject<HTMLDivElement | null> }) {
  const place = useRef<HTMLLIElement>(null), own = useRef<HTMLSpanElement>(null), label = useAlt(hand.alt)
  // pinned, the painting hangs on the wall and this one is only read aloud; otherwise it hangs here
  useWish(place, night(hand), () => Math.max(own.current!.getBoundingClientRect().width, wall.current!.getBoundingClientRect().width), 2)
  return (
    <li ref={place} className="five__note">
      <div className="five__panel">
        <h2 className="t-section">{master(hand.id).short}</h2>
        <p className="t-lead">{hand.note}</p>
        <Link className="pill pill--line pill--lg" href={`/?artist=${hand.id}&mode=${night(hand).mode}`}>Draw with {master(hand.id).short}</Link>
      </div>
      <span ref={own} className="painted five__own" role="img" aria-label={label}><Sheet of={night(hand)} /></span>
    </li>
  )
}

function Room({ hand }: { hand: Hand }) {
  return (
    <section className={`room room--${hand.id}${hand.details.length > 1 ? ' room--many' : ''}`} aria-labelledby={`room-${hand.id}`}>
      <div className="room__text">
        <h2 id={`room-${hand.id}`} className="t-section">{hand.head}</h2>
        <p className="t-lead muted">{hand.text}</p>
      </div>
      {hand.details.map((d) => (
        <figure key={d.label} className="detail">
          <Painting of={{ sketch: d.sketch, artist: hand.id, mode: d.mode, cut: d.cut }} alt={d.alt} />
          <figcaption className="detail__label">
            {!d.again && <Sketch of={d.sketch} mark={d.cut} className="sketch sketch--tiny" />}
            <span className="t-ui muted">{d.label}</span>
          </figcaption>
        </figure>
      ))}
    </section>
  )
}

function Choose() {
  return (
    <section className="wrap choose" aria-labelledby="choose">
      <h2 id="choose" className="t-section">Pick a hand and draw.</h2>
      <ul className="choose__row" role="list">
        {HANDS.map((h) => <Choice key={h.id} hand={h} />)}
      </ul>
    </section>
  )
}

function Choice({ hand }: { hand: Hand }) {
  const place = useRef<HTMLLIElement>(null), order = night(hand)
  useWish(place, order, () => place.current!.getBoundingClientRect().width)
  return (
    <li ref={place}>
      <Link className="choice" href={`/?artist=${hand.id}&mode=${order.mode}`}>
        <span className="painted"><Sheet of={order} /></span>
        <span className="t-head choice__name">{master(hand.id).short}</span>
      </Link>
    </li>
  )
}

function Sources() {
  return (
    <section className="wrap sources" aria-labelledby="sources" data-credits="">
      <h2 id="sources" className="t-head">Where the facts come from</h2>
      <dl className="sources__row">
        {HANDS.map((h) => (
          <div key={h.id}>
            <dt className="t-label">{master(h.id).short}</dt>
            {h.sources.map(([title, href]) => <dd key={href}><a href={href} rel="noreferrer">{title}</a></dd>)}
          </div>
        ))}
      </dl>
    </section>
  )
}
