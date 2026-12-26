/** The real program, started the way it is started on a server. */
import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { request } from 'node:http'
import { connect } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { doodle } from '../server/testkit.ts'

const entry = path.join(import.meta.dirname, '../server/index.ts'), folder = mkdtempSync(path.join(tmpdir(), 'vaninci-test-')), started: ChildProcess[] = []
afterAll(() => { for (const p of started) p.kill('SIGKILL'); rmSync(folder, { recursive: true, force: true }) })

/** Starts it and waits for its first line, or for its end. */
function start(env: Record<string, string>) {
  const p = spawn(process.execPath, [entry], { env: { PATH: process.env.PATH, PORT: '0', DATA_DIR: path.join(folder, 'data'), ...env }, stdio: ['ignore', 'pipe', 'pipe'] })
  started.push(p)
  let text = ''
  const ended = new Promise<number | null>((done) => p.once('exit', done))
  const spoke = new Promise<void>((done) => { for (const out of [p.stdout, p.stderr]) out.on('data', (d) => { text += d; done() }) })
  return { p, ended, ready: Promise.race([spoke, ended]).then(() => Number(/open at http.*:(\d+)/.exec(text)?.[1])), text: () => text }
}

// real programs: on a busy machine each start takes seconds
describe('npm start', { timeout: 90_000 }, () => {
  it('says one line, serves, answers rubbish politely, and finishes what it is doing before it stops', async () => {
    const run = start({}), port = await run.ready, home = `http://127.0.0.1:${port}`
    expect(run.text()).toMatch(/^Vaninci is open at http:\/\/127\.0\.0\.1:\d+/)
    expect(run.text().trim().split('\n')).toHaveLength(1)
    expect(await (await fetch(home + '/api/art')).json()).toHaveProperty('items')

    // An address no parser can read never reaches the app, and still gets the safety headers.
    const odd = await new Promise<string>((done) => { let got = ''; const s = connect(port, '127.0.0.1', () => s.write('GET /a HTTP/1.1\r\nHost: a b\r\nConnection: close\r\n\r\n')); s.on('data', (d) => { got += d }).on('close', () => done(got)) })
    expect(odd).toMatch(/^HTTP\/1\.1 400 /)
    expect(odd).toMatch(/content-security-policy: .*frame-ancestors 'none'/i)
    expect(odd).toMatch(/x-content-type-options: nosniff/i)

    // Phones lose their connection halfway through all day long. That is no news for the log.
    await new Promise<void>((done) => { const s = connect(port, '127.0.0.1', () => { s.write(`POST /api/art HTTP/1.1\r\nHost: 127.0.0.1:${port}\r\nOrigin: ${home}\r\nContent-Type: application/json\r\nContent-Length: 1000\r\n\r\n{"title":`); setTimeout(() => { s.destroy(); done() }, 50) }) })

    // Somebody is halfway through publishing when we are told to stop.
    const body = JSON.stringify({ title: 'Last one', by: '', artist: 'monet', mode: 'giverny', imagination: 0.5, data: await doodle() })
    const answer = new Promise<number>((done, fail) => {
      const q = request(home + '/api/art', { method: 'POST', headers: { origin: home, 'content-type': 'application/json', 'content-length': body.length, expect: '100-continue' } }, (res) => { res.resume(); done(res.statusCode!) }).on('error', fail)
      // not after so many milliseconds: on a busy machine the server may not have heard of the request by then
      q.on('continue', () => { q.write(body.slice(0, 40)); run.p.kill('SIGTERM'); setTimeout(() => q.end(body.slice(40)), 80) })
      q.flushHeaders()
    })
    expect(await answer).toBe(201)
    expect(await run.ended).toBe(0)
    expect(existsSync(path.join(folder, 'data/vaninci.db-wal'))).toBe(false)
    expect(run.text().trim().split('\n')).toHaveLength(1)

    // And it was kept.
    const next = start({}), items = (await (await fetch(`http://127.0.0.1:${await next.ready}/api/art`)).json() as { items: { title: string }[] }).items
    expect(items.map((a) => a.title)).toContain('Last one')

    // A second one on the same port says what to do.
    const third = start({ PORT: String(await next.ready), DATA_DIR: path.join(folder, 'other') })
    expect(await third.ended).toBe(1)
    expect(third.text()).toMatch(/taken.*PORT=/)
    expect(third.text()).not.toMatch(/\n\s+at /)
    next.p.kill('SIGINT')
    expect(await next.ended).toBe(0)
  })

  it('stops at once with a plain sentence when a setting is wrong', async () => {
    for (const [env, message] of [[{ ADMIN_KEY: 'short' }, /^ADMIN_KEY.*16/], [{ ADMIN_KEY: 'sixteen-or-more-characters' }, /^ADMIN_KEY.*README/], [{ PORT: 'x' }, /^PORT/], [{ PORT: '70000' }, /^PORT/], [{ MAX_MB: 'plenty' }, /^MAX_MB/], [{ TRUST_PROXY: 'maybe' }, /^TRUST_PROXY/], [{ SITE_URL: 'vaninci.example' }, /^SITE_URL.*https/]] as const) {
      const run = start(env as Record<string, string>)
      expect([await run.ended, run.text().trim().split('\n').length]).toEqual([1, 1])
      expect(run.text()).toMatch(message)
    }
  })

  it('points out a proxy that nobody told it about, once and without naming anyone', async () => {
    const run = start({ DATA_DIR: path.join(folder, 'third'), MAX_MB: '0' }), home = `http://127.0.0.1:${await run.ready}`
    for (let i = 0; i < 3; i++) await fetch(home + '/api/art', { headers: { 'x-forwarded-for': '203.0.113.9' } })
    // It has no room at all, and that is said to visitors and in the log.
    const late = await fetch(home + '/api/art', { method: 'POST', headers: { origin: home, 'content-type': 'application/json' }, body: JSON.stringify({ title: 'Late', by: '', artist: 'monet', mode: 'giverny', imagination: 0.5, data: await doodle() }) })
    expect(late.status).toBe(507)
    run.p.kill('SIGTERM')
    await run.ended
    expect(run.text().match(/TRUST_PROXY=1/g)).toHaveLength(1)
    expect(run.text().match(/MAX_MB/g)).toHaveLength(1)
    expect(run.text()).not.toContain('203.0.113')
  })
})
