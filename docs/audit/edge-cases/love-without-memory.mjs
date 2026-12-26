/** The browser's memory is full or switched off. Love is counted by the server, but because it cannot be remembered here, the button jumps back and shows the browser's own error. */
import { says, siteOf, text, until, wait } from './kit.mjs'

export default async (page) => {
  const site = siteOf(page)
  await page.evaluateOnNewDocument(() => { Storage.prototype.setItem = () => { throw new DOMException("Failed to execute 'setItem' on 'Storage': Setting the value of 'vaninci:loved' exceeded the quota.", 'QuotaExceededError') } })
  const { id, loves } = (await (await fetch(`${site}/api/art`)).json()).items.at(-1)
  await page.goto(`${site}/a/${id}`, { waitUntil: 'load' })
  await until(page, () => !!document.querySelector('.piece__acts [aria-pressed]'))
  await page.click('.piece__acts [aria-pressed]')
  await wait(1500)
  const pressed = await page.evaluate(() => document.querySelector('.piece__acts [aria-pressed]').getAttribute('aria-pressed') === 'true'), note = await text(page, '.piece__note')
  const now = (await (await fetch(`${site}/api/art/${id}?x=${Date.now()}`)).json()).loves
  return says(!pressed, `Loves on the server: ${loves} before, ${now} after. The button is ${pressed ? 'pressed' : 'not pressed'}, the page says ${note ? `"${note}"` : 'nothing'}.`)
}
