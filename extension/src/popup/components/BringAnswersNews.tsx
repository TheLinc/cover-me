import { useEffect, useState } from 'react'
import { bringAnswers, bringOffer } from '../../lib/answers-sync'
import { getSession } from '../../lib/storage'
import { andList } from './GapChips'

type Offer = { owner: string; skills: string[]; email: string }

export function useBringOffer(): Offer | null {
  const [offer, setOffer] = useState<Offer | null>(null)
  useEffect(() => {
    let latest = 0
    const load = () => {
      const n = ++latest
      void Promise.all([bringOffer(), getSession()]).then(([o, s]) => { if (n === latest) setOffer(o && { ...o, email: s?.user.email ?? '' }) })
    }
    const onChange = (changes: Record<string, unknown>, area: string) => {
      if (area === 'local' && ['savedAnswers', 'settings', 'session'].some((k) => k in changes)) load()
    }
    load()
    chrome.storage.onChanged.addListener(onChange)
    return () => chrome.storage.onChanged.removeListener(onChange)
  }, [])
  return offer
}

export default function BringAnswersNews({ offer, onDone }: { offer: Offer; onDone: () => void }) {
  const { owner, skills, email } = offer
  const one = skills.length === 1

  async function answer(yes: boolean) {
    await bringAnswers(owner, yes)
    if (yes) void chrome.runtime.sendMessage({ type: 'SYNC_ANSWERS' }).catch(() => {})
    onDone()
  }

  return (
    <section className="news-card" aria-labelledby="bring-answers-title">
      <span className="news-icon" aria-hidden="true">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3v12M7 10l5 5 5-5M5 21h14" />
        </svg>
      </span>
      <div className="news-card-text">
        <p id="bring-answers-title" className="news-card-title">
          Save {one ? "what you've told us" : `${skills.length} things you've told us`} to your account?
        </p>
        <p>Saving adds {andList(skills, 2)} to {email ? `the account ${email}` : 'your account'}, so the website shows {one ? 'it' : 'them'} too.</p>
        <div className="news-card-actions">
          <button type="button" className="btn btn-primary btn-sm" onClick={() => void answer(true)}>Yes, save {one ? 'it' : 'them'}</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => void answer(false)}>No, keep {one ? 'it' : 'them'} here</button>
        </div>
      </div>
    </section>
  )
}
