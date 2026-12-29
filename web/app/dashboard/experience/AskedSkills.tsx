'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { skillKey, type Answer, type Change, type Job } from '@/lib/experience'
import { cn } from '@/lib/utils'
import { FactForm } from './FactForm'
import { TEXT_BUTTON, TILE } from './JobFacts'

const SHOWN = 5

export function AskedSkills({ asked, answers, jobs, saving, save, onFocus }: {
  asked: string[]
  answers: Answer[]
  jobs: Job[]
  saving: boolean
  save: (change: Change) => Promise<boolean>
  onFocus: (key: string) => void
}) {
  const [rows, setRows] = useState(asked)
  const [all, setAll] = useState(false)
  const [where, setWhere] = useState<string | null>(null)
  const [said, setSaid] = useState('')

  const back = asked.filter((s) => !rows.includes(s))
  if (back.length) setRows([...back, ...rows])

  const answerTo = (skill: string) => answers.find((a) => skillKey(a.skill) === skillKey(skill))
  const present = rows.filter((s) => asked.includes(s) || answerTo(s))
  if (!present.length) return null
  const shown = all ? present : present.slice(0, SHOWN)
  const allDone = !asked.length && !present.some((s) => s === where)

  const saved = (skill: string) => `Saved. We'll use it when a job asks for ${skill}.`
  const stopped = (skill: string) => `We won't ask about ${skill} again.`

  function finish(skill: string) {
    setWhere(null)
    setSaid(saved(skill))
    onFocus(`ask ${skill}`)
  }

  async function yes(skill: string) {
    if (!(await save({ type: 'answer', skill, have: true }))) return
    if (jobs.length) setWhere(skill)
    else finish(skill)
  }

  async function no(skill: string) {
    if (!(await save({ type: 'answer', skill, have: false }))) return
    setSaid(stopped(skill))
    onFocus(`ask ${skill}`)
  }

  async function undo(skill: string) {
    if (!(await save({ type: 'forget', skill }))) return
    setSaid('')
    onFocus(`ask ${skill}`)
  }

  return (
    <section aria-labelledby="asked" className="flex min-w-0 flex-col gap-4">
      <h2 id="asked" className="text-[20px]">Jobs keep asking for these</h2>
      <div className={cn(TILE, 'py-2')}>
        <ul className="divide-y divide-line">
          {shown.map((skill) => (
            <li
              key={skill}
              tabIndex={-1}
              data-key={`ask ${skill}`}
              className="flex min-h-[60px] flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 text-[14px] outline-none [overflow-wrap:anywhere] focus-visible:ring-2 focus-visible:ring-brand"
            >
              {asked.includes(skill) ? (
                <>
                  <p className="min-w-0 flex-1 basis-[200px] text-[15px] text-ink">Do you have experience with {skill}?</p>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" disabled={saving} onClick={() => yes(skill)}>Yes<span className="sr-only"> to {skill}</span></Button>
                    <Button variant="outline" size="sm" disabled={saving} onClick={() => no(skill)}>No<span className="sr-only"> to {skill}</span></Button>
                  </div>
                </>
              ) : where === skill ? (
                <FactForm
                  skill={skill}
                  jobs={jobs}
                  answers={answers}
                  cancelLabel="Not now"
                  saving={saving}
                  onClose={() => finish(skill)}
                  onSave={async (_skill, job) => { if (!job || (await save({ type: 'answer', skill, have: true, job }))) finish(skill) }}
                />
              ) : answerTo(skill)?.have ? (
                <p className="min-w-0 text-ink-2">{saved(skill)}</p>
              ) : (
                <>
                  <p className="min-w-0 flex-1 basis-[200px] text-ink-2">{stopped(skill)}</p>
                  <Button variant="link" className={TEXT_BUTTON} disabled={saving} onClick={() => undo(skill)}>Undo<span className="sr-only"> for {skill}</span></Button>
                </>
              )}
            </li>
          ))}
        </ul>
        {present.length > shown.length && (
          <div className="border-t border-line py-2">
            <Button variant="link" className={TEXT_BUTTON} onClick={() => { setAll(true); onFocus(`ask ${present[SHOWN]}`) }}>Show {present.length - shown.length} more</Button>
          </div>
        )}
        {allDone && <p className="border-t border-line py-3 text-[14px] font-medium text-ink">That&apos;s all of them. We&apos;ll ask when new ones come up.</p>}
      </div>
      <p aria-live="polite" className="sr-only">{said}</p>
    </section>
  )
}
