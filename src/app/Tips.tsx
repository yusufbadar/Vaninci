import { useEffect, useRef } from 'react'

const WAIT = 700
/** "mod+z" the way this keyboard writes it: ⌘Z or Ctrl Z */
const spell = (key: string) => (/Mac|iPhone|iPad/.test(navigator.userAgent) ? key.replace('shift+', '⇧').replace('mod+', '⌘') : key.replace('shift+mod+Z', 'Ctrl Y').replace('mod+', 'Ctrl '))
/**
 * One tooltip for the whole page: anything with data-tip gets it, after a moment under the mouse or at
 * once with the keyboard. data-key adds the shortcut. The name itself must also be in aria-label.
 */
export function Tips() {
  const tip = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = tip.current!
    if (!el.showPopover) return
    let timer = 0, by: Element | null = null, warm = 0
    const hide = () => { clearTimeout(timer); by = null; if (el.matches(':popover-open')) { el.hidePopover(); warm = performance.now() } }
    const show = (target: Element) => {
      if (!target.isConnected) return
      el.textContent = target.getAttribute('data-tip')
      const key = target.getAttribute('data-key')
      if (key) { const k = document.createElement('kbd'); k.textContent = spell(key); el.append(k) }
      try { el.showPopover() } catch { return } // a menu is just closing
      const a = target.getBoundingClientRect(), t = el.getBoundingClientRect(), above = a.top - t.height - 8
      el.style.insetInlineStart = `${Math.round(Math.max(8, Math.min(innerWidth - t.width - 8, a.left + a.width / 2 - t.width / 2)))}px`
      el.style.insetBlockStart = `${Math.round(above > 8 ? above : a.bottom + 8)}px`
    }
    const reach = (e: Event) => (e.target instanceof Element ? e.target.closest('[data-tip]') : null)
    const over = (e: PointerEvent) => {
      const t = reach(e)
      if (t === by) return
      hide()
      if (!t || e.pointerType !== 'mouse' || e.buttons) return
      by = t
      timer = window.setTimeout(() => show(t), performance.now() - warm < 300 ? 0 : WAIT)
    }
    const focus = (e: FocusEvent) => { const t = reach(e); if (t?.matches(':focus-visible')) { hide(); by = t; show(t) } }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') hide() }
    document.addEventListener('pointerover', over)
    document.addEventListener('pointerdown', hide, true)
    document.addEventListener('focusin', focus)
    document.addEventListener('focusout', hide)
    document.addEventListener('keydown', key)
    addEventListener('scroll', hide, { passive: true, capture: true })
    return () => {
      hide()
      document.removeEventListener('pointerover', over)
      document.removeEventListener('pointerdown', hide, true)
      document.removeEventListener('focusin', focus)
      document.removeEventListener('focusout', hide)
      document.removeEventListener('keydown', key)
      removeEventListener('scroll', hide, { capture: true })
    }
  }, [])
  return <div ref={tip} className="tip" popover="manual" aria-hidden="true" />
}
