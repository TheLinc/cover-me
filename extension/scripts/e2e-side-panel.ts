// Cover Me in the side panel follows the tab the user is on (#522): each job tab
// keeps its own screen, a site it can't read asks first, and the recent list
// opens History. Letters come from the mock Anthropic server, so no API credit
// is spent and no local stack is needed.
// Usage, from extension/ after `pnpm build`:
//   pnpm e2e:side-panel [--video <dir>]
import { startMockAnthropic } from '../../backend/tests/mock-anthropic'
import { freePort } from '../../backend/scripts/serve-test-functions.mjs'
import { launchExtension, seedOwnKey } from './e2e'

const args = process.argv.slice(2)
const video = args.includes('--video') ? args[args.indexOf('--video') + 1] : undefined
const pause = video ? 1200 : 0
let failed = 0
function check(ok: boolean, what: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`)
  if (!ok) failed++
}

const posting = (title: string, company: string) => `<!doctype html><title>${title}</title>
<script type="application/ld+json">${JSON.stringify({ '@type': 'JobPosting', title, hiringOrganization: { name: company }, description: `${company} is hiring a ${title} to keep the office running, order supplies, book travel and greet visitors. `.repeat(4) })}</script>
<main><h1>${title}</h1><p>${company}</p></main>`
const JOBS = [
  { url: 'https://careers.northwind.example/jobs/office-manager', title: 'Office Manager', company: 'Northwind Traders' },
  { url: 'https://jobs.contoso.example/viewjob/support-lead', title: 'Customer Support Lead', company: 'Contoso' },
  { url: 'https://careers.fabrikam.example/jobs/ops-coordinator', title: 'Operations Coordinator', company: 'Fabrikam' },
]

let slow = 800
const mockPort = Number(await freePort())
const mock = await startMockAnthropic(mockPort)
// Northwind and Contoso stand in for sites Cover Me may read; Fabrikam is one it can't yet (#522).
const x = await launchExtension({ headless: false, videoDir: video, clickIcon: true, hosts: [new URL(JOBS[0].url).origin + '/*', new URL(JOBS[1].url).origin + '/*'] })
try {
  await x.ctx.route('https://api.anthropic.com/**', async (route) => {
    const req = route.request()
    await new Promise((r) => setTimeout(r, slow))
    const res = await fetch(`http://127.0.0.1:${mockPort}${new URL(req.url()).pathname}`, { method: req.method(), headers: { 'content-type': 'application/json' }, body: req.postData() ?? undefined })
    await route.fulfill({ status: res.status, contentType: 'application/json', body: await res.text() })
  })
  for (const job of JOBS) await x.ctx.route(job.url, (route) => route.fulfill({ contentType: 'text/html', body: posting(job.title, job.company) }))

  const panel = await x.ctx.newPage()
  await panel.setViewportSize({ width: 400, height: 760 })
  await panel.goto(x.popupUrl)
  // Install opens the welcome tab, sometimes after this point; left open, the panel can follow it instead of the job tabs (#522).
  for (let i = 0; i < 50 && !x.ctx.pages().some((p) => p.url().includes('src/welcome/')); i++) await panel.waitForTimeout(200)
  for (const p of x.ctx.pages()) if (p !== panel) await p.close()
  await seedOwnKey(panel, { provider: 'claude', apiKey: 'sk-ant-e2e', resumeText: 'Jordan Reyes\nOffice Manager, Lakeside Dental, 2021 to now\n- Ran ordering and vendor contracts' })
  for (const job of JOBS) await (await x.ctx.newPage()).goto(job.url)

  // The panel page, opened as a tab, follows the focused window's active tab,
  // so the job tabs get a focused window of their own (#522).
  const [a, b, c] = await panel.evaluate(async () => {
    const self = (await chrome.tabs.getCurrent())!
    const jobs = (await chrome.tabs.query({ windowId: self.windowId })).filter((t) => t.id !== self.id).sort((p, q) => p.index - q.index).map((t) => t.id!)
    const win = await chrome.windows.create({ tabId: jobs[0], focused: true })
    await chrome.tabs.move(jobs.slice(1), { windowId: win!.id!, index: -1 })
    await chrome.tabs.update(jobs[0], { active: true })
    return jobs
  })
  const switchTo = async (tabId: number) => {
    await panel.evaluate((id) => chrome.tabs.update(id, { active: true }), tabId)
    await panel.waitForTimeout(pause)
  }
  const title = panel.locator('.posting-card:not(.access-card) .posting-title')

  await title.filter({ hasText: JOBS[0].title }).waitFor({ timeout: 10_000 }).catch(() => {})
  check(await title.innerText().catch(() => '') === JOBS[0].title, 'opening on a job tab shows that posting')
  check(await panel.getByText("Cover Me can't read this page yet").count() === 0, 'a site Cover Me may read shows no access card')

  const northwind = x.ctx.pages().find((p) => p.url() === JOBS[0].url)!
  await northwind.evaluate((desc) => {
    document.querySelector('script[type="application/ld+json"]')!.remove()
    document.querySelector('main')!.innerHTML = ''
    history.pushState(null, '', '?currentJobId=2')
    setTimeout(() => {
      const ld = Object.assign(document.createElement('script'), { type: 'application/ld+json', textContent: JSON.stringify({ '@type': 'JobPosting', title: 'Front Desk Lead', hiringOrganization: { name: 'Northwind Traders' }, description: desc }) })
      document.head.append(ld)
      document.querySelector('main')!.innerHTML = '<h1>Front Desk Lead</h1><p>Northwind Traders</p>'
    }, 1200)
  }, 'Northwind Traders is hiring a Front Desk Lead to greet visitors, answer phones and keep the front desk running. '.repeat(4))
  await title.filter({ hasText: 'Front Desk Lead' }).waitFor({ timeout: 10_000 }).catch(() => {})
  check(await title.innerText().catch(() => '') === 'Front Desk Lead', 'picking another job in the page\'s own list shows it once the page draws it')
  await northwind.goto(JOBS[0].url)
  await title.filter({ hasText: JOBS[0].title }).waitFor({ timeout: 10_000 }).catch(() => {})

  await switchTo(b)
  await title.filter({ hasText: JOBS[1].title }).waitFor({ timeout: 10_000 }).catch(() => {})
  check(await title.innerText().catch(() => '') === JOBS[1].title, 'switching tabs shows the new tab\'s posting')
  await panel.getByRole('button', { name: 'Generate Cover Letter' }).click()
  await panel.locator('.letter-text').waitFor({ timeout: 60_000 }).catch(() => {})
  check((await panel.locator('.letter-job-label').innerText().catch(() => '')).includes(JOBS[1].company), 'Generate after the switch writes a letter for the new tab\'s posting')
  await x.ctx.grantPermissions(['clipboard-read', 'clipboard-write'])
  await panel.getByRole('button', { name: 'Copy' }).click()
  await panel.getByText('Click the cover letter box on the page').waitFor({ timeout: 5_000 }).catch(() => {})
  check(await panel.getByText('Click the cover letter box on the page').isVisible(), 'Copy says to paste into the page, where the panel stays open')

  await switchTo(a)
  await title.filter({ hasText: JOBS[0].title }).waitFor({ timeout: 10_000 }).catch(() => {})
  check(await panel.locator('.letter-text').count() === 0 && await title.innerText().catch(() => '') === JOBS[0].title, 'the first tab shows its own start screen, not the other tab\'s letter')
  const recent = panel.locator('.recent-row', { hasText: JOBS[1].title })
  check(await recent.count() === 1, 'the recent list shows the new letter')
  check(await panel.getByText(/letter is ready/).count() === 0, 'a letter already seen on its own tab isn\'t announced on another')

  await switchTo(b)
  await panel.locator('.letter-text').waitFor({ timeout: 10_000 }).catch(() => {})
  check(await panel.locator('.letter-text').count() === 1, 'switching back shows that tab\'s letter again')
  await panel.getByRole('button', { name: 'Write another' }).click()
  await panel.getByText('You already wrote a letter for this job').waitFor({ timeout: 10_000 }).catch(() => {})
  check(await panel.getByText('You already wrote a letter for this job').count() === 1, 'a posting with a letter in History says so before another one is written')

  await switchTo(c)
  await panel.getByText("Cover Me can't read this page yet").waitFor({ timeout: 10_000 }).catch(() => {})
  check(await panel.getByText("Cover Me can't read this page yet").count() === 1, 'a site Cover Me can\'t read shows the access card')
  await panel.getByRole('button', { name: 'Paste the job instead' }).click({ timeout: 10_000 }).catch(() => {})
  check(await panel.getByPlaceholder('Paste the full job description here…').isVisible(), 'the paste box opens')
  await panel.getByRole('button', { name: '← Auto-detect' }).click({ timeout: 10_000 }).catch(() => {})
  // Chrome's own prompt can't be clicked from a test; this stands in for Deny (#522).
  await panel.evaluate(() => {
    const w = window as unknown as { asked: number }
    w.asked = 0
    chrome.permissions.request = (async () => { w.asked++; return false }) as typeof chrome.permissions.request
  })
  await panel.getByRole('button', { name: 'Allow all sites' }).click({ timeout: 10_000 }).catch(() => {})
  check(await panel.evaluate(() => (window as unknown as { asked: number }).asked) === 1 && await panel.getByText('starts as soon as').count() === 0, 'Allow all sites asks Chrome without starting a letter')
  await panel.getByRole('button', { name: 'Generate Cover Letter' }).click({ timeout: 10_000 }).catch(() => {})
  await panel.getByText('Click Allow at the top of Chrome').waitFor({ timeout: 10_000 }).catch(() => {})
  check(await panel.getByText('Click Allow at the top of Chrome').count() === 1 && await title.count() === 0, 'refusing the prompt reads nothing and offers this site only')
  await switchTo(a)
  await switchTo(c)
  await panel.getByText('Click Allow at the top of Chrome').waitFor({ timeout: 10_000 }).catch(() => {})
  check(await panel.getByText('Click Allow at the top of Chrome').count() === 1, 'going to another tab and back keeps "Only this site" and the waiting letter')
  await x.clickIcon(JOBS[2].url)
  await panel.locator('.letter-job-label', { hasText: JOBS[2].company }).waitFor({ timeout: 30_000 }).catch(() => {})
  check(await panel.locator('.letter-job-label', { hasText: JOBS[2].company }).count() === 1, 'clicking the Cover Me icon on that tab lets it read the page, and the waiting letter starts by itself')
  const panelOn = (id: number) => panel.evaluate((id) => chrome.sidePanel.getOptions({ tabId: id }).then((o) => !!o.enabled && o.path === `src/popup/index.html?tab=${id}`), id)
  check(await panelOn(c) && !await panelOn(a), 'the icon opens the side panel on that tab only')

  await switchTo(a)
  await recent.click({ timeout: 10_000 }).catch(() => {})
  await panel.locator('.job-card-reveal.open').waitFor({ timeout: 10_000 }).catch(() => {})
  check((await panel.locator('.job-card', { has: panel.locator('.job-card-reveal.open') }).innerText().catch(() => '')).includes(JOBS[1].company), 'a recent job opens History with it expanded')
  await panel.waitForTimeout(pause)

  await panel.locator('.nav-item', { hasText: 'Settings' }).click()
  const siteAccess = panel.locator('.setting-summary', { hasText: 'Sites Cover Me can read' })
  await siteAccess.waitFor({ timeout: 10_000 }).catch(() => {})
  check((await siteAccess.innerText().catch(() => '')).includes('Asks first'), 'Settings shows which sites Cover Me can read')
  await siteAccess.click()
  await panel.getByRole('button', { name: 'Allow all sites' }).waitFor({ timeout: 5_000 }).catch(() => {})
  check(await panel.getByRole('button', { name: 'Allow all sites' }).isVisible(), 'the sites row opens to show the choice')
  await panel.locator('.nav-item', { hasText: 'Generate' }).click()
  await title.filter({ hasText: JOBS[0].title }).waitFor({ timeout: 10_000 }).catch(() => {})
  slow = 2500
  await panel.getByRole('button', { name: 'Generate Cover Letter' }).click()
  await switchTo(b)
  const elsewhere = panel.locator('.tab-run')
  await elsewhere.filter({ hasText: `${JOBS[0].company} letter` }).waitFor({ timeout: 10_000 }).catch(() => {})
  check((await elsewhere.innerText().catch(() => '')).includes(`Writing your ${JOBS[0].company} letter in another tab`), 'a letter being written on another tab is shown, with the way back')

  await switchTo(c)
  await panel.getByRole('button', { name: 'Write another' }).click({ timeout: 10_000 }).catch(() => {})
  await panel.getByRole('button', { name: 'Generate Cover Letter' }).click({ timeout: 10_000 }).catch(() => {})
  await switchTo(b)
  const head = elsewhere.getByRole('button', { name: /2 writing in other tabs/ })
  await head.waitFor({ timeout: 10_000 }).catch(() => {})
  check(await head.getAttribute('aria-expanded').catch(() => null) === 'false', 'two runs on other tabs show as one closed row with the count')
  await head.click({ timeout: 10_000 }).catch(() => {})
  const items = elsewhere.locator('.tab-run-item')
  check(await head.getAttribute('aria-expanded').catch(() => null) === 'true' && (await items.allInnerTexts()).map((t) => t.split(' · ')[0]).join() === `${JOBS[0].company},${JOBS[2].company}`, 'the row opens into one line per tab, oldest first')
  await items.filter({ hasText: 'Ready' }).first().waitFor({ timeout: 30_000 }).catch(() => {})
  check(/1 ready/.test(await elsewhere.innerText().catch(() => '')) && (await items.first().innerText().catch(() => '')).includes('Ready'), 'a finished run says ready and stays at the top')
  await panel.waitForTimeout(pause)
  await elsewhere.getByRole('button', { name: `Show ${JOBS[0].company} letter` }).click({ timeout: 10_000 }).catch(() => {})
  await panel.locator('.letter-job-label', { hasText: JOBS[0].company }).waitFor({ timeout: 30_000 }).catch(() => {})
  check(await panel.locator('.letter-job-label', { hasText: JOBS[0].company }).count() === 1, 'Show goes back to that tab and its letter')
  await panel.waitForTimeout(pause)

  await panel.evaluate(async () => {
    const { settings } = await chrome.storage.local.get('settings')
    await chrome.storage.local.set({ settings: { ...settings, apiKey: '' } })
  })
  await panel.locator('.nav-item', { hasText: 'Settings' }).click()
  await panel.locator('.settings-later').waitFor({ timeout: 10_000 }).catch(() => {})
  check(await panel.locator('.settings-later').isVisible() && await panel.locator('.settings-list').count() === 0 && await panel.locator('#profile-links-title').count() === 0, 'with no key saved, Settings shows only the way in')
  await panel.waitForTimeout(pause)
} finally {
  await x.ctx.close()
  mock.close()
}
console.log(failed ? `${failed} check(s) failed` : 'all checks passed')
process.exit(failed ? 1 : 0)
