import { expect, test, type Page } from '@playwright/test'
import type { Loaded } from '../lib/experience'
import { fakeProAccount, type FakeAccount } from './fixtures/account'
import { fakeExperience } from './fixtures/experience'
import { addSessionCookie } from './fixtures/session'

const PINE = { company: 'Harbor & Pine', title: 'Office Manager' }
const DENTAL = { company: 'Lakeside Dental', title: 'Receptionist' }
const JOBS = [
  { ...PINE, dates: '2019 to 2024', resumeLines: [{ from: [0], lines: ['Ran the front office for 14 staff', 'Ordered supplies', 'Booked travel', 'Kept the vendor list', 'Trained two assistants'] }] },
  { ...DENTAL, dates: '2016 to 2019', resumeLines: [{ from: [0], lines: ['Checked in 60 patients a day'] }] },
]
const resume = (name: string, uploaded = '2026-12-28T15:00:00Z', read = true) => ({ name, uploaded, read })
const PHONE = { width: 390, height: 844 }

let account: FakeAccount
test.beforeEach(async ({ context, baseURL }) => {
  account = await fakeProAccount('2027-01-16T15:00:00Z')
  await addSessionCookie(context, baseURL!)
})
test.afterEach(() => account.close())

async function open(page: Page, start: Partial<Loaded> = { jobs: JOBS }) {
  const experience = fakeExperience({ resumes: [resume('resume.pdf')], ...start })
  account.useExperience(experience)
  await page.goto('/dashboard/experience')
  await expect(page.getByRole('heading', { level: 1, name: 'Your experience' })).toBeVisible()
  const knows = page.getByRole('region', { name: 'What Cover Me knows' })
  const form = page.getByRole('form', { name: 'Add a skill or task' })
  return {
    experience, knows, form,
    pine: knows.getByRole('article', { name: PINE.company }),
    dental: knows.getByRole('article', { name: DENTAL.company }),
    add: knows.getByRole('button', { name: 'Add a skill or task', exact: true }),
    did: form.getByLabel('What did you do there?'),
    button: (name: string) => form.getByRole('button', { name, exact: true }),
    async name(skill: string) {
      await form.getByLabel('What skill or task?').fill(skill)
      await form.getByRole('button', { name: 'Next' }).click()
    },
  }
}

test('shows the jobs from the resume before anything is saved', async ({ page }) => {
  await test.step('Both jobs are there, with their lines from the resume and nothing to edit', async () => {
    const { pine, dental } = await open(page)
    await expect(pine.getByRole('heading', { name: 'Harbor & Pine · Office Manager' })).toBeVisible()
    const lines = pine.getByRole('list', { name: 'From your resume' }).getByRole('listitem')
    await expect(lines).toHaveText(['Ran the front office for 14 staff', 'Ordered supplies', 'Booked travel'])
    await expect(dental.getByRole('list', { name: 'From your resume' }).getByRole('listitem')).toHaveText(['Checked in 60 patients a day'])
    await expect(dental.getByRole('button')).toHaveText(['Add a skill or task at Lakeside Dental'])
    await pine.getByRole('button', { name: 'Show 2 more' }).click()
    await expect(lines).toHaveCount(5)
    await expect(lines.nth(3)).toBeFocused()
    await expect(pine.getByRole('button', { name: 'Show' })).toHaveCount(0)
  })

  await test.step('With no resume, it says to upload one', async () => {
    await open(page, { resumes: [] })
    await expect(page.getByText('Upload your resume in Cover Me on your computer and your jobs show up here.')).toBeVisible()
  })

  await test.step("With a resume we haven't read yet, it says that instead", async () => {
    await open(page, { resumes: [resume('resume.pdf', undefined, false)] })
    await expect(page.getByText("We haven't read your resume yet. Your jobs show up here after you tailor your next resume.")).toBeVisible()
    await expect(page.getByText('Upload your resume')).toHaveCount(0)
  })

  await test.step('With a resume that lists no jobs, it says so', async () => {
    await open(page, {})
    await expect(page.getByText("We didn't find any jobs on your resume.")).toBeVisible()
  })

  await test.step('With several, it names the one still to be read', async () => {
    await open(page, { resumes: [resume('Office'), resume('Nursing', undefined, false)] })
    await expect(page.getByText("We haven't read Nursing yet. Its jobs show up here after you tailor a resume with it.")).toBeVisible()
    await expect(page.getByText("We haven't read your resume yet")).toHaveCount(0)
  })
})

test('with several resumes, says which one each line is from', async ({ page }) => {
  const jobs = [
    { ...PINE, dates: '2019 to 2024', resumeLines: [{ from: [0], lines: ['Ran the front office for 14 staff'] }, { from: [1, 2], lines: ['Did the books for 14 staff'] }] },
    { ...DENTAL, dates: '2016 to 2019', resumeLines: [{ from: [2], lines: ['Checked in 60 patients a day'] }] },
  ]
  const { knows, pine, dental } = await open(page, {
    jobs,
    resumes: [resume('Office'), resume('resume.pdf'), resume('resume.pdf', '2026-12-03T15:00:00Z'), resume('Nursing', undefined, false)],
  })
  const line = (job: typeof pine, from: string) => job.getByRole('list', { name: from, exact: true }).getByRole('listitem')
  await expect(line(pine, 'From Office')).toHaveText(['Ran the front office for 14 staff'])
  await expect(line(pine, 'From resume.pdf (uploaded Dec 28, 2026) and resume.pdf (uploaded Dec 3, 2026)')).toHaveText(['Did the books for 14 staff'])
  await expect(line(dental, 'From resume.pdf (uploaded Dec 3, 2026)')).toHaveText(['Checked in 60 patients a day'])
  await expect(knows.getByText("We haven't read Nursing yet. Its jobs show up here after you tailor a resume with it.")).toBeVisible()
  await expect(knows.getByText("We haven't read")).toHaveCount(1)
})

test('adds a skill to a job, edits it and removes it', async ({ page }) => {
  const { pine, dental, add, name, did, button } = await open(page)

  await test.step('Add Gusto at Harbor & Pine, with what they did', async () => {
    await add.click()
    await name('Gusto')
    await button('Harbor & Pine').click()
    await did.fill('Moved payroll from paper')
    await button('Save').click()
    await expect(pine.getByText('Moved payroll from paper')).toBeVisible()
    await expect(dental.getByText('Gusto', { exact: true })).toHaveCount(0)
  })

  await test.step("It's still there after a reload", async () => {
    await page.reload()
    await expect(pine.getByText('Moved payroll from paper')).toBeVisible()
  })

  await test.step('Edit the line', async () => {
    await pine.getByRole('button', { name: 'Edit Gusto' }).click()
    const line = pine.getByLabel('What did you do there?')
    await expect(line).toHaveValue('Moved payroll from paper')
    await expect(pine.getByRole('button', { name: 'Skip' })).toHaveCount(0)
    await line.fill('Ran payroll for 14 staff')
    await pine.getByRole('button', { name: 'Save' }).click()
    await expect(pine.getByText('Ran payroll for 14 staff')).toBeVisible()
    await expect(pine.getByText('Moved payroll from paper')).toHaveCount(0)
  })

  await test.step('Remove it, then undo', async () => {
    await pine.getByRole('button', { name: 'Remove Gusto' }).click()
    await expect(page.getByText('Removed Gusto')).toBeVisible()
    await expect(pine.getByText('Gusto', { exact: true })).toHaveCount(0)
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(pine.getByText('Ran payroll for 14 staff')).toBeVisible()
  })

  await test.step('Remove it for good', async () => {
    await pine.getByRole('button', { name: 'Remove Gusto' }).click()
    await expect(pine.getByText('Gusto', { exact: true })).toHaveCount(0)
    await page.reload()
    await expect(pine).toBeVisible()
    await expect(pine.getByText('Gusto', { exact: true })).toHaveCount(0)
  })
})

test('gives one skill a second job', async ({ page }) => {
  const { pine, dental, form } = await open(page, { jobs: JOBS, answers: [{ skill: 'Gusto', have: true, jobs: [{ ...PINE, did: '' }] }] })
  await dental.getByRole('button', { name: 'Add a skill or task' }).click()
  await form.getByLabel('What skill or task?').fill('gusto')
  await form.getByRole('button', { name: 'Next' }).click()
  await form.getByRole('button', { name: 'Skip' }).click()
  await expect(dental.getByText('Gusto', { exact: true })).toBeVisible()
  await expect(pine.getByText('Gusto', { exact: true })).toBeVisible()
})

test('a skill with no job can get one later', async ({ page }) => {
  const { knows, add, name, button, pine } = await open(page)
  const noJob = knows.getByRole('article', { name: 'No job given' })
  await add.click()
  await name('Salesforce')
  await button('Somewhere else').click()
  await expect(noJob.getByRole('paragraph').filter({ hasText: 'Salesforce' })).toBeVisible()
  await noJob.getByRole('button', { name: 'Edit Salesforce' }).click()
  await noJob.getByRole('button', { name: 'Harbor & Pine' }).click()
  await noJob.getByRole('button', { name: 'Skip' }).click()
  await expect(pine.getByText('Salesforce', { exact: true })).toBeVisible()
  await expect(noJob).toHaveCount(0)
})

test('more than four jobs are one more tap away', async ({ page }) => {
  const jobs = ['Harbor & Pine', 'Lakeside Dental', 'Old Mill', 'Fernwood Labs', 'Bright Hill', 'Elm Street'].map((company) => ({ company, title: 'Clerk', dates: '', resumeLines: [] }))
  const { add, name, button, knows } = await open(page, { jobs })
  await add.click()
  await name('Filing')
  await expect(button('Fernwood Labs')).toBeVisible()
  await expect(button('Bright Hill')).toHaveCount(0)
  await button('More').click()
  await expect(button('Bright Hill')).toBeFocused()
  await button('Elm Street').click()
  await button('Skip').click()
  await expect(knows.getByRole('article', { name: 'Elm Street' }).getByText('Filing', { exact: true })).toBeVisible()
})

test('a save that fails keeps what they typed', async ({ page }) => {
  const { experience, pine, add, name, did, button } = await open(page)
  await add.click()
  await name('Gusto')
  await button('Harbor & Pine').click()
  await did.fill('Moved payroll from paper')
  experience.failNextSave()
  await button('Save').click()
  await expect(page.getByText("Couldn't save that. Try again.")).toBeVisible()
  await expect(did).toHaveValue('Moved payroll from paper')
  await expect(did).toBeFocused()
  await expect(pine.getByText('Gusto', { exact: true })).toHaveCount(0)
  await button('Save').click()
  await expect(pine.getByText('Moved payroll from paper')).toBeVisible()
})

test('a full list says to remove something first', async ({ page }) => {
  const { experience, add, name, did, button } = await open(page)
  await add.click()
  await name('Gusto')
  await button('Harbor & Pine').click()
  await did.fill('Moved payroll from paper')
  experience.failNextSave(409, { error: 'Your list is full', code: 'FULL' })
  await button('Save').click()
  await expect(page.getByText('Your list is full. Remove something first.')).toBeVisible()
  await expect(did).toHaveValue('Moved payroll from paper')
})

test('a double click on Save adds it once', async ({ page }) => {
  const { experience, pine, add, name, did, button } = await open(page)
  await add.click()
  await name('Gusto')
  await button('Harbor & Pine').click()
  await did.fill('Moved payroll from paper')
  await button('Save').dblclick()
  await expect(pine.getByText('Moved payroll from paper')).toHaveCount(1)
  expect(experience.saves()).toBe(1)
})

test('adding the same skill and job again keeps the saved line', async ({ page }) => {
  const { add, name, did, button } = await open(page, { jobs: JOBS, answers: [{ skill: 'Microsoft Excel', have: true, jobs: [{ ...PINE, did: 'Built the weekly report' }] }] })
  await add.click()
  await name('excel')
  await button('Harbor & Pine').click()
  await expect(did).toHaveValue('Built the weekly report')
  await expect(button('Skip')).toHaveCount(0)
  await button('Back').click()
  await button('Lakeside Dental').click()
  await expect(did).toHaveValue('')
  await expect(button('Skip')).toBeVisible()
})

test('Back keeps a rewritten line, but never puts it over another saved one', async ({ page }) => {
  const { add, name, did, button } = await open(page, { jobs: JOBS, answers: [{ skill: 'Gusto', have: true, jobs: [{ ...PINE, did: 'Ran payroll for 14 staff' }] }] })
  await add.click()
  await name('Gusto')
  await button('Harbor & Pine').click()
  await did.fill('Moved payroll from paper')
  await button('Back').click()
  await button('Harbor & Pine').click()
  await expect(did).toHaveValue('Moved payroll from paper')
  await button('Back').click()
  await button('Lakeside Dental').click()
  await expect(did).toHaveValue('Moved payroll from paper')
  await button('Back').click()
  await button('Harbor & Pine').click()
  await expect(did).toHaveValue('Ran payroll for 14 staff')
})

test('Back and Cancel work on a phone', async ({ page }) => {
  await page.setViewportSize(PHONE)
  const { experience, form, add, name, did, button } = await open(page)
  await add.click()
  await expect(button('Back')).toHaveCount(0)
  await name('Gusto')
  await button('Harbor & Pine').click()
  await did.fill('Moved payroll from paper')
  await button('Back').click()
  await button('Lakeside Dental').click()
  await expect(did).toHaveValue('Moved payroll from paper')
  await button('Cancel').click()
  await expect(form).toHaveCount(0)
  expect(experience.saves()).toBe(0)
})

test('works from the keyboard', async ({ page }) => {
  const { experience, form, pine, add } = await open(page)
  await add.focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Escape')
  await expect(form).toHaveCount(0)
  await expect(add).toBeFocused()
  await page.keyboard.press('Enter')
  await page.keyboard.type('Gusto')
  await page.keyboard.press('Enter')
  await expect(form.getByRole('button', { name: 'Harbor & Pine' })).toBeFocused()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Enter')
  await page.keyboard.type('Moved payroll from paper')
  await page.keyboard.press('Enter')
  await expect(pine.getByText('Moved payroll from paper')).toBeVisible()
  await expect(add).toBeFocused()
  expect(experience.saves()).toBe(1)
})

const asking = (page: Page) => {
  const section = page.getByRole('region', { name: 'Jobs keep asking for these' })
  const about = (skill: string) => section.getByRole('listitem').filter({ hasText: skill })
  return { section, about, question: (skill: string) => about(skill).getByText(`Do you have experience with ${skill}?`) }
}

test('answers yes and says where', async ({ page }) => {
  const { experience, pine } = await open(page, { jobs: JOBS, asked: ['QuickBooks', 'SAP'] })
  const { about, question } = asking(page)
  const quickbooks = about('QuickBooks')

  await test.step('Yes to QuickBooks saves right away and asks which job', async () => {
    await expect(question('QuickBooks')).toBeVisible()
    await quickbooks.getByRole('button', { name: 'Yes' }).click()
    await expect(quickbooks.getByText('Which job was this at?')).toBeVisible()
    expect(experience.saves()).toBe(1)
  })

  await test.step('Pick Harbor & Pine and say what they did', async () => {
    await quickbooks.getByRole('button', { name: 'Harbor & Pine' }).click()
    await quickbooks.getByLabel('What did you do there?').fill('Ran weekly invoicing for 40 clients')
    const sent = page.waitForRequest('**/api/experience')
    await quickbooks.getByRole('button', { name: 'Save' }).click()
    expect((await sent).postDataJSON().job).toEqual({ company: 'Harbor & Pine', title: 'Office Manager', did: 'Ran weekly invoicing for 40 clients' })
    await expect(quickbooks.getByText("Saved. We'll use it when a job asks for QuickBooks.")).toBeVisible()
    await expect(question('QuickBooks')).toHaveCount(0)
    await expect(question('SAP')).toBeVisible()
  })

  await test.step("It's under Harbor & Pine, also after a reload", async () => {
    await expect(pine.getByText('Ran weekly invoicing for 40 clients')).toBeVisible()
    await page.reload()
    await expect(pine.getByText('Ran weekly invoicing for 40 clients')).toBeVisible()
    await expect(about('QuickBooks')).toHaveCount(0)
  })
})

for (const how of ['Not now', 'Escape', 'Somewhere else']) {
  test(`yes is kept when the follow-up ends with ${how}`, async ({ page }) => {
    const { experience, knows } = await open(page, { jobs: JOBS, asked: ['QuickBooks'] })
    const { section, about } = asking(page)
    const quickbooks = about('QuickBooks')
    await quickbooks.getByRole('button', { name: 'Yes' }).click()
    if (how === 'Escape') {
      await expect(quickbooks.getByRole('button', { name: 'Harbor & Pine' })).toBeFocused()
      await page.keyboard.press('Escape')
    } else {
      await quickbooks.getByRole('button', { name: how }).click()
    }
    await expect(quickbooks.getByText("Saved. We'll use it when a job asks for QuickBooks.")).toBeVisible()
    await expect(section.getByText("That's all of them. We'll ask when new ones come up.")).toBeVisible()
    expect(experience.saves()).toBe(1)
    await page.reload()
    await expect(knows.getByRole('article', { name: 'No job given' }).getByRole('button', { name: 'Remove QuickBooks' })).toBeVisible()
    await expect(section).toHaveCount(0)
  })
}

test('says that was all of them when a skill is removed with its question open', async ({ page }) => {
  const { knows } = await open(page, { jobs: JOBS, asked: ['QuickBooks', 'SAP'] })
  const { section, about } = asking(page)
  await about('QuickBooks').getByRole('button', { name: 'Yes' }).click()
  await expect(about('QuickBooks').getByText('Which job was this at?')).toBeVisible()
  await knows.getByRole('button', { name: 'Remove QuickBooks' }).click()
  await expect(about('QuickBooks')).toHaveCount(0)
  await about('SAP').getByRole('button', { name: 'No to SAP' }).click()
  await expect(section.getByText("That's all of them. We'll ask when new ones come up.")).toBeVisible()
})

test('with no resume, a yes needs no second question', async ({ page }) => {
  await open(page, { asked: ['QuickBooks'], resumes: [] })
  const { about } = asking(page)
  await about('QuickBooks').getByRole('button', { name: 'Yes' }).click()
  await expect(about('QuickBooks').getByText("Saved. We'll use it when a job asks for QuickBooks.")).toBeVisible()
  await expect(page.getByText('Which job was this at?')).toHaveCount(0)
})

test('no can be undone, and asked again later', async ({ page }) => {
  await open(page, { jobs: JOBS, asked: ['QuickBooks', 'SAP', 'Workday'] })
  const { section, about, question } = asking(page)
  const notAsking = page.getByRole('region', { name: 'Not asking about' })

  await test.step("No to SAP: it won't be asked about again", async () => {
    await about('SAP').getByRole('button', { name: 'No to SAP' }).click()
    await expect(about('SAP').getByText("We won't ask about SAP again.")).toBeVisible()
    await expect(notAsking.getByRole('button', { name: 'Ask again about SAP' })).toBeVisible()
  })

  await test.step('Undo brings the question back in the same place', async () => {
    await about('SAP').getByRole('button', { name: 'Undo' }).click()
    await expect(question('SAP')).toBeVisible()
    await expect(section.getByRole('listitem').nth(1)).toContainText('SAP')
    await expect(notAsking).toHaveCount(0)
  })

  await test.step('A no is still there after a reload, and Ask again brings the question back', async () => {
    await about('SAP').getByRole('button', { name: 'No to SAP' }).click()
    await expect(notAsking).toBeVisible()
    await page.reload()
    await expect(question('QuickBooks')).toBeVisible()
    await expect(about('SAP')).toHaveCount(0)
    await notAsking.getByRole('button', { name: 'Ask again about SAP' }).click()
    await expect(question('SAP')).toBeVisible()
    await expect(about('SAP')).toBeFocused()
    await expect(notAsking).toHaveCount(0)
  })
})

test('an answer that fails to save leaves the question there', async ({ page }) => {
  const { experience } = await open(page, { jobs: JOBS, asked: ['SAP'] })
  const { about, question } = asking(page)
  experience.failNextSave()
  await about('SAP').getByRole('button', { name: 'No to SAP' }).click()
  await expect(page.getByText("Couldn't save that. Try again.")).toBeVisible()
  await expect(question('SAP')).toBeVisible()
  await expect(about('SAP').getByRole('button', { name: 'Yes' })).toBeEnabled()
})

test('shows five, then the rest', async ({ page }) => {
  await open(page, { jobs: JOBS, asked: ['Excel', 'SAP', 'Workday', 'Gusto', 'Tableau', 'Mentoring', 'Payroll', 'Filing'] })
  const { section } = asking(page)
  await expect(section.getByRole('listitem')).toHaveCount(5)
  await section.getByRole('button', { name: 'Show 3 more' }).click()
  await expect(section.getByRole('listitem')).toHaveCount(8)
  await expect(section.getByRole('listitem').nth(5)).toBeFocused()
  await expect(section.getByRole('button', { name: /more/ })).toHaveCount(0)
})

test('long text fits a phone', async ({ page }) => {
  await page.setViewportSize(PHONE)
  const skill = 'W'.repeat(80), did = 'x'.repeat(200)
  const { pine } = await open(page, {
    jobs: [...JOBS, { company: 'C'.repeat(120), title: 'T'.repeat(120), dates: '', resumeLines: [{ from: [0], lines: [did] }] }],
    resumes: [resume('R'.repeat(60)), resume('U'.repeat(60), undefined, false)],
    asked: ['Q'.repeat(80)],
    answers: [{ skill, have: true, jobs: [{ ...PINE, did }] }, { skill: 'N'.repeat(80), have: false, jobs: [] }, { skill: 'M'.repeat(80), have: true, jobs: [] }],
  })
  const spill = () => page.evaluate(() => document.querySelector('main')!.scrollWidth - document.documentElement.clientWidth)
  await expect(pine.getByText(did)).toBeVisible()
  expect(await spill()).toBeLessThanOrEqual(0)
  await page.getByRole('listitem').filter({ hasText: 'QQQ' }).getByRole('button', { name: 'Yes' }).click()
  await expect(page.getByText('Which job was this at?')).toBeVisible()
  expect(await spill()).toBeLessThanOrEqual(0)
  await pine.getByRole('button', { name: 'Remove' }).click()
  await expect(page.getByText(`Removed ${skill}`)).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
})

test("says it couldn't load, with nothing to edit", async ({ page }) => {
  await page.goto('/dashboard/experience')
  await expect(page.getByText("Couldn't load your experience. Refresh to try again.")).toBeVisible()
  await expect(page.getByRole('button', { name: 'Add a skill or task' })).toHaveCount(0)
})

test('a saved answer is still there after Back', async ({ page }) => {
  await open(page, { jobs: JOBS, asked: ['SAP', 'Excel'] })
  const { about, question } = asking(page)
  await about('SAP').getByRole('button', { name: 'No to SAP' }).click()
  await expect(about('SAP').getByText("We won't ask about SAP again.")).toBeVisible()
  await page.getByRole('link', { name: 'Applications' }).click()
  await expect(page).toHaveURL(/\/dashboard\/applications/)
  await page.goBack()
  await expect(question('Excel')).toBeVisible()
  await expect(question('SAP')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Ask again about SAP' })).toBeVisible()
})

test('being signed out goes to sign-in without an error first', async ({ page }) => {
  const { add, form, name, button, did } = await open(page)
  await page.route('**/api/experience', (route) => route.fulfill({ status: 401, json: { error: 'Not signed in' } }))
  await page.route('**/auth?next=**', (route) => route.abort('aborted'))
  await add.click()
  await name('Excel')
  await button('Harbor & Pine').click()
  await did.fill('Built the weekly schedule')
  const leaving = page.waitForRequest('**/auth?next=**')
  await form.getByRole('button', { name: 'Save' }).click()
  await leaving
  await page.waitForTimeout(500)
  expect(await page.getByText("Couldn't save that. Try again.").count()).toBe(0)
})

test('signing in comes back to this page', async ({ page, context }) => {
  await context.clearCookies()
  await page.goto('/dashboard/experience')
  await expect(page).toHaveURL(/\/auth\?next=(\/|%2F)dashboard(\/|%2F)experience/)
})
