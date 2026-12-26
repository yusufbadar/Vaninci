/**
 * Words we do not hang on the wall. ROT13, so that nobody has to read them to open this file.
 * `word` also matches its plural, `word*` anything that starts with it, `*word*` anything that holds it.
 * Only add what has no innocent meaning anywhere: birds, dogs, places, plants and first names must pass.
 */
export const WORDS = `
  *shpx* phag fuvg fuvggl ohyyfuvg fuvgurnq fuvgsnpr nffubyr nefrubyr qvpxurnq pbpxfhpx* jnaxre
  avttre* avttn snttbg* xvxrf tbbx jrgonpx enturnq gbjryurnq furznyr ergneqrq fvrt_urvy urvy_uvgyre
  cbea cbeab cbeauho oybjwbo unaqwbo phzfubg tnatonat ohxxnxr
  uherafbua nefpuybpu sbgmr jvpufre raphyr fnybcr pbaaneq znevpba uvwb_qr_chgn tvyvcbyynf inssnaphyb
`.trim().split(/\s+/)

export const rot13 = (s: string) => s.replace(/[a-z]/gi, (c) => String.fromCharCode(c.charCodeAt(0) + (c.toLowerCase() < 'n' ? 13 : -13)))
