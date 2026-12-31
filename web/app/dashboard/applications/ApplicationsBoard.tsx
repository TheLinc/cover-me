'use client'

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { DndContext, DragOverlay, MouseSensor, useDraggable, useDroppable, useSensor, useSensors, type Announcements } from '@dnd-kit/core'
import { CaretDownIcon } from '@phosphor-icons/react/dist/ssr'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { STAGE_LABEL, STAGES, type ApplicationSummary, type Stage, type StageState } from '@/lib/applications'
import type { JobEdit } from '@/lib/application-actions'
import { cn } from '@/lib/utils'
import { ApplicationCard } from './ApplicationCard'

const EMPTY: Record<Stage, string> = {
  applied: 'New applications start here.',
  interviewing: 'Move a card here when you get an interview.',
  offer: 'Move a card here when you get an offer.',
  closed: 'Rejected, withdrawn or no reply. Move a card here to close it.',
}

const name = (app: ApplicationSummary) => `${app.title || 'Untitled role'}${app.company ? ` at ${app.company}` : ''}`
const dragged = (data: unknown) => data as ApplicationSummary
const toStage = (id: unknown) => (STAGES.includes(id as Stage) ? (id as Stage) : null)

const PHONE = '(max-width: 767px)'
function usePhone() {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(PHONE)
      query.addEventListener('change', onChange)
      return () => query.removeEventListener('change', onChange)
    },
    () => window.matchMedia(PHONE).matches,
    () => false,
  )
}

const announcements: Announcements = {
  onDragStart: ({ active }) => `Picked up ${name(dragged(active.data.current))}.`,
  onDragOver: ({ over }) => (toStage(over?.id) ? `Over ${STAGE_LABEL[toStage(over?.id)!]}.` : undefined),
  onDragEnd: ({ active, over }) => {
    const app = dragged(active.data.current)
    const to = toStage(over?.id)
    return to && to !== app.stage ? `Moved ${name(app)} to ${STAGE_LABEL[to]}.` : `${name(app)} stays in ${STAGE_LABEL[app.stage]}.`
  },
  onDragCancel: ({ active }) => `${name(dragged(active.data.current))} stays in ${STAGE_LABEL[dragged(active.data.current).stage]}.`,
}

// Dragging is mouse only: on a keyboard or touch screen, the drawer's stage menu moves a card (#100).
export function ApplicationsBoard({ applications, pro, onMove, onDeleted, onStageChange, onEdited }: {
  applications: ApplicationSummary[]
  pro: boolean
  onMove: (app: ApplicationSummary, stage: Stage) => void
  onDeleted: (id: string) => void
  onStageChange: (id: string, state: StageState) => void
  onEdited: (id: string, edit: JobEdit) => void
}) {
  // Without a distance, a click would start a drag and never open the drawer (#100).
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }))
  const [active, setActive] = useState<ApplicationSummary | null>(null)
  const phone = usePhone()
  const [collapsed, setCollapsed] = useState<Stage[]>([])
  const toggle = (stage: Stage, open: boolean) => setCollapsed((list) => (open ? list.filter((s) => s !== stage) : [...list, stage]))

  // The card remounts in its new column, which would drop focus to the page (#100).
  const refocus = useRef<string | null>(null)
  useEffect(() => {
    if (!refocus.current) return
    document.querySelector<HTMLElement>(`[data-card="${refocus.current}"]`)?.focus()
    refocus.current = null
  })
  function stageChanged(id: string, state: StageState) {
    refocus.current = id
    // Focus can't follow a card into a collapsed column (#100).
    toggle(state.stage, true)
    onStageChange(id, state)
  }

  return (
    <DndContext
      sensors={sensors}
      accessibility={{ announcements }}
      onDragStart={({ active }) => setActive(dragged(active.data.current))}
      onDragCancel={() => setActive(null)}
      onDragEnd={({ active, over }) => {
        setActive(null)
        const to = toStage(over?.id)
        if (to) onMove(dragged(active.data.current), to)
      }}
    >
      {/* The scroller clips, so its padding leaves room for the outlines and tile shadows (#100). */}
      <div className="-mx-5 -mb-8 -mt-2 flex flex-col gap-4 px-5 pb-8 pt-2 md:grid md:auto-cols-[minmax(224px,1fr)] md:grid-flow-col md:gap-5 md:overflow-x-auto">
        {STAGES.map((stage) => {
          const cards = applications.filter((a) => a.stage === stage)
          return (
            <Column
              key={stage}
              stage={stage}
              count={cards.length}
              dragging={active !== null}
              collapsible={phone}
              open={!phone || !collapsed.includes(stage)}
              onOpenChange={(open) => toggle(stage, open)}
            >
              {cards.length === 0 ? (
                <p className="rounded-[20px] border border-dashed border-line px-4 py-5 text-[13px] leading-snug text-ink-2">{EMPTY[stage]}</p>
              ) : cards.map((app) => (
                <Draggable key={app.id} app={app}>
                  <ApplicationCard app={app} pro={pro} compact onDeleted={onDeleted} onStageChange={stageChanged} onEdited={onEdited} />
                </Draggable>
              ))}
            </Column>
          )
        })}
      </div>
      {/* A drop animation would fly back to a card that has already moved (#100). */}
      <DragOverlay dropAnimation={null}>
        {active && (
          <div className="cursor-grabbing rounded-[20px] border border-line/80 bg-surface p-4 shadow-[0_1px_2px_rgba(30,27,75,0.06),0_16px_36px_-16px_rgba(30,27,75,0.32)]">
            <p className="line-clamp-2 text-[14px] font-semibold leading-snug text-ink">{active.title || 'Untitled role'}</p>
            <p className="truncate text-[12.5px] text-ink-2">{active.company || 'Unknown company'}</p>
          </div>
        )}
      </DragOverlay>
    </DndContext>
  )
}

function Column({ stage, count, dragging, collapsible, open, onOpenChange, children }: {
  stage: Stage
  count: number
  dragging: boolean
  collapsible: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
  children: ReactNode
}) {
  const { setNodeRef, isOver } = useDroppable({ id: stage })
  const label = (
    <>
      <span className="cap-center">{STAGE_LABEL[stage]}</span>{' '}
      <span className="cap-center ml-auto text-[12.5px] font-normal tabular-nums text-subtle">
        {count}<span className="sr-only"> {count === 1 ? 'application' : 'applications'}</span>
      </span>
    </>
  )
  return (
    <Collapsible open={open} onOpenChange={onOpenChange} asChild>
      <section
        ref={setNodeRef}
        aria-labelledby={`stage-${stage}`}
        className={cn(
          '-m-2 flex flex-col gap-3 rounded-[20px] border border-dashed border-transparent p-2 transition-colors md:min-h-[220px]',
          dragging && 'border-line',
          isOver && 'border-brand-strong',
        )}
      >
        <h2 id={`stage-${stage}`} className="text-[13px] font-semibold text-ink">
          {collapsible ? (
            <CollapsibleTrigger className="-my-2.5 flex h-11 w-full items-center gap-2 rounded-full px-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
              <CaretDownIcon size={14} weight="bold" aria-hidden className={cn('text-ink-2 transition-transform duration-200', !open && '-rotate-90')} />
              {label}
            </CollapsibleTrigger>
          ) : (
            <span className="flex items-baseline gap-2 px-1">{label}</span>
          )}
        </h2>
        <CollapsibleContent className="flex flex-col gap-3">{children}</CollapsibleContent>
      </section>
    </Collapsible>
  )
}

function Draggable({ app, children }: { app: ApplicationSummary; children: ReactNode }) {
  // dnd-kit's attributes would make the card a focusable button around the drawer's own (#100).
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: app.id, data: app })
  return (
    <div
      ref={setNodeRef}
      // React bubbles presses in the drawer and delete dialog, both portals inside this card, up to here (#100).
      onMouseDown={(e) => { if (e.currentTarget.contains(e.target as Node)) listeners?.onMouseDown?.(e) }}
      className={cn(isDragging && 'opacity-40')}
    >
      {children}
    </div>
  )
}
