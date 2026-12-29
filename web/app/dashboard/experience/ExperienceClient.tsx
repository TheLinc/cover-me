'use client'

import { useEffect, useRef, useState, type ComponentProps } from 'react'
import { PlusIcon } from '@phosphor-icons/react/dist/ssr'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { groupByJob, jobLabel, type Change, type Fact, type Loaded, type Saved } from '@/lib/experience'
import { cn } from '@/lib/utils'
import { AskedSkills } from './AskedSkills'
import { FactForm } from './FactForm'
import { FactRow, JobFacts, ResumeName, ROW, TEXT_BUTTON, TILE } from './JobFacts'

type Given = Pick<ComponentProps<typeof FactForm>, 'skill' | 'job' | 'did'>

// Back shows the page from the props Next kept, which are older than any save made since (#680).
const latest = new WeakMap<Loaded, Saved>()

export function ExperienceClient({ loaded }: { loaded: Loaded }) {
  const [{ answers, asked }, setSaved] = useState<Saved>(latest.get(loaded) ?? loaded)
  const [saving, setSaving] = useState(false)
  const [open, setOpen] = useState<string | null>(null)
  const [focus, setFocus] = useState<string | null>(null)
  const busy = useRef(false)
  const root = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const several = loaded.resumes.length > 1
  const unread = loaded.resumes.filter((r) => !r.read)
  const { jobs, noJob, notAsking } = groupByJob(answers, loaded.jobs)

  useEffect(() => {
    if (!focus) return
    const target = root.current?.querySelector<HTMLElement>(`[data-key="${CSS.escape(focus)}"]`)
    if (target) target.focus()
    else heading.current?.focus({ preventScroll: true })
    setFocus(null)
  }, [focus])

  async function save(change: Change): Promise<boolean> {
    if (busy.current) return false
    busy.current = true
    setSaving(true)
    try {
      const res = await fetch('/api/experience', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(change) })
      if (res.status === 401) {
        window.location.assign('/auth?next=/dashboard/experience')
        return false
      }
      const body = await res.json()
      if (res.ok) {
        setSaved(body)
        latest.set(loaded, body)
        return true
      }
      toast.error(body.code === 'FULL' ? 'Your list is full. Remove something first.' : "Couldn't save that. Try again.")
    } catch {
      toast.error("Couldn't save that. Try again.")
    } finally {
      busy.current = false
      setSaving(false)
    }
    return false
  }

  function close(key: string) {
    setOpen(null)
    setFocus(key)
  }

  const opener = (key: string) => ({ 'data-key': key, disabled: saving, onClick: () => setOpen(key) })

  const form = (key: string, given: Given = {}) => open === key && (
    <FactForm
      {...given}
      jobs={jobs}
      answers={answers}
      saving={saving}
      onClose={() => close(key)}
      onSave={async (skill, job) => { if (await save({ type: 'answer', skill, have: true, job })) close(key) }}
    />
  )

  function offerUndo(skill: string, undo: Change) {
    toast(`Removed ${skill}`, { duration: 10_000, action: { label: 'Undo', onClick: async () => { if (!(await save(undo))) offerUndo(skill, undo) } } })
  }

  async function remove(skill: string, job?: Fact) {
    if (!(await save(job ? { type: 'removeJob', skill, company: job.company, title: job.title } : { type: 'forget', skill }))) return
    heading.current?.focus({ preventScroll: true })
    offerUndo(skill, { type: 'answer', skill, have: true, job })
  }

  return (
    <div ref={root} className="flex max-w-[720px] flex-col gap-10">
      <AskedSkills asked={asked} answers={answers} jobs={jobs} saving={saving} save={save} onFocus={setFocus} />

      <section aria-labelledby="knows" className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="knows" ref={heading} tabIndex={-1} className="text-[20px] outline-none">What Cover Me knows</h2>
          <Button variant="outline" size="sm" {...opener('add')}><PlusIcon size={14} weight="bold" aria-hidden />Add a skill or task</Button>
        </div>
        {form('add')}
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
          const { company, title } = job
          const label = jobLabel(job, jobs)
          const key = (...parts: string[]) => JSON.stringify([...parts, company, title])
          return (
            <JobFacts key={key('job')} job={job} resumes={loaded.resumes} label={label} add={opener(key('add'))} addForm={form(key('add'), { job: { company, title } })}>
              {job.facts.map(({ skill, did }) => {
                const edit = key('edit', skill)
                return open === edit
                  ? <div key={edit} className="border-t border-line py-3">{form(edit, { skill, did, job: { company, title } })}</div>
                  : <FactRow key={edit} skill={skill} did={did} at={label} saving={saving} edit={opener(edit)} onRemove={() => remove(skill, { company, title, did })} />
              })}
            </JobFacts>
          )
        })}
        {several && unread.map((r, i) => (
          <p key={i} className="text-[13px] text-subtle [overflow-wrap:anywhere]">
            We haven&apos;t read <ResumeName resume={r} resumes={loaded.resumes} /> yet. Its jobs show up here after you tailor a resume with it.
          </p>
        ))}
        {noJob.length > 0 && (
          <article aria-labelledby="no-job" className={cn(TILE, 'pb-2')}>
            <h3 id="no-job" className="pb-3 text-[16px] leading-snug">No job given</h3>
            {noJob.map((skill) => {
              const edit = JSON.stringify(['edit', skill])
              return open === edit
                ? <div key={skill} className="border-t border-line py-3">{form(edit, { skill })}</div>
                : <FactRow key={skill} skill={skill} saving={saving} edit={jobs.length ? opener(edit) : undefined} onRemove={() => remove(skill)} />
            })}
          </article>
        )}
      </section>

      {notAsking.length > 0 && (
        <section aria-labelledby="not-asking" className="flex min-w-0 flex-col gap-4">
          <h2 id="not-asking" className="text-[20px]">Not asking about</h2>
          <div className={cn(TILE, 'py-2')}>
            {notAsking.map((skill) => (
              <div key={skill} className={`${ROW} first:border-t-0`}>
                <p className="font-medium text-ink sm:col-span-2">{skill}</p>
                <Button variant="link" className={`${TEXT_BUTTON} justify-self-start sm:justify-self-end`} disabled={saving} onClick={async () => { if (await save({ type: 'forget', skill })) setFocus(`ask ${skill}`) }}>
                  Ask again<span className="sr-only"> about {skill}</span>
                </Button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
