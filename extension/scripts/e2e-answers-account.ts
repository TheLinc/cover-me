// #687. Usage, from extension/, with a private local stack, the website from this checkout
// (`pnpm dev` in web/), and an extension built with `vite build --mode localdb`. It stops
// that stack's `functions serve`:
//   pnpm e2e:answers-account [--out <dir>] [--record]
import { mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Page } from 'playwright'
import { freePort, serveTestFunctions } from '../../backend/scripts/serve-test-functions.mjs'
import { MOCK_TAILOR_DELTA, startMockAnthropic } from '../../backend/tests/mock-anthropic'
import { generateFromPastedJob, launchExtension, seedOwnKey, showTailoredResult } from './e2e'
import { account, API, deleteAccounts, openSiteFrom, WEB, type Account } from './e2e-accounts'

const args = process.argv.slice(2)
const record = args.includes('--record')
const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : join(tmpdir(), 'cover-me-e2e-answers-account')
mkdirSync(out, { recursive: true })

let failed = 0
function check(ok: boolean, what: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`)
  if (!ok) failed++
}

const RESUME = 'Test Person\ntest@example.com\n\nSoftware Engineer, Initech\nBuilt billing export pipeline\nMaintained customer dashboard\n\nJunior Developer, Globex\nFixed bugs in the web app\n\nSkills\nTypeScript, Postgres, React'
const job = (title: string, company: string, asks: string) => ({ title, company, description: `${company} needs a ${title.toLowerCase()} who knows TypeScript, Postgres, ${asks}. `.repeat(3) })
const HARBOR = job('Data Coordinator', 'Harbor & Pine', 'Kafka and Snowflake')
const LAKESIDE = job('Data Analyst', 'Lakeside Dental', 'Snowflake and Airflow')
const BRIGHTLINE = job('Reporting Lead', 'Brightline Legal', 'Kafka, Snowflake and Looker')
const KAFKA = 'At Initech, as Software Engineer, my work included Kafka: moved 12 nightly jobs to it.'
const SNOWFLAKE = 'For the skills list only, not the summary: Snowflake.'

const mockPort = await freePort()
const mock = await startMockAnthropic(Number(mockPort))
const { stop } = await serveTestFunctions(mockPort)
const mockRequests = async () => (await (await fetch(`http://127.0.0.1:${mockPort}/__mock/requests`)).json()) as unknown[]

const x = await launchExtension({ headless: !record, ...(record && { videoDir: out }) })
const popup: Page = await x.ctx.newPage()
popup.setDefaultTimeout(30_000)

async function step(name: string) {
  console.log(`-- ${name}`)
  if (!record) return
  await popup.evaluate((text) => {
    const bar = document.getElementById('e2e-step') ?? document.body.appendChild(Object.assign(document.createElement('div'), { id: 'e2e-step' }))
    bar.textContent = text
    bar.style.cssText = 'position:fixed;inset:0 0 auto 0;z-index:9999;padding:10px 14px;background:#fff;color:#111;font:600 14px/1.35 system-ui'
  }, name)
  await popup.waitForTimeout(3000)
}
let shots = 0
const shot = async (page = popup) => {
  await page.waitForTimeout(400)
  await page.screenshot({ path: join(out, `${String(++shots).padStart(2, '0')}.png`) })
}

async function as(a: Account | null, page: 'generate' | 'resume' = 'generate') {
  await popup.evaluate(async ({ session, text, page }) => {
    const kept = await chrome.storage.local.get(['savedAnswers', 'tailoredHistory'])
    await chrome.storage.local.clear()
    await chrome.storage.local.set({ ...kept, ...(session && { session }), settings: { mode: 'hosted' }, activePage: page, pageReadAgreed: true, resume: { text, filename: 'resume.txt', updatedAt: new Date().toISOString() } })
  }, { session: a?.session ?? null, text: RESUME, page })
  await popup.reload()
}
const missing = (skills: string[]) => fetch(`http://127.0.0.1:${mockPort}/__mock/tailor-delta`, {
  method: 'POST', body: JSON.stringify({ ...MOCK_TAILOR_DELTA, skills: MOCK_TAILOR_DELTA.skills.filter((s) => s.skill !== 'Kafka'), keywordMatch: { ...MOCK_TAILOR_DELTA.keywordMatch, tier1Missing: skills } }),
})
async function tailor(j: typeof HARBOR, skills: string[]): Promise<string> {
  const from = (await mockRequests()).length
  await missing(skills)
  await popup.bringToFront()
  await generateFromPastedJob(popup, j, 'Tailor Resume to Job')
  await popup.locator('#missing-skills').waitFor({ timeout: 60_000 })
  return JSON.stringify((await mockRequests()).slice(from))
}
const onAccount = async (a: Account) => (await (await fetch(`${API}/functions/v1/experience`, { headers: { Authorization: `Bearer ${a.session.access_token}` } })).json()) as { answers: { skill: string }[]; asked: string[] }
const hasSkill = async (a: Account, skill: string) => (await onAccount(a)).answers.some((s) => s.skill === skill)
const here = (owner: string) => popup.evaluate(async (owner) => {
  const { savedAnswers } = await chrome.storage.local.get('savedAnswers') as { savedAnswers?: Record<string, { list: { answers: { skill: string }[] } }> }
  return savedAnswers?.[owner]?.list.answers.map((a) => a.skill) ?? []
}, owner)
async function until(ok: () => Promise<boolean>, what: string, ms = 15_000) {
  const end = Date.now() + ms
  while (!await ok()) {
    if (Date.now() > end) return check(false, what)
    await popup.waitForTimeout(250)
  }
  check(true, what)
}
const card = popup.locator('#missing-skills')
const chip = (name: string) => card.locator('.chip-pick', { hasText: new RegExp(`^[+✓] ${name}$`) })
const told = popup.locator('.told-us')
const bring = popup.locator('section[aria-labelledby="bring-answers-title"]')
const offline = (route: import('playwright').Route) => route.abort('internetdisconnected')

try {
  const [a, b, c, d] = [await account(), await account(), await account(), await account()]
  await popup.setViewportSize({ width: 420, height: 800 })
  await popup.goto(x.popupUrl)
  await popup.goto(`${x.popupUrl}?tab=${await popup.evaluate(async () => (await chrome.tabs.getCurrent())!.id)}`)
  await as(a)
  await popup.evaluate(async () => {
    const old = { id: 'before-687', createdAt: '2026-12-30T12:00:00Z', job: { title: 'Data Engineer', company: 'Oakview Clinic', description: '', url: '' }, resume: { atsGaps: ['Airflow'], skills: '' } }
    await chrome.storage.local.set({ tailoredHistory: [old] })
  })

  await step('An answer given in the extension is saved to the account')
  await tailor(HARBOR, ['Kafka', 'Snowflake'])
  await chip('Kafka').click()
  await card.getByRole('button', { name: 'Initech' }).click()
  await card.getByLabel(/What did you do there/).fill('moved 12 nightly jobs to it')
  await card.getByRole('button', { name: 'Save' }).click()
  await shot()
  await until(() => hasSkill(a, 'Kafka'), 'Kafka, answered in the extension, is on the account')

  await step('The list links to the website page, signed in, and it shows the answer')
  await as(a, 'resume')
  await told.locator('summary').click()
  await told.getByText('saved to your account').waitFor()
  await shot()
  const site = await openSiteFrom(x.ctx, popup, /See everything on the website/)
  await site.waitForURL(/\/dashboard\/experience$/, { timeout: 60_000 })
  await site.getByRole('heading', { level: 1, name: 'Your experience' }).waitFor({ timeout: 60_000 })
  check(await site.getByText('moved 12 nightly jobs to it').isVisible(), 'the website page shows the Kafka answer, with what they did')
  await shot(site)

  await step('A skill missing on two different jobs becomes a question on the website. One from before the update adds nothing')
  await as(a)
  await tailor(LAKESIDE, ['Snowflake', 'Airflow'])
  await until(async () => (await onAccount(a)).asked.includes('Snowflake'), 'Snowflake, missing for Harbor & Pine and Lakeside Dental, is on the question list')
  const asked = (await onAccount(a)).asked
  check(!asked.includes('Airflow'), `Airflow, missing from a resume made before the update, is not (${asked.join(', ')})`)
  check(!asked.includes('Kafka'), 'Kafka, already answered, is not asked again')

  await step('Answered on the website, it is used on the next resume')
  await site.reload()
  await site.getByRole('heading', { name: 'Do you have experience with Snowflake?' }).waitFor()
  await shot(site)
  await site.getByRole('button', { name: 'Yes', exact: true }).click()
  const notNow = site.getByRole('button', { name: 'Not now' })
  if (await notNow.isVisible().catch(() => false)) await notNow.click()
  await until(() => hasSkill(a, 'Snowflake'), 'the Yes on the website is on the account')
  await as(a)
  await until(async () => (await here(a.id)).includes('Snowflake'), 'opening the panel brings it to the extension')
  const sent = await tailor(BRIGHTLINE, ['Snowflake', 'Looker'])
  check(sent.includes(SNOWFLAKE) && sent.includes(KAFKA), 'the next resume gets the website answer and the extension answer')
  check(await chip('Snowflake').count() === 0 && await chip('Looker').count() === 1, 'Snowflake is not asked about again, Looker is')
  await shot()

  await step('Offline, an answer stays on the computer, and reaches the account once back online')
  await x.ctx.route(`${API}/functions/v1/experience**`, offline)
  await chip('Looker').click()
  await until(async () => (await here(a.id)).includes('Looker'), 'Looker is saved on the computer while offline')
  await popup.waitForTimeout(2000)
  check(!await hasSkill(a, 'Looker'), 'and has not reached the account')
  await x.ctx.unroute(`${API}/functions/v1/experience**`, offline)
  await as(a)
  await until(() => hasSkill(a, 'Looker'), 'back online, opening the panel sends it')

  await step('Signing out takes the list off the computer')
  await as(a, 'resume')
  await told.waitFor()
  await popup.evaluate(() => chrome.storage.local.set({ activePage: 'settings' }))
  await popup.reload()
  await popup.getByRole('button', { name: 'Sign out' }).click()
  await until(async () => (await here(a.id)).length === 0, 'after sign-out, no answers of theirs are left on the computer')
  await as(null, 'resume')
  check(await told.count() === 0, 'and signed out, the Resume tab lists none')
  await shot()

  await step('A second account on the same computer sees none of it')
  await as(b, 'resume')
  await popup.waitForTimeout(1500)
  check(await told.count() === 0, "the second account's Resume tab lists none of the first's answers")
  await as(b)
  const second = await tailor(HARBOR, ['Kafka', 'Snowflake'])
  check(!second.includes('my work included') && !second.includes(SNOWFLAKE), "the second account's resume gets none of the first's answers")
  check(await chip('Kafka').count() === 1, 'and Kafka is asked about for the second account')
  check((await onAccount(b)).answers.length === 0, 'nothing went to the second account')

  await step('Answers given with an own key are offered to the account once, and No sends nothing')
  await popup.evaluate(() => chrome.storage.local.set({ savedAnswers: { 'own-key': { list: { answers: [{ skill: 'QuickBooks', have: true, jobs: [{ company: 'Globex', title: 'Junior Developer', did: 'ran the invoicing' }] }], asked: [] } } } }))
  await as(b)
  await bring.waitFor()
  check(await bring.getByText(`Saving adds QuickBooks to the account ${b.email}, so the website shows it too.`).isVisible(), 'the card names the skill and the account')
  await shot()
  await bring.getByRole('button', { name: 'No, keep it here' }).click()
  await popup.waitForTimeout(2000)
  check(!await hasSkill(b, 'QuickBooks'), 'No sends nothing')
  await as(b)
  await popup.waitForTimeout(2000)
  check(await bring.count() === 0, 'and it is not asked again')

  await step('Another account says Yes and gets them. The next account is not offered them')
  await as(c)
  await bring.getByRole('button', { name: 'Yes, save it' }).click()
  await until(() => hasSkill(c, 'QuickBooks'), 'Yes brings QuickBooks to that account, job and all')
  await bring.waitFor({ state: 'detached', timeout: 5000 }).catch(() => {})
  await popup.waitForTimeout(3000)
  check(await bring.count() === 0, 'and the card goes away')
  await as(d)
  await popup.waitForTimeout(2000)
  check(await bring.count() === 0, 'a later account on this computer is not offered them')

  await step('With an own key, nothing goes to Cover Me')
  await site.close()
  const ours: string[] = []
  const watch = (r: import('playwright').Request) => { if (r.url().startsWith(API) || r.url().startsWith(WEB)) ours.push(`${r.method()} ${r.url()} ${r.postData() ?? ''}`) }
  const latest = await popup.evaluate(async () => (await chrome.storage.local.get('tailoredHistory')).tailoredHistory[0].resume)
  x.ctx.on('request', watch)
  await seedOwnKey(popup, { provider: 'claude', apiKey: 'sk-ant-e2e', resumeText: RESUME })
  await showTailoredResult(popup, latest)
  await chip('Kafka').click()
  await until(async () => (await here('own-key')).includes('Kafka'), 'an own-key answer is kept on the computer')
  await popup.evaluate(() => chrome.storage.local.set({ activePage: 'resume' }))
  await popup.reload()
  await told.locator('summary').click()
  await told.getByRole('button', { name: 'Remove QuickBooks' }).click()
  await popup.waitForTimeout(2000)
  check(!await told.getByText('See everything on the website').isVisible(), 'the own-key list has no website link')
  x.ctx.off('request', watch)
  check(ours.length === 0, `with an own key, no request goes to Cover Me (${ours.join(', ') || 'none'})`)
  await shot()
} catch (err) {
  await popup.screenshot({ path: join(out, 'failed.png') }).catch(() => {})
  check(false, String(err))
} finally {
  await deleteAccounts()
  await x.ctx.close()
  rmSync(x.profile, { recursive: true, force: true, maxRetries: 5 })
  await stop()
  mock.close()
}
console.log(failed ? `${failed} check(s) failed` : 'All checks passed')
process.exit(failed ? 1 : 0)
