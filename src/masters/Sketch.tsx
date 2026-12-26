import { drawing, route, type SketchName } from './drawings.ts'

/** Part of the board, in board units: left, top, width, height */
export type Cut = readonly [x: number, y: number, w: number, h: number]
export const WHOLE: Cut = [0, 0, 1000, 800]

/** The lines of each drawing, once per page, all in pencil: colour is the painter's. Every <Sketch> below points at them. */
export function Plates({ names }: { names: readonly SketchName[] }) {
  return (
    <svg className="plates" width="0" height="0" aria-hidden="true" focusable="false">
      <defs>
        {names.map((name) => (
          <g key={name} id={`sketch-${name}`} fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
            {drawing(name).marks.map((m, i) => <path key={i} d={route(m.p)} style={{ strokeWidth: `var(--pen, ${m.s})` }} />)}
          </g>
        ))}
      </defs>
    </svg>
  )
}

/** A drawing, or a part of it. Lines take the text colour; `mark` frames the part that is shown large elsewhere. */
export function Sketch({ of, cut = WHOLE, mark, className = 'sketch' }: { of: SketchName; cut?: Cut; mark?: Cut; className?: string }) {
  return (
    <svg className={className} viewBox={cut.join(' ')} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <use href={`#sketch-${of}`} />
      {mark && <rect className="sketch__mark" x={mark[0]} y={mark[1]} width={mark[2]} height={mark[3]} />}
    </svg>
  )
}
