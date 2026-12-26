import { useEffect, type RefObject } from 'react'
import { painter } from './painter.ts'

/** Sharper than this costs a lot and shows nothing. */
const SHARP = 2

/** Hang the painter's one live canvas inside this element for as long as the component is there. */
export function useCanvas(place: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const { engine, canvas } = painter(), el = place.current!
    el.append(canvas)
    const fit = () => { const k = Math.min(devicePixelRatio || 1, SHARP), { width, height } = el.getBoundingClientRect(); if (width) engine.size(Math.round(width * k), Math.round(height * k)) }
    const size = new ResizeObserver(fit), awake = () => engine.visible(!document.hidden)
    size.observe(el)
    // a window that is dragged to a sharper screen keeps its size
    let screen: MediaQueryList
    const watch = () => { screen = matchMedia(`(resolution: ${devicePixelRatio}dppx)`); screen.addEventListener('change', other, { once: true }) }, other = () => { fit(); watch() }
    watch()
    document.addEventListener('visibilitychange', awake)
    fit()
    awake()
    return () => { size.disconnect(); screen.removeEventListener('change', other); document.removeEventListener('visibilitychange', awake); engine.visible(false); painter().canvas.remove() }
  }, [place])
}
