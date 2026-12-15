import { expect, test } from '@playwright/test'

test('a failed bot check falls back to a word match and reports no error', async ({ page }) => {
  await test.step('Paste a posting and a resume into the ATS checker', async () => {
    await page.route('**/functions/v1/ats-check', (route) => route.fulfill({ status: 403, body: '{"error":"bot check failed"}' }))
    await page.goto('/ats-checker')
    await page.getByRole('textbox', { name: 'Job posting' }).fill('Office manager. Requirements: scheduling, budgeting, vendor management, QuickBooks.')
    await page.getByRole('textbox', { name: 'Your resume' }).fill('Alex Example\nOffice manager, 8 years. Scheduling and budgeting for a 40-person team.')
  })

  await test.step('Click "Check my resume" and the bot check fails', async () => {
    const turnstileFailed = page.waitForEvent('console', (m) => m.text().includes('[Cloudflare Turnstile] Error: 600010'))
    await page.getByRole('button', { name: 'Check my resume' }).click()
    await turnstileFailed
    await expect(page.getByText("The AI check couldn't run.")).toBeVisible()
  })

  await test.step('No error is reported after Turnstile would have retried', async () => {
    // Turnstile retries about 10 s after an error unless told not to, and a removed widget then throws
    // (https://coverme.sentry.io/issues/COVERME-WEB-X).
    const error = await page.waitForEvent('pageerror', { timeout: 20_000 }).catch(() => null)
    expect(error?.message).toBeUndefined()
  })
})
