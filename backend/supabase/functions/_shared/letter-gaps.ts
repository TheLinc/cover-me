import { fullResume } from './letter-lint.ts'
import { candidateText, escapeRe, jobOnlyTerms, mentions, namesTerm } from './resume-grounding.ts'

// ponytail: US states, Canadian provinces and regions only; a city ("Spokane")
// still passes, ranked after named requirements. Add a place list if users report one.
const PLACES = 'alabama alaska arizona arkansas california colorado connecticut delaware florida georgia hawaii idaho illinois indiana iowa kansas kentucky louisiana maine maryland massachusetts michigan minnesota mississippi missouri montana nebraska nevada new hampshire jersey mexico york north carolina dakota ohio oklahoma oregon pennsylvania rhode island south tennessee texas utah vermont virginia washington west wisconsin wyoming dc alberta british columbia manitoba brunswick newfoundland labrador nova scotia ontario prince edward quebec saskatchewan yukon nunavut territories east northern southern eastern western central midwest canada united states america'.split(' ')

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

// A one-word leftover of a name the resume half has ("Manager" from "ServSafe
// Manager") goes back to the whole name, and a standard keeps its number ("ISO 13485"). (#397)
function wholeNames(terms: string[], description: string, candidate: string): string[] {
  const out = terms.map((t) => {
    if (/^[A-Z]{2,}$/.test(t)) {
      const n = description.match(new RegExp(`(?<![A-Za-z0-9])${escapeRe(t)}[ \\t]+(\\d{2,}[A-Z]?)(?![\\w+])`))
      return n ? `${t} ${n[1]}` : t
    }
    if (/\s/.test(t) || named(t)) return t
    const m = description.match(new RegExp(`((?:[A-Z][\\w&+#.'-]*[ \\t]+)+)${escapeRe(t)}(?!\\w)`))
    const left = m ? m[1].trim().split(/[ \t]+/) : []
    let k = left.length
    while (k > 0 && (mentions(candidate, left[k - 1]) || terms.includes(left[k - 1]))) k--
    return [...left.slice(k), t].join(' ')
  })
  return out.filter((t, i) => !out.some((o, j) => j !== i && o !== t && mentions(o, t)))
}

// Items under a requirements heading, or on a line that says required, come
// before what the posting only mentions ("preparing for an IPO"). (#397)
const REQUIRED = /requir|qualif|must|certif|licen|minimum/i
const REQUIRED_HEADING = /^\W*(requirements|qualifications|what (you|we)('|’)?(ll)? need|must[- ]haves?|minimum|you have)\b/i
const OTHER_HEADING = /^\W*(benefits|perks|nice to have|preferred|bonus|responsibilities|what you('|’)ll do|about (us|the role))\b/i
function requiredText(description: string): string {
  let section = false
  return description.split('\n').filter((line) => {
    if (/:\s*$/.test(line) || REQUIRED_HEADING.test(line) || OTHER_HEADING.test(line)) {
      section = !OTHER_HEADING.test(line) && (REQUIRED_HEADING.test(line) || REQUIRED.test(line))
    }
    return section || REQUIRED.test(line)
  }).join('\n')
}

const words = (s: string) => s.toLowerCase().split(/[^a-z0-9&+#.'-]+/).map((w) => w.replace(/^\.+|\.+$/g, '')).filter(Boolean)

const initials = (title: string) => {
  const first = title.split(/[^A-Za-z]+/).filter(Boolean).map((w) => w[0].toLowerCase())
  return first.flatMap((_, i) => first.slice(i + 1, i + 5).map((_, j) => first.slice(i, i + j + 2).join('')))
}

// An acronym or a name with digits or inner capitals (ACLS, 6G, NetSuite) is a
// requirement more often than a plain capitalized word, which is often a place. (#397)
const named = (term: string) => term.split(/[\s/-]/).some((w) => !/^[A-Za-z][a-z]+('s)?$/.test(w))

const nameRuns = (text: string) => text.replace(/(?<!\S)[^A-Z\s]+(?!\S)/g, '\n').split('\n')
  .map((run) => run.trim().replace(/^[^A-Za-z0-9.]+|[^A-Za-z0-9+#]+$/g, '')).filter(Boolean)
const near = (between: string) => between.trim().split(/\s+/).length <= 2
const firstName = (text: string) => nameRuns(text).slice(0, 1).filter((n) => near(text.slice(0, text.indexOf(n))))
const lastName = (text: string) => nameRuns(text).slice(-1).filter((n) => near(text.slice(text.lastIndexOf(n) + n.length)))

function listEnd(items: string[]): string[] {
  const names: string[] = []
  for (const item of items.filter((i) => i.trim()).reverse()) {
    const [name] = lastName(item)
    if (!name) break
    names.push(name)
    if (!item.trim().startsWith(name)) break
  }
  return names
}

const CLAUSE_END = /[;:•()]|[.!?](?=\s|$)|\s[-–—]\s|\s(?:and|plus|&)\s/
const LEVEL = /^(?:Strong|Advanced|Proficient|Solid|Proven|Current|Valid|Either)\s+/

// "VLOOKUP or XLOOKUP" and "an ERP system (NetSuite preferred)" ask for one of
// the things named, so a resume with one lacks nothing on that line. (#577)
function metByOtherChoice(description: string, candidate: string): Set<string> {
  const held = (name: string) => [name, name.replace(LEVEL, '')].some((n) => n.length > 1 && namesTerm(candidate, n))
  const met: string[] = []
  for (const raw of description.split('\n')) {
    const line = raw.replace(/and\/or/gi, 'or').replace(/\s\/\s/g, '/')
    const groups: string[][] = []
    for (const m of line.matchAll(/\(([^()]*)\)/g)) {
      const category = lastName(line.slice(Math.max(0, m.index - 80), m.index).split(CLAUSE_END).pop()!.split(',').pop()!)
      if (!/\b(?:also|plus|bonus)\b/i.test(m[1]) && m[1].split(/[,/]|\sor\s/).flatMap(nameRuns).some(held)) met.push(...category)
      groups.push(...choicesIn(m[1]))
    }
    groups.push(...choicesIn(line.replace(/\([^()]*\)/g, ' ')))
    for (const group of groups) {
      const has = new Set(group.filter(held))
      met.push(...group.filter((name) => has.size > Number(has.has(name))))
    }
  }
  return new Set(met.flatMap((name) => name.split(/[^A-Za-z0-9+#&.-]+/)))
}

function choicesIn(text: string): string[][] {
  return text.split(CLAUSE_END).flatMap((clause) => {
    const slashed = clause.split(',').flatMap(nameRuns).filter((run) => run.includes('/'))
    const parts = clause.replace(/\sor\s(?=[^\s,]+\sor\s)/g, ', ').split(/\sor\s/).map((part) => part.split(','))
    const either = parts.slice(1).map(([next], i) => {
      const before = parts[i]
      return [...listEnd(i > 0 && before.length > 1 ? before.slice(1) : before), ...firstName(next)]
    })
    return [...slashed.map((run) => [run]), ...either].map((names) => names.flatMap((n) => n.split('/')))
  })
}

export function letterGaps(resumeText: string, job: { title: string; company: string; description: string }, supplemental?: string): { thinResume: boolean; gaps: string[] } {
  const description = job.description.split('\n').filter((line) => !BOILERPLATE.test(line)).join('\n')
  // An all-caps heading comes back title-cased ("Minimum") or stays one word
  // ("BENEFITS"), and capitals around "OR" or "PLEASE" are shouting, not acronyms. (#397)
  const shouted = new Set(description.match(/\b[A-Z]{2,}(?:[ \t]+[A-Z]{2,}){2,}\b/g)
    ?.map((run) => run.split(/[ \t]+/)).filter((run) => run.some((w) => COMMON.has(w.toLowerCase()))).flat())
  const heading = (t: string) => /^[A-Z]{6,}$/.test(t) && new RegExp(`^[ \\t]*${t}[ \\t]*:?[ \\t]*$`, 'm').test(description)
  const candidate = candidateText(resumeText, supplemental)
  const met = metByOtherChoice(description, candidate)
  const found = jobOnlyTerms(description, candidate).filter((t) =>
    description.includes(t) && !met.has(t) && !shouted.has(t) && !COMMON.has(t.toLowerCase()) && !heading(t) && !NOISE.some((re) => re.test(t)))
  const company = new Set(words(job.company))
  const skip = new Set([...company, ...words(job.title), ...initials(job.title), ...PLACES, ...DATES])
  const skipped = (w: string) => skip.has(w) || skip.has(w.replace(/s$/, ''))
  const terms = wholeNames(joinNames(found, description), description, candidate)
    .filter((t) => !words(t).every(skipped) && !company.has(words(t)[0].replace(/\+$/, '')))
  const required = requiredText(description)
  const rank = (t: string) => (mentions(required, t) ? 0 : 2) + (named(t) ? 0 : 1)
  const gaps = terms.sort((a, b) => rank(a) - rank(b)).slice(0, 3)
  return { thinResume: !fullResume(resumeText), gaps }
}
