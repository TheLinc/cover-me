// Cover Me's right-click items on any text box (#232, #473). For "write an answer"
// the page script (content/answer-field.ts) reads the box's question and limit, the
// answer is written here (own key, or the account's answer allowance), and
// the page script types it in.
import { answerViaBackend, ensureValidSession, type AnswerAllowance } from '../lib/auth'
import { buildAnswerPrompt, finishAnswer, type AnswerRevision } from '../lib/ai/answer'
import { callClaude } from '../lib/ai/claude'
import { callOpenAI } from '../lib/ai/openai'
import { decryptApiKey } from '../lib/crypto'
import { answerJobs, groupLocalHistory, jobKey, madeForPosting, newestSource, ownedBy, recentJobs } from '../lib/history'
import { getProfileLinks, LINK_LABELS, type LinkSlot } from '../lib/profile-links'
import { accountResumeId } from '../lib/resume-sync'
import { getJobPicks, jobResume, pickedFor } from '../lib/resumes'
import { addFacts } from '../lib/saved-answers'
import { getCandidateContext, getHistory, getResumes, getSession, getSettings, getTailoredHistory, resolveMode } from '../lib/storage'
import type { JobData, ResumeData } from '../types'

export const ANSWER_MENU_ID = 'cover-me-answer'
const LINK_MENU_PREFIX = 'cover-me-link:'
const MENU_PARENT_ID = 'cover-me'

let menus = Promise.resolve()
let built: string | null = null

// Web pages only: Chrome lets no extension into its own pages or the Web Store (#232).
export function registerAnswerMenu(): Promise<void> {
  menus = menus.then(async () => {
    const links = Object.entries((await getProfileLinks()).links).filter(([, link]) => link)
    const key = JSON.stringify(links)
    if (key === built) return
    built = key
    await chrome.contextMenus.removeAll()
    const add = (item: chrome.contextMenus.CreateProperties) => new Promise<void>((resolve) => {
      chrome.contextMenus.create({ contexts: ['editable'], documentUrlPatterns: ['http://*/*', 'https://*/*'], ...item }, () => {
        void chrome.runtime.lastError
        resolve()
      })
    })
    if (!links.length) return add({ id: ANSWER_MENU_ID, title: 'Cover Me: write an answer' })
    // Our own parent: the one Chrome makes for several items takes the extension's
    // name, and its menus drop a single "&", in a link too (#474).
    await add({ id: MENU_PARENT_ID, title: 'Cover Me' })
    const child = { parentId: MENU_PARENT_ID }
    await add({ ...child, id: ANSWER_MENU_ID, title: 'Write an answer' })
    await add({ ...child, id: 'cover-me-links', type: 'separator' })
    for (const [slot, link] of links) await add({ ...child, id: `${LINK_MENU_PREFIX}${slot}`, title: `${LINK_LABELS[slot as LinkSlot]}: ${link.replaceAll('&', '&&')}` })
  }).catch(() => { built = null })
  return menus
}

export function watchProfileLinks(): void {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && ('resume' in changes || 'profileLinks' in changes)) void registerAnswerMenu()
  })
}

export async function handleLinkClick(info: chrome.contextMenus.OnClickData, tab: chrome.tabs.Tab | undefined, contentScript: string): Promise<void> {
  const tabId = tab?.id
  if (typeof info.menuItemId !== 'string' || !info.menuItemId.startsWith(LINK_MENU_PREFIX) || tabId === undefined) return
  const link = (await getProfileLinks()).links[info.menuItemId.slice(LINK_MENU_PREFIX.length) as LinkSlot]
  if (!link) return
  const frameId = info.frameId ?? 0
  try {
    await chrome.scripting.executeScript({ target: { tabId, frameIds: [frameId] }, files: [contentScript] })
    await chrome.tabs.sendMessage(tabId, { type: 'ANSWER_LINK', link }, { frameId })
  } catch {
    await sayFrameUnreachable(tabId, frameId, contentScript)
  }
}

async function sayFrameUnreachable(tabId: number, frameId: number, contentScript: string): Promise<void> {
  if (frameId === 0) return
  await chrome.scripting.executeScript({ target: { tabId, frameIds: [0] }, files: [contentScript] }).catch(() => {})
  await chrome.tabs.sendMessage(tabId, { type: 'ANSWER_ERROR', error: "Cover Me can't reach this box: it's inside a frame from another site." }, { frameId: 0 }).catch(() => {})
}

export type AnswerResult = { answer: string; allowance?: AnswerAllowance } | { error: string }

export interface AnswerRequest {
  job: JobData
  question: string
  maxLength?: number
  jobSource: 'page' | 'saved'
  revision?: AnswerRevision
}

export async function resumeForJob(job: JobData): Promise<ResumeData | undefined> {
  const mine = ownedBy((await getSession())?.user?.id)
  const groups = groupLocalHistory((await getHistory()).filter(mine), (await getTailoredHistory()).filter(mine))
  return jobResume(await getResumes(), newestSource(madeForPosting(groups, job) ?? groups.find((g) => g.key === jobKey(job)) ?? null), pickedFor(await getJobPicks(), job))
}

export async function writeAnswer({ job, question, maxLength, jobSource, revision }: AnswerRequest): Promise<AnswerResult> {
  try {
    const settings = await getSettings()
    const resume = await resumeForJob(job)
    const { notes: supplemental } = await addFacts([(await getCandidateContext()).trim()], { job, resumeText: resume?.text, use: 'text' })
    if (resolveMode(settings) === 'hosted') {
      const session = await ensureValidSession()
      if (!session) return { error: 'Sign in to your Cover Me account: open Cover Me from the toolbar, then Settings.' }
      return await answerViaBackend(session.access_token, { job, question, maxLength, supplemental, jobSource, revision, resumeId: await accountResumeId(session, resume) })
    }
    if (!settings?.apiKey) return { error: 'No API key set. Open Cover Me from the toolbar, then Settings, to add your key.' }
    if (!resume?.text) return { error: 'No resume uploaded. Open Cover Me from the toolbar to upload yours.' }
    const apiKey = await decryptApiKey(settings.apiKey)
    const prompt = buildAnswerPrompt(job, resume.text, question, maxLength, supplemental, revision)
    const text = `${prompt.context}\n\n${prompt.question}`
    const raw = settings.provider === 'claude' ? await callClaude(text, apiKey) : await callOpenAI(text, apiKey)
    const answer = finishAnswer(raw, maxLength)
    return answer ? { answer } : { error: 'Empty response from AI. Please try again.' }
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Could not write an answer. Please try again.' }
  }
}

export async function handleAnswerClick(
  info: chrome.contextMenus.OnClickData,
  tab: chrome.tabs.Tab | undefined,
  scrapeTab: (tabId: number, opts: { forAnswer: true }) => Promise<JobData>,
  contentScript: string,
): Promise<void> {
  const tabId = tab?.id
  if (info.menuItemId !== ANSWER_MENU_ID || tabId === undefined) return
  const frameId = info.frameId ?? 0
  // Each click's messages carry its id, so a slow answer still lands in its own box (#232).
  const id = crypto.randomUUID()
  const send = (message: Record<string, unknown>) => chrome.tabs.sendMessage(tabId, { ...message, id }, { frameId })

  let field: { ok: boolean; question?: string; maxLength?: number }
  try {
    await chrome.scripting.executeScript({ target: { tabId, frameIds: [frameId] }, files: [contentScript] })
    field = await send({ type: 'ANSWER_START' })
  } catch {
    await sayFrameUnreachable(tabId, frameId, contentScript)
    return
  }
  if (!field.ok || !field.question) return // the page script shows why (#232)

  const page = await scrapeTab(tabId, { forAnswer: true }).catch(() => null)
  const saved = recentJobs(await getHistory(), await getTailoredHistory(), (await getSession())?.user?.id)
  const { jobs, jobSource } = answerJobs(page, saved)
  const job = jobs[0]
  if (!job) {
    await send({ type: 'ANSWER_ERROR', error: "There's no job posting on this page and no saved jobs yet. Open Cover Me from the toolbar on the job posting first." }).catch(() => {})
    return
  }
  await send({ type: 'ANSWER_STATUS', job, jobSource }).catch(() => {})

  const result = await writeAnswer({ job, question: field.question, maxLength: field.maxLength, jobSource })
  await send('answer' in result
    ? { type: 'ANSWER_DONE', answer: result.answer, allowance: result.allowance, job, jobs, jobSource }
    : { type: 'ANSWER_ERROR', error: result.error, job, jobs, jobSource }).catch(() => {})
}
