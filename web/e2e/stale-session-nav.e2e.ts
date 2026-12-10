import { expect, test } from '@playwright/test'

test('a leftover auth cookie for a dropped session still shows Sign in in the header', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'sb-stale-auth-token', value: 'expired', url: baseURL! }])
  await page.route('**/auth/v1/user', (route) => route.fulfill({ status: 403, json: { code: 'session_not_found', message: 'Session not found' } }))
  await page.goto('/guides', { waitUntil: 'networkidle' })
  const header = page.getByRole('banner')
  await expect(header.getByRole('link', { name: 'Sign in' })).toBeVisible()
  await expect(header.getByRole('link', { name: 'Dashboard' })).toHaveCount(0)
})
