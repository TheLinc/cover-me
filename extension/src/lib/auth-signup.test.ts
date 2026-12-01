import { afterEach, expect, test, vi } from 'vitest'
import { signIn, signUp } from './auth'

afterEach(() => vi.unstubAllGlobals())

test('the confirmation link tells the site whether the sign-up came from the welcome tab or the popup (#458)', async () => {
  const fetchMock = vi.fn(async (_url: string) => new Response(JSON.stringify({ id: 'u1', email: 'a@b.co' }), { status: 200 }))
  vi.stubGlobal('fetch', fetchMock)
  await signUp('a@b.co', 'secret1').catch(() => {})
  await signUp('a@b.co', 'secret1', false, 'popup').catch(() => {})
  const from = (call: number) => {
    const redirect = new URL(fetchMock.mock.calls[call][0], 'https://supabase.test').searchParams.get('redirect_to')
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
