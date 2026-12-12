import { afterEach, expect, test, vi } from 'vitest'
import { completeSignIn, ensureValidSession, generateViaBackend } from './auth'
import { takeSessionEnded } from './storage'

const session = { access_token: 'token', refresh_token: 'refresh', expires_at: 2_000_000_000, user: { id: 'user-1', email: 'a@example.com' } }
const job = { title: 'Office Manager', company: 'Acme', description: 'Runs the office.', url: '' }
const invalidToken = () => new Response(JSON.stringify({ error: 'Invalid token' }), { status: 401 })

function storage(data: Record<string, unknown>) {
  vi.stubGlobal('chrome', {
    storage: {
      local: {
        get: async (key: string | string[] | null) => key === null ? { ...data } : Object.fromEntries((Array.isArray(key) ? key : [key]).filter((k) => k in data).map((k) => [k, data[k]])),
        set: async (items: Record<string, unknown>) => { Object.assign(data, items) },
        remove: async (key: string | string[]) => { for (const k of Array.isArray(key) ? key : [key]) delete data[k] },
      },
    },
  })
  return data
}

function backend(functionReplies: Response[], refresh: Response = new Response('{"error":"invalid_grant"}', { status: 400 })) {
  const fetch = vi.fn(async (url: string, _init?: RequestInit) => (url.includes('/auth/v1/token') ? refresh : functionReplies.shift()!))
  vi.stubGlobal('fetch', fetch)
  return fetch
}

afterEach(() => vi.unstubAllGlobals())

test('a session the server ended is signed out, with a sign-in-again notice for the popup', async () => {
  const data = storage({ session })
  backend([invalidToken()])
  await expect(generateViaBackend(job, 'token')).rejects.toThrow('Your session ended. Sign in again.')
  expect(data.session).toBeUndefined()
  expect(await takeSessionEnded()).toBe(true)
  expect(await takeSessionEnded()).toBe(false)
})

test('a token that had only expired is refreshed and the call made again, still signed in', async () => {
  const data = storage({ session })
  const fresh = { access_token: 'fresh', refresh_token: 'refresh-2', expires_at: 2_000_000_100, user: session.user }
  const fetch = backend([invalidToken(), new Response(JSON.stringify({ letter: 'Dear Acme' }), { status: 200 })], new Response(JSON.stringify(fresh), { status: 200 }))
  expect((await generateViaBackend(job, 'token')).letter).toBe('Dear Acme')
  expect((fetch.mock.calls[2][1]?.headers as Headers).get('Authorization')).toBe('Bearer fresh')
  expect(data.session).toEqual(fresh)
  expect(await takeSessionEnded()).toBe(false)
})

test("a refresh that can't reach the server keeps the session", async () => {
  const data = storage({ session })
  backend([invalidToken()], new Response('{}', { status: 503 }))
  await expect(generateViaBackend(job, 'token')).rejects.toThrow("Couldn't reach your Cover Me account. Check your internet and try again.")
  expect(data.session).toEqual(session)
  expect(await takeSessionEnded()).toBe(false)
})

test("a call still holding the token another call just refreshed is made again with the new one", async () => {
  const jwt = (sub: string, n: number) => `x.${btoa(JSON.stringify({ sub, n }))}.y`
  const data = storage({ session: { ...session, access_token: jwt('user-1', 2) } })
  const fetch = backend([invalidToken(), new Response(JSON.stringify({ letter: 'Dear Acme' }), { status: 200 })])
  expect((await generateViaBackend(job, jwt('user-1', 1))).letter).toBe('Dear Acme')
  expect((fetch.mock.calls[1][1]?.headers as Headers).get('Authorization')).toBe(`Bearer ${jwt('user-1', 2)}`)
  expect(data.session).toBeDefined()
})

test("a call holding another account's token is not made again with this one", async () => {
  const jwt = (sub: string) => `x.${btoa(JSON.stringify({ sub }))}.y`
  storage({ session: { ...session, access_token: jwt('user-1') } })
  const fetch = backend([invalidToken()])
  await expect(generateViaBackend(job, jwt('user-2'))).rejects.toThrow('Your sign-in changed while this was running. Please try again.')
  expect(fetch).toHaveBeenCalledTimes(1)
})

test('a second call with the dead session, after the first ended it, leaves no notice to outlast the next sign-in', async () => {
  storage({})
  backend([invalidToken()])
  await expect(generateViaBackend(job, 'token')).rejects.toThrow('Your session ended. Sign in again.')
  expect(await takeSessionEnded()).toBe(false)
})

test('a 401 for any other reason keeps the session and shows its own error', async () => {
  const data = storage({ session })
  backend([new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 })])
  await expect(generateViaBackend(job, 'token')).rejects.toThrow('Unauthorized')
  expect(data.session).toEqual(session)
})

test('with an own API key in use, a session ended in the background sends no one to Settings', async () => {
  storage({ session: { ...session, expires_at: 1 }, settings: { provider: 'claude', apiKey: 'enc', mode: 'byok' } })
  backend([])
  expect(await ensureValidSession()).toBeNull()
  expect(await takeSessionEnded()).toBe(false)
})

test('the second of two calls racing on an ended session also says it ended', async () => {
  const data = storage({ session })
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (!url.includes('/auth/v1/token')) return invalidToken()
    delete data.session
    return new Response('{"error":"invalid_grant"}', { status: 400 })
  }))
  await expect(generateViaBackend(job, 'token')).rejects.toThrow('Your session ended. Sign in again.')
})

test('a refresh the server rejects shows the same sign-in-again notice', async () => {
  const data = storage({ session: { ...session, expires_at: 1 } })
  backend([])
  expect(await ensureValidSession()).toBeNull()
  expect(data.session).toBeUndefined()
  expect(await takeSessionEnded()).toBe(true)
})

test('signing in clears a notice and failed runs left from an ended session on every tab, keeping a run still going', async () => {
  const loading = { id: 'run-2', status: 'loading' }
  const data = storage({ sessionEnded: true, 'coverJob:3': { id: 'run-1', status: 'error', error: 'Your session ended. Sign in again.' }, 'tailorJob:8': { id: 'run-3', status: 'error', error: 'Your session ended. Sign in again.' }, 'tailorJob:3': loading, reviewAsk: { status: 'error' } })
  vi.stubGlobal('fetch', vi.fn(async (url: string) => (url.includes('/rest/v1/users') ? new Response('[{"tier":"hosted_free"}]') : new Response('{"error":"No resume found"}', { status: 404 }))))
  await completeSignIn(session)
  expect(data.session).toEqual(session)
  expect(data.sessionEnded).toBeUndefined()
  expect(data['coverJob:3']).toBeUndefined()
  expect(data['tailorJob:8']).toBeUndefined()
  expect(data['tailorJob:3']).toEqual(loading)
  expect(data.reviewAsk).toEqual({ status: 'error' })
})

test("another call's refresh for the same account, landing during this one's, is used for the retry", async () => {
  const data = storage({ session })
  const other = { ...session, access_token: 'other', refresh_token: 'other-refresh' }
  const fetch = vi.fn(async (url: string, init?: RequestInit) => {
    if (url.includes('/auth/v1/token')) { data.session = other; return new Response(JSON.stringify({ ...session, access_token: 'mine' }), { status: 200 }) }
    return new Headers(init?.headers).get('Authorization') === 'Bearer other' ? new Response(JSON.stringify({ letter: 'Dear Acme' }), { status: 200 }) : invalidToken()
  })
  vi.stubGlobal('fetch', fetch)
  expect((await generateViaBackend(job, 'token')).letter).toBe('Dear Acme')
  expect(data.session).toEqual(other)
})

test('a sign-out or a new sign-in while the refresh was out is left alone', async () => {
  for (const after of [undefined, { ...session, access_token: 'b', refresh_token: 'b-refresh', user: { id: 'user-2', email: 'b@example.com' } }]) {
    const data = storage({ session })
    const fresh = { ...session, access_token: 'fresh' }
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (!url.includes('/auth/v1/token')) return invalidToken()
      if (after) data.session = after
      else delete data.session
      return new Response(JSON.stringify(fresh), { status: 200 })
    }))
    await expect(generateViaBackend(job, 'token')).rejects.toThrow('Your sign-in changed while this was running. Please try again.')
    expect(data.session).toEqual(after)
    expect(await takeSessionEnded()).toBe(false)
  }
})
