import { existsSync } from 'node:fs'
import { expect, test } from '@playwright/test'

if (existsSync('.env.localdb')) process.loadEnvFile('.env.localdb')

test('a leftover auth cookie for a dropped session still shows Sign in in the header', async ({ page, context, baseURL }) => {
  const ref = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).hostname.split('.')[0]
  const session = {
    access_token: 'dropped',
    refresh_token: 'dropped',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    user: { id: '00000000-0000-0000-0000-000000000000' },
  }
  await context.addCookies([{ name: `sb-${ref}-auth-token`, value: `base64-${Buffer.from(JSON.stringify(session)).toString('base64url')}`, url: baseURL! }])
  let asked = 0
  await page.route('**/auth/v1/user', (route) => {
    asked++
    return route.fulfill({ status: 403, json: { code: 'session_not_found', message: 'Session not found' } })
  })

  await test.step('A visitor with a leftover cookie opens the guides', async () => {
    await page.goto('/guides', { waitUntil: 'networkidle' })
  })
  await test.step('The header offers Sign in, not Dashboard', async () => {
    const header = page.getByRole('banner')
    await expect(header.getByRole('link', { name: 'Sign in' })).toBeVisible()
    await expect(header.getByRole('link', { name: 'Dashboard' })).toHaveCount(0)
    expect(asked, 'the header asked the server about the session').toBeGreaterThan(0)
  })
})
