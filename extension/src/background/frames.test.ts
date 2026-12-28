import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseHTML } from 'linkedom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FIXTURE_CASES, fixtureUrl } from '../content/scrapers/fixtures/cases.ts'
import { scrapeHtml } from '../content/scrapers/page.ts'
import { looksLikePosting, previewTab, withServerRead } from './frames'
import type { FrameScrapeResponse, JobData } from '../types'

const TOP_JOB: JobData = { title: 'Platform Engineer', company: 'Fernbrook Analytics', description: 'Build the data platform.', url: 'https://www.linkedin.com/jobs/view/101' }
const FRAME_JOB: JobData = { title: 'Platform Engineer', company: 'Fernbrook Analytics', description: 'A longer copy of the posting from the embedded board.', url: 'https://boards.greenhouse.io/fernbrook/jobs/7' }

function stubTab(replies: Record<number, FrameScrapeResponse | Error>) {
  const frames = Object.keys(replies).map(Number)
  const sendMessage = vi.fn(async (_tabId: number, _message: unknown, { frameId }: { frameId: number }) => {
    const reply = replies[frameId]
    if (reply instanceof Error) throw reply
    return reply
  })
  vi.stubGlobal('chrome', {
    scripting: {
      executeScript: vi.fn(async ({ func }: { func?: () => string }) =>
        func ? frames.map((frameId) => ({ frameId, result: frameId === 0 ? TOP_JOB.url : FRAME_JOB.url })) : []),
    },
    tabs: { sendMessage, get: vi.fn(async () => ({ url: TOP_JOB.url })) },
  })
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  return { sendMessage, fetch }
}

afterEach(() => vi.unstubAllGlobals())

describe('previewTab', () => {
  it('reads every frame without a page copy and sends nothing to the server', async () => {
    const { sendMessage, fetch } = stubTab({
      0: { success: true, job: TOP_JOB, snapshot: null },
      4: { success: true, job: FRAME_JOB, snapshot: null },
    })

    expect(await previewTab(1)).toEqual(TOP_JOB)
    expect(sendMessage.mock.calls.map(([, message]) => message)).toEqual([
      { type: 'SCRAPE_JOB', snapshot: false },
      { type: 'SCRAPE_JOB', snapshot: false },
    ])
    expect(fetch).not.toHaveBeenCalled()
  })

  it('takes an embedded board frame under the address the user sees', async () => {
    stubTab({
      0: { success: false, error: 'No posting here', snapshot: null },
      4: { success: true, job: FRAME_JOB, snapshot: null },
    })

    expect(await previewTab(1)).toEqual({ ...FRAME_JOB, url: TOP_JOB.url })
  })

  it('returns null when no frame finds a posting', async () => {
    const { fetch } = stubTab({ 0: new Error('Could not establish connection. Receiving end does not exist.') })

    expect(await previewTab(1)).toBeNull()
    expect(fetch).not.toHaveBeenCalled()
  })
})

describe('withServerRead', () => {
  it("takes the server's job and keeps the logo read on the device", () => {
    const local = { frameId: 0, ok: true as const, job: { ...TOP_JOB, logo: 'https://media.licdn.com/fernbrook.png' } }
    const server = { ok: true as const, job: { ...TOP_JOB, description: 'The full posting, read on the server.' } }

    expect(withServerRead(local, server)).toEqual({ frameId: 0, ok: true, job: { ...server.job, logo: 'https://media.licdn.com/fernbrook.png' } })
    expect(withServerRead(local, { ok: false, error: 'No posting' })).toBe(local)
  })
})

describe('previewTab off the supported boards', () => {
  const page = { title: 'Office Coordinator', company: 'Harbor & Pine', description: 'Harbor & Pine is hiring someone to keep the office running. '.repeat(5), url: 'https://harborpine.example/jobs/7' }
  function stubPage(marked: boolean) {
    vi.stubGlobal('chrome', {
      scripting: {
        executeScript: vi.fn(async ({ func }: { func: () => unknown }) =>
          [{ frameId: 0, result: String(func).includes('JobPosting') ? marked : page.url }]),
      },
      tabs: { sendMessage: vi.fn(async () => ({ success: true, job: page, snapshot: null })), get: vi.fn(async () => ({ url: page.url })) },
    })
  }

  it('shows a page with little job wording when it marks itself as a JobPosting', async () => {
    stubPage(true)
    expect(await previewTab(1)).toEqual(page)
  })

  it("says there's no posting when the page neither reads nor marks itself as one", async () => {
    stubPage(false)
    expect(await previewTab(1)).toBeNull()
  })
})

describe('looksLikePosting', () => {
  it.each(FIXTURE_CASES)('passes the saved $board posting', ({ board }) => {
    const html = readFileSync(join(__dirname, '../content/scrapers/fixtures', `${board}.html`), 'utf8')
    expect(looksLikePosting(scrapeHtml(parseHTML, fixtureUrl(html), html))).toBe(true)
  })

  it("turns down Gmail's inbox and a GitHub issue, which the reader takes for postings", () => {
    const inbox = 'Search Try Gemini Upgrade Upgrade for premium Compose Inbox Starred Sent Drafts\nLinkedIn Job Alerts Frontend Engineer at Quo and 9 more jobs in Toronto\nQuo Thanks for applying to Frontend Engineer. Your application was sent.'
    const issue = 'The store listing, demo videos, website and onboarding need a refresh #540 Open\nRequirements: Node 20, pnpm 10. Run pnpm install, then git apply the patch. Skills used: TypeScript.'
    expect(looksLikePosting({ title: 'Search Try Gemini', company: 'Unknown Company', description: inbox, url: 'https://mail.google.com/mail/u/0/#inbox' })).toBe(false)
    expect(looksLikePosting({ title: 'The store listing', company: 'Unknown Company', description: issue, url: 'https://github.com/TheLinc/cover-me/issues/540' })).toBe(false)
  })
})
