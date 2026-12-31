import { useEffect, useRef } from 'react'

export const scrollToComposer = (el: HTMLElement) =>
  el.parentElement?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })

export function useFocusWhenOpened<T extends HTMLElement>(open: boolean) {
  const ref = useRef<T>(null)
  const mounted = useRef(false)
  useEffect(() => {
    const el = mounted.current && open ? ref.current : null
    mounted.current = true
    if (!el) return
    el.focus({ preventScroll: true })
    // Scrolled once it has grown, or it stops at its closed height, under the sticky actions (#342).
    const t = setTimeout(() => scrollToComposer(el), 240)
    return () => clearTimeout(t)
  }, [open])
  return ref
}
