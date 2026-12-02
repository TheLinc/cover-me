import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { tryPendingSignUp } from './auth'
import { PENDING_SIGN_UP_ALARM, savePendingSignUp, watchPendingSignUp } from './storage'

const session = { access_token: 'at', refresh_token: 'rt', expires_at: 2_000_000_000, user: { id: 'u1', email: 'new@example.com' } }

function area(data: Record<string, unknown>) {
  return {
    data,
    get: async (key: string | string[]) => Object.fromEntries((Array.isArray(key) ? key : [key]).filter((k) => k in data).map((k) => [k, data[k]])),
    set: async (items: Record<string, unknown>) => { Object.assign(data, items) },
    remove: async (key: string | string[]) => { for (const k of Array.isArray(key) ? key : [key]) delete data[k] },
  }
}

type Listener = (changes: Record<string, { newValue?: unknown }>, area: string) => void

function fakeChrome(pending: unknown) {
  const local = area({})
  const session = area(pending ? { pendingSignUp: pending } : {})
  const alarms = new Set<string>(pending ? [PENDING_SIGN_UP_ALARM] : [])
  const order: string[] = []
  const listeners: Listener[] = []
  const set = session.set
  session.set = async (items) => { order.push('save'); await set(items) }
  const remove = session.remove
  session.remove = async (key) => { order.push(local.data.session ? 'forget after sign-in' : 'forget'); await remove(key) }
  vi.stubGlobal('chrome', {
    storage: { local, session, onChanged: { addListener: (l: Listener) => listeners.push(l), removeListener: () => {} } },
    alarms: { create: async (name: string) => { order.push('alarm'); alarms.add(name) }, clear: async (name: string) => alarms.delete(name) },
  })
  return { local: local.data, session: session.data, alarms, order, fire: (changes: Record<string, { newValue?: unknown }>, where: string) => listeners.forEach((l) => l(changes, where)) }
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

const clock = Date.now()
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(clock)
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

describe('tryPendingSignUp (#458)', () => {
  test('before the link is clicked, keeps the sign-up and the alarm', async () => {
    const chrome = fakeChrome(waiting())
    fakeSupabase(refused('Email not confirmed'))

    await tryPendingSignUp()

    expect(chrome.session.pendingSignUp).toBeDefined()
    expect(chrome.alarms.has(PENDING_SIGN_UP_ALARM)).toBe(true)
    expect(chrome.local.session).toBeUndefined()
  })

  test('once the link is clicked, signs in, then forgets the password and the alarm', async () => {
    const chrome = fakeChrome(waiting())
    fakeSupabase(() => new Response(JSON.stringify(session), { status: 200 }))

    await tryPendingSignUp()

    expect(chrome.order).toEqual(['save', 'forget after sign-in'])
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

  test("tries at most once every 15 seconds across the worker and every page, waiting out the rest rather than skipping", async () => {
    vi.useRealTimers()
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
    vi.setSystemTime(clock)
    const chrome = fakeChrome({ ...waiting(), triedAt: clock - 5_000 })
    const fetchMock = fakeSupabase(refused('Email not confirmed'))
    const tokenCalls = () => fetchMock.mock.calls.filter(([url]) => url.includes('/auth/v1/token')).length

    const done = tryPendingSignUp()
    await vi.advanceTimersByTimeAsync(9_000)
    expect(tokenCalls()).toBe(0)

    await vi.advanceTimersByTimeAsync(1_000)
    await done
    expect(tokenCalls()).toBe(1)
    expect((chrome.session.pendingSignUp as { triedAt: number }).triedAt).toBe(clock + 10_000)
  })

  test('calls that overlap share one sign-in request', async () => {
    fakeChrome(waiting())
    const fetchMock = fakeSupabase(refused('Email not confirmed'))

    await Promise.all([tryPendingSignUp(), tryPendingSignUp()])

    expect(fetchMock.mock.calls.filter(([url]) => url.includes('/auth/v1/token'))).toHaveLength(1)
  })
})

describe('pending sign-up storage (#458)', () => {
  test('sets the alarm before saving the password, so a saved password always has something to clear it', async () => {
    const chrome = fakeChrome(null)
    await savePendingSignUp(waiting())
    expect(chrome.order).toEqual(['alarm', 'save'])
    expect(chrome.alarms.has(PENDING_SIGN_UP_ALARM)).toBe(true)
  })

  test('the watcher reports only the waiting sign-up in session storage', () => {
    const chrome = fakeChrome(null)
    const seen: unknown[] = []
    watchPendingSignUp((p) => seen.push(p))
    chrome.fire({ pendingSignUp: {} }, 'local')
    chrome.fire({ other: { newValue: 1 } }, 'session')
    chrome.fire({ pendingSignUp: {} }, 'session')
    expect(seen).toEqual([null])
  })
})
