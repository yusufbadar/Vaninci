/**
 * The tools, drawn rather than iconified: grey enamel, wood and metal, standing in the tray with only
 * the tip in the visitor's colour (--tip). 36 x 84 units, tip up; the tray hides the lower end.
 */
import type { ReactNode } from 'react'
import type { BoardTool } from './board.ts'

export type Slot = 'pencil' | 'pen' | 'brush' | 'marker' | 'spray' | 'eraser' | 'fill' | 'pick' | 'shape'
export const slotOf = (t: BoardTool): Slot => (t === 'line' || t === 'rect' || t === 'ellipse' || t === 'triangle' || t === 'star' ? 'shape' : t)

const L = 'var(--tool-light)', M = 'var(--tool-mid)', S = 'var(--tool-shade)', D = 'var(--tool-dark)', D2 = 'var(--tool-dark-2)', LINE = 'var(--tool-line)', tip = { fill: 'var(--tip)', stroke: 'var(--tool-rim)', strokeWidth: 0.7 }

const ART: Record<Slot, ReactNode> = {
  pencil: <>
    <path d="M10 31v53h16V31Z" fill={M} />
    <path d="M14.6 30v54h6.8V30Z" fill={L} />
    <path d="M21.4 30v54H26V31Z" fill={S} />
    <path d="m10 31.4 6.1-19.9h3.8L26 31.4c-1.5-2.6-3.3-2.6-4.6-.6-1.8-2.8-5-2.8-6.8 0-1.3-2-3.1-2-4.6.6Z" fill={L} />
    <path d="m19.900 11.5 6.1 19.9c-1.5-2.6-3.3-2.6-4.6-.6L18.600 11.5Z" fill={M} />
    <path d="m15.300 14 2-7.3c.2-.8 1.2-.8 1.4 0l2 7.3c-1.7.9-3.7.9-5.4 0Z" {...tip} />
    <path d="M10 31.4 16.1 11.5h3.800L26 31.4V84M10 31.4V84" fill="none" stroke={LINE} strokeWidth=".6" />
  </>,
  pen: <>
    <path d="M16.900 21V8.600c0-1.4 2.2-1.4 2.2 0V21Z" {...tip} />
    <path d="M15 20.5h6l3 15.5H12Z" fill={M} />
    <path d="M19 20.5h2l3 15.5h-4Z" fill={S} />
    <path d="M14.600 20.5c0-1 .8-1.5 1.6-1.5h3.600c.8 0 1.6.5 1.6 1.5Z" fill={S} />
    <path d="M11.200 36h13.600v48H11.200Z" fill={D} />
    <path d="M13.400 36h2.400v48h-2.4Z" fill={D2} />
    <path d="M11.200 36h13.600v3H11.200Z" fill={S} />
  </>,
  brush: <>
    <path d="M13.800 37C10.800 29 12.6 18.5 18 5c5.400 13.5 7.2 24 4.2 32Z" {...tip} />
    <path d="M16.200 35c-1.2-7-.6-14 1.5-21" fill="none" stroke="#fff" strokeOpacity=".28" strokeWidth="1.2" strokeLinecap="round" />
    <path d="M13.400 36.5h9.200L21.800 51h-7.6Z" fill={M} />
    <path d="M19.600 36.5h3L21.800 51h-2.4Z" fill={S} />
    <path d="M14.400 36.5h1.800l.3 14.5h-1.4Z" fill={L} />
    <path d="M13.900 43.2h8.200M14 45.8h8" stroke={LINE} strokeWidth=".9" />
    <path d="M14.200 51h7.600c.4 9 1.9 18 1.9 33H12.300c0-15 1.5-24 1.9-33Z" fill={D} />
    <path d="M15.800 52.5c-.3 9-1.2 18-1.2 31.5h2.200c0-13.5.2-22.5.2-31.5Z" fill={D2} />
  </>,
  marker: <>
    <path d="M13.600 28V17.200c0-.7.3-1.3.9-1.7l6.300-4.7c.9-.7 1.6-.2 1.6.8V28Z" {...tip} />
    <path d="M12.200 27.5h11.600L26.400 39H9.600Z" fill={D} />
    <path d="M13.900 27.5h2.200L14.400 39h-2.7Z" fill={D2} />
    <path d="M8.200 39h19.600v45H8.200Z" fill={L} />
    <path d="M22.600 39h5.200v45h-5.2Z" fill={M} />
    <path d="M8.200 48.5h19.600v5.500H8.200Z" {...tip} />
    <path d="M8.500 84V39.300h19V84" fill="none" stroke={LINE} strokeWidth=".6" />
  </>,
  spray: <>
    <circle cx="9.3" cy="17.5" r="1.25" {...tip} /><circle cx="5.4" cy="13.6" r="1.05" {...tip} /><circle cx="4.9" cy="20.4" r="1.05" {...tip} /><circle cx="1.9" cy="17" r=".85" {...tip} />
    <path d="M14.500 14.6c0-.9.700-1.6 1.6-1.6h4.300c.9 0 1.6.7 1.6 1.6V25h-7.5Z" fill={L} />
    <path d="M19.700 13h.7c.9 0 1.6.7 1.6 1.6V25h-2.3Z" fill={M} />
    <circle cx="15.9" cy="17.5" r="1.15" fill={D} />
    <path d="M7.300 37.5c0-6.5 4-9.7 6.7-12.5h8c2.700 2.8 6.7 6 6.7 12.5Z" fill={S} />
    <path d="M10 37.5c.3-6 3.3-9.2 5.7-12.5h2.500c-2.2 3.3-4.9 6.5-5.2 12.5Z" fill={M} />
    <path d="M7.300 37.5h21.400V84H7.300Z" fill={M} />
    <path d="M9.700 37.5h3V84h-3Z" fill={L} /><path d="M24.600 37.5h4.100V84h-4.1Z" fill={S} />
    <path d="M7.300 45h21.400v14H7.300Z" {...tip} />
    <path d="M6.700 37h22.600" stroke={S} strokeWidth="1.6" strokeLinecap="round" />
  </>,
  eraser: <>
    <path d="M9 44V23.500C9 18.8 12.2 16 16.5 16h3c4.300 0 7.5 2.8 7.5 7.5V44Z" fill={L} />
    <path d="M21.500 16.2c3.300.6 5.5 3.2 5.5 7.3V44h-5.5Z" fill={M} />
    <path d="M9.300 44V23.500c0-4.5 3-7.2 7.2-7.2h3c4.200 0 7.2 2.7 7.2 7.2V44" fill="none" stroke={LINE} strokeWidth=".6" />
    <path d="M7.800 41h20.400v43H7.800Z" fill={D} />
    <path d="M10.200 41h2.800v43h-2.8Z" fill={D2} />
    <path d="M7.800 47h20.400v2.200H7.800ZM7.800 51.5h20.400v1H7.800Z" fill={M} />
  </>,
  fill: <>
    <path d="M6.200 42C6.200 21 29.8 21 29.8 42" fill="none" stroke={S} strokeWidth="1.7" strokeLinecap="round" />
    <path d="M5.600 41.5h24.800L27.400 84H8.600Z" fill={M} />
    <path d="M9 41.5h3.200L13 84h-2.6Z" fill={L} /><path d="M25.200 41.5h5.200L27.400 84h-4Z" fill={S} />
    <ellipse cx="18" cy="41.5" rx="12.4" ry="3.9" fill={L} /><ellipse cx="18" cy="41.7" rx="10.8" ry="3" {...tip} />
    <path d="M11 44.3v9.200c0 2.4 3.6 2.4 3.6 0v-3.7c0-1.7 2.6-1.7 2.6 0v9.400c0 2.4 3.6 2.4 3.6 0V44.600c-3.5.4-6.8.3-9.8-.3Z" {...tip} />
    <circle cx="6.4" cy="42.2" r="1.5" fill={S} /><circle cx="29.6" cy="42.2" r="1.5" fill={S} />
  </>,
  pick: <>
    <path d="M16.800 7.5c0-1 2.4-1 2.4 0v7l2.600 6.5v24H14.200V21l2.600-6.5Z" fill={L} />
    <path d="M14.900 28.5h6.200V45h-6.2Z" {...tip} />
    <path d="M14.500 45V21.100l2.600-6.5V7.500c0-.6 1.8-.6 1.8 0v7.100l2.600 6.5V45" fill="none" stroke={LINE} strokeWidth=".8" />
    <path d="M16.200 22v20" stroke="#fff" strokeOpacity=".5" strokeWidth="1.1" strokeLinecap="round" />
    <path d="M12.200 45h11.600c.8 0 1.2.5 1.2 1.2v3.100c0 .7-.4 1.2-1.2 1.2H12.200c-.8 0-1.2-.5-1.2-1.2v-3.1c0-.7.4-1.2 1.2-1.2Z" fill={S} />
    <path d="M13 50.5h10C27.500 60 27.5 72 24 84H12C8.500 72 8.5 60 13 50.5Z" fill={D} />
    <path d="M14.200 53C11.600 61 11.7 72 13.8 84h2.400c-1.8-12-1.9-23 .4-31Z" fill={D2} />
  </>,
  shape: <>
    <path d="M6.500 17.5c0-1.7 1.1-2.8 2.8-2.8h17.400c1.700 0 2.8 1.1 2.8 2.8V84h-23Z" fill={L} />
    <path d="M25.500 14.7h1.200c1.700 0 2.8 1.1 2.8 2.8V84h-4Z" fill={M} />
    <path d="M6.800 84V17.500c0-1.5 1-2.5 2.5-2.5h17.400c1.500 0 2.5 1 2.5 2.5V84" fill="none" stroke={LINE} strokeWidth=".6" />
    <path d="M11.400 40h9.600v9.600h-9.6Z" fill={D2} />
    <path d="m16.200 54.500 5.600 9.700H10.600Z" fill={D2} />
    <path d="M26 20.5h3.200M27.400 25h1.800M26 29.5h3.200M27.400 34h1.800M26 38.5h3.200M27.400 43h1.800M26 47.5h3.200M27.400 52h1.800M26 56.5h3.200" stroke={D2} strokeWidth=".8" />
  </>,
}

/** `shape`: the outline cut out at the top of the ruler, in a box of 20: the shape it draws. */
export const ToolArt = ({ slot, shape }: { slot: Slot; shape: string }) => (
  <svg className="tool__art" viewBox="0 0 36 84" width="36" height="84" aria-hidden="true">
    {ART[slot]}
    {slot === 'shape' && <path d={shape} transform="translate(7.8 18.6) scale(.86)" {...tip} stroke="var(--tip)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />}
  </svg>
)
