// Cover Me reads a live AppOne posting on apply.appone.com (#494), in a
// visible Chrome with the built extension, reading the page on the device only.
// Usage, from extension/ after `pnpm build:local`:
//   pnpm e2e:appone [--video <dir>]
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { launchExtension, readTab, seedOwnKey } from './e2e'

const LISTING = 'https://jobs.appone.com/ChristianLifeSchool'
const args = process.argv.slice(2)
const videoDir = args.includes('--video') ? args[args.indexOf('--video') + 1] : undefined
let failed = 0

function check(ok: boolean, what: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`)
  if (!ok) failed++
}

// Clicking the toolbar icon grants activeTab, which Playwright can't do, so a
// copy of the build gets AppOne as a host permission (#192)
const dist = mkdtempSync(join(tmpdir(), 'cover-me-e2e-dist-'))
cpSync(resolve('dist'), dist, { recursive: true })
const manifest = JSON.parse(readFileSync(join(dist, 'manifest.json'), 'utf8'))
manifest.host_permissions.push('https://apply.appone.com/*')
writeFileSync(join(dist, 'manifest.json'), JSON.stringify(manifest))

const x = await launchExtension({ dist, videoDir })
try {
  console.log('-- Open a posting from the employer\'s AppOne job list')
  const job = await x.ctx.newPage()
  await job.goto(LISTING)
  await job.locator('[data-payxautoid="portal.app.jobopenings.jobpost1.container"]').click()
  await job.waitForURL(/apply\.appone\.com\/job\/[0-9a-f]{24}$/)
  const title = (await job.locator('[data-payxautoid="simple.app.jobpost.jobtitle.content"]').innerText()).trim()
  check(!!title, `the posting is open: "${title}" at ${job.url()}`)

  const popup = await x.ctx.newPage()
  await popup.goto(x.popupUrl)
  await seedOwnKey(popup, { provider: 'claude', apiKey: 'sk-ant-e2e', resumeText: 'Dana Reyes, Teacher' })

  console.log('-- This posting shows the AppOne job')
  const result = await readTab(popup, job, { pageReadAgreed: false })
  await popup.reload()
  const card = popup.locator('.posting-card:not(.posting-reading), .posting-empty')
  await card.waitFor()
  check(await popup.locator('.posting-title').innerText().catch(() => '') === title, `the card's title is "${title}"`)
  check((await popup.locator('.posting-meta').innerText().catch(() => '')).startsWith('Christian Life School'), 'the card names the employer, Christian Life School')
  check(!(await popup.getByText("Couldn't find a job posting here").isVisible()), 'no "Couldn\'t find a job posting here"')

  console.log('-- Generate reads the whole posting')
  check(result.success, `the read succeeds${result.success ? '' : `: ${result.error}`}`)
  const read = result.success ? result.job : undefined
  check(read?.company === 'Christian Life School', `the employer is Christian Life School, not Paychex (got "${read?.company}")`)
  check((read?.description.length ?? 0) > 500 && !read?.description.includes('&amp;'), `the description is whole and decoded (${read?.description.length ?? 0} chars)`)
  check(!!read?.about?.startsWith('Christian Life School is'), 'the employer\'s About section comes along')
  await popup.screenshot({ path: join(videoDir ?? tmpdir(), 'appone-posting-card.png') })
} finally {
  await x.ctx.close()
  rmSync(x.profile, { recursive: true, force: true, maxRetries: 5 })
  rmSync(dist, { recursive: true, force: true, maxRetries: 5 })
}

console.log(failed ? `${failed} check(s) failed` : 'All checks passed')
process.exit(failed ? 1 : 0)
