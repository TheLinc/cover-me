import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

const GUIDE = '/guides/unemployment-work-search-log'

test.use({ viewport: { width: 375, height: 760 }, hasTouch: true, isMobile: true })

async function add(page: Page, employer: string, more: { job?: string; contact?: string; method?: string; result?: string } = {}) {
  await page.getByLabel('Employer or event').fill(employer)
  if (more.job) await page.getByLabel('Job title').fill(more.job)
  if (more.contact) await page.getByLabel('Contact or job link').fill(more.contact)
  for (const [label, option] of [['How you applied', more.method], ['Result', more.result]] as const) {
    if (!option) continue
    await page.getByLabel(label).tap()
    await page.getByRole('option', { name: option }).tap()
  }
  await page.getByRole('button', { name: 'Add', exact: true }).tap()
  await expect(page.getByRole('listitem').filter({ hasText: employer })).toBeVisible()
}

async function downloaded(page: Page, button: string) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: button }).tap()])
  return { name: file.suggestedFilename(), csv: readFileSync(await file.path(), 'utf8') }
}

test('keep a weekly work search log on a phone', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-05T15:00:00'))

  await test.step('The layoff guide links to the log', async () => {
    await page.goto('/guides/best-tools-for-job-seekers-after-a-layoff')
    await page.getByRole('link', { name: 'free work search log' }).tap()
    await expect(page.getByRole('heading', { name: 'Free weekly work search log' })).toBeVisible()
  })

  await test.step('The page fits a 375 px phone with no sideways scroll', async () => {
    await expect(page.getByText('Nothing logged for this week yet.')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
  })

  await test.step('Adding, editing and downloading sends nothing to a server', async () => {
    await page.waitForLoadState('networkidle')
    const requests: string[] = []
    page.on('request', (r) => { if (/^https?:/.test(r.url())) requests.push(`${r.method()} ${r.url()}`) })

    await add(page, 'Harbor & Pine', { job: 'Office manager', contact: 'Dana Lee, hiring manager', method: 'Online application', result: 'No answer yet' })
    await add(page, 'Lakeside Clinic', { job: 'Front desk, part time' })
    await add(page, 'County job fair', { method: 'Job fair', result: 'Attended' })
    await expect(page.getByText('3 activities this week')).toBeVisible()

    await page.getByRole('button', { name: 'Edit Harbor & Pine' }).tap()
    await page.getByLabel('Result').tap()
    await page.getByRole('option', { name: 'Interview set' }).tap()
    await page.getByRole('button', { name: 'Save changes' }).tap()
    await expect(page.getByRole('listitem').filter({ hasText: 'Harbor & Pine' })).toContainText('Interview set')

    await downloaded(page, 'Download this week')
    expect(requests).toEqual([])
  })

  await test.step('An activity with no employer or an impossible date is not added', async () => {
    await page.getByLabel('Employer or event').fill('   ')
    await page.getByRole('button', { name: 'Add', exact: true }).tap()
    await page.getByLabel('Employer or event').fill('Maple Street Bakery')
    await page.getByLabel('Date').fill('20277-01-05')
    await page.getByRole('button', { name: 'Add', exact: true }).tap()
    await expect(page.getByText('3 activities this week')).toBeVisible()
  })

  await test.step('After a reload, the download has all three', async () => {
    await page.reload()
    await expect(page.getByText('3 activities this week')).toBeVisible()
    const { name, csv } = await downloaded(page, 'Download this week')
    expect(name).toBe('work-search-log-2027-01-03.csv')
    expect(csv.slice(1).trimEnd().split('\r\n')).toEqual([
      'Date,Employer or event,Job title,Contact or job link,How you applied,Result',
      '2027-01-05,Harbor & Pine,Office manager,"Dana Lee, hiring manager",Online application,Interview set',
      '2027-01-05,Lakeside Clinic,"Front desk, part time",,,',
      '2027-01-05,County job fair,,,Job fair or hiring event,Attended',
    ])
  })

  await test.step('Printing shows only the week’s table', async () => {
    await page.evaluate(() => { window.print = () => {} })
    await page.getByRole('button', { name: 'Print this week' }).tap()
    await page.emulateMedia({ media: 'print' })
    await expect(page.locator('.print-sheet')).toContainText('Week of Jan 3 to Jan 9, 2027')
    await expect(page.locator('.print-sheet tbody tr')).toHaveCount(3)
    await expect(page.locator('main')).toBeHidden()
    await page.emulateMedia({ media: 'screen' })
    await expect(page.locator('main')).toBeVisible()
  })

  await test.step('A week can start on Monday, and other weeks stay one tap away', async () => {
    await page.getByRole('button', { name: 'Previous week' }).tap()
    await page.getByRole('button', { name: 'Next week' }).tap()
    await page.getByRole('radio', { name: 'Monday' }).tap()
    await expect(page.getByRole('heading', { name: 'Jan 4 to Jan 10, 2027' })).toBeVisible()
    await page.getByRole('button', { name: 'Previous week' }).tap()
    await expect(page.getByText('Nothing logged for this week yet.')).toBeVisible()
    expect((await downloaded(page, 'Download all weeks')).csv).toContain('Lakeside Clinic')
    await page.getByRole('button', { name: 'Next week' }).tap()
  })

  await test.step('An edit is kept even if another tab deleted the entry', async () => {
    await page.getByRole('button', { name: 'Edit County job fair' }).tap()
    await page.evaluate(() => {
      const log = JSON.parse(localStorage.getItem('cm-work-search-log')!)
      localStorage.setItem('cm-work-search-log', JSON.stringify({ ...log, entries: log.entries.filter((e: { employer: string }) => e.employer !== 'County job fair') }))
    })
    await page.getByLabel('Job title').fill('Clerk')
    await page.getByRole('button', { name: 'Save changes' }).tap()
    await expect(page.getByRole('listitem').filter({ hasText: 'County job fair' })).toContainText('Clerk')
  })

  await test.step('Deleting asks first', async () => {
    await page.getByRole('button', { name: 'Delete Lakeside Clinic' }).tap()
    await expect(page.getByRole('alertdialog')).toContainText('Lakeside Clinic, Tue, Jan 5')
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).tap()
    await expect(page.getByText('2 activities this week')).toBeVisible()
    await page.reload()
    await expect(page.getByText('2 activities this week')).toBeVisible()
  })
})

test('the log works when the browser blocks saved data, and says entries won’t be kept', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('Access is denied', 'SecurityError') } })
  })
  await page.goto(GUIDE)
  await expect(page.getByRole('alert').filter({ hasText: "your entries won't be kept" })).toBeVisible()
  await add(page, 'Harbor & Pine')
  await add(page, 'Lakeside Clinic')
  const { csv } = await downloaded(page, 'Download this week')
  expect(csv).toContain('Harbor & Pine')
  expect(csv).toContain('Lakeside Clinic')
})
