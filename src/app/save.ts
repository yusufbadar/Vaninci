/** Files made for the visitor: what they are called, and how they get to a friend, into an album or a folder. */
import type { ArtistId } from '../engine/types.ts'
import { master } from './masters.ts'

const plain = (type: string) => type.split(';')[0]!
/** What such a file is called at its end. */
const ending = (type: string) => plain(type).split('/')[1]!.replace('jpeg', 'jpg')

/** "Harbour in the manner of Monet.mp4", without anything a file system could take for a folder or a command. */
export function fileName(title: string, artist: ArtistId, type: string): string {
  const clean = title.replace(/[\p{Cc}\p{Cf}/\\:*?"<>|]+/gu, ' ').replace(/\s+/g, ' ').replace(/^[ .]+|[ .]+$/g, '')
  return `${[...clean].slice(0, 80).join('').trim() || 'Vaninci'} in the manner of ${master(artist).short}.${ending(type)}`
}

/** On telephones and tablets the system's own share sheet knows the way: Photos, Messages, other apps. A folder of downloads is where pictures go to be forgotten. */
function sheet(file: Blob, name: string): File[] | null {
  if (!navigator.canShare || !matchMedia('(pointer: coarse)').matches) return null
  const files = [new File([file], name, { type: plain(file.type) })]
  return navigator.canShare({ files }) ? files : null
}

/** A share sheet opens only right after a press. False: making the file took longer than the browser remembers one, and it needs another. */
export const ready = (file: Blob, name: string) => !sheet(file, name) || !!navigator.userActivation?.isActive

/** `stopped`: they looked at the share sheet and changed their mind. Where there is no sheet, or it is refused, the file is downloaded. */
export async function save(file: Blob, name: string): Promise<'shared' | 'saved' | 'stopped'> {
  const files = sheet(file, name)
  if (files) try { await navigator.share({ files }); return 'shared' } catch (e) { if ((e as Error).name === 'AbortError') return 'stopped' }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
  return 'saved'
}
