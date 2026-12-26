#!/usr/bin/env node
/**
 * npm run leaks   200 changes of artist, 200 drawings and 60 pictures of odd sizes must leave nothing behind.
 * Counts textures, targets and programs on the graphics chip and the memory of the page, before and after.
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import esbuild from 'esbuild'
import puppeteer from 'puppeteer-core'
import { acquire, shut } from './queue.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const bundle = await esbuild.build({ entryPoints: [path.join(root, 'tools/leaks.ts')], bundle: true, write: false, format: 'iife', target: 'es2023', logLevel: 'error' })
const release = await acquire()
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--no-first-run', '--disable-extensions'],
})
try {
  const page = await browser.newPage(), cdp = await page.createCDPSession()
  page.on('pageerror', (e) => console.error('page error:', e.message ?? e))
  await page.setContent('<!doctype html><title>leaks</title>')
  await page.addScriptTag({ content: bundle.outputFiles[0].text })
  const heap = async () => { await cdp.send('HeapProfiler.collectGarbage'); return (await page.metrics()).JSHeapUsedSize / 1e6 }
  const first = await page.evaluate(() => globalThis.leaks.start()), heap0 = await heap()
  console.log('after painting in every manner once', first, `${heap0.toFixed(1)} MB`)
  const { held, failed, ...count } = await page.evaluate((...n) => globalThis.leaks.many(...n), 200, 200, 60), heap1 = await heap()
  console.log('after 200 changes, 200 drawings, 60 pictures', held, `${heap1.toFixed(1)} MB`, count)
  const grew = Object.keys(held).filter((k) => held[k] > first[k] + 2)
  if (failed) console.log('FAILED:', failed)
  if (grew.length) console.log('GREW:', grew.join(', '))
  if (heap1 > heap0 * 1.5 + 8) console.log('GREW: memory of the page')
  if (failed || grew.length || heap1 > heap0 * 1.5 + 8) process.exitCode = 1; else console.log('Nothing left behind.')
} finally { await shut(browser) }
