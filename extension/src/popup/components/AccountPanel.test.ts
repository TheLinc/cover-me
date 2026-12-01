import { parseHTML } from 'linkedom'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthSession } from '../../types'

// react-dom decides once, as it loads, whether the page has input events, and
// linkedom's document says no, so typed text never reached onChange (#458).
await vi.hoisted(async () => {
  const { parseHTML } = await import('linkedom')
  const { window, document } = parseHTML('<!doctype html><html><body></body></html>')
  Object.assign(document, { oninput: null })
  Object.assign(globalThis, { window, document })
})

const state = vi.hoisted(() => ({ session: null as AuthSession | null, tier: null as string | null, pending: null as { email: string; password: string; until: number } | null }))

vi.mock('../../lib/auth', () => ({
  EmailConfirmationRequiredError: class extends Error {},
  completeSignIn: vi.fn(),
  ensureValidSession: () => Promise.resolve(state.session),
  fetchTier: () => Promise.resolve(state.tier),
  signIn: vi.fn(),
  signOut: vi.fn(),
  signUp: vi.fn(),
}))

vi.mock('../../lib/storage', () => ({
  clearPendingSignUp: vi.fn(),
  clearSession: vi.fn(),
  getPendingSignUp: () => Promise.resolve(state.pending),
  getCachedTier: () => Promise.resolve(null),
  getMode: () => Promise.resolve('hosted'),
  getSettings: () => Promise.resolve(null),
  resolveMode: () => 'hosted',
  saveCachedTier: () => Promise.resolve(),
  savePendingSignUp: vi.fn(),
  saveSettings: () => Promise.resolve(),
  takeGoogleSignInError: () => Promise.resolve(''),
  watchGoogleSignInError: () => () => {},
  watchSession: () => () => {},
}))

vi.mock('./UpgradePrompt', () => ({ default: () => null }))

const { default: AccountPanel } = await import('./AccountPanel')
const auth = await import('../../lib/auth')
const storage = await import('../../lib/storage')

let container: HTMLElement
let unmount: () => void

beforeEach(() => {
  const { window, document } = parseHTML('<!doctype html><html><body><div id="root"></div></body></html>')
  Object.assign(globalThis, { window, document, IS_REACT_ACT_ENVIRONMENT: true })
  container = document.getElementById('root') as unknown as HTMLElement
})

afterEach(() => {
  act(() => unmount())
  state.session = null
  state.tier = null
  state.pending = null
})

async function render(props: { initialView?: 'signin' | 'signup'; onWelcomeTab?: boolean } = {}) {
  const root = createRoot(container)
  unmount = () => root.unmount()
  await act(async () => { root.render(createElement(AccountPanel, props)) })
  return container
}

function signIn(tier: string) {
  state.session = {
    access_token: 'token',
    refresh_token: 'refresh',
    expires_at: 0,
    user: { id: 'user-1', email: 'sam@example.com' },
  }
  state.tier = tier
}

function keyLink(el: HTMLElement) {
  return [...el.querySelectorAll('button')].find((b) => b.textContent?.includes('I have an API key'))
}

describe('AccountPanel own-key link', () => {
  it('is hidden for a signed-in free account, which still sees Go Pro', async () => {
    signIn('hosted_free')
    const el = await render()
    expect(el.textContent).toContain('sam@example.com')
    expect(keyLink(el)).toBeUndefined()
    expect(el.textContent).toContain('Go Pro')
  })

  it('is hidden for a signed-in Pro account', async () => {
    signIn('hosted_pro')
    const el = await render()
    expect(el.textContent).toContain('★ Pro')
    expect(keyLink(el)).toBeUndefined()
  })

  it('is hidden on the welcome tab once signed in', async () => {
    signIn('hosted_free')
    const el = await render({ initialView: 'signup', onWelcomeTab: true })
    expect(keyLink(el)).toBeUndefined()
  })

  it('shows signed out and opens the key form', async () => {
    const el = await render()
    const link = keyLink(el)
    expect(link).toBeDefined()
    await act(async () => { link!.click() })
    expect(el.textContent).toContain('API Key')
    expect(el.textContent).toContain('Use a free Cover Me account instead')
  })

  it('shows signed out on the welcome tab', async () => {
    const el = await render({ initialView: 'signup', onWelcomeTab: true })
    expect(keyLink(el)).toBeDefined()
  })
})

function type(el: HTMLElement, selector: string, value: string) {
  const input = el.querySelector(selector) as HTMLInputElement
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value')!.set!.call(input, value)
  input.dispatchEvent(new (window as unknown as typeof globalThis).Event('input', { bubbles: true }))
}

function button(el: HTMLElement, text: string) {
  return [...el.querySelectorAll('button')].find((b) => b.textContent === text)
}

const confirmed: AuthSession = { access_token: 'new', refresh_token: 'r', expires_at: 0, user: { id: 'user-2', email: 'new@example.com' } }

async function signUpPendingConfirmation() {
  vi.mocked(auth.signUp).mockRejectedValueOnce(new auth.EmailConfirmationRequiredError('Check your email'))
  const el = await render({ initialView: 'signup', onWelcomeTab: true })
  await act(async () => {
    type(el, 'input[type=email]', 'new@example.com')
    type(el, 'input[type=password]', 'secret1')
  })
  await act(async () => { button(el, 'Create Free Account')!.click() })
  return el
}

const notConfirmed = () => Promise.reject(new Error('Email not confirmed'))

describe('AccountPanel email sign-up waiting for confirmation (#458)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] })
    vi.mocked(auth.signIn).mockReset()
    vi.mocked(auth.completeSignIn).mockReset()
    vi.mocked(storage.savePendingSignUp).mockReset()
    vi.mocked(storage.clearPendingSignUp).mockReset()
  })
  afterEach(() => vi.useRealTimers())

  const tick = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })

  it('keeps the fields, offers Sign In, signs in by itself once the link is clicked, then stops trying', async () => {
    vi.mocked(auth.signIn).mockImplementationOnce(notConfirmed).mockResolvedValueOnce(confirmed)
    const el = await signUpPendingConfirmation()

    expect((el.querySelector('input[type=email]') as HTMLInputElement).value).toBe('new@example.com')
    expect((el.querySelector('input[type=password]') as HTMLInputElement).value).toBe('secret1')
    expect(button(el, 'Sign In')).toBeDefined()
    expect(el.textContent).toContain('Click the link in your email. This tab moves on once you do.')
    expect(auth.signIn).toHaveBeenCalledTimes(1)

    await tick(15_000)
    expect(auth.signIn).toHaveBeenLastCalledWith('new@example.com', 'secret1')
    expect(auth.completeSignIn).toHaveBeenCalledWith(confirmed)
    expect(el.textContent).toContain('new@example.com')
    expect(el.querySelector('input[type=password]')).toBeNull()

    await tick(5 * 60_000)
    expect(auth.signIn).toHaveBeenCalledTimes(2)
  })

  it('gives up after 30 minutes and asks the user to sign in', async () => {
    vi.mocked(auth.signIn).mockImplementation(notConfirmed)
    const el = await signUpPendingConfirmation()

    await tick(30 * 60_000)
    const calls = vi.mocked(auth.signIn).mock.calls.length
    expect(calls).toBe(121)
    expect(el.textContent).toContain("Once you've clicked the link in your email, sign in.")

    await tick(5 * 60_000)
    expect(auth.signIn).toHaveBeenCalledTimes(calls)
    expect(button(el, 'Sign In')).toBeDefined()
  })

  it('stops when the password can never work, say a sign-up for an address confirmed under another one', async () => {
    vi.mocked(auth.signIn).mockRejectedValue(new Error('Invalid login credentials'))
    const el = await signUpPendingConfirmation()

    await tick(15_000)
    await tick(5 * 60_000)
    expect(auth.signIn).toHaveBeenCalledTimes(1)
    expect(el.textContent).toContain("Couldn't sign in with this password.")
  })

  it('in the popup, which closes when the user leaves for their email, says the link finishes the sign-in', async () => {
    vi.mocked(auth.signIn).mockImplementation(notConfirmed)
    vi.mocked(auth.signUp).mockRejectedValueOnce(new auth.EmailConfirmationRequiredError('Check your email'))
    const el = await render()
    await act(async () => { [...el.querySelectorAll('button')].find((b) => b.textContent?.includes('Create one free'))!.click() })
    await act(async () => {
      type(el, 'input[type=email]', 'new@example.com')
      type(el, 'input[type=password]', 'secret1')
    })
    await act(async () => { button(el, 'Create Free Account')!.click() })

    expect(el.textContent).toContain('Click the link in your email to finish signing in.')
    expect(el.textContent).not.toContain('This tab moves on')
    expect(button(el, 'Sign In')).toBeDefined()
  })

  it('tries at once when the user comes back to the tab', async () => {
    vi.mocked(auth.signIn).mockImplementationOnce(notConfirmed).mockResolvedValueOnce(confirmed)
    const el = await signUpPendingConfirmation()
    expect(auth.completeSignIn).not.toHaveBeenCalled()

    await act(async () => { document.dispatchEvent(new (window as unknown as typeof globalThis).Event('visibilitychange')) })

    expect(auth.signIn).toHaveBeenCalledWith('new@example.com', 'secret1')
    expect(auth.completeSignIn).toHaveBeenCalledWith(confirmed)
    expect(el.querySelector('input[type=password]')).toBeNull()
  })

  it("remembers the sign-up in Chrome's memory-only storage for 30 minutes, so closing the tab loses nothing", async () => {
    vi.mocked(auth.signIn).mockImplementation(notConfirmed)
    const before = Date.now()
    await signUpPendingConfirmation()

    const saved = vi.mocked(storage.savePendingSignUp).mock.calls[0][0]
    expect(saved).toMatchObject({ email: 'new@example.com', password: 'secret1' })
    expect(saved.until - before).toBeGreaterThanOrEqual(30 * 60_000)
    expect(saved.until - Date.now()).toBeLessThanOrEqual(30 * 60_000)
  })

  it('opened after the link was clicked, signs in at once with nothing typed, and forgets the password', async () => {
    state.pending = { email: 'new@example.com', password: 'secret1', until: Date.now() + 10 * 60_000 }
    vi.mocked(auth.signIn).mockResolvedValueOnce(confirmed)
    const el = await render()

    expect(auth.signIn).toHaveBeenCalledWith('new@example.com', 'secret1')
    expect(auth.completeSignIn).toHaveBeenCalledWith(confirmed)
    expect(el.querySelector('input[type=password]')).toBeNull()
    expect(storage.clearPendingSignUp).toHaveBeenCalled()
  })

  it('opened before the link was clicked, shows the filled form and keeps waiting', async () => {
    state.pending = { email: 'new@example.com', password: 'secret1', until: Date.now() + 10 * 60_000 }
    vi.mocked(auth.signIn).mockImplementationOnce(notConfirmed).mockResolvedValueOnce(confirmed)
    const el = await render()

    expect((el.querySelector('input[type=email]') as HTMLInputElement).value).toBe('new@example.com')
    expect((el.querySelector('input[type=password]') as HTMLInputElement).value).toBe('secret1')
    expect(button(el, 'Sign In')).toBeDefined()
    expect(el.textContent).toContain('Click the link in your email to finish signing in.')

    await tick(15_000)
    expect(auth.completeSignIn).toHaveBeenCalledWith(confirmed)
  })

  it('stops waiting when the user switches to their own API key', async () => {
    vi.mocked(auth.signIn).mockImplementationOnce(notConfirmed).mockResolvedValue(confirmed)
    const el = await signUpPendingConfirmation()
    await act(async () => { keyLink(el)!.click() })

    await tick(5 * 60_000)
    expect(auth.signIn).toHaveBeenCalledTimes(1)
    expect(storage.clearPendingSignUp).toHaveBeenCalled()
  })

  it('forgets a wait that has run out', async () => {
    state.pending = { email: 'new@example.com', password: 'secret1', until: Date.now() - 1 }
    const el = await render()

    expect(auth.signIn).not.toHaveBeenCalled()
    expect((el.querySelector('input[type=password]') as HTMLInputElement).value).toBe('')
    expect(storage.clearPendingSignUp).toHaveBeenCalled()
  })
})
