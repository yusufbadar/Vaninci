import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { flushSync } from 'react-dom'
import { Icon } from '../app/Icon.tsx'
import { MASTERS, master, modeOf } from '../app/masters.ts'
import { painter } from '../app/painter.ts'
import { closePop, Pop } from '../app/Pop.tsx'
import { fade, step } from '../app/router.ts'
import { useCanvas } from '../app/useCanvas.ts'
import type { Trouble } from '../engine/protocol.ts'
import { Glass } from '../ui/Glass.tsx'
import { act, address } from './session.ts'
import { now, set, useStudio } from './store.ts'

export function Painting() {
  const place = useRef<HTMLDivElement>(null)
  const artist = useStudio((s) => s.artist), state = useStudio((s) => s.painter), coming = useStudio((s) => s.coming), trouble = useStudio((s) => s.trouble), alive = useStudio((s) => s.alive), large = useStudio((s) => s.large)
  const mode = useStudio((s) => s.modes[s.artist]), blank = useStudio((s) => s.blank || s.rubbed), m = master(artist), blind = trouble === 'browser'

  useCanvas(place)

  return (
    <section className="painting" aria-label={`Your drawing, painted in the manner of ${m.name}`}>
      <div className="board painting__board">
      <div ref={place} className="painting__place" data-ready={state === 'ready' || undefined} />
      <Spots />
      {trouble && (
        <div className="painting__sorry" role="alert">
          <p>{SORRY[trouble](m.short)}<br />Your drawing is safe.{blind && <><br />Try another browser, or switch on graphics acceleration in this one’s settings.</>}</p>
          {!blind && <button type="button" className="pill pill--line" onClick={act.again}>Try again</button>}
        </div>
      )}
      <Late on={(state === 'waiting' || coming) && !blank && !trouble} over={state === 'ready'} />
      {/* while something is wrong, only what can help: another artist */}
      {!trouble && <>
      <ModeButton />
      {/* a blank canvas has nothing to look at, but whoever took everything back in the large view needs the way out */}
      {(!blank || large) && <Glass className="painting__view">
        {!blank && modeOf(m, mode).moves && <button type="button" className="onglass" aria-label={alive ? 'Hold the painting still' : 'Let the painting move'} data-tip={alive ? 'Hold still' : 'Let it move'} onClick={() => set({ alive: !alive })}><Icon name={alive ? 'pause' : 'play'} filled={!alive} /></button>}
        <button type="button" className="onglass" aria-pressed={large} aria-label="Only the painting" data-tip={large ? 'Back to the paper' : 'Only the painting'} data-key="0" onClick={enlarge}><Icon name={large ? 'close' : 'expand'} /></button>
      </Glass>}
      </>}
      </div>
      {!blind && <Artists />}
    </section>
  )
}

/** A canvas that stays white for so long although something is drawn needs a word, and so does one that still shows the artist from before. */
function Late({ on, over }: { on: boolean; over: boolean }) {
  const [late, setLate] = useState(false)
  useEffect(() => { setLate(false); if (!on) return; const t = setTimeout(() => setLate(true), over ? 1500 : 4000); return () => clearTimeout(t) }, [on, over])
  return on && late ? <p className={over ? 'painting__late painting__late--over' : 'painting__late'} role="status">The painter is on the way…</p> : null
}

const SORRY: Record<Trouble, (artist: string) => string> = {
  browser: () => 'This browser cannot paint.',
  artist: (a) => `${a} didn’t arrive.`,
  lost: () => 'The painter didn’t arrive.',
  stuck: () => 'The painter had to stop.',
}

/** The painting takes the whole window, or gives the paper its place back. On a phone people go back with a swipe, so it is a step in the browser's history. */
export function enlarge() {
  if (!now().large) { if (!now().blank && !now().rubbed) { step({ large: true }); show(true) } }
  else if (history.state?.large) history.back()
  else show(false)
}
const show = (large: boolean) => fade(() => flushSync(() => set({ large })))
if (typeof window !== 'undefined') {
  addEventListener('popstate', () => {
    const large = !!history.state?.large
    if (location.pathname !== '/' || now().large === large) return
    address() // this step may still name the artist from before
    show(large)
  })
  // loaded again in that state: the studio opens as usual, so the step is none any more
  if (history.state?.large) history.replaceState({ ...history.state, large: undefined }, '')
}

/** Five names on glass. The black capsule is a second set of names, cut out where the choice is. */
function Artists() {
  const artist = useStudio((s) => s.artist)
  const seg = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = seg.current!
    const fit = () => {
      const on = el.querySelector<HTMLElement>('label:has(:checked)')
      if (!on) return
      const all = el.getBoundingClientRect(), one = on.getBoundingClientRect() // whole pixels would cut the round end of the last name
      el.style.setProperty('--l', `${one.left - all.left}px`)
      el.style.setProperty('--r', `${all.right - one.right}px`)
      const view = el.closest<HTMLElement>('.painting__artists .frost__body')
      if (view && view.scrollWidth > view.clientWidth) view.scrollTo({ left: on.offsetLeft - (view.clientWidth - on.offsetWidth) / 2, behavior: el.dataset.set ? 'smooth' : 'auto' })
      el.dataset.set = ''
    }
    fit()
    const watch = new ResizeObserver(fit)
    watch.observe(el)
    return () => watch.disconnect()
  }, [artist])
  return (
    <Glass className="painting__artists">
      <div ref={seg} className="seg" role="radiogroup" aria-label="Painted by">
        {MASTERS.map((m) => (
          <label key={m.id} onPointerEnter={() => act.prepare(m.id)} onTouchStart={() => act.prepare(m.id)}>
            {/* one who did not arrive is asked for once more by another click on the name */}
            <input className="sr" type="radio" name="artist" value={m.id} checked={m.id === artist} aria-label={m.name} onChange={() => act.artist(m.id)} onClick={() => { if (m.id === artist && now().trouble === 'artist') void act.again() }} />
            <span aria-hidden="true">{m.short}</span>
          </label>
        ))}
        <div className="seg__lens" aria-hidden="true">{MASTERS.map((m) => <span key={m.id}>{m.short}</span>)}</div>
      </div>
    </Glass>
  )
}

function ModeButton() {
  const artist = useStudio((s) => s.artist), id = useStudio((s) => s.modes[s.artist])
  const m = master(artist), mode = modeOf(m, id)
  return (
    <>
      <Glass className="painting__mode">
        <button type="button" className="onglass onglass--text" popoverTarget="modes" aria-label={`Manner: ${mode.name}`} data-tip={`Other ways ${m.short} painted`} onPointerEnter={() => m.modes.forEach((x) => { if (x.id !== mode.id) painter().engine.prepare(m.id, x.id) })}><span>{mode.name}</span><Icon name="chevron" /></button>
      </Glass>
      <Pop id="modes" label={`How ${m.short} paints it`} width={352} align="start" role="radiogroup">
        {m.modes.map((x) => (
          <button key={x.id} type="button" role="radio" aria-checked={x.id === mode.id} className="pop__row" onClick={() => { act.artist(now().artist, x.id); closePop('modes') }}>
            <span className="pop__check">{x.id === mode.id && <Icon name="check" />}</span>
            <span><span className="t-label">{x.name}</span><br /><span className="t-ui muted">{x.note}</span></span>
          </button>
        ))}
      </Pop>
    </>
  )
}

/** Corners round whatever chip the visitor points at. */
function Spots() {
  const spot = useStudio((s) => s.spot)
  return spot?.map((b, i) => <span key={i} className="spot" style={{ '--x': `${b.x / 10}%`, '--y': `${b.y / 8}%`, '--w': `${b.w / 10}%`, '--h': `${b.h / 8}%` } as CSSProperties} />)
}
