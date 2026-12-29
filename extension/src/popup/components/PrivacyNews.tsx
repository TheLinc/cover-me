import { WEB_URL } from '../../lib/config'

const POLICY_URL = `${WEB_URL}/privacy?utm_source=extension#data-collected`

export default function PrivacyNews({ text, onDismiss }: { text: string; onDismiss: () => void }) {
  return (
    <section className="news-card" aria-labelledby="privacy-news-title">
      <span className="news-icon" aria-hidden="true">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
      </span>
      <div className="news-card-text">
        <p id="privacy-news-title" className="news-card-title">Privacy policy update</p>
        <p>
          {text}{' '}
          <a className="text-link" href={POLICY_URL} target="_blank" rel="noreferrer">Read the policy</a>
        </p>
      </div>
      <button className="news-dismiss" aria-label="Dismiss" onClick={onDismiss}>
        <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
          <path d="M4 4l8 8M12 4l-8 8" />
        </svg>
      </button>
    </section>
  )
}
