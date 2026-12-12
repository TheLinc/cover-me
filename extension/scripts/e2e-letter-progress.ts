// A cover letter's progress in the popup (#519), end to end: the built extension in a
// visible Chrome, signed in to the local stack, with the functions served against the
// mock Anthropic server, which holds each model call open long enough to screenshot it.
// Usage, from extension/, with the local stack running and an extension built
// with `vite build --mode localdb` (stops any running `functions serve`):
//   pnpm e2e:letter-progress [--out <dir>] [--video <dir>]
import { randomBytes } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Page } from 'playwright'
import { startMockAnthropic } from '../../backend/tests/mock-anthropic'
import { freePort, serveTestFunctions } from '../../backend/scripts/serve-test-functions.mjs'
import { launchExtension, seedHostedSession } from './e2e'

const args = process.argv.slice(2)
const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : join(tmpdir(), 'cover-me-e2e-letter-progress')
mkdirSync(out, { recursive: true })
const videoDir = args.includes('--video') ? args[args.indexOf('--video') + 1] : undefined
const RESUME = 'Alex Example\nSoftware Engineer, Initech, 2022 to now\n- Built billing export pipeline\n- Maintained customer dashboard'
const JOB = { title: 'Data Engineer', company: 'Acme', description: 'Acme is hiring a data engineer to build TypeScript and Postgres pipelines. '.repeat(6) }
const HOLD_MS = 6000

let failed = 0
function check(ok: boolean, what: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`)
  if (!ok) failed++
}

const mockPort = await freePort()
const mock = await startMockAnthropic(Number(mockPort))
const { status, serviceKey: SERVICE, publishableKey: PUBLISHABLE, stop, log } = await serveTestFunctions(mockPort)
const MOCK = `http://127.0.0.1:${mockPort}`
const API = status.API_URL
const admin = { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, 'Content-Type': 'application/json' }
const mockPost = (path: string, body: unknown) => fetch(`${MOCK}/__mock/${path}`, { method: 'POST', body: JSON.stringify(body) })
const modelCalls = async () => ((await (await fetch(`${MOCK}/__mock/requests`)).json()) as unknown[]).length

async function until(what: string, ok: () => Promise<boolean>, ms = 20_000) {
  const deadline = Date.now() + ms
  while (!(await ok())) {
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}`)
    await new Promise((r) => setTimeout(r, 200))
  }
}

const activeStep = (popup: Page) => popup.locator('.step[aria-current="step"]').first()

const thoughtHeights = (popup: Page, closing: boolean): Promise<number[]> => popup.evaluate(`(async () => {
  const closing = ${closing}
  const writeStep = () => [...document.querySelectorAll('.step')].find((s) => s.textContent.includes('Write the letter'))
  const row = await new Promise((resolve) => {
    const look = () => {
      const step = writeStep()
      const el = step && step.querySelector('.step-thought')
      if (el && (!closing || !step.hasAttribute('aria-current'))) resolve(el)
      else requestAnimationFrame(look)
    }
    look()
  })
  const heights = []
  const t0 = performance.now()
  await new Promise((resolve) => {
    const sample = () => {
      heights.push(Math.round(row.isConnected ? row.getBoundingClientRect().height : -1))
      if (performance.now() - t0 < 500) requestAnimationFrame(sample)
      else resolve()
    }
    sample()
  })
  return heights
})()`)
const eases = (hs: number[], from: 'small' | 'big') => {
  const end = hs[hs.length - 1]
  const [first, last] = from === 'small' ? [hs[0], end] : [end, hs[0]]
  return !hs.includes(-1) && first < 4 && last > 15 && hs.some((h) => h > first && h < last)
}

const email = `e2e-letter-progress-${Date.now()}-${randomBytes(2).toString('hex')}@example.test`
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

const x = await launchExtension({ videoDir })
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

  await mockPost('stream-pause', { ms: HOLD_MS })
  await mockPost('delay-next', { ms: HOLD_MS, skip: 1 })
  const opening = thoughtHeights(popup, false).catch(() => [] as number[])
  await popup.getByRole('button', { name: 'Generate Cover Letter' }).click()

  const thinking = await popup.getByText('The posting asks for Kafka.').waitFor({ timeout: 20_000 }).then(() => true, () => false)
  check(thinking, 'While the model thinks, its thinking shows under "Write the letter"')
  if (!thinking) throw new Error('the write step never showed its thinking')
  const opened = await opening
  check(eases(opened, 'small'), `The thought row eases open under "Write the letter" (heights ${opened.join(', ')})`)
  const closing = thoughtHeights(popup, true).catch(() => [] as number[])
  check((await activeStep(popup).textContent())?.includes('Write the letter') ?? false, 'While the model thinks, "Write the letter" is the active step')
  await popup.waitForTimeout(800)
  await popup.screenshot({ path: join(out, '1-writing-thinking.png') })

  await until('the check call', async () => (await modelCalls()) === 2)
  await mockPost('delay-next', { ms: HOLD_MS })
  await until('the check step in the popup', async () => (await activeStep(popup).textContent())?.includes('Check it against your resume') ?? false)
  check(true, 'While the check runs, "Check it against your resume" is the active step')
  const closed = await closing
  check(eases(closed, 'big'), `The thought row eases shut when the write step is done (heights ${closed.join(', ')})`)
  await popup.screenshot({ path: join(out, '2-checking.png') })

  await until('the fix call', async () => (await modelCalls()) === 3)
  await popup.getByText('Making corrections').waitFor({ timeout: 10_000 })
  check(true, 'While the fix runs, the check step says "Making corrections"')
  await popup.screenshot({ path: join(out, '3-fixing.png') })
  await popup.emulateMedia({ colorScheme: 'dark' })
  await popup.screenshot({ path: join(out, '3-fixing-dark.png') })
  await popup.emulateMedia({ colorScheme: 'light' })

  await popup.getByText('Dear Acme Team', { exact: false }).first().waitFor({ timeout: 30_000 })
  check(true, 'The finished letter replaces the steps')
  await popup.waitForTimeout(800)
  await popup.screenshot({ path: join(out, '4-done.png') })
} catch (err) {
  const popup = x.ctx.pages().find((p) => p.url().startsWith(x.popupUrl))
  await popup?.screenshot({ path: join(out, 'failed.png') })
  console.log('coverJob at failure:', JSON.stringify(await popup?.evaluate(async () => Object.entries(await chrome.storage.local.get(null)).filter(([k]) => k.startsWith('coverJob')))))
  console.log('functions log:', log().slice(-4000))
  throw err
} finally {
  await x.ctx.close()
  await fetch(`${API}/auth/v1/admin/users/${user.id}`, { method: 'DELETE', headers: admin })
  stop()
  mock.close()
}

console.log(failed ? `${failed} check(s) failed. Screenshots in ${out}` : `All checks passed. Screenshots in ${out}`)
process.exit(failed ? 1 : 0)
