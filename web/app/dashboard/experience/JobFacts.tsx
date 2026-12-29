'use client'

import { useId, type ComponentProps, type ReactNode } from 'react'
import { PlusIcon } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import type { Job, JobGroup } from '@/lib/experience'

export const TILE = 'flex min-w-0 flex-col rounded-[20px] border border-line bg-surface px-5 py-5 sm:px-6 shadow-[0_1px_2px_rgba(30,27,75,0.05),0_10px_28px_-16px_rgba(30,27,75,0.22)]'
export const ROW = 'grid min-w-0 grid-cols-1 gap-x-4 gap-y-1 border-t border-line py-3 text-[14px] [overflow-wrap:anywhere] sm:grid-cols-[160px_minmax(0,1fr)_auto] sm:items-baseline'
export const TEXT_BUTTON = 'h-auto rounded-sm p-0 py-1 text-[13px] [@media(pointer:coarse)]:py-2'

export function FactRow({ skill, did, at, edit, onRemove, saving }: {
  skill: string
  did?: string
  at?: string
  edit?: ComponentProps<typeof Button>
  onRemove: () => void
  saving: boolean
}) {
  const what = <span className="sr-only"> {skill}{at && ` at ${at}`}</span>
  return (
    <div className={ROW}>
      <p className="font-medium text-ink">{skill}</p>
      <p className="text-ink-2 empty:hidden sm:empty:block">{did}</p>
      <div className="flex gap-4 sm:justify-self-end">
        {edit && <Button variant="link" className={TEXT_BUTTON} {...edit}>Edit{what}</Button>}
        <Button variant="link" className={TEXT_BUTTON} disabled={saving} onClick={onRemove}>Remove{what}</Button>
      </div>
    </div>
  )
}

export function JobFacts({ job, label, add, addForm, children }: {
  job: JobGroup
  label: string
  add: ComponentProps<typeof Button>
  addForm: ReactNode
  children: ReactNode
}) {
  const id = useId()
  const one = job.lines.length === 1
  return (
    <article aria-labelledby={id} className={TILE}>
      <header className="flex flex-col gap-0.5 pb-3 [overflow-wrap:anywhere]">
        <h3 id={id} className="text-[16px] leading-snug">{nameOf(job)}</h3>
        {job.dates && <p className="text-[13px] text-subtle">{job.dates}</p>}
      </header>
      {job.lines.length > 0 && (
        <Collapsible className="border-t border-line py-3 text-[14px]">
          <div className="grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-[160px_minmax(0,1fr)_auto] sm:items-baseline">
            <p className="font-medium text-ink">On your resume</p>
            <p className="text-ink-2">{one ? '1 line' : `${job.lines.length} lines`}, read every time</p>
            <CollapsibleTrigger asChild>
              <Button variant="link" className={`${TEXT_BUTTON} group justify-self-start sm:justify-self-end`}>
                <span className="group-data-[state=open]:hidden">See {one ? 'it' : 'them'}</span>
                <span className="group-data-[state=closed]:hidden">Hide {one ? 'it' : 'them'}</span>
              </Button>
            </CollapsibleTrigger>
          </div>
          <CollapsibleContent>
            <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-ink-2 [overflow-wrap:anywhere]">
              {job.lines.map((line, i) => <li key={i}>{line}</li>)}
            </ul>
          </CollapsibleContent>
        </Collapsible>
      )}
      {children}
      <div className="border-t border-line pt-3">
        {addForm || (
          <Button variant="link" className={`${TEXT_BUTTON} gap-1.5`} {...add}>
            <PlusIcon size={13} weight="bold" aria-hidden />Add a skill or task<span className="sr-only"> at {label}</span>
          </Button>
        )}
      </div>
    </article>
  )
}

const nameOf = ({ company, title }: Job) => [company, title].filter(Boolean).join(' · ')
