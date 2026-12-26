/**
 * node tools/score.ts [name,name]   how well the recogniser names what is in our test drawings, and where it fails
 *
 * Three numbers: things found, wrong names given, marks left over. A wrong name is worse than none:
 * what has no name is painted as the shape it is, what has the wrong one is painted as something else.
 */
import { readFileSync } from 'node:fs'
import { unpack } from '../src/engine/codec.ts'
import { analyze } from '../src/engine/scene/analyze.ts'
import type { Drawing } from '../src/engine/types.ts'
import { NIGHT } from '../tests/fixtures/night.ts'
import { EVENING, PEOPLE, SEEDS } from '../tests/fixtures/expected.ts'
import { people } from '../tests/fixtures/people.ts'

const LOOSE = ['line', 'form']

export interface Verdict { found: number; of: number; missing: string[]; wrong: string[]; loose: number }

export function judge(kinds: string[], expected: string): Verdict {
  const left = [...kinds], missing: string[] = []
  let found = 0, of = 0
  const take = (names: string[]) => { const at = left.findIndex((k) => names.includes(k)); if (at < 0) return false; left.splice(at, 1); return true }
  const items = expected.split(',').map((s) => s.trim()).filter(Boolean), free = new Set(items.filter((s) => s.startsWith('?')).map((s) => s.slice(1)))
  for (const item of items.filter((s) => !s.startsWith('?'))) {
    const [, n, names] = /^(?:(\d+) )?(.+)$/.exec(item)!
    for (let i = 0; i < Number(n ?? 1); i++) { of++; if (take(names!.split('/'))) found++; else missing.push(names!) }
  }
  const extra = left.filter((k) => !free.has(k))
  return { found, of, missing, wrong: extra.filter((k) => !LOOSE.includes(k)), loose: extra.filter((k) => LOOSE.includes(k)).length }
}

export const read = (d: Drawing) => analyze(d).objects.map((o) => o.kind as string)

export async function everything(): Promise<[name: string, drawing: Drawing, expected: string][]> {
  const seeds = JSON.parse(readFileSync(new URL('../server/seeds.json', import.meta.url), 'utf8')) as { title: string; data: string }[]
  const night = await unpack(NIGHT)
  return [
    ['evening, first mark', { ...night, marks: night.marks.slice(0, 1) }, 'hill'],
    ['evening', night, EVENING],
    ...await Promise.all(seeds.map(async (s, i): Promise<[string, Drawing, string]> => [`${i + 1} ${s.title}`, await unpack(s.data), SEEDS[i]!])),
    ...Object.entries(PEOPLE).map(([name, want]): [string, Drawing, string] => [name, people[name]!, want]),
  ]
}

if (import.meta.main) {
  const only = process.argv[2]?.split(','), sum = { found: 0, of: 0, wrong: 0, loose: 0, clean: 0, all: 0 }
  for (const [name, d, want] of await everything()) {
    if (only && !only.some((o) => name === o || name.startsWith(`${o} `))) continue
    const v = judge(read(d), want), clean = !v.missing.length && !v.wrong.length && !v.loose
    sum.found += v.found; sum.of += v.of; sum.wrong += v.wrong.length; sum.loose += v.loose; sum.all++; if (clean) sum.clean++
    if (!clean || only) console.log(name.padEnd(38), [v.missing.length && `missing ${v.missing.join(', ')}`, v.wrong.length && `WRONG ${v.wrong.join(', ')}`, v.loose && `${v.loose} left over`].filter(Boolean).join('; ') || 'right')
  }
  console.log(`\n${sum.found} of ${sum.of} things found, ${sum.wrong} wrong names, ${sum.loose} left over; ${sum.clean} of ${sum.all} drawings read without a mistake`)
}
