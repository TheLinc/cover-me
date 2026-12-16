import { useEffect, useState } from 'react'
import { isAnswersNewsSeen, isPrivacyNewsPending, isSidePanelNewsPending } from '../../lib/storage'
import AnswersNews from './AnswersNews'
import PrivacyNews from './PrivacyNews'
import SidePanelNews from './SidePanelNews'

type Card = 'privacy' | 'sidePanel' | 'answers'

// One card at a time, with the next one peeking out beneath, so the page drops by one card, not all of them (#462).
export default function NewsStack({ hosted }: { hosted: boolean }) {
  const [cards, setCards] = useState<Card[]>([])

  useEffect(() => {
    void Promise.all([isPrivacyNewsPending(), isSidePanelNewsPending(), isAnswersNewsSeen()]).then(([privacy, sidePanel, answersSeen]) => {
      setCards([...(privacy ? ['privacy' as const] : []), ...(sidePanel ? ['sidePanel' as const] : []), ...(answersSeen ? [] : ['answers' as const])])
    })
  }, [])

  const shown = hosted ? cards : cards.filter((c) => c !== 'privacy')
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
          : <AnswersNews key="answers" onDismiss={() => dismiss('answers')} />}
      {shown.length > 1 && <p className="sr-only">{shown.length - 1} more notice after this one</p>}
    </div>
  )
}
