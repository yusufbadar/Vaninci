/**
 * Shortcuts. Undo and redo work everywhere; single letters only while the paper has the focus (it does
 * after the first stroke), so that nobody talking to their computer changes tools by accident.
 */
import { useEffect, useState } from 'react'
import { MASTERS } from '../app/masters.ts'
import { enlarge } from './Painting.tsx'
import { act } from './session.ts'
import { now, set } from './store.ts'
import { SHAPES, TOOLS } from './Tray.tsx'

type Press = Pick<KeyboardEvent, 'key' | 'code' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'>
/**
 * The letter on the key; on a Greek, Russian or Arabic keyboard the Latin one that sits in the same place. The digits too
 * count by their place, for a French keyboard types something else there without Shift. A bracket is a bracket wherever it
 * is typed, also with Alt or AltGr, as most European keyboards need.
 */
export const letter = (e: Press) => {
  if (e.key === '[' || e.key === ']') return e.key
  const digit = e.altKey || e.ctrlKey || e.metaKey || e.shiftKey ? undefined : /^Digit([0-5])$/.exec(e.code)?.[1]
  return digit ?? (/^[ -~]$/.test(e.key) ? e.key : /^(?:Key|Digit)(\w)$/.exec(e.code)?.[1] ?? e.key).toLowerCase()
}

/** Returns what the last letter did, in a word or two for people who cannot see it. */
export function useKeys(): string {
  const [said, say] = useState('')
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const at = e.target as HTMLElement
      if (e.defaultPrevented || document.querySelector('dialog[open]') || at.matches('input:not([type=range],[type=radio],[type=color]), textarea, [contenteditable]')) return
      const key = letter(e)
      if ((e.metaKey || e.ctrlKey) && !e.altKey) {
        if (key === 'z') { e.preventDefault(); if (e.shiftKey) act.redo(); else act.undo() }
        else if (key === 'y') { e.preventDefault(); act.redo() }
        return
      }
      if (e.key === 'Escape' && now().large && !document.querySelector(':popover-open:not(.tip)')) return enlarge()
      // nowhere else: words dictated to the computer arrive as letters too
      if ((e.altKey && key !== '[' && key !== ']') || !(at.closest('.paper') || (key === '0' && now().large))) return
      const tool = TOOLS.find((t) => t.key.toLowerCase() === key), shape = SHAPES.find((t) => t.key.toLowerCase() === key)
      if (tool) { act.tool(tool.slot); say(tool.name) }
      else if (shape) { act.shape(shape.shape); say(shape.name) }
      else if (key === 'x') { set((s) => ({ mirror: !s.mirror })); say(now().mirror ? 'Mirror on' : 'Mirror off') }
      else if (key === '[' || key === ']') act.size(now().sizes[now().slot] + (key === ']' ? 0.08 : -0.08))
      else if (key === '0') enlarge()
      else if (key >= '1' && key <= '5') { const m = MASTERS[Number(key) - 1]!; act.artist(m.id); say(m.name) }
      else return
      e.preventDefault()
    }
    addEventListener('keydown', down)
    return () => removeEventListener('keydown', down)
  }, [])
  return said
}
