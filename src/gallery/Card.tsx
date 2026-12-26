import type { CSSProperties } from 'react'
import { Link } from '../app/Link.tsx'
import { MASTERS, master } from '../app/masters.ts'
import type { Art } from './api.ts'
import { Picture } from './Picture.tsx'

/** A painting on a wall, with its name and who drew it */
export function Card({ art, eager }: { art: Art; eager: boolean }) {
  const m = master(art.artist)
  return (
    <Link className="card" href={`/a/${art.id}`}>
      <Picture art={art} alt="" eager={eager} paper />
      <span className="card__row"><span className="card__name t-head" dir="auto">{art.title}</span>{art.loves > 0 && <span className="card__loves num">{art.loves} {art.loves === 1 ? 'love' : 'loves'}</span>}</span>
      <span className="card__by muted">{art.by && <><span>{art.by},</span> </>}<span>{art.by ? 'manner' : 'Manner'} of {m.short.replace(' ', '\u00a0')}</span></span>
    </Link>
  )
}

/** Holds the place of the nth painting until the wall has arrived */
export const Hook = ({ n }: { n: number }) => (
  <span className="card" aria-hidden="true"><span className="picture" style={{ '--ground': MASTERS[n % 5]!.ground } as CSSProperties} /><span className="card__row"><span className="card__name t-head">&nbsp;</span></span><span className="card__by">&nbsp;</span></span>
)
