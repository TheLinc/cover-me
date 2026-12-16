// The questions under a letter (#454), end to end: the built extension in a
// visible Chrome, signed in to the local stack, with the functions served
// against the mock Anthropic server, then once more with an own key.
// Usage, from extension/, with the local stack running and an extension built
// with `vite build --mode localdb` (stops any running `functions serve`):
//   pnpm e2e:letter-questions [--dist <dir>] [--out <dir>] [--video <dir>]
import { randomBytes } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Page } from 'playwright'
import { MOCK_PARSED_RESUME, startMockAnthropic } from '../../backend/tests/mock-anthropic'
import { freePort, serveTestFunctions } from '../../backend/scripts/serve-test-functions.mjs'
import { generateFromPastedJob, launchExtension, seedHostedSession, seedOwnKey, showTailoredResult } from './e2e'

const args = process.argv.slice(2)
const arg = (name: string) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : undefined)
const out = arg('out') ?? join(tmpdir(), 'cover-me-e2e-letter-questions')
mkdirSync(out, { recursive: true })

const RESUME = 'Jordan Example\njordan@example.com\nRegistered Nurse, Birchwood Hospital, 2021 to now\n- Cared for five patients a shift on a 30-bed med-surg unit\n- BLS certified\n- Charted in Epic\n- Trained four new nurses on the unit'
const ACLS_JOB = {
  title: 'Registered Nurse',
  company: 'Fernhill Health',
  url: 'https://jobs.example.com/fernhill/rn-1',
  description: 'Fernhill Health is hiring a registered nurse for our med-surg unit in Spokane.\n\nRequirements:\n- Current BLS and ACLS certification\n- Two years of med-surg experience\n- Epic charting',
}
const SECOND_JOB = {
  title: 'Charge Nurse',
  company: 'Kestrel Valley Medical',
  url: 'https://jobs.example.com/kestrel/charge-2',
  description: 'Kestrel Valley Medical needs a charge nurse for its step-down unit.\n\nRequirements:\n- Current ACLS certification\n- Experience with Meditech charting\n- Two years of nursing experience',
}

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

async function until(what: string, ok: () => Promise<boolean>, ms = 30_000) {
  const deadline = Date.now() + ms
  while (!(await ok())) {
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}`)
    await new Promise((r) => setTimeout(r, 250))
  }
}

async function generationsToday(userId: string): Promise<number> {
  const today = new Date().toISOString().split('T')[0]
  const rows = await (await fetch(`${API}/rest/v1/rate_limits?user_id=eq.${userId}&date=eq.${today}&select=count`, { headers: admin })).json() as { count: number }[]
  return rows[0]?.count ?? 0
}

// Runs and screens are kept per tab (#522); the popup page is its own tab.
const tabOf = (popup: Page) => popup.evaluate(async () => (await chrome.tabs.getCurrent())!.id!)
const stored = <T>(popup: Page, key: string) => popup.evaluate(async (k) => (await chrome.storage.local.get(k))[k], key) as Promise<T>
const letterText = (popup: Page) => popup.getByLabel('Your cover letter').inputValue()

// Screen changes cross-fade; a looping animation (the updating dot) never ends, so it doesn't count (#454).
const settled = (popup: Page) => popup.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity))
const shot = async (popup: Page, name: string) => {
  await settled(popup)
  await popup.screenshot({ path: join(out, name) })
}

// An open popup saved its screen again after the reset, so it leaves the page first (#454).
async function newLetter(popup: Page, job: typeof ACLS_JOB, clear: string[] = []) {
  const tab = await tabOf(popup)
  await popup.goto('about:blank')
  await x.ctx.serviceWorkers()[0].evaluate((keys) => chrome.storage.local.remove(keys), [`coverJob:${tab}`, `tailorJob:${tab}`, `generatePage:${tab}`, ...clear])
  await popup.goto(x.popupUrl)
  await generateFromPastedJob(popup, job)
  await popup.getByLabel('Your cover letter').waitFor({ timeout: 60_000 })
}

const email = `e2e-questions-${Date.now()}-${randomBytes(2).toString('hex')}@example.test`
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

const x = await launchExtension({ dist: arg('dist'), videoDir: arg('video'), hosts: [`${API}/*`] })
const popup: Page = await x.ctx.newPage()
try {
  await popup.setViewportSize({ width: 380, height: 600 })
  await popup.goto(x.popupUrl)
  await popup.bringToFront()
  await seedHostedSession(popup, session, RESUME)

  console.log('-- A letter for a posting that requires ACLS')
  await newLetter(popup, ACLS_JOB)
  const first = await letterText(popup)
  const used = await generationsToday(user.id)
  check(await popup.getByLabel('Your cover letter').isEditable(), 'the letter takes typing straight away')
  check(!(await popup.locator('.letter-header-row').getByRole('button', { name: 'Edit' }).isVisible().catch(() => false)), 'with no Edit button to press first')
  const card = popup.getByRole('region', { name: 'Make this letter stronger' })
  check(await card.isVisible().catch(() => false), 'under the letter, the "Make this letter stronger" card shows without a click')
  check(await card.getByText('1 of 3').isVisible().catch(() => false), 'it asks one question at a time, 1 of 3')
  const acls = popup.getByRole('group', { name: 'Do you have ACLS?' })
  check(await card.getByText('The posting requires ACLS. Do you have it?').isVisible().catch(() => false), 'the first question asks about ACLS, which the posting requires and the resume lacks')
  check(!(await acls.getByRole('button', { name: 'Want to learn it' }).isVisible().catch(() => false)), 'a certification offers no "Want to learn it"')
  await card.scrollIntoViewIfNeeded()
  await shot(popup, '1-letter.png')

  console.log('-- "Working on it, March 2027", a result with a number, then skip the why')
  await acls.getByRole('button', { name: 'Working on it' }).click()
  await popup.getByLabel('When do you expect ACLS? (optional)').fill('expected March 2027')
  await card.getByRole('button', { name: 'Next' }).click()
  check(await card.getByText('2 of 3').isVisible().catch(() => false), 'one tap and an optional date move on to question 2 of 3')
  check(await card.getByText("This posting's main need is").isVisible().catch(() => false), 'the second asks for the result of a resume fact')
  await card.getByLabel(/What was the result\?$/).fill('Cut the nightly report run from 3 hours to 20 minutes')
  await card.getByRole('button', { name: 'Next' }).click()
  await card.getByRole('button', { name: 'Back to the previous question' }).click()
  check((await card.getByLabel(/What was the result\?$/).inputValue()) === 'Cut the nightly report run from 3 hours to 20 minutes', 'Back returns to the last question with its answer filled in')
  await card.getByRole('button', { name: 'Next' }).click()
  check(await card.getByLabel('Why do you want this job?').isVisible().catch(() => false), 'the third asks why this job')
  await card.scrollIntoViewIfNeeded()
  await shot(popup, '2-questions.png')
  await card.getByRole('button', { name: 'Skip' }).click()
  await until('the updated letter', async () => (await letterText(popup)) !== first, 60_000)
  const updated = await letterText(popup)
  check(updated.includes('ACLS, expected March 2027'), 'after the last question the letter updates by itself and uses the ACLS answer')
  check(updated.includes('3 hours to 20 minutes'), 'and tells the result with its numbers')
  check(updated.includes(first.split('\n\n')[1]), 'and keeps the rest of the letter')
  check(await generationsToday(user.id) === used, `the update uses no generation (${used} before, ${await generationsToday(user.id)} after)`)
  const context = await stored<string>(popup, 'candidateContext')
  check(context.split('\n').filter((l) => l.includes('ACLS')).length === 1 && context.includes('Getting (not held yet): ACLS, expected March 2027'), 'About you holds one ACLS line')
  check(context.includes('Software Engineer, Initech: Cut the nightly report run from 3 hours to 20 minutes'), 'About you holds the result against the role it describes')
  check(await card.getByText('Done. Your letter now uses your answers.').isVisible().catch(() => false), 'the card says the letter now uses the answers')
  await card.scrollIntoViewIfNeeded()
  await shot(popup, '3-updated.png')

  console.log('-- The update token can only update this letter, three times')
  const cj = await stored<{ job: typeof ACLS_JOB; reviseToken: string; letter: string }>(popup, `coverJob:${await tabOf(popup)}`)
  const revise = (token: string, job = cj.job) => fetch(`${API}/functions/v1/generate`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ job, revise: { token, letter: cj.letter, answers: ['Has: BLS'] } }),
  })
  check((await revise(randomBytes(16).toString('hex').replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/, '$1-$2-$3-$4-$5'))).status === 403, 'a made-up token is rejected')
  check((await revise(cj.reviseToken, SECOND_JOB)).status === 403, 'the token is rejected for another posting')
  for (let i = 2; i <= 3; i++) {
    const res = await revise(cj.reviseToken)
    check(res.status === 200 && !!(await res.json()).letter, `update ${i} of 3 is allowed`)
  }
  check((await revise(cj.reviseToken)).status === 429, 'a fourth update is rejected')
  const stale = await popup.evaluate(() => chrome.runtime.sendMessage({ type: 'REVISE_LETTER', createdAt: '2020-01-01T00:00:00.000Z', letter: 'Dear team', answers: ['Has: BLS'], saves: [] })) as { success: boolean }
  check(!stale.success, 'an update for a letter that is no longer on screen is refused')

  console.log('-- The next letter for a posting that requires ACLS')
  await newLetter(popup, SECOND_JOB)
  check(!(await popup.getByRole('group', { name: 'Do you have ACLS?' }).isVisible().catch(() => false)), 'ACLS is not asked about again')
  const meditech = popup.getByRole('group', { name: 'Have you worked with Meditech?' })
  check(await meditech.isVisible(), 'the next missing item, Meditech, is asked instead')
  check(await meditech.getByRole('button', { name: 'Want to learn it' }).isVisible(), 'a skill asks "Have you worked with Meditech?" and offers "Want to learn it"')
  await meditech.scrollIntoViewIfNeeded()
  await shot(popup, '4-next-letter.png')

  console.log('-- The tailored resume\'s chips take the same answers')
  await popup.evaluate(async (parsed) => {
    const { resume } = await chrome.storage.local.get('resume')
    await chrome.storage.local.set({ resume: { ...resume, parsed } })
    const tab = (await chrome.tabs.getCurrent())!.id!
    await chrome.storage.local.remove([`coverJob:${tab}`, `tailorJob:${tab}`])
  }, { ...MOCK_PARSED_RESUME, linksKept: true, parseVersion: 1 })
  await showTailoredResult(popup, {
    name: 'Jordan Example', phone: '', email: 'jordan@example.com', website: '',
    experience: [{ title: 'Registered Nurse', company: 'Birchwood Hospital', location: '', dates: '2021 - now', bullets: ['Cared for five patients a shift.'] }],
    education: [],
    atsScore: 70,
    atsGaps: ['ACLS', 'PMP', 'Telemetry'],
    atsRequirements: ['ACLS', 'PMP'],
  }, { description: 'Requirements:\n- ACLS and PMP certification\n- Telemetry experience' })
  check(!(await popup.getByRole('button', { name: 'ACLS', exact: true }).isVisible().catch(() => false)), 'ACLS, answered under the letter, is not among the chips')
  await popup.getByRole('button', { name: 'PMP', exact: true }).click()
  const pmp = popup.getByRole('group', { name: 'Do you have PMP?' })
  check(await pmp.isVisible(), 'tapping a chip asks "Do you have PMP?" with the same answers')
  await pmp.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await shot(popup, '5-chip-answer.png')
  await pmp.getByRole('button', { name: 'Yes, add it' }).click()
  await until('the re-tailored resume', async () => (await stored<{ status: string } | undefined>(popup, `tailorJob:${await tabOf(popup)}`))?.status === 'done', 90_000)
  await popup.locator('.ats-result').waitFor()
  check(!(await popup.getByRole('button', { name: 'PMP', exact: true }).isVisible().catch(() => false)), 'PMP leaves the chips once answered')
  check((await stored<string>(popup, 'candidateContext')).split('\n').filter((l) => l.includes('PMP')).length === 1, 'About you holds one PMP line')
  await shot(popup, '6-retailored.png')

  console.log('-- With your own key, answering only the why updates the letter')
  await x.ctx.route('https://api.anthropic.com/**', async (route) => {
    const response = await route.fetch({ url: `${MOCK}/v1/messages` })
    await route.fulfill({ response })
  })
  await seedOwnKey(popup, { provider: 'claude', apiKey: 'sk-ant-e2e-questions', resumeText: RESUME })
  await newLetter(popup, ACLS_JOB, ['candidateContext'])
  const own = await letterText(popup)
  const ownCard = popup.getByRole('region', { name: 'Make this letter stronger' })
  check(await ownCard.getByRole('group', { name: 'Do you have ACLS?' }).isVisible(), 'with your own key, the same questions show, ACLS first')
  await ownCard.getByRole('button', { name: 'Skip' }).click()
  await ownCard.getByRole('button', { name: 'Skip' }).click()
  await ownCard.getByLabel('Why do you want this job?').fill('I want to work closer to patients')
  await ownCard.getByRole('button', { name: 'Done' }).click()
  await until('the own-key update', async () => (await letterText(popup)) !== own, 60_000)
  check((await letterText(popup)).includes('I want to work closer to patients'), 'the own-key update uses the why-line')
  check(!(await stored<string>(popup, 'candidateContext')).includes('closer to patients'), 'the why-line is not saved to About you')
  await shot(popup, '7-own-key.png')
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
