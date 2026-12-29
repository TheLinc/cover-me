import { useEffect, useState } from 'react'
import { isAnswersNewsSeen, isPrivacyNewsPending, isResumesNewsPending, isSidePanelNewsPending } from '../../lib/storage'
import AnswersNews from './AnswersNews'
import PrivacyNews from './PrivacyNews'
import ResumesNews from './ResumesNews'
import SidePanelNews from './SidePanelNews'

type Card = 'privacy' | 'sidePanel' | 'resumes' | 'answers'

// One card at a time, with the next one peeking out beneath, so the page drops by one card, not all of them (#462).
export default function NewsStack({ hosted, resumeCount, onAddResume }: { hosted: boolean; resumeCount: number; onAddResume: () => void }) {
  const [cards, setCards] = useState<Card[]>([])

  useEffect(() => {
    void Promise.all([isPrivacyNewsPending(), isSidePanelNewsPending(), isResumesNewsPending(), isAnswersNewsSeen()]).then(([privacy, sidePanel, resumes, answersSeen]) => {
      setCards([...(privacy ? ['privacy' as const] : []), ...(sidePanel ? ['sidePanel' as const] : []), ...(resumes ? ['resumes' as const] : []), ...(answersSeen ? [] : ['answers' as const])])
    })
  }, [])

  const shown = cards.filter((c) => (c !== 'privacy' || hosted) && (c !== 'resumes' || resumeCount === 1))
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
      {shown[0] === 'privacy'
        ? <PrivacyNews key="privacy" onDismiss={() => dismiss('privacy')} />
        : shown[0] === 'sidePanel'
          ? <SidePanelNews key="sidePanel" onDismiss={() => dismiss('sidePanel')} />
          : shown[0] === 'resumes'
            ? <ResumesNews key="resumes" onAdd={onAddResume} onDismiss={() => dismiss('resumes')} />
            : <AnswersNews key="answers" onDismiss={() => dismiss('answers')} />}
      {shown.length > 1 && <p className="sr-only">{shown.length - 1} more {shown.length > 2 ? 'notices' : 'notice'} after this one</p>}
    </div>
  )
}
