import { MAX_RESUMES, markResumesNewsSeen } from '../../lib/storage'

export default function ResumesNews({ onAdd, onDismiss }: { onAdd: () => void; onDismiss: () => void }) {
  return (
    <section className="news-card" aria-labelledby="resumes-news-title">
      <span className="news-icon" aria-hidden="true">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="8" y="8" width="13" height="13" rx="2" />
          <path d="M16 8V5a2 2 0 00-2-2H5a2 2 0 00-2 2v9a2 2 0 002 2h3" />
        </svg>
      </span>
      <div className="news-card-text">
        <p id="resumes-news-title" className="news-card-title">New: keep up to {MAX_RESUMES} resumes</p>
        <p>
          Save one for each kind of job, then switch between them on this page.{' '}
          <button type="button" className="upload-link" onClick={() => { void markResumesNewsSeen(); onAdd() }}>Add a resume</button>
        </p>
      </div>
      <button className="news-dismiss" aria-label="Dismiss" onClick={() => { void markResumesNewsSeen(); onDismiss() }}>
        <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
          <path d="M4 4l8 8M12 4l-8 8" />
        </svg>
      </button>
    </section>
  )
}
