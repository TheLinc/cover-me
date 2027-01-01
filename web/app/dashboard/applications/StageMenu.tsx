'use client'

import { CaretDownIcon } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Spinner } from '@/components/ui/spinner'
import { CLOSED_REASONS, REASON_LABEL, STAGE_LABEL, STAGES, type ClosedReason, type Stage } from '@/lib/applications'

const STYLE: Record<Stage, { pill: string; dot: string }> = {
  applied: { pill: 'border-line bg-surface text-ink', dot: 'bg-subtle' },
  interviewing: { pill: 'border-transparent bg-brand-tint text-brand-ink hover:border-[color-mix(in_srgb,var(--brand-ink)_35%,transparent)]', dot: 'bg-brand' },
  offer: { pill: 'border-transparent bg-offer-tint text-offer-ink hover:border-[color-mix(in_srgb,var(--offer-ink)_35%,transparent)]', dot: 'bg-offer' },
  closed: { pill: 'border-transparent bg-panel text-ink-2 hover:border-line', dot: 'border border-subtle' },
}

export function StageMenu({ title, stage, reason, onChange, busy, saving, align = 'end' }: {
  title: string
  stage: Stage
  reason?: ClosedReason | null
  onChange: (stage: Stage, reason?: ClosedReason) => void
  busy: boolean
  saving: boolean
  align?: 'start' | 'end'
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={`h-8 gap-1 rounded-full px-2.5 font-medium ${STYLE[stage].pill}`}
          // Not disabled during its own save: the closing menu puts focus back on
          // the trigger, and a disabled one can't take it (#99).
          disabled={busy && !saving}
        >
          <span className="relative size-2">
            {saving
              // animate-spin sets transform, which would undo a translate here (#99).
              ? <Spinner className="absolute -left-0.5 -top-0.5 size-3" />
              : <span aria-hidden className={`block size-2 rounded-full ${STYLE[stage].dot}`} />}
          </span>
          <span className="cap-center"><span className="sr-only">Stage for {title}: </span>{STAGE_LABEL[stage]}{reason && ` · ${REASON_LABEL[reason]}`}</span>
          {/* Lifts Phosphor's caret, which sits 8/256 below the middle of its box (#99). */}
          <CaretDownIcon size={12} className="-translate-y-[3.125%] opacity-70" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align}>
        <DropdownMenuLabel className="text-[12.5px] font-medium text-ink-2">Stage</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={reason ?? stage}
          onValueChange={(value) => {
            const why = CLOSED_REASONS.find((r) => r === value)
            if (value !== (reason ?? stage)) onChange(why ? 'closed' : value as Stage, why)
          }}
        >
          {STAGES.filter((s) => s !== 'closed').map((s) => <DropdownMenuRadioItem key={s} value={s} className="max-sm:min-h-11">{STAGE_LABEL[s]}</DropdownMenuRadioItem>)}
          <DropdownMenuSeparator />
          <DropdownMenuLabel className="text-[12.5px] font-medium text-ink-2">Close as</DropdownMenuLabel>
          {CLOSED_REASONS.map((r) => <DropdownMenuRadioItem key={r} value={r} className="max-sm:min-h-11">{REASON_LABEL[r]}</DropdownMenuRadioItem>)}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
