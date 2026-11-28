import { useEffect, useState } from 'react'
import { needsUploadNote, refreshResume } from '../lib/reread'
import { getResume } from '../lib/storage'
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
    void refreshResume().catch(() => {})
    void Promise.all([chrome.storage.local.get(['activePage', 'readerNote']), getResume()]).then(([r, resume]) => {
      if (r.activePage) setPage(r.activePage as Page)
      setReaderDot(!r.readerNote && needsUploadNote(resume, false))
    })
  }, [])

  // Opening the tab clears the dot; its notice stays until uploaded or "Not now" sets 'seen' (#401).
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
