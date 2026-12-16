import { randomUUID } from 'node:crypto'
import { devices, expect, test, type Page } from '@playwright/test'

test.use({ ...devices['Pixel 7'] })

const emailsSent = async (page: Page, email: string) => (await page.request.get(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/sent?email=${encodeURIComponent(email)}`)).json()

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
  const demo = page.getByRole('region', { name: 'Pick a job' })
  await test.step('Picking an example job rewrites the example resume for it', async () => {
    await expect(demo.getByRole('link', { name: 'Add to Chrome' })).toBeHidden()
    await demo.getByRole('button', { name: 'Programs' }).click()
    await expect(demo.getByRole('status')).toContainText('tailored for Program Manager at Cedar Row: match score 70, with Salesforce missing')
    await expect(demo.getByText('program budget').last()).toBeInViewport()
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
  await test.step('Someone who chose Pro still sees Go Pro after signing in with a password', async () => {
    await page.context().clearCookies()
    await page.goto('/auth?plan=pro')
    await page.getByLabel('Email', { exact: true }).fill(email)
    await page.getByLabel('Password', { exact: true }).fill('made-up-password')
    await page.locator('form').getByRole('button', { name: 'Sign in' }).click()
    await page.waitForURL(/\/dashboard/)
    await expect(page.getByText('Go Pro')).toBeVisible()
  })
  await test.step('Once they make something, the card and the example jobs go, and Go Pro is back', async () => {
    await page.request.post(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/made-something?email=${encodeURIComponent(email)}`)
    await page.goto('/dashboard')
    await expect(page.getByText('Go Pro')).toBeVisible()
    await expect(next).toHaveCount(0)
    await expect(demo).toHaveCount(0)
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
  await test.step('The example jobs fit a phone and a tablet on its side, with no Add to Chrome', async () => {
    const demo = page.getByRole('region', { name: 'Pick a job' })
    for (const size of [{ width: 320, height: 640 }, { width: 375, height: 553 }, { width: 1180, height: 820 }]) {
      await page.setViewportSize(size)
      await demo.getByRole('button', { name: 'Communications' }).click()
      await expect(demo.getByText('boards.greenhouse.io/larkfieldhealth')).toBeInViewport()
      const chip = (await demo.getByText('Cover letter ready').boundingBox())!
      expect(chip.x + chip.width, 'the last label stays inside the card').toBeLessThan(size.width - 16)
      const [heading, resume] = await Promise.all([demo.getByRole('heading', { name: 'Pick a job' }), demo.getByText('Alex Rivera', { exact: true })].map((l) => l.boundingBox()))
      expect(heading!.width).toBeGreaterThan(250)
      expect(heading!.y + heading!.height, 'the heading is above the resume').toBeLessThan(resume!.y)
    }
    await expect(demo.getByRole('link', { name: 'Add to Chrome' })).toBeHidden()
  })
  await test.step('With animations turned off, the example shows its finished resume', async () => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.reload()
    const demo = page.getByRole('region', { name: 'Pick a job' })
    await expect(demo.locator('.hero-after').first()).toHaveCSS('clip-path', 'none')
    await expect(demo.locator('.hero-before').first()).toHaveCSS('opacity', '0')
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

test('a computer gets the example jobs with Add to Chrome, without the phone card or email', async ({ browser, baseURL }) => {
  const desktop = await browser.newContext({ ...devices['Desktop Chrome'], baseURL })
  const page = await desktop.newPage()
  const email = `sam-${randomUUID()}@example.com`
  await test.step('Signing up on a computer shows Go Pro, no phone card, and sends nothing', async () => {
    await page.goto('/auth?view=signup')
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
  const demo = page.getByRole('region', { name: 'Pick a job' })
  await test.step('Picking an example job rewrites the example resume, next to Add to Chrome', async () => {
    await demo.getByRole('button', { name: 'Marketing' }).click()
    await expect(demo.getByRole('status')).toContainText('tailored for Marketing Manager at Harbor & Pine: match score 86, with HubSpot missing')
    await expect(demo.getByRole('link', { name: 'Add to Chrome' })).toHaveAttribute('href', /utm_campaign=dashboard-demo/)
  })
  await test.step('Once they make something, the example jobs go', async () => {
    await page.request.post(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/made-something?email=${encodeURIComponent(email)}`)
    await page.reload()
    await expect(page.getByText('Go Pro')).toBeVisible()
    await expect(demo).toHaveCount(0)
  })
  await desktop.close()
})
