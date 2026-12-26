/** The page's half of tools/leaks.mjs: works one painter hard and counts what it holds on the graphics chip. */
import { Session } from '../src/engine/session.ts'
import type { ToEngine } from '../src/engine/protocol.ts'
import { loadStyle } from '../src/engine/styles/index.ts'
import type { ArtistId, Mark } from '../src/engine/types.ts'

type Held = { textures: number; targets: number; programs: number }
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const ARTISTS: ArtistId[] = ['vangogh', 'leonardo', 'picasso', 'monet', 'michelangelo']

let session: Session, painted = 0, stills = 0, failed = ''
const send = (m: ToEngine) => session.handle(m)
const held = (): Held => (session as unknown as { painter: { g: { held: Held } } }).painter.g.held

/** a scribble of a few strokes, another one every time */
function scribble(seed: number): Mark[] {
  let s = seed * 7919 + 1
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  return Array.from({ length: 1 + Math.floor(rnd() * 5) }, () => {
    let x = rnd() * 1000, y = rnd() * 800, a = rnd() * 6.3
    const p: number[] = []
    for (let i = 0; i < 24; i++) { p.push(x, y, 0.5); a += (rnd() - 0.5) * 1.4; x += Math.cos(a) * 26; y += Math.sin(a) * 26 }
    return { t: 'pencil' as const, c: Math.floor(rnd() * 0xffffff), s: 3 + rnd() * 12, o: 1, p }
  })
}

let all: (readonly [ArtistId, string])[] = []
async function look(artist: ArtistId, mode: string) {
  const before = painted
  send({ type: 'style', artist, mode, cut: true })
  for (let i = 0; i < 400 && painted === before; i++) await wait(8)
  if (painted === before) failed ||= `${artist} ${mode} did not paint`
}

export async function start(): Promise<Held> {
  session = new Session((m) => { if (m.type === 'painted') painted++; if (m.type === 'still') { stills++; if (m.error) failed ||= m.error; m.bitmap?.close() } if (m.type === 'failed') failed ||= m.reason })
  send({ type: 'canvas', canvas: new OffscreenCanvas(640, 512) })
  send({ type: 'marks', marks: scribble(1), instant: true })
  all = (await Promise.all(ARTISTS.map(async (a) => (await loadStyle(a)).modes.map((m) => [a, m.id] as const)))).flat()
  for (const [a, m] of all) { await look(a, m); await wait(60) }
  await many(5, 0, all.length) // as many pictures as it takes to have the tables of all hands laid, as they will be at the end
  return held()
}

/** so many changes of hand, new drawings and pictures of odd sizes */
export async function many(changes: number, drawings: number, pictures: number) {
  for (let i = 0; i < changes; i++) await look(...all[(i * 7) % all.length]!)
  for (let i = 0; i < drawings; i++) { send({ type: 'marks', marks: scribble(i + 2) }); await new Promise(requestAnimationFrame) }
  const before = stills
  for (let i = 0; i < pictures; i++) { const [artist, mode] = all[(i * 4) % all.length]!; send({ type: 'still', id: i + 1, as: 'bitmap', drawing: { v: 1, marks: scribble(i) }, artist, mode, width: 200 + (i % 5) * 120, height: 160 + (i % 5) * 96 }) }
  for (let i = 0; i < 2000 && stills < before + pictures; i++) await wait(10)
  return { held: held(), failed, painted, stills }
}
Object.assign(globalThis, { leaks: { start, many } })
