import type { BrowserContext } from '@playwright/test'

// Where the dev server finds Supabase and Stripe in these tests. Nothing answers there until a test starts fakeProAccount() (#543).
export const FAKE_URL = 'http://127.0.0.1:3211'
export const WEBHOOK_SECRET = 'whsec_e2e'

export const USER = { id: '00000000-0000-0000-0000-000000000000', aud: 'authenticated', email: 'pat@example.com', created_at: '2026-10-12T15:00:00Z' }

export async function addSessionCookie(context: BrowserContext, baseURL: string) {
  const session = { access_token: 'token', refresh_token: 'token', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: USER }
  const ref = new URL(FAKE_URL).hostname.split('.')[0]
  await context.addCookies([{ name: `sb-${ref}-auth-token`, value: `base64-${Buffer.from(JSON.stringify(session)).toString('base64url')}`, url: baseURL }])
}
