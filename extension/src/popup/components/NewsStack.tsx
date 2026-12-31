import { useEffect, useState } from 'react'
import { isAnswersNewsSeen, isPostingNewsPending, isPrivacyNewsPending, isResumesNewsPending, isSidePanelNewsPending, markPostingNewsSeen, markPrivacyNewsSeen } from '../../lib/storage'
import AnswersNews from './AnswersNews'
import BringAnswersNews, { useBringOffer } from './BringAnswersNews'
import PrivacyNews from './PrivacyNews'
import ResumesNews from './ResumesNews'
import SidePanelNews from './SidePanelNews'

type Card = 'bring' | 'privacy' | 'posting' | 'sidePanel' | 'resumes' | 'answers'

// One card at a time, with the next one peeking out beneath, so the page drops by one card, not all of them (#462).
export default function NewsStack({ hosted, resumeCount, onAddResume }: { hosted: boolean; resumeCount: number; onAddResume: () => void }) {
  const [cards, setCards] = useState<Card[]>([])
  const bring = useBringOffer()

  useEffect(() => {
    void Promise.all([isPrivacyNewsPending(), isPostingNewsPending(), isSidePanelNewsPending(), isResumesNewsPending(), isAnswersNewsSeen()]).then(([privacy, posting, sidePanel, resumes, answersSeen]) => {
      setCards([...(privacy ? ['privacy' as const] : []), ...(posting ? ['posting' as const] : []), ...(sidePanel ? ['sidePanel' as const] : []), ...(resumes ? ['resumes' as const] : []), ...(answersSeen ? [] : ['answers' as const])])
    })
  }, [])

  const shown = [...(bring && hosted ? ['bring' as const] : []), ...cards].filter((c) => ((c !== 'privacy' && c !== 'posting') || hosted) && (c !== 'resumes' || resumeCount === 1))
  if (!shown.length) return null

  // The closed card's buttons unmount, so keyboard focus goes to the next card's ×, or the page's first other control, not <body> (#242).
  function dismiss(card: Card) {
    setCards((cs) => cs.filter((c) => c !== card))
    requestAnimationFrame(() => {
      const next = document.querySelector<HTMLElement>('.news-stack .news-dismiss')
      if (next) return next.focus()
      const controls = document.querySelectorAll<HTMLElement>('.page button, .page a[href], .page input')
      Array.from(controls).find((el) => !el.closest('.news-stack'))?.focus()
    })
  }

  return (
    <div className={`news-stack${shown.length > 1 ? ' news-stack-more' : ''}`}>
      {bring && shown[0] === 'bring'
        ? <BringAnswersNews key="bring" offer={bring} onDone={() => dismiss('bring')} />
        : shown[0] === 'privacy'
          ? <PrivacyNews key="privacy" text="We now count copies, downloads and edits, never what you wrote." onDismiss={() => { void markPrivacyNewsSeen(); dismiss('privacy') }} />
          : shown[0] === 'posting'
            ? <PrivacyNews key="posting" text="When you make a letter or resume, we now save the job description to your account, encrypted. Reread it on your dashboard." onDismiss={() => { void markPostingNewsSeen(); dismiss('posting') }} />
            : shown[0] === 'sidePanel'
              ? <SidePanelNews key="sidePanel" onDismiss={() => dismiss('sidePanel')} />
              : shown[0] === 'resumes'
                ? <ResumesNews key="resumes" onAdd={onAddResume} onDismiss={() => dismiss('resumes')} />
                : <AnswersNews key="answers" onDismiss={() => dismiss('answers')} />}
      {shown.length > 1 && <p className="sr-only">{shown.length - 1} more {shown.length > 2 ? 'notices' : 'notice'} after this one</p>}
    </div>
  )
}
