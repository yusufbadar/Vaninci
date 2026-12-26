#!/usr/bin/env node
/**
 * Rust to WebAssembly: `npm run native`. Needed only after a change in native/; what it makes is kept with the code, so that
 * nobody else needs Rust. It writes native/vaninci.wasm, and the same bytes as text into src/engine/native-code.ts: that way
 * the worker, the page and the tests have them at once, without a request that somebody would have to wait for.
 *
 * Needs rustup with the target wasm32-unknown-unknown. Nothing is downloaded.
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const here = import.meta.dirname, source = createHash('sha256')
for (const f of ['Cargo.toml', 'src/lib.rs']) source.update(readFileSync(path.join(here, f)))
const rustup = ['/opt/homebrew/bin/rustup', '/usr/local/bin/rustup', path.join(process.env.HOME ?? '', '.cargo/bin/rustup')].find(existsSync) ?? 'rustup'
const bin = path.dirname(execFileSync(rustup, ['which', 'cargo'], { encoding: 'utf8' }).trim())
execFileSync(path.join(bin, 'cargo'), ['build', '--release', '--offline', '--target', 'wasm32-unknown-unknown'], {
  cwd: here, stdio: 'inherit', env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, RUSTFLAGS: '-C target-feature=+simd128' },
})
const code = readFileSync(path.join(here, 'target/wasm32-unknown-unknown/release/vaninci_native.wasm'))
if (!WebAssembly.validate(code)) throw new Error('This is no WebAssembly')
writeFileSync(path.join(here, 'vaninci.wasm'), code)
writeFileSync(path.join(here, '../src/engine/native-code.ts'), `/** native/vaninci.wasm as text, and what it was made from. Written by \`npm run native\`; do not edit. */\nexport const SOURCE = '${source.digest('hex')}'\nexport const CODE = '${code.toString('base64')}'\n`)
console.log(`native/vaninci.wasm: ${code.length} bytes`)
