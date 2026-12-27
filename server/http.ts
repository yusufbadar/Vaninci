/** How we answer: safety headers on everything, a tag so that nothing travels twice, gzip where it helps. */
import { createHash } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Socket } from 'node:net'
import type { Context } from 'hono'
import { refuse } from './rules.ts'

/** The one script that may stand in a page itself, and only word for word: it puts on the dark look before the first picture (index.html). tests/look.test.ts says what to write here when it changes. */
const LOOK = "'sha256-jjVYHbCQCqyDlILYp22eHZEmL1Jr6AZcsBAZwSFkXr0='"
/** Our pages load everything from this server. Workers and pictures may also be made on the spot, and WebAssembly may run (native/); text as code may not. */
const PAGE = ["default-src 'self'", `script-src 'self' 'wasm-unsafe-eval' ${LOOK}`, "connect-src 'self'", "font-src 'self'", "worker-src 'self' blob:", "img-src 'self' data: blob:",
  "style-src 'self'", "style-src-attr 'unsafe-inline'", "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'"].join('; ')
/** What strangers sent us: may be looked at, may never do anything. */
const STRANGER = "default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; sandbox"

export const safety = (path: string): Record<string, string> => ({
  'content-security-policy': /^\/(api|og)(\/|$)/.test(path) ? STRANGER : PAGE,
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
  'cross-origin-opener-policy': 'same-origin',
})

/** Browsers ask each time, so that nobody misses their own love or drawing; caches between us and them may hold it for a moment. */
export const SHARED = 'public, max-age=0, s-maxage=10'
export const PRIVATE = { 'cache-control': 'no-store' }

/** Named, and not with a weight of zero. */
const TAKES = { br: takes('br'), gzip: takes('gzip') }
function takes(name: string) { return new RegExp(`(?:^|[\\s,])${name}\\s*(?:;\\s*q=(?:1|0?\\.\\d*[1-9])|,|$)`, 'i') }
export const accepts = (c: Context, encoding: keyof typeof TAKES) => TAKES[encoding].test(c.req.header('accept-encoding') ?? '')
/** True when the browser already has this. */
export const fresh = (c: Context, tag: string) => (c.req.header('if-none-match') ?? '').split(',').some((t) => t.trim().replace(/^W\//, '') === tag.replace(/^W\//, ''))

export type Bytes = Uint8Array<ArrayBuffer>
export async function squeeze(body: Bytes): Promise<Bytes> {
  const parts: Uint8Array[] = []
  for await (const part of new Blob([body]).stream().pipeThrough(new CompressionStream('gzip')) as unknown as AsyncIterable<Uint8Array>) parts.push(part)
  return Buffer.concat(parts)
}
export const tagOf = (body: Bytes) => `"${createHash('sha1').update(body).digest('base64url').slice(0, 20)}"`

/**
 * An answer that can be sent many times. It is kept as bytes, because text is written out anew for every reader,
 * and a slow one holds on to that copy. It is compressed when somebody first needs that.
 */
export interface Ready { body: Buffer<ArrayBuffer>; type: string; tag: string; gzip?: Promise<Bytes> }
export function ready(text: string, type = 'application/json'): Ready {
  const body = Buffer.from(text)
  return { body, type, tag: 'W/' + tagOf(body) }
}

export async function send(c: Context, r: Ready, cache: string, status = 200, more: Record<string, string> = {}): Promise<Response> {
  const headers: Record<string, string> = { 'cache-control': cache, etag: r.tag, vary: 'Accept-Encoding', ...more }
  if (status === 200 && fresh(c, r.tag)) return new Response(null, { status: 304, headers })
  headers['content-type'] = r.type
  // Below this size it all fits in the first packet anyway.
  if (r.body.length < 1400 || !accepts(c, 'gzip')) return new Response(r.body, { status, headers })
  headers['content-encoding'] = 'gzip'
  return new Response(await (r.gzip ??= squeeze(r.body)), { status, headers })
}

/** The answers everybody asks for, kept until something behind them changes. `most` is their weight in bytes. */
export function shelf(version: () => string, most = 4_000_000) {
  const kept = new Map<string, Ready>(), heft = (key: string, r: Ready) => key.length + r.body.length
  let at = '', weight = 0
  return (key: string, make: () => Ready | null): Ready | null => {
    const now = version()
    if (now !== at) { kept.clear(); weight = 0; at = now }
    const old = kept.get(key)
    if (old) return old
    const r = make()
    if (!r || heft(key, r) > most) return r
    kept.set(key, r)
    weight += heft(key, r)
    for (const [k, first] of kept) { if (weight <= most) break; kept.delete(k); weight -= heft(k, first) }
    return r
  }
}

/** Whoever has not taken an answer after this long (in ms) is not reading it, and we have to keep it for them. */
const LONGEST = 60_000
/** Browsers ask one thing at a time on each connection. Of somebody who sends requests by the hundred we would have to keep hundreds of answers. */
const AT_ONCE = 2
const open = new WeakMap<Socket, number>()

/** Watches over one answer, and closes the connection when it takes too long. False when the connection wants too much at once: then it is closed already. */
export function admit({ socket }: IncomingMessage, res: ServerResponse): boolean {
  const n = (open.get(socket) ?? 0) + 1
  if (n > AT_ONCE) { socket.destroy(); return false }
  open.set(socket, n)
  const clock = setTimeout(() => socket.destroy(), LONGEST)
  res.once('close', () => { clearTimeout(clock); open.set(socket, open.get(socket)! - 1) })
  return true
}

/** Reads a JSON object of at most `most` bytes and stops as soon as there is more. */
export async function readJson(c: Context, most: number): Promise<Record<string, unknown>> {
  const tooMuch = () => refuse(413, 'That is more than we can take in one go. Make it simpler and try again.')
  if (Number(c.req.header('content-length') ?? 0) > most) throw tooMuch()
  const parts: Uint8Array[] = []
  let size = 0
  try {
    for await (const part of (c.req.raw.body ?? []) as AsyncIterable<Uint8Array>) {
      if ((size += part.length) > most) break // leaving the loop ends the upload too
      parts.push(part)
    }
  } catch { throw refuse(400, 'The connection broke off before everything had arrived. Please try again.') }
  if (size > most) throw tooMuch()
  if (!size) return {}
  let value: unknown
  try { value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(parts))) } catch { value = null }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw refuse(400, 'We could not read that. Reload the page and try again.')
  return value as Record<string, unknown>
}
