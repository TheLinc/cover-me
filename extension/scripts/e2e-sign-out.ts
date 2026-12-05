// Signing out on one device leaves the others signed in (#420), end to end against the local stack.
// Usage, from extension/, with the local stack, `supabase functions serve` from this checkout,
// the website on :3100 (`pnpm dev` in web/ after `pnpm env:local` in backend/), and an
// extension built with `vite build --mode localdb`:
//   pnpm e2e:sign-out [--out <dir>] [--video <dir>]
import { copyFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { BrowserContext, Page } from 'playwright'
import type { AuthSession } from '../src/types'
import { launchExtension, seedHostedSession } from './e2e'
import { API, account, deleteAccounts, openSiteFrom, settled, signIn, websiteEmail } from './e2e-accounts'

const args = process.argv.slice(2)
const arg = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined)
const out = arg('--out') ?? join(tmpdir(), 'cover-me-e2e-sign-out')
const videoDir = arg('--video')
mkdirSync(out, { recursive: true })

const RESUME = 'Alex Example\nOffice manager, 8 years.'

let failed = 0
function check(ok: boolean, what: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`)
  if (!ok) failed++
}

async function signedInPopup(ctx: BrowserContext, popupUrl: string, session: AuthSession): Promise<Page> {
  const page = await ctx.newPage()
  await page.goto(popupUrl)
  await seedHostedSession(page, session, RESUME)
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByText(session.user.email).first().waitFor()
  return page
}

// The extension's resume sync, with the session it holds (#420).
async function resumeSync(popup: Page): Promise<{ status: number; text?: string }> {
  return popup.evaluate(async (api) => {
    const { session } = await chrome.storage.local.get('session') as { session?: { access_token: string } }
    if (!session) return { status: 0 }
    const res = await fetch(`${api}/functions/v1/resume`, { headers: { Authorization: `Bearer ${session.access_token}` } })
    return { status: res.status, text: ((await res.json().catch(() => ({}))) as { text?: string; error?: string }).text }
  }, API)
}

async function saveResume(session: AuthSession) {
  const res = await fetch(`${API}/functions/v1/resume`, { method: 'POST', headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ text: RESUME, filename: 'resume.txt' }) })
  if (!res.ok) throw new Error(`Saving the account's resume failed: ${res.status} ${await res.text()}`)
}

async function openDashboard(ctx: BrowserContext, popup: Page): Promise<Page> {
  const site = await openSiteFrom(ctx, popup, /Open your dashboard/)
  if (await settled(site) !== '/dashboard') throw new Error(`The website didn't open the dashboard: ${site.url()}`)
  return site
}

async function browser(name: string) {
  return launchExtension({ headless: true, videoDir: videoDir && join(videoDir, name) })
}

const open: BrowserContext[] = []
const filmed: [Page, string][] = []
try {
  const a = await account()
  const computerA = await browser('1-computer-a')
  const computerB = await browser('2-computer-b')
  open.push(computerA.ctx, computerB.ctx)
  const popupA = await signedInPopup(computerA.ctx, computerA.popupUrl, a.session)
  const sessionB = await signIn(a)
  const popupB = await signedInPopup(computerB.ctx, computerB.popupUrl, sessionB)
  await saveResume(sessionB)
  const siteB = await openDashboard(computerB.ctx, popupB)
  filmed.push([popupA, '1-computer-a-extension'], [popupB, '2-computer-b-extension'], [siteB, '3-computer-b-website'])

  console.log('Step: sign out in the extension on computer A')
  await popupA.screenshot({ path: join(out, '1-computer-a-signed-in.png') })
  await popupA.getByRole('button', { name: 'Sign out' }).click()
  await popupA.getByPlaceholder('you@example.com').waitFor()
  await popupA.screenshot({ path: join(out, '2-computer-a-signed-out.png') })
  check(true, 'computer A shows the sign-in form')

  console.log("Step: computer B's extension stays signed in, and its next resume sync works")
  const syncB = await resumeSync(popupB)
  check(syncB.status === 200 && syncB.text === RESUME, `computer B's resume sync gets the account's resume (${syncB.status})`)

  console.log('Step: the website on computer B stays signed in')
  await siteB.reload()
  const pathB = await settled(siteB)
  await siteB.screenshot({ path: join(out, '3-computer-b-website.png') })
  check(pathB === '/dashboard', `the website on computer B still opens the dashboard (${pathB})`)

  const b = await account()
  const computerC = await browser('3-website-sign-out')
  open.push(computerC.ctx)
  const popupC = await signedInPopup(computerC.ctx, computerC.popupUrl, b.session)
  await saveResume(b.session)
  const siteC = await openDashboard(computerC.ctx, popupC)
  filmed.push([siteC, '4-website'], [popupC, '5-extension'])

  console.log('Step: sign out on the website')
  await siteC.getByRole('button', { name: `Account menu for ${b.email}` }).click()
  await siteC.getByRole('menuitem', { name: 'Sign out' }).click()
  await siteC.waitForURL((u) => u.pathname === '/')
  await siteC.screenshot({ path: join(out, '4-website-signed-out.png') })
  check(await websiteEmail(computerC.ctx) === null, 'the website is signed out')

  console.log('Step: the extension stays signed in, and its next resume sync works')
  const syncC = await resumeSync(popupC)
  await popupC.screenshot({ path: join(out, '5-extension-still-signed-in.png') })
  check(syncC.status === 200 && syncC.text === RESUME, `the extension's resume sync gets the account's resume (${syncC.status})`)
} finally {
  for (const ctx of open) await ctx.close()
  if (videoDir) for (const [page, name] of filmed) copyFileSync(await page.video()!.path(), join(videoDir, `${name}.webm`))
  await deleteAccounts()
}

console.log(failed ? `${failed} check(s) failed. Screenshots in ${out}` : `All checks passed. Screenshots in ${out}`)
process.exit(failed ? 1 : 0)
