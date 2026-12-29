'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { findAnswer, type Answer, type Change, type Job } from '@/lib/experience'
import { cn } from '@/lib/utils'
import { SkillForm } from './SkillForm'

const CARD = 'flex min-w-0 rounded-3xl border p-5 [overflow-wrap:anywhere] sm:px-7 sm:py-6'
const QUESTION = 'text-[20px] font-semibold leading-snug tracking-[-0.02em] text-ink outline-none sm:text-[22px]'

export function AskedSkills({ asked, answers, jobs, saving, save, onFocus }: {
  asked: string[]
  answers: Answer[]
  jobs: Job[]
  saving: boolean
  save: (change: Change) => Promise<boolean>
  onFocus: (key: string) => void
}) {
  const [seen, setSeen] = useState(asked)
  const [where, setWhere] = useState<string | null>(null)
  const [said, setSaid] = useState('')
  const back = asked.filter((s) => !seen.includes(s))
  if (back.length) setSeen([...back, ...seen])
  if (where && !findAnswer(answers, where)?.have) setWhere(null)
  const done = seen.filter((s) => !asked.includes(s)).length
  const skill = asked[0]

  function next(message: string) {
    setWhere(null)
    setSaid(message)
    onFocus('question')
  }

  const later = () => { if (!saving) next('') }

  async function yes() {
    if (!(await save({ type: 'answer', skill, have: true }))) return
    if (jobs.length) setWhere(skill)
    else next(`${skill} is added.`)
  }

  function offerUndo(skill: string) {
    toast(`We won't ask about ${skill} again.`, {
      duration: 10_000,
      action: { label: 'Undo', onClick: async () => { if (await save({ type: 'forget', skill, have: false })) onFocus('question'); else offerUndo(skill) } },
    })
  }

  async function no() {
    if (!(await save({ type: 'answer', skill, have: false }))) return
    offerUndo(skill)
    next('')
  }

  if (!where && !skill && !done) return null

  return (
    <section aria-label="Jobs keep asking for this">
      {where ? (
        <div className={cn(CARD, 'flex-col gap-1 border-brand bg-surface shadow-[0_18px_40px_-20px_rgba(79,70,229,0.5)]')} onKeyDown={(e) => { if (e.key === 'Escape') later() }}>
          <p className="text-[13px] font-medium text-brand-ink">{where} is added</p>
          <SkillForm
            key={where}
            skill={where}
            jobs={jobs}
            answers={answers}
            saving={saving}
            closeLabel="Not now"
            questionClass={QUESTION}
            hint="Pick any that fit. You can do this later."
            onClose={later}
            onSave={async (change) => { if (await save(change)) next(`Saved ${where}.`) }}
          />
        </div>
      ) : (
        <div className={cn(CARD, 'flex-col gap-5 border-[#D5D4FB] bg-gradient-to-b from-brand-tint to-[#E6E6FE] shadow-[inset_0_1px_0_#fff,0_14px_30px_-20px_rgba(79,70,229,0.5)] sm:flex-row sm:items-center sm:justify-between')}>
          {skill ? (
            <>
              <div className="flex min-w-0 flex-col gap-1">
                <p className="text-[13px] text-brand-ink">Jobs keep asking for this · {done + 1} of {done + asked.length}</p>
                <h2 tabIndex={-1} data-key="question" className={QUESTION}>Do you have experience with {skill}?</h2>
              </div>
              <div className="flex shrink-0 gap-2.5">
                <Button variant="outline" aria-disabled={saving} className="flex-1 px-6 aria-disabled:opacity-50" onClick={no}>No</Button>
                <Button aria-disabled={saving} className="flex-1 bg-ink px-7 shadow-none hover:bg-brand-ink aria-disabled:opacity-50" onClick={yes}>Yes</Button>
              </div>
            </>
          ) : (
            <h2 tabIndex={-1} data-key="question" className={cn(QUESTION, 'text-[17px] sm:text-[17px]')}>That&apos;s all of them. We&apos;ll ask when new ones come up.</h2>
          )}
        </div>
      )}
      <p aria-live="polite" className="sr-only">{said}</p>
    </section>
  )
}
