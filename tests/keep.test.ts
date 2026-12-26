import { beforeEach, describe, expect, it } from 'vitest'
import { STAY } from '../src/app/reload.ts'
import { LIMITS } from '../src/engine/codec.ts'
import type { Drawing, Mark } from '../src/engine/types.ts'
import { Keeper, type Shelf } from '../src/studio/keep.ts'

/** A browser's storage, as a table that can be looked into. */
function shelf(): Shelf & { has: Map<string, string> } {
  const has = new Map<string, string>()
  return { has, getItem: (k) => has.get(k) ?? null, setItem: (k, v) => { has.set(k, v) }, removeItem: (k) => { has.delete(k) } }
}
/** A drawing of as many short lines as there are letters; the letters tell drawings apart. */
const draw = (letters: string): Drawing => ({ v: 1, marks: [...letters].map((l) => ({ t: 'pencil', c: l.charCodeAt(0), s: 6, o: 1, p: [10, 10, 0.5, 20, 20, 0.5] })) })
const say = (d: Drawing | null) => d && d.marks.map((m) => String.fromCharCode(m.c)).join('')

let all: ReturnType<typeof shelf>
beforeEach(() => { all = shelf() })

/** One tab of the browser: it keeps its paper over a reload, and loses it when it is closed. */
class Tab {
  readonly own = shelf()
  keeper = new Keeper(all, this.own)
  /** Opens the site: the paper is blank, and what was drawn before lies under it. */
  async visit() { this.keeper = new Keeper(all, this.own); return this.keeper.open() }
  /** Loads the page and puts the last drawing back on the paper, as Undo does. */
  async load() {
    this.keeper = new Keeper(all, this.own)
    const f = await this.keeper.open()
    if (f.top && !f.borrowed) this.keeper.adopt()
    return { top: say(f.top), under: f.under.map(say), from: f.from, borrowed: f.borrowed }
  }
  save(letters: string, from: string | null = null) { return this.keeper.save(draw(letters), from, false) }
  /** Somebody else's drawing arrives on this paper. */
  guest(letters: string, from: string | null = null) { this.keeper.part(); return this.keeper.save(draw(letters), from, true) }
}

describe('what a visitor drew', () => {
  it('is nothing on the first visit', async () => {
    expect(await new Tab().load()).toEqual({ top: null, under: [], from: null, borrowed: false })
  })

  it('comes back after a reload and in a new tab', async () => {
    const tab = new Tab()
    await tab.load()
    expect(await tab.save('a')).toBe(true)
    await tab.save('ab')
    expect(await tab.load()).toMatchObject({ top: 'ab', under: [] })
    expect(await new Tab().load()).toMatchObject({ top: 'ab', under: [] })
  })

  it('comes back although the page went away before it was packed', async () => {
    const tab = new Tab()
    await tab.load()
    const late = tab.save('a')
    tab.keeper.flush(draw('abc'), null, false)
    await late // must not write over the newer one
    expect(await tab.load()).toMatchObject({ top: 'abc', under: [] })
  })

  it('comes back with the guesses that were waved away', async () => {
    const tab = new Tab()
    await tab.load()
    await tab.keeper.save({ ...draw('ab'), not: ['house:0', 'sun:1'] }, null, false)
    expect((await new Keeper(all, shelf()).open()).top!.not).toEqual(['house:0', 'sun:1'])
  })

  it('comes back even if it is larger than what may be sent to others', async () => {
    const p = Array.from({ length: LIMITS.points + 10 }, (_, i) => [i % 900, (i * 7) % 700, 0.5]).flat(), tab = new Tab()
    await tab.load()
    await tab.keeper.save({ v: 1, marks: [{ t: 'pencil', c: 97, s: 6, o: 1, p }] }, null, false)
    expect(await tab.load()).toMatchObject({ top: 'a' })
  })

  it('is gone once the paper was cleared', async () => {
    const tab = new Tab()
    await tab.load()
    await tab.save('a')
    await tab.save('')
    expect(await tab.load()).toMatchObject({ top: null, under: [] })
    expect(await new Tab().load()).toMatchObject({ top: null })
  })
})

describe('a visit that begins with a blank sheet', () => {
  const plus = (d: Drawing, letters: string): Drawing => ({ ...d, marks: [...d.marks, ...draw(letters).marks] })

  it('leaves everything as it is until something is drawn', async () => {
    const tab = new Tab()
    await tab.load()
    await tab.save('old')
    for (const t of [tab, new Tab()]) {
      const before = [...all.has]
      expect(say((await t.visit()).top)).toBe('old')
      expect([...all.has]).toEqual(before)
    }
  })

  it('keeps the drawing from before under the new one, in the same tab and in another', async () => {
    const tab = new Tab()
    await tab.load()
    await tab.save('one')
    await tab.visit()
    await tab.save('t')
    await tab.save('two')
    const next = new Tab()
    await next.visit()
    await next.save('three')
    expect(await new Tab().load()).toMatchObject({ top: 'three', under: ['two', 'one'] })
    expect(await tab.load()).toMatchObject({ top: 'two', under: ['three', 'one'] })
  })

  it('goes on with the drawing from before when that is brought back, and keeps it once', async () => {
    for (const same of [true, false]) {
      all.has.clear()
      const tab = new Tab()
      await tab.load()
      await tab.save('old')
      const next = same ? tab : new Tab(), { top } = await next.visit()
      await next.keeper.save(plus(top!, '+'), null, false)
      await next.keeper.save(plus(top!, '++'), null, false)
      expect(await new Tab().load()).toMatchObject({ top: 'old++', under: [] })
    }
  })

  it('keeps both when the one from before is brought back after something new was drawn', async () => {
    const tab = new Tab()
    await tab.load()
    await tab.save('old')
    const { top } = await tab.visit()
    await tab.save('new')
    await tab.keeper.save(top!, null, false)
    await tab.keeper.save(plus(top!, '+'), null, false)
    expect(await new Tab().load()).toMatchObject({ top: 'old+', under: ['new'] })
  })

  it('gives up nothing when the new drawing is cleared', async () => {
    const tab = new Tab()
    await tab.load()
    await tab.save('old')
    await tab.visit()
    await tab.save('new')
    await tab.save('')
    expect(await new Tab().load()).toMatchObject({ top: 'old', under: [] })
  })

  it('goes on in the middle when the site itself loaded its page again, once', async () => {
    const tab = new Tab()
    await tab.load()
    await tab.save('old')
    expect((await tab.visit()).stays).toBe(false)
    tab.own.setItem(STAY, '1')
    expect(await tab.visit()).toMatchObject({ stays: true })
    expect((await tab.visit()).stays).toBe(false)
  })
})

describe('a friend’s drawing', () => {
  it('lies on this paper only, as long as nobody changes it', async () => {
    const tab = new Tab()
    await tab.load()
    await tab.save('mine')
    await tab.guest('friend')
    expect(await tab.load()).toEqual({ top: 'friend', under: ['mine'], from: null, borrowed: true })
    expect(await new Tab().load()).toMatchObject({ top: 'mine', under: [] })
  })

  it('takes the place of the visitor’s own when it is changed, and that waits under it', async () => {
    const tab = new Tab()
    await tab.load()
    await tab.save('mine')
    await tab.guest('friend', 'piece1')
    await tab.save('friend+', 'piece1')
    await tab.save('friend++', 'piece1')
    expect(await tab.load()).toEqual({ top: 'friend++', under: ['mine'], from: 'piece1', borrowed: false })
    expect(await new Tab().load()).toEqual({ top: 'friend++', under: ['mine'], from: 'piece1', borrowed: false })
  })

  it('changes places with the one under it when Undo goes back', async () => {
    const tab = new Tab()
    await tab.load()
    await tab.save('mine')
    await tab.guest('friend')
    await tab.save('friend+')
    await tab.save('mine')
    expect(await new Tab().load()).toMatchObject({ top: 'mine', under: ['friend+'] })
  })

  it('leaves everything as it was when Undo goes back before it was changed', async () => {
    const tab = new Tab()
    await tab.load()
    await tab.save('mine')
    await tab.guest('friend')
    await tab.save('mine')
    expect(await new Tab().load()).toMatchObject({ top: 'mine', under: [] })
  })

  it('gives the visitor’s own back when its paper is cleared', async () => {
    const tab = new Tab()
    await tab.load()
    await tab.save('mine')
    await tab.guest('friend')
    await tab.save('friend+')
    await tab.save('')
    expect(await new Tab().load()).toMatchObject({ top: 'mine', under: [] })
    // and only once: whoever clears that one too has a blank paper
    const next = new Tab()
    await next.load()
    await next.save('')
    expect(await new Tab().load()).toMatchObject({ top: null, under: [] })
  })

  it('still counts as somebody else’s after a second reload', async () => {
    const tab = new Tab()
    await tab.load()
    await tab.save('mine')
    await tab.guest('friend', 'piece1')
    await tab.load()
    expect(await tab.load()).toEqual({ top: 'friend', under: ['mine'], from: 'piece1', borrowed: true })
    await tab.save('friend+', 'piece1')
    expect(await new Tab().load()).toMatchObject({ top: 'friend+', under: ['mine'] })
  })
})

describe('a drawing from before', () => {
  const plus = (d: Drawing, letters: string): Drawing => ({ ...d, marks: [...d.marks, ...draw(letters).marks] })

  it('stays there when Undo and Redo go back and forth before the first change', async () => {
    const tab = new Tab(), mine = draw('mine'), friend = draw('friend')
    await tab.load()
    await tab.keeper.save(mine, null, false)
    tab.keeper.part(friend.marks)
    await tab.keeper.save(friend, null, true)
    await tab.keeper.save(mine, null, false)
    await tab.keeper.save(friend, null, true)
    await tab.keeper.save(plus(friend, '+'), null, false)
    expect(await new Tab().load()).toMatchObject({ top: 'friend+', under: ['mine'] })
  })

  it('is not pushed away by strokes on a friend’s drawing that are taken back', async () => {
    const tab = new Tab(), friend = draw('friend')
    await tab.load()
    await tab.save('mine')
    tab.keeper.part(friend.marks)
    for (const l of 'abcdef') { await tab.keeper.save(friend, null, true); await tab.keeper.save(plus(friend, l), null, false) }
    expect(await new Tab().load()).toMatchObject({ top: 'friendf', under: ['mine'] })
  })

  it('is not pushed away by two tabs that take turns', async () => {
    const one = new Tab(), two = new Tab()
    await one.load()
    await one.save('old')
    await one.guest('friend')
    await one.save('friend+')
    await two.load()
    for (const l of 'abcdef') { await two.save(`two${l}`); await one.save(`one${l}`) }
    expect(await new Tab().load()).toMatchObject({ top: 'onef', under: ['twof', 'old'] })
    // and a reload in between changes nothing
    expect(await two.load()).toMatchObject({ top: 'twof', under: ['onef', 'old'] })
    await two.save('two!')
    expect(await new Tab().load()).toMatchObject({ top: 'two!', under: ['onef', 'old'] })
  })

  it('from a version of the site that gave no names is kept like any other', async () => {
    const before = new Tab()
    await before.load()
    await before.save('old')
    const old = all.getItem('vaninci:drawing')!
    await before.save('mine')
    all.has.delete('vaninci:which')
    all.setItem('vaninci:under', old)
    const tab = new Tab()
    expect(await tab.load()).toMatchObject({ top: 'mine', under: ['old'] })
    await tab.save('mine+')
    await tab.guest('friend')
    await tab.save('friend+')
    expect(await new Tab().load()).toMatchObject({ top: 'friend+', under: ['mine+', 'old'] })
  })
})

describe('several drawings, one after the other', () => {
  /** A guest's drawing arrives and gets a stroke more. */
  const change = async (tab: Tab, letters: string) => { await tab.guest(letters); await tab.save(`${letters}+`) }

  it('all wait under the last one', async () => {
    const tab = new Tab()
    await tab.load()
    await tab.save('mine')
    await change(tab, 'one')
    await change(tab, 'two')
    expect(await new Tab().load()).toMatchObject({ top: 'two+', under: ['one+', 'mine'] })
  })

  it('stay complete when Undo goes back to the first', async () => {
    const tab = new Tab()
    await tab.load()
    await tab.save('mine')
    await change(tab, 'one')
    await change(tab, 'two')
    await tab.save('one+')
    expect(await new Tab().load()).toMatchObject({ top: 'one+', under: ['two+', 'mine'] })
    await tab.save('mine')
    expect(await new Tab().load()).toMatchObject({ top: 'mine', under: ['one+', 'two+'] })
  })

  it('are kept up to a handful, and the oldest goes first', async () => {
    const tab = new Tab()
    await tab.load()
    await tab.save('mine')
    for (const l of ['b', 'c', 'd', 'e', 'f']) await change(tab, l)
    expect(await new Tab().load()).toMatchObject({ top: 'f+', under: ['e+', 'd+', 'c+', 'b+'] })
  })

  it('come back one by one as the paper is cleared', async () => {
    const tab = new Tab()
    await tab.load()
    await tab.save('mine')
    await change(tab, 'one')
    await change(tab, 'two')
    await tab.save('')
    const next = new Tab()
    expect(await next.load()).toMatchObject({ top: 'one+', under: ['mine'] })
    await next.save('')
    expect(await new Tab().load()).toMatchObject({ top: 'mine', under: [] })
  })

  it('are recognised although one was written down in a hurry', async () => {
    const tab = new Tab()
    await tab.load()
    tab.keeper.flush(draw('mine'), null, false)
    const next = new Tab()
    expect(await next.load()).toMatchObject({ top: 'mine', under: [] })
    await change(next, 'friend')
    await next.save('mine')
    expect(await new Tab().load()).toMatchObject({ top: 'mine', under: ['friend+'] })
  })

  it('never write over what only a newer version of the site can read', async () => {
    const tab = new Tab()
    await tab.load()
    await tab.save('mine')
    const older = all.getItem('vaninci:drawing')!
    all.has.clear()
    all.setItem('vaninci:drawing', '_newer')
    all.setItem('vaninci:under', older)
    const next = new Tab()
    expect(await next.load()).toMatchObject({ top: 'mine', under: [] })
    await next.save('mine+')
    await change(next, 'friend')
    expect(all.getItem('vaninci:under')).toContain('_newer')
    expect(await new Tab().load()).toMatchObject({ top: 'friend+', under: ['mine+'] })
  })

  it('lose the oldest where there is no room for all', async () => {
    const tab = new Tab(), set = all.setItem
    all.setItem = (k, v) => { if (k === 'vaninci:under' && v.split(' ').length > 1) throw new DOMException('no', 'QuotaExceededError'); set(k, v) }
    await tab.load()
    await tab.save('mine')
    await change(tab, 'one')
    await change(tab, 'two')
    expect(await new Tab().load()).toMatchObject({ top: 'two+', under: ['one+'] })
  })
})

describe('two tabs', () => {
  it('do not write over each other', async () => {
    const one = new Tab(), two = new Tab()
    await one.load()
    await one.save('a')
    await two.load()
    await two.save('ab')
    await one.save('ac')
    expect(await new Tab().load()).toMatchObject({ top: 'ac', under: ['ab'] })
    expect(await two.load()).toMatchObject({ top: 'ab', under: ['ac'] })
    expect(await one.load()).toMatchObject({ top: 'ac', under: ['ab'] })
  })

  it('keep what the newer one drew on, also when the older one takes everything back and brings it again', async () => {
    const older = new Tab(), newer = new Tab(), d = draw('ab'), put = (marks: Mark[]) => older.keeper.save({ ...d, marks }, null, false)
    await older.load()
    await put(d.marks)
    await newer.load()
    await newer.save('abcd')
    await put([])
    await put(d.marks)
    const { top, under } = await new Tab().load()
    expect([top, ...under]).toEqual(['ab', 'abcd'])
  })

  it('both start empty and both are kept', async () => {
    const one = new Tab(), two = new Tab()
    await one.load()
    await two.load()
    await one.save('one')
    await two.save('two')
    await two.save('two+')
    expect(await new Tab().load()).toMatchObject({ top: 'two+', under: ['one'] })
  })

  it('that start the same drawing twice keep it once', async () => {
    const one = new Tab(), two = new Tab()
    await one.load()
    await one.save('a')
    await two.load()
    await two.save('a')
    expect(await new Tab().load()).toMatchObject({ top: 'a', under: [] })
  })
})

describe('storage that misbehaves', () => {
  it('holding rubbish is as good as empty', async () => {
    for (const rubbish of ['', '.', 'null', '{"v":1}', '.AAAA', '\u0000', 'x'.repeat(1e5)]) {
      all.has.clear()
      for (const k of ['vaninci:drawing', 'vaninci:under', 'vaninci:which']) all.has.set(k, rubbish)
      const tab = new Tab()
      tab.own.has.set('vaninci:drawing', rubbish)
      expect(await tab.load()).toMatchObject({ top: null, under: [] })
      await tab.save('a')
      expect(await tab.load()).toMatchObject({ top: 'a' })
    }
  })

  it('with rubbish on this paper still gives the drawing kept elsewhere', async () => {
    await new Tab().save('a')
    const tab = new Tab()
    tab.own.has.set('vaninci:drawing', 'rubbish')
    expect(await tab.load()).toMatchObject({ top: 'a' })
  })

  it('says so when the drawing finds no room, although its name still does', async () => {
    const tab = new Tab(), set = all.setItem
    all.setItem = (k, v) => { if (v.length > 40) throw new DOMException('no', 'QuotaExceededError'); set(k, v) }
    await tab.load()
    expect(await tab.save('a')).toBe(true)
    expect(await tab.save('abcdefghijklmnopqrstuvwxyz'.repeat(3))).toBe(false)
    // and when there is room again, the older one is not taken for another drawing
    all.setItem = set
    expect(await tab.save('ab')).toBe(true)
    expect(await new Tab().load()).toMatchObject({ top: 'ab', under: [] })
  })

  it('that is full or forbidden never throws', async () => {
    const no = (): never => { throw new DOMException('no', 'QuotaExceededError') }, keeper = new Keeper({ getItem: no, setItem: no, removeItem: no }, { getItem: no, setItem: no, removeItem: no })
    expect(await keeper.open()).toMatchObject({ top: null })
    expect(await keeper.save(draw('a'), null, false)).toBe(false)
    keeper.flush(draw('a'), null, true)
  })
})
