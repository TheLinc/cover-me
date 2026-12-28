import { useEffect, useState } from 'react'
import { SUPABASE_URL, WEB_URL } from '../../lib/config'
import { getPageReadChoice, setPageReadChoice, watchPageReadChoice } from '../../lib/storage'
import { ChevronIcon, RowIcon } from './icons'

const OPEN_KEY = 'pageReadSettingOpen'

export default function PageReadSetting() {
  const [agreed, setAgreed] = useState<boolean | null>(null)
  const [startOpen, setStartOpen] = useState(true)

  useEffect(() => {
    Promise.all([getPageReadChoice(), chrome.storage.local.get(OPEN_KEY)]).then(([choice, { [OPEN_KEY]: open }]) => {
      setAgreed(choice === true)
      setStartOpen(typeof open === 'boolean' ? open : choice !== true)
    })
    return watchPageReadChoice((choice) => setAgreed(choice === true))
  }, [])

  // Without a backend the page copy has nowhere to go, so there's no choice to offer (#29).
  if (!SUPABASE_URL || agreed === null) return null

  return (
    <section className="page-read-setting" aria-labelledby="page-read-setting-title">
      <details className="setting-details" open={startOpen}>
      <summary className="setting-summary" onClick={(e) => { void chrome.storage.local.set({ [OPEN_KEY]: !(e.currentTarget.parentElement as HTMLDetailsElement).open }) }}>
        <RowIcon name="shield" />
        <h2 id="page-read-setting-title" className="page-read-setting-title">Where job pages are read</h2>
        <span className="setting-state">{agreed ? 'Cover Me’s server' : 'Your device'}</span>
        <ChevronIcon />
      </summary>
      <div className="setting-body">
      <label className="switch-row">
        <span className="switch-text">
          <span className="switch-label">Read on Cover Me's server</span>
          <span className="switch-sub">{agreed ? 'Fixes for job sites reach you without an extension update.' : "Pages are read on your device only. Fixes for job sites wait for the next extension update."}</span>
        </span>
        <input type="checkbox" role="switch" className="switch" checked={agreed} onChange={(e) => { setAgreed(e.target.checked); void setPageReadChoice(e.target.checked) }} />
      </label>
      <p className="switch-sent-head">When it's on</p>
      <ul className="switch-sent">
        <li>The server deletes its copy of the page once it's read.</li>
        <li>Cover Me sends the job page's address and a copy of the page, with most scripts, form fields and images removed.</li>
        <li>The copy can include parts not on screen, like your name if you're signed in to the site. <a className="text-link" href={`${WEB_URL}/privacy`} target="_blank" rel="noreferrer">Privacy policy</a></li>
      </ul>
      </div>
      </details>
    </section>
  )
}
