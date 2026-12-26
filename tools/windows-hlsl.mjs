/** Times Microsoft's compiler on every .hlsl in a folder; words after a + in the name are settings.  node tools/windows-hlsl.mjs FOLDER part/parts */
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { tmpdir } from 'node:os'
import path from 'node:path'
const [folder, share] = process.argv.slice(2), [part, parts] = share.split('/').map(Number), kits = 'C:\\Program Files (x86)\\Windows Kits\\10\\bin', out = mkdtempSync(path.join(tmpdir(), 'h'))
const fxc = readdirSync(kits).filter((d) => /^10\./.test(d)).sort().map((d) => path.join(kits, d, 'x64', 'fxc.exe')).at(-1)
const files = readdirSync(folder).filter((f) => f.endsWith('.hlsl')).sort().filter((_, i) => i % parts === part - 1)
const one = (file) => new Promise((done) => {
  const from = performance.now(), asm = path.join(out, `${file}.asm`), flags = [...file.matchAll(/\+(\w+)/g)].map((m) => `/${m[1]}`); let said = ''
  const p = spawn(fxc, ['/nologo', '/T', 'ps_5_0', '/E', 'main', '/O2', ...flags, '/Fc', asm, path.join(folder, file)])
  for (const s of [p.stdout, p.stderr]) s.on('data', (d) => (said += d))
  p.on('close', (code) => { let n = '?'; try { n = readFileSync(asm, 'latin1').match(/Approximately (\d+)/)?.[1] } catch { /* nothing came out */ } console.log(`TIME ${String(Math.round(performance.now() - from)).padStart(7)} ms  ${file} ${n} instructions ${code ? said.replace(/\s+/g, ' ').slice(0, 250) : ''}`); done() })
})
await Promise.all([0, 1, 2].map(async () => { while (files.length) await one(files.shift()) }))
