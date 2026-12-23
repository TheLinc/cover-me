// One saved job per posting, whichever of its pages was open (#649), end to end: the built
// extension signed in to a Pro account on the local stack, the functions served against the
// mock Anthropic server, and made-up Workable and LinkedIn postings served by the test.
// Usage, from extension/, with the local stack running, the website on :3100 (`pnpm dev` in
// web/ with .env.localdb), and an extension built with `vite build --mode localdb`
// (stops any running `functions serve`):
//   pnpm e2e:one-entry [--out <dir>] [--video <dir>]
import { copyFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Page } from 'playwright'
import { startMockAnthropic } from '../../backend/tests/mock-anthropic'
import { freePort, serveTestFunctions } from '../../backend/scripts/serve-test-functions.mjs'
import { launchExtension, readTab, seedHostedSession } from './e2e'
import { API, account, deleteAccounts, openSiteFrom, settled } from './e2e-accounts'

const args = process.argv.slice(2)
const arg = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined)
const out = arg('--out') ?? join(tmpdir(), 'cover-me-e2e-one-entry')
const videoDir = arg('--video')
mkdirSync(out, { recursive: true })

const RESUME = 'Alex Example\nOffice Manager, Initech, 2019 to now\n- Ran the front office for 40 staff\n- Cut supply costs 15%'
const WORKABLE = 'https://apply.workable.com/harborpine/j/0A1B2C3D4E/'
const LINKEDIN = 'https://www.linkedin.com/jobs'

const page = (title: string, company: string) => {
  const description = `${company} is hiring for the ${title} role in our Portland studio: vendors, supplies, travel, and the front desk. You will keep a team of 30 running smoothly. `.repeat(3)
  return `<!doctype html><html><head><title>${title} - ${company}</title>
<script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org', '@type': 'JobPosting', title, description,
    hiringOrganization: { '@type': 'Organization', name: company },
  })}</script></head>
<body style="font:16px system-ui;max-width:640px;margin:40px auto"><h1>${title}</h1><p>${company}</p><div class="section"><p>${description}</p></div></body></html>`
}
const OFFICE = page('Office Manager', 'Harbor &amp; Pine')
const PAGES: Record<string, string> = {
  [WORKABLE]: OFFICE,
  [`${WORKABLE}apply/`]: OFFICE,
  [`${LINKEDIN}/search/?currentJobId=4100000001&keywords=office`]: page('Facilities Lead', 'Fernbrook Studio'),
  [`${LINKEDIN}/view/4100000001/`]: page('Facilities Lead', 'Fernbrook Studio'),
  [`${LINKEDIN}/search/?currentJobId=4100000002&keywords=office`]: page('Travel Coordinator', 'Fernbrook Studio'),
}
const [, , SEARCH, VIEW, OTHER] = Object.keys(PAGES)

let failed = 0
function check(ok: boolean, what: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`)
  if (!ok) failed++
}
const step = (name: string) => console.log(`Step: ${name}`)

const mockPort = await freePort()
const mock = await startMockAnthropic(Number(mockPort))
const { stop, log } = await serveTestFunctions(mockPort)
const x = await launchExtension({ videoDir, hosts: ['https://apply.workable.com/*', 'https://www.linkedin.com/*'] })
try {
  for (const [url, body] of Object.entries(PAGES)) await x.ctx.route(url, (route) => route.fulfill({ contentType: 'text/html', body }))

  const pro = await account('hosted_pro')
  const uploaded = await fetch(`${API}/functions/v1/resume`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${pro.session.access_token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: RESUME, filename: 'resume.pdf', parse: true }),
  })
  if (!uploaded.ok) throw new Error(`resume upload failed: ${uploaded.status} ${await uploaded.text()}`)

  const popup: Page = await x.ctx.newPage()
  await popup.setViewportSize({ width: 380, height: 640 })
  await popup.goto(x.popupUrl)
  await seedHostedSession(popup, pro.session, RESUME)

  const make = async (what: 'letter' | 'resume', url: string, title: string) => {
    const job = await x.ctx.newPage()
    await job.goto(url)
    await readTab(popup, job, { pageReadAgreed: false })
    await popup.getByRole('button', { name: 'Generate', exact: true }).click()
    await popup.reload()
    await popup.getByText(title).first().waitFor()
    await popup.getByRole('button', { name: what === 'letter' ? 'Generate Cover Letter' : 'Tailor Resume to Job' }).click()
    await popup.getByRole('button', { name: what === 'letter' ? 'Write another' : 'Tailor another' }).waitFor({ timeout: 60_000 })
    return job
  }
  const cards = (title: string) => popup.locator('.job-card', { hasText: title })
  const openHistory = async () => {
    await popup.getByRole('button', { name: 'History' }).click()
    await popup.getByText('Syncing…').waitFor({ state: 'hidden', timeout: 30_000 })
    await popup.locator('.job-card').first().waitFor()
  }
  const holdsBoth = async (title: string) => {
    if (await cards(title).count() !== 1) return false
    await cards(title).getByRole('button', { name: 'View' }).click()
    const labels = await cards(title).locator('.artifact-label').allTextContents()
    return labels.map((l) => l.trim()).sort().join() === 'Cover Letter,Tailored Resume'
  }

  step('A resume tailored on a Workable posting and a letter written on its apply page are one job in History')
  await (await make('resume', WORKABLE, 'Office Manager')).close()
  await (await make('letter', `${WORKABLE}apply/`, 'Office Manager')).close()
  await openHistory()
  check(await cards('Office Manager').count() === 1, `History lists Office Manager once (${await cards('Office Manager').count()})`)
  check(await holdsBoth('Office Manager'), 'its card holds the letter and the tailored resume')
  await popup.screenshot({ path: join(out, '1-history-workable.png') })

  step('A LinkedIn job opened from search and then on its own page is one job')
  await (await make('letter', SEARCH, 'Facilities Lead')).close()
  await (await make('resume', VIEW, 'Facilities Lead')).close()
  await openHistory()
  check(await holdsBoth('Facilities Lead'), `History lists Facilities Lead once, with its letter and resume (${await cards('Facilities Lead').count()})`)
  await popup.screenshot({ path: join(out, '2-history-linkedin.png') })

  step('Another job on the same LinkedIn search page is its own job')
  await (await make('letter', OTHER, 'Travel Coordinator')).close()
  await openHistory()
  check(await cards('Travel Coordinator').count() === 1 && await cards('Facilities Lead').count() === 1, 'History lists Travel Coordinator and Facilities Lead separately')
  await popup.screenshot({ path: join(out, '3-history-other.png') })

  step('The dashboard lists each job once')
  await popup.getByRole('button', { name: 'Settings' }).click()
  const site = await openSiteFrom(x.ctx, popup, /Open your dashboard/)
  await settled(site)
  const tiles = site.locator('article h3')
  await tiles.first().waitFor()
  const titles = (await tiles.allTextContents()).map((t) => t.trim()).sort()
  check(titles.join() === 'Facilities Lead,Office Manager,Travel Coordinator', `the dashboard lists three jobs (${titles.join(', ')})`)
  await site.screenshot({ path: join(out, '4-dashboard.png') })
} catch (err) {
  for (const [i, p] of x.ctx.pages().entries()) await p.screenshot({ path: join(out, `failed-${i}.png`) }).catch(() => {})
  console.log('functions log:', log().slice(-4000))
  throw err
} finally {
  const pages = x.ctx.pages()
  await x.ctx.close()
  if (videoDir) for (const [i, p] of pages.entries()) { const v = await p.video()?.path().catch(() => undefined); if (v) copyFileSync(v, join(videoDir, `one-entry-${i}.webm`)) }
  await deleteAccounts()
  stop()
  mock.close()
}

console.log(failed ? `${failed} check(s) failed. Screenshots in ${out}` : `All checks passed. Screenshots in ${out}`)
process.exit(failed ? 1 : 0)
