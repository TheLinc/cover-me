import { MAX_LINK, toDay, typedLink, type Stage } from './applications'

// Must match backend/supabase/functions/_shared/import-jobs.ts and add-job.ts (#661).
export const MAX_IMPORT = 500
const MAX_NAME = 200
const UNSAVABLE = /[\p{Cc}\p{Cs}]/u

export const FIELDS = ['title', 'company', 'link', 'date', 'stage'] as const
export type Field = typeof FIELDS[number]
export type Columns = Record<Field, number | null>
export type DayOrder = 'month' | 'day'

export function decodeList(file: ArrayBuffer): string | null {
  const bytes = new Uint8Array(file)
  const starts = (...head: number[]) => head.every((b, i) => bytes[i] === b)
  const utf16 = starts(0xff, 0xfe) ? 'utf-16le' : starts(0xfe, 0xff) ? 'utf-16be' : null
  let text: string
  try {
    text = new TextDecoder(utf16 ?? 'utf-8', { fatal: true }).decode(bytes)
  } catch {
    text = new TextDecoder('windows-1252').decode(bytes)
  }
  return text.includes('\0') ? null : text
}

function split(text: string, separator: string): string[][] {
  const quoted = new RegExp(` *"([^"]*(?:""[^"]*)*)" *(?=[${separator}\\r\\n]|$)`, 'y')
  const plain = new RegExp(`[^${separator}\\r\\n]*`, 'y')
  const rows: string[][] = [[]]
  for (let at = 0; ;) {
    quoted.lastIndex = plain.lastIndex = at
    const quote = quoted.exec(text)
    const cell = quote ? quote[1].replaceAll('""', '"') : plain.exec(text)![0]
    rows[rows.length - 1].push(cell.trim())
    at = quote ? quoted.lastIndex : plain.lastIndex
    if (at >= text.length) break
    if (text[at] !== separator) rows.push([])
    at += text.startsWith('\r\n', at) ? 2 : 1
  }
  return rows.filter((row) => row.some(Boolean))
}

export function parseTable(text: string): string[][] {
  const list = text.replace(/^\uFEFF?(sep=.\r?\n)?/i, '')
  const tabbed = split(list, '\t')
  const fit = (rows: string[][]) => (rows[0]?.length - 1) * rows.filter((r) => r.length === rows[0].length).length
  const rows = tabbed.filter((r) => r.length > 1).length * 2 > tabbed.length
    ? tabbed
    : [split(list, ','), split(list, ';')].reduce((a, b) => (fit(b) > fit(a) ? b : a))
  const width = rows.reduce((most, r) => Math.max(most, r.findLastIndex(Boolean) + 1), 0)
  return rows.map((r) => Array.from({ length: width }, (_, i) => r[i] ?? ''))
}

export const toTable = (rows: string[][]) =>
  rows.map((r) => r.map((c) => (/^"|[\t\r\n]/.test(c) ? `"${c.replaceAll('"', '""')}"` : c)).join('\t')).join('\n')

const NAMES: Record<Field, RegExp[]> = {
  title: [/^(job|position|role|vacancy|posting) (title|name)$/, /^(title|role|position)$/, /^(job|opening|vacancy|job role|job position|(role|position|job) applied for)$/],
  company: [/^(hiring )?(company|employer|organi[sz]ation|business|firm)( name)?$/],
  link: [/^((job|posting|listing|application|apply|vacancy|post|job (posting|listing|post|ad)) )?(url|link)$/, /^link to (the )?(job|posting|listing|job posting)$/, /^(job )?(posting|listing|ad|advert)$/],
  date: [/^(date )?(applied|submitted)( (on|at|date))?$|^(application|submission) date$|^date (of application|sent)$/, /^(date )?(created|added|saved)( (on|at|date))?$|^creation date$/, /^date$/],
  stage: [/^((application|job|current) )?(status|stage)$/, /^(list|list name|column|phase|progress|outcome|result)$/],
}
const YES_NO = /^(y|yes|n|no|true|false|x|✓|✔)$/i
const JOB_WORDS = /\b(manager|assistant|analyst|engineer|developer|designer|coordinator|specialist|director|associate|administrator|representative|supervisor|clerk|nurse|teacher|accountant|consultant|technician|officer|lead|head|intern|driver|cook|sales|marketing|operations|receptionist|bookkeeper|secretary|cashier|planner|recruiter|advisor|paralegal|controller)\b/i
const VALUE_NAMES = /\b(when|day|date|month|year|applied|deadline|ref|reference|id|number|web|website|site|url|link|pay|salary|rate|wage|phone)\b/
const isJob = (cell: string) => JOB_WORDS.test(cell)
const hasWords = (cell: string) => /\p{L}/u.test(cell)
const LINKED = /^(https?:\/\/|www\.)/i

const named = (cell: string) => cell.replace(/\(.*?\)/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/[^a-z]+/g, ' ').trim()
const readableDate = (cell: string) => Boolean(blankIfNone(cell)) && 'day' in readDates([cell]).dates[0]

export function namesKnown(rows: string[][]): boolean {
  const first = rows[0] ?? []
  if (first.some((c) => LINKED.test(c) || readableDate(c))) return false
  const found = (field: Field) => first.some((c) => NAMES[field].some((re) => re.test(named(c))))
  return found('title') || found('company') || FIELDS.filter(found).length > 1
}

export function hasHeader(rows: string[][]): boolean {
  return namesKnown(rows) || (rows[0] ?? []).some((name, column) => {
    const values = rows.slice(1).map((r) => r[column]).filter(blankIfNone)
    return VALUE_NAMES.test(named(name)) && values.length > 0 && values.every((c) => !hasWords(c) || LINKED.test(c) || readableDate(c))
  })
}

export function guessColumns(rows: string[][], header: boolean, taken: (number | null)[] = []): Columns {
  const columns: Columns = { title: null, company: null, link: null, date: null, stage: null }
  const width = rows[0]?.length ?? 0
  const share = (column: number, test: (cell: string) => boolean) => {
    const cells = rows.slice(header ? 1 : 0).map((r) => r[column]).filter(blankIfNone).slice(0, 50)
    return cells.length ? cells.filter(test).length / cells.length : 0
  }
  if (header) {
    const names = rows[0].map(named)
    for (const field of FIELDS) {
      const byName = (fits: (column: number) => boolean) => {
        for (const re of NAMES[field]) columns[field] ??= names.map((n, i) => (re.test(n) && fits(i) ? i : -1)).find((i) => i >= 0) ?? null
      }
      if (field === 'date') byName((i) => share(i, readableDate) > 0)
      byName((i) => field !== 'date' || share(i, (c) => YES_NO.test(c)) === 0)
    }
    const used = Object.values(columns)
    if (columns.title === null && columns.company === null) {
      const found = guessColumns(rows.slice(1), false, used)
      return Object.fromEntries(FIELDS.map((f) => [f, columns[f] ?? found[f]])) as Columns
    }
    const jobs = names.findIndex((_, i) => !used.includes(i) && share(i, isJob) > 0.5)
    return { ...columns, title: columns.title ?? (jobs < 0 ? null : jobs) }
  }
  const left = Array.from({ length: width }, (_, i) => i).filter((i) => !taken.includes(i))
  const take = (test: (cell: string) => boolean) => {
    const best = left.reduce<number | null>((a, b) => (share(b, test) > (a === null ? 0.5 : share(a, test)) ? b : a), null)
    if (best !== null) left.splice(left.indexOf(best), 1)
    return best
  }
  columns.link = take((c) => LINKED.test(c))
  columns.date = take((c) => readableDate(c) && !NO_YEAR.test(c)) ?? take(readableDate)
  columns.stage = take((c) => c.length < 30 && readStage(c) !== null)
  const [a = null, b = null] = left.filter((i) => share(i, hasWords) > 0.5)
  const swap = a !== null && b !== null && share(b, isJob) > share(a, isJob)
  return { ...columns, title: swap ? b : a, company: swap ? a : b }
}

type ReadDate = { day: string; noYear?: true } | { problem: 'unreadable' | 'future' }

const blankIfNone = (cell: string) => (/^(n\/?a|none|null|[-–—]+)$/i.test(cell.trim()) ? '' : cell.trim())

const TIME = '(?:[T,\\s]+(?:at\\s+)?\\d{1,2}:\\d{2}.*)?$'
const WEEKDAY = '^(?:(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\\.?,?\\s+)?'
const YEAR = "(?:,?[\\s-]+'?(\\d{4}|\\d{2}))?"
const YEAR_FIRST = new RegExp(`^(\\d{4})([-/.])(\\d{1,2})\\2(\\d{1,2})${TIME}`)
const NUMBERS = new RegExp(`^(\\d{1,2})([-/.])(\\d{1,2})\\2(\\d{4}|\\d{2})${TIME}`)
const NO_YEAR = /^(\d{1,2})\/(\d{1,2})$/
const MONTH_DAY = new RegExp(`${WEEKDAY}([a-z]{3,9})\\.?[\\s-]+(\\d{1,2})(?:st|nd|rd|th)?${YEAR}${TIME}`, 'i')
const DAY_MONTH = new RegExp(`${WEEKDAY}(\\d{1,2})(?:st|nd|rd|th|\\.)?[\\s-]+(?:of\\s+)?([a-z]{3,9})\\.?${YEAR}${TIME}`, 'i')
const ZONED = /\d{2}:\d{2}.*(?:Z|[+-]\d{2}:?\d{2})$/
const NO_TIME = /[T ]00:00(:00(\.0+)?)?(Z|\+00:?00)$/
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']

function realDay(year: number, month: number, day: number): string | null {
  const date = new Date(year, month - 1, day)
  return year > 1970 && date.getMonth() === month - 1 && date.getDate() === day ? toDay(date) : null
}

export function readDates(values: string[], usual: DayOrder = 'month', chosen: DayOrder | null = null, now = new Date()): { dates: ReadDate[]; order: DayOrder; settled: boolean; unsure: string | null } {
  const today = toDay(now)
  const fullYear = (year: string) => (year.length > 2 ? +year : 2000 + +year < now.getFullYear() - 10 ? NaN : 2000 + +year)
  const latest = (month: number, day: number) => [0, 1].map((ago) => realDay(now.getFullYear() - ago, month, day)).find((d) => d && d <= today) ?? null
  const cells = values.map((value) => {
    const text = blankIfNone(value)
    const [, a, , b, year] = NUMBERS.exec(text) ?? []
    if (a) return { text, either: { month: realDay(fullYear(year), +a, +b), day: realDay(fullYear(year), +b, +a) } }
    const [, c, d] = NO_YEAR.exec(text) ?? []
    return { text, either: c ? { month: latest(+c, +d), day: latest(+d, +c) } : null }
  })
  const open = cells.flatMap(({ either }) => (either && either.month !== either.day ? [either] : []))
  const only = (test: (day: string | null) => boolean) => new Set(open.flatMap((e): DayOrder[] => (test(e.month) === test(e.day) ? [] : test(e.month) ? ['month'] : ['day'])))
  const possible = only((d) => d !== null)
  const past = only((d) => d !== null && d <= today)
  const settled = possible.size === 1
  const order = chosen ?? (settled ? [...possible][0] : possible.size === 0 && past.size === 1 ? [...past][0] : usual)

  const written = (text: string): ReadDate => {
    const iso = YEAR_FIRST.exec(text)
    if (iso) {
      const here = ZONED.test(text) && !NO_TIME.test(text) ? new Date(text) : null
      const day = here && !Number.isNaN(here.getTime()) ? toDay(here) : realDay(+iso[1], +iso[3], +iso[4])
      return day ? { day } : { problem: 'unreadable' }
    }
    const [, m1, d1, y1] = MONTH_DAY.exec(text) ?? []
    const [, d2, m2, y2] = DAY_MONTH.exec(text) ?? []
    const name = (m1 ?? m2)?.toLowerCase()
    const month = name ? MONTHS.findIndex((m) => m.startsWith(name === 'sept' ? 'sep' : name)) + 1 : 0
    if (!month) return { problem: 'unreadable' }
    const [day, year] = [+(d1 ?? d2), y1 ?? y2]
    if (year) {
      const read = realDay(fullYear(year), month, day)
      return read ? { day: read } : { problem: 'unreadable' }
    }
    const last = latest(month, day)
    return last ? { day: last, noYear: true } : { problem: 'unreadable' }
  }

  const dates = cells.map(({ text, either }): ReadDate => {
    if (!text) return { day: '' }
    const day = either && (either[order] ?? either.month ?? either.day)
    const read: ReadDate = either ? (day ? { day, ...(NO_YEAR.test(text) && { noYear: true }) } : { problem: 'unreadable' }) : written(text)
    return 'day' in read && read.day > today ? { problem: 'future' } : read
  })
  const example = settled && !chosen ? null : cells.find(({ either: e }) => e && e.month && e.day && e.month !== e.day)?.text
  return { dates, order, settled, unsure: example ?? null }
}

export function readStage(text: string): Stage | 'saved' | null {
  const said = text.toLowerCase().replace(/[^a-z]+/g, ' ').replace(/\bno (offers?|interviews?|responses?|reply|replies) yet\b/g, 'waiting').trim()
  if (!text.trim()) return 'applied'
  if (/reject|withdr|declin|archiv|closed|not (selected|interested|accepted|hired)|no (offer|interview)|no (response|reply|longer)|ghosted|unsuccessful|turned down|expired/.test(said)) return 'closed'
  if (/\bsaved\b|wish ?list|bookmark|recently viewed|^viewed$|^interested$|(not|haven ?t|didn ?t|never) (yet )?(apply|applied)\b|^(did |have )?(not|haven ?t|didn ?t|never|to|will) (yet )?submit(ted)?\b|\bunapplied\b|\b(to|will) apply\b|^apply\b|applying|not started/.test(said)) return 'saved'
  if (/offer|negotiat|hired/.test(said)) return 'offer'
  if (/interview|phone screen|screening|on ?site|assessment/.test(said)) return 'interviewing'
  if (/accepted/.test(said)) return 'offer'
  return /applied|submitted|application (sent|viewed)|review|pending|waiting|in progress/.test(said) ? 'applied' : null
}

export interface ImportRow {
  row: string[]
  title: string
  company: string
  url: string
  day: string
  stage: Stage
  kind: 'ready' | 'saved' | 'problem'
  notes: string[]
  fix: Field[]
  oddStage: boolean
}

export function readJobs(rows: string[][], columns: Columns, usual: DayOrder, chosen: DayOrder | null = null, now = new Date()) {
  const cell = (row: string[], field: Field) => (columns[field] === null ? '' : row[columns[field]] ?? '')
  const { dates, order, settled, unsure } = readDates(rows.map((r) => cell(r, 'date')), usual, chosen, now)

  const jobs = rows.map((row, i): ImportRow => {
    const title = cell(row, 'title').replace(/\s+/g, ' ').trim()
    const company = cell(row, 'company').replace(/\s+/g, ' ').trim()
    const url = typedLink(blankIfNone(cell(row, 'link')))
    const date = dates[i]
    const said = blankIfNone(cell(row, 'stage'))
    const read = readStage(said)
    const checks: [Field, string | false | null][] = [
      ['title', !title && 'No job title'],
      ['company', !company && 'No company'],
      ['title', title.length > MAX_NAME && `The job title is over ${MAX_NAME} characters`],
      ['company', company.length > MAX_NAME && `The company is over ${MAX_NAME} characters`],
      ['title', UNSAVABLE.test(title) && 'The job title has a character we can\'t save'],
      ['company', UNSAVABLE.test(company) && 'The company has a character we can\'t save'],
      ['link', url === null ? "The link isn't a web address" : url && new URL(url).href.length > MAX_LINK && 'The link is too long'],
      ['date', 'problem' in date && (date.problem === 'future' ? 'The date is in the future' : `We can't read the date "${cell(row, 'date').slice(0, 40)}"`)],
    ]
    const problems = checks.flatMap(([field, why]) => (why ? [{ field, why }] : []))
    const notes = [
      read === 'saved' && `Marked "${said.slice(0, 40)}"`,
      read === null && `We don't know the stage "${said.slice(0, 40)}", so it goes under Applied`,
      'day' in date && (!date.day ? 'No date, so it will say applied today' : date.noYear && `No year in the date, so we used ${date.day.slice(0, 4)}`),
    ].filter((n): n is string => Boolean(n))
    return {
      row, title, company, url: url ?? '', day: 'day' in date ? date.day : '',
      stage: read === 'saved' || read === null ? 'applied' : read,
      kind: problems.length ? 'problem' : read === 'saved' ? 'saved' : 'ready',
      notes: problems.length ? problems.map((p) => p.why) : notes,
      fix: problems.map((p) => p.field),
      oddStage: read === null,
    }
  })
  return { jobs, order, settled, unsure }
}
