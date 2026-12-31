// Files deleted on the dashboard leave the extension too, once History is opened, and on Free a
// job deleted in either place is gone from both (#682), end to end: the built extension signed in to
// a Pro and then a Free account on the local stack, the real dashboard, the functions served
// against the mock Anthropic server, a made-up Lever posting.
// Usage, from extension/, with the local stack running, the website on :3100 (`pnpm dev` in
// web/ with .env.localdb), and an extension built with `vite build --mode localdb`
// (stops any running `functions serve`):
//   pnpm e2e:dashboard-delete [--out <dir>]
import { mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Page, Request, Route } from 'playwright'
import { startMockAnthropic } from '../../backend/tests/mock-anthropic'
import { freePort, serveTestFunctions } from '../../backend/scripts/serve-test-functions.mjs'
import type { CoverLetter, TailoredHistoryEntry } from '../src/types'
import { launchExtension, readTab, seedHostedSession } from './e2e'
import { account, addSavedJob, API, deleteAccounts, openSiteFrom, savedJobs, RESUME, settled, uploadResume, WEB, type Account } from './e2e-accounts'

const args = process.argv.slice(2)
const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : join(tmpdir(), 'cover-me-e2e-dashboard-delete')
mkdirSync(out, { recursive: true })

const POSTING = 'https://jobs.lever.co/harborpine/7d1c2a9e-0000-4000-8000-000000000682'
const description = '<p>Harbor &amp; Pine is hiring an office manager to run its Portland studio: vendors, supplies, travel and the front desk for a team of 30.</p>'.repeat(3)
const POSTING_PAGE = `<!doctype html><html><head><title>Harbor & Pine - Office Manager</title>
<script type="application/ld+json">${JSON.stringify({
  '@context': 'https://schema.org', '@type': 'JobPosting', title: 'Office Manager', description,
  hiringOrganization: { '@type': 'Organization', name: 'Harbor & Pine' },
})}</script></head><body><div class="posting-headline"><h2>Office Manager</h2></div><div class="section page-centered">${description}</div></body></html>`

let failed = 0
function check(ok: boolean, what: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`)
  if (!ok) failed++
}
const step = (name: string) => console.log(`Step: ${name}`)

const jobFor = (title: string) => ({ title, company: 'Harbor & Pine', description: '', url: `https://jobs.lever.co/harborpine/${title.toLowerCase().replace(/ /g, '-')}` })
const letterFor = (title: string, createdAt: string, account?: string): CoverLetter => ({
  id: crypto.randomUUID(), job: jobFor(title), createdAt, ...(account && { account }),
  letter: `Dear team,\n\nThe ${title} opening caught my eye.\n\nI run a calm front office.\n\nI would like to talk about the ${title} work.\n\nKind regards,\n\nAlex Example`,
})
const resumeFor = (title: string, createdAt: string, account?: string): TailoredHistoryEntry => ({
  id: crypto.randomUUID(), job: jobFor(title), createdAt, ...(account && { account }),
  resume: {
    name: 'Alex Example', phone: '', email: 'alex@example.com', website: '',
    experience: [{ title: 'Office Manager', company: 'Fernhill Dental', location: '', dates: '2019 - now', bullets: ['Ran the front office for 40 staff.'] }],
    education: [], atsScore: 85,
  },
})

async function saveToAccount(a: Account, letters: CoverLetter[], tailored: TailoredHistoryEntry[]) {
  const res = await fetch(`${API}/functions/v1/applications`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${a.session.access_token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ letters, tailored }),
  })
  const saved = await res.json()
  if (saved.letters?.length !== letters.length || saved.tailored?.length !== tailored.length) throw new Error(`not saved: ${res.status} ${JSON.stringify(saved)}`)
}

async function addLocally(popup: Page, letters: CoverLetter[], tailored: TailoredHistoryEntry[]) {
  await popup.evaluate(async ({ letters, tailored }) => {
    const had = await chrome.storage.local.get(['history', 'tailoredHistory'])
    await chrome.storage.local.set({ history: [...letters, ...(had.history ?? [])], tailoredHistory: [...tailored, ...(had.tailoredHistory ?? [])] })
  }, { letters, tailored })
}

const stored = (popup: Page) => popup.evaluate(async () => {
  const { history = [], tailoredHistory = [] } = await chrome.storage.local.get(['history', 'tailoredHistory'])
  type Saved = { job: { title: string } }
  return [...history.map((e: Saved) => `${e.job.title} letter`), ...tailoredHistory.map((e: Saved) => `${e.job.title} resume`)].sort()
})

async function openHistory(popup: Page, isAsk = isCheck) {
  await popup.getByRole('button', { name: 'Generate', exact: true }).click()
  const [asked] = await Promise.all([popup.waitForRequest(isAsk, { timeout: 5_000 }).catch(() => null), popup.getByRole('button', { name: 'History' }).click()])
  await asked?.response()
  await popup.getByText('Syncing…').waitFor({ state: 'hidden', timeout: 30_000 })
  return !!asked
}
const isCheck = (r: Request) =>
  r.method() === 'POST' && r.url() === `${API}/functions/v1/applications` && !!r.postData()?.includes('"check":true')

const isJobList = (r: Request) => r.method() === 'GET' && r.url().startsWith(`${API}/functions/v1/applications?summary=1`)

async function openOnDashboard(site: Page, title: string) {
  await site.goto(`${WEB}/dashboard/applications`)
  await site.getByRole('button', { name: title }).first().click()
  const sheet = site.getByRole('dialog')
  await sheet.waitFor()
  return sheet
}

async function makeBoth(popup: Page, job: Page) {
  await job.goto(POSTING)
  await readTab(popup, job, { pageReadAgreed: true })
  await popup.reload()
  await popup.getByRole('button', { name: 'Generate Cover Letter' }).click()
  await popup.getByRole('button', { name: 'Write another' }).click({ timeout: 60_000 })
  await popup.getByRole('button', { name: 'Tailor Resume to Job' }).click()
  await popup.getByRole('button', { name: 'Tailor another' }).waitFor({ timeout: 60_000 })
}

async function becomes(popup: Page, want: string[], what: string) {
  let now: string[] = []
  for (let i = 0; i < 40 && now.join() !== want.join(); i++) {
    now = await stored(popup)
    await popup.waitForTimeout(250)
  }
  check(now.join() === want.join(), `${what} (${now.join(', ')})`)
}

async function freePlan() {
  const x = await launchExtension({ hosts: ['https://jobs.lever.co/*'] })
  try {
    const free = await account('hosted_free')
    await uploadResume(free, RESUME)
    await x.ctx.route(POSTING, (route) => route.fulfill({ contentType: 'text/html', body: POSTING_PAGE }))
    x.ctx.setDefaultTimeout(20_000)
    const popup = await x.ctx.newPage()
    await popup.setViewportSize({ width: 380, height: 640 })
    await popup.goto(x.popupUrl)
    await seedHostedSession(popup, free.session, RESUME)
    const both = (...titles: string[]) => titles.flatMap((t) => [`${t} letter`, `${t} resume`]).sort()
    const inAccount = async () => (await savedJobs(free.id)).map((j) => j.title).sort().join()

    step('Free: the extension holds files from before the update, and the account holds two of their jobs')
    const old = '2026-01-05T10:00:00.000Z'
    for (const title of ['Travel Coordinator', 'Facilities Lead']) await addSavedJob(free.id, { title, company: 'Harbor & Pine', url: `${jobFor(title).url}?utm_source=board` })
    const titles = ['Travel Coordinator', 'Facilities Lead', 'Night Auditor']
    const source = await popup.evaluate(async () => {
      for (let i = 0; i < 80; i++) {
        const { resume } = await chrome.storage.local.get('resume')
        if (resume?.accountId) return { filename: resume.filename, uploadedAt: resume.uploadedAt ?? resume.updatedAt }
        await new Promise((r) => setTimeout(r, 250))
      }
      throw new Error('the resume never synced')
    })
    await addLocally(popup,
      titles.map((t) => ({ ...letterFor(t, old), source })),
      titles.map((t) => { const e = resumeFor(t, old); return { ...e, resume: { ...e.resume, source } } }))
    await openHistory(popup, isJobList)
    await becomes(popup, both(...titles), 'Night Auditor, deleted on the dashboard before the update, keeps its files')

    step('Free: make a letter and a resume')
    await popup.getByRole('button', { name: 'Generate', exact: true }).click()
    await makeBoth(popup, await x.ctx.newPage())
    check(await inAccount() === 'Facilities Lead,Office Manager,Travel Coordinator', `the account holds the three jobs (${await inAccount()})`)

    step('Free: deleting a job in the extension deletes it from the dashboard')
    await popup.bringToFront()
    await openHistory(popup, isJobList)
    const facilities = popup.locator('.job-card', { hasText: 'Facilities Lead' })
    const question = popup.getByRole('alertdialog', { name: 'Delete this job everywhere?' })
    const dontShow = question.getByRole('checkbox', { name: "Don't show this again" })
    await facilities.getByRole('button', { name: 'Delete' }).evaluate(async (del: HTMLElement) => {
      del.click()
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      document.querySelector<HTMLElement>('[role=alertdialog] .btn-danger')!.click()
    })
    check(await question.isVisible(), "a double-click that lands on the question's Delete doesn't confirm it")
    check((await question.innerText()).includes('letters and resumes on every computer where you use Cover Me'), 'Delete first warns that the files go from every computer')
    check(await question.getByRole('button', { name: 'Cancel' }).evaluate((b) => b === document.activeElement), 'Cancel has the focus')
    check(await facilities.getByRole('button', { name: 'View' }).isVisible(), 'View stays there, so the files can be downloaded first')
    await popup.screenshot({ path: join(out, 'free-0-warning.png') })
    await dontShow.check()
    await question.getByRole('button', { name: 'Cancel' }).click()
    await question.waitFor({ state: 'hidden' })
    check(await facilities.getByRole('button', { name: 'Delete' }).count() === 1, 'Cancel deletes nothing')
    await facilities.getByRole('button', { name: 'Delete' }).click()
    check(await dontShow.isChecked() === false, "a tick of Don't show this again followed by Cancel doesn't count")
    await dontShow.check()
    await question.getByRole('button', { name: 'Delete' }).click()
    await popup.waitForTimeout(2_500)
    await facilities.getByRole('button', { name: 'Undo' }).click()
    await facilities.getByRole('button', { name: 'Delete' }).click()
    await popup.waitForTimeout(2_500)
    check(await facilities.getByRole('button', { name: 'Undo' }).isVisible(), 'a second delete of the same job gets its own five seconds of Undo')
    await facilities.getByRole('button', { name: 'Undo' }).click()
    await popup.reload()
    await openHistory(popup, isJobList)
    await facilities.getByRole('button', { name: 'Delete' }).click()
    await facilities.getByRole('button', { name: 'Undo' }).waitFor()
    check(await question.count() === 0, "after Don't show this again and Delete, Delete doesn't ask when Cover Me is opened again")
    await popup.screenshot({ path: join(out, 'free-1-deleted.png') })
    await becomes(popup, both('Travel Coordinator', 'Night Auditor', 'Office Manager'), 'its files leave the extension')
    check(await inAccount() === 'Office Manager,Travel Coordinator', `the job leaves the account (${await inAccount()})`)

    await popup.getByRole('button', { name: 'Settings' }).click()
    const site = await openSiteFrom(x.ctx, popup, /Open your dashboard/)
    await settled(site)
    await site.goto(`${WEB}/dashboard/applications`)
    await site.getByRole('button', { name: 'Office Manager' }).first().waitFor()
    check(await site.getByRole('button', { name: 'Facilities Lead' }).count() === 0, 'the dashboard no longer lists it')

    step('Free: delete an old job and a new one on the dashboard')
    for (const title of ['Travel Coordinator', 'Office Manager']) {
      await (await openOnDashboard(site, title)).getByRole('button', { name: `Actions for ${title}` }).click()
      await site.getByRole('menuitem', { name: 'Delete' }).click()
      const dialog = site.getByRole('alertdialog')
      check((await dialog.innerText()).includes('The extension may also delete its letters and resumes, on every computer where you use it.') && (await dialog.innerText()).includes("download any you want to keep from the extension first"), `the question for ${title} warns about the files in the extension`)
      await site.screenshot({ path: join(out, 'free-2-question.png') })
      await dialog.getByRole('button', { name: 'Delete' }).click()
      await site.getByText('Application deleted').first().waitFor()
      await dialog.waitFor({ state: 'hidden' })
    }

    step('Free: a job list that fails or is cut short removes nothing')
    const kept = both('Travel Coordinator', 'Night Auditor', 'Office Manager')
    await popup.bringToFront()
    const answers: Record<string, (route: Route) => Promise<void>> = {
      'no connection': (route) => route.abort(),
      'a server error (500)': (route) => route.fulfill({ status: 500, json: { error: 'Failed to fetch applications' } }),
      'an answer that is not JSON': (route) => route.fulfill({ status: 200, body: '<html>' }),
      'an answer without the list': (route) => route.fulfill({ status: 200, json: { hasMore: false } }),
      'a list that says there is more but never ends': (route) => route.fulfill({ status: 200, json: { applications: [], hasMore: true } }),
    }
    for (const [name, answer] of Object.entries(answers)) {
      const handler = (route: Route) => (isJobList(route.request()) ? answer(route) : route.fallback())
      await popup.route(/\/functions\/v1\/applications/, handler)
      const asked = await openHistory(popup, isJobList)
      await popup.waitForTimeout(500)
      await popup.unroute(/\/functions\/v1\/applications/, handler)
      check(asked && (await stored(popup)).join() === kept.join(), `${name}: every file is still there`)
    }

    step('Free: opening History removes the files of the jobs deleted on the dashboard, and no others')
    await openHistory(popup, isJobList)
    await becomes(popup, both('Night Auditor'), 'only Night Auditor is left')
    await popup.screenshot({ path: join(out, 'free-3-history.png') })

    step('With an own key or signed out, a delete reaches only this browser, so it goes ahead with Undo and no question')
    await popup.evaluate(async () => {
      const { settings } = await chrome.storage.local.get('settings')
      await chrome.storage.local.set({ settings: { ...settings, mode: 'byok' } })
      await chrome.storage.local.remove('deleteWarningOff')
    })
    for (const who of ['own key', 'signed out']) {
      if (who === 'signed out') await popup.evaluate(async () => {
        const { settings } = await chrome.storage.local.get('settings')
        await chrome.storage.local.set({ settings: { ...settings, mode: 'hosted' } })
        await chrome.storage.local.remove('session')
      })
      await popup.reload()
      await popup.getByRole('button', { name: 'History' }).click()
      await popup.locator('.job-card', { hasText: 'Night Auditor' }).getByRole('button', { name: 'Delete' }).click()
      await popup.getByRole('button', { name: 'Undo' }).waitFor()
      check(await question.count() === 0, `${who}: Delete does not ask`)
      await popup.getByRole('button', { name: 'Undo' }).click()
    }
  } catch (err) {
    for (const [i, p] of x.ctx.pages().entries()) await p.screenshot({ path: join(out, `free-failed-${i}.png`) }).catch(() => {})
    throw err
  } finally {
    await x.ctx.close()
  }
}

const mockPort = await freePort()
const mock = await startMockAnthropic(Number(mockPort))
const { stop, log } = await serveTestFunctions(mockPort)
const x = await launchExtension({ hosts: ['https://jobs.lever.co/*'] })
try {
  const pro = await account('hosted_pro')
  await uploadResume(pro, RESUME)
  await x.ctx.route(POSTING, (route) => route.fulfill({ contentType: 'text/html', body: POSTING_PAGE }))
  x.ctx.setDefaultTimeout(20_000)
  const errors: string[] = []
  x.ctx.on('weberror', (e) => { if (e.page()?.url().startsWith('chrome-extension:')) errors.push(e.error().message) })

  const popup = await x.ctx.newPage()
  await popup.setViewportSize({ width: 380, height: 640 })
  await popup.goto(x.popupUrl)
  await seedHostedSession(popup, pro.session, RESUME)

  step('A Pro user has letters and resumes for several jobs, in the extension and in the account')
  const old = '2026-01-05T10:00:00.000Z'
  const older = { letter: letterFor('Front Desk Lead', old, pro.id), resume: resumeFor('Front Desk Lead', old, pro.id) }
  const newer = Array.from({ length: 30 }, (_, i) => letterFor(`Coordinator ${i + 1}`, '2026-06-01T10:00:00.000Z'))
  await saveToAccount(pro, [older.letter, ...newer], [older.resume])

  const job = await x.ctx.newPage()
  await makeBoth(popup, job)

  const now = new Date().toISOString()
  const mine = {
    letters: [letterFor('Travel Coordinator', now, pro.id), letterFor('Facilities Lead', now, pro.id)],
    tailored: [resumeFor('Travel Coordinator', now, pro.id), resumeFor('Facilities Lead', now, pro.id)],
  }
  await saveToAccount(pro, mine.letters, mine.tailored)
  await addLocally(popup,
    [...mine.letters, older.letter, letterFor('Studio Coordinator', old), letterFor('Payroll Clerk', old, 'other')],
    [...mine.tailored, older.resume, resumeFor('Studio Coordinator', old), resumeFor('Payroll Clerk', old, 'other')])
  const all = await stored(popup)
  check(all.length === 12, `the extension holds a letter and a resume for 6 jobs (${all.length} entries)`)

  const made = await popup.evaluate(async () => (await chrome.storage.local.get('tailoredHistory')).tailoredHistory.find((e: { job: { title: string } }) => e.job.title === 'Office Manager'))
  check(made.account === pro.id, 'the resume tailored just now is saved to the account')
  const editor = await x.ctx.newPage()
  await editor.goto(x.popupUrl.replace('popup/index.html', `editor/index.html?id=${made.id}`))
  const summary = editor.getByText(made.resume.experience[0].bullets[0]).first()
  await summary.waitFor()

  step('On the dashboard, delete one letter, one resume and a whole job')
  await popup.bringToFront()
  await popup.getByRole('button', { name: 'Settings' }).click()
  const site = await openSiteFrom(x.ctx, popup, /Open your dashboard/)
  await settled(site)
  const confirm = () => site.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click()
  await (await openOnDashboard(site, 'Facilities Lead')).getByRole('button', { name: /^Delete cover letter/ }).click()
  await confirm()
  await site.getByText('Cover letter deleted').waitFor()
  await (await openOnDashboard(site, 'Office Manager')).getByRole('button', { name: /^Delete tailored resume/ }).click()
  await confirm()
  await site.getByText('Tailored resume deleted').waitFor()
  await (await openOnDashboard(site, 'Travel Coordinator')).getByRole('button', { name: 'Actions for Travel Coordinator' }).click()
  await site.getByRole('menuitem', { name: 'Delete' }).click()
  await confirm()
  await site.getByText('Application deleted').waitFor()

  step('A check that fails, is refused or cannot be read removes nothing')
  const answers: Record<string, (route: Route) => Promise<void>> = {
    'no connection': (route) => route.abort(),
    'a server error (500)': (route) => route.fulfill({ status: 500, json: { error: 'Failed to read applications' } }),
    'a refusal (403)': (route) => route.fulfill({ status: 403, json: { error: 'Pro only' } }),
    'an answer that is not JSON': (route) => route.fulfill({ status: 200, body: '<html>' }),
    'an answer without the letter list': (route) => route.fulfill({ status: 200, json: { tailored: [], failed: [] } }),
    'an answer without the resume list': (route) => route.fulfill({ status: 200, json: { letters: [], failed: [] } }),
  }
  await popup.bringToFront()
  for (const [name, answer] of Object.entries(answers)) {
    const handler = (route: Route) => (isCheck(route.request()) ? answer(route) : route.fallback())
    await popup.route(`${API}/functions/v1/applications`, handler)
    const asked = await openHistory(popup)
    await popup.unroute(`${API}/functions/v1/applications`, handler)
    check(asked && (await stored(popup)).join() === all.join(), `${name}: all 12 entries are still there`)
  }

  await popup.getByRole('button', { name: 'Generate', exact: true }).click()
  const recent = popup.locator('.recent')
  await recent.waitFor()
  check((await recent.innerText()).includes('Travel Coordinator'), 'Recent still lists the job deleted on the dashboard')
  await popup.screenshot({ path: join(out, '1-recent-before.png') })

  step('Opening History removes what was deleted on the dashboard from the extension')
  await addLocally(popup, [{ ...letterFor('Records Clerk', old), savedJob: { id: crypto.randomUUID(), account: pro.id } }], [])
  await openHistory(popup)
  await popup.screenshot({ path: join(out, '2-history.png') })
  const left = await stored(popup)
  for (const gone of ['Facilities Lead letter', 'Office Manager resume', 'Travel Coordinator letter', 'Travel Coordinator resume', 'Records Clerk letter']) {
    check(!left.includes(gone), `${gone} is no longer stored in the extension`)
  }
  await popup.getByRole('button', { name: 'Generate', exact: true }).click()
  await recent.waitFor()
  const rows = await recent.innerText()
  check(!rows.includes('Travel Coordinator'), 'Recent no longer lists the job deleted on the dashboard')
  await popup.screenshot({ path: join(out, '3-recent-after.png') })

  step('Everything the account still holds, and everything it never held, stays')
  for (const kept of ['Facilities Lead resume', 'Office Manager letter']) check(left.includes(kept), `${kept} stays, since only the other file was deleted`)
  for (const kept of ['Studio Coordinator letter', 'Studio Coordinator resume']) check(left.includes(kept), `${kept} stays: it is only in this browser`)
  for (const kept of ['Payroll Clerk letter', 'Payroll Clerk resume']) check(left.includes(kept), `${kept} stays: it belongs to another account`)
  await openHistory(popup)
  await popup.locator('.job-card', { hasText: 'Facilities Lead' }).waitFor()
  check(await popup.locator('.job-card', { hasText: 'Front Desk Lead' }).count() === 0, 'Front Desk Lead is older than the 30 jobs History fetches')
  const after = await stored(popup)
  for (const kept of ['Front Desk Lead letter', 'Front Desk Lead resume']) check(after.includes(kept), `${kept} stays: the account still holds it`)

  step("While the account's list loads on Pro, Delete is off")
  const slow = async (route: Route) => { await popup.waitForTimeout(1_500); await route.continue() }
  const list = (url: URL) => url.href.startsWith(`${API}/functions/v1/applications?`)
  await popup.route(list, slow)
  await popup.getByRole('button', { name: 'Generate', exact: true }).click()
  await popup.getByRole('button', { name: 'History' }).click()
  await popup.getByText('Syncing…').waitFor()
  const del = popup.locator('.job-card-delete').first()
  check(await del.isDisabled(), 'Delete is off while History syncs, since the cards are about to change')
  await popup.getByText('Syncing…').waitFor({ state: 'hidden', timeout: 30_000 })
  check(await del.isEnabled(), 'Delete is on again after the sync')
  await popup.unroute(list, slow)

  step('On Pro, Delete asks first too, except for files only in this browser')
  const question = popup.getByRole('alertdialog', { name: 'Delete this job everywhere?' })
  await popup.locator('.job-card', { hasText: 'Facilities Lead' }).getByRole('button', { name: 'Delete' }).click()
  await question.waitFor()
  await popup.screenshot({ path: join(out, 'pro-warning.png') })
  await popup.keyboard.press('Escape')
  await question.waitFor({ state: 'hidden' })
  check(await popup.locator('.job-card', { hasText: 'Facilities Lead' }).getByRole('button', { name: 'Delete' }).evaluate((b) => b === document.activeElement), 'Escape closes the question and puts the focus back on Delete')
  const slowSave = async (route: Route) => {
    if (route.request().method() !== 'POST') return route.fallback()
    await popup.waitForTimeout(1_500)
    await route.abort()
  }
  await popup.route(`${API}/functions/v1/applications`, slowSave)
  await popup.getByRole('button', { name: 'Save to my account' }).click()
  check(await del.isDisabled(), 'Delete is off while files are being saved to the account')
  await popup.getByText("Couldn't save them").waitFor()
  check(await del.isEnabled(), 'Delete is on again when the save fails')
  await popup.unroute(`${API}/functions/v1/applications`, slowSave)
  await addSavedJob(pro.id, { title: 'Studio Coordinator', company: 'Harbor & Pine', url: jobFor('Studio Coordinator').url })
  await openHistory(popup)
  await popup.locator('.job-card', { hasText: 'Studio Coordinator' }).filter({ hasText: 'Only in this browser' }).getByRole('button', { name: 'Delete' }).click()
  await popup.getByRole('button', { name: 'Undo' }).waitFor()
  check(await question.count() === 0, 'a card only in this browser goes ahead with Undo and no question')
  await becomes(popup, after.filter((e) => !e.startsWith('Studio Coordinator')), 'its files leave this browser')
  check((await savedJobs(pro.id)).some((j) => j.title === 'Studio Coordinator'), "the account's own Studio Coordinator job stays")

  step('The deleted resume still shows where it was open, with no error')
  await editor.bringToFront()
  check(await summary.isVisible(), 'the editor tab still shows the resume')
  await editor.screenshot({ path: join(out, '4-editor.png') })
  await job.bringToFront()
  await popup.getByRole('button', { name: 'Generate', exact: true }).click()
  const result = popup.locator('.ats-result')
  check(await result.waitFor({ timeout: 10_000 }).then(() => true, () => false), 'the Generate tab still shows the resume')
  await popup.screenshot({ path: join(out, '5-result.png') })
  check(errors.length === 0, `no page threw an error (${errors.join('; ') || 'none'})`)
  await freePlan()
} catch (err) {
  for (const [i, p] of x.ctx.pages().entries()) await p.screenshot({ path: join(out, `failed-${i}.png`) }).catch(() => {})
  console.log('functions log:', log().slice(-4000))
  throw err
} finally {
  await x.ctx.close()
  await deleteAccounts()
  stop()
  mock.close()
}

console.log(failed ? `${failed} check(s) failed. Screenshots in ${out}` : `All checks passed. Screenshots in ${out}`)
process.exit(failed ? 1 : 0)
