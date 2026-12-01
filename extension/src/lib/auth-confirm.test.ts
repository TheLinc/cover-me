import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { signUp, waitForConfirmation } from './auth'

const session = { access_token: 'at', refresh_token: 'rt', expires_at: 2_000_000_000, user: { id: 'u1', email: 'a@b.co' } }
const notConfirmed = () => new Response(JSON.stringify({ error_code: 'email_not_confirmed', msg: 'Email not confirmed' }), { status: 400 })

beforeEach(() => vi.useFakeTimers())
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

describe('waitForConfirmation', () => {
  test('keeps trying through "Email not confirmed" and returns the session once sign-in works', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(notConfirmed())
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(new Response(JSON.stringify(session), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    const result = waitForConfirmation('a@b.co', 'secret1', new AbortController().signal)
    await vi.advanceTimersByTimeAsync(45_000)

    await expect(result).resolves.toEqual(session)
    expect(fetchMock).toHaveBeenCalledTimes(3)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  test('gives up with null after 30 minutes', async () => {
    const fetchMock = vi.fn(async () => notConfirmed())
    vi.stubGlobal('fetch', fetchMock)

    const result = waitForConfirmation('a@b.co', 'secret1', new AbortController().signal)
    await vi.advanceTimersByTimeAsync(30 * 60_000)

    await expect(result).resolves.toBeNull()
    const calls = fetchMock.mock.calls.length
    expect(calls).toBeLessThanOrEqual(120)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(fetchMock).toHaveBeenCalledTimes(calls)
  })

  test('stops at once when aborted', async () => {
    const fetchMock = vi.fn(async () => notConfirmed())
    vi.stubGlobal('fetch', fetchMock)
    const ctrl = new AbortController()

    const result = waitForConfirmation('a@b.co', 'secret1', ctrl.signal)
    await vi.advanceTimersByTimeAsync(20_000)
    ctrl.abort()

    await expect(result).resolves.toBeNull()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})

describe('signUp', () => {
  test('the confirmation link tells the site the sign-up came from the extension', async () => {
    const fetchMock = vi.fn(async (_url: string) => new Response(JSON.stringify({ id: 'u1', email: 'a@b.co' }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    await signUp('a@b.co', 'secret1').catch(() => {})
    const redirect = new URL(fetchMock.mock.calls[0][0], 'https://supabase.test').searchParams.get('redirect_to')
    expect(new URL(redirect ?? '', 'https://site.test').searchParams.get('from')).toBe('extension')
  })
})
