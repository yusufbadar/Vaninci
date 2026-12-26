/** What people type, made fit for a public wall: one visible line, no links, no slurs. */
import { rot13, WORDS } from './words.ts'

/** Everything that takes no space or turns text around, except what holds an emoji together. */
const HIDDEN = /(?!(?<=\p{Emoji})\uFE0F)(?!(?<=\p{Extended_Pictographic}[\uFE0F\u{1F3FB}-\u{1F3FF}]?)\u200D\p{Extended_Pictographic})[\p{Cc}\p{Cf}\p{Cs}\p{Co}\p{DI}\u2800]/gu

export function oneLine(text: string): string {
  return text
    .replace(/[\t-\r\x85]/g, ' ')
    .replace(HIDDEN, '')
    .normalize('NFC')
    .replace(/(\p{M}{4})\p{M}+/gu, '$1') // no towers of accents over the next card
    .replace(/\s+/g, ' ')
    .replace(/^[ \p{M}]+| $/gu, '')
}

/** Endings that only ever mean an address. "it", "in", "me" and "at" are words too, so those count only before a slash. */
const ENDINGS = 'com|net|org|info|biz|io|co|ai|app|dev|gg|ly|tv|xyz|shop|store|site|online|top|club|vip|link|page|art|gallery|blog|live|pro|click|cloud|space|ru|cn|de|uk|fr|eu|nl|pl|br|cc|ws|pw|tk|ml|cf|gq|su'
const LINK = new RegExp(String.raw`[a-z]://|\bwww\.\w|\.(?:${ENDINGS})(?![a-z\d-])|[a-z\d]\.[a-z]{2}/\S`)

export const hasLink = (text: string) => LINK.test(text.normalize('NFKC').toLowerCase().replaceAll('\u3002', '.'))

/** Letters from other alphabets, and small capitals, that pass for Latin ones. Escaped, because on screen they look the same. */
const TWINS = new Map([
  ...pairs('\u0430\u0435\u043e\u0440\u0441\u0443\u0445\u043a\u0456\u0455\u0458\u04bb\u0442\u0432\u043c\u043d\u0433\u043f\u0438\u0501', 'aeopcyxkisjhtbmhrnud'),
  ...pairs('\u03b1\u03b2\u03b5\u03b9\u03ba\u03bd\u03bf\u03c1\u03c4\u03c5\u03c7\u03b3\u03b7\u03c9\u03bc', 'abeikvoptuxynwu'),
  ...pairs('\u0131\u0142\u00f8\u0111\u0127\u0261\u1d00\u0299\u1d04\u1d05\u1d07\ua730\u0262\u029c\u026a\u1d0a\u1d0b\u029f\u1d0d\u0274\u1d0f\u1d18\u0280\ua731\u1d1b\u1d1c\u1d20\u1d21\u028f\u1d22', 'ilodhgabcdefghijklmnoprstuvwyz'),
  // Coptic, Cherokee and others, as far as somebody could sign with our own name in them.
  ...pairs('\u0251\u2c81\uab7a\u15e9\u03c2\u2ca5\uabaf\u1455\u04cf\u2c93\uab75\u0578\u057c\u2c9b\uab91\u144e\u0475\u028b\u2228\u221a\uaba9\u142f', 'aaaacccciiinnnnnvvvvvv'),
  // Lisu is written with the shapes of our capitals. White letters on black have no plain form that Unicode knows of.
  ...pairs('\ua4d0\ua4d1\ua4d3\ua4d4\ua4d6\ua4d7\ua4d9\ua4da\ua4dc\ua4dd\ua4df\ua4e0\ua4e1\ua4e2\ua4e3\ua4e6\ua4e7\ua4ea\ua4eb\ua4ec\ua4ee\ua4f0\ua4f2\ua4f3\ua4f4', 'bpdtgkjczfmnlsrvhwxyaeiou'),
  ...[0x1f150, 0x1f170].flatMap((first) => [...'abcdefghijklmnopqrstuvwxyz'].map((letter, i): [string, string] => [String.fromCodePoint(first + i), letter])),
])
const LEET = new Map(pairs('01!|34@5$7+89\u20ac', 'oiiieaassttbge'))
function pairs(from: string, to: string): [string, string][] { return [...from].map((c, i) => [c, to[i]!]) }

/** Without capitals, accents and what takes no space. */
const bare = (text: string) => text.normalize('NFKD').toLowerCase().replace(/[\p{M}\p{Cf}]/gu, '').replaceAll('\\/', 'v')

/** Letters from a to z, words apart by one space, spelled-out words closed up. l counts as i, because 1 and | stand for both. */
function fold(text: string, leet: boolean): string {
  let plain = ''
  for (const c of bare(text)) plain += TWINS.get(c) ?? (leet ? LEET.get(c) : undefined) ?? c
  return (plain.replaceAll('l', 'i').match(/[a-z]+/g) ?? []).join(' ').replace(/\b[a-z](?: [a-z]\b)+/g, (run) => run.replaceAll(' ', ''))
}

/** One expression for the whole list. A letter may be drawn out, but a double letter must stay at least double: Niger is a river. */
const RUDE = new RegExp(WORDS.map((entry) => {
  const word = rot13(entry).replaceAll('l', 'i')
  const body = word.replace(/\*/g, '').replace(/([a-z])\1*/g, (run, c) => `${c}{${run.length},}`).replaceAll('_', ' ')
  return (word.startsWith('*') ? '' : '\\b') + body + (word.endsWith('*') ? '' : '(?:e?[sz])?\\b')
}).join('|'))

export const isRude = (text: string) => RUDE.test(fold(text, false)) || RUDE.test(fold(text, true))

/** Everything that may be meant by a letter of a name. l counts as i here too. */
const standIns = (letter: string) => letter + [...TWINS, ...LEET, ['l', 'l'] as const].filter(([, to]) => to.replace('l', 'i') === letter).map(([from]) => from).join('')

/**
 * True when somebody signs with this very name, alone or among other words, or with one that only looks like it:
 * a sign we cannot read may stand for any letter, as long as we can read most of them.
 */
export function readsAs(text: string, name: string): boolean {
  const letters = [...fold(name, false)], words = text.replace(/(?<=\p{Ll})(?=\p{Lu})/gu, ' ') // "VaninciTeam" is two
  const signed = new RegExp(`(?<!\\p{L})${letters.map((letter) => `(?:([${standIns(letter)}])|[^\\x00-\\x7f])`).join('[^\\p{L}\\p{N}]*')}(?!\\p{L})`, 'gu')
  return [...bare(words).matchAll(signed)].some(([, ...read]) => read.filter(Boolean).length > letters.length / 2)
}
