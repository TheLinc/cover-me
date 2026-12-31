// People can reread the posting a letter was written for, in the extension's History and on
// the dashboard (#546), end to end: the built extension on a Free and a Pro account on the
// local stack, the functions served against the mock Anthropic server, a made-up Lever posting.
// Usage, from extension/, with the local stack running, the website on :3100 (`pnpm dev` in
// web/ with .env.localdb), and an extension built with `vite build --mode localdb`
// (stops any running `functions serve`):
//   pnpm e2e:posting-text [--out <dir>]
import { mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Page } from 'playwright'
import { startMockAnthropic } from '../../backend/tests/mock-anthropic'
import { freePort, serveTestFunctions } from '../../backend/scripts/serve-test-functions.mjs'
import { generateFromPastedJob, launchExtension, readTab, seedHostedSession, seedOwnKey } from './e2e'
import { account, addSavedJob, API, deleteAccounts, openSiteFrom, savedJobs, settled, uploadResume, WEB, type Account } from './e2e-accounts'

const args = process.argv.slice(2)
const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : join(tmpdir(), 'cover-me-e2e-posting-text')
mkdirSync(out, { recursive: true })

const RESUME = 'Alex Example\nOffice Manager, Initech, 2019 to now\n- Ran the front office for 40 staff\n- Cut supply costs 15%'
const POSTING = 'https://jobs.lever.co/harborpine/7d1c2a9e-0000-4000-8000-000000000546'
const FIRST = 'You will run our Portland studio for a team of 30: vendors, supplies, travel and the front desk.'
const EDITED = 'You will run our Portland and Salem studios for a team of 55, and manage two coordinators.'
const NOTE = /may have changed or been taken down/
let opening = FIRST
const page = () => {
  const description = `<p>Harbor &amp; Pine is hiring an office manager. ${opening}</p><p>What we ask for:</p><ul><li>Three years in office management</li><li>Comfort with budgets and vendor contracts</li><li>A calm way with a busy front desk</li></ul>`
  return `<!doctype html><html><head><title>Harbor & Pine - Office Manager</title>
<script type="application/ld+json">${JSON.stringify({
  '@context': 'https://schema.org', '@type': 'JobPosting', title: 'Office Manager', description,
  hiringOrganization: { '@type': 'Organization', name: 'Harbor & Pine' },
})}</script></head><body><div class="posting-headline"><h2>Office Manager</h2></div><div class="section page-centered">${description}</div></body></html>`
}
const WORKABLE = 'https://apply.workable.com/harborpine/j/0A1B2C3D4E/'
const APPLY = `${WORKABLE}apply/`
const LABELS = ['First name', 'Last name', 'Email', 'Phone', 'Address', 'Resume (PDF, DOC or RTF, up to 12 MB)', 'Cover letter', 'LinkedIn profile', 'Are you legally authorized to work in the United States?', 'Will you now or in the future need sponsorship for a work visa?', 'What is your desired salary?', 'When could you start?', 'How did you hear about this job?', 'Drag and drop your file here, or browse your computer', 'I have read the privacy notice, and I agree to the processing of my personal data for this application', 'Fields marked with an asterisk are required', 'Submit application']
const FORM = `<!doctype html><html><head><title>Submit your application</title></head><body><h1>Submit your application</h1><div>${LABELS.map((l) => `<label>${l}</label><br>`).join('')}</div></body></html>`
const TODAY = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
const OLDER = { title: 'Front Desk Lead', company: 'Harbor & Pine', url: 'https://jobs.lever.co/harborpine/older-job' }

let failed = 0
function check(ok: boolean, what: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`)
  if (!ok) failed++
}
const step = (name: string) => console.log(`Step: ${name}`)

async function openHistory(popup: Page, plan: 'Free' | 'Pro') {
  const loaded = plan === 'Pro' && popup.waitForResponse((r) => r.url().startsWith(`${API}/functions/v1/applications`))
  await popup.getByRole('button', { name: 'History' }).click()
  await loaded
  await popup.getByText('Syncing…').waitFor({ state: 'hidden', timeout: 30_000 })
}

const another = (popup: Page) => popup.getByRole('button', { name: 'Write another' })

async function newLetter(popup: Page) {
  await popup.getByRole('button', { name: 'Generate', exact: true }).click()
  const write = popup.getByRole('button', { name: 'Generate Cover Letter' })
  await write.or(another(popup)).first().waitFor()
  if (await another(popup).isVisible()) await another(popup).click()
  await write.waitFor()
}

async function writeLetter(popup: Page, job: Page) {
  await job.reload()
  await readTab(popup, job, { pageReadAgreed: false })
  await popup.reload()
  await newLetter(popup)
  await popup.getByRole('button', { name: 'Generate Cover Letter' }).click()
  await another(popup).waitFor({ timeout: 60_000 })
}

async function dashboardPosting(site: Page, title = 'Office Manager') {
  await site.goto(`${WEB}/dashboard/applications`)
  await site.getByRole('button', { name: title }).first().click()
  const drawer = site.getByRole('dialog')
  await drawer.waitFor()
  await drawer.getByText(/Three years in office management|legally authorized/).first().waitFor({ timeout: 10_000 }).catch(() => {})
  return drawer
}

async function rereadPosting(plan: 'Free' | 'Pro', a: Account) {
  opening = FIRST
  await uploadResume(a, RESUME)
  await addSavedJob(a.id, OLDER)
  const x = await launchExtension({ hosts: ['https://jobs.lever.co/*'] })
  const shot = (p: Page, name: string) => p.screenshot({ path: join(out, `${plan.toLowerCase()}-${name}.png`) })
  try {
    await x.ctx.route(POSTING, (route) => route.fulfill({ contentType: 'text/html', body: page() }))
    const job = await x.ctx.newPage()
    await job.goto(POSTING)
    const popup = await x.ctx.newPage()
    await popup.setViewportSize({ width: 380, height: 640 })
    await popup.goto(x.popupUrl)
    await seedHostedSession(popup, a.session, RESUME)
    await popup.evaluate((job) => chrome.storage.local.set({
      history: [{ id: crypto.randomUUID(), job: { ...job, description: '' }, letter: 'Dear team,', createdAt: '2026-01-05T10:00:00Z' }],
    }), OLDER)

    step(`${plan}: after writing a letter, History shows the posting it was written for`)
    await writeLetter(popup, job)
    await openHistory(popup, plan)
    const card = popup.locator('.job-card', { hasText: 'Office Manager' })
    await card.waitFor()
    const open = card.getByRole('button', { name: 'Posting' })
    const offered = await open.isVisible()
    check(offered, `${plan}: the Office Manager job in History has a Posting button`)
    if (offered) {
      const sent: string[] = []
      x.ctx.on('request', (r) => { if (/^https?:/.test(r.url())) sent.push(r.url()) })
      await open.click()
      await card.getByText(FIRST).waitFor()
      await popup.waitForTimeout(1000)
      check(sent.length === 0, `${plan}: opening the posting sends no request (${sent.join(', ') || 'none'})`)
      check(await card.getByText('Three years in office management').isVisible(), `${plan}: History shows the whole posting text`)
      check(await card.getByText(TODAY).isVisible(), `${plan}: History shows the date it was saved, ${TODAY}`)
      check(await card.getByText(NOTE).isVisible(), `${plan}: History says the live posting may have changed or been taken down`)
      check(await card.locator(`a[href="${POSTING}"]`).first().isVisible(), `${plan}: History links to the live posting`)
      await shot(popup, '1-history')
    }
    const older = popup.locator('.job-card', { hasText: OLDER.title })
    await older.waitFor()
    check(await older.getByRole('button', { name: 'Posting' }).count() === 0, `${plan}: a job saved without its text has no Posting button in History`)

    step(`${plan}: the dashboard's Applications page shows the same posting`)
    await popup.getByRole('button', { name: 'Settings' }).click()
    const site = await openSiteFrom(x.ctx, popup, /Open your dashboard/)
    await settled(site)
    let drawer = await dashboardPosting(site)
    check(await drawer.getByText(FIRST).isVisible(), `${plan}: the dashboard shows the same posting text`)
    check(await drawer.getByText(`Saved ${TODAY}`).isVisible(), `${plan}: the dashboard shows the date it was saved`)
    check(await drawer.getByText(NOTE).isVisible(), `${plan}: the dashboard says the live posting may have changed or been taken down`)
    check(await drawer.locator(`a[href="${POSTING}"]`).first().isVisible(), `${plan}: the dashboard links to the live posting`)
    await shot(site, '2-dashboard')

    if (plan === 'Pro') {
      step('Pro: the letter is attached above the posting, and opens there')
      check(await drawer.getByRole('button', { name: /^Cover letter/ }).getAttribute('aria-expanded') === 'false', 'Pro: the letter stays closed until it is clicked')
      const [file] = await Promise.all([site.waitForEvent('download'), drawer.getByRole('button', { name: 'Download cover letter' }).click()])
      check(file.suggestedFilename().endsWith('.pdf'), `Pro: the attached letter downloads (${file.suggestedFilename()})`)
      await drawer.getByRole('button', { name: /^Cover letter/ }).click()
      await drawer.getByRole('button', { name: 'Copy letter' }).waitFor()
      check(await drawer.getByText('Dear Acme Team').isVisible() && await drawer.getByText(FIRST).isVisible(), 'Pro: clicking the letter opens it, with the posting still below')
    } else {
      step('Free: a placeholder says where the letters and resumes are')
      const place = drawer.getByText('Free plan files stay in your browser')
      check(await place.isVisible(), 'Free: the placeholder says free plan files stay in the browser')
      check(await drawer.getByRole('link', { name: 'About Pro' }).getAttribute('href') === '/dashboard?upgrade=1#upgrade', 'Free: the placeholder links to the Pro offer')
    }
    await site.goto(`${WEB}/dashboard/applications`)
    await site.getByRole('button', { name: OLDER.title }).first().click()
    await site.getByRole('dialog').waitFor()
    check(await site.getByRole('dialog').getByRole('heading', { name: 'Job posting' }).count() === 0, `${plan}: a job saved without its text has no Posting on the dashboard`)
    await shot(site, '3-dashboard-older')

    step(`${plan}: the employer edits the posting, and a second letter leaves the saved one as it was`)
    opening = EDITED
    await writeLetter(popup, job)
    drawer = await dashboardPosting(site)
    check(await drawer.getByText(FIRST).isVisible() && await drawer.getByText(EDITED).count() === 0, `${plan}: the dashboard still shows the posting the first letter was written for`)
    await openHistory(popup, plan)
    const again = popup.locator('.job-card', { hasText: 'Office Manager' })
    if (offered) {
      await again.getByRole('button', { name: 'Posting' }).click()
      check(await again.getByText(FIRST).isVisible() && await again.getByText(EDITED).count() === 0, `${plan}: History still shows the first version too`)
    }

    step(`${plan}: the saved posting is encrypted, and closed to other accounts`)
    const saved = (await savedJobs(a.id)).find((j) => j.title === 'Office Manager')!
    const stored = String(saved.description_encrypted ?? '')
    check(stored.length > 100 && /^[A-Za-z0-9+/=]+$/.test(stored), `${plan}: the database holds the posting as ciphertext (${stored.slice(0, 16)}…)`)
    const other = await account(plan === 'Free' ? 'hosted_free' : 'hosted_pro')
    const asked = await fetch(`${API}/functions/v1/applications?posting=${saved.id}`, { headers: { Authorization: `Bearer ${other.session.access_token}` } })
    check(asked.status === 404 && !(await asked.text()).includes('Portland'), `${plan}: another account asking for it gets no text (${asked.status})`)

    if (plan === 'Pro') return
    step('With your own API key, a letter saves no job to the server')
    const before = (await savedJobs(a.id)).length
    await x.ctx.route('https://api.anthropic.com/**', async (route) => {
      const url = new URL(route.request().url())
      await route.fulfill({ response: await route.fetch({ url: `http://127.0.0.1:${mockPort}${url.pathname}` }) })
    })
    await seedOwnKey(popup, { provider: 'claude', apiKey: 'sk-ant-e2e', resumeText: RESUME })
    await newLetter(popup)
    await generateFromPastedJob(popup, { title: 'Studio Coordinator', company: 'Harbor & Pine', description: 'Harbor & Pine is hiring a studio coordinator for its Salem office. '.repeat(5) })
    await another(popup).waitFor({ timeout: 60_000 })
    check((await savedJobs(a.id)).length === before, 'With your own API key, the letter saves no job to the server')
    await openHistory(popup, plan)
    const own = popup.locator('.job-card', { hasText: 'Studio Coordinator' })
    await own.waitFor()
    check(await own.getByRole('button', { name: 'Posting' }).isVisible(), 'With your own API key, History still shows the posting from this browser')
  } catch (err) {
    for (const [i, p] of x.ctx.pages().entries()) await p.screenshot({ path: join(out, `failed-${plan}-${i}.png`) }).catch(() => {})
    throw err
  } finally {
    await x.ctx.close()
  }
}

async function startOnApplyPage(plan: 'Free' | 'Pro', a: Account) {
  opening = FIRST
  await uploadResume(a, RESUME)
  const x = await launchExtension({ hosts: ['https://apply.workable.com/*'] })
  try {
    await x.ctx.route(WORKABLE, (route) => route.fulfill({ contentType: 'text/html', body: page() }))
    await x.ctx.route(APPLY, (route) => route.fulfill({ contentType: 'text/html', body: FORM }))
    const job = await x.ctx.newPage()
    const popup = await x.ctx.newPage()
    await popup.setViewportSize({ width: 380, height: 640 })
    await popup.goto(x.popupUrl)
    await seedHostedSession(popup, a.session, RESUME)
    await popup.getByRole('button', { name: 'Settings' }).click()
    const site = await openSiteFrom(x.ctx, popup, /Open your dashboard/)
    await settled(site)

    const write = async (url: string) => {
      await job.goto(url)
      await writeLetter(popup, job)
    }
    const shows = async (title: string, text: string, gone: string[], n: number) => {
      await openHistory(popup, plan)
      const card = popup.locator('.job-card', { hasText: title })
      await card.getByRole('button', { name: 'Posting' }).click()
      const drawer = await dashboardPosting(site, title)
      for (const [where, view] of [['History', card], ['the dashboard', drawer]] as const) {
        const read = await view.innerText()
        check(read.includes(text) && !gone.some((g) => read.includes(g)), `${plan}: ${where} shows "${text}"`)
      }
      check(await popup.locator('.job-card').count() === 1, `${plan}: History has one card for the job`)
      await popup.screenshot({ path: join(out, `${plan.toLowerCase()}-form-${n}-history.png`) })
      await site.screenshot({ path: join(out, `${plan.toLowerCase()}-form-${n}-dashboard.png`) })
    }
    const LABEL = 'Are you legally authorized to work in the United States?'

    step(`${plan}: a first letter written on the apply page saves what that page says`)
    await write(APPLY)
    await shows('Submit your application', LABEL, [FIRST], 1)

    step(`${plan}: after a letter written on the posting itself, the job shows the description, not the form`)
    await write(WORKABLE)
    await shows('Office Manager', FIRST, [LABEL], 2)

    step(`${plan}: the employer edits the posting, and another letter leaves the saved one as it was`)
    opening = EDITED
    await write(WORKABLE)
    await shows('Office Manager', FIRST, [LABEL, EDITED], 3)

    step(`${plan}: another letter written on the apply page leaves it too`)
    await write(APPLY)
    await shows('Office Manager', FIRST, [LABEL, EDITED], 4)
  } catch (err) {
    for (const [i, p] of x.ctx.pages().entries()) await p.screenshot({ path: join(out, `failed-form-${plan}-${i}.png`) }).catch(() => {})
    throw err
  } finally {
    await x.ctx.close()
  }
}

const mockPort = await freePort()
const mock = await startMockAnthropic(Number(mockPort))
const { stop, log } = await serveTestFunctions(mockPort)
try {
  await rereadPosting('Free', await account('hosted_free'))
  await rereadPosting('Pro', await account('hosted_pro'))
  await startOnApplyPage('Free', await account('hosted_free'))
  await startOnApplyPage('Pro', await account('hosted_pro'))

  step('The privacy page says the posting is saved and encrypted')
  const privacy = await (await fetch(`${WEB}/privacy`)).text()
  check(privacy.includes('description as it was the first time you generated for it'), 'the privacy page says the description is saved')
  check(privacy.includes('description of every saved job is encrypted'), 'the privacy page says the description is encrypted')
} catch (err) {
  console.log('functions log:', log().slice(-4000))
  throw err
} finally {
  await deleteAccounts()
  stop()
  mock.close()
}

console.log(failed ? `${failed} check(s) failed. Screenshots in ${out}` : `All checks passed. Screenshots in ${out}`)
process.exit(failed ? 1 : 0)
