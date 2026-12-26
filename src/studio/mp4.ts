/**
 * An MP4 file with one silent H.264 track, written by hand. The index comes first and the pictures after it, in one piece:
 * the plainest form there is, which every player, phone and chat takes. (What MediaRecorder writes is cut into fragments
 * without a length, and not everybody does.)
 */
export interface Shot {
  data: Uint8Array<ArrayBuffer>
  /** a picture that stands on its own */
  key: boolean
  /** its place in the film; an encoder may hand pictures over in another order than they are shown */
  at: number
}
export interface Track {
  width: number
  height: number
  /** pictures a second */
  rate: number
  /** what the decoder has to know (avcC), from the encoder */
  setup: Uint8Array<ArrayBuffer>
  /** what the encoder says of its colours */
  color?: VideoColorSpaceInit
  shots: Shot[]
}

type Bytes = number[] | Uint8Array<ArrayBuffer>
/** Ticks for each picture. */
const TICK = 1000

const u16 = (...v: number[]) => v.flatMap((n) => [(n >> 8) & 255, n & 255])
const u32 = (...v: number[]) => v.flatMap((n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255])
const text = (s: string) => [...s].map((c) => c.charCodeAt(0))
const none = (n: number): number[] => Array(n).fill(0)

function box(type: string, ...inside: Bytes[]): Uint8Array<ArrayBuffer> {
  const size = inside.reduce((n, b) => n + b.length, 8), out = new Uint8Array(size)
  out.set([...u32(size), ...text(type)])
  let at = 8
  for (const b of inside) { out.set(b, at); at += b.length }
  return out
}
/** A box with a version, always 0, and flags. */
const full = (type: string, flags: number, ...inside: Bytes[]) => box(type, u32(flags), ...inside)

/** The numbers of the standard (ISO 23091-2) for the names that browsers use. */
const PRIMARIES: Record<string, number> = { bt709: 1, bt470bg: 5, smpte170m: 6, bt2020: 9, smpte432: 12 }
const TRANSFER: Record<string, number> = { bt709: 1, smpte170m: 6, linear: 8, 'iec61966-2-1': 13, pq: 16, hlg: 18 }
const MATRIX: Record<string, number> = { bt709: 1, bt470bg: 5, smpte170m: 6, 'bt2020-ncl': 9 }
/**
 * How the colours are meant. Without it a player guesses, and guesses wrong for pictures this small. Some browsers
 * describe the canvas here instead of the film (Safari says full range). But H.264 made from a canvas is never rgb, and
 * always "video range", the 0 at the end: white is 235. A player that believed otherwise would show grey for white.
 */
const colr = (c: VideoColorSpaceInit = {}) => box('colr', text('nclx'), u16(PRIMARIES[c.primaries ?? ''] ?? 1, TRANSFER[c.transfer ?? ''] ?? 1, MATRIX[c.matrix ?? ''] ?? 1), [0])

/** Not turned, not scaled. */
const UPRIGHT = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000)

export function mp4({ width, height, rate, setup, color, shots }: Track): Blob {
  const n = shots.length, scale = rate * TICK, long = n * TICK, size = shots.reduce((a, s) => a + s.data.length, 0)
  // Pictures are read in the order they stand here and shown in the order of `at`. Nothing can be shown before it is read, so the show starts late enough.
  const late = Math.max(0, ...shots.map((s, i) => i - s.at)), keys = shots.flatMap((s, i) => (s.key ? [i + 1] : []))
  const order = shots.some((s, i) => s.at !== i) ? [full('ctts', 0, u32(n, ...shots.flatMap((s, i) => [1, (s.at - i + late) * TICK])))] : []
  const start = late ? [box('edts', full('elst', 0, u32(1, long, late * TICK, 0x10000)))] : []

  const look = box('avc1', none(6), u16(1), none(16), u16(width, height), u32(0x480000, 0x480000, 0), u16(1), none(32), u16(24, 0xffff), box('avcC', setup), colr(color))
  const index = (first: number) => box('moov',
    full('mvhd', 0, u32(0, 0, scale, long, 0x10000), u16(0x100), none(10), UPRIGHT, none(24), u32(2)),
    box('trak',
      full('tkhd', 3, u32(0, 0, 1, 0, long), none(16), UPRIGHT, u32(width * 0x10000, height * 0x10000)),
      ...start,
      box('mdia',
        full('mdhd', 0, u32(0, 0, scale, long), u16(0x55c4, 0)),
        full('hdlr', 0, u32(0), text('vide'), none(12), text('Vaninci\0')),
        box('minf',
          full('vmhd', 1, none(8)),
          box('dinf', full('dref', 0, u32(1), full('url ', 1))),
          box('stbl',
            full('stsd', 0, u32(1), look),
            full('stts', 0, u32(1, n, TICK)),
            full('stss', 0, u32(keys.length, ...keys)),
            ...order,
            full('stsc', 0, u32(1, 1, n, 1)),
            full('stsz', 0, u32(0, n, ...shots.map((s) => s.data.length))),
            full('stco', 0, u32(1, first)))))))
  const kind = box('ftyp', text('isom'), u32(512), text('isomiso2avc1mp41'))
  // the index names the place of the first picture, which lies behind the index: its length does not depend on what it says
  const first = kind.length + index(0).length + 8
  return new Blob([kind, index(first), new Uint8Array([...u32(size + 8), ...text('mdat')]), ...shots.map((s) => s.data)], { type: 'video/mp4' })
}
