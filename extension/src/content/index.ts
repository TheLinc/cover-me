import { scrapeJobPage } from './scrapers/index.ts'
import type { FrameScrapeResponse } from '../types'
import { snapshotPage, type PageSnapshot } from './snapshot.ts'
import { handleAnswerMessage } from './answer-field.ts'
import { addLeverPostingJsonLd } from './lever-apply.ts'
import { postingLogo } from './logo.ts'

// Injected on each click and each popup open (#346), so it can run more than once per page. Keyed by version: after an
// update a tab can hold the old script's flag with a dead listener (#232).
const flag = `__coverMeScraper_${chrome.runtime.getManifest().version}`
const w = window as typeof window & Record<string, true | undefined>

if (!w[flag]) {
  w[flag] = true
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    // Right-click answers and links (#232, #473)
    if (typeof message.type === 'string' && message.type.startsWith('ANSWER_')) {
      handleAnswerMessage(message, sendResponse)
      return
    }
    if (message.type === 'SCRAPE_JOB') {
      void addLeverPostingJsonLd().catch(() => {}).then(() => {
        // Built only when it will be sent: serializing a big page isn't free (#29)
        let snapshot: PageSnapshot | null = null
        if (message.snapshot === true) {
          try {
            snapshot = snapshotPage()
          } catch {}
        }
        try {
          const job = scrapeJobPage()
          let logo: string | undefined
          try {
            logo = postingLogo(job.company)
          } catch {}
          sendResponse({ success: true, job: { ...job, logo }, snapshot } satisfies FrameScrapeResponse)
        } catch (err) {
          sendResponse({
            success: false,
            error: err instanceof Error ? err.message : 'Could not scrape this page',
            snapshot,
          } satisfies FrameScrapeResponse)
        }
      })
      return true
    }
  })
}
