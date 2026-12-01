import { letterLength } from './letter-lint.ts'
import { candidateText, escapeRe, jobOnlyTerms } from './resume-grounding.ts'

// ponytail: US states, Canadian provinces and regions only; a city ("Spokane")
// still passes, ranked after named requirements. Add a place list if users report one.
const PLACES = 'alabama alaska arizona arkansas california colorado connecticut delaware florida georgia hawaii idaho illinois indiana iowa kansas kentucky louisiana maine maryland massachusetts michigan minnesota mississippi missouri montana nebraska nevada new hampshire jersey mexico york north carolina dakota ohio oklahoma oregon pennsylvania rhode island south tennessee texas utah vermont virginia washington west wisconsin wyoming alberta british columbia manitoba brunswick newfoundland labrador nova scotia ontario prince edward quebec saskatchewan yukon nunavut territories east northern southern eastern western central midwest canada united states america'.split(' ')

const DATES = 'monday tuesday wednesday thursday friday saturday sunday january february march april may june july august september october november december'.split(' ')

const COMMON = new Set('a an and are as at be by do for from in is it no not of on or our please the this to we with you your'.split(' '))

const NOISE = [
  /^I{2,3}$/,
  /^(B2B|B2C|SaaS|PTO|WFH|RRSP|EOE|EEO|USD|CAD|GBP|EUR|AUD|Resume|CV)$/,
  /^\d[\d,.]*[KMB]?\+?$/i,
  /^\d+(st|nd|rd|th)$/i,
  /\d(a|p|am|pm)\b/i,
  /^\d+-(minute|hour|day|week|month|year)s?$/i,
  /^([A-Z][a-z]?\.)+[A-Z]$/,
]

// Equal-opportunity, privacy and accommodation paragraphs name no requirement. (#397)
const BOILERPLATE = /equal (employment )?opportunit|affirmative action|privacy (notice|policy)|reasonable accommodation/i

const ACRONYM = /^[A-Z0-9&+#.-]+$/

// jobOnlyTerms splits a name into words ("Six", "Sigma"); rejoin neighbours the
// posting writes together on one line, across "'s", a slash or a version
// ("WCAG 2.1 AA"). Two acronyms side by side are a list ("BLS ACLS"). (#397)
function joinNames(terms: string[], description: string): string[] {
  const out: string[] = []
  for (const t of terms) {
    const prev = out[out.length - 1]
    const m = prev ? description.match(new RegExp(`(?<![A-Za-z0-9])${escapeRe(prev)}(?:'s)?(?:[ \\t]+[\\d.]+[ \\t]+|(?<space>[ \\t]+)|/)${escapeRe(t)}(?![A-Za-z0-9])`)) : null
    const list = m?.groups?.space && ACRONYM.test(prev.split(' ').pop()!) && ACRONYM.test(t)
    if (m && !list) out[out.length - 1] = m[0].replace(/[ \t]+/g, ' ')
    else out.push(t)
  }
  return out
}

const words = (s: string) => s.toLowerCase().split(/[^a-z0-9&+#.'-]+/).map((w) => w.replace(/^\.+|\.+$/g, '')).filter(Boolean)

const initials = (title: string) => {
  const first = title.split(/[^A-Za-z]+/).filter(Boolean).map((w) => w[0].toLowerCase())
  return first.flatMap((_, i) => first.slice(i + 1, i + 5).map((_, j) => first.slice(i, i + j + 2).join('')))
}

// An acronym or a name with digits or inner capitals (ACLS, 6G, NetSuite) is a
// requirement more often than a plain capitalized word, which is often a place. (#397)
const named = (term: string) => term.split(/[\s/-]/).some((w) => !/^[A-Za-z][a-z]+('s)?$/.test(w))

export function letterGaps(resumeText: string, job: { title: string; company: string; description: string }, supplemental?: string): { thinResume: boolean; gaps: string[] } {
  const description = job.description.split('\n').filter((line) => !BOILERPLATE.test(line)).join('\n')
  // An all-caps heading comes back title-cased ("Minimum") or stays one word
  // ("BENEFITS"), and capitals around "OR" or "PLEASE" are shouting, not acronyms. (#397)
  const shouted = new Set(description.match(/\b[A-Z]{2,}(?:[ \t]+[A-Z]{2,}){2,}\b/g)
    ?.map((run) => run.split(/[ \t]+/)).filter((run) => run.some((w) => COMMON.has(w.toLowerCase()))).flat())
  const heading = (t: string) => /^[A-Z]{6,}$/.test(t) && new RegExp(`^[ \\t]*${t}[ \\t]*:?[ \\t]*$`, 'm').test(description)
  const found = jobOnlyTerms(description, candidateText(resumeText, supplemental)).filter((t) =>
    description.includes(t) && !shouted.has(t) && !COMMON.has(t.toLowerCase()) && !heading(t) && !NOISE.some((re) => re.test(t)))
  const company = new Set(words(job.company))
  const skip = new Set([...company, ...words(job.title), ...initials(job.title), ...PLACES, ...DATES])
  const skipped = (w: string) => skip.has(w) || skip.has(w.replace(/s$/, ''))
  const terms = joinNames(found, description).filter((t) => !words(t).every(skipped) && !company.has(words(t)[0].replace(/\+$/, '')))
  const gaps = [...terms.filter(named), ...terms.filter((t) => !named(t))].slice(0, 3)
  return { thinResume: !letterLength(resumeText).full, gaps }
}
