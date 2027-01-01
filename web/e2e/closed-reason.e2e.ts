import { expect, test } from '@playwright/test'
import type { ApplicationSummary } from '../lib/applications'
import { fakeProAccount, type FakeAccount } from './fixtures/account'
import { fakeApplications } from './fixtures/applications'
import { addSessionCookie } from './fixtures/session'

const saved = (id: string, title: string, company: string, extra: Partial<ApplicationSummary> = {}): ApplicationSummary => ({
  id, title, company, url: `https://jobs.lever.co/${id}`, createdAt: '2026-12-10T17:00:00Z', stage: 'applied', stageChangedAt: null,
  appliedAt: null, closedReason: null, coverLetters: [], tailoredResumes: [], ...extra,
})

let account: FakeAccount
test.beforeEach(async ({ context, baseURL }) => {
  account = await fakeProAccount('2027-01-16T15:00:00Z', undefined, 'hosted_free')
  account.useApplications(fakeApplications([
    saved('harborpine', 'Office Manager', 'Harbor & Pine', { appliedAt: '2026-12-14T17:00:00Z' }),
    saved('fern', 'Studio Manager', 'Fern Studio'),
    saved('oakline', 'Front Desk Lead', 'Oakline Dental', { stage: 'closed', closedReason: 'no_reply', stageChangedAt: '2026-12-30T17:00:00Z' }),
  ]))
  await addSessionCookie(context, baseURL!)
})
test.afterEach(() => account.close())

test('the board says when someone applied and why a job is closed', async ({ page }) => {
  await page.goto('/dashboard/applications')
  const column = (name: string) => page.getByRole('region', { name: new RegExp(`^${name}`) })
  const card = (company: string) => page.getByRole('article').filter({ hasText: company })

  await test.step('Only the job they said Yes to says Applied', async () => {
    await expect(card('Harbor & Pine')).toContainText('Applied Dec 14, 2026')
    await expect(card('Fern Studio')).toContainText('Added Dec 10, 2026')
  })

  await test.step('A job nobody answered is in Closed with No reply', async () => {
    await expect(column('Closed').getByRole('article')).toContainText('No reply')
  })

  await test.step('Closing a job takes a reason, and the card shows it', async () => {
    await card('Harbor & Pine').getByRole('button', { name: 'Office Manager' }).click()
    await page.getByRole('dialog').getByRole('button', { name: /^Stage for/ }).click()
    await page.getByRole('menuitemradio', { name: 'Rejected' }).click()
    await expect(page.getByText('Moved to Closed')).toBeVisible()
    await expect(page.getByRole('dialog').getByRole('button', { name: /^Stage for/ })).toContainText('Rejected')
    await page.keyboard.press('Escape')
    await expect(column('Closed').getByRole('article').filter({ hasText: 'Harbor & Pine' })).toContainText('Rejected')
  })

  await test.step('The reason is still there after a reload, in the list too', async () => {
    await page.reload()
    await page.getByRole('radio', { name: 'List' }).click()
    await expect(card('Harbor & Pine').getByRole('button', { name: /^Stage for/ })).toContainText('Rejected')
  })

  await test.step('Moving it back out of Closed drops the reason', async () => {
    await card('Harbor & Pine').getByRole('button', { name: /^Stage for/ }).click()
    await page.getByRole('menuitemradio', { name: 'Interviewing' }).click()
    await expect(page.getByText('Moved to Interviewing')).toBeVisible()
    await expect(card('Harbor & Pine')).not.toContainText('Rejected')
  })
})
