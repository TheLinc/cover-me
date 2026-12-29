import { expect, test, type Locator, type Page } from '@playwright/test'
import type { Loaded } from '../lib/experience'
import { fakeProAccount, type FakeAccount } from './fixtures/account'
import { fakeExperience } from './fixtures/experience'
import { addSessionCookie } from './fixtures/session'

const PINE = { company: 'Harbor & Pine', title: 'Office Manager' }
const DENTAL = { company: 'Lakeside Dental', title: 'Receptionist' }
const FOOD_BANK = { company: 'Food bank volunteer', title: '', outside: true as const }
const JOBS = [
  { ...PINE, dates: '2019 to 2024', resumeLines: [{ from: [0], lines: ['Ran the front office for 14 staff', 'Ordered supplies', 'Booked travel'] }] },
  { ...DENTAL, dates: '2016 to 2019', resumeLines: [{ from: [0], lines: ['Checked in 60 patients a day'] }] },
]
const resume = (file: string, { name = null as string | null, uploaded = '2026-12-28T15:00:00Z', read = true } = {}) => ({ name, file, uploaded, read })
const PHONE = { width: 390, height: 844 }

let account: FakeAccount
test.beforeEach(async ({ context, baseURL }) => {
  account = await fakeProAccount('2027-01-16T15:00:00Z')
  await addSessionCookie(context, baseURL!)
})
test.afterEach(() => account.close())

const places = (form: Locator) => ({
  tick: (name: string) => form.getByRole('checkbox', { name }),
  did: form.getByLabel('What did you do there?'),
  what: form.getByLabel('What was it?'),
  save: form.getByRole('button', { name: 'Save' }),
})

async function open(page: Page, start: Partial<Loaded> = { jobs: JOBS }) {
  const experience = fakeExperience({ resumes: [resume('resume.pdf')], ...start })
  account.useExperience(experience)
  await page.goto('/dashboard/experience')
  await expect(page.getByRole('heading', { level: 1, name: 'Your experience' })).toBeVisible()
  const list = page.getByRole('region', { name: "What you've done" })
  const dialog = page.getByRole('dialog')
  return {
    experience, list, dialog, ...places(dialog),
    pine: list.getByRole('article', { name: PINE.company }),
    dental: list.getByRole('article', { name: DENTAL.company }),
    foodBank: list.getByRole('article', { name: FOOD_BANK.company }),
    noPlace: list.getByRole('article', { name: 'Not tied to a job yet' }),
    add: page.getByRole('button', { name: 'Add a skill', exact: true }),
    skill: dialog.getByLabel('Skill or task'),
  }
}

test('shows the jobs from the resume before anything is saved', async ({ page }) => {
  await test.step('Both jobs are there, and their resume lines open with nothing to edit', async () => {
    const { pine, dental } = await open(page)
    await expect(pine.getByText('Office Manager · 2019 to 2024')).toBeVisible()
    await expect(pine.getByRole('button')).toHaveText(['Already on your resume3 lines'])
    await expect(dental.getByRole('button')).toHaveText(['Already on your resume1 line'])
    await expect(pine.getByText('Ordered supplies')).toHaveCount(0)
    await pine.getByRole('button').click()
    await expect(pine.getByRole('list', { name: 'Your resume' }).getByRole('listitem')).toHaveText(JOBS[0].resumeLines[0].lines)
    await expect(pine.getByRole('button')).toHaveCount(1)
  })

  await test.step('With no resume, it says to upload one', async () => {
    await open(page, { resumes: [] })
    await expect(page.getByText('Upload your resume in Cover Me on your computer and your jobs show up here.')).toBeVisible()
  })

  await test.step("With a resume we haven't read yet, it says that instead", async () => {
    await open(page, { resumes: [resume('resume.pdf', { read: false })] })
    await expect(page.getByText("We haven't read your resume yet. Your jobs show up here after you tailor your next resume.")).toBeVisible()
    await expect(page.getByText('Upload your resume')).toHaveCount(0)
  })

  await test.step('With a resume that lists no jobs, it says so', async () => {
    await open(page, {})
    await expect(page.getByText("We didn't find any jobs on your resume.")).toBeVisible()
  })

  await test.step('With several, it names the one still to be read', async () => {
    await open(page, { resumes: [resume('office.pdf'), resume('pat.pdf', { name: 'Nursing', read: false })] })
    await expect(page.getByText("We haven't read Nursing (pat.pdf) yet. Its jobs show up here after you tailor a resume with it.")).toBeVisible()
    await expect(page.getByText("We haven't read your resume yet")).toHaveCount(0)
  })
})

test('with several resumes, says which one each line is from', async ({ page }) => {
  const { pine, dental } = await open(page, {
    jobs: [
      { ...PINE, dates: '', resumeLines: [{ from: [0], lines: ['Ran the front office for 14 staff'] }, { from: [1, 2], lines: ['Did the books for 14 staff'] }] },
      { ...DENTAL, dates: '', resumeLines: [{ from: [2], lines: ['Checked in 60 patients a day'] }] },
    ],
    resumes: [resume('pat-office.pdf', { name: 'Office' }), resume('resume.pdf'), resume('resume.pdf', { uploaded: '2026-12-03T15:00:00Z' })],
  })
  await pine.getByRole('button', { name: 'Already on 3 of your resumes 2 lines' }).click()
  const line = (from: string) => pine.getByRole('list', { name: from, exact: true }).getByRole('listitem')
  await expect(line('Office (pat-office.pdf)')).toHaveText(['Ran the front office for 14 staff'])
  await expect(line('resume.pdf (uploaded Dec 28, 2026) and resume.pdf (uploaded Dec 3, 2026)')).toHaveText(['Did the books for 14 staff'])
  await dental.getByRole('button', { name: 'Already on resume.pdf (uploaded Dec 3, 2026) 1 line' }).click()
  await expect(dental.getByText('Checked in 60 patients a day')).toBeVisible()
})

test('adds a skill to a job, edits it and removes it', async ({ page }) => {
  const { pine, dental, dialog, add, skill, tick, did, save } = await open(page)

  await test.step('Add Gusto at Harbor & Pine, with what they did', async () => {
    await add.click()
    await skill.fill('Gusto')
    await expect(did).toHaveCount(0)
    await tick('Harbor & Pine').click()
    await did.fill('Moved payroll from paper')
    await save.click()
    await expect(dialog).toHaveCount(0)
    await expect(page.getByText('Saved Gusto')).toBeVisible()
    await expect(pine.getByText('Moved payroll from paper')).toBeVisible()
    await expect(dental.getByText('Gusto', { exact: true })).toHaveCount(0)
  })

  await test.step("It's still there after a reload", async () => {
    await page.reload()
    await expect(pine.getByText('Moved payroll from paper')).toBeVisible()
  })

  await test.step('Edit the line', async () => {
    const edit = pine.getByRole('button', { name: 'Edit Gusto at Harbor & Pine' })
    await edit.click()
    await expect(dialog.getByRole('heading', { name: 'Edit Gusto' })).toBeVisible()
    await expect(did).toBeFocused()
    await expect(did).toHaveValue('Moved payroll from paper')
    await did.fill('Ran payroll for 14 staff')
    await save.click()
    await expect(pine.getByText('Ran payroll for 14 staff')).toBeVisible()
    await expect(pine.getByText('Moved payroll from paper')).toHaveCount(0)
    await expect(edit).toBeFocused()
  })

  await test.step('Remove it, then undo', async () => {
    await pine.getByRole('button', { name: 'Remove Gusto' }).click()
    await expect(pine.getByText('Gusto', { exact: true })).toHaveCount(0)
    await page.getByRole('listitem').filter({ hasText: 'Removed Gusto' }).getByRole('button', { name: 'Undo' }).click()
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

test('adds a skill used at two jobs in one save', async ({ page }) => {
  const { experience, pine, dental, add, skill, tick, did, save } = await open(page)
  await add.click()
  await skill.fill('Gusto')
  await tick('Harbor & Pine').click()
  await tick('Lakeside Dental').click()
  await did.last().fill('Paid 6 staff')
  await save.click()
  await expect(pine.getByText('Gusto', { exact: true })).toBeVisible()
  await expect(dental.getByText('Paid 6 staff')).toBeVisible()
  expect(experience.saves()).toBe(1)
})

test('adds skills from outside a job, and offers the same place again', async ({ page }) => {
  const { foodBank, list, dialog, add, skill, tick, did, what, save } = await open(page)

  await test.step('Excel at two volunteer places', async () => {
    await add.click()
    await skill.fill('Excel')
    await tick('Outside a job').click()
    await save.click()
    await expect(what).toBeFocused()
    await what.fill(FOOD_BANK.company)
    await did.fill('Built the donation sheet')
    await dialog.getByRole('button', { name: 'Add another' }).click()
    await what.last().fill('School fair')
    await save.click()
    await expect(foodBank.getByText('Outside a job')).toBeVisible()
    await expect(foodBank.getByText('Built the donation sheet')).toBeVisible()
    await expect(list.getByRole('article', { name: 'School fair' }).getByText('Excel', { exact: true })).toBeVisible()
  })

  await test.step('The next skill can pick the food bank from the list', async () => {
    await add.click()
    await skill.fill('Scheduling')
    await tick('Food bank volunteer Outside a job').click()
    await save.click()
    await expect(foodBank.getByText('Scheduling', { exact: true })).toBeVisible()
  })

  await test.step('Removing it takes only that place', async () => {
    await foodBank.getByRole('button', { name: 'Remove Excel' }).click()
    await expect(foodBank.getByText('Excel', { exact: true })).toHaveCount(0)
    await expect(list.getByRole('article', { name: 'School fair' }).getByText('Excel', { exact: true })).toBeVisible()
  })
})

test('a skill needs no place, and can get one later', async ({ page }) => {
  const { add, skill, tick, did, save, pine, noPlace, list } = await open(page)
  await add.click()
  await skill.fill('Salesforce')
  await save.click()
  await noPlace.getByRole('button', { name: /Say where you used it.*Salesforce/ }).click()
  await expect(tick('Harbor & Pine')).toBeFocused()
  await tick('Harbor & Pine').click()
  await did.fill('Kept 200 client records')
  await save.click()
  await expect(pine.getByText('Kept 200 client records')).toBeVisible()
  await expect(noPlace).toHaveCount(0)
  await expect(list.getByRole('heading', { name: "What you've done" })).toBeFocused()
})

test('unticking a job in Edit moves the skill, and keeps it when nothing is ticked', async ({ page }) => {
  const { experience, pine, dental, noPlace, dialog, tick, save } = await open(page, { jobs: JOBS, answers: [{ skill: 'Gusto', have: true, jobs: [{ ...PINE, did: 'Ran payroll' }] }] })
  await pine.getByRole('button', { name: 'Edit Gusto' }).click()
  await tick('Harbor & Pine').click()
  await tick('Lakeside Dental').click()
  await save.click()
  await expect(dental.getByText('Gusto', { exact: true })).toBeVisible()
  await expect(pine.getByText('Gusto', { exact: true })).toHaveCount(0)

  await dental.getByRole('button', { name: 'Edit Gusto' }).click()
  await tick('Lakeside Dental').click()
  await save.click()
  await expect(noPlace.getByText('Gusto', { exact: true })).toBeVisible()

  await noPlace.getByRole('button', { name: 'Say where you used it' }).click()
  await save.click()
  await expect(dialog).toHaveCount(0)
  expect(experience.saves()).toBe(2)
})

test('more than four jobs are one more tap away', async ({ page }) => {
  const jobs = ['Harbor & Pine', 'Lakeside Dental', 'Old Mill', 'Fernwood Labs', 'Bright Hill', 'Elm Street'].map((company) => ({ company, title: 'Clerk', dates: '', resumeLines: [] }))
  const { list, dialog, add, skill, tick, save } = await open(page, { jobs })
  await add.click()
  await skill.fill('Filing')
  await expect(tick('Fernwood Labs')).toBeVisible()
  await expect(tick('Bright Hill')).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Show 2 more jobs' }).click()
  await expect(tick('Bright Hill')).toBeFocused()
  await tick('Elm Street').click()
  await save.click()
  await expect(list.getByRole('article', { name: 'Elm Street' }).getByText('Filing', { exact: true })).toBeVisible()
})

test('an eleventh place is refused before it is sent', async ({ page }) => {
  const at = (i: number) => ({ company: `Employer ${i}`, title: 'Clerk' })
  const { experience, list, dialog, tick, save } = await open(page, {
    jobs: Array.from({ length: 11 }, (_, i) => ({ ...at(i), dates: '', resumeLines: [] })),
    answers: [{ skill: 'Filing', have: true, jobs: Array.from({ length: 10 }, (_, i) => ({ ...at(i), did: '' })) }],
  })
  await list.getByRole('button', { name: 'Edit Filing at Employer 0' }).click()
  await dialog.getByRole('button', { name: 'Show 1 more job' }).click()
  await tick('Employer 10').click()
  await save.click()
  await expect(page.getByText('A skill can have up to 10 places. Untick one.')).toBeVisible()
  expect(experience.saves()).toBe(0)
})

test('a save that fails keeps what they typed', async ({ page }) => {
  const { experience, pine, add, skill, tick, did, save } = await open(page)
  await add.click()
  await skill.fill('Gusto')
  await tick('Harbor & Pine').click()
  await did.fill('Moved payroll from paper')
  experience.failNextSave()
  await save.click()
  await expect(page.getByText("Couldn't save that. Try again.")).toBeVisible()
  await expect(save).toBeFocused()
  experience.failNextSave(409, { error: 'Your list is full', code: 'FULL' })
  await save.click()
  await expect(page.getByText('Your list is full. Remove something first.')).toBeVisible()
  await expect(did).toHaveValue('Moved payroll from paper')
  await save.click()
  await expect(pine.getByText('Moved payroll from paper')).toBeVisible()
})

test('a double click on Save adds it once', async ({ page }) => {
  const { experience, pine, add, skill, tick, save } = await open(page)
  await add.click()
  await skill.fill('Gusto')
  await tick('Harbor & Pine').click()
  await save.dblclick()
  await expect(pine.getByText('Gusto', { exact: true })).toHaveCount(1)
  expect(experience.saves()).toBe(1)
})

test('adding a skill they already have starts from what is saved', async ({ page }) => {
  const { pine, dental, add, skill, tick, did, save } = await open(page, { jobs: JOBS, answers: [{ skill: 'Microsoft Excel', have: true, jobs: [{ ...PINE, did: 'Built the weekly report' }] }] })
  await add.click()
  await skill.fill('excel')
  await expect(tick('Harbor & Pine')).toBeChecked()
  await expect(did).toHaveValue('Built the weekly report')
  await skill.fill('excel macros')
  await expect(tick('Harbor & Pine')).not.toBeChecked()
  await skill.fill('excel')
  await tick('Lakeside Dental').click()
  await save.click()
  await expect(pine.getByText('Built the weekly report')).toBeVisible()
  await expect(dental.getByText('Microsoft Excel', { exact: true })).toBeVisible()
})

test('naming the skill last keeps the new line and shows which saved one it replaces', async ({ page }) => {
  const { pine, dental, dialog, add, skill, tick, did, save } = await open(page, { jobs: JOBS, answers: [{ skill: 'Excel', have: true, jobs: [{ ...PINE, did: 'Built the weekly report' }] }] })
  await add.click()
  await skill.fill('Gusto')
  await tick('Harbor & Pine').click()
  await did.fill('Ran payroll')
  await tick('Lakeside Dental').click()
  await expect(dialog.getByText('This replaces')).toHaveCount(0)
  await skill.fill('Excel')
  await expect(did.first()).toHaveValue('Ran payroll')
  await expect(dialog.getByText('This replaces what you saved before: Built the weekly report')).toBeVisible()
  await save.click()
  await expect(dental.getByText('Excel', { exact: true })).toBeVisible()
  await expect(pine.getByText('Ran payroll')).toBeVisible()
})

test('unticking a job for one skill does not untick it for another', async ({ page }) => {
  const { pine, dental, add, skill, tick, did, save } = await open(page, { jobs: JOBS, answers: [
    { skill: 'Excel', have: true, jobs: [{ ...PINE, did: 'Built the weekly report' }] },
    { skill: 'Gusto', have: true, jobs: [{ ...PINE, did: 'Ran payroll' }] },
  ] })
  await add.click()
  await skill.fill('Excel')
  await tick('Harbor & Pine').click()
  await skill.fill('Gusto')
  await expect(tick('Harbor & Pine')).toBeChecked()
  await expect(did).toHaveValue('Ran payroll')
  await tick('Lakeside Dental').click()
  await save.click()
  await expect(dental.getByText('Gusto', { exact: true })).toBeVisible()
  await expect(pine.getByText('Ran payroll')).toBeVisible()
  await expect(pine.getByText('Built the weekly report')).toBeVisible()
})

test('a line rewritten under a saved skill stays when the skill is renamed', async ({ page }) => {
  const { pine, add, skill, did, save } = await open(page, { jobs: JOBS, answers: [{ skill: 'Excel', have: true, jobs: [{ ...PINE, did: 'Built the weekly report' }] }] })
  await add.click()
  await skill.fill('Excel')
  await did.fill('Wrote the stock macros')
  await skill.fill('Excel macros')
  await expect(did).toHaveValue('Wrote the stock macros')
  await save.click()
  await expect(pine.getByText('Wrote the stock macros')).toBeVisible()
  await expect(pine.getByText('Built the weekly report')).toBeVisible()
})

test('unticking a saved job while adding shows the line it removes', async ({ page }) => {
  const { dialog, add, skill, tick, did } = await open(page, { jobs: JOBS, answers: [{ skill: 'Excel', have: true, jobs: [{ ...PINE, did: 'Built the weekly report' }] }] })
  await add.click()
  await tick('Harbor & Pine').click()
  await did.fill('Wrote the stock macros')
  await skill.fill('Excel')
  await tick('Harbor & Pine').click()
  await expect(dialog.getByText('This removes what you saved before: Built the weekly report')).toBeVisible()
  await tick('Harbor & Pine').click()
  await expect(dialog.getByText('This removes')).toHaveCount(0)
})

test('typing the name of a saved place instead of ticking it keeps its line', async ({ page }) => {
  const { foodBank, dialog, add, skill, tick, what, save } = await open(page, { jobs: JOBS, answers: [{ skill: 'Excel', have: true, jobs: [{ ...FOOD_BANK, did: 'Built the donation sheet' }] }] })
  await add.click()
  await tick('Something else outside a job').click()
  await what.fill(FOOD_BANK.company)
  await skill.fill('Excel')
  await tick(FOOD_BANK.company).click()
  await save.click()
  await expect(dialog).toHaveCount(0)
  await expect(foodBank.getByText('Built the donation sheet')).toBeVisible()
})

test('Remove keeps a skill that another tab gave a job', async ({ page }) => {
  const { experience, pine, list, noPlace } = await open(page, { jobs: JOBS, answers: [{ skill: 'Excel', have: true, jobs: [] }] })
  experience.reply('POST', JSON.stringify({ type: 'answer', skill: 'Excel', have: true, jobs: [{ ...PINE, did: 'Built the weekly report' }] }))
  await noPlace.getByRole('button', { name: 'Remove Excel' }).click()
  await expect(pine.getByText('Built the weekly report')).toBeVisible()
  await expect(list.getByRole('heading', { name: "What you've done" })).toBeFocused()
  await expect(page.getByText('Removed Excel')).toHaveCount(0)
})

test('two places with the same name are not saved over each other', async ({ page }) => {
  const { experience, foodBank, dialog, add, skill, tick, did, what, save } = await open(page)
  await add.click()
  await skill.fill('Excel')
  await tick('Outside a job').click()
  await what.fill(FOOD_BANK.company)
  await did.fill('Built the donation sheet')
  await tick('Outside a job').click()
  await tick('Outside a job').click()
  await expect(did).toHaveValue('Built the donation sheet')
  await dialog.getByRole('button', { name: 'Add another' }).click()
  await what.last().fill('food  bank volunteer')
  await did.last().fill('Kept the rota')
  await save.click()
  await expect(page.getByText('Two places have the same name. Put them in one.')).toBeVisible()
  expect(experience.saves()).toBe(0)
  await what.last().fill('School fair')
  await save.click()
  await expect(foodBank.getByText('Built the donation sheet')).toBeVisible()
})

test('works from the keyboard', async ({ page }) => {
  const { experience, dialog, pine, add, skill, tick } = await open(page)
  await add.focus()
  await page.keyboard.press('Enter')
  await expect(skill).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(add).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(skill).toBeFocused()
  await page.keyboard.type('Gusto')
  await page.keyboard.press('Tab')
  await expect(tick('Harbor & Pine')).toBeFocused()
  await page.keyboard.press('Space')
  await page.keyboard.press('Tab')
  await page.keyboard.type('Moved payroll from paper')
  await page.keyboard.press('Enter')
  await expect(pine.getByText('Moved payroll from paper')).toBeVisible()
  await expect(add).toBeFocused()
  expect(experience.saves()).toBe(1)
})

test('a tap outside the pop-up does not lose what they typed', async ({ page }) => {
  await page.setViewportSize(PHONE)
  const { experience, dialog, add, skill } = await open(page)
  await add.click()
  await skill.fill('Gusto')
  await page.mouse.click(195, 10)
  await expect(skill).toHaveValue('Gusto')
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toHaveCount(0)
  expect(experience.saves()).toBe(0)
})

const asking = (page: Page) => {
  const card = page.getByRole('region', { name: 'Jobs keep asking for this' })
  return {
    card, ...places(card),
    question: (skill: string) => card.getByRole('heading', { name: `Do you have experience with ${skill}?` }),
    yes: card.getByRole('button', { name: 'Yes' }),
    no: card.getByRole('button', { name: 'No', exact: true }),
    all: card.getByRole('heading', { name: "That's all of them. We'll ask when new ones come up." }),
  }
}

test('answers yes and says where', async ({ page }) => {
  const { experience, pine, noPlace } = await open(page, { jobs: JOBS, asked: ['QuickBooks', 'SAP'] })
  const { card, question, yes, tick, did, save } = asking(page)

  await test.step('Yes to QuickBooks saves right away and asks where', async () => {
    await expect(question('QuickBooks')).toBeVisible()
    await expect(card.getByText('1 of 2')).toBeVisible()
    await yes.click()
    await expect(card.getByText('QuickBooks is added')).toBeVisible()
    await expect(card.getByRole('group', { name: 'Where did you use it?' })).toBeVisible()
    await expect(tick('Harbor & Pine')).toBeFocused()
    await expect(noPlace.getByText('QuickBooks', { exact: true })).toBeVisible()
    expect(experience.saves()).toBe(1)
  })

  await test.step('Pick Harbor & Pine and say what they did', async () => {
    await tick('Harbor & Pine').click()
    await did.fill('Ran weekly invoicing for 40 clients')
    await save.click()
    await expect(question('SAP')).toBeFocused()
    await expect(card.getByText('2 of 2')).toBeVisible()
  })

  await test.step("It's under Harbor & Pine, also after a reload", async () => {
    await expect(pine.getByText('Ran weekly invoicing for 40 clients')).toBeVisible()
    await page.reload()
    await expect(pine.getByText('Ran weekly invoicing for 40 clients')).toBeVisible()
    await expect(question('SAP')).toBeVisible()
    await expect(card.getByText('1 of 1')).toBeVisible()
  })
})

for (const how of ['Not now', 'Escape', 'Save']) {
  test(`yes is kept when the follow-up ends with ${how}`, async ({ page }) => {
    const { experience, noPlace } = await open(page, { jobs: JOBS, asked: ['QuickBooks'] })
    const { card, yes, tick, all } = asking(page)
    await yes.click()
    await expect(tick('Harbor & Pine')).toBeFocused()
    if (how === 'Escape') await page.keyboard.press('Escape')
    else await card.getByRole('button', { name: how }).click()
    await expect(all).toBeFocused()
    expect(experience.saves()).toBe(1)
    await page.reload()
    await expect(noPlace.getByText('QuickBooks', { exact: true })).toBeVisible()
    await expect(card).toHaveCount(0)
  })
}

test('the follow-up stays until its save is done', async ({ page }) => {
  const { experience, pine } = await open(page, { jobs: JOBS, asked: ['QuickBooks'] })
  const { yes, tick, did, save } = asking(page)
  await yes.click()
  await tick('Harbor & Pine').click()
  await did.fill('Ran weekly invoicing')
  let release = () => {}
  const held = new Promise<void>((ok) => { release = ok })
  await page.route('**/api/experience', async (route) => { await held; await route.continue() }, { times: 1 })
  experience.failNextSave()
  await save.click()
  await page.keyboard.press('Escape')
  release()
  await expect(page.getByText("Couldn't save that. Try again.")).toBeVisible()
  await expect(did).toHaveValue('Ran weekly invoicing')
  await save.click()
  await expect(pine.getByText('Ran weekly invoicing')).toBeVisible()
})

test('Undo on a no leaves the skill alone if they have added it since', async ({ page }) => {
  const { pine, add, skill, tick, save } = await open(page, { jobs: JOBS, asked: ['SAP'] })
  await asking(page).no.click()
  await add.click()
  await skill.fill('SAP')
  await tick('Harbor & Pine').click()
  await save.click()
  await expect(pine.getByText('SAP', { exact: true })).toBeVisible()
  const undone = page.waitForResponse('**/api/experience')
  await page.getByRole('listitem').filter({ hasText: "We won't ask about SAP again." }).getByRole('button', { name: 'Undo' }).click()
  await undone
  await expect(pine.getByText('SAP', { exact: true })).toBeVisible()
})

test('goes to the next question when the skill is removed with its follow-up open', async ({ page }) => {
  const { noPlace } = await open(page, { jobs: JOBS, asked: ['QuickBooks', 'SAP'] })
  const { question, yes, tick } = asking(page)
  await yes.click()
  await expect(tick('Harbor & Pine')).toBeVisible()
  await noPlace.getByRole('button', { name: 'Remove QuickBooks' }).click()
  await expect(question('SAP')).toBeVisible()
})

test('with no resume, a yes needs no second question', async ({ page }) => {
  await open(page, { asked: ['QuickBooks'], resumes: [] })
  const { yes, all } = asking(page)
  await yes.click()
  await expect(all).toBeVisible()
})

test('no can be undone, and asked again later', async ({ page }) => {
  await open(page, { jobs: JOBS, asked: ['SAP', 'Workday'] })
  const { card, question, no } = asking(page)
  const saidNo = page.getByRole('button', { name: 'You said no to 1 skill' })

  await test.step('No to SAP moves on to Workday', async () => {
    await no.click()
    await expect(question('Workday')).toBeFocused()
    await expect(saidNo).toBeVisible()
  })

  await test.step('Undo brings the question back', async () => {
    await page.getByRole('listitem').filter({ hasText: "We won't ask about SAP again." }).getByRole('button', { name: 'Undo' }).click()
    await expect(question('SAP')).toBeFocused()
    await expect(card.getByText('1 of 2')).toBeVisible()
    await expect(saidNo).toHaveCount(0)
  })

  await test.step('A no is still there after a reload, and Ask again brings the question back', async () => {
    await no.click()
    await expect(saidNo).toBeVisible()
    await page.reload()
    await expect(question('Workday')).toBeVisible()
    await saidNo.click()
    await page.getByRole('button', { name: 'Ask again about SAP' }).click()
    await expect(question('SAP')).toBeFocused()
    await expect(saidNo).toHaveCount(0)
  })
})

test('an answer that fails to save leaves the question there', async ({ page }) => {
  const { experience } = await open(page, { jobs: JOBS, asked: ['SAP'] })
  const { question, no } = asking(page)
  experience.failNextSave()
  await no.click()
  await expect(page.getByText("Couldn't save that. Try again.")).toBeVisible()
  await expect(question('SAP')).toBeVisible()
  await expect(no).toBeFocused()
})

test('long text fits a phone', async ({ page }) => {
  await page.setViewportSize(PHONE)
  const skill = 'W'.repeat(80), did = 'x'.repeat(200)
  const { pine, dialog, save } = await open(page, {
    jobs: [...JOBS, { company: 'C'.repeat(120), title: 'T'.repeat(120), dates: '', resumeLines: [{ from: [0], lines: [did] }] }],
    resumes: [resume('R'.repeat(60), { name: 'N'.repeat(60) }), resume('U'.repeat(60), { read: false })],
    asked: ['Q'.repeat(80)],
    answers: [{ skill, have: true, jobs: [{ ...PINE, did }] }, { skill: 'N'.repeat(80), have: false, jobs: [] }, { skill: 'M'.repeat(80), have: true, jobs: [] }],
  })
  const spill = () => page.evaluate(() => Math.max(document.querySelector('main')!.scrollWidth, document.documentElement.scrollWidth) - document.documentElement.clientWidth)
  await expect(pine.getByText(did)).toBeVisible()
  await page.getByRole('button', { name: /^Already on N/ }).last().click()
  await page.getByRole('button', { name: 'You said no to 1 skill' }).click()
  expect(await spill()).toBeLessThanOrEqual(0)
  await pine.getByRole('button', { name: 'Edit' }).click()
  await expect(save).toBeInViewport()
  expect(await dialog.evaluate((d) => d.scrollWidth - d.clientWidth)).toBeLessThanOrEqual(0)
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await asking(page).yes.click()
  await expect(asking(page).tick('Harbor & Pine')).toBeVisible()
  expect(await spill()).toBeLessThanOrEqual(0)
  await pine.getByRole('button', { name: 'Remove' }).click()
  await expect(page.getByText(`Removed ${skill}`)).toBeVisible()
  expect(await spill()).toBeLessThanOrEqual(0)
})

test("says it couldn't load, with nothing to edit", async ({ page }) => {
  await page.goto('/dashboard/experience')
  await expect(page.getByText("Couldn't load your experience. Refresh to try again.")).toBeVisible()
  await expect(page.getByRole('button', { name: 'Add a skill' })).toHaveCount(0)
})

test('a saved answer is still there after Back', async ({ page }) => {
  await open(page, { jobs: JOBS, asked: ['SAP', 'Excel'] })
  const { question, no } = asking(page)
  await no.click()
  await expect(question('Excel')).toBeVisible()
  await page.getByRole('link', { name: 'Applications' }).click()
  await expect(page).toHaveURL(/\/dashboard\/applications/)
  await page.goBack()
  await expect(question('Excel')).toBeVisible()
  await expect(page.getByRole('button', { name: 'You said no to 1 skill' })).toBeVisible()
})

test('being signed out goes to sign-in without an error first', async ({ page }) => {
  const { add, skill, save } = await open(page)
  await page.route('**/api/experience', (route) => route.fulfill({ status: 401, json: { error: 'Not signed in' } }))
  await page.route('**/auth?next=**', (route) => route.abort('aborted'))
  await add.click()
  await skill.fill('Excel')
  const leaving = page.waitForRequest('**/auth?next=**')
  await save.click()
  await leaving
  await page.waitForTimeout(500)
  expect(await page.getByText("Couldn't save that. Try again.").count()).toBe(0)
})

test('signing in comes back to this page', async ({ page, context }) => {
  await context.clearCookies()
  await page.goto('/dashboard/experience')
  await expect(page).toHaveURL(/\/auth\?next=(\/|%2F)dashboard(\/|%2F)experience/)
})
