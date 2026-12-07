import { useState, type ReactNode } from 'react'
import { WEB_URL } from '../../lib/config'

export default function DashboardLink({ path, className, children }: { path: string; className: string; children: ReactNode }) {
  const [opening, setOpening] = useState(false)
  return (
    <a
      className={className}
      href={`${WEB_URL}${path}`}
      target="_blank"
      rel="noreferrer"
      aria-busy={opening}
      onClick={(e) => {
        e.preventDefault()
        if (opening) return
        setOpening(true)
        // The worker opens the tab and hands it the token, since opening a tab closes this popup (#463).
        void chrome.runtime.sendMessage({ type: 'OPEN_WEBSITE', path }).finally(() => setOpening(false))
      }}
    >
      {children}
    </a>
  )
}
