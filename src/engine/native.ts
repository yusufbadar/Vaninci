/**
 * The loops that WebAssembly runs clearly faster than JavaScript, written in Rust (see native/). Each of them is there in
 * TypeScript too, as the reference and for places where WebAssembly is missing or blocked; tests/native.test.ts holds both
 * to the same bits. docs/SPEED.md tells what this gains, and what did not.
 */
import { CODE } from './native-code.ts'

export interface Native {
  memory: WebAssembly.Memory
  /** where a part of the shared memory lies, and how much room there is (see `place` in native/src/lib.rs) */
  place(part: number): number
  add(rows: number): void
}

let code: Native | null | undefined

/** The Rust code, or null where it cannot run. It is a few kilobytes and ready within a millisecond, so nobody has to wait for it. */
export function native(): Native | null {
  if (code !== undefined) return code
  try { code = new WebAssembly.Instance(new WebAssembly.Module(Uint8Array.from(atob(CODE), (c) => c.charCodeAt(0)))).exports as unknown as Native } catch { code = null }
  return code
}
