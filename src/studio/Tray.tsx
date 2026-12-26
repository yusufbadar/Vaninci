import { useRef, type CSSProperties, type KeyboardEvent } from 'react'
import { css, master } from '../app/masters.ts'
import { closePop, Pop } from '../app/Pop.tsx'
import { act } from './session.ts'
import { hasSize, set, useStudio, type ShapeTool } from './store.ts'
import { ToolArt, type Slot } from './ToolArt.tsx'

export const TOOLS: { slot: Slot; name: string; key: string }[] = [
  { slot: 'pencil', name: 'Pencil', key: 'P' }, { slot: 'pen', name: 'Pen', key: 'N' }, { slot: 'brush', name: 'Brush', key: 'B' },
  { slot: 'marker', name: 'Marker', key: 'M' }, { slot: 'spray', name: 'Spray can', key: 'S' }, { slot: 'eraser', name: 'Eraser', key: 'E' },
  { slot: 'fill', name: 'Fill', key: 'F' }, { slot: 'pick', name: 'Copy a colour from the paper', key: 'I' }, { slot: 'shape', name: 'Shapes', key: 'U' },
]
export const SHAPES: { shape: ShapeTool; name: string; key: string; d: string }[] = [
  { shape: 'line', name: 'Line', key: 'L', d: 'M4 16 16 4' }, { shape: 'rect', name: 'Rectangle', key: 'R', d: 'M3.5 5h13v10h-13Z' },
  { shape: 'ellipse', name: 'Ellipse', key: 'O', d: 'M17 10a7 5.75 0 1 1-14 0 7 5.75 0 0 1 14 0Z' }, { shape: 'triangle', name: 'Triangle', key: 'T', d: 'M10 3.75 17 16H3Z' },
  { shape: 'star', name: 'Star', key: 'A', d: 'm10 2.9 2.2 4.7 5.1.65-3.75 3.5.95 5.1L10 14.35l-4.5 2.5.95-5.1L2.7 8.25l5.1-.65Z' },
]

/** Arrow keys walk through a row of choices and choose as they go, like the radio buttons they stand for. */
export function walk(e: KeyboardEvent<HTMLElement>) {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
  if (!step || !(e.target as Element).matches('[role=radio]')) return
  e.preventDefault()
  const all = [...e.currentTarget.querySelectorAll<HTMLElement>('[role=radio]')], next = all[(all.indexOf(e.target as HTMLElement) + step + all.length) % all.length]
  next?.focus()
  // passing the ruler takes it in hand, but its menu waits for Enter or the space bar
  closePop('shapes')
  if (next?.dataset.slot === 'shape') act.tool('shape')
  else next?.click()
}

/** Everything a hand reaches for, in one tray under the paper. */
export function Tray() {
  const slot = useStudio((s) => s.slot), color = useStudio((s) => s.color), shape = useStudio((s) => s.shape)
  return (
    <div className="tray" style={{ '--paint': css(color) } as CSSProperties}>
      <div className="tools" role="radiogroup" aria-label="Tool" onKeyDown={walk}>
        {TOOLS.map((t) => {
          const on = t.slot === slot, name = t.slot === 'shape' ? `Shapes: ${SHAPES.find((x) => x.shape === shape)!.name.toLowerCase()}` : t.name
          return (
            <button key={t.slot} type="button" role="radio" data-slot={t.slot} aria-checked={on} tabIndex={on ? 0 : -1} className="tool" aria-label={name} data-tip={name} data-key={t.key}
              popoverTarget={t.slot === 'shape' ? 'shapes' : undefined} onClick={() => act.tool(t.slot)}>
              <ToolArt slot={t.slot} shape={SHAPES.find((x) => x.shape === shape)!.d} />
            </button>
          )
        })}
      </div>
      <Shapes />
      <Paints />
      <Width />
    </div>
  )
}

function Shapes() {
  const shape = useStudio((s) => s.shape), slot = useStudio((s) => s.slot)
  return (
    <Pop id="shapes" label="Shape" width={232} role="radiogroup" className="pop--row">
      {SHAPES.map((x) => (
        <button key={x.shape} type="button" role="radio" aria-checked={slot === 'shape' && x.shape === shape} className="shape" aria-label={x.name} data-tip={x.name} data-key={x.key} onClick={() => { act.shape(x.shape); closePop('shapes') }}>
          <svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={x.d} /></svg>
        </button>
      ))}
    </Pop>
  )
}

/** The artist's own paints by name, and a well for any other colour. */
function Paints() {
  const artist = useStudio((s) => s.artist), color = useStudio((s) => s.color), custom = useStudio((s) => s.custom)
  const { paints, short } = master(artist)
  const known = paints.some(([, c]) => c === color)
  return (
    <div className="paints">
      <div className="paints__box" role="radiogroup" aria-label={`Paints from ${short}’s box`} onKeyDown={walk}>
        {paints.map(([name, c], i) => (
          <button key={i} type="button" role="radio" aria-checked={c === color} tabIndex={c === color || (!known && i === 0) ? 0 : -1} className="paint" aria-label={name} data-tip={name} style={{ '--c': css(c) } as CSSProperties} onClick={() => act.color(c)} />
        ))}
      </div>
      <label className="well" data-tip="Any colour" data-on={!known || undefined} style={{ '--c': css(known ? custom : color) } as CSSProperties}>
        <input type="color" aria-label="Any colour" value={css(known ? custom : color)} onChange={(e) => act.color(parseInt(e.target.value.slice(1), 16), true)} />
      </label>
    </div>
  )
}

function Width() {
  const slot = useStudio((s) => s.slot), k = useStudio((s) => s.sizes[s.slot])
  const off = !hasSize(slot), was = useRef(k)
  return (
    <div className="width" data-tip={off ? undefined : 'Size'} data-key="[ ]">
      <input type="range" min="0" max="100" step="1" aria-label="Size" value={Math.round(k * 100)} disabled={off} style={{ '--k': k } as CSSProperties}
        onChange={(e) => act.size(Number(e.target.value) / 100)} onPointerDown={() => { was.current = k; set({ sizing: true }) }} onPointerUp={() => set({ sizing: false })} onPointerCancel={() => { set({ sizing: false }); act.size(was.current) }} onBlur={() => set({ sizing: false })} />
    </div>
  )
}
