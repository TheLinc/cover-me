import { afterEach, expect, test, vi } from 'vitest'
import { signOut } from './auth'
import { SUPABASE_URL } from './config'

afterEach(() => vi.unstubAllGlobals())

test("signing out ends only this copy's session, so other computers and the website stay signed in", async () => {
  const fetch = vi.fn(async (_url: string, _init?: RequestInit) => new Response(null, { status: 204 }))
  vi.stubGlobal('fetch', fetch)
  await signOut('token')
  const [url, init] = fetch.mock.calls[0]
  expect(url).toBe(`${SUPABASE_URL}/auth/v1/logout?scope=local`)
  expect(init?.method).toBe('POST')
  expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer token')
})
