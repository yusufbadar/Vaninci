import type { ReactNode } from 'react'
import { choose, useLook, type Look } from './look.ts'
import { Pop } from './Pop.tsx'

const LOOKS: [Look, string][] = [['light', 'Light'], ['dark', 'Dark']]

/** A button and the menu it opens. It stands in the bar; the narrowest phones have no room there and find it in the small print. */
export function Settings({ id, className, children }: { id: string; className: string; children: ReactNode }) {
  const look = useLook()
  return (
    <>
      <button type="button" className={className} popoverTarget={id} aria-label="Settings" data-tip="Settings">{children}</button>
      <Pop id={id} label="Settings" width={264}>
        <fieldset className="looks">
          <legend className="t-label">Appearance</legend>
          {LOOKS.map(([of, name]) => (
            <label key={of} className="look">
              <input className="sr" type="radio" name={id} value={of} checked={look === of} onChange={() => choose(of)} />
              <Studio dark={of === 'dark'} />
              <span className="t-ui">{name}</span>
            </label>
          ))}
        </fieldset>
      </Pop>
    </>
  )
}

/** The studio, very small: a wall, a sheet with a line on it, and what became of it */
function Studio({ dark }: { dark: boolean }) {
  return (
    <svg className="look__studio" viewBox="0 0 112 72" aria-hidden="true">
      <rect width="112" height="72" fill={dark ? '#1d1d1f' : '#f5f5f5'} />
      <rect x="10" y="19" width="43" height="34" rx="3" fill="#fff" stroke={dark ? 'none' : '#dcdcdc'} />
      <path d="M16 43c6-6 11-6 15-2s9 4 16-3M36 27a4 4 0 1 0 5 5 4.5 4.5 0 0 1-5-5Z" fill="none" stroke="#111" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="59" y="19" width="43" height="34" rx="3" fill="#9a9a9a" />
      <path d="M59 43c7-6 13-7 19-3s13 4 24-4v14a3 3 0 0 1-3 3H62a3 3 0 0 1-3-3Z" fill="#5c5c5c" />
      <circle cx="90" cy="29" r="4.5" fill="#ededed" />
    </svg>
  )
}
