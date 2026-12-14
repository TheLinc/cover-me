interface Props {
  waiting: 'letter' | 'tailor' | null
  nudge: number
  onPaste: () => void
}

export default function AccessCard({ waiting, nudge, onPaste }: Props) {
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
        <p className="access-how">Click the Cover Me icon at the top of Chrome to let it read this page. It reads only this tab, and sends nothing until you press Generate or Tailor.</p>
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
