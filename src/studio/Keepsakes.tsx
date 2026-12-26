/** What a visitor can take along: the painting as a picture, and how it came about as a short film. */
import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { painter } from '../app/painter.ts'
import { fileName, ready, save } from '../app/save.ts'
import type { ArtistId, Drawing } from '../engine/types.ts'
import './keepsakes.css'

interface Props {
  title: string
  artist: ArtistId
  mode: string
  imagination: number
  /** asked for when the button is pressed */
  drawing: () => Drawing | Promise<Drawing>
  disabled?: boolean
  onError: (text: string) => void
}

/** `children`: what the button says at rest. If the browser has forgotten the press by the time the picture is painted, the button asks for another one. */
export function PictureButton({ title, artist, mode, imagination, drawing, disabled, onError, children }: Props & { children: string }) {
  const [busy, setBusy] = useState(false), [kept, setKept] = useState<Blob | null>(null), [said, setSaid] = useState('')
  const press = async () => {
    if (busy) return
    onError('')
    const name = fileName(title, artist, 'image/jpeg')
    if (kept) { setKept(null); return void save(kept, name) }
    setBusy(true)
    setSaid('Painting it large.')
    try {
      // a PNG of this size weighs 14 MB, which many a mailbox refuses, and nobody sees the difference
      const picture = await painter().engine.image({ drawing: await drawing(), artist, mode, imagination, width: 2500, height: 2000, quality: 0.95 }, 'jpeg')
      setSaid('The picture is ready.')
      // nobody waits for the share sheet: some systems never say that it was closed
      if (ready(picture, name)) void save(picture, name); else setKept(picture)
    } catch { setSaid(''); onError('The picture could not be made. Try again.') }
    setBusy(false)
  }
  return <>
    <button type="button" className="pill pill--line pill--lg" onClick={press} disabled={disabled} aria-busy={busy}>{busy ? 'Painting it large…' : kept ? 'Save picture' : children}</button>
    <span className="sr" role="status">{said}</span>
  </>
}

/** Whether this browser can film at all. Which of its two cameras is the better one, film.ts finds out. */
export const canFilm = typeof VideoEncoder !== 'undefined' || (typeof MediaRecorder !== 'undefined' && 'captureStream' in HTMLCanvasElement.prototype)

/** One press films, another one stops; when the film is done, the same button saves it. */
export function FilmButton({ title, artist, mode, imagination, drawing, disabled, onError, onBusy }: Props & { onBusy?: (on: boolean) => void }) {
  const [film, setFilm] = useState<Blob | null>(null), [said, setSaid] = useState('')
  /** seconds; 0 while nobody can tell, null when nothing is being filmed */
  const [left, setLeft] = useState<number | null>(null), camera = useRef<AbortController | null>(null)
  useEffect(() => () => camera.current?.abort(), [])
  const press = async (e: MouseEvent) => {
    if (e.detail > 1) return // the second half of a double click: nobody wants a film begun and stopped at once
    if (camera.current) return camera.current.abort()
    onError('')
    if (film) return void save(film, fileName(title, artist, film.type))
    const { signal } = camera.current = new AbortController()
    setLeft(0)
    setSaid('Filming has begun.')
    onBusy?.(true)
    try {
      setFilm(await (await import('./film.ts')).film({ drawing: await drawing(), artist, mode, imagination, signal, progress: setLeft }))
      setSaid('The video is ready.')
    } catch {
      setSaid(signal.aborted ? 'Filming was stopped.' : '')
      if (!signal.aborted) onError('The video could not be made. Try again.')
    }
    camera.current = null
    setLeft(null)
    onBusy?.(false)
  }
  if (!canFilm) return null
  const on = left !== null
  return (
    <span className="film">
      <button type="button" className="pill pill--line pill--lg" onClick={press} disabled={disabled}>
        {/* the seconds are for the eyes; read aloud, each one would talk over the last */}
        {on ? <span className="num">Stop filming{left > 0 && <span aria-hidden="true">, {left} {left > 1 ? 'seconds' : 'second'} left</span>}</span> : film ? 'Save video' : 'Make a video'}
      </button>
      <span className="sr" role="status">{said}</span>
    </span>
  )
}
