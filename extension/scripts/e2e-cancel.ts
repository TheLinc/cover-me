// Cancel on the Generate page stops the run (#482), end to end: the built
// extension in a visible Chrome, signed in to the local stack, with the
// functions served against the mock Anthropic server so a test can hold a
// model call open long enough to press Cancel.
// Usage, from extension/, with the local stack running and an extension built
// with `vite build --mode localdb` (stops any running `functions serve`):
//   pnpm e2e:cancel [--out <dir>]
import { randomBytes } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Page } from 'playwright'
import { MOCK_PARSED_RESUME, startMockAnthropic } from '../../backend/tests/mock-anthropic'
import { freePort, serveTestFunctions } from '../../backend/scripts/serve-test-functions.mjs'
import { launchExtension, seedHostedSession, seedOwnKey } from './e2e'

const args = process.argv.slice(2)
const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : join(tmpdir(), 'cover-me-e2e-cancel')
mkdirSync(out, { recursive: true })
const RESUME = 'Alex Example\nSoftware Engineer, Initech, 2022 to now\n- Built billing export pipeline\n- Maintained customer dashboard'
const JOB = { title: 'Data Engineer', company: 'Acme', description: 'Acme is hiring a data engineer to build TypeScript and Postgres pipelines. '.repeat(6) }
const HOLD_MS = 4000

let failed = 0
function check(ok: boolean, what: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`)
  if (!ok) failed++
}

const mockPort = await freePort()
const mock = await startMockAnthropic(Number(mockPort))
const { status, serviceKey: SERVICE, publishableKey: PUBLISHABLE, stop } = await serveTestFunctions(mockPort)
const MOCK = `http://127.0.0.1:${mockPort}`
const API = status.API_URL
const admin = { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, 'Content-Type': 'application/json' }

const modelCalls = async () => ((await (await fetch(`${MOCK}/__mock/requests`)).json()) as unknown[]).length
const mockNext = (path: string, ms: number) => fetch(`${MOCK}/__mock/${path}`, { method: 'POST', body: JSON.stringify({ ms }) })

async function settled(count: () => Promise<number>): Promise<number> {
  for (let last = await count(); ;) {
    await new Promise((r) => setTimeout(r, 1000))
    const now = await count()
    if (now === last) return now
    last = now
  }
}

async function until(what: string, ok: () => Promise<boolean>, ms = 20_000) {
  const deadline = Date.now() + ms
  while (!(await ok())) {
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}`)
    await new Promise((r) => setTimeout(r, 200))
  }
}

const historyCount = (popup: Page, key: 'history' | 'tailoredHistory') =>
  popup.evaluate(async (k) => ((await chrome.storage.local.get(k))[k] as unknown[] | undefined)?.length ?? 0, key)

async function generationsToday(userId: string): Promise<number> {
  const today = new Date().toISOString().split('T')[0]
  const rows = await (await fetch(`${API}/rest/v1/rate_limits?user_id=eq.${userId}&date=eq.${today}&select=count`, { headers: admin })).json() as { count: number }[]
  return rows[0]?.count ?? 0
}

const email = `e2e-cancel-${Date.now()}-${randomBytes(2).toString('hex')}@example.test`
const password = `pw-${randomBytes(9).toString('base64url')}`
const user = await (await fetch(`${API}/auth/v1/admin/users`, { method: 'POST', headers: admin, body: JSON.stringify({ email, password, email_confirm: true }) })).json() as { id: string }
const session = await (await fetch(`${API}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: PUBLISHABLE, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) })).json()
const uploaded = await fetch(`${API}/functions/v1/resume`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ text: RESUME, filename: 'resume.pdf', parse: true }),
})
if (!uploaded.ok) throw new Error(`resume upload failed: ${uploaded.status} ${await uploaded.text()}`)
await uploaded.text()
await until('the resume parse', async () => {
  const rows = await (await fetch(`${API}/rest/v1/resumes?user_id=eq.${user.id}&select=structured_encrypted`, { headers: admin })).json() as { structured_encrypted: string | null }[]
  return !!rows[0]?.structured_encrypted
}, 60_000)

const x = await launchExtension()
try {
  const popup: Page = await x.ctx.newPage()
  await popup.goto(x.popupUrl)
  await popup.bringToFront()
  await seedHostedSession(popup, session, RESUME)
  await popup.getByRole('button', { name: /^(Wrong job\? Paste it|Paste a job description instead)$/ }).click()
  await popup.getByPlaceholder('e.g. Senior Software Engineer').fill(JOB.title)
  await popup.getByPlaceholder('e.g. Acme Corp (optional)').fill(JOB.company)
  await popup.getByPlaceholder('Paste the full job description here…').fill(JOB.description)
  await fetch(`${MOCK}/__mock/reset`, { method: 'POST' })

  console.log('— Tailor a resume, then cancel it while the model is writing')
  await mockNext('stream-pause', HOLD_MS)
  await popup.getByRole('button', { name: 'Tailor Resume to Job' }).click()
  await until('the tailor call', async () => (await modelCalls()) > 0)
  const tailorCalls = await settled(modelCalls)
  check(await popup.getByText('Cancel stops it and nothing is saved, but it still counts as a generation.').isVisible(),
    'The hint under Cancel says it stops the run and still counts')
  await popup.screenshot({ path: join(out, '1-tailor-running.png') })
  await popup.getByRole('button', { name: 'Cancel' }).click()
  await popup.getByRole('button', { name: 'Tailor Resume to Job' }).waitFor()
  await popup.waitForTimeout(HOLD_MS + 3000)
  await popup.screenshot({ path: join(out, '2-tailor-cancelled.png') })
  check(await modelCalls() === tailorCalls, 'A cancelled resume makes no more model calls')
  check(await historyCount(popup, 'tailoredHistory') === 0, 'A cancelled resume is not in History')
  check(await generationsToday(user.id) === 1, 'A cancelled resume still counts as a generation')

  console.log('— Generate a cover letter, then cancel it while the model is writing')
  await mockNext('delay-next', HOLD_MS)
  const callsBefore = await modelCalls()
  await popup.getByRole('button', { name: 'Generate Cover Letter' }).click()
  await until('the letter call', async () => (await modelCalls()) > callsBefore)
  await popup.getByRole('button', { name: 'Cancel' }).click()
  await popup.getByRole('button', { name: 'Generate Cover Letter' }).waitFor()
  await popup.waitForTimeout(HOLD_MS + 3000)
  await popup.screenshot({ path: join(out, '3-letter-cancelled.png') })
  check(await historyCount(popup, 'history') === 0, 'A cancelled letter is not in History')
  const cards = await (await fetch(`${API}/rest/v1/job_applications?user_id=eq.${user.id}&select=id`, { headers: admin })).json() as unknown[]
  check(cards.length === 0, 'A cancelled run puts no job on the dashboard board')
  check(await generationsToday(user.id) === 2, 'A cancelled letter still counts as a generation')

  console.log('— With your own API key, cancel a resume and a letter while the provider is working')
  let providerCalls = 0
  await x.ctx.route('https://api.anthropic.com/**', () => { providerCalls++ })
  let closedCalls = 0
  x.ctx.on('requestfailed', (req) => { if (req.url().startsWith('https://api.anthropic.com/')) closedCalls++ })
  await seedOwnKey(popup, { provider: 'claude', apiKey: 'sk-ant-e2e-cancel', resumeText: RESUME })
  await popup.evaluate(async (parsed) => {
    const { resume } = await chrome.storage.local.get('resume')
    await chrome.storage.local.set({ resume: { ...resume, parsed } })
  }, { ...MOCK_PARSED_RESUME, linksKept: true, parseVersion: 1 })
  for (const [start, key, what] of [['Tailor Resume to Job', 'tailoredHistory', 'resume'], ['Generate Cover Letter', 'history', 'letter']] as const) {
    const before = providerCalls
    const historyBefore = await historyCount(popup, key)
    await popup.getByRole('button', { name: start }).click()
    await until(`the own-key ${what} call`, async () => providerCalls > before)
    const open = await settled(async () => providerCalls)
    await popup.getByRole('button', { name: 'Cancel' }).click()
    await popup.getByRole('button', { name: start }).waitFor()
    await popup.waitForTimeout(2000)
    check(closedCalls === open, `Cancel closes the own-key ${what}'s provider calls`)
    check(providerCalls === open, `A cancelled own-key ${what} makes no more provider calls`)
    check(await historyCount(popup, key) === historyBefore, `A cancelled own-key ${what} is not in History`)
  }
  await popup.getByRole('button', { name: 'History' }).click()
  await popup.screenshot({ path: join(out, '4-history.png') })
} finally {
  await x.ctx.close()
  await fetch(`${API}/auth/v1/admin/users/${user.id}`, { method: 'DELETE', headers: admin })
  stop()
  mock.close()
}

console.log(failed ? `${failed} check(s) failed. Screenshots in ${out}` : `All checks passed. Screenshots in ${out}`)
process.exit(failed ? 1 : 0)
