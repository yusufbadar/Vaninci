import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { master } from '../app/masters.ts'
import { paint, ready, type Pair, type Sitter } from './stills.ts'

/** One painting on the wall: its artist's ground colour until it scrolls near and gets painted. `paper` lays the drawing in the corner. */
export function Picture({ art, alt, ratio = 2, eager = false, paper = false, name }: { art: Sitter; alt: string; ratio?: number; eager?: boolean; paper?: boolean; name?: string }) {
  const box = useRef<HTMLSpanElement>(null)
  const [pair, setPair] = useState<Pair | undefined>()
  const [lost, setLost] = useState(false)
  useEffect(() => {
    const el = box.current!
    let near = eager, painted = 0, job: AbortController | null = null
    const distance = () => { const b = el.getBoundingClientRect(); return Math.abs(b.top + b.height / 2 - innerHeight / 2) + b.left * 0.1 }
    const go = () => {
      // widths in steps, so that a window a few pixels wider does not paint the wall again
      const width = Math.min(1600, Math.ceil((el.getBoundingClientRect().width * Math.min(devicePixelRatio || 1, ratio)) / 80) * 80)
      // a place that got smaller is none of our business: the browser is good at making pictures smaller
      if (!near || width <= painted * 1.2) return
      painted = width
      job?.abort()
      const { signal } = job = new AbortController(), have = ready(art, width)
      if (have) setPair(have)
      else paint(art, width, distance, signal).then((p) => { if (!signal.aborted) setPair(p) }, () => { if (!signal.aborted) setLost(true) })
    }
    // a phone is turned, a window is drawn larger
    const place = new ResizeObserver(go), eye = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { eye.disconnect(); near = true; go() } }, { rootMargin: '400px' })
    place.observe(el)
    if (!eager) eye.observe(el)
    return () => { place.disconnect(); eye.disconnect(); job?.abort() }
  }, [art, ratio, eager])
  return (
    <span ref={box} className="picture" style={{ '--ground': master(art.artist).ground, viewTransitionName: name } as CSSProperties}>
      {pair && <img src={pair.painting} alt={alt} width="1000" height="800" decoding="async" draggable="false" onLoad={(e) => { e.currentTarget.dataset.on = '' }} />}
      {pair?.paper && paper && <img className="picture__paper" src={pair.paper} alt="" width="1000" height="800" decoding="async" draggable="false" onLoad={(e) => { e.currentTarget.dataset.on = '' }} />}
      {lost && <span className="picture__lost">This drawing is damaged.</span>}
    </span>
  )
}
