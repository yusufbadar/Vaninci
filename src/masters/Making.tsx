import { useEffect, useRef, useState } from 'react'
import type { Composition, Fill, Kind, Path, RGB } from '../engine/types.ts'
import { drawing, route } from './drawings.ts'
import { Painting } from './Painting.tsx'
import { Sketch, type Cut } from './Sketch.tsx'

/** One street of four equal houses. Each house is shown one step further along than the one before it. */
const STREET = 'street', HAND = 'vangogh', MODE = 'arles', TOP = 200, TALL = 400
const band = (k: number): Cut => [k * 250, TOP, 250, TALL]
const NAMES: Partial<Record<Kind, string>> = { house: 'house', conifer: 'tree', tree: 'tree' }

const STEPS = [
  { head: 'Lines are cleaned', text: 'The shake goes, your line stays.', alt: 'A house and a tree in shaky grey pencil, with a smooth black line over each stroke.' },
  { head: 'Shapes are named', text: 'They are scored against a small table, worked out from thousands of real doodles.', alt: 'The next house and tree, with their corners marked and their names written above.' },
  { head: 'A scene is set', text: 'Sky, ground and light go in behind it.', alt: 'The third house and tree as flat shapes of colour, with sky behind them and fields in front.' },
  { head: 'Paint goes on', text: 'Here your graphics chip lays tens of thousands of strokes.', alt: 'The last house and tree finished in thick strokes under a yellow sun, in the manner of Van Gogh.' },
]

interface Line { raw: string; clean: string; from: number; to: number }
interface Work { lines: Line[]; corners: number[]; names: { name: string; x: number; y: number }[]; scene: Composition }

/** The corners of a line: its two ends, and wherever it turns by a good deal within a short way. `out` holds the marks so far. */
function corners(p: Path, out: number[]) {
  const n = p.length / 2, REACH = 16
  const step = (i: number, by: 1 | -1) => { let k = i; while (k + by >= 0 && k + by < n && Math.hypot(p[k * 2]! - p[i * 2]!, p[k * 2 + 1]! - p[i * 2 + 1]!) < REACH) k += by; return k }
  const turn = Array.from({ length: n }, (_, i) => {
    const a = step(i, -1), b = step(i, 1), ux = p[i * 2]! - p[a * 2]!, uy = p[i * 2 + 1]! - p[a * 2 + 1]!, vx = p[b * 2]! - p[i * 2]!, vy = p[b * 2 + 1]! - p[i * 2 + 1]!
    return i === 0 || i === n - 1 ? Math.PI : Math.abs(Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy))
  })
  // the sharpest first; one mark is enough where two lines meet or a rounded corner turns twice
  for (const i of [...turn.keys()].filter((i) => turn[i]! > 0.8).sort((a, b) => turn[b]! - turn[a]!)) {
    const x = p[i * 2]!, y = p[i * 2 + 1]!
    if (!out.some((_, k) => k % 2 === 0 && Math.hypot(out[k]! - x, out[k + 1]! - y) < REACH)) out.push(x, y)
  }
}

/** What the engine makes of the street before any paint: the same code that runs in the painter's thread. */
async function study(): Promise<Work> {
  const [{ complete }, { loadStyle }] = await Promise.all([import('../engine/interpret.ts'), import('../engine/styles/index.ts')])
  const { scene, comp, seen } = await complete(drawing(STREET), await loadStyle(HAND), { mode: MODE, imagination: 1 }), marks: number[] = []
  for (const role of ['roof', 'wall']) for (const s of scene.strokes) if (s.role === role) corners(s.pts, marks)
  return {
    lines: scene.strokes.map((s) => ({ from: s.box.x, to: s.box.x + s.box.w, raw: route(s.raw, 2), clean: route(s.pts, 2) })),
    corners: marks,
    names: seen.flatMap((s) => (NAMES[s.kind] ? [{ name: NAMES[s.kind]!, x: s.box.x + s.box.w / 2, y: s.box.y }] : [])),
    scene: comp,
  }
}

/** The lines that can be seen in band `k`. */
const lines = (w: Work, k: number) => w.lines.filter((l) => l.to > k * 250 && l.from < k * 250 + 250)

const css = (c: RGB) => `rgb(${c.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255)).join(' ')})`

function lay(c: CanvasRenderingContext2D, f: Fill) {
  c.beginPath()
  if (!f.paths.length) c.rect(0, 0, 1000, 800)
  for (const p of f.paths) { for (let i = 0; i < p.length; i += 2) if (i) c.lineTo(p[i]!, p[i + 1]!); else c.moveTo(p[i]!, p[i + 1]!); c.closePath() }
  c.fillStyle = css(f.color)
  if (f.color2 && f.grad) {
    const [a, b, d, e] = f.grad, g = f.radial ? c.createRadialGradient(a, b, d, a, b, e) : c.createLinearGradient(a, b, d, e)
    g.addColorStop(0, css(f.color))
    g.addColorStop(1, css(f.color2))
    c.fillStyle = g
  }
  c.fill(f.evenOdd ? 'evenodd' : 'nonzero')
}

function Flat({ scene, cut: [x, y, w, h] }: { scene: Composition; cut: Cut }) {
  const sheet = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = sheet.current!, c = el.getContext('2d')!
    const draw = () => {
      const k = (el.clientWidth * Math.min(devicePixelRatio || 1, 2)) / w
      if (!k) return
      el.width = Math.round(w * k)
      el.height = Math.round(h * k)
      c.setTransform(k, 0, 0, k, -x * k, -y * k)
      for (const f of scene.fills) lay(c, f)
      c.lineCap = c.lineJoin = 'round'
      for (const l of scene.lines) {
        c.beginPath()
        for (let i = 0; i < l.pts.length; i += 2) if (i) c.lineTo(l.pts[i]!, l.pts[i + 1]!); else c.moveTo(l.pts[i]!, l.pts[i + 1]!)
        c.lineWidth = Math.min(l.width, 5) * 0.7
        c.strokeStyle = css(l.color)
        c.stroke()
      }
      for (const f of scene.over) lay(c, f)
    }
    const size = new ResizeObserver(draw)
    size.observe(el)
    return () => size.disconnect()
  }, [scene, x, y, w, h])
  return <canvas ref={sheet} className="band__flat" aria-hidden="true" />
}

export function Making() {
  const place = useRef<HTMLOListElement>(null), [work, setWork] = useState<Work | null>(null)
  useEffect(() => {
    let here = true
    const eye = new IntersectionObserver((e) => {
      if (!e.some((x) => x.isIntersecting)) return
      eye.disconnect()
      // without it the first three pictures stay plain sketches, which is no harm
      study().then((w) => { if (here) setWork(w) }, () => {})
    }, { rootMargin: '100% 0px' })
    eye.observe(place.current!)
    return () => { here = false; eye.disconnect() }
  }, [])
  const box = (k: number) => band(k).join(' ')
  return (
    <section className="wrap making" aria-labelledby="making">
      <div className="making__text">
        <h2 id="making" className="t-section">How it works, with no AI calls.</h2>
        <p className="t-lead muted">Each hand is a set of written rules, taken from how the artist worked. No model was trained on the paintings. It all happens on your device.</p>
      </div>
      <ol ref={place} className="making__steps" role="list">
        {STEPS.map((s, k) => (
          <li key={s.head} className="step" role="listitem">
            <div className="band" data-kind={k < 2 ? 'diagram' : undefined} role={k === 3 ? undefined : 'img'} aria-label={k === 3 ? undefined : s.alt}>
              {k === 0 && (work
                ? <svg className="sketch" viewBox={box(0)} aria-hidden="true"><g className="band__raw">{lines(work, 0).filter((l) => l.to < 250).map((l, i) => <path key={i} d={l.raw} />)}</g><g className="band__clean">{lines(work, 0).map((l, i) => <path key={i} d={l.clean} />)}</g></svg>
                : <Sketch of={STREET} cut={band(0)} />)}
              {k === 1 && (work
                ? <>
                    <svg className="sketch" viewBox={box(1)} aria-hidden="true">
                      <g className="band__clean">{lines(work, 1).map((l, i) => <path key={i} d={l.clean} />)}</g>
                      <g className="band__corners">{work.corners.map((x, i) => i % 2 === 0 && x > 250 && x < 500 && <circle key={i} cx={x} cy={work.corners[i + 1]} r="5.5" />)}</g>
                    </svg>
                    {work.names.filter((n) => n.x > 250 && n.x < 500).map((n) => <span key={n.name + n.x} className="band__name" style={{ insetInlineStart: `${(n.x - 250) / 2.5}%`, insetBlockStart: `${((n.y - TOP) * 100) / TALL}%` }}>{n.name}</span>)}
                  </>
                : <Sketch of={STREET} cut={band(1)} />)}
              {k === 2 && (work ? <Flat scene={work.scene} cut={band(2)} /> : <Sketch of={STREET} cut={band(2)} />)}
              {k === 3 && <Painting of={{ sketch: STREET, artist: HAND, mode: MODE, cut: band(3) }} alt={s.alt} />}
            </div>
            <div className="step__text">
              <h3 className="t-head">{s.head}</h3>
              <p className="t-body muted">{s.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
