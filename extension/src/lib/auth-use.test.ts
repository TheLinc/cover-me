import { afterEach, expect, test, vi } from 'vitest'
import { recordRatingAsk, recordUse } from './auth'
import { SUPABASE_URL } from './config'

const session = { access_token: 'token', refresh_token: 'r', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: 'user-1' } }

function setUp(data: Record<string, unknown>) {
  vi.stubGlobal('chrome', { storage: { local: {
    get: async (k: string | string[]) => Object.fromEntries((Array.isArray(k) ? k : [k]).filter((x) => x in data).map((x) => [x, data[x]])),
    set: async (o: Record<string, unknown>) => { Object.assign(data, o) },
  } } })
  const fetch = vi.fn(async () => new Response(null, { status: 204 }))
  vi.stubGlobal('fetch', fetch)
  return fetch
}

afterEach(() => vi.unstubAllGlobals())

test('a signed-in hosted account sends the kind and the action, nothing else', async () => {
  const fetch = setUp({ settings: { provider: 'claude', apiKey: '', mode: 'hosted' }, session })
  await recordUse('letter', 'copy')

  expect(fetch).toHaveBeenCalledOnce()
  const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
  expect(url).toBe(`${SUPABASE_URL}/functions/v1/applications?use=1`)
  expect(init.method).toBe('POST')
  expect(init.keepalive).toBe(true)
  expect((init.headers as Record<string, string>).Authorization).toBe('Bearer token')
  expect(JSON.parse(init.body as string)).toEqual({ kind: 'letter', action: 'copy' })
})

test('a letter use can carry how much of it was changed', async () => {
  const fetch = setUp({ settings: { provider: 'claude', apiKey: '', mode: 'hosted' }, session })
  await recordUse('letter', 'copy', 20)
  const [, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
  expect(JSON.parse(init.body as string)).toEqual({ kind: 'letter', action: 'copy', changed: 20 })
})

test('own-key mode sends nothing, even with a session', async () => {
  const fetch = setUp({ settings: { provider: 'claude', apiKey: 'sk-ant-x', mode: 'byok' }, session })
  await recordUse('resume', 'pdf')
  expect(fetch).not.toHaveBeenCalled()
})

test('signed out sends nothing', async () => {
  const fetch = setUp({ settings: { provider: 'claude', apiKey: '', mode: 'hosted' } })
  await recordUse('resume', 'word')
  expect(fetch).not.toHaveBeenCalled()
})

test('a failed send never reaches the button that called it', async () => {
  const fetch = setUp({ settings: { provider: 'claude', apiKey: '', mode: 'hosted' }, session })
  fetch.mockRejectedValueOnce(new Error('offline'))
  await expect(recordUse('letter', 'pdf')).resolves.toBeUndefined()
})

test('the rating card sends only its kind and which button, and nothing in own-key mode (#685)', async () => {
  const fetch = setUp({ settings: { provider: 'claude', apiKey: '', mode: 'hosted' }, session })
  await recordRatingAsk('rate')
  const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
  expect(url).toBe(`${SUPABASE_URL}/functions/v1/applications?use=1`)
  expect(init.keepalive).toBe(true)
  expect(JSON.parse(init.body as string)).toEqual({ kind: 'rating', action: 'rate' })

  const own = setUp({ settings: { provider: 'claude', apiKey: 'sk-ant-x', mode: 'byok' }, session })
  await recordRatingAsk('shown')
  expect(own).not.toHaveBeenCalled()
})
