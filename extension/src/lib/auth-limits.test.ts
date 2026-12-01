import { afterEach, describe, expect, test, vi } from 'vitest'
import { generateViaBackend, limitErrorCode, RateLimitError } from './auth'

const job = { title: 'Clerk', company: 'Acme', description: 'x'.repeat(200), url: 'https://example.com/1' }
const respond429 = (kind: string) => vi.stubGlobal('fetch', vi.fn(async () => new Response(
  JSON.stringify({ error: 'limit', allowance: { kind } }), { status: 429, headers: { 'content-type': 'application/json' } })))

afterEach(() => vi.unstubAllGlobals())

test('sends the recent letter lines with the job, so Hosted letters vary too (#453)', async () => {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify({ letter: 'Dear Hiring Manager,' }), { status: 200 }))
  vi.stubGlobal('fetch', fetchMock)
  await generateViaBackend(job, 'token', undefined, ['At Initech I rebuilt the export.'])
  await generateViaBackend(job, 'token', undefined, [])
  const bodies = fetchMock.mock.calls.map((c) => JSON.parse((c as unknown as [string, RequestInit])[1].body as string))
  expect(bodies[0].recent).toEqual(['At Initech I rebuilt the export.'])
  expect('recent' in bodies[1]).toBe(false)
})

describe('rate limit errors', () => {
  test('carry the kind of limit the server applied', async () => {
    respond429('daily')
    const err = await generateViaBackend(job, 'token').catch((e) => e)
    expect(err).toBeInstanceOf(RateLimitError)
    expect(err.kind).toBe('daily')
  })

  // The popup keeps a refusal on screen across opens, so the server's day count would go stale (#213).
  test("drop the server's first-month offer sentence and keep the rest", async () => {
    const limit = "You've used this week's 5 free generations. They reset Monday at 00:00 UTC, or upgrade to Pro for up to 25 a day."
    vi.stubGlobal('fetch', vi.fn(async () => new Response(
      JSON.stringify({ error: `${limit} Your first month of monthly Pro is discounted at checkout for 6 more days.`, allowance: { kind: 'weekly' } }),
      { status: 429, headers: { 'content-type': 'application/json' } })))
    const err = await generateViaBackend(job, 'token').catch((e) => e)
    expect(err.message).toBe(limit)
  })

  // A Pro user at the daily cap must not be offered "Upgrade to Pro" (#10).
  test("Pro's daily cap is FAIR_USE, the free limits are RATE_LIMIT", () => {
    expect(limitErrorCode(new RateLimitError('x', 'daily'))).toBe('FAIR_USE')
    expect(limitErrorCode(new RateLimitError('x', 'weekly'))).toBe('RATE_LIMIT')
    expect(limitErrorCode(new RateLimitError('x'))).toBe('RATE_LIMIT')
  })
})
