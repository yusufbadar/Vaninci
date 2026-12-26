/** For the tests only: drawings, visitors, and small but truly decodable grey JPEGs built by hand. */
import { pack } from '../src/engine/codec.ts'
import type { ArtistId, Mark } from '../src/engine/types.ts'
import { MODES } from './rules.ts'

const seg = (marker: number, ...body: (number | string | Buffer)[]) => {
  const b = Buffer.concat(body.map((x) => (typeof x === 'number' ? Buffer.from([x]) : Buffer.from(x as string, 'latin1'))))
  return Buffer.concat([Buffer.from([0xff, marker, (b.length + 2) >> 8, (b.length + 2) & 255]), b])
}
const u16 = (v: number) => Buffer.from([v >> 8, v & 255])

export const JFIF = seg(0xe0, 'JFIF\0', 1, 1, 0, u16(1), u16(1), 0, 0)
export const ADOBE = seg(0xee, 'Adobe', u16(100), u16(0), u16(0), 1)
export const segment = seg

export interface Shape { w?: number; h?: number; head?: Buffer[]; sof?: number; depth?: number; parts?: number; tail?: Buffer; scans?: number; fill?: number }

export function jpeg({ w = 64, h = 48, head = [JFIF], sof = 0xc0, depth = 8, parts = 1, tail = Buffer.alloc(0), scans = 1, fill = 0 }: Shape = {}): Buffer {
  const quant = seg(0xdb, 0, Buffer.alloc(64, 1))
  const frame = seg(sof, depth, u16(h), u16(w), parts, ...Array.from({ length: parts }, (_, i) => Buffer.from([i + 1, 0x11, 0])))
  // One Huffman code each, "0": no change in brightness, no detail. Every block is two zero bits.
  const huff = [seg(0xc4, 0x00, Buffer.from([1, ...Array(15).fill(0), 0])), seg(0xc4, 0x10, Buffer.from([1, ...Array(15).fill(0), 0]))]
  const bits = Math.ceil(Math.ceil(w / 8) * Math.ceil(h / 8) * parts * 2 / 8)
  const scan = Buffer.concat([seg(0xda, parts, ...Array.from({ length: parts }, (_, i) => Buffer.from([i + 1, 0])), 0, 63, 0), Buffer.alloc(bits), Buffer.alloc(fill, 0x5a)])
  return Buffer.concat([Buffer.from([0xff, 0xd8]), ...head, quant, frame, ...huff, ...Array(scans).fill(scan), Buffer.from([0xff, 0xd9]), tail])
}
export const base64 = (b: Buffer) => b.toString('base64')

/** Milliseconds a job keeps the processor busy. The clock on the wall would also show how busy the computer is with everything else. */
export async function effort(job: () => unknown): Promise<number> {
  const from = process.cpuUsage()
  await job()
  const { user, system } = process.cpuUsage(from)
  return (user + system) / 1000
}

/** A drawing the way the studio packs it. */
export const doodle = (over: Partial<Mark> = {}, copies = 1) => pack({ v: 1, marks: Array.from({ length: copies }, (_, i) => ({ t: 'pencil', c: 0x112233, s: 6, o: 1, p: [10 + i, 20, 0.5, 300, 400.25, 0.5, 500, 100, 0.5], ...over })) })

export const HOME = 'http://vaninci.test'
interface Site { request: (url: string, init: RequestInit, env: object) => Response | Promise<Response> }

/** Somebody with a browser of their own: an address, and a jar that keeps the cookie. */
export function person(app: Site, ip: string, base = HOME) {
  let cookie = ''
  const send = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
    const writes = method !== 'GET' && method !== 'HEAD'
    const init: RequestInit = { method, headers: { ...(writes ? { origin: base, 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}), ...headers } }
    if (body !== undefined) init.body = typeof body === 'string' ? body : JSON.stringify(body)
    const res = await app.request(base + path, init, { incoming: { socket: { remoteAddress: ip } } })
    const set = res.headers.get('set-cookie')
    if (set) cookie = set.split(';')[0]!
    return res
  }
  return {
    send,
    get: (path: string, headers?: Record<string, string>) => send('GET', path, undefined, headers),
    post: (path: string, body: unknown = {}, headers?: Record<string, string>) => send('POST', path, body, headers),
    publish: async (over: Record<string, unknown> = {}) => {
      const { artist = 'vangogh' } = over, res = await send('POST', '/api/art', { title: 'Sunny house', by: 'Ada', artist, mode: MODES[artist as ArtistId]?.[0], imagination: 0.7, data: await doodle(), ...over })
      if (res.status !== 201) throw new Error(`${res.status} ${await res.text()}`)
      return await res.json() as { id: string; key: string }
    },
    forgetMe: () => { cookie = '' },
    cookie: () => cookie,
  }
}
