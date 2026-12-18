import type { JobData } from './types.ts'
import { jobFromJsonLd, jsonLdFacts } from './jsonld.ts'

// An ancestor walk, not closest(): linkedom compiles a selector on every call, and
// the title walk asks this per candidate (https://github.com/TheLinc/cover-me/commit/f2d75739).
const CHROME_TAGS = new Set(['NAV', 'HEADER', 'FOOTER'])
const CHROME_ROLES = new Set(['navigation', 'banner', 'complementary'])
function isUIChrome(el: HTMLElement): boolean {
  for (let x: Element | null = el; x; x = x.parentElement) {
    if (CHROME_TAGS.has(x.tagName) || CHROME_ROLES.has(x.getAttribute('role') ?? '')) return true
  }
  return false
}

// LinkedIn's "interop" shell renders the page inside open shadow roots on
// #interop-outlet, which querySelector never pierces (https://github.com/TheLinc/cover-me/commit/d7700ca5).
function collectShadowRoots(root: ParentNode, acc: ShadowRoot[] = []): ShadowRoot[] {
  for (const el of Array.from(root.querySelectorAll<HTMLElement>('*'))) {
    if (el.shadowRoot) {
      acc.push(el.shadowRoot)
      collectShadowRoots(el.shadowRoot, acc)
    }
  }
  return acc
}

function queryDeep<T extends Element>(selector: string): T | null {
  const direct = document.querySelector<T>(selector)
  if (direct) return direct
  for (const sr of collectShadowRoots(document)) {
    const found = sr.querySelector<T>(selector)
    if (found) return found
  }
  return null
}

function parentOrHost(el: HTMLElement): HTMLElement | null {
  if (el.parentElement) return el.parentElement
  const root = el.getRootNode()
  return root instanceof ShadowRoot && root.host instanceof HTMLElement ? root.host : null
}

function isValidJobTitle(text: string): boolean {
  if (!text || text.length < 4 || text.length > 120) return false
  if (/^\d|^[•·]/.test(text)) return false
  const lower = text.toLowerCase()
  const reject = [
    'notification', 'message', 'connection', 'invitation',
    'sign in', 'log in', 'people you can', 'reach out',
    'put your best', 'job alert', 'about the', 'company photo',
    'more jobs', 'skip to', 'job poster', 'verified job',
    'hiring team', 'meet the', 'show all', 'follow',
    'reposted', 'week ago', 'day ago', 'hour ago', 'month ago', 'just now',
    'people clicked', 'clicked apply', 'applicants', 'promoted',
    // Shown once you've applied; plain "application" stays, for titles like
    // "Application Developer" (https://github.com/TheLinc/cover-me/commit/f2d75739)
    'application status', 'see application', 'applied on company site', 'go to company site',
  ]
  return !reject.some(p => lower.includes(p))
}

function tryCurrentLayout(): JobData | null {
  // data-testid outlasts redesigns; LinkedIn's class names are obfuscated (https://github.com/TheLinc/cover-me/commit/b5c6d602)
  const descEl = queryDeep<HTMLElement>('[data-testid="expandable-text-box"]')
  const description = descEl && readDescription(descEl)
  if (!descEl || !description) return null

  const company = findCompanyNearDescription(descEl) ?? 'Unknown Company'

  const found = findTitleBeforeDescription(descEl)
  const about = findAbout(descEl)

  return {
    title: found?.title ?? 'Job Application',
    company,
    description,
    url: window.location.href,
    ...(about ? { about } : {}),
    ...(found ? headerFacts(headerNear(found.p, descEl)) : {}),
  }
}

// "Canada · Reposted 1 week ago · Over 100 people clicked apply", then the
// Remote and Full-time chips, follow the title a few levels up (#541).
function headerNear(titleP: HTMLElement, descEl: HTMLElement): string[] {
  // Across shadow trees the order is random in Chrome (see findCompanyNearDescription), so only a same-tree "after" stops the walk (#541).
  const follows = (el: Element, ref: Element) => {
    const pos = ref.compareDocumentPosition(el)
    return !(pos & Node.DOCUMENT_POSITION_DISCONNECTED) && !!(pos & Node.DOCUMENT_POSITION_FOLLOWING)
  }
  const texts: string[] = []
  for (let el: HTMLElement | null = titleP, depth = 0; el && depth < 4; el = el.parentElement, depth++) {
    for (let sib = el.nextElementSibling, k = 0; sib && k < 4; sib = sib.nextElementSibling, k++) {
      if (sib.contains(descEl) || follows(sib, descEl)) return texts
      texts.push((sib as HTMLElement).innerText ?? '')
    }
  }
  return texts
}

// Each part's length is checked before these run: the server runs them on text anyone can send (#541).
const AGO = /^(reposted )?(\d{1,3} (?:minute|hour|day|week|month|year)s? ago|just now)$/i
const APPLICANTS = /^(?:over )?[\d,]{1,7} (?:people clicked apply|applicants)$|^be among the first [\d,]{1,7} applicants$/i
const PAY = /^[$£€][\d.,]{1,9}K?(?:\/(?:yr|hr|mo))?(?: ?[-–] ?[$£€][\d.,]{1,9}K?(?:\/(?:yr|hr|mo))?)?$/i
const WORKPLACES = new Map<string, JobData['workplace']>([['remote', 'remote'], ['hybrid', 'hybrid'], ['on-site', 'onsite']])

function headerFacts(texts: string[]) {
  const facts: Pick<JobData, 'posted' | 'applicants' | 'workplace' | 'pay'> = {}
  for (const part of texts.flatMap((t) => t.split(/[\n·]/))) {
    if (part.length > 200) continue
    const t = part.replace(/\s+/g, ' ').trim()
    if (!t || t.length > 60) continue
    const ago = t.match(AGO)
    const workplace = WORKPLACES.get(t.toLowerCase())
    if (ago) facts.posted ??= `${ago[1] ? 'Reposted' : 'Posted'} ${ago[2]}`
    else if (APPLICANTS.test(t)) facts.applicants ??= t
    else if (PAY.test(t)) facts.pay ??= t
    else if (workplace) facts.workplace ??= workplace
  }
  return facts
}

// The "About the company" card below the posting: an <h2>, then the company's
// own text in a second expandable box (#453). Only a few siblings after the
// posting are read: a whole-page scan costs too much on the server (#322).
const BOX = 'expandable-text-box'
function findAbout(descEl: HTMLElement): string | undefined {
  let visited = 0
  for (let el: HTMLElement | null = descEl, depth = 0; el && depth < 8; el = parentOrHost(el), depth++) {
    for (let sib = el.nextElementSibling; sib && visited < 40; sib = sib.nextElementSibling, visited++) {
      const heading = sib.tagName === 'H2' ? sib : sib.querySelectorAll('h2')[0]
      if (!heading || !/^about the company$/i.test(heading.textContent?.trim() ?? '')) continue
      for (let s: Element | null = sib, k = 0; s && k < 6; s = s.nextElementSibling, k++) {
        const box = s.getAttribute('data-testid') === BOX ? s : s.querySelectorAll(`[data-testid="${BOX}"]`)[0]
        if (box) return dropMore((box as HTMLElement).innerText ?? '').slice(0, 3000) || undefined
      }
      return undefined
    }
  }
  return undefined
}

// String checks, not a regex: the server runs this on text anyone can send, and
// /\s*(…|\.\.\.)\s*more$/ backtracks quadratically on long whitespace (https://github.com/TheLinc/cover-me/commit/f2d75739).
function dropMore(s: string): string {
  const t = s.trim()
  if (t.slice(-4).toLowerCase() !== 'more') return t
  const u = t.slice(0, -4).trimEnd()
  if (u.endsWith('…')) return u.slice(0, -1).trimEnd()
  if (u.endsWith('...')) return u.slice(0, -3).trimEnd()
  return t
}

// A list can't sit in a <p>, so the HTML parser closes the box's <p> at the first
// list and the rest of the posting follows as siblings, up to the "… more" button or
// divider. Tag checks, not matches(): linkedom compiles a selector per call (https://github.com/TheLinc/cover-me/commit/f2d75739).
const isPostingEnd = (el: Element) => el.tagName === 'HR' || el.getAttribute('data-testid') === 'expandable-text-button'
function postingParts(descEl: HTMLElement): Element[] {
  const p = descEl.parentElement
  if (p?.tagName !== 'P' || !p.parentElement) return [descEl]
  const parts: Element[] = []
  for (let el: Element | null = p; el && !isPostingEnd(el); el = el.nextElementSibling) parts.push(el)
  return parts
}

// Matches how the server's innerText (page.ts) hides elements: their text isn't in
// the container's innerText, so it can't end the posting (https://github.com/TheLinc/cover-me/commit/f2d75739).
const hiddenInMarkup = (el: Element) => el.hasAttribute('hidden') || /display\s*:\s*none/i.test(el.getAttribute('style') ?? '')

function readDescription(descEl: HTMLElement): string {
  const box = dropMore(descEl.innerText ?? '')
  const parts = postingParts(descEl)
  const container = parts[0] === descEl ? null : parts[0].parentElement
  if (!container || !box) return box
  const all = container.innerText ?? ''
  // A box repeating the heading above it shows that heading twice. Accepted: text
  // before the box can't be measured exactly, so skipping it risked cutting the start (https://github.com/TheLinc/cover-me/commit/f2d75739).
  const start = all.indexOf(box.slice(0, 80))
  if (start === -1) return box
  let end = all.length
  // Each search costs text x marker on HTML anyone can send, hence the caps. Once
  // expanded the button is hidden and "Benefits found in job post" ends it instead;
  // lastIndexOf so marker text inside the posting can't end it early (https://github.com/TheLinc/cover-me/commit/f2d75739).
  let searches = 0
  let seen = 0
  for (let el = parts[parts.length - 1].nextElementSibling; el && seen++ < 10 && searches < 3; el = el.nextElementSibling) {
    if (hiddenInMarkup(el)) continue
    const first = (el as HTMLElement).innerText?.trim().split('\n')[0].slice(0, 20)
    if (!first) continue
    searches++
    const at = all.lastIndexOf(first)
    if (at >= start + box.length) { end = at; break }
  }
  // LinkedIn's <br><br> beside a list would stack blank lines (https://github.com/TheLinc/cover-me/commit/f2d75739)
  return dropMore(all.slice(start, end).replace(/\n{3,}/g, '\n\n'))
}

// Outward from the description, so a split pane's job-list cards aren't reached
// first. Named links above it win: the top card's first link is logo-only, and the
// "About the company" card below puts "12,345 followers" in its link. Once that card
// is seen, a link above must share its company, or a job-list card could win (https://github.com/TheLinc/cover-me/commit/f2d75739).
const COMPANY_LINK = 'a[href*="linkedin.com/company/"]'
const linkText = (a: HTMLElement) => {
  const text = a.innerText?.trim().split('\n')[0].trim()
  return text && !/^show (more|all)\b/i.test(text) ? text : undefined
}
const companySlug = (a: Element) => a.getAttribute('href')?.match(/\/company\/([^/?#]+)/)?.[1]

function findCompanyNearDescription(descEl: HTMLElement): string | undefined {
  // A posting can name other companies ("backed by Globex") (https://github.com/TheLinc/cover-me/commit/f2d75739)
  const posting = new Set<Element>(postingParts(descEl))
  // Each level holds the last one's links; judging each once keeps a page full of
  // links at links, not links x levels (https://github.com/TheLinc/cover-me/commit/f2d75739).
  const seen = new Set<Element>()
  // linkedom lets <a> nest, and reading every nested link's text would cost links x
  // subtree (https://github.com/TheLinc/cover-me/commit/f2d75739)
  const skip = (a: Element) => {
    if (posting.has(a)) return true
    for (let x = a.parentElement; x; x = x.parentElement) if (posting.has(x) || seen.has(x)) return true
    return false
  }
  let container: HTMLElement | null = parentOrHost(descEl)
  let depth = 0
  let below: { text: string; slug?: string } | undefined
  while (container && depth < 16) {
    for (const a of Array.from(container.querySelectorAll<HTMLElement>(COMPANY_LINK))) {
      if (seen.has(a)) continue
      const skipped = skip(a)
      seen.add(a)
      if (skipped) continue
      const text = linkText(a)
      if (!text) continue
      // Across trees (light DOM vs the description's shadow root) Chrome sets FOLLOWING
      // or PRECEDING at random and the server neither (https://github.com/TheLinc/cover-me/commit/f2d75739)
      const pos = a.compareDocumentPosition(descEl)
      if (!(pos & Node.DOCUMENT_POSITION_DISCONNECTED) && pos & Node.DOCUMENT_POSITION_FOLLOWING) {
        if (!below || companySlug(a) === below.slug) return text
        continue
      }
      below ??= { text, slug: companySlug(a) }
    }
    container = parentOrHost(container)
    depth++
  }
  if (below) return below.text
  // A logo-only link comes first on most pages, and nested links cost links x subtree (https://github.com/TheLinc/cover-me/commit/f2d75739).
  const read = new Set<Element>()
  for (const root of [document, ...collectShadowRoots(document)]) {
    for (const a of Array.from(root.querySelectorAll<HTMLElement>(COMPANY_LINK))) {
      let nested = false
      for (let x = a.parentElement; x && !nested; x = x.parentElement) nested = read.has(x)
      read.add(a)
      if (nested) continue
      const text = linkText(a)
      if (text) return text
    }
  }
  return undefined
}

// Text nodes only: a title <p>'s badge icons put aria-labels in its innerText (https://github.com/TheLinc/cover-me/commit/b5c6d602).
function firstTextNode(el: HTMLElement): string {
  return Array.from(el.childNodes)
    .filter(n => n.nodeType === Node.TEXT_NODE)
    .map(n => n.textContent?.trim() ?? '')
    .filter(Boolean)
    .join(' ')
    .trim()
}

// The full job page puts the title in a text node; search results use a screen-reader
// span ("Selected, Title (Verified job)") beside an aria-hidden visual one (https://github.com/TheLinc/cover-me/commit/b5c6d602).
function extractTitleFromP(p: HTMLElement): string | undefined {
  const direct = firstTextNode(p)
  if (direct.length >= 8 && isValidJobTitle(direct)) return direct

  // Children by tag, not `:scope > …`: linkedom scans the whole subtree for that, so
  // nested candidates would cost depth x page (https://github.com/TheLinc/cover-me/commit/f2d75739).
  const kids = Array.from(p.children) as HTMLElement[]
  // A title is never a block or long: linkedom nests <p>, so each candidate would read
  // all below it, and the regexes backtrack on long whitespace (https://github.com/TheLinc/cover-me/commit/f2d75739).
  const textOf = (el: HTMLElement) => {
    const t = firstTextNode(el) || (el.querySelector('p, div') ? '' : el.innerText?.trim() ?? '')
    return t.length > 200 ? '' : t
  }

  const visualSpan = kids.find((k) => k.tagName === 'SPAN' && k.getAttribute('aria-hidden') === 'true')
  if (visualSpan) {
    const text = firstTextNode(visualSpan)
    if (text.length >= 8 && isValidJobTitle(text)) return text
  }

  for (const span of kids.filter((k) => k.tagName === 'SPAN')) {
    const cleaned = textOf(span)
      .replace(/^[A-Za-z\s]{1,20},\s*/i, '')
      .replace(/\s*\(verified job\)\s*$/i, '')
      .trim()
    if (cleaned.length >= 8 && isValidJobTitle(cleaned)) return cleaned
  }

  // Only /jobs/view/ links: once you've applied, a "Go to company site" link sits nearer
  // the description than the title. currentJobId= is lost: snapshots drop query strings (https://github.com/TheLinc/cover-me/commit/f2d75739).
  for (const a of kids.filter((k) => k.tagName === 'A' && (k.getAttribute('href') ?? '').includes('/jobs/view/'))) {
    const text = textOf(a)
      .replace(/\s*\(verified job\)\s*/gi, '')
      .trim()
    if (text.length >= 4 && isValidJobTitle(text)) return text
  }

  return undefined
}

// Scoped outward from the description: on search pages document.querySelector would
// return the first job-list card's title (https://github.com/TheLinc/cover-me/commit/2be30759).
function findTitleBeforeDescription(descEl: HTMLElement | null): { title: string; p: HTMLElement } | undefined {
  if (descEl) {
    let container: HTMLElement | null = descEl.parentElement
    let depth = 0
    // A verdict doesn't change with the level; re-judging at each one costs
    // candidates x 12 on a crafted page (https://github.com/TheLinc/cover-me/commit/f2d75739).
    const judged = new Set<Element>()
    while (container && container !== document.body && depth < 12) {
      // In order: the title leads the header, and metadata like "Reposted 1 week ago"
      // follows it (https://github.com/TheLinc/cover-me/commit/2be30759).
      for (const p of Array.from(container.querySelectorAll<HTMLElement>('[data-display-contents="true"] > p'))) {
        if (judged.has(p)) continue
        judged.add(p)
        if (isUIChrome(p)) continue
        // The box's own <p> counts as preceding it, being its parent (https://github.com/TheLinc/cover-me/commit/f2d75739)
        if (p.contains(descEl) || !(p.compareDocumentPosition(descEl) & Node.DOCUMENT_POSITION_FOLLOWING)) continue
        const text = extractTitleFromP(p)
        if (text) return { title: text, p }
      }
      container = parentOrHost(container)
      depth++
    }
  }

  const companyEl = queryDeep<HTMLAnchorElement>('a[href*="linkedin.com/company/"]')
  if (companyEl) {
    let container: HTMLElement | null = companyEl.parentElement
    let depth = 0
    while (container && container !== document.body && depth < 16) {
      const ps = Array.from(container.querySelectorAll<HTMLElement>('p'))
      if (depth > 0 && ps.length > 30) break
      for (const p of ps) {
        if (isUIChrome(p)) continue
        if (descEl && (p.contains(descEl) || !(p.compareDocumentPosition(descEl) & Node.DOCUMENT_POSITION_FOLLOWING))) continue
        const text = extractTitleFromP(p)
        if (text) return { title: text, p }
      }
      container = parentOrHost(container)
      depth++
    }
  }

  return undefined
}

function tryEmbeddedJson(): JobData | null {
  for (const code of Array.from(document.querySelectorAll<HTMLElement>('code[id^="bpr-guid"]'))) {
    try {
      const data = JSON.parse(code.innerText) as Record<string, unknown>
      const included = (data.included ?? []) as Record<string, unknown>[]
      for (const item of included) {
        const type = String(item['$type'] ?? item['entityUrn'] ?? '')
        if (!type.toLowerCase().includes('jobposting')) continue
        const title = (item.title ?? item.jobTitle) as string | undefined
        const rawDesc = item.description as Record<string, string> | string | undefined
        const description = typeof rawDesc === 'object' ? rawDesc?.text : rawDesc
        if (title && description) {
          return { title, company: 'Unknown Company', description, url: window.location.href }
        }
      }
    } catch {}
  }
  return null
}

// LinkedIn's class names from before it obfuscated them. The signed-out /jobs/view/
// page still uses them, often with no JSON-LD (#432).
function tryLegacySelectors(): JobData | null {
  const titleSelectors = [
    'h1.top-card-layout__title',
    'h1.jobs-unified-top-card__job-title',
    '.job-details-jobs-unified-top-card__job-title h1',
    'h1.t-24',
    'h1[class*="job-title"]',
  ]
  const descSelectors = [
    '#job-details',
    '.jobs-description__content',
    '.jobs-description-content__text',
    '.jobs-description-content__text--stretch',
    '[class*="description__content"]',
    '[class*="jobs-description"]',
    '.show-more-less-html__markup',
  ]
  const companySelectors = [
    'a.topcard__org-name-link',
    '.jobs-unified-top-card__company-name a',
    '.job-details-jobs-unified-top-card__company-name a',
  ]

  function first(sels: string[]) {
    for (const s of sels) {
      const t = queryDeep<HTMLElement>(s)?.innerText?.trim()
      if (t) return t
    }
  }

  const title = first(titleSelectors)
  const description = first(descSelectors)
  if (!title || !description) return null

  return {
    title,
    company: first(companySelectors) ?? 'Unknown Company',
    description,
    url: window.location.href,
    ...headerFacts(['.posted-time-ago__text', '.num-applicants__caption'].map((s) => queryDeep<HTMLElement>(s)?.innerText ?? '')),
  }
}

const withJsonLdFacts = (job: JobData | null) => job && { ...jsonLdFacts(job.title), ...job }

export function scrapeLinkedIn(): JobData {
  // The DOM reads the in-focus detail pane; on search pages the embedded JSON holds
  // every listed job, so it can return the wrong one (https://github.com/TheLinc/cover-me/commit/d7700ca5).
  const result =
    tryCurrentLayout() ??
    withJsonLdFacts(tryLegacySelectors() ?? jobFromJsonLd()) ??
    tryEmbeddedJson()

  if (result) return result

  throw new Error(
    'Could not read this LinkedIn job posting. ' +
    'Try opening the job in its own page (linkedin.com/jobs/view/…) and generating again.',
  )
}
