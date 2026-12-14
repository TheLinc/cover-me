import { useEffect, useState } from 'react'
import { ALL_SITES } from '../../lib/tab-access'
import { ChevronIcon, RowIcon } from './icons'

const hostOf = (origin: string) => origin.replace(/^[a-z*]+:\/\//, '').replace(/\/.*$/, '')

export default function SiteAccessSetting() {
  const [access, setAccess] = useState<{ all: boolean; added: string[] } | null>(null)

  useEffect(() => {
    const builtIn = new Set(chrome.runtime.getManifest().host_permissions ?? [])
    const check = () => void Promise.all([chrome.permissions.contains({ origins: ALL_SITES }), chrome.permissions.getAll()]).then(([all, granted]) =>
      setAccess({ all, added: (granted.origins ?? []).filter((o) => !builtIn.has(o) && !ALL_SITES.includes(o)) }))
    check()
    chrome.permissions.onAdded.addListener(check)
    chrome.permissions.onRemoved.addListener(check)
    return () => {
      chrome.permissions.onAdded.removeListener(check)
      chrome.permissions.onRemoved.removeListener(check)
    }
  }, [])

  if (!access) return null
  const { all, added } = access

  return (
    <section className="page-read-setting" aria-labelledby="site-access-title">
      <details className="setting-details">
        <summary className="setting-summary">
          <RowIcon name="globe" />
          <h2 id="site-access-title" className="page-read-setting-title">Sites Cover Me can read</h2>
          <span className="setting-state">{all ? 'All sites' : added.length ? `${added.length} allowed` : 'Asks first'}</span>
          <ChevronIcon />
        </summary>
        <div className="setting-body">
          <p className="page-read-setting-hint">
            {all
              ? 'Cover Me reads the tab you’re on while its panel is open. It sends nothing until you press Generate or Tailor.'
              : 'Cover Me can always read Greenhouse, Lever, Workday, Ashby, BambooHR and Workable. On other sites, it asks first.'}
          </p>
          {!all && added.length > 0 && (
            <ul className="site-list">
              {added.map((origin) => (
                <li key={origin}>
                  <span className="site-host">{hostOf(origin)}</span>
                  <button type="button" className="text-button" aria-label={`Remove ${hostOf(origin)}`} onClick={() => void chrome.permissions.remove({ origins: [origin] }).catch(() => {})}>Remove</button>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            className="btn btn-secondary btn-sm site-access-button"
            onClick={() => void (all ? chrome.permissions.remove({ origins: ALL_SITES }) : chrome.permissions.request({ origins: ALL_SITES })).catch(() => {})}
          >
            {all ? 'Ask before each site' : 'Allow all sites'}
          </button>
          {!all && <p className="page-read-setting-hint">It still reads only the tab you’re on.</p>}
        </div>
      </details>
    </section>
  )
}
