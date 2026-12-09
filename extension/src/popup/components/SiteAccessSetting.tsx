import { useEffect, useState } from 'react'
import { ALL_SITES } from '../../lib/tab-access'
import { ChevronIcon } from './icons'

export default function SiteAccessSetting() {
  const [all, setAll] = useState<boolean | null>(null)

  useEffect(() => {
    const check = () => void chrome.permissions.contains({ origins: ALL_SITES }).then(setAll)
    check()
    chrome.permissions.onAdded.addListener(check)
    chrome.permissions.onRemoved.addListener(check)
    return () => {
      chrome.permissions.onAdded.removeListener(check)
      chrome.permissions.onRemoved.removeListener(check)
    }
  }, [])

  if (all === null) return null

  return (
    <section className="page-read-setting" aria-labelledby="site-access-title">
      <details className="setting-details">
        <summary className="setting-summary">
          <h2 id="site-access-title" className="page-read-setting-title">Sites Cover Me can read</h2>
          <span className="setting-state">{all ? 'All sites' : 'Sites you allow'}</span>
          <ChevronIcon />
        </summary>
        <p className="page-read-setting-hint">
          {all
            ? "While its panel is open, Cover Me reads the tab you're on, on your device, to show the posting. It sends nothing until you press Generate or Tailor."
            : "On a site it can't read yet, Cover Me asks Chrome first. If you allow every site here, it still reads only the tab you're on, and sends nothing until you press Generate or Tailor."}
        </p>
        <button
          type="button"
          className="btn btn-secondary btn-sm site-access-button"
          onClick={() => void (all ? chrome.permissions.remove({ origins: ALL_SITES }) : chrome.permissions.request({ origins: ALL_SITES })).catch(() => {})}
        >
          {all ? 'Ask before each site' : 'Allow all sites'}
        </button>
      </details>
    </section>
  )
}
