import { useEffect, useState } from 'react'
import { tryPendingSignUp } from '../lib/auth'
import { needsUploadDot, refreshResume } from '../lib/reread'
import { getResume, watchSessionEnded } from '../lib/storage'
import Nav from './components/Nav'
import GeneratePage from './pages/GeneratePage'
import HistoryPage from './pages/HistoryPage'
import ResumePage from './pages/ResumePage'
import SettingsPage from './pages/SettingsPage'

export type Page = 'generate' | 'resume' | 'settings' | 'history'

export default function App() {
  const [page, setPage] = useState<Page>('generate')
  const [readerDot, setReaderDot] = useState(false)

  useEffect(() => {
    // The popup opens on the last page used, often not Settings (#458).
    void tryPendingSignUp()
    void refreshResume().catch(() => {})
    void Promise.all([chrome.storage.local.get(['activePage', 'readerNote', 'sessionEnded']), getResume()]).then(([r, resume]) => {
      if (r.sessionEnded) navigate('settings')
      else if (r.activePage) setPage(r.activePage as Page)
      setReaderDot(needsUploadDot(resume, r.readerNote))
    })
    return watchSessionEnded(() => navigate('settings'))
  }, [])

  // 'opened' keeps the Resume tab's notice; only "Not now" or an upload ends it (#401).
  useEffect(() => {
    if (page !== 'resume' || !readerDot) return
    setReaderDot(false)
    void chrome.storage.local.set({ readerNote: 'opened' })
  }, [page, readerDot])

  function navigate(p: Page) {
    setPage(p)
    chrome.storage.local.set({ activePage: p })
  }

  return (
    <div className="app">
      <div className="page-content">
        {page === 'generate' && <GeneratePage onNavigate={navigate} />}
        {page === 'resume' && <ResumePage />}
        {page === 'settings' && <SettingsPage />}
        {page === 'history' && <HistoryPage />}
      </div>
      <Nav current={page} onChange={navigate} dot={readerDot ? 'resume' : undefined} />
    </div>
  )
}
