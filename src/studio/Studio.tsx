import { type ComponentType, useEffect, useState } from 'react'
import './studio.css'
import { Header } from '../app/Header.tsx'
import { Link } from '../app/Link.tsx'
import { Settings } from '../app/Settings.tsx'
import { useKeys } from './keys.ts'
import { Painting } from './Painting.tsx'
import { Paper } from './Paper.tsx'
import { tell } from './session.ts'
import { set, useStudio } from './store.ts'
import { Strip } from './Strip.tsx'
import { Tray } from './Tray.tsx'

const loadShare = () => import('./Share.tsx')
/** Have the dialog ready before it is wanted. Should it not arrive, the click will say so. */
const fetchShare = () => { void loadShare().catch(() => {}) }

export function Studio(_: { id: string }) {
  const large = useStudio((s) => s.large), said = useKeys()
  useEffect(() => () => set({ large: false, sizing: false, spot: null }), [])
  return (
    <div className="studio" data-large={large || undefined}>
      <Header page="studio"><ShareButton /></Header>
      <main className="easel">
        <h1 className="sr">Draw something, and a master paints it</h1>
        <Paper />
        <Tray />
        <Painting />
        <Strip />
      </main>
      <nav className="studio__small" aria-label="Small print"><Settings id="settings-below" className="small__gear">Settings</Settings><Link href="/privacy">Privacy</Link><Link href="/credits">Credits</Link></nav>
      <span className="sr" role="status">{said}</span>
    </div>
  )
}

function ShareButton() {
  const [open, setOpen] = useState(false), [Share, setShare] = useState<ComponentType<{ onClose: () => void }> | null>(null)
  const empty = useStudio((s) => s.can.empty || s.rubbed)
  // after the first stroke there may be something to share: have the dialog ready, unless every byte costs money
  useEffect(() => {
    if (empty || (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return
    const t = setTimeout(fetchShare, 4000)
    return () => clearTimeout(t)
  }, [empty])
  const show = async () => {
    setOpen(true)
    try { const m = await loadShare(); setShare(() => m.default) } catch { setOpen(false); tell('Sharing didn’t load. Your drawing is safe. Reload the page and try again.') }
  }
  return (
    <>
      <button type="button" className="pill" disabled={empty} aria-busy={open && !Share} onPointerEnter={fetchShare} onFocus={fetchShare} onClick={show}>Share</button>
      {open && Share && <Share onClose={() => setOpen(false)} />}
    </>
  )
}
