import { expect, test, type Page } from '@playwright/test'
import { fakeProAccount, type FakeAccount } from './fixtures/account'
import { fakeApplications } from './fixtures/applications'
import { addSessionCookie } from './fixtures/session'

const LINK = 'https://jobs.lever.co/harborpine/office-manager'

let account: FakeAccount
test.beforeEach(async ({ context, baseURL }) => {
  account = await fakeProAccount('2027-01-16T15:00:00Z', undefined, 'hosted_free')
  account.useApplications(fakeApplications())
  await addSessionCookie(context, baseURL!)
})
test.afterEach(() => account.close())

async function fillIn(page: Page, { title = 'Office Manager', company = 'Harbor & Pine', link = LINK } = {}) {
  await page.getByRole('button', { name: 'Add a job' }).first().click()
  const form = page.getByRole('dialog', { name: 'Add a job' })
  await form.getByLabel('Job title').fill(title)
  await form.getByLabel('Company').fill(company)
  await form.getByLabel(/^Link/).fill(link)
  return form
}

const jobs = (page: Page) => page.getByRole('article').filter({ hasText: 'Harbor & Pine' })

const shown = (date: Date) => date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
const dateApplied = (page: Page) => page.getByRole('dialog', { name: 'Add a job' }).getByRole('button', { name: /^Date applied/ })

test('someone adds a job they applied to without Cover Me', async ({ page }) => {
  await page.goto('/dashboard/applications')

  await test.step('An empty list still offers Add a job', async () => {
    await expect(page.getByText('No applications yet').last()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Add a job' }).first()).toBeVisible()
  })

  await test.step('Today and Applied are filled in, and saving puts the job under Applied', async () => {
    const form = await fillIn(page)
    await expect(dateApplied(page)).toHaveText(shown(new Date()))
    await expect(form.getByRole('combobox', { name: 'Stage' })).toHaveText('Applied')
    await form.getByRole('button', { name: 'Add job' }).click()
    await expect(form).toBeHidden()
    await expect(page.getByRole('region', { name: /^Applied/ }).getByRole('article')).toContainText('Office Manager')
  })

  await test.step('It moves to Interviewing and stays there after a reload', async () => {
    await jobs(page).getByRole('button', { name: 'Office Manager' }).click()
    await page.getByRole('dialog').getByRole('button', { name: /Applied/ }).click()
    await page.getByRole('menuitemradio', { name: 'Interviewing' }).click()
    await expect(page.getByText('Moved to Interviewing')).toBeVisible()
    await page.reload()
    await expect(page.getByRole('region', { name: /^Interviewing/ }).getByRole('article')).toContainText('Office Manager')
  })

  await test.step('The same link says the job is already there and adds nothing', async () => {
    const form = await fillIn(page, { title: 'Office lead' })
    await form.getByRole('button', { name: 'Add job' }).click()
    await expect(form.getByRole('alert')).toContainText('Office Manager at Harbor & Pine')
    await form.getByRole('button', { name: 'Cancel' }).click()
    await expect(jobs(page)).toHaveCount(1)
  })

  await test.step('It is in the list too, and a search finds it', async () => {
    await page.getByRole('radio', { name: 'List' }).click()
    await page.getByRole('searchbox').fill('harbor')
    await expect(page.getByText('1 matches', { exact: true })).toBeVisible()
    await expect(jobs(page)).toHaveCount(1)
  })

  await test.step('It can be deleted', async () => {
    await jobs(page).getByRole('button', { name: 'Actions for Office Manager' }).click()
    await page.getByRole('menuitem', { name: 'Delete' }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click()
    await expect(jobs(page)).toHaveCount(0)
  })
})

test('the dashboard of a new account leads to adding a job', async ({ page }) => {
  await page.goto('/dashboard')
  await page.getByRole('link', { name: 'Add a job' }).click()
  await expect(page).toHaveURL(/\/dashboard\/applications$/)
  await expect(page.getByRole('button', { name: 'Add a job' }).first()).toBeVisible()
})

test('a pasted job description is kept with the job', async ({ page }) => {
  await page.goto('/dashboard/applications')
  const form = await fillIn(page)
  const description = form.getByLabel(/^Job description/)

  await test.step('Text over the limit says how much to cut, and nothing is saved', async () => {
    await description.fill('a'.repeat(17_310))
    await form.getByRole('button', { name: 'Add job' }).click()
    await expect(form.getByRole('alert')).toContainText('2,310 characters over the 15,000 limit')
    await expect(description).toBeFocused()
  })

  await test.step('A shorter one is saved, and shows under Job posting', async () => {
    await description.fill('Harbor & Pine is hiring an office manager.\n\nYou will run a team of 30.')
    await expect(form.getByRole('alert')).toHaveCount(0)
    await page.mouse.click(5, 5)
    await expect(description).toHaveValue(/team of 30/)
    await form.getByRole('button', { name: 'Add job' }).click()
    await expect(form).toBeHidden()
    await jobs(page).getByRole('button', { name: 'Office Manager' }).click()
    await expect(page.getByRole('dialog').getByRole('region', { name: 'Job posting' })).toContainText('You will run a team of 30.')
  })
})

test('a job added with a search and a filter on still shows', async ({ page }) => {
  await page.goto('/dashboard/applications')
  await page.getByRole('radio', { name: 'List' }).click()
  await page.getByRole('searchbox').fill('fernhill')
  await page.getByRole('button', { name: 'Closed', exact: true }).click()
  const form = await fillIn(page)
  await form.getByRole('button', { name: 'Add job' }).click()
  await expect(jobs(page)).toHaveCount(1)
  await expect(page.getByRole('searchbox')).toHaveValue('')
})

test('a link that is not a web address is caught before saving', async ({ page }) => {
  await page.goto('/dashboard/applications')
  const form = await fillIn(page, { link: 'javascript:alert(1)' })
  await form.getByRole('button', { name: 'Add job' }).click()
  await expect(form.getByLabel(/^Link/)).toHaveAttribute('aria-invalid', 'true')
  await expect(form.getByRole('alert')).toContainText("That isn't a web address")

  await test.step('A link too long to save says so', async () => {
    await form.getByLabel(/^Link/).fill(`https://jobs.example.com/1?from=${'é'.repeat(400)}`)
    await form.getByRole('button', { name: 'Add job' }).click()
    await expect(form.getByRole('alert')).toContainText('too long to save')
  })

  await test.step('An address copied without https:// is fine', async () => {
    await form.getByLabel(/^Link/).fill('jobs.lever.co/harborpine/office-manager')
    await form.getByRole('button', { name: 'Add job' }).click()
    await expect(form).toBeHidden()
    await expect(jobs(page)).toHaveCount(1)
  })
})

test('on a small phone the buttons never cover the description box in use', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/dashboard/applications')
  const form = await fillIn(page)
  const description = form.getByLabel(/^Job description/)
  await description.fill('Harbor & Pine is hiring an office manager.')
  const box = (await description.boundingBox())!
  const buttons = (await form.getByRole('button', { name: 'Add job' }).boundingBox())!
  expect(box.y + box.height).toBeLessThanOrEqual(buttons.y)
})

test('the calendar stops at today, and closing it keeps the form', async ({ page }) => {
  await page.goto('/dashboard/applications')
  const form = await fillIn(page)
  await dateApplied(page).click()
  const now = new Date()
  const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
  await expect(page.locator('td[data-day]:has(button:enabled)').last()).toHaveAttribute('data-day', today)
  await expect(page.getByRole('button', { name: 'Go to the Next Month' })).toBeDisabled()
  await page.getByRole('button', { name: 'Go to the Previous Month' }).click()
  const lastMonth = new Date(now.getFullYear(), now.getMonth(), 0)
  await expect(page.locator('td[data-day] button')).toHaveCount(lastMonth.getDate())
  await page.keyboard.press('Escape')
  await expect(page.getByRole('grid')).toHaveCount(0)
  await expect(form.getByLabel('Job title')).toHaveValue('Office Manager')
  await expect(dateApplied(page)).toBeFocused()
})

test('an earlier day can be picked with the keyboard alone', async ({ page }) => {
  await page.goto('/dashboard/applications')
  await fillIn(page)
  const now = new Date()
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
  await dateApplied(page).press('Enter')
  await expect(page.getByRole('dialog', { name: 'Date applied' }).getByRole('button', { name: /^Today.*selected/ })).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('grid')).toHaveCount(0)
  await expect(dateApplied(page)).toHaveText(shown(yesterday))
  await expect(dateApplied(page)).toBeFocused()
})

test('on a phone held sideways the whole calendar can be reached', async ({ page }) => {
  const now = new Date()
  await page.clock.setFixedTime(new Date(now.getFullYear(), now.getMonth(), 0, 12))
  await page.setViewportSize({ width: 844, height: 390 })
  await page.goto('/dashboard/applications')
  await fillIn(page)
  await dateApplied(page).click()
  await expect(page.getByRole('dialog', { name: 'Date applied' })).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('button', { name: /^Today.*selected/ })).toBeInViewport({ ratio: 1 })
  await page.getByRole('button', { name: 'Go to the Previous Month' }).click()
  await page.locator('td[data-day] button:enabled').last().click()
  await expect(page.getByRole('grid')).toHaveCount(0)
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('the date fits its button on a narrow phone', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    await page.goto('/dashboard/applications')
    await fillIn(page)
    expect(await dateApplied(page).evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
  })

  test('the button and form fit, and an earlier date and another stage are kept', async ({ page }) => {
    await page.goto('/dashboard/applications')
    const form = await fillIn(page)
    const now = new Date()
    const earlier = new Date(now.getFullYear(), now.getMonth() - 1, 5)
    await dateApplied(page).click()
    await page.getByRole('button', { name: 'Go to the Previous Month' }).click()
    await page.getByRole('button', { name: earlier.toLocaleDateString('en-US', { month: 'long' }) + ' 5th' }).click()
    await expect(dateApplied(page)).toHaveText(shown(earlier))
    await form.getByRole('combobox', { name: 'Stage' }).click()
    await page.getByRole('option', { name: 'Offer' }).click()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await form.getByRole('button', { name: 'Add job' }).click()
    await expect(jobs(page)).toContainText(`Applied ${shown(earlier)}`)
    await expect(jobs(page).getByRole('button', { name: /Offer/ })).toBeVisible()
  })
})
