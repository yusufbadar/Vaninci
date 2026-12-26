#!/usr/bin/env node
/** Makes the app icons in public/ from the mark in public/favicon.svg:  node tools/icons.mjs */
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'
import { shut } from './queue.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public')
const mark = readFileSync(path.join(root, 'favicon.svg'), 'utf8').match(/<path.*<\/svg>/s)[0].replace('</svg>', '')
// `room` is the share of the square the mark fills; phones cut maskable icons to a circle of 80%
const ICONS = [['apple-touch-icon.png', 180, 0.6], ['icon-192.png', 192, 0.52], ['icon-512.png', 512, 0.52]]

const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true })
try {
  const page = await browser.newPage()
  for (const [name, size, room] of ICONS) {
    const s = 64 / room, m = (s - 64) / 2
    await page.setViewport({ width: size, height: size })
    await page.setContent(`<body style="margin:0;background:#fff"><svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${-m} ${-m} ${s} ${s}" style="display:block;color:#111">${mark}</svg>`)
    writeFileSync(path.join(root, name), await page.screenshot({ type: 'png' }))
    console.log(name)
  }
} finally { await shut(browser) }
