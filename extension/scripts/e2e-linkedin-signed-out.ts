// A signed-out LinkedIn job page with no posting data reads in the built
// extension (#432). LinkedIn walls a profile that loads its pages again, so the
// page is the saved signed-out fixture without its JSON-LD, served at its URL.
// Usage, from extension/ after `vite build --mode localdb`:
//   pnpm e2e:linkedin-signed-out
import { readFileSync, rmSync } from 'node:fs'
import { launchExtension, readTab, seedOwnKey } from './e2e'

const JOB_URL = 'https://www.linkedin.com/jobs/view/rn-sau-at-integris-health-4450821591'
const page = readFileSync('src/content/scrapers/fixtures/linkedin.html', 'utf8')
  .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '')
let failed = 0

function check(ok: boolean, what: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`)
  if (!ok) failed++
}

const x = await launchExtension({ headless: false, hosts: ['https://www.linkedin.com/*'] })
try {
  await x.ctx.route(/linkedin\.com|licdn\.com/, (route) =>
    route.request().url() === JOB_URL ? route.fulfill({ contentType: 'text/html', body: page }) : route.abort())

  console.log('-- Open a signed-out LinkedIn job page that has no posting data')
  const job = await x.ctx.newPage()
  await job.goto(JOB_URL)
  check(await job.locator('script[type="application/ld+json"]').count() === 0, 'the page has no JSON-LD')
  check(await job.locator('.show-more-less-html__markup').isVisible(), 'the description shows on the page')

  console.log('-- Click Cover Me to read the job')
  const popup = await x.ctx.newPage()
  await popup.goto(x.popupUrl)
  await seedOwnKey(popup, { provider: 'claude', apiKey: 'sk-ant-e2e', resumeText: 'Dana Reyes, Registered Nurse' })
  const read = await readTab(popup, job, { pageReadAgreed: false })
  const scraped = read.success ? read.job : undefined
  check(read.success, `the job is read, with no "Could not read this LinkedIn job posting" (${read.success ? 'no error' : read.error})`)
  check(scraped?.title === 'RN - SAU', `the title is the job's (${scraped?.title})`)
  check(scraped?.company === 'INTEGRIS Health', `the company is the employer's (${scraped?.company})`)

  console.log('-- The whole description is read')
  const description = scraped?.description ?? ''
  check(description.startsWith('Job Description'), `it starts with the posting's first line (${description.slice(0, 40)}…)`)
  check(description.trim().endsWith('including protected veteran or disability status.'), `it ends with the posting's last line (…${description.slice(-50)})`)
  check(!/Show (more|less)/.test(description), 'the Show more and Show less buttons are left out')

  console.log('-- The This posting card names the job')
  await popup.reload()
  const card = popup.locator('.posting-card:not(.posting-reading)')
  await popup.locator('.posting-card:not(.posting-reading), .posting-empty').first().waitFor()
  check(await popup.locator('.posting-empty').count() === 0, `no "Couldn't find a job posting here"`)
  check(await card.locator('.posting-title').innerText() === 'RN - SAU', 'the card shows the title')
  check((await card.locator('.posting-meta').innerText()).startsWith('INTEGRIS Health'), 'the card shows the company')
} finally {
  await x.ctx.close()
  rmSync(x.profile, { recursive: true, force: true, maxRetries: 5 })
}

console.log(failed ? `${failed} check(s) failed.` : 'All checks passed.')
process.exit(failed ? 1 : 0)
