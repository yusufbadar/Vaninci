/**
 * What does the browser hand to Microsoft's compiler, how long does that take on its own, and what comes out?
 *   node tools/windows-fxc.mjs FOLDER OUT part/parts
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import path from 'node:path'
import puppeteer from 'puppeteer-core'

const [folder, out, share] = process.argv.slice(2), [part, parts] = share.split('/').map(Number), kits = 'C:\\Program Files (x86)\\Windows Kits\\10\\bin'
mkdirSync(out, { recursive: true })
const fxc = readdirSync(kits).filter((d) => /^10\./.test(d)).sort().map((d) => path.join(kits, d, 'x64', 'fxc.exe')).at(-1)
console.log(`TIME with ${fxc}`)
const jobs = []
for (const file of readdirSync(folder).filter((f) => f.endsWith('.glsl') && !f.startsWith('00')).sort().filter((_, i) => i % parts === part - 1)) {
  const browser = await puppeteer.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: true, protocolTimeout: 400_000, args: ['--enable-gpu', '--ignore-gpu-blocklist'] })
  const page = await browser.newPage(), sources = readFileSync(path.join(folder, file), 'utf8').replaceAll('\r', '').split('\n//////////\n'), name = file.replace('.glsl', '')
  const text = await page.evaluate((sources) => {
    const gl = document.createElement('canvas').getContext('webgl2'), look = gl.getExtension('WEBGL_debug_shaders'), p = gl.createProgram()
    const [, f] = sources.map((text, i) => { const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); return s })
    gl.linkProgram(p); gl.getProgramParameter(p, gl.LINK_STATUS)
    return look ? look.getTranslatedShaderSource(f) : 'no look inside'
  }, sources)
  await browser.close()
  writeFileSync(path.join(out, `${name}.txt`), text)
  const inner = text.match(/COMPILER INPUT HLSL BEGIN\s*([\s\S]*?)\/\/ COMPILER INPUT HLSL END/)?.[1]
  console.log(`TIME looked at ${name}: ${text.length} characters, ${inner ? 'complete' : 'only the translation'}; ${(text.match(/Compiler configuration[^]*?ASSEMBLY/)?.[0] ?? text.match(/\/\/ Flags[^]{0,200}/)?.[0] ?? '').replace(/\s+/g, ' ').slice(0, 250)}`)
  if (!inner) continue
  writeFileSync(path.join(out, `${name}.hlsl`), inner)
  for (const [how, flags] of Object.entries({ O1: ['/O1'], O0: ['/O0'], O3: ['/O3'], none: ['/Od'], unchecked: ['/O1', '/Vd'], flow: ['/O1', '/Gfp'], noflow: ['/O1', '/Gfa'] })) jobs.push([name, how, flags])
}
const one = ([name, how, flags]) => new Promise((done) => {
  const from = performance.now(), asm = path.join(out, `${name}-${how}.asm`); let said = ''
  const p = spawn(fxc, ['/nologo', '/T', 'ps_5_0', '/E', 'main', ...flags, '/Fc', asm, path.join(out, `${name}.hlsl`)])
  for (const s of [p.stdout, p.stderr]) s.on('data', (d) => (said += d))
  p.on('close', (code) => {
    let made = ''; try { const a = readFileSync(asm, 'latin1'); made = `${a.match(/Approximately (\d+)/)?.[1]} instructions, ${a.match(/dcl_temps (\d+)/)?.[1]} registers, ${(a.match(/dcl_indexableTemp/g) ?? []).length} arrays, ${(a.match(/^\s*(\d+:)?\s*loop/gm) ?? []).length} loops, ${(a.match(/^\s*(\d+:)?\s*if_/gm) ?? []).length} ifs` } catch { /* nothing came out */ }
    console.log(`TIME ${String(Math.round(performance.now() - from)).padStart(7)} ms  ${name} ${how}: ${code ? 'refused ' : ''}${made} ${code ? said.replace(/\s+/g, ' ').slice(0, 300) : `${(said.match(/warning/g) ?? []).length} warnings`}`); done()
  })
})
await Promise.all([0, 1, 2].map(async () => { while (jobs.length) await one(jobs.shift()) }))
