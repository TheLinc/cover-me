import { createServer, type IncomingMessage, type Server } from 'node:http'

export const MOCK_LETTER = `Dear Acme Team,

At Initech I rebuilt the billing export pipeline in TypeScript and cut nightly run time from four hours to forty minutes. Acme's posting describes a reporting stack that has outgrown its batch jobs, and that is work I have done before.

Over three years I owned the data services behind Initech's customer dashboard. I leveraged Postgres for the heaviest queries, moved them onto materialized views, added load tests before each release, and paired with support so the slow pages they reported got fixed first. When the on-call rotation shrank to two people, I wrote the runbooks that let new engineers take a shift in their second week.

The posting mentions a move from cron scripts to an event queue. I ran a similar migration at Initech, including the month both systems ran side by side. Acme's team of six engineers matches the group I work in now.

I'd like to talk about how the Initech migration went and what I would change next time.

Kind regards,

Test Person`

// Cloudflare's dummy token, the only one test secrets accept (https://developers.cloudflare.com/turnstile/troubleshooting/testing/).
export const MOCK_TURNSTILE_TOKEN = 'XXXX.DUMMY.TOKEN.XXXX'
export const MOCK_TURNSTILE_LOGIN_TOKEN = 'XXXX.DUMMY.TOKEN.LOGIN'
export const MOCK_TURNSTILE_ELSEWHERE_TOKEN = 'XXXX.DUMMY.TOKEN.ELSEWHERE'

export const MOCK_ATS_REPORT = {
  keywords: [
    { name: 'SQL', tier: 1, posting_text: 'SQL', resume_text: 'SQL', covered: true },
    { name: 'Tableau', tier: 2, posting_text: 'Tableau', resume_text: '', covered: false },
  ],
  gatingGaps: ['Requires 3yr, candidate ~1yr'],
  job_title: 'Data Analyst',
}

export const MOCK_REWRITTEN_BULLET = 'Rebuilt the billing export pipeline in TypeScript'

export const MOCK_PARSED_RESUME = {
  name: 'Test Person',
  email: 'test@example.com',
  phone: '555-0100',
  website: '',
  experience: [
    {
      title: 'Software Engineer',
      company: 'Initech',
      location: 'Austin, TX',
      dates: 'Jan 2022 – Present',
      bullets: ['Built billing export pipeline', 'Maintained customer dashboard'],
    },
    {
      title: 'Junior Developer',
      company: 'Globex',
      location: 'Remote',
      dates: 'Jun 2020 – Dec 2021',
      bullets: ['Fixed bugs in the web app'],
    },
  ],
  education: [
    { institution: 'State University', degree: 'BS Computer Science', location: 'Austin, TX', dates: '2016 – 2020', bullets: [] },
  ],
  skills: 'TypeScript, Postgres, React',
  otherSections: [{ heading: 'Volunteer Work', lines: ['Mentor, Code Club (2019 – 2021)'] }],
  // Wrong the way Haiku's often is: the order must come from the text (#165).
  sectionOrder: ['experience', 'education', 'skills', 'other'],
}

export const MOCK_TAILOR_DELTA = {
  summary: 'Software engineer with four years building data services in TypeScript and Postgres.',
  experience: [
    { job: 0, text: 'Rebuilt the billing export pipeline in TypeScript, cutting run time from 4 hours to 40 minutes' },
    { job: 0, text: 'Owned Postgres-backed customer dashboard services' },
    { job: 1, text: 'Fixed production bugs across the React web app' },
  ],
  // "Data Pipelines" is backed by a real bullet; "Kafka" cites evidence the
  // resume lacks (https://github.com/TheLinc/cover-me/commit/0e9a09cd).
  skills: [
    { skill: 'TypeScript' },
    { skill: 'Postgres' },
    { skill: 'React' },
    { skill: 'Data Pipelines', evidence: 'Built billing export pipeline' },
    { skill: 'Kafka', evidence: 'event streaming' },
  ],
  keywordMatch: {
    tier1Covered: ['TypeScript', 'Postgres'],
    tier1Missing: ['Kafka'],
    tier2Covered: ['React'],
    tier2Missing: [],
    gatingGaps: [],
  },
}

type MessagesBody = {
  model?: string
  stream?: boolean
  messages?: Array<{ role: string; content: string | Array<{ type: string; text?: string }> }>
  thinking?: { type: string; display?: string }
  fallbacks?: unknown
  betaHeader?: string
  status?: number
}

const received: MessagesBody[] = []
const failures: Array<{ status: number; body: string }> = []
let delayNext = 0
let delaySkip = 0
let streamPause = 0
let dropNextStream = false
// A tailor delta a test set for the next streamed call, in place of MOCK_TAILOR_DELTA (#190).
let nextDelta: unknown = null
let nextMatch: unknown = null
let nextCheck: unknown = null
// Answers for each resume, told apart by a line only that resume has (#650).
type Persona = { line: string; letter: string; parsed: unknown; delta: unknown }
let personas: Persona[] = []

type StripeCall = { path: string; params: Record<string, string>; idempotencyKey: string | null }
const stripeCalls: StripeCall[] = []
type MockSubscription = string | { id?: string; status: string; trial_end?: number; metadata?: Record<string, string>; schedule?: string | null; period_end?: number }
type StripeFailure = { status: number; code: string } | null
type MockCheckoutSession = { status: string; metadata?: Record<string, string> }
type SentEmail = { authorization: string | undefined; body: Record<string, unknown> }
const sentEmails: SentEmail[] = []
const posthogEvents: Record<string, unknown>[] = []
const sentryEnvelopes: { auth: string | undefined; body: string }[] = []
let emailFailNext: number | null = null
let emailDropNext = false

const stripeState = {
  subscriptions: [] as MockSubscription[],
  missingCustomer: false,
  customerError: null as StripeFailure,
  subscriptionError: null as StripeFailure,
  cancelError: null as StripeFailure,
  deleteCustomerError: null as StripeFailure,
  discountError: null as StripeFailure,
  sessions: {} as Record<string, MockCheckoutSession>,
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let data = ''
    req.on('data', (c) => (data += c))
    req.on('end', () => resolve(data))
    req.on('error', reject)
  })
}

function messageJson(text: string, model = 'mock') {
  return JSON.stringify({
    id: 'msg_mock',
    type: 'message',
    role: 'assistant',
    model,
    content: [{ type: 'text', text }],
    stop_reason: 'end_turn',
    usage: { input_tokens: 1, output_tokens: 1 },
  })
}

export const MOCK_THINKING = ['**Matching the posting**\n\nThe posting asks for Kafka.', ' The resume has data pipelines.']
export const MOCK_TITLES = ['Reading the posting\n', 'Matching the resume\n']
const thoughts = (display?: string) => (display === 'summarized' ? MOCK_THINKING : display === 'titles' ? ['', MOCK_TITLES[0], '', MOCK_TITLES[1]] : [])

// Several deltas so the NDJSON relay forwards more than one; thinking comes first, as the real API sends it
// (https://github.com/TheLinc/cover-me/commit/f2256d02).
function sseBody(text: string, shown: string[] = []): string {
  const chunks = text.match(/[\s\S]{1,80}/g) ?? []
  const thinking: unknown[] = shown.length
    ? [
        { type: 'content_block_start', index: 0, content_block: { type: 'thinking', thinking: '' } },
        ...shown.map((t) => ({ type: 'content_block_delta', index: 0, delta: { type: 'thinking_delta', thinking: t } })),
        { type: 'content_block_delta', index: 0, delta: { type: 'signature_delta', signature: 'sig' } },
        { type: 'content_block_stop', index: 0 },
      ]
    : []
  const at = shown.length ? 1 : 0
  const events: unknown[] = [
    { type: 'message_start', message: { id: 'msg_mock', type: 'message', role: 'assistant', content: [] } },
    ...thinking,
    { type: 'content_block_start', index: at, content_block: { type: 'text', text: '' } },
    ...chunks.map((c) => ({ type: 'content_block_delta', index: at, delta: { type: 'text_delta', text: c } })),
    { type: 'content_block_stop', index: at },
    { type: 'message_stop' },
  ]
  return events.map((e) => `event: ${(e as { type: string }).type}\ndata: ${JSON.stringify(e)}\n\n`).join('')
}

export function startMockAnthropic(port: number): Promise<Server> {
  const server = createServer(async (req, res) => {
    const url = req.url ?? '/'

    if (req.method === 'POST' && url === '/__mock/reset') {
      received.length = 0
      stripeCalls.length = 0
      sentEmails.length = 0
      posthogEvents.length = 0
      sentryEnvelopes.length = 0
      emailFailNext = null
      emailDropNext = false
      stripeState.subscriptions = []
      stripeState.missingCustomer = false
      stripeState.customerError = null
      stripeState.subscriptionError = null
      stripeState.cancelError = null
      stripeState.deleteCustomerError = null
      stripeState.discountError = null
      stripeState.sessions = {}
      failures.length = 0
      delayNext = 0
      delaySkip = 0
      streamPause = 0
      dropNextStream = false
      nextDelta = null
      nextMatch = null
      nextCheck = null
      personas = []
      return res.writeHead(204).end()
    }
    if (req.method === 'POST' && url === '/__mock/personas') {
      personas = JSON.parse(await readBody(req))
      return res.writeHead(204).end()
    }
    if (req.method === 'POST' && url === '/__mock/tailor-delta') {
      nextDelta = JSON.parse(await readBody(req))
      nextMatch = (nextDelta as typeof MOCK_TAILOR_DELTA).keywordMatch
      return res.writeHead(204).end()
    }
    if (req.method === 'POST' && url === '/__mock/check-reply') {
      nextCheck = JSON.parse(await readBody(req))
      return res.writeHead(204).end()
    }
    if (req.method === 'POST' && url === '/__mock/fail-next') {
      const { status = 500, body = '{"type":"error","error":{"type":"api_error","message":"mock failure"}}' } =
        JSON.parse((await readBody(req)) || '{}')
      failures.push({ status, body: typeof body === 'string' ? body : JSON.stringify(body) })
      return res.writeHead(204).end()
    }
    if (req.method === 'POST' && url === '/__mock/delay-next') {
      ({ ms: delayNext, skip: delaySkip = 0 } = JSON.parse(await readBody(req)))
      return res.writeHead(204).end()
    }
    if (req.method === 'POST' && url === '/__mock/drop-next-stream') {
      dropNextStream = true
      return res.writeHead(204).end()
    }
    if (req.method === 'POST' && url === '/__mock/stream-pause') {
      streamPause = JSON.parse(await readBody(req)).ms
      return res.writeHead(204).end()
    }
    if (req.method === 'GET' && url === '/__mock/requests') {
      res.writeHead(200, { 'content-type': 'application/json' })
      return res.end(JSON.stringify(received))
    }

    if (req.method === 'POST' && url === '/v1/messages') {
      const body = JSON.parse(await readBody(req)) as MessagesBody
      const beta = req.headers['anthropic-beta']
      const entry: MessagesBody = { ...body, betaHeader: typeof beta === 'string' ? beta : undefined }
      received.push(entry)
      res.on('finish', () => { entry.status = res.statusCode })
      if (delayNext && delaySkip > 0) delaySkip--
      else if (delayNext) {
        const ms = delayNext
        delayNext = 0
        await new Promise((r) => setTimeout(r, ms))
      }

      const failure = failures.shift()
      if (failure) {
        res.writeHead(failure.status, { 'content-type': 'application/json' })
        return res.end(failure.body)
      }

      // The answer function sends its prompt as text blocks: a cached part, then
      // the question (https://github.com/TheLinc/cover-me/commit/0e9a09cd).
      const first = body.messages?.[0]?.content
      const prompt = typeof first === 'string' ? first : Array.isArray(first) ? first.map((b) => b.text ?? '').join('') : ''
      const persona = personas.find((p) => prompt.includes(p.line))
      const letter = persona?.letter ?? MOCK_LETTER
      const parsed = persona?.parsed ?? MOCK_PARSED_RESUME
      if (/^TODAY'S DATE: [\d-]+\n\n<posting>/.test(prompt)) {
        res.writeHead(200, { 'content-type': 'application/json' })
        return res.end(messageJson(JSON.stringify(MOCK_ATS_REPORT), body.model))
      }
      if (prompt.includes('Check the cover letter below against the resume')) {
        res.writeHead(200, { 'content-type': 'application/json' })
        return res.end(messageJson(JSON.stringify({ unsupported: [], missing: [] }), body.model))
      }
      const answer = (value: unknown) => {
        const text = JSON.stringify(value)
        res.writeHead(200, { 'content-type': body.stream ? 'text/event-stream' : 'application/json' })
        return res.end(body.stream ? sseBody(text, thoughts(body.thinking?.display)) : messageJson(text, body.model))
      }
      if (prompt.startsWith('RESUME MATCH.')) {
        const match = nextMatch ?? (persona?.delta as typeof MOCK_TAILOR_DELTA | undefined)?.keywordMatch ?? MOCK_TAILOR_DELTA.keywordMatch
        nextMatch = null
        return answer(match)
      }
      // "4 hours to 40 minutes" is the tailor output's invented metric (https://github.com/TheLinc/cover-me/commit/48b89133).
      if (prompt.startsWith('RESUME CHECK.')) {
        const line = /^(e\d+b\d+): [^\n]*4 hours to 40 minutes/m.exec(prompt)?.[1]
        const reply = nextCheck ?? { fixes: line ? [{ line, was: ', cutting run time from 4 hours to 40 minutes', now: '' }] : [], dropSkills: [] }
        nextCheck = null
        return answer(reply)
      }
      if (prompt.startsWith('TOOL TIES')) {
        const i = prompt.includes('Supabase') ? /^(\d+)\. PostgreSQL$/m.exec(prompt)?.[1] : undefined
        return answer({ ties: i ? [{ i: Number(i), skill: 'PostgreSQL', via: 'Supabase' }] : [] })
      }
      if (body.stream) {
        if (dropNextStream) {
          dropNextStream = false
          return req.socket.destroy()
        }
        res.writeHead(200, { 'content-type': 'text/event-stream' })
        // The letter's write step streams too, for its progress (#519).
        const letterWrite = prompt.endsWith('Output only the letter.')
        // An own-key parse streams too (#262).
        const parse = prompt.startsWith('You are a resume parser')
        const delta = letterWrite || parse ? undefined : nextDelta ?? persona?.delta ?? MOCK_TAILOR_DELTA
        if (!letterWrite && !parse) nextDelta = null
        const sse = sseBody(letterWrite ? letter : JSON.stringify(parse ? parsed : delta), thoughts(body.thinking?.display))
        if (streamPause) {
          const ms = streamPause
          streamPause = 0
          const cut = sse.lastIndexOf('event: ', sse.indexOf('"text_delta"', sse.indexOf('"text_delta"') + 1))
          res.write(sse.slice(0, cut))
          await new Promise((r) => setTimeout(r, ms))
          return res.end(sse.slice(cut))
        }
        return res.end(sse)
      }
      res.writeHead(200, { 'content-type': 'application/json' })
      if (body.model?.includes('haiku')) return res.end(messageJson(JSON.stringify(parsed), body.model))
      return res.end(messageJson(letter, body.model))
    }

    if (req.method === 'GET' && url === '/__mock/stripe') {
      res.writeHead(200, { 'content-type': 'application/json' })
      return res.end(JSON.stringify(stripeCalls))
    }
    if (req.method === 'POST' && url === '/__mock/stripe-state') {
      Object.assign(stripeState, JSON.parse((await readBody(req)) || '{}'))
      return res.writeHead(204).end()
    }
    if (req.method === 'GET' && url.startsWith('/v1/subscriptions?')) {
      stripeCalls.push({ path: '/v1/subscriptions', params: Object.fromEntries(new URL(url, 'http://mock').searchParams), idempotencyKey: null })
      if (stripeState.missingCustomer) {
        res.writeHead(400, { 'content-type': 'application/json' })
        return res.end(JSON.stringify({ error: { type: 'invalid_request_error', code: 'resource_missing', param: 'customer' } }))
      }
      res.writeHead(200, { 'content-type': 'application/json' })
      return res.end(JSON.stringify({ data: stripeState.subscriptions.map((s) => (typeof s === 'string' ? { status: s } : s)) }))
    }
    if (req.method === 'GET' && url.startsWith('/v1/checkout/sessions/')) {
      stripeCalls.push({ path: url, params: {}, idempotencyKey: null })
      const id = decodeURIComponent(url.slice('/v1/checkout/sessions/'.length))
      const session = stripeState.sessions[id]
      if (!session) {
        res.writeHead(404, { 'content-type': 'application/json' })
        return res.end(JSON.stringify({ error: { type: 'invalid_request_error', code: 'resource_missing', param: 'session' } }))
      }
      res.writeHead(200, { 'content-type': 'application/json' })
      return res.end(JSON.stringify({ id, object: 'checkout.session', metadata: {}, ...session }))
    }
    if (req.method === 'GET' && url.startsWith('/v1/coupons/')) {
      stripeCalls.push({ path: url, params: {}, idempotencyKey: null })
      res.writeHead(200, { 'content-type': 'application/json' })
      return res.end(JSON.stringify({ id: decodeURIComponent(url.slice('/v1/coupons/'.length)), object: 'coupon', name: 'Mock first-month offer' }))
    }
    if (req.method === 'DELETE' && url.startsWith('/v1/customers/')) {
      stripeCalls.push({ path: url, params: { method: 'DELETE' }, idempotencyKey: null })
      const failure = stripeState.deleteCustomerError
      stripeState.deleteCustomerError = null
      res.writeHead(failure?.status ?? 200, { 'content-type': 'application/json' })
      return res.end(JSON.stringify(failure
        ? { error: { type: 'invalid_request_error', code: failure.code } }
        : { id: decodeURIComponent(url.slice('/v1/customers/'.length)), object: 'customer', deleted: true }))
    }
    const schedule = url.match(/^\/v1\/subscription_schedules\/([^/]+)\/release$/)?.[1]
    const subId = url.match(/^\/v1\/subscriptions\/([^/?]+)$/)?.[1]
    if ((req.method === 'POST' && schedule) || (subId && (req.method === 'POST' || req.method === 'DELETE'))) {
      const params = Object.fromEntries(new URLSearchParams(await readBody(req)))
      stripeCalls.push({ path: url, params: req.method === 'DELETE' ? { method: 'DELETE' } : params, idempotencyKey: null })
      const sub = stripeState.subscriptions.find((s) => typeof s !== 'string' && (schedule ? s.schedule === schedule : s.id === subId))
      // Stripe refuses both (sandbox, 2026-12-16, #543).
      const refused = typeof sub !== 'object' || (subId && req.method === 'POST' && (sub.schedule || sub.status === 'paused'))
      if (subId && stripeState.cancelError) {
        res.writeHead(stripeState.cancelError.status, { 'content-type': 'application/json' })
        stripeState.cancelError = null
        return res.end(JSON.stringify({ error: { type: 'api_error' } }))
      }
      if (!refused && schedule) sub.schedule = null
      res.writeHead(refused ? 400 : 200, { 'content-type': 'application/json' })
      return res.end(JSON.stringify(refused
        ? { error: { type: 'invalid_request_error' } }
        : req.method === 'DELETE' ? { id: subId, status: 'canceled', cancel_at: null } : { id: subId ?? schedule, cancel_at: sub.period_end }))
    }
    if (req.method === 'POST' && ['/v1/customers', '/v1/subscriptions', '/v1/checkout/sessions', '/v1/billing_portal/sessions'].includes(url)) {
      const params = Object.fromEntries(new URLSearchParams(await readBody(req)))
      const key = req.headers['idempotency-key']
      stripeCalls.push({ path: url, params, idempotencyKey: typeof key === 'string' ? key : null })
      const failKey = url === '/v1/customers' ? 'customerError' : url === '/v1/subscriptions' ? 'subscriptionError'
        : url === '/v1/checkout/sessions' && params['discounts[0][coupon]'] ? 'discountError' : null
      const failure = failKey && stripeState[failKey]
      if (failKey && failure) {
        stripeState[failKey] = null
        res.writeHead(failure.status, { 'content-type': 'application/json' })
        return res.end(JSON.stringify({ error: { type: failKey === 'customerError' ? 'idempotency_error' : 'api_error', code: failure.code } }))
      }
      const n = stripeCalls.length
      const reply =
        url === '/v1/customers' ? { id: `cus_mock_${n}` }
        : url === '/v1/subscriptions'
          ? { id: `sub_mock_${n}`, status: 'trialing', trial_end: Math.floor(Date.now() / 1000) + Number(params.trial_period_days) * 86_400 }
        : url === '/v1/checkout/sessions' ? { id: `cs_mock_${n}`, url: `https://checkout.stripe.test/cs_mock_${n}` }
        : { url: 'https://billing.stripe.test/portal' }
      res.writeHead(200, { 'content-type': 'application/json' })
      return res.end(JSON.stringify(reply))
    }

    if (req.method === 'POST' && url === '/turnstile/v0/siteverify') {
      const form = new URLSearchParams(await readBody(req))
      res.writeHead(200, { 'content-type': 'application/json' })
      const token = form.get('response')
      return res.end(JSON.stringify([MOCK_TURNSTILE_TOKEN, MOCK_TURNSTILE_LOGIN_TOKEN, MOCK_TURNSTILE_ELSEWHERE_TOKEN].includes(token ?? '')
        ? { success: true, action: token === MOCK_TURNSTILE_LOGIN_TOKEN ? 'login' : 'ats-check', hostname: token === MOCK_TURNSTILE_ELSEWHERE_TOKEN ? 'evil.example' : 'localhost' }
        : { success: false, 'error-codes': ['invalid-input-response'] }))
    }
    if (req.method === 'GET' && url === '/__mock/posthog') {
      res.writeHead(200, { 'content-type': 'application/json' })
      return res.end(JSON.stringify(posthogEvents))
    }
    if (req.method === 'POST' && url === '/i/v0/e/') {
      posthogEvents.push(JSON.parse(await readBody(req)))
      res.writeHead(200, { 'content-type': 'application/json' })
      return res.end('{"status":"Ok"}')
    }
    if (req.method === 'GET' && url === '/__mock/sentry') {
      res.writeHead(200, { 'content-type': 'application/json' })
      return res.end(JSON.stringify(sentryEnvelopes))
    }
    if (req.method === 'POST' && url === '/api/1/envelope/') {
      const auth = req.headers['x-sentry-auth']
      sentryEnvelopes.push({ auth: typeof auth === 'string' ? auth : undefined, body: await readBody(req) })
      res.writeHead(200, { 'content-type': 'application/json' })
      return res.end('{}')
    }
    if (req.method === 'GET' && url === '/__mock/emails') {
      res.writeHead(200, { 'content-type': 'application/json' })
      return res.end(JSON.stringify(sentEmails))
    }
    if (req.method === 'POST' && url === '/__mock/email-fail-next') {
      emailFailNext = JSON.parse((await readBody(req)) || '{}').status ?? 500
      return res.writeHead(204).end()
    }
    if (req.method === 'POST' && url === '/__mock/email-drop-next') {
      emailDropNext = true
      return res.writeHead(204).end()
    }
    if (req.method === 'POST' && url === '/emails') {
      const body = JSON.parse(await readBody(req))
      if (emailDropNext) {
        emailDropNext = false
        return req.socket.destroy()
      }
      if (emailFailNext) {
        const status = emailFailNext
        emailFailNext = null
        res.writeHead(status, { 'content-type': 'application/json' })
        return res.end(JSON.stringify({ name: 'application_error', message: 'mock failure' }))
      }
      sentEmails.push({ authorization: req.headers.authorization, body })
      res.writeHead(200, { 'content-type': 'application/json' })
      return res.end(JSON.stringify({ id: `email_mock_${sentEmails.length}` }))
    }

    res.writeHead(404).end()
  })

  // Node closes an idle connection after 5 s by default, and the edge runtime
  // could reuse one as it closed, which dropped a resume parse in CI (#563).
  server.keepAliveTimeout = 0
  return new Promise((resolve, reject) => {
    server.once('error', reject)
    // 0.0.0.0 so the Edge Runtime container can reach it via host.docker.internal (https://github.com/TheLinc/cover-me/commit/f2256d02).
    server.listen(port, '0.0.0.0', () => resolve(server))
  })
}
