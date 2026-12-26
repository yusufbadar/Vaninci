import type { Kind } from './types.ts'

/** Animals with a coat or a hide on four legs. What holds for a dog's skin holds for all of them; a new one is added here and nowhere else. */
export const BEASTS: ReadonlySet<string> = new Set<Kind>(['cat', 'dog', 'rabbit', 'horse', 'bear', 'elephant', 'cow'])
