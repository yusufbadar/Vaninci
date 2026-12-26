import { describe, expect, it } from 'vitest'
import { limiter, network } from '../server/limits.ts'

describe('network', () => {
  it.each([
    ['203.0.113.9', '203.0.113.9'],
    ['::ffff:203.0.113.9', '203.0.113.9'],
    ['::FFFF:cb00:7109', '203.0.113.9'],
    ['203.0.113.9:52044', '203.0.113.9'],
    ['2001:db8:1:2:aaaa:bbbb:cccc:dddd', '2001:db8:1:2'],
    ['2001:0DB8:0001:0002::1', '2001:db8:1:2'],
    ['2001:db8::1', '2001:db8:0:0'],
    ['[2001:db8:1:2::9]:443', '2001:db8:1:2'],
    ['fe80::1%en0', 'fe80:0:0:0'],
    ['::1', '0:0:0:0'],
    [' 203.0.113.9 ', '203.0.113.9'],
    ['', 'unknown'],
    ['unknown', 'unknown'],
    ['999.1.1.1', 'unknown'],
    ['<script>', 'unknown'],
  ])('%s belongs to %s', (address, wanted) => { expect(network(address)).toBe(wanted) })
})

describe('a limiter with a place to keep things', () => {
  it('keeps there only what has to last, and goes on from there', () => {
    let t = 1000
    const kept = new Map<string, number>(), rules = { publish: { burst: 2, every: 1000, lasting: true }, read: { burst: 1, every: 1000 } }, fresh = () => limiter(rules, () => t, 100, kept)
    expect([fresh()('publish', 'a'), fresh()('publish', 'a'), fresh()('publish', 'a'), fresh()('publish', 'b')]).toEqual([0, 0, 1, 0])
    expect([fresh()('read', 'a'), fresh()('read', 'a')]).toEqual([0, 0])
    expect([...kept]).toEqual([['publish a', 3000], ['publish b', 2000]])
    t += 1000
    expect([fresh()('publish', 'a'), fresh()('publish', 'a')]).toEqual([0, 1])
  })

  it('counts as ever without one', () => {
    const wait = limiter({ publish: { burst: 1, every: 1000, lasting: true } }, () => 0)
    expect([wait('publish', 'a'), wait('publish', 'a')]).toEqual([0, 1])
  })
})

describe('limiter', () => {
  const rules = { love: { burst: 3, every: 1000 }, read: { burst: 1, every: 10 } }

  it('lets a burst through, then asks for patience, then lets one through at a time', () => {
    let t = 5000
    const wait = limiter(rules, () => t)
    expect([wait('love', 'a'), wait('love', 'a'), wait('love', 'a')]).toEqual([0, 0, 0])
    expect(wait('love', 'a')).toBe(1)
    t += 999
    expect(wait('love', 'a')).toBe(1)
    t += 1
    expect(wait('love', 'a')).toBe(0)
    expect(wait('love', 'a')).toBe(1)
    t += 60_000
    expect([wait('love', 'a'), wait('love', 'a'), wait('love', 'a'), wait('love', 'a')]).toEqual([0, 0, 0, 1])
  })

  it('says how long to wait in whole seconds, and that wait is enough', () => {
    let t = 0
    const wait = limiter({ publish: { burst: 2, every: 300_000 } }, () => t)
    wait('publish', 'a'); t += 1500; wait('publish', 'a')
    const seconds = wait('publish', 'a')
    expect(seconds).toBe(299)
    t += seconds * 1000
    expect(wait('publish', 'a')).toBe(0)
  })

  it('counts every visitor and every kind of request apart', () => {
    const wait = limiter(rules, () => 0)
    expect([wait('read', 'a'), wait('read', 'b'), wait('love', 'a'), wait('read', 'a')]).toEqual([0, 0, 0, 1])
  })

  it('being refused does not make the wait longer', () => {
    let t = 0
    const wait = limiter({ love: { burst: 1, every: 5000 } }, () => t)
    wait('love', 'a')
    for (let i = 0; i < 50; i++) wait('love', 'a')
    t = 5000
    expect(wait('love', 'a')).toBe(0)
  })

  it('remembers a bounded number of addresses and forgets the longest unseen first', () => {
    const wait = limiter({ love: { burst: 1, every: 1e9 } }, () => 0, 100)
    wait('love', 'quiet'); wait('love', 'busy')
    for (let i = 0; i < 98; i++) wait('love', `other ${i}`)
    expect(wait('love', 'busy')).toBeGreaterThan(0)
    for (let i = 0; i < 5000; i++) { wait('love', `flood ${i}`); if (i % 50 === 0) wait('love', 'busy') }
    expect(wait('love', 'busy')).toBeGreaterThan(0)
    expect(wait('love', 'quiet')).toBe(0)
  })

  it('survives a clock that jumps back', () => {
    let t = 1e6
    const wait = limiter({ love: { burst: 2, every: 1000 } }, () => t)
    wait('love', 'a')
    t = 0
    expect(wait('love', 'a')).toBeLessThanOrEqual(1)
    expect(wait('love', 'b')).toBe(0)
  })
})
