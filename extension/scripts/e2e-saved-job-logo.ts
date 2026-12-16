// Saved jobs show the employer's logo, in the extension and on the dashboard (#427), end to end:
// the built extension signed in to a Pro account on the local stack, the functions served
// against the mock Anthropic server, a made-up Lever posting and its logo served by the test.
// Usage, from extension/, with the local stack running, the website on :3100 (`pnpm dev` in
// web/ with .env.localdb), and an extension built with `vite build --mode localdb`
// (stops any running `functions serve`):
//   pnpm e2e:saved-job-logo [--out <dir>] [--video <dir>]
import { copyFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Locator, Page } from 'playwright'
import { startMockAnthropic } from '../../backend/tests/mock-anthropic'
import { freePort, serveTestFunctions } from '../../backend/scripts/serve-test-functions.mjs'
import { launchExtension, readTab, seedHostedSession } from './e2e'
import { API, account, deleteAccounts, openSiteFrom, settled } from './e2e-accounts'

const args = process.argv.slice(2)
const arg = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined)
const out = arg('--out') ?? join(tmpdir(), 'cover-me-e2e-saved-job-logo')
const videoDir = arg('--video')
mkdirSync(out, { recursive: true })

const RESUME = 'Alex Example\nOffice Manager, Initech, 2019 to now\n- Ran the front office for 40 staff\n- Cut supply costs 15%'
const POSTING = 'https://jobs.lever.co/harborpine/7d1c2a9e-0000-4000-8000-000000000427'
const LOGO = 'https://logos.harborpine.example/logo.svg'
const LOGO_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#1f5f4a"/><path d="M14 46 32 16l18 30z" fill="#f3e9d2"/></svg>'
const DESCRIPTION = 'Harbor & Pine is hiring an office manager to run our Portland studio: vendors, supplies, travel, and the front desk. You will keep a team of 30 running smoothly. '.repeat(3)
const PAGE = `<!doctype html><html><head><title>Harbor & Pine - Office Manager</title>
<script type="application/ld+json">${JSON.stringify({
  '@context': 'https://schema.org', '@type': 'JobPosting', title: 'Office Manager', description: DESCRIPTION,
  hiringOrganization: { '@type': 'Organization', name: 'Harbor & Pine', logo: LOGO },
})}</script></head>
<body><div class="posting-headline"><h2>Office Manager</h2></div>
<div class="section page-centered"><p>${DESCRIPTION}</p></div></body></html>`

let failed = 0
function check(ok: boolean, what: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`)
  if (!ok) failed++
}
const step = (name: string) => console.log(`Step: ${name}`)

const logoLoaded = (tile: Locator) => tile.locator(`img[src="${LOGO}"]`).first()
  .evaluate((img: HTMLImageElement) => img.decode().then(() => img.naturalWidth > 0, () => false))
  .catch(() => false)

const mockPort = await freePort()
const mock = await startMockAnthropic(Number(mockPort))
const { stop, log } = await serveTestFunctions(mockPort)
const x = await launchExtension({ videoDir, hosts: ['https://jobs.lever.co/*'] })
let logoLoads = true
try {
  await x.ctx.route(POSTING, (route) => route.fulfill({ contentType: 'text/html', body: PAGE }))
  await x.ctx.route(LOGO, (route) => logoLoads
    ? route.fulfill({ contentType: 'image/svg+xml', headers: { 'Cache-Control': 'no-store' }, body: LOGO_SVG })
    : route.fulfill({ status: 403, headers: { 'Cache-Control': 'no-store' }, body: 'Request has expired' }))

  const pro = await account('hosted_pro')
  const uploaded = await fetch(`${API}/functions/v1/resume`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${pro.session.access_token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: RESUME, filename: 'resume.pdf', parse: true }),
  })
  if (!uploaded.ok) throw new Error(`resume upload failed: ${uploaded.status} ${await uploaded.text()}`)

  const job = await x.ctx.newPage()
  await job.goto(POSTING)
  const popup: Page = await x.ctx.newPage()
  await popup.setViewportSize({ width: 380, height: 640 })
  await popup.goto(x.popupUrl)
  await seedHostedSession(popup, pro.session, RESUME)

  step("A Pro account generates a letter on a posting that shows the employer's logo")
  await readTab(popup, job, { pageReadAgreed: false })
  await popup.reload()
  await popup.getByText('Office Manager').first().waitFor()
  await popup.getByRole('button', { name: 'Generate Cover Letter' }).click()
  await popup.getByRole('button', { name: 'Write another' }).waitFor({ timeout: 60_000 })

  step("Recent jobs on the Generate tab show the employer's logo")
  await popup.getByRole('button', { name: 'Write another' }).click()
  const recent = popup.locator('.recent-row', { hasText: 'Office Manager' })
  await recent.waitFor()
  check(await logoLoaded(recent), "the Recent row for Office Manager shows Harbor & Pine's logo, not a letter")
  await popup.screenshot({ path: join(out, '1-recent.png') })

  step("History shows the employer's logo")
  await popup.getByRole('button', { name: 'History' }).click()
  await popup.getByText('Syncing…').waitFor({ state: 'hidden', timeout: 30_000 })
  const card = popup.locator('.job-card', { hasText: 'Office Manager' })
  await card.waitFor()
  check(await logoLoaded(card), "the History card for Office Manager shows Harbor & Pine's logo, not a letter")
  await popup.screenshot({ path: join(out, '2-history.png') })

  step("The dashboard's saved job shows the employer's logo")
  await popup.getByRole('button', { name: 'Settings' }).click()
  const site = await openSiteFrom(x.ctx, popup, /Open your dashboard/)
  await settled(site)
  const tile = site.locator('article', { hasText: 'Office Manager' })
  await tile.waitFor()
  check(await logoLoaded(tile), "the dashboard card for Office Manager shows Harbor & Pine's logo, not a letter")
  await site.screenshot({ path: join(out, '3-dashboard.png') })

  step("A logo that no longer loads, like an expired LinkedIn address, shows the company's first letter")
  logoLoads = false
  await site.reload()
  await tile.waitFor()
  const letter = tile.locator('header > span[aria-hidden]').first()
  await letter.waitFor({ timeout: 10_000 }).catch(() => {})
  check(await letter.isVisible() && (await letter.textContent())?.trim() === 'H', 'the dashboard card shows "H" in place of the expired logo')
  await site.screenshot({ path: join(out, '4-dashboard-expired.png') })
} catch (err) {
  for (const p of x.ctx.pages()) await p.screenshot({ path: join(out, `failed-${x.ctx.pages().indexOf(p)}.png`) }).catch(() => {})
  console.log('functions log:', log().slice(-4000))
  throw err
} finally {
  const pages = x.ctx.pages()
  await x.ctx.close()
  if (videoDir) for (const [i, p] of pages.entries()) { const v = await p.video()?.path().catch(() => undefined); if (v) copyFileSync(v, join(videoDir, `saved-job-logo-${i}.webm`)) }
  await deleteAccounts()
  stop()
  mock.close()
}

console.log(failed ? `${failed} check(s) failed. Screenshots in ${out}` : `All checks passed. Screenshots in ${out}`)
process.exit(failed ? 1 : 0)
