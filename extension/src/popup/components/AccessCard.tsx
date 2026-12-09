interface Props {
  onlySite: boolean
  waiting: 'letter' | 'tailor' | null
  nudge: number
  canAskSite: boolean
  onAllowAll: () => void
  onOnlySite: () => void
  onPaste: () => void
}

export default function AccessCard({ onlySite, waiting, nudge, canAskSite, onAllowAll, onOnlySite, onPaste }: Props) {
  const how = !onlySite
    ? "Let Cover Me read job pages on every site, or just this one. It reads only the tab you're on, and sends nothing until you press Generate or Tailor."
    : canAskSite
      ? 'Click Allow at the top of Chrome, next to the Cover Me icon. You do this once per site.'
      : 'Click the Cover Me icon at the top of Chrome to let it read this page.'
  return (
    <>
      <section key={nudge} className={`posting-card access-card${nudge ? ' nudge' : ''}`} aria-labelledby="access-title">
        <div className="posting-kicker">This tab</div>
        <div className="posting-main">
          <span className="posting-logo" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          </span>
          <h2 className="posting-title access-title" id="access-title">Cover Me can&apos;t read this page yet</h2>
        </div>
        <p className="access-how">{how}</p>
        <div className="access-actions">
          <button type="button" className="btn btn-sm btn-soft" onClick={onAllowAll}>Allow all sites</button>
          {!onlySite && <button type="button" className="btn btn-sm btn-secondary" onClick={onOnlySite}>Only this site</button>}
        </div>
        <button type="button" className="btn btn-sm btn-ghost access-paste" onClick={onPaste}>Paste the job instead</button>
      </section>
      {waiting && (
        <p className="access-waiting" role="status">
          <span className="step-spinner" aria-hidden="true" />
          Your {waiting === 'letter' ? 'letter' : 'tailored resume'} starts as soon as Cover Me can read the page.
        </p>
      )}
    </>
  )
}
