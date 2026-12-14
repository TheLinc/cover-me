import { useEffect, useState } from 'react'
import { WEB_URL } from '../../lib/config'
import { clearWhatsNew, getWhatsNew } from '../../lib/storage'
import { ArrowUpRightIcon, RowIcon } from './icons'

// Site analytics keeps only utm_* tags, so the tag is how these visits show (https://github.com/TheLinc/cover-me/commit/34015bd5).
const CHANGELOG_URL = `${WEB_URL}/changelog?utm_source=extension`

export function WhatsNewLink() {
  const [version, setVersion] = useState<string | null>(null)
  useEffect(() => { void getWhatsNew().then(setVersion) }, [])
  if (!version) return null
  const seen = () => { void clearWhatsNew(); setVersion(null) }
  return (
    <a
      className="text-link whats-new"
      href={`${CHANGELOG_URL}#v${version}`}
      target="_blank"
      rel="noreferrer"
      onClick={seen}
      onAuxClick={(e) => { if (e.button === 1) seen() }}
    >
      What's new<span className="whats-new-dot" aria-hidden="true" />
    </a>
  )
}

export function WhatsNewSetting() {
  return (
    <section className="page-read-setting">
      <a className="setting-summary setting-link" href={CHANGELOG_URL} target="_blank" rel="noreferrer">
        <RowIcon name="spark" />
        <span className="page-read-setting-title">What's new</span>
        <span className="setting-state">{chrome.runtime.getManifest().version}</span>
        <ArrowUpRightIcon />
      </a>
    </section>
  )
}
