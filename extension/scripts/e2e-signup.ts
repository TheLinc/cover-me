// Email sign-up end to end (#458): sign up, confirm through Mailpit, come back,
// in a visible Chrome with the built extension against the local stack.
// Usage, from extension/ with the local stack and the website on :3100 running
// and an extension built with `vite build --mode localdb`:
//   tsx scripts/e2e-signup.ts [--expiry] [--out <dir>]
// --expiry adds a run that waits the full 30 minutes. Accounts are made up and
// every email stays in Mailpit.
import { randomBytes } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { BrowserContext, Page } from 'playwright'
import { launchExtension } from './e2e'

// Playwright reports the worker's requests only with this set (https://playwright.dev/docs/service-workers-experimental).
process.env.PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS = '1'

const args = process.argv.slice(2)
const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : join(tmpdir(), 'cover-me-e2e-signup')
mkdirSync(out, { recursive: true })
const MAILPIT = 'http://127.0.0.1:54324'
const JOB_PAGE = 'https://boards.greenhouse.io/e2e-signup/jobs/1'
let failed = 0

function check(ok: boolean, what: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`)
  if (!ok) failed++
}

const stamp = () => `${Date.now()}${randomBytes(2).toString('hex')}`
const newPassword = () => `pw-${randomBytes(9).toString('base64url')}`

async function confirmationLink(email: string): Promise<string> {
  for (let i = 0; i < 30; i++) {
    const search = await (await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`)).json() as { messages: { ID: string }[] }
    if (search.messages?.length) {
      const msg = await (await fetch(`${MAILPIT}/api/v1/message/${search.messages[0].ID}`)).json() as { HTML: string; Text: string }
      const link = (msg.HTML || msg.Text).match(/https?:\/\/[^"'\s<>]+\/auth\/v1\/verify[^"'\s<>]+/)?.[0]
      if (link) return link.replaceAll('&amp;', '&')
    }
    await new Promise((r) => setTimeout(r, 1000))
  }
  throw new Error(`no confirmation email for ${email}`)
}

async function welcomeTab(ctx: BrowserContext): Promise<Page> {
  const isWelcome = (p: Page) => p.url().includes('/src/welcome/index.html')
  const page = ctx.pages().find(isWelcome) ?? await ctx.waitForEvent('page', { predicate: isWelcome })
  await page.setViewportSize({ width: 1100, height: 900 })
  await page.getByRole('button', { name: 'Create Free Account' }).waitFor()
  return page
}

async function signUp(page: Page, email: string, password: string) {
  await page.getByPlaceholder('you@example.com').fill(email)
  await page.getByPlaceholder('At least 6 characters').fill(password)
  await page.getByRole('button', { name: 'Create Free Account' }).click()
  await page.locator('.notice-box').waitFor()
}

async function openPopup(ctx: BrowserContext, popupUrl: string, page: 'settings' | 'generate'): Promise<Page> {
  const popup = await ctx.newPage()
  await popup.setViewportSize({ width: 420, height: 640 })
  await popup.goto(popupUrl)
  await popup.evaluate((p) => chrome.storage.local.set({ activePage: p }), page)
  await popup.reload()
  return popup
}

const pendingIn = (page: Page) => page.evaluate(async () => ({
  pending: (await chrome.storage.session.get('pendingSignUp')).pendingSignUp as unknown,
  alarm: await chrome.alarms.get('pending-sign-up'),
}))

const signedIn = (page: Page) => page.evaluate(async () => !!(await chrome.storage.local.get('session')).session)

async function waitFor(test: () => Promise<boolean>, ms: number): Promise<boolean> {
  const end = Date.now() + ms
  while (Date.now() < end) {
    if (await test()) return true
    await new Promise((r) => setTimeout(r, 500))
  }
  return test()
}

function filesHolding(dir: string, text: string): { hits: string[]; unread: number } {
  const needles = [Buffer.from(text, 'utf8'), Buffer.from(text, 'utf16le')]
  const hits: string[] = []
  let unread = 0
  const walk = (d: string) => {
    for (const name of readdirSync(d)) {
      const path = join(d, name)
      let stat
      try { stat = statSync(path) } catch { unread++; continue }
      if (stat.isDirectory()) walk(path)
      else {
        try {
          const bytes = readFileSync(path)
          if (needles.some((n) => bytes.includes(n))) hits.push(path.slice(dir.length + 1))
        } catch { unread++ }
      }
    }
  }
  walk(dir)
  return { hits, unread }
}

async function withExtension(run: (x: Awaited<ReturnType<typeof launchExtension>> & { requests: { url: string; body: string }[] }) => Promise<void>) {
  const x = await launchExtension({ headless: false })
  const requests: { url: string; body: string }[] = []
  x.ctx.on('request', (req) => requests.push({ url: req.url(), body: req.postData() ?? '' }))
  await x.ctx.route(`${JOB_PAGE}*`, (route) => route.fulfill({ contentType: 'text/html', body: '<html><body><h1>Office Manager</h1><p>A made-up job.</p></body></html>' }))
  try { await run({ ...x, requests }) } finally { await x.ctx.close() }
}

console.log('-- Welcome tab: sign up, confirm, switch back')
await withExtension(async ({ ctx, profile, popupUrl, requests }) => {
  const email = `e2e458-${stamp()}@gmail.com`
  const password = newPassword()
  const welcome = await welcomeTab(ctx)
  const started = Date.now()
  await signUp(welcome, email, password)
  await welcome.screenshot({ path: join(out, '1-welcome-after-sign-up.png'), fullPage: true })

  check(await welcome.getByPlaceholder('you@example.com').inputValue() === email, 'the email stays filled after Create Free Account')
  const link = welcome.locator('.notice-box a')
  check(await link.textContent() === 'Gmail', 'the notice names Gmail')
  check(await link.getAttribute('href') === `https://mail.google.com/mail/u/?authuser=${encodeURIComponent(email)}`, 'the Gmail link opens the account that signed up')

  const popup = await openPopup(ctx, popupUrl, 'generate')
  const { pending, alarm } = await pendingIn(popup)
  check((pending as { email?: string })?.email === email && !!alarm, 'the waiting sign-up and its alarm are in place')

  // Content scripts get session storage only if the extension opts in (https://developer.chrome.com/docs/extensions/reference/api/storage#property-session).
  const job = await ctx.newPage()
  await job.goto(JOB_PAGE)
  const fromPage = await popup.evaluate(async (url) => {
    const [tab] = await chrome.tabs.query({ url: `${url}*` })
    const [result] = await chrome.scripting.executeScript({
      target: { tabId: tab.id! },
      func: async () => {
        try { return `read: ${JSON.stringify(await chrome.storage.session.get(null))}` } catch (err) { return `refused: ${(err as Error).message}` }
      },
    })
    return result.result as string
  }, JOB_PAGE)
  check(fromPage.startsWith('refused'), `a script on a web page can't read the waiting sign-up (${fromPage.slice(0, 80)})`)
  await job.close()

  const canary = `canary-${randomBytes(9).toString('base64url')}`
  await popup.evaluate((c) => chrome.storage.local.set({ e2eCanary: c }), canary)
  await popup.waitForTimeout(3000)
  const control = filesHolding(profile, canary)
  const onDisk = filesHolding(profile, password)
  check(control.hits.length > 0, `the disk search finds a value the extension saved (control: ${control.hits.join(', ') || 'none'})`)
  check(onDisk.hits.length === 0, `the password is in no file Chrome wrote (${onDisk.hits.join(', ') || 'none'}; ${onDisk.unread} files unreadable)`)
  await popup.evaluate(() => chrome.storage.local.remove('e2eCanary'))
  await popup.close()

  const inbox = await ctx.newPage()
  await inbox.goto(await confirmationLink(email))
  await inbox.getByText('Email confirmed.').waitFor({ timeout: 20_000 })
  check(await inbox.getByText('Go back to the Cover Me tab.').isVisible(), 'the confirm page says to go back to the Cover Me tab')
  await inbox.screenshot({ path: join(out, '2-confirm-page.png') })

  await welcome.bringToFront()
  const switchedBack = Date.now()
  const movedOn = await welcome.getByText(`Signed in as ${email}`).waitFor({ timeout: 45_000 }).then(() => true, () => false)
  const tookMs = Date.now() - switchedBack
  check(movedOn, 'back on the welcome tab, it moves to step 2 signed in with nothing typed')
  check(movedOn && Date.now() - started < 28_000, `it moved on from switching back, not the 30 s alarm (${Math.round(tookMs / 1000)} s after switching, ${Math.round((Date.now() - started) / 1000)} s after sign-up)`)
  await welcome.screenshot({ path: join(out, '3-welcome-signed-in.png'), fullPage: true })

  const after = await openPopup(ctx, popupUrl, 'generate')
  const left = await pendingIn(after)
  check(left.pending === undefined && !left.alarm, 'after sign-in, no email, password or alarm is left')

  const carrying = requests.filter((r) => r.body.includes(password) || r.url.includes(password))
  check(carrying.some((r) => r.url.includes('/auth/v1/signup')), `the request log saw the sign-up (${requests.length} requests)`)
  const elsewhere = carrying.filter((r) => !/\/auth\/v1\/(signup|token)\b/.test(r.url))
  check(elsewhere.length === 0, `the password went only to Supabase sign-up and sign-in (${carrying.length} requests carried it${elsewhere.length ? `; also to ${elsewhere.map((r) => r.url).join(', ')}` : ''})`)
})

console.log('-- Popup: sign up, close, confirm, open again')
await withExtension(async ({ ctx, popupUrl }) => {
  const email = `e2e458-popup-${stamp()}@outlook.com`
  await (await welcomeTab(ctx)).close()
  const popup = await openPopup(ctx, popupUrl, 'settings')
  await popup.getByRole('button', { name: 'Create one free →' }).click()
  await signUp(popup, email, newPassword())
  check((await popup.locator('.notice-box').innerText()).trim() === 'Click the link in your Outlook to finish signing in.', 'the popup notice names Outlook')
  await popup.screenshot({ path: join(out, '4-popup-after-sign-up.png') })
  await popup.close()

  const reopened = await openPopup(ctx, popupUrl, 'settings')
  check(await reopened.getByPlaceholder('you@example.com').inputValue() === email, 'opened again before the link, the popup has the email filled in')
  await reopened.close()

  const inbox = await ctx.newPage()
  await inbox.goto(await confirmationLink(email))
  await inbox.getByText('Email confirmed.').waitFor({ timeout: 20_000 })
  check(await inbox.getByText("Open Cover Me from Chrome's toolbar.").isVisible(), "the confirm page sends a popup sign-up to Chrome's toolbar")
  await inbox.screenshot({ path: join(out, '5-confirm-page-popup.png') })
  await inbox.close()

  const late = await openPopup(ctx, popupUrl, 'generate')
  check(await waitFor(() => signedIn(late), 20_000), 'opening the popup on Generate after the link signs in with nothing typed')
  const left = await pendingIn(late)
  check(left.pending === undefined && !left.alarm, 'after sign-in, no email, password or alarm is left')
})

console.log('-- Starting over, and a sign-in from elsewhere')
await withExtension(async ({ ctx, popupUrl }) => {
  const welcome = await welcomeTab(ctx)
  await signUp(welcome, `e2e458-over-${stamp()}@example.com`, newPassword())
  await welcome.getByRole('button', { name: 'Create one free →' }).click()
  const popup = await openPopup(ctx, popupUrl, 'generate')
  const left = await pendingIn(popup)
  check(left.pending === undefined && !left.alarm, 'starting over deletes the waiting email, password and alarm')

  await signUp(welcome, `e2e458-google-${stamp()}@example.com`, newPassword())
  check(!!(await pendingIn(popup)).pending, 'a second sign-up waits again')
  // The session a Google sign-in saves; the real Google flow needs a real Google account (#458).
  await popup.evaluate(() => chrome.storage.local.set({ session: { access_token: 'e2e', refresh_token: 'e2e', expires_at: 2_000_000_000, user: { id: 'e2e', email: 'e2e@example.com' } } }))
  check(await waitFor(async () => (await pendingIn(popup)).pending === undefined, 5_000), 'a session saved by another sign-in (Google, say) makes the worker delete the waiting sign-up')
})

if (args.includes('--expiry')) {
  console.log('-- Left alone for 30 minutes (real time)')
  await withExtension(async ({ ctx, popupUrl }) => {
    const welcome = await welcomeTab(ctx)
    await signUp(welcome, `e2e458-expiry-${stamp()}@example.com`, newPassword())
    await welcome.close()
    const blank = await ctx.newPage()
    await blank.waitForTimeout(31 * 60_000)
    const popup = await openPopup(ctx, popupUrl, 'generate')
    const left = await pendingIn(popup)
    check(left.pending === undefined && !left.alarm, 'after 31 minutes with no Cover Me page open, the worker has deleted the email, password and alarm')
  })
}

console.log(failed ? `${failed} check(s) failed` : 'all checks passed')
process.exitCode = failed ? 1 : 0
