// A new title the Word design can't take counts nowhere, the Pro account's copy included (#608), end to end:
// the built extension signed in to a Pro account on the local stack, the functions served
// against the mock Anthropic server, and a "Your design" file whose title shares the name's line.
// Usage, from extension/, with the local stack running and an extension built with
// `vite build --mode localdb` (stops any running `functions serve`):
//   pnpm e2e:design-title-pro [--out <dir>] [--video <dir>]
import { copyFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { MOCK_TAILOR_DELTA, startMockAnthropic } from '../../backend/tests/mock-anthropic'
import { freePort, serveTestFunctions } from '../../backend/scripts/serve-test-functions.mjs'
import { DESIGN_PARSE, DESIGN_TITLE as OLD_TITLE, designWordFile, launchExtension, seedHostedSession, useDesign } from './e2e'
import { API, account, cacheParse, deleteAccounts } from './e2e-accounts'

const args = process.argv.slice(2)
const arg = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined)
const out = arg('--out') ?? join(tmpdir(), 'cover-me-e2e-design-title-pro')
const videoDir = arg('--video')
const pause = videoDir ? 1500 : 300
mkdirSync(out, { recursive: true })

let failed = 0
function check(ok: boolean, what: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`)
  if (!ok) failed++
}
const step = (name: string) => console.log(`Step: ${name}`)

// "Data" passes the headline guard on "database" (#190), and only the new title says it.
const NEW_TITLE = 'Software Engineer, Data'
const [first, second] = DESIGN_PARSE.experience
const SERVER_PARSE = { ...DESIGN_PARSE, experience: [{ ...first, bullets: ['Built the billing database', ...first.bullets.slice(1)] }, second] }
const km = MOCK_TAILOR_DELTA.keywordMatch
const DELTA = { ...MOCK_TAILOR_DELTA, summary: 'Software engineer building billing services in TypeScript and Postgres.', skills: ['TypeScript', 'Postgres', 'React'], headline: NEW_TITLE, keywordMatch: { ...km, tier1Covered: [...km.tier1Covered, 'Data'] } }
const RESUME = `Test Person | ${OLD_TITLE}\nSoftware Engineer, Initech`
const JOB = { title: 'Software Engineer', company: 'Harbor & Pine', description: 'Harbor & Pine is hiring a software engineer to build TypeScript and Postgres services for its billing team. '.repeat(5) }

const mockPort = await freePort()
const mock = await startMockAnthropic(Number(mockPort))
const { secrets, stop, log } = await serveTestFunctions(mockPort)
const x = await launchExtension({ videoDir })
try {
  const pro = await account('hosted_pro')
  const auth = { Authorization: `Bearer ${pro.session.access_token}`, 'Content-Type': 'application/json' }
  const uploaded = await fetch(`${API}/functions/v1/resume`, { method: 'POST', headers: auth, body: JSON.stringify({ text: RESUME, filename: 'resume.docx', parse: true }) })
  if (!uploaded.ok) throw new Error(`resume upload failed: ${uploaded.status} ${await uploaded.text()}`)
  // The parse is saved when the heartbeat stream ends, so it would overwrite one cached sooner (#608).
  await uploaded.text()
  await cacheParse(pro.id, SERVER_PARSE, secrets.ENCRYPTION_KEY)

  const popup = await x.ctx.newPage()
  await popup.setViewportSize({ width: 380, height: 640 })
  await popup.goto(x.popupUrl)
  await seedHostedSession(popup, pro.session, RESUME)
  await useDesign(popup, await designWordFile([`Test Person | ${OLD_TITLE}`]))

  step("A Pro user whose Word design has the title on the name's line tailors a resume, and the model writes a new title")
  const set = await fetch(`http://127.0.0.1:${mockPort}/__mock/tailor-delta`, { method: 'POST', body: JSON.stringify(DELTA) })
  if (!set.ok) throw new Error(`mock delta failed: ${set.status}`)
  await popup.goto(x.popupUrl)
  await popup.getByRole('button', { name: /^(Wrong job\? Paste it|Paste a job description instead)$/ }).click()
  await popup.getByPlaceholder('e.g. Senior Software Engineer').fill(JOB.title)
  await popup.getByPlaceholder('e.g. Acme Corp (optional)').fill(JOB.company)
  await popup.getByPlaceholder('Paste the full job description here…').fill(JOB.description)
  await popup.waitForTimeout(pause)
  await popup.getByRole('button', { name: 'Tailor Resume to Job' }).click()
  await popup.locator('.changes-card').waitFor({ timeout: 60_000 })
  await popup.locator('.changes-card > summary').click()
  await popup.waitForTimeout(pause)

  step('"What changed" on the result has no "Title under your name" row, and the job match shows no rise from it')
  check(!(await popup.locator('.changes-card .cc-row', { hasText: 'line under your name' }).isVisible()), 'the result lists no new title')
  const rise = popup.locator('.ats-up')
  check(!(await rise.isVisible()), `the job match shows no rise${await rise.isVisible() ? ` (shows ${JSON.stringify(await rise.textContent())})` : ''}`)
  await popup.screenshot({ path: join(out, '1-result.png') })

  step('History shows the entry without a "Title under your name" row or a "Data" chip under "Now mentions"')
  const synced = popup.waitForResponse((r) => r.url().includes('/functions/v1/applications') && r.request().method() === 'GET')
  await popup.getByRole('button', { name: 'History' }).click()
  await synced
  await popup.getByText('Syncing…').waitFor({ state: 'hidden', timeout: 30_000 })
  const card = popup.locator('.job-card', { hasText: JOB.title }).first()
  const titleRow = card.locator('.wc-row', { hasText: 'Title under your name' })
  await card.getByRole('button', { name: 'View' }).click()
  const changes = card.locator('.what-changed > summary')
  await changes.waitFor()
  await changes.click()
  await card.locator('.wc-rows').scrollIntoViewIfNeeded()
  await popup.waitForTimeout(pause)
  const listed = await titleRow.isVisible()
  check(!listed, `History lists no new title${listed ? ` (shows ${JSON.stringify(await titleRow.textContent())})` : ''}`)
  const chips = await card.locator('.wc-mentions .chip').allTextContents()
  check(!chips.includes('Data'), `"Now mentions" leaves out "Data" (${JSON.stringify(chips)})`)
  await popup.screenshot({ path: join(out, '2-history.png') })

  step("The account's saved copy keeps the resume's own title")
  const { applications } = await (await fetch(`${API}/functions/v1/applications`, { headers: auth })).json()
  const saved = applications[0]?.tailoredResumes?.[0]?.resume
  check(saved?.headline === OLD_TITLE, `the saved copy's title is "${OLD_TITLE}" (got ${JSON.stringify(saved?.headline)})`)
  check(!saved?.changes?.headline, `the saved copy's change list has no title (got ${JSON.stringify(saved?.changes?.headline)})`)
  check(!saved?.changes?.mentions?.includes('Data'), `the saved copy's mentions leave out "Data" (${JSON.stringify(saved?.changes?.mentions)})`)
} catch (err) {
  for (const [i, p] of x.ctx.pages().entries()) await p.screenshot({ path: join(out, `failed-${i}.png`) }).catch(() => {})
  console.log('functions log:', log().slice(-4000))
  throw err
} finally {
  const pages = x.ctx.pages()
  await x.ctx.close()
  if (videoDir) for (const [i, p] of pages.entries()) { const v = await p.video()?.path().catch(() => undefined); if (v) copyFileSync(v, join(videoDir, `design-title-pro-${i}.webm`)) }
  await deleteAccounts()
  stop()
  mock.close()
}

console.log(failed ? `${failed} check(s) failed. Screenshots in ${out}` : `All checks passed. Screenshots in ${out}`)
process.exit(failed ? 1 : 0)
