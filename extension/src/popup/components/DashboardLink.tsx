import { useState, type ReactNode } from 'react'
import { websiteUrl } from '../../lib/auth'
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
        void websiteUrl(path).then((url) => chrome.tabs.create({ url })).finally(() => setOpening(false))
      }}
    >
      {children}
    </a>
  )
}
