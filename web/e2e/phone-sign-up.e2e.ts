import { randomUUID } from 'node:crypto'
import { devices, expect, test, type Page } from '@playwright/test'
import { FAKE_URL } from './fixtures/session'
import { fakeSignUps } from './fixtures/sign-ups'

test.use({ ...devices['Pixel 7'] })

let supabase: Awaited<ReturnType<typeof fakeSignUps>>
test.beforeEach(async () => { supabase = await fakeSignUps() })
test.afterEach(() => supabase.close())

const emailsSent = async (page: Page, email: string) => (await page.request.get(`${FAKE_URL}/sent?email=${encodeURIComponent(email)}`)).json()

test('signing up with email on a phone sends the install link and says to go to a computer', async ({ page }) => {
  const email = `pat-${randomUUID()}@example.com`

  await test.step('The phone homepage says Cover Me works on a computer, and offers the resume check', async () => {
    await page.goto('/')
    const hero = page.locator('section').first()
    const note = hero.getByText('Works on your computer, in Chrome')
    const signUp = hero.getByRole('link', { name: 'Create a free account' })
    await expect(note).toBeVisible()
    expect((await note.boundingBox())!.y).toBeLessThan((await signUp.boundingBox())!.y)
    await expect(hero.getByRole('link', { name: 'Check my resume against a job' })).toHaveAttribute('href', '/ats-checker')
    await signUp.click()
  })
  await test.step('The sign-up fields are 16px, so an iPhone does not zoom in on them', async () => {
    for (const label of ['Email', 'Password']) await expect(page.getByLabel(label, { exact: true })).toHaveCSS('font-size', '16px')
  })
  await test.step('Signing up with email sends the install link once', async () => {
    await page.getByLabel('Email', { exact: true }).fill(email)
    await page.getByLabel('Password', { exact: true }).fill('made-up-password')
    await page.getByRole('button', { name: 'Create free account' }).click()
    await page.getByLabel('6-digit code').fill('123456')
    await page.getByRole('button', { name: 'Confirm' }).click()
    await page.waitForURL('**/dashboard')
    await expect.poll(() => emailsSent(page, email)).toBe(1)
  })
  const next = page.getByRole('region', { name: 'Next: your computer' })
  await test.step('The dashboard says the link was emailed, and to which address', async () => {
    await expect(next).toContainText(`We emailed the install link to ${email}`)
    await expect(page.getByRole('heading', { level: 1 })).not.toHaveText(/again|back/)
  })
  await test.step('Go Pro is hidden until they make something', async () => {
    await expect(page.getByText('Go Pro')).toBeHidden()
  })
  await test.step('Reloading the dashboard does not send another', async () => {
    await page.reload({ waitUntil: 'networkidle' })
    await expect(next).toContainText(`We emailed the install link to ${email}`)
    expect(await emailsSent(page, email)).toBe(1)
  })
  await test.step('When a resend fails, the card says so and does not play the delivery', async () => {
    await page.route('**/functions/v1/install-link', (route) => route.request().method() === 'POST' ? route.fulfill({ status: 500, json: {}, headers: { 'access-control-allow-origin': '*' } }) : route.continue())
    await next.getByRole('button', { name: 'Send it again' }).click()
    await expect(next.getByRole('alert')).toContainText("Couldn't send the email")
    await expect(next.locator('.scene-fly-x')).toHaveCount(0)
    await page.unroute('**/functions/v1/install-link')
  })
  await test.step('Send it again sends another, up to its limit', async () => {
    const again = next.getByRole('button', { name: 'Send it again' })
    for (const sent of [2, 3, 4]) {
      await again.click()
      await expect.poll(() => emailsSent(page, email)).toBe(sent)
    }
    await expect(again).toBeDisabled()
    await expect(next).toContainText('cover-me.dev/install')
  })
  await test.step('Hide folds the card away for good on this phone and sends nothing', async () => {
    // Holds any dashboard refetch, so the card has to stay gone without the server's help (#659).
    await page.route('**/dashboard?_rsc=*', async (route) => {
      await new Promise((r) => setTimeout(r, 3000))
      await route.continue().catch(() => {})
    })
    await next.getByRole('button', { name: 'Hide' }).click()
    await expect(next).toHaveCount(0)
    await page.getByRole('link', { name: 'Applications' }).first().click()
    await page.waitForURL('**/applications**')
    await page.goBack()
    await page.waitForURL('**/dashboard')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(next).toHaveCount(0)
    await page.reload()
    await expect(next).toHaveCount(0)
    await expect(page.getByText('Go Pro')).toBeHidden()
    expect(await emailsSent(page, email)).toBe(4)
    await page.unroute('**/dashboard?_rsc=*')
  })
  await test.step('Hiding it for one account does not hide it for another account on the same phone', async () => {
    const [hidden] = (await page.context().cookies()).filter((c) => c.name === 'cm-hide-next-computer')
    await page.context().addCookies([{ ...hidden, value: 'someone-else' }])
    await page.reload()
    await expect(next).toBeVisible()
  })
  await test.step('Someone who chose Pro still sees Go Pro after signing in with a password', async () => {
    await page.context().clearCookies()
    await page.goto('/auth?plan=pro')
    await page.getByLabel('Email', { exact: true }).fill(email)
    await page.getByLabel('Password', { exact: true }).fill('made-up-password')
    await page.locator('form').getByRole('button', { name: 'Sign in' }).click()
    await page.waitForURL(/\/dashboard/)
    await expect(page.getByText('Go Pro')).toBeVisible()
  })
  await test.step('Once they make something, the card goes and Go Pro is back', async () => {
    await page.request.post(`${FAKE_URL}/made-something?email=${encodeURIComponent(email)}`)
    await page.goto('/dashboard')
    await expect(page.getByText('Go Pro')).toBeVisible()
    await expect(next).toHaveCount(0)
  })
  await test.step('The phone homepage now offers the dashboard in place of Sign up free', async () => {
    await page.goto('/')
    const header = page.getByRole('banner')
    await expect(header.getByRole('link', { name: 'Dashboard' })).toBeVisible()
    await expect(header.getByRole('link', { name: /Sign up/ })).toBeHidden()
  })
})

test('signing up with Google on a phone sends the install link', async ({ page }) => {
  await test.step('Signing up with Google sends the install link once', async () => {
    await page.goto('/auth?view=signup&from=phone')
    await page.getByRole('button', { name: 'Continue with Google' }).click()
    await page.waitForURL('**/dashboard')
    const next = page.getByRole('region', { name: 'Next: your computer' })
    await expect(next).toContainText('We emailed the install link to google-')
    const email = (await next.textContent())!.match(/google-[\w-]+@example\.com/)![0]
    expect(await emailsSent(page, email)).toBe(1)
  })
})

test('the link in the email opens the right thing on each device', async ({ page, browser, baseURL }) => {
  const link = '/install?utm_source=email&utm_medium=install'
  await test.step('On a phone, the link says to open it on a computer', async () => {
    await page.goto(link)
    await expect(page.getByRole('heading', { name: 'Open this on your computer' })).toBeVisible()
  })
  await test.step('On a computer, the link goes to the Chrome Web Store', async () => {
    const desktop = await browser.newContext({ ...devices['Desktop Chrome'], baseURL })
    const tab = await desktop.newPage()
    await tab.route('https://chromewebstore.google.com/**', (route) => route.fulfill({ contentType: 'text/html', body: 'The store listing' }))
    await tab.goto(link)
    await tab.waitForURL(/^https:\/\/chromewebstore\.google\.com\/detail\/cover-me-ai-resume-tailor\/.*utm_campaign=install-install/)
    await desktop.close()
    expect(new URL(page.url()).pathname, 'the phone stayed on the page').toBe('/install')
  })
})

test('signing up on a computer shows no phone card and sends no email', async ({ browser, baseURL }) => {
  const desktop = await browser.newContext({ ...devices['Desktop Chrome'], baseURL })
  const page = await desktop.newPage()
  const email = `sam-${randomUUID()}@example.com`
  await test.step('The sign-up page mentions the one reminder; signing up shows Go Pro, no phone card, and sends nothing', async () => {
    await page.goto('/auth?view=signup')
    await expect(page.getByText("If you haven't set up Cover Me by the next day, we'll email you one reminder.")).toBeVisible()
    await page.getByLabel('Email', { exact: true }).fill(email)
    await page.getByLabel('Password', { exact: true }).fill('made-up-password')
    await page.getByRole('button', { name: 'Create free account' }).click()
    await page.getByLabel('6-digit code').fill('123456')
    await page.getByRole('button', { name: 'Confirm' }).click()
    await page.waitForURL('**/dashboard')
    await page.waitForLoadState('networkidle')
    await expect(page.getByText('Go Pro')).toBeVisible()
    await expect(page.getByText('Next: your computer')).toBeHidden()
    expect(await emailsSent(page, email)).toBe(0)
  })
  await desktop.close()
})
