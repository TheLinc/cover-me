import { STATES, type StateRule } from './work-search-states'

export const ACTIVITIES = {
  job: ['Applied for a job', 'Had an interview', 'Contacted an employer about work'],
  other: ['Job fair or networking event', 'Workshop, class or career center', 'Signed up or checked in with an agency or union', 'Test or exam', 'Something else'],
}
const METHODS = ['Online', 'Email', 'Phone', 'In person', 'Mail', 'Fax', 'Video call']
const RESULTS = ['No answer yet', 'Application accepted', 'Interview set', 'Interviewed', 'Hired', 'Not hired', 'Not hiring', 'Completed', 'Other']

type Kind = { label: string; hint?: string; options?: string[]; type?: 'tel' | 'date' | 'datetime-local' | 'time'; inputMode?: 'email' | 'url' }

export const FIELDS = {
  date: { label: 'Date', type: 'date' },
  activity: { label: 'What you did', options: [...ACTIVITIES.job, ...ACTIVITIES.other] },
  employer: { label: 'Employer' },
  job: { label: 'Job title or type of work' },
  method: { label: 'How you did it', options: METHODS },
  address: { label: 'Address', hint: 'Street, city, state and ZIP' },
  phone: { label: 'Phone', type: 'tel' },
  fax: { label: 'Fax', type: 'tel' },
  email: { label: 'Email', inputMode: 'email' },
  web: { label: 'Web address', inputMode: 'url' },
  person: { label: 'Person you contacted', hint: 'First and last name, and job title' },
  jobId: { label: 'Job number', hint: 'From the job post' },
  confirmation: { label: 'Confirmation number', hint: 'Or write “confirmation email”' },
  applied: { label: 'Application or resume?', options: ['Application', 'Resume', 'Both', 'No'] },
  contactKind: { label: 'New or follow-up contact', options: ['New', 'Follow-up'] },
  pay: { label: 'Pay rate', hint: 'What the job pays or you asked for' },
  hours: { label: 'Hours', hint: 'Such as 40 a week' },
  occupation: { label: 'Occupation', hint: 'The kind of work, such as office support' },
  interest: { label: 'Your interest in the job', hint: 'Such as very interested' },
  shifts: { label: 'Shifts you can work' },
  time: { label: 'Time', type: 'time' },
  result: { label: 'Result', options: RESULTS },
  interviewAt: { label: 'Interview date and time', type: 'datetime-local' },
  startDate: { label: 'Start date, if hired', type: 'date' },
  nextStep: { label: 'Next step' },
  learned: { label: 'How you found the job' },
  proof: { label: 'Proof you kept', hint: 'Such as an email or screenshot' },
  notes: { label: 'Notes' },
} satisfies Record<string, Kind>

export type FieldKey = keyof typeof FIELDS
export type Entry = { id: string } & Record<FieldKey, string>
export type Log = { state: string; entries: Entry[] }
export type Week = { start: string; end: string }

export const EMPTY_LOG: Log = { state: '', entries: [] }
export const FIELD_KEYS = Object.keys(FIELDS) as FieldKey[]
export const field = (key: FieldKey): Kind => FIELDS[key]
export const blank = (date: string): Entry => ({ ...Object.fromEntries(FIELD_KEYS.map((k) => [k, ''])), id: '', date, activity: ACTIVITIES.job[0] }) as Entry

const MOST_STATES = 'address phone email? web person job jobId? method result confirmation? proof?'
const OTHER = 'address? web? person? phone? result? proof? notes'
const REACHED_BY: Record<string, FieldKey> = { Online: 'web', Email: 'email', Phone: 'phone', 'In person': 'address', Mail: 'address', Fax: 'fax', 'Video call': 'web' }
const NEEDS_METHOD: Partial<Record<FieldKey, string[]>> = {
  person: ['', 'Phone', 'In person', 'Video call'],
  web: ['Online', 'Video call'],
  jobId: ['Online'],
  confirmation: ['Online', 'Email'],
}

export const perWeek = (s: StateRule) => Number(s.week.match(/\d/)?.[0] ?? 0)

export const stateRule = (name: string) => STATES.find((s) => s.name === name)
export const isOther = (e: Entry) => ACTIVITIES.other.includes(e.activity)

const applies = (k: FieldKey, e: Entry) => NEEDS_METHOD[k]?.includes(e.method) ?? true

type Need = { keys: FieldKey[]; optional: boolean; always: boolean }

function needs(e: Entry, state: string): Need[] {
  const rule = stateRule(state)
  const list = isOther(e) ? `${rule?.other ?? 'address|web'} ${OTHER}` : `${rule?.asks ?? MOST_STATES} method? notes?`
  return list.trim().split(' ').map((token) => {
    const names = token.replace(/[?!]/, '')
    return {
      keys: names === 'contact' ? [REACHED_BY[e.method]].filter(Boolean) : (names.split('|') as FieldKey[]),
      optional: token.endsWith('?'),
      always: token.endsWith('!') || token === 'contact' || isOther(e),
    }
  })
}

export function shownFields(e: Entry, state: string, used: FieldKey[] = []): { key: FieldKey; note: string }[] {
  const all = needs(e, state)
  const asked = all.filter((n) => !n.optional)
  const always: FieldKey[] = ['date', 'activity', 'employer', ...(isOther(e) ? [] : ['method' as const])]
  const shown = new Set([...always, ...all.flatMap((n) => n.keys)])
  const note = (key: FieldKey) => {
    if (always.includes(key) || asked.some((n) => n.keys.length === 1 && n.keys[0] === key && (n.always || applies(key, e)))) return ''
    const group = asked.find((n) => n.keys.length > 1 && n.keys.includes(key))
    if (!group) return 'if any'
    return group.keys.length > 2 ? 'or another contact detail' : `or ${fieldLabel(group.keys.find((k) => k !== key)!, e).toLowerCase()}`
  }
  return FIELD_KEYS.filter((k) => shown.has(k) || e[k] || used.includes(k)).map((key) => ({ key, note: note(key) }))
}

export const fieldLabel = (key: FieldKey, e?: Entry) =>
  e && isOther(e) ? ({ employer: 'Event, office or agency', address: 'Where it was', notes: 'What you did there' } as Partial<Record<FieldKey, string>>)[key] ?? FIELDS[key].label : FIELDS[key].label

function gaps(e: Entry, state: string): FieldKey[][] {
  if (!stateRule(state)?.asks) return []
  const open = needs(e, state)
    .filter((n) => !n.optional && n.keys.length > 0 && !n.keys.some((k) => e[k]) && (n.always || n.keys.some((k) => applies(k, e))))
    .map((n) => n.keys)
  return open.filter((group) => !open.some((g) => g.length < group.length && g.every((k) => group.includes(k))))
}

export const missing = (e: Entry, state: string): string[] =>
  [...new Set(gaps(e, state).map((keys) => keys.map((k) => fieldLabel(k, e).toLowerCase()).join(' or ')))]

export function printedFields(e: Entry, state: string): FieldKey[] {
  const open = gaps(e, state).flat()
  return FIELD_KEYS.filter((k) => k !== 'employer' && (e[k] || open.includes(k)))
}

const oneOf = (names: string[]) => (names.length > 2 ? `one contact detail (${names.slice(0, -1).join(', ')} or ${names[names.length - 1]})` : names.join(' or '))

export function asksFor(state: string): string {
  const asks = stateRule(state)?.asks
  if (!asks) return ''
  const say = (k: string) => (k === 'contact' ? 'the address, phone, email or web address you used' : FIELDS[k as FieldKey].label.toLowerCase())
  const names = ['date', 'employer', ...asks.split(' ').filter((t) => !t.endsWith('?')).map((t) => oneOf(t.replace('!', '').split('|').map(say)))]
  const text = names.join(', ')
  return text[0].toUpperCase() + text.slice(1)
}

export function shiftDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export function weekOf(iso: string, state: string): Week {
  const first = state === 'New York' ? 1 : 0
  const day = new Date(`${iso}T00:00:00Z`).getUTCDay()
  const start = shiftDays(iso, -((day - first + 7) % 7))
  return { start, end: shiftDays(start, 6) }
}

const byDate = (entries: Entry[]) => [...entries].sort((a, b) => a.date.localeCompare(b.date))

export function inWeek(entries: Entry[], week: Week): Entry[] {
  return byDate(entries.filter((e) => e.date >= week.start && e.date <= week.end))
}

function toEntry(raw: unknown): Entry[] {
  const e = (raw ?? {}) as Record<string, unknown>
  if (typeof e.id !== 'string' || typeof e.employer !== 'string' || typeof e.date !== 'string' || Number.isNaN(Date.parse(`${e.date}T00:00:00Z`))) return []
  const entry = blank(e.date)
  for (const k of FIELD_KEYS) if (typeof e[k] === 'string') entry[k] = e[k]
  return [{ ...entry, id: e.id }]
}

export function parseLog(json: string | null): Log {
  try {
    const saved = JSON.parse(json ?? 'null')
    return { state: stateRule(saved.state)?.name ?? '', entries: saved.entries.flatMap(toEntry) }
  } catch {
    return EMPTY_LOG
  }
}

// The quote mark also saves the zeros and last digits of a long job number (#542). Spreadsheets run a cell that starts with = + - or @ as a formula: https://owasp.org/www-community/attacks/CSV_Injection
function cell(text: string): string {
  const safe = /^([=+\-@\t\r]|0\d+$|\d{12,}$|\d+E\d+$)/.test(text) ? `'${text}` : text
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}

export function toCsv(entries: Entry[], state: string): string {
  const keys = FIELD_KEYS.filter((k) => entries.some((e) => shownFields(e, state).some((f) => f.key === k)))
  const rows = [
    ['Week ending', ...keys.map((k) => (k === 'employer' ? 'Employer, event or agency' : FIELDS[k].label))],
    ...byDate(entries).map((e) => [weekOf(e.date, state).end, ...keys.map((k) => e[k])]),
  ]
  return `\uFEFF${rows.map((row) => row.map(cell).join(',')).join('\r\n')}\r\n`
}
