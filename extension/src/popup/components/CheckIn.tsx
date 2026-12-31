import { useEffect, useRef, useState } from 'react'
import { answerQuestion, nextQuestion, type Answer, type Question } from '../../lib/check-in'
import { jobKey, knownCompany } from '../../lib/history'
import type { JobData } from '../../types'

// Undefined means the page is still being read, so the question on screen stays (#540).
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

export default function CheckIn({ question, onDismiss }: { question: Question; onDismiss: () => void }) {
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  const [said, setSaid] = useState('')
  const close = useRef<HTMLButtonElement>(null)
  const { job, kind, account } = question
  const company = knownCompany(job.company) ? job.company : ''
  const last = kind === 'reply' && question.last

  async function answer(a: Answer, reply?: string) {
    setSaving(true)
    setFailed(false)
    try {
      await answerQuestion(question, a)
    } catch {
      setSaving(false)
      return setFailed(true)
    }
    if (!reply) return onDismiss()
    setSaid(reply)
    close.current?.focus()
  }

  const done = (line: string) => (account ? line : "Thanks, we won't ask about this job again.")
  const choices: [string, Answer, string?][] = kind === 'applied'
    ? [['Yes', 'applied', `Good luck! We'll ask in a week if ${company || 'they'} got back to you.`], ['Not yet', 'not_yet']]
    : [
        ['Interview', 'interview', done('Congratulations! We moved it to Interviewing on your board.')],
        ['Rejected', 'rejected', done('Sorry to hear that. We moved it to Closed on your board.')],
        last
          ? ['No reply', 'no_reply', done('Thanks. We moved it to Closed on your board.')]
          : ['No reply yet', 'no_reply_yet', "Thanks. We'll ask once more in a week."],
      ]

  return (
    <section className="news-card check-in" aria-labelledby="check-in-title">
      <div className="news-card-text">
        <p id="check-in-title" className="news-card-title">
          {kind === 'applied'
            ? `Did you apply to ${job.title || 'this job'}${company && ` at ${company}`}?`
            : `Did ${company || 'they'} get back to you?`}
        </p>
        {kind === 'reply' && !said && (
          <p>
            About {job.title || 'the job'}, applied {day(question.appliedAt)}.
            {last && (account ? ' No reply moves it to Closed.' : " We won't ask again after this.")}
          </p>
        )}
        <p role="status">{said}</p>
        {!said && (
          <div className="check-in-answers">
            {choices.map(([label, a, reply]) => (
              <button key={a} className="btn btn-secondary btn-sm" disabled={saving} onClick={() => void answer(a, reply)}>{label}</button>
            ))}
          </div>
        )}
        {failed && <p role="alert" className="check-in-failed">Couldn&apos;t save that. Try again.</p>}
      </div>
      <button
        ref={close}
        className="news-dismiss"
        aria-label={said ? 'Dismiss' : 'Stop asking about this job'}
        title={said ? undefined : 'Stop asking about this job'}
        onClick={() => (said ? onDismiss() : void answer('stop'))}
      >
        <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
          <path d="M4 4l8 8M12 4l-8 8" />
        </svg>
      </button>
    </section>
  )
}
