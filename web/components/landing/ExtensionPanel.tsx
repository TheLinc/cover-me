import type { CSSProperties, ReactNode } from 'react'
import Image from 'next/image'
import { CheckIcon, ClockIcon, FileTextIcon, GearIcon, LightningIcon } from '@phosphor-icons/react/dist/ssr'
import { cn } from '@/lib/utils'

const TABS = [
  { label: 'Generate', Icon: LightningIcon },
  { label: 'Resume', Icon: FileTextIcon },
  { label: 'Settings', Icon: GearIcon },
  { label: 'History', Icon: ClockIcon },
]

// The real extension's side panel, in its own dark palette (--ext-* tokens), so product
// visuals on the site match what users install. Pass it as BrowserFrame's `side` to dock
// it full height on the right of the page, as Chrome does (#575).
export function ExtensionPanel({
  status,
  tab = 'Generate',
  children,
  footer,
  className,
  style,
}: {
  status?: ReactNode
  tab?: 'Generate' | 'Resume'
  children: ReactNode
  footer?: ReactNode
  className?: string
  style?: CSSProperties
}) {
  return (
    <div style={style} className={cn('flex h-full flex-col overflow-hidden border-l border-ext-border bg-ext-bg text-ext-text', className)}>
      <div className="flex items-center gap-2 border-b border-ext-elevated px-3.5 py-3 text-[13px] font-semibold">
        <Image src="/logo.png" width={18} height={18} alt="" className="rounded-[5px]" />
        Cover Me
        {status && <span className="ml-auto text-[11px] font-medium text-ext-soft">{status}</span>}
      </div>
      <div className="min-h-0 flex-1">{children}</div>
      {footer && <div className="flex gap-2 border-t border-ext-elevated px-3.5 py-3">{footer}</div>}
      <div className="grid grid-cols-4 border-t border-ext-elevated pb-2 pt-1.5">
        {TABS.map(({ label, Icon }) => (
          <span key={label} className={cn('flex flex-col items-center gap-0.5 text-[9.5px]', label === tab ? 'text-ext-accent-soft' : 'text-ext-muted')}>
            <Icon size={14} />
            {label}
          </span>
        ))}
      </div>
    </div>
  )
}

export type StepState = 'done' | 'active' | 'todo'

// tone="light" puts the panel's progress row on the site's paper palette, for the /auth waiting view (#42).
export function ProgressStep({
  state,
  children,
  tone = 'dark',
}: {
  state: StepState
  children: ReactNode
  tone?: 'dark' | 'light'
}) {
  const light = tone === 'light'
  return (
    <li
      className={cn(
        'flex items-center gap-2.5',
        light ? 'text-[13px]' : 'text-[12px]',
        state === 'done' && (light ? 'text-ink-2' : 'text-ext-soft'),
        state === 'active' && (light ? 'font-medium text-ink' : 'font-medium text-ext-text'),
        state === 'todo' && (light ? 'text-subtle' : 'text-ext-muted'),
      )}
    >
      {state === 'done' && (
        <span
          className={cn(
            'flex size-4 shrink-0 items-center justify-center rounded-[5px]',
            light ? 'bg-brand-tint text-brand-ink' : 'bg-[rgba(99,102,241,0.28)] text-ext-soft',
          )}
        >
          <CheckIcon size={10} weight="bold" />
        </span>
      )}
      {state === 'active' && (
        <svg className="size-4 shrink-0 animate-spin" viewBox="0 0 16 16" fill="none" aria-hidden>
          <circle cx="8" cy="8" r="6" stroke={light ? 'var(--line)' : 'var(--ext-border)'} strokeWidth="2" />
          <path d="M8 2a6 6 0 0 1 6 6" stroke="var(--brand)" strokeWidth="2" strokeLinecap="round" />
        </svg>
      )}
      {state === 'todo' && (
        <span
          className={cn(
            'size-4 shrink-0 rounded-[5px] border border-dashed',
            light ? 'border-current opacity-50' : 'border-ext-border',
          )}
        />
      )}
      <span>
        <span className="sr-only">{state === 'done' ? 'Done: ' : state === 'active' ? 'In progress: ' : 'Next: '}</span>
        {children}
      </span>
    </li>
  )
}

export function PanelButton({ children, primary }: { children: ReactNode; primary?: boolean }) {
  return (
    <span
      className={cn(
        'flex-1 rounded-[10px] px-2 py-2.5 text-center text-[12px] font-semibold',
        primary ? 'bg-brand text-white' : 'bg-ext-elevated text-ext-text',
      )}
    >
      {children}
    </span>
  )
}
