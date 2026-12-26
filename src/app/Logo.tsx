import { DOTS, LETTERS, LETTERS_W, LETTERS_X, LINE, LINE_W, RING, STROKE } from '../brand.ts'

const Mark = () => (
  <>
    <path d={LINE} fill="none" stroke="currentColor" strokeWidth={LINE_W} strokeLinecap="round" />
    <path d={STROKE} fill="currentColor" />
  </>
)

export function Logo({ height = 26, markOnly = false }: { height?: number; markOnly?: boolean }) {
  if (markOnly) return <svg className="logo logo--mark" viewBox="0 0 64 64" width={height} height={height} aria-hidden="true"><Mark /></svg>
  return (
    <svg className="logo" viewBox="4 0 226 64" width={(height * 226) / 64} height={height} aria-hidden="true">
      <Mark />
      <g transform={`translate(${LETTERS_X} 0)`}>
        <g fill="none" stroke="currentColor" strokeWidth={LETTERS_W}>
          <circle cx={RING.x} cy={RING.y} r={RING.r} />
          <path d={LETTERS} />
        </g>
        {DOTS.x.map((x) => <circle key={x} cx={x} cy={DOTS.y} r={DOTS.r} fill="currentColor" />)}
      </g>
    </svg>
  )
}
