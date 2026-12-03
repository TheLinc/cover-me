import { useEffect, useState } from 'react'
import { WEB_URL } from '../../lib/config'
import { isAnswersNewsSeen, markAnswersNewsSeen } from '../../lib/storage'

// Answers to application questions (#232), announced under the Generate page's
// header until the user closes it. The link opens the homepage's demo of the
// right-click flow; utm_source=extension is how site analytics sees these
// visits (no click tracking here, as with What's new).
const DEMO_URL = `${WEB_URL}/?utm_source=extension#answers`

// A dismissed card's buttons unmount, so hand keyboard focus to the page's first control, not <body> (#242).
export function focusPastNews() {
  const controls = document.querySelectorAll<HTMLElement>('.page button, .page a[href], .page input')
  Array.from(controls).find((el) => !el.closest('.news-card'))?.focus()
}

export default function AnswersNews() {
  const [show, setShow] = useState(false)

  useEffect(() => {
    void isAnswersNewsSeen().then((seen) => setShow(!seen))
  }, [])

  if (!show) return null

  function dismiss() {
    setShow(false)
    void markAnswersNewsSeen()
    focusPastNews()
  }

  return (
    <section className="news-card" aria-labelledby="answers-news-title">
      <span className="news-icon" aria-hidden="true">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
        </svg>
      </span>
      <div className="news-card-text">
        <p id="answers-news-title" className="news-card-title">New: answers to application questions</p>
        <p>
          Right-click a question's box and choose Cover Me's "write an answer".{' '}
          <a className="text-link" href={DEMO_URL} target="_blank" rel="noreferrer">See how</a>
        </p>
      </div>
      <button className="news-dismiss" aria-label="Dismiss" onClick={dismiss}>
        <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
          <path d="M4 4l8 8M12 4l-8 8" />
        </svg>
      </button>
    </section>
  )
}
