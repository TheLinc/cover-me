import { useEffect, useRef } from 'react'
import type { Question, SentAnswer } from '../../lib/check-in'
import { knownCompany } from '../../lib/history'
import type { CheckInState } from '../useCheckIn'
import { useSmoothHeight } from '../useSmoothHeight'
import DashboardLink from './DashboardLink'
import { AnswerIcon, type AnswerIconName } from './icons'
import { CompanyLogo } from './PostingCard'

const WEEK = 7 * 24 * 60 * 60 * 1000
const day = (at: string | number) => new Date(at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })

const NO_MORE = "We won't ask about it again."

function wordsFor(q: Question, said: CheckInState['said']): { title: string; text: string } {
  const company = knownCompany(q.job.company) ? q.job.company : ''
  const title = q.job.title || 'This job'
  const job = company ? `${title} at ${company}` : title
  switch (said) {
    case null: return q.kind === 'applied'
      ? { title: 'Did you apply?', text: job }
      : { title: `Did ${company || 'they'} get back to you?`, text: title }
    case 'applied': return { title: 'Marked as applied', text: `Good luck! We'll ask in a week if ${company || 'they'} got back to you.` }
    case 'interview': return { title: 'You got an interview!', text: q.account ? `${job} is now in Interviewing.` : `${job}. ${NO_MORE}` }
    case 'rejected': return { title: q.account ? 'Closed as rejected' : 'Sorry to hear that', text: q.account ? job : `${job}. ${NO_MORE}` }
    case 'no_reply': return { title: q.account ? 'Closed as no reply' : 'Thanks', text: `${job}. ${NO_MORE}` }
    case 'no_reply_yet': return { title: 'Still waiting', text: `We'll ask once more about ${job} in a week.` }
    default: return { title: 'Already updated', text: `${job} was moved or deleted in your applications.` }
  }
}

interface Step { icon: AnswerIconName; name: string; when?: string; look?: 'done' | 'now' | 'good' | 'ended' }

function stepsFor(q: Question, said: CheckInState['said']): Step[] {
  const now = Date.now()
  const applied = q.kind === 'reply' || said === 'applied'
  const steps: Step[] = q.made ? [{ icon: 'check', name: q.made.what, when: day(q.made.at), look: 'done' }] : []
  steps.push(applied
    ? { icon: 'check', name: 'Applied', when: day(q.kind === 'reply' ? q.appliedAt : now), look: 'done' }
    : { icon: 'sent', name: 'Applied', look: 'now' })
  if (said === 'interview') steps.push({ icon: 'interview', name: 'Interview', when: day(now), look: 'good' })
  else if (said === 'rejected') steps.push({ icon: 'rejected', name: 'Rejected', when: day(now), look: 'ended' })
  else if (said === 'no_reply') steps.push({ icon: 'closed', name: 'No reply', when: day(now), look: 'ended' })
  else if (said === 'applied' || said === 'no_reply_yet') steps.push({ icon: said === 'applied' ? 'mail' : 'waiting', name: 'Reply', when: `We ask ${day(now + WEEK)}` })
  else if (q.kind === 'reply') {
    const weeks = Math.max(1, Math.floor((now - Date.parse(q.appliedAt)) / WEEK))
    steps.push({ icon: 'mail', name: 'Reply', when: `${weeks} ${weeks === 1 ? 'week' : 'weeks'} in`, look: 'now' })
  } else steps.push({ icon: 'mail', name: 'Reply' })
  return steps
}

export function DismissIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  )
}

export default function CheckIn({ question, checkIn, onDismiss }: { question: Question; checkIn: CheckInState; onDismiss: () => void }) {
  const { said, saving, failed, answer, undo, stop } = checkIn
  const card = useSmoothHeight<HTMLElement>()
  const words = useRef<HTMLDivElement>(null)
  const before = useRef({ question, said })
  useEffect(() => {
    if (before.current.question === question && before.current.said !== said) words.current?.closest<HTMLElement>('.check-in')?.focus()
    before.current = { question, said }
  }, [question, said])
  const { title, text } = wordsFor(question, said)
  const last = question.kind === 'reply' && question.last
  const choices: [string, SentAnswer, AnswerIconName][] = question.kind === 'applied'
    ? [['Yes', 'applied', 'check'], ['Not yet', 'not_yet', 'clock']]
    : [
        ['Interview', 'interview', 'interview'],
        ['Rejected', 'rejected', 'rejected'],
        last ? [question.account ? 'No, close it' : 'No reply', 'no_reply', 'closed'] : ['Not yet', 'no_reply_yet', 'waiting'],
      ]

  return (
    <section ref={card} tabIndex={-1} className="news-card check-in" aria-labelledby="check-in-title">
      <div className="check-in-head">
        <CompanyLogo className="posting-logo" logo={question.logo} name={knownCompany(question.job.company) ? question.job.company : question.job.title} />
        <div ref={words} role="status">
          <p key={title} id="check-in-title" className="check-in-title">{title}</p>
          <p key={text}>{text}</p>
        </div>
        <button
          className="news-dismiss"
          aria-label={said ? 'Dismiss' : 'Stop asking about this job'}
          title={said ? undefined : 'Stop asking about this job'}
          onClick={() => { if (said) onDismiss(); else void stop().then((stopped) => { if (stopped) onDismiss() }) }}
        >
          <DismissIcon />
        </button>
      </div>
      {said !== 'moved' && (
        <ol className="check-in-track">
          {stepsFor(question, said).map(({ icon, name, when, look = 'next' }) => (
            <li key={`${name}${look}`} className={`track-${look}`} aria-current={look === 'now' ? 'step' : undefined}>
              <span className="track-dot"><AnswerIcon name={icon} size={13} /></span>
              <b>{name}</b> {when}
            </li>
          ))}
        </ol>
      )}
      <div key={said ?? 'ask'} className={`check-in-answers just-shown${!said && question.kind === 'reply' ? ' check-in-reply' : ''}`}>
        {said ? (
          <>
            {said !== 'moved' && <button className="btn btn-answer" aria-disabled={saving} onClick={() => void undo()}><AnswerIcon name="undo" />Undo</button>}
            {question.account && <DashboardLink className="btn btn-answer" path="/dashboard/applications"><AnswerIcon name="board" />See my applications</DashboardLink>}
          </>
        ) : choices.map(([label, a, icon]) => (
          <button key={a} className={`btn ${a === 'applied' ? 'btn-primary' : `btn-answer answer-${icon}`}`} aria-disabled={saving} onClick={() => void answer(a).then((left) => { if (left && a === 'not_yet') onDismiss() })}>
            <AnswerIcon name={icon} />{label}
          </button>
        ))}
      </div>
      {failed && <p role="alert" className="check-in-failed">Couldn&apos;t {said ? 'undo' : 'save'} that. Try again.</p>}
    </section>
  )
}
