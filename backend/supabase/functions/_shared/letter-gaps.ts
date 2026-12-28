import { fullResume } from './letter-lint.ts'
import { candidateText, escapeRe, jobOnlyTerms, mentions } from './resume-grounding.ts'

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

const OPENER = /^(?:Work|Relevant|Related|Previous|Prior|Professional|Experience|Education|Knowledge|Skills|Training|Coursework|Certifications?|Licen[cs]e)$/
const nameRuns = (text: string) => text.replace(/(?<!\S)(?!\d)[^A-Z\s]+(?!\S)/g, '\n').split('\n')
  .map((run) => run.trim().replace(/^[^A-Za-z0-9.]+|[^A-Za-z0-9+#]+$/g, '')).filter((run) => /[A-Z]/.test(run) && !OPENER.test(run))
const LEAD_IN = /^\W*(?:(?:an?|the|another|other|similar|equivalent)\s+|(?:experience|knowledge|proficiency|skills?)\s+(?:with|in|of)\s+)?$/
const LEAD_OUT = /^\W*(?:(?:experience|knowledge|proficiency|skills?|certifications?|licen[cs]e|preferred)\W*)?$/
const SUBJECT = /\b(?:degree|diploma|bachelor|master|associate|science|arts)\S*\s+in\s+$/i
const firstName = (text: string) => nameRuns(text).slice(0, 1).filter((n) => LEAD_IN.test(text.slice(0, text.indexOf(n))))
const lastName = (text: string) => nameRuns(text).slice(-1).filter((n) => {
  const at = text.lastIndexOf(n)
  return LEAD_OUT.test(text.slice(at + n.length)) && !SUBJECT.test(text.slice(0, at))
})

// "Advanced Excel, SQL or Tableau" can be a skills list that ends in a choice, so
// the items before the last count only after words like "experience with". (#577)
const LIST_LEAD_IN = /\b(?:(?:experience|knowledge|proficiency|proficient|skilled|familiarity|familiar|expertise)\s+(?:with|in|of)|such as|like)\s+$/i
function listEnd(items: string[]): string[] {
  const names: string[] = []
  for (const item of items.filter((i) => i.trim()).reverse()) {
    const [name] = lastName(item)
    if (!name) break
    names.push(name)
    const before = item.slice(0, item.lastIndexOf(name))
    if (LIST_LEAD_IN.test(before)) return names
    if (/\w/.test(before)) break
  }
  return names.slice(0, 1)
}

const CLAUSE_END = /[;:•()]|[.!?](?=\s|$)|\s[-–—]\s|\s(?:and|plus|&)\s/
const OR = /\sor\s(?!(?:more|higher|better)\b)/
const OR_SIMILAR = /^\s*(?:an?\s+)?(?:other|another|similar|equivalent|comparable)\b/
const LEAD = /^(?:(?:Strong|Advanced|Proficient|Solid|Proven|Current|Valid|Either|Use|Know|Manage|Handle|Run|Maintain|Support)|(?:Microsoft|MS)(?=\s(?:Excel|PowerPoint|Outlook)))\s+/
const CATEGORY = /\b((?:(?:ERP|CRM|EHR|EMR|ATS|HRIS|WMS|LMS|POS|CAD|BI)\/?)+)(?:\s(?:systems?|software|platforms?|tools?|experience|knowledge|skills))?\s*$/
const PRODUCT_START = /(?:\bPower|[\w,]\s+[A-Z]\S*)\s$/
const EXAMPLES = /^\s*(?:e\.?g|such as|like)\b/i
const ASKS_MORE = /\b(?:also|required?|must|(?<!\ba\s)plus|bonus)\b/i

function choicesIn(text: string): string[][] {
  return text.split(CLAUSE_END).flatMap((clause) => {
    const parts = clause.split(OR).map((part) => part.split(','))
    const either: string[][] = []
    parts.slice(1).forEach(([next], i) => {
      const before = parts[i]
      const chained = i > 0 && before.length === 1 && nameRuns(before[0])[0] === before[0].trim()
      const name = firstName(next)
      if (!name.length && !OR_SIMILAR.test(next)) either.push([])
      else if (!chained) {
        const list = listEnd(i > 0 && before.length > 1 ? before.slice(1) : before)
        either.push(OR_SIMILAR.test(next) && /\w\s+\w/.test(next) ? list.slice(0, 1) : list)
      }
      either[either.length - 1].push(...name)
    })
    return either
  })
}

// These credentials (CA, MA, PA) are also a state in the resume's address. (#577)
const STATE = /^(?:CA|CT|MA|MD|MS|MT|PA|VA)$/

// "Google Workspace" on a resume isn't Google Ads, and "it" isn't IT, so neither the start
// of a longer name nor the word in lowercase counts. (#577)
function has(candidate: string, name: string): boolean {
  const re = new RegExp(`(?<![A-Za-z0-9])${escapeRe(name)}(?![A-Za-z0-9])`, 'gi')
  return name.length > 1 && [...candidate.matchAll(re)].some((m) => {
    const after = candidate.slice(m.index + name.length, m.index + name.length + 30)
    return (/^[A-Z]+$/.test(name) ? m[0] === name : m[0] !== m[0].toLowerCase()) &&
      !/^[ \t]+(?!Certifi|Licen|Admin|Developer|Skills|Experience)[A-Z][a-z]/.test(after) &&
      !(STATE.test(name) && /,\s*$/.test(candidate.slice(Math.max(0, m.index - 3), m.index)))
  })
}

// "BLS/ACLS" asks for both, so a slash pair isn't a choice. A met category goes from
// every line but product names ("Power BI"): with NetSuite, "ERP records" is met too. (#577)
function withoutMetChoices(description: string, candidate: string): string {
  const known = new Map<string, boolean>()
  const held = (name: string) => {
    if (!known.has(name)) known.set(name, has(candidate, name) || has(candidate, name.replace(LEAD, '')))
    return known.get(name)!
  }
  const tokens = (names: string[]) => names.flatMap((n) => n.split(/[^A-Za-z0-9+#&.-]+/)).map((w) => w.replace(/^\.+/, ''))
  const categories = new Set<string>()
  const lines = description.split(/\n|(?<=[^.][^.][.!?])\s+(?=[A-Z])/).map((raw) => {
    const line = raw.replace(/and\/or/gi, 'or')
    const choices = new Map([line, line.replace(/\([^()]*\)/g, ' ')].flatMap(choicesIn).map((names) => [names.join('/'), names]))
    const met = [...choices.values()].filter((names) => names.some(held)).flat()
    for (const m of line.matchAll(/\(([^()]*)\)/g)) {
      if (ASKS_MORE.test(m[1])) continue
      const before = line.slice(Math.max(0, m.index - 80), m.index)
      const match = CATEGORY.exec(before)
      const category = match && !PRODUCT_START.test(before.slice(0, match.index)) ? match[1].split('/') : undefined
      if (category && m[1].split(/[,/]/).flatMap(nameRuns).some(held)) category.forEach((c) => categories.add(c))
      const examples = m[1].split(',').flatMap(nameRuns)
      if ((category || EXAMPLES.test(m[1])) && !/\sand\s|&/.test(m[1]) && examples.some(held)) met.push(...examples)
    }
    const mentionsMet = new Map<string, number>()
    for (const w of tokens(met)) mentionsMet.set(w, (mentionsMet.get(w) ?? 0) + 1)
    return { raw, mentionsMet }
  })
  return lines.map(({ raw, mentionsMet }) => raw.replace(/[A-Za-z0-9][A-Za-z0-9+#&.-]*/g, (word, at: number) => {
    const w = word.replace(/\.+$/, '')
    const left = mentionsMet.get(w) ?? 0
    if (left) mentionsMet.set(w, left - 1)
    return left || (categories.has(w) && !PRODUCT_START.test(raw.slice(Math.max(0, at - 30), at))) ? '' : word
  })).join('\n')
}

export function letterGaps(resumeText: string, job: { title: string; company: string; description: string }, supplemental?: string): { thinResume: boolean; gaps: string[] } {
  const description = job.description.split('\n').filter((line) => !BOILERPLATE.test(line)).join('\n')
  // An all-caps heading comes back title-cased ("Minimum") or stays one word
  // ("BENEFITS"), and capitals around "OR" or "PLEASE" are shouting, not acronyms. (#397)
  const shouted = new Set(description.match(/\b[A-Z]{2,}(?:[ \t]+[A-Z]{2,}){2,}\b/g)
    ?.map((run) => run.split(/[ \t]+/)).filter((run) => run.some((w) => COMMON.has(w.toLowerCase()))).flat())
  const heading = (t: string) => /^[A-Z]{6,}$/.test(t) && new RegExp(`^[ \\t]*${t}[ \\t]*:?[ \\t]*$`, 'm').test(description)
  const candidate = candidateText(resumeText, supplemental)
  const asked = withoutMetChoices(description, candidate)
  const found = jobOnlyTerms(description, candidate).filter((t) =>
    description.includes(t) && mentions(asked, t) && !shouted.has(t) && !COMMON.has(t.toLowerCase()) && !heading(t) && !NOISE.some((re) => re.test(t)))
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
