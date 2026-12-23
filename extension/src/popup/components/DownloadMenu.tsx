import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'

export interface MenuOption {
  label: string
  note?: string
  checked?: boolean
  onSelect: () => void
}

// One Download button that lists the formats (#118), so the result row has
// room for Edit.
export default function DownloadMenu({ options, className = 'btn btn-primary' }: { options: MenuOption[]; className?: string }) {
  return (
    <Menu options={options} className={className}>
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
        <polyline points="7 10 12 15 17 10" />
        <line x1="12" y1="15" x2="12" y2="3" />
      </svg>
      Download
    </Menu>
  )
}

export function Menu({ options, className, label, children }: { options: MenuOption[]; className: string; label?: string; children: ReactNode }) {
  const [open, setOpen] = useState<false | 'down' | 'up'>(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)

  useLayoutEffect(() => {
    if (open !== 'down') return
    const list = root.current!.querySelector<HTMLElement>('[role="menu"]')!
    const below = list.getBoundingClientRect()
    const page = root.current!.closest('.page-content')?.getBoundingClientRect()
    if (page && below.bottom > page.bottom && trigger.current!.getBoundingClientRect().top - page.top > below.height + 6) setOpen('up')
    else list.scrollIntoView({ block: 'nearest' })
    const first = list.querySelector<HTMLButtonElement>('[aria-checked="true"]') ?? list.querySelector('button')
    first?.focus({ preventScroll: true })
  }, [open])

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape' && open) {
      e.stopPropagation()
      setOpen(false)
      trigger.current?.focus()
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const items = [...(root.current?.querySelectorAll<HTMLButtonElement>('.download-menu-item') ?? [])]
      if (!items.length) return
      e.preventDefault()
      const i = items.indexOf(document.activeElement as HTMLButtonElement)
      items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus()
    }
  }

  return (
    <div
      className="download-menu"
      ref={root}
      onKeyDown={onKeyDown}
      onBlur={(e) => { if (!root.current?.contains(e.relatedTarget as Node | null)) setOpen(false) }}
    >
      <button type="button" ref={trigger} className={className} aria-label={label} aria-haspopup="menu" aria-expanded={!!open} onClick={() => setOpen((o) => (o ? false : 'down'))}>
        {children}
        <svg className={`chevron${open === 'down' ? ' open' : ''}`} width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>
      {open && (
        <div className={`download-menu-list${open === 'up' ? ' up' : ''}`} role="menu">
          {options.map((o, i) => (
            <button type="button" key={i} role={o.checked === undefined ? 'menuitem' : 'menuitemradio'} aria-checked={o.checked} className="download-menu-item" onClick={() => { setOpen(false); trigger.current?.focus({ preventScroll: true }); o.onSelect() }}>
              {o.label}
              {o.note && <small>{o.note}</small>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
