import { Link } from './Link.tsx'
import { Settings } from './Settings.tsx'

/** One quiet line at the end of every page that scrolls. The studio has none. */
export function Footer() {
  return (
    <footer className="foot wrap">
      <div className="foot__line">
        <p>Painted in the manner of five masters. Not connected with them or their heirs.</p>
        <nav aria-label="Small print"><Settings id="settings-below" className="small__gear">Settings</Settings><Link href="/privacy">Privacy</Link><Link href="/credits">Credits</Link></nav>
      </div>
    </footer>
  )
}
