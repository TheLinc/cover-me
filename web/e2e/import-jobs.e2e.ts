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
  await dialog(page).getByRole('button', { name: 'Continue' }).click()
  await expect(dialog(page).getByRole('heading', { name: 'Check your jobs' })).toBeFocused()
}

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
    await columnsAreRight(page)
  })

  await test.step('The preview says what will be added and why the rest will not', async () => {
    await expect(dialog(page).getByRole('checkbox', { name: /Manager, Office/ })).toBeChecked()
    const problems = dialog(page).getByRole('region', { name: "2 jobs can't be added yet" })
    await expect(problems.getByText('No company', { exact: true })).toBeVisible()
    await expect(problems.getByText("The link isn't a web address")).toBeVisible()
    await expect(problems.getByText('Cook', { exact: true })).toBeVisible()
    await expect(problems.getByRole('checkbox')).toHaveCount(0)
    await expect(dialog(page)).toHaveAccessibleDescription("4 jobs ready to add, 1 not applied to yet, 2 can't be added. Nothing is saved until you press Add.")
    await expect(dialog(page).getByRole('region', { name: /not applied to/ }).getByRole('checkbox', { name: /Receptionist/ })).not.toBeChecked()
    await expect(dialog(page).getByText('1 ticked job has no date, so it will say applied today.')).toBeVisible()
  })

  await test.step('Adding them says how it went and keeps the rows that failed', async () => {
    await dialog(page).getByRole('button', { name: 'Add 4 jobs' }).click()
    await expect(dialog(page).getByRole('heading', { name: 'Added 4 jobs' })).toBeFocused()
    await expect(dialog(page).getByText("2 jobs couldn't be added. 1 job left unticked.")).toBeVisible()
    await expect(dialog(page).getByText('Driver')).toBeVisible()
    await dialog(page).getByRole('button', { name: 'Done' }).click()
  })

  await test.step('They are on the board by stage, and in the list with their dates', async () => {
    await expect(column(page, 'Applied')).toHaveCount(2)
    await expect(column(page, 'Interviewing')).toContainText('Sales Assistant')
    await expect(column(page, 'Closed')).toContainText('Store Lead')
    await page.getByRole('radio', { name: 'List' }).click()
    await expect(cards(page)).toHaveCount(4)
    await expect(cards(page).filter({ hasText: 'Manager, Office' })).toContainText('Applied Nov 3, 2026')
  })

  await test.step('The same file again adds nothing', async () => {
    await openImport(page)
    await choose(page, CSV)
    await columnsAreRight(page)
    await dialog(page).getByRole('button', { name: 'Add 4 jobs' }).click()
    await expect(dialog(page).getByRole('heading', { name: 'No new jobs added' })).toBeVisible()
    await expect(dialog(page).getByRole('region', { name: 'Skipped' }).getByText(/already in Cover Me/i)).toHaveCount(4)
    await dialog(page).getByRole('button', { name: 'Done' }).click()
    await page.reload()
    await expect(cards(page)).toHaveCount(4)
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

test('ticks are kept on the way back, except after a column that decides them changes', async ({ page }) => {
  await page.goto('/dashboard/applications')
  await openImport(page)
  await choose(page, 'Title,Company,Where it is\nOffice Manager,Harbor & Pine,Applied\nDriver,Fernhill,Wishlist\nCook,Fernhill,Applied\n')
  await columnsAreRight(page)
  const row = (name: RegExp) => dialog(page).getByRole('checkbox', { name })
  await dialog(page).getByRole('button', { name: 'Untick all' }).click()
  await row(/Office Manager/).click()
  await row(/Driver/).click()
  await dialog(page).getByRole('button', { name: 'Back' }).click()
  await columnsAreRight(page)
  await expect(row(/Driver/)).toBeChecked()
  await expect(row(/Cook/)).not.toBeChecked()

  await dialog(page).getByRole('button', { name: 'Back' }).click()
  await expect(dialog(page).getByRole('radiogroup')).toHaveCount(0)
  await expect(row(/^The first row/)).toBeChecked()
  await row(/^The first row/).click()
  await columnsAreRight(page)
  await expect(row(/^Title/)).toBeChecked()
  await expect(row(/Cook/)).not.toBeChecked()
  await dialog(page).getByRole('button', { name: 'Back' }).click()
  await row(/^The first row/).click()
  await columnsAreRight(page)
  await expect(row(/^Title/)).toHaveCount(0)
  await expect(row(/Office Manager/)).toBeChecked()
  await expect(row(/Cook/)).not.toBeChecked()

  await dialog(page).getByRole('button', { name: 'Back' }).click()
  await dialog(page).getByRole('combobox', { name: 'Stage' }).click()
  await page.getByRole('option', { name: 'Where it is', exact: true }).click()
  await columnsAreRight(page)
  await expect(row(/Driver/)).not.toBeChecked()
  await expect(row(/Office Manager/)).toBeChecked()
  await expect(row(/Cook/)).not.toBeChecked()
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
    await columnsAreRight(page)
    await expect(dialog(page).getByRole('checkbox', { name: /Office Manager/ })).toHaveAccessibleName(/Harbor & Pine/)
  })

  await test.step('The day and month can be switched', async () => {
    await expect(dialog(page).getByText('Which date is 03/04/2026 in your list?')).toBeVisible()
    await expect(dialog(page).getByRole('radio', { name: 'March 4, 2026' })).toBeChecked()
    await dialog(page).getByRole('radio', { name: 'April 3, 2026' }).click()
    await expect(dialog(page).getByRole('checkbox', { name: /Office Manager/ })).toHaveAccessibleName(/Apr 3, 2026/)
  })

  await test.step('A column left out stays out, and a date column chosen again asks again', async () => {
    const choose = async (name: string) => {
      await dialog(page).getByRole('combobox', { name: 'Date applied' }).click()
      await page.getByRole('option', { name, exact: true }).click()
    }
    await dialog(page).getByRole('button', { name: 'Back' }).click()
    await choose('Not in my list')
    await firstRowIs(page, 'a job')
    await expect(dialog(page).getByRole('combobox', { name: 'Date applied' })).toHaveText('Not in my list')
    await firstRowIs(page, 'column names')
    await choose('When')
    await columnsAreRight(page)
    await expect(dialog(page).getByRole('radio', { name: 'March 4, 2026' })).toBeChecked()
    await dialog(page).getByRole('radio', { name: 'April 3, 2026' }).click()
  })

  await test.step('An unticked row stays out', async () => {
    await dialog(page).getByRole('checkbox', { name: /Sales Assistant/ }).click()
    await dialog(page).getByRole('button', { name: 'Add 1 job' }).click()
    await dialog(page).getByRole('button', { name: 'Done' }).click()
    await expect(cards(page)).toHaveCount(1)
    await expect(cards(page)).toContainText('Applied Apr 3, 2026')
  })
})

test('rows with a problem are fixed in place, before or after adding the others', async ({ page }) => {
  await page.goto('/dashboard/applications')
  await openImport(page)
  await paste(page, [
    ['Where', 'What', 'When', 'Web'],
    ['Harbor & Pine', 'Office Manager', '25/11/2026', ''],
    ['', 'Driver', '04/11/2026', ''],
    ['Cedar Market', 'Cook', 'last week', 'LinkedIn'],
  ])
  await firstRowIs(page, 'column names')
  for (const [field, name] of [['Date applied', 'When'], ['Link', 'Web']]) {
    await dialog(page).getByRole('combobox', { name: field }).click()
    await page.getByRole('option', { name, exact: true }).click()
  }
  await columnsAreRight(page)

  await test.step('A missing company typed in makes the row ready', async () => {
    await dialog(page).getByRole('textbox', { name: 'Company for Driver' }).fill('Fernhill')
    await expect(dialog(page).getByText('Fixed. It will be added.')).toBeVisible()
    await expect(dialog(page).getByRole('checkbox', { name: /Driver.*Fernhill.*Nov 4, 2026/ })).toBeChecked()
  })

  await test.step('Back and Continue keep the columns and the fix', async () => {
    await dialog(page).getByRole('button', { name: 'Back' }).click()
    await expect(dialog(page).getByRole('combobox', { name: 'Link' })).toHaveText('Web')
    await dialog(page).getByRole('button', { name: 'Back' }).click()
    await dialog(page).getByRole('button', { name: 'Continue' }).click()
    await columnsAreRight(page)
    await expect(dialog(page).getByRole('checkbox', { name: /Driver.*Fernhill/ })).toBeChecked()
  })

  await test.step('What is left can be fixed after the others are added, read the same way', async () => {
    await dialog(page).getByRole('button', { name: 'Add 2 jobs' }).click()
    await dialog(page).getByRole('button', { name: 'Fix these jobs' }).click()
    await dialog(page).getByRole('textbox', { name: 'Link for Cook' }).fill('')
    await dialog(page).getByRole('textbox', { name: 'Date applied for Cook' }).fill('05/11/2026')
    await dialog(page).getByRole('button', { name: /^Add/ }).click()
    await expect(dialog(page).getByRole('heading', { name: 'Added 1 job' })).toBeVisible()
    await dialog(page).getByRole('button', { name: 'Done' }).click()
    await expect(cards(page)).toHaveCount(3)
    await expect(cards(page).filter({ hasText: 'Cook' })).toContainText('Applied Nov 5, 2026')
  })
})

test('in January the date question still offers two answers, and a later fix leaves the answer alone', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2027, 0, 8, 12))
  await page.goto('/dashboard/applications')
  await openImport(page)
  await paste(page, [
    ['Title', 'Company', 'Date'],
    ['Office Manager', 'Harbor & Pine', '04/01/2027'],
    ['Sales Assistant', 'Fernhill', '05/12/2026'],
    ['Driver', 'Fernhill', 'last week'],
  ])
  await columnsAreRight(page)
  await expect(dialog(page).getByRole('radio', { name: 'January 4, 2027' })).toBeChecked()
  await dialog(page).getByRole('radio', { name: 'Month first' }).click()
  await expect(dialog(page).getByText('The date is in the future')).toBeVisible()
  await expect(dialog(page).getByRole('checkbox', { name: /Sales Assistant/ })).toHaveAccessibleName(/May 12, 2026/)

  await dialog(page).getByRole('textbox', { name: 'Date applied for Driver' }).fill('25/11/2026')
  await expect(dialog(page).getByRole('checkbox', { name: /Driver/ })).toHaveAccessibleName(/Nov 25, 2026/)
  await expect(dialog(page).getByRole('checkbox', { name: /Sales Assistant/ })).toHaveAccessibleName(/May 12, 2026/)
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
  await columnsAreRight(page)
  applications.failNextImport()
  await dialog(page).getByRole('button', { name: 'Add 4 jobs' }).click()
  await expect(dialog(page).getByRole('alert')).toContainText("We couldn't confirm the jobs were saved")
  await dialog(page).getByRole('button', { name: 'Add 4 jobs' }).click()
  await expect(dialog(page).getByRole('heading', { name: 'Added 4 jobs' })).toBeVisible()
})

test('500 imported jobs are all there, and the ones over the limit wait', async ({ page }) => {
  await page.goto('/dashboard/applications')
  await openImport(page)
  await choose(page, ['Title,Company,Date', ...Array.from({ length: 520 }, (_, i) => `Clerk ${i + 1},Harbor & Pine,2026-11-${String((i % 28) + 1).padStart(2, '0')}`)].join('\n'))
  await columnsAreRight(page)
  await expect(dialog(page).getByText('only the first 500 are ticked')).toBeVisible()
  await dialog(page).getByRole('button', { name: 'Tick all' }).click()
  await dialog(page).getByRole('button', { name: 'Add 520 jobs' }).click()
  await expect(dialog(page).getByRole('alert')).toContainText('Untick 20 jobs')
  await dialog(page).getByRole('button', { name: 'Show all 520' }).click()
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
  await page.keyboard.insertText('Office Manager\tHarbor & Pine\nDriver\tFernhill')
  const tabTo = async (name: string | RegExp, role: 'button' | 'checkbox' | 'radio') => {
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
  await tabTo(/^Driver/, 'checkbox')
  await page.keyboard.press('Space')
  await tabTo('Add 1 job', 'button')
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
      await columnsAreRight(page)
      await expect(dialog(page).getByRole('button', { name: 'Add 1 job' })).toBeInViewport({ ratio: 1 })
      await fits()
      await dialog(page).getByRole('button', { name: 'Add 1 job' }).tap()
      await expect(dialog(page).getByRole('button', { name: 'Done' })).toBeInViewport({ ratio: 1 })
      await fits()
    })
  })
}
