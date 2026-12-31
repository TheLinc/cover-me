export interface ApplicationSearch {
  terms: string[]
  from: string | null
  to: string | null
  before: string | null
  limit: number
  stages: Stage[]
  summary: boolean
}

// Must match migration 020's CHECK and web/lib/applications.ts (#99).
export const STAGES = ['applied', 'interviewing', 'offer', 'closed'] as const
export type Stage = typeof STAGES[number]
export const isStage = (value: unknown): value is Stage => STAGES.includes(value as Stage)

// Must match migration 048's CHECK and web/lib/applications.ts (#540).
const CLOSED_REASONS = ['rejected', 'withdrawn', 'no_reply'] as const
export type ClosedReason = typeof CLOSED_REASONS[number]
export const isClosedReason = (value: unknown): value is ClosedReason => CLOSED_REASONS.includes(value as ClosedReason)

const MAX_Q = 100
const MAX_TERMS = 5
// The live extension sends no limit, so changing this changes its history (#22).
const DEFAULT_LIMIT = 30
const MAX_LIMIT = 50
// The website's applications page loads this many at once to sort them itself (#100).
const MAX_SUMMARY_LIMIT = 200

// toISOString() drops the microseconds Postgres keeps, and a paging cursor rounded to
// the millisecond would skip rows from the same millisecond (#22).
function instant(value: string | null): string | null | undefined {
  if (value === null || value === '') return null
  const t = Date.parse(value)
  if (Number.isNaN(t)) return undefined
  const micros = /:\d{2}\.\d{3}(\d{1,3})/.exec(value)?.[1] ?? ''
  return new Date(t).toISOString().replace('Z', `${micros}Z`)
}

export function parseSearch(params: URLSearchParams): ApplicationSearch | { error: string } {
  // PostgREST reads * as a wildcard in LIKE patterns (#22).
  const terms = (params.get('q') ?? '').slice(0, MAX_Q).replace(/\*/g, '').split(/\s+/).filter(Boolean).slice(0, MAX_TERMS)

  const from = instant(params.get('from'))
  const to = instant(params.get('to'))
  const before = instant(params.get('before'))
  if (from === undefined || to === undefined || before === undefined) return { error: 'Invalid date' }

  const summary = params.get('summary') === '1'
  let limit = DEFAULT_LIMIT
  const rawLimit = params.get('limit')
  if (rawLimit !== null) {
    const n = Number(rawLimit)
    if (!Number.isInteger(n) || n < 1 || n > (summary ? MAX_SUMMARY_LIMIT : MAX_LIMIT)) return { error: 'Invalid limit' }
    limit = n
  }

  const stages = (params.get('stage') ?? '').split(',').filter(Boolean)
  if (!stages.every(isStage)) return { error: 'Invalid stage' }

  return { terms, from, to, before, limit, stages, summary }
}

export function likeContains(term: string): string {
  return `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`
}
