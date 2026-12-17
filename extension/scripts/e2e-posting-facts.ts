// The This posting card shows the pay, posting age, applicants and work type
// the page states, read on the device with no new request (#541). The pages
// are saved fixtures served at their URLs, with made-up company names.
// Usage, from extension/ after `vite build --mode localdb`:
//   pnpm e2e:posting-facts
import { readFileSync, rmSync } from 'node:fs'
import type { Page, Request } from 'playwright'
import { fixtureUrl } from '../src/content/scrapers/fixtures/cases'
import { launchExtension, readTab, seedOwnKey } from './e2e'

const fixture = (board: string) => readFileSync(`src/content/scrapers/fixtures/${board}.html`, 'utf8')
const linkedIn = fixture('linkedin-applied')
const ashby = fixture('ashby').replaceAll('OpenAI', 'Harbor & Pine')
const bare = linkedIn
  .replace('Reposted 1 week ago', '')
  .replace('Over 100 people clicked apply', '')
  .replace('>Remote<', '>Full-time<')
const PAGES = new Map([
  [fixtureUrl(linkedIn), linkedIn],
  [fixtureUrl(ashby), ashby],
  ['https://www.linkedin.com/jobs/view/4000000002/', bare],
])
let failed = 0

function check(ok: boolean, what: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`)
  if (!ok) failed++
}

const x = await launchExtension({ headless: false, hosts: ['https://www.linkedin.com/*', 'https://jobs.ashbyhq.com/*'] })
try {
  await x.ctx.route(/linkedin\.com|licdn\.com|ashbyhq\.com/, (route) => {
    const body = PAGES.get(route.request().url())
    return body ? route.fulfill({ contentType: 'text/html; charset=utf-8', body }) : route.abort()
  })
  const popup = await x.ctx.newPage()
  await popup.goto(x.popupUrl)
  await seedOwnKey(popup, { provider: 'claude', apiKey: 'sk-ant-e2e', resumeText: 'Dana Reyes, Frontend Developer' })

  async function cardFor(url: string, sent: string[] = []) {
    const job = await x.ctx.newPage()
    await job.goto(url)
    await readTab(popup, job, { pageReadAgreed: false })
    const outside = (r: Request) => {
      let fromJob = false
      try { fromJob = r.frame().page() === job } catch {}
      if (!fromJob && !r.url().startsWith('chrome-extension://')) sent.push(r.url())
    }
    x.ctx.on('request', outside)
    await popup.reload()
    await popup.locator('.posting-card:not(.posting-reading), .posting-empty').first().waitFor()
    x.ctx.off('request', outside)
    return { card: popup.locator('.posting-card:not(.posting-reading)'), job }
  }
  const lines = async (card: ReturnType<Page['locator']>) => (await card.locator('.posting-facts li').allInnerTexts()).map((t) => t.trim())

  console.log('-- A LinkedIn posting shows when it was posted, how many clicked apply and that it is remote')
  const sent: string[] = []
  const li = await cardFor(fixtureUrl(linkedIn), sent)
  const liLines = await lines(li.card)
  check(liLines.includes('Reposted 1 week ago'), `the card says "Reposted 1 week ago" (${JSON.stringify(liLines)})`)
  check(liLines.includes('Over 100 people clicked apply'), 'the card says "Over 100 people clicked apply"')
  check(liLines.includes('Remote'), 'the card says "Remote"')

  console.log('-- Opening the popup sends nothing new')
  check(sent.length === 0, `no request leaves the browser while the card is read (${JSON.stringify(sent)})`)
  await li.job.close()

  console.log('-- An Ashby posting shows the pay range')
  const ab = await cardFor(fixtureUrl(ashby))
  const abLines = await lines(ab.card)
  check(abLines.includes('$230,000 to $385,000 a year'), `the card says "$230,000 to $385,000 a year" (${JSON.stringify(abLines)})`)
  await ab.job.close()

  console.log('-- A posting that states none of these shows the card as before')
  const none = await cardFor('https://www.linkedin.com/jobs/view/4000000002/')
  check(await none.card.locator('.posting-title').innerText() === 'Frontend Developer', 'the card names the job')
  check(await none.card.locator('.posting-facts').count() === 0, 'the card has no lines under the job')
} finally {
  await x.ctx.close()
  rmSync(x.profile, { recursive: true, force: true, maxRetries: 5 })
}

console.log(failed ? `${failed} check(s) failed.` : 'All checks passed.')
process.exit(failed ? 1 : 0)
