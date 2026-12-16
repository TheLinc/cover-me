import { randomUUID } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { callFunction, createUser, deleteUser, JOB, mockClaude, mockSentry, RESUME_TEXT, type TestUser, uploadResume } from './helpers'
import { MOCK_LETTER, MOCK_TAILOR_DELTA, MOCK_TURNSTILE_TOKEN } from '../mock-anthropic'

const NDJSON = { Accept: 'application/x-ndjson' }
const QUOTES_THE_REQUEST = JSON.stringify({
  type: 'error',
  error: {
    type: 'invalid_request_error',
    message: `Rejected "Built billing export pipeline" from test@example.com for ${JOB.url}`,
  },
})

let user: TestUser | undefined

beforeEach(async () => {
  user = await createUser('hosted_pro')
  await uploadResume(user)
  await mockClaude.reset()
})
afterEach(async () => {
  await mockClaude.reset()
  await deleteUser(user)
  user = undefined
})

const tailor = (headers = {}) => callFunction('tailor', { token: user!.token, body: { job: JOB, supplemental: 'Referred by Dana Whitfield' }, headers })
const arrived = (count: number) => vi.waitFor(async () => {
  const reports = await mockSentry.reports()
  expect(reports).toHaveLength(count)
  return reports
}, { timeout: 5_000, interval: 100 })

describe.skipIf(!process.env.SENTRY_DSN)('errors in Hosted requests reach Sentry (#184)', () => {
  it('a failed tailored resume is reported with the function, region and account, and nothing the user wrote', async () => {
    await mockClaude.failNext(400, QUOTES_THE_REQUEST)
    expect((await tailor()).status).toBe(502)

    const [{ auth, raw, event }] = await arrived(1)
    expect(auth).toContain('sentry_key=mockkey')
    // The privacy policy lists what a server report holds: a new field needs it changed first (#184).
    expect(Object.keys(event).sort()).toEqual(['environment', 'event_id', 'exception', 'fingerprint', 'level', 'platform', 'sdk', 'tags', 'timestamp', 'user'])
    expect(Object.keys(event.tags).sort()).toEqual(['function', 'region'])
    expect(event.environment).toBe('production')
    expect(event.tags.function).toBe('tailor')
    expect(event.tags.region).toBeTruthy()
    expect(event.user).toEqual({ id: user!.id })
    expect(event.exception.values[0].type).toBe('invalid_request_error')
    expect(event.exception.values[0].value).toContain('Rejected')

    const written = [...RESUME_TEXT.split('\n'), JOB.title, JOB.company, JOB.url, JOB.description, 'Dana Whitfield', user!.email, user!.token]
    for (const text of written.map((t) => t.replace(/^- /, '').trim()).filter((t) => t.length > 3)) expect(raw).not.toContain(text)
  })

  it('a tailored resume that fails while it streams is reported once', async () => {
    await mockClaude.dropNextStream()
    expect(await (await tailor(NDJSON)).text()).toContain('"type":"error"')
    const [{ event }] = await arrived(1)
    expect(event.tags.function).toBe('tailor')
    expect(event.user).toEqual({ id: user!.id })
    await new Promise((r) => setTimeout(r, 1000))
    expect(await mockSentry.reports()).toHaveLength(1)
  })

  it('a failed cover letter is reported although the answer is HTTP 200', async () => {
    await mockClaude.failNext(529, '{"type":"error","error":{"type":"overloaded_error","message":"Overloaded"}}')
    const res = await callFunction('generate', { token: user!.token, body: { job: JOB } })
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ error: 'AI generation failed. Please try again.' })
    const [{ event }] = await arrived(1)
    expect(event.tags.function).toBe('generate')
    expect(event.user).toEqual({ id: user!.id })
    expect(event.exception.values[0]).toMatchObject({ type: 'overloaded_error' })
  })

  it.each([
    ['generate', MOCK_LETTER, 'Letter check'],
    ['tailor', JSON.stringify(MOCK_TAILOR_DELTA), 'Resume check'],
  ])('a check that fails in %s is reported, and the user still gets the result', async (name, written, where) => {
    await mockClaude.replyNext(`data: ${JSON.stringify({ type: 'content_block_delta', delta: { type: 'text_delta', text: written } })}\n\n`)
    await mockClaude.failNext(529, '{"type":"error","error":{"type":"overloaded_error","message":"Overloaded"}}')
    const res = await callFunction(name, { token: user!.token, body: { job: JOB } })
    expect(await res.json()).not.toHaveProperty('error')
    const [{ event }] = await arrived(1)
    expect(event.tags.function).toBe(name)
    expect(event.exception.values[0].value).toContain(where)
  })

  it('a request that answers 500 is reported', async () => {
    const res = await callFunction('letters', { token: user!.token, body: { id: randomUUID(), job: JOB, letter: 'Dear team', createdAt: 'not a date' } })
    expect(res.status).toBe(500)
    const [{ event }] = await arrived(1)
    expect(event.tags.function).toBe('letters')
    expect(event.exception.values[0].value).toContain('Failed to save letter')
  })

  it('a crash is reported with where it happened, and the caller still gets a readable answer', async () => {
    const res = await callFunction('billing', { token: user!.token, body: null })
    expect(res.status).toBe(500)
    expect(await res.json()).toEqual({ error: 'Something went wrong. Please try again.' })
    const [{ event }] = await arrived(1)
    expect(event.tags.function).toBe('billing')
    expect(event.exception.values[0].type).toBe('TypeError')
    expect(event.exception.values[0].stacktrace!.frames.at(-1)).toMatchObject({ filename: 'billing/index.ts', lineno: expect.any(Number) })
  })

  it('an account with no resume yet is not an error', async () => {
    const fresh = await createUser('hosted_free')
    try {
      for (const name of ['tailor', 'generate', 'answer']) {
        const res = await callFunction(name, { token: fresh.token, body: { job: JOB, question: 'Why us?' } })
        expect(await res.json()).toEqual({ error: 'No resume found. Upload your resume in the extension first.' })
      }
      expect((await callFunction('resume', { token: fresh.token })).status).toBe(404)
      await new Promise((r) => setTimeout(r, 1000))
      expect(await mockSentry.reports()).toEqual([])
    } finally {
      await deleteUser(fresh)
    }
  })

  it('pressing Cancel is not an error', async () => {
    await mockClaude.delayNext(2000)
    const abort = new AbortController()
    await callFunction('generate', { token: user!.token, body: { job: JOB }, signal: abort.signal })
    await vi.waitFor(async () => expect(await mockClaude.requests()).toHaveLength(1), { timeout: 5_000, interval: 100 })
    abort.abort()
    await new Promise((r) => setTimeout(r, 4000))
    expect(await mockSentry.reports()).toEqual([])
  })

  it('failures without a Hosted account send nothing: scrape, site-request and ats-check', async () => {
    const headers = { 'cf-connecting-ip': `10.184.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` }
    const scrape = await callFunction('scrape', { body: { pages: [{ url: JOB.url, html: '<html><body></body></html>' }] }, headers })
    expect((await scrape.json()).results[0].ok).toBe(false)
    expect((await callFunction('site-request', { body: { kind: 'bug' }, headers })).status).toBe(400)
    await mockClaude.failNext(500)
    const check = await callFunction('ats-check', { body: { posting: JOB.description, resume: RESUME_TEXT, token: MOCK_TURNSTILE_TOKEN }, headers })
    expect(check.status).toBe(502)

    await mockClaude.failNext(500)
    await tailor()
    const [{ event }] = await arrived(1)
    expect(event.tags.function).toBe('tailor')
  })
})

it.skipIf(process.env.SENTRY_DSN)('with SENTRY_DSN unset a failed request sends nothing to Sentry (#184)', async () => {
  await mockClaude.failNext(500)
  expect((await tailor()).status).toBe(502)
  await new Promise((r) => setTimeout(r, 1000))
  expect(await mockSentry.reports()).toEqual([])
})
