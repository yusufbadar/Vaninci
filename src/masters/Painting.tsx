import { useRef, useState } from 'react'
import { master } from '../app/masters.ts'
import { useBlind, usePicture, useWish, type Order } from './pictures.ts'
import { Sketch, WHOLE } from './Sketch.tsx'

/** What is shown of an order right now: the picture, or until then the drawing on the ground this artist primed with. */
export function Sheet({ of, className = 'canvas' }: { of: Order; className?: string }) {
  const url = usePicture(of), [over, setOver] = useState('')
  return (
    <span className={className} style={{ backgroundColor: master(of.artist).ground }} aria-hidden="true">
      {/* once the painting covers it, the drawing would only cost memory */}
      {over !== url && <Sketch of={of.sketch} cut={of.cut} />}
      {url && <img src={url} alt="" width={of.cut?.[2] ?? 1000} height={of.cut?.[3] ?? 800} decoding="async" draggable="false" data-kind="product" onLoad={(e) => { void e.currentTarget.decode().then(() => setOver(url), () => {}) }} />}
    </span>
  )
}

/** What a picture is called for people who hear the page: a sketch that stays a sketch is not a painting. */
export const useAlt = (alt: string) => (useBlind() ? 'The sketch. This browser cannot paint it.' : alt)

/** A painting, or a detail of one, that has itself painted as it nears the window. */
export function Painting({ of, alt, className = '' }: { of: Order; alt: string; className?: string }) {
  const place = useRef<HTMLSpanElement>(null), label = useAlt(alt)
  useWish(place, of, () => {
    // a detail fills its frame, so in a frame taller than itself it is shown wider than the frame
    const r = place.current!.getBoundingClientRect(), [, , w, h] = of.cut ?? WHOLE
    return Math.max(r.width, (r.height * w) / h)
  })
  return <span ref={place} className={`painted ${className}`} role="img" aria-label={label}><Sheet of={of} /></span>
}
