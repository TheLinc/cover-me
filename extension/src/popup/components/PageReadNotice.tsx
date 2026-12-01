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

  if (!show) {
    if (!prominent || !answer) return null
    return (
      <p ref={status} tabIndex={-1} role="status" className="page-read-ask-done">
        {answer === 'allowed' ? 'Allowed. You can turn this off in Settings.' : 'Cover Me will ask again later. You can also turn this on in Settings.'}
      </p>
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
    above.pop()?.focus({ preventScroll: true })
  }

  return (
    <section ref={ref} className="page-read-ask" aria-labelledby="page-read-ask-title">
      <p id="page-read-ask-title" className="page-read-ask-title">Allow Cover Me to read job pages on its server for more accurate job details?</p>
      <p className="page-read-ask-sub">Pages are deleted right after reading and never linked to your account.</p>
      <div className="page-read-ask-actions">
        <button className={`btn btn-sm ${prominent ? 'btn-primary' : 'btn-secondary'}`} onClick={() => close(() => setPageReadChoice(true), 'allowed')}>Allow</button>
        <button className="btn btn-ghost btn-sm" onClick={() => close(snoozePageReadNotice, 'later')}>Not now</button>
        <button className="page-read-ask-more" aria-expanded={expanded} aria-controls="page-read-ask-details" onClick={() => setExpanded(!expanded)}>
          {expanded ? 'Less' : 'Details'}
        </button>
      </div>
      {expanded && (
        <div id="page-read-ask-details" className="page-read-ask-details">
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
      )}
    </section>
  )
}
