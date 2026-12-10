// Email sign-up end to end (#534): sign up, type the code from the email,
// in a visible Chrome with the built extension against the local stack, then
// the same on the website's sign-up form.
// Usage, from extension/ with the local stack and the website on :3100 running
// and an extension built with `vite build --mode localdb`:
//   pnpm e2e:signup [--out <dir>] [--video <dir>]
// MAILPIT_URL, SUPABASE_URL and WEBSITE_URL point it at a stack and site on other ports. Accounts
// are made up and every email stays in Mailpit.
import { randomBytes } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { BrowserContext, Page, Worker } from 'playwright'
import { launchExtension } from './e2e'

const args = process.argv.slice(2)
const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : join(tmpdir(), 'cover-me-e2e-signup')
mkdirSync(out, { recursive: true })
const videoDir = args.includes('--video') ? args[args.indexOf('--video') + 1] : undefined
const MAILPIT = process.env.MAILPIT_URL ?? 'http://127.0.0.1:54324'
const SUPABASE = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321'
const PUBLISHABLE_KEY = 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH'
const WEBSITE = process.env.WEBSITE_URL ?? 'http://localhost:3100'
let failed = 0

function check(ok: boolean, what: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`)
  if (!ok) failed++
}

const stamp = () => `${Date.now()}${randomBytes(2).toString('hex')}`
const newPassword = () => `pw-${randomBytes(9).toString('base64url')}`

async function emailsTo(email: string): Promise<string[]> {
  const search = await (await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`)).json() as { messages: { ID: string }[] }
  return (search.messages ?? []).map((m) => m.ID)
}

async function codeIn(email: string, count = 1): Promise<string> {
  for (let i = 0; i < 30; i++) {
    const ids = await emailsTo(email)
    if (ids.length >= count) {
      const msg = await (await fetch(`${MAILPIT}/api/v1/message/${ids[0]}`)).json() as { HTML: string }
      const code = msg.HTML.match(/>\s*(\d{6})\s*</)?.[1]
      if (code) return code
    }
    await new Promise((r) => setTimeout(r, 1000))
  }
  throw new Error(`no email with a code for ${email} (wanted ${count})`)
}

async function confirmLinksIn(email: string): Promise<number> {
  const [id] = await emailsTo(email)
  const msg = await (await fetch(`${MAILPIT}/api/v1/message/${id}`)).json() as { HTML: string; Text: string }
  return (`${msg.HTML}\n${msg.Text}`.match(/\/auth\/v1\/verify/g) ?? []).length
}

const redirectsIn = (requests: { url: string }[], path: string) =>
  requests.filter((r) => r.url.includes(path)).map((r) => new URL(r.url).searchParams.get('redirect_to'))

const noRedirect = (sent: (string | null)[]) => sent.length > 0 && sent.every((r) => r === null)

async function subjectOf(email: string): Promise<string> {
  const [id] = await emailsTo(email)
  return (await (await fetch(`${MAILPIT}/api/v1/message/${id}`)).json() as { Subject: string }).Subject
}

const wrongCode = (code: string) => String((Number(code) + 1) % 1_000_000).padStart(6, '0')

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
}

const codeField = (page: Page) => page.getByLabel('6-digit code')

const copy = (page: Page, text: string) => page.evaluate((t) => navigator.clipboard.writeText(t), text)
const copied = (code: string) => `Your Cover Me code is ${code}. It expires in 1 hour.`
const showsCode = (page: Page, code: string) => waitFor(async () => await codeField(page).inputValue() === code, 5_000)

async function pasteWithKeys(page: Page, code: string): Promise<boolean> {
  await copy(page, copied(code))
  await codeField(page).click()
  await page.keyboard.press('ControlOrMeta+V')
  return showsCode(page, code)
}

async function pasteIntoEmptyBoxes(page: Page, code: string): Promise<boolean> {
  const confirm = page.getByRole('button', { name: 'Confirm' })
  if (await page.getByRole('button', { name: 'Paste code' }).count() || !await confirm.isDisabled()) return false
  return await pasteWithKeys(page, code) && waitFor(() => confirm.isEnabled(), 5_000)
}
const showsCodeField = (page: Page) => codeField(page).waitFor({ timeout: 10_000 }).then(() => true, () => false)

async function openPopup(ctx: BrowserContext, popupUrl: string, page: 'settings' | 'generate'): Promise<Page> {
  const popup = await ctx.newPage()
  await popup.setViewportSize({ width: 420, height: 640 })
  await popup.goto(popupUrl)
  await popup.evaluate((p) => chrome.storage.local.set({ activePage: p }), page)
  await popup.reload()
  return popup
}

const worker = async (ctx: BrowserContext): Promise<Worker> => ctx.serviceWorkers()[0] ?? ctx.waitForEvent('serviceworker')

const sessionStore = async (ctx: BrowserContext) => (await worker(ctx)).evaluate(() => chrome.storage.session.get(null))

const pendingIn = async (ctx: BrowserContext) => (await sessionStore(ctx)).pendingSignUp as { email?: string; sentAt?: number } | undefined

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
  const x = await launchExtension({ headless: false, videoDir })
  const requests: { url: string; body: string }[] = []
  x.ctx.on('request', (req) => requests.push({ url: req.url(), body: req.postData() ?? '' }))
  try {
    await run({ ...x, requests })
  } finally {
    await x.ctx.close()
    rmSync(x.profile, { recursive: true, force: true, maxRetries: 5 })
  }
}

async function unconfirmedAccount(email: string, password: string) {
  const signedUpAt = Date.now()
  const res = await fetch(`${SUPABASE}/auth/v1/signup`, {
    method: 'POST',
    headers: { apikey: PUBLISHABLE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  if (!res.ok) throw new Error(`sign-up for ${email} failed: ${res.status}`)
  await codeIn(email)
  await pastEmailGap(signedUpAt)
}

// The local stack refuses a second email to one address within max_frequency (1 s, backend/supabase/config.toml) (#534).
const pastEmailGap = (sentAt: number) => new Promise((r) => setTimeout(r, Math.max(0, sentAt + 2000 - Date.now())))

console.log('-- Welcome tab: sign up, type the code from the email')
await withExtension(async ({ ctx, profile, requests }) => {
  const email = `e2e534-${stamp()}@gmail.com`
  const password = newPassword()
  const welcome = await welcomeTab(ctx)
  await signUp(welcome, email, password)
  check(await showsCodeField(welcome), 'after Create Free Account, the welcome tab asks for the 6-digit code')
  await welcome.screenshot({ path: join(out, '1-welcome-code-field.png'), fullPage: true })

  const link = welcome.locator('.notice-box a')
  check(await link.textContent() === 'Gmail (opens in a new tab)', 'the notice names Gmail and says it opens a new tab')
  check(await link.getAttribute('href') === `https://mail.google.com/mail/u/?authuser=${encodeURIComponent(email)}`, 'the Gmail link opens the account that signed up')

  const stored = await sessionStore(ctx)
  const pending = stored.pendingSignUp as Record<string, unknown> | undefined
  check(pending?.email === email && !('password' in pending), `only the email waits in extension storage, no password (${JSON.stringify(Object.keys(pending ?? {}))})`)
  check(!JSON.stringify(stored).includes(password), 'nothing in session storage holds the password')

  const code = await codeIn(email)
  const subject = await subjectOf(email)
  check(subject === `${code} is your Cover Me code`, `the email's subject shows the code, so the inbox and notifications show it too (${subject})`)
  const links = await confirmLinksIn(email)
  check(links === 0, `the email has the code and no confirmation link a scanner could use up (${links} found) (#550)`)
  const signUpRedirects = redirectsIn(requests, '/auth/v1/signup')
  check(noRedirect(signUpRedirects), `the sign-up request names no page for a link to land on (${JSON.stringify(signUpRedirects)}) (#550)`)
  const signInLine = welcome.locator('.auth-switch').first()
  check(await signInLine.textContent() === 'Already have an account? Sign in →', `the code screen offers "Already have an account? Sign in" (${await signInLine.textContent()}) (#550)`)
  await codeField(welcome).fill(wrongCode(code))
  await welcome.getByRole('button', { name: 'Confirm' }).click()
  const error = welcome.locator('.error-box')
  check(await error.waitFor({ timeout: 10_000 }).then(() => true, () => false), `a wrong code shows an error (${(await error.textContent().catch(() => ''))?.trim()})`)
  check(await codeField(welcome).isEditable(), 'after a wrong code, the field can still be typed in')
  await welcome.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'))
  await welcome.screenshot({ path: join(out, '2-welcome-wrong-code.png'), fullPage: true })

  check(await pasteWithKeys(welcome, code), 'Ctrl+V into the boxes holding the wrong code replaces it with the code copied from the email')
  await welcome.getByRole('button', { name: 'Confirm' }).click()
  const movedOn = await welcome.getByText(`Signed in as ${email}`).waitFor({ timeout: 20_000 }).then(() => true, () => false)
  check(movedOn, 'the code from the email moves the welcome tab to the resume step, signed in')
  await welcome.screenshot({ path: join(out, '3-welcome-signed-in.png'), fullPage: true })

  check(await pendingIn(ctx) === undefined, 'after sign-in, nothing about the sign-up is left in storage')

  const carrying = requests.filter((r) => r.body.includes(password) || r.url.includes(password))
  check(carrying.some((r) => r.url.includes('/auth/v1/signup')) && carrying.every((r) => /\/auth\/v1\/(signup|token)\b/.test(r.url)), `the password went only to Supabase sign-up and sign-in (${carrying.map((r) => new URL(r.url).pathname).join(', ') || 'no requests'})`)

  const canary = `canary-${randomBytes(9).toString('base64url')}`
  await (await worker(ctx)).evaluate((c) => chrome.storage.local.set({ e2eCanary: c }), canary)
  await ctx.close()
  const control = filesHolding(profile, canary)
  const onDisk = filesHolding(profile, password)
  check(control.hits.length > 0, `the disk search finds a value the extension saved (control: ${control.hits.join(', ') || 'none'})`)
  check(onDisk.unread === 0 && onDisk.hits.length === 0, `with Chrome closed, no file it wrote holds the password (${onDisk.hits.join(', ') || 'none'}; ${onDisk.unread} unreadable)`)
})

console.log('-- Popup: sign up, close, open again, send a new code, type it')
await withExtension(async ({ ctx, popupUrl, requests }) => {
  const email = `e2e534-popup-${stamp()}@outlook.com`
  await (await welcomeTab(ctx)).close()
  const popup = await openPopup(ctx, popupUrl, 'settings')
  await popup.getByRole('button', { name: 'Create one free →' }).click()
  await signUp(popup, email, newPassword())
  const signedUpAt = Date.now()
  check(await showsCodeField(popup), 'after Create Free Account, the popup asks for the 6-digit code')
  check(await popup.getByRole('button', { name: /Send a new code/ }).isDisabled(), 'Send a new code waits a minute after the first email')
  await popup.screenshot({ path: join(out, '4-popup-code-field.png') })
  await popup.close()

  const reopened = await openPopup(ctx, popupUrl, 'settings')
  check(await showsCodeField(reopened), 'opened again, the popup still asks for the code')
  check(await reopened.getByText(email).isVisible(), 'opened again, the popup says which address the code went to')
  await reopened.close()

  await (await worker(ctx)).evaluate(async () => {
    const { pendingSignUp } = await chrome.storage.session.get('pendingSignUp')
    await chrome.storage.session.set({ pendingSignUp: { ...pendingSignUp as object, sentAt: Date.now() - 61_000 } })
  })
  const later = await openPopup(ctx, popupUrl, 'settings')
  const firstCode = await codeIn(email)
  await pastEmailGap(signedUpAt)
  await later.getByRole('button', { name: 'Send a new code' }).click()
  const secondCode = await codeIn(email, 2).catch(() => '')
  check(!!secondCode, `a minute later, Send a new code delivers a second email to Mailpit (${(await emailsTo(email)).length} emails)`)
  check(await later.getByRole('button', { name: /Send a new code/ }).isDisabled(), 'Send a new code waits again after sending')
  const resendRedirects = redirectsIn(requests, '/auth/v1/resend')
  check(noRedirect(resendRedirects), `the popup's Send a new code request names no page for a link to land on (${JSON.stringify(resendRedirects)}) (#550)`)

  check(await pasteIntoEmptyBoxes(later, firstCode), 'with the boxes empty, Confirm is off, and Ctrl+V fills all six and turns it on')
  await later.getByRole('button', { name: 'Confirm' }).click()
  const error = later.locator('.error-box')
  await error.waitFor({ timeout: 10_000 }).catch(() => {})
  check(/new code|newest/i.test(await error.textContent().catch(() => '') ?? ''), `the code from the first email no longer works, and the error says to use the newest (${(await error.textContent().catch(() => ''))?.trim()})`)

  check(await pasteWithKeys(later, secondCode), 'Ctrl+V replaces the old code in the boxes with the newest one')
  await later.getByRole('button', { name: 'Confirm' }).click()
  check(await waitFor(() => signedIn(ctx), 15_000), 'the newest code signs the popup in')
  check(await later.getByText(email).isVisible(), 'the popup shows the signed-in account')
  await later.screenshot({ path: join(out, '5-popup-signed-in.png') })
})

console.log('-- Signing in with an address that was never confirmed')
await withExtension(async ({ ctx, popupUrl }) => {
  const email = `e2e534-later-${stamp()}@example.com`
  const password = newPassword()
  await unconfirmedAccount(email, password)
  await (await welcomeTab(ctx)).close()
  const popup = await openPopup(ctx, popupUrl, 'settings')
  await popup.getByPlaceholder('you@example.com').fill(email)
  await popup.getByPlaceholder('••••••••').fill(password)
  await popup.getByRole('button', { name: 'Sign In' }).click()
  check(await showsCodeField(popup), 'signing in with an unconfirmed address asks for the code')
  const code = await codeIn(email, 2).catch(() => '')
  check(!!code, `and sends a new code (${(await emailsTo(email)).length} emails)`)
  await popup.screenshot({ path: join(out, '6-popup-unconfirmed-sign-in.png') })
  await codeField(popup).fill(code)
  await popup.getByRole('button', { name: 'Confirm' }).click()
  check(await waitFor(() => signedIn(ctx), 15_000), 'that code signs the popup in')
})

console.log('-- Starting over, and a sign-in from elsewhere')
await withExtension(async ({ ctx }) => {
  const welcome = await welcomeTab(ctx)
  await signUp(welcome, `e2e534-over-${stamp()}@example.com`, newPassword())
  check(await showsCodeField(welcome), 'the sign-up waits for its code')
  await welcome.getByRole('button', { name: 'Use a different email' }).click()
  check(await welcome.getByPlaceholder('you@example.com').isVisible() && await waitFor(async () => await pendingIn(ctx) === undefined, 5_000), 'Use a different email goes back to the form and forgets the waiting sign-up')

  await signUp(welcome, `e2e534-google-${stamp()}@example.com`, newPassword())
  check(await waitFor(async () => !!await pendingIn(ctx), 5_000), 'a second sign-up waits again')
  await ctx.newPage()
  await welcome.close()
  // The session a Google sign-in saves; the real Google flow needs a real Google account (#458).
  await (await worker(ctx)).evaluate(() => chrome.storage.local.set({ session: { access_token: 'e2e', refresh_token: 'e2e', expires_at: 2_000_000_000, user: { id: 'e2e', email: 'e2e@example.com' } } }))
  check(await waitFor(async () => await pendingIn(ctx) === undefined, 5_000), 'a session saved by another sign-in (Google, say) makes the worker forget the waiting sign-up')
})

console.log('-- Website: sign up, type the code from the email')
await withExtension(async ({ ctx, requests }) => {
  const email = `e2e534-web-${stamp()}@example.com`
  const page = await ctx.newPage()
  await page.setViewportSize({ width: 1100, height: 800 })
  await page.clock.install()
  await page.goto(`${WEBSITE}/auth?view=signup`)
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Password', { exact: true }).fill(newPassword())
  await page.getByRole('button', { name: 'Create free account' }).click()
  const signedUpAt = Date.now()
  check(await showsCodeField(page), 'the website asks for the 6-digit code after Create free account')
  await page.screenshot({ path: join(out, '7-website-code-field.png') })
  const signInLine = page.getByText(/Already have an account/)
  check((await signInLine.textContent())?.trim() === 'Already have an account? Sign in', `the website's code screen offers "Already have an account? Sign in" (${await signInLine.textContent()}) (#550)`)

  const code = await codeIn(email)
  await codeField(page).fill(wrongCode(code))
  await page.getByRole('button', { name: 'Confirm' }).click()
  const error = page.getByRole('alert').filter({ hasText: /\S/ })
  check(await error.waitFor({ timeout: 10_000 }).then(() => true, () => false), `a wrong code shows an error on the website (${(await error.textContent().catch(() => ''))?.trim()})`)
  check(await codeField(page).isEditable(), 'and the field can still be typed in')

  check(await page.getByRole('button', { name: /Send a new code/ }).isDisabled(), 'Send a new code waits a minute on the website too')
  await page.clock.fastForward('01:01')
  await pastEmailGap(signedUpAt)
  await page.getByRole('button', { name: 'Send a new code' }).click()
  const newCode = await codeIn(email, 2).catch(() => '')
  check(!!newCode, `a minute later, Send a new code on the website delivers a second email (${(await emailsTo(email)).length} emails)`)
  check(await codeField(page).inputValue() === '', 'and empties the boxes, since the old code stops working')
  const sent = [...redirectsIn(requests, '/auth/v1/signup'), ...redirectsIn(requests, '/auth/v1/resend')]
  check(noRedirect(sent), `the website's sign-up and Send a new code requests name no page for a link to land on (${JSON.stringify(sent)}) (#550)`)
  const links = await confirmLinksIn(email)
  check(links === 0, `the website's sign-up email has no confirmation link either (${links} found) (#550)`)

  check(await pasteIntoEmptyBoxes(page, newCode), 'on the website, Confirm is off with the boxes empty, and Ctrl+V fills all six and turns it on')
  await page.getByRole('button', { name: 'Confirm' }).click()
  check(await page.waitForURL(/\/dashboard/, { timeout: 30_000 }).then(() => true, () => false), 'the right code opens the dashboard')
  check(await page.getByText(email).first().waitFor({ timeout: 30_000 }).then(() => true, () => false), 'signed in as the new account')
  await page.screenshot({ path: join(out, '8-website-dashboard.png') })
})

console.log('-- Website: signing in with an address that was never confirmed')
await withExtension(async ({ ctx }) => {
  const email = `e2e534-web-later-${stamp()}@example.com`
  const password = newPassword()
  await unconfirmedAccount(email, password)
  const page = await ctx.newPage()
  await page.setViewportSize({ width: 1100, height: 800 })
  await page.goto(`${WEBSITE}/auth`)
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  check(await showsCodeField(page), 'signing in on the website with an unconfirmed address asks for the code')
  const code = await codeIn(email, 2).catch(() => '')
  check(!!code, `and sends a new code (${(await emailsTo(email)).length} emails)`)
  await codeField(page).fill(wrongCode(code))
  check(await pasteWithKeys(page, code), 'on the website, Ctrl+V into full boxes replaces what was typed with the copied code')
  await page.getByRole('button', { name: 'Confirm' }).click()
  check(await page.waitForURL(/\/dashboard/, { timeout: 30_000 }).then(() => true, () => false), 'that code opens the dashboard')
})

console.log('-- Website: a password reset still goes through its emailed link')
await withExtension(async ({ ctx }) => {
  const email = `e2e550-reset-${stamp()}@example.com`
  const password = newPassword()
  await unconfirmedAccount(email, password)
  const confirmed = await fetch(`${SUPABASE}/auth/v1/verify`, {
    method: 'POST',
    headers: { apikey: PUBLISHABLE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'email', email, token: await codeIn(email) }),
  })
  if (!confirmed.ok) throw new Error(`confirming ${email} failed: ${confirmed.status}`)
  const page = await ctx.newPage()
  await page.setViewportSize({ width: 1100, height: 800 })
  await page.goto(`${WEBSITE}/auth`)
  await page.getByRole('button', { name: 'Forgot password?' }).click()
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByRole('button', { name: 'Send reset link' }).click()
  check(await page.getByText('Check your inbox.').waitFor({ timeout: 10_000 }).then(() => true, () => false), 'Forgot password sends a reset link')
  let link = ''
  for (let i = 0; i < 30 && !link; i++) {
    const ids = await emailsTo(email)
    if (ids.length >= 2) {
      const msg = await (await fetch(`${MAILPIT}/api/v1/message/${ids[0]}`)).json() as { HTML: string }
      link = msg.HTML.match(/href="([^"]*\/auth\/v1\/verify[^"]*)"/)?.[1].replaceAll('&amp;', '&') ?? ''
    }
    if (!link) await new Promise((r) => setTimeout(r, 1000))
  }
  check(!!link, 'the reset email still carries its link')
  await page.goto(link)
  check(await page.getByText('Set a new password.').waitFor({ timeout: 20_000 }).then(() => true, () => false), 'the reset link opens "Set a new password."')
  const changed = newPassword()
  await page.getByLabel('New password').fill(changed)
  await page.getByLabel('Confirm password').fill(changed)
  await page.getByRole('button', { name: 'Update password' }).click()
  check(await page.getByText('Password updated.').waitFor({ timeout: 15_000 }).then(() => true, () => false), 'the new password is saved')
  await page.screenshot({ path: join(out, '9-website-password-reset.png') })
  await page.getByRole('button', { name: 'Go to dashboard' }).click()
  check(await page.waitForURL(/\/dashboard/, { timeout: 30_000 }).then(() => true, () => false), 'and the dashboard opens, signed in')
})

console.log(failed ? `${failed} check(s) failed` : 'all checks passed')
process.exitCode = failed ? 1 : 0
