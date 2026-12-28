import { expect, test, type Page } from '@playwright/test'
import { fakeProAccount, type FakeAccount } from './fixtures/account'
import { addSessionCookie } from './fixtures/session'

const POSTING = 'Harbor & Pine is hiring an office manager for a team of 30.'
const resume = {
  name: 'Pat Example', phone: '(503) 555-0142', email: 'pat@example.com', website: '',
  experience: [{ title: 'Office Manager', company: 'Fernhill Dental', location: 'Portland, OR', dates: '2019 - Present', bullets: ['Cut supply costs 15%.'] }],
  education: [],
}
const JOB = {
  id: 'job', title: 'Office Manager', company: 'Harbor & Pine', url: 'https://jobs.lever.co/harborpine/1', createdAt: '2026-12-20T15:00:00Z', stage: 'applied', stageChangedAt: null,
  coverLetters: [{ id: 'l2', createdAt: '2026-12-22T15:00:00Z' }, { id: 'l1', createdAt: '2026-12-20T15:00:00Z' }],
  tailoredResumes: [{ id: 'r1', createdAt: '2026-12-20T15:00:00Z', atsScore: 86, atsGaps: ['Vendor contracts'] }],
}
const DETAIL = { ...JOB, coverLetters: [{ ...JOB.coverLetters[0], letter: 'Dear Harbor & Pine team, second letter.' }], tailoredResumes: [{ id: 'r1', createdAt: JOB.createdAt, resume }] }

let account: FakeAccount
test.afterEach(() => account.close())

async function openSheet(page: Page, plan: 'hosted_pro' | 'hosted_free', job: object) {
  account = await fakeProAccount('2027-01-16T15:00:00Z', undefined, plan)
  await addSessionCookie(page.context(), test.info().project.use.baseURL!)
  await page.route('**/api/applications?*', (route) => {
    const params = new URL(route.request().url()).searchParams
    return route.fulfill({ json: params.has('posting') ? { posting: POSTING } : params.has('detail') ? { application: DETAIL } : { applications: [job], hasMore: false } })
  })
  await page.goto('/dashboard/applications')
  await page.getByRole('button', { name: 'Office Manager' }).first().click()
  return page.getByRole('dialog')
}

test("a Pro job reads like a ticket: its files attached, then the posting's text", async ({ page }) => {
  const sheet = await openSheet(page, 'hosted_pro', { ...JOB, postingSavedAt: JOB.createdAt })
  const files = sheet.getByRole('region', { name: 'Letters and resumes' })

  await test.step('The posting shows without a click, and the files stay closed', async () => {
    await expect(sheet.getByRole('region', { name: 'Job posting' }).getByText(POSTING)).toBeVisible()
    await expect(files.getByRole('listitem').filter({ hasText: 'Tailored resume' })).toContainText('ATS score 86')
    await expect(files.getByText('Fernhill Dental')).toHaveCount(0)
  })

  await test.step('A file downloads without being opened', async () => {
    const file = page.waitForEvent('download')
    await files.getByRole('button', { name: 'Download cover letter' }).click()
    expect((await file).suggestedFilename()).toMatch(/\.pdf$/)
  })

  await test.step('Clicking the resume opens it with its score and missing keywords', async () => {
    await files.getByRole('button', { name: /^Tailored resume/ }).click()
    await expect(files.getByText('Fernhill Dental')).toBeVisible()
    await expect(files.getByText('Vendor contracts')).toBeVisible()
  })

  await test.step('The older letter waits behind a button, and one that cannot be read says so', async () => {
    await files.getByRole('button', { name: 'Show 1 older' }).click()
    await expect(files.getByRole('listitem').filter({ hasText: "Can't open this file" })).toHaveCount(1)
  })
})

test('a Pro job saved without its posting opens its first file', async ({ page }) => {
  const sheet = await openSheet(page, 'hosted_pro', JOB)
  await expect(sheet.getByText('Fernhill Dental')).toBeVisible()
  await expect(sheet.getByRole('heading', { name: 'Job posting' })).toHaveCount(0)
})

test('a Free job says where its letters and resumes are, then shows the posting', async ({ page }) => {
  const sheet = await openSheet(page, 'hosted_free', { ...JOB, coverLetters: [], tailoredResumes: [], postingSavedAt: JOB.createdAt })
  await expect(sheet.getByText('Saved in the extension on your computer')).toBeVisible()
  await expect(sheet.getByText(POSTING)).toBeVisible()
  await sheet.getByRole('link', { name: 'About Pro' }).click()
  await expect(page).toHaveURL(/\/dashboard\?upgrade=1#upgrade$/)
  await expect(page.getByRole('button', { name: /Upgrade/ })).toBeVisible()
})

test('someone back on Free sees how many files Pro kept', async ({ page }) => {
  const sheet = await openSheet(page, 'hosted_free', { ...JOB, postingSavedAt: JOB.createdAt })
  await expect(sheet.getByText('3 files saved while you had Pro')).toBeVisible()
  await expect(sheet.getByRole('button', { name: /Download/ })).toHaveCount(0)
})
