import { readFile } from 'node:fs/promises'
import { expect, test, type Download } from '@playwright/test'
import JSZip from 'jszip'
import { fakeProAccount, type FakeAccount } from './fixtures/account'
import { addSessionCookie } from './fixtures/session'

const BULLETS = ['Grew organic sign-ups 48% in 18 months.', 'Lead a team of four marketers.']

let account: FakeAccount
test.beforeEach(async ({ context, baseURL }) => {
  account = await fakeProAccount('2027-01-16T15:00:00Z', {
    id: 'app-e2e', title: 'Marketing Manager', company: 'Harbor & Pine', url: 'https://example.com/jobs/1', createdAt: '2026-12-20T15:00:00Z',
    stage: 'applied', stageChangedAt: null, coverLetters: [],
    tailoredResumes: [{ id: 'resume-e2e', createdAt: '2026-12-20T15:00:00Z', resume: {
      name: 'Alex Rivera', phone: '(312) 555-0142', email: 'alex.rivera@example.com', website: '',
      experience: [{ title: 'Marketing Manager', company: 'Fernwood Labs', location: 'Chicago, IL', dates: 'Mar 2022 - Present', bullets: BULLETS }],
      education: [],
    } }],
  })
  await addSessionCookie(context, baseURL!)
})
test.afterEach(() => account.close())

async function lists(download: Download) {
  const zip = await JSZip.loadAsync(await readFile(await download.path()))
  const [text, numbering] = await Promise.all(['word/document.xml', 'word/numbering.xml'].map((f) => zip.file(f)!.async('string')))
  return { text, numbering, restarts: numbering.split('<w:startOverride').length - 1 }
}

test('bullets in a Cover Me Word file stay bullets when Workday reads them', async ({ page }) => {
  let resume: Awaited<ReturnType<typeof lists>>

  await test.step('A Pro subscriber opens an application and downloads the tailored resume in Word', async () => {
    await page.goto('/dashboard/applications')
    await page.getByRole('button', { name: /Marketing Manager/ }).first().click()
    const file = page.waitForEvent('download')
    await page.getByRole('button', { name: /^Download tailored resume/ }).click()
    await page.getByRole('menuitem', { name: 'Word' }).click()
    resume = await lists(await file)
    for (const b of BULLETS) expect(resume.text).toContain(b)
  })

  await test.step('Its bullets are a bullet list that never restarts at 1, which Workday shows as "1."', async () => {
    expect(resume.numbering).toContain('<w:numFmt w:val="bullet"/>')
    expect(resume.restarts, 'lists that restart at 1').toBe(0)
  })

  await test.step('A visitor downloads the ATS resume template, and its bullets never restart at 1', async () => {
    await page.goto('/guides/ats-resume-template')
    const file = page.waitForEvent('download')
    await page.getByRole('link', { name: 'Download the template (.docx)' }).click()
    const template = await lists(await file)
    expect(template.text).toContain('Start with a verb and end with the result')
    expect(template.restarts, 'lists that restart at 1').toBe(0)
  })

  await test.step('The template guide no longer says Workday shows the bullets as "1."', async () => {
    await expect(page.getByRole('cell', { name: "NVIDIA's careers site" })).toBeVisible()
    expect(await page.locator('main').innerText()).not.toContain('“1.”')
  })
})
