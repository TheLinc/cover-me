import { afterEach, expect, test, vi } from 'vitest'
import { ensureValidSession, generateViaBackend, SessionEndedError } from './auth'
import { takeSessionEnded } from './storage'

const session = { access_token: 'token', refresh_token: 'refresh', expires_at: 2_000_000_000, user: { id: 'user-1', email: 'a@example.com' } }
const job = { title: 'Office Manager', company: 'Acme', description: 'Runs the office.', url: '' }

function storage(data: Record<string, unknown>) {
  vi.stubGlobal('chrome', {
    storage: {
      local: {
        get: async (key: string | string[]) => Object.fromEntries((Array.isArray(key) ? key : [key]).filter((k) => k in data).map((k) => [k, data[k]])),
        set: async (items: Record<string, unknown>) => { Object.assign(data, items) },
        remove: async (key: string | string[]) => { for (const k of Array.isArray(key) ? key : [key]) delete data[k] },
      },
    },
  })
  return data
}

function backend(status: number, body: unknown) {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status })))
}

afterEach(() => vi.unstubAllGlobals())

test('a session the server rejects is signed out, with a sign-in-again notice for the popup', async () => {
  const data = storage({ session })
  backend(401, { error: 'Invalid token' })
  const err = await generateViaBackend(job, 'token').catch((e: unknown) => e)
  expect(err).toBeInstanceOf(SessionEndedError)
  expect((err as Error).message).toBe('Your session ended. Sign in again.')
  expect(data.session).toBeUndefined()
  expect(await takeSessionEnded()).toBe(true)
  expect(await takeSessionEnded()).toBe(false)
})

test('a newer session saved while the call was out stays signed in', async () => {
  const newer = { ...session, access_token: 'newer' }
  const data = storage({ session: newer })
  backend(401, { error: 'Invalid token' })
  await expect(generateViaBackend(job, 'token')).rejects.toThrow('You signed in again while this was running. Please try again.')
  expect(data.session).toEqual(newer)
  expect(await takeSessionEnded()).toBe(false)
})

test('a second call with the dead session, after the first ended it, leaves no notice to outlast the next sign-in', async () => {
  storage({})
  backend(401, { error: 'Invalid token' })
  await expect(generateViaBackend(job, 'token')).rejects.toThrow('Your session ended. Sign in again.')
  expect(await takeSessionEnded()).toBe(false)
})

test('a 401 for any other reason keeps the session and shows its own error', async () => {
  const data = storage({ session })
  backend(401, { error: 'Unauthorized' })
  await expect(generateViaBackend(job, 'token')).rejects.toThrow('Unauthorized')
  expect(data.session).toEqual(session)
})

test('a refresh the server rejects shows the same sign-in-again notice', async () => {
  const data = storage({ session: { ...session, expires_at: 1 } })
  backend(400, { error: 'invalid_grant' })
  expect(await ensureValidSession()).toBeNull()
  expect(data.session).toBeUndefined()
  expect(await takeSessionEnded()).toBe(true)
})
