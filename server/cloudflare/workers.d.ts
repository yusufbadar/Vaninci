/** The one thing we take from Cloudflare's own module. Only their program has it; the tests bring a stand-in. */
declare module 'cloudflare:workers' {
  export class DurableObject { constructor(state: object, env: object) }
}
