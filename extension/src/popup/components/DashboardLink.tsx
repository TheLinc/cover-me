import { useRef, type ReactNode } from 'react'
import { websiteUrl } from '../../lib/auth'
import { WEB_URL } from '../../lib/config'

export default function DashboardLink({ path, className, children }: { path: string; className: string; children: ReactNode }) {
  const opening = useRef(false)
  return (
    <a
      className={className}
      href={`${WEB_URL}${path}`}
      target="_blank"
      rel="noreferrer"
      onClick={(e) => {
        e.preventDefault()
        if (opening.current) return
        opening.current = true
        void websiteUrl(path).then((url) => chrome.tabs.create({ url })).finally(() => { opening.current = false })
      }}
    >
      {children}
    </a>
  )
}
