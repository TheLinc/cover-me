import { letterLength } from './letter-lint.ts'
import { candidateText, escapeRe, jobOnlyTerms } from './resume-grounding.ts'

// ponytail: US states and regions only; a city ("Spokane") still passes, ranked
// after named requirements. Add a place list if users report one.
const PLACES = 'alabama alaska arizona arkansas california colorado connecticut delaware florida georgia hawaii idaho illinois indiana iowa kansas kentucky louisiana maine maryland massachusetts michigan minnesota mississippi missouri montana nebraska nevada new hampshire jersey mexico york north carolina dakota ohio oklahoma oregon pennsylvania rhode island south tennessee texas utah vermont virginia washington west wisconsin wyoming east northern southern eastern western central midwest canada united states america'.split(' ')

const DATES = 'monday tuesday wednesday thursday friday saturday sunday january february march april may june july august september october november december'.split(' ')

const SKIP = [/^I{2,3}$/, /^(B2B|B2C|SaaS|PTO|EOE|EEO)$/, /^\d[\d,.]*[KMB]?\+?$/i, /^\d+(st|nd|rd|th)$/i, /\d(am|pm)\b/i, /^\d+-(minute|hour|day|week|month|year)s?$/i]

const initials = (title: string) => {
  const first = title.split(/[^A-Za-z]+/).filter(Boolean).map((w) => w[0].toLowerCase())
  return first.flatMap((_, i) => first.slice(i + 1, i + 5).map((_, j) => first.slice(i, i + j + 2).join('')))
}

// jobOnlyTerms splits a name into words ("Six", "Sigma"); rejoin neighbours the
// posting writes together, across "'s", a slash or a version ("WCAG 2.1 AA"). (#397)
function joinNames(terms: string[], description: string): string[] {
  const out: string[] = []
  for (const t of terms) {
    const prev = out[out.length - 1]
    const m = prev ? description.match(new RegExp(`(?<![A-Za-z0-9])${escapeRe(prev)}(?:'s)?(?:\\s+[\\d.]+)?(?:\\s+|/)${escapeRe(t)}(?![A-Za-z0-9])`)) : null
    if (m) out[out.length - 1] = m[0].replace(/\s+/g, ' ')
    else out.push(t)
  }
  return out
}

const words = (s: string) => s.toLowerCase().split(/[^a-z0-9&+#.-]+/).map((w) => w.replace(/^\.+|\.+$/g, '')).filter(Boolean)

// An acronym or a name with digits or inner capitals (ACLS, 6G, NetSuite) is a
// requirement more often than a plain capitalized word, which is often a place. (#397)
const named = (term: string) => term.split(/\s|\//).some((w) => !/^[A-Z][a-z]+('s)?$/.test(w))

export function letterGaps(resumeText: string, job: { title: string; company: string; description: string }, supplemental?: string): { thinResume: boolean; gaps: string[] } {
  const skip = new Set([...words(job.company), ...words(job.title), ...initials(job.title), ...PLACES, ...DATES])
  // An all-caps heading comes back title-cased ("Minimum"), and a run of capitals
  // is shouting ("NO PHONE CALLS"), not acronyms. (#397)
  const shouted = new Set(job.description.match(/\b[A-Z]{2,}(?:[ \t]+[A-Z]{2,}){2,}\b/g)?.flatMap((run) => run.split(/\s+/)))
  const found = jobOnlyTerms(job.description, candidateText(resumeText, supplemental))
    .filter((t) => job.description.includes(t) && !shouted.has(t) && !skip.has(t.toLowerCase()) && !SKIP.some((re) => re.test(t)))
  const terms = joinNames(found, job.description)
  const gaps = [...terms.filter(named), ...terms.filter((t) => !named(t))].slice(0, 3)
  return { thinResume: !letterLength(resumeText).full, gaps }
}
