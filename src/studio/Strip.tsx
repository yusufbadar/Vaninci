import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Icon } from '../app/Icon.tsx'
import { Pop } from '../app/Pop.tsx'
import { groups } from './names.ts'
import { act } from './session.ts'
import { set, useStudio } from './store.ts'

/** Under the painting: what the painter believes it sees, and how much it may add. */
export function Strip() {
  const blind = useStudio((s) => s.trouble === 'browser')
  return <div className="strip">{!blind && <>
    <Sees /><Freedom />
    {/* on phones the slider stands behind this button, so that the row stays in the window */}
    <button type="button" className="quiet strip__free" popoverTarget="free" aria-label="How freely the painter may work"><Icon name="sliders" /></button>
    <Pop id="free" label="How freely the painter may work" width={300} className="free"><Freedom /><p className="t-caption muted">Left: your own lines. Right: the painter adds more.</p></Pop>
  </>}</div>
}

function Sees() {
  const seen = useStudio((s) => s.seen), empty = useStudio((s) => s.can.empty || s.rubbed), ignore = useStudio((s) => s.ignore)
  const row = useRef<HTMLDivElement>(null)
  const all = groups(seen), names = all.map((g) => g.kind).join()
  // the chip under the keyboard went away, a moment after the press: its neighbour takes over
  const next = useRef<number | null>(null)
  useEffect(() => {
    if (next.current === null) return
    const left = row.current!.querySelectorAll('button')
    left[Math.min(next.current, left.length - 1)]?.focus()
    next.current = null
  }, [names])
  const remove = (keys: string[], at: number) => {
    set({ spot: null })
    next.current = at
    act.wave(keys)
  }
  return (
    <div className="sees" role="group" aria-label="What the painter sees">
      <span className="sees__name">{all.length ? 'The painter sees' : ignore.length ? 'The painter sees only your lines.' : empty ? 'Try a house, a cat or a boat.' : 'The painter sees nothing it knows yet.'}</span>
      <div ref={row} className="chips">
        {all.map((g, i) => (
          <button key={g.kind} type="button" className="chip" aria-label={`Remove ${g.label.toLowerCase()}`} data-tip="Not that? Remove it"
            onPointerEnter={() => set({ spot: g.boxes })} onPointerLeave={() => set({ spot: null })} onFocus={() => set({ spot: g.boxes })} onBlur={() => set({ spot: null })} onClick={() => remove(g.keys, i)}>
            {g.label}<Icon name="close" />
          </button>
        ))}
        {ignore.length > 0 && <button type="button" className="chip chip--back" onClick={() => { next.current = 0; act.unwave() }}>Bring them back</button>}
      </div>
      <Say words={all.map((g) => g.label.toLowerCase()).join(', ')} />
    </div>
  )
}

/** Tells screen readers what was recognised, once the drawing has been quiet for a second. */
function Say({ words }: { words: string }) {
  const [said, setSaid] = useState('')
  useEffect(() => { const t = setTimeout(() => setSaid(words ? `The painter sees ${words}.` : ''), 1000); return () => clearTimeout(t) }, [words])
  return <span className="sr" role="status">{said}</span>
}

function Freedom() {
  const k = useStudio((s) => s.imagination), v = Math.round(k * 100), was = useRef(k)
  return (
    <div className="freedom">
      <span aria-hidden="true">Faithful</span>
      <input className="slider" type="range" onPointerDown={() => { was.current = k }} onPointerCancel={() => set({ imagination: was.current })} min="0" max="100" value={v} data-tip="Left: your own lines. Right: the painter adds more." aria-label="How freely the painter may work" aria-valuetext={`${v} percent masterful`} style={{ '--v': `${v}%` } as CSSProperties} onChange={(e) => set({ imagination: Number(e.target.value) / 100 })} />
      <span aria-hidden="true">Masterful</span>
    </div>
  )
}
