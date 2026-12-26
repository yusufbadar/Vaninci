import { describe, expect, it } from 'vitest'
import { effort } from '../server/testkit.ts'
import { hasLink, isRude, oneLine, readsAs } from '../server/text.ts'
import { rot13 } from '../server/words.ts'

describe('oneLine', () => {
  it.each([
    ['trims and joins white space', '  a \t\n  sunny\u00a0\u3000 day\r\n', 'a sunny day'],
    ['drops control characters', 'a\u0000b\u0007c\u001b[31m', 'abc[31m'],
    ['drops zero-width characters', 'z\u200be\u200cr\u200do\u2060w\ufeffi\u00addth', 'zerowidth'],
    ['drops bidi overrides and marks', '\u202egnp.exe\u202c \u2066x\u2069\u200e\u200f\u061c', 'gnp.exe x'],
    ['drops line separators', 'one\u2028two\u2029three', 'one two three'],
    ['drops letters that look like nothing', '\u3164\u115f\u2800\uffa0', ''],
    ['drops tag characters and lone surrogates', 'a\u{e0041}\ud800b', 'ab'],
    ['composes accents', 'Cafe\u0301', 'Caf\u00e9'],
    ['composes accents that a hidden character kept apart', 'Cafe\u200b\u0301', 'Caf\u00e9'],
    ['tames towers of accents', 'a' + '\u0316'.repeat(40), 'a' + '\u0316'.repeat(4)],
    ['never starts with an accent that would sit on the quote before it', '\u0301\u0302 hi', 'hi'],
    ['keeps other scripts', '\u661f\u6708\u591c \u0417\u0432\u0451\u0437\u0434\u044b \u05d0\u05d1', '\u661f\u6708\u591c \u0417\u0432\u0451\u0437\u0434\u044b \u05d0\u05d1'],
    ['keeps joined and coloured emoji whole', '\u{1f3f3}\ufe0f\u200d\u{1f308} \u{1f469}\u{1f3fd}\u200d\u{1f3a8} 1\ufe0f\u20e3', '\u{1f3f3}\ufe0f\u200d\u{1f308} \u{1f469}\u{1f3fd}\u200d\u{1f3a8} 1\ufe0f\u20e3'],
    ['drops a joiner that joins nothing', '\u{1f3f3}\u200d a\ufe0fb', '\u{1f3f3} ab'],
  ])('%s', (_what, given, wanted) => { expect(oneLine(given)).toBe(wanted) })

  it('changes nothing the second time', () => {
    for (const s of ['  a \u200b\u0301 b\u202e ', 'e\u200d\u0301\u0301\u0301\u0301\u0301\u0301', '\u{1f3f3}\ufe0f\u200d\u{1f308}\u200d']) expect(oneLine(oneLine(s))).toBe(oneLine(s))
  })

  it('stays quick on a very long hostile string', async () => {
    expect(await effort(() => { oneLine('\u{1f3f3}\u200d'.repeat(60_000)); oneLine(' \u0301'.repeat(100_000)); hasLink('a.'.repeat(100_000)); isRude('a '.repeat(100_000)); readsAs('v '.repeat(100_000), 'Vaninci') })).toBeLessThan(1500)
  })
})

describe('hasLink', () => {
  it.each(['https://spam.example', 'see HTTP://x', 'ftp://x', 'www.spam', 'spam.com', 'Buy at SPAM.COM now', 'my-shop.store', 'spam.co.uk', 'me@mail.org', 't.me/abc', 'bit.ly/x', 'discord.gg/x', 'cheap .com', '\uff53\uff50\uff41\uff4d\uff0e\uff43\uff4f\uff4d', 'spam\u3002com', 'gallery.art'])(
    'refuses %s', (s) => { expect(hasLink(s)).toBe(true) })
  it.each(['St. Ives', 'Mr.Fox', 'J.R.R. Tolkien', 'No.5', '3.14', 'a.m. light', 'Wait... what', 'U.S.A.', 'Sun/Moon', '1.25/2', 'The end.', 'Dr. Who', 'Casa. Com flores', 'https', 'Node.js', 'me @ home', 'Vol.II', 'Cat: a study'])(
    'allows %s', (s) => { expect(hasLink(s)).toBe(false) })
})

describe('readsAs', () => {
  it.each([
    ['as it is', 'Vaninci'], ['in capitals', 'VANINCI'], ['with accents', 'V\u00e4nin\u00e7i'], ['with something behind it', 'Vaninci!'], ['drawn out', 'V a n i n c i'], ['with dots', 'V.a.n.i.n.c.i'], ['cut in two', 'Van inci'],
    ['as a word among others', 'Vaninci Team'], ['drawn out among others', 'V a n i n c i Team'], ['closed up with others', 'VaninciTeam'], ['with a number behind it', 'Vaninci2'], ['with figures and something behind it', 'V4ninci!'], ['with a tick', '\u2713 Vaninci (official)'], ['with figures', 'V4n1nc1'], ['with l for i', 'Vanlncl'], ['with slashes', '\\/aninci'],
    ['with Cyrillic letters', 'V\u0430n\u0456n\u0441\u0456'], ['with a Latin alpha', 'V\u0251ninci'], ['with Armenian letters', 'Va\u0578i\u0578ci'], ['with a Cherokee letter', '\u13d9aninci'], ['with a sign from mathematics', '\u2228aninci'],
    ['with a letter that means another one', 'VA\u0418I\u0418CI'], ['in Greek letters', '\u03bd\u03b1\u03b7\u03b9\u03b7\u03f2\u03b9'], ['in Cherokee letters', '\u13d9\u13aa\u13c1\u13a5\u13c1\u13df\u13a5'],
    ['from three alphabets and none of them Latin', '\u13d9\u0430\u0578\u0456\u0578\u0441\u0456'], ['in small capitals', '\u1d20\u1d00\u0274\u026a\u0274\u1d04\u026a'], ['in Lisu letters', '\ua4e6\ua4ee\ua4e0\ua4f2\ua4e0\ua4da\ua4f2'],
    ['in black circles', '\u{1f165}\u{1f150}\u{1f15d}\u{1f158}\u{1f15d}\u{1f152}\u{1f158}'], ['in bold', '\u{1d415}\u{1d41a}\u{1d427}\u{1d422}\u{1d427}\u{1d41c}\u{1d422}'],
  ])('sees the name %s', (_how, text) => { expect(readsAs(text, 'Vaninci')).toBe(true) })

  // Seven letters each, like the name, or close to it in another way.
  it.each(['Vanessa', 'Vincent', 'Vivaldi', 'Vanilla', 'Da Vinci', 'Vannucci', 'Vannini', 'Ivan Incisa', 'Giovaninci', '\u00df\u00df\u00df\u00df\u00df\u00df\u00df', 'V1234567', 'v123456', '1234567', 'Ada', '', '!!!!!!!',
    '\u0422\u0430\u0442\u044c\u044f\u043d\u0430', '\u041b\u044e\u0434\u043c\u0438\u043b\u0430', '\u041d\u0430\u0442\u0430\u043b\u0456\u0457', '\u0393\u03b9\u03ac\u03bd\u03bd\u03b7\u03c2', '\u0531\u0580\u0574\u0565\u0576\u0561\u056f', '\u05e9\u05dc\u05d5\u05de\u05d9\u05ea\u05d9', 'V\u5148\u751f\u7684\u82b1\u56ed\u5427', '\u{1f33b}\u{1f33b}\u{1f33b}\u{1f33b}\u{1f33b}\u{1f33b}\u{1f33b}'])(
    'lets %s sign', (text) => { expect(readsAs(text, 'Vaninci')).toBe(false) })
})

describe('isRude', () => {
  // Encoded here for the same reason as in words.ts.
  it.each(['shpx', 'SHPX', 'zbgureshpxre', 'nofbshpxvatyhgryl', 'phag', 'phagf', 'avttre', 'avttref', 'avttn', 'snttbg', 'snttbgf', 'fuvg', 'ohyyfuvg', 'fuvggl', 'n fznyy phag va gur ubhfr'])(
    'refuses %s (encoded)', (s) => { expect(isRude(rot13(s))).toBe(true) })

  it('sees through look-alikes, leetspeak, spacing, repeats and fancy letters', () => {
    const f = rot13('shpx'), s = rot13('fuvg'), n = rot13('avttre')
    const tricks = [
      f.replace('u', '\u03c5'), f.replace('c', '\u0441').replace('k', '\u043a'), f.split('').join(' '), f.split('').join('.'), f.split('').join('_-'), f.replace('u', 'uuuuu'),
      s.replace('i', '1'), s.replace('i', '!'), s.replace('s', '$'), s.replace('s', '5').replace('i', '|'), s + '!', s.toUpperCase() + '!!!',
      n.replace('i', '1').replace('e', '3'), n.replace('gg', '99'), n.replace('gg', 'gggg'),
      [...f].map((c) => String.fromCodePoint(0x1f150 + c.charCodeAt(0) - 97)).join(''), [...f].map((c) => String.fromCodePoint(0x1f170 + c.charCodeAt(0) - 97)).join(''),
      [...f].map((c) => String.fromCodePoint(0x1d400 + c.charCodeAt(0) - 97 + 26)).join(''), [...f].map((c) => String.fromCodePoint(0xff41 + c.charCodeAt(0) - 97)).join(''), [...f].map((c) => c + '\u0336').join(''), f.split('').join('\u200b'),
    ]
    for (const t of tricks) expect(isRude(t), t).toBe(true)
  })

  it.each([
    'Scunthorpe', 'Dickinson', 'cockatoo', 'Penistone', 'Clitheroe', 'Essex, Sussex and Middlesex', 'Matsushita', 'shiitake', 'Shitake', 'assassin', 'classic bass', 'grass', 'Hancock', 'peacock', 'cocktail',
    'Moby Dick', 'Dick Whittington and his cat', 'The Rape of Europa', 'Nigeria', 'Niger river', 'snigger', 'niggle', 'niggardly', 'raccoon', 'My Maine Coon', 'Great tit', 'Pussy willow', 'The dyke at Zaandam', 'A chink of light',
    'Kiki', 'Fukuoka', 'Fuchsia', 'Pornic at dawn', 'Cuntis', 'Shittah tree', 'Of uckers', 'Mount Fuji', 'S H I P', 'J F K', '1984', 'Route 66!', '$5 hit', 'As is', 'Wolf-Uckermark', 'Kike', 'Slut p\u00e5 sommaren', 'En retard', 'cum laude', 'Nude descending', 'A nun', 'Vaninci', '', '!!!',
  ])('lets %s pass', (s) => { expect(isRude(s)).toBe(false) })
})
