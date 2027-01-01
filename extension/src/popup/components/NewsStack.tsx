import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import type { Question } from '../../lib/check-in'
import { jobKey } from '../../lib/history'
import { isAnswersNewsSeen, isPostingNewsPending, isPrivacyNewsPending, isResumesNewsPending, isSidePanelNewsPending, markPostingNewsSeen, markPrivacyNewsSeen } from '../../lib/storage'
import type { CheckInState } from '../useCheckIn'
import { useSmoothHeight } from '../useSmoothHeight'
import AnswersNews from './AnswersNews'
import CheckIn from './CheckIn'
import PrivacyNews from './PrivacyNews'
import ResumesNews from './ResumesNews'
import SidePanelNews from './SidePanelNews'
import { Reveal } from './TemplatePicker'

type Card = 'privacy' | 'posting' | 'sidePanel' | 'resumes' | 'answers'

// One card at a time, with the next one peeking out beneath, so the page drops by one card, not all of them (#462).
export default function NewsStack({ hosted, resumeCount, checkIn, asksHere, onAddResume }: { hosted: boolean; resumeCount: number; checkIn: CheckInState; asksHere: boolean; onAddResume: () => void }) {
  const [cards, setCards] = useState<Card[]>([])
  const question = asksHere ? checkIn.question : null
  // What the card last said stays on it while it shrinks away (#540).
  const last = useRef<{ question: Question; checkIn: CheckInState } | null>(null)
  if (question) last.current = { question, checkIn }
  const asked = last.current
  const askedCard = useSmoothHeight<HTMLDivElement>()

  useEffect(() => {
    void Promise.all([isPrivacyNewsPending(), isPostingNewsPending(), isSidePanelNewsPending(), isResumesNewsPending(), isAnswersNewsSeen()]).then(([privacy, posting, sidePanel, resumes, answersSeen]) => {
      setCards([...(privacy ? ['privacy' as const] : []), ...(posting ? ['posting' as const] : []), ...(sidePanel ? ['sidePanel' as const] : []), ...(resumes ? ['resumes' as const] : []), ...(answersSeen ? [] : ['answers' as const])])
    })
  }, [])

  const news = cards.filter((c) => ((c !== 'privacy' && c !== 'posting') || hosted) && (c !== 'resumes' || resumeCount === 1))

  // The closed card's buttons unmount, so keyboard focus goes to the next card's ×, or the page's first other control, not <body> (#242).
  function dismiss(card: Card | 'checkIn') {
    flushSync(() => {
      if (card === 'checkIn') checkIn.close()
      else setCards((cs) => cs.filter((c) => c !== card))
    })
    const next = document.querySelector<HTMLElement>('.news-stack .news-dismiss:not([inert] *)')
    if (next) return next.focus()
    const controls = document.querySelectorAll<HTMLElement>('.page button, .page a[href], .page input')
    Array.from(controls).find((el) => !el.closest('.news-stack, [inert]'))?.focus()
  }

  const more = (behind: number) => behind > 0 && <p className="sr-only">{behind} more {behind > 1 ? 'notices' : 'notice'} after this one</p>
  const stack = (behind: number) => `news-stack${behind > 0 ? ' news-stack-more' : ''}`

  return (
    <>
      <Reveal shown={!!question}>
        {asked && (
          <div ref={askedCard} className={stack(news.length)}>
            <CheckIn key={`${asked.question.kind} ${asked.question.account} ${jobKey(asked.question.job)}`} question={asked.question} checkIn={asked.checkIn} onDismiss={() => dismiss('checkIn')} />
            {more(news.length)}
          </div>
        )}
      </Reveal>
      <Reveal shown={!question}>
        {news.length > 0 && (
          <div className={stack(news.length - 1)}>
            {news[0] === 'privacy'
              ? <PrivacyNews key="privacy" text="We now count copies, downloads and edits, never what you wrote." onDismiss={() => { void markPrivacyNewsSeen(); dismiss('privacy') }} />
              : news[0] === 'posting'
                ? <PrivacyNews key="posting" text="When you make a letter or resume, we now save the job description to your account, encrypted. Reread it on your dashboard." onDismiss={() => { void markPostingNewsSeen(); dismiss('posting') }} />
                : news[0] === 'sidePanel'
                  ? <SidePanelNews key="sidePanel" onDismiss={() => dismiss('sidePanel')} />
                  : news[0] === 'resumes'
                    ? <ResumesNews key="resumes" onAdd={onAddResume} onDismiss={() => dismiss('resumes')} />
                    : <AnswersNews key="answers" onDismiss={() => dismiss('answers')} />}
            {more(news.length - 1)}
          </div>
        )}
      </Reveal>
    </>
  )
}
