// Email sign-up end to end (#458): sign up, confirm through Mailpit, come back,
// in a visible Chrome with the built extension against the local stack.
// Usage, from extension/ with the local stack and the website on :3100 running
// and an extension built with `vite build --mode localdb`:
//   pnpm e2e:signup [--expiry] [--out <dir>]
// --expiry adds a run that waits the full 30 minutes. Accounts are made up and
// every email stays in Mailpit.
import { randomBytes } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { BrowserContext, Page, Worker } from 'playwright'
import { launchExtension } from './e2e'

const args = process.argv.slice(2)
const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : join(tmpdir(), 'cover-me-e2e-signup')
mkdirSync(out, { recursive: true })
const MAILPIT = 'http://127.0.0.1:54324'
const JOB_PAGE = 'https://boards.greenhouse.io/e2e-signup/jobs/1'
const BEFORE_FIRST_ALARM_MS = 28_000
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

async function openConfirmPage(ctx: BrowserContext, email: string, shot: string): Promise<Page> {
  const page = await ctx.newPage()
  await page.goto(await confirmationLink(email))
  await page.getByText('Email confirmed.').waitFor({ timeout: 20_000 })
  await page.waitForTimeout(2000)
  await page.screenshot({ path: join(out, shot) })
  return page
}

// Read through the worker, never a Cover Me page: opening one tries the sign-in itself (#458).
const worker = async (ctx: BrowserContext): Promise<Worker> => ctx.serviceWorkers()[0] ?? ctx.waitForEvent('serviceworker')

const pendingIn = async (ctx: BrowserContext) => (await worker(ctx)).evaluate(async () => ({
  pending: (await chrome.storage.session.get('pendingSignUp')).pendingSignUp as { email?: string } | undefined,
  alarm: await chrome.alarms.get('pending-sign-up'),
}))

const signedIn = async (ctx: BrowserContext) => (await worker(ctx)).evaluate(async () => !!(await chrome.storage.local.get('session')).session)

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
  try {
    await run({ ...x, requests })
  } finally {
    await x.ctx.close()
    rmSync(x.profile, { recursive: true, force: true, maxRetries: 5 })
  }
}

console.log('-- Welcome tab: sign up, confirm, come back')
await withExtension(async ({ ctx, profile, requests }) => {
  const email = `e2e458-${stamp()}@gmail.com`
  const password = newPassword()
  const welcome = await welcomeTab(ctx)
  await signUp(welcome, email, password)
  const signedUpAt = Date.now()
  await welcome.waitForTimeout(600)
  await welcome.screenshot({ path: join(out, '1-welcome-after-sign-up.png'), fullPage: true })

  check(await welcome.getByPlaceholder('you@example.com').inputValue() === email, 'the email stays filled after Create Free Account')
  const link = welcome.locator('.notice-box a')
  check(await link.textContent() === 'Gmail', 'the notice names Gmail')
  check(await link.getAttribute('href') === `https://mail.google.com/mail/u/?authuser=${encodeURIComponent(email)}`, 'the Gmail link opens the account that signed up')

  const { pending, alarm } = await pendingIn(ctx)
  check(pending?.email === email && !!alarm, 'the waiting sign-up and its alarm are in place')

  const job = await ctx.newPage()
  await job.goto(JOB_PAGE)
  // A string, because tsx renames nested functions with a helper the extension doesn't have (https://esbuild.github.io/api/#keep-names).
  const fromPage = await (await worker(ctx)).evaluate(`(async () => {
    const [tab] = await chrome.tabs.query({ url: '${JOB_PAGE}*' })
    const [result] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: async () => {
        try { return 'read: ' + JSON.stringify(await chrome.storage.session.get(null)) } catch (err) { return 'refused: ' + err.message }
      },
    })
    return result.result
  })()`) as string
  check(fromPage.startsWith('refused'), `a script on a web page can't read the waiting sign-up (${fromPage.slice(0, 80)})`)
  await job.close()

  // Saved like the extension's own data, so the disk search below must find it (#458).
  const canary = `canary-${randomBytes(9).toString('base64url')}`
  await (await worker(ctx)).evaluate((c) => chrome.storage.local.set({ e2eCanary: c }), canary)

  const confirm = await openConfirmPage(ctx, email, '2-confirm-page.png')
  check(await confirm.getByText('Go back to the Cover Me tab.').isVisible(), 'the confirm page says to go back to the Cover Me tab')

  await welcome.bringToFront()
  const movedOn = await welcome.getByText(`Signed in as ${email}`).waitFor({ timeout: 45_000 }).then(() => true, () => false)
  check(movedOn, `back on the welcome tab, it moves to step 2 signed in with nothing typed (${Math.round((Date.now() - signedUpAt) / 1000)} s after sign-up)`)
  console.log('NOTE every page Playwright drives reports itself visible, so switching back to the tab never fires here and the worker\'s alarm moved it on; check switching back by hand in Chrome')
  await welcome.waitForTimeout(1000)
  await welcome.screenshot({ path: join(out, '3-welcome-signed-in.png'), fullPage: true })

  const left = await pendingIn(ctx)
  check(left.pending === undefined && !left.alarm, 'after sign-in, no email, password or alarm is left')

  const carrying = requests.filter((r) => r.body.includes(password) || r.url.includes(password))
  check(carrying.some((r) => r.url.includes('/auth/v1/signup')), `the request log saw the sign-up (${requests.length} requests)`)
  const elsewhere = carrying.filter((r) => !/\/auth\/v1\/(signup|token)\b/.test(r.url))
  check(elsewhere.length === 0, `the password went only to Supabase sign-up and sign-in (${carrying.length} requests carried it${elsewhere.length ? `; also to ${elsewhere.map((r) => r.url).join(', ')}` : ''})`)

  await ctx.close()
  const control = filesHolding(profile, canary)
  const onDisk = filesHolding(profile, password)
  check(control.hits.length > 0, `the disk search finds a value the extension saved (control: ${control.hits.join(', ') || 'none'})`)
  check(onDisk.unread === 0 && onDisk.hits.length === 0, `with Chrome closed, every file it wrote is readable and none holds the password (${onDisk.hits.join(', ') || 'none'}; ${onDisk.unread} unreadable)`)
})

console.log('-- Popup: sign up, close, open again, confirm, open again')
await withExtension(async ({ ctx, popupUrl }) => {
  const email = `e2e458-popup-${stamp()}@outlook.com`
  await (await welcomeTab(ctx)).close()
  const popup = await openPopup(ctx, popupUrl, 'settings')
  await popup.getByRole('button', { name: 'Create one free →' }).click()
  await signUp(popup, email, newPassword())
  const signedUpAt = Date.now()
  const notice = popup.locator('.notice-box')
  check((await notice.innerText()).trim() === 'Click the link in your Outlook to finish signing in.', 'the popup notice names Outlook')
  await notice.scrollIntoViewIfNeeded()
  await popup.screenshot({ path: join(out, '4-popup-after-sign-up.png') })
  await popup.close()

  const reopened = await openPopup(ctx, popupUrl, 'settings')
  check(await reopened.getByPlaceholder('you@example.com').inputValue() === email, 'opened again before the link, the popup has the email filled in')
  await reopened.close()

  const confirm = await openConfirmPage(ctx, email, '5-confirm-page-popup.png')
  check(await confirm.getByText("Open Cover Me from Chrome's toolbar.").isVisible(), "the confirm page sends a popup sign-up to Chrome's toolbar")
  await confirm.close()

  await openPopup(ctx, popupUrl, 'generate')
  check(await waitFor(() => signedIn(ctx), 25_000), 'opening the popup on Generate after the link signs in with nothing typed')
  const tookMs = Date.now() - signedUpAt
  check(tookMs < BEFORE_FIRST_ALARM_MS, `the popup signed in itself, before the worker's first retry could (${Math.round(tookMs / 1000)} s after sign-up)`)
  const left = await pendingIn(ctx)
  check(left.pending === undefined && !left.alarm, 'after sign-in, no email, password or alarm is left')
})

console.log('-- Starting over, and a sign-in from elsewhere')
await withExtension(async ({ ctx }) => {
  const welcome = await welcomeTab(ctx)
  await signUp(welcome, `e2e458-over-${stamp()}@example.com`, newPassword())
  check(await waitFor(async () => !!(await pendingIn(ctx)).pending, 5_000), 'the sign-up is waiting')
  await welcome.getByRole('button', { name: 'Create one free →' }).click()
  check(await waitFor(async () => { const left = await pendingIn(ctx); return left.pending === undefined && !left.alarm }, 5_000), 'starting over deletes the waiting email, password and alarm')

  await signUp(welcome, `e2e458-google-${stamp()}@example.com`, newPassword())
  check(await waitFor(async () => !!(await pendingIn(ctx)).pending, 5_000), 'a second sign-up waits again')
  await ctx.newPage()
  await welcome.close()
  // The session a Google sign-in saves; the real Google flow needs a real Google account (#458).
  await (await worker(ctx)).evaluate(() => chrome.storage.local.set({ session: { access_token: 'e2e', refresh_token: 'e2e', expires_at: 2_000_000_000, user: { id: 'e2e', email: 'e2e@example.com' } } }))
  check(await waitFor(async () => (await pendingIn(ctx)).pending === undefined, 5_000), 'a session saved by another sign-in (Google, say) makes the worker delete the waiting sign-up')
})

if (args.includes('--expiry')) {
  console.log('-- Left alone for 30 minutes (real time), no Cover Me page open')
  await withExtension(async ({ ctx }) => {
    const welcome = await welcomeTab(ctx)
    await signUp(welcome, `e2e458-expiry-${stamp()}@example.com`, newPassword())
    const blank = await ctx.newPage()
    await welcome.close()
    await blank.waitForTimeout(29 * 60_000)
    check(!!(await pendingIn(ctx)).pending, 'after 29 minutes the sign-up is still waiting')
    await blank.waitForTimeout(2 * 60_000)
    const left = await pendingIn(ctx)
    check(left.pending === undefined && !left.alarm, 'after 31 minutes the worker alone has deleted the email, password and alarm')
    console.log('NOTE Playwright stays attached to the worker, which keeps Chrome from stopping it, so this run doesn\'t show an alarm waking a stopped worker; Chrome documents that alarms do (https://developer.chrome.com/docs/extensions/reference/api/alarms)')
  })
}

console.log(failed ? `${failed} check(s) failed` : 'all checks passed')
process.exitCode = failed ? 1 : 0
