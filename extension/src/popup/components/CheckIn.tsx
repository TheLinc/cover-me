import { useEffect, useRef, useState } from 'react'
import { answerQuestion, nextQuestion, undoAnswer, type Question, type SentAnswer } from '../../lib/check-in'
import { jobKey, knownCompany } from '../../lib/history'
import type { JobData } from '../../types'
import DashboardLink from './DashboardLink'

// Undefined means no job is settled yet, so the question on screen stays (#540).
export function useCheckIn(page: JobData | null | undefined): [Question | null, () => void] {
  const [question, setQuestion] = useState<Question | null>(null)
  const key = page === undefined ? undefined : page && jobKey(page)
  useEffect(() => {
    if (page === undefined) return
    let current = true
    void nextQuestion(page).then((q) => { if (current) setQuestion(q) })
    return () => { current = false }
  }, [key])
  return [question, () => setQuestion(null)]
}

const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })

const NO_MORE = "We won't ask about this job again."

interface Said { title: string; text: string; undo?: SentAnswer }

const MOVED: Said = { title: 'Nothing changed', text: 'This job was already updated or deleted in your applications.' }

export default function CheckIn({ question, onDismiss }: { question: Question; onDismiss: () => void }) {
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  const [said, setSaid] = useState<Said | null>(null)
  const card = useRef<HTMLElement>(null)
  const { job, kind, account } = question
  const company = knownCompany(job.company) ? job.company : ''
  const last = kind === 'reply' && question.last
  const given = said?.undo

  async function run(save: () => Promise<boolean>, next: () => void) {
    setSaving(true)
    setFailed(false)
    try {
      if (await save()) next()
      else setSaid(MOVED)
      card.current?.focus()
    } catch {
      setFailed(true)
    }
    setSaving(false)
  }
  const answer = (a: SentAnswer, reply?: Said) =>
    run(() => answerQuestion(question, a), () => (reply ? setSaid({ ...reply, undo: a }) : onDismiss()))
  const undo = (a: SentAnswer) => run(() => undoAnswer(question, a), () => setSaid(null))

  const done = (moved: string, words: string) => (account
    ? { title: moved, text: words }
    : { title: words, text: NO_MORE })
  const choices: [string, SentAnswer, Said?][] = kind === 'applied'
    ? [['Yes', 'applied', { title: 'Marked as applied', text: `Good luck! We'll ask in a week if ${company || 'they'} got back to you.` }], ['Not yet', 'not_yet']]
    : [
        ['Interview', 'interview', done('Moved to Interviewing', 'Congratulations!')],
        ['Rejected', 'rejected', done('Closed as rejected', 'Sorry to hear that.')],
        last
          ? [account ? 'No reply, close the job' : 'No reply', 'no_reply', { title: account ? 'Closed as no reply' : 'Thanks', text: NO_MORE }]
          : ['No reply yet', 'no_reply_yet', { title: 'Still waiting', text: "We'll ask once more in a week." }],
      ]

  return (
    <section ref={card} tabIndex={-1} className="news-card check-in" aria-labelledby="check-in-title">
      <div className="news-card-text">
        <div role="status">
          <p id="check-in-title" className="news-card-title">
            {said?.title ?? (kind === 'applied'
              ? `Did you apply to ${job.title || 'this job'}${company && ` at ${company}`}?`
              : `Did ${company || 'they'} get back to you?`)}
          </p>
          {said && <p>{said.text}</p>}
        </div>
        {kind === 'reply' && !said && (
          <p>
            About {job.title || 'the job'}, applied {day(question.appliedAt)}.
            {last && !account && " We won't ask again after this."}
          </p>
        )}
        {said ? (
          <div className="check-in-after">
            {given && <button className="upload-link" disabled={saving} onClick={() => void undo(given)}>Undo</button>}
            {account && <DashboardLink className="upload-link" path="/dashboard/applications">Open your applications</DashboardLink>}
          </div>
        ) : (
          <div className="check-in-answers">
            {choices.map(([label, a, reply]) => (
              <button key={a} className="btn btn-secondary btn-sm" disabled={saving} onClick={() => void answer(a, reply)}>{label}</button>
            ))}
          </div>
        )}
        {failed && <p role="alert" className="check-in-failed">Couldn&apos;t {said ? 'undo' : 'save'} that. Try again.</p>}
      </div>
      <button
        className="news-dismiss"
        aria-label={said ? 'Dismiss' : 'Stop asking about this job'}
        title={said ? undefined : 'Stop asking about this job'}
        onClick={() => (said ? onDismiss() : void run(() => answerQuestion(question, 'stop'), onDismiss))}
      >
        <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
          <path d="M4 4l8 8M12 4l-8 8" />
        </svg>
      </button>
    </section>
  )
}
