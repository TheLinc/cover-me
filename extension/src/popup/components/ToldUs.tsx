import { useEffect, useRef, useState } from 'react'
import { type Answer, type Change, type Fact, skillKey } from '../../lib/experience'
import { isCredential } from '../../lib/facts'
import { madeBy } from '../../lib/history'
import { OWN_KEY } from '../../lib/saved-answers'
import { getTailoredHistory } from '../../lib/storage'
import type { ResumeData } from '../../types'
import { useSavedAnswers } from '../useSavedAnswers'
import AnswerSteps, { type JobButton, jobButtons, jobLabel } from './AnswerSteps'
import DashboardLink from './DashboardLink'
import { ChevronIcon, ListCheckIcon } from './icons'

export const TOLD_OPEN_KEY = 'toldUsOpen'

export interface ToldGroup { label: string; facts: { skill: string; fact?: Fact }[] }

export function toldUs(answers: Answer[], buttons: JobButton[]): { groups: ToldGroup[]; notAsking: string[] } {
  const yes = answers.filter((a) => a.have)
  const labelFor = (f: Fact) => f.outside
    ? `${f.company || f.title} (outside a job)`
    : jobLabel(buttons, f)
  const groups = new Map<string, ToldGroup['facts']>()
  for (const { skill, jobs } of yes) for (const fact of jobs) groups.set(labelFor(fact), [...(groups.get(labelFor(fact)) ?? []), { skill, fact }])
  const none = yes.filter((a) => !a.jobs.length).map(({ skill }) => ({ skill }))
  return {
    groups: [...[...groups].map(([label, facts]) => ({ label, facts })), ...(none.length ? [{ label: 'No job given', facts: none }] : [])],
    notAsking: answers.filter((a) => !a.have).map((a) => a.skill),
  }
}

export default function ToldUs({ resumes }: { resumes: ResumeData[] }) {
  const saved = useSavedAnswers()
  const [open, setOpen] = useState(false)
  const [tailored, setTailored] = useState<{ company: string; title: string }[]>([])
  const [editing, setEditing] = useState<{ skill: string; fact?: Fact } | null>(null)
  const [removed, setRemoved] = useState<{ skill: string; undo: Change } | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const ready = !!saved?.answers.length

  useEffect(() => {
    if (!saved) return
    setRemoved(null)
    setEditing(null)
    void getTailoredHistory().then((all) => setTailored(all.find(madeBy(saved.owner))?.resume.experience ?? []))
  }, [saved?.owner])

  useEffect(() => {
    if (!ready) return
    void chrome.storage.local.get(TOLD_OPEN_KEY).then(async (r) => {
      if (!r[TOLD_OPEN_KEY]) return
      await chrome.storage.local.remove(TOLD_OPEN_KEY)
      setOpen(true)
      requestAnimationFrame(() => {
        heading.current?.scrollIntoView({ block: 'start' })
        heading.current?.focus({ preventScroll: true })
      })
    })
  }, [ready])

  if (!saved || (!saved.answers.length && !removed)) return null
  const { answers, change, owner } = saved
  const onAccount = !!owner && owner !== OWN_KEY
  const known = answers.filter((a) => a.have).length
  const jobs = jobButtons([
    ...tailored, ...resumes.flatMap((r) => r.parsed?.experience ?? []),
    ...answers.flatMap((a) => a.jobs.filter((j) => !j.outside)),
  ])
  const { groups, notAsking } = toldUs(answers, jobs)

  function done() {
    setEditing(null)
    heading.current?.focus({ preventScroll: true })
  }

  async function remove(skill: string, fact?: Fact) {
    await change(fact ? { type: 'removeJob', skill, ...fact } : { type: 'forget', skill, have: true })
    setRemoved({ skill, undo: { type: 'answer', skill, have: true, jobs: fact ? [fact] : [] } })
    done()
  }

  return (
    <details className="result-card changes-card told-us" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="card-head">
        <span className="card-icon card-icon-add" aria-hidden="true"><ListCheckIcon /></span>
        <span className="card-title">
          <h3 ref={heading} tabIndex={-1}>What you&apos;ve told us</h3>
          <span className="card-sub">{known === 1 ? '1 thing' : `${known} things`} Cover Me uses when a job asks</span>
        </span>
        <ChevronIcon />
      </summary>
      <div className="cc-body">
        <p className="cc-muted">Cover Me adds these to your next resumes, letters and answers when a job asks for them. The list grows as you answer, and it's {onAccount ? 'saved to your account' : 'kept in this browser'}.</p>
        {onAccount && <DashboardLink className="cc-link" path="/dashboard/experience">See everything on the website</DashboardLink>}
        {removed && (
          <p className="cc-muted told-no" role="status">Removed {removed.skill}. <button type="button" className="cc-link" onClick={() => void change(removed.undo).then((ok) => ok && setRemoved(null))}>Undo</button></p>
        )}
        {groups.map(({ label, facts }) => (
          <section key={label} aria-label={label}>
            <h4 className="told-job">{label}</h4>
            <ul className="told-rows">
              {facts.map(({ skill, fact }) => {
                const here = editing && skillKey(editing.skill) === skillKey(skill) && editing.fact?.company === fact?.company && editing.fact?.title === fact?.title
                return (
                  <li key={skill}>
                    {here ? (
                      <AnswerSteps
                        skill={skill}
                        jobs={jobs}
                        used={fact}
                        onSave={async (c) => {
                          setRemoved(null)
                          const ok = await change(c)
                          const to = c.type === 'answer' && c.jobs?.[0]
                          if (ok && to) setEditing({ skill, fact: { ...to, did: to.did ?? '' } })
                          return ok
                        }}
                        onClose={done}
                        onRemove={() => void remove(skill, fact)}
                        removeLabel={`Remove ${skill}`}
                      />
                    ) : <>
                      <span className="told-what"><b>{skill}</b>{fact?.did && <span>{fact.did}</span>}</span>
                      {!isCredential(skill) && !fact?.outside && jobs.length > 0 && <button type="button" className="cc-link" onClick={() => setEditing({ skill, fact })}>{!fact ? 'Add the job' : fact.did ? 'Edit' : 'Add what you did'}<span className="sr-only">: {skill}</span></button>}
                      <button type="button" className="cc-link cc-link-quiet" onClick={() => void remove(skill, fact)}>Remove<span className="sr-only"> {skill}</span></button>
                    </>}
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
        {notAsking.length > 0 && (
          <section aria-label="Not asking about">
            <h4 className="told-job">Not asking about</h4>
            <ul className="told-rows">
              {notAsking.map((skill) => (
                <li key={skill}>
                  <span className="told-what">{skill}</span>
                  <button type="button" className="cc-link" onClick={() => void change({ type: 'forget', skill, have: false }).then(done)}>Ask again<span className="sr-only"> about {skill}</span></button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </details>
  )
}
