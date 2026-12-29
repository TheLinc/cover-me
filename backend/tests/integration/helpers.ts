import { createClient } from '@supabase/supabase-js'
import { createHmac, randomUUID } from 'node:crypto'
import { MOCK_PORT } from '../global-setup'
import { supabase } from '../../scripts/lib.mjs'

// Set by scripts/test-functions.mjs from `supabase status` (https://github.com/TheLinc/cover-me/commit/f2256d0).
function env(name: string): string {
  const v = process.env[name]
  if (!v) throw new Error(`${name} is not set. Run function tests with \`pnpm test:functions\`.`)
  return v
}

export const API_URL = env('SUPABASE_API_URL')
const PUBLISHABLE_KEY = env('SUPABASE_PUBLISHABLE_KEY')
const SERVICE_KEY = env('SUPABASE_SERVICE_KEY')

const MOCK_URL = `http://127.0.0.1:${MOCK_PORT}`

export const admin = createClient(API_URL, SERVICE_KEY, { auth: { persistSession: false } })

function sql(query: string) {
  const res = supabase(['db', 'query', '--local', query])
  if (res.status !== 0) throw new Error(`${query}: ${res.stderr}`)
}

// Safe because test files run one at a time (vitest.config.ts) (#624).
export async function whileSql<T>(apply: string, undo: string, fn: () => Promise<T>): Promise<T> {
  sql(apply)
  try {
    return await fn()
  } finally {
    sql(undo)
  }
}

export const whileDenied = <T>(privilege: 'select' | 'update' | 'delete', table: string, fn: () => Promise<T>) =>
  whileSql(`revoke ${privilege} on public.${table} from service_role`, `grant ${privilege} on public.${table} to service_role`, fn)

export interface TestUser {
  id: string
  email: string
  token: string
}

// A fresh confirmed user per test keeps rate-limit counts and history isolated (https://github.com/TheLinc/cover-me/commit/f2256d0).
export async function createUser(tier: 'hosted_free' | 'hosted_pro' = 'hosted_free'): Promise<TestUser> {
  const email = `test-${randomUUID()}@cover-me.test`
  const password = 'password123'
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true })
  if (error || !data.user) throw new Error(`createUser failed: ${error?.message}`)

  if (tier !== 'hosted_free') {
    const { error: tierError } = await admin.from('users').update({ tier }).eq('id', data.user.id)
    if (tierError) throw new Error(`set tier failed: ${tierError.message}`)
  }

  const client = createClient(API_URL, PUBLISHABLE_KEY, { auth: { persistSession: false } })
  const { data: session, error: signInError } = await client.auth.signInWithPassword({ email, password })
  if (signInError || !session.session) throw new Error(`signIn failed: ${signInError?.message}`)

  return { id: data.user.id, email, token: session.session.access_token }
}

export function unsubscribeToken(userId: string) {
  const mac = createHmac('sha256', env('EMAIL_TOKEN_SECRET')).update(`unsubscribe:${userId}`).digest('base64url')
  return `${userId}.${mac}`
}

export async function deleteUser(user: TestUser | undefined) {
  if (user) await admin.auth.admin.deleteUser(user.id)
}

interface CallOptions {
  method?: string
  token?: string | null
  body?: unknown
  query?: Record<string, string>
  headers?: Record<string, string>
  // Sent as-is (e.g. a gzipped body); set Content-Type in headers (#3).
  rawBody?: Uint8Array<ArrayBuffer>
  signal?: AbortSignal
  redirect?: RequestRedirect
}

const RESPONSE_TIMEOUT_MS = 15_000

export async function callFunction(name: string, opts: CallOptions = {}): Promise<Response> {
  const url = new URL(`${API_URL}/functions/v1/${name}`)
  for (const [k, v] of Object.entries(opts.query ?? {})) url.searchParams.set(k, v)
  const headers: Record<string, string> = { apikey: PUBLISHABLE_KEY, ...opts.headers }
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json'
  // A request that gets no response (#79) fails here, naming the function,
  // instead of at vitest's 30 s limit. Only waits for headers: a streamed body
  // can take longer.
  const noResponse = new AbortController()
  const timer = setTimeout(() => noResponse.abort(), RESPONSE_TIMEOUT_MS)
  try {
    return await fetch(url, {
      method: opts.method ?? (opts.body !== undefined || opts.rawBody ? 'POST' : 'GET'),
      headers,
      body: opts.rawBody ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
      signal: opts.signal ? AbortSignal.any([opts.signal, noResponse.signal]) : noResponse.signal,
      redirect: opts.redirect,
    })
  } catch (e) {
    if (noResponse.signal.aborted) {
      throw new Error(`${name}: no response in ${RESPONSE_TIMEOUT_MS / 1000} s. pnpm test:functions prints the Kong and edge runtime logs after the run unless SHOW_FUNCTION_LOGS=0.`, { cause: e })
    }
    throw e
  } finally {
    clearTimeout(timer)
  }
}

// The resume function parses new text in the background after it answers.
// By default this waits for that parse, then clears the mock's log, so a test
// sees only the Claude calls it makes itself. { wait: false } returns at once (#26).
export async function uploadResume(user: TestUser, text = RESUME_TEXT, { wait = true } = {}) {
  const res = await callFunction('resume', { token: user.token, body: { text, filename: 'resume.pdf' } })
  if (res.status !== 200) throw new Error(`resume upload failed: ${res.status} ${await res.text()}`)
  if (wait) {
    await waitForParsedResume(user.id)
    await mockClaude.reset()
  }
}

export async function parsedResume(userId: string): Promise<string | null> {
  const { data } = await admin.from('resumes').select('structured_encrypted').eq('user_id', userId).single()
  return data?.structured_encrypted ?? null
}

export async function waitForParsedResume(userId: string, timeoutMs = 10_000): Promise<string> {
  const until = Date.now() + timeoutMs
  for (;;) {
    const parsed = await parsedResume(userId)
    if (parsed) return parsed
    if (Date.now() > until) throw new Error(`the background resume parse never landed in ${timeoutMs / 1000} s: ${await parseMiss(userId)}`)
    await new Promise((r) => setTimeout(r, 100))
  }
}

async function parseMiss(userId: string): Promise<string> {
  const { data: row } = await admin.from('resumes').select('user_id').eq('user_id', userId).maybeSingle()
  const calls = await mockClaude.requests()
  const last = calls.at(-1)?.status
  return `${row ? 'its resumes row has no structured_encrypted' : 'there is no resumes row'}. ${calls.length} Claude call${calls.length === 1 ? '' : 's'} reached the mock since its last reset${last ? `, and it last answered ${last}` : ''}. pnpm test:functions prints the edge runtime log after the run.`
}

export async function cacheParsedResume(userId: string, parsed: unknown) {
  const key = await crypto.subtle.importKey('raw', Buffer.from(env('ENCRYPTION_KEY'), 'hex'), 'AES-GCM', false, ['encrypt'])
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(parsed))))
  const structured_encrypted = Buffer.concat([iv, ct]).toString('base64')
  await admin.from('resumes').update({ structured_encrypted }).eq('user_id', userId)
}

export async function clearParsedResume(userId: string) {
  await admin.from('resumes').update({ structured_encrypted: null }).eq('user_id', userId)
}

// table: rate_limits for letters and resumes, answer_counts for answers (migration 032, #235).
export async function quotaUsedToday(userId: string, table = 'rate_limits'): Promise<number> {
  const today = new Date().toISOString().split('T')[0]
  const { data } = await admin.from(table).select('count').eq('user_id', userId).eq('date', today).maybeSingle()
  return data?.count ?? 0
}

// Usage rows for the allowance tests (migration 015): daysAgo 0 is today, UTC (#10).
export async function setUsage(userId: string, rows: Array<{ daysAgo: number; count: number }>, table = 'rate_limits') {
  await admin.from(table).delete().eq('user_id', userId)
  for (const { daysAgo, count } of rows) {
    const date = new Date(Date.now() - daysAgo * 86_400_000).toISOString().split('T')[0]
    const { error } = await admin.from(table).insert({ user_id: userId, date, count })
    if (error) throw new Error(`set usage failed: ${error.message}`)
  }
}

export async function setQuotaUsedToday(userId: string, count: number) {
  const today = new Date().toISOString().split('T')[0]
  const { error } = await admin.from('rate_limits').upsert({ user_id: userId, date: today, count })
  if (error) throw new Error(`set quota failed: ${error.message}`)
}

export interface ClaudeRequest {
  model: string
  stream?: boolean
  messages: Array<{ role: string; content: string }>
  thinking?: { type: string; display?: string }
  output_config?: { effort?: string }
  max_tokens?: number
  fallbacks?: unknown
  betaHeader?: string
  status?: number
}

export const REFUSAL_BODY = JSON.stringify({
  id: 'msg_mock', type: 'message', role: 'assistant', model: 'claude-sonnet-5-5',
  content: [], stop_reason: 'refusal', stop_details: { type: 'refusal', category: 'general_harms' },
  usage: { input_tokens: 1, output_tokens: 0 },
})

export const mockClaude = {
  reset: () => fetch(`${MOCK_URL}/__mock/reset`, { method: 'POST' }),
  failNext: (status = 500, body?: string) =>
    fetch(`${MOCK_URL}/__mock/fail-next`, { method: 'POST', body: JSON.stringify({ status, body }) }),
  refuseNext: () => mockClaude.replyNext(REFUSAL_BODY),
  // fail-next with a 200 sends any reply body, JSON or SSE (#358).
  replyNext: (body: string) =>
    fetch(`${MOCK_URL}/__mock/fail-next`, { method: 'POST', body: JSON.stringify({ status: 200, body }) }),
  dropNextStream: () => fetch(`${MOCK_URL}/__mock/drop-next-stream`, { method: 'POST' }),
  streamPause: (ms: number) =>
    fetch(`${MOCK_URL}/__mock/stream-pause`, { method: 'POST', body: JSON.stringify({ ms }) }),
  delayNext: (ms: number, skip = 0) =>
    fetch(`${MOCK_URL}/__mock/delay-next`, { method: 'POST', body: JSON.stringify({ ms, skip }) }),
  requests: async (): Promise<ClaudeRequest[]> => (await fetch(`${MOCK_URL}/__mock/requests`)).json(),
  // The delta the next tailor call streams back, in place of MOCK_TAILOR_DELTA (#190).
  tailorDelta: (delta: unknown) => fetch(`${MOCK_URL}/__mock/tailor-delta`, { method: 'POST', body: JSON.stringify(delta) }),
  checkReply: (reply: unknown) => fetch(`${MOCK_URL}/__mock/check-reply`, { method: 'POST', body: JSON.stringify(reply) }),
}

export interface StripeCall {
  path: string
  params: Record<string, string>
  idempotencyKey: string | null
}

export const mockStripe = {
  calls: async (): Promise<StripeCall[]> => (await fetch(`${MOCK_URL}/__mock/stripe`)).json(),
  setState: (state: {
    subscriptions?: Array<string | { id?: string; status: string; trial_end?: number; metadata?: Record<string, string>; schedule?: string | null; period_end?: number }>
    missingCustomer?: boolean
    customerError?: { status: number; code: string }
    subscriptionError?: { status: number; code: string }
    cancelError?: { status: number; code: string }
    deleteCustomerError?: { status: number; code: string }
    discountError?: { status: number; code: string }
    sessions?: Record<string, { status: string; metadata?: Record<string, string> }>
  }) =>
    fetch(`${MOCK_URL}/__mock/stripe-state`, { method: 'POST', body: JSON.stringify(state) }),
}

export interface SentEmail {
  authorization?: string
  body: { from: string; to: string[]; reply_to: string; subject: string; text: string; html: string; headers: Record<string, string> }
}

export const mockResend = {
  sent: async (): Promise<SentEmail[]> => (await fetch(`${MOCK_URL}/__mock/emails`)).json(),
  failNext: (status = 500) => fetch(`${MOCK_URL}/__mock/email-fail-next`, { method: 'POST', body: JSON.stringify({ status }) }),
  dropNext: () => fetch(`${MOCK_URL}/__mock/email-drop-next`, { method: 'POST' }),
}

type PosthogEvent = { api_key: string; event: string; distinct_id: string; properties: Record<string, unknown> }

type Done = (events: PosthogEvent[]) => boolean

// Counts are sent after the response (#169). Not exported, so a test can't read
// another test's events by filtering the raw list by hand (#383).
async function waitForEvents(match: (e: PosthogEvent) => boolean, done: Done = (e) => e.length > 0): Promise<PosthogEvent[]> {
  const mine = async () => ((await (await fetch(`${MOCK_URL}/__mock/posthog`)).json()) as PosthogEvent[]).filter(match)
  let events = await mine()
  for (let i = 0; i < 20 && !done(events); i++) events = await new Promise((r) => setTimeout(r, 100)).then(mine)
  return events
}

export const mockPosthog = {
  eventsFor: (event: string, userId: string, done?: Done) => waitForEvents((e) => e.event === event && e.distinct_id === userId, done),
  eventsNamed: (event: string, done?: Done) => waitForEvents((e) => e.event === event, done),
}

export interface SentryReport {
  auth?: string
  raw: string
  event: {
    environment: string
    tags: Record<string, string>
    user?: Record<string, string>
    exception: { values: Array<{ type: string; value: string; stacktrace?: { frames: Array<{ filename: string; lineno: number }> } }> }
  }
}

export const mockSentry = {
  reports: async (): Promise<SentryReport[]> =>
    ((await (await fetch(`${MOCK_URL}/__mock/sentry`)).json()) as Array<{ auth?: string; body: string }>)
      .map(({ auth, body }) => ({ auth, raw: body, event: JSON.parse(body.split('\n')[2]) })),
}

export const JOB = {
  title: 'Senior Backend Engineer',
  company: 'Acme',
  description: 'Acme is hiring a backend engineer to move our reporting stack from cron scripts to an event queue. You will work in TypeScript and Postgres on a team of six engineers. Kafka experience is a plus.',
  url: 'https://jobs.example.com/acme/123',
}

export const RESUME_TEXT = `Test Person
test@example.com | 555-0100

EXPERIENCE
Software Engineer, Initech, Austin, TX, Jan 2022 – Present
- Built billing export pipeline
- Maintained customer dashboard

Junior Developer, Globex, Remote, Jun 2020 – Dec 2021
- Fixed bugs in the web app

Volunteer Work
Mentor, Code Club (2019 – 2021)

EDUCATION
State University, BS Computer Science, 2016 – 2020

SKILLS
TypeScript, Postgres, React`

// About 10,000 characters, like a real two-page resume. Its ciphertext is far
// longer than a URL can carry, which once broke saving the parsed copy (#26).
export const LONG_RESUME_TEXT = RESUME_TEXT + '\n' +
  Array.from({ length: 120 }, (_, i) => `- Shipped project ${i} on time and under budget for a long-running client.`).join('\n')
