import { useEffect, useState } from 'react'

// CSS can't animate to a content height on Chrome 120, the oldest version Cover Me supports (#686).
export function useSmoothHeight<T extends HTMLElement>() {
  const [el, ref] = useState<T | null>(null)
  useEffect(() => {
    if (!el) return
    let shown = el.offsetHeight
    let growing: Animation | undefined
    const size = new ResizeObserver(() => { shown = el.offsetHeight })
    const content = new MutationObserver(() => {
      growing?.cancel()
      const next = el.offsetHeight
      if (!shown || !next || Math.abs(next - shown) < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return
      growing = el.animate([{ height: `${shown}px`, overflow: 'clip' }, { height: `${next}px`, overflow: 'clip' }], { duration: 260, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' })
    })
    size.observe(el)
    content.observe(el, { childList: true, characterData: true, subtree: true })
    return () => { size.disconnect(); content.disconnect(); growing?.cancel() }
  }, [el])
  return ref
}
