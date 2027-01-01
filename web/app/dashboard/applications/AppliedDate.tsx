'use client'

import { useState } from 'react'
import { CalendarBlankIcon } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

export function AppliedDate({ id, label, date, onPick, describedBy }: { id: string; label: string; date?: Date; onPick: (date: Date) => void; describedBy?: string }) {
  const [open, setOpen] = useState(false)
  const today = new Date()
  const shown = date?.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) ?? 'Pick a date'
  return (
    <Popover modal open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button id={id} type="button" variant="outline" aria-label={`${label}: ${shown}`} aria-describedby={describedBy} className="h-11 justify-between rounded-xl border-line bg-surface px-3.5 font-normal text-foreground [@media(pointer:coarse)]:text-base">
          {shown}<CalendarBlankIcon size={16} className="text-subtle max-[389px]:hidden" aria-hidden />
        </Button>
      </PopoverTrigger>
      {/* In a production build the dialog's focus trap undoes Calendar's own autoFocus.
          The scroll waits a frame because the popover gets its height limit after it opens (#661). */}
      <PopoverContent
        aria-label={label}
        className="max-h-[--radix-popover-content-available-height] w-auto overflow-y-auto border-line p-0"
        align="start"
        collisionPadding={8}
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          const calendar = e.currentTarget as HTMLElement
          const day = calendar.querySelector<HTMLElement>('[data-selected-single="true"]') ?? calendar.querySelector<HTMLElement>('[data-day][tabindex="0"]')
          day?.focus()
          requestAnimationFrame(() => day?.scrollIntoView({ block: 'nearest' }))
        }}
      >
        <Calendar className="bg-surface" classNames={{ today: 'rounded-full bg-accent' }} mode="single" required selected={date} defaultMonth={date ?? today} endMonth={today} disabled={{ after: today }} onSelect={(d: Date) => { onPick(d); setOpen(false) }} />
      </PopoverContent>
    </Popover>
  )
}
