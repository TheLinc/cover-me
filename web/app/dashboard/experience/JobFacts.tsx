'use client'

import { Fragment, useId, type MouseEventHandler, type ReactNode } from 'react'
import { CaretDownIcon, FileTextIcon, PencilSimpleIcon, TrashIcon } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import type { JobGroup, SavedResume } from '@/lib/experience'
import { cn } from '@/lib/utils'
import { CompanyLogo } from '../applications/CompanyLogo'
import { LocalDate } from '../LocalDate'

export const TILE = 'min-w-0 overflow-hidden rounded-[20px] border border-line bg-surface shadow-[0_1px_2px_rgba(30,27,75,0.06),0_12px_28px_-18px_rgba(30,27,75,0.27)]'
export const CARET = 'shrink-0 transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none'

const INSET = 'px-5 sm:pl-[72px]'
const DAY: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }

export function FactRow({ skill, at, onEdit, onRemove, children }: {
  skill: string
  at?: string
  onEdit?: MouseEventHandler<HTMLButtonElement>
  onRemove: () => void
  children?: ReactNode
}) {
  const what = at ? `${skill} at ${at}` : skill
  return (
    <li className="flex items-start gap-2 text-[14px] [overflow-wrap:anywhere]">
      <div className="flex min-w-0 flex-1 flex-col items-start gap-x-2.5 gap-y-1 py-2 sm:flex-row sm:items-baseline">
        <span className="rounded-[8px] bg-brand-tint px-2.5 py-0.5 text-[13px] font-semibold text-brand-ink sm:max-w-[45%] sm:shrink-0">{skill}</span>
        {children}
      </div>
      <div className="-mr-2 flex shrink-0 text-subtle">
        {onEdit && <Button variant="ghost" size="icon" className="text-inherit hover:text-ink" onClick={onEdit}><span className="sr-only">Edit {what}</span><PencilSimpleIcon size={17} aria-hidden /></Button>}
        <Button variant="ghost" size="icon" className="text-inherit hover:text-ink" onClick={onRemove}><span className="sr-only">Remove {what}</span><TrashIcon size={17} aria-hidden /></Button>
      </div>
    </li>
  )
}

export function ResumeName({ resume, resumes }: { resume: SavedResume; resumes: SavedResume[] }) {
  const { name, file } = resume
  const shared = resumes.filter((r) => r.name === name && r.file === file).length > 1
  return (
    <>
      <span className="font-medium text-ink">{name ?? file}</span>
      {name && name !== file && <> ({file})</>}
      {shared && <> (uploaded <LocalDate iso={resume.uploaded} options={DAY} />)</>}
    </>
  )
}

function OnResume({ groups, resumes }: { groups: JobGroup['resumeLines']; resumes: SavedResume[] }) {
  const id = useId()
  const from = [...new Set(groups.flatMap((g) => g.from))]
  const lines = groups.reduce((n, g) => n + g.lines.length, 0)
  return (
    <Collapsible className="border-t border-line bg-panel text-[13px] shadow-[inset_0_2px_3px_rgba(30,27,75,0.05)]">
      <CollapsibleTrigger className={cn('group flex w-full items-center justify-between gap-3 py-3 text-left text-ink-2 outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand', INSET)}>
        <span className="min-w-0 [overflow-wrap:anywhere]">
          Already on {resumes.length < 2 ? 'your resume' : from.length > 1 ? `${from.length} of your resumes` : <ResumeName resume={resumes[from[0]]} resumes={resumes} />}
        </span>
        <span className="flex shrink-0 items-center gap-1.5">{lines} {lines === 1 ? 'line' : 'lines'}<CaretDownIcon size={13} className={CARET} aria-hidden /></span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className={cn('flex flex-col gap-4 pb-4 text-ink-2 [overflow-wrap:anywhere]', INSET)}>
          {groups.map(({ from: named, lines }, g) => (
            <div key={g} className="flex flex-col gap-1.5">
              <p id={`${id}-${g}`} className={from.length > 1 ? 'flex items-start gap-1.5' : 'sr-only'}>
                <FileTextIcon size={15} className="mt-[2px] shrink-0" aria-hidden />
                <span>{resumes.length < 2 ? 'Your resume' : named.map((r, i) => <Fragment key={r}>{i > 0 && (i === named.length - 1 ? ' and ' : ', ')}<ResumeName resume={resumes[r]} resumes={resumes} /></Fragment>)}</span>
              </p>
              <ul aria-labelledby={`${id}-${g}`} className="flex list-disc flex-col gap-1.5 pl-4">
                {lines.map((line, i) => <li key={i}>{line}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}

export function JobFacts({ job, resumes, children }: { job: JobGroup; resumes: SavedResume[]; children: ReactNode }) {
  const id = useId()
  const { company, title, dates } = job
  return (
    <article aria-labelledby={id} className={TILE}>
      <header className="flex items-center gap-3 px-5 py-4 [overflow-wrap:anywhere]">
        <CompanyLogo app={{ company, title }} />
        <div className="min-w-0">
          <h3 id={id} className="text-[16px] leading-snug">{company || title}</h3>
          <p className="text-[13px] text-ink-2">{[job.outside ? 'Outside a job' : company && title, dates].filter(Boolean).join(' · ')}</p>
        </div>
      </header>
      {job.facts.length > 0 && <ul className={cn('flex flex-col pb-3', INSET)}>{children}</ul>}
      {job.resumeLines.length > 0 && <OnResume groups={job.resumeLines} resumes={resumes} />}
    </article>
  )
}
