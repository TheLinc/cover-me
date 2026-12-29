'use client'

import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { flushSync } from 'react-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { jobLabel, LIMITS, savedLine, type Answer, type Fact, type Job } from '@/lib/experience'

const JOBS_SHOWN = 4
const QUESTION = 'text-[15px] font-medium leading-snug text-ink'

export function FactForm({ skill: givenSkill, job: givenJob, did: givenDid, jobs, answers, cancelLabel = 'Cancel', saving, onSave, onClose }: {
  skill?: string
  job?: Job
  did?: string
  jobs: Job[]
  answers: Answer[]
  cancelLabel?: string
  saving: boolean
  onSave: (skill: string, job?: Fact) => void
  onClose: () => void
}) {
  const id = useId()
  const steps = [!givenSkill && 'skill', !givenJob && 'job', 'did'].filter(Boolean)
  const [at, setAt] = useState(0)
  const [skill, setSkill] = useState(givenSkill ?? '')
  const [job, setJob] = useState(givenJob)
  const [did, setDid] = useState(givenDid ?? '')
  const [filled, setFilled] = useState('')
  const [allJobs, setAllJobs] = useState(false)
  const form = useRef<HTMLFormElement>(null)
  const sent = useRef(false)
  const step = steps[at]
  const noJobs = !givenJob && !jobs.length

  const focusFirst = () => form.current?.querySelector<HTMLElement>('[data-first]')?.focus()
  useEffect(focusFirst, [at])
  // Buttons are disabled during a save, which drops the focus (#680).
  useEffect(() => {
    if (saving || !sent.current) return
    sent.current = false
    focusFirst()
  }, [saving])

  function send(fact?: Fact) {
    sent.current = true
    onSave(skill.trim(), fact)
  }

  function describe(at: number, chosen: Job) {
    const line = savedLine(answers, skill, chosen)
    setJob({ company: chosen.company, title: chosen.title })
    if (did === filled || (line && line !== filled)) setDid(line)
    setFilled(line)
    setAt(at)
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    if (saving || !skill.trim()) return
    if (step === 'did') send({ ...job!, did: did.trim() })
    else if (noJobs) send()
    else if (step === 'skill' && givenJob) describe(at + 1, givenJob)
    else if (step === 'skill') setAt(at + 1)
  }

  const about = [step !== 'skill' && skill.trim(), step === 'did' && job && jobLabel(job, jobs)].filter(Boolean).join(' · ')

  return (
    <form
      ref={form}
      aria-label={givenDid === undefined ? 'Add a skill or task' : 'Edit a skill or task'}
      onSubmit={submit}
      onKeyDown={(e) => { if (e.key === 'Escape' && !saving) onClose() }}
      className="flex w-full min-w-0 flex-col gap-3 rounded-2xl bg-brand-tint p-4 sm:p-5"
    >
      {about && <p className="text-[13px] font-medium text-brand-ink [overflow-wrap:anywhere]">{about}</p>}

      {step === 'skill' && (
        <>
          <label htmlFor={id} className={QUESTION}>What skill or task?</label>
          <Input id={id} data-first value={skill} onChange={(e) => setSkill(e.target.value)} maxLength={LIMITS.skill} autoComplete="off" className="bg-surface" />
        </>
      )}

      {step === 'job' && (
        <div role="group" aria-labelledby={id} className="flex flex-col gap-3">
          <p id={id} className={QUESTION}>Which job was this at?</p>
          <div className="flex flex-wrap gap-2">
            {(allJobs ? jobs : jobs.slice(0, JOBS_SHOWN)).map((j, i) => (
              <Button
                key={`${j.company}\n${j.title}`}
                type="button"
                variant="outline"
                data-job
                data-first={i === 0 || undefined}
                disabled={saving}
                onClick={() => describe(at + 1, j)}
                className="h-auto min-h-10 max-w-full whitespace-normal rounded-[20px] py-2 text-left [overflow-wrap:anywhere]"
              >
                {jobLabel(j, jobs)}
              </Button>
            ))}
            {!allJobs && jobs.length > JOBS_SHOWN && (
              <Button
                type="button"
                variant="link"
                className="px-2"
                onClick={() => {
                  flushSync(() => setAllJobs(true))
                  form.current?.querySelectorAll<HTMLElement>('[data-job]')[JOBS_SHOWN].focus()
                }}
              >
                More
              </Button>
            )}
            <Button type="button" variant="outline" disabled={saving} onClick={() => send()}>Somewhere else</Button>
          </div>
        </div>
      )}

      {step === 'did' && (
        <>
          <div className="flex flex-col gap-0.5">
            <label htmlFor={id} className={QUESTION}>What did you do there? <span className="font-normal text-ink-2">(optional)</span></label>
            <p id={`${id}-example`} className="text-[13px] text-ink-2">For example: Ran weekly invoicing for 40 clients</p>
          </div>
          <Input id={id} data-first value={did} onChange={(e) => setDid(e.target.value)} maxLength={LIMITS.did} aria-describedby={`${id}-example`} autoComplete="off" className="bg-surface" />
        </>
      )}

      <div className="-ml-4 flex flex-wrap items-center gap-1">
        {at > 0 && <Button type="button" variant="ghost" size="sm" disabled={saving} onClick={() => setAt(at - 1)}>Back</Button>}
        <Button type="button" variant="ghost" size="sm" disabled={saving} onClick={onClose}>{cancelLabel}</Button>
        {step !== 'job' && (
          <div className="ml-auto flex gap-2">
            {step === 'did' && !filled && givenDid === undefined && (
              <Button type="button" variant="outline" size="sm" disabled={saving} onClick={() => send({ ...job!, did: '' })}>Skip</Button>
            )}
            <Button type="submit" size="sm" disabled={saving || !skill.trim()}>{step === 'did' || noJobs ? 'Save' : 'Next'}</Button>
          </div>
        )}
      </div>
    </form>
  )
}
