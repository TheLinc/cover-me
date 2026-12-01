import { afterEach, describe, expect, test, vi } from 'vitest'
import { tryPendingSignUp } from './auth'
import { PENDING_SIGN_UP_ALARM } from './storage'

const session = { access_token: 'at', refresh_token: 'rt', expires_at: 2_000_000_000, user: { id: 'u1', email: 'new@example.com' } }

function area(data: Record<string, unknown>) {
  return {
    data,
    get: async (key: string | string[]) => Object.fromEntries((Array.isArray(key) ? key : [key]).filter((k) => k in data).map((k) => [k, data[k]])),
    set: async (items: Record<string, unknown>) => { Object.assign(data, items) },
    remove: async (key: string | string[]) => { for (const k of Array.isArray(key) ? key : [key]) delete data[k] },
  }
}

function fakeChrome(pending: unknown) {
  const local = area({})
  const session = area(pending ? { pendingSignUp: pending } : {})
  const alarms = new Set<string>(pending ? [PENDING_SIGN_UP_ALARM] : [])
  vi.stubGlobal('chrome', {
    storage: { local, session },
    alarms: { create: async (name: string) => { alarms.add(name) }, clear: async (name: string) => alarms.delete(name) },
  })
  return { local: local.data, session: session.data, alarms }
}

function fakeSupabase(signIn: () => Response) {
  const fetchMock = vi.fn(async (url: string) => {
    if (url.includes('/auth/v1/token')) return signIn()
    if (url.includes('/rest/v1/users')) return new Response('[{"tier":"hosted_free"}]', { status: 200 })
    if (url.endsWith('/functions/v1/resume')) return new Response('{"error":"No resume found"}', { status: 404 })
    throw new Error(`unexpected ${url}`)
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const refused = (msg: string) => () => new Response(JSON.stringify({ code: 400, msg }), { status: 400 })
const waiting = (until = Date.now() + 10 * 60_000) => ({ email: 'new@example.com', password: 'secret1', until })

afterEach(() => vi.unstubAllGlobals())

describe('tryPendingSignUp (#458)', () => {
  test('before the link is clicked, keeps the sign-up and the alarm', async () => {
    const chrome = fakeChrome(waiting())
    fakeSupabase(refused('Email not confirmed'))

    await tryPendingSignUp()

    expect(chrome.session.pendingSignUp).toBeDefined()
    expect(chrome.alarms.has(PENDING_SIGN_UP_ALARM)).toBe(true)
    expect(chrome.local.session).toBeUndefined()
  })

  test('once the link is clicked, signs in and forgets the password and the alarm', async () => {
    const chrome = fakeChrome(waiting())
    fakeSupabase(() => new Response(JSON.stringify(session), { status: 200 }))

    await tryPendingSignUp()

    expect(chrome.local.session).toEqual(session)
    expect(chrome.session.pendingSignUp).toBeUndefined()
    expect(chrome.alarms.has(PENDING_SIGN_UP_ALARM)).toBe(false)
  })

  test('after its 30 minutes, forgets the password without trying', async () => {
    const chrome = fakeChrome(waiting(Date.now() - 1))
    const fetchMock = fakeSupabase(refused('Email not confirmed'))

    await tryPendingSignUp()

    expect(fetchMock).not.toHaveBeenCalled()
    expect(chrome.session.pendingSignUp).toBeUndefined()
    expect(chrome.alarms.has(PENDING_SIGN_UP_ALARM)).toBe(false)
  })

  test('forgets a password that can never work, say an address confirmed under another one', async () => {
    const chrome = fakeChrome(waiting())
    fakeSupabase(refused('Invalid login credentials'))

    await tryPendingSignUp()

    expect(chrome.session.pendingSignUp).toBeUndefined()
    expect(chrome.alarms.has(PENDING_SIGN_UP_ALARM)).toBe(false)
  })

  test('with nothing waiting, stops a leftover alarm', async () => {
    const chrome = fakeChrome(null)
    chrome.alarms.add(PENDING_SIGN_UP_ALARM)
    const fetchMock = fakeSupabase(refused('Email not confirmed'))

    await tryPendingSignUp()

    expect(fetchMock).not.toHaveBeenCalled()
    expect(chrome.alarms.has(PENDING_SIGN_UP_ALARM)).toBe(false)
  })

  test('calls that overlap share one sign-in request', async () => {
    fakeChrome(waiting())
    const fetchMock = fakeSupabase(refused('Email not confirmed'))

    await Promise.all([tryPendingSignUp(), tryPendingSignUp()])

    expect(fetchMock.mock.calls.filter(([url]) => url.includes('/auth/v1/token'))).toHaveLength(1)
  })
})
