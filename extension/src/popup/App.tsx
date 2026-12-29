import { useEffect, useState } from 'react'
import { needsUploadDot, refreshResume } from '../lib/reread'
import { getResume, getResumes, MAX_RESUMES, watchResumes, watchSessionEnded } from '../lib/storage'
import Nav from './components/Nav'
import PanelBar from './components/PanelBar'
import GeneratePage from './pages/GeneratePage'
import HistoryPage from './pages/HistoryPage'
import ResumePage from './pages/ResumePage'
import SettingsPage from './pages/SettingsPage'
import { useTabRuns } from './useTabRuns'
import { usePanelTab } from './usePanelTab'

export type Page = 'generate' | 'resume' | 'settings' | 'history'
export type Navigate = (page: Page, openJob?: string) => void

export default function App() {
  const [page, setPage] = useState<Page>('generate')
  const [readerDot, setReaderDot] = useState(false)
  const [tooMany, setTooMany] = useState(false)
  const [openJob, setOpenJob] = useState<string>()
  const tab = usePanelTab()
  const runs = useTabRuns(tab?.id)
  const [generateStatus, setGenerateStatus] = useState<string | null>(null)

  useEffect(() => {
    void refreshResume().catch(() => {})
    void Promise.all([chrome.storage.local.get(['activePage', 'readerNote', 'sessionEnded']), getResume()]).then(([r, resume]) => {
      if (r.sessionEnded) navigate('settings')
      else if (r.activePage) setPage(r.activePage as Page)
      setReaderDot(needsUploadDot(resume, r.readerNote))
    })
    return watchSessionEnded(() => navigate('settings'))
  }, [])

  useEffect(() => {
    const count = (all: unknown[]) => setTooMany(all.length > MAX_RESUMES)
    void getResumes().then(count)
    return watchResumes(count)
  }, [])

  // 'opened' keeps the Resume tab's notice; only "Not now" or an upload ends it (#401).
  useEffect(() => {
    if (page !== 'resume' || !readerDot) return
    setReaderDot(false)
    void chrome.storage.local.set({ readerNote: 'opened' })
  }, [page, readerDot])

  function navigate(p: Page, job?: string) {
    setPage(p)
    setOpenJob(job)
    chrome.storage.local.set({ activePage: p })
  }

  return (
    <div className="app">
      <PanelBar status={page === 'generate' ? generateStatus ?? runs.status : runs.status} />
      <div className="page-content">
        {page === 'generate' && tab && <GeneratePage key={tab.id} tabId={tab.id} slide={tab.slide} pageLoads={tab.pageLoads} moves={tab.moves} otherRuns={runs.others} onNavigate={navigate} onStatus={setGenerateStatus} />}
        {page === 'resume' && <ResumePage />}
        {page === 'settings' && <SettingsPage />}
        {page === 'history' && <HistoryPage openJob={openJob} />}
      </div>
      <Nav current={page} onChange={navigate} dot={readerDot || tooMany ? 'resume' : undefined} />
    </div>
  )
}
