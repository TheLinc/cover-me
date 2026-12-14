import { existsSync } from 'node:fs'
import { expect, test, type BrowserContext, type Page } from '@playwright/test'

if (existsSync('.env.localdb')) process.loadEnvFile('.env.localdb')

const USER = { id: '00000000-0000-0000-0000-000000000000', aud: 'authenticated', email: 'pat@example.com' }

async function visitWithCookie(page: Page, context: BrowserContext, baseURL: string, reply: { status: number; json: object }) {
  const ref = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).hostname.split('.')[0]
  const session = { access_token: 'token', refresh_token: 'token', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: USER }
  await context.addCookies([{ name: `sb-${ref}-auth-token`, value: `base64-${Buffer.from(JSON.stringify(session)).toString('base64url')}`, url: baseURL }])
  let asked = 0
  await page.route('**/auth/v1/user', (route) => {
    asked++
    return route.fulfill(reply)
  })
  await page.goto('/guides', { waitUntil: 'networkidle' })
  return () => asked
}

test('a leftover auth cookie for a dropped session still shows Sign in in the header', async ({ page, context, baseURL }) => {
  let asked = () => 0
  await test.step('A visitor with a leftover cookie opens the guides', async () => {
    asked = await visitWithCookie(page, context, baseURL!, { status: 403, json: { code: 'session_not_found', message: 'Session not found' } })
  })
  await test.step('The header offers Sign in, not Dashboard', async () => {
    await expect.poll(asked, { message: 'the header asked the server about the session' }).toBeGreaterThan(0)
    const header = page.getByRole('banner')
    await expect(header.getByRole('link', { name: 'Sign in' })).toBeVisible()
    await expect(header.getByRole('link', { name: 'Dashboard' })).toHaveCount(0)
  })
})

test('a visitor with no auth cookie sees Sign in without an auth request', async ({ page }) => {
  let asked = 0
  page.on('request', (r) => {
    if (r.url().includes('/auth/v1/')) asked++
  })
  await page.goto('/guides', { waitUntil: 'networkidle' })
  await expect(page.getByRole('banner').getByRole('link', { name: 'Sign in' })).toBeVisible()
  expect(asked).toBe(0)
})

test('a live session shows Dashboard in the header', async ({ page, context, baseURL }) => {
  await test.step('A signed-in visitor opens the guides', async () => {
    await visitWithCookie(page, context, baseURL!, { status: 200, json: USER })
  })
  await test.step('The header offers Dashboard, not Sign in', async () => {
    const header = page.getByRole('banner')
    await expect(header.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/dashboard')
    await expect(header.getByRole('link', { name: 'Sign in' })).toHaveCount(0)
  })
})
