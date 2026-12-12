import { useEffect, useState } from 'react'
import { getGenerationCount, getPageReadChoice, resolveMode } from '../../lib/storage'
import type { AuthSession, Settings } from '../../types'
import PageReadSetting from '../components/PageReadSetting'
import AccountPanel from '../components/AccountPanel'
import ProfileLinksSetting from '../components/ProfileLinksSetting'
import SiteAccessSetting from '../components/SiteAccessSetting'
import { ReviewLinksSetting } from '../components/ReviewAsk'
import { WhatsNewSetting } from '../components/WhatsNew'

// Signed out (or no key saved), the page is only the way in (#522).
function useReady() {
  const [ready, setReady] = useState<{ ok: boolean; byok: boolean } | null>(null)
  useEffect(() => {
    const read = () => void chrome.storage.local.get(['settings', 'session']).then((r) => {
      const settings = r.settings as Settings | undefined
      const byok = resolveMode(settings) === 'byok'
      setReady({ byok, ok: byok ? !!settings?.apiKey : !!(r.session as AuthSession | undefined)?.access_token })
    })
    read()
    const changed = (c: Record<string, chrome.storage.StorageChange>, area: string) => { if (area === 'local' && ('settings' in c || 'session' in c)) read() }
    chrome.storage.onChanged.addListener(changed)
    return () => chrome.storage.onChanged.removeListener(changed)
  }, [])
  return ready
}

export default function SettingsPage() {
  const ready = useReady()
  // Read once, so ticking the box doesn't move the section under the cursor (#342).
  const [readingFirst, setReadingFirst] = useState<boolean | null>(null)
  const [made, setMade] = useState(false)
  useEffect(() => {
    void getPageReadChoice().then((choice) => setReadingFirst(choice !== true))
    void getGenerationCount().then((gen) => setMade((gen?.count ?? 0) > 0))
  }, [])
  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">Settings</h1>
        <p className="page-subtitle">Your account</p>
      </div>
      <AccountPanel />
      {ready && !ready.ok && (
        <p className="settings-later">Your links, page reading and site access show here once {ready.byok ? 'your key is saved' : "you're signed in"}.</p>
      )}
      {ready?.ok && readingFirst !== null && <>
        <div className="settings-list">
          {readingFirst && <PageReadSetting />}
          <ProfileLinksSetting />
          {!readingFirst && <PageReadSetting />}
          <SiteAccessSetting />
          <WhatsNewSetting />
        </div>
        {made && <ReviewLinksSetting />}
      </>}
    </div>
  )
}
