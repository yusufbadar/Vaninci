import type { ReactNode } from 'react'
import { Icon } from './Icon.tsx'
import { Link } from './Link.tsx'
import { Logo } from './Logo.tsx'
import type { Route } from './router.ts'
import { Settings } from './Settings.tsx'
import { Tips } from './Tips.tsx'

const PLACES = [['studio', '/', 'Draw'], ['gallery', '/gallery', 'Gallery'], ['masters', '/masters', 'Masters']] as const

export function Header({ page, children }: { page: Route['page']; children?: ReactNode }) {
  return <>
    <header className="bar">
      <Link href="/" className="bar__home" aria-label="Vaninci, home"><Logo /><Logo markOnly height={30} /></Link>
      <nav aria-label="Main">
        {PLACES.map(([id, href, name]) => (
          <Link key={id} href={href} className="bar__link" aria-current={page === id || (id === 'gallery' && page === 'art') ? 'page' : undefined}>{name}</Link>
        ))}
      </nav>
      <div className="bar__act"><Settings id="settings" className="bar__gear"><Icon name="settings" /></Settings>{children}</div>
    </header>
    {/* beside the bar, not in it: the large view of the studio puts the bar away */}
    <Tips />
  </>
}
