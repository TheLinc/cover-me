// Every state of the What changed card (#461), from a seeded result. Run from extension/:
//   node_modules/.bin/tsx ui-461.mts <out dir>
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const out = resolve(process.argv[2])
mkdirSync(out, { recursive: true })
const { launchExtension, seedOwnKey } = await import(pathToFileURL(resolve('scripts/e2e.ts')).href)

const at1 = 'Payroll Coordinator, Northwind Traders'
const at2 = 'Office Assistant, Contoso Dental'
const changes = {
  reworded: 4, movedUp: 2, unchanged: 3, trimmed: 2,
  bullets: [
    { at: at1, from: 'Processed payroll for 40 staff', to: 'Processed biweekly payroll for 40 staff in ADP with zero late runs', moved: true },
    { at: at1, from: 'Answered payroll questions', to: 'Resolved employee payroll and benefits questions within one business day' },
    { at: at1, to: 'Reconciled quarterly tax filings with the general ledger', moved: true },
    { at: at2, from: 'Kept patient files', to: 'Maintained confidential patient and billing records' },
    { at: at2, from: 'Ordered supplies', to: 'Tracked supply orders and invoices for a 6-chair practice' },
    { at: at1, from: 'Organized the holiday party' },
    { at: at2, from: 'Greeted patients at the front desk' },
  ],
  summary: 'rewritten', headline: 'Payroll Specialist',
  skills: { added: ['Payroll processing'], removed: ['Microsoft Publisher'], reordered: true },
  mentions: ['ADP', 'Payroll reconciliation', 'Benefits administration', 'Garnishments', 'Year-end W-2s', 'Timekeeping', 'Audits', 'Excel'],
}
const resume = {
  name: 'Jordan Reyes', email: 'jordan@example.com', phone: '', website: '', headline: 'Payroll Specialist',
  summary: 'Payroll specialist.', experience: [{ title: 'Payroll Coordinator', company: 'Northwind Traders', location: '', dates: '2021 – Present', bullets: ['x'] }],
  education: [], atsScore: 84, atsScoreBefore: 61, atsGaps: ['Workday'], changes,
}
const job = { title: 'Payroll Specialist', company: 'Fabrikam', description: 'Payroll', url: 'https://jobs.example.com/1' }
const now = new Date().toISOString()

const { ctx, popupUrl } = await launchExtension({ headless: true })
const page = await ctx.newPage()
await page.goto(popupUrl)
await page.bringToFront()
await seedOwnKey(page, { provider: 'claude', apiKey: 'sk-ant-not-real', resumeText: 'Jordan Reyes' })
const seed = async (r: unknown) => {
  await page.evaluate(async ({ r, job, now }) => {
    await chrome.storage.local.set({
      tailoredHistory: [{ id: 't-461', job, resume: r, createdAt: now }],
      ringFilledFor: 't-461',
      generatePage: { state: 'idle', inputMode: 'auto', tailorState: 'done', tailoredResume: r, tailoredJob: job, tailoredEntryId: 't-461' },
    })
  }, { r, job, now })
  await page.reload()
  await page.locator('.what-changed').waitFor()
  await page.waitForTimeout(800)
}
const shot = async (name: string) => {
  await page.evaluate(() => document.querySelectorAll<HTMLElement>('.letter-actions, .nav-bar').forEach((el) => { el.style.visibility = 'hidden' }))
  await page.locator('.what-changed').evaluate((el) => el.scrollIntoView({ block: 'start' }))
  await page.waitForTimeout(250)
  await page.locator('.what-changed').screenshot({ path: `${out}/${name}.png` })
}
const open = async (label: RegExp) => {
  await page.locator('.wc-summary', { hasText: label }).click()
  await page.waitForTimeout(250)
}

const openCard = async () => {
  await page.locator('.wc-head').first().click()
  await page.waitForTimeout(250)
}

await seed(resume)
await page.screenshot({ path: `${out}/0-result-card-popup-size.png` })
await page.setViewportSize({ width: 420, height: 1100 })
await shot('1-collapsed')
await openCard()
await shot('2-open')
await open(/reworded/)
await shot('3-reworded-open')
await open(/reworded/)
await open(/moved up/)
await shot('4-moved-open')
await open(/moved up/)
await open(/left out/)
await shot('5-left-out-open')
await open(/left out/)
await open(/^Skills/)
await shot('6-skills-open')
await seed({ ...resume, editedAt: now })
await openCard()
await shot('7-edited-open')
await seed({ ...resume, changes: { reworded: 0, movedUp: 0, unchanged: 5, trimmed: 0, bullets: [], mentions: [] } })
await shot('8-nothing-changed')
await openCard()
await shot('9-nothing-changed-open')
await seed(resume)
await page.getByRole('button', { name: 'History' }).click()
await page.getByRole('button', { name: 'View' }).first().click()
await page.locator('.what-changed').waitFor()
await page.waitForTimeout(500)
await page.screenshot({ path: `${out}/10-history-collapsed.png` })
await openCard()
await page.waitForTimeout(500)
console.log(await page.locator('.what-changed .wc-head .chevron').evaluate((el) => getComputedStyle(el).transform))
await page.screenshot({ path: `${out}/11-history-open.png` })
await ctx.close()
console.log('done')
