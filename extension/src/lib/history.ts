import type { ApplicationRecord, CoverLetter, CoverLetterEntry, JobData, ResumeData, ResumeSource, SavedJobRef, TailoredHistoryEntry, TailoredResumeEntry } from '../types'
import { isFormPage, postingKey } from '../content/scrapers/posting-key'
import { HISTORY_LIMIT, TAILORED_HISTORY_LIMIT } from './storage'
import type { SavedJob, UploadResult } from './auth'

export interface SavedPosting { text: string; savedAt: string; fromForm?: true }

export interface JobGroup {
  key: string
  id: string | null
  title: string
  company: string
  url: string
  logo?: string
  posting?: SavedPosting
  latestAt: string
  coverLetters: CoverLetterEntry[]
  tailoredResumes: TailoredResumeEntry[]
  localCoverLetterIds?: string[]
  localTailoredIds?: string[]
  localOnly?: boolean
}

export const knownCompany = (company: string) => !!company && company !== 'Unknown Company'

export const jobKey = (job: Pick<JobData, 'url' | 'company' | 'title'>) => job.url ? postingKey(job.url) : `${job.company}|||${job.title}`

export function jobMadeLine(group: JobGroup): string {
  const score = group.tailoredResumes[0]?.resume.atsScore
  const resume = group.tailoredResumes.length ? `resume${typeof score === 'number' ? ` ${score}` : ''}` : ''
  if (!group.coverLetters.length) return resume.charAt(0).toUpperCase() + resume.slice(1)
  return resume ? `Letter, ${resume}` : 'Letter'
}

// A job board's Apply often leads to the company's own site, a different address for
// the same job, so the company and title match too (#522).
export function madeForPosting(groups: JobGroup[], posting: Pick<JobData, 'title' | 'company' | 'url'> | null | undefined): JobGroup | null {
  if (!posting?.url) return null
  const company = plainName(posting.company)
  const title = plainName(posting.title)
  const key = jobKey(posting)
  return groups.find((g) => jobKey(g) === key)
    ?? (company && title ? groups.find((g) => plainName(g.company) === company && plainName(g.title) === title) : undefined)
    ?? null
}

const plainName = (s = '') => s === 'Unknown Company' ? '' : s.toLowerCase().replace(/\b(inc|llc|ltd|limited|corp|corporation|co|gmbh)\b\.?/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim()

export function newestSource(group: JobGroup | null): ResumeSource | undefined {
  const letter = group?.coverLetters[0]
  const tailored = group?.tailoredResumes[0]
  return (letter?.createdAt ?? '') > (tailored?.createdAt ?? '') ? letter?.source : tailored?.resume.source
}

// The first one, as on the server, though this browser may have dropped its oldest entries (#546).
// A form's can be only its labels, so any read from the posting comes before it (#670).
function firstPosting(kept: SavedPosting | undefined, { job, createdAt }: { job: JobData; createdAt: string }): SavedPosting | undefined {
  if (!job.description?.trim()) return kept
  const fromForm = isFormPage(job.url) || undefined
  if (kept && (kept.fromForm === fromForm ? kept.savedAt <= createdAt : fromForm)) return kept
  return { text: job.description, savedAt: createdAt, fromForm }
}

export function groupLocalHistory(letters: CoverLetter[], tailored: TailoredHistoryEntry[]): JobGroup[] {
  const map = new Map<string, JobGroup>()
  const logoAt = new Map<JobGroup, string>()
  const groupFor = (job: CoverLetter['job'], createdAt: string): JobGroup => {
    const key = jobKey(job)
    let g = map.get(key)
    if (!g) {
      g = { key, id: null, title: job.title, company: job.company, url: job.url, latestAt: createdAt, coverLetters: [], tailoredResumes: [], localCoverLetterIds: [], localTailoredIds: [] }
      map.set(key, g)
    }
    if (isFormPage(g.url) && !isFormPage(job.url)) Object.assign(g, { title: job.title, url: job.url, ...(knownCompany(job.company) && { company: job.company }) })
    if (createdAt > g.latestAt) g.latestAt = createdAt
    g.posting = firstPosting(g.posting, { job, createdAt })
    if (job.logo && createdAt >= (logoAt.get(g) ?? '')) {
      g.logo = job.logo
      logoAt.set(g, createdAt)
    }
    return g
  }
  for (const cl of letters) {
    const g = groupFor(cl.job, cl.createdAt)
    g.coverLetters.push({ id: cl.id, letter: cl.letter, createdAt: cl.createdAt, source: cl.source })
    g.localCoverLetterIds!.push(cl.id)
  }
  for (const tr of tailored) {
    const g = groupFor(tr.job, tr.createdAt)
    g.tailoredResumes.push({ id: tr.id, resume: tr.resume, createdAt: tr.createdAt })
    g.localTailoredIds!.push(tr.id)
  }
  for (const g of map.values()) {
    g.coverLetters.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    g.tailoredResumes.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }
  return Array.from(map.values()).sort((a, b) => b.latestAt.localeCompare(a.latestAt))
}

// A history entry another account than userId saved isn't this user's to send
// or offer (#232, #453); signed out, only entries no account holds are. An own-key
// user is signed out too, and keeps what they made on Free (#682).
export const ownedBy = (userId?: string) => (e: { account?: string; saveTo?: string; savedJob?: SavedJobRef }) =>
  (!e.account || e.account === userId) && (!e.saveTo || e.saveTo === userId) && (!userId || !e.savedJob || e.savedJob.account === userId)

// A Free account's entries name no account, so ownedBy alone would show them to the next person on this browser (#686).
export const madeBy = (owner: string | null) => (e: TailoredHistoryEntry) =>
  ownedBy(owner ?? undefined)(e) && (!e.madeBy || e.madeBy === owner)

// The jobs a right-click answer can be written for when the page has no
// posting (#232): one per posting, newest first. Leaves out jobs saved with
// no posting text, which can't be answered from, and entries that belong to
// another account than userId (signed out: entries no account holds).
export function recentJobs(letters: CoverLetter[], tailored: TailoredHistoryEntry[], userId?: string, limit = 10): JobData[] {
  const byPosting = new Map<string, JobData>()
  const newestFirst = [...letters, ...tailored]
    .filter((e) => ownedBy(userId)(e) && e.job.description?.trim())
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  for (const { job } of newestFirst) {
    const kept = byPosting.get(jobKey(job))
    if (!kept) byPosting.set(jobKey(job), job)
    else if (isFormPage(kept.url) && !isFormPage(job.url)) byPosting.set(jobKey(job), knownCompany(job.company) ? job : { ...job, company: kept.company })
  }
  return [...byPosting.values()].slice(0, limit)
}

// The jobs offered for a right-click answer (#232), the one to write for
// first. The page's job leads when it read one, except that a copy saved from
// the posting takes its place: Lever and Ashby put the form on its own
// page (/apply, /application), which the scrapers can read as a "posting" of
// form text, and the saved copy has the real one. jobSource: whether the
// first job is this page's.
export function answerJobs(page: JobData | null, saved: JobData[]): { jobs: JobData[]; jobSource: 'page' | 'saved' } {
  if (!page) return { jobs: saved, jobSource: 'saved' }
  // Only a form page matches by title and company, since one employer posts many jobs under one title (#232).
  const key = jobKey(page)
  const samePosting = (j: JobData) => !!j.url && (j.url === page.url || (jobKey(j) === key && !isFormPage(j.url)))
  const sameName = (j: JobData) =>
    isFormPage(page.url) && knownCompany(page.company) && j.title.toLowerCase() === page.title.toLowerCase() && j.company.toLowerCase() === page.company.toLowerCase()
  const match = saved.find(samePosting) ?? saved.find(sameName)
  return { jobs: [match ?? page, ...saved.filter((j) => j !== match && jobKey(j) !== key)], jobSource: 'page' }
}

export function capWarning(letters: number, tailored: number): string | null {
  const lists = [
    { count: letters, limit: HISTORY_LIMIT, noun: 'letters', near: HISTORY_LIMIT - 5 },
    { count: tailored, limit: TAILORED_HISTORY_LIMIT, noun: 'tailored resumes', near: TAILORED_HISTORY_LIMIT - 3 },
  ].filter((l) => l.count >= l.near)
  if (lists.length === 0) return null

  const full = lists.filter((l) => l.count >= l.limit)
  const near = lists.filter((l) => l.count < l.limit)
  const sentences: string[] = []
  if (full.length > 0) {
    sentences.push(`This browser keeps your last ${full.map((l) => `${l.limit} ${l.noun}`).join(' and ')}, so the oldest are now being removed.`)
  }
  if (near.length > 0) {
    sentences.push(
      `You've ${full.length > 0 ? 'also ' : ''}saved ${near.map((l) => `${l.count} of ${l.limit} ${l.noun}`).join(' and ')} in this browser.`,
      near.length === 1 ? `After ${near[0].limit}, the oldest are removed to make room.` : 'Past those limits, the oldest are removed to make room.',
    )
  }
  sentences.push('Pro saves all of them to your account, including the ones already here, and you can search them on your dashboard.')
  return sentences.join(' ')
}

// An ID neither confirmed nor failed already belongs to another account.
// The server never overwrites, so nothing else leaves one unsaved (#24).
export function accountUpdates(
  submitted: { letters: string[]; tailored: string[] },
  result: UploadResult,
  userId: string,
  check: boolean,
): { letters: Record<string, string>; tailored: Record<string, string> } {
  const failed = new Set(result.failed)
  const map = (ids: string[], confirmed: string[]) => {
    const mine = new Set(confirmed)
    const out: Record<string, string> = {}
    for (const id of ids) {
      if (mine.has(id)) out[id] = userId
      else if (!check && !failed.has(id)) out[id] = 'other'
    }
    return out
  }
  return { letters: map(submitted.letters, result.letters), tailored: map(submitted.tailored, result.tailored) }
}

// An entry with saveTo set to another account was made while that account was Pro
// and its save failed, so it stays theirs (#24).
export const unclaimed = (userId: string) => (e: { account?: string; saveTo?: string; savedJob?: SavedJobRef }): boolean =>
  !e.account && ownedBy(userId)(e)

export function notHeld<T extends { id: string; account?: string; saveTo?: string; savedJob?: SavedJobRef }>(entries: T[], held: string[], userId: string): { deleted: T[]; localOnly: T[] } {
  const missing = entries.filter((e) => !held.includes(e.id))
  return { deleted: missing.filter((e) => e.account === userId), localOnly: missing.filter(unclaimed(userId)) }
}

interface CheckedEntry { id: string; job: JobData; account?: string; saveTo?: string; savedJob?: SavedJobRef; source?: ResumeSource; resume?: { source?: ResumeSource } }

// Two people who share the browser can apply to one job, so an entry is linked only if it or its resume is this
// account's. The account can hold a posting twice, so deleting one of the two removes nothing (#682).
export function checkSavedJobs(entries: CheckedEntry[], jobs: SavedJob[], userId: string, resumes: ResumeData[]): { deleted: string[]; savedJobs: Record<string, SavedJobRef> } {
  const held = new Set(jobs.map((j) => j.id))
  const byKey = new Map(jobs.map((j) => [jobKey(j), j.id]))
  const savedJobs: Record<string, SavedJobRef> = {}
  const own = resumes.filter((r) => r.accountId === userId && !r.signedOutUpload)
  // Not by resumeId: a file someone puts in this one's place while signed out keeps its ID (#682).
  const fromOwn = (s?: ResumeSource) => own.some((r) => r.filename === s?.filename && Date.parse(r.uploadedAt ?? r.updatedAt) === Date.parse(s.uploadedAt))
  const mine = (e: CheckedEntry) => e.savedJob ? e.savedJob.account === userId : e.account === userId || e.saveTo === userId || fromOwn(e.source ?? e.resume?.source)
  for (const e of entries) {
    const id = byKey.get(jobKey(e.job))
    if (!e.savedJob?.id && id && mine(e)) savedJobs[e.id] = { id, account: userId }
  }
  const gone = (e: CheckedEntry) => !!e.savedJob?.id && e.savedJob.account === userId && !held.has(e.savedJob.id) && !byKey.has(jobKey(e.job))
  return { deleted: entries.filter(gone).map((e) => e.id), savedJobs }
}

// The hosted tailor's copies have no file id, and the account's letters have no
// source at all; the same entry saved here, under the same id, has it, and the posting's text (#546).
// letters and tailored: every local entry, saved to the account or not (#401).
export function withSources(server: JobGroup[], letters: CoverLetter[], tailored: TailoredHistoryEntry[]): JobGroup[] {
  const sources = new Map([...letters.map((l) => [l.id, l.source] as const), ...tailored.map((t) => [t.id, t.resume.source] as const)].filter(([, s]) => s))
  const local = new Map([...letters, ...tailored].map((e) => [e.id, e]))
  return server.map((g) => ({
    ...g,
    posting: [...g.coverLetters, ...g.tailoredResumes].flatMap((e) => local.get(e.id) ?? []).reduce(firstPosting, undefined),
    coverLetters: g.coverLetters.map((c) => (sources.has(c.id) ? { ...c, source: sources.get(c.id) } : c)),
    tailoredResumes: g.tailoredResumes.map((t) => (sources.has(t.id) ? { ...t, resume: { ...t.resume, source: sources.get(t.id) } } : t)),
  }))
}

export function withLocalOnly(server: JobGroup[], letters: CoverLetter[], tailored: TailoredHistoryEntry[], userId: string): JobGroup[] {
  const mine = unclaimed(userId)
  const local = groupLocalHistory(letters.filter(mine), tailored.filter(mine))
    .map((g) => ({ ...g, key: `local:${g.key}`, localOnly: true }))
  return [...server, ...local].sort((a, b) => b.latestAt.localeCompare(a.latestAt))
}

// Counts jobs, not entries, because the list and dashboard count jobs (#24).
export function uploadSummary(letters: CoverLetter[], tailored: TailoredHistoryEntry[], result: UploadResult): { saved: number; other: number; failed: number } {
  const mine = new Set([...result.letters, ...result.tailored])
  const failed = new Set(result.failed)
  const summary = { saved: 0, other: 0, failed: 0 }
  for (const g of groupLocalHistory(letters, tailored)) {
    const ids = [...(g.localCoverLetterIds ?? []), ...(g.localTailoredIds ?? [])]
    if (ids.some((id) => failed.has(id))) summary.failed++
    else if (ids.some((id) => mine.has(id))) summary.saved++
    else summary.other++
  }
  return summary
}

export function uploadMessage(s: { saved: number; other: number; failed: number }): string {
  const apps = (n: number) => `${n} application${n === 1 ? '' : 's'}`
  const sentences = [s.failed > 0 ? `Saved ${apps(s.saved)}.` : `Saved ${apps(s.saved)} to your account.`]
  if (s.other > 0) {
    sentences.push(s.other === 1
      ? '1 was already saved to another account that used this browser, so it stays with it.'
      : `${s.other} were already saved to another account that used this browser, so they stay with it.`)
  }
  if (s.failed > 0) sentences.push(`${s.failed} couldn't be saved, try again.`)
  return sentences.join(' ')
}

// Dated by the newest thing made for the job, like local groups, so a card
// keeps its date once saved (#24).
export function groupsFromApplications(apps: ApplicationRecord[]): JobGroup[] {
  return apps.map((app) => ({
    key: app.id,
    id: app.id,
    title: app.title,
    company: app.company,
    url: app.url,
    logo: app.logo,
    latestAt: [...app.coverLetters, ...app.tailoredResumes].reduce((latest, e) => (e.createdAt > latest ? e.createdAt : latest), app.createdAt),
    coverLetters: app.coverLetters,
    tailoredResumes: app.tailoredResumes,
  })).sort((a, b) => b.latestAt.localeCompare(a.latestAt))
}

export function ownPending(letters: CoverLetter[], tailored: TailoredHistoryEntry[], userId: string): { letters: CoverLetter[]; tailored: TailoredHistoryEntry[] } {
  const mine = <T extends { account?: string; saveTo?: string }>(e: T) => !e.account && e.saveTo === userId
  return { letters: letters.filter(mine), tailored: tailored.filter(mine) }
}

export function filterGroups(groups: JobGroup[], filter: string, kept: (g: JobGroup) => boolean = () => false): JobGroup[] {
  const words = filter.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) return groups
  return groups.filter((g) => {
    if (kept(g)) return true
    const site = URL.canParse(g.url) ? new URL(g.url).hostname.replace(/^www\./, '') : ''
    const text = `${g.title} ${g.company} ${site}`.toLowerCase()
    return words.every((w) => text.includes(w))
  })
}

export function historyDate(iso: string, now = Date.now(), locale?: string): string {
  const d = new Date(iso)
  const secs = Math.floor((now - d.getTime()) / 1000)
  if (secs < 3600) return `${Math.max(1, Math.floor(secs / 60))}m ago`
  if (secs < 86400) return d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
  if (secs < 604800) return d.toLocaleDateString(locale, { weekday: 'short', month: 'short', day: 'numeric' })
  return d.toLocaleDateString(locale, { month: 'short', day: 'numeric' })
}

// Pro accounts swap the device's list for the server's, whose keys differ, so
// the job asked for keeps the card it first got and opens only once (#522).
export function cardKeyOf(g: JobGroup, groups: JobGroup[], asked: JobGroup | undefined, first: string | null): string {
  return g === asked && first !== null && !groups.some((o) => o !== g && o.key === first) ? first : g.key
}
