import { useEffect, useState } from 'react'
import { getPageReadChoice } from '../../lib/storage'
import PageReadSetting from '../components/PageReadSetting'
import AccountPanel from '../components/AccountPanel'
import ProfileLinksSetting from '../components/ProfileLinksSetting'
import SiteAccessSetting from '../components/SiteAccessSetting'
import { ReviewLinksSetting } from '../components/ReviewAsk'
import { WhatsNewSetting } from '../components/WhatsNew'

export default function SettingsPage() {
  // Read once, so ticking the box doesn't move the section under the cursor (#342).
  const [readingFirst, setReadingFirst] = useState<boolean | null>(null)
  useEffect(() => { void getPageReadChoice().then((choice) => setReadingFirst(choice !== true)) }, [])
  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">Settings</h1>
        <p className="page-subtitle">Your account</p>
      </div>
      <AccountPanel />
      <ProfileLinksSetting />
      {readingFirst !== null && <>
        {readingFirst && <PageReadSetting />}
        <ReviewLinksSetting />
        {!readingFirst && <PageReadSetting />}
        <SiteAccessSetting />
        <WhatsNewSetting />
      </>}
    </div>
  )
}
