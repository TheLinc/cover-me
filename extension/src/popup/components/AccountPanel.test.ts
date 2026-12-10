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

const state = vi.hoisted(() => ({ ended: false, session: null as AuthSession | null, tier: null as string | null, pending: null as { email: string; sentAt: number } | null, onSession: null as ((s: AuthSession | null) => void) | null }))

vi.mock('../../lib/auth', () => ({
  EmailConfirmationRequiredError: class extends Error {},
  completeSignIn: vi.fn(),
  ensureValidSession: () => Promise.resolve(state.session),
  fetchTier: () => Promise.resolve(state.tier),
  signIn: vi.fn(),
  signOut: vi.fn(),
  sendSignUpCode: vi.fn(),
  signUp: vi.fn(),
  verifySignUpCode: vi.fn(),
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

async function signUpPendingConfirmation(email = 'new@example.com', props: { onWelcomeTab?: boolean } = { onWelcomeTab: true }) {
  vi.mocked(auth.signUp).mockRejectedValueOnce(new auth.EmailConfirmationRequiredError())
  const el = await render({ initialView: 'signup', ...props })
  await act(async () => {
    type(el, 'input[type=email]', email)
    type(el, 'input[type=password]', 'secret1')
  })
  await act(async () => { button(el, 'Create Free Account')!.click() })
  return el
}

const codeInput = (el: HTMLElement) => el.querySelector('#signup-code') as HTMLInputElement | null
const resendButton = (el: HTMLElement) => [...el.querySelectorAll('button')].find((b) => b.textContent?.startsWith('Send a new code'))

describe('AccountPanel email sign-up code (#534)', () => {
  beforeEach(() => {
    vi.mocked(storage.savePendingSignUp).mockReset()
    vi.mocked(storage.clearPendingSignUp).mockReset()
    vi.mocked(auth.sendSignUpCode).mockReset().mockResolvedValue(undefined)
    vi.mocked(auth.verifySignUpCode).mockReset()
    vi.mocked(auth.completeSignIn).mockReset()
  })

  it('after sign-up, asks for the code and keeps only the email, never the password', async () => {
    const before = Date.now()
    const el = await signUpPendingConfirmation()

    expect(codeInput(el)).not.toBeNull()
    expect(el.querySelector('input[type=password]')).toBeNull()
    expect(el.textContent).toContain('new@example.com')
    const saved = vi.mocked(storage.savePendingSignUp).mock.calls[0][0]
    expect(Object.keys(saved).sort()).toEqual(['email', 'sentAt'])
    expect(saved.email).toBe('new@example.com')
    expect(saved.sentAt).toBeGreaterThanOrEqual(before)
    expect(JSON.stringify(vi.mocked(storage.savePendingSignUp).mock.calls)).not.toContain('secret1')
  })

  it('links the inbox of a big provider, opening the account that signed up', async () => {
    const el = await signUpPendingConfirmation('sam@gmail.com')
    const link = el.querySelector('.notice-box a') as HTMLAnchorElement
    expect(link.textContent).toBe('Gmail (opens in a new tab)')
    expect(link.querySelector('svg')).not.toBeNull()
    expect(link.getAttribute('href')).toBe('https://mail.google.com/mail/u/?authuser=sam%40gmail.com')
    expect(link.getAttribute('target')).toBe('_blank')
  })

  it("keeps the plain wording, with no link, for an address it can't place", async () => {
    const el = await signUpPendingConfirmation()
    expect(el.querySelector('.notice-box a')).toBeNull()
  })

  it('the right code signs in and forgets the waiting sign-up', async () => {
    const session: AuthSession = { access_token: 'new', refresh_token: 'r', expires_at: 0, user: { id: 'user-2', email: 'new@example.com' } }
    vi.mocked(auth.verifySignUpCode).mockResolvedValueOnce(session)
    const el = await signUpPendingConfirmation()
    await act(async () => { type(el, '#signup-code', '12 34-56') })
    expect(codeInput(el)!.value).toBe('123456')
    await act(async () => { button(el, 'Confirm')!.click() })

    expect(auth.verifySignUpCode).toHaveBeenCalledWith('new@example.com', '123456')
    expect(auth.completeSignIn).toHaveBeenCalledWith(session)
    expect(storage.clearPendingSignUp).toHaveBeenCalled()
    expect(el.textContent).toContain('Sign out')
  })

  it('a wrong code shows the error and leaves the field as typed', async () => {
    vi.mocked(auth.verifySignUpCode).mockRejectedValueOnce(new Error("That code didn't work. Use the newest code from your email, or send a new one."))
    const el = await signUpPendingConfirmation()
    await act(async () => { type(el, '#signup-code', '000000') })
    await act(async () => { button(el, 'Confirm')!.click() })

    expect(el.querySelector('.error-box')?.textContent).toBe("That code didn't work. Use the newest code from your email, or send a new one.")
    expect(codeInput(el)!.value).toBe('000000')
    expect(button(el, 'Confirm')!.disabled).toBe(false)
    expect(button(el, 'Sign in →')).toBeDefined()
    expect(auth.completeSignIn).not.toHaveBeenCalled()
  })

  it('shows one box per digit, and Paste code until all six are typed', async () => {
    const el = await signUpPendingConfirmation()
    const boxes = () => [...el.querySelectorAll('.code-box')].map((b) => b.textContent)
    expect(boxes()).toEqual(['', '', '', '', '', ''])
    expect(button(el, 'Paste code')).toBeDefined()
    expect(button(el, 'Confirm')).toBeUndefined()

    await act(async () => { type(el, '#signup-code', '123') })
    expect(boxes()).toEqual(['1', '2', '3', '', '', ''])
    expect(button(el, 'Paste code')).toBeDefined()

    await act(async () => { type(el, '#signup-code', '123456') })
    expect(boxes()).toEqual(['1', '2', '3', '4', '5', '6'])
    expect(button(el, 'Paste code')).toBeUndefined()
    expect(button(el, 'Confirm')).toBeDefined()
  })

  it('pasting into boxes that hold a wrong code replaces it with the copied code', async () => {
    const el = await signUpPendingConfirmation()
    await act(async () => { type(el, '#signup-code', '111111') })
    const paste = Object.assign(new (window as unknown as typeof globalThis).Event('paste', { bubbles: true, cancelable: true }), {
      clipboardData: { getData: () => 'Your Cover Me code is 482913. It expires in 1 hour.' },
    })
    await act(async () => { codeInput(el)!.dispatchEvent(paste) })
    expect(codeInput(el)!.value).toBe('482913')
    expect(paste.defaultPrevented).toBe(true)
  })

  it('Send a new code empties the boxes, since the old code stops working', async () => {
    state.pending = { email: 'new@example.com', sentAt: 0 }
    const el = await render()
    await act(async () => { type(el, '#signup-code', '111111') })
    await act(async () => { resendButton(el)!.click() })
    expect(codeInput(el)!.value).toBe('')
    expect(button(el, 'Paste code')).toBeDefined()
  })

  describe('Paste code', () => {
    const clipboard = (readText: () => Promise<string>) => vi.stubGlobal('navigator', { clipboard: { readText }, platform: 'Win32' })
    afterEach(() => { vi.unstubAllGlobals() })

    it('fills the boxes with the code copied from the email', async () => {
      clipboard(() => Promise.resolve('Your code is 482913. It expires in 1 hour.'))
      const el = await signUpPendingConfirmation()
      await act(async () => { button(el, 'Paste code')!.click() })
      expect(codeInput(el)!.value).toBe('482913')
      expect(button(el, 'Confirm')).toBeDefined()
    })

    it('says so when the clipboard holds no 6-digit code', async () => {
      clipboard(() => Promise.resolve('hello'))
      const el = await signUpPendingConfirmation()
      await act(async () => { button(el, 'Paste code')!.click() })
      expect(codeInput(el)!.value).toBe('')
      expect(el.querySelector('[role=alert]')?.textContent).toBe("There's no 6-digit code on your clipboard. Copy the code from the email, then try again.")
    })

    it("says to press Ctrl+V when Chrome won't let it read the clipboard", async () => {
      clipboard(() => Promise.reject(new Error('Read permission denied.')))
      const el = await signUpPendingConfirmation()
      await act(async () => { button(el, 'Paste code')!.click() })
      expect(el.querySelector('[role=status]')?.textContent).toBe('Press Ctrl+V to paste the code.')
      expect(el.querySelector('.error-box')).toBeNull()
    })
  })

  it('Enter pressed twice checks the code once', async () => {
    let finish: (s: AuthSession) => void = () => {}
    vi.mocked(auth.verifySignUpCode).mockReturnValueOnce(new Promise((r) => { finish = r }))
    const el = await signUpPendingConfirmation()
    await act(async () => { type(el, '#signup-code', '123456') })
    const enter = () => codeInput(el)!.dispatchEvent(Object.assign(new (window as unknown as typeof globalThis).Event('keydown', { bubbles: true }), { key: 'Enter' }))
    await act(async () => { enter() })
    await act(async () => { enter() })
    await act(async () => { finish({ access_token: 'new', refresh_token: 'r', expires_at: 0, user: { id: 'user-2', email: 'new@example.com' } }) })
    expect(auth.verifySignUpCode).toHaveBeenCalledTimes(1)
  })

  it('opened again, still asks for the code, and Send a new code waits out the minute since the last email', async () => {
    state.pending = { email: 'new@example.com', sentAt: Date.now() - 45_000 }
    const el = await render()
    expect(codeInput(el)).not.toBeNull()
    expect(el.textContent).toContain('new@example.com')
    expect(resendButton(el)!.disabled).toBe(true)
    expect(resendButton(el)!.textContent).toMatch(/^Send a new code \(1[45] s\)$/)
  })

  it('a minute later, Send a new code resends from the popup and starts the wait again', async () => {
    state.pending = { email: 'new@example.com', sentAt: Date.now() - 61_000 }
    const el = await render()
    expect(resendButton(el)!.disabled).toBe(false)
    await act(async () => { resendButton(el)!.click() })

    expect(auth.sendSignUpCode).toHaveBeenCalledWith('new@example.com', 'popup')
    expect(vi.mocked(storage.savePendingSignUp).mock.lastCall![0].sentAt).toBeGreaterThan(Date.now() - 1000)
    expect(resendButton(el)!.disabled).toBe(true)
    expect(el.textContent).toContain('We sent a new code.')
  })

  it("Send a new code shows Supabase's refusal", async () => {
    state.pending = { email: 'new@example.com', sentAt: 0 }
    vi.mocked(auth.sendSignUpCode).mockRejectedValueOnce(new Error('For security purposes, you can only request this after 41 seconds.'))
    const el = await render()
    await act(async () => { resendButton(el)!.click() })
    expect(el.querySelector('.error-box')?.textContent).toBe('For security purposes, you can only request this after 41 seconds.')
  })

  it('signing in with an address that was never confirmed sends a new code and asks for it', async () => {
    vi.mocked(auth.signIn).mockRejectedValueOnce(new auth.EmailConfirmationRequiredError())
    const el = await render({ onWelcomeTab: true })
    await act(async () => {
      type(el, 'input[type=email]', 'later@example.com')
      type(el, 'input[type=password]', 'secret1')
    })
    await act(async () => { button(el, 'Sign In')!.click() })

    expect(auth.sendSignUpCode).toHaveBeenCalledWith('later@example.com', 'extension')
    expect(codeInput(el)).not.toBeNull()
    expect(el.textContent).toContain('later@example.com')
    expect(JSON.stringify(vi.mocked(storage.savePendingSignUp).mock.calls)).not.toContain('secret1')
    expect(resendButton(el)!.disabled).toBe(true)
  })

  it('when that new code fails to send, says why and lets the user try again at once', async () => {
    vi.mocked(auth.signIn).mockRejectedValueOnce(new auth.EmailConfirmationRequiredError())
    vi.mocked(auth.sendSignUpCode).mockRejectedValueOnce(new Error('Failed to fetch'))
    const el = await render({ onWelcomeTab: true })
    await act(async () => {
      type(el, 'input[type=email]', 'later@example.com')
      type(el, 'input[type=password]', 'secret1')
    })
    await act(async () => { button(el, 'Sign In')!.click() })

    expect(codeInput(el)).not.toBeNull()
    expect(el.querySelector('.error-box')?.textContent).toBe('Failed to fetch')
    expect(resendButton(el)!.disabled).toBe(false)
  })

  it('Clicked the link? Sign in goes to the sign-in form with the address filled in', async () => {
    const el = await signUpPendingConfirmation()
    await act(async () => { button(el, 'Sign in →')!.click() })
    expect(storage.clearPendingSignUp).toHaveBeenCalledTimes(1)
    expect((el.querySelector('input[type=email]') as HTMLInputElement).value).toBe('new@example.com')
    expect((el.querySelector('input[type=password]') as HTMLInputElement).value).toBe('')
    expect(button(el, 'Sign In')).toBeDefined()
  })

  it('Use a different email goes back to an empty sign-up form', async () => {
    const el = await signUpPendingConfirmation()
    await act(async () => { button(el, 'Use a different email')!.click() })
    expect(storage.clearPendingSignUp).toHaveBeenCalledTimes(1)
    expect((el.querySelector('input[type=email]') as HTMLInputElement).value).toBe('')
    expect(button(el, 'Create Free Account')).toBeDefined()
  })

  it('forgets the waiting sign-up when the user switches to their own API key', async () => {
    const el = await signUpPendingConfirmation()
    await act(async () => { keyLink(el)!.click() })
    expect(storage.clearPendingSignUp).toHaveBeenCalledTimes(1)
  })

  it('signed in elsewhere while waiting, shows the account', async () => {
    const el = await signUpPendingConfirmation()
    await act(async () => { state.onSession!({ access_token: 'new', refresh_token: 'r', expires_at: 0, user: { id: 'user-2', email: 'new@example.com' } }) })
    expect(codeInput(el)).toBeNull()
    expect(el.textContent).toContain('Sign out')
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
