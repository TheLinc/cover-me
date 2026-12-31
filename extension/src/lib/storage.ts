import type { AppMode, AuthSession, CoverLetter, ParsedResume, ResumeData, Settings, TailoredHistoryEntry } from '../types'
import type { GenerationCount, ReviewAsk } from './review-ask'
import { tieLabel, type ToolTie } from './ai/tool-ties'
import { runRecords, runsWith } from './tab-state'
import { type Answer, type Change, EMPTY, type Experience, skillKey } from './experience'

export const HISTORY_LIMIT = 50

export async function getSettings(): Promise<Settings | null> {
  const { settings } = await chrome.storage.local.get('settings')
  return (settings as Settings) ?? null
}

export async function saveSettings(settings: Settings): Promise<void> {
  await chrome.storage.local.set({ settings })
}

// Installs from before modes existed saved only a key, so a key without a
// mode means BYOK (#16).
export function resolveMode(settings: Settings | null | undefined): AppMode {
  return settings?.mode ?? (settings?.apiKey ? 'byok' : 'hosted')
}

export async function getMode(): Promise<AppMode> {
  return resolveMode(await getSettings())
}

// A resume added while signed out isn't in the account, so it doesn't count
// for the welcome tab's resume step there (#108).
export function setupState(settings: Settings | null, session: AuthSession | null, resume: ResumeData | null): { ready: boolean; hasResume: boolean } {
  const account = resolveMode(settings) === 'hosted'
  return {
    ready: account ? !!session : !!settings?.apiKey,
    hasResume: !!resume?.text && !(account && session && resume.signedOutUpload),
  }
}

export function watchSetup(onChange: () => void): () => void {
  const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
    if (area === 'local' && ['settings', 'session', 'resume'].some((k) => k in changes)) onChange()
  }
  chrome.storage.onChanged.addListener(listener)
  return () => chrome.storage.onChanged.removeListener(listener)
}

export async function getResume(): Promise<ResumeData | null> {
  const { resume } = await chrome.storage.local.get('resume')
  return (resume as ResumeData) ?? null
}

export const MAX_RESUMES = 5

// The selected one first. It stays under `resume`, where builds before #650 kept the only one.
export async function getResumes(): Promise<ResumeData[]> {
  const { resume, otherResumes } = await chrome.storage.local.get(['resume', 'otherResumes'])
  return [...(resume ? [resume as ResumeData] : []), ...((otherResumes as ResumeData[]) ?? [])]
}

// The popup, the welcome tab and the worker all change the list, so each change
// reads and writes it under one lock (#650). Node, which runs the tests, has no Web Locks.
export function withLock<T>(name: string, run: () => Promise<T>): Promise<T> {
  return navigator.locks ? navigator.locks.request(name, run) as Promise<T> : run()
}

export function changeResumes(change: (all: ResumeData[]) => ResumeData[] | Promise<ResumeData[]>): Promise<ResumeData[]> {
  return withLock('resumes', async () => {
    const before = await getResumes()
    const after = await change(before)
    if (after === before || (!after.length && !before.length)) return before
    const [resume, ...otherResumes] = after
    if (resume) await chrome.storage.local.set({ resume, ...(otherResumes.length || before.length > 1 ? { otherResumes } : {}) })
    else {
      await rememberAccount(before.find((r) => r.accountId)?.accountId)
      await chrome.storage.local.remove(['resume', 'otherResumes', 'profileLinks'])
    }
    await pruneDesignFiles()
    return after
  })
}

// Whose browser this was once no resume here says so, for the shared-computer rule in saveUpload (#650).
async function rememberAccount(id: string | undefined): Promise<void> {
  if (id) await chrome.storage.local.set({ lastAccount: id })
}

export async function getLastAccount(): Promise<string | undefined> {
  return (await chrome.storage.local.get('lastAccount')).lastAccount as string | undefined
}

// The account's pick when this computer last saw or sent one. A pick made here since
// then wins without comparing this computer's clock with the server's (#650).
export async function getAccountPick(): Promise<string | undefined> {
  return (await chrome.storage.local.get('accountPick')).accountPick as string | undefined
}

export async function setAccountPick(id: string): Promise<void> {
  await chrome.storage.local.set({ accountPick: id })
}

export async function updateResume(which: (r: ResumeData) => boolean, update: (r: ResumeData) => ResumeData): Promise<void> {
  await changeResumes((all) => (all.some(which) ? all.map((r) => (which(r) ? update(r) : r)) : all))
}

export async function saveParsedResume(parsed: ParsedResume, text: string): Promise<void> {
  await updateResume((r) => r.text === text, (r) => ({ ...r, parsed }))
}

export async function getHistory(): Promise<CoverLetter[]> {
  const { history } = await chrome.storage.local.get('history')
  return (history as CoverLetter[]) ?? []
}

export async function addToHistory(letter: CoverLetter): Promise<void> {
  const history = await getHistory()
  history.unshift(letter)
  await chrome.storage.local.set({ history: history.slice(0, HISTORY_LIMIT) })
  await countGeneration().catch(() => {}) // A rating-prompt count that fails must not fail a finished run (#96).
}

export async function saveHistory(letters: CoverLetter[]): Promise<void> {
  await chrome.storage.local.set({ history: letters.slice(0, HISTORY_LIMIT) })
}

export async function deleteFromHistory(id: string): Promise<void> {
  const history = await getHistory()
  await chrome.storage.local.set({ history: history.filter((l) => l.id !== id) })
  await pruneDesignFiles()
}

// Tailored resumes are 5 to 15 KB each, so History keeps fewer of them than letters (#17).
export const TAILORED_HISTORY_LIMIT = 20

export async function getTailoredHistory(): Promise<TailoredHistoryEntry[]> {
  const { tailoredHistory } = await chrome.storage.local.get('tailoredHistory')
  return (tailoredHistory as TailoredHistoryEntry[]) ?? []
}

export async function addToTailoredHistory(entry: TailoredHistoryEntry): Promise<void> {
  const list = await getTailoredHistory()
  await chrome.storage.local.set({ tailoredHistory: [entry, ...list].slice(0, TAILORED_HISTORY_LIMIT) })
  await pruneDesignFiles().catch(() => {})
  await countGeneration().catch(() => {}) // A rating-prompt count that fails must not fail a finished run (#96).
}

export async function deleteFromTailoredHistory(id: string): Promise<void> {
  const list = await getTailoredHistory()
  await chrome.storage.local.set({ tailoredHistory: list.filter((e) => e.id !== id) })
  await pruneDesignFiles()
}

// The user's uploaded PDF and Word files (#131, #401), each under an id
// (fileId in lib/resume-file.ts, or the SHA-256 of an older Word file), kept
// for as long as a resume or a History entry uses it, so an older entry
// still downloads in the design it was tailored in.
// Base64: storage holds JSON. parsed: Word only, the parse the upload check
// matched against, which places the tailored text later.
export interface DesignFile { data: string; parsed?: ParsedResume }

const designKey = (hash: string) => `designFile:${hash}`

export async function getDesignFile(hash: string): Promise<DesignFile | null> {
  const key = designKey(hash)
  const got = await chrome.storage.local.get(key)
  return (got[key] as DesignFile) ?? null
}

export async function saveDesignFile(hash: string, file: DesignFile): Promise<void> {
  await chrome.storage.local.set({ [designKey(hash)]: file, designFiles: [...new Set([...(await getDesignHashes()), hash])] })
}

// An index of stored files, so History can label an entry before loading its file (#131).
export async function getDesignHashes(): Promise<string[]> {
  const { designFiles } = await chrome.storage.local.get('designFiles')
  return (designFiles as string[]) ?? []
}

async function pruneDesignFiles(): Promise<void> {
  const [stored, resumes, tailored, letters] = await Promise.all([getDesignHashes(), getResumes(), getTailoredHistory(), getHistory()])
  const inUse = new Set([
    ...resumes.flatMap((r) => [r.design?.hash, r.file?.id]),
    ...tailored.flatMap((e) => [e.resume.sourceHash, e.resume.source?.fileId]),
    ...letters.map((e) => e.source?.fileId),
  ])
  const unused = stored.filter((h) => !inUse.has(h))
  if (unused.length === 0) return
  await chrome.storage.local.remove(unused.map(designKey))
  await chrome.storage.local.set({ designFiles: stored.filter((h) => inUse.has(h)) })
}

// Every successful generation goes through one of the two history adds, so
// they count it for the rating prompt (#96).
async function countGeneration(): Promise<void> {
  const gen = await getGenerationCount()
  await chrome.storage.local.set({ generationCount: { count: (gen?.count ?? 0) + 1, firstAt: gen?.firstAt ?? new Date().toISOString() } })
}

export async function getGenerationCount(): Promise<GenerationCount | null> {
  const { generationCount } = await chrome.storage.local.get('generationCount')
  return (generationCount as GenerationCount) ?? null
}

export async function getReviewAsk(): Promise<ReviewAsk | null> {
  const { reviewAsk } = await chrome.storage.local.get('reviewAsk')
  return (reviewAsk as ReviewAsk) ?? null
}

export async function saveReviewAsk(ask: ReviewAsk): Promise<void> {
  await chrome.storage.local.set({ reviewAsk: ask })
}

export async function getWhatsNew(): Promise<string | null> {
  const { whatsNew } = await chrome.storage.local.get('whatsNew')
  return (whatsNew as string) ?? null
}

export async function saveWhatsNew(version: string): Promise<void> {
  await chrome.storage.local.set({ whatsNew: version })
}

export async function clearWhatsNew(): Promise<void> {
  await chrome.storage.local.remove('whatsNew')
}

export async function isAnswersNewsSeen(): Promise<boolean> {
  const { answersNews } = await chrome.storage.local.get('answersNews')
  return answersNews === 'seen'
}

export async function markAnswersNewsSeen(): Promise<void> {
  await chrome.storage.local.set({ answersNews: 'seen' })
}

export async function isSidePanelNewsPending(): Promise<boolean> {
  const { sidePanelNews } = await chrome.storage.local.get('sidePanelNews')
  return sidePanelNews === 'pending'
}

export async function markSidePanelNewsSeen(): Promise<void> {
  await chrome.storage.local.set({ sidePanelNews: 'seen' })
}

export async function isPrivacyNewsPending(): Promise<boolean> {
  const { privacyNews } = await chrome.storage.local.get('privacyNews')
  return privacyNews === 'pending'
}

// The privacy policy promises people who agreed to the old one a notice (#462). A new
// install is marked seen, so a later update doesn't announce what it always had (#650).
export async function settleNews(reason: 'install' | 'update'): Promise<void> {
  const keys = ['privacyNews', 'postingNews', 'resumesNews']
  const stored = await chrome.storage.local.get(keys)
  const unset = keys.filter((k) => stored[k] === undefined)
  await chrome.storage.local.set(Object.fromEntries(unset.map((k) => [k, reason === 'update' ? 'pending' : 'seen'])))
}

export async function markPrivacyNewsSeen(): Promise<void> {
  await chrome.storage.local.set({ privacyNews: 'seen' })
}

export async function isPostingNewsPending(): Promise<boolean> {
  const { postingNews } = await chrome.storage.local.get('postingNews')
  return postingNews === 'pending'
}

export async function markPostingNewsSeen(): Promise<void> {
  await chrome.storage.local.set({ postingNews: 'seen' })
}

export async function isResumesNewsPending(): Promise<boolean> {
  const { resumesNews } = await chrome.storage.local.get('resumesNews')
  return resumesNews === 'pending'
}

export async function markResumesNewsSeen(): Promise<void> {
  await chrome.storage.local.set({ resumesNews: 'seen' })
}

export async function setEntryAccounts(updates: { letters?: Record<string, string>; tailored?: Record<string, string> }): Promise<void> {
  // Write only the lists that change: the background may be adding to the
  // other one at the same moment (#24).
  const mark = <T extends { id: string; account?: string }>(list: T[], accounts: Record<string, string> = {}): T[] | null =>
    list.some((e) => accounts[e.id]) ? list.map((e) => (accounts[e.id] ? { ...e, account: accounts[e.id] } : e)) : null
  const write: Record<string, unknown> = {}
  if (updates.letters && Object.keys(updates.letters).length > 0) {
    const history = mark(await getHistory(), updates.letters)
    if (history) write.history = history
  }
  if (updates.tailored && Object.keys(updates.tailored).length > 0) {
    const tailoredHistory = mark(await getTailoredHistory(), updates.tailored)
    if (tailoredHistory) write.tailoredHistory = tailoredHistory
  }
  if (Object.keys(write).length > 0) await chrome.storage.local.set(write)
}

export async function getUploadAsked(): Promise<string[]> {
  const { uploadAsked } = await chrome.storage.local.get('uploadAsked')
  return (uploadAsked as string[]) ?? []
}

export async function markUploadAsked(userId: string): Promise<void> {
  const asked = await getUploadAsked()
  if (!asked.includes(userId)) await chrome.storage.local.set({ uploadAsked: [...asked, userId] })
}

export async function getSession(): Promise<AuthSession | null> {
  const { session } = await chrome.storage.local.get('session')
  return (session as AuthSession) ?? null
}

export async function saveSession(session: AuthSession): Promise<void> {
  await chrome.storage.local.set({ session })
}

export function watchSession(onChange: (session: AuthSession | null) => void): () => void {
  return watchLocalKey('session', (value) => onChange((value as AuthSession) ?? null))
}

export function watchGoogleSignInError(onError: (message: string) => void): () => void {
  return watchLocalKey('googleSignInError', (value) => { if (value) onError(value as string) })
}

export function watchSessionEnded(onEnded: () => void): () => void {
  return watchLocalKey('sessionEnded', (value) => { if (value) onEnded() })
}

export function watchResumes(onChange: (resumes: ResumeData[]) => void): () => void {
  const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
    if (area === 'local' && ('resume' in changes || 'otherResumes' in changes)) void getResumes().then(onChange)
  }
  chrome.storage.onChanged.addListener(listener)
  return () => chrome.storage.onChanged.removeListener(listener)
}

function watchLocalKey(key: string, onChange: (newValue: unknown) => void): () => void {
  const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
    if (area === 'local' && key in changes) onChange(changes[key].newValue)
  }
  chrome.storage.onChanged.addListener(listener)
  return () => chrome.storage.onChanged.removeListener(listener)
}

// The worker saves the error because the popup that started Google sign-in
// may have closed by then (#16).
export async function saveGoogleSignInError(message: string): Promise<void> {
  await chrome.storage.local.set({ googleSignInError: message })
}

export async function takeGoogleSignInError(): Promise<string> {
  const { googleSignInError } = await chrome.storage.local.get('googleSignInError')
  if (googleSignInError) await chrome.storage.local.remove('googleSignInError')
  return (googleSignInError as string) ?? ''
}

// An untagged resume belonged to the account that was signed in. Tag it so
// the next account on this browser can't claim it (#16).
export async function clearSession(): Promise<void> {
  const session = await getSession()
  await rememberAccount(session?.user?.id)
  if (session?.user?.id) await updateResume((r) => !!r.text && !r.accountId, (r) => ({ ...r, accountId: session.user.id }))
  // The tier belonged to that account, so the next one caches its own (#16).
  await chrome.storage.local.remove(['session', 'cachedTier'])
  if (session?.user?.id) await forgetAccountAnswers(session.user.id)
}

// Unsent changes stay, so they go out when the account signs back in (#687).
function forgetAccountAnswers(id: string): Promise<void> {
  return withLock('saved-answers', async () => {
    const { savedAnswers } = await chrome.storage.local.get('savedAnswers') as { savedAnswers?: Saved }
    if (!savedAnswers?.[id]) return
    const { synced: _, ...kept } = entryOf(savedAnswers, id)
    await chrome.storage.local.set({ savedAnswers: { ...savedAnswers, [id]: { ...kept, list: EMPTY } } })
  })
}

export type Owner = string

export const OWN_KEY = 'own-key'

// Two people can use one browser, so each list is kept under its account, apart from own-key answers (#686).
export interface Entry { list: Experience; unsent?: Change[]; held?: Answer[]; local?: string[]; synced?: true; offered?: true; claimedBy?: string }
export type Saved = Record<Owner, Entry>

// An account's list from before #687 has no unsent. It was promised to stay on this computer, so it is held here, used but not sent.
// local keeps its skills, so a Remove then Undo stays here too (#687).
export function entryOf(saved: Saved, owner: Owner): Entry {
  const e = saved[owner]
  if (owner === OWN_KEY) return e ?? { list: EMPTY }
  if (!e) return { list: EMPTY, unsent: [] }
  return e.unsent ? e : { list: { ...EMPTY, asked: e.list.asked }, unsent: [], held: e.list.answers, local: e.list.answers.map((a) => skillKey(a.skill)) }
}

export async function endSession(): Promise<void> {
  if (resolveMode(await getSettings()) === 'hosted') await chrome.storage.local.set({ sessionEnded: true })
  await clearSession()
}

export async function clearFailedRuns(): Promise<void> {
  const failed = runsWith(await runRecords(), 'error')
  if (failed.length) await chrome.storage.local.remove(failed)
}

export async function takeSessionEnded(): Promise<boolean> {
  const { sessionEnded } = await chrome.storage.local.get('sessionEnded')
  if (sessionEnded) await chrome.storage.local.remove('sessionEnded')
  return !!sessionEnded
}

// "Remember me" used to keep an encrypted password here. The worker deletes any
// leftover copy on every install and update: https://github.com/TheLinc/cover-me/commit/0f03141b7f9e5edd2546d1be9bd0bc4b9a347dce
export async function clearSavedLogin(): Promise<void> {
  await chrome.storage.local.remove('savedLogin')
}

// Missing until the user decides. Only true sends the page copy, so a missing
// or unreadable value never does (#29).
export const PAGE_READ_KEY = 'pageReadAgreed'

export async function getPageReadChoice(): Promise<boolean | undefined> {
  const { pageReadAgreed } = await chrome.storage.local.get(PAGE_READ_KEY)
  return typeof pageReadAgreed === 'boolean' ? pageReadAgreed : undefined
}

export async function hasAgreedToPageRead(): Promise<boolean> {
  return (await getPageReadChoice()) === true
}

export async function setPageReadChoice(agreed: boolean): Promise<void> {
  await chrome.storage.local.set({ [PAGE_READ_KEY]: agreed })
}

export function watchPageReadChoice(cb: (agreed: boolean | undefined) => void): () => void {
  const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
    if (area !== 'local' || !(PAGE_READ_KEY in changes)) return
    const next = changes[PAGE_READ_KEY].newValue
    cb(typeof next === 'boolean' ? next : undefined)
  }
  chrome.storage.onChanged.addListener(listener)
  return () => chrome.storage.onChanged.removeListener(listener)
}

// "Not now" lasts until the browser restarts, so it lives in session storage (#29).
export async function isPageReadNoticeSnoozed(): Promise<boolean> {
  const { pageReadNotNow } = await chrome.storage.session.get('pageReadNotNow')
  return pageReadNotNow === true
}

export async function snoozePageReadNotice(): Promise<void> {
  await chrome.storage.session.set({ pageReadNotNow: true })
}

export type PendingSignUp = { email: string; sentAt: number }

export async function getPendingSignUp(): Promise<PendingSignUp | null> {
  const { pendingSignUp } = await chrome.storage.session.get('pendingSignUp')
  return (pendingSignUp as PendingSignUp) ?? null
}

export async function savePendingSignUp(pending: PendingSignUp): Promise<void> {
  await chrome.storage.session.set({ pendingSignUp: pending })
}

export async function clearPendingSignUp(): Promise<void> {
  await chrome.storage.session.remove('pendingSignUp')
}

export async function getCachedTier(): Promise<string | null> {
  const { cachedTier } = await chrome.storage.local.get('cachedTier')
  return (cachedTier as string) ?? null
}

export async function saveCachedTier(tier: string): Promise<void> {
  await chrome.storage.local.set({ cachedTier: tier })
}

// Kept apart from the per-job fields so "Write another" doesn't clear it:
// https://github.com/TheLinc/cover-me/commit/46f809a1dc946cf6964c9e2ad9a400323d9bada5
export async function getCandidateContext(): Promise<string> {
  const { candidateContext } = await chrome.storage.local.get('candidateContext')
  return (candidateContext as string) ?? ''
}

export async function saveCandidateContext(text: string): Promise<void> {
  await chrome.storage.local.set({ candidateContext: text })
}

// Apart from "About you", where naming the skill at all would count as having it (#455).
export async function getDeclinedTies(): Promise<ToolTie[]> {
  const { declinedTies } = await chrome.storage.local.get('declinedTies')
  return (declinedTies as ToolTie[]) ?? []
}

export async function setTieDeclined({ skill, via }: ToolTie, declined: boolean): Promise<void> {
  const others = (await getDeclinedTies()).filter((d) => tieLabel(d).toLowerCase() !== tieLabel({ skill, via }).toLowerCase())
  await chrome.storage.local.set({ declinedTies: declined ? [...others, { skill, via }] : others })
}
