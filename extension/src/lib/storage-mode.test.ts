import { afterEach, describe, expect, test, vi } from 'vitest'
import { clearSession, resolveMode, saveParsedResume, setupState, takeGoogleSignInError, watchGoogleSignInError, watchResumes, watchSession } from './storage'
import type { AuthSession, Settings } from '../types'

// Signing out stamps an untagged resume with the account that was signed in,
// so the next account to sign in on this browser can't claim it.
describe('clearSession', () => {
  function fakeLocal(data: Record<string, unknown>) {
    vi.stubGlobal('chrome', { storage: { local: {
      get: async (k: string | string[]) => Object.fromEntries([k].flat().filter((x) => x in data).map((x) => [x, data[x]])),
      set: async (o: Record<string, unknown>) => { Object.assign(data, o) },
      remove: async (k: string | string[]) => { for (const key of [k].flat()) delete data[key] },
    } } })
    return data
  }

  test("forgets the signed-out account's tier", async () => {
    const data = fakeLocal({ session: { user: { id: 'a' } }, cachedTier: 'hosted_pro' })
    await clearSession()
    expect(data.cachedTier).toBeUndefined()
  })

  test('tags an untagged resume with the signed-out account', async () => {
    const data = fakeLocal({ session: { user: { id: 'a' } }, resume: { text: 't', filename: 'f', updatedAt: '' } })
    await clearSession()
    expect(data.session).toBeUndefined()
    expect((data.resume as { accountId?: string }).accountId).toBe('a')
  })

  test("leaves a resume that already has an owner alone", async () => {
    const data = fakeLocal({ session: { user: { id: 'a' } }, resume: { text: 't', filename: 'f', updatedAt: '', accountId: 'b' } })
    await clearSession()
    expect((data.resume as { accountId?: string }).accountId).toBe('b')
  })
})

afterEach(() => vi.unstubAllGlobals())

describe('saveParsedResume', () => {
  const parsed = { name: 'Ada', email: '', phone: '', website: '', experience: [], education: [] }
  function fakeResume(text: string) {
    const data: Record<string, unknown> = { resume: { text, filename: 'f', updatedAt: '' } }
    vi.stubGlobal('chrome', { storage: { local: {
      get: async (k: string | string[]) => Object.fromEntries([k].flat().filter((x) => x in data).map((x) => [x, data[x]])),
      set: async (o: Record<string, unknown>) => { Object.assign(data, o) },
    } } })
    return data
  }

  test('saves the parse onto the resume it was read from', async () => {
    const data = fakeResume('Ada')
    await saveParsedResume(parsed, 'Ada')
    expect(data.resume).toEqual({ text: 'Ada', filename: 'f', updatedAt: '', parsed })
  })

  test('leaves a resume with other text alone', async () => {
    const data = fakeResume('Someone else')
    await saveParsedResume(parsed, 'Ada')
    expect(data.resume).toEqual({ text: 'Someone else', filename: 'f', updatedAt: '' })
  })
})

describe('takeGoogleSignInError', () => {
  test('returns a saved Google sign-in error once, then forgets it', async () => {
    const data: Record<string, unknown> = { googleSignInError: 'Unsupported provider' }
    vi.stubGlobal('chrome', { storage: { local: {
      get: async (k: string | string[]) => Object.fromEntries([k].flat().filter((x) => x in data).map((x) => [x, data[x]])),
      remove: async (k: string | string[]) => { for (const key of [k].flat()) delete data[key] },
    } } })
    expect(await takeGoogleSignInError()).toBe('Unsupported provider')
    expect(await takeGoogleSignInError()).toBe('')
  })
})

describe('watchSession', () => {
  function fakeOnChanged() {
    const listeners = new Set<(changes: Record<string, { newValue?: unknown }>, area: string) => void>()
    vi.stubGlobal('chrome', { storage: { onChanged: {
      addListener: (l: never) => listeners.add(l),
      removeListener: (l: never) => listeners.delete(l),
    } } })
    return { fire: (changes: Record<string, { newValue?: unknown }>, area = 'local') => listeners.forEach((l) => l(changes, area)), listeners }
  }

  test('reports a session saved elsewhere (the worker finishing Google sign-in)', () => {
    const on = fakeOnChanged()
    const seen: unknown[] = []
    watchSession((s) => seen.push(s))
    on.fire({ session: { newValue: { access_token: 'at' } } })
    on.fire({ session: {} }) // removed: signed out
    expect(seen).toEqual([{ access_token: 'at' }, null])
  })

  // A panel that opened while Google's window was up learns of the failure.
  test('watchGoogleSignInError reports a newly saved error, not its removal', () => {
    const on = fakeOnChanged()
    const seen: string[] = []
    const stop = watchGoogleSignInError((msg) => seen.push(msg))
    on.fire({ googleSignInError: { newValue: 'Unsupported provider' } })
    on.fire({ googleSignInError: {} })
    stop()
    expect(seen).toEqual(['Unsupported provider'])
    expect(on.listeners.size).toBe(0)
  })

  // The welcome tab's resume step shows the copy a sign-in just downloaded.
  test('watchResumes reports the whole list when any resume changes', async () => {
    const on = fakeOnChanged()
    const cv = { text: 't', filename: 'cv.pdf', updatedAt: '' }
    const other = { ...cv, text: 'other' }
    Object.assign(chrome.storage, { local: { get: async () => ({ resume: cv, otherResumes: [other] }) } })
    const seen: unknown[] = []
    watchResumes((r) => seen.push(r))
    on.fire({ otherResumes: { newValue: [other] } })
    await vi.waitFor(() => expect(seen).toEqual([[cv, other]]))
  })

  test('ignores other keys and other storage areas, and stops when unsubscribed', () => {
    const on = fakeOnChanged()
    const seen: unknown[] = []
    const stop = watchSession((s) => seen.push(s))
    on.fire({ settings: { newValue: {} } })
    on.fire({ session: { newValue: { access_token: 'x' } } }, 'sync')
    stop()
    on.fire({ session: { newValue: { access_token: 'y' } } })
    expect(seen).toEqual([])
    expect(on.listeners.size).toBe(0)
  })
})

describe('resolveMode', () => {
  test('a fresh install defaults to the hosted account', () => {
    expect(resolveMode(null)).toBe('hosted')
    expect(resolveMode(undefined)).toBe('hosted')
  })
  test('a saved mode always wins', () => {
    expect(resolveMode({ provider: 'claude', apiKey: '', mode: 'byok' })).toBe('byok')
    expect(resolveMode({ provider: 'claude', apiKey: 'enc', mode: 'hosted' })).toBe('hosted')
  })
  // Settings saved before `mode` existed: a stored key means they chose BYOK.
  test('old settings with a key but no mode stay BYOK', () => {
    expect(resolveMode({ provider: 'openai', apiKey: 'enc' } as never)).toBe('byok')
  })
})

// The welcome tab's stepper reads this.
describe('setupState', () => {
  const session = { user: { id: 'a' } } as AuthSession
  const hosted = { provider: 'claude', apiKey: '', mode: 'hosted' } as const
  const byok = (apiKey: string) => ({ provider: 'claude', apiKey, mode: 'byok' } as const)
  const resume = (signedOutUpload?: boolean) => ({ text: 't', filename: 'f', updatedAt: '', ...(signedOutUpload ? { signedOutUpload } : {}) })

  test('fresh install: nothing done', () => {
    expect(setupState(null, null, null)).toEqual({ ready: false, hasResume: false })
  })
  test('the account needs a session', () => {
    expect(setupState(hosted, null, null).ready).toBe(false)
    expect(setupState(hosted, session, null).ready).toBe(true)
  })
  test('an API key counts once saved, not on switching mode', () => {
    expect(setupState(byok(''), session, null).ready).toBe(false)
    expect(setupState(byok('enc'), null, null).ready).toBe(true)
    expect(setupState({ provider: 'claude', apiKey: 'enc' } as Settings, null, null).ready).toBe(true) // saved before modes existed
  })
  test("a resume added while signed out doesn't count for the signed-in account", () => {
    expect(setupState(hosted, session, resume()).hasResume).toBe(true)
    expect(setupState(hosted, session, resume(true)).hasResume).toBe(false)
  })
  test('with an API key, any saved resume counts', () => {
    expect(setupState(byok('enc'), null, resume(true)).hasResume).toBe(true)
  })
})
