import { useEffect, useRef, type CSSProperties, type FocusEvent, type KeyboardEvent, type ReactNode, type ToggleEvent } from 'react'

/**
 * A popover that stands beside the button naming it (popoverTarget={id}). The browser does the hard parts:
 * top layer, Escape, closing on a press elsewhere, aria-expanded. We only work out where it goes.
 */
export function Pop({ id, label, width, children, className = '', role = 'group', align = 'middle' }: { id: string; label: string; width: number; children: ReactNode; className?: string; role?: string; align?: 'middle' | 'start' }) {
  const pop = useRef<HTMLDivElement>(null)
  const place = () => {
    const el = pop.current!, at = document.querySelector(`[popovertarget="${id}"]`), by = (at?.closest('.frost') ?? at)?.getBoundingClientRect()
    if (!by) return
    const below = by.top < innerHeight / 2
    el.style.setProperty('--x', `${align === 'start' ? by.left + width / 2 : by.left + by.width / 2}px`)
    el.style.insetBlockStart = below ? `${by.bottom + 8}px` : 'auto'
    el.style.insetBlockEnd = below ? 'auto' : `${innerHeight - by.top + 8}px`
    // in a low window (a phone on its side, a zoomed page) a long menu scrolls instead of ending outside it
    el.style.maxBlockSize = `${(below ? innerHeight - by.bottom : by.top) - 16}px`
  }
  // pressed before the program was there: the browser has opened it already, and base.css keeps it out of sight until it has a place
  useEffect(() => { if (pop.current!.matches(':popover-open')) place() }, [])
  // in a menu of choices the arrows only walk; Enter or the space bar chooses
  const step = (e: KeyboardEvent<HTMLDivElement>) => {
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], all = [...e.currentTarget.querySelectorAll<HTMLElement>('[role=radio]')], at = all.indexOf(document.activeElement as HTMLElement)
    if (!by || at < 0) return
    e.preventDefault()
    all[(at + by + all.length) % all.length]!.focus()
  }
  const opened = (e: ToggleEvent<HTMLDivElement>) => { if (e.newState === 'open' && document.activeElement?.matches(`[popovertarget="${id}"]:focus-visible`)) (pop.current!.querySelector<HTMLElement>('[aria-checked=true], :checked') ?? pop.current!.querySelector<HTMLElement>('button, input'))?.focus() }
  // with the Tab key people go on, and a menu that stayed would cover the next place. Its own button closes it by itself
  const left = (e: FocusEvent<HTMLDivElement>) => { const to = e.relatedTarget; if (to && !e.currentTarget.contains(to) && to.getAttribute('popovertarget') !== id) e.currentTarget.hidePopover() }
  return <div ref={pop} id={id} onKeyDown={step} onToggle={opened} onBlur={left} popover="auto" role={role} aria-label={label} className={`pop ${className}`} style={{ '--w': `${width}px` } as CSSProperties} onBeforeToggle={(e) => { if (e.newState === 'open') place() }}>{children}</div>
}
// whoever goes a step back in the browser has left the menu too
if (typeof window !== 'undefined') addEventListener('popstate', () => { for (const p of document.querySelectorAll<HTMLElement>('.pop:popover-open')) p.hidePopover() })
export const closePop = (id: string) => { const el = document.getElementById(id); if (el?.matches(':popover-open')) el.hidePopover() }
