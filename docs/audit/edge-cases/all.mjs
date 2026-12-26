/**
 * Runs the scripts of this folder one after the other, each in a fresh browser, and prints what they say.
 *
 *   node docs/audit/edge-cases/all.mjs http://127.0.0.1:4361/                 all of them, about 25 minutes
 *   node docs/audit/edge-cases/all.mjs http://127.0.0.1:4361/ tabs remix      those with "tabs" or "remix" in their name
 *
 * They hang paintings in the gallery, so give the server a folder of its own (see kit.mjs). Exit code 1 if anything is BROKEN.
 */
import { readdirSync } from 'node:fs'
import path from 'node:path'
import puppeteer from 'puppeteer-core'
import { acquire, shut } from '../../../tools/queue.mjs'

const [site, ...words] = process.argv.slice(2), here = import.meta.dirname, LIMIT = 150_000
if (!site) { console.error('node docs/audit/edge-cases/all.mjs http://127.0.0.1:4361/ [part of a name ...]'); process.exit(2) }
const names = readdirSync(here).filter((f) => f.endsWith('.mjs') && !['kit.mjs', 'all.mjs'].includes(f) && (!words.length || words.some((w) => f.includes(w)))).sort()
let broken = 0

for (const name of names) {
  const release = await acquire()
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
    args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--no-first-run', '--disable-extensions'],
  })
  let said
  try {
    const page = await browser.newPage()
    await page.setViewport({ width: 1440, height: 900 })
    await page.goto(site, { waitUntil: 'load' })
    const { default: run } = await import(path.join(here, name))
    let clock
    said = await Promise.race([run(page), new Promise((_, no) => { clock = setTimeout(() => no(new Error('no verdict within 150 seconds')), LIMIT) })]).finally(() => clearTimeout(clock))
  } catch (e) { said = `ERROR  ${e.message.split('\n')[0]}` }
  await shut(browser)
  release()
  if (!said.startsWith('HOLDS')) broken++
  console.log(`${name.slice(0, -4)}\n       ${said}`)
}
console.log(`\n${names.length - broken} of ${names.length} hold`)
process.exit(broken ? 1 : 0)
