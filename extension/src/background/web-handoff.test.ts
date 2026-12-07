import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { WEB_URL } from '../lib/config'

const backend = vi.hoisted(() => ({ token: 'abc123' as string | null }))
vi.mock('../lib/auth', () => ({ webSignInToken: async () => backend.token }))

const { openWebsite, takeWebSignIn } = await import('./web-handoff')

const origin = new URL(WEB_URL).origin
let opened: string[]

beforeEach(() => {
  opened = []
  backend.token = 'abc123'
  vi.stubGlobal('chrome', { tabs: { create: async ({ url }: { url: string }) => { opened.push(url); return { id: 7 } } } })
})

afterEach(async () => {
  await takeWebSignIn({ origin, tab: { id: 7 } as chrome.tabs.Tab })
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test('a signed-in extension opens the website without the token in the address', async () => {
  await openWebsite('/dashboard/applications')
  expect(opened).toEqual([`${WEB_URL}/auth/extension?next=%2Fdashboard%2Fapplications`])
})

test('the token goes to the tab it opened, once', async () => {
  await openWebsite('/dashboard')
  expect(await takeWebSignIn({ origin, tab: { id: 7 } as chrome.tabs.Tab })).toBe('abc123')
  expect(await takeWebSignIn({ origin, tab: { id: 7 } as chrome.tabs.Tab })).toBeNull()
})

test('another site, or another tab of the website, gets nothing and leaves the token for the right tab', async () => {
  await openWebsite('/dashboard')
  expect(await takeWebSignIn({ origin: 'https://evil.example', tab: { id: 7 } as chrome.tabs.Tab })).toBeNull()
  expect(await takeWebSignIn({ origin, tab: { id: 8 } as chrome.tabs.Tab })).toBeNull()
  expect(await takeWebSignIn({ origin })).toBeNull()
  expect(await takeWebSignIn({ origin, tab: { id: 7 } as chrome.tabs.Tab })).toBe('abc123')
})

test('a token not asked for within a minute is dropped', async () => {
  vi.useFakeTimers()
  await openWebsite('/dashboard')
  vi.advanceTimersByTime(61_000)
  expect(await takeWebSignIn({ origin, tab: { id: 7 } as chrome.tabs.Tab })).toBeNull()
})

test('signed out or refused by the backend, it opens the plain link and has no token to give', async () => {
  backend.token = null
  await openWebsite('/dashboard')
  expect(opened).toEqual([`${WEB_URL}/dashboard`])
  expect(await takeWebSignIn({ origin, tab: { id: 7 } as chrome.tabs.Tab })).toBeNull()
})

test('a tab that fails to open leaves no token behind', async () => {
  vi.stubGlobal('chrome', { tabs: { create: async () => { throw new Error('No current window') } } })
  await expect(openWebsite('/dashboard')).rejects.toThrow()
  expect(await takeWebSignIn({ origin, tab: { id: 7 } as chrome.tabs.Tab })).toBeNull()
})

test("a first click's failed tab doesn't drop the token of a second click that opened", async () => {
  let failFirst: (e: Error) => void = () => {}
  const creates = [
    new Promise<{ id: number }>((_, reject) => { failFirst = reject }),
    Promise.resolve({ id: 8 }),
  ]
  vi.stubGlobal('chrome', { tabs: { create: () => creates.shift()! } })
  const first = openWebsite('/dashboard')
  await new Promise((r) => setTimeout(r, 0))
  await openWebsite('/dashboard')
  failFirst(new Error('No current window'))
  await expect(first).rejects.toThrow()
  expect(await takeWebSignIn({ origin, tab: { id: 8 } as chrome.tabs.Tab })).toBe('abc123')
})
