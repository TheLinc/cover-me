export type Entry = { id: string; date: string; employer: string; job: string; contact: string; method: string; result: string }
export type WeekStart = 0 | 1
export type Log = { weekStart: WeekStart; entries: Entry[] }
export type Week = { start: string; end: string }

export const EMPTY_LOG: Log = { weekStart: 0, entries: [] }

export const LOG_COLUMNS = [
  ['date', 'Date'],
  ['employer', 'Employer or event'],
  ['job', 'Job title'],
  ['contact', 'Contact or job link'],
  ['method', 'How you applied'],
  ['result', 'Result'],
] as const

export function shiftDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export function weekOf(iso: string, weekStart: WeekStart): Week {
  const day = new Date(`${iso}T00:00:00Z`).getUTCDay()
  const start = shiftDays(iso, -((day - weekStart + 7) % 7))
  return { start, end: shiftDays(start, 6) }
}

const byDate = (entries: Entry[]) => entries.toSorted((a, b) => a.date.localeCompare(b.date))

export function inWeek(entries: Entry[], week: Week): Entry[] {
  return byDate(entries.filter((e) => e.date >= week.start && e.date <= week.end))
}

const isEntry = (e: unknown): e is Entry =>
  !!e && typeof e === 'object' &&
  ['id', ...LOG_COLUMNS.map(([key]) => key)].every((key) => typeof (e as Record<string, unknown>)[key] === 'string') &&
  !Number.isNaN(Date.parse(`${(e as Entry).date}T00:00:00Z`))

export function parseLog(json: string | null): Log {
  try {
    const saved = JSON.parse(json ?? 'null')
    return { weekStart: saved.weekStart === 1 ? 1 : 0, entries: saved.entries.filter(isEntry) }
  } catch {
    return EMPTY_LOG
  }
}

// Spreadsheets run a cell that starts with = + - or @ as a formula: https://owasp.org/www-community/attacks/CSV_Injection
const isFormula = (text: string) => /^[=+\-@\t\r]/.test(text) && !/^[+-]?[\d\s().-]+$/.test(text)

function cell(text: string): string {
  const safe = isFormula(text) ? `'${text}` : text
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}

export function toCsv(entries: Entry[]): string {
  const rows = [LOG_COLUMNS.map(([, label]) => label), ...byDate(entries).map((e) => LOG_COLUMNS.map(([key]) => e[key]))]
  return `\uFEFF${rows.map((row) => row.map(cell).join(',')).join('\r\n')}\r\n`
}
