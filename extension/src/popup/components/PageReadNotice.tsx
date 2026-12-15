import { useEffect, useRef, useState } from 'react'
import { SUPABASE_URL, WEB_URL } from '../../lib/config'
import { getPageReadChoice, isPageReadNoticeSnoozed, setPageReadChoice, snoozePageReadNotice, watchPageReadChoice } from '../../lib/storage'

// Chrome Web Store policy asks for disclosure and an action that agrees before
// user data is handled, and the page copy is sent in every mode, BYOK included (#29).
export default function PageReadNotice({ prominent = false }: { prominent?: boolean }) {
  const [show, setShow] = useState(false)
  const [answer, setAnswer] = useState<'allowed' | 'later' | null>(null)
  const [expanded, setExpanded] = useState(false)
  const ref = useRef<HTMLElement>(null)
  const status = useRef<HTMLParagraphElement>(null)
  const answered = useRef(false)

  useEffect(() => {
    if (!SUPABASE_URL) return
    Promise.all([getPageReadChoice(), isPageReadNoticeSnoozed()]).then(([choice, snoozed]) => setShow(choice === undefined && !snoozed))
    return watchPageReadChoice((choice) => {
      if (choice === undefined) return
      setShow(false)
      setAnswer((given) => given && (choice ? 'allowed' : null))
    })
  }, [])

  useEffect(() => {
    if (!answered.current) return
    answered.current = false
    status.current?.focus()
  }, [answer])

  const shield = (
    <svg className="page-read-shield" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  )

  if (!show) {
    if (!prominent || !answer) return null
    return (
      <section className={`page-read-ask page-read-ask-${answer}`}>
        <div ref={status} tabIndex={-1} role="status" className="page-read-ask-head page-read-ask-done">
          {answer === 'allowed' ? (
            <svg className="page-read-shield" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          ) : shield}
          <div>
            <p className="page-read-ask-title">{answer === 'allowed' ? 'Job pages are read on Cover Me’s server.' : 'Job pages are read on your device for now.'}</p>
            <p className="page-read-ask-sub">{answer === 'allowed' ? 'You can turn this off in Settings.' : 'Cover Me will ask again later. You can also turn this on in Settings.'}</p>
          </div>
        </div>
      </section>
    )
  }

  function close(save: () => Promise<void>, given: 'allowed' | 'later') {
    const self = ref.current
    setShow(false)
    setAnswer(given)
    answered.current = prominent
    void save()
    if (prominent) return
    // Its buttons are about to unmount, so hand keyboard focus to the control above it, not <body> (#459).
    const controls = Array.from(document.querySelectorAll<HTMLElement>('.page button, .page a[href], .page input'))
    const above = controls.slice(0, controls.findIndex((el) => self?.contains(el))).filter((el) => !el.closest('details:not([open])'))
    above.pop()?.focus()
  }

  const details = (
    <div id="page-read-ask-details" className="page-read-ask-details">
      {!prominent && <p>Pages are deleted right after reading and never linked to your account.</p>}
      <p>
        When you click Generate or Tailor, or ask for an answer, the page and its URL go to Cover Me's server, which pulls out the job
        title, company and description, then deletes the page. Most scripts, form fields and images are removed
        first. The rest is sent, even parts not on screen, and can include your name. This is the same whether you
        use a Cover Me account or your own API key.
      </p>
      <p>
        Until you allow it, postings are read on your device only, and a fix for a changed job site waits for the
        next extension update. You can change this in Settings.{' '}
        <a className="text-link" href={`${WEB_URL}/privacy`} target="_blank" rel="noreferrer">Privacy policy</a>
      </p>
    </div>
  )
  const more = (
    <button className="page-read-ask-more" aria-expanded={expanded} aria-controls="page-read-ask-details" onClick={() => setExpanded(!expanded)}>
      {expanded ? 'Less' : 'Details'}
    </button>
  )
  const allow = () => close(() => setPageReadChoice(true), 'allowed')
  const later = () => close(snoozePageReadNotice, 'later')

  if (!prominent) {
    return (
      <div className="page-read-bar-slot">
        <section ref={ref} className="page-read-bar" aria-labelledby="page-read-ask-title">
          <div className="page-read-bar-row">
            {shield}
            <p className="page-read-bar-text">
              <span id="page-read-ask-title">Read job pages on our server for more accurate details?</span> {more}
            </p>
            <button className="btn btn-primary btn-sm" onClick={allow}>Allow</button>
            <button className="page-read-bar-close" aria-label="Not now" title="Not now" onClick={later}>
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </button>
          </div>
          <div className={`page-read-bar-more${expanded ? ' open' : ''}`}>{details}</div>
        </section>
      </div>
    )
  }

  return (
    <section ref={ref} className="page-read-ask" aria-labelledby="page-read-ask-title">
      <div className="page-read-ask-head">
        {shield}
        <div>
          <p id="page-read-ask-title" className="page-read-ask-title">Allow Cover Me to read job pages on its server for more accurate job details?</p>
          <p className="page-read-ask-sub">Pages are deleted right after reading and never linked to your account.</p>
        </div>
      </div>
      <div className="page-read-ask-actions">
        <button className="btn btn-primary btn-sm" onClick={allow}>Allow</button>
        <button className="btn btn-ghost btn-sm" onClick={later}>Not now</button>
        {more}
      </div>
      {expanded && details}
    </section>
  )
}
