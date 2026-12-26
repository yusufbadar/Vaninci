import { describe, expect, it } from 'vitest'
import { cleanJpeg } from '../server/jpeg.ts'
import { ADOBE, base64, JFIF, jpeg, segment } from '../server/testkit.ts'

const clean = (b: Buffer) => cleanJpeg(base64(b))

describe('cleanJpeg', () => {
  it('passes a plain picture through untouched and reads its real size', () => {
    const file = jpeg({ w: 1200, h: 960 })
    const out = clean(file)!
    expect([out.width, out.height]).toEqual([1200, 960])
    expect(out.bytes.equals(file)).toBe(true)
  })

  it('takes what canvas.toDataURL gives', () => {
    expect(cleanJpeg('data:image/jpeg;base64,' + base64(jpeg()))?.width).toBe(64)
  })

  it('strips Exif, colour profiles, comments, thumbnails and anything after the end', () => {
    const thumb = segment(0xe0, 'JFIF\0', 1, 2, 1, Buffer.from([0, 72, 0, 72]), 2, 1, 'secret')
    const out = clean(jpeg({ head: [thumb, segment(0xe1, 'Exif\0\0', 'GPS here'), segment(0xe2, 'ICC_PROFILE\0', 'xx'), segment(0xed, 'Photoshop'), segment(0xfe, '<script>alert(1)</script>')], tail: Buffer.from('PK\x03\x04 a zip file') }))!
    expect(out.bytes.equals(jpeg({ head: [JFIF] }))).toBe(true)
    for (const word of ['secret', 'Exif', 'GPS', 'ICC', 'Photoshop', 'script', 'PK']) expect(out.bytes.includes(word)).toBe(false)
  })

  it('keeps the one Adobe flag that says how colours are stored, and nothing else of it', () => {
    const out = clean(jpeg({ parts: 3, head: [segment(0xee, 'Adobe', Buffer.from([0, 100, 9, 9, 9, 9]), 1)] }))!
    expect(out.bytes.equals(jpeg({ parts: 3, head: [ADOBE] }))).toBe(true)
  })

  it('adds no header that was not there, because that would change the colours', () => {
    const bare = jpeg({ parts: 3, head: [] })
    expect(clean(bare)!.bytes.equals(bare)).toBe(true)
  })

  it('accepts progressive files with several scans', () => {
    for (const scans of [3, 32]) expect(clean(jpeg({ sof: 0xc2, scans }))?.height).toBe(48)
  })

  it('accepts padding before a marker and restart markers inside the picture', () => {
    const file = jpeg()
    const at = file.length - 2
    const spun = Buffer.concat([file.subarray(0, at), Buffer.from([0xff, 0xd0, 0x00, 0xff, 0x00, 0xff, 0xff]), file.subarray(at)])
    expect(clean(spun)?.width).toBe(64)
  })

  it.each<[string, Buffer]>([
    ['nothing', Buffer.alloc(0)],
    ['a PNG', Buffer.from('\x89PNG\r\n\x1a\n0000', 'latin1')],
    ['HTML', Buffer.from('<html><script>alert(1)</script>')],
    ['only the signature', Buffer.from([0xff, 0xd8, 0xff])],
    ['a picture that is too wide', jpeg({ w: 1201 })],
    ['a picture that is too tall', jpeg({ h: 961 })],
    ['a picture without a size', jpeg({ h: 0 })],
    ['more than 200 kB', jpeg({ fill: 200_000 })],
    ['a file cut short in the picture', jpeg({ fill: 500 }).subarray(0, -40)],
    ['a file cut short in a header', jpeg().subarray(0, 60)],
    ['a segment longer than the file', Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0xff, 0xff]), jpeg().subarray(2)])],
    ['a segment with an impossible length', Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x01]), jpeg().subarray(2)])],
    ['rubbish between segments', Buffer.concat([jpeg().subarray(0, 20), Buffer.from('rubbish'), jpeg().subarray(20)])],
    ['two frames', Buffer.concat([jpeg().subarray(0, -2), jpeg().subarray(2)])],
    ['no frame at all', Buffer.concat([Buffer.from([0xff, 0xd8]), JFIF, Buffer.from([0xff, 0xd9])])],
    ['a lossless frame', jpeg({ sof: 0xc3 })],
    ['an arithmetic frame', jpeg({ sof: 0xc9 })],
    ['12 bits a channel', jpeg({ depth: 12 })],
    ['four colour channels', jpeg({ parts: 4 })],
    ['more scans than any program writes, each of which takes a decoder as long as a whole picture', jpeg({ sof: 0xc2, scans: 33 })],
  ])('refuses %s', (_what, file) => { expect(clean(file)).toBeNull() })

  it('refuses text that is not base64, and too much of it, without decoding it', () => {
    for (const s of ['', '***', 'data:image/png;base64,' + base64(jpeg()), 'data:text/html;base64,' + base64(jpeg()), base64(jpeg()) + '\n<script>', 'A'.repeat(5_000_000)]) expect(cleanJpeg(s)).toBeNull()
  })

  it('never throws, whatever single byte is damaged', () => {
    const file = jpeg({ head: [JFIF, segment(0xe1, 'Exif')] })
    for (let i = 0; i < Math.min(file.length, 400); i++) for (const v of [0x00, 0xff, 0xd8, 0xd9, 0xda, file[i]! ^ 0x55]) {
      const hurt = Buffer.from(file)
      hurt[i] = v
      const out = clean(hurt)
      if (out) expect(out.width <= 1200 && out.height <= 960 && out.bytes.length <= file.length).toBe(true)
    }
  })
})
