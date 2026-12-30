import { useRef, useState, type ReactNode } from 'react'
import { type Answer, type Change, skillKey } from '../../lib/experience'
import { answerFor, choices, findAnswer, isCredential, keepable } from '../../lib/facts'
import { jobKey } from '../../lib/history'
import type { JobData, TailoredHistoryEntry, TailoredResume } from '../../types'
import { useFocusWhenOpened } from '../useFocusWhenOpened'
import type { SavedAnswers } from '../useSavedAnswers'
import AnswerSteps, { jobButtons, jobName } from './AnswerSteps'
import { andList, splitGaps } from './GapChips'
import { ListCheckIcon, RegenerateIcon } from './icons'
import { Reveal } from './TemplatePicker'

const SHOWN_GAPS = 12

export interface Item { skill: string; gap: string }

export function seenBefore(history: TailoredHistoryEntry[], job: Pick<JobData, 'url' | 'company' | 'title'>, asked: string[]): Set<string> {
  const others = history.filter((e) => jobKey(e.job) !== jobKey(job))
  return new Set([...asked, ...others.flatMap((e) => splitGaps(e.resume.atsGaps ?? [], e.resume.atsRequirements).keywords.flatMap(choices))].map(skillKey))
}

export const saidNo = (answers: Answer[], gap: string) => choices(gap).every((c) => findAnswer(answers, c)?.have === false)

export function openItems(gaps: string[], answers: Answer[], seen: Set<string>): Item[] {
  const items = gaps.filter((gap) => !answerFor(answers, gap))
    .flatMap((gap) => choices(gap).map((skill) => ({ skill, gap })))
    .filter(({ skill }) => !findAnswer(answers, skill))
  const known = (i: Item) => (seen.has(skillKey(i.skill)) ? 0 : 1)
  return items.sort((a, b) => known(a) - known(b))
}

// Taking a chip off again undoes what was just said, but not an answer kept for several jobs (#686).
export function untap(answer: Answer): Change | null {
  if (answer.jobs.length > 1) return null
  const [job] = answer.jobs
  return job
    ? { type: 'removeJob', skill: answer.skill, company: job.company, title: job.title, ...(job.outside && { outside: true as const }) }
    : { type: 'forget', skill: answer.skill, have: true }
}

const same = (a: Item) => (b: Item) => a.skill === b.skill && a.gap === b.gap
const orList = (items: string[]) => (items.length > 4
  ? `${items.slice(0, 3).join(', ')} or the other ${items.length - 3}`
  : items.length > 1 ? `${items.slice(0, -1).join(', ')} or ${items[items.length - 1]}` : items[0])

export default function MissingSkills({ gaps, resume, saved, seen, onAdd, onTakeOff, onSeeAll, value, onChange, onUpdate, ownKey, using }: {
  gaps: string[]
  resume: TailoredResume
  saved: SavedAnswers
  seen: Set<string>
  onAdd: (item: Item) => void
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
  const [error, setError] = useState('')
  const [all, setAll] = useState(false)
  const [open, setOpen] = useState(() => value.trim() !== '')
  const inputRef = useFocusWhenOpened<HTMLTextAreaElement>(open)
  const heading = useRef<HTMLHeadingElement>(null)
  const { owner, answers, change } = saved
  const canAdd = resume.skills !== undefined
  const canKeep = (skill: string) => !!owner && keepable(skill)
  const remembered = resume.fromAnswers ?? []
  const wasRemembered = (skill: string) => remembered.some((r) => skillKey(r) === skillKey(skill))

  const here: Item[] = [
    ...(resume.addedSkills ?? []).filter((s) => !wasRemembered(s.skill)).map((s) => ({ skill: s.skill, gap: s.gap ?? s.skill })),
    ...gaps.flatMap((gap) => {
      const answer = answerFor(answers, gap)
      return answer ? [{ skill: choices(gap).find((c) => skillKey(c) === skillKey(answer.skill))!, gap }] : []
    }),
  ]
  const unanswered = openItems(gaps, answers, seen).filter((i) => canAdd || canKeep(i.skill))
  // Kept in first-seen order, so a chip doesn't jump when it's added or taken off (#455).
  const order = useRef<Item[]>([])
  for (const i of [...unanswered, ...here]) if (!order.current.some(same(i))) order.current.push(i)
  const chips = order.current.filter((i) => unanswered.some(same(i)) || here.some(same(i)))
  const shown = all ? chips : chips.slice(0, SHOWN_GAPS)
  const canRefuse = shown.filter((i) => unanswered.some(same(i)) && canKeep(i.skill)).map((i) => i.skill)
  const finished = !unanswered.length && (here.length > 0 || saidNoTo.length > 0)
  const rows = here.filter((i) => i.skill !== active && findAnswer(answers, i.skill))
  const told = (skill: string) => findAnswer(answers, skill)!.jobs.find((j) => j.did && !j.outside)
  const placed = rows.filter((i) => told(i.skill))
  const one = placed.length === 1 ? placed[0].skill : null
  const at = one && jobName(told(one)!)
  const jobs = jobButtons(resume.experience)
  const known = answers.filter((a) => a.have).length
  const cost = ownKey ? 'Runs on your own API key.' : 'Counts as 1 tailored resume.'

  async function keep(c: Change) {
    const ok = await change(c)
    setError(ok ? '' : "Your saved answers are full. Remove one under What you've told us on the Resume tab.")
    return ok
  }

  async function tap(item: Item) {
    if (here.some(same(item))) return takeOff(item.skill)
    onAdd(item)
    if (!canKeep(item.skill) || !await keep({ type: 'answer', skill: item.skill, have: true })) return
    setActive(isCredential(item.skill) || !jobs.length ? null : item.skill)
  }

  async function takeOff(skill: string) {
    const answer = findAnswer(answers, skill)
    const undo = answer && untap(answer)
    if (undo) await change(undo)
    onTakeOff(skill)
    close()
  }

  function close() {
    setActive(null)
    heading.current?.focus({ preventScroll: true })
  }

  async function refuse() {
    const names = canRefuse
    for (const skill of names) if (!await keep({ type: 'answer', skill, have: false })) return
    setSaidNoTo((before) => [...before, ...names])
    setActive(null)
    heading.current?.focus({ preventScroll: true })
  }

  async function undoNo() {
    for (const skill of [...saidNoTo].reverse()) await change({ type: 'forget', skill, have: false })
    setSaidNoTo([])
    heading.current?.focus({ preventScroll: true })
  }

  const activeAnswer = active ? findAnswer(answers, active) : undefined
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
    <section className={chips.length || finished ? 'result-card missing-skills' : 'missing-skills missing-bare'} id="missing-skills" aria-labelledby={chips.length || finished ? 'missing-head' : undefined}>
      {(chips.length > 0 || finished) && (
        <div className="card-head">
          <span className="card-icon card-icon-add" aria-hidden="true"><ListCheckIcon /></span>
          <span className="card-title">
            <h3 id="missing-head" ref={heading} tabIndex={-1}>{finished ? 'Got it. Cover Me will remember.' : 'Have you used any of these?'}</h3>
            <span className="card-sub">
              {finished
                ? `Your next resumes, letters and answers use these when a job asks for them.${known > 1 ? ` That's ${known} things so far.` : ''}`
                : remembered.length
                  ? `${unanswered.length === 1 ? 'Only 1 new one' : `Only ${unanswered.length} new ones`} this time. Tap any you've used.`
                  : "This job asks for them and your resume doesn't show them. Tap any you've used. Cover Me remembers, so you only answer once."}
            </span>
          </span>
        </div>
      )}
      {unanswered.length > 0 && (
        <ul className="chips">
          {shown.map((i) => {
            const on = here.some(same(i))
            return (
              <li key={`${i.gap} ${i.skill}`}>
                <button type="button" className={on ? 'chip chip-pick chip-picked' : 'chip chip-pick'} aria-pressed={on} onClick={() => void tap(i)}>
                  <span aria-hidden="true">{on ? '✓' : '+'}</span> {i.skill}
                </button>
              </li>
            )
          })}
          {!all && chips.length > SHOWN_GAPS && <li><button type="button" className="chip chip-more" onClick={() => setAll(true)}>+{chips.length - SHOWN_GAPS} more</button></li>}
        </ul>
      )}
      {active && activeAnswer && (
        <AnswerSteps
          key={active}
          skill={active}
          status={canAdd ? `${active} is now in this resume's Skills section.` : 'Saved. This resume has no Skills section, so say which job and what you did to add it here.'}
          jobs={jobs}
          used={activeAnswer.jobs[0]}
          onSave={keep}
          onClose={close}
          onRemove={() => void takeOff(active)}
          removeLabel={`Take ${active} off`}
        />
      )}
      {rows.length > 0 && (
        <ul className="told-rows">
          {rows.map(({ skill }) => {
            const { jobs: [job] } = findAnswer(answers, skill)!
            return (
              <li key={skill}>
                <span className="told-tick" aria-hidden="true">✓</span>
                <span className="told-what"><b>{skill}</b>{job && <> at {jobName(job)}</>}{job?.did && <span>{job.did}</span>}</span>
                {isCredential(skill) || !jobs.length
                  ? <button type="button" className="cc-link" onClick={() => void takeOff(skill)}>Take off<span className="sr-only"> {skill}</span></button>
                  : <button type="button" className="cc-link" onClick={() => setActive(skill)}>{job ? 'Edit' : 'Add the job'}<span className="sr-only">: {skill}</span></button>}
              </li>
            )
          })}
        </ul>
      )}
      {canRefuse.length > 0 && <button type="button" className="cc-link" onClick={() => void refuse()}>I haven&apos;t used {orList(canRefuse)}</button>}
      {saidNoTo.length > 0 && (
        <p className="cc-muted told-no" aria-live="polite">Won&apos;t ask again: {andList(saidNoTo, 6)}. <button type="button" className="cc-link" onClick={() => void undoNo()}>Undo</button></p>
      )}
      {error && <p className="error-box" role="alert">{error}</p>}
      {placed.length > 0 && !active && <>
        {using}
        <button type="button" className="btn btn-primary missing-update" onClick={onUpdate}><RegenerateIcon /><span>Add {one ?? 'these'} to my job history</span></button>
        <p className="cc-faint">
          {canAdd ? `${one ? `${one} is` : 'They are'} already in your Skills section. This also adds ${one ? 'it' : 'them'}` : `This adds ${one ? 'it' : 'them'}`} under {at ?? 'the jobs you picked'}. Takes about a minute. {cost}
        </p>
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
          {(!placed.length || active) && using}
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
