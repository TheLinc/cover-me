import type { JobData, Salary } from './types.ts'
import { fromTabTitle } from './tabtitle.ts'

// Most boards embed a JobPosting, and it names the company exactly where the DOM often doesn't (#2).
export function jobFromJsonLd(): JobData | null {
  for (const node of jobPostings()) {
    const title = htmlToText(String(node.title ?? node.name ?? ''))
    const org = node.hiringOrganization as { name?: unknown } | string | undefined
    const company = htmlToText(String((typeof org === 'object' ? org?.name : org) ?? ''))
    const description = htmlToText(String(node.description ?? ''))
    // fromTabTitle scans the page, so only the posting returned pays for it (#208)
    if (title && description.length > 100) {
      return { title, company: company || fromTabTitle().company, description, url: window.location.href }
    }
  }
  return null
}

function jobPostings(): Record<string, unknown>[] {
  return Array.from(document.querySelectorAll<HTMLScriptElement>('script[type="application/ld+json"]')).flatMap((script) => {
    try {
      return flatten(JSON.parse(script.textContent ?? '')).filter((node) => [node['@type']].flat().includes('JobPosting'))
    } catch {
      return []
    }
  })
}

type Facts = Pick<JobData, 'postedAt' | 'validThrough' | 'salary' | 'workplace'>

// Matched by title: a page that swaps jobs in place can keep another job's JSON-LD (#541).
export function jsonLdFacts(title: string): Facts {
  const same = (t: string) => t.replace(/\s+/g, ' ').trim().toLowerCase()
  const node = jobPostings().find((n) => same(htmlToText(String(n.title ?? n.name ?? ''))) === same(title))
  if (!node) return {}
  return {
    postedAt: date(node.datePosted),
    validThrough: date(node.validThrough),
    salary: salary(node.baseSalary, node.salaryCurrency),
    workplace: [node.jobLocationType].flat().includes('TELECOMMUTE') ? 'remote' : undefined,
  }
}

const date = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) && !Number.isNaN(Date.parse(v)) ? v.slice(0, 40) : undefined)

const amount = (v: unknown) => {
  const n = typeof v === 'string' ? Number(v.replace(/[,\s]/g, '')) : v
  return typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : undefined
}

function salary(base: unknown, salaryCurrency: unknown): Salary | undefined {
  if (!base || typeof base !== 'object') return undefined
  const b = base as Record<string, unknown>
  const v = (b.value && typeof b.value === 'object' ? b.value : b) as Record<string, unknown>
  const min = amount(v.minValue) ?? amount(v.value)
  const max = amount(v.maxValue)
  if (min === undefined && max === undefined) return undefined
  const currency = [b.currency, v.currency, salaryCurrency].find((c): c is string => typeof c === 'string' && /^[A-Z]{3}$/.test(c))
  const unit = [v.unitText, b.unitText].find((u): u is string => typeof u === 'string')?.toUpperCase().slice(0, 10)
  return { min, max: max !== min ? max : undefined, currency, unit }
}

// SmartRecruiters marks the posting with microdata instead of JSON-LD (#5).
const MICRODATA_SECTIONS = ['description', 'responsibilities', 'qualifications', 'skills',
  'experienceRequirements', 'educationRequirements', 'incentives', 'jobBenefits']

export function jobFromMicrodata(): JobData | null {
  const posting = document.querySelector<HTMLElement>('[itemscope][itemtype*="schema.org/JobPosting"]')
  if (!posting) return null
  const value = (el: Element | null | undefined) =>
    (el?.getAttribute('content') ?? (el as HTMLElement | null)?.innerText ?? '').trim()
  const title = value(posting.querySelector('[itemprop="title"]'))
  const org = posting.querySelector('[itemprop="hiringOrganization"]')
  const company = value(org?.querySelector('[itemprop="name"]')) || value(org) || fromTabTitle().company
  // Outermost sections only: some boards nest responsibilities inside description. Ancestor
  // walks cost elements x depth, which the scrape function caps; comparing pairs would not (#5).
  const sections = Array.from(posting.querySelectorAll<HTMLElement>(MICRODATA_SECTIONS.map((p) => `[itemprop="${p}"]`).join(',')))
  const isSection = new Set<Element>(sections)
  const outermost = (el: HTMLElement) => {
    for (let p = el.parentElement; p && p !== posting; p = p.parentElement) if (isSection.has(p)) return false
    return true
  }
  const description = sections
    .filter(outermost)
    .map((el) => el.innerText.trim())
    .filter(Boolean)
    .join('\n\n')
  if (!title || description.length < 100) return null
  return { title, company, description, url: window.location.href }
}

// One shared list: copying at each level was quadratic in the nesting, which JSON-LD anyone sends can choose (#541).
function flatten(data: unknown, into: Record<string, unknown>[] = []): Record<string, unknown>[] {
  if (Array.isArray(data)) {
    for (const item of data) flatten(item, into)
  } else if (data && typeof data === 'object') {
    const obj = data as Record<string, unknown>
    into.push(obj)
    flatten(obj['@graph'], into)
  }
  return into
}

// JSON-LD descriptions are HTML: breaks are kept so the model sees the posting's structure (#2).
export function htmlToText(html: string): string {
  // LinkedIn escapes the HTML in its JSON-LD (&lt;strong&gt;), so it's decoded before tags are stripped (#2)
  if (!html.includes('<') && html.includes('&lt;')) html = decodeEntities(html)
  const text = html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<li[^<>]*>/gi, '\n- ')
    .replace(/<\/(p|div|ul|ol|h[1-6]|tr|section)>/gi, '\n')
    .replace(/<[^<>]*>/g, '') // [^>] backtracked quadratically on a run of "<" with no ">" (#21)
  // A "<" left over can pair up after stripping ("<<b>div>"), so what's left is escaped and
  // decodeEntities never parses a tag (#21).
  return decodeEntities(text.replace(/</g, '&lt;'))
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

// Its input never holds a raw "<", and a DOMParser document is inert: nothing in it runs or loads (#3).
function decodeEntities(s: string): string {
  return new DOMParser().parseFromString(`<!doctype html><html><body>${s}</body></html>`, 'text/html').body?.textContent ?? ''
}
