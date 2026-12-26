/**
 * The same by value? What did not change keeps its identity from picture to picture, so this is quick; it is what lets
 * everything after it be left out.
 */
export function alike(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false
  if (Array.isArray(a) || ArrayBuffer.isView(a)) {
    const p = a as ArrayLike<unknown>, q = b as ArrayLike<unknown>
    if (p.length !== q.length) return false
    for (let i = 0; i < p.length; i++) if (p[i] !== q[i] && !alike(p[i], q[i])) return false
    return true
  }
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every((k) => alike((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]))
}
