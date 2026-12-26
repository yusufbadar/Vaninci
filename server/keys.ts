/** Everything random, hashed or keyed. */
import { createHash, createHmac, randomBytes, randomInt } from 'node:crypto'

/** No vowels, so no id ever spells a word, and nothing that is easily mixed up when read aloud. 47 letters, 10 places: 55 bits. */
const LETTERS = '23456789bcdfghjkmnpqrstvwxzBCDFGHJKLMNPQRSTVWXZ', PLACES = 10

export const newId = () => Array.from({ length: PLACES }, () => LETTERS[randomInt(LETTERS.length)]).join('')
/** Always the same id for the same name. */
export const fixedId = (name: string) => [...hashKey(name).subarray(0, PLACES)].map((b) => LETTERS[b % LETTERS.length]).join('')

/** The publisher keeps the key; we keep only its hash. It is 192 random bits, so a plain hash is enough. */
export const newKey = () => randomBytes(24).toString('base64url')
export const isKey = (x: unknown): x is string => typeof x === 'string' && /^[\w-]{32}$/.test(x)
export const hashKey = (key: string) => createHash('sha256').update(key).digest()

/** Turns a visitor or an address into a mark that means nothing without the secret. */
export const marker = (secret: string) => (kind: 'visitor' | 'net', value: string) => createHmac('sha256', secret).update(`${kind} ${value}`).digest().subarray(0, 16)
/** What keys those marks. Made once and kept with the drawings, or every visitor could love everything again. */
export const newSecret = () => randomBytes(32).toString('base64url')
