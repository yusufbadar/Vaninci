/** On a slow line the page is there before its program. The browser opens a menu by itself at a press, but its place beside the button is worked out by the program: until that arrives, Settings, the shapes and the manners open at the top edge of the window, far from their button, and stay there. */
import { badLine, says, siteOf, until, wait } from './kit.mjs'

export default async (page) => {
  const slow = await badLine(siteOf(page)), out = []
  let broken = false
  /** Where an open menu lies: beside its button and inside the window, or not. */
  const look = (id) => page.evaluate((id) => {
    const menu = document.getElementById(id), a = menu.getBoundingClientRect(), b = document.querySelector(`[popovertarget="${id}"]`).getBoundingClientRect()
    if (!menu.matches(':popover-open') || !menu.checkVisibility({ visibilityProperty: true })) return 'not to be seen'
    const gap = Math.max(a.top - b.bottom, b.top - a.bottom), beside = gap > -2 && gap < 28 && a.left < b.right && b.left < a.right
    return beside && a.top >= 0 && a.bottom <= innerHeight ? 'beside its button' : `${Math.round(a.top)} px from the top, its button ${Math.round(b.top)} px`
  }, id)
  const press = (id) => page.evaluate((id) => document.querySelector(`[popovertarget="${id}"]`).click(), id)
  const judge = (what, where) => { broken ||= /px/.test(where); out.push(`${what} ${where}`) }
  slow.rule = { match: /\/assets\/.*\.js/, how: 'slow', ms: 5000 }
  await page.goto(slow.url, { waitUntil: 'domcontentloaded' })
  await wait(500)
  for (const [id, name] of [['shapes', 'shapes'], ['modes', 'manners'], ['settings', 'Settings']]) {
    await press(id)
    await wait(300)
    judge(name, await look(id))
  }
  // Settings stays open until the program is there
  await until(page, () => Object.keys(document.querySelector('.bar__gear')).some((k) => k.startsWith('__react')), 20_000)
  await wait(800)
  judge('; with the program Settings', await look('settings'))
  await page.goto('about:blank')
  slow.close()
  return says(broken, `Pressed before the program is there: ${out.join(', ').replace(', ;', ';')}.`)
}
