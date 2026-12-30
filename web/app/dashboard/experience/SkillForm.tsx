'use client'

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { PlusIcon } from '@phosphor-icons/react/dist/ssr'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { findAnswer, LIMITS, sameJob, skillKey, type Answer, type Change, type Job, type Used } from '@/lib/experience'
import { cn } from '@/lib/utils'

const JOBS_SHOWN = 4
const FIELD = 'rounded-xl bg-surface'
const EMPTY = { name: '', did: '' }

interface Edit { on?: boolean; offFor?: string; did?: string }

export const failed = (message: string) => toast.error(message, { position: 'top-center' })

function Place({ name, about, on, onPick, first, note, children }: {
  name: string
  about: string
  on: boolean
  onPick: (on: boolean) => void
  first?: boolean
  note?: string
  children: ReactNode
}) {
  return (
    <div className={cn('rounded-2xl border transition-colors', on ? 'border-brand bg-brand-tint' : 'border-line bg-surface hover:border-ink-2')}>
      <label className="flex cursor-pointer items-start gap-3 px-4 py-3 text-[14px] [overflow-wrap:anywhere]">
        <Checkbox checked={on} onCheckedChange={(v) => onPick(v === true)} data-first={first || undefined} className="mt-0.5 size-5 rounded-[6px] bg-surface" />
        <span className="flex min-w-0 flex-col">
          <span className="font-medium text-ink">{name}</span>{' '}
          <span className="text-[13px] text-ink-2">{about}</span>
        </span>
      </label>
      {on && <div className="flex flex-col gap-3 pb-4 pl-12 pr-4">{children}</div>}
      {note && <p role="status" className={cn('pb-4 pl-12 pr-4 text-[13px] text-ink-2 [overflow-wrap:anywhere]', on && '-mt-1')}>{note}</p>}
    </div>
  )
}

function Did({ value, onChange, first }: { value: string; onChange: (did: string) => void; first?: boolean }) {
  return (
    <label className="flex flex-col gap-1.5 text-[13px] font-medium text-ink">
      <span>What did you do there? <span className="font-normal text-ink-2">(optional)</span></span>
      <Input value={value} onChange={(e) => onChange(e.target.value)} data-first={first || undefined} maxLength={LIMITS.did} placeholder="Example: billed 40 clients" autoComplete="off" className={FIELD} />
    </label>
  )
}

export function SkillForm({ skill: given, at, jobs, answers, saving, closeLabel, questionClass = 'text-[14px]', hint, footerClass, onSave, onClose }: {
  skill?: string
  at?: Job
  jobs: Job[]
  answers: Answer[]
  saving: boolean
  closeLabel: string
  questionClass?: string
  hint: string
  footerClass?: string
  onSave: (change: Change & { type: 'answer' }) => void
  onClose: () => void
}) {
  const id = useId()
  const form = useRef<HTMLFormElement>(null)
  const [typed, setTyped] = useState(given ?? '')
  const [edits, setEdits] = useState<Record<string, Edit>>({})
  const [outside, setOutside] = useState([EMPTY])
  const [isOutside, setIsOutside] = useState(false)
  const [all, setAll] = useState(false)

  const skill = typed.trim()
  const answer = findAnswer(answers, skill)
  const places = jobs.map(({ company, title, outside }, i) => {
    const job: Job = { company, title, ...(outside && { outside }) }
    const old = answer?.jobs.find((j) => sameJob(j, job))
    const key = JSON.stringify(job)
    const edit = edits[key]
    return { job, key, old, on: edit?.offFor !== skillKey(skill) && (edit?.on || !!old), did: edit?.did ?? old?.did ?? '', shown: all || i < JOBS_SHOWN || !!old || !!edit }
  })
  const lost = (old: Used | undefined, on: boolean, did: string) => {
    if (given || !old?.did || (on && old.did === did.trim())) return
    return `This ${on ? 'replaces' : 'removes'} what you saved before: ${old.did}`
  }
  const more = places.filter((p) => !p.shown)
  const change = (key: string, edit: Edit) => setEdits((e) => ({ ...e, [key]: { ...e[key], ...edit } }))
  const changeOutside = (at: number, edit: Partial<typeof EMPTY>) => setOutside((o) => o.map((p, i) => (i === at ? { ...p, ...edit } : p)))

  useEffect(() => form.current?.querySelector<HTMLElement>('[data-first]')?.focus(), [])

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!skill) return
    const on = places.filter((p) => p.on)
    const picked: Used[] = on.filter((p) => p.old?.did !== p.did.trim()).map((p) => ({ ...p.job, did: p.old ? p.did.trim() : p.did.trim() || undefined }))
    const named = (isOutside ? outside : []).filter((p) => p.name.trim()).map((p): Used => ({ company: p.name.trim().replace(/\s+/g, ' '), title: '', outside: true, did: p.did.trim() || undefined }))
    const picks = [...on.map((p) => p.job), ...named]
    if (picks.some((a, i) => picks.findIndex((b) => sameJob(a, b)) < i)) return failed('Two places have the same name. Put them in one.')
    if (picks.length > LIMITS.jobs) return failed(`A skill can have up to ${LIMITS.jobs} places. Untick one.`)
    const drop = places.filter((p) => p.old && !p.on && !named.some((n) => sameJob(n, p.job))).map((p) => p.job)
    if (answer?.have && !picked.length && !named.length && !drop.length) return onClose()
    onSave({ type: 'answer', skill, have: true, jobs: [...picked, ...named], drop })
  }

  return (
    <form ref={form} onSubmit={submit} className="flex min-w-0 flex-col gap-5">
      {!given && (
        <label className="flex flex-col gap-1.5 text-[14px] font-medium text-ink">
          Skill or task
          <Input value={typed} onChange={(e) => setTyped(e.target.value)} data-first required pattern=".*\S.*" maxLength={LIMITS.skill} autoComplete="off" className={FIELD} />
        </label>
      )}

      <div role="group" aria-labelledby={id} className="flex flex-col gap-2">
        <div className="mb-1 flex flex-col">
          <p id={id} className={cn('font-medium text-ink', questionClass)}>Where did you use it?</p>
          <p className="text-[13px] text-ink-2">{hint}</p>
        </div>
        {places.map(({ job, key, old, on, did, shown }, i) => shown && (
          <Place key={i} name={job.company || job.title} about={job.outside ? 'Outside a job' : job.company && job.title} on={on} onPick={(on) => change(key, { on, offFor: on || !old ? undefined : skillKey(skill) })} first={!!given && !at && i === 0} note={lost(old, on, did)}>
            <Did value={did} onChange={(did) => change(key, { did, on: true })} first={!!at && sameJob(at, job)} />
          </Place>
        ))}
        {more.length > 0 && (
          <Button
            type="button"
            variant="link"
            className="h-auto self-start px-0 py-2 text-[13px]"
            onClick={() => {
              flushSync(() => setAll(true))
              form.current?.querySelectorAll<HTMLElement>('[role="checkbox"]')[places.indexOf(more[0])].focus()
            }}
          >
            Show {more.length} more {more.length === 1 ? 'job' : 'jobs'}
          </Button>
        )}
        <Place name={jobs.some((j) => j.outside) ? 'Something else outside a job' : 'Outside a job'} about="A personal project, volunteer work or a course" on={isOutside} onPick={setIsOutside}>
          {outside.map((place, i) => (
            <div key={i} className="flex flex-col gap-3 [&+&]:border-t [&+&]:border-line [&+&]:pt-3">
              <label className="flex flex-col gap-1.5 text-[13px] font-medium text-ink">
                What was it?
                <Input value={place.name} onChange={(e) => changeOutside(i, { name: e.target.value })} required={i === 0 || !!place.did.trim()} pattern=".*\S.*" maxLength={LIMITS.company} placeholder="Example: food bank" autoComplete="off" className={FIELD} />
              </label>
              <Did value={place.did} onChange={(did) => changeOutside(i, { did })} />
            </div>
          ))}
          <Button type="button" variant="link" className="h-auto self-start px-0 py-1 text-[13px]" onClick={() => setOutside((o) => [...o, EMPTY])}>
            <PlusIcon size={13} weight="bold" aria-hidden />Add another
          </Button>
        </Place>
      </div>

      <div className={cn('flex justify-end gap-2', footerClass)}>
        <Button type="button" variant="outline" onClick={onClose}>{closeLabel}</Button>
        <Button type="submit" aria-disabled={saving} className="aria-disabled:opacity-50">Save</Button>
      </div>
    </form>
  )
}
