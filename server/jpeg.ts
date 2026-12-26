/**
 * The little picture for link cards. It comes from a stranger's browser, so nothing is believed:
 * the file is taken apart and only what a decoder needs to show it is put back together.
 */
/** A progressive picture has about ten scans. A decoder goes over the whole picture for each, and a scan takes only a few bytes. */
const MAX = { width: 1200, height: 960, bytes: 200_000, scans: 32 } as const
const JFIF = Buffer.from('ffe000104a46494600010100000100010000', 'hex')
const ADOBE = Buffer.from('ffee000e41646f626500640000000000', 'hex')

export interface Preview { bytes: Buffer; width: number; height: number }

/** The cleaned picture, or null when it is not a plain JPEG of at most 1200 x 960 and 200 kB. */
export function cleanJpeg(text: string): Preview | null {
  if (text.length > MAX.bytes * 1.4) return null
  const code = /^(?:data:image\/jpeg;base64,)?([\w+/-]+={0,2})$/.exec(text)?.[1]
  return code ? rebuild(Buffer.from(code, 'base64')) : null
}

function rebuild(b: Buffer): Preview | null {
  if (b.length > MAX.bytes || b.length < 4 || b.readUInt16BE(0) !== 0xffd8) return null
  const keep = [b.subarray(0, 2)]
  let at = 2, width = 0, height = 0, scans = 0
  while (at + 2 <= b.length) {
    if (b[at] !== 0xff) return null
    const marker = b[at + 1]!
    if (marker === 0xff) { at++; continue } // padding is allowed before a marker
    if (marker === 0xd9) return scans ? { bytes: Buffer.concat([...keep, b.subarray(at, at + 2)]), width, height } : null
    if (at + 4 > b.length) return null
    let end = at + 2 + b.readUInt16BE(at + 2)
    if (end < at + 4 || end > b.length) return null
    const body = b.subarray(at + 4, end)
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) { // baseline, extended, progressive
      const parts = body[5]
      if (width || body[0] !== 8 || (parts !== 1 && parts !== 3) || body.length !== 6 + 3 * parts) return null
      height = body.readUInt16BE(1)
      width = body.readUInt16BE(3)
      if (!width || !height || width > MAX.width || height > MAX.height) return null
      keep.push(b.subarray(at, end))
    } else if (marker === 0xda) { // the picture itself runs on after its header, up to the next real marker
      if (!width || scans === MAX.scans) return null
      while ((end = b.indexOf(0xff, end)) >= 0 && (b[end + 1] === 0 || (b[end + 1]! >= 0xd0 && b[end + 1]! <= 0xd7))) end += 2
      if (end < 0) return null
      keep.push(b.subarray(at, end))
      scans++
    } else if (marker === 0xdb || marker === 0xc4 || marker === 0xdd) keep.push(b.subarray(at, end)) // the decoder's tables
    // Two headers say how colours are stored. They are written afresh: the originals have room for thumbnails and notes.
    else if (marker === 0xe0 && body.toString('latin1', 0, 5) === 'JFIF\0') keep.push(JFIF)
    else if (marker === 0xee && body.length >= 12 && body.toString('latin1', 0, 5) === 'Adobe') keep.push(ADOBE.subarray(0, 15), body.subarray(11, 12))
    else if (marker !== 0xfe && (marker < 0xe0 || marker > 0xef)) return null // not a comment or metadata: nothing we know
    at = end
  }
  return null
}
