import { expect, test } from '@playwright/test'
import { fakeProAccount, type FakeAccount } from './fixtures/account'
import { addSessionCookie } from './fixtures/session'

const RENEWS = '2027-01-16T15:00:00Z'
const RESUMES = '2027-03-16T15:00:00Z'

let account: FakeAccount
test.beforeEach(async ({ context, baseURL }) => {
  account = await fakeProAccount(RENEWS)
  await addSessionCookie(context, baseURL!)
})
test.afterEach(() => account.close())

test('a Pro subscriber pauses for two months and comes back to Pro', async ({ page, baseURL }) => {
  const plan = page.getByRole('region', { name: 'Plan and usage' })

  await test.step('A Pro subscriber opens the dashboard', async () => {
    await page.goto('/dashboard')
    await expect(plan.getByText('Pro', { exact: true })).toBeVisible()
    await expect(plan.getByText('24 of 25 left')).toBeVisible()
  })

  await test.step('After they pick a 2-month pause in Stripe, Settings says when Pro pauses and until when', async () => {
    account.schedulePause(RENEWS, RESUMES)
    await page.goto('/dashboard/settings')
    const settings = page.getByRole('region', { name: 'Plan' })
    await expect(settings.getByText('Pauses January 16')).toBeVisible()
    await expect(settings.getByText('Pro starts again March 16.')).toBeVisible()
  })

  await test.step('The dashboard keeps Pro until then', async () => {
    await page.goto('/dashboard')
    await expect(plan.getByText('24 of 25 left')).toBeVisible()
    await expect(plan.getByText('Pro pauses January 16 until March 16.')).toBeVisible()
  })

  await test.step('When the pause starts, the dashboard says "Pro is paused until March 16" and the account is on the free plan', async () => {
    account.startPause()
    expect((await account.stripeEvent(baseURL!)).status).toBe(200)
    await page.goto('/dashboard')
    await expect(plan.getByText('4 of 5 left')).toBeVisible()
    await expect(plan.getByText('Pro is paused until March 16')).toBeVisible()
  })

  await test.step('It offers Manage billing, not a second plan', async () => {
    await expect(plan.getByRole('button', { name: 'Manage billing' })).toBeVisible()
    await expect(plan.getByRole('button', { name: /Upgrade|every 3 months/ })).toHaveCount(0)
  })

  await test.step('Settings says Pro is paused and when it starts again', async () => {
    await page.goto('/dashboard/settings')
    const settings = page.getByRole('region', { name: 'Plan' })
    await expect(settings.getByText('Paused', { exact: true })).toBeVisible()
    await expect(settings.getByText('Starts again March 16')).toBeVisible()
  })

  await test.step('If the card is declined when the pause ends, the dashboard and Settings say so', async () => {
    account.declineRestart()
    await page.goto('/dashboard')
    await expect(plan.getByText("The payment to start Pro again didn't go through.")).toBeVisible()
    await page.goto('/dashboard/settings')
    await expect(page.getByRole('region', { name: 'Plan' }).getByText("Payment didn't go through")).toBeVisible()
  })

  await test.step('When the payment goes through, the dashboard is back on Pro', async () => {
    account.endPause('2027-04-16T15:00:00Z')
    expect((await account.stripeEvent(baseURL!)).status).toBe(200)
    await page.goto('/dashboard')
    await expect(plan.getByText('24 of 25 left')).toBeVisible()
    await expect(plan.getByText(/pause/)).toHaveCount(0)
  })
})

test('a Pro subscriber who got the job ends their plan and is asked for a review', async ({ page }) => {
  const plan = page.getByRole('region', { name: 'Plan and usage' })
  const dialog = page.getByRole('alertdialog')

  await test.step('A Pro subscriber clicks "I got the job"', async () => {
    await page.goto('/dashboard')
    await expect(plan.getByText('24 of 25 left')).toBeVisible()
    await plan.getByRole('button', { name: 'I got the job' }).click({ timeout: 15_000 })
  })

  await test.step('It says what happens to the plan before doing it', async () => {
    await expect(dialog.getByText('You keep Pro until January 16')).toBeVisible()
    await dialog.getByRole('button', { name: 'Yes, I got the job' }).click()
  })

  await test.step('It congratulates them and says when Pro ends', async () => {
    await expect(dialog.getByRole('heading', { name: 'Congratulations on the new job!' })).toBeVisible()
    await expect(dialog.getByText("Pro ends January 16, and you won't be charged again.")).toBeVisible()
  })

  await test.step('It asks for a Chrome Web Store review, with no reward', async () => {
    const rate = dialog.getByRole('link', { name: 'Rate Cover Me' })
    await expect(rate).toHaveAttribute('href', /^https:\/\/chromewebstore\.google\.com\/detail\/.+\/reviews\?/)
    await expect(dialog).not.toContainText(/free|discount|reward|credit/i)
  })

  await test.step('Back on the dashboard, Pro shows its last day', async () => {
    await dialog.getByRole('button', { name: 'Close' }).click()
    await expect(plan.getByText('Pro ends January 16.')).toBeVisible()
    await expect(plan.getByRole('button', { name: 'I got the job' })).toHaveCount(0)
    await expect(plan.getByRole('button', { name: 'Manage billing' })).toBeVisible()
  })
})

test('a Pro subscriber who only wants to cancel goes to Stripe, not through "I got the job"', async ({ page }) => {
  const plan = page.getByRole('region', { name: 'Plan and usage' })
  const dialog = page.getByRole('alertdialog')

  await test.step('Manage billing on the Plan tile opens Stripe', async () => {
    await page.goto('/dashboard')
    await plan.getByRole('button', { name: 'Manage billing' }).click({ timeout: 15_000 })
    await page.waitForURL('**/stripe-portal')
  })

  await test.step('If they open "I got the job" by mistake, it points them to Manage billing', async () => {
    await page.goto('/dashboard')
    await plan.getByRole('button', { name: 'I got the job' }).click()
    await expect(dialog.getByText('Just want to cancel or pause?')).toBeVisible()
    await dialog.getByRole('button', { name: 'Manage billing' }).click()
    await page.waitForURL('**/stripe-portal')
  })

  await test.step('Their plan is untouched', async () => {
    await page.goto('/dashboard')
    await expect(plan.getByText(/Pro ends/)).toHaveCount(0)
    await expect(plan.getByRole('button', { name: 'I got the job' })).toBeVisible()
  })
})

test('a Pro subscriber ends their plan from Settings with "I got the job"', async ({ page }) => {
  const settings = page.getByRole('region', { name: 'Plan' })
  const dialog = page.getByRole('alertdialog')

  await test.step('Settings has "I got the job" beside Manage billing', async () => {
    await page.goto('/dashboard/settings')
    await expect(settings.getByRole('button', { name: 'Manage billing' })).toBeVisible()
    await settings.getByRole('button', { name: 'I got the job' }).click({ timeout: 15_000 })
  })

  await test.step('Confirming congratulates them, and Settings shows the last day', async () => {
    await dialog.getByRole('button', { name: 'Yes, I got the job' }).click()
    await expect(dialog.getByRole('heading', { name: 'Congratulations on the new job!' })).toBeVisible()
    await dialog.getByRole('button', { name: 'Close' }).click()
    await expect(settings.getByText('Ends January 16')).toBeVisible()
    await expect(settings.getByRole('button', { name: 'I got the job' })).toHaveCount(0)
  })
})

test('a Pro account with no Stripe plan gets no billing buttons', async ({ page }) => {
  const plan = page.getByRole('region', { name: 'Plan and usage' })
  account.removeStripeCustomer()
  await page.goto('/dashboard')
  await expect(plan.getByText('24 of 25 left')).toBeVisible()
  await expect(plan.getByRole('button')).toHaveCount(0)
  await page.goto('/dashboard/settings')
  await expect(page.getByText('Member since')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Manage billing' })).toHaveCount(0)
})

test('someone hired while Pro is paused ends the plan, so it never starts again', async ({ page, baseURL }) => {
  const plan = page.getByRole('region', { name: 'Plan and usage' })
  const dialog = page.getByRole('alertdialog')

  await test.step('A paused subscriber clicks "I got the job"', async () => {
    account.schedulePause(RENEWS, RESUMES)
    account.startPause()
    await account.stripeEvent(baseURL!)
    await page.goto('/dashboard')
    await plan.getByRole('button', { name: 'I got the job' }).click()
  })

  await test.step('It points them to Manage billing if they only want to cancel', async () => {
    await expect(dialog.getByText('Just want to cancel, or start Pro again?')).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Manage billing' })).toBeEnabled()
  })

  await test.step('It says the plan ends now, then congratulates them', async () => {
    await expect(dialog.getByText("It's paused, so it ends now and won't start again.")).toBeVisible()
    await dialog.getByRole('button', { name: 'Yes, I got the job' }).click()
    await expect(dialog.getByRole('heading', { name: 'Congratulations on the new job!' })).toBeVisible()
    await expect(dialog.getByText("Your plan has ended, and you won't be charged again.")).toBeVisible()
  })

  await test.step('The dashboard is on the plain free plan', async () => {
    await dialog.getByRole('button', { name: 'Close' }).click()
    await expect(plan.getByRole('button', { name: /Upgrade/ })).toBeVisible()
    await expect(plan.getByText('4 of 5 left')).toBeVisible()
    await expect(plan.getByText(/paused/)).toHaveCount(0)
  })
})

test('when ending the plan fails halfway, the dashboard stops promising the pause', async ({ page }) => {
  const plan = page.getByRole('region', { name: 'Plan and usage' })
  const dialog = page.getByRole('alertdialog')

  await test.step('A subscriber with a coming pause clicks "I got the job", and it fails', async () => {
    account.schedulePause(RENEWS, RESUMES)
    account.failNextCancel()
    await page.goto('/dashboard')
    await expect(plan.getByText('Pro pauses January 16 until March 16.')).toBeVisible()
    await plan.getByRole('button', { name: 'I got the job' }).click()
    await dialog.getByRole('button', { name: 'Yes, I got the job' }).click()
    await expect(dialog.getByRole('alert')).toHaveText("Your pause was removed, but your plan hasn't ended and will still renew. Please try again.")
  })

  await test.step('They close it, and the dashboard no longer says Pro pauses', async () => {
    await dialog.getByRole('button', { name: 'Not yet' }).click()
    await expect(plan.getByRole('button', { name: 'I got the job' })).toBeVisible()
    await expect(plan.getByText(/Pro pauses/)).toHaveCount(0)
  })

  await test.step('A second try ends the plan', async () => {
    await plan.getByRole('button', { name: 'I got the job' }).click()
    await dialog.getByRole('button', { name: 'Yes, I got the job' }).click()
    await expect(dialog.getByText("Pro ends January 16, and you won't be charged again.")).toBeVisible()
  })
})
