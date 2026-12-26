import type { AnchorHTMLAttributes, MouseEvent } from 'react'
import { navigate } from './router.ts'
import { preload } from './pages.ts'

/** A real link that changes the page without loading it again, and fetches the page's code as the pointer approaches. */
export function Link({ href, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const go = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e)
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    navigate(href)
  }
  const ready = () => preload(href)
  return <a href={href} onClick={go} onPointerEnter={ready} onFocus={ready} onTouchStart={ready} {...rest} />
}
