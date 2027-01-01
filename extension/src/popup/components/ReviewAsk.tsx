import { useEffect, useRef, useState } from 'react'
import { recordRatingAsk } from '../../lib/auth'
import { WEB_URL } from '../../lib/config'
import { countShowingWhenSeen, nextShowing, type ReviewAsk as Asked } from '../../lib/review-ask'
import { getGenerationCount, getHistory, getReviewAsk, getTailoredHistory, saveReviewAsk } from '../../lib/storage'
import { StarIcon } from './icons'

const RATE_URL = 'https://chromewebstore.google.com/detail/bpbnopjgjbimdjjdolhkgimllbgamgpi/reviews'

function tagged(url: string, campaign: 'card' | 'settings') {
  return `${url}?${new URLSearchParams({ utm_source: 'extension', utm_medium: 'rating-ask', utm_campaign: campaign })}`
}

// One write and no read first: the popup closes as soon as the store tab opens (#96).
function endReviewAsk() {
  void saveReviewAsk({ shown: 0, atCount: 0, done: true })
}

export default function ReviewAsk({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLElement>(null)
  const [showing, setShowing] = useState<Asked | null>(null)
  const seen = useRef(() => {})

  useEffect(() => {
    void Promise.all([getGenerationCount(), getHistory(), getTailoredHistory(), getReviewAsk()])
      .then(([gen, letters, resumes, ask]) => setShowing(nextShowing(gen, [...letters, ...resumes], ask, Date.now())))
  }, [])

  useEffect(() => {
    if (!showing) return
    const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches
    ref.current?.scrollIntoView({ block: 'nearest', behavior: smooth ? 'smooth' : 'auto' })
    const counter = countShowingWhenSeen(() => {
      void saveReviewAsk(showing)
      void recordRatingAsk('shown')
    })
    seen.current = counter.now
    return counter.cancel
  }, [showing])

  if (!showing) return null

  function close() {
    seen.current()
    onClose()
  }

  return (
    <section ref={ref} className="review-ask" aria-labelledby="review-ask-title">
      <p id="review-ask-title" className="review-ask-title">Is Cover Me saving you time?</p>
      <p>A rating on the Chrome Web Store helps other job seekers find it.</p>
      <div className="review-ask-actions">
        <a className="btn btn-primary btn-sm" href={tagged(RATE_URL, 'card')} target="_blank" rel="noreferrer" onClick={() => { endReviewAsk(); void recordRatingAsk('rate'); onClose() }}><StarIcon />Rate Cover Me</a>
        <a className="btn btn-ghost btn-sm" href={tagged(`${WEB_URL}/support`, 'card')} target="_blank" rel="noreferrer" onClick={() => { void recordRatingAsk('feedback'); close() }}>Send feedback</a>
        <button
          className="review-ask-dismiss"
          onClick={() => {
            // Removing the card would otherwise drop keyboard focus to <body> (#266).
            const card = ref.current!
            const controls = 'button, a[href], textarea, input'
            const near = [card.nextElementSibling, card.previousElementSibling].flatMap((el) => [...el?.querySelectorAll<HTMLElement>(controls) ?? []]).find((el) => !el.closest('[inert]'))
              ?? [...document.querySelectorAll<HTMLElement>(controls)].find((el) => !card.contains(el) && card.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)
            near?.focus()
            void recordRatingAsk('dismiss')
            close()
          }}
        >
          Not now
        </button>
      </div>
    </section>
  )
}

export function ReviewLinksSetting() {
  return (
    <nav className="settings-foot" aria-label="Cover Me links">
      <a className="text-button" href={tagged(RATE_URL, 'settings')} target="_blank" rel="noreferrer" onClick={endReviewAsk}><StarIcon />Rate Cover Me</a>
      <a className="text-button" href="https://github.com/TheLinc/cover-me" target="_blank" rel="noreferrer" title="Star Cover Me on GitHub">GitHub</a>
      <a className="text-button" href={tagged(`${WEB_URL}/support`, 'settings')} target="_blank" rel="noreferrer">Feedback</a>
    </nav>
  )
}
