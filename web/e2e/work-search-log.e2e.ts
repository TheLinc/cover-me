import { readFileSync } from 'node:fs'
import { expect, test, type Locator, type Page } from '@playwright/test'

const GUIDE = '/guides/unemployment-work-search-log'

test.use({ viewport: { width: 375, height: 760 }, hasTouch: true, isMobile: true })

const box = (page: Page | Locator, label: string) => page.getByLabel(new RegExp(`^${label.replace('?', '\\?')}( \\(.*\\))?$`))

const editor = (page: Page) => page.getByRole('dialog', { name: 'Edit this activity' })

async function choose(page: Page, label: string, option: string, form: Page | Locator = page) {
  await box(form, label).tap()
  const item = page.getByRole('option', { name: option, exact: true })
  // Scrolling adds an arrow that moves the list down a row, so a tap in the same instant hits the next option (#542).
  await item.scrollIntoViewIfNeeded()
  await item.tap()
}

const row = (page: Page, name: string) => page.getByRole('listitem').filter({ hasText: name })

async function add(page: Page, name: string, fill: Record<string, string> = {}, pick: Record<string, string> = {}) {
  for (const [label, option] of Object.entries(pick)) await choose(page, label, option)
  await box(page, pick['What you did'] ? 'Event, office or agency' : 'Employer').fill(name)
  for (const [label, text] of Object.entries(fill)) await box(page, label).fill(text)
  await page.getByRole('button', { name: 'Add', exact: true }).tap()
  await expect(row(page, name)).toBeVisible()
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
    await expect(page.getByRole('heading', { name: 'Free weekly unemployment work search log' })).toBeVisible()
  })

  await test.step('The page fits a 375 px phone with no sideways scroll', async () => {
    await expect(page.getByText('Nothing logged for this week yet.')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
  })

  await test.step('Tapping a state in the short table goes to its details', async () => {
    await page.getByRole('link', { name: 'Texas', exact: true }).tap()
    await expect(page.getByText('It is 5 in 164 of the 254 counties')).toBeInViewport()
  })

  await test.step('Choosing a state shows its rule and the boxes it asks for', async () => {
    await expect(box(page, 'Pay rate')).toHaveCount(0)
    await choose(page, 'Which state pays your unemployment?', 'Illinois')
    await expect(box(page, 'Pay rate')).toBeVisible()
    await expect(box(page, 'Hours')).toBeVisible()
    await choose(page, 'Which state pays your unemployment?', 'Virginia')
    await expect(page.getByText('Each week: at least 2 different employers')).toBeVisible()
    await expect(box(page, 'Pay rate')).toHaveCount(0)
    await expect(box(page, 'Fax')).toBeVisible()
  })

  await test.step('Adding, editing and downloading sends nothing to a server', async () => {
    await page.waitForLoadState('networkidle')
    const requests: string[] = []
    page.on('request', (r) => { if (/^https?:/.test(r.url())) requests.push(`${r.method()} ${r.url()}`) })

    await add(page, 'Harbor & Pine', { 'Job title or type of work': 'Office manager', 'Web address': 'harborpine.example' }, { 'How you did it': 'Online' })
    await add(page, 'Lakeside Clinic')
    await add(page, 'County job fair', { 'Where it was': '100 Main St, Richmond, VA 23219', 'What you did there': 'Met two employers' }, { 'What you did': 'Job fair or networking event' })
    await expect(page.getByText('3 activities this week')).toBeVisible()
    await expect(row(page, 'County job fair')).not.toContainText('Still blank')
    await expect(page.getByText('Virginia rule: at least 2 different employers')).toBeVisible()

    await expect(row(page, 'Harbor & Pine')).toContainText('Still blank: address, phone, result. Virginia asks for these.')
    await page.getByRole('button', { name: 'Add missing details Harbor & Pine' }).tap()
    await box(editor(page), 'Address').fill('12 Harbor St, Norfolk, VA 23510')
    await box(editor(page), 'Phone').fill('757-555-0100')
    await choose(page, 'Result', 'Interview set', editor(page))
    await page.getByRole('button', { name: 'Save changes' }).tap()
    await expect(editor(page)).toHaveCount(0)
    await expect(row(page, 'Harbor & Pine')).toContainText('Interview set')
    await expect(row(page, 'Harbor & Pine')).not.toContainText('Still blank')

    await downloaded(page, 'Download this week')
    expect(requests).toEqual([])
  })

  await test.step('An activity with no employer or an impossible date is not added', async () => {
    await box(page, 'Employer').fill('   ')
    await page.getByRole('button', { name: 'Add', exact: true }).tap()
    await box(page, 'Employer').fill('Maple Street Bakery')
    await box(page, 'Date').fill('20277-01-05')
    await page.getByRole('button', { name: 'Add', exact: true }).tap()
    await expect(page.getByText('3 activities this week')).toBeVisible()
  })

  await test.step('After a reload, the state is remembered and the download has all three', async () => {
    await page.reload()
    await expect(page.getByText('3 activities this week')).toBeVisible()
    await expect(page.getByText('Each week: at least 2 different employers')).toBeVisible()
    const { name, csv } = await downloaded(page, 'Download this week')
    expect(name).toBe('work-search-log-2027-01-03.csv')
    const [header, ...rows] = csv.slice(1).trimEnd().split('\r\n')
    expect(header).toBe('Week ending,Date,What you did,"Employer, event or agency",Job title or type of work,How you did it,Address,Phone,Fax,Email,Web address,Person you contacted,Result,Proof you kept,Notes')
    expect(rows).toEqual([
      '2027-01-09,2027-01-05,Applied for a job,Harbor & Pine,Office manager,Online,"12 Harbor St, Norfolk, VA 23510",757-555-0100,,,harborpine.example,,Interview set,,',
      '2027-01-09,2027-01-05,Applied for a job,Lakeside Clinic,,,,,,,,,,,',
      '2027-01-09,2027-01-05,Job fair or networking event,County job fair,,,"100 Main St, Richmond, VA 23219",,,,,,,,Met two employers',
    ])
  })

  await test.step('Printing shows only the week, with lines for what is still blank', async () => {
    await page.evaluate(() => { window.print = () => {} })
    await page.getByRole('button', { name: 'Print this week' }).tap()
    await page.emulateMedia({ media: 'print' })
    const sheet = page.locator('.print-sheet')
    await expect(sheet).toContainText('Work search log, Virginia')
    await expect(sheet).toContainText('cover-me.dev')
    expect(await sheet.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
    await expect(sheet).toContainText('Week of Jan 3 to Jan 9, 2027')
    await expect(sheet.locator('dl')).toHaveCount(3)
    await expect(sheet.locator('dl').nth(0)).not.toContainText('____')
    await expect(sheet.locator('dl').nth(1)).toContainText('Person you contacted____')
    await expect(page.locator('main')).toBeHidden()
    await page.emulateMedia({ media: 'screen' })
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')))
    await expect(page.locator('html')).not.toHaveClass(/print-log/)
    await expect(page.locator('main')).toBeVisible()
  })

  await test.step('Editing one entry leaves a half-typed new one on screen, and a choice can be undone', async () => {
    await box(page, 'Employer').fill('Maple Street Bakery')
    await page.getByRole('button', { name: 'Edit Harbor & Pine' }).tap()
    await expect(box(editor(page), 'Employer')).toHaveValue('Harbor & Pine')
    await expect(page.getByRole('button', { name: 'Save changes' })).toBeInViewport({ ratio: 1 })
    await expect(box(page.locator('main'), 'Employer')).toHaveValue('Maple Street Bakery')
    await page.touchscreen.tap(187, 4)
    await box(editor(page), 'Job title or type of work').fill('Front desk')
    await page.getByRole('button', { name: 'Save changes' }).tap()
    await expect(row(page, 'Harbor & Pine')).toContainText('Front desk')
    await expect(page.getByRole('button', { name: 'Edit Harbor & Pine' })).toBeFocused()
    await expect(box(page, 'Employer')).toHaveValue('Maple Street Bakery')
    await page.getByRole('button', { name: 'Edit Harbor & Pine' }).tap()
    await box(editor(page), 'Employer').fill('Changed my mind')
    await page.getByRole('button', { name: 'Cancel' }).tap()
    await expect(editor(page)).toHaveCount(0)
    await expect(row(page, 'Harbor & Pine')).toBeVisible()
    await expect(box(page, 'Employer')).toHaveValue('Maple Street Bakery')
    await choose(page, 'Result', 'Hired')
    await choose(page, 'Result', 'Leave blank')
    await expect(box(page, 'Result')).toHaveText('Choose one')
    await box(page, 'Employer').fill('')
  })

  await test.step('Entries added in two tabs are all kept', async () => {
    const other = await page.context().newPage()
    await other.clock.setFixedTime(new Date('2027-01-05T15:00:00'))
    await other.goto(GUIDE)
    await add(other, 'Second Tab Cafe')
    await expect(row(page, 'Second Tab Cafe')).toBeVisible()
    await other.getByRole('button', { name: 'Delete Second Tab Cafe' }).tap()
    await other.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).tap()
    await expect(row(page, 'Second Tab Cafe')).toHaveCount(0)
    await expect(page.getByText('3 activities this week')).toBeVisible()
    await other.close()
  })

  await test.step('New York’s week starts on Monday, and other weeks stay one tap away', async () => {
    await choose(page, 'Which state pays your unemployment?', 'New York')
    await expect(page.getByRole('heading', { name: 'Jan 4 to Jan 10, 2027' })).toBeVisible()
    await page.getByRole('button', { name: 'Previous week' }).tap()
    await expect(page.getByText('Nothing logged for this week yet.')).toBeVisible()
    expect((await downloaded(page, 'Download all weeks')).csv).toContain('Lakeside Clinic')
    await page.getByRole('button', { name: 'Next week' }).tap()
  })

  await test.step('A state whose list isn’t public says so', async () => {
    await choose(page, 'Which state pays your unemployment?', 'South Carolina')
    await expect(page.getByText('A log like ours does not count in South Carolina.').first()).toBeVisible()
    await expect(page.getByText('Still blank')).toHaveCount(0)
  })

  await test.step('An edit is kept even if another tab deleted the entry', async () => {
    await page.getByRole('button', { name: 'Edit County job fair' }).tap()
    await page.evaluate(() => {
      const log = JSON.parse(localStorage.getItem('cm-work-search-log')!)
      localStorage.setItem('cm-work-search-log', JSON.stringify({ ...log, entries: log.entries.filter((e: { employer: string }) => e.employer !== 'County job fair') }))
    })
    await choose(page, 'Result', 'Completed', editor(page))
    await page.getByRole('button', { name: 'Save changes' }).tap()
    await expect(row(page, 'County job fair')).toContainText('Completed')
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

test('the boxes stay locked until the page can keep what you type', async ({ browser }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage()
  await page.goto(GUIDE)
  await expect(box(page, 'Employer')).toBeDisabled()
  await page.context().close()
})
