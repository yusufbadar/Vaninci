/** Its own chunk: import it only from Glass.tsx. The library gets an empty child, our real buttons lie above it. Settings judged over a painting: docs/research/ui-stack.md */
import type { CSSProperties, ReactNode } from 'react'
import LiquidGlass from 'liquid-glass-react'
import { useLook } from '../app/look.ts'

const STILL = { x: 0, y: 0 } // giving BOTH mouse props stops the library from listening to the mouse

export default function GlassLens({ w, h, radius }: { w: number; h: number; radius: number }): ReactNode {
  const dark = useLook() === 'dark' // the same as --glass-hue
  return (
    <div className="frost__lens" style={{ '--lens': `${radius}px` } as CSSProperties} aria-hidden="true">
      <LiquidGlass globalMousePos={STILL} mouseOffset={STILL} elasticity={0} padding="0" cornerRadius={radius}
        mode="standard" displacementScale={64} aberrationIntensity={1} blurAmount={0.02} saturation={dark ? 30 : 100}
        style={{ position: 'absolute', top: '50%', left: '50%' }}>
        <div style={{ width: w, height: h }} />
      </LiquidGlass>
    </div>
  )
}
