/** How often one address may do what. Kept in memory, and only for the most recent addresses. */
import { distinctRemoteAddr, expandIPv6 } from 'hono/utils/ipaddr'

/** `burst` at once, then one more after every `every` milliseconds. `lasting` ones should be remembered even when the memory is not. */
export interface Rule { burst: number; every: number; lasting?: boolean }
export interface Place { get: (key: string) => number | undefined; set: (key: string, whole: number) => unknown }

/**
 * Answers with the seconds someone has to wait: 0 means go ahead. One number per address: when its allowance is whole again.
 * `place` is where the lasting ones are kept, for a server that is put to sleep between two visitors.
 */
export function limiter<K extends string>(rules: Record<K, Rule>, now: () => number, most = 20_000, place?: Place) {
  const whole = new Map<string, number>()
  return (rule: K, who: string): number => {
    const { burst, every, lasting } = rules[rule], key = `${rule} ${who}`, t = now(), kept = lasting ? place : undefined
    const from = Math.min(Math.max((kept ?? whole).get(key) ?? t, t), t + burst * every) // the clock may have been set back
    const early = from - t - (burst - 1) * every, wait = Math.max(0, Math.ceil(early / 1000))
    if (kept) { if (!wait) kept.set(key, from + every); return wait }
    whole.delete(key) // put back at the end, so that the first in line is always the one unseen for longest
    whole.set(key, early > 0 ? from : from + every)
    if (whole.size > most) whole.delete(whole.keys().next().value!)
    return wait
  }
}

/** The part of an address that stands for one household. An IPv6 line hands out billions of addresses, all with the same first half. */
export function network(address: string): string {
  const ip = address.trim().replace(/^\[(.+)\](:\d+)?$/, '$1').replace(/^([\d.]+):\d+$/, '$1').replace(/%.*$/, '')
  if (distinctRemoteAddr(ip) === 'IPv4') return ip
  // The reader for web addresses knows what a real one looks like, here and at Cloudflare.
  if (!/^[\da-f:.]+$/i.test(ip) || !URL.canParse(`http://[${ip}]`)) return 'unknown'
  const g = expandIPv6(ip).split(':').map((part) => parseInt(part, 16))
  const v4 = g[5] === 0xffff && !g.slice(0, 5).some(Boolean) // ::ffff:203.0.113.9
  return v4 ? [g[6]! >> 8, g[6]! & 255, g[7]! >> 8, g[7]! & 255].join('.') : g.slice(0, 4).map((n) => n.toString(16)).join(':')
}
