import { afterEach, expect, test, vi } from 'vitest'
import { websiteUrl } from './auth'
import { SUPABASE_URL, WEB_URL } from './config'

const session = { access_token: 'token', refresh_token: 'refresh', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: 'user-1' } }

function signedIn(stored: unknown) {
  vi.stubGlobal('chrome', { storage: { local: { get: async () => (stored ? { session: stored } : {}) } } })
}

function backend(response: Response | Error) {
  const fetch = vi.fn(async (_url: string, _init?: RequestInit) => { if (response instanceof Error) throw response; return response })
  vi.stubGlobal('fetch', fetch)
  return fetch
}

afterEach(() => vi.unstubAllGlobals())

test('a signed-in extension opens the website with a one-time sign-in in the fragment', async () => {
  signedIn(session)
  const fetch = backend(new Response(JSON.stringify({ token_hash: 'abc123' }), { status: 200 }))
  expect(await websiteUrl('/dashboard/applications')).toBe(`${WEB_URL}/auth/extension?next=%2Fdashboard%2Fapplications#token_hash=abc123`)
  const [url, init] = fetch.mock.calls[0]
  expect(url).toBe(`${SUPABASE_URL}/functions/v1/web-sign-in`)
  expect(init?.method).toBe('POST')
  expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer token')
})

test('a signed-out extension opens the plain link without calling the backend', async () => {
  signedIn(null)
  const fetch = backend(new Response('{}', { status: 200 }))
  expect(await websiteUrl('/dashboard')).toBe(`${WEB_URL}/dashboard`)
  expect(fetch).not.toHaveBeenCalled()
})

test('the plain link opens when the backend refuses or is unreachable', async () => {
  signedIn(session)
  backend(new Response(JSON.stringify({ error: 'Invalid token' }), { status: 401 }))
  expect(await websiteUrl('/dashboard')).toBe(`${WEB_URL}/dashboard`)
  backend(new Error('offline'))
  expect(await websiteUrl('/dashboard')).toBe(`${WEB_URL}/dashboard`)
})

test('the plain link opens when the stored session cannot be read', async () => {
  vi.stubGlobal('chrome', { storage: { local: { get: async () => { throw new Error('storage unavailable') } } } })
  backend(new Response('{}', { status: 200 }))
  expect(await websiteUrl('/dashboard')).toBe(`${WEB_URL}/dashboard`)
})
