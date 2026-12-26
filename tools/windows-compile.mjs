/**
 * How long does this computer's graphics system take to build each program in a folder? Two parts, vertex first, with a line of slashes between.
 *   node tools/windows-compile.mjs chrome|edge FOLDER [part/parts]
 */
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import puppeteer from 'puppeteer-core'

const [which = 'chrome', folder = 'trial', share = '1/1'] = process.argv.slice(2), [part, parts] = share.split('/').map(Number)
const executablePath = process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  : { chrome: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', edge: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe' }[which]
for (const file of readdirSync(folder).filter((f) => f.endsWith('.glsl')).sort().filter((_, i) => i % parts === part - 1)) {
  const browser = await puppeteer.launch({ executablePath, headless: true, protocolTimeout: 400_000, args: ['--enable-gpu', '--ignore-gpu-blocklist'] })
  try {
    const page = await browser.newPage(), sources = readFileSync(path.join(folder, file), 'utf8').replaceAll('\r', '').split('\n//////////\n')
    const said = await page.evaluate((sources) => {
      const gl = document.createElement('canvas').getContext('webgl2'); gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear')
      const p = gl.createProgram(), from = performance.now(), shaders = sources.map((text, i) => { const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); return s })
      gl.linkProgram(p)
      const good = gl.getProgramParameter(p, gl.LINK_STATUS)
      const ms = performance.now() - from
      if (good) { // into as many pictures as it paints at once
        const n = Math.max(1, (sources[1].match(/layout\(location=\d\) out/g) ?? []).length), all = Array.from({ length: n }, (_, i) => gl.COLOR_ATTACHMENT0 + i)
        gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer())
        for (const at of all) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, 256, 224); gl.framebufferTexture2D(gl.FRAMEBUFFER, at, gl.TEXTURE_2D, t, 0) }
        gl.bindTexture(gl.TEXTURE_2D, null); gl.drawBuffers(all); gl.viewport(0, 0, 256, 224); gl.useProgram(p)
      }
      const draw = () => { const t = performance.now(); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, new Float32Array(4)); return Math.round(performance.now() - t) }
      return { ms, first: good && draw(), again: good && draw(), wrong: good ? '' : (gl.getProgramInfoLog(p) + shaders.map((s) => gl.getShaderInfoLog(s) ?? '').join(' ')).slice(0, 400) }
    }, sources)
    console.log(`TIME ${String(Math.round(said.ms)).padStart(7)} ms to build ${String(said.first).padStart(6)} first drawing ${String(said.again).padStart(5)} the next  ${file} ${said.wrong}`)
  } catch (e) { console.log(`TIME    lost     ${file} ${e.message.slice(0, 200)}`) }
  await browser.close()
}
