import { describe, expect, it } from 'vitest'
import { letter } from '../src/studio/keys.ts'

const press = (key: string, code: string, held: Partial<Record<'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey', boolean>> = {}) =>
  letter({ key, code, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, ...held })

describe('a shortcut', () => {
  it('is the letter on the key, also on a keyboard that writes another script', () => {
    expect(press('Z', 'KeyZ', { ctrlKey: true, shiftKey: true })).toBe('z')
    expect(press('y', 'KeyZ')).toBe('y')
    expect(press('я', 'KeyZ')).toBe('z')
  })

  it('picks a painter by the row of digits, also where they need Shift', () => {
    expect(press('1', 'Digit1')).toBe('1')
    expect(press('&', 'Digit1')).toBe('1')
    expect(press('1', 'Digit1', { shiftKey: true })).toBe('1')
    expect(press('!', 'Digit1', { shiftKey: true })).toBe('!')
  })

  it('takes a bracket however it was typed', () => {
    // German: AltGr and 8 on Windows, Alt and 5 on a Mac
    expect(press('[', 'Digit8', { ctrlKey: true, altKey: true })).toBe('[')
    expect(press('[', 'Digit5', { altKey: true })).toBe('[')
    expect(press(']', 'Digit6', { altKey: true })).toBe(']')
  })
})
