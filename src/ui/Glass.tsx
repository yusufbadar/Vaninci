import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import './glass.css'

// a decoration must never break the page: if the file does not arrive, there is simply no bending
const Lens = lazy(() => import('./GlassLens.tsx').catch(() => ({ default: () => null })))
const PLAIN = '(prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active), (pointer: coarse)'

/** Only Chromium on a desktop bends what is behind an element; Safari and Firefox have no userAgentData. */
function canBend() {
  const ua = (navigator as Navigator & { userAgentData?: { mobile: boolean; brands: { brand: string }[] } }).userAgentData
  return !!ua && !ua.mobile && ua.brands.some((b) => b.brand === 'Chromium') && !matchMedia(PLAIN).matches
}

/** Frosted glass for controls that float over a painting. The bent light arrives later, where it can. */
export function Glass({ children, radius = 22, className = '' }: { children: ReactNode; radius?: number; className?: string }) {
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  useEffect(() => {
    if (!canBend()) return
    const el = box.current!, media = matchMedia(PLAIN)
    // the library measures itself only once, so it is mounted afresh (key below) when the capsule changes size
    const watch = new ResizeObserver(() => { const w = el.offsetWidth, h = el.offsetHeight; if (w && h) setSize((s) => (s && s.w === w && s.h === h ? s : { w, h })) })
    const drop = () => { if (media.matches) { watch.disconnect(); setSize(null) } }
    const idle = requestIdleCallback(() => watch.observe(el), { timeout: 4000 })
    media.addEventListener('change', drop)
    return () => { cancelIdleCallback(idle); watch.disconnect(); media.removeEventListener('change', drop) }
  }, [])
  return (
    <div ref={box} className={`frost ${className}`} style={{ borderRadius: radius }}>
      {size && <Suspense fallback={null}><Lens key={`${size.w}x${size.h}`} {...size} radius={radius} /></Suspense>}
      <div className="frost__body">{children}</div>
    </div>
  )
}
