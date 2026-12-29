'use client'

import { Fragment, useId, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { FileTextIcon, PlusIcon } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/button'
import type { JobGroup, ResumeLines, SavedResume } from '@/lib/experience'
import { LocalDate } from '../LocalDate'

export const TILE = 'flex min-w-0 flex-col rounded-[20px] border border-line bg-surface px-5 py-5 sm:px-6 shadow-[0_1px_2px_rgba(30,27,75,0.05),0_10px_28px_-16px_rgba(30,27,75,0.22)]'
export const ROW = 'grid min-w-0 grid-cols-1 gap-x-4 gap-y-1 border-t border-line py-3 text-[14px] [overflow-wrap:anywhere] sm:grid-cols-[160px_minmax(0,1fr)_auto] sm:items-baseline'
export const TEXT_BUTTON = 'h-auto rounded-sm p-0 py-1 text-[13px] [@media(pointer:coarse)]:py-2'

const SHOWN = 3
const DAY: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }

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

export function ResumeName({ resume, resumes }: { resume: SavedResume; resumes: SavedResume[] }) {
  const shared = resumes.filter((r) => r.name === resume.name).length > 1
  return <><span className="font-medium text-ink">{resume.name}</span>{shared && <> (uploaded <LocalDate iso={resume.uploaded} options={DAY} />)</>}</>
}

function FromResume({ from, lines, resumes }: ResumeLines & { resumes: SavedResume[] }) {
  const id = useId()
  const [all, setAll] = useState(false)
  const next = useRef<HTMLLIElement>(null)
  const hidden = all ? 0 : lines.length - SHOWN
  return (
    <div className="mt-3 border-t border-line pt-3 text-[14px] [overflow-wrap:anywhere]">
      <p className="flex items-start gap-1.5 text-[13px] text-subtle">
        <FileTextIcon size={15} className="mt-[2px] shrink-0" aria-hidden />
        <span id={id}>
          From {resumes.length > 1
            ? from.map((r, i) => <Fragment key={r}>{i > 0 && (i === from.length - 1 ? ' and ' : ', ')}<ResumeName resume={resumes[r]} resumes={resumes} /></Fragment>)
            : 'your resume'}
        </span>
      </p>
      <ul aria-labelledby={id} className="mt-1.5 flex flex-col gap-2 text-ink-2">
        {(all ? lines : lines.slice(0, SHOWN)).map((line, i) => (
          <li key={i} ref={i === SHOWN ? next : undefined} tabIndex={i === SHOWN ? -1 : undefined} className="rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-brand">{line}</li>
        ))}
      </ul>
      {hidden > 0 && (
        <Button variant="link" className={`${TEXT_BUTTON} mt-1`} aria-describedby={id} onClick={() => { flushSync(() => setAll(true)); next.current?.focus() }}>Show {hidden} more</Button>
      )}
    </div>
  )
}

export function JobFacts({ job, resumes, label, add, addForm, children }: {
  job: JobGroup
  resumes: SavedResume[]
  label: string
  add: ComponentProps<typeof Button>
  addForm: ReactNode
  children: ReactNode
}) {
  const id = useId()
  return (
    <article aria-labelledby={id} className={TILE}>
      <header className="flex flex-col gap-0.5 pb-3 [overflow-wrap:anywhere]">
        <h3 id={id} className="text-[16px] leading-snug">{[job.company, job.title].filter(Boolean).join(' · ')}</h3>
        {job.dates && <p className="text-[13px] text-subtle">{job.dates}</p>}
      </header>
      {children}
      <div className="border-t border-line pt-3">
        {addForm || (
          <Button variant="link" className={`${TEXT_BUTTON} gap-1.5`} {...add}>
            <PlusIcon size={13} weight="bold" aria-hidden />Add a skill or task<span className="sr-only"> at {label}</span>
          </Button>
        )}
      </div>
      {job.resumeLines.map((r) => <FromResume key={r.from.join()} {...r} resumes={resumes} />)}
    </article>
  )
}
