import logoIcon from '../../public/icon/48.png'
import UpdateReady from './UpdateReady'
import { WhatsNewLink } from './WhatsNew'

// null until the status is known, so opening the panel doesn't announce "Done" (#19).
export default function PanelBar({ status }: { status: string | null }) {
  return (
    <header className="popup-bar">
      <img src={logoIcon} width="20" height="20" alt="" className="logo-icon" />
      <span className="logo-text">Cover Me</span>
      <WhatsNewLink />
      {status !== null && (
        <span className="popup-status" role="status">
          {status === 'Done' && (
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          )}
          {status}
        </span>
      )}
      <UpdateReady />
      <button type="button" className="news-dismiss panel-close" aria-label="Close Cover Me" title="Close" onClick={() => window.close()}>
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
          <path d="M4 4l8 8M12 4l-8 8" />
        </svg>
      </button>
    </header>
  )
}
