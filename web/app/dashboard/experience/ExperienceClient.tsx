'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { CaretDownIcon, PlusIcon } from '@phosphor-icons/react/dist/ssr'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { findAnswer, groupByJob, jobLabel, type Change, type Fact, type Job, type Loaded, type Saved } from '@/lib/experience'
import { cn } from '@/lib/utils'
import { AskedSkills } from './AskedSkills'
import { CARET, FactRow, JobFacts, ResumeName, TILE } from './JobFacts'
import { failed, SkillForm } from './SkillForm'

// Back shows the page from the props Next kept, which are older than any save made since (#680).
const latest = new WeakMap<Loaded, Saved>()

export function ExperienceClient({ loaded, title }: { loaded: Loaded; title: ReactNode }) {
  const [{ answers, asked }, setSaved] = useState<Saved>(latest.get(loaded) ?? loaded)
  const [saving, setSaving] = useState(false)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<{ skill?: string; at?: Job }>({})
  const [focus, setFocus] = useState<string | null>(null)
  const busy = useRef(false)
  const opener = useRef<Element | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const several = loaded.resumes.length > 1
  const unread = loaded.resumes.filter((r) => !r.read)
  const { jobs, noJob, notAsking } = groupByJob(answers, loaded.jobs)

  useEffect(() => {
    if (!focus) return
    const target = root.current?.querySelector<HTMLElement>(`[data-key="${focus}"]`) ?? heading.current
    target?.focus({ preventScroll: target === heading.current })
    setFocus(null)
  }, [focus])

  async function save(change: Change): Promise<Saved | null> {
    if (busy.current) return null
    busy.current = true
    setSaving(true)
    try {
      const res = await fetch('/api/experience', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(change) })
      if (res.status === 401) {
        window.location.assign('/auth?next=/dashboard/experience')
        return null
      }
      const body = await res.json()
      if (res.ok) {
        setSaved(body)
        latest.set(loaded, body)
        return body
      }
      failed(body.code === 'FULL' ? 'Your list is full. Remove something first.' : "Couldn't save that. Try again.")
    } catch {
      failed("Couldn't save that. Try again.")
    } finally {
      busy.current = false
      setSaving(false)
    }
    return null
  }

  function edit(from: Element, skill?: string, at?: Job) {
    opener.current = from
    setEditing({ skill, at })
    setOpen(true)
  }

  const close = () => { if (!busy.current) setOpen(false) }

  function offerUndo(skill: string, undo: Change) {
    toast(`Removed ${skill}`, { duration: 10_000, action: { label: 'Undo', onClick: async () => { if (!(await save(undo))) offerUndo(skill, undo) } } })
  }

  async function remove(skill: string, fact?: Fact) {
    const { company, title, outside } = fact ?? {}
    const saved = await save(fact ? { type: 'removeJob', skill, company: company!, title: title!, outside } : { type: 'forget', skill, have: true })
    if (!saved) return
    heading.current?.focus({ preventScroll: true })
    if (fact || !findAnswer(saved.answers, skill)) offerUndo(skill, { type: 'answer', skill, have: true, jobs: fact && [fact] })
  }

  return (
    <div ref={root} className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-5">
        {title}
        <Button className="h-11 w-full sm:w-auto" onClick={(e) => edit(e.currentTarget)}><PlusIcon size={14} weight="bold" aria-hidden />Add a skill</Button>
      </div>

      <AskedSkills asked={asked} answers={answers} jobs={jobs} saving={saving} save={save} onFocus={setFocus} />

      <section aria-labelledby="done" className="flex min-w-0 flex-col gap-3">
        <h2 id="done" ref={heading} tabIndex={-1} className="mb-1 text-[20px] outline-none">What you&apos;ve done</h2>
        {!loaded.jobs.length && !(several && unread.length) && (
          <p className="rounded-[20px] border border-dashed border-line px-5 py-7 text-[14px] text-ink-2 sm:px-6">
            {!loaded.resumes.length
              ? 'Upload your resume in Cover Me on your computer and your jobs show up here.'
              : unread.length
                ? "We haven't read your resume yet. Your jobs show up here after you tailor your next resume."
                : `We didn't find any jobs on your resume${several ? 's' : ''}.`}
          </p>
        )}
        {jobs.map((job) => {
          const { company, title, outside } = job
          return (
            <JobFacts key={JSON.stringify([company, title, outside])} job={job} resumes={loaded.resumes}>
              {job.facts.map(({ skill, did }) => (
                <FactRow key={skill} skill={skill} at={jobLabel(job, jobs)} onEdit={(e) => edit(e.currentTarget, skill, job)} onRemove={() => remove(skill, { company, title, outside, did })}>
                  {did && <span className="min-w-0 text-ink-2">{did}</span>}
                </FactRow>
              ))}
            </JobFacts>
          )
        })}
        {noJob.length > 0 && (
          <article aria-labelledby="no-place" className={cn(TILE, 'px-5 pb-3 pt-4')}>
            <h3 id="no-place" className="mb-1.5 text-[16px] leading-snug">Not tied to a job yet</h3>
            <ul className="flex flex-col">
              {noJob.map((skill) => (
                <FactRow key={skill} skill={skill} onRemove={() => remove(skill)}>
                  <Button variant="link" className="h-auto p-0 py-0.5 text-[13px]" onClick={(e) => edit(e.currentTarget, skill)}>Say where you used it<span className="sr-only">: {skill}</span></Button>
                </FactRow>
              ))}
            </ul>
          </article>
        )}
        {several && unread.map((r, i) => (
          <p key={i} className="text-[13px] text-subtle [overflow-wrap:anywhere]">
            We haven&apos;t read <ResumeName resume={r} resumes={loaded.resumes} /> yet. Its jobs show up here after you tailor a resume with it.
          </p>
        ))}
      </section>

      {notAsking.length > 0 && (
        <Collapsible className="text-[13px] text-ink-2">
          <CollapsibleTrigger className="group flex items-center gap-1.5 rounded-sm py-2 outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-brand">
            You said no to {notAsking.length} {notAsking.length === 1 ? 'skill' : 'skills'}<CaretDownIcon size={13} className={CARET} aria-hidden />
          </CollapsibleTrigger>
          <CollapsibleContent>
            <ul className="flex flex-wrap gap-2 pt-1">
              {notAsking.map((skill) => (
                <li key={skill} className="flex min-w-0 items-center gap-2.5 rounded-[18px] bg-panel px-3.5 py-1 [overflow-wrap:anywhere]">
                  {skill}
                  <Button variant="link" className="h-auto shrink-0 p-0 py-1 text-[13px] [@media(pointer:coarse)]:py-2" onClick={async () => { if (await save({ type: 'forget', skill, have: false })) setFocus('question') }}>
                    Ask again<span className="sr-only"> about {skill}</span>
                  </Button>
                </li>
              ))}
            </ul>
          </CollapsibleContent>
        </Collapsible>
      )}

      <Dialog open={open} onOpenChange={(o) => { if (!o) close() }}>
        <DialogContent
          aria-describedby={undefined}
          overlayClassName="bg-[#1E1B4B]/50"
          onInteractOutside={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => {
            e.preventDefault()
            const target = opener.current?.isConnected ? opener.current as HTMLElement : heading.current
            target?.focus({ preventScroll: true })
          }}
          className="max-h-[92dvh] gap-5 overflow-y-auto border-0 bg-surface pb-0 max-sm:bottom-0 max-sm:left-0 max-sm:top-auto max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-b-none max-sm:data-[state=closed]:slide-out-to-bottom max-sm:data-[state=closed]:slide-out-to-left-0 max-sm:data-[state=open]:slide-in-from-bottom max-sm:data-[state=open]:slide-in-from-left-0 sm:rounded-3xl"
        >
          <DialogTitle className="pr-8 text-[20px] leading-snug text-ink [overflow-wrap:anywhere]">{editing.skill ? `Edit ${editing.skill}` : 'Add a skill'}</DialogTitle>
          <SkillForm
            {...editing}
            jobs={jobs}
            answers={answers}
            saving={saving}
            closeLabel="Cancel"
            hint="Pick any that fit. You can leave this empty."
            footerClass="sticky bottom-0 -mx-6 border-t border-line bg-surface px-6 py-4"
            onClose={close}
            onSave={async (change) => {
              if (!(await save(change))) return
              setOpen(false)
              toast(`Saved ${change.skill}`)
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  )
}
