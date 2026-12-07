// A session ended elsewhere sends Generate to the sign-in form, not "Invalid token" (#490), end to end against the local stack.
// Usage, from extension/, with the local stack, `supabase functions serve` from this checkout,
// and an extension built with `vite build --mode localdb`:
//   pnpm e2e:session-ended [--out <dir>] [--video <dir>]
import { copyFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { generateFromPastedJob, launchExtension, seedHostedSession } from './e2e'
import { API, PUBLISHABLE, RESUME, account, deleteAccounts, signIn } from './e2e-accounts'

const args = process.argv.slice(2)
const arg = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined)
const out = arg('--out') ?? join(tmpdir(), 'cover-me-e2e-session-ended')
const videoDir = arg('--video')
mkdirSync(out, { recursive: true })

let failed = 0
function check(ok: boolean, what: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`)
  if (!ok) failed++
}

const { ctx, popupUrl } = await launchExtension({ headless: true, videoDir })
const popup = await ctx.newPage()
let lastCall = Date.now()
ctx.on('request', (r) => { if (r.url().startsWith(API)) lastCall = Date.now() })
try {
  const a = await account()

  console.log('Step: the extension is signed in, with a resume, on the Generate page')
  await popup.goto(popupUrl)
  await seedHostedSession(popup, a.session, RESUME)
  await popup.getByRole('button', { name: /^(Wrong job\? Paste it|Paste a job description instead)$/ }).waitFor()
  // The popup's startup calls (resume sync, billing) would otherwise meet the ended session before Generate does (#490).
  const deadline = Date.now() + 30_000
  while (Date.now() - lastCall < 2000 && Date.now() < deadline) await popup.waitForTimeout(250)
  await popup.screenshot({ path: join(out, '1-signed-in.png') })

  console.log("Step: another session for the same account signs out everywhere, ending the extension's")
  const other = await signIn(a)
  const res = await fetch(`${API}/auth/v1/logout?scope=global`, { method: 'POST', headers: { apikey: PUBLISHABLE, Authorization: `Bearer ${other.access_token}` } })
  if (!res.ok) throw new Error(`Signing out everywhere failed: ${res.status} ${await res.text()}`)

  console.log('Step: paste a job and click Generate Cover Letter')
  await generateFromPastedJob(popup, { title: 'Office Manager', company: 'Acme', description: 'Runs the office, the budget and the front desk.' })

  console.log('Step: the popup shows the sign-in form with a sign-in-again notice')
  const form = await popup.getByPlaceholder('you@example.com').waitFor({ timeout: 20_000 }).then(() => true, () => false)
  await popup.screenshot({ path: join(out, '2-after-generate.png') })
  check(form, 'the popup shows the sign-in form')
  check(await popup.getByText('Your session ended. Sign in again.').isVisible(), 'a notice says the session ended and to sign in again')
  check(!(await popup.getByText('Invalid token').isVisible()), 'the popup does not show "Invalid token"')

  console.log('Step: the extension no longer holds the session')
  const stored = await popup.evaluate(async () => (await chrome.storage.local.get('session')).session)
  check(!stored, 'the stored session is cleared')

  console.log('Step: sign in again, then go back to Generate')
  await popup.getByPlaceholder('you@example.com').fill(a.email)
  await popup.locator('input[type=password]').fill(a.password)
  await popup.getByRole('button', { name: 'Sign In' }).click()
  await popup.getByText(a.email).first().waitFor()
  await popup.getByRole('button', { name: 'Generate', exact: true }).click()
  await popup.getByRole('button', { name: /Generate Cover Letter$/ }).waitFor()
  await popup.screenshot({ path: join(out, '3-signed-in-again.png') })
  check(!(await popup.getByText('Your session ended').isVisible()), 'Generate is ready, with no error left from before the sign-in')
} finally {
  await ctx.close()
  if (videoDir) copyFileSync(await popup.video()!.path(), join(videoDir, 'session-ended.webm'))
  await deleteAccounts()
}

console.log(failed ? `${failed} check(s) failed. Screenshots in ${out}` : `All checks passed. Screenshots in ${out}`)
process.exit(failed ? 1 : 0)
