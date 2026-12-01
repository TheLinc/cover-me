// Run from extension/: npx tsx <this file> <dist> <outDir> <before|after>
// Drives the first-run screens of #460 on a built extension and asserts the old
// wording on "before" and the new on "after".
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { Page } from 'playwright'

const [dist, outDir, label] = process.argv.slice(2)
const after = label === 'after'
const e2e = await import(pathToFileURL(resolve('scripts/e2e.ts')).href)
mkdirSync(outDir, { recursive: true })

const session = {
  access_token: 'proof-token', refresh_token: 'proof-refresh',
  expires_at: Math.floor(Date.now() / 1000) + 86400,
  user: { id: '00000000-0000-0000-0000-000000000460', email: 'jordan.reyes@example.com' },
}
const resumeText = 'Jordan Reyes\nOffice Manager\nBrightway Dental, 2019-2025\n- Ran scheduling for 6 dentists\n- Cut supply costs 12%'
const job = { title: 'Office Administrator', company: 'Northfield Clinic', description: 'Run the front office, scheduling and supplies.', url: 'https://example.com/jobs/office-administrator' }
const letter = 'Dear Hiring Manager,\n\nI ran the front office at Brightway Dental for six years, scheduling for six dentists and cutting supply costs by 12%. I would bring the same care to Northfield Clinic.\n\nSincerely,\nJordan Reyes'
const tailored = {
  name: 'Jordan Reyes', phone: '555-0100', email: 'jordan.reyes@example.com', website: '',
  summary: 'Office manager with six years running a busy dental front office.',
  experience: [{ title: 'Office Manager', company: 'Brightway Dental', dates: '2019 - 2025', bullets: ['Ran scheduling for 6 dentists', 'Cut supply costs 12%'] }],
  education: [], skills: 'Scheduling, Billing, Inventory', atsScore: 78, atsScoreBefore: 61, atsGaps: ['Medical billing'],
}
const now = new Date().toISOString()

const { ctx, popupUrl } = await e2e.launchExtension({ dist, headless: true })
const welcomeUrl = popupUrl.replace('popup/index.html', 'welcome/index.html')
const page: Page = ctx.pages()[0] ?? await ctx.newPage()
const failures: string[] = []
const check = (ok: boolean, what: string) => { if (!ok) failures.push(what); console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`) }
const shot = (n: string) => page.screenshot({ path: `${outDir}/${label}-${n}.png`, fullPage: true })
const text = () => page.locator('body').innerText()
const reset = (data: Record<string, unknown>) => page.evaluate(async (d) => { await chrome.storage.local.clear(); await chrome.storage.local.set(d) }, data)
const stored = (key: string) => page.evaluate(async (k) => ((await chrome.storage.local.get(k))[k] as unknown[] | undefined)?.length ?? 0, key)

// 1. Fresh install: welcome tab, step 1 and step 3.
await page.setViewportSize({ width: 1280, height: 900 })
await page.goto(welcomeUrl)
await reset({})
await page.reload()
await page.getByRole('heading', { level: 2 }).first().waitFor()
const step1 = await page.getByRole('heading', { level: 2 }).first().innerText()
check(after ? step1.startsWith('Create a free account') && !step1.includes('API key') : step1.includes('add your own API key'), `step 1 title: "${step1.split('\n')[0]}"`)
const intro = await page.locator('.hint-intro').innerText()
check(after ? intro === 'Free: 10 letters or resumes to start, then 5 a week.' : intro.includes('10 generations'), `plan line: "${intro}"`)
check(await page.getByRole('button', { name: /I have an API key/ }).isVisible(), '"I have an API key" link is there')
check((await page.locator('.welcome-glyph').count()) === (after ? 2 : 0), 'pinning sentence icons')
await shot('1-welcome-fresh')
await page.getByRole('button', { name: /I have an API key/ }).click()
check(await page.getByText('API Key', { exact: true }).isVisible(), '"I have an API key" opens the own-key form')

// 2. Sign in while the welcome tab stays open, with no resume anywhere: the upload area.
await reset({})
await page.reload()
await page.getByRole('heading', { level: 2 }).first().waitFor()
await page.evaluate((s) => chrome.storage.local.set({ session: s }), session)
await page.locator('.welcome-reveal[data-open="true"] .upload-area').waitFor()
await page.waitForTimeout(300)
const privacy = await page.locator('.upload-privacy').count() ? await page.locator('.upload-privacy').innerText() : ''
check(after ? privacy === 'Stored encrypted in your account and used to write your letters and resumes. Privacy policy' : privacy === '', `account resume line: "${privacy}"`)
await page.locator('.upload-area').screenshot({ path: `${outDir}/${label}-2-upload-account.png` })

// 3. Own key, no resume yet.
await page.evaluate(() => chrome.storage.local.clear())
await e2e.seedOwnKey(page, { provider: 'claude', apiKey: 'sk-ant-proof-not-a-real-key', resumeText })
await page.evaluate(() => chrome.storage.local.remove('resume'))
await page.reload()
await page.locator('.upload-area').waitFor()
const byok = await page.locator('.upload-privacy').count() ? await page.locator('.upload-privacy').innerText() : ''
check(after ? byok === 'Stays on this device and goes only to the AI company whose key you use. Privacy policy' : byok === '', `own-key resume line: "${byok}"`)
await page.locator('.upload-area').screenshot({ path: `${outDir}/${label}-3-upload-own-key.png` })

// 4. Signed in, resume read, nothing tailored yet.
await reset({ session, resume: { text: resumeText, filename: 'jordan-reyes-resume.pdf', updatedAt: now, readerVersion: 2 } })
await page.reload()
await page.getByText('jordan-reyes-resume.pdf').waitFor()
await page.waitForTimeout(300)
check(after ? !(await text()).includes('Tailored resumes use') : (await text()).includes('Tailored resumes use'), 'layout choice before the first tailored resume')
await shot('4-welcome-resume-read')

// 5. A finished letter in the popup.
const letterEntry = { id: 'letter-460', job, letter, createdAt: now }
await page.setViewportSize({ width: 380, height: 600 })
await page.goto(popupUrl)
await reset({ session, pageReadAgreed: true, resume: { text: resumeText, filename: 'jordan-reyes-resume.pdf', updatedAt: now, readerVersion: 2 }, history: [letterEntry], generatePage: { state: 'done', letter, job, createdAt: now, inputMode: 'auto' } })
await page.reload()
await page.getByRole('button', { name: 'Copy' }).waitFor()
const letterBtn = page.getByRole('button', { name: after ? 'Write another' : 'New', exact: true })
check(await letterBtn.isVisible(), `letter button reads "${after ? 'Write another' : 'New'}"`)
check(after ? await page.getByText('Saved in History').isVisible() : !(await text()).includes('Saved in History'), 'letter "Saved in History" note')
await page.screenshot({ path: `${outDir}/${label}-5-letter-result.png` })
if (after) {
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await page.locator('.letter-textarea').fill(letter + ' P.S. Available from January.')
  check(!(await page.getByText('Saved in History').isVisible()), 'no "Saved in History" once the letter is edited here')
  await page.getByRole('button', { name: 'Done', exact: true }).last().click()
}
await letterBtn.click()
await page.getByRole('button', { name: 'Generate Cover Letter' }).waitFor()
check(await stored('history') === 1, 'History still holds the letter after the button')

// 6. A finished tailored resume in the popup.
const tailoredEntry = { id: 'tailored-460', job, resume: tailored, createdAt: now }
await reset({ session, pageReadAgreed: true, resume: { text: resumeText, filename: 'jordan-reyes-resume.pdf', updatedAt: now, readerVersion: 2 }, tailoredHistory: [tailoredEntry], generatePage: { state: 'idle', inputMode: 'auto', tailorState: 'done', tailoredResume: tailored, tailoredJob: job, tailoredEntryId: 'tailored-460' } })
await page.reload()
await page.getByText('Job match').waitFor()
const tailorBtn = page.getByRole('button', { name: after ? 'Tailor another' : 'New', exact: true })
check(await tailorBtn.isVisible(), `tailored button reads "${after ? 'Tailor another' : 'New'}"`)
check(await page.locator('.template-bar').isVisible(), 'Template row on the tailored result')
await page.screenshot({ path: `${outDir}/${label}-6-tailored-result.png` })
await tailorBtn.click()
await page.getByRole('button', { name: /Tailor Resume/ }).waitFor()
check(await stored('tailoredHistory') === 1, 'History still holds the tailored resume after the button')

// 7. Resume tab once a tailored resume exists: the choice is back.
await page.getByRole('button', { name: 'Resume' }).first().click()
await page.getByText('Tailored resumes use').waitFor()
check(true, 'layout choice shows on the Resume tab after a tailored resume')
await page.screenshot({ path: `${outDir}/${label}-7-resume-tab-after-tailor.png`, fullPage: true })

await ctx.close()
if (failures.length) { console.error(`\n${failures.length} check(s) failed`); process.exit(1) }
console.log(`\nall checks passed (${label})`)
