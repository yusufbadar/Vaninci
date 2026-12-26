/** The secret in a file of its own, for a gallery in a folder. */
import { constants, copyFileSync, existsSync, linkSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { newId, newSecret } from './keys.ts'

export { fixedId } from './keys.ts'

export const secretFile = (folder: string) => path.join(folder, 'secret')
/** The secret beside the database: made on the first start, then kept. */
export function keptSecret(folder: string | null): string {
  const fresh = newSecret()
  if (!folder) return fresh
  const file = secretFile(folder)
  if (!existsSync(file)) {
    // Written to the end under another name, then given its own. So nobody ever finds half a secret: neither a second
    // server that starts at the same moment, nor we ourselves after a power cut.
    const draft = `${file}.${newId()}`
    writeFileSync(draft, fresh, { mode: 0o600, flush: true })
    // Both fail when somebody else was faster, and then theirs counts. The copy is for disks that know no links.
    try { linkSync(draft, file) } catch { try { copyFileSync(draft, file, constants.COPYFILE_EXCL) } catch { /* theirs */ } }
    unlinkSync(draft)
  }
  const kept = readFileSync(file, 'utf8').trim()
  if (kept.length < 32) throw new Error(`${file} is damaged. Delete it and start again; a new one is made.`)
  return kept
}
