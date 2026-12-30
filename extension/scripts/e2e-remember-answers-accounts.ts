// Saved skill answers signed in (#686): two accounts on one browser, through the real functions
// and the mock Anthropic server. Usage, from extension/, with a local stack running and an
// extension built with `vite build --mode localdb` (stops that stack's `functions serve`):
//   pnpm e2e:remember-answers-accounts
import { rmSync } from 'node:fs'
import type { Page } from 'playwright'
import { freePort, serveTestFunctions } from '../../backend/scripts/serve-test-functions.mjs'
import { startMockAnthropic } from '../../backend/tests/mock-anthropic'
import { generateFromPastedJob, launchExtension } from './e2e'
import { account, API, deleteAccounts, type Account } from './e2e-accounts'

let failed = 0
function check(ok: boolean, what: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`)
  if (!ok) failed++
}

const JOB = { title: 'Data Coordinator', company: 'Harbor & Pine', description: 'Harbor & Pine needs a data coordinator who knows TypeScript, Postgres and Kafka. '.repeat(3) }
const RESUME = 'Test Person\ntest@example.com\n\nSoftware Engineer, Initech\nBuilt billing export pipeline\nMaintained customer dashboard\n\nJunior Developer, Globex\nFixed bugs in the web app\n\nSkills\nTypeScript, Postgres, React'
const FACT = 'At Initech, as Software Engineer, my work included Kafka: moved 12 nightly jobs to it.'

const mockPort = await freePort()
const mock = await startMockAnthropic(Number(mockPort))
const { stop } = await serveTestFunctions(mockPort)
const sent = async (from: number) => JSON.stringify((await (await fetch(`http://127.0.0.1:${mockPort}/__mock/requests`)).json() as unknown[]).slice(from))
const count = async () => ((await (await fetch(`http://127.0.0.1:${mockPort}/__mock/requests`)).json()) as unknown[]).length

const x = await launchExtension({ headless: true })
const popup: Page = await x.ctx.newPage()
popup.setDefaultTimeout(30_000)

async function as(a: Account) {
  await popup.evaluate(async ({ session, text }) => {
    const kept = await chrome.storage.local.get(['savedAnswers', 'tailoredHistory'])
    await chrome.storage.local.clear()
    await chrome.storage.local.set({ ...kept, session, settings: { mode: 'hosted' }, activePage: 'generate', pageReadAgreed: true, resume: { text, filename: 'resume.txt', updatedAt: new Date().toISOString() } })
  }, { session: a.session, text: RESUME })
  await popup.reload()
}
async function make(button: string) {
  const from = await count()
  await generateFromPastedJob(popup, JOB, button)
  await popup.locator(button === 'Generate Cover Letter' ? '.letter-text' : '#missing-skills').first().waitFor({ timeout: 60_000 })
  return sent(from)
}
const card = popup.locator('#missing-skills')
const kafka = card.locator('.chip-pick', { hasText: 'Kafka' })

try {
  const [first, second] = [await account('hosted_pro'), await account()]
  await popup.setViewportSize({ width: 420, height: 800 })
  await popup.goto(x.popupUrl)

  await as(first)
  await make('Tailor Resume to Job')
  await kafka.click()
  await card.getByRole('button', { name: 'Initech' }).click()
  await card.getByLabel(/What did you do there/).fill('moved 12 nightly jobs to it')
  await card.getByRole('button', { name: 'Save' }).click()
  await card.getByRole('button', { name: 'Add what you did to this resume' }).waitFor()
  check(true, 'signed in, an answer is saved')

  await as(first)
  check((await make('Generate Cover Letter')).includes(FACT), 'the next letter gets it, through the server')
  await as(first)
  check((await make('Tailor Resume to Job')).includes(FACT), 'the next resume gets it too')
  check(await popup.getByText('Cover Me remembered 1 thing you told us').isVisible() && await kafka.count() === 0, 'and Kafka is not asked about again')

  const saved = await (await fetch(`${API}/functions/v1/applications`, { headers: { Authorization: `Bearer ${first.session.access_token}`, 'X-Resume-Fields': '4' } })).text()
  check(saved.includes('"fromAnswers":["Kafka"]'), "the account's copy lists it too")

  await as(second)
  check(!(await make('Tailor Resume to Job')).includes('my work included'), "another account on the same browser never gets the first one's answers")
  check(await kafka.count() === 1, 'and is asked for itself')
} catch (err) {
  await popup.screenshot({ path: 'e2e-remember-answers-accounts.png' }).catch(() => {})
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
