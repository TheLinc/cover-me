import { afterEach, expect, test, vi } from 'vitest'
import { EmailConfirmationRequiredError, sendSignUpCode, signIn, signUp, verifySignUpCode } from './auth'

afterEach(() => vi.unstubAllGlobals())

test('the confirmation link tells the site whether the sign-up came from the welcome tab or the popup (#458)', async () => {
  const fetchMock = vi.fn(async (_url: string) => new Response(JSON.stringify({ id: 'u1', email: 'a@b.co' }), { status: 200 }))
  vi.stubGlobal('fetch', fetchMock)
  await signUp('a@b.co', 'secret1').catch(() => {})
  await signUp('a@b.co', 'secret1', false, 'popup').catch(() => {})
  const signUps = () => fetchMock.mock.calls.filter(([url]) => url.includes('/auth/v1/signup'))
  const from = (call: number) => {
    const redirect = new URL(signUps()[call][0], 'https://supabase.test').searchParams.get('redirect_to')
    return new URL(redirect ?? '', 'https://site.test').searchParams.get('from')
  }
  expect(from(0)).toBe('extension')
  expect(from(1)).toBe('popup')
})

test('a refused sign-in or sign-up carries Supabase Auth\'s own message, which comes in msg (#458)', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' }), { status: 400 })))
  await expect(signIn('a@b.co', 'wrong')).rejects.toThrow('Invalid login credentials')
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ code: 422, error_code: 'weak_password', msg: 'Password should be at least 6 characters.' }), { status: 422 })))
  await expect(signUp('a@b.co', '123')).rejects.toThrow('Password should be at least 6 characters.')
})

test('the code from the email signs the new account in (#534)', async () => {
  const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify({ access_token: 'at', refresh_token: 'rt', expires_at: 2_000_000_000, user: { id: 'u1', email: 'a@b.co' } }), { status: 200 }))
  vi.stubGlobal('fetch', fetchMock)
  const session = await verifySignUpCode('a@b.co', '123456')
  expect(session).toEqual({ access_token: 'at', refresh_token: 'rt', expires_at: 2_000_000_000, user: { id: 'u1', email: 'a@b.co' } })
  const [url, init] = fetchMock.mock.calls[0]
  expect(url).toMatch(/\/auth\/v1\/verify$/)
  expect(JSON.parse(String(init?.body))).toEqual({ type: 'email', email: 'a@b.co', token: '123456' })
})

test('a wrong, old or expired code says to use the newest one or send another (#534)', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ code: 403, error_code: 'otp_expired', msg: 'Token has expired or is invalid' }), { status: 403 })))
  await expect(verifySignUpCode('a@b.co', '000000')).rejects.toThrow("That code didn't work. Use the newest code from your email, or send a new one. If your email is already confirmed, sign in instead.")
})

test('Send a new code asks Supabase to resend the sign-up email, with the link back to the right place (#534)', async () => {
  const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => new Response('{}', { status: 200 }))
  vi.stubGlobal('fetch', fetchMock)
  await sendSignUpCode('a@b.co', 'popup')
  const [url, init] = fetchMock.mock.calls[0]
  const sent = new URL(url, 'https://supabase.test')
  expect(sent.pathname).toMatch(/\/auth\/v1\/resend$/)
  expect(new URL(sent.searchParams.get('redirect_to') ?? '', 'https://site.test').searchParams.get('from')).toBe('popup')
  expect(JSON.parse(String(init?.body))).toEqual({ type: 'signup', email: 'a@b.co' })
})

test('a code sent too soon after the last carries Supabase Auth\'s wait message (#534)', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ code: 429, error_code: 'over_email_send_rate_limit', msg: 'For security purposes, you can only request this after 41 seconds.' }), { status: 429 })))
  await expect(sendSignUpCode('a@b.co', 'extension')).rejects.toThrow('For security purposes, you can only request this after 41 seconds.')
})

test('signing in to an address that was never confirmed asks for the code, not a password retry (#534)', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ code: 400, error_code: 'email_not_confirmed', msg: 'Email not confirmed' }), { status: 400 })))
  await expect(signIn('a@b.co', 'secret1')).rejects.toBeInstanceOf(EmailConfirmationRequiredError)
})

test('Create account with an address that already has an account signs its owner in, since Supabase sends that address no email (#534)', async () => {
  const session = { access_token: 'at', refresh_token: 'rt', expires_at: 2_000_000_000, user: { id: 'u1', email: 'a@b.co' } }
  vi.stubGlobal('fetch', vi.fn(async (url: string) => new Response(JSON.stringify(url.includes('/signup') ? { id: 'stand-in', email: 'a@b.co' } : session), { status: 200 })))
  await expect(signUp('a@b.co', 'secret1')).resolves.toEqual(session)
})

test('a new address still waits for its code after sign-up (#534)', async () => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => url.includes('/signup')
    ? new Response(JSON.stringify({ id: 'u1', email: 'a@b.co' }), { status: 200 })
    : new Response(JSON.stringify({ code: 400, error_code: 'email_not_confirmed', msg: 'Email not confirmed' }), { status: 400 })))
  await expect(signUp('a@b.co', 'secret1')).rejects.toBeInstanceOf(EmailConfirmationRequiredError)
})
