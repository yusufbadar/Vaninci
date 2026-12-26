#!/usr/bin/env node
/**
 * Makes src/engine/scene/weights.ts: how much every measurable trait of a doodle speaks for every kind of thing.
 *
 *   node tools/weights.mjs <folder> [--fetch]     makes the table (about five minutes of a processor, 0.7 GB of memory)
 *   node tools/weights.mjs <folder> --judge       reads the drawings that were left out with the whole engine
 *
 * FROM WHAT
 * Doodles from Quick, Draw! by Google (https://github.com/googlecreativelab/quickdraw-dataset), licensed CC BY 4.0, the credit
 * is on the site's page of credits. <folder> holds one <category>.json for each category: { name, drawings }, a drawing being a
 * list of strokes [xs, ys]. --fetch gets the missing ones: the first 250 KB of each public file and no more, about 300 to 1,200
 * drawings. Up to 900 drawings of every category we have a name for are used, and up to 120 of each of some 185 others, from
 * which it learns to keep quiet. How many it was in the end stands at the head of the table.
 *
 * WHAT WAS LEFT OUT
 * A third of the people's drawings is never looked at here, so that the engine can be judged on them: the test halves of
 * tests/fixtures/quickdraw and every fourth of all others. The 35 categories in tests/fixtures/quickdraw/distractors are left
 * out altogether: they stand for everything that nobody has thought of.
 *
 * HOW: ordinary statistics, a multinomial logistic regression. No neural network, and nothing of this runs on the site.
 * 1  Each drawing comes with its mirror image and three copies as if by another hand: turned by up to ten degrees, stretched,
 *    shaken; a stroke joined to the next, cut in two, turned round or forgotten. synth.mjs adds hearts, stick figures and firs,
 *    which the players were never asked for. Halves of drawings, first strokes and two things run together teach it what is
 *    less or more than one thing.
 *    About half of the single things in our own fixtures (tests/fixtures/careful.json) teach it what careful drawings look like;
 *    the other half is kept for the test.
 * 2  src/engine/scene/features.ts describes them all in the same 413 numbers. The 130 whose squares tell most count twice.
 * 3  The regression finds one weight for each trait and kind, so that adding them up tells the kinds apart as well as it can.
 * 4  Three times a third is held back to learn how far a sum can be trusted, for each kind (TRUST).
 *    Names that came later (LATER) are learned after the others in the same way, with the weights of the others held fast.
 * 5  The weights are rounded to steps of 0.055 and written down with one character each.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { gzipSync } from 'node:zlib'
import { inkOf as tidied } from '../src/engine/scene/clean.ts'
import { features, SIZE } from '../src/engine/scene/features.ts'
import { measure } from '../src/engine/scene/geom.ts'
import { group } from '../src/engine/scene/group.ts'
import { FIND } from '../src/engine/scene/parts.ts'
import { makeSynth, rng } from './synth.mjs'

const ROOT = path.join(import.meta.dirname, '..'), FIXTURES = path.join(ROOT, 'tests/fixtures/quickdraw'), OUT = path.join(ROOT, 'src/engine/scene/weights.ts')
const [DIR] = process.argv.slice(2).filter((a) => !a.startsWith('--')), has = (flag) => process.argv.includes(flag)
if (!DIR) throw new Error('usage: node tools/weights.mjs <folder> [--fetch] [--judge]')
const FOLDS = 3, MOST = 900, MOST_OTHER = 120, MADE_UP = 298, SCRAPS = 4800, COPIES = 3, ROUNDS = 8, SQUARES = 130, CARE = 3, STEP = 0.055, REACH = 6, UNKNOWN = 0.3, SCRAP = 0.3

/** Category -> the kind it teaches. A dash marks what we learn to know in order to keep quiet about it. */
const KNOWN = {
  sun: 'sun', moon: 'moon', star: 'star', cloud: 'cloud', house: 'house', tree: 'tree', 'palm tree': 'palm', mountain: 'mountain', flower: 'flower', grass: 'grass',
  ocean: 'water', river: 'water', sailboat: 'boat', bird: 'bird', fish: 'fish', cat: 'cat', dog: 'dog', face: 'face', 'smiley face': 'face', eye: 'eye', butterfly: 'butterfly',
  car: 'car', apple: 'apple', vase: 'vase', 'house plant': '-plant', mushroom: 'mushroom', castle: 'castle', church: 'house', bridge: 'bridge', rainbow: 'rainbow', rain: 'rain',
  lightning: 'lightning', snowman: 'snowman', candle: 'candle', guitar: 'guitar', 'wine glass': 'cup', cup: 'cup', umbrella: 'umbrella', 'hot air balloon': 'balloon',
  airplane: 'airplane', bicycle: 'bicycle', rabbit: 'rabbit', fence: 'fence', hand: '-hand', line: '-line', circle: '-circle', square: '-square', triangle: '-triangle',
  squiggle: '-squiggle', zigzag: '-zigzag', 'The Mona Lisa': '-sitter',
}
/** Names that came later. They are learned on top of the others, whose weights stay as they are: so an old name can only get lost where a new one fits better. */
const LATER = {
  horse: 'horse', 'teddy-bear': 'bear', bear: 'bear', elephant: 'elephant', cow: 'cow', duck: 'duck', snail: 'snail', chair: 'chair', table: 'table', tent: 'tent', campfire: 'campfire',
  cake: 'cake', 'birthday cake': 'cake', 'ice cream': 'icecream',
}
/**
 * A visitor draws a sun or a house far more often than any of these, so in doubt the old name wins: how much more often, as log odds. The
 * names that take something away from the old ones are held back the most: a cow from dogs, a table from bridges, a duck from birds.
 */
const HELD = { chair: 0.5, icecream: 0.6, snail: 0.8, campfire: 0.8, elephant: 0.9, tent: 1, cake: 1, table: 1.1, cow: 1.25, horse: 1.25, bear: 1.25, duck: 1.25 }, held = (c) => HELD[LATER[c]] ?? 0
/** Four legs under a long body, and none of our names: one sum for all of them, so that they are not taken for dogs. */
const BEASTS = ['zebra', 'camel', 'giraffe', 'sheep', 'rhinoceros'], BEAST = 'beast'
/** From synth.mjs: what the players never drew, and tidy versions of what they did, on which nothing is ever measured. */
const MADE = { heart: 'heart', figure: 'figure', conifer: 'conifer' }, TIDY = { tree: 'tree', flower: 'flower', cypress: 'conifer', house: 'house' }
/** Too close to one of ours to be called unknown, or half heads and half bodies. */
const NEAR = new Set([
  'coffee cup', 'mug', 'bush', 'broccoli', 'banana', 'boomerang', 'goatee', 'beard', 'animal migration', 'swan', 'flamingo', 'parrot', 'penguin', 'owl', 'shark', 'whale', 'dolphin', 'van', 'police car', 'pickup truck',
  'school bus', 'truck', 'bus', 'ambulance', 'firetruck', 'motorbike', 'speedboat', 'cruise ship', 'canoe', 'aircraft carrier', 'skyscraper', 'hospital', 'hurricane', 'tornado', 'violin', 'cello',
  'The Eiffel Tower', 'The Great Wall of China', 'camouflage', 'picture frame', 'mermaid', 'moustache', 'wheel', 'lollipop', 'garden hose', 'wine bottle', 'mouth', 'tractor', 'bulldozer', 'feather', 'watermelon', 'blueberry',
  'soccer ball', 'baseball', 'pig', 'lion', 'tiger', 'raccoon', 'panda', 'hedgehog', 'squirrel', 'mouse', 'kangaroo', 'monkey',
])
/** Half of these is still the same thing. */
const LOOSE = new Set(['rain', 'grass', 'fence', 'star', 'ocean', 'river', 'rainbow', 'line', 'circle', 'square', 'triangle', 'squiggle', 'zigzag', 'hand', 'house plant'])

/* ------------------------------------------------------------------ the drawings */

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), json = (p) => JSON.parse(readFileSync(p, 'utf8')), ink = (d) => d.map(([x, y]) => ({ x, y }))
const strange = new Set(readdirSync(path.join(FIXTURES, 'distractors')).map((f) => f.replace('.json', '')))
const fixture = (c) => { const p = path.join(FIXTURES, `${slug(c)}.json`); return existsSync(p) ? json(p) : { tune: [], test: [] } }

async function fetchMissing() {
  mkdirSync(DIR, { recursive: true })
  const list = await (await fetch('https://raw.githubusercontent.com/googlecreativelab/quickdraw-dataset/master/categories.txt')).text()
  for (const c of list.split('\n').map((s) => s.trim()).filter(Boolean)) {
    const out = path.join(DIR, `${slug(c)}.json`)
    if (existsSync(out) || strange.has(slug(c))) continue
    const r = await fetch(`https://storage.googleapis.com/quickdraw_dataset/full/simplified/${encodeURIComponent(c)}.ndjson`, { headers: { Range: 'bytes=0-255999', 'User-Agent': 'generic-client/1.0' } })
    if (r.status !== 206) { await r.body?.cancel(); console.log('skipped', c, r.status); continue }
    const drawings = []
    for (const l of (await r.text()).split('\n').slice(0, -1)) try { const d = JSON.parse(l); if (d.recognized) drawings.push(d.drawing.map((s) => [s[0], s[1]])) } catch { /* the last line is cut */ }
    writeFileSync(out, JSON.stringify({ name: c, drawings }))
  }
}

/** The people's drawings of a category: the ones to learn from, and the ones nobody may learn from. */
function people(c) {
  const p = path.join(DIR, `${slug(c)}.json`), { tune, test } = fixture(c), seen = new Set([...tune, ...test].map((d) => JSON.stringify(d))), rest = existsSync(p) ? json(p).drawings.filter((d) => !seen.has(JSON.stringify(d))) : []
  return { learn: [...tune, ...rest.filter((_, i) => i % 4 !== 3)].map(ink), kept: rest.filter((_, i) => i % 4 === 3).map(ink) }
}

const length = (s) => { let l = 0; for (let i = 1; i < s.x.length; i++) l += Math.hypot(s.x[i] - s.x[i - 1], s.y[i] - s.y[i - 1]); return l }, inkOf = (d) => d.reduce((a, s) => a + length(s) + 4, 0)
const boxOf = (d) => { const x = d.flatMap((s) => [...s.x]), y = d.flatMap((s) => [...s.y]); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)] }
const mirror = (d) => { const e = boxOf(d)[2]; return d.map((s) => ({ x: s.x.map((v) => e - v), y: [...s.y] })) }

/** The same drawing by another hand. */
function another(d, r) {
  const u = (a, b) => a + (b - a) * r(), pick = (l) => l[Math.floor(r() * l.length)], [x0, y0, x1, y1] = boxOf(d), size = Math.hypot(x1 - x0, y1 - y0) || 1, l = d.map((s) => ({ x: [...s.x], y: [...s.y] }))
  if (l.length > 3 && r() < 0.18) { // a small stroke is forgotten
    const all = l.reduce((a, s) => a + length(s), 0), small = l.filter((s) => length(s) < 0.12 * all)
    if (small.length) l.splice(l.indexOf(pick(small)), 1)
  }
  if (r() < 0.22) { // two strokes in one go
    const at = l.slice(1).map((_, i) => i).filter((i) => Math.hypot(l[i].x.at(-1) - l[i + 1].x[0], l[i].y.at(-1) - l[i + 1].y[0]) < 0.09 * size)
    if (at.length) { const i = pick(at); l.splice(i, 2, { x: [...l[i].x, ...l[i + 1].x], y: [...l[i].y, ...l[i + 1].y] }) }
  }
  if (r() < 0.22) { // one stroke in two goes, the second perhaps from its other end
    const long = l.filter((s) => s.x.length > 3 && length(s) > 0.4 * size)
    if (long.length) {
      const s = pick(long), c = 1 + Math.floor(r() * (s.x.length - 2)), a = { x: s.x.slice(0, c + 1), y: s.y.slice(0, c + 1) }, b = { x: s.x.slice(c), y: s.y.slice(c) }
      if (r() < 0.5) { b.x.reverse(); b.y.reverse() }
      l.splice(l.indexOf(s), 1, a, b)
    }
  }
  if (r() < 0.3) { const s = pick(l); s.x.reverse(); s.y.reverse() }
  const turn = u(-1, 1) * u(0.02, 0.175), c = Math.cos(turn), n = Math.sin(turn), wide = Math.exp(u(-0.15, 0.15)), high = Math.exp(u(-0.15, 0.15)), lean = u(-0.1, 0.1), shake = u(0, 0.011) * size
  return l.map((s) => {
    const L = length(s), off = 0.016 * size * Math.min(1, L / (0.3 * size) + 0.25), dx = u(-off, off), dy = u(-off, off), f = [u(1.5, 4), u(1.5, 4), u(4, 9), u(4, 9)], p = f.map(() => u(0, 6.3)), w = shake * Math.min(1, L / (0.2 * size)), out = { x: [], y: [] }
    let t = 0
    const put = (x, y) => {
      const a = x - (x0 + x1) / 2 + dx + w * (Math.sin(f[0] * 3 * t + p[0]) + 0.5 * Math.sin(f[2] * 4 * t + p[2])), b = y - (y0 + y1) / 2 + dy + w * (Math.sin(f[1] * 3 * t + p[1]) + 0.5 * Math.sin(f[3] * 4 * t + p[3])), X = wide * a + lean * b, Y = high * b
      out.x.push(c * X - n * Y); out.y.push(n * X + c * Y)
    }
    put(s.x[0], s.y[0])
    for (let i = 1; i < s.x.length; i++) {
      // a long straight piece needs points in between to be shaken
      const ax = s.x[i - 1], ay = s.y[i - 1], step = Math.hypot(s.x[i] - ax, s.y[i] - ay), m = Math.min(12, Math.floor(step / (0.09 * size))) + 1
      for (let q = 1; q <= m; q++) { t += step / m / size; put(ax + ((s.x[i] - ax) * q) / m, ay + ((s.y[i] - ay) * q) / m) }
    }
    return out
  })
}

/* ------------------------------------------------------------------ the rows: every drawing in numbers */

let late = false, heavy = 1 // are these the names that came later? and how many times does each count?
const BLOCK = 4096, X = [], rows = [] // rows: { c: which sum it belongs to, name, fold, copy: 0 for the drawing itself, 1 for others, fits: what the part finders say }
const row = (i) => X[Math.floor(i / BLOCK)].subarray((i % BLOCK) * SIZE, (i % BLOCK) * SIZE + SIZE)
/** What is being added up: one sum for each category, then one for everything unknown and one for scraps. */
const SUMS = [...Object.keys(KNOWN), BEAST, ...Object.keys(MADE), ...Object.keys(LATER), '-none', '-scrap'], KIND = SUMS.map((c) => KNOWN[c] ?? LATER[c] ?? MADE[c] ?? (c === BEAST ? '-beast' : c)), NONE = SUMS.length - 2, HEAP = SUMS.length - 1
const KINDS = [...new Set(KIND.slice(0, NONE))], FOUND = KINDS.filter((k) => FIND[k])

function put(c, name, fold, d, copy) {
  if (rows.length % BLOCK === 0) X.push(new Float32Array(BLOCK * SIZE))
  const g = group(d.map((s) => measure(s.x, s.y))), F = features(g)
  if (!F.every(Number.isFinite)) throw new Error(`not a number in ${name}`)
  rows.push({ c, name, fold, copy, late, heavy, fits: copy ? null : FOUND.map((k) => { const f = FIND[k](g)?.fit ?? 0; return f < 0.25 ? 0 : f < 0.6 ? 1 : 2 }) })
  row(rows.length - 1).set(F)
}

const used = { known: 0, other: 0, others: 0, careful: 0 }
function describe() {
  const r = rng(4242), whole = [], lines = [], circles = []
  const add = (c, name, fold, d, { flip = true, copies = COPIES, tidy = 0 } = {}) => {
    put(c, name, fold, d, tidy)
    if (flip) put(c, name, fold, mirror(d), 1)
    for (let k = 0; k < copies; k++) { const a = another(d, r); put(c, name, fold, r() < 0.5 ? mirror(a) : a, 1) }
  }
  for (const c of [...Object.keys(KNOWN), ...BEASTS]) {
    const all = people(c).learn.slice(0, c in KNOWN ? MOST : 200)
    if (!all.length) throw new Error(`no drawings of ${c} in ${DIR}: try --fetch`)
    if (c === 'line') lines.push(...all.slice(0, MADE_UP))
    if (c === 'circle') circles.push(...all.slice(0, MADE_UP))
    used.known += all.length
    all.forEach((d, i) => { add(SUMS.indexOf(c in KNOWN ? c : BEAST), c, i % FOLDS, d); if (d.length > 1) whole.push({ c, fold: i % FOLDS, d }) })
  }
  const synth = makeSynth({ circles, lines, seed: 11 })
  for (const c in MADE) for (let i = 0; i < MADE_UP; i++) add(SUMS.indexOf(c), c, i % FOLDS, synth[c]())
  for (const c in TIDY) for (let i = 0; i < MADE_UP; i++) add(SUMS.indexOf(c in KNOWN ? c : TIDY[c]), `tidy ${c}`, i % FOLDS, synth[c](), { tidy: 1 })
  const place = (c) => (c.length * 7919 + c.charCodeAt(0) * 31) % 211, others = readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => json(path.join(DIR, f)).name).filter((c) => !(c in KNOWN) && !(c in LATER) && !NEAR.has(c) && !BEASTS.includes(c) && !strange.has(slug(c))).sort((a, b) => place(a) - place(b) || (a < b ? -1 : 1))
  used.others = others.length
  others.forEach((c, k) => people(c).learn.slice(0, MOST_OTHER).forEach((d, i) => { used.other++; add(NONE, c, k % FOLDS, d, { flip: false, copies: i % 2 }); if (d.length > 1) whole.push({ c, fold: k % FOLDS, d }) }))

  // pieces of things, first strokes, and two things side by side with neither the lesser part
  const pick = (l) => l[Math.floor(r() * l.length)], u = (a, b) => a + (b - a) * r(), some = { flip: false }
  const run = (d, a, b) => { const n = 1 + Math.floor(r() * (d.length - 1)), i = Math.floor(r() * (d.length - n + 1)), p = d.slice(i, i + n), share = inkOf(p) / inkOf(d); return share >= a && share <= b ? p : null }
  /** `one`: the drawings to take apart; `other`: what may stand beside them. */
  const scraps = (one, other, many) => {
    const firm = one.filter((w) => !LOOSE.has(w.c) && w.d.length > 2), [by, beside] = [one, other].map((l) => Array.from({ length: FOLDS }, (_, f) => l.filter((w) => w.fold === f && w.d.length > 2)))
    for (let made = 0; made < many; ) { const w = pick(firm), p = run(w.d, 0.12, 0.55); if (p && (p.length > 1 || r() < 0.3)) add(HEAP, 'a piece', w.fold, p, { ...some, copies: made++ % 2 }) }
    for (let made = 0; made < many; ) { const w = pick(firm), p = w.d.slice(0, 1 + Math.floor(r() * (w.d.length - 1))), share = inkOf(p) / inkOf(w.d); if (share > 0.1 && share < 0.6 && (p.length > 1 || r() < 0.25)) add(HEAP, 'first strokes', w.fold, p, { ...some, copies: made++ % 2 }) }
    for (let made = 0; made < many; ) {
      const a = pick(by[made % FOLDS]), b = pick(beside[made % FOLDS]), p = r() < 0.5 ? a.d : run(a.d, 0.2, 0.9), q = r() < 0.5 ? b.d : run(b.d, 0.2, 0.9)
      if (!p || !q || a.c === b.c) continue
      const A = boxOf(p), B = boxOf(q), k = (u(0.35, 1.5) * Math.hypot(A[2] - A[0], A[3] - A[1])) / (Math.hypot(B[2] - B[0], B[3] - B[1]) || 1), w = (B[2] - B[0]) * k, h = (B[3] - B[1]) * k, level = r() < 0.5
      const dx = level ? A[2] - w * u(-0.05, 0.3) : u(A[0] - w * 0.3, A[2] - w * 0.7), dy = level ? u(A[1] - h * 0.2, A[3] - h * 0.8) : A[3] - h * u(-0.05, 0.3), moved = q.map((s) => ({ x: s.x.map((v) => dx + (v - B[0]) * k), y: s.y.map((v) => dy + (v - B[1]) * k) })), share = inkOf(p) / (inkOf(p) + inkOf(moved))
      if (share >= 0.25 && share <= 0.75) add(HEAP, 'two things', a.fold, r() < 0.5 ? [...p, ...moved] : [...moved, ...p], { ...some, copies: made++ % 2 })
    }
  }
  scraps(whole, whole, SCRAPS)

  // drawings that somebody took a minute for look different: closed walls, round wheels, every part in its place
  const sum = (kind) => SUMS.findIndex((c) => (KNOWN[c] ?? MADE[c]) === kind)
  json(path.join(ROOT, 'tests/fixtures/careful.json')).learn.forEach(([file, kind, marks], i) => {
    const board = json(path.join(ROOT, `tests/fixtures/${file}.json`)).marks, d = marks.map((m) => { const { pts } = tidied(board[m]); return { x: pts.filter((_, q) => q % 2 === 0), y: pts.filter((_, q) => q % 2 === 1) } }).map((l) => ({ x: Array.from(l.x), y: Array.from(l.y) }))
    used.careful++
    heavy = CARE
    add(sum(kind), `careful ${kind}`, i % FOLDS, d, { copies: 14, tidy: 1 })
    heavy = 1
  })

  late = true
  const more = []
  for (const c in LATER) {
    const all = people(c).learn.slice(0, MOST)
    if (!all.length) throw new Error(`no drawings of ${c} in ${DIR}: try --fetch`)
    used.known += all.length
    all.forEach((d, i) => { add(SUMS.indexOf(c), c, i % FOLDS, d); if (d.length > 1) more.push({ c, fold: i % FOLDS, d }) })
  }
  if (more.length) scraps(more, [...whole, ...more], SCRAPS / 4)
}

/* ------------------------------------------------------------------ the regression */

/** Mean and spread of every feature. */
function scale() {
  const N = rows.length, mean = new Float64Array(SIZE), v = new Float64Array(SIZE)
  for (let i = 0; i < N; i++) { const x = row(i); for (let a = 0; a < SIZE; a++) mean[a] += x[a] / N }
  for (let i = 0; i < N; i++) { const x = row(i); for (let a = 0; a < SIZE; a++) v[a] += (x[a] - mean[a]) ** 2 / N }
  // two digits will do, as long as everybody works with the same two
  return { centre: Array.from(mean, (m) => +m.toPrecision(2)), scale: Array.from(v, (q) => +(1 / (Math.sqrt(q) + 1e-3)).toPrecision(2)) }
}

/** A row the way the sums see it: about the mean, in units of the spread, then the squares, then a one. */
const reader = ({ centre, scale }, squares) => (i, out, at) => {
  const x = row(i)
  for (let a = 0; a < SIZE; a++) out[at + a] = Math.max(-REACH, Math.min(REACH, (x[a] - centre[a]) * scale[a]))
  for (let s = 0; s < squares.length; s++) out[at + SIZE + s] = 0.3 * (out[at + squares[s]] ** 2 - 1)
  out[at + SIZE + squares.length] = 1
}

/**
 * The weights that tell the sums of all rows outside the fold `hold` apart, in small steps downhill (Adam), averaged over the
 * last ones. Without `base` those of the first names; with it (their weights) those of the names that came later.
 */
function regress(units, squares, hold, rounds, base = null) {
  const K = SUMS.length, d = SIZE + squares.length + 1, B = 64, TINY = 0.02 / B, r = rng(5), load = reader(units, squares), ids = rows.map((_, i) => i).filter((i) => rows[i].fold !== hold && (base || !rows[i].late)), N = ids.length
  const isLater = (k) => SUMS[k] in LATER, on = SUMS.map((_, k) => k).filter((k) => isLater(k) === !!base), set = base ? SUMS.map((_, k) => k).filter((k) => !isLater(k)) : [], A = on.length
  // every category counts the same, however many drawings it has, with three unknown things and three scraps to every ten
  const known = NONE - (base ? 0 : Object.keys(LATER).length), share = SUMS.map((_, c) => (c === NONE ? (UNKNOWN * 65 * known) / 55 : c === HEAP ? (SCRAP * 65 * known) / 55 : base || !isLater(c) ? 1 : 0)), count = new Float64Array(K), all = share.reduce((a, b) => a + b, 0)
  for (const i of ids) count[rows[i].c]++
  const weight = share.map((s, c) => (s ? Math.min(4, ((s / all) * N) / count[c]) / B : 0))
  const [W, G, m, v, mean] = Array.from({ length: 5 }, () => new Float64Array(A * d)), V = new Float64Array(B * d), sum = new Float64Array(A + 3), steps = rounds * Math.ceil(N / B)
  // what the sums that stay as they are come to, once for each row
  const S = set.length, given = new Float32Array(base ? rows.length * S : 0)
  if (base) for (const i of ids) { load(i, V, 0); for (let q = 0; q < S; q++) { let t = 0; for (let a = 0, o = set[q] * d; a < d; a++) t += base.W[o + a] * V[a]; given[i * S + q] = t } }
  let step = 0, taken = 0
  for (let round = 0; round < rounds; round++) {
    for (let i = N - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = ids[i]; ids[i] = ids[j]; ids[j] = t }
    for (let from = 0; from < N; from += B) {
      const n = Math.min(B, N - from), rate = 0.004 * (1 - step / steps)
      G.fill(0)
      for (let q = 0; q < n; q++) {
        const at = q * d, i = ids[from + q], own = rows[i].c
        load(i, V, at)
        // four sums at a time
        for (let k = 0; k < A; k += 4) {
          const o0 = k * d, o1 = Math.min(k + 1, A - 1) * d, o2 = Math.min(k + 2, A - 1) * d, o3 = Math.min(k + 3, A - 1) * d
          let s0 = 0, s1 = 0, s2 = 0, s3 = 0
          for (let a = 0; a < d; a++) { const x = V[at + a]; s0 += W[o0 + a] * x; s1 += W[o1 + a] * x; s2 += W[o2 + a] * x; s3 += W[o3 + a] * x }
          sum[k] = s0; sum[k + 1] = s1; sum[k + 2] = s2; sum[k + 3] = s3
        }
        let top = -Infinity, total = 0
        for (let k = 0; k < A; k++) if (sum[k] > top) top = sum[k]
        for (let k = 0; k < S; k++) if (given[i * S + k] > top) top = given[i * S + k]
        for (let k = 0; k < S; k++) total += Math.exp(given[i * S + k] - top)
        for (let k = 0; k < A; k++) total += sum[k] = Math.exp(sum[k] - top)
        for (let k = 0; k < A; k++) {
          let g = weight[own] * rows[i].heavy * (sum[k] / total - (on[k] === own ? 1 : 0))
          // a tiny step is taken only now and then, and is larger then: the same on average, for a fraction of the work
          if (Math.abs(g) < TINY) { if (r() * TINY > Math.abs(g)) continue; g = g < 0 ? -TINY : TINY }
          for (let a = 0, o = k * d; a < d; a++) G[o + a] += g * V[at + a]
        }
      }
      step++
      const c1 = rate / (1 - 0.9 ** step), c2 = 1 / (1 - 0.999 ** step)
      for (let p = 0; p < W.length; p++) { const g = G[p] + 3e-4 * W[p]; m[p] = 0.9 * m[p] + 0.1 * g; v[p] = 0.999 * v[p] + 0.001 * g * g; W[p] -= (c1 * m[p]) / (Math.sqrt(v[p] * c2) + 1e-6) }
      if (step > steps * 0.6) { taken++; for (let p = 0; p < W.length; p++) mean[p] += W[p] }
    }
  }
  // adding the same to all sums changes nothing: the scraps become the zero line and need no weights
  const out = base ? Float64Array.from(base.W) : new Float64Array(K * d), zero = base ? -1 : on.indexOf(HEAP)
  on.forEach((k, q) => { for (let a = 0; a < d; a++) out[k * d + a] = (mean[q * d + a] - (zero < 0 ? 0 : mean[zero * d + a])) / taken })
  return { d, W: out }
}
/** Rounded as they will be written down; the last of each row, where the sum begins, stays as it is. */
const rounded = ({ d, W }) => ({ d, W: W.map((w, p) => (p % d === d - 1 ? +w.toPrecision(5) : Math.max(-31, Math.min(31, Math.round(w / STEP))) * STEP)) })

/** All of them: first the ones that were there first, then the later ones on top. */
const both = (units, squares, hold) => {
  const old = rounded(regress(units, squares, hold, ROUNDS))
  if (!Object.keys(LATER).length) return old
  const { d, W } = regress(units, squares, hold, ROUNDS, old)
  // how far to trust a name is worked out after that
  SUMS.forEach((c, k) => { W[k * d + d - 1] -= held(c) })
  return rounded({ d, W })
}

/* ------------------------------------------------------------------ how far to trust a sum */

const logSum = (v) => { const m = Math.max(...v); return m + Math.log(v.reduce((s, x) => s + Math.exp(x - m), 0)) }, clip = (s) => Math.max(-12, Math.min(12, s))
/** Weighted logistic regression of right or wrong on a few numbers, pulled toward `prior`. */
function trust(list, prior) {
  const w = [...prior], n = w.length
  for (let it = 0; it < 40; it++) {
    const A = w.map((v, i) => [...w.map((_, j) => (i === j ? 1 : 0)), prior[i] - v])
    for (const [x, y, q] of list) { const p = 1 / (1 + Math.exp(-x.reduce((s, v, i) => s + v * w[i], 0))), h = q * p * (1 - p); for (let i = 0; i < n; i++) { if (!x[i]) continue; A[i][n] += q * (y - p) * x[i]; for (let j = 0; j < n; j++) A[i][j] += h * x[i] * x[j] } }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (j !== i) { const f = A[j][i] / A[i][i]; for (let k = i; k <= n; k++) A[j][k] -= f * A[i][k] }
    const d = A.map((r, i) => r[n] / r[i])
    d.forEach((v, i) => { w[i] += Math.max(-1, Math.min(1, v)) })
    if (d.every((v) => Math.abs(v) < 1e-5)) break
  }
  return w
}

/** Reads every drawing with weights that have not seen it, and learns from that when to believe a sum. */
function calibrate(units, squares) {
  const seen = []
  for (let f = 0; f < FOLDS; f++) {
    const { d, W } = both(units, squares, f), V = new Float32Array(d), load = reader(units, squares)
    rows.forEach((r, i) => {
      if (r.fold !== f || r.copy) return
      load(i, V, 0)
      const sums = SUMS.map((_, k) => { let s = 0; for (let a = 0, o = k * d; a < d; a++) s += W[o + a] * V[a]; return s }), all = [...KINDS.map((k) => Math.max(...sums.filter((_, j) => KIND[j] === k))), sums[NONE], sums[HEAP]], z = logSum(all)
      seen.push({ r, truth: r.c < NONE ? KIND[r.c] : '', odds: KINDS.map((_, j) => { const p = Math.exp(all[j] - z); return p > 0.999 ? all[j] - logSum(all.filter((_, q) => q !== j)) : Math.log(Math.max(p, 1e-9) / (1 - p)) }) })
    })
    console.log(`  fold ${f + 1} of ${FOLDS} read`)
  }
  // what is drawn less often counts less here as well
  const share = (q) => (SUMS[q.r.c] === BEAST ? 0.25 : Math.exp(-held(SUMS[q.r.c]))), known = seen.filter((q) => q.r.c < NONE), nKnown = known.reduce((s, q) => s + share(q), 0), nOther = seen.filter((q) => q.r.c === NONE).length, nScrap = seen.length - known.length - nOther
  for (const q of seen) q.w = q.r.c === HEAP ? (SCRAP * nKnown) / nScrap : q.r.c === NONE ? (UNKNOWN * nKnown) / nOther : share(q)
  const facts = (q, j) => { const at = FOUND.indexOf(KINDS[j]), f = at < 0 ? 2 : q.r.fits[at]; return [1, clip(q.odds[j]), +(f === 0), +(f === 1)] }, pool = [], per = KINDS.map(() => [])
  for (const q of seen) KINDS.forEach((k, j) => { if (q.odds[j] > -7) { const e = [facts(q, j), +(k === q.truth), q.w]; pool.push(e); per[j].push(e) } })
  const common = trust(pool, [0, 1, 0, 0]), T = per.map((l) => trust(l, common))
  let said = 0, right = 0, named = 0, can = 0
  for (const q of seen) {
    let best = -1, top = -Infinity
    KINDS.forEach((_, j) => { if (q.odds[j] < -7) return; const v = facts(q, j).reduce((s, x, i) => s + x * T[j][i], 0); if (v > top) { top = v; best = j } })
    const quiet = best < 0 || KINDS[best][0] === '-' || top < Math.log(3)
    if (q.truth && q.truth[0] !== '-') { can++; if (!quiet && KINDS[best] === q.truth) named++ }
    if (!quiet) { said += q.w; if (KINDS[best] === q.truth) right += q.w }
  }
  return { T, told: `of the drawings held back it names ${((100 * named) / can).toFixed(1)} % at a confidence of 0.75, and ${((100 * right) / said).toFixed(1)} % of its names are right` }
}

/* ------------------------------------------------------------------ all of it */

/** The engine on the drawings that were left out above, one on each sheet. */
async function judge() {
  const { analyze } = await import('../src/engine/scene/analyze.ts'), n = { right: 0, silent: 0, wrong: 0 }, odd = { alone: 0, named: 0 }, bad = {}
  /** Besides its own name: what else is a fair thing to say. */
  const FAIR = { house: ['castle'], conifer: ['tree'], tree: ['conifer'], palm: ['tree'], mountain: ['hill'], water: ['hill', 'path'], rain: ['cloud'], '-plant': ['flower', 'vase'], '-sitter': ['face', 'figure'] }
  const read = (d) => { const [a, b, x, y] = boxOf(d), k = 460 / Math.max(x - a, y - b, 1), marks = d.map((s) => ({ t: 'pencil', c: 0x111111, s: 5, o: 1, p: s.x.flatMap((v, i) => [500 + (v - (a + x) / 2) * k, 420 + (s.y[i] - (b + y) / 2) * k, 0.5]) })), s = analyze({ v: 1, marks }); return [...s.objects.map((o) => o.kind).filter((o) => o !== 'form' && o !== 'line'), ...(s.strokes.some((q) => q.role === 'horizon') ? ['horizon'] : [])] }
  for (const [c, kind] of Object.entries({ ...KNOWN, ...LATER })) for (const d of [...people(c).kept.slice(0, 90), ...fixture(c).test.map(ink)]) {
    const said = read(d)
    if (kind[0] === '-' && !FAIR[kind]) { odd[said.filter((k) => k !== 'horizon').length ? 'named' : 'alone']++; continue }
    const names = said.filter((k) => k !== 'horizon' || kind === 'water'), v = names.some((k) => k === kind || FAIR[kind]?.includes(k) || k === 'horizon') ? 'right' : names.length ? 'wrong' : 'silent'
    n[v]++
    if (v === 'wrong') { const k = `${c} as ${names[0]}`; bad[k] = (bad[k] ?? 0) + 1 }
  }
  const all = n.right + n.silent + n.wrong, p = (v, of) => `${((100 * v) / of).toFixed(1)} %`
  console.log(`${all} drawings nobody learned from: right ${p(n.right, all)}, silent ${p(n.silent, all)}, wrong ${p(n.wrong, all)}; of the names ${p(n.right, n.right + n.wrong)} are right`)
  console.log(`plain shapes, hands and rabbits left alone: ${p(odd.alone, odd.alone + odd.named)} of ${odd.alone + odd.named}`)
  console.log(`most often wrong: ${Object.entries(bad).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => `${k} ${v}`).join(', ')}`)
}

if (has('--fetch')) await fetchMissing()
if (has('--judge')) { await judge(); process.exit() }

describe()
const units = scale(), CATEGORIES = Object.keys(KNOWN).length + Object.keys(LATER).length + BEASTS.length
console.log(`${used.known} drawings of ${CATEGORIES} categories, ${used.other} of ${used.others} others, ${rows.length} descriptions of ${SIZE} numbers`)
// which squares are worth their place: those with the largest weights when all are allowed
const every = Array.from({ length: SIZE }, (_, a) => a), first = regress(units, every, -1, 2), weightOf = (a) => { let s = 0, m = 0; for (let k = 0; k < SUMS.length; k++) m += first.W[k * first.d + SIZE + a] / SUMS.length; for (let k = 0; k < SUMS.length; k++) s += (first.W[k * first.d + SIZE + a] - m) ** 2; return s }
const squares = every.map((a) => [a, weightOf(a)]).sort((a, b) => b[1] - a[1]).slice(0, SQUARES).map(([a]) => a).sort((a, b) => a - b)
const { T, told } = calibrate(units, squares), { d, W } = both(units, squares, -1)
console.log(told)

const CODE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', table = Array.from({ length: d - 1 }, (_, a) => SUMS.slice(0, HEAP).map((_, k) => CODE[Math.round(W[k * d + a] / STEP) + 31]).join('')).join('')
const text = `/**
 * How much every trait of a doodle speaks for every kind of thing: weights of a logistic regression, which is ordinary statistics.
 * Made by tools/weights.mjs, where it says how; do not edit. If features.ts changes, make it again.
 *
 * Learned from ${used.known} doodles of ${CATEGORIES} categories and ${used.other} of ${used.others} others out of Quick, Draw! by Google, licensed CC BY 4.0
 * (https://github.com/googlecreativelab/quickdraw-dataset), changed: described in numbers, with copies turned, stretched and shaken.
 * A third of the people's drawings was left out to test it: ${told}.
 */
/** What each sum stands for. A dash marks what we know only to keep quiet about; the last two are everything else, and scraps of anything, which are the zero line. */
export const OUTPUTS = '${KIND.join(' ')}'.split(' ')
/** The features whose squares count too. */
export const SQUARES = [${squares.join(', ')}]
/** What a feature is on average, and one over its spread; no value is taken for further out than REACH spreads. */
export const CENTRE = [${units.centre.join(', ')}]
export const SCALE = [${units.scale.join(', ')}]
export const REACH = ${REACH}
/** Where each sum begins. */
export const BASE = [${SUMS.slice(0, HEAP).map((_, k) => W[k * d + d - 1]).join(', ')}]
/** confidence = 1 / (1 + exp(-a - b * odds - c)): a and b for each kind, then c when its parts were not found, and when half of them were */
export const TRUST: Record<string, [number, number, number, number]> = { ${KINDS.map((k, j) => [k, T[j]]).filter(([k]) => k[0] !== '-').map(([k, t]) => `${k}: [${t.map((v) => +v.toPrecision(3)).join(', ')}]`).join(', ')} }
/** The weights, one character each: its place in the base 64 alphabet less 31, times STEP. All sums for the first feature, then for the next, and at last for the squares. */
export const STEP = ${STEP}
export const TABLE =
${table.match(/.{1,1000}/g).map((l) => `  '${l}'`).join(' +\n')}
`
writeFileSync(OUT, text)
console.log(`src/engine/scene/weights.ts: ${table.length} weights, ${(text.length / 1000).toFixed(1)} KB, ${(gzipSync(text, { level: 9 }).length / 1000).toFixed(1)} KB compressed`)
