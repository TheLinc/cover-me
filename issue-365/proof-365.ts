// Proof for #365: the same Rippling flows through a built extension.
//   npx tsx scripts/proof-365.ts <dist> <before|after> <outdir>
// The dist's manifest needs https://ats.rippling.com/* in host_permissions
// (readTab matches the tab by URL), and the local scrape function served.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { Page } from 'playwright'
import type { ScrapeResponse } from '../src/types'
import { launchExtension, readTab, seedOwnKey } from './e2e.ts'

const [dist, label, outArg] = process.argv.slice(2)
const out = resolve(outArg)
mkdirSync(out, { recursive: true })

const TICKET_POSTING = 'https://ats.rippling.com/en-CA/gaiias-open-positions/jobs/ec2d8e28-1704-4826-a94a-15e26988ab79'
const LISTING = 'https://ats.rippling.com/gaiias-open-positions/jobs'

const { ctx, popupUrl } = await launchExtension({ dist })
for (const p of ctx.pages()) await p.close()

const summary = (r: ScrapeResponse) => {
  const d = r.success ? r.job.description : ''
  return r.success ? { title: r.job.title, company: r.job.company, start: d.slice(0, 60), end: d.slice(-60), chars: d.length } : { error: r.error }
}
const results: Record<string, { url: string; server: ReturnType<typeof summary>; bundled: ReturnType<typeof summary>; card: string }> = {}

async function flow(name: string, open: (job: Page) => Promise<void>) {
  const job = await ctx.newPage()
  await open(job)
  await job.waitForSelector('[data-testid="Apply now"]', { timeout: 30_000 })
  const popup = await ctx.newPage()
  await popup.setViewportSize({ width: 380, height: 560 })
  await popup.goto(popupUrl)
  await seedOwnKey(popup, { provider: 'claude', apiKey: 'sk-ant-proof-not-a-key', resumeText: 'Riley Park\nRecruiter' })
  const server = summary(await readTab(popup, job, { pageReadAgreed: true }))
  const bundled = summary(await readTab(popup, job, { pageReadAgreed: false }))
  await popup.reload()
  const card = popup.locator('.posting-card:not(.posting-reading)')
  await card.waitFor({ timeout: 30_000 })
  await popup.screenshot({ path: join(out, `${label}-${name}.png`) })
  results[name] = { url: job.url(), server, bundled, card: (await card.innerText()).replace(/\s+/g, ' ') }
  await popup.close()
  await job.close()
}

try {
  await flow('1-ticket-posting', async (job) => { await job.goto(TICKET_POSTING, { waitUntil: 'networkidle' }) })
  // A click on the listing is a client-side navigation: the page keeps the listing's data (#365)
  await flow('2-from-listing', async (job) => {
    await job.goto(LISTING, { waitUntil: 'networkidle' })
    await job.locator('a[href]').filter({ hasText: 'Technical Recruiter' }).first().click()
    await job.waitForURL(/\/gaiias-open-positions\/jobs\/[0-9a-f-]{36}$/)
  })
} finally {
  await ctx.close()
}

writeFileSync(join(out, `${label}.json`), JSON.stringify(results, null, 2))
console.log(JSON.stringify(results, null, 2))

const reads = Object.values(results).flatMap((r) => [r.server, r.bundled])
const fixed = (r: ReturnType<typeof summary>) => 'company' in r && r.company === 'gaiia' && !r.start.startsWith('Open Positions') && !r.end.includes('Powered by Rippling')
const broken = (r: ReturnType<typeof summary>) => 'company' in r && r.company === 'Unknown Company' && r.end.includes('Powered by Rippling')
const ok = reads.every(label === 'after' ? fixed : broken)
console.log(ok ? `PASS: ${label} shows the ${label === 'after' ? 'fix' : 'bug'} on every read` : `FAIL: ${label} doesn't match`)
process.exit(ok ? 0 : 1)
