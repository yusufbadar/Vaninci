/**
 * The studio without a connection: sw.js keeps it. Asked for once the page is up and the line is quiet, and only on the real
 * site. On localhost it would outlive the server, and answer for whatever runs on that port next.
 */
export function keepStudio() {
  const saver = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData
  if (location.protocol !== 'https:' || saver || !navigator.serviceWorker) return
  // a private window may refuse; then the studio needs its connection, as every page does
  const ask = () => setTimeout(() => { navigator.serviceWorker.register('/sw.js').catch(() => {}) }, 5000)
  if (document.readyState === 'complete') ask(); else addEventListener('load', ask, { once: true })
}
