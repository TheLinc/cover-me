import type { ReactNode } from 'react'
import { websiteUrl } from '../../lib/auth'
import { WEB_URL } from '../../lib/config'

export default function DashboardLink({ path, className, children }: { path: string; className: string; children: ReactNode }) {
  return (
    <a
      className={className}
      href={`${WEB_URL}${path}`}
      target="_blank"
      rel="noreferrer"
      onClick={(e) => {
        e.preventDefault()
        void websiteUrl(path).then((url) => chrome.tabs.create({ url }))
      }}
    >
      {children}
    </a>
  )
}
