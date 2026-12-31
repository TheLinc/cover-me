import { useEffect, useState } from 'react'
import { bringAnswers, bringOffer } from '../../lib/answers-sync'

export function useBringOffer(): number {
  const [count, setCount] = useState(0)
  useEffect(() => {
    const load = () => void bringOffer().then(setCount)
    const onChange = (changes: Record<string, unknown>, area: string) => {
      if (area === 'local' && ['savedAnswers', 'settings', 'session'].some((k) => k in changes)) load()
    }
    load()
    chrome.storage.onChanged.addListener(onChange)
    return () => chrome.storage.onChanged.removeListener(onChange)
  }, [])
  return count
}

export default function BringAnswersNews({ count, onDone }: { count: number; onDone: () => void }) {
  async function answer(yes: boolean) {
    await bringAnswers(yes)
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
          Bring your {count === 1 ? 'saved answer' : `${count} saved answers`} to your account?
        </p>
        <p>You gave {count === 1 ? 'it' : 'them'} on this computer. Your account keeps {count === 1 ? 'it' : 'them'} for the website and your other computers.</p>
        <div className="news-card-actions">
          <button type="button" className="btn btn-primary btn-sm" onClick={() => void answer(true)}>Yes, bring {count === 1 ? 'it' : 'them'}</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => void answer(false)}>No</button>
        </div>
      </div>
    </section>
  )
}
