import { createHash } from 'node:crypto'
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import JSZip from 'jszip'
import { chromium, type Page } from 'playwright'
import { MOCK_PARSED_RESUME, MOCK_TAILOR_DELTA } from '../../backend/tests/mock-anthropic'
import type { TailoredResume } from '../src/lib/pdf/types'
import type { AuthSession, ScrapeResponse, TailoredHistoryEntry } from '../src/types'

// Clicking the toolbar icon grants activeTab on the job's site. Playwright can't
// click it, so `hosts` loads a copy of the build with those sites added (#192), or
// `clickIcon` turns on the CDP call that clicks it (#522).
export async function launchExtension(opts: { dist?: string; headless?: boolean; videoDir?: string; hosts?: string[]; clickIcon?: boolean } = {}) {
  let dist = resolve(opts.dist ?? 'dist')
  const profile = mkdtempSync(join(tmpdir(), 'cover-me-e2e-'))
  if (opts.hosts) {
    const copy = join(profile, 'extension')
    cpSync(dist, copy, { recursive: true })
    const manifest = JSON.parse(readFileSync(join(copy, 'manifest.json'), 'utf8'))
    manifest.host_permissions.push(...opts.hosts)
    writeFileSync(join(copy, 'manifest.json'), JSON.stringify(manifest))
    dist = copy
  }
  const ctx = await chromium.launchPersistentContext(profile, {
    channel: 'chromium',
    headless: opts.headless ?? false,
    viewport: { width: 420, height: 640 },
    ...(opts.videoDir ? { recordVideo: { dir: opts.videoDir, size: { width: 1280, height: 800 } } } : {}),
    // CDP's Extensions.triggerAction, the one way to click the toolbar icon from a test, needs this flag (#522).
    args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`, ...(opts.clickIcon ? ['--enable-unsafe-extension-debugging'] : [])],
  })
  const sw = ctx.serviceWorkers()[0] ?? await ctx.waitForEvent('serviceworker')
  const id = new URL(sw.url()).host
  const clickIcon = async (url: string) => {
    const cdp = await ctx.browser()!.newBrowserCDPSession()
    const { targetInfos } = await cdp.send('Target.getTargets', { filter: [{ type: 'tab' }] })
    const tab = targetInfos.find((t) => t.url === url)
    if (!tab) throw new Error(`No tab at ${url}`)
    await cdp.send('Extensions.triggerAction', { id, targetId: tab.targetId })
  }
  return { ctx, profile, popupUrl: `chrome-extension://${id}/src/popup/index.html`, clickIcon }
}

// The key format must match getMasterKey and decryptApiKey in lib/crypto.ts (#286).
export async function seedOwnKey(popup: Page, opts: { provider: 'claude' | 'openai'; apiKey: string; resumeText: string }) {
  await popup.evaluate(async ({ provider, apiKey, resumeText }) => {
    const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt'])
    const iv = crypto.getRandomValues(new Uint8Array(12))
    const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(apiKey)))
    const raw = new Uint8Array(await crypto.subtle.exportKey('raw', key))
    await chrome.storage.local.set({
      encKey: btoa(String.fromCharCode(...raw)),
      settings: { provider, apiKey: btoa(String.fromCharCode(...iv, ...sealed)), mode: 'byok' },
      resume: { text: resumeText, filename: 'resume.pdf', updatedAt: new Date().toISOString() },
    })
  }, opts)
  await popup.reload()
}

// Signs the popup in to Hosted mode with a session from the local stack's
// /auth/v1/token, so no sign-in form is driven (#195).
export async function seedHostedSession(popup: Page, session: AuthSession, resumeText: string) {
  await popup.evaluate(async ({ session, resumeText }) => {
    await chrome.storage.local.set({
      session,
      pageReadAgreed: true,
      resume: { text: resumeText, filename: 'resume.pdf', updatedAt: new Date().toISOString() },
    })
  }, { session, resumeText })
  await popup.reload()
}

// The Generate page keeps a failed read with the tab it happened on, so this
// pins it to the popup's own tab, in front of the welcome tab install opens (#130, #195, #522).
export async function showUnreadSite(popup: Page, host: string) {
  await popup.evaluate(async (host) => {
    const tab = (await chrome.tabs.getCurrent())!
    await chrome.tabs.update(tab.id!, { active: true })
    await chrome.storage.local.set({
      [`generatePage:${tab.id}`]: { state: 'idle', inputMode: 'auto', scrapeFailure: { reason: 'unsupported', host, flow: 'letter', tabId: tab.id, tabUrl: tab.url } },
    })
  }, host)
  await popup.reload()
}

// The popup page, opened as a tab, shows the focused window's active tab, so
// the job's tab moves to its own focused window first. Matching a tab by URL
// needs host permission for its site (#365, #522).
export async function readTab(popup: Page, job: Page, opts: { pageReadAgreed: boolean }): Promise<ScrapeResponse> {
  return popup.evaluate(async ({ jobUrl, agreed }) => {
    const [tab] = await chrome.tabs.query({ url: jobUrl.split('#')[0] + '*' })
    if (!tab) throw new Error(`No tab matches ${jobUrl}: add its site to the build's host_permissions`)
    await chrome.windows.create({ tabId: tab.id, focused: true })
    await chrome.storage.local.set({ pageReadAgreed: agreed })
    return chrome.runtime.sendMessage({ type: 'SCRAPE_TAB', tabId: tab.id })
  }, { jobUrl: job.url(), agreed: opts.pageReadAgreed })
}

export async function generateFromPastedJob(popup: Page, job: { title: string; company: string; description: string }, button = 'Generate Cover Letter') {
  await popup.getByRole('button', { name: /^(Wrong job\? Paste it|Paste a job description instead)$/ }).click()
  await popup.getByPlaceholder('e.g. Senior Software Engineer').fill(job.title)
  await popup.getByPlaceholder('e.g. Acme Corp (optional)').fill(job.company)
  await popup.getByPlaceholder('Paste the full job description here…').fill(job.description)
  await popup.getByRole('button', { name: button }).click()
}

export async function openEditor(page: Page, popupUrl: string, entry: TailoredHistoryEntry) {
  await page.goto(popupUrl)
  await page.evaluate((e) => chrome.storage.local.set({ tailoredHistory: [e] }), entry)
  await page.goto(popupUrl.replace('popup/index.html', `editor/index.html?id=${encodeURIComponent(entry.id)}`))
}

export async function showTailoredResult(popup: Page, tailoredResume: TailoredResume, opts: { firstView?: boolean } = {}) {
  await popup.evaluate(async ({ tailoredResume, firstView }) => {
    const tab = (await chrome.tabs.getCurrent())!
    await chrome.tabs.update(tab.id!, { active: true })
    await chrome.storage.local.set({
      activePage: 'generate',
      ringFilledFor: firstView ? 'an-older-result' : 'e2e-result',
      [`generatePage:${tab.id}`]: {
        tailorState: 'done',
        tailoredResume,
        tailoredJob: { title: 'Office Manager', company: 'Acme', description: 'Runs the office.', url: 'https://example.com/job' },
        tailoredEntryId: 'e2e-result',
        activeResultTab: 'resume',
      },
    })
  }, { tailoredResume, firstView: !!opts.firstView })
  await popup.reload()
  await popup.locator('.ats-result').waitFor()
  // The page slides in when it opens; measurements need it settled (#522).
  await popup.locator('.page').evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
}

export const DESIGN_TITLE = 'Web developer'
const [first, second] = MOCK_PARSED_RESUME.experience
export const DESIGN_PARSE = { ...MOCK_PARSED_RESUME, headline: DESIGN_TITLE, experience: [{ ...first, bullets: ['Built the billing database', ...first.bullets.slice(1)] }, second], linksKept: true, parseVersion: 1 }
// "Data" passes the headline guard on "database" (#190), and only the new title says it (#608).
export const DATA_TITLE = 'Software Engineer, Data'
const km = MOCK_TAILOR_DELTA.keywordMatch
export const DATA_DELTA = { ...MOCK_TAILOR_DELTA, summary: 'Software engineer building billing services in TypeScript and Postgres.', skills: ['TypeScript', 'Postgres', 'React'], headline: DATA_TITLE, keywordMatch: { ...km, tier1Covered: [...km.tier1Covered, 'Data'] } }

export async function designWordFile(top: string[]): Promise<Buffer> {
  const lines = [
    ...top,
    'test@example.com | 555-0100',
    'Experience',
    'Software Engineer, Initech, Austin, TX, Jan 2022 – Present',
    ...DESIGN_PARSE.experience[0].bullets,
    'Junior Developer, Globex, Remote, Jun 2020 – Dec 2021',
    ...DESIGN_PARSE.experience[1].bullets,
    'Skills',
    MOCK_PARSED_RESUME.skills,
  ]
  const body = lines.map((t) => `<w:p><w:r><w:t xml:space="preserve">${t.replace(/&/g, '&amp;')}</w:t></w:r></w:p>`).join('')
  const zip = new JSZip()
  zip.file('[Content_Types].xml', '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>')
  zip.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr/></w:body></w:document>`)
  return zip.generateAsync({ type: 'nodebuffer' })
}

export async function useDesign(page: Page, file: Buffer) {
  const hash = createHash('sha256').update(file).digest('hex')
  await page.evaluate(async ({ hash, data, size, parsed, readerVersion }) => {
    const { resume } = await chrome.storage.local.get('resume')
    await chrome.storage.local.set({
      resume: { ...resume, filename: 'resume.docx', readerVersion, file: { id: hash, size, type: 'docx' }, parsed, design: { hash, size, status: 'done', check: { matched: 3, total: 3, unmatched: [], textBoxBullets: 0, summary: false, skills: 'reordered' } } },
      [`designFile:${hash}`]: { data, parsed },
      designFiles: [hash],
    })
  }, { hash, data: file.toString('base64'), size: file.length, parsed: DESIGN_PARSE, readerVersion: 2 })
}
