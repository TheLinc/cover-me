import { accountResumeId } from '../lib/resume-sync'
import { checkedTier, ensureValidSession, generateViaBackend, handleGoogleSignIn, limitErrorCode, RateLimitError, saveLetterToBackend, saveResumeEditToBackend, tailorViaBackend } from '../lib/auth'
import { generateCoverLetter } from '../lib/ai'
import { letterGaps } from '../lib/ai/letter-gaps'
import { recentLines } from '../lib/ai/letter'
import { ownedBy } from '../lib/history'
import { parseResumeStructure } from '../lib/ai/resume-parse'
import { tailorResume } from '../lib/ai/resume-tailor'
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '../lib/config'
import { decryptApiKey } from '../lib/crypto'
import { checkUploadedDesign, designForTailor, finishDesign, parseForTailor, uploadDesignIfPro } from '../lib/design'
import { debugGroup } from '../lib/debug'
import { resumeSource } from '../lib/resume-file'
import { sourceResume } from '../lib/resumes'
import { applySavedLook, getResumeLook } from '../lib/resume-template'
import { addTies, applyAnswers } from '../lib/resume-edit'
import { findAnswer } from '../lib/facts'
import { addFacts } from '../lib/saved-answers'
import { addToHistory, addToTailoredHistory, clearPendingSignUp, getCandidateContext, getDeclinedTies, getHistory, getResumes, getSession, getSettings, hasAgreedToPageRead, resolveMode, setEntryAccounts, watchSession } from '../lib/storage'
import { handleInstalled, uninstallUrl } from './install'
import { DELETE_PORT, handleDeletePort } from './delete'
import { savePendingUpdate } from '../lib/update'
import { handleAnswerClick, handleLinkClick, registerAnswerMenu, watchProfileLinks, writeAnswer, type AnswerRequest } from './answer'
import { scrapeFailure } from './scrape-failure'
import { acceptsMessage } from './sender'
import { forgetAllTabs, forgetStoppedRuns, forgetTab, forgetWaiting, leftPage, openPanel, runKey, saveRun } from '../lib/tab-state'
import { openWebsite, takeWebSignIn } from './web-handoff'
import { bestJob, CONTENT_SCRIPT_FILE, listScrapableFrames, previewTab, readFrames, topFrameUrl, withServerRead, type FrameScrape } from './frames'
import type { CoverJob, CoverLetter, GenerateResponse, JobData, ResumeData, ScrapeFailure, ScrapeResponse, TailoredResume, TailorJob, TailorResponse } from '../types'

chrome.runtime.onInstalled.addListener((details) => {
  void handleInstalled(details)
  void registerAnswerMenu()
  if (details.reason === 'update') void forgetStoppedRuns()
})

// Opening the panel here rather than with setPanelBehavior is what makes the
// click grant activeTab on the tab (checked in Chrome 156, #522).
chrome.action.onClicked.addListener((tab) => {
  if (tab.id === undefined) return
  openPanel(tab.id).catch(() => {})
  chrome.runtime.sendMessage({ type: 'TAB_READABLE', tabId: tab.id }).catch(() => {})
})
// Only tabs it was opened on show the panel (#522).
chrome.sidePanel.setOptions({ enabled: false }).catch(() => {})
chrome.tabs.onRemoved.addListener((tabId) => void forgetTab(tabId))
chrome.tabs.onUpdated.addListener((tabId, change) => { if (leftPage(change)) void forgetWaiting(tabId) })
chrome.runtime.onStartup.addListener(() => void forgetAllTabs())
watchProfileLinks()

chrome.runtime.onUpdateAvailable.addListener((details) => {
  void savePendingUpdate(details.version)
})

// A right-click menu click grants activeTab for that tab, the same access the toolbar button gives (#232).
chrome.contextMenus.onClicked.addListener((info, tab) => {
  void keepAlive(handleAnswerClick(info, tab, scrapeTab, CONTENT_SCRIPT_FILE))
  void handleLinkClick(info, tab, CONTENT_SCRIPT_FILE)
})

function setUninstallUrl(userId?: string) {
  void chrome.runtime.setUninstallURL(uninstallUrl(chrome.runtime.getManifest().version, userId))
}
void getSession().then((session) => setUninstallUrl(session?.user?.id))
watchSession((session) => {
  setUninstallUrl(session?.user?.id)
  if (session) void clearPendingSignUp()
})

chrome.runtime.onConnect.addListener((port) => {
  if (port.sender?.url?.startsWith(chrome.runtime.getURL('')) && port.name === DELETE_PORT) handleDeletePort(port)
})

chrome.runtime.onMessageExternal.addListener((message, sender, sendResponse) => {
  if (message?.type !== 'WEB_SIGN_IN') return
  takeWebSignIn(sender).then((token_hash) => sendResponse({ token_hash }))
  return true
})

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!acceptsMessage(message.type, sender)) return
  if (message.type === 'OPEN_WEBSITE') {
    openWebsite(String(message.path)).catch(() => {}).then(() => sendResponse(null))
    return true
  }
  if (message.type === 'SCRAPE_TAB') {
    handleScrapeTab(message.tabId as number).then(sendResponse)
    return true
  }
  if (message.type === 'PREVIEW_TAB') {
    previewTab(message.tabId as number).catch(() => null).then(sendResponse)
    return true
  }
  if (message.type === 'GENERATE_FROM_MANUAL') {
    keepAlive(generateFromJob(message.tabId as number, message.job as JobData, message.supplemental as string | undefined, message.jobId as string | undefined, message.resumeId as string | undefined)).then(sendResponse)
    return true
  }
  if (message.type === 'TAILOR_FROM_MANUAL') {
    keepAlive(tailorFromJob(message.tabId as number, message.job as JobData, !!message.compact, message.supplemental as string | undefined, message.includeSummary !== false, message.jobId as string | undefined, message.previous as TailoredResume | undefined, message.resumeId as string | undefined)).then(sendResponse)
    return true
  }
  if (message.type === 'CHECK_DESIGN') {
    keepAlive(checkUploadedDesign(message.hash as string)).then(() => sendResponse({}))
    return true
  }
  if (message.type === 'ANSWER_REWRITE') {
    keepAlive(writeAnswer(message.request as AnswerRequest)).then(sendResponse)
    return true
  }
  if (message.type === 'CANCEL_RUN') {
    runs.get(String(message.jobId))?.abort()
    sendResponse(null)
    return
  }
  if (message.type === 'GOOGLE_SIGN_IN') {
    keepAlive(handleGoogleSignIn({ productUpdates: message.productUpdates === true })).then(sendResponse)
    return true
  }
})

// Chrome stops a service worker after 30 s with no event or extension API call (#1).
// A letter (write, check, fix) or a tailor run can outlast that, so ping an API every 20 s.
function keepAlive<T>(work: Promise<T>): Promise<T> {
  const ping = setInterval(() => void chrome.runtime.getPlatformInfo(), 20_000)
  return work.finally(() => clearInterval(ping))
}

const runs = new Map<string, AbortController>()

function startRun(id: string): AbortSignal {
  const run = new AbortController()
  runs.set(id, run)
  return run.signal
}

// A stored "loading" status holds back the update prompt (lib/update.ts), so a cancelled run clears its own (#482).
async function endCancelled(key: string, id: string): Promise<{ success: false; error: string }> {
  const stored = (await chrome.storage.local.get(key))[key] as { id?: string } | undefined
  if (stored?.id === id) await chrome.storage.local.remove(key)
  return { success: false, error: 'Cancelled.' }
}

const setCoverJob = (tabId: number, rec: CoverJob) => saveRun('coverJob', tabId, rec)
const setTailorJob = (tabId: number, rec: TailorJob) => saveRun('tailorJob', tabId, rec)

async function failCover(tabId: number, id: string, job: JobData, startedAt: number, error: string): Promise<GenerateResponse> {
  await setCoverJob(tabId, { id, status: 'error', job, error, startedAt })
  return { success: false, error }
}

// Best-effort: a failed save must not turn a finished, already counted hosted run into an error (#24).
async function recordTailored(
  job: JobData,
  resume: TailoredResume,
  id: string = crypto.randomUUID(),
  owner?: { account?: string; saveTo?: string },
): Promise<void> {
  await addToTailoredHistory({ id, job, resume, createdAt: new Date().toISOString(), ...owner }).catch(() => {})
}

// Read once, when a run starts: a switch or an upload during the run doesn't change it (#401, #650).
async function startingResume(id?: string): Promise<ResumeData | undefined> {
  const all = await getResumes().catch(() => [])
  return all.find((r) => r.id === id) ?? all[0]
}

async function failTailor(tabId: number, id: string, job: JobData, startedAt: number, error: string): Promise<TailorResponse> {
  await setTailorJob(tabId, { id, status: 'error', job, error, startedAt })
  return { success: false, error }
}

class ScrapeError extends Error {
  constructor(readonly failure: ScrapeFailure) {
    super(failure.error)
  }
}

// forAnswer: a right-click answer's read (#232), often of an application form
// with no posting on it; the server doesn't count those as failed reads.
async function scrapeTab(tabId: number, { forAnswer = false } = {}): Promise<JobData> {
  const { frameIds, urls } = await listScrapableFrames(tabId)
  const fail = async (error: string, frameId?: number) =>
    new ScrapeError(scrapeFailure(await topFrameUrl(tabId), [...urls.values()], error, frameId === undefined ? undefined : urls.get(frameId)))

  const wantSnapshot = !!SUPABASE_URL && (await hasAgreedToPageRead())
  const results = await preferServerScrapes(await readFrames(tabId, frameIds, wantSnapshot), forAnswer)
  const best = await bestJob(tabId, results)
  if (best) return best

  // Connection errors mean the content script isn't loaded (right after an extension reload), so only
  // deliberate failures carry a site-specific message to show. https://github.com/TheLinc/cover-me/commit/d7700ca5
  const deliberate =
    results.find((r) => !r.ok && !r.connection && r.frameId === 0) ??
    results.find((r) => !r.ok && !r.connection)
  if (deliberate && !deliberate.ok) throw await fail(deliberate.error.message, deliberate.frameId)

  type InlineResult = { title: string; company: string; description: string; url: string; heuristic?: boolean }
  let result: InlineResult | null = null
  let resultFrameId = 0
  try {
    const injections = await chrome.scripting.executeScript({
      target: { tabId, allFrames: true },
      func: inlineScraper,
    })
    const valid = injections
      .map((i) => ({ frameId: i.frameId, r: i.result as InlineResult | null }))
      .filter((x): x is { frameId: number; r: InlineResult } =>
        !!x.r && typeof x.r === 'object' && 'title' in x.r && 'description' in x.r && x.r.description.length > 200)
    // The top frame can be an empty shell whose heuristic grabs nav text while an iframe holds the real
    // posting, so selector results win in any frame. https://github.com/TheLinc/cover-me/commit/d7700ca5
    valid.sort((a, b) =>
      Number(!!a.r.heuristic) - Number(!!b.r.heuristic) ||
      Number(b.frameId === 0) - Number(a.frameId === 0) ||
      b.r.description.length - a.r.description.length)
    result = valid[0]?.r ?? null
    resultFrameId = valid[0]?.frameId ?? 0
  } catch {
  }

  if (result && result.description.length > 200) {
    const url = resultFrameId === 0 ? result.url : await topFrameUrl(tabId) ?? result.url
    return { title: result.title, company: result.company, description: result.description, url }
  }

  throw await fail('Could not read this page. Try refreshing, or paste the job description manually.')
}

// A board's markup change ships by deploying the scrape function, not a store release. Outdated
// bundled scrapers tend to return a wrong or partial job rather than fail, so the server result wins (#3).
async function preferServerScrapes(results: FrameScrape[], forAnswer = false): Promise<FrameScrape[]> {
  const sent = results.filter((r) => r.snapshot)
  if (!SUPABASE_URL || sent.length === 0) return results
  // Nothing leaves the browser until the user agrees to the page-read notice (#29).
  if (!(await hasAgreedToPageRead())) return results
  try {
    const body = JSON.stringify({ pages: sent.map((r) => r.snapshot), ...(forAnswer ? { answer: true } : {}) })
    const gzipped = await new Response(new Blob([body]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()
    const res = await fetch(`${SUPABASE_URL}/functions/v1/scrape`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Encoding': 'gzip', apikey: SUPABASE_PUBLISHABLE_KEY },
      body: gzipped,
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) throw new Error(`scrape function returned ${res.status}`)
    const { results: server } = await res.json() as { results: ({ ok: true; job: JobData } | { ok: false; error: string })[] }
    const byFrame = new Map(sent.map((r, i) => [r.frameId, server[i]]))
    await debugGroup('Scrape — server', { frames: sent.length, read: server.filter((s) => s.ok).length })
    return results.map((r) => withServerRead(r, byFrame.get(r.frameId)))
  } catch (err) {
    await debugGroup('Scrape — server unavailable, using bundled scrapers', { error: err instanceof Error ? err.message : String(err) })
    return results
  }
}

// Serialised via .toString() and run in the page, so it must not reference outer-scope variables. https://github.com/TheLinc/cover-me/commit/a074665d
function inlineScraper(): { title: string; company: string; description: string; url: string; heuristic?: boolean } | null {
  const url = location.href

  // querySelector never pierces shadow roots, and LinkedIn's interop shell renders inside them. https://github.com/TheLinc/cover-me/commit/d7700ca5
  const roots: (Document | ShadowRoot)[] = [document]
  const scanRoots = (root: Document | ShadowRoot): void => {
    for (const el of Array.from(root.querySelectorAll('*'))) {
      const sr = (el as HTMLElement).shadowRoot
      if (sr) {
        roots.push(sr)
        scanRoots(sr)
      }
    }
  }
  scanRoots(document)
  const q = (sel: string): HTMLElement | null => {
    for (const r of roots) {
      const el = r.querySelector(sel)
      if (el) return el as HTMLElement
    }
    return null
  }
  const qa = (sel: string): HTMLElement[] =>
    roots.flatMap((r) => Array.from(r.querySelectorAll(sel)) as HTMLElement[])

  const ldScripts = qa('script[type="application/ld+json"]') as HTMLScriptElement[]
  for (const s of ldScripts) {
    try {
      const d = JSON.parse(s.textContent ?? '') as Record<string, unknown>
      if (d['@type'] === 'JobPosting') {
        const title = String(d.title ?? d.name ?? '')
        const org = d.hiringOrganization as Record<string, unknown> | string | undefined
        const company = typeof org === 'object' ? String(org?.name ?? 'Unknown') : String(org ?? 'Unknown')
        const desc = String(d.description ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
        if (title && desc.length > 100) return { title, company, description: desc, url }
      }
    } catch {}
  }

  if (location.hostname.includes('bamboohr.com')) {
    const titleEl = q('[data-fabric-component="Headline"]')
    const descEl = q('.BambooRichText')
    const title = titleEl?.innerText?.trim() ?? ''
    const description = descEl?.innerText?.trim() ?? ''
    const sub = location.hostname.split('.')[0]
    const company = sub
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .split(/[-_]/)
      .map((w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ')
    if (title && description.length > 200) return { title, company, description, url }
  }

  const firstMatch = (sels: string[]): string => {
    for (const s of sels) {
      const t = q(s)?.innerText?.trim()
      if (t) return t
    }
    return ''
  }
  const atsTitle = firstMatch([
    '[data-qa="job-title"]',
    '[class*="job-title"] h1',
    '.job-title',
    '[class*="posting-title"]',
    'h1[class*="title"]',
    'h1',
  ])
  const atsDesc = firstMatch([
    '[data-qa="job-description"]',
    '#job-details',
    '.posting-description',
    '[class*="job-description"]',
    '#content',
  ])
  if (atsTitle && atsDesc.length > 200) {
    return { title: atsTitle, company: 'Unknown Company', description: atsDesc, url }
  }

  // Skip UI chrome headings: LinkedIn's "0 notifications total" toast counter is the first h2. https://github.com/TheLinc/cover-me/commit/d7700ca5
  const plausible = (el: HTMLElement): boolean => {
    const t = el.innerText?.trim()
    return !!t && t.length > 2 && t.length < 120 && !/^\d/.test(t) && !/notification|skip to|menu/i.test(t)
  }
  const h1 = qa('h1').find(plausible) ?? qa('h2').find(plausible)
  const blocks = qa('div, section, article')
    .filter((el) => (el.innerText?.trim().length ?? 0) > 500)
    .sort((a, b) => (b.innerText?.length ?? 0) - (a.innerText?.length ?? 0))
  const hTitle = h1?.innerText?.trim() ?? ''
  const hDesc = blocks[0]?.innerText?.trim() ?? ''
  if (hTitle && hDesc.length > 200) return { title: hTitle, company: 'Unknown Company', description: hDesc, url, heuristic: true }

  return null
}

async function handleScrapeTab(tabId: number): Promise<ScrapeResponse> {
  try {
    const job = await scrapeTab(tabId)
    return { success: true, job }
  } catch (err) {
    if (err instanceof ScrapeError) return { success: false, error: err.message, failure: err.failure }
    return { success: false, error: err instanceof Error ? err.message : 'Could not read this page.' }
  }
}

async function tailorFromJob(tabId: number, job: JobData, compact: boolean, supplemental?: string, includeSummary = true, jobId?: string, last?: TailoredResume, resumeId?: string): Promise<TailorResponse> {
  const id = jobId ?? crypto.randomUUID()
  const signal = startRun(id)
  const startedAt = Date.now()
  await setTailorJob(tabId, { id, status: 'loading', job, startedAt })
  const resumeData = await startingResume(resumeId)
  // The server stamps only its tailored copy, without the file id this computer knows (#401).
  const source = resumeData && resumeSource(resumeData)
  // A result made from another resume isn't a draft of this one (#650).
  const lastResult = last?.source && resumeData && sourceResume(await getResumes(), last.source)?.id !== resumeData.id ? undefined : last
  // Which file a result came from (#131, #401), its PDF template and accent (#119) and its change list (#461) aren't resume content for the model to revise
  const { sourceHash: _h, designFellBack: _f, source: _s, template: _t, accent: _a, changes: _c, fromAnswers: _fa, ...previous } = lastResult ?? {} as TailoredResume
  try {
    const settings = await getSettings()

    // "Your design" (#131): the user's file sets the page, so there's no
    // compacting, and no summary when the file has none to rewrite.
    let design = await designForTailor(resumeData)
    const asked = { compact, includeSummary }
    const fitLayout = () => {
      const yours = design.design.layout === 'yours'
      compact = yours ? false : asked.compact
      includeSummary = yours && !design.summary ? false : asked.includeSummary
    }
    fitLayout()

    const candidateContext = (await getCandidateContext()).trim()
    const { notes, answers, sent } = await addFacts([candidateContext, supplemental?.trim() ?? ''], { job, resumeText: resumeData?.text, use: 'resume', last: lastResult })
    const finish = async (r: TailoredResume) => {
      const saidNo = (r.toolTies ?? []).filter((t) => findAnswer(answers, t.skill)?.have === false)
      return applyAnswers(addTies(r, [...await getDeclinedTies(), ...saidNo]), answers, sent)
    }
    // A result made with a one-off note holds the user's own input, like an
    // editor edit: marked so the next Regenerate keeps what the note added,
    // even once the note box holds something else (#171).
    const note = supplemental?.trim() || undefined

    await debugGroup('Tailor — scraped job + flags', {
      mode: resolveMode(settings),
      'job.title': job.title,
      'job.company': job.company,
      'job.url': job.url,
      'job.description': job.description,
      'job.description.length': job.description?.length,
      flags: { compact, includeSummary, layout: design.design.layout, fellBack: design.design.fellBack, hasCandidateContext: !!candidateContext, hasSupplemental: !!supplemental, hasPrevious: !!lastResult },
    })

    let lastProgress = ''
    const onProgress = (progress: string): void => {
      if (progress === lastProgress) return
      lastProgress = progress
      void setTailorJob(tabId, { id, status: 'loading', job, startedAt, progress })
    }

    if (resolveMode(settings) === 'hosted') {
      const session = await ensureValidSession()
      if (!session) {
        return failTailor(tabId, id, job, startedAt, 'Sign in to your Cover Me account in Settings.')
      }
      const accountId = await accountResumeId(session, resumeData)
      if (source) source.resumeId = accountId
      const localId = crypto.randomUUID()
      const tier = checkedTier(session)
      const { resume: tailored, savedId } = await tailorViaBackend(job, session.access_token, compact, notes, includeSummary, lastResult && previous, onProgress, localId, design.design, await getResumeLook(source), signal, accountId)
      const resume = { ...await finish(await finishDesign(tailored, design)), ...(source ? { source } : {}) }
      signal.throwIfAborted()
      if (note) resume.hasEdits = true
      // Awaited first: uploadDesignIfPro reads the cached tier (#182)
      const pro = (await tier) === 'hosted_pro'
      if (resume.sourceHash) void uploadDesignIfPro(session)
      await recordTailored(job, resume, localId, {
        ...(savedId === localId ? { account: session.user.id } : {}),
        ...(pro ? { saveTo: session.user.id } : {}),
      })
      // The account saved the ties the tailor suggested, before the extension added or skipped them (#455).
      if (pro && (tailored.toolTies || resume.fromAnswers)) await saveResumeEditToBackend(session.access_token, localId, resume).catch(() => {})
      await setTailorJob(tabId, { id, status: 'done', job, resume, startedAt, entryId: localId, note })
      return { success: true, resume, job }
    }

    if (!settings?.apiKey) {
      return failTailor(tabId, id, job, startedAt, 'No API key set. Open Settings to add your key.')
    }
    if (!resumeData?.text) {
      return failTailor(tabId, id, job, startedAt, 'No resume uploaded. Open Resume to upload yours.')
    }
    const apiKey = await decryptApiKey(settings.apiKey)

    const before = design
    const read = await parseForTailor(design, resumeData, async () => {
      onProgress('Reading your resume (first run only)…')
      const fresh = await parseResumeStructure(resumeData.text, settings.provider, apiKey, signal)
      onProgress('')
      return fresh
    })
    const parsed = read.parsed
    design = read.design
    if (design !== before) fitLayout()

    await debugGroup('Tailor — parsed resume (BYOK, input to model)', {
      parsed,
      bulletsPerRole: parsed.experience?.map((e) => ({ role: e.title, bullets: e.bullets?.length })),
    })

    const tailored = await finish(await finishDesign(await tailorResume({ job, resumeText: resumeData.text, parsed, supplemental: notes, previous: lastResult && previous, compact, includeSummary, ownDesign: design.design.layout === 'yours' && !design.design.fellBack, keepHeadline: design.design.keepHeadline, template: (await getResumeLook(source)).template }, settings.provider, apiKey, onProgress, signal), design))
    signal.throwIfAborted()
    await applySavedLook(tailored, source)
    if (note) tailored.hasEdits = true
    tailored.source = source
    const entryId = crypto.randomUUID()
    await recordTailored(job, tailored, entryId)
    await setTailorJob(tabId, { id, status: 'done', job, resume: tailored, startedAt, entryId, note })
    return { success: true, resume: tailored, job }
  } catch (err) {
    if (signal.aborted) return endCancelled(runKey('tailorJob', tabId), id)
    if (err instanceof RateLimitError) {
      await setTailorJob(tabId, { id, status: 'error', job, error: err.message, errorCode: limitErrorCode(err), startedAt })
      return { success: false, error: err.message, errorCode: limitErrorCode(err) }
    }
    const error = err instanceof Error ? err.message : 'Resume tailoring failed. Please try again.'
    await setTailorJob(tabId, { id, status: 'error', job, error, startedAt })
    return { success: false, error }
  } finally {
    runs.delete(id)
  }
}

async function generateFromJob(tabId: number, job: JobData, supplemental?: string, jobId?: string, resumeId?: string): Promise<GenerateResponse> {
  const id = jobId ?? crypto.randomUUID()
  const signal = startRun(id)
  const startedAt = Date.now()
  await setCoverJob(tabId, { id, status: 'loading', job, startedAt })
  const resume = await startingResume(resumeId)
  let lastProgress = ''
  const onProgress = (progress: string): void => {
    if (progress === lastProgress || signal.aborted) return
    lastProgress = progress
    void setCoverJob(tabId, { id, status: 'loading', job, startedAt, progress })
  }
  try {
    const settings = await getSettings()

    const candidateContext = (await getCandidateContext()).trim()
    const { notes } = await addFacts([candidateContext, supplemental?.trim() ?? ''], { job, resumeText: resume?.text, use: 'text' })
    const userId = (await getSession())?.user?.id
    const recent = recentLines((await getHistory()).filter(ownedBy(userId)).slice(0, 5).map((e) => e.letter))

    await debugGroup('Cover letter — scraped job', {
      mode: resolveMode(settings),
      'job.title': job.title,
      'job.company': job.company,
      'job.url': job.url,
      'job.description': job.description,
      'job.description.length': job.description?.length,
      hasCandidateContext: !!candidateContext,
      hasSupplemental: !!supplemental,
    })

    if (resolveMode(settings) === 'hosted') {
      const session = await ensureValidSession()
      if (!session) {
        return failCover(tabId, id, job, startedAt, 'Sign in to your Cover Me account in Settings.')
      }
      const accountId = await accountResumeId(session, resume)
      const source = resume && { ...resumeSource(resume), resumeId: accountId }
      const [{ letter, ...gaps }, tier] = await Promise.all([generateViaBackend(job, session.access_token, notes, recent, signal, onProgress, accountId), checkedTier(session)])
      signal.throwIfAborted()
      const pro = tier === 'hosted_pro'
      const entry: CoverLetter = {
        id: crypto.randomUUID(),
        job,
        letter,
        createdAt: new Date().toISOString(),
        ...(pro ? { saveTo: session.user.id } : {}),
        source,
      }
      await addToHistory(entry)
      if (pro) {
        saveLetterToBackend(session.access_token, entry)
          .then(() => setEntryAccounts({ letters: { [entry.id]: session.user.id } }))
          .catch(() => {})
      }
      await setCoverJob(tabId, { id, status: 'done', job, letter, ...gaps, source, createdAt: entry.createdAt, startedAt })
      return { success: true, letter, job }
    }

    if (!settings?.apiKey) {
      return failCover(tabId, id, job, startedAt, 'No API key set. Open Settings to add your key.')
    }
    if (!resume?.text) {
      return failCover(tabId, id, job, startedAt, 'No resume uploaded. Open Resume to upload yours.')
    }

    const apiKey = await decryptApiKey(settings.apiKey)
    const letter = await generateCoverLetter(job, resume.text, settings.provider, apiKey, notes, recent, signal, onProgress)
    signal.throwIfAborted()
    const entry: CoverLetter = {
      id: crypto.randomUUID(),
      job,
      letter,
      createdAt: new Date().toISOString(),
      source: resumeSource(resume),
    }
    await addToHistory(entry)
    await setCoverJob(tabId, { id, status: 'done', job, letter, ...letterGaps(resume.text, job, notes), source: entry.source, createdAt: entry.createdAt, startedAt })
    return { success: true, letter, job }
  } catch (err) {
    if (signal.aborted) return endCancelled(runKey('coverJob', tabId), id)
    if (err instanceof RateLimitError) {
      await setCoverJob(tabId, { id, status: 'error', job, error: err.message, errorCode: limitErrorCode(err), startedAt })
      return { success: false, error: err.message, errorCode: limitErrorCode(err) }
    }
    const error = err instanceof Error ? err.message : 'Generation failed. Please try again.'
    await setCoverJob(tabId, { id, status: 'error', job, error, startedAt })
    return { success: false, error }
  } finally {
    runs.delete(id)
  }
}
