import { useEffect, useState } from 'react'
import { ChevronIcon, RowIcon } from './icons'
import { getProfileLinks, LINK_LABELS, resetProfileLinks, saveProfileLink, type LinkSlot, type ProfileLinks } from '../../lib/profile-links'

const URL_SLOTS = ['url1', 'url2'] as const

export default function ProfileLinksSetting() {
  const [links, setLinks] = useState<ProfileLinks | null>(null)
  const [edited, setEdited] = useState(false)
  const [urlCount, setUrlCount] = useState(0)
  const [added, setAdded] = useState<LinkSlot | null>(null)

  const load = () => void getProfileLinks().then((r) => {
    setLinks(r.links)
    setEdited(r.edited)
    setUrlCount(r.links.url2 ? 2 : r.links.url1 ? 1 : 0)
  })
  useEffect(load, [])

  if (!links) return null

  function change(slot: LinkSlot, value: string) {
    setLinks((l) => l && { ...l, [slot]: value })
    setEdited(true)
    void saveProfileLink(slot, value)
  }

  async function reset() {
    await resetProfileLinks()
    load()
  }

  const field = (slot: LinkSlot, placeholder: string) => (
    <div key={slot} className="profile-link">
      <label className="form-label" htmlFor={`profile-link-${slot}`}>{LINK_LABELS[slot]}</label>
      <input
        id={`profile-link-${slot}`}
        className="form-input"
        type="text"
        inputMode="url"
        autoComplete="url"
        spellCheck={false}
        autoFocus={slot === added}
        placeholder={placeholder}
        value={links[slot]}
        onChange={(e) => change(slot, e.target.value)}
      />
    </div>
  )

  const filled = (['linkedin', ...URL_SLOTS] as const).filter((slot) => links[slot].trim()).length

  return (
    <section className="page-read-setting" aria-labelledby="profile-links-title">
      <details className="setting-details">
      <summary className="setting-summary">
        <RowIcon name="link" />
        <h2 id="profile-links-title" className="page-read-setting-title">Your links</h2>
        <span className="setting-state">{filled ? `${filled} added` : 'None yet'}</span>
        <ChevronIcon />
      </summary>
      <div className="setting-body">
      <p className="page-read-setting-hint">
        Filled in from your resume. Right-click a box on an application and pick a link under Cover Me to add it.
      </p>
      {field('linkedin', 'linkedin.com/in/your-name')}
      {URL_SLOTS.slice(0, urlCount).map((slot) => field(slot, 'your-site.com'))}
      <div className="review-ask-actions">
        {urlCount < URL_SLOTS.length && (
          <button type="button" className="link-button profile-links-action" onClick={() => { setAdded(URL_SLOTS[urlCount]); setUrlCount(urlCount + 1) }}>+ Add URL</button>
        )}
        {edited && (
          <button type="button" className="link-button profile-links-action profile-links-reset" onClick={() => void reset()}>Use the links on my resume</button>
        )}
      </div>
      </div>
      </details>
    </section>
  )
}
