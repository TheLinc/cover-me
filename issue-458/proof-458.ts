// Proof for #458: email sign-up on the welcome tab, confirm through Mailpit, return to the tab.
// Usage: tsx scripts/proof-458.ts <dist dir> <before|after> <out dir>
// Needs the local Supabase stack (54321, Mailpit 54324) and that version's web app on :3100.
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import type { Page } from 'playwright'
import { launchExtension } from './e2e'

const [dist, label, out] = process.argv.slice(2)
if (!dist || (label !== 'before' && label !== 'after') || !out) throw new Error('usage: proof-458.ts <dist> <before|after> <out>')
mkdirSync(out, { recursive: true })
const shot = (page: Page, name: string) => page.screenshot({ path: join(out, `${label}-${name}.png`), fullPage: true })
const PASSWORD = 'made-up-pass-458'
let confirmedEmail = ''

async function confirmationLink(email: string): Promise<string> {
  for (let i = 0; i < 30; i++) {
    const search = await (await fetch(`http://127.0.0.1:54324/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`)).json() as { messages: { ID: string }[] }
    if (search.messages?.length) {
      const msg = await (await fetch(`http://127.0.0.1:54324/api/v1/message/${search.messages[0].ID}`)).json() as { HTML: string; Text: string }
      const link = (msg.HTML || msg.Text).match(/https?:\/\/[^"'\s<>]+\/auth\/v1\/verify[^"'\s<>]+/)?.[0]
      if (link) return link.replaceAll('&amp;', '&')
    }
    await new Promise((r) => setTimeout(r, 1000))
  }
  throw new Error(`no confirmation email for ${email}`)
}

async function welcomeTab(ctx: Awaited<ReturnType<typeof launchExtension>>['ctx']): Promise<Page> {
  const isWelcome = (p: Page) => p.url().includes('/src/welcome/index.html')
  const page = ctx.pages().find(isWelcome) ?? await ctx.waitForEvent('page', { predicate: isWelcome })
  await page.setViewportSize({ width: 1100, height: 900 })
  await page.getByRole('button', { name: 'Create Free Account' }).waitFor()
  return page
}

async function signUp(welcome: Page, email: string) {
  await welcome.getByPlaceholder('you@example.com').fill(email)
  await welcome.getByPlaceholder('At least 6 characters').fill(PASSWORD)
  await welcome.getByRole('button', { name: 'Create Free Account' }).click()
  await welcome.locator('.notice-box').waitFor()
}

function check(ok: boolean, what: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'} [${label}] ${what}`)
  if (!ok) process.exitCode = 1
}

{
  const { ctx } = await launchExtension({ dist, headless: true })
  const welcome = await welcomeTab(ctx)
  const email = `proof458-${label}-${Date.now()}@example.com`
  confirmedEmail = email
  await signUp(welcome, email)
  await shot(welcome, '1-after-create-account')
  const notice = await welcome.locator('.notice-box').innerText()
  const emailKept = await welcome.getByPlaceholder('you@example.com').inputValue()
  if (label === 'after') {
    check(emailKept === email, 'email stays filled after Create Free Account')
    check(notice.includes('moves on by itself'), `notice says the tab moves on by itself: "${notice}"`)
  } else {
    check(emailKept === '', 'email is emptied after Create Free Account')
  }

  const confirmPage = await ctx.newPage()
  await confirmPage.setViewportSize({ width: 1100, height: 800 })
  await confirmPage.goto(await confirmationLink(email))
  await confirmPage.getByText('Email confirmed.').waitFor({ timeout: 20_000 })
  await confirmPage.waitForTimeout(1000)
  await shot(confirmPage, '2-confirm-page')
  const confirmText = await confirmPage.locator('body').innerText()
  check(confirmText.includes('Go back to the Cover Me tab to continue.') === (label === 'after'), 'confirm page points back to the extension only on after')

  await welcome.bringToFront()
  const signedIn = await welcome.getByText(`Signed in as ${email}`).waitFor({ timeout: 25_000 }).then(() => true, () => false)
  await welcome.waitForTimeout(1500)
  await shot(welcome, '3-back-on-welcome-tab')
  check(signedIn === (label === 'after'), `welcome tab ${label === 'after' ? 'moved on to step 2 signed in' : 'is still on step 1'} without retyping`)
  await ctx.close()
}

{
  const { ctx, popupUrl } = await launchExtension({ dist, headless: true })
  const welcome = await welcomeTab(ctx)
  await signUp(welcome, `proof458-closed-${label}-${Date.now()}@example.com`)
  const popup = await ctx.newPage()
  await welcome.close()
  await popup.goto(popupUrl)
  await popup.evaluate(() => chrome.storage.local.set({ activePage: 'settings' }))
  await popup.reload()
  const signInOffered = await popup.getByRole('button', { name: 'Create one free →' }).waitFor({ timeout: 10_000 }).then(() => true, () => false)
  await shot(popup, '4-popup-after-closing-tab')
  check(signInOffered, 'popup offers a normal sign-in after the tab closed before confirming')
  await ctx.close()
}

{
  const { ctx } = await launchExtension({ dist, headless: true })
  const welcome = await welcomeTab(ctx)
  await welcome.getByPlaceholder('you@example.com').fill(confirmedEmail)
  await welcome.getByPlaceholder('At least 6 characters').fill('a-different-pass-458')
  await welcome.getByRole('button', { name: 'Create Free Account' }).click()
  const error = await welcome.locator('.error-box').innerText()
  await shot(welcome, '5-sign-up-again-with-a-used-address')
  check(error === (label === 'after' ? 'User already registered' : 'Sign up failed'), `signing up again with a used address says: "${error}"`)
  await ctx.close()
}
