import { useEffect, useRef, type MouseEvent, type PointerEvent, type RefObject } from 'react'
import { Icon } from '../app/Icon.tsx'
import { Link } from '../app/Link.tsx'
import { css, master } from '../app/masters.ts'
import { act, open } from './session.ts'
import { set, useStudio, widthOf } from './store.ts'

/** The left board: the visitor's own drawing. */
export function Paper() {
  const sheet = useRef<HTMLDivElement>(null)
  useEffect(() => { const close = open(sheet.current!); catchUp(sheet.current!); return close }, [])
  const notice = useStudio((s) => s.notice), can = useStudio((s) => s.can), mirror = useStudio((s) => s.mirror), blank = useStudio((s) => s.blank), who = useStudio((s) => master(s.artist).short)
  const corner = useCorners(sheet), focus = () => sheet.current!.querySelector<HTMLElement>('.ink')!.focus({ preventScroll: true })
  // a button that switches itself off under the keyboard hands its place to the paper
  const press = (what: () => void) => (e: MouseEvent<HTMLButtonElement>) => {
    const button = e.currentTarget
    what()
    if (!e.detail) requestAnimationFrame(() => { if (button.disabled) focus() })
  }
  return (
    <section className="board paper" aria-label="Your drawing" onPointerDownCapture={() => document.querySelectorAll<HTMLElement>('.pop:popover-open').forEach((p) => p.hidePopover())}>
      <div ref={sheet} className="paper__sheet" />
      <Size />
      <div className="paper__hint" data-on={(blank && !notice?.busy) || undefined} {...corner}>
        <p>Draw something.</p>
        {/* the first stroke is no way back yet, while these words fade away */}
        {!(can.undo && can.empty) ? <p>{who} will paint it.</p> : <button type="button" className="paper__back" onClick={() => { act.undo(); focus() }}>Bring back your last drawing</button>}
      </div>
      <p className="paper__notice" role="status" data-busy={notice?.busy || undefined}>{notice?.text}{notice?.link && <> <Link className="under" href={notice.link.href}>{notice.link.text}</Link></>}</p>
      <div className="corner corner--start" {...corner}>
        <button type="button" className="quiet" aria-label="Undo" data-tip="Undo" data-key="mod+Z" disabled={!can.undo} onClick={press(act.undo)}><Icon name="undo" /></button>
        <button type="button" className="quiet" aria-label="Redo" data-tip="Redo" data-key="shift+mod+Z" disabled={!can.redo} onClick={press(act.redo)}><Icon name="redo" /></button>
      </div>
      <div className="corner corner--end" {...corner}>
        <button type="button" className="quiet" aria-label="Clear the paper" data-tip="Clear the paper" disabled={can.empty} onClick={press(act.clear)}><Icon name="clear" /></button>
        <button type="button" className="quiet" aria-label="Mirror" aria-pressed={mirror} data-tip="Draw both sides at once" data-key="X" onClick={() => set({ mirror: !mirror })}><Icon name="mirror" /></button>
      </div>
    </section>
  )
}

/** The buttons lie where every child puts the sun, or the ground. A tap is for the button; anything longer is a stroke and belongs to the paper. */
function useCorners(sheet: RefObject<HTMLDivElement | null>) {
  const path = useRef<globalThis.PointerEvent[]>([]), drawing = useRef(false)
  const end = () => { path.current = [] }
  return {
    onPointerDown: (e: PointerEvent) => {
      drawing.current = false
      if (e.button) return
      path.current = [e.nativeEvent]
      // a quick mouse would be gone from the button before it had moved far enough
      try { (e.target as Element).closest('button')?.setPointerCapture(e.pointerId) } catch { /* a press made by a program has nothing to hold */ }
    },
    onPointerMove: (e: PointerEvent) => {
      const [a] = path.current, more = e.nativeEvent.getCoalescedEvents?.() ?? []
      if (!a || a.pointerId !== e.pointerId) return
      path.current.push(...more.length ? more : [e.nativeEvent])
      if (Math.hypot(e.clientX - a.clientX, e.clientY - a.clientY) < 6) return
      const ink = sheet.current!.querySelector('.ink')!
      path.current.forEach((x, i) => ink.dispatchEvent(again(i ? 'pointermove' : 'pointerdown', x)))
      end()
      drawing.current = true
    },
    onPointerUp: end, onPointerCancel: end,
    // some browsers still call it a click when the finger did not get far
    onClickCapture: (e: MouseEvent) => { if (!drawing.current) return; drawing.current = false; e.preventDefault(); e.stopPropagation() },
  }
}

/**
 * On a slow line the sheet is there long before the board that draws on it. The script in index.html writes down what a hand does
 * meanwhile, and the board hears of it now. A stroke that is still going on goes on.
 */
function catchUp(sheet: HTMLElement) {
  const page = window as { early?: globalThis.PointerEvent[] | undefined }, { early } = page, ink = sheet.querySelector('.ink')
  page.early = undefined
  early?.forEach((e) => ink?.dispatchEvent(again(e.type, e, e.buttons)))
}

/** The same movement once more, at the time it really happened: the pen's speed shapes the line. */
function again(type: string, e: globalThis.PointerEvent, buttons = 1): Event {
  const { pointerId, pointerType, isPrimary, pressure, width, height, clientX, clientY, shiftKey, timeStamp } = e
  const copy = new window.PointerEvent(type, { bubbles: true, cancelable: true, pointerId, pointerType, isPrimary, pressure, width, height, clientX, clientY, shiftKey, button: type === 'pointerdown' ? 0 : -1, buttons })
  return Object.defineProperty(copy, 'timeStamp', { value: timeStamp })
}

/** While the size slider moves, the true width of the stroke in the middle of the paper. */
function Size() {
  const on = useStudio((s) => s.sizing), slot = useStudio((s) => s.slot), k = useStudio((s) => s.sizes[s.slot]), color = useStudio((s) => s.color)
  return <span className="paper__size" data-on={on || undefined} data-hollow={slot === 'eraser' || undefined} style={{ inlineSize: `${widthOf(slot, k) / 10}%`, backgroundColor: slot === 'eraser' ? undefined : css(color) }} />
}
