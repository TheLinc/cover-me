import type { TailoredResume } from './pdf/types'

// Must match migration 020's CHECK and backend/supabase/functions/_shared/application-search.ts.
// Closed covers rejected, withdrawn and never heard back (#99).
export const STAGES = ['applied', 'interviewing', 'offer', 'closed'] as const
export type Stage = typeof STAGES[number]
export const STAGE_LABEL: Record<Stage, string> = { applied: 'Applied', interviewing: 'Interviewing', offer: 'Offer', closed: 'Closed' }

// Must match backend/supabase/functions/_shared/job-input.ts (#661).
export const MAX_DESCRIPTION = 15_000
// Must match backend/supabase/functions/_shared/add-job.ts (#661).
export const MAX_LINK = 2_048

export const PRO_LINE = 'Your letters and resumes on any device with Pro'

export interface StageState {
  stage: Stage
  stageChangedAt: string | null // null means never moved here: imported jobs keep it, so they sort by the day applied (#99)
}

// IDs and dates only, with the ATS score and gaps from plain columns, so the
// server decrypts nothing for the list (#27).
export interface ApplicationSummary extends StageState {
  id: string
  title: string
  company: string
  url: string
  logo?: string
  createdAt: string
  postingSavedAt?: string
  coverLetters: { id: string; createdAt: string }[]
  // editedAt: when the user last edited it in the extension's editor (#118),
  // so the score is from before those edits. Null until then.
  tailoredResumes: { id: string; createdAt: string; atsScore: number | null; atsGaps: string[] | null; editedAt?: string | null }[]
}

export interface ApplicationDetail extends StageState {
  id: string
  title: string
  company: string
  url: string
  createdAt: string
  coverLetters: { id: string; letter: string; createdAt: string }[]
  // design: tailored in a Word file the account keeps, so it downloads in the user's own design (#131).
  tailoredResumes: { id: string; resume: TailoredResume; createdAt: string; design?: boolean }[]
}

export type FileKind = 'letter' | 'resume'

export interface ApplicationsQuery {
  q?: string
  from?: string
  to?: string
  before?: string
  limit?: number
}

export interface ApplicationsPage {
  applications: ApplicationSummary[]
  hasMore: boolean
}

// The function's cap for one page of summaries (#100).
export const PAGE_LIMIT = 200
// ponytail: the newest 1,000, all loaded at once so the page can sort them and filter by stage
// itself. If anyone reaches it, page per stage on the server instead.
export const LIST_LIMIT = 1_000

export function queryFromParams(params: URLSearchParams): ApplicationsQuery {
  const query: ApplicationsQuery = { limit: PAGE_LIMIT }
  for (const key of ['q', 'from', 'to'] as const) {
    const value = params.get(key)
    if (value) query[key] = value
  }
  return query
}

// "To" becomes the start of the next day, so the range covers its whole day. Years
// outside 1-9999 are dropped: JavaScript can't hold some and Postgres rejects the rest (#22).
export function dayRange(from: string, to: string): { from?: string; to?: string } | null {
  const local = (d: string, addDays = 0) => {
    const [y, m, day] = d.split('-').map(Number)
    // new Date(y, …) would turn years 0-99 into 1900-1999 (#22).
    const date = new Date(0)
    date.setFullYear(y, m - 1, day + addDays)
    date.setHours(0, 0, 0, 0)
    // The UTC year is checked too: east of UTC, local 1 January of year 1 is
    // still year 0 in UTC, and that's the instant sent (#22).
    const ok = (year: number) => year >= 1 && year <= 9999
    return ok(date.getFullYear()) && ok(date.getUTCFullYear()) ? date : null
  }
  const start = from ? local(from) : null
  const end = to ? local(to, 1) : null
  if (start && end && start >= end) return null
  const range: { from?: string; to?: string } = {}
  if (start) range.from = start.toISOString()
  if (end) range.to = end.toISOString()
  return range
}

export async function fetchApplications(
  supabaseUrl: string,
  accessToken: string,
  query: ApplicationsQuery = {},
  signal?: AbortSignal,
): Promise<ApplicationsPage | null> {
  try {
    const url = new URL(`${supabaseUrl}/functions/v1/applications`)
    url.searchParams.set('summary', '1')
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== '') url.searchParams.set(key, String(value))
    }
    const timeout = AbortSignal.timeout(5000)
    const res = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: 'no-store',
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    })
    if (!res.ok) return null
    const data = (await res.json()) as { applications?: ApplicationSummary[]; hasMore?: boolean }
    if (!Array.isArray(data.applications)) return null
    return { hasMore: data.hasMore === true, applications: data.applications }
  } catch {
    return null
  }
}

export async function fetchList(supabaseUrl: string, accessToken: string, query: ApplicationsQuery, signal?: AbortSignal): Promise<ApplicationsPage | null> {
  let list = await fetchApplications(supabaseUrl, accessToken, query, signal)
  while (list?.hasMore && list.applications.length < LIST_LIMIT) {
    const loaded = list.applications
    const next = await fetchApplications(supabaseUrl, accessToken, { ...query, before: loaded[loaded.length - 1].createdAt }, signal)
    list = next && { ...next, applications: [...loaded, ...next.applications] }
  }
  return list
}

// Only http(s): an entry pasted by hand has no URL, and any other scheme isn't
// a page to open (#27).
export function postingHost(url: string): string | null {
  try {
    const u = new URL(url)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.hostname.replace(/^www\./, '') : null
  } catch {
    return null
  }
}

export function typedLink(text: string): string | null {
  const link = text.trim()
  if (!link) return ''
  const address = /^[a-z][a-z\d+.-]*:(?!\d)/i.test(link) ? link : `https://${link}`
  if (!postingHost(address)?.includes('.')) return null
  return new URL(address).username ? null : address
}

export const SORTS = ['moved', 'newest', 'oldest', 'company'] as const
export type Sort = typeof SORTS[number]
export const SORT_LABEL: Record<Sort, string> = { moved: 'Recently moved', newest: 'Newest applied', oldest: 'Oldest applied', company: 'Company A to Z' }

const byCompany = new Intl.Collator(undefined, { sensitivity: 'base' })

export function sortApplications(list: ApplicationSummary[], sort: Sort): ApplicationSummary[] {
  // The server's +00:00 and the browser's Z sort wrong as text (#100).
  const desc = (a: string, b: string) => Date.parse(b) - Date.parse(a)
  const compare: Record<Sort, (a: ApplicationSummary, b: ApplicationSummary) => number> = {
    moved: (a, b) => desc(a.stageChangedAt ?? a.createdAt, b.stageChangedAt ?? b.createdAt),
    newest: (a, b) => desc(a.createdAt, b.createdAt),
    oldest: (a, b) => desc(b.createdAt, a.createdAt),
    company: (a, b) => (!a.company !== !b.company ? (a.company ? -1 : 1) : byCompany.compare(a.company, b.company) || desc(a.createdAt, b.createdAt)),
  }
  return [...list].sort(compare[sort])
}

export function newest<T extends { createdAt: string }>(items: T[]): T | undefined {
  return items.reduce<T | undefined>((best, item) => (!best || item.createdAt > best.createdAt ? item : best), undefined)
}

export function toDay(date?: Date): string {
  if (!date) return ''
  const pad = (n: number, w = 2) => String(n).padStart(w, '0')
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function fromDay(day: string): Date | undefined {
  if (!day) return undefined
  const [y, m, d] = day.split('-').map(Number)
  const date = new Date(0)
  date.setFullYear(y, m - 1, d)
  date.setHours(0, 0, 0, 0)
  return Number.isNaN(date.getTime()) ? undefined : date
}

// The time of day keeps two jobs from one date apart, because the list pages by this alone. A
// device clock that runs fast would put today in the future, so the server dates today's (#661).
export function appliedAt(day: string, now = new Date()): string | undefined {
  const date = fromDay(day)
  if (!date || day === toDay(now)) return undefined
  date.setHours(now.getHours(), now.getMinutes(), now.getSeconds(), now.getMilliseconds())
  return date.toISOString()
}
