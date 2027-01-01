import { useEffect, useRef, useState } from 'react'
import { type Change, type Fact, type Job, LIMITS, resumeJobs } from '../../lib/experience'

const JOBS_SHOWN = 4

export interface JobButton { label: string; job: Job }

export const jobName = (j: Job) => j.company || j.title
export const sameJob = (a: Job, b: Job) => a.company.toLowerCase() === b.company.toLowerCase() && a.title.toLowerCase() === b.title.toLowerCase() && !a.outside === !b.outside

export function jobButtons(experience: unknown[]): JobButton[] {
  const jobs = resumeJobs([{ experience }]).map(({ company, title }): Job => ({ company, title }))
  return jobs.map((job) => {
    const repeated = jobs.filter((j) => jobName(j).toLowerCase() === jobName(job).toLowerCase()).length > 1
    return { job, label: repeated && job.company && job.title ? `${job.company}, ${job.title}` : jobName(job) }
  })
}

export const jobLabel = (jobs: JobButton[], job: Job) => jobs.find((b) => sameJob(b.job, job))?.label ?? jobName(job)

export function placeChange(skill: string, from: Fact | undefined, to: Job | null, did = from?.did): Change {
  const moved = from && !(to && sameJob(from, to))
  return {
    type: 'answer', skill, have: true,
    jobs: to ? [{ ...to, ...(did !== undefined && { did }) }] : [],
    drop: moved ? [from] : [],
  }
}

export default function AnswerSteps({ skill, status, jobs, used, onSave, onClose, onRemove, removeLabel }: {
  skill: string
  status?: string
  jobs: JobButton[]
  used?: Fact
  onSave: (change: Change) => Promise<boolean>
  onClose: () => void
  onRemove: () => void
  removeLabel: string
}) {
  const [at, setAt] = useState<Fact | undefined>(used)
  const [asking, setAsking] = useState<'job' | 'did'>(used ? 'did' : 'job')
  const [did, setDid] = useState(used?.did ?? '')
  const [all, setAll] = useState(false)
  const question = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    question.current?.focus({ preventScroll: true })
    const show = () => question.current?.closest('.answer-steps')?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    show()
    // The card may still be growing, and a page this short can't scroll all the way until it has (#686).
    const t = setTimeout(show, 280)
    return () => clearTimeout(t)
  }, [asking])

  async function pick(job: Job | null) {
    if (!await onSave(placeChange(skill, at, job))) return
    if (!job) return onClose()
    setAt({ ...job, did })
    setAsking('did')
  }

  async function saveDid() {
    if (!at || did.trim() === at.did) return true
    const ok = await onSave(placeChange(skill, at, at, did.trim()))
    if (ok) setAt({ ...at, did: did.trim() })
    return ok
  }

  return (
    <div className="answer-steps" role="group" aria-label={skill}>
      {asking === 'job' ? <>
        {status && <p className="cc-muted answer-status" aria-live="polite">{status}</p>}
        <h4 ref={question} tabIndex={-1}>Which job was this at? <span>(optional)</span><span className="sr-only"> {skill}</span></h4>
        <div className="answer-jobs">
          {(all ? jobs : jobs.slice(0, JOBS_SHOWN)).map(({ job, label }) => (
            <button key={label} type="button" className="answer-job" aria-pressed={!!at && sameJob(at, job)} onClick={() => void pick(job)}>{label}</button>
          ))}
          {!all && jobs.length > JOBS_SHOWN && <button type="button" className="answer-job answer-more" onClick={() => setAll(true)}>More jobs</button>}
          <button type="button" className="answer-job" onClick={() => void pick(null)}>Somewhere else</button>
        </div>
      </> : <form onSubmit={(e) => { e.preventDefault(); void saveDid().then((ok) => { if (ok) onClose() }) }}>
        <p className="cc-muted answer-status" aria-live="polite">
          <span aria-hidden="true">✓</span> Saved: {skill} at {jobLabel(jobs, at!)}. <button type="button" className="cc-link" onClick={() => setAsking('job')}>Change job</button>
        </p>
        <h4 ref={question} tabIndex={-1} id="answer-did">What did you do there? <span>(optional)</span></h4>
        <div className="answer-did">
          <textarea
            className="form-input"
            rows={1}
            aria-labelledby="answer-did"
            placeholder="Example: billed 40 clients a week"
            maxLength={LIMITS.did}
            value={did}
            onChange={(e) => setDid(e.target.value.replace(/\n/g, ' '))}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form!.requestSubmit() } }}
            onBlur={() => void saveDid()}
          />
          <button className={`btn btn-sm ${did.trim() ? 'btn-primary' : 'btn-secondary'}`}>{did.trim() ? 'Save' : 'Skip'}</button>
        </div>
        <p className="cc-faint">To show it under {jobLabel(jobs, at!)} too, say what you did.</p>
      </form>}
      <button type="button" className="cc-link answer-remove" onClick={onRemove}>{removeLabel}</button>
    </div>
  )
}
