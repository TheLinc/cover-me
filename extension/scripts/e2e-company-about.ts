// A Workday posting's sidebar blurb reaches the letter as the employer's own
// profile (#477), in a visible Chrome with the built extension. The posting is
// the saved fixture served at its real URL, the page is read on the device, and
// the Claude API is stubbed: the test checks what the letter request carries.
// Usage, from extension/ after `vite build --mode localdb`:
//   pnpm e2e:company-about
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fixtureUrl } from '../src/content/scrapers/fixtures/cases'
import { launchExtension, readTab, seedOwnKey } from './e2e'

const html = readFileSync(resolve('src/content/scrapers/fixtures/workday.html'), 'utf8')
const url = fixtureUrl(html)
const BLURB = 'NVIDIA pioneered accelerated computing.'
let failed = 0

function check(ok: boolean, what: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`)
  if (!ok) failed++
}

// readTab matches the job's tab by URL, which needs host permission for its site (#365)
const dist = mkdtempSync(join(tmpdir(), 'cover-me-e2e-dist-'))
cpSync(resolve('dist'), dist, { recursive: true })
const manifest = JSON.parse(readFileSync(join(dist, 'manifest.json'), 'utf8'))
manifest.host_permissions.push(`${new URL(url).origin}/*`)
writeFileSync(join(dist, 'manifest.json'), JSON.stringify(manifest))

const x = await launchExtension({ dist })
try {
  await x.ctx.route(`${new URL(url).origin}/**`, (route) =>
    route.request().url() === url ? route.fulfill({ contentType: 'text/html', body: html }) : route.abort())
  let sent: (body: string) => void
  const letterSent = new Promise<string>((r) => { sent = r })
  await x.ctx.route('https://api.anthropic.com/**', (route) => {
    sent(route.request().postData() ?? '')
    return route.fulfill({ status: 500, contentType: 'application/json', body: '{"type":"error","error":{"type":"api_error","message":"stubbed"}}' })
  })

  const job = await x.ctx.newPage()
  await job.goto(url)
  const popup = await x.ctx.newPage()
  await popup.goto(x.popupUrl)
  await seedOwnKey(popup, { provider: 'claude', apiKey: 'sk-ant-e2e', resumeText: 'Dana Reyes, Machine Learning Engineer at Northwind, 2019 - now. Built ranking models.' })

  console.log('-- Cover Me reads the Workday posting')
  const read = await readTab(popup, job, { pageReadAgreed: false })
  const scraped = read.success ? read.job : undefined
  check(scraped?.title === 'Senior Applied AI Engineer', `the job reads as "Senior Applied AI Engineer" (got ${JSON.stringify(read.success ? scraped?.title : read.error)})`)

  console.log('-- The job carries the employer\'s blurb from the page\'s sidebar')
  check(!!scraped?.about?.startsWith(BLURB), `the company profile starts "${BLURB}" (got ${JSON.stringify(scraped?.about?.slice(0, 60))})`)

  console.log('-- Generating a letter sends that blurb to the model under ABOUT THE COMPANY')
  await popup.reload()
  await popup.getByText('Senior Applied AI Engineer').first().waitFor()
  await popup.getByRole('button', { name: 'Generate Cover Letter' }).click()
  const first = await Promise.race([letterSent, new Promise<string>((r) => setTimeout(() => r(''), 30_000))])
  check(!!first, 'the letter goes to the model')
  const at = first.indexOf('ABOUT THE COMPANY')
  check(at !== -1 && first.indexOf(BLURB, at) !== -1, 'the request holds an ABOUT THE COMPANY block with the sidebar blurb')
} finally {
  await x.ctx.close()
}
if (failed) {
  console.log(`${failed} check(s) failed`)
  process.exit(1)
}
console.log('All checks passed')
