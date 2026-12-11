// A Pro account's saved letter after "Update letter" (#514), end to end: the
// built extension signed in to the local stack as a Pro user, with the
// functions served against the mock Anthropic server.
// Usage, from extension/, with the local stack running and an extension built
// with `vite build --mode localdb` (stops any running `functions serve`):
//   pnpm e2e:letter-update-account [--dist <dir>] [--out <dir>] [--video <dir>]
import { randomBytes } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Page } from 'playwright'
import { startMockAnthropic } from '../../backend/tests/mock-anthropic'
import { freePort, serveTestFunctions } from '../../backend/scripts/serve-test-functions.mjs'
import { generateFromPastedJob, launchExtension, seedHostedSession } from './e2e'

const args = process.argv.slice(2)
const arg = (name: string) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : undefined)
const out = arg('out') ?? join(tmpdir(), 'cover-me-e2e-letter-update-account')
mkdirSync(out, { recursive: true })

const RESUME = 'Jordan Example\njordan@example.com\nRegistered Nurse, Birchwood Hospital, 2021 to now\n- Cared for five patients a shift on a 30-bed med-surg unit\n- BLS certified\n- Charted in Epic\n- Trained four new nurses on the unit'
const JOB = {
  title: 'Registered Nurse',
  company: 'Fernhill Health',
  url: 'https://jobs.example.com/fernhill/rn-1',
  description: 'Fernhill Health is hiring a registered nurse for our med-surg unit in Spokane.\n\nRequirements:\n- Current BLS and ACLS certification\n- Two years of med-surg experience\n- Epic charting',
}

let failed = 0
function check(ok: boolean, what: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`)
  if (!ok) failed++
}

const mockPort = await freePort()
const mock = await startMockAnthropic(Number(mockPort))
const { status, serviceKey: SERVICE, publishableKey: PUBLISHABLE, stop } = await serveTestFunctions(mockPort)
const API = status.API_URL
const admin = { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, 'Content-Type': 'application/json' }

async function until(what: string, ok: () => Promise<boolean>, ms = 30_000) {
  const deadline = Date.now() + ms
  while (!(await ok())) {
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}`)
    await new Promise((r) => setTimeout(r, 250))
  }
}

const email = `e2e-update-account-${Date.now()}-${randomBytes(2).toString('hex')}@example.test`
const password = `pw-${randomBytes(9).toString('base64url')}`
const user = await (await fetch(`${API}/auth/v1/admin/users`, { method: 'POST', headers: admin, body: JSON.stringify({ email, password, email_confirm: true }) })).json() as { id: string }
const pro = await fetch(`${API}/rest/v1/users?id=eq.${user.id}`, { method: 'PATCH', headers: admin, body: JSON.stringify({ tier: 'hosted_pro' }) })
if (!pro.ok) throw new Error(`set tier failed: ${pro.status} ${await pro.text()}`)
const session = await (await fetch(`${API}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: PUBLISHABLE, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) })).json()
const uploaded = await fetch(`${API}/functions/v1/resume`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ text: RESUME, filename: 'resume.pdf', parse: true }),
})
if (!uploaded.ok) throw new Error(`resume upload failed: ${uploaded.status} ${await uploaded.text()}`)
await uploaded.text()

// The dashboard reads the account's letters through the applications function (#514).
async function dashboardLetters(): Promise<string[]> {
  const res = await fetch(`${API}/functions/v1/applications`, { headers: { Authorization: `Bearer ${session.access_token}` } })
  const body = await res.json() as { applications?: { coverLetters?: { letter: string }[] }[] }
  return (body.applications ?? []).flatMap((a) => (a.coverLetters ?? []).map((c) => c.letter))
}

const x = await launchExtension({ dist: arg('dist'), videoDir: arg('video'), hosts: [`${API}/*`] })
const popup: Page = await x.ctx.newPage()
const letterText = () => popup.getByLabel('Your cover letter').inputValue()
try {
  await popup.setViewportSize({ width: 380, height: 600 })
  await popup.goto(x.popupUrl)
  await popup.bringToFront()
  await seedHostedSession(popup, session, RESUME)

  console.log('-- A Pro account writes a letter')
  await generateFromPastedJob(popup, JOB)
  await popup.getByLabel('Your cover letter').waitFor({ timeout: 60_000 })
  const first = await letterText()
  await until('the letter saved to the account', async () => (await dashboardLetters()).length === 1)
  check((await dashboardLetters())[0] === first, 'the dashboard shows the letter as written')

  console.log('-- Update letter with an answer')
  const card = popup.getByRole('region', { name: 'Make this letter stronger' })
  await card.getByRole('group', { name: 'Do you have ACLS?' }).getByRole('button', { name: 'Working on it' }).click()
  await popup.getByLabel('When do you expect ACLS? (optional)').fill('expected March 2027')
  await card.getByRole('button', { name: 'Next' }).click()
  await card.getByLabel(/What was the result\?$/).fill('Cut the nightly report run from 3 hours to 20 minutes')
  await card.getByRole('button', { name: 'Next' }).click()
  await card.getByRole('button', { name: 'Skip' }).click()
  await until('the updated letter', async () => (await letterText()) !== first, 60_000)
  const updated = await letterText()
  check(updated.includes('ACLS, expected March 2027'), 'the letter in the extension updates with the answer')
  await popup.screenshot({ path: join(out, '1-updated-in-extension.png') })

  console.log('-- The dashboard copy')
  await until('the dashboard copy to update', async () => (await dashboardLetters())[0] === updated).catch(() => {})
  const saved = await dashboardLetters()
  check(saved.length === 1, `the account still holds one letter (${saved.length})`)
  check(saved[0] === updated, 'the dashboard shows the updated letter, with the ACLS answer')
} catch (err) {
  console.log(`FAIL ${err instanceof Error ? err.message.split('\n')[0] : err}`)
  failed++
  await popup.screenshot({ path: join(out, 'failed.png') }).catch(() => {})
} finally {
  await x.ctx.close()
  await fetch(`${API}/auth/v1/admin/users/${user.id}`, { method: 'DELETE', headers: admin })
  stop()
  mock.close()
}

console.log(failed ? `${failed} check(s) failed. Screenshots in ${out}` : `All checks passed. Screenshots in ${out}`)
process.exit(failed ? 1 : 0)
