// "Did you apply?" and "Did they get back to you?" (#540), end to end: the built extension signed
// in to a free account on the local stack, the functions served against the mock Anthropic server,
// and made-up Lever postings served by the test. The panel's clock is moved to pass the days.
// Usage, from extension/, with the local stack running, the website on VITE_WEB_URL (`pnpm dev`
// in web/ with .env.localdb), and an extension built with `vite build --mode localdb`
// (stops any running `functions serve`):
//   pnpm e2e:check-in [--out <dir>] [--dist <dir>]
import { mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { startMockAnthropic } from '../../backend/tests/mock-anthropic'
import { freePort, serveTestFunctions } from '../../backend/scripts/serve-test-functions.mjs'
import type { CoverLetter } from '../src/types'
import { launchExtension, seedHostedSession, seedOwnKey } from './e2e'
import { API, RESUME, account, addSavedJob, deleteAccounts, openSiteFrom, savedJobs, settled, uploadResume } from './e2e-accounts'

const args = process.argv.slice(2)
const arg = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined)
const out = arg('--out') ?? join(tmpdir(), 'cover-me-e2e-check-in')
mkdirSync(out, { recursive: true })

const job = (slug: string, id: number, title: string, company: string) => ({
  title, company, url: `https://jobs.lever.co/${slug}/7d1c2a9e-0000-4000-8000-00000054000${id}`,
  description: `${company} is hiring a ${title.toLowerCase()} for our Portland studio: vendors, supplies, travel, and the front desk. You will keep a team of 30 running smoothly. `.repeat(3),
})
const HARBOR = job('harborpine', 1, 'Office Manager', 'Harbor & Pine')
const FERN = job('fernstudio', 2, 'Studio Manager', 'Fern Studio')
const OAKLINE = job('oakline', 3, 'Front Desk Lead', 'Oakline Dental')
const pageOf = (j: typeof HARBOR) => `<!doctype html><html><head><title>${j.company} - ${j.title}</title>
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'JobPosting', title: j.title, description: j.description, hiringOrganization: { '@type': 'Organization', name: j.company } })}</script></head>
<body style="font:16px system-ui;max-width:640px;margin:40px auto"><div class="posting-headline"><h2>${j.title}</h2></div><div class="section page-centered"><p>${j.description}</p></div></body></html>`

let failed = 0
function check(ok: boolean, what: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`)
  if (!ok) failed++
}
const step = (name: string) => console.log(`Step: ${name}`)

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE

const mockPort = await freePort()
const mock = await startMockAnthropic(Number(mockPort))
const { stop, log } = await serveTestFunctions(mockPort)
const x = await launchExtension({ dist: arg('--dist'), hosts: ['https://jobs.lever.co/*', 'https://harborpine.example/*'] })
try {
  for (const j of [HARBOR, FERN, OAKLINE]) await x.ctx.route(j.url, (route) => route.fulfill({ contentType: 'text/html', body: pageOf(j) }))
  await x.ctx.route('https://harborpine.example/', (route) => route.fulfill({ contentType: 'text/html', body: '<title>Harbor & Pine</title><p>We build furniture.</p>' }))
  const user = await account('hosted_free')
  await uploadResume(user, RESUME)

  const posting = await x.ctx.newPage()
  await posting.goto(HARBOR.url)
  const panel = await x.ctx.newPage()
  await panel.setViewportSize({ width: 380, height: 640 })
  await panel.goto(x.popupUrl)
  await seedHostedSession(panel, user.session, RESUME)
  const tabId = await panel.evaluate(async (url) => (await chrome.tabs.query({ url }))[0].id, HARBOR.url)
  await panel.goto(`${x.popupUrl}?tab=${tabId}`)

  await panel.addInitScript(() => {
    const seen: number[] = []
    Object.assign(window, { cardHeights: seen })
    setInterval(() => {
      const height = document.querySelector('.template-reveal:has(.check-in)')?.clientHeight ?? 0
      if (height !== seen[seen.length - 1]) seen.push(height)
    }, 16)
  })
  const glided = async (to: 'open' | 'shut', what: string) => {
    await panel.waitForTimeout(500)
    const heights = await panel.evaluate(() => (window as unknown as { cardHeights: number[] }).cardHeights.splice(0))
    check(heights.length > 4 && (heights[heights.length - 1] === 0) === (to === 'shut'), `${what} (${heights.join(', ')} px)`)
  }

  let now = Date.now()
  const openPanel = async (later: number, url = posting.url()) => {
    now += later
    await panel.bringToFront()
    await panel.clock.setFixedTime(now)
    if (posting.url() !== url) await posting.goto(url)
    await panel.reload()
  }
  const card = panel.locator('.template-reveal.is-shown .check-in')
  const row = panel.locator('.applied-row .is-shown .applied-pane:not([inert])')
  const buttons = panel.locator('.letter-actions')
  const asks = (question: string) => card.getByText(question, { exact: true }).waitFor({ timeout: 20_000 })
  const answer = (name: string) => card.getByRole('button', { name, exact: true }).click()
  const rowAsks = () => row.getByRole('button', { name: 'Yes', exact: true }).waitFor({ timeout: 20_000 })
  const rowAnswer = (name: string) => row.getByRole('button', { name, exact: true }).click()
  const rowClosed = async (what: string) => {
    await panel.waitForFunction(() => !document.querySelector('.applied-row .is-shown') && document.querySelector('.applied-row')!.clientHeight === 0, undefined, { timeout: 10_000 })
    check(true, what)
  }
  const quiet = async (what: string) => {
    await panel.getByRole('button', { name: 'Generate Cover Letter' }).or(panel.getByRole('button', { name: 'Write another' })).first().waitFor()
    await panel.waitForLoadState('networkidle')
    check(await card.count() === 0 && await panel.locator('.applied-row .is-shown').count() === 0, what)
  }
  const shot = (name: string) => panel.screenshot({ path: join(out, `${name}.png`) })
  const saved = async (company: string) => (await savedJobs(user.id)).find((j) => j.company === company)!

  step('A free account writes a letter for Office Manager at Harbor & Pine, and nothing asks yet')
  await panel.reload()
  await panel.getByText('Office Manager').first().waitFor()
  await panel.getByRole('button', { name: 'Generate Cover Letter' }).click()
  await panel.getByRole('button', { name: 'Write another' }).waitFor({ timeout: 60_000 })
  now = Date.now()
  await quiet('no question on a letter written a moment ago')

  await panel.evaluate((firstAt) => chrome.storage.local.set({ generationCount: { count: 3, firstAt } }), new Date(now - 2 * DAY).toISOString())
  const rating = panel.getByText('Is Cover Me saving you time?')
  step('Copying the letter brings up "Did you apply?" above the buttons')
  await buttons.getByRole('button', { name: 'Copy' }).click()
  await rowAsks()
  await panel.waitForTimeout(400)
  await shot('1-did-you-apply')
  const height = await panel.locator('.applied-row').evaluate((el) => el.clientHeight)
  check(height < 80, `the question is one row (${height} px)`)
  await panel.setViewportSize({ width: 320, height: 640 })
  check(await row.evaluate((el) => el.scrollWidth <= el.clientWidth), 'the row fits a 320 px panel')
  await panel.setViewportSize({ width: 380, height: 640 })

  step('Not yet closes it, and it comes back at the next download or the next day')
  check(await rating.count() === 0, 'the rating card waits for the answer')
  await row.getByRole('button', { name: 'Not yet' }).press('Enter')
  await rowClosed('the row is gone')
  check(await buttons.getByRole('button').first().evaluate((el) => el === document.activeElement), 'the keyboard is back on the first button')
  await panel.getByRole('button', { name: 'Not now' }).press('Enter')
  check(await buttons.getByRole('button').first().evaluate((el) => el === document.activeElement), 'and again after the rating card')
  await openPanel(MINUTE)
  await quiet('no question again the same day')
  await Promise.all([panel.waitForEvent('download'), buttons.getByRole('button', { name: 'PDF' }).click()])
  await rowAsks()
  await rowAnswer('Not yet')
  await rowClosed('the row is gone again')
  await openPanel(DAY)
  await rowAsks()

  step('A Yes by mistake can be undone')
  await rowAnswer('Yes')
  await rowAnswer('Undo')
  await rowAsks()
  check((await saved('Harbor & Pine')).applied_at === null, 'the date is gone from the job')

  step('Yes slides to "Applied", then the row closes by itself')
  await rowAnswer('Yes')
  await row.getByRole('link', { name: 'My applications' }).waitFor()
  await panel.waitForTimeout(500)
  await shot('2-yes')
  await panel.mouse.move(5, 5)
  await rowClosed('the row closed by itself')
  const appliedAt = (await saved('Harbor & Pine')).applied_at as string

  step('The date is on the board card')
  check(Date.now() - Date.parse(appliedAt) < 5 * MINUTE, 'the job has the date they applied')
  await panel.getByRole('button', { name: 'Settings' }).click()
  const site = await openSiteFrom(x.ctx, panel, /Open your dashboard/)
  await settled(site)
  const openBoard = async () => {
    await site.bringToFront()
    await site.goto(new URL('/dashboard/applications', site.url()).href)
    await site.getByRole('article').first().waitFor()
  }
  const column = (name: string) => site.getByRole('region', { name: new RegExp(`^${name}`) })
  await openBoard()
  const today = new Date(appliedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  check((await column('Applied').getByRole('article').textContent())!.includes(`Applied ${today}`), `the board card says Applied ${today}`)
  await site.screenshot({ path: join(out, '3-board-applied.png') })

  step('A week later, on any page, it asks if they got back to them')
  await panel.evaluate(() => chrome.storage.local.set({ activePage: 'generate' }))
  await openPanel(6 * DAY)
  await quiet('no question before the week is up')
  await openPanel(DAY, 'https://harborpine.example/')
  await asks('Did Harbor & Pine get back to you?')
  await glided('open', 'the card grows in')
  await shot('4-did-they-reply')

  step('Interview moves the job to Interviewing on the board')
  await answer('Interview')
  await asks('You got an interview!')
  await shot('5-interview')
  await panel.evaluate(() => { (window as unknown as { cardHeights: number[] }).cardHeights.length = 0 })
  await card.getByRole('button', { name: 'Dismiss' }).click()
  await glided('shut', 'the card shrinks away')
  await openBoard()
  check((await column('Interviewing').getByRole('article').textContent())!.includes('Office Manager'), 'Office Manager is in Interviewing')

  step('Two more jobs, asked at the top when the letter is not on screen, and again at a copy')
  for (const j of [FERN, OAKLINE]) await addSavedJob(user.id, { title: j.title, company: j.company, url: j.url })
  const letters: CoverLetter[] = [FERN, OAKLINE].map((j) => ({ id: j.url, job: j, letter: 'Dear team', createdAt: new Date(Date.now() - DAY).toISOString(), account: user.id }))
  await panel.evaluate(async (more) => {
    const { history = [] } = await chrome.storage.local.get('history')
    await chrome.storage.local.set({ history: [...more, ...history] })
  }, letters)
  await panel.getByRole('button', { name: 'Write another' }).click()
  await panel.getByRole('button', { name: 'Generate Cover Letter' }).waitFor()
  for (const j of [FERN, OAKLINE]) {
    await openPanel(MINUTE, j.url)
    await asks('Did you apply?')
    await card.getByText(`${j.title} at ${j.company}`).waitFor()
    if (j === OAKLINE) {
      await answer('Yes')
      await card.getByText(/^Good luck!/).waitFor()
      continue
    }
    await shot('4a-reopened-posting')
    await panel.clock.setFixedTime(Date.now())
    await panel.evaluate(() => {
      new MutationObserver(() => { if (document.querySelector('.applied-row .is-shown')) document.title = 'asked' }).observe(document.body, { subtree: true, childList: true, attributes: true })
    })
    await panel.getByRole('button', { name: 'Generate Cover Letter' }).click()
    await buttons.getByRole('button', { name: 'Copy' }).waitFor({ timeout: 60_000 })
    await quiet('no question on the new letter before it is copied')
    check(await panel.title() !== 'asked', 'the question left open does not flash over the new letter')
    await panel.clock.setFixedTime(Date.now())
    await buttons.getByRole('button', { name: 'Copy' }).click()
    await rowAnswer('Yes')
    await row.getByRole('link', { name: 'My applications' }).waitFor()
    await panel.getByRole('button', { name: 'Write another' }).click()
    await quiet('the confirmation goes away with the letter')
  }

  step('Rejected closes the job with the reason')
  await openPanel(7 * DAY, 'https://harborpine.example/')
  await asks('Did Fern Studio get back to you?')
  await answer('Rejected')
  await asks('Closed as rejected')
  await answer('Undo')
  await asks('Did Fern Studio get back to you?')
  check((await saved('Fern Studio')).stage === 'applied', 'Undo puts the job back in Applied')
  await answer('Rejected')
  await asks('Closed as rejected')

  step('Not yet asks once more a week later, then closes it as no reply')
  await openPanel(MINUTE)
  await asks('Did Oakline Dental get back to you?')
  await answer('Not yet')
  await asks("We'll ask once more about Front Desk Lead at Oakline Dental in a week.")
  await openPanel(6 * DAY)
  await quiet('no question before the second week is up')
  await openPanel(DAY)
  await asks('Did Oakline Dental get back to you?')
  await shot('6-last-ask')
  await answer('No, close it')
  await asks('Closed as no reply')
  await openPanel(60 * DAY)
  await quiet('no more questions, two months later')
  await openBoard()
  const closed = async (company: string) => (await column('Closed').getByRole('article').filter({ hasText: company }).textContent())!
  check((await closed('Fern Studio')).includes('Rejected'), 'Fern Studio is in Closed with Rejected')
  check((await closed('Oakline Dental')).includes('No reply'), 'Oakline Dental is in Closed with No reply')
  await site.screenshot({ path: join(out, '7-board-closed.png') })

  step('With your own key the same cards show, and nothing is sent')
  const sent: string[] = []
  x.ctx.on('request', (r) => { if (r.url().startsWith(API)) sent.push(r.url()) })
  await seedOwnKey(panel, { provider: 'claude', apiKey: 'sk-mock', resumeText: RESUME })
  await panel.evaluate((letter) => chrome.storage.local.set({ history: [letter], checkIns: {} }), { ...letters[0], account: undefined })
  sent.length = 0
  await openPanel(MINUTE, FERN.url)
  await asks('Did you apply?')
  const doubleClick = async (name: string) => {
    await panel.waitForTimeout(700)
    const at = (await card.getByRole('button', { name, exact: true }).boundingBox())!
    for (const pause of [150, 300]) {
      await panel.mouse.click(at.x + at.width / 2, at.y + at.height / 2)
      await panel.waitForTimeout(pause)
    }
  }
  await doubleClick('Yes')
  check(await card.getByText(/^Good luck!/).isVisible(), 'a double click on Yes does not undo it')
  await doubleClick('Undo')
  check(await card.getByText('Did you apply?', { exact: true }).isVisible(), 'a double click on Undo does not answer again')
  await answer('Yes')
  await card.getByText(/^Good luck!/).waitFor()
  await openPanel(7 * DAY)
  await asks('Did Fern Studio get back to you?')
  await answer('Rejected')
  await asks("Studio Manager at Fern Studio. We won't ask about it again.")
  await shot('8-own-key')
  check(sent.length === 0, `no request reached our server (${sent.length})`)
} catch (err) {
  for (const [i, p] of x.ctx.pages().entries()) await p.screenshot({ path: join(out, `failed-${i}.png`) }).catch(() => {})
  console.log('functions log:', log().slice(-3000))
  throw err
} finally {
  await x.ctx.close()
  await deleteAccounts()
  stop()
  mock.close()
}

console.log(failed ? `${failed} check(s) failed. Screenshots in ${out}` : `All checks passed. Screenshots in ${out}`)
process.exit(failed ? 1 : 0)
