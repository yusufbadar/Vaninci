#!/usr/bin/env node
/**
 * Draws on the real board in a real browser, with a real mouse, fingers, pen and keys, and checks what happened.
 *
 *   node tools/board-check.mjs                 everything
 *   node tools/board-check.mjs play input      only these (see `checks` at the end)
 *   options: --dpr 1  --out FOLDER for the pictures
 *
 * Shares the browser slots of tools/shot.mjs, so that the machine never runs more than two.
 */
import { mkdirSync } from 'node:fs'
import http from 'node:http'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import esbuild from 'esbuild'
import puppeteer from 'puppeteer-core'
import { acquire, shut } from './queue.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2), opt = (name, or) => { const i = args.indexOf(`--${name}`); return i < 0 ? or : args.splice(i, 2)[1] }
const dpr = Number(opt('dpr', 2)), out = path.resolve(opt('out', path.join(tmpdir(), 'vaninci-board')))
mkdirSync(out, { recursive: true })

/* ------------------------------------------------------------------ the page: one board, and a record of all it says */

const LEFT = 20, TOP = 20, K = 0.8 // where the paper lies, and css pixels per board unit
const inside = `
import './src/styles/tokens.css'
import { decode, encode, LIMITS } from './src/engine/codec.ts'
import { Board, paintMarks } from './src/studio/board.ts'
Object.assign(window, { paintMarks, Board, LIMITS, shared: (marks) => decode(encode({ v: 1, marks })).marks })
window.fresh = (settings = {}) => {
  window.board?.dispose()
  const log = window.log = []
  window.board = new Board(document.querySelector('#host'), { tool: 'pen', color: 0x111111, size: 6, opacity: 1, mirror: false, ...settings }, {
    live: (m, mirror) => { log.push({ on: 'live', t: m?.t ?? null, p: m?.p.slice(), mirror }) },
    more: (p) => log.push({ on: 'more', p: [...p] }),
    drag: (x, y) => log.push({ on: 'drag', x, y }),
    change: (marks, why) => log.push({ on: 'change', why, n: marks.length }),
    history: (can) => { window.can = can },
    pick: (color) => log.push({ on: 'pick', color }),
  })
}
/** Until a board has drawn all it was given. */
window.idle = async (b = window.board) => { do await window.drawn(); while (b.paper.job) }
/** The paper as it was at the very moment the pen was lifted. */
addEventListener('pointerup', () => { if (window.board?.busy) window.before = window.pixels() }, true)
window.drawn = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
/** Waits until everything drawn so far is really there. */
window.flush = () => { const c = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true }); c.drawImage(document.querySelector('.ink__view'), 0, 0, 1, 1); c.getImageData(0, 0, 1, 1) }
window.pixels = (host = document) => { const v = host.querySelector('.ink__view'), c = new OffscreenCanvas(v.width, v.height).getContext('2d', { willReadFrequently: true }); c.drawImage(v, 0, 0); return c.getImageData(0, 0, v.width, v.height) }
/** A busy drawing: so many marks of every kind, always the same ones. */
window.crowd = (n, seed = 1) => {
  const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }, colors = [0x111111, 0xd8362a, 0x2a62d8, 0x1f8a4c, 0xe0901e, 0x8a5cf6]
  return Array.from({ length: n }, (_, i) => {
    const kind = r(), t = i % 150 === 149 ? 'fill' : kind < 0.45 ? 'pencil' : kind < 0.65 ? 'pen' : kind < 0.75 ? 'brush' : kind < 0.82 ? 'marker' : kind < 0.88 ? 'spray' : kind < 0.93 ? 'eraser' : ['line', 'rect', 'ellipse', 'triangle', 'star'][i % 5]
    const s = { pencil: 3 + r() * 5, pen: 3 + r() * 8, brush: 14 + r() * 40, marker: 20 + r() * 20, spray: 40 + r() * 40, eraser: 20 + r() * 30 }[t] ?? 4
    let x = 40 + r() * 920, y = 40 + r() * 720, a = r() * 6.28, turn = (r() - 0.5) * 0.7
    const p = [], points = t === 'fill' ? 1 : ['line', 'rect', 'ellipse', 'triangle', 'star'].includes(t) ? 2 : 8 + Math.floor(r() * 24), step = points === 2 ? 80 : 6 + r() * 10
    for (let j = 0; j < points; j++) { p.push(Math.round(x * 4) / 4, Math.round(y * 4) / 4, t === 'pencil' || t === 'pen' || t === 'brush' ? Math.round((0.3 + 0.4 * r()) * 63) / 63 : 0.5); a += turn + (r() - 0.5) * 0.3; x += Math.cos(a) * step; y += Math.sin(a) * step }
    return { t, c: colors[Math.floor(r() * 6)], s: Math.round(s * 2) / 2, o: t === 'marker' ? 0.6 : t === 'spray' ? 0.8 : 1, p }
  })
}
/** What a board that never did anything else shows for the same marks. */
window.ideal = async (marks, width = 800) => {
  const host = document.createElement('div')
  host.style.cssText = 'position:absolute;left:0;top:1000px;width:' + width + 'px;height:' + width * 0.8 + 'px'
  document.body.append(host)
  const b = new Board(host, { tool: 'pen', color: 0, size: 3, opacity: 1, mirror: false })
  b.load([...marks], { undoable: false })
  await window.idle(b)
  const out = window.pixels(host)
  b.dispose()
  host.remove()
  return out
}
window.differ = (a, b, more = 0) => { let n = 0; for (let i = 0; i < a.data.length; i += 4) if (Math.max(Math.abs(a.data[i] - b.data[i]), Math.abs(a.data[i + 1] - b.data[i + 1]), Math.abs(a.data[i + 2] - b.data[i + 2])) > more) n++; return n }
/** The same for blocks of four by four. The graphics chip smooths a lone edge pixel now one way, now another; a fault is never that small. */
window.wrong = (a, b, more = 8) => {
  let n = 0
  if (a.width !== b.width || a.height !== b.height) throw new Error('pictures of different sizes: ' + [a.width, a.height, b.width, b.height])
  for (let y = 0; y + 4 <= a.height; y += 4) for (let x = 0; x + 4 <= a.width; x += 4) {
    let worst = 0
    for (let c = 0; c < 3; c++) { let d = 0; for (let v = 0; v < 4; v++) for (let u = 0; u < 4; u++) { const i = ((y + v) * a.width + x + u) * 4 + c; d += a.data[i] - b.data[i] } worst = Math.max(worst, Math.abs(d) / 16) }
    if (worst > more) n++
  }
  return n
}
`
async function serve() {
  const built = await esbuild.build({ stdin: { contents: inside, resolveDir: root, loader: 'ts' }, bundle: true, write: false, outdir: '/built', format: 'iife', target: 'es2023', logLevel: 'warning' })
  const text = (end) => built.outputFiles.find((f) => f.path.endsWith(end))?.text ?? ''
  const html = `<!doctype html><meta charset="utf-8"><title>board</title><style>body{margin:0;background:var(--color-stage);height:2000px}#host{position:absolute;left:${LEFT}px;top:${TOP}px;width:800px;height:640px;border-radius:12px;overflow:clip;container-type:inline-size}${text('.css')}</style><div id="host"></div><script>${text('.js').replaceAll('</script', '<\\/script')}</script>`
  // pointerrawupdate exists only on pages from a server
  const server = http.createServer((_, r) => { r.setHeader('content-type', 'text/html'); r.end(html) }).listen(0, '127.0.0.1')
  await new Promise((r) => server.once('listening', r))
  return server
}

/* ------------------------------------------------------------------ hands */

const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const at = (x, y) => ({ x: LEFT + x * K, y: TOP + y * K })
function hands(page, cdp) {
  // a mouse and a pen report whether their button is held, also while they only hover
  const held = { mouse: 0, pen: 0 }, bits = { Alt: 1, Shift: 8 }
  let modifiers = 0
  const press = (who, type, x, y, force) => {
    if (type !== 'mouseMoved') held[who] = type === 'mousePressed' ? 1 : 0
    return cdp.send('Input.dispatchMouseEvent', { type, ...at(x, y), button: type === 'mouseMoved' && !held[who] ? 'none' : 'left', buttons: held[who], clickCount: type === 'mouseMoved' ? 0 : 1, pointerType: who, modifiers, ...(force === undefined ? {} : { force }) })
  }
  const touch = (type, ...points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, id = 0, r = 8]) => ({ ...at(x, y), id, radiusX: r, radiusY: r, force: 0.5 })) })
  return {
    mouse: { down: (x, y) => press('mouse', 'mousePressed', x, y), move: (x, y) => press('mouse', 'mouseMoved', x, y), up: (x, y) => press('mouse', 'mouseReleased', x, y) },
    pen: { down: (x, y, force = 0.5) => press('pen', 'mousePressed', x, y, force), move: (x, y, force = held.pen ? 0.5 : 0) => press('pen', 'mouseMoved', x, y, force), up: (x, y) => press('pen', 'mouseReleased', x, y, 0) },
    touch: { down: (x, y) => touch('touchStart', [x, y]), move: (x, y) => touch('touchMove', [x, y]), up: () => touch('touchEnd') },
    touches: touch,
    key: (k) => page.keyboard.press(k),
    hold: (k) => { modifiers |= bits[k]; return page.keyboard.down(k) },
    release: (k) => { modifiers &= ~bits[k]; return page.keyboard.up(k) },
  }
}
const line = (ax, ay, bx, by, n = 12) => Array.from({ length: n + 1 }, (_, i) => [ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n])
async function stroke(hand, pts, gap = 0) {
  await hand.down(...pts[0])
  for (const p of pts.slice(1)) { await hand.move(...p); if (gap) await wait(gap) }
  await hand.up(...pts[pts.length - 1])
}

/* ------------------------------------------------------------------ the checks */

const results = []
const check = (what, ok, seen = '') => { results.push(ok); console.log(`${ok ? '  ok  ' : ' FAIL '} ${what}${ok && !seen ? '' : seen === '' ? '' : `  (${typeof seen === 'string' ? seen : JSON.stringify(seen)})`}`) }

const PIECE = [
  { t: 'pen', c: 0x1f3f9e, s: 6, o: 1, p: line(100, 100, 900, 700, 40).flatMap(([x, y], i) => [x, y + Math.sin(i / 4) * 60, 0.5]) },
  { t: 'ellipse', c: 0xc2261c, s: 6, o: 1, p: [300, 200, 0.5, 700, 600, 0.5] },
  { t: 'spray', c: 0x1f8a4c, s: 60, o: 0.8, p: Array.from({ length: 40 }, () => [200, 600, 0.5]).flat() },
  { t: 'fill', c: 0xffe9a8, s: 1, o: 1, p: [500, 400, 0.5] },
]

const checks = {
  /** A drawing that draws itself once more, as on a page of the gallery. */
  async play({ page }) {
    const all = await page.evaluate(async (marks) => {
      window.fresh()
      const said = await window.board.play(marks, { speed: 4 }), on = window.log.map((l) => (l.on === 'change' ? l.why : l.on)).filter((l, i, a) => l !== a[i - 1]).join(' ')
      await window.idle()
      return { said, n: window.board.marks.length, wrong: window.wrong(window.pixels(), await window.ideal(marks)), undo: window.board.undo(), on }
    }, PIECE)
    check('it is all there in the end, the painter heard of every stroke, and Undo knows nothing of it', all.said === 'done' && all.n === PIECE.length && !all.wrong && !all.undo && all.on === 'load live more draw live drag draw live more draw live draw', all)

    const stops = []
    for (const after of [60, 300, 700, 1100, 1700]) stops.push(await page.evaluate(async (marks, after) => {
      window.fresh()
      const stop = new AbortController(), playing = window.board.play(marks, { speed: 0.8, signal: stop.signal })
      await new Promise((r) => setTimeout(r, after))
      stop.abort()
      const said = await playing
      window.board.load(marks, { undoable: false })
      await window.idle()
      return { after, said, n: window.board.marks.length, wrong: window.wrong(window.pixels(), await window.ideal(marks)) }
    }, PIECE, after))
    check('it can be stopped at any moment, and then the whole drawing lies there', stops.every((s) => s.said === 'stopped' && s.n === PIECE.length && !s.wrong), stops)

    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
    const calm = await page.evaluate(async (marks) => {
      window.fresh()
      const said = await Promise.race([window.board.play(marks), new Promise((r) => setTimeout(r, 200, 'still playing'))])
      await window.idle()
      return { said, n: window.board.marks.length, wrong: window.wrong(window.pixels(), await window.ideal(marks)) }
    }, PIECE)
    await page.emulateMediaFeatures([])
    check('who wants less motion sees the end at once', calm.said === 'done' && calm.n === PIECE.length && !calm.wrong, calm)

    // somebody looks at another tab for a second
    const far = () => page.evaluate(() => ({ n: window.board.marks.length, points: window.log.filter((l) => l.on === 'more').length, hidden: document.hidden }))
    await page.evaluate((marks) => { window.fresh(); window.playing = window.board.play(marks) }, PIECE)
    await wait(500)
    const other = await page.browser().newPage()
    await other.bringToFront()
    await wait(100)
    const left = await far()
    await wait(1200)
    const still = await far()
    await page.bringToFront()
    await other.close()
    const back = await page.evaluate(async () => { await window.drawn(); return window.log.filter((l) => l.on === 'more').length })
    // it may just have been between two strokes
    await page.waitForFunction((back) => window.log.filter((l) => l.on === 'more').length > back, { timeout: 5000, polling: 50 }, back).catch(() => {})
    const on = await far()
    check('it waits while nobody can see it, and goes on where it was', left.hidden && still.points === left.points && still.n === left.n && back - still.points < 12 && on.points > back, { left, still, back, on })
  },
  /** Mouse, fingers, pen and keys, and everything that can come between a hand and its stroke. */
  async input({ page, hand, shot }) {
    const { mouse, pen, touch, touches, key, hold, release } = hand
    const fresh = (settings = {}) => page.evaluate((s) => { window.fresh(s); window.empty = window.pixels() }, settings)
    const now = () => page.evaluate(() => { const { board, log } = window, m = board.marks; return { n: m.length, busy: board.busy, ink: window.differ(window.pixels(), window.empty, 8), first: m[0]?.p.slice(0, 3), last: m.at(-1)?.p.slice(-3), box: m.length ? [0, 1].map((d) => [Math.min(...m.at(-1).p.filter((_, i) => i % 3 === d)), Math.max(...m.at(-1).p.filter((_, i) => i % 3 === d))]).flat() : null, on: log.map((l) => l.on === 'live' ? (l.t ? 'live' : 'gone') : l.on === 'change' ? l.why : l.on).filter((v, i, a) => v !== a[i - 1]).join(' '), t: m.map((x) => x.t).join() } })
    const near = (p, x, y, d = 1.5) => !!p && Math.hypot(p[0] - x, p[1] - y) < d

    await fresh()
    await stroke(mouse, line(200, 200, 600, 420))
    let seen = await now()
    check('a stroke of the mouse: one mark, from where it began to where it ended', seen.n === 1 && near(seen.first, 200, 200) && near(seen.last, 600, 420) && seen.on === 'live more draw gone' && seen.ink > 500, seen)

    await fresh()
    await page.evaluate(() => { window.late = []; addEventListener('pointermove', (e) => { const c = new OffscreenCanvas(1, 1).getContext('2d'), v = document.querySelector('.ink__view'), r = v.getBoundingClientRect(), q = v.width / r.width; c.drawImage(v, (e.clientX - r.left) * q, (e.clientY - r.top) * q, 1, 1, 0, 0, 1, 1); window.late.push(c.getImageData(0, 0, 1, 1).data[0]) }) })
    for (const who of [mouse, pen, touch]) await stroke(who, line(200, 200, 700, 500, 16))
    const late = await page.evaluate(() => window.late.filter((v) => v > 128).length + ' of ' + window.late.length)
    check('ink lies under the pointer by the time its own event has been handled', late.startsWith('0 of ') && late !== '0 of 0', `${late} events without`)

    // the painter hears of every movement once, and of most of them before the event of the frame
    const told = {}
    for (const [who, by] of [['mouse', mouse], ['pen', pen], ['touch', touch]]) {
      await fresh()
      await page.evaluate(() => { window.early = 0; const { push } = window.log; window.log.push = function (l) { if (l.on === 'more' && window.event?.type === 'pointerrawupdate') window.early++; return push.call(this, l) } })
      await stroke(by, line(200, 200, 700, 500, 25))
      told[who] = await page.evaluate(() => { const x = window.log.filter((l) => l.on === 'more').flatMap((l) => l.p.filter((_, i) => i % 3 === 0)); return { points: x.length, onward: x.every((v, i) => !i || v > x[i - 1]), last: Math.round(x.at(-1)), early: window.early } })
    }
    check('the painter hears of every movement once, and before the event of the frame', Object.values(told).every((t) => t.onward && t.last === 700 && t.points >= 20 && t.early >= t.points * 0.8), told)

    // a quick mouse, or a slow page: many points arrive in one event
    const gaps = {}
    for (const tool of ['pencil', 'pen', 'brush', 'marker', 'eraser']) {
      gaps[tool] = await page.evaluate(async (tool) => {
        window.fresh({ tool, size: 24, opacity: tool === 'marker' ? 0.6 : 1 })
        const root = document.querySelector('.ink'), ev = (type, t, more = []) => { const at = (t) => ({ clientX: 60 + t * 640, clientY: 330 + Math.sin(t * 9) * 200 }), one = (t, type) => new PointerEvent(type, { ...at(t), pointerId: 1, pointerType: 'mouse', buttons: type === 'pointerup' ? 0 : 1, button: type === 'pointermove' ? -1 : 0, bubbles: true, isPrimary: true, coalescedEvents: more.map((t) => new PointerEvent('pointermove', { ...at(t), pointerId: 1, pointerType: 'mouse', buttons: 1 })) }); return one(t, type) }
        if (tool === 'eraser') window.board.load([{ t: 'marker', c: 0x2a62d8, s: 400, o: 1, p: [100, 400, 0.5, 900, 400, 0.5] }])
        root.dispatchEvent(ev('pointerdown', 0))
        for (let i = 0; i < 6; i++) { await new Promise((r) => setTimeout(r, 30)); root.dispatchEvent(ev('pointermove', (i + 1) / 6, Array.from({ length: 24 }, (_, j) => (i + (j + 1) / 24) / 6))) }
        const live = window.pixels()
        // a hand that rests before it lifts, or the line would run out thin
        await new Promise((r) => setTimeout(r, 90))
        dispatchEvent(ev('pointerup', 1))
        await window.idle()
        const ideal = await window.ideal(window.board.marks)
        return [window.wrong(live, ideal, 48), window.wrong(window.pixels(), ideal, 24)]
      }, tool)
    }
    check('many points in one event leave no gap, neither under the pen nor afterwards', Object.values(gaps).every(([live, after]) => !after && live < 6), gaps)

    // the wet ink runs a little ahead of a finger, and comes back when the finger rests or lifts
    await fresh()
    const reach = () => page.evaluate(() => { const a = window.pixels(); let x = a.width - 1; while (x > 0) { let ink = false; for (let y = 0; y < a.height; y++) if (a.data[(y * a.width + x) * 4] < 200) { ink = true; break } if (ink) break; x-- } return x / a.width * 1000 })
    await page.evaluate(() => { window.furthest = 0; addEventListener('pointermove', () => { const a = window.pixels(); let x = a.width - 1; const y = Math.round(a.height * 0.375); while (x > 0 && a.data[(y * a.width + x) * 4] > 200) x--; window.furthest = Math.max(window.furthest, x / a.width * 1000 - 600) }) })
    await touch.down(200, 300)
    for (let i = 1; i <= 20; i++) await touch.move(200 + i * 20, 300)
    await wait(200)
    const rests = await reach(), furthest = await page.evaluate(() => window.furthest)
    await touch.up()
    await page.evaluate(() => window.idle())
    seen = await now()
    check('the wet ink runs a little ahead of a finger, and comes back when it rests or lifts', furthest > 3 && furthest < 26 && Math.abs(rests - 603) < 2.5 && Math.abs(await reach() - 603) < 2.5 && near(seen.last, 600, 300, 0.6), { furthest, rests, last: seen.last })

    await fresh()
    await touches('touchStart', [300, 300, 1]); await touches('touchMove', [304, 302, 1])
    const scratch = await now()
    await touches('touchStart', [304, 302, 1], [500, 320, 2]); await touches('touchMove', [330, 340, 1], [520, 360, 2]); await touches('touchEnd')
    seen = await now()
    check('a second finger straight away: the scratch is gone', scratch.busy && scratch.ink > 0 && seen.n === 0 && seen.ink === 0 && !seen.busy && seen.on === 'live more gone', { scratch: scratch.ink, ...seen })
    await stroke(touch, line(200, 500, 500, 560))
    seen = await now()
    check('and the next finger draws again', seen.n === 1 && near(seen.last, 500, 560), seen)

    await fresh()
    await touches('touchStart', [200, 300, 1])
    for (const [x, y] of line(200, 300, 420, 300, 20)) { await touches('touchMove', [x, y, 1]); await wait(16) }
    await touches('touchStart', [420, 300, 1], [600, 500, 2]); await touches('touchMove', [500, 300, 1], [640, 540, 2]); await touches('touchEnd', [600, 500, 2]); await touches('touchEnd')
    seen = await now()
    check('a second finger later on does no harm to the stroke', seen.n === 1 && seen.box[3] < 310, seen)

    await fresh()
    await stroke(pen, line(200, 200, 500, 200))
    await stroke(touch, line(200, 600, 500, 600))
    seen = await now()
    check('after a pen, a hand on the glass draws nothing', seen.n === 1 && seen.box[3] < 210, seen)

    await fresh()
    await touches('touchStart', [700, 600, 1, 30]); await touches('touchMove', [704, 603, 1, 30])
    await pen.down(300, 300, 0.4)
    for (const [x, y] of line(300, 300, 500, 380).slice(1)) await pen.move(x, y, 0.6)
    await pen.up(500, 380); await touches('touchEnd')
    seen = await now()
    check('a palm that lands before the pen does: only the pen has drawn', seen.n === 1 && near(seen.first, 300, 300) && near(seen.last, 500, 380) && seen.box[1] < 510, seen)

    const wide = async (weights) => { await fresh({ tool: 'pen', size: 20 }); await pen.down(200, 300, weights[0]); for (const [i, [x, y]] of line(200, 300, 700, 300, 30).entries()) await pen.move(x, y, weights[Math.min(weights.length - 1, i)]); await pen.up(700, 300); return page.evaluate(() => window.board.marks[0].p.filter((_, i) => i % 3 === 2)) }
    const soft = await wide([0, 0.03, 0.08, 0.1]), hard = await wide([0, 0.3, 0.8, 0.95])
    check('the weight of a pen counts, also when its first contact has none', soft[0] < 0.2 && Math.max(...soft) < 0.4 && Math.max(...hard) > 0.85, { soft: Math.max(...soft).toFixed(2), hard: Math.max(...hard).toFixed(2) })

    await fresh()
    await mouse.down(200, 200)
    for (const [x, y] of [...line(200, 200, -120, 300), ...line(-120, 300, 500, 400)]) await mouse.move(x, y)
    seen = await now()
    const outside = seen.busy
    await mouse.up(500, 400)
    seen = await now()
    check('off the paper and back is one stroke', outside && seen.n === 1 && seen.box[0] < -100 && near(seen.last, 500, 400), seen)

    await fresh()
    await mouse.down(200, 200); await mouse.move(300, 260); await mouse.move(380, 300); await key('Escape')
    const escaped = await now()
    await mouse.move(500, 500); await mouse.up(500, 500)
    seen = await now()
    check('Escape takes the stroke back, and the rest of that movement draws nothing', escaped.n === 0 && !escaped.busy && escaped.ink === 0 && seen.n === 0 && seen.ink === 0, seen)

    await fresh()
    await page.mouse.move(20 + 300 * K, 20 + 300 * K); await page.mouse.down({ button: 'right' }); await page.mouse.move(20 + 500 * K, 20 + 300 * K); await page.mouse.up({ button: 'right' })
    seen = await now()
    check('the right button draws nothing', seen.n === 0 && seen.ink === 0, seen)

    await fresh()
    await mouse.down(200, 200); await mouse.move(300, 260); await mouse.move(400, 260)
    await page.evaluate(() => dispatchEvent(new Event('blur')))
    const left = await now()
    await mouse.move(600, 600); await mouse.up(600, 600)
    seen = await now()
    check('losing the window ends the stroke where it was', left.n === 1 && !left.busy && seen.n === 1 && near(seen.last, 400, 260), seen)

    const cancel = async (ms, most) => {
      for (let tries = 0; tries < 9; tries++) {
        await fresh()
        const began = performance.now()
        await touch.down(200, 200)
        for (const [x, y] of line(200, 200, 200 + ms / 4, 220, 6).slice(1)) { await touch.move(x, y); await wait(ms / 6) }
        await touches('touchCancel')
        // on a busy machine even this takes its time
        if (performance.now() - began < most) return now()
      }
      return null
    }
    const early = await cancel(20, 200), later = await cancel(500, Infinity)
    check('a pointer the browser takes away: early on nothing happened, later the stroke stays', (!early || (early.n === 0 && early.ink === 0)) && later.n === 1, { early: early?.n ?? 'cannot tell on so slow a machine', later: later.n })

    // shapes, Shift
    await fresh({ tool: 'rect' })
    await mouse.down(200, 200); await mouse.move(500, 300); await hold('Shift')
    const square = await page.evaluate(() => window.log.at(-1))
    await release('Shift')
    const loose = await page.evaluate(() => window.log.at(-1))
    await hold('Shift'); await mouse.move(420, 300); await mouse.up(420, 300); await release('Shift')
    seen = await now()
    check('Shift makes a square at once, also when the mouse rests, and lets go again', square.x === 500 && square.y === 500 && loose.y === 300 && near(seen.last, 420, 420), { square, loose, last: seen.last })
    await fresh({ tool: 'line' })
    await hold('Shift'); await stroke(mouse, line(200, 400, 600, 430)); await release('Shift')
    seen = await now()
    check('and a level line', Math.abs(seen.last?.[1] - 400) < 0.3, seen)
    await fresh({ tool: 'star' })
    await stroke(mouse, [[300, 300], [301, 301]])
    seen = await now()
    check('a click with a shape leaves nothing', seen.n === 0 && seen.ink === 0, seen)

    // the eyedropper
    await fresh({ tool: 'brush', size: 80, color: 0xd8362a })
    await stroke(mouse, line(200, 300, 600, 300))
    await page.evaluate(() => { window.board.set({ tool: 'pen', size: 6, color: 0x111111 }); window.log.length = 0 })
    await mouse.move(396, 306); await hold('Alt'); await mouse.move(400, 300)
    const loupe = await page.evaluate(() => { const l = document.querySelector('.ink__loupe'), r = l.getBoundingClientRect(); return { cursor: document.querySelector('.ink').dataset.cursor, shown: l.matches(':popover-open'), picked: l.style.getPropertyValue('--picked'), at: [r.x + r.width / 2, r.y + r.height / 2] } })
    await shot('loupe')
    // at the edges of the window it stays whole, with its rim of ten pixels
    const inside = []
    for (const x of [22, 60, 780, 818]) { await mouse.move(x, 300); inside.push(await page.evaluate(() => { const r = document.querySelector('.ink__loupe').getBoundingClientRect(); return r.left - 10 >= 0 && r.right + 10 <= innerWidth })) }
    await mouse.move(400, 300)
    check('the loupe stays inside the window', inside.every(Boolean), inside)
    await mouse.down(400, 300); await mouse.up(400, 300); await release('Alt')
    const picked = await page.evaluate(() => ({ log: window.log, cursor: document.querySelector('.ink').dataset.cursor, n: window.board.marks.length }))
    check('Alt holds up a loupe and takes the colour below it; no ink', loupe.shown && loupe.cursor === 'loupe' && loupe.picked === '#d8362a' && picked.log.length === 1 && picked.log[0].color === 0xd8362a && picked.n === 1 && picked.cursor !== 'loupe', { loupe, picked })
    await page.evaluate(() => { window.board.set({ tool: 'pick' }); window.log.length = 0 })
    await touch.down(400, 700); await touch.move(400, 400); await touch.move(400, 300); await touch.up()
    const finger = await page.evaluate(() => ({ log: window.log, open: document.querySelector('.ink__loupe').matches(':popover-open') }))
    check('a finger slides the eyedropper and picks where it lets go', finger.log.length === 1 && finger.log[0].color === 0xd8362a && !finger.open, finger)

    // no pointer at all
    await mouse.move(-15, -15)
    await fresh({ tool: 'pen' })
    await page.keyboard.press('Tab')
    const focus = await page.evaluate(() => ({ on: document.activeElement.className, label: document.activeElement.ariaLabel }))
    await key('ArrowLeft'); await key('ArrowUp'); await page.keyboard.press('Space')
    await hold('Shift'); await key('ArrowRight'); await key('ArrowRight'); await release('Shift'); await key('ArrowDown')
    const down = await page.evaluate(() => ({ busy: window.board.busy, voice: document.querySelector('.ink__voice').textContent, cursor: document.querySelector('.ink').dataset.cursor }))
    await shot('keys')
    await page.keyboard.press('Space')
    seen = await now()
    const voice = await page.evaluate(() => { const v = document.querySelector('.ink__voice'), said = [v.textContent]; window.board.undo(); said.push(v.textContent); window.board.redo(); said.push(v.textContent); window.board.clear(); said.push(v.textContent); return said.map((s) => s.trim()) })
    check('the keys draw: arrows move, Space lowers and lifts', focus.on === 'ink' && down.busy && down.cursor === 'cross' && seen.n === 1 && near(seen.first, 490, 390) && near(seen.last, 570, 400), { ...focus, ...down, first: seen.first, last: seen.last })
    check('and are told what happened', voice.join() === 'Pen lifted,Undone,Redone,Cleared', voice.join())
    await fresh({ tool: 'pen' })
    await mouse.move(500, 400)
    await page.focus('.ink'); await page.keyboard.press('Space'); await key('ArrowRight')
    await stroke(mouse, line(200, 200, 400, 260))
    seen = await now()
    check('a mouse that comes while the keys hold the pen draws its own stroke', seen.n === 2 && near(seen.first, 500, 400) && near(seen.last, 400, 260), seen)
  },

  /** A drawing holds only so much. Whoever gets that far is told, and nothing that was drawn is lost. */
  async full({ page, shot }) {
    await page.evaluate(() => {
      const K = 0.8, ev = (type, [x, y]) => new PointerEvent(type, { clientX: 20 + x * K, clientY: 20 + y * K, pointerId: 1, pointerType: 'mouse', buttons: type === 'pointerup' ? 0 : 1, button: type === 'pointermove' ? -1 : 0, bubbles: true, isPrimary: true })
      window.drawing = (pts) => { const root = document.querySelector('.ink'); root.dispatchEvent(ev('pointerdown', pts[0])); for (const p of pts.slice(1)) root.dispatchEvent(ev('pointermove', p)); dispatchEvent(ev('pointerup', pts.at(-1))) }
      window.told = () => document.querySelector('.ink__note').hasAttribute('data-on')
      window.kept = () => { try { return window.shared(window.board.marks).length } catch (e) { return e.message } }
    })
    const endless = await page.evaluate(async () => {
      window.fresh()
      window.drawing([[100, 700], [900, 700]])
      const crossings = Math.ceil(window.LIMITS.ink / 960) + 60
      window.drawing(Array.from({ length: crossings }, (_, i) => [i % 2 ? 980 : 20, 20 + ((i * 1.2) % 640)]))
      const { board } = window, n = board.marks.length, out = { n, kept: window.kept(), busy: board.busy, told: window.told(), long: board.marks[1]?.p.length / 3 }
      await window.idle()
      const all = window.pixels()
      out.same = window.wrong(all, await window.ideal(board.marks), 24)
      out.undone = board.undo() && board.marks.length
      window.drawing([[100, 760], [900, 760]])
      out.next = board.marks.length
      return out
    })
    await shot('full')
    check('a scribble without end stops where the ink does: kept, undone like any other, and the next stroke draws', endless.n === 2 && endless.kept === 2 && !endless.busy && endless.told && endless.long > 900 && !endless.same && endless.undone === 1 && endless.next === 2, endless)
    const sky = await page.evaluate(() => {
      window.fresh()
      const { board } = window, hatch = (s) => window.drawing(Array.from({ length: 14 }, (_, i) => [i % 2 ? 980 : 20, 20 + ((s * 17 + i * 3) % 760)]))
      let at = 0
      for (let s = 0; s < 120; s++) { hatch(s); if (!at && window.told()) at = s + 1 }
      const out = { at, n: board.marks.length, kept: window.kept() }
      for (let i = 0; i < 3; i++) board.undo()
      hatch(5)
      return { ...out, again: board.marks.length }
    })
    check('hatching until the drawing is full: told when it is, all of it can be shared, and undo makes room', sky.at > 60 && sky.n === sky.kept && Math.abs(sky.n - sky.at) < 2 && sky.again === sky.n - 2, sky)
    const paint = await page.evaluate(() => {
      window.fresh()
      const { board } = window
      window.drawing([[100, 100], [300, 300]])
      board.set({ tool: 'fill' })
      for (let i = 0; i < window.LIMITS.fills + 5; i++) { board.set({ color: i % 2 ? 0xffd23f : 0x2a62d8 }); window.drawing([[600, 400]]) }
      const out = { marks: board.marks.map((m) => m.t).join(), kept: window.kept(), told: window.told() }
      board.undo()
      return { ...out, before: board.marks.at(-1).c === 0xffd23f }
    })
    const said = await page.evaluate(() => {
      const many = (n) => Array.from({ length: n }, (_, i) => ({ t: 'pen', c: 0, s: 4, o: 1, p: [20 + (i % 40) * 24, 20 + Math.floor(i / 40) * 20, 0.5, 34 + (i % 40) * 24, 26 + Math.floor(i / 40) * 20, 0.5] })), words = () => window.told() && document.querySelector('.ink__note').textContent.trim(), out = {}
      const { marks } = window.LIMITS
      window.fresh(); window.board.load(many(marks), { undoable: false }); window.drawing([[100, 700], [300, 700]]); out.opened = words()
      window.fresh({ mirror: true }); window.board.load(many(marks - 1), { undoable: false }); window.drawing([[100, 700], [300, 700]]); out.mirrored = words()
      window.board.set({ mirror: false }); window.drawing([[100, 700], [300, 700]]); out.kept = window.board.marks.length === marks
      window.drawing([[100, 720], [300, 720]]); out.drawn = words()
      return out
    })
    check('it says what helps: undo if there is any, the mirror if only the twin has no room', said.opened === 'This drawing is full. Begin a new one to go on.' && said.mirrored.startsWith('There is no room for both sides.') && said.kept && said.drawn === 'This drawing is full. Undo something, or begin a new one.', said)
    check('trying out two colours two hundred times leaves one fill, and undo still knows the other', paint.marks === 'pen,fill' && paint.kept === 2 && !paint.told && paint.before, paint)
  },

  /** A spray can held still goes on painting, and what is kept is what was seen, to the last dot. */
  async spray({ page, hand: { mouse, touch }, shot }) {
    const grew = []
    for (const mirror of [false, true]) {
      await page.evaluate((mirror) => { window.fresh({ tool: 'spray', size: 99, opacity: 0.8, color: 0x8a5cf6, mirror }); window.empty = window.pixels() }, mirror)
      await mouse.move(300, 300); await mouse.down(300, 300)
      grew.push(await page.evaluate(() => window.differ(window.pixels(), window.empty, 40)))
      await wait(250)
      grew.push(await page.evaluate(() => window.differ(window.pixels(), window.empty, 40)))
      await wait(500)
      for (const [x, y] of line(300, 300, 440, 560, 14)) { await mouse.move(x, y); await wait(12) }
      await mouse.up(440, 560)
      const seen = await page.evaluate(async () => { const { marks } = window.board, a = window.pixels(); return { n: marks.length, points: marks[0].p.length / 3, moved: window.differ(window.before, a, 0), fresh: window.differ(a, await window.ideal(marks), 0) } })
      grew.push(seen.points)
      check(`${mirror ? 'with the mirror, ' : ''}lifting the can moves no dot, and everyone sees the same ones`, seen.n === (mirror ? 2 : 1) && !seen.moved && !seen.fresh, seen)
      if (!mirror) await shot('spray')
    }
    check('it paints at once, and more and more while it is held still', grew[0] > 200 && grew[1] > grew[0] * 1.8 && grew[2] > 25, `${grew[0]} px, after 250 ms ${grew[1]} px, ${grew[2]} bursts in the end`)
  },

  /** With the mirror on, one hand draws two strokes. */
  async mirror({ page, hand: { mouse }, shot }) {
    const flipped = () => page.evaluate(() => { const a = window.pixels(), b = new ImageData(a.width, a.height), n = new Uint32Array(a.data.buffer), m = new Uint32Array(b.data.buffer); for (let y = 0; y < a.height; y++) for (let x = 0; x < a.width; x++) m[y * a.width + x] = n[y * a.width + a.width - 1 - x]; return { off: window.wrong(a, b, 24), ink: window.differ(a, window.empty, 8) } })
    // teeth: on a slow machine a straight line would be taken for one that is held
    const corners = [[180, 200], [250, 330], [300, 210], [370, 340], [420, 220], [560, 560]], teeth = corners.slice(1).flatMap((c, i) => line(...corners[i], ...c, 6))
    for (const [tool, size] of [['pen', 9], ['marker', 33], ['star', 6]]) {
      await page.evaluate((tool, size) => { window.fresh({ tool, size, mirror: true, opacity: tool === 'marker' ? 0.6 : 1 }); window.empty = window.pixels() }, tool, size)
      await mouse.down(180, 200)
      for (const [x, y] of teeth) await mouse.move(x, y)
      const during = await flipped()
      await mouse.up(560, 560)
      const after = await flipped(), n = await page.evaluate(() => window.board.marks.length)
      if (tool === 'pen') await shot('mirror')
      const undone = await page.evaluate(() => { window.board.undo(); return { n: window.board.marks.length, ink: window.differ(window.pixels(), window.empty, 0) } })
      check(`${tool}: the twin mirrors every pixel, while drawing and after, and goes with one undo`, n === 2 && !during.off && !after.off && during.ink > 400 && undone.n === 0 && undone.ink === 0, { during, after, undone })
    }
  },

  /** Lifting the pen thins out the points of a stroke. Nobody may see it happen. */
  async settle({ page, hand: { mouse }, shot }) {
    const wild = Array.from({ length: 90 }, (_, i) => { const a = i / 7; return [500 + Math.cos(a) * (60 + i * 3.4), 400 + Math.sin(a * 1.02) * (50 + i * 2.6)] })
    for (const [tool, size, opacity] of [['pencil', 5, 1], ['pencil', 14, 1], ['pen', 6, 1], ['pen', 20, 1], ['brush', 31, 1], ['marker', 33, 0.6], ['spray', 60, 0.8], ['eraser', 40, 1]]) {
      await page.evaluate((s) => { window.fresh(s); if (s.tool === 'eraser') window.board.load([{ t: 'marker', c: 0x2a62d8, s: 90, o: 1, p: [300, 400, 0.5, 700, 400, 0.5] }], { undoable: false }) }, { tool, size, opacity, color: 0x2a62d8 })
      await mouse.down(...wild[0])
      for (const p of wild.slice(1)) await mouse.move(...p)
      // a pen that leaves in flight runs out thin; one that rests first leaves the line as it is
      await wait(120)
      await mouse.up(...wild.at(-1))
      const seen = await page.evaluate(() => { const a = window.pixels(); return { points: window.board.marks.at(-1).p.length / 3, blocks: window.wrong(window.before, a, 16), of: window.wrong(a, window.pixels.call(null), 0), spots: window.wrong(window.before, a, 32), worst: Math.max(...[8, 16, 24, 32, 48, 64, 96].filter((t) => window.wrong(window.before, a, t)), 0) } })
      await shot(`settle-${tool}-${size}`)
      // three spots of four pixels, half a tone off at an edge, are nothing one could see
      check(`${tool} ${size}: the ink does not move when the pen lifts`, seen.spots < 4 && seen.worst < 64, seen)
    }
  },

  /** The paper follows its host: sharp at any size and ratio, and patient while it is out of the page. */
  async size({ page, cdp, hand }) {
    const seen = await page.evaluate(async () => {
      const { board } = window, host = document.querySelector('#host'), marks = window.crowd(60), later = () => new Promise((r) => setTimeout(r, 400)), width = () => document.querySelector('.ink__view').width, out = { ratio: devicePixelRatio }
      await later(); out.settled = width()
      board.load(marks, { undoable: false }); board.load([...marks, marks[0]]); await window.idle()
      host.remove(); await later(); out.away = board.marks.length
      host.style.width = '500px'; host.style.height = '400px'; document.body.append(host); await later()
      out.back = width(); out.same = window.wrong(window.pixels(), await window.ideal(board.marks, 500)); out.undo = board.undo() && board.marks.length; await window.idle(); out.undone = window.wrong(window.pixels(), await window.ideal(board.marks, 500))
      host.style.width = '800px'; host.style.height = '640px'; await later(); out.again = width()
      return out
    })
    const px = seen.ratio < 2 ? seen.ratio * 2 : seen.ratio
    check('canvas pixels are css pixels times the ratio, twice that on ordinary screens, also after the first frames', seen.settled === 800 * px && seen.back === 500 * px && seen.again === 800 * px, seen)
    check('out of the page and back at another size: marks, picture and undo are all there', seen.away === 61 && !seen.same && seen.undo === 60 && !seen.undone)
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 840, height: 680, deviceScaleFactor: 3, mobile: false })
    // Chrome announces an imitated ratio to nobody; the board looks for itself when a pointer comes
    await hand.mouse.move(-10, -10)
    await hand.mouse.move(300, 300)
    await wait(200)
    const other = await page.evaluate(async () => ({ ratio: devicePixelRatio, width: document.querySelector('.ink__view').width, wrong: window.wrong(window.pixels(), await window.ideal(window.board.marks)) }))
    check('another screen, another ratio: drawn again, sharp', other.width === 2400 && !other.wrong, other)
    const greys = await page.evaluate(() => {
      const c = document.createElement('canvas'), x = c.getContext('2d')
      c.width = 400; c.height = 320
      window.paintMarks(x, [{ t: 'line', c: 0, s: 10, o: 1, p: [100, 100, 0.5, 900, 110, 0.5] }], 400)
      return new Set(x.getImageData(0, 0, 400, 320).data.filter((_, i) => i % 4 === 0)).size
    })
    check('no stairs along a nearly level line, though the browser may know only four steps between ink and paper', greys > 9, greys)
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 840, height: 680, deviceScaleFactor: dpr, mobile: false })
    await page.evaluate(() => window.fresh())
    await wait(300)
    await hand.mouse.down(200, 200); await hand.mouse.move(300, 260)
    await page.evaluate(() => { document.querySelector('#host').style.width = '640px'; document.querySelector('#host').style.height = '512px' })
    await wait(300)
    await hand.mouse.move(400, 260); await hand.mouse.up(400, 260)
    const kept = await page.evaluate(async () => { const n = window.board.marks.length, wrong = window.wrong(window.pixels(), await window.ideal(window.board.marks, 640)); document.querySelector('#host').style.width = '800px'; document.querySelector('#host').style.height = '640px'; return { n, wrong } })
    check('a new size in the middle of a stroke does not lose it', kept.n === 1 && !kept.wrong, kept)
    await wait(300)
  },

  /** Undo, redo and clear with a full drawing: quick, and exactly what a fresh drawing of the same marks shows. */
  async undo({ page, shot }) {
    const seen = await page.evaluate(async () => {
      const { board } = window, marks = window.crowd(1500), first = marks.slice(0, 1200), took = (f) => { const t = performance.now(); f(); return performance.now() - t }, out = {}
      out.load = took(() => board.load(first, { undoable: false }))
      const whole = performance.now(); await window.idle(); out.all = performance.now() - whole
      window.pixels()
      // one mark at a time from here on, as a visitor would
      const add = [], pour = []
      for (const m of marks.slice(1200)) (m.t === 'fill' ? pour : add).push(took(() => board.load([...board.marks, m])))
      const frames = async (n, f) => { const all = []; for (let i = 0; i < n; i++) { all.push(took(f)); await new Promise((r) => requestAnimationFrame(r)) } return all }
      const sum = (a) => { const s = [...a].sort((x, y) => x - y); return { typical: +s[s.length >> 1].toFixed(2), worst: +s.at(-1).toFixed(1) } }
      out.add = sum(add); out.pour = sum(pour)
      const check = async () => { await window.idle(); return window.wrong(window.pixels(), await window.ideal(board.marks)) }
      out.sameFull = await check()
      out.undo = sum(await frames(200, () => board.undo())); out.after = board.marks.length; out.sameUndone = await check()
      out.redo = sum(await frames(120, () => board.redo())); out.sameRedone = await check()
      out.clear = took(() => board.clear()); out.blank = window.differ(window.pixels(), await window.ideal([]), 0)
      out.unclear = took(() => board.undo()); out.sameUncleared = await check()
      out.album = board.paper.album.length
      return out
    })
    await shot('undo')
    check('undo with 1500 marks', seen.undo.worst < 34, `typical ${seen.undo.typical} ms, worst of 200 ${seen.undo.worst} ms`)
    check('redo with 1500 marks', seen.redo.worst < 34, `typical ${seen.redo.typical} ms, worst of 120 ${seen.redo.worst} ms`)
    check('one more mark on top of 1200 to 1500', seen.add.worst < 34, `typical ${seen.add.typical} ms, worst ${seen.add.worst} ms`)
    check('one more fill on top of them', seen.pour.worst < 100, `worst ${seen.pour.worst} ms`)
    check('clear and its undo', seen.clear < 16 && seen.unclear < 34, `${seen.clear.toFixed(1)} ms, ${seen.unclear.toFixed(1)} ms; loading 1200 marks ${seen.load.toFixed(0)} ms, then ${seen.all.toFixed(0)} ms in slices`)
    check('the picture is the one a fresh board draws, after adding, undo, redo and undo of clear', !seen.sameFull && !seen.sameUndone && !seen.sameRedone && !seen.sameUncleared && !seen.blank, [seen.sameFull, seen.sameUndone, seen.sameRedone, seen.blank, seen.sameUncleared].join(', ') + ` blocks of 4 x 4 differ; ${seen.album} pictures kept`)
  },

  /** Opening a full drawing. The page stays alive meanwhile, and shows what drawing in one go shows. */
  async open({ page, cdp, shot }) {
    const names = await page.evaluate(() => {
      const paints = [0xffd23f, 0x2a62d8, 0xd8362a, 0x1f8a4c, 0xe0901e], fill = (i, x, y) => ({ t: 'fill', c: paints[i % 5], s: 1, o: 1, p: [x, y, 0.5] }), some = (n, f) => Array.from({ length: n }, (_, i) => f(i))
      const rule = (ax, ay, bx, by) => ({ t: 'pen', c: 0x111111, s: 5, o: 1, p: [ax, ay, 0.5, bx, by, 0.5] })
      const squared = [...some(14, (i) => rule((i + 1) * 66, 0, (i + 1) * 66, 800)), ...some(14, (i) => rule(0, (i + 1) * 53, 1000, (i + 1) * 53)), ...some(200, (i) => fill(i, 33 + (i % 15) * 66, 26 + Math.floor(i / 15) * 53))]
      const shapes = [...some(1300, (i) => ({ t: ['ellipse', 'rect', 'star', 'triangle'][i % 4], c: paints[i % 5], s: 4, o: 1, p: [20 + ((i * 71) % 900), 20 + ((i * 43) % 700), 0.5, 80 + ((i * 71) % 900), 80 + ((i * 43) % 700), 0.5] })), ...some(200, (i) => fill(i, (i * 97) % 1000, (i * 61) % 800))]
      window.long = []
      new PerformanceObserver((l) => window.long.push(...l.getEntries().map((e) => e.duration))).observe({ entryTypes: ['longtask'] })
      window.cases = { '1500 marks of every kind': window.crowd(1500), 'squared paper, 200 fields painted': squared, '1300 shapes and 200 fills': shapes }
      for (const key in window.cases) window.cases[key] = window.shared(window.cases[key])
      return Object.keys(window.cases)
    })
    // the time this thread really worked: the clock says little on a machine that has a lot else to do
    await cdp.send('Performance.enable', { timeDomain: 'threadTicks' })
    const worked = async () => (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'TaskDuration').value * 1000
    for (const name of names) {
      await page.evaluate(async () => { const { board } = window; board.load([], { undoable: false }); window.flush(); await window.idle(); await new Promise((r) => setTimeout(r, 300)); window.long.length = 0 })
      const from = await worked()
      const row = await page.evaluate(async (name) => {
        const { board } = window, began = performance.now()
        board.load(window.cases[name], { undoable: false })
        let task = performance.now() - began
        while (board.paper.job) await new Promise((r) => requestAnimationFrame(r))
        window.flush()
        const all = performance.now() - began
        await new Promise((r) => setTimeout(r, 60))
        return { task: Math.max(task, ...window.long), all }
      }, name)
      row.work = (await worked()) - from
      Object.assign(row, await page.evaluate(async () => {
        const { board } = window, m = board.marks.at(-1), wrong = window.wrong(window.pixels(), await window.ideal(board.marks), 24)
        board.load([...board.marks, m.t === 'fill' ? { ...m, c: 0x123456 } : m])
        await window.idle()
        window.flush()
        const t = performance.now()
        board.undo()
        return { undo: performance.now() - t, wrong }
      }))
      if (name.includes('200')) await shot(name.includes('squared') ? 'fills' : 'shapes')
      check(name, row.work < 2000 && row.task < 100 && row.undo < 34 && !row.wrong, `there after ${row.all.toFixed(0)} ms, ${row.work.toFixed(0)} of them work, never more than ${row.task.toFixed(0)} at a time; one step back ${row.undo.toFixed(1)} ms`)
    }
    await cdp.send('Performance.disable')
  },

  /** The browser's graphics end and begin again, and some browsers say so to nobody. The paper comes back by itself, and nothing is lost. */
  async lost({ page, browser, hand: { mouse }, shot }) {
    const scene = async () => {
      await page.evaluate(async () => { window.fresh({ tool: 'pencil', size: 9, color: 0x2a62d8 }); window.board.load(window.crowd(40), { undoable: false }); await window.idle() })
      await stroke(mouse, line(100, 700, 900, 640))
    }
    const once = () => page.evaluate(async () => { await window.idle(); return { n: window.board.marks.length, wrong: window.wrong(window.pixels(), await window.ideal(window.board.marks), 24) } })
    // the browser takes a while to begin again, longer on a busy machine
    const same = async () => { let seen; for (let i = 0; i < 20; i++) { seen = await once(); if (!seen.wrong) break; await wait(500) } return seen }
    const cdp = await browser.target().createCDPSession()
    await scene()
    await cdp.send('Browser.crashGpuProcess')
    await wait(1000)
    let seen = await same()
    await shot('lost')
    check('the graphics process dies: the drawing is back on the paper', seen.n === 41 && !seen.wrong, seen)
    await stroke(mouse, line(100, 100, 900, 160))
    seen = await same()
    check('and the next stroke lies on it', seen.n === 42 && !seen.wrong, seen)
    await scene()
    await mouse.down(200, 200); await mouse.move(400, 260)
    await cdp.send('Browser.crashGpuProcess')
    await wait(1000)
    await mouse.move(600, 300); await mouse.up(600, 300)
    seen = await same()
    check('it dies in the middle of a stroke', seen.n === 42 && !seen.wrong, seen)

    // the way Safari has it: every canvas is empty, and stays so until it is given a size again
    await page.evaluate(() => {
      const all = new Set(), P = CanvasRenderingContext2D.prototype, C = HTMLCanvasElement.prototype, get = C.getContext, width = Object.getOwnPropertyDescriptor(C, 'width'), real = {}
      C.getContext = function (...a) { const x = get.apply(this, a); all.add(x); return x }
      Object.defineProperty(C, 'width', { ...width, set(v) { width.set.call(this, v); for (const x of all) if (x.canvas === this) x.dead = false } })
      for (const k of ['fill', 'stroke', 'fillRect', 'drawImage', 'putImageData']) { real[k] = P[k]; P[k] = function (...a) { if (!this.dead) real[k].apply(this, a) } }
      window.lose = () => { for (const x of all) { x.save(); x.resetTransform(); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, 9999, 9999); x.restore(); x.dead = true } }
      window.found = () => { C.getContext = get; Object.defineProperty(C, 'width', width); Object.assign(P, real) }
    })
    await scene()
    const gone = await page.evaluate(() => { window.lose(); return window.wrong(window.pixels(), window.before, 24) })
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    seen = await same()
    check('they die without a word, and somebody comes back to the page', gone > 100 && seen.n === 41 && !seen.wrong, seen)
    await page.evaluate(() => { window.lose(); window.board.redraw() })
    seen = await same()
    await page.evaluate(() => window.found())
    check('or the painter tells the board', !seen.wrong, seen)

    // no pattern to be had for a while
    await page.evaluate(() => { const P = CanvasRenderingContext2D.prototype, real = P.createPattern; P.createPattern = function (...a) { if (window.refuse) throw new DOMException('no', 'InvalidStateError'); return real.apply(this, a) } })
    await page.evaluate(() => { window.fresh({ tool: 'pencil', size: 9 }); window.empty = window.pixels(); window.refuse = true; window.board.redraw() })
    await stroke(mouse, line(100, 300, 900, 300)); await stroke(mouse, line(100, 400, 900, 400))
    const plain = await page.evaluate(() => ({ n: window.board.marks.length, ink: window.differ(window.pixels(), window.empty, 40) }))
    await page.evaluate(() => { window.refuse = false })
    seen = await same()
    check('a pencil without its grain for a while: the strokes are there, and the grain follows', plain.n === 2 && plain.ink > 5000 && !seen.wrong, { ...plain, ...seen })
  },

  /** While one pointer draws or looks for a colour, the others do not count: a palm beside the pen, a mouse left on the paper. */
  async others({ page, hand }) {
    const { mouse, pen, touches, hold, release } = hand, seen = {}, palm = (type, x, y) => touches(type, [x, y, 5, 30])
    const fresh = (settings) => page.evaluate((s) => window.fresh({ tool: 'pencil', size: 6, ...s }), settings)
    const circle = Array.from({ length: 44 }, (_, i) => [400 + Math.cos((i / 42) * 6.283) * 100, 250 + Math.sin((i / 42) * 6.283) * 100]), [x, y] = circle.at(-1)
    // the part that knows shapes is fetched with the first stroke
    await fresh({})
    await stroke(mouse, line(50, 50, 120, 60)); await wait(200)
    for (const who of ['nobody', 'a palm', 'a mouse']) {
      await fresh({})
      await pen.down(...circle[0])
      for (const p of circle.slice(1)) { await pen.move(...p); await wait(10) }
      if (who === 'a palm') { await palm('touchStart', 700, 600); await palm('touchMove', 706, 604) }
      if (who === 'a mouse') await mouse.move(800, 620)
      await wait(800)
      const shape = await page.evaluate(() => !!window.board.live?.form)
      await pen.move(x + 1, y)
      if (who === 'a palm') await palm('touchMove', 712, 609)
      if (who === 'a mouse') await mouse.move(806, 626)
      await wait(300)
      await pen.up(x + 1, y)
      if (who === 'a palm') await touches('touchEnd')
      const box = await page.evaluate(() => { const p = window.board.marks[0]?.p ?? [], of = (k) => p.filter((_, i) => i % 3 === k); return [Math.min(...of(0)), Math.max(...of(0)), Math.min(...of(1)), Math.max(...of(1))].map(Math.round) })
      seen[who] = { shape, box }
    }
    check('a circle that was held still stays as large as it is, whoever else moves on the paper', Object.values(seen).every((s) => s.shape && [300, 500, 150, 350].every((v, i) => Math.abs(s.box[i] - v) < 8)), seen)

    await fresh({ tool: 'rect' })
    await pen.down(200, 200); await pen.move(400, 300); await mouse.move(800, 620)
    await hold('Shift'); await wait(50)
    const square = await page.evaluate(() => window.board.live?.marks[0].p.filter((_, i) => i % 3 < 2).map(Math.round))
    await release('Shift'); await pen.up(400, 300)
    const loose = await page.evaluate(() => window.board.marks[0]?.p.filter((_, i) => i % 3 < 2).map(Math.round))
    check('Shift bends the shape in the hand', String(square) === '200,200,400,400' && String(loose) === '200,200,400,300', { square, loose })

    await fresh({ tool: 'pick' })
    await page.evaluate(async () => { window.board.load([{ t: 'pen', c: 0xd8362a, s: 60, o: 1, p: [100, 200, 0.5, 900, 200, 0.5] }, { t: 'pen', c: 0x2a62d8, s: 60, o: 1, p: [100, 600, 0.5, 900, 600, 0.5] }], { undoable: false }); await window.idle(); window.log.length = 0 })
    await pen.down(300, 200); await mouse.move(500, 600); await wait(50); await pen.up(300, 200)
    const picked = await page.evaluate(() => window.log.filter((l) => l.on === 'pick').map((l) => l.color.toString(16)))
    check('the pipette takes the colour under the one that holds it', String(picked) === 'd8362a', picked)

    // a new board has not seen a pen yet: the palm draws until it comes
    await fresh({})
    await touches('touchStart', [800, 650]); await touches('touchMove', [804, 652])
    const before = await page.evaluate(() => window.board.live?.marks[0].p.slice(0, 2).map(Math.round))
    await pen.down(200, 200); await pen.move(204, 202)
    const own = await page.evaluate(() => { const { live } = window.board; return { from: live?.marks[0].p.slice(0, 2).map(Math.round), far: Math.round(live?.far) } })
    await pen.up(204, 202); await touches('touchEnd')
    check('a pen that relieves a palm begins where it is itself', String(before) === '800,650' && String(own.from) === '200,200' && own.far < 10, { before, own })
  },

  /** Holding still at the end of a stroke puts it right. */
  async hold({ page, hand, shot }) {
    const { mouse, touch, key, hold, release } = hand, shake = (pts, by = 3) => pts.map(([x, y], i) => [x + Math.sin(i * 1.7) * by, y + Math.cos(i * 2.3) * by])
    const along = async (who, pts) => { await who.down(...pts[0]); for (const p of pts.slice(1)) { await who.move(...p); await wait(12) } }
    const fresh = (settings = {}) => page.evaluate((s) => window.fresh({ tool: 'pencil', size: 6, ...s }), settings)
    const form = () => page.evaluate(() => { const l = window.board.live; return l?.form ? { closed: l.form.of.closed, corners: l.form.of.p.length / 2, points: l.marks[0].p.length / 3 } : null })
    const kept = () => page.evaluate(() => window.board.marks.map((m) => m.p.filter((_, i) => i % 3 < 2)))
    const round = (n, rx, ry, cx = 500, cy = 400) => Array.from({ length: n }, (_, i) => [cx + Math.cos((i / (n - 2)) * 6.283) * rx, cy + Math.sin((i / (n - 2)) * 6.283) * ry])

    await fresh()
    // the part that knows shapes is fetched with the first stroke
    await stroke(mouse, line(50, 50, 120, 60)); await wait(200)
    await fresh()
    await along(mouse, shake(line(200, 300, 700, 340, 30)))
    const before = await form()
    await wait(800)
    let seen = await form()
    await shot('hold-line')
    await mouse.move(720, 460); await wait(30)
    await mouse.up(720, 460)
    let marks = await kept()
    const undone = await page.evaluate(() => { window.board.undo(); const n = window.board.marks[0]?.p.length / 3; window.board.undo(); const left = window.board.marks.length; window.board.redo(); window.board.redo(); return { n, left, again: window.board.marks[0].p.length / 3 } })
    check('a line: straight after half a second, its end stays in the hand', !before && seen && !seen.closed && marks.length === 1 && marks[0].length === 4 && Math.hypot(marks[0][2] - 720, marks[0][3] - 460) < 1, { seen, marks })
    check('one step back is the line as the hand drew it, two are none', undone.n > 4 && undone.left === 0 && undone.again === 2, undone)

    await fresh()
    await along(touch, shake(round(44, 190, 178)))
    await wait(800)
    seen = await form()
    await shot('hold-circle')
    await touch.up()
    marks = await kept()
    const far = marks[0]?.reduce((all, v, i) => (i % 2 ? [...all, Math.hypot(marks[0][i - 1] - 500, v - 400)] : all), []) ?? []
    check('a circle, with a finger', !!seen?.closed && Math.max(...far) - Math.min(...far) < 12 && far.length > 20, { seen, from: Math.min(...far).toFixed(1), to: Math.max(...far).toFixed(1) })

    await fresh({ mirror: true })
    await along(mouse, shake([...line(120, 200, 380, 206, 14), ...line(380, 206, 374, 420, 12), ...line(374, 420, 124, 414, 14), ...line(124, 414, 121, 204, 12)]))
    await wait(800)
    seen = await form()
    await mouse.up(121, 204)
    marks = await kept()
    await page.evaluate(() => window.idle())
    const crumbs = await page.evaluate(async () => window.wrong(window.pixels(), await window.ideal(window.board.marks), 24))
    await shot('hold-square')
    check('a rectangle, and its twin', seen?.corners === 4 && marks.length === 2 && marks.every((p) => p.length === 16) && Math.abs(marks[0][1] - marks[0][3]) < 0.3 && Math.abs(marks[0][0] + marks[1][0] - 1000) < 0.3 && !crumbs, { seen, marks, crumbs })

    await fresh()
    await along(mouse, shake([...line(500, 150, 700, 500, 16), ...line(700, 500, 300, 506, 16), ...line(300, 506, 498, 156, 16)]))
    await wait(800)
    seen = await form()
    await hold('Shift'); await release('Shift')
    await key('Escape')
    const escaped = await page.evaluate(() => ({ n: window.board.marks.length, busy: window.board.busy }))
    await mouse.up(498, 156)
    check('a triangle, and Escape still takes it away', seen?.corners === 3 && !escaped.n && !escaped.busy, { seen, escaped })

    const alone = {}
    for (const [name, pts] of Object.entries({ wave: Array.from({ length: 50 }, (_, i) => [150 + i * 13, 400 + Math.sin(i / 4) * 70]), scribble: Array.from({ length: 60 }, (_, i) => [300 + i * 6, 300 + (i % 2) * 90]), hook: [...line(300, 200, 300, 500, 20), ...line(300, 500, 430, 420, 10)], dot: shake(line(500, 400, 512, 404, 8), 1) })) {
      await fresh()
      await along(mouse, pts)
      await wait(800)
      if (await form()) alone[name] = true
      await mouse.up(...pts.at(-1))
    }
    check('a wave, a scribble, a hook and a dot stay what they are', !Object.keys(alone).length, alone)
    await fresh()
    await along(mouse, shake(line(200, 300, 700, 340, 30)))
    for (let i = 0; i < 12; i++) { await wait(90); await mouse.move(700 + (i % 2) * 14, 340 + i * 3) }
    seen = await form()
    await mouse.up(714, 370)
    check('and whoever is still drawing, however slowly, is left in peace', !seen, seen)
  },

  /** Fingers that tap, the hand that rests, and a stroke that begins on a button. */
  async fingers({ page, hand, shot }) {
    const { touches, touch, pen } = hand
    const fresh = (settings = {}) => page.evaluate((s) => { window.fresh(s); window.board.load([{ t: 'pen', c: 0, s: 6, o: 1, p: [100, 100, 0.5, 300, 100, 0.5] }]); window.board.load([...window.board.marks, { t: 'pen', c: 0, s: 6, o: 1, p: [100, 200, 0.5, 300, 200, 0.5] }]) }, settings)
    const n = () => page.evaluate(() => window.board.marks.length), told = () => page.evaluate(() => document.querySelector('.ink__note').hasAttribute('data-on') && document.querySelector('.ink__note').textContent.trim())
    const tap = async (many, { ms = 60, r = 8, move = 0 } = {}) => {
      const pts = (d = 0) => Array.from({ length: many }, (_, i) => [400 + i * 90 + d * (i ? 1 : -1), 500, i, r])
      for (let i = 1; i <= many; i++) await touches('touchStart', ...pts().slice(0, i))
      for (let i = 1; i <= 4; i++) { await wait(ms / 4); if (move) await touches('touchMove', ...pts((move * i) / 4)) }
      await touches('touchEnd')
    }
    await fresh()
    await tap(2)
    const back = [await n(), await told()]
    await shot('tap')
    await tap(3)
    const again = [await n(), await told()]
    check('a tap with two fingers takes back, one with three brings back, and the paper says so', back.join() === '1,Undone' && again.join() === '2,Redone', { back, again })
    const seen = {}
    for (const [name, o] of Object.entries({ long: { ms: 500 }, pinch: { move: 60 } })) { await fresh(); await tap(2, o); seen[name] = await n() }
    await fresh({ tool: 'fill', color: 0xd8362a })
    await tap(2, { move: 60 }); seen.bucket = await n()
    await touch.down(600, 600); await wait(50); await touch.up(); seen.poured = await n()
    check('two fingers that rest, zoom or hold the tablet do nothing; one pours paint', seen.long === 2 && seen.pinch === 2 && seen.bucket === 2 && seen.poured === 3, seen)

    // whatever is in the hand, whichever finger leaves first: the second makes it a tap, and the next stroke is taken
    const stroke = async () => { await touch.down(200, 650); for (const [x, y] of line(200, 650, 500, 700)) await touch.move(x, y); await touch.up() }
    const picks = () => page.evaluate(() => window.log.filter((l) => l.on === 'pick').map((l) => l.color)), odd = []
    for (const tool of ['pick', 'fill', 'star', 'pen']) for (const order of [[0, 1], [1, 0], [0, 1, 2], [2, 1, 0], [1, 2, 0]]) {
      const many = order.length, pts = order.map((_, i) => [400 + i * 90, 500, i])
      await fresh({ tool, color: 0xd8362a })
      if (many === 3) await page.evaluate(() => { window.board.undo() })
      for (let i = 1; i <= many; i++) await touches('touchStart', ...pts.slice(0, i))
      await wait(40)
      for (const i of order) await touches('touchEnd', pts[i])
      const tapped = await n(), picked = (await picks()).length
      if (tool === 'pick' || tool === 'fill') await page.evaluate(() => window.board.set({ tool: 'pen' }))
      await stroke()
      const then = await n()
      if (tapped !== many - 1 || picked || then !== many) odd.push([tool, order.join(''), { tapped, picked, then }])
    }
    check('so it is with the pipette, the bucket, a shape and the pen, in whichever order the fingers leave', !odd.length, odd)
    // a finger that has been looking for a colour for a while goes on when another one touches the glass
    await fresh({ tool: 'pick' })
    await touches('touchStart', [500, 600, 0]); await wait(320)
    await touches('touchStart', [500, 600, 0], [800, 600, 1])
    await touches('touchMove', [200, 100, 0], [800, 600, 1])
    const lens = await page.evaluate(() => document.querySelector('.ink__loupe').hasAttribute('data-on'))
    await touches('touchEnd', [200, 100, 0]); await touches('touchEnd', [800, 600, 1])
    const late = { lens, picks: await picks(), n: await n() }
    // the window goes away while a colour is being looked for, and the finger is never heard of again
    await touches('touchStart', [500, 600, 0])
    await page.evaluate(() => window.dispatchEvent(new Event('blur')))
    late.left = await page.evaluate(() => { window.board.set({ tool: 'pen' }); return document.querySelector('.ink__loupe').hasAttribute('data-on') })
    await page.evaluate(() => { for (const id of [901, 902]) document.querySelector('.ink').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', isPrimary: true, clientX: 300 + id - 901, clientY: 300, width: 9, height: 9, button: 0, buttons: 1 })) })
    await page.evaluate(() => document.querySelector('.ink').dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 902, pointerType: 'touch', isPrimary: true, clientX: 301, clientY: 300 })))
    late.then = await n()
    await touches('touchEnd', [500, 600, 0])
    await stroke()
    late.last = await n()
    check('a finger that has been looking for a colour for a while finds it, and one that is never heard of again stops nothing', late.lens && late.picks.join() === '0' && late.n === 2 && !late.left && late.then === 4 && late.last === 5, late)

    // the hand comes to rest first and stays, whatever its age
    await fresh()
    await touches('touchStart', [850, 700, 7, 34]); await wait(700)
    await pen.move(150, 300); await pen.down(150, 300)
    for (const [x, y] of line(150, 300, 600, 300)) { await pen.move(x, y); await wait(8) }
    await pen.up(600, 300)
    await touches('touchEnd')
    const one = await page.evaluate(() => window.board.marks.slice(2).map((m) => [m.p[0], m.p.at(-3)]))
    await touches('touchStart', [850, 700, 7, 34]); await pen.down(150, 400); await pen.move(400, 400); await pen.move(600, 400); await pen.up(600, 400); await touches('touchEnd')
    check('a hand that rests on the glass before the pen comes leaves nothing, the pen everything', one.length === 1 && one[0][0] === 150 && Math.abs(one[0][1] - 600) < 1 && (await n()) === 4, { one, n: await n() })
    // it has just left when the pen comes
    await fresh()
    await touches('touchStart', [850, 700, 7, 34]); await touches('touchMove', [856, 704, 7, 34]); await touches('touchEnd')
    const dab = await n()
    await pen.down(150, 300); await pen.move(400, 300); await pen.move(600, 300); await pen.up(600, 300)
    const undo = await page.evaluate(() => { const { board } = window, n = board.marks.length; board.undo(); return [n, board.marks.length] })
    check('and what it dabbed just before is gone without a trace', dab === 3 && undo.join() === '3,2', { dab, undo })

    // the studio's buttons hand a stroke on once it has left them
    await fresh()
    await page.evaluate(() => {
      const b = document.createElement('button'), path = []
      b.style.cssText = 'position:absolute;left:28px;top:28px;width:44px;height:44px;touch-action:none;z-index:3'
      b.textContent = 'x'
      document.body.append(b)
      window.button = b
      b.onpointerdown = (e) => { path.push(e); b.setPointerCapture(e.pointerId) }
      b.onpointermove = (e) => {
        if (!path.length) return
        path.push(e)
        if (Math.hypot(e.clientX - path[0].clientX, e.clientY - path[0].clientY) < 6) return
        path.forEach(({ pointerId, pointerType, isPrimary, pressure, width, height, clientX, clientY, timeStamp }, i) => document.querySelector('.ink').dispatchEvent(Object.defineProperty(new PointerEvent(i ? 'pointermove' : 'pointerdown', { bubbles: true, cancelable: true, pointerId, pointerType, isPrimary, pressure, width, height, clientX, clientY, button: i ? -1 : 0, buttons: 1 }), 'timeStamp', { value: timeStamp })))
        path.length = 0
      }
    })
    const corner = {}
    for (const who of ['touch', 'mouse', 'pen']) {
      await page.evaluate(() => { window.board.load([], { undoable: false }); window.log.length = 0 })
      if (who !== 'touch') await hand[who].move(40, 40)
      await hand[who].down(40, 40)
      for (const [x, y] of line(40, 40, 500, 420, 24).slice(1)) { await hand[who].move(x, y); await wait(6) }
      await hand[who].up(500, 420)
      corner[who] = await page.evaluate(() => { const [m] = window.board.marks; return m ? [window.board.marks.length, m.p[0], m.p[1], m.p.at(-3), m.p.at(-2)].map(Math.round).join() : 'nothing' })
    }
    await page.evaluate(() => window.button.remove())
    check('a stroke that begins on a button is whole', Object.values(corner).every((v) => v === '1,40,40,500,420'), corner)
  },

  /** Who comes with the keyboard sees where they are; nobody else sees a ring. */
  async ring({ page, hand: { mouse, touch, pen, key }, shot }) {
    const coloured = async () => {
      const data = await page.screenshot({ encoding: 'base64', clip: { x: LEFT, y: TOP, width: 800, height: 640 } })
      return page.evaluate(async (data) => {
        const img = new Image()
        img.src = 'data:image/png;base64,' + data
        await img.decode()
        const c = new OffscreenCanvas(img.width, img.height).getContext('2d')
        c.drawImage(img, 0, 0)
        const { data: d, width: w, height: h } = c.getImageData(0, 0, img.width, img.height), is = (x, y) => { const i = (y * w + x) * 4; return Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > 24 }
        let n = 0, sides = 0
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (is(x, y)) n++
        for (const [x, y, dx, dy] of [[0, h >> 1, 1, 0], [w - 1, h >> 1, -1, 0], [w >> 1, 0, 0, 1], [w >> 1, h - 1, 0, -1]]) if (is(x, y) && is(x + dx, y + dy)) sides++
        return { n, sides }
      }, data)
    }
    const seen = {}, focus = new Set()
    for (const scheme of ['light', 'dark']) {
      // the visitor chooses it in the settings; what the device wants does not matter
      focus.add(await page.evaluate((scheme) => { document.documentElement.dataset.theme = scheme; return getComputedStyle(document.documentElement).getPropertyValue('--color-focus') }, scheme))
      await page.evaluate(() => { window.fresh({ color: 0x111111 }); document.activeElement?.blur() })
      await mouse.move(-15, -15)
      seen[`${scheme}, before`] = await coloured()
      await page.keyboard.press('Tab')
      seen[`${scheme}, Tab`] = await coloured()
      await shot(`ring-${scheme}`)
      for (const [name, who] of Object.entries({ mouse, touch, pen })) {
        await page.evaluate(() => { document.activeElement?.blur(); window.board.load([], { undoable: false }) })
        await stroke(who, line(300, 300, 600, 400))
        if (who === mouse || who === pen) await who.move(-15, -15)
        seen[`${scheme}, ${name}`] = await coloured()
      }
      await key('ArrowRight')
      seen[`${scheme}, a key after the pen`] = await coloured()
      await mouse.down(300, 500); await mouse.move(400, 500); await mouse.up(400, 500); await mouse.move(-15, -15)
      seen[`${scheme}, the mouse again`] = await coloured()
    }
    await page.evaluate(() => { delete document.documentElement.dataset.theme })
    // a button that switches itself off hands the focus on to the paper, a frame later
    await page.evaluate(() => {
      window.fresh({ color: 0x111111 })
      const button = document.createElement('button')
      button.id = 'off'
      button.style.cssText = 'position:absolute;left:300px;top:700px;width:80px;height:30px'
      button.onclick = () => { button.disabled = true; requestAnimationFrame(() => document.querySelector('.ink').focus({ preventScroll: true })) }
      document.body.append(button)
    })
    const handed = async (name, press) => { await page.evaluate(() => { document.activeElement?.blur(); document.querySelector('#off').disabled = false }); await press(); await wait(120); seen[name] = { ...(await coloured()), on: await page.evaluate(() => document.activeElement.className) } }
    await handed('handed on by the mouse', () => page.click('#off'))
    await mouse.move(-15, -15)
    await handed('handed on by a key', async () => { await page.focus('#off'); await key('Enter') })
    await page.click('#off').catch(() => {})
    await handed('handed on by the mouse again', () => page.click('#off'))
    await page.evaluate(() => document.querySelector('#off').remove())
    const whole = Object.entries(seen).filter(([k]) => /Tab|a key/.test(k)), none = Object.entries(seen).filter(([k]) => !/Tab|a key/.test(k))
    check('the keyboard brings a whole ring, on light and on dark, each in its own blue', focus.size === 2 && whole.every(([, v]) => v.sides === 4), { ...Object.fromEntries(whole), focus: [...focus] })
    check('a mouse, a finger or a pen bring nothing, not even at the corners', none.every(([, v]) => !v.n), Object.fromEntries(none))
  },

  /** A long stroke costs no more per event than a short one, on an empty paper and on a full one. */
  async long({ page }) {
    for (const [tool, size, opacity] of [['pencil', 3, 1], ['pencil', 14, 1], ['pen', 6, 1], ['brush', 31, 1], ['brush', 80, 1], ['marker', 33, 0.6], ['spray', 99, 0.8], ['eraser', 60, 1]]) for (const full of [false, true]) {
      const r = await page.evaluate(async (settings, full) => {
        window.fresh({ mirror: false, color: 0x2a62d8, ...settings })
        const { board } = window
        // as full as a sheet can be and still have room for this stroke
        let crowd = 0
        if (full) for (crowd = 1490; crowd > 0; crowd -= 70) {
          board.load(window.crowd(crowd), { undoable: false })
          const terms = board.room.next(board.marks, 1, { size: settings.size })
          if (terms && terms.points > 5100 && terms.ink > 20_000) break
        }
        if (full) await window.idle()
        window.pixels()
        const spot = (i) => { const a = i / 90; return [420 + Math.cos(a) * (120 + 200 * Math.sin(i / 700)) , 340 + Math.sin(a * 1.3) * 220] }, zero = performance.now()
        // a hundred and twenty-five a second, as from a real mouse, however fast they are given here
        const ev = (type, i) => { const [x, y] = spot(i); return Object.defineProperty(new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', buttons: 1, button: type === 'pointerdown' ? 0 : -1, bubbles: true, isPrimary: true }), 'timeStamp', { value: zero + i * 8 }) }
        const root = document.querySelector('.ink'), time = (from, to) => { const t = performance.now(); for (let i = from; i < to; i++) root.dispatchEvent(ev('pointermove', i)); const js = performance.now() - t; window.flush(); return [js / (to - from), (performance.now() - t) / (to - from)] }
        root.dispatchEvent(ev('pointerdown', 0))
        time(1, 20)
        const short = time(20, 60)
        time(60, 5000)
        const points = board.live.marks[0].p.length / 3, long = time(5000, 5040)
        const lift = performance.now(); dispatchEvent(ev('pointerup', 5040)); const up = performance.now() - lift
        return { points, short, long, up, crowd }
      }, { tool, size, opacity }, full)
      check(`${tool} ${size} ${full ? `on ${r.crowd} marks` : 'on empty paper'}`, r.long[1] < Math.max(2.2, r.short[1] * 1.6) && r.long[1] < 5 && r.up < 60, `ms per event, script / with drawing: at 50 points ${r.short.map((v) => v.toFixed(2)).join(' / ')}, at ${r.points} points ${r.long.map((v) => v.toFixed(2)).join(' / ')}; lifting the pen ${r.up.toFixed(1)}`)
    }
  },
}

/* ------------------------------------------------------------------ */

const release = await acquire()
let browser, server
try {
  server = await serve()
  browser = await puppeteer.launch({
    executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--no-first-run', '--disable-extensions', '--js-flags=--max-old-space-size=768'], defaultViewport: { width: 840, height: 680, deviceScaleFactor: dpr },
  })
  const page = await browser.newPage(), cdp = await page.createCDPSession()
  page.on('pageerror', (e) => { results.push(false); console.error('page error:', e.stack ?? e.message ?? e) })
  page.on('console', (m) => console.log(`[${m.type()}]`, m.text()))
  await page.goto(`http://127.0.0.1:${server.address().port}/`)
  if (process.env.ONLY) await page.evaluate((only) => { window.only = only }, process.env.ONLY)
  for (const [name, run] of Object.entries(checks)) {
    if (args.length && !args.includes(name)) continue
    const began = performance.now()
    console.log(name)
    await page.evaluate(() => window.fresh())
    // said at once: with the browser gone, everything still under way complains too and buries it
    try { await run({ page, cdp, browser, hand: hands(page, cdp), shot: (f) => page.screenshot({ path: path.join(out, `${f}-${dpr}x.png`) }) }) } catch (e) { check(`${name} got to its end`, false, String(e?.stack ?? e).split('\n').slice(0, 6).join('\n')) }
    console.log(`        ${((performance.now() - began) / 1000).toFixed(1)} s`)
  }
  console.log(results.every(Boolean) ? `all ${results.length} fine` : `${results.filter((r) => !r).length} of ${results.length} failed`, '· pictures in', out)
} finally {
  await shut(browser)
  server?.close()
  server?.closeAllConnections()
  release()
}
process.exitCode = results.every(Boolean) ? 0 : 1
