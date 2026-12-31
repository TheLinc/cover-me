import { expect, test, type Locator, type Page } from '@playwright/test'
import type { ApplicationDetail } from '../lib/applications'
import { fakeProAccount, type FakeAccount } from './fixtures/account'
import { addSessionCookie } from './fixtures/session'

async function downloadResume(page: Page, sheet: Locator, format: string) {
  await sheet.getByRole('button', { name: /^Download tailored resume/ }).click()
  await page.getByRole('menuitem', { name: format }).click()
}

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

type Reply = { status?: number; json: object }
const found: Reply = { json: { application: DETAIL } }

async function openSheet(page: Page, plan: 'hosted_pro' | 'hosted_free', job: object, detail: () => Reply | Promise<Reply> = () => found, from = '/dashboard/applications') {
  account = await fakeProAccount('2027-01-16T15:00:00Z', job as ApplicationDetail, plan)
  await addSessionCookie(page.context(), test.info().project.use.baseURL!)
  await page.route('**/api/applications?*', async (route) => {
    const params = new URL(route.request().url()).searchParams
    return route.fulfill(params.has('posting') ? { json: { posting: `${POSTING}\n${'\nKeeps vendor contracts and the supply budget up to date.'.repeat(60)}` } } : params.has('detail') ? await detail() : { json: { applications: [job], hasMore: false } })
  })
  await page.goto(from)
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
    await files.getByRole('button', { name: 'Download cover letter, Dec 22, 2026' }).click()
    expect((await file).suggestedFilename()).toMatch(/\.pdf$/)
  })

  await test.step('One Download button saves the resume as a PDF or in Word', async () => {
    for (const [format, extension] of [['PDF', /\.pdf$/], ['Word', /\.docx$/]] as const) {
      const file = page.waitForEvent('download')
      await downloadResume(page, sheet, format)
      expect((await file).suggestedFilename()).toMatch(extension)
    }
  })

  await test.step('Clicking the resume opens it with its missing keywords, and the score is not repeated', async () => {
    const row = files.getByRole('button', { name: /^Tailored resume/ })
    await expect(row.getByText('View')).toBeVisible()
    await row.click()
    await expect(row.getByText('Hide')).toBeVisible()
    await expect(files.getByText('Fernhill Dental')).toBeVisible()
    await expect(files.getByRole('button', { name: /^Download tailored resume/ })).toHaveCount(1)
    await expect(files.getByRole('button', { name: /^Download (PDF|Word)/ })).toHaveCount(0)
    await expect(files.getByText('Vendor contracts')).toBeVisible()
    await expect(files.getByText('ATS score')).toHaveCount(1)
    await expect(files.getByRole('img', { name: /ATS score/ })).toHaveCount(0)
  })

  await test.step('The older letter waits behind a button, and one that cannot be read says so', async () => {
    await files.getByRole('button', { name: 'Show 1 older' }).press('Enter')
    await expect(files.getByRole('listitem').filter({ hasText: "Can't open this file" }).getByRole('button', { name: /^Cover letter/ })).toBeFocused()
  })
})

test('the focus outline goes around the whole file row, inside its rounded corners', async ({ page }) => {
  const sheet = await openSheet(page, 'hosted_pro', { ...JOB, postingSavedAt: JOB.createdAt })
  const file = sheet.getByRole('button', { name: /^Cover letter/ })
  await sheet.getByRole('button', { name: /^Delete tailored resume/ }).focus()
  await page.keyboard.press('Tab')
  await expect(file).toBeFocused()
  const [outline, row] = await file.evaluate((el) => {
    const { width, boxShadow, borderRadius } = getComputedStyle(el, '::after')
    return [{ width: parseFloat(width), drawn: boxShadow.includes('rgb(99, 102, 241)'), rounded: parseFloat(borderRadius) > 0 }, el.closest('li')!.getBoundingClientRect().width]
  })
  expect(outline).toEqual({ width: expect.closeTo(row - 8, 0), drawn: true, rounded: true })
})

for (const reducedMotion of ['no-preference', 'reduce'] as const) test(`a file ${reducedMotion === 'reduce' ? 'opens and closes at once for someone who asked for less motion' : 'slides open and closed'}`, async ({ page }) => {
  await page.emulateMedia({ reducedMotion })
  const sheet = await openSheet(page, 'hosted_pro', { ...JOB, postingSavedAt: JOB.createdAt })
  const file = sheet.getByRole('button', { name: /^Tailored resume/ })
  const slide = () => file.evaluate((el: HTMLElement) => {
    el.click()
    return new Promise<number>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => {
      const slides = el.closest('li')!.getAnimations({ subtree: true }).filter((a) => a instanceof CSSAnimation && (a.effect as KeyframeEffect).target!.hasAttribute('data-state'))
      resolve(Math.max(0, ...slides.map((a) => Number(a.effect!.getTiming().duration))))
    })))
  })
  for (const open of [true, false]) {
    const ms = await slide()
    if (reducedMotion === 'reduce') expect(ms).toBeLessThan(1)
    else expect(ms).toBe(200)
    await expect(sheet.getByText('Fernhill Dental')).toBeVisible({ visible: open })
  }
})

test('a Pro job saved without its posting opens its first file', async ({ page }) => {
  const sheet = await openSheet(page, 'hosted_pro', JOB)
  await expect(sheet.getByText('Fernhill Dental')).toBeVisible()
  await expect(sheet.getByRole('heading', { name: 'Job posting' })).toHaveCount(0)
})

test('a letter written while the page was open is in the sheet, and the one before it downloads', async ({ page }) => {
  const letters = [{ id: 'l3', createdAt: '2026-12-24T15:00:00Z', letter: 'Dear team, third.' }, ...DETAIL.coverLetters]
  const sheet = await openSheet(page, 'hosted_pro', { ...JOB, coverLetters: [JOB.coverLetters[0]], postingSavedAt: JOB.createdAt }, () => ({ json: { application: { ...DETAIL, coverLetters: letters } } }))
  await expect(sheet.getByRole('button', { name: /^Cover letter/ })).toContainText('Dec 24, 2026')
  await sheet.getByRole('button', { name: 'Show 1 older' }).press('Enter')
  await expect(sheet.getByRole('button', { name: /^Cover letter/ }).last()).toBeFocused()
  const file = page.waitForEvent('download')
  await sheet.getByRole('button', { name: 'Download cover letter, Dec 22, 2026' }).click()
  expect((await file).suggestedFilename()).toMatch(/\.pdf$/)
})

test('downloads clicked while loading save one of each file, and their text is not read out unasked', async ({ page }) => {
  let answer = () => {}
  const waiting = new Promise<void>((resolve) => { answer = resolve })
  const sheet = await openSheet(page, 'hosted_pro', { ...JOB, postingSavedAt: JOB.createdAt }, async () => { await waiting; return found })
  let files = 0
  page.on('download', () => files++)
  await downloadResume(page, sheet, 'PDF')
  await downloadResume(page, sheet, 'PDF')
  await sheet.getByRole('button', { name: /^Download cover letter/ }).click()
  answer()
  await expect.poll(() => files).toBe(2)
  await sheet.getByRole('button', { name: /^Tailored resume/ }).click()
  await expect(sheet.locator('[aria-live]').filter({ hasText: /Fernhill Dental|hiring an office manager/ })).toHaveCount(0)
  expect(files).toBe(2)
})

test('a file found to be damaged on download says so', async ({ page }) => {
  let answer = () => {}
  const waiting = new Promise<void>((resolve) => { answer = resolve })
  const sheet = await openSheet(page, 'hosted_pro', { ...JOB, coverLetters: [JOB.coverLetters[1]], postingSavedAt: JOB.createdAt }, async () => { await waiting; return { json: { application: { ...DETAIL, coverLetters: [] } } } })
  await sheet.getByRole('button', { name: /^Download cover letter/ }).click()
  answer()
  await expect(page.getByText("This file was deleted or is damaged, so it can't be downloaded.")).toBeVisible()
})

test('two letters from one day show their times', async ({ page }) => {
  const letters = [{ id: 'l2', createdAt: '2026-12-20T19:30:00Z' }, JOB.coverLetters[1]]
  const sheet = await openSheet(page, 'hosted_pro', { ...JOB, coverLetters: letters, postingSavedAt: JOB.createdAt }, () => ({ json: { application: { ...DETAIL, coverLetters: letters.map((l) => ({ ...l, letter: 'Dear team,' })) } } }))
  await expect(sheet.getByRole('listitem').filter({ hasText: 'Cover letter' })).toContainText(/Dec 20, 2026, \d+:30/)
})

test('when the newest resume cannot be read, the one before it opens', async ({ page }) => {
  const sheet = await openSheet(page, 'hosted_pro', { ...JOB, coverLetters: [], tailoredResumes: [{ id: 'r2', createdAt: '2026-12-23T15:00:00Z', atsScore: 91, atsGaps: [] }, ...JOB.tailoredResumes] })
  await expect(sheet.getByText('Fernhill Dental')).toBeVisible()
  await expect(sheet.getByRole('listitem').filter({ hasText: "Can't open this file" })).toContainText('Dec 23, 2026')
})

test('when the files cannot load, the sheet keeps the score and offers another try', async ({ page }) => {
  let reply: Reply = { status: 500, json: {} }
  const sheet = await openSheet(page, 'hosted_pro', JOB, () => reply)
  await expect(sheet.getByText("Couldn't load this file.")).toBeVisible()
  await expect(sheet.getByRole('button', { name: /^Tailored resume/ })).toContainText('ATS score 86')
  await expect(sheet.getByText('Vendor contracts')).toBeVisible()
  await downloadResume(page, sheet, 'PDF')
  await expect(page.getByText("Couldn't download it. Try again.")).toBeVisible()
  reply = found
  await sheet.getByRole('button', { name: 'Try again' }).click()
  await expect(sheet.getByText('Fernhill Dental')).toBeVisible()
})

test('a job deleted elsewhere closes with one message, even mid-download', async ({ page }) => {
  let answer = () => {}
  const waiting = new Promise<void>((resolve) => { answer = resolve })
  const sheet = await openSheet(page, 'hosted_pro', { ...JOB, postingSavedAt: JOB.createdAt }, async () => { await waiting; return { status: 404, json: {} } })
  await sheet.getByRole('button', { name: /^Download cover letter/ }).click()
  answer()
  await expect(page.getByText('This application was already deleted.')).toBeVisible()
  await expect(sheet).toHaveCount(0)
  await expect(page.getByText("Couldn't download it. Try again.")).toHaveCount(0)
})

test("a resume tailored in the user's own Word file offers that design first", async ({ page }) => {
  const tailoredResumes = [{ ...DETAIL.tailoredResumes[0], design: true }]
  const sheet = await openSheet(page, 'hosted_pro', { ...JOB, tailoredResumes: [{ ...JOB.tailoredResumes[0], editedAt: JOB.createdAt }] }, () => ({ json: { application: { ...DETAIL, tailoredResumes } } }))
  await expect(sheet.getByRole('button', { name: /^Tailored resume/ })).toContainText('ATS score 86, scored before your edits')
  await expect(sheet.getByText('Text preview. Download Word to see your design.')).toBeVisible()
  await sheet.getByRole('button', { name: /^Download tailored resume/ }).click()
  await expect(page.getByRole('menuitem')).toHaveText(['Word, your design', 'PDF, Cover Me layout'])
  await page.keyboard.press('Escape')
  for (const [format, extension] of [['Word, your design', /\.docx$/], ['PDF, Cover Me layout', /\.pdf$/]] as const) {
    const file = page.waitForEvent('download')
    await downloadResume(page, sheet, format)
    expect((await file).suggestedFilename()).toMatch(extension)
  }
})

for (const from of ['/dashboard/applications', '/dashboard']) test(`a Free job opened from ${from} says where its files are, and About Pro leads to the plans`, async ({ page }) => {
  const sheet = await openSheet(page, 'hosted_free', { ...JOB, coverLetters: [], tailoredResumes: [], postingSavedAt: JOB.createdAt }, undefined, from)
  await expect(sheet.getByText('Free plan files stay in your browser')).toBeVisible()
  await expect(sheet.getByText(POSTING)).toBeVisible()
  await sheet.getByRole('link', { name: 'About Pro' }).click()
  await expect(page).toHaveURL(/\/dashboard\?upgrade=1#upgrade$/)
  await expect(sheet).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Upgrade/ })).toBeVisible()
})

test('someone back on Free sees how many files Pro kept', async ({ page }) => {
  const sheet = await openSheet(page, 'hosted_free', { ...JOB, postingSavedAt: JOB.createdAt })
  await expect(sheet.getByText('3 files saved to your account with Pro')).toBeVisible()
  await expect(sheet.getByRole('button', { name: /Download/ })).toHaveCount(0)
})

test("the job's logo and stage head the sheet, and Delete is in its menu", async ({ page }) => {
  const logo = 'https://logo.example/harbor.svg'
  await page.route(logo, (route) => route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"/>' }))
  const sheet = await openSheet(page, 'hosted_pro', { ...JOB, logo, postingSavedAt: JOB.createdAt })

  await test.step('The logo is beside the title', async () => {
    await expect(sheet.locator(`img[src="${logo}"]`)).toBeVisible({ timeout: 5000 })
  })

  await test.step('The stage comes before the files, and changes from there', async () => {
    await expect(sheet).toMatchAriaSnapshot(`
      - dialog:
        - heading "Office Manager"
        - button /Stage for Office Manager. Applied/
        - button "Actions for Office Manager"
        - region "Files and posting":
          - region "Letters and resumes"
    `)
    await page.route('**/api/applications?id=job', (route) => route.request().method() === 'PATCH' ? route.fulfill({ json: { stage: 'interviewing', stageChangedAt: JOB.createdAt } }) : route.fallback())
    await sheet.getByRole('button', { name: /^Stage for/ }).click()
    await page.getByRole('menuitemradio', { name: 'Interviewing' }).click()
    await expect(sheet.getByRole('button', { name: /^Stage for/ })).toContainText('Interviewing')
  })

  await test.step('Delete asks first, and Cancel goes back to the sheet', async () => {
    await sheet.getByRole('button', { name: 'Actions for Office Manager' }).click()
    await page.getByRole('menuitem', { name: 'Delete' }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click()
    await expect(sheet.getByRole('button', { name: 'Actions for Office Manager' })).toBeFocused()
  })

  await test.step('Confirming the delete closes the sheet and takes the job off the page', async () => {
    await page.route('**/api/applications?id=job', (route) => route.request().method() === 'DELETE' ? route.fulfill({ json: {} }) : route.fallback())
    await page.keyboard.press('Enter')
    await page.getByRole('menuitem', { name: 'Delete' }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click()
    await expect(page.getByText('Application deleted')).toBeVisible()
    await expect(sheet).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Office Manager' })).toHaveCount(0)
  })
})

async function chooseDelete(page: Page, sheet: Locator, file: RegExp) {
  await sheet.getByRole('button', { name: file }).click()
  return page.getByRole('alertdialog')
}

test('one letter or resume can be deleted, and the job stays', async ({ page }) => {
  const asked: string[] = []
  let status = 200
  let loads = 0
  const sheet = await openSheet(page, 'hosted_pro', { ...JOB, postingSavedAt: JOB.createdAt }, () => { loads++; return found })
  await page.route('**/api/applications?*', (route) => {
    if (route.request().method() === 'PATCH') return route.fulfill({ json: { stage: 'interviewing', stageChangedAt: JOB.createdAt } })
    if (route.request().method() !== 'DELETE') return route.fallback()
    asked.push(new URL(route.request().url()).search)
    return route.fulfill({ status, json: {} })
  })
  const file = (name: RegExp) => sheet.getByRole('button', { name })
  await file(/^Tailored resume/).click()
  await expect(sheet.getByText('Fernhill Dental')).toBeVisible()

  await sheet.getByRole('button', { name: /^Stage for/ }).click()
  await page.getByRole('menuitemradio', { name: 'Interviewing' }).click()
  await expect(page.getByText('Moved to Interviewing')).toBeVisible()

  await test.step('It asks first and says what stays, and Cancel goes back to the trash button', async () => {
    const dialog = await chooseDelete(page, sheet, /^Delete cover letter, Dec 22/)
    await expect(dialog).toContainText('Delete this cover letter?')
    await expect(dialog).toContainText('The job and its saved posting stay. The extension may still have a copy in the browser you made it in.')
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(file(/^Delete cover letter, Dec 22/)).toBeFocused()
    expect(asked).toEqual([])
  })

  await test.step('A delete that fails says so and keeps the file', async () => {
    status = 500
    const dialog = await chooseDelete(page, sheet, /^Delete cover letter, Dec 22/)
    await dialog.getByRole('button', { name: 'Delete' }).click()
    await expect(dialog.getByRole('alert')).toHaveText("Couldn't delete it. Try again.")
    status = 200
    asked.length = 0
    await dialog.getByRole('button', { name: 'Delete' }).click()
    await expect(page.getByText('Cover letter deleted')).toBeVisible()
    expect(asked).toEqual(['?letter=l2'])
  })

  await test.step('The letter before it takes its place, the open resume stays open, and the keyboard still scrolls', async () => {
    await expect(sheet.getByRole('listitem').filter({ hasText: 'Dec 22, 2026' })).toHaveCount(0)
    await expect(sheet.getByRole('listitem').filter({ hasText: "Can't open this file" })).toContainText('Cover letter')
    await expect(sheet.getByText('Fernhill Dental')).toBeVisible()
    await expect(scrollArea(sheet)).toBeFocused()
    expect(loads).toBe(1)
    await expect(sheet.getByRole('button', { name: /^Stage for/ })).toContainText('Interviewing')
  })

  await test.step('A file that cannot be opened can still be deleted', async () => {
    const dialog = await chooseDelete(page, sheet, /^Delete cover letter, Dec 20/)
    await dialog.getByRole('button', { name: 'Delete' }).click()
    await expect(sheet.getByRole('button', { name: /^Cover letter/ })).toHaveCount(0)
  })

  await test.step('Deleting the last file leaves the posting, and takes the score off the board', async () => {
    const dialog = await chooseDelete(page, sheet, /^Delete tailored resume/)
    await expect(dialog).toContainText('Delete this tailored resume?')
    status = 404
    await dialog.getByRole('button', { name: 'Delete' }).click()
    await expect(page.getByText('This file was already deleted.')).toBeVisible()
    await expect(sheet.getByRole('heading', { name: 'Letters and resumes' })).toHaveCount(0)
    await expect(sheet.getByText(POSTING)).toBeVisible()
    expect(asked.slice(1)).toEqual(['?letter=l1', '?resume=r1'])
    await expect(dialog).toHaveCount(0)
    await expect(scrollArea(sheet)).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(sheet).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Office Manager' })).toBeVisible()
    await expect(page.getByRole('img', { name: /ATS score/ })).toHaveCount(0)
  })

  await test.step('A search answered from before the delete does not bring them back', async () => {
    await page.getByRole('searchbox').fill('office')
    await expect(page.getByText('1 match', { exact: false })).toBeVisible()
    await page.getByRole('button', { name: 'Office Manager' }).click()
    await expect(sheet.getByText(POSTING)).toBeVisible()
    await expect(sheet.getByRole('heading', { name: 'Letters and resumes' })).toHaveCount(0)
  })
})

test('a job left with no files and no posting says how to make one', async ({ page }) => {
  const sheet = await openSheet(page, 'hosted_pro', { ...JOB, coverLetters: [] }, () => ({ json: { application: { ...DETAIL, coverLetters: [] } } }), '/dashboard')
  await page.route('**/api/applications?resume=r1', (route) => route.fulfill({ json: {} }))
  const dialog = await chooseDelete(page, sheet, /^Delete tailored resume/)
  await expect(dialog).toContainText('The job stays.')
  await dialog.getByRole('button', { name: 'Delete' }).click()
  await expect(sheet.getByText('No letters or resumes for this job.')).toBeVisible()
})

test('a long title and job board address wrap on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  const sheet = await openSheet(page, 'hosted_pro', { ...JOB, title: 'Office Manager, Telecommunicationsinfrastructure', url: 'https://harborpineholdings.wd5.myworkdayjobs.com/1', postingSavedAt: JOB.createdAt })
  await expect(sheet.getByRole('link', { name: /myworkdayjobs/ })).toBeVisible()
  expect(await sheet.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
  const [title, menu] = [await sheet.getByRole('heading', { name: /^Office Manager/ }).boundingBox(), await sheet.getByRole('button', { name: 'Actions for Office Manager, Tele' }).boundingBox()]
  expect(title!.x + title!.width).toBeLessThanOrEqual(menu!.x)
})

const scrollArea = (sheet: Locator) => sheet.getByRole('region', { name: 'Files and posting' })
const scrolled = (area: Locator) => area.evaluate((el) => el.scrollTop)
const headerBottom = (sheet: Locator) => scrollArea(sheet).evaluate((el) => el.getBoundingClientRect().top)
const leftToScroll = (area: Locator) => area.evaluate((el) => Math.round(el.scrollHeight - el.clientHeight - el.scrollTop))

for (const [width, height] of [[1280, 720], [320, 568]]) test(`a long posting scrolls under the title and stage at ${width}x${height}`, async ({ page }) => {
  await page.setViewportSize({ width, height })
  const sheet = await openSheet(page, 'hosted_pro', { ...JOB, postingSavedAt: JOB.createdAt })
  const area = scrollArea(sheet)
  await expect(sheet.getByText(POSTING)).toBeAttached()
  expect(await scrolled(area)).toBe(0)

  await test.step('End goes to the last line, and the header stays', async () => {
    await page.keyboard.press('End')
    await expect.poll(() => leftToScroll(area)).toBeLessThanOrEqual(1)
    expect(await scrolled(area)).toBeGreaterThan(500)
    await expect(sheet.getByRole('heading', { name: 'Office Manager' })).toBeInViewport({ ratio: 1 })
    await expect(sheet.getByText('Harbor & Pine ·')).toBeInViewport({ ratio: 1 })
    await expect(sheet.getByRole('button', { name: 'Close' })).toBeInViewport({ ratio: 1 })
  })

  await test.step('The stage menu opens from there without losing the place, and two Tabs later the keyboard scrolls again', async () => {
    const place = await scrolled(area)
    await sheet.getByRole('button', { name: /^Stage for/ }).click()
    await expect(page.getByRole('menuitemradio', { name: 'Interviewing' })).toBeInViewport()
    await page.keyboard.press('Escape')
    await expect(sheet.getByRole('button', { name: /^Stage for/ })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(sheet.getByRole('button', { name: 'Edit', exact: true })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(sheet.getByRole('button', { name: 'Actions for Office Manager' })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(area).toBeFocused()
    expect(await scrolled(area)).toBe(place)
    await page.keyboard.press('Home')
    await expect.poll(() => scrolled(area)).toBe(0)
  })
})

for (const [width, height] of [[1280, 720], [640, 700], [320, 568], [320, 500]]) test(`going back through the files with Shift+Tab never hides one behind a tall header at ${width}x${height}`, async ({ page }) => {
  await page.setViewportSize({ width, height })
  const sheet = await openSheet(page, 'hosted_pro', { ...JOB, title: 'Office Manager and Executive Assistant '.repeat(8), company: 'Harbor & Pine Interiors and Architecture Holdings', url: 'https://harborpineholdings.wd5.myworkdayjobs.com/1', postingSavedAt: JOB.createdAt })
  await expect(sheet.getByText(POSTING)).toBeAttached()
  expect(height - await headerBottom(sheet)).toBeGreaterThanOrEqual(200)
  await sheet.getByRole('button', { name: /^Tailored resume/ }).click()
  await expect(sheet.getByText('Fernhill Dental')).toBeVisible()
  await sheet.getByRole('button', { name: /^Show 1 older/ }).focus()
  for (const name of [/^Delete cover letter/, /^Download cover letter/, /^Cover letter/, /^Delete tailored resume/, /^Download tailored resume/, /^Tailored resume/]) {
    await page.keyboard.press('Shift+Tab')
    const control = sheet.getByRole('button', { name })
    await expect(control).toBeFocused()
    expect(Math.ceil((await control.boundingBox())!.y)).toBeGreaterThanOrEqual(Math.floor(await headerBottom(sheet)))
  }
})

test('on a phone held sideways the title shows first, then scrolls away with the rest', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 })
  const sheet = await openSheet(page, 'hosted_pro', { ...JOB, postingSavedAt: JOB.createdAt })
  await expect(sheet.getByText(POSTING)).toBeAttached()
  await expect(sheet.getByRole('heading', { name: 'Office Manager' })).toBeInViewport({ ratio: 1 })
  await page.keyboard.press('End')
  await expect.poll(() => leftToScroll(sheet)).toBeLessThanOrEqual(1)
  await expect(sheet.getByRole('heading', { name: 'Office Manager' })).not.toBeInViewport()

  await sheet.getByRole('button', { name: /^Tailored resume/ }).focus()
  await page.keyboard.press('Shift+Tab')
  await expect(scrollArea(sheet)).toBeFocused()
  for (const name of ['Actions for Office Manager', /^Edit$/, /^Stage for/]) {
    await page.keyboard.press('Shift+Tab')
    await expect(sheet.getByRole('button', { name })).toBeFocused()
    await expect(sheet.getByRole('button', { name })).toBeInViewport({ ratio: 1 })
  }
})

test("a job whose logo is gone shows the company's first letter", async ({ page }) => {
  await page.route('https://logo.example/**', (route) => route.abort())
  const sheet = await openSheet(page, 'hosted_pro', { ...JOB, logo: 'https://logo.example/gone.svg', postingSavedAt: JOB.createdAt })
  await expect(sheet.getByText('H', { exact: true })).toBeVisible({ timeout: 5000 })
  await expect(sheet.locator('img')).toHaveCount(0)
})

test("cancelling a delete from a dashboard card's menu goes back to that menu", async ({ page }) => {
  const sheet = await openSheet(page, 'hosted_pro', { ...JOB, postingSavedAt: JOB.createdAt }, undefined, '/dashboard')
  await expect(sheet).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(sheet).toHaveCount(0)
  const menu = page.getByRole('button', { name: 'Actions for Office Manager' })
  await menu.click()
  await page.getByRole('menuitem', { name: 'Delete' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click()
  await expect(menu).toBeFocused({ timeout: 5000 })
})
