/**
 * Puts text on the clipboard. False where the browser forbids it (inside other apps, in frames, without https): the caller
 * then says how to take it by hand, from a field or from the address bar.
 */
export async function copy(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true } catch { return false }
}
