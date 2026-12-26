import { useEffect, useRef, useState, type FocusEvent } from 'react'
import { copy } from '../app/copy.ts'
import { Link } from '../app/Link.tsx'
import { Button, Dialog, DialogHeader, TextInput } from '../ui/astryx.ts'
import './share.css'
import { hang, sent, watch, type Hung } from './hanging.ts'
import { canFilm, FilmButton, PictureButton } from './Keepsakes.tsx'
import { titleOf } from './names.ts'
import { drawing, grownFrom, link, tooLongForALink } from './session.ts'
import { modeNow, now, set } from './store.ts'

/** by what a person counts as one letter, so that no family of an emoji loses its children */
function cut(s: string, most: number) {
  if (s.length <= most) return s
  let kept = ''
  for (const { segment } of new Intl.Segmenter().segment(s)) { if (kept.length + segment.length > most) break; kept += segment }
  return kept
}

const painting = () => { const s = now(); return { artist: s.artist, mode: modeNow(s), imagination: s.imagination, drawing: drawing() } }

/** Four ways out: a link that holds the drawing, a picture, a film of how it came about, the public wall. */
export default function Share({ onClose }: { onClose: () => void }) {
  const [title, setTitle] = useState(() => now().title ?? titleOf(now().seen)), [by, setBy] = useState(() => { try { return localStorage.getItem('vaninci:name') ?? '' } catch { return '' } })
  const [copied, setCopied] = useState<'link' | 'wall' | null>(null), [filming, setFilming] = useState(false), [busy, setBusy] = useState(false)
  const [error, setError] = useState(''), [done, setDone] = useState<Hung | null>(null)
  /** a link the browser would not copy, to be taken by hand */
  const [byHand, setByHand] = useState('')
  const sorry = useRef<HTMLParagraphElement>(null)
  useEffect(() => { if (error) sorry.current?.scrollIntoView({ block: 'nearest' }) }, [error])
  const timer = useRef(0), whole = useRef(''), blind = now().trouble === 'browser'
  // the link is made before anybody asks for it: some browsers only copy in the very moment of the click
  useEffect(() => { void link().then((href) => { whole.current = href }); return () => clearTimeout(timer.current) }, [])
  // a dialog that was closed in the middle of sending: this one goes on where it stopped
  useEffect(() => { const s = painting(), before = sent(s); if (before && !before.hung) void follow(before.job); return watch() }, [])

  // the form goes away once the painting hangs: the keyboard goes on from the way to it
  const there = useRef<HTMLDivElement>(null)
  useEffect(() => { if (done) there.current?.querySelector('a')?.focus() }, [done])

  const take = async (href: string, what: 'link' | 'wall') => {
    setError(''); setByHand('')
    if (!await copy(href)) return setByHand(href)
    setCopied(what)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setCopied(null), 2500)
  }
  const privately = async () => {
    const href = whole.current || await link()
    if (tooLongForALink(href)) return setError('This drawing is too large for a link. Publish it instead.')
    await take(href, 'link')
  }
  const follow = async (job: Promise<Hung>) => {
    setError(''); setBusy(true)
    try { setDone(await job); setByHand('') } catch (e) { setError((e as Error).message) }
    setBusy(false)
  }
  const send = () => {
    if (busy || filming) return
    const job = hang({ ...painting(), title: title.trim().replace(/\s+/g, ' ') || titleOf(now().seen) || 'Untitled', by: by.trim(), remixOf: grownFrom() })
    // only a name that was not refused is worth remembering
    job.then(() => { try { localStorage.setItem('vaninci:name', by.trim()) } catch { /* private window */ } }, () => {})
    void follow(job)
  }
  /** Which of the two fields was refused: the sentence stands under it, and goes as soon as it is changed. */
  const about = /\btitle\b/.test(error) ? 'title' : /\bname\b/.test(error) ? 'by' : '', sorryFor = (field: string) => (about === field ? { type: 'error' as const, message: error } : undefined)
  useEffect(() => { if (about) document.querySelector<HTMLElement>('.share [aria-invalid="true"]')?.focus() }, [about, error])
  const s = now(), scene = { title, artist: s.artist, mode: modeNow(s), imagination: s.imagination, drawing, onError: setError }
  /** hangs there since an earlier dialog, and nothing has changed since */
  const [before] = useState(() => sent(painting())?.hung ?? null)
  const ways = (h: Hung) => <div ref={there} className="share__row">
    <Link className="pill pill--lg" href={`/a/${h.id}`} onClick={onClose}>See it there</Link>
    <button type="button" className="pill pill--line pill--lg" onClick={() => take(new URL(`/a/${h.id}`, location.href).href, 'wall')}>{copied === 'wall' ? 'Copied' : 'Copy link'}</button>
  </div>

  return (
    <Dialog isOpen onOpenChange={(open: boolean) => { if (!open) onClose() }} width={440} maxHeight="calc(100dvh - 32px)" purpose="form">
      <DialogHeader title={done ? 'It is in the gallery' : 'Share your painting'} onOpenChange={onClose} />
      <div className="share">
        {done ? <>
          <p className="t-ui">“{done.title}” hangs in the gallery now. {done.kept ? 'You find it there under Yours, and can take it down at any time from this browser.' : 'This browser keeps nothing, so you can only take it down before you close this page.'}</p>
          {ways(done)}
        </> : <>
          <div className="share__row">
            <div className="share__way">
              <button type="button" className="pill pill--line pill--lg" onClick={privately}>{copied === 'link' ? 'Copied' : 'Copy private link'}</button>
              <p className="t-caption muted">Anyone who has the link can see the drawing. No copy is stored.</p>
            </div>
            {!blind && <div className="share__way">
              <PictureButton {...scene} disabled={filming}>Download picture</PictureButton>
              <p className="t-caption muted">2500 by 2000 pixels, large enough to print and frame.</p>
            </div>}
            {!blind && canFilm && <div className="share__way">
              <FilmButton {...scene} onBusy={setFilming} />
              <p className="t-caption muted">How it came about, in 12 seconds or less.</p>
            </div>}
          </div>
          <hr />
          {before ? <>
          <p className="t-ui">“{before.title}” hangs in the gallery already.</p>
          {ways(before)}
          </> : <form className="share" onSubmit={(e) => { e.preventDefault(); send() }}>
          {grownFrom() && <p className="t-ui muted">This one grew from another painting, and will say so.</p>}
          <TextInput label="Title (optional)" status={sorryFor('title')} value={title} onFocus={(e: FocusEvent<HTMLInputElement>) => e.target.select()} onChange={(v: string) => { const t = cut(v, 60); setTitle(t); set({ title: t }); if (about) setError('') }} />
          <TextInput label="Your name (optional)" status={sorryFor('by')} value={by} onChange={(v: string) => { setBy(cut(v, 40)); if (about) setError('') }} />
          <Button label={busy ? 'Publishing…' : 'Publish to the gallery'} variant="primary" size="lg" width="100%" aria-busy={busy} isDisabled={filming} type="submit" />
          <p className="t-caption muted">Everyone can see it. You can take it down later from this browser. <a className="under" href="/privacy" target="_blank" rel="noreferrer">What is stored</a></p>
          </form>}
        </>}
        {byHand && <label className="share__link t-caption">Copying was blocked. Select the link and copy it.<input readOnly value={byHand} autoFocus onFocus={(e) => e.target.select()} /></label>}
        <p ref={sorry} className="share__error" role="alert">{about ? '' : error}</p>
        <p className="sr" role="status">{done && !copied ? `“${done.title}” hangs in the gallery now.` : copied ? 'Copied.' : busy ? 'Publishing…' : ''}</p>
      </div>
    </Dialog>
  )
}
