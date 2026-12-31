import { expect, test, type Page } from '@playwright/test'
import { fakeProAccount, type FakeAccount } from './fixtures/account'
import { fakeApplications } from './fixtures/applications'
import { addSessionCookie } from './fixtures/session'

const LINK = 'https://jobs.lever.co/harborpine/office-manager'
const OTHER_LINK = 'https://jobs.lever.co/fernhill/coordinator'

let account: FakeAccount
test.beforeEach(async ({ context, baseURL }) => {
  account = await fakeProAccount('2027-01-16T15:00:00Z', undefined, 'hosted_free')
  account.useApplications(fakeApplications([
    { id: 'job-letter', title: 'Events\nCoordinator', company: 'Fernhill Gardens', url: OTHER_LINK, createdAt: '2026-12-01T15:00:00.000Z', stage: 'applied', stageChangedAt: null, coverLetters: [{ id: 'letter-1', createdAt: '2026-12-01T15:00:00.000Z' }], tailoredResumes: [] },
    { id: 'job-long', title: `Office Coordinator ${'and Receptionist '.repeat(14)}`.trim(), company: 'Saltmarsh Clinic', url: 'https://jobs.lever.co/saltmarsh/1', createdAt: '2026-11-01T15:00:00.000Z', stage: 'applied', stageChangedAt: null, coverLetters: [], tailoredResumes: [] },
  ]))
  await addSessionCookie(context, baseURL!)
})
test.afterEach(() => account.close())

const shown = (date: Date) => date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
const job = (page: Page, company = 'Harbor & Pine') => page.getByRole('article').filter({ hasText: company })

async function addJob(page: Page, title = 'Ofice Manger') {
  await page.getByRole('button', { name: 'Add a job' }).first().click()
  const form = page.getByRole('dialog', { name: 'Add a job' })
  await form.getByLabel('Job title').fill(title)
  await form.getByLabel('Company').fill('Harbor & Pine')
  await form.getByLabel(/^Link/).fill(LINK)
  await form.getByRole('button', { name: 'Add job' }).click()
  await expect(form).toBeHidden()
}

async function openEdit(page: Page, title: string) {
  await job(page).getByRole('button', { name: title }).click()
  await page.getByRole('dialog', { name: title }).getByRole('button', { name: 'Edit', exact: true }).click()
  return page.getByRole('dialog', { name: 'Edit job' })
}

test('someone corrects the title and date of a job they added', async ({ page }) => {
  await page.goto('/dashboard/applications')
  await addJob(page)
  const now = new Date()
  const earlier = new Date(now.getFullYear(), now.getMonth() - 1, 5)

  await test.step('Edit job opens the form with what was saved', async () => {
    const form = await openEdit(page, 'Ofice Manger')
    await expect(form.getByLabel('Job title')).toHaveValue('Ofice Manger')
    await expect(form).toBeFocused()
    await expect(form.getByLabel('Company')).toHaveValue('Harbor & Pine')
    await expect(form.getByLabel(/^Link/)).toHaveValue(LINK)
    await expect(form.getByRole('button', { name: /^Date applied/ })).toHaveText(shown(now))
  })

  await test.step('A corrected title and an earlier date are saved', async () => {
    const form = page.getByRole('dialog', { name: 'Edit job' })
    await form.getByLabel('Job title').fill('Office Manager')
    await form.getByRole('button', { name: /^Date applied/ }).click()
    await page.getByRole('button', { name: 'Go to the Previous Month' }).click()
    await page.getByRole('button', { name: earlier.toLocaleDateString('en-US', { month: 'long' }) + ' 5th' }).click()
    await form.getByRole('button', { name: 'Save changes' }).click()
    await expect(form).toBeHidden()
    await expect(page.getByText('Saved your changes.')).toBeVisible()
    await expect(page.getByRole('dialog', { name: 'Office Manager' }).getByRole('button', { name: 'Edit', exact: true })).toBeFocused()
    await expect(page.getByRole('dialog', { name: 'Office Manager' })).toContainText(`Applied ${shown(earlier)}`)
  })

  await test.step('Moved to another stage, the card keeps the new title', async () => {
    await page.getByRole('dialog', { name: 'Office Manager' }).getByRole('button', { name: /Applied/ }).click()
    await page.getByRole('menuitemradio', { name: 'Interviewing' }).click()
    await expect(page.getByText('Moved to Interviewing')).toBeVisible()
    await page.getByRole('dialog', { name: 'Office Manager' }).getByRole('button', { name: 'Close' }).click()
    await expect(page.getByRole('region', { name: /^Interviewing/ }).getByRole('article').filter({ hasText: 'Harbor & Pine' })).toContainText('Office Manager')
  })

  await test.step('After a reload the job keeps the new title and date, under its stage', async () => {
    await page.reload()
    await expect(page.getByRole('region', { name: /^Interviewing/ }).getByRole('article').filter({ hasText: 'Harbor & Pine' })).toContainText('Office Manager')
    await expect(job(page)).toContainText(`Applied ${shown(earlier)}`)
    await expect(page.getByText('Ofice Manger')).toHaveCount(0)
  })
})

test('someone pastes a description into a job added without one', async ({ page }) => {
  await page.goto('/dashboard/applications')
  await addJob(page, 'Office Manager')
  const form = await openEdit(page, 'Office Manager')
  await form.getByLabel(/^Job description/).fill('Harbor & Pine is hiring an office manager.\n\nYou will run a team of 30.')
  await form.getByRole('button', { name: 'Save changes' }).click()
  await expect(form).toBeHidden()
  await expect(page.getByRole('dialog', { name: 'Office Manager' }).getByRole('region', { name: 'Job posting' })).toContainText('You will run a team of 30.')
})

test('a link another job already has is refused, and nothing changes', async ({ page }) => {
  await page.goto('/dashboard/applications')
  await addJob(page, 'Office Manager')
  const form = await openEdit(page, 'Office Manager')
  await form.getByLabel('Job title').fill('Office Lead')
  await form.getByLabel(/^Link/).fill(OTHER_LINK)
  await form.getByRole('button', { name: 'Save changes' }).click()
  await expect(form.getByRole('alert')).toContainText('Events Coordinator at Fernhill Gardens')
  await form.getByRole('button', { name: 'Cancel' }).click()
  await page.reload()
  await expect(job(page)).toContainText('Office Manager')
  await expect(page.getByText('Office Lead')).toHaveCount(0)
})

test('a job made with a letter can be corrected from its card menu', async ({ page }) => {
  await page.goto('/dashboard/applications')
  await page.getByRole('radio', { name: 'List' }).click()
  await job(page, 'Fernhill Gardens').getByRole('button', { name: 'Actions for Events Coordinator' }).click()
  await page.getByRole('menuitem', { name: 'Edit job' }).click()
  const form = page.getByRole('dialog', { name: 'Edit job' })
  await expect(form.getByLabel('Job title')).toHaveValue('Events Coordinator')
  await form.getByLabel('Job title').fill('Wedding Events Coordinator')
  await form.getByRole('button', { name: 'Save changes' }).click()
  await expect(form).toBeHidden()
  await expect(job(page, 'Fernhill Gardens')).toContainText('Wedding Events Coordinator')
  await expect(job(page, 'Fernhill Gardens')).toContainText(`Applied ${shown(new Date('2026-12-01T15:00:00.000Z'))}`)
})

test('a title saved longer than the form allows says to shorten it', async ({ page }) => {
  await page.goto('/dashboard/applications')
  await page.getByRole('radio', { name: 'List' }).click()
  await job(page, 'Saltmarsh Clinic').getByRole('button', { name: /^Actions for/ }).click()
  await page.getByRole('menuitem', { name: 'Edit job' }).click()
  const form = page.getByRole('dialog', { name: 'Edit job' })
  await form.getByRole('button', { name: 'Save changes' }).click()
  await expect(form.getByRole('alert')).toContainText('up to 200 characters')
})
