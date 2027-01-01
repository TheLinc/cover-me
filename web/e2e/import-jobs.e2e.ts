import { expect, test, type Page } from '@playwright/test'
import { fakeProAccount, type FakeAccount } from './fixtures/account'
import { fakeApplications, type FakeApplications } from './fixtures/applications'
import { addSessionCookie } from './fixtures/session'

const CSV = [
  '\uFEFFJob Title,Company,Job Link,Date Applied,Status,Notes',
  '"Manager, Office",Harbor & Pine,https://jobs.lever.co/harborpine/1,2026-11-03,Applied,"Call Pat.',
  'Ask about ""nights""."',
  'Sales Assistant,Fernhill,,2026-11-04,Phone screen,',
  '',
  'Store Lead,Harbor & Pine,https://jobs.lever.co/harborpine/2,2026-11-05,Rejected,',
  'Bookkeeper,Fernhill,,,Applied,',
  'Receptionist,Fernhill,,2026-11-06,Wishlist,',
  'Driver,,,2026-11-06,Applied,',
  'Cook,Fernhill,javascript:alert(1),2026-11-06,Applied,',
  'Barista,Fernhill,LinkedIn,,Wishlist,',
  'Cashier,,,2026-11-06,Wishlist,',
].join('\r\n')

let account: FakeAccount
let applications: FakeApplications
test.beforeEach(async ({ context, baseURL }) => {
  applications = fakeApplications()
  account = await fakeProAccount('2027-01-16T15:00:00Z', undefined, 'hosted_free')
  account.useApplications(applications)
  await addSessionCookie(context, baseURL!)
})
test.afterEach(() => account.close())

const dialog = (page: Page) => page.getByRole('dialog')
const cards = (page: Page) => page.getByRole('article')
const column = (page: Page, stage: string) => page.getByRole('region', { name: new RegExp(`^${stage}`) }).getByRole('article')

async function openImport(page: Page) {
  await page.getByRole('button', { name: 'Import jobs' }).click()
  await expect(dialog(page)).toBeVisible()
}

async function firstRowIs(page: Page, what: 'a job' | 'column names') {
  await dialog(page).getByRole('radiogroup', { name: 'Is the first row of your list a job?' }).getByRole('radio', { name: what }).click()
}

async function columnsAreRight(page: Page) {
  await expect(dialog(page).getByRole('heading', { name: 'Match your columns' })).toBeVisible()
  await next(page, 'Check your jobs')
}

async function next(page: Page, heading: 'Check your jobs' | "Fill in what's missing") {
  await dialog(page).getByRole('button', { name: 'Continue' }).click()
  await expect(dialog(page).getByRole('heading', { name: heading })).toBeFocused()
}

async function toMissingDetails(page: Page) {
  await expect(dialog(page).getByRole('heading', { name: 'Match your columns' })).toBeVisible()
  await next(page, "Fill in what's missing")
}

const row = (page: Page, name: RegExp) => dialog(page).getByRole('checkbox', { name })

async function choose(page: Page, text: string | Buffer, name = 'my-jobs.csv') {
  await dialog(page).getByLabel('CSV file', { exact: true }).setInputFiles({ name, mimeType: 'text/csv', buffer: Buffer.from(text) })
}

async function paste(page: Page, rows: string[][]) {
  await dialog(page).getByRole('textbox', { name: /^Or paste rows/ }).fill(rows.map((r) => r.join('\t')).join('\n'))
  await dialog(page).getByRole('button', { name: 'Continue' }).click()
}

test('someone imports a CSV file, sees the jobs on the board and in the list, and a second import doubles nothing', async ({ page }) => {
  await page.goto('/dashboard/applications')
  await expect(page.getByText('No applications yet').last()).toBeVisible()

  await test.step('Their columns are matched first, with no jobs shown yet', async () => {
    await openImport(page)
    await choose(page, CSV)
    await expect(dialog(page).getByRole('heading', { name: 'Match your columns' })).toBeFocused()
    await expect(dialog(page).getByRole('combobox', { name: 'Job title' })).toHaveText('Job Title')
    await expect(dialog(page).getByRole('combobox', { name: 'Date applied' })).toHaveText('Date Applied')
    await expect(dialog(page).getByText('Not imported: Notes. Keep your own copy if you need it.')).toBeVisible()
    await expect(dialog(page).getByText('Driver')).toHaveCount(0)
    await toMissingDetails(page)
  })

  await test.step('Only the jobs that need a detail are shown, with what happens without it', async () => {
    await expect(dialog(page)).toHaveAccessibleDescription('3 of your 9 jobs need a detail. You can skip any of them.')
    await expect(dialog(page).getByRole('listitem')).toHaveCount(3)
    await expect(dialog(page).getByText('Barista')).toHaveCount(0)
    await dialog(page).getByRole('textbox', { name: 'Company for Cashier' }).fill('Cedar Market')
    const driver = dialog(page).getByRole('listitem').filter({ hasText: 'Driver' })
    await expect(driver.getByText('No company', { exact: true })).toBeVisible()
    await expect(driver.getByRole('textbox', { name: 'Company for Driver' })).toHaveAccessibleDescription('Without one, this job is left out.')
    const cook = dialog(page).getByRole('listitem').filter({ hasText: 'Cook' })
    await expect(cook.getByText('Check link', { exact: true })).toBeVisible()
    await expect(cook.getByRole('textbox', { name: 'Link for Cook' })).toHaveAccessibleDescription("This isn't a web address. Without one, the job is added with no link.")
    await next(page, 'Check your jobs')
  })

  await test.step('The preview says what will be added, and a job with a warning has no box to select', async () => {
    await expect(row(page, /Manager, Office/)).toBeChecked()
    await expect(row(page, /Bookkeeper.*Fernhill · Applied · Today/)).toBeChecked()
    await expect(row(page, /Cook.*We can't use the link "javascript:alert\(1\)", so it has no link/)).toBeChecked()
    const needed = dialog(page).getByRole('region', { name: '1 job needs a company' })
    await expect(needed.getByText('No company', { exact: true })).toBeVisible()
    await expect(needed.getByText("Until then, it's left out.")).toBeVisible()
    await expect(needed.getByRole('checkbox')).toHaveCount(0)
    await expect(row(page, /Driver/)).toHaveCount(0)
    const saved = dialog(page).getByRole('region', { name: 'Not applied to yet' })
    await expect(saved.getByText('Wishlist', { exact: true })).toHaveCount(3)
    for (const job of [/Receptionist.*Fernhill · Select it to add it as Applied/, /Barista/, /Cashier.*Cedar Market/]) {
      await expect(saved.getByRole('checkbox', { name: job })).not.toBeChecked()
    }
    await saved.getByRole('checkbox', { name: /Barista/ }).click()
    await saved.getByRole('checkbox', { name: /^Select all/ }).click()
    await expect(saved.getByText('3 of 3 selected')).toBeVisible()
    await saved.getByRole('checkbox', { name: /^Select all/ }).click()
    await expect(saved.getByText('0 of 3 selected')).toBeVisible()
  })

  await test.step('Adding them says how it went and keeps the rows that failed', async () => {
    await dialog(page).getByRole('button', { name: 'Add 5 jobs' }).click()
    await expect(dialog(page).getByRole('heading', { name: 'Added 5 jobs' })).toBeFocused()
    await expect(dialog(page).getByText("1 job couldn't be added. 3 jobs not selected.")).toBeVisible()
    await expect(dialog(page).getByRole('region', { name: "Couldn't be added" })).toContainText('No company')
    await dialog(page).getByRole('button', { name: 'Done' }).click()
  })

  await test.step('They are on the board by stage, and in the list with their dates', async () => {
    await expect(column(page, 'Applied')).toHaveCount(3)
    await expect(column(page, 'Interviewing')).toContainText('Sales Assistant')
    await expect(column(page, 'Closed')).toContainText('Store Lead')
    await page.getByRole('radio', { name: 'List' }).click()
    await expect(cards(page)).toHaveCount(5)
    await expect(cards(page).filter({ hasText: 'Manager, Office' })).toContainText('Applied Nov 3, 2026')
  })

  await test.step('The same file again adds nothing', async () => {
    await openImport(page)
    await choose(page, CSV)
    await toMissingDetails(page)
    await next(page, 'Check your jobs')
    await dialog(page).getByRole('button', { name: 'Add 5 jobs' }).click()
    await expect(dialog(page).getByRole('heading', { name: 'No new jobs added' })).toBeVisible()
    await expect(dialog(page).getByRole('region', { name: 'Skipped' }).getByText(/already in Cover Me/i)).toHaveCount(5)
    await dialog(page).getByRole('button', { name: 'Done' }).click()
    await page.reload()
    await expect(cards(page)).toHaveCount(5)
  })
})

test('the example file downloads, and imports as it is', async ({ page }) => {
  await page.goto('/dashboard/applications')
  await openImport(page)
  const download = page.waitForEvent('download')
  await dialog(page).getByRole('link', { name: 'Download an example file' }).click()
  const file = await download
  expect(file.suggestedFilename()).toBe('job-list-example.csv')
  await dialog(page).getByLabel('CSV file', { exact: true }).setInputFiles(await file.path())
  await columnsAreRight(page)
  await dialog(page).getByRole('button', { name: 'Add 3 jobs' }).click()
  await dialog(page).getByRole('button', { name: 'Done' }).click()
  await expect(cards(page)).toHaveCount(3)
})

test('a column with another name is matched, shows a value from it, and can be changed', async ({ page }) => {
  await page.goto('/dashboard/applications')
  await openImport(page)
  await choose(page, 'Business name,Position,Parent group,Team\nHarbor & Pine,Office Manager,Pine Holdings,\n')
  const company = dialog(page).getByRole('combobox', { name: 'Company' })
  await expect(company).toHaveText('Business name')
  await expect(company).toHaveAccessibleDescription('Harbor & Pine')
  await company.click()
  await page.getByRole('option', { name: 'Team', exact: true }).click()
  await expect(company).toHaveAccessibleDescription('This column is empty')
  await company.click()
  await page.getByRole('option', { name: 'Parent group', exact: true }).click()
  await expect(company).toHaveAccessibleDescription('Pine Holdings')
  await columnsAreRight(page)
  await expect(dialog(page).getByRole('checkbox', { name: /Office Manager.*Pine Holdings/ })).toBeChecked()
})

test('a job title and a company have to be chosen before the jobs are shown', async ({ page }) => {
  await page.goto('/dashboard/applications')
  await openImport(page)
  await choose(page, 'Ref,Code\n101,7\n102,8\n')
  await expect(dialog(page).getByRole('heading', { name: 'Match your columns' })).toBeFocused()
  const next = dialog(page).getByRole('button', { name: 'Continue' })
  await next.click()
  await expect(dialog(page).getByRole('alert')).toHaveText('Tell us whether the first row is a job.')
  await expect(dialog(page).getByRole('radio', { name: "Yes, it's a job" })).toBeFocused()
  await expect(dialog(page).getByRole('combobox', { name: 'Company' })).not.toHaveAttribute('aria-invalid')
  await firstRowIs(page, 'column names')
  await expect(dialog(page).getByRole('alert')).toHaveCount(0)
  await next.click()
  await expect(dialog(page).getByRole('alert')).toHaveText('Pick a column for Job title and for Company first.')
  const pick = async (field: string, name: string) => {
    await dialog(page).getByRole('combobox', { name: field }).click()
    await page.getByRole('option', { name, exact: true }).click()
  }
  await pick('Job title', 'Ref')
  await next.click()
  await expect(dialog(page).getByRole('alert')).toHaveText('Pick a column for Company first.')
  await pick('Company', 'Code')
  await columnsAreRight(page)
  await expect(dialog(page).getByRole('alert')).toHaveCount(0)
  await expect(dialog(page).getByRole('button', { name: 'Add 2 jobs' })).toBeVisible()
})

test('what is selected is kept on the way back, except after a column that decides them changes', async ({ page }) => {
  await page.goto('/dashboard/applications')
  await openImport(page)
  await choose(page, 'Title,Company,Where it is\nOffice Manager,Harbor & Pine,Applied\nDriver,Fernhill,Wishlist\nCook,Fernhill,Applied\n')
  await columnsAreRight(page)
  await expect(dialog(page).getByText('3 of 3 selected')).toBeVisible()
  await row(page, /^Select all/).click()
  await expect(dialog(page).getByText('0 of 3 selected')).toBeVisible()
  await dialog(page).getByRole('button', { name: 'Add jobs' }).click()
  await expect(dialog(page).getByRole('alert')).toHaveText('Select at least one job to add.')
  await row(page, /Office Manager/).click()
  await expect(row(page, /^Select all/)).toHaveAttribute('aria-checked', 'mixed')
  await row(page, /Driver/).click()
  await dialog(page).getByRole('button', { name: 'Back' }).click()
  await columnsAreRight(page)
  await expect(row(page, /Driver/)).toBeChecked()
  await expect(row(page, /Cook/)).not.toBeChecked()

  await dialog(page).getByRole('button', { name: 'Back' }).click()
  await expect(dialog(page).getByRole('radiogroup')).toHaveCount(0)
  await expect(row(page, /^The first row/)).toBeChecked()
  await row(page, /^The first row/).click()
  await columnsAreRight(page)
  await expect(row(page, /^Title/)).toBeChecked()
  await expect(row(page, /Cook/)).not.toBeChecked()
  await dialog(page).getByRole('button', { name: 'Back' }).click()
  await row(page, /^The first row/).click()
  await columnsAreRight(page)
  await expect(row(page, /^Title/)).toHaveCount(0)
  await expect(row(page, /Office Manager/)).toBeChecked()
  await expect(row(page, /Cook/)).not.toBeChecked()

  await dialog(page).getByRole('button', { name: 'Back' }).click()
  await dialog(page).getByRole('combobox', { name: 'Stage' }).click()
  await page.getByRole('option', { name: 'Where it is', exact: true }).click()
  await columnsAreRight(page)
  await expect(row(page, /Driver/)).not.toBeChecked()
  await expect(row(page, /Office Manager/)).toBeChecked()
  await expect(row(page, /Cook/)).not.toBeChecked()
})

test('rows pasted from a spreadsheet: columns can be corrected and the date question answered', async ({ page }) => {
  await page.goto('/dashboard/applications')
  await openImport(page)
  await paste(page, [
    ['Where', 'What', 'When', 'Where it is'],
    ['Harbor & Pine', 'Office Manager', '03/04/2026', 'Phase 2'],
    ['Fernhill', 'Sales Assistant', '05/06/2026', 'Phase 3'],
  ])

  await test.step('Names it does not know: it shows the first row and asks, and the answer keeps the columns found or chosen', async () => {
    await expect(dialog(page).getByRole('radiogroup', { name: 'Is the first row of your list a job?' })).toHaveAccessibleDescription('Where, What, When, Where it is')
    await dialog(page).getByRole('combobox', { name: 'Stage' }).click()
    await page.getByRole('option', { name: 'Where it is', exact: true }).click()
    await firstRowIs(page, 'column names')
    for (const [field, name] of [['Job title', 'What'], ['Company', 'Where'], ['Date applied', 'When'], ['Stage', 'Where it is']]) {
      await expect(dialog(page).getByRole('combobox', { name: field })).toHaveText(name)
    }
  })

  await test.step('It asks which way round the dates go, and the answer is used', async () => {
    await expect(dialog(page).getByText('Which date is 03/04/2026 in your list?')).toBeVisible()
    await expect(dialog(page).getByRole('radio', { name: 'March 4, 2026' })).toBeChecked()
    await dialog(page).getByRole('radio', { name: 'April 3, 2026' }).click()
    await columnsAreRight(page)
    await expect(row(page, /Office Manager.*Harbor & Pine · Applied · Apr 3, 2026/)).toBeChecked()
    await expect(row(page, /Office Manager/)).toHaveAccessibleName(/We don't know the stage "Phase 2", so it goes under Applied/)
  })

  await test.step('A column left out stays out, and a date column chosen again asks again', async () => {
    const choose = async (name: string) => {
      await dialog(page).getByRole('combobox', { name: 'Date applied' }).click()
      await page.getByRole('option', { name, exact: true }).click()
    }
    await dialog(page).getByRole('button', { name: 'Back' }).click()
    await expect(dialog(page).getByRole('radio', { name: 'April 3, 2026' })).toBeChecked()
    await choose('Not in my list')
    await expect(dialog(page).getByText('Which date is')).toHaveCount(0)
    await firstRowIs(page, 'a job')
    await expect(dialog(page).getByRole('combobox', { name: 'Date applied' })).toHaveText('Not in my list')
    await firstRowIs(page, 'column names')
    await choose('When')
    await expect(dialog(page).getByRole('radio', { name: 'March 4, 2026' })).toBeChecked()
    await dialog(page).getByRole('radio', { name: 'April 3, 2026' }).click()
    await columnsAreRight(page)
  })

  await test.step('A job not selected stays out', async () => {
    await dialog(page).getByRole('checkbox', { name: /Sales Assistant/ }).click()
    await dialog(page).getByRole('button', { name: 'Add 1 job' }).click()
    await dialog(page).getByRole('button', { name: 'Done' }).click()
    await expect(cards(page)).toHaveCount(1)
    await expect(cards(page)).toContainText('Applied Apr 3, 2026')
  })
})

const MISSING = [
  ['Where', 'What', 'When', 'Web'],
  ['Harbor & Pine', 'Office Manager', '25/11/2026', ''],
  ['', 'Driver', '04/11/2026', ''],
  ['Cedar Market', 'Cook', 'last week', 'LinkedIn'],
]

async function matchMissing(page: Page) {
  await page.clock.setFixedTime(new Date(2026, 11, 15, 12))
  await page.goto('/dashboard/applications')
  await openImport(page)
  await paste(page, MISSING)
  await firstRowIs(page, 'column names')
  for (const [field, name] of [['Date applied', 'When'], ['Link', 'Web']]) {
    await dialog(page).getByRole('combobox', { name: field }).click()
    await page.getByRole('option', { name, exact: true }).click()
  }
  await toMissingDetails(page)
}

test('missing details are filled in on their own step, and kept on the way back', async ({ page }) => {
  await matchMissing(page)
  const cook = dialog(page).getByRole('listitem').filter({ hasText: 'Cook' })

  await test.step('A company is typed, a date is picked from a calendar, and each warning goes', async () => {
    await dialog(page).getByRole('textbox', { name: 'Company for Driver' }).fill('Fernhill')
    await expect(dialog(page).getByText('No company')).toBeHidden()
    await expect(cook.getByText('Check 2 details')).toBeVisible()
    await expect(cook.getByText(`We can't read "last week". Without a date, it will say applied today.`)).toBeVisible()
    await cook.getByRole('button', { name: 'Date applied for Cook: Pick a date' }).click()
    await expect(page.getByRole('dialog', { name: 'Date applied for Cook' }).locator(':focus')).toHaveText('15')
    await page.getByRole('button', { name: /December 7th, 2026/ }).click()
    await expect(cook.getByRole('button', { name: 'Date applied for Cook: Dec 7, 2026' })).toBeFocused()
    await expect(cook.getByText('Check link')).toBeVisible()
    await cook.getByRole('textbox', { name: 'Link for Cook' }).fill('jobs.lever.co/cedar/1')
    await expect(cook.getByText('Check link')).toBeHidden()
  })

  await test.step('All three are ready, and going back keeps what was filled in', async () => {
    await next(page, 'Check your jobs')
    await expect(dialog(page).getByText('3 of 3 selected')).toBeVisible()
    await dialog(page).getByRole('button', { name: 'Back' }).click()
    await expect(dialog(page).getByRole('textbox', { name: 'Company for Driver' })).toHaveValue('Fernhill')
    await dialog(page).getByRole('button', { name: 'Back' }).click()
    await expect(dialog(page).getByRole('combobox', { name: 'Link' })).toHaveText('Web')
    await dialog(page).getByRole('button', { name: 'Back' }).click()
    await dialog(page).getByRole('button', { name: 'Continue' }).click()
    await toMissingDetails(page)
    await next(page, 'Check your jobs')
    await expect(row(page, /Driver.*Fernhill · Applied · Nov 4, 2026/)).toBeChecked()
    await expect(row(page, /Cook.*Cedar Market · Applied · Dec 7, 2026/)).toBeChecked()
  })
})

test('details can be skipped: a job with no company waits, and one with a bad date is added as today', async ({ page }) => {
  await matchMissing(page)
  await next(page, 'Check your jobs')
  await expect(row(page, /Cook.*Cedar Market · Applied · Today/)).toBeChecked()

  await test.step('Add company goes back to that box', async () => {
    await dialog(page).getByRole('button', { name: 'Add company for Driver' }).click()
    await expect(dialog(page).getByRole('textbox', { name: 'Company for Driver' })).toBeFocused()
    await next(page, 'Check your jobs')
    await dialog(page).getByRole('button', { name: 'Back' }).click()
    await expect(dialog(page).getByRole('heading', { name: "Fill in what's missing" })).toBeFocused()
    await next(page, 'Check your jobs')
  })

  await test.step('The job left out can still be finished after the others are added', async () => {
    await dialog(page).getByRole('button', { name: 'Add 2 jobs' }).click()
    await dialog(page).getByRole('button', { name: 'Fix these jobs' }).click()
    await expect(dialog(page)).toHaveAccessibleDescription('This job needs a detail. You can skip it.')
    await dialog(page).getByRole('textbox', { name: 'Company for Driver' }).fill('Fernhill')
    await next(page, 'Check your jobs')
    await expect(row(page, /Driver.*Fernhill · Applied · Nov 4, 2026/)).toBeChecked()
    await dialog(page).getByRole('button', { name: 'Add 1 job' }).click()
    await dialog(page).getByRole('button', { name: 'Done' }).click()
    await expect(cards(page)).toHaveCount(3)
    await page.getByRole('radio', { name: 'List' }).click()
    await expect(cards(page).filter({ hasText: 'Cook' })).toContainText(`Applied ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`)
  })
})

test('in a long list, Add company opens the right box even when it was not showing', async ({ page }) => {
  await page.goto('/dashboard/applications')
  await openImport(page)
  await choose(page, ['Title,Company', 'Cook,Cedar Market', ...Array.from({ length: 15 }, (_, i) => `Clerk ${i + 1},`)].join('\n'))
  await toMissingDetails(page)
  await expect(dialog(page)).toHaveAccessibleDescription('15 of your 16 jobs need a detail. You can skip any of them.')
  await expect(dialog(page).getByRole('textbox')).toHaveCount(10)
  await next(page, 'Check your jobs')
  const needed = dialog(page).getByRole('region', { name: '15 jobs need a company' })
  await expect(needed.getByRole('listitem')).toHaveCount(3)
  await needed.getByRole('button', { name: 'Show all 15' }).click()
  await needed.getByRole('button', { name: 'Add company for Clerk 14' }).click()
  const box = dialog(page).getByRole('textbox', { name: 'Company for Clerk 14' })
  await expect(box).toBeFocused()
  await expect(box).toBeInViewport({ ratio: 1 })
  await page.keyboard.type('Fernhill')
  await expect(box).toBeFocused()
  await expect(dialog(page).getByRole('listitem').first().getByRole('textbox')).toHaveValue('Fernhill')
})

test('in January the date question still offers two answers, and a date picked later leaves the answer alone', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2027, 0, 8, 12))
  await page.goto('/dashboard/applications')
  await openImport(page)
  await paste(page, [
    ['Title', 'Company', 'Date'],
    ['Office Manager', 'Harbor & Pine', '04/01/2027'],
    ['Sales Assistant', 'Fernhill', '05/12/2026'],
    ['Driver', 'Fernhill', 'last week'],
  ])
  await expect(dialog(page).getByRole('radio', { name: 'January 4, 2027' })).toBeChecked()
  await dialog(page).getByRole('radio', { name: 'Month first' }).click()
  await toMissingDetails(page)
  await expect(dialog(page).getByText('"04/01/2027" is in the future. Without a date, it will say applied today.')).toBeVisible()
  await dialog(page).getByRole('button', { name: /^Date applied for Driver/ }).click()
  await page.getByRole('button', { name: /January 5th, 2027/ }).click()
  await next(page, 'Check your jobs')
  await expect(row(page, /Driver.*Jan 5, 2027/)).toBeChecked()
  await expect(row(page, /Sales Assistant.*May 12, 2026/)).toBeChecked()
  for (const heading of ["Fill in what's missing", 'Match your columns']) {
    await dialog(page).getByRole('button', { name: 'Back' }).click()
    await expect(dialog(page).getByRole('heading', { name: heading })).toBeFocused()
  }
  await expect(dialog(page).getByRole('radio', { name: 'Month first' })).toBeChecked()
})

test('a job deleted and then imported again comes back', async ({ page }) => {
  const add = async () => {
    await openImport(page)
    await paste(page, [['Office Manager', 'Harbor & Pine']])
    await expect(dialog(page).getByRole('combobox', { name: 'Company' })).toHaveAccessibleDescription('Harbor & Pine')
    await firstRowIs(page, 'a job')
    await columnsAreRight(page)
    await dialog(page).getByRole('button', { name: 'Add 1 job' }).click()
    await expect(dialog(page).getByRole('heading', { name: 'Added 1 job' })).toBeVisible()
    await dialog(page).getByRole('button', { name: 'Done' }).click()
    await expect(cards(page)).toHaveCount(1)
  }
  await page.goto('/dashboard/applications')
  await add()
  await page.getByRole('radio', { name: 'List' }).click()
  await cards(page).getByRole('button', { name: 'Actions for Office Manager' }).click()
  await page.getByRole('menuitem', { name: 'Delete' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: /Delete/ }).click()
  await expect(cards(page)).toHaveCount(0)
  await add()
})

test('a file it cannot read says what to do, and the paste box still works', async ({ page }) => {
  await page.goto('/dashboard/applications')
  await openImport(page)
  await choose(page, Buffer.from([0x50, 0x4b, 3, 4, 0, 0, 0, 0]), 'jobs.xlsx')
  await expect(dialog(page).getByRole('alert')).toContainText('open it, select the rows with your jobs, copy them, and paste them below')
  await choose(page, 'Office Manager\nSales Assistant')
  await expect(dialog(page).getByRole('alert')).toContainText('only one column')
  await choose(page, 'Title,Company\n')
  await expect(dialog(page).getByRole('alert')).toContainText('no jobs under them')
  await paste(page, [['Office Manager', 'Harbor & Pine']])
  await firstRowIs(page, 'column names')
  await dialog(page).getByRole('button', { name: 'Continue' }).click()
  await expect(dialog(page).getByRole('alert')).toContainText('no jobs under them')
  await firstRowIs(page, 'a job')
  await columnsAreRight(page)
  await expect(dialog(page).getByRole('button', { name: 'Add 1 job' })).toBeVisible()
})

test('a failed save keeps everything, and trying again works', async ({ page }) => {
  await page.goto('/dashboard/applications')
  await openImport(page)
  await choose(page, CSV)
  await toMissingDetails(page)
  await next(page, 'Check your jobs')
  applications.failNextImport()
  await dialog(page).getByRole('button', { name: 'Add 5 jobs' }).click()
  await expect(dialog(page).getByRole('alert')).toContainText("We couldn't confirm the jobs were saved")
  let save = () => {}
  const held = new Promise<void>((done) => { save = done })
  await page.route('**/dashboard/applications', async (route) => {
    if (route.request().method() === 'POST') await held
    await route.continue()
  })
  await dialog(page).getByRole('button', { name: 'Add 5 jobs' }).click()
  await expect(dialog(page).getByRole('button', { name: 'Add company for Driver' })).toBeDisabled()
  save()
  await expect(dialog(page).getByRole('heading', { name: 'Added 5 jobs' })).toBeVisible()
})

test('500 imported jobs are all there, and the ones over the limit wait', async ({ page }) => {
  await page.goto('/dashboard/applications')
  await openImport(page)
  await choose(page, ['Title,Company,Date', ...Array.from({ length: 520 }, (_, i) => `Clerk ${i + 1},Harbor & Pine,2026-11-${String((i % 28) + 1).padStart(2, '0')}`)].join('\n'))
  await columnsAreRight(page)
  await expect(dialog(page).getByText('only the first 500 are selected')).toBeVisible()
  await row(page, /^Select all/).click()
  await expect(dialog(page).getByText('0 of 520 selected')).toBeVisible()
  await row(page, /^Select all/).click()
  await expect(dialog(page).getByText('500 of 520 selected')).toBeVisible()
  await dialog(page).getByRole('button', { name: 'Show all 520' }).click()
  await expect(row(page, /^Clerk 11 /)).toBeFocused()
  for (let n = 501; n <= 520; n++) await row(page, new RegExp(`^Clerk ${n} `)).click()
  await dialog(page).getByRole('button', { name: 'Add 520 jobs' }).click()
  await expect(dialog(page).getByRole('alert')).toContainText('Unselect 20 jobs')
  for (let n = 501; n <= 520; n++) await dialog(page).getByRole('checkbox', { name: new RegExp(`^Clerk ${n} `) }).click()
  await dialog(page).getByRole('button', { name: 'Add 500 jobs' }).click()
  await dialog(page).getByRole('button', { name: 'Done' }).click()
  await expect(page.getByText('500 applications', { exact: true }).first()).toBeVisible()
  await expect(cards(page)).toHaveCount(500)
})

test('a list over the limit is finished by importing it again the next day', async ({ page }) => {
  await page.goto('/dashboard/applications')
  const list = ['Title,Company,Date', ...Array.from({ length: 503 }, (_, i) => `Clerk ${i + 1},Harbor & Pine,2026-11-03`)].join('\n')
  await openImport(page)
  await choose(page, list)
  await columnsAreRight(page)
  await dialog(page).getByRole('button', { name: 'Add 500 jobs' }).click()
  await expect(dialog(page).getByText("3 jobs over today's limit. Import the same list tomorrow to add them.")).toBeVisible()
  await dialog(page).getByRole('button', { name: 'Done' }).click()

  applications.nextDay()
  await openImport(page)
  await choose(page, list)
  await columnsAreRight(page)
  await dialog(page).getByRole('button', { name: 'Add 500 jobs' }).click()
  await expect(dialog(page).getByText('500 jobs skipped. 3 jobs still to add.')).toBeVisible()
  await dialog(page).getByRole('button', { name: 'Show all 500' }).click()
  await expect(dialog(page).getByRole('listitem').nth(10)).toBeFocused()
  await dialog(page).getByRole('button', { name: 'Go on with 3 jobs' }).click()
  await dialog(page).getByRole('button', { name: 'Add 3 jobs' }).click()
  await dialog(page).getByRole('button', { name: 'Done' }).click()
  await expect(page.getByText('503 applications', { exact: true }).first()).toBeVisible()
})

test('it works by keyboard alone', async ({ page }) => {
  await page.goto('/dashboard/applications')
  await page.getByRole('button', { name: 'Import jobs' }).focus()
  await page.keyboard.press('Enter')
  const box = dialog(page).getByRole('textbox')
  await expect(dialog(page)).toBeVisible()
  await box.focus()
  await page.keyboard.insertText('Office Manager\tHarbor & Pine\nDriver\tFernhill\nCook\t')
  const tabTo = async (name: string | RegExp, role: 'button' | 'checkbox' | 'radio' | 'textbox') => {
    const target = dialog(page).getByRole(role, { name })
    for (let n = 0; n < 20 && !(await target.evaluate((el) => el === document.activeElement)); n++) await page.keyboard.press('Tab')
    await expect(target).toBeFocused()
  }
  await tabTo('Continue', 'button')
  await page.keyboard.press('Enter')
  await expect(dialog(page).getByRole('heading', { name: 'Match your columns' })).toBeFocused()
  await tabTo("Yes, it's a job", 'radio')
  await page.keyboard.press('Space')
  await tabTo('Continue', 'button')
  await page.keyboard.press('Enter')
  await tabTo('Company for Cook', 'textbox')
  await page.keyboard.insertText('Cedar Market')
  await tabTo('Continue', 'button')
  await page.keyboard.press('Enter')
  await tabTo(/^Driver/, 'checkbox')
  await page.keyboard.press('Space')
  await tabTo('Add 2 jobs', 'button')
  await page.keyboard.press('Enter')
  await tabTo('Done', 'button')
  await page.keyboard.press('Enter')
  await expect(dialog(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Import jobs' })).toBeFocused()
  await expect(cards(page)).toContainText(['Office Manager'])
})

for (const width of [390, 320]) {
  test.describe(`on a phone ${width} px wide`, () => {
    test.use({ viewport: { width, height: 740 }, hasTouch: true, isMobile: true })

    test('nothing runs off the screen at any step', async ({ page }) => {
      const fits = async () => {
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
        if (await dialog(page).count()) expect(await dialog(page).evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0)
      }
      await page.goto('/dashboard/applications')
      await expect(page.getByRole('button', { name: 'Import jobs' })).toBeInViewport({ ratio: 1 })
      await fits()
      await openImport(page)
      await fits()
      const long = 'https://jobs.lever.co/harborpine/' + 'a'.repeat(300)
      await choose(page, `Job title,Company,A very long column name that somebody typed into their own spreadsheet,Date\nSenior Regional Operations and Facilities Manager,Harbor & Pine Hospitality Group of New England,${long},03/04/2026\nClerk,,${long},05/06/2026`)
      await expect(dialog(page).getByRole('button', { name: 'Continue' })).toBeInViewport({ ratio: 1 })
      await fits()
      await toMissingDetails(page)
      await expect(dialog(page).getByRole('button', { name: 'Continue' })).toBeInViewport({ ratio: 1 })
      await fits()
      await next(page, 'Check your jobs')
      await expect(dialog(page).getByRole('button', { name: 'Add 1 job' })).toBeInViewport({ ratio: 1 })
      await fits()
      await dialog(page).getByRole('button', { name: 'Add 1 job' }).tap()
      await expect(dialog(page).getByRole('button', { name: 'Done' })).toBeInViewport({ ratio: 1 })
      await fits()
    })
  })
}
