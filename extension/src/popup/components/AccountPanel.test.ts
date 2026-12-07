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

const state = vi.hoisted(() => ({ ended: false, session: null as AuthSession | null, tier: null as string | null, pending: null as { email: string; password: string; until: number } | null, onPending: null as ((p: unknown) => void) | null, onSession: null as ((s: AuthSession | null) => void) | null }))

vi.mock('../../lib/auth', () => ({
  EmailConfirmationRequiredError: class extends Error {},
  completeSignIn: vi.fn(),
  ensureValidSession: () => Promise.resolve(state.session),
  fetchTier: () => Promise.resolve(state.tier),
  signIn: vi.fn(),
  signOut: vi.fn(),
  signUp: vi.fn(),
  tryPendingSignUp: vi.fn(),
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
  takeSessionEnded: () => { const ended = state.ended; state.ended = false; return Promise.resolve(ended) },
  watchGoogleSignInError: () => () => {},
  watchPendingSignUp: (cb: (p: unknown) => void) => { state.onPending = cb; return () => { state.onPending = null } },
  watchSession: (cb: (s: AuthSession | null) => void) => { state.onSession = cb; return () => { state.onSession = null } },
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
  state.ended = false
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

describe('AccountPanel email sign-up waiting for confirmation (#458)', () => {
  beforeEach(() => {
    vi.mocked(auth.tryPendingSignUp).mockReset()
    vi.mocked(storage.savePendingSignUp).mockReset()
    vi.mocked(storage.clearPendingSignUp).mockReset()
  })

  it("keeps the fields, offers Sign In, and hands the wait to Chrome's memory-only storage for 30 minutes", async () => {
    const before = Date.now()
    const el = await signUpPendingConfirmation()

    expect((el.querySelector('input[type=email]') as HTMLInputElement).value).toBe('new@example.com')
    expect((el.querySelector('input[type=password]') as HTMLInputElement).value).toBe('secret1')
    expect(button(el, 'Sign In')).toBeDefined()
    expect(el.textContent).toContain('Click the link in your email. This tab moves on once you do.')
    const saved = vi.mocked(storage.savePendingSignUp).mock.calls[0][0]
    expect(saved).toMatchObject({ email: 'new@example.com', password: 'secret1' })
    expect(saved.until - before).toBeGreaterThanOrEqual(30 * 60_000)
    expect(saved.until - Date.now()).toBeLessThanOrEqual(30 * 60_000)
  })

  it('in the popup, which closes when the user leaves for their email, says the link finishes the sign-in', async () => {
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
    expect(auth.signUp).toHaveBeenLastCalledWith('new@example.com', 'secret1', false, 'popup')
  })

  it('links the inbox of a big provider, opening the account that signed up', async () => {
    vi.mocked(auth.signUp).mockRejectedValueOnce(new auth.EmailConfirmationRequiredError('Check your email'))
    const el = await render({ initialView: 'signup', onWelcomeTab: true })
    await act(async () => {
      type(el, 'input[type=email]', 'sam@gmail.com')
      type(el, 'input[type=password]', 'secret1')
    })
    await act(async () => { button(el, 'Create Free Account')!.click() })

    expect(el.querySelector('.notice-box')?.textContent).toBe('Click the link in your Gmail. This tab moves on once you do.')
    const link = el.querySelector('.notice-box a') as HTMLAnchorElement
    expect(link.getAttribute('href')).toBe('https://mail.google.com/mail/u/?authuser=sam%40gmail.com')
    expect(link.getAttribute('target')).toBe('_blank')
  })

  it("keeps the plain wording, with no link, for an address it can't place", async () => {
    const el = await signUpPendingConfirmation()
    expect(el.querySelector('.notice-box a')).toBeNull()
  })

  it('tries at once when it opens and when the user comes back to the tab', async () => {
    await signUpPendingConfirmation()
    expect(auth.tryPendingSignUp).toHaveBeenCalledTimes(1)

    await act(async () => { document.dispatchEvent(new (window as unknown as typeof globalThis).Event('visibilitychange')) })
    expect(auth.tryPendingSignUp).toHaveBeenCalledTimes(2)
  })

  it('opened again while waiting, shows the filled form', async () => {
    state.pending = { email: 'new@example.com', password: 'secret1', until: Date.now() + 10 * 60_000 }
    const el = await render()

    expect((el.querySelector('input[type=email]') as HTMLInputElement).value).toBe('new@example.com')
    expect((el.querySelector('input[type=password]') as HTMLInputElement).value).toBe('secret1')
    expect(button(el, 'Sign In')).toBeDefined()
    expect(el.textContent).toContain('Click the link in your email to finish signing in.')
  })

  it('opened after the wait ran out, shows an empty form', async () => {
    state.pending = { email: 'new@example.com', password: 'secret1', until: Date.now() - 1 }
    const el = await render()

    expect((el.querySelector('input[type=password]') as HTMLInputElement).value).toBe('')
    expect(auth.tryPendingSignUp).toHaveBeenCalled()
  })

  it('when the wait ends without a sign-in, asks the user to sign in', async () => {
    const el = await signUpPendingConfirmation()

    await act(async () => { state.onPending!(null) })

    expect(el.textContent).toContain("Once you've clicked the link in your email, sign in.")
    expect(button(el, 'Sign In')).toBeDefined()
  })

  it('forgets the password when the user switches to their own API key', async () => {
    const el = await signUpPendingConfirmation()
    await act(async () => { keyLink(el)!.click() })
    expect(storage.clearPendingSignUp).toHaveBeenCalledTimes(1)
  })

  it('forgets the password when the user starts over, but leaves alone a wait it never showed', async () => {
    const idle = await render()
    await act(async () => { [...idle.querySelectorAll('button')].find((b) => b.textContent?.includes('Create one free'))!.click() })
    expect(storage.clearPendingSignUp).not.toHaveBeenCalled()
    act(() => unmount())

    const el = await signUpPendingConfirmation()
    await act(async () => { [...el.querySelectorAll('button')].find((b) => b.textContent?.includes('Create one free'))!.click() })
    expect(storage.clearPendingSignUp).toHaveBeenCalledTimes(1)
  })

  it('signed in by the worker, keeps no password in the form, so signing out shows an empty one', async () => {
    const el = await signUpPendingConfirmation()
    const session: AuthSession = { access_token: 'new', refresh_token: 'r', expires_at: 0, user: { id: 'user-2', email: 'new@example.com' } }

    await act(async () => { state.onSession!(session) })
    expect(el.querySelector('input[type=password]')).toBeNull()
    vi.mocked(auth.signOut).mockResolvedValueOnce(undefined)
    await act(async () => { button(el, 'Sign out')!.click() })

    expect((el.querySelector('input[type=password]') as HTMLInputElement).value).toBe('')
  })
})

describe('AccountPanel session ended elsewhere (#490)', () => {
  it('opened after the server ended the session, says to sign in again on the sign-in form', async () => {
    state.ended = true
    const el = await render()
    expect(el.querySelector('input[type=email]')).not.toBeNull()
    expect(el.querySelector('.notice-box')?.textContent).toBe('Your session ended. Sign in again.')
  })

  it('open when the server ends the session, says the same', async () => {
    signIn('hosted_free')
    const el = await render()
    state.ended = true
    await act(async () => { state.onSession!(null) })
    expect(el.querySelector('.notice-box')?.textContent).toBe('Your session ended. Sign in again.')
  })

  it('says nothing after the user signs out', async () => {
    signIn('hosted_free')
    const el = await render()
    vi.mocked(auth.signOut).mockResolvedValueOnce(undefined)
    await act(async () => { button(el, 'Sign out')!.click() })
    await act(async () => { state.onSession!(null) })
    expect(el.querySelector('.notice-box')).toBeNull()
  })
})

describe('AccountPanel plan line', () => {
  it('counts the free plan in letters or resumes, with no API key wording', async () => {
    const el = await render({ initialView: 'signup', onWelcomeTab: true })
    const intro = el.querySelector('.hint-intro')?.textContent
    expect(intro).toBe('Free: 10 letters or resumes to start, then 5 a week.')
  })
})
