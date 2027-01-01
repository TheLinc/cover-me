export interface ApplicationSearch {
  terms: string[]
  from: string | null
  to: string | null
  before: string | null
  limit: number
  stages: Stage[]
  summary: boolean // what a card shows, nothing decrypted (the website's list, and the extension's check for deleted jobs, #682)
}

// Mirrored in web/lib/applications.ts and migration 020's CHECK (#99).
export const STAGES = ['applied', 'interviewing', 'offer', 'closed'] as const
export type Stage = typeof STAGES[number]
export const isStage = (value: unknown): value is Stage => STAGES.includes(value as Stage)

// Must match migration 049's CHECK and web/lib/applications.ts (#540).
const CLOSED_REASONS = ['rejected', 'withdrawn', 'no_reply'] as const
export type ClosedReason = typeof CLOSED_REASONS[number]
export const isClosedReason = (value: unknown): value is ClosedReason => CLOSED_REASONS.includes(value as ClosedReason)

const MAX_Q = 100
const MAX_TERMS = 5
// Store builds of the extension send no limit for their History and expect 30 (#682).
const DEFAULT_LIMIT = 30
const MAX_LIMIT = 50
// Summaries decrypt nothing and are a few hundred bytes each. The website's applications page and
// store builds of the extension both ask for 200, so a lower limit breaks them (#682).
const MAX_SUMMARY_LIMIT = 200

// toISOString() drops microseconds, and a paging cursor without them skips rows from the same millisecond:
// https://github.com/TheLinc/cover-me/commit/e4367aa338c94384ad236267b18b54fab9f2cd7b
function instant(value: string | null): string | null | undefined {
  if (value === null || value === '') return null
  const t = Date.parse(value)
  if (Number.isNaN(t)) return undefined
  const micros = /:\d{2}\.\d{3}(\d{1,3})/.exec(value)?.[1] ?? ''
  return new Date(t).toISOString().replace('Z', `${micros}Z`)
}

export function parseSearch(params: URLSearchParams): ApplicationSearch | { error: string } {
  // PostgREST reads * as a wildcard in LIKE patterns: https://github.com/TheLinc/cover-me/commit/fd913002ccfe0492de156584f3f26bc132cd7f8b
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
