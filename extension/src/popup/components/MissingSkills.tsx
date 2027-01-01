import { useRef, useState, type ReactNode } from 'react'
import { type Answer, type Change, skillKey } from '../../lib/experience'
import { choices, findAnswer, isCredential, keepable, usedChoice } from '../../lib/facts'
import { jobKey } from '../../lib/history'
import { showsSkill } from '../../lib/resume-edit'
import type { JobData, TailoredHistoryEntry, TailoredResume } from '../../types'
import { useFocusWhenOpened } from '../useFocusWhenOpened'
import { useSmoothHeight } from '../useSmoothHeight'
import type { SavedAnswers } from '../useSavedAnswers'
import AnswerSteps, { type JobButton, jobButtons, jobLabel, sameJob } from './AnswerSteps'
import { andList, splitGaps } from './GapChips'
import { ListCheckIcon, RegenerateIcon } from './icons'
import { Reveal } from './TemplatePicker'

const SHOWN_GAPS = 12

export function seenBefore(history: TailoredHistoryEntry[], job: Pick<JobData, 'url' | 'company' | 'title'>, asked: string[]): Set<string> {
  const others = history.filter((e) => jobKey(e.job) !== jobKey(job))
  return new Set([...asked, ...others.flatMap((e) => splitGaps(e.resume.atsGaps ?? [], e.resume.atsRequirements).keywords.flatMap(choices))].map(skillKey))
}

export const saidNo = (answers: Answer[], gap: string) => choices(gap).every((c) => findAnswer(answers, c)?.have === false)

const same = (a: string) => (b: string) => skillKey(a) === skillKey(b)
const once = (skills: string[]) => skills.filter((s, i) => skills.findIndex(same(s)) === i)

// A resume made before the person answered can still miss a skill they said Yes to, so that one is offered again (#686).
export function openItems(gaps: string[], answers: Answer[], seen: Set<string>, canAdd: boolean): string[] {
  const items = gaps.flatMap((gap) => {
    const used = usedChoice(answers, gap)
    return used ? (canAdd ? [used] : []) : choices(gap).filter((skill) => !findAnswer(answers, skill))
  })
  const order = (skill: string) => (findAnswer(answers, skill) || seen.has(skillKey(skill)) ? 0 : 1)
  return once(items).sort((a, b) => order(a) - order(b))
}

export function untap(answer: Answer): Change | null {
  if (answer.jobs.length > 1) return null
  const [job] = answer.jobs
  return job
    ? { type: 'removeJob', skill: answer.skill, ...job }
    : { type: 'forget', skill: answer.skill, have: true }
}

// A run can only write what they did under a job this resume has (#686).
export const hasDetail = (answer: Answer, jobs: JobButton[]) => answer.jobs.some((j) => j.did && !j.outside && jobs.some((b) => sameJob(b.job, j)))
const orList = (items: string[]) => (items.length > 4
  ? `${items.slice(0, 3).join(', ')} or the other ${items.length - 3}`
  : items.length > 1 ? `${items.slice(0, -1).join(', ')} or ${items[items.length - 1]}` : items[0])

export default function MissingSkills({ gaps, resume, saved, seen, onAdd, onTakeOff, onSeeAll, value, onChange, onUpdate, ownKey, using }: {
  gaps: string[]
  resume: TailoredResume
  saved: SavedAnswers
  seen: Set<string>
  onAdd: (skill: string, gaps: string[], known: boolean) => void
  onTakeOff: (skill: string) => void
  onSeeAll: () => void
  value: string
  onChange: (v: string) => void
  onUpdate: () => void
  ownKey: boolean
  using: ReactNode
}) {
  const [active, setActive] = useState<string | null>(null)
  const [saidNoTo, setSaidNoTo] = useState<string[]>([])
  const [given, setGiven] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [all, setAll] = useState(false)
  const [open, setOpen] = useState(() => value.trim() !== '')
  const inputRef = useFocusWhenOpened<HTMLTextAreaElement>(open)
  const heading = useRef<HTMLHeadingElement>(null)
  const card = useSmoothHeight<HTMLElement>()
  const { owner, answers, change } = saved
  const jobs = jobButtons(resume.experience)
  const canAdd = resume.skills !== undefined
  const canKeep = (skill: string) => !!owner && keepable(skill)
  const remembered = (resume.fromAnswers ?? []).filter((s) => showsSkill(resume, s))
  const wasRemembered = (skill: string) => !!resume.fromAnswers?.some(same(skill))

  const here = once([
    ...(resume.addedSkills ?? []).map((s) => s.skill).filter((s) => !wasRemembered(s) && showsSkill(resume, s)),
    ...(canAdd ? [] : gaps.flatMap((gap) => usedChoice(answers, gap) ?? [])),
  ])
  const unanswered = openItems(gaps, answers, seen, canAdd).filter((s) => canAdd || canKeep(s))
  // With no Skills section a saved Yes changes nothing here, so only one given on this card can be tapped off (#686).
  const picked = here.filter((s) => canAdd || given.some(same(s)))
  // Kept in first-seen order, so a chip doesn't jump when it's added or taken off (#455).
  const order = useRef<string[]>([])
  for (const i of [...unanswered, ...picked]) if (!order.current.some(same(i))) order.current.push(i)
  const chips = order.current.filter((i) => unanswered.some(same(i)) || picked.some(same(i)))
  const shown = all ? chips : chips.slice(0, SHOWN_GAPS)
  const canRefuse = shown.filter((s) => unanswered.some(same(s)) && canKeep(s) && !findAnswer(answers, s))
  const answered = !unanswered.length && here.every((s) => findAnswer(answers, s)) && (here.length > 0 || saidNoTo.length > 0)
  const wasFinished = useRef(false)
  const finished = answered && (wasFinished.current || (!active && !saving))
  wasFinished.current = finished
  const rows = here.filter((s) => s !== active && findAnswer(answers, s))
  const details = rows.some((s) => hasDetail(findAnswer(answers, s)!, jobs))
  const licenses = canAdd ? [] : rows.filter(isCredential)
  const placed = details || licenses.length > 0
  const earlier = !canAdd && here.length > 0 && !picked.length && !saidNoTo.length
  const known = answers.filter((a) => a.have).length
  const tapThem = canAdd ? "Tap any you've used to add it to this resume." : "Tap any you've used."
  const cost = ownKey ? 'Runs on your own API key.' : 'Counts as 1 tailored resume.'

  async function keep(c: Change) {
    const ok = await change(c)
    setError(ok ? '' : "Your saved answers are full. Remove one under What you've told us on the Resume tab.")
    return ok
  }

  async function tap(skill: string) {
    const answer = findAnswer(answers, skill)
    if (here.some(same(skill))) return !canAdd && answer?.jobs.some((j) => j.did) ? setActive(skill) : takeOff(skill)
    onAdd(skill, gaps.filter((gap) => choices(gap).some(same(skill))), !!answer)
    if (answer || !canKeep(skill)) return
    setSaving(true)
    const kept = await keep({ type: 'answer', skill, have: true })
    setSaving(false)
    if (!kept) return
    setGiven((before) => [...before, skill])
    setActive(isCredential(skill) || !jobs.length ? null : skill)
  }

  async function takeOff(skill: string) {
    const answer = findAnswer(answers, skill)
    const known = resume.addedSkills?.some((s) => same(skill)(s.skill) && s.known)
    const undo = answer && !known && untap(answer)
    if (undo) await change(undo)
    onTakeOff(skill)
    close()
  }

  function close() {
    setActive(null)
    heading.current?.focus({ preventScroll: true })
  }

  async function refuse() {
    for (const skill of canRefuse) {
      if (!await keep({ type: 'answer', skill, have: false })) return
      setSaidNoTo((before) => [...before, skill])
    }
    close()
  }

  async function undoNo() {
    for (const skill of saidNoTo) await change({ type: 'forget', skill, have: false })
    setSaidNoTo([])
    heading.current?.focus({ preventScroll: true })
  }

  const activeAnswer = active ? findAnswer(answers, active) : undefined
  const added = resume.addedSkills ?? []
  const gained = added[added.length - 1]?.skill === active ? added.filter((s) => s.skill === active).reduce((sum, s) => sum + s.points, 0) : 0
  return <>
    {remembered.length > 0 && (
      <section className="result-card remembered" aria-labelledby="remembered-head">
        <span className="remembered-tick" aria-hidden="true">✓</span>
        <div>
          <h3 id="remembered-head">Cover Me remembered {remembered.length === 1 ? '1 thing' : `${remembered.length} things`} you told us</h3>
          <p className="cc-muted">{andList(remembered, 6)} {remembered.length === 1 ? 'is' : 'are'} already on this resume.</p>
        </div>
        <button type="button" className="cc-link" onClick={onSeeAll}>See all</button>
      </section>
    )}
    <section ref={card} className={chips.length || finished ? 'result-card missing-skills' : 'missing-skills missing-bare'} id="missing-skills" aria-labelledby={chips.length || finished ? 'missing-head' : undefined}>
      {(chips.length > 0 || finished) && (
        <div className="card-head">
          <span className="card-icon card-icon-add" aria-hidden="true"><ListCheckIcon /></span>
          <span className="card-title">
            <h3 id="missing-head" ref={heading} tabIndex={-1}>{!finished ? 'Have you used any of these?' : earlier ? "You've told us about these" : 'Got it. Cover Me will remember.'}</h3>
            <span className="card-sub">
              {finished && earlier
                ? "This resume has no Skills section, so a skill shows once you say what you did with it."
                : finished && !here.length
                ? "You can change this under What you've told us on the Resume tab."
                : finished
                ? `Your next resumes, letters and answers use these when a job asks for them.${known > 1 ? ` That's ${known} things so far.` : ''}`
                : remembered.length
                  ? `${chips.length === 1 ? '1 new one' : `${chips.length} new ones`} this time. ${tapThem}`
                  : `This job asks for them and your resume doesn't show them. ${tapThem}${owner ? ' Cover Me remembers, so you only answer once.' : ''}`}
            </span>
          </span>
        </div>
      )}
      {!finished && chips.length > 0 && (
        <ul className="chips">
          {shown.map((i) => {
            const on = here.some(same(i))
            return (
              <li key={i}>
                <button type="button" className={on ? 'chip chip-pick chip-picked' : 'chip chip-pick'} aria-pressed={on} onClick={() => void tap(i)}>
                  <span aria-hidden="true">{on ? '✓' : '+'}</span> {i}
                </button>
              </li>
            )
          })}
          {!all && chips.length > SHOWN_GAPS && <li><button type="button" className="chip chip-more" onClick={() => setAll(true)}>+{chips.length - SHOWN_GAPS} more</button></li>}
        </ul>
      )}
      {!active && canRefuse.length > 0 && <button type="button" className="cc-link" onClick={() => void refuse()}>I haven&apos;t used {orList(canRefuse)}. Don&apos;t ask again.</button>}
      {active && activeAnswer && (
        <AnswerSteps
          key={active}
          skill={active}
          status={canAdd ? `${active} is now in this resume's Skills section.${gained ? ` Your match went from ${resume.atsScore! - gained} to ${resume.atsScore}.` : ''}` : 'Saved. This resume has no Skills section, so say which job and what you did to add it here.'}
          jobs={jobs}
          used={activeAnswer.jobs[0]}
          onSave={keep}
          onClose={close}
          onRemove={() => void takeOff(active)}
          removeLabel={canAdd ? `Take ${active} off` : `Remove ${active}`}
        />
      )}
      {rows.length > 0 && (
        <ul className="told-rows">
          {rows.map((skill) => {
            const { jobs: [job] } = findAnswer(answers, skill)!
            return (
              <li key={skill}>
                <span className="told-tick" aria-hidden="true">✓</span>
                <span className="told-what"><b>{skill}</b>{job && <> at {jobLabel(jobs, job)}</>}{job?.did && <span>{job.did}</span>}</span>
                {isCredential(skill) || !jobs.length
                  ? picked.some(same(skill)) && <button type="button" className="cc-link" onClick={() => void takeOff(skill)}>Take off<span className="sr-only"> {skill}</span></button>
                  : <button type="button" className="cc-link" onClick={() => setActive(skill)}>{!job ? 'Add the job' : job.did ? 'Edit' : 'Add what you did'}<span className="sr-only">: {skill}</span></button>}
              </li>
            )
          })}
        </ul>
      )}
      {saidNoTo.length > 0 && (
        <p className="cc-muted told-no" aria-live="polite">Won&apos;t ask again: {andList(saidNoTo, 6)}. <button type="button" className="cc-link" onClick={() => void undoNo()}>Undo</button></p>
      )}
      {error && <p className="error-box" role="alert">{error}</p>}
      {placed && !active && <>
        <p className="cc-muted">{details ? <>{canAdd && 'The skills you tapped are in your Skills section. '}What you did isn&apos;t on this resume yet.</> : <>{andList(licenses, 6)} {licenses.length > 1 ? "aren't" : "isn't"} on this resume yet.</>}</p>
        {using}
        <button type="button" className="btn btn-primary missing-update" onClick={onUpdate}><RegenerateIcon /><span>{details ? 'Add what you did to this resume' : `Add ${licenses.length > 1 ? 'them' : 'it'} to this resume`}</span></button>
        <p className="cc-faint">Takes about a minute. {cost}</p>
      </>}
      <button type="button" className="cc-link" aria-expanded={open} aria-controls="tailor-supplemental" onClick={() => setOpen(v => !v)}>
        {chips.length ? 'Something else? Type it' : 'Missing something? Add it'}
      </button>
      <Reveal shown={open}>
        <div className="composer">
          <textarea
            ref={inputRef}
            id="tailor-supplemental"
            className="composer-input"
            aria-label="Experience to add"
            placeholder={'Add real experience not on your resume\nExample: "ran payroll for 30 staff, notary since 2022"'}
            value={value}
            onChange={e => onChange(e.target.value)}
          />
          {(!placed || active) && using}
          <div className="composer-foot">
            <span className="composer-hint">For this job only. {cost}</span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onUpdate}>
              <RegenerateIcon />
              Regenerate
            </button>
          </div>
        </div>
      </Reveal>
    </section>
  </>
}
