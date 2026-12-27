/** The site is light until somebody chooses dark, whatever the device says, and the choice is there before the first picture of a page. */
import { hash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { describe, expect, it } from 'vitest'
import { safety } from '../server/http.ts'
import { FRAME } from '../src/app/pages.ts'

const read = (file: string) => readFileSync(new URL('../' + file, import.meta.url), 'utf8')
const html = read('index.html'), scripts = [...html.matchAll(/<script>([^]*?)<\/script>/g)].map((m) => m[1]!)

/** The page's head as the script finds it, in a browser that answers for its storage with `get`. */
function start(get: (key: string) => string | null) {
  const root = { dataset: { theme: 'light' }, style: { colorScheme: '' } }, meta = { content: '#f5f5f5', dataset: { dark: '#1d1d1f' } }
  runInNewContext(scripts[0]!, { window: {}, addEventListener: () => {}, localStorage: { getItem: get }, document: { documentElement: root, querySelector: () => meta } })
  return [root.dataset.theme, root.style.colorScheme, meta.content]
}

describe('light and dark', () => {
  it('is light for everybody who has not chosen', () => {
    expect(html).toContain('data-theme="light"')
    expect(start(() => null)).toEqual(['light', '', '#f5f5f5'])
    expect(start(() => 'something else')).toEqual(['light', '', '#f5f5f5'])
    expect(start(() => { throw new Error('This browser keeps nothing') })).toEqual(['light', '', '#f5f5f5'])
    // the device is not asked, in no stylesheet of ours and in no script
    for (const file of ['index.html', 'src/styles/tokens.css', 'src/styles/base.css', 'src/studio/studio.css', 'src/gallery/gallery.css', 'src/masters/masters.css', 'src/ui/glass.css', 'src/app/look.ts']) expect(read(file), file).not.toContain('prefers-color-scheme')
  })

  it('is dark from the first moment for those who chose it', () => {
    expect(start((key) => (key === 'vaninci:look' ? 'dark' : null))).toEqual(['dark', 'dark', '#1d1d1f'])
    expect(read('src/app/look.ts')).toContain("'vaninci:look'")
  })

  it('lets that one script run and no other', () => {
    expect(scripts).toHaveLength(1)
    expect(safety('/')['content-security-policy'], 'index.html has changed: write this into LOOK in server/http.ts').toContain(`'sha256-${hash('sha256', scripts[0]!, 'base64')}'`)
  })

  it('paints the browser’s frame in the colour of the page', () => {
    const tokens = read('src/styles/tokens.css'), [light, dark] = tokens.split(':root[data-theme="dark"]') as [string, string]
    const of = (css: string, name: string) => new RegExp(`--color-${name}: ([^;]+);`).exec(css)?.[1]
    expect([FRAME('studio')[1], FRAME('gallery')[1]]).toEqual([of(dark, 'stage'), of(dark, 'paper')])
    expect([of(light, 'stage'), of(light, 'paper')]).toEqual(['oklch(97% 0 0)', 'oklch(100% 0 0)']) // #f5f5f5 and white
    expect([FRAME('studio')[0], FRAME('gallery')[0]]).toEqual(['#f5f5f5', '#ffffff'])
  })

  it('has no colour in the dark but gray, one red and one blue', () => {
    const dark = read('src/styles/tokens.css').split(':root[data-theme="dark"]')[1]!
    for (const [, name, r, g, b] of dark.matchAll(/--([\w-]+): #(\w\w)(\w\w)(\w\w);/g)) {
      const v = [r!, g!, b!].map((x) => parseInt(x, 16))
      if (name !== 'color-error' && name !== 'color-focus') expect(Math.max(...v) - Math.min(...v), name).toBeLessThanOrEqual(8)
    }
  })
})

describe('a hand that is faster than the line', () => {
  /** What the script writes down of these events. */
  const heard = (events: { type: string; on?: string; [key: string]: unknown }[], consumed = false) => {
    const page: { early?: { type: string }[] | undefined } = {}, hear: Record<string, (e: object) => void> = {}
    runInNewContext(scripts[0]!, { window: page, addEventListener: (type: string, f: (e: object) => void) => { hear[type] = f }, localStorage: { getItem: () => null }, document: {} })
    if (consumed) page.early = undefined
    for (const { on = '.paper__sheet', ...e } of events) hear[e.type]!({ isPrimary: true, button: 0, target: { closest: (what: string) => (what === on ? {} : null) }, ...e })
    return page.early?.map((e) => e.type)
  }
  const down = { type: 'pointerdown' }, move = { type: 'pointermove' }, up = { type: 'pointerup' }

  it('remembers a stroke on the sheet, to its end', () => {
    expect(heard([move, down, move, { ...move, on: 'elsewhere' }, { ...up, on: 'elsewhere' }])).toEqual(['pointerdown', 'pointermove', 'pointermove', 'pointerup'])
    // with every place a browser has gathered into one event
    expect(heard([down, { ...move, getCoalescedEvents: () => [move, move, move] }])).toHaveLength(4)
  })
  it('leaves everything else alone', () => {
    expect(heard([{ ...down, on: 'button' }, move, up])).toEqual([])
    expect(heard([{ ...down, button: 2 }, { ...down, isPrimary: false }])).toEqual([])
    expect(heard([down, move], true)).toBe(undefined)
  })
})
