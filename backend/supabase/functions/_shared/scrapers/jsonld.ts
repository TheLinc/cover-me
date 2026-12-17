import type { JobData, Salary } from './types.ts'
import { fromTabTitle } from './tabtitle.ts'

// schema.org JobPosting from the page's JSON-LD (microdata further down). Most boards (Lever, Ashby,
// Workable, BambooHR, LinkedIn's signed-out page) embed one, and it names the
// company exactly where the DOM often doesn't.
export function jobFromJsonLd(): JobData | null {
  for (const script of document.querySelectorAll<HTMLScriptElement>('script[type="application/ld+json"]')) {
    let data: unknown
    try {
      data = JSON.parse(script.textContent ?? '')
    } catch {
      continue // malformed JSON-LD — try the next block
    }
    for (const node of flatten(data)) {
      const types = [node['@type']].flat()
      if (!types.includes('JobPosting')) continue
      const title = htmlToText(String(node.title ?? node.name ?? ''))
      const org = node.hiringOrganization as { name?: unknown } | string | undefined
      const company = htmlToText(String((typeof org === 'object' ? org?.name : org) ?? ''))
      const description = htmlToText(String(node.description ?? ''))
      // The tab title is read once, for the posting returned, not per node
      if (title && description.length > 100) {
        return { title, company: company || fromTabTitle().company, description, url: window.location.href }
      }
    }
  }
  return null
}

type Facts = Pick<JobData, 'postedAt' | 'validThrough' | 'salary' | 'workplace'>

// From the JobPosting node for this title, or the only one, whichever board read the posting (#541).
export function jsonLdFacts(title: string): Facts {
  const nodes: Record<string, unknown>[] = []
  for (const script of document.querySelectorAll<HTMLScriptElement>('script[type="application/ld+json"]')) {
    try {
      nodes.push(...flatten(JSON.parse(script.textContent ?? '')).filter((n) => [n['@type']].flat().includes('JobPosting')))
    } catch {
      continue
    }
  }
  const node = nodes.length === 1 ? nodes[0] : nodes.find((n) => htmlToText(String(n.title ?? n.name ?? '')) === title)
  if (!node) return {}
  const facts: Facts = {
    postedAt: date(node.datePosted),
    validThrough: date(node.validThrough),
    salary: salary(node.baseSalary, node.salaryCurrency),
    workplace: [node.jobLocationType].flat().includes('TELECOMMUTE') ? 'remote' : undefined,
  }
  return Object.fromEntries(Object.entries(facts).filter(([, v]) => v !== undefined))
}

const date = (v: unknown) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? v.slice(0, 40) : undefined)

const amount = (v: unknown) => {
  const n = typeof v === 'string' ? Number(v.replace(/[,\s]/g, '')) : v
  return typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : undefined
}

function salary(base: unknown, salaryCurrency: unknown): Salary | undefined {
  if (!base || typeof base !== 'object') return undefined
  const b = base as Record<string, unknown>
  const v = (b.value && typeof b.value === 'object' ? b.value : b) as Record<string, unknown>
  const min = amount(v.minValue) ?? amount(v.value) ?? amount(b.value)
  const max = amount(v.maxValue)
  if (min === undefined && max === undefined) return undefined
  const currency = [b.currency, v.currency, salaryCurrency].find((c): c is string => typeof c === 'string' && /^[A-Z]{3}$/.test(c))
  const unit = [v.unitText, b.unitText].find((u): u is string => typeof u === 'string')?.toUpperCase().slice(0, 10)
  return { min, max: max !== min ? max : undefined, currency, unit }
}

// schema.org JobPosting as microdata (itemprop attributes), which some boards
// use instead of JSON-LD (SmartRecruiters). Values sit in an element's text
// or, for <meta>, its content attribute.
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
  // Outermost sections only: some boards nest responsibilities inside description.
  // Checked by walking each section's ancestors (elements x depth, which the
  // scrape function caps), not by comparing every pair of sections.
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

// A block can be one object, an array, or an @graph of objects.
function flatten(data: unknown): Record<string, unknown>[] {
  if (Array.isArray(data)) return data.flatMap(flatten)
  if (!data || typeof data !== 'object') return []
  const obj = data as Record<string, unknown>
  return [obj, ...flatten(obj['@graph'])]
}

// JSON-LD descriptions are HTML. Keep paragraph and list breaks so the model
// sees the posting's structure, and decode entities (&amp;, &nbsp;).
export function htmlToText(html: string): string {
  // LinkedIn encodes the HTML itself: &lt;strong&gt;…
  if (!html.includes('<') && html.includes('&lt;')) html = decodeEntities(html)
  const text = html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<li[^<>]*>/gi, '\n- ')
    .replace(/<\/(p|div|ul|ol|h[1-6]|tr|section)>/gi, '\n')
    .replace(/<[^<>]*>/g, '') // [^<>], not [^>]: a run of "<" with no ">" backtracked quadratically
  // [^<>] can leave a "<" that pairs up after stripping ("<<b>div>" -> "<div>").
  // Escape what's left so decodeEntities only decodes, never parses a tag; a
  // stray "<" in the text ("a<b") stays as text instead of hiding the rest.
  return decodeEntities(text.replace(/</g, '&lt;'))
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

// Called only on text whose tags are already stripped (or still entity-encoded),
// so parsing just decodes entities. A DOMParser document is inert: nothing in
// it runs or loads.
function decodeEntities(s: string): string {
  return new DOMParser().parseFromString(`<!doctype html><html><body>${s}</body></html>`, 'text/html').body?.textContent ?? ''
}
