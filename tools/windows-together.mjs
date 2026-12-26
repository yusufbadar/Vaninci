/** Builds all programs of each artist at once, as the studio does, and says when each is ready.  node tools/windows-together.mjs FOLDER (written by windows-programs.mjs) */
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import puppeteer from 'puppeteer-core'
const [folder] = process.argv.slice(2), all = readdirSync(folder).filter((f) => f.endsWith('.glsl'))
const executablePath = process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
for (const artist of new Set(all.map((f) => f.split('-')[0]))) {
  const names = all.filter((f) => f.startsWith(`${artist}-`)), browser = await puppeteer.launch({ executablePath, headless: true, protocolTimeout: 200_000, args: ['--enable-gpu', '--ignore-gpu-blocklist'] }), page = await browser.newPage()
  const said = await page.evaluate(async (list) => {
    const gl = document.createElement('canvas').getContext('webgl2'), k = gl.getExtension('KHR_parallel_shader_compile'); gl.getExtension('EXT_color_buffer_float')
    const from = performance.now(), made = list.map((sources) => { const p = gl.createProgram(); sources.forEach((text, i) => { const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s) }); gl.linkProgram(p); return p })
    const at = made.map(() => 0), asked = performance.now() - from; let longest = 0, last = performance.now()
    while (at.some((x) => !x)) { made.forEach((p, i) => { if (!at[i] && (!k || gl.getProgramParameter(p, k.COMPLETION_STATUS_KHR))) at[i] = performance.now() - from }); await new Promise((r) => setTimeout(r, 10)); longest = Math.max(longest, performance.now() - last); last = performance.now() }
    return { asked, at, longest, k: !!k }
  }, names.map((f) => readFileSync(path.join(folder, f), 'utf8').replaceAll('\r', '').split('\n//////////\n')))
  await browser.close()
  console.log(`== ${artist} together: all ready after ${Math.round(Math.max(...said.at))} ms, page never stood still longer than ${Math.round(said.longest)} ms${said.k ? '' : ', one after the other'}; last: ${said.at.map((t, i) => [t, names[i]]).sort((a, b) => b[0] - a[0]).slice(0, 6).map(([t, n]) => `${n.replace('.glsl', '')} ${Math.round(t)}`).join(', ')}`)
}
