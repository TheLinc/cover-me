// The extension's Dashboard links sign the website in (#463), end to end against the local stack.
// Usage, from extension/, with the local stack, `supabase functions serve` from this checkout,
// the website on :3100 (`pnpm dev` in web/ after `pnpm env:local` in backend/), and an
// extension built with `vite build --mode localdb`:
//   pnpm e2e:web-sign-in [--out <dir>]
import { randomBytes } from 'node:crypto'
import { mkdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { BrowserContext, Page } from 'playwright'
import { launchExtension, seedHostedSession } from './e2e'

const args = process.argv.slice(2)
const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : join(tmpdir(), 'cover-me-e2e-web-sign-in')
mkdirSync(out, { recursive: true })

const env = (file: string, key: string) => readFileSync(file, 'utf8').match(new RegExp(`^${key}=(.*)$`, 'm'))![1].trim()
const API = env('.env.localdb', 'VITE_SUPABASE_URL')
const WEB = env('.env.localdb', 'VITE_WEB_URL')
const PUBLISHABLE = env('.env.localdb', 'VITE_SUPABASE_PUBLISHABLE_KEY')
const SERVICE = env('../web/.env.localdb', 'SUPABASE_SERVICE_KEY')
const admin = { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, 'Content-Type': 'application/json' }
const RESUME = 'Alex Example\nOffice manager, 8 years.'

let failed = 0
function check(ok: boolean, what: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`)
  if (!ok) failed++
}

type Account = { id: string; email: string; session: { access_token: string; refresh_token: string; expires_at: number; user: { id: string; email: string } } }
const accounts: Account[] = []

async function account(tier: 'hosted_free' | 'hosted_pro' = 'hosted_free'): Promise<Account> {
  const email = `e2e-${Date.now()}-${randomBytes(2).toString('hex')}@example.test`
  const password = `pw-${randomBytes(9).toString('base64url')}`
  const user = await (await fetch(`${API}/auth/v1/admin/users`, { method: 'POST', headers: admin, body: JSON.stringify({ email, password, email_confirm: true }) })).json()
  if (tier !== 'hosted_free') await fetch(`${API}/rest/v1/users?id=eq.${user.id}`, { method: 'PATCH', headers: admin, body: JSON.stringify({ tier }) })
  const session = await (await fetch(`${API}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: PUBLISHABLE, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) })).json()
  const a = { id: user.id, email, session }
  accounts.push(a)
  return a
}

function urlsVisited(ctx: BrowserContext): string[] {
  const urls: string[] = []
  ctx.on('page', (page) => page.on('framenavigated', (f) => { if (f === page.mainFrame()) urls.push(f.url()) }))
  return urls
}

async function settled(page: Page): Promise<string> {
  await page.waitForURL((u) => ['/dashboard', '/dashboard/applications', '/auth'].includes(u.pathname), { timeout: 30_000 })
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(1000)
  return new URL(page.url()).pathname
}

// The cookie format belongs to @supabase/ssr and may change with it (#463).
async function websiteEmail(ctx: BrowserContext): Promise<string | null> {
  const parts = (await ctx.cookies(WEB)).filter((c) => /^sb-.*-auth-token(\.\d+)?$/.test(c.name)).sort((a, b) => a.name.localeCompare(b.name))
  if (!parts.length) return null
  const raw = parts.map((c) => c.value).join('')
  const json = raw.startsWith('base64-') ? Buffer.from(raw.slice(7), 'base64url').toString('utf8') : decodeURIComponent(raw)
  return (JSON.parse(json) as { user?: { email?: string } }).user?.email ?? null
}

async function popup(ctx: BrowserContext, popupUrl: string, a: Account | null, tier?: string): Promise<Page> {
  const page = await ctx.newPage()
  await page.goto(popupUrl)
  if (a) await seedHostedSession(page, a.session, RESUME)
  if (tier) await page.evaluate(async (t) => { await chrome.storage.local.set({ cachedTier: t }); }, tier)
  if (tier) await page.reload()
  return page
}

async function click(ctx: BrowserContext, page: Page, name: RegExp): Promise<Page> {
  const [site] = await Promise.all([ctx.waitForEvent('page'), page.getByRole('link', { name }).first().click()])
  await site.setViewportSize({ width: 1280, height: 800 })
  return site
}

async function withBrowser(run: (ctx: BrowserContext, popupUrl: string) => Promise<void>) {
  const { ctx, popupUrl } = await launchExtension({ headless: true })
  try {
    await run(ctx, popupUrl)
  } finally {
    await ctx.close()
  }
}

try {
  const free = await account()
  const other = await account()

  await withBrowser(async (ctx, popupUrl) => {
    const p = await popup(ctx, popupUrl, free)
    await p.getByRole('button', { name: 'Settings' }).click()
    await p.getByRole('link', { name: /Open your dashboard/ }).waitFor()
    await p.screenshot({ path: join(out, '1-extension-settings.png') })
    const urls = urlsVisited(ctx)
    const site = await click(ctx, p, /Open your dashboard/)
    const path = await settled(site)
    await site.screenshot({ path: join(out, '2-website-from-settings.png') })
    check(path === '/dashboard', `Settings' "Open your dashboard" lands on the dashboard (${path})`)
    check(await websiteEmail(ctx) === free.email, 'the website is signed in as the extension account')
    check(urls.some((u) => u.includes('/auth/extension')) && !urls.some((u) => u.includes('token')), 'no URL the tab visited carried a token')

    const p2 = await popup(ctx, popupUrl, other)
    await p2.getByRole('button', { name: 'Settings' }).click()
    const again = await click(ctx, p2, /Open your dashboard/)
    await settled(again)
    check(await websiteEmail(ctx) === free.email, 'a website already signed in keeps its account when another extension account clicks')
  })

  const pro = await account('hosted_pro')
  await withBrowser(async (ctx, popupUrl) => {
    const p = await popup(ctx, popupUrl, pro, 'hosted_pro')
    await p.getByRole('button', { name: 'History' }).click()
    const site = await click(ctx, p, /^Dashboard/)
    const path = await settled(site)
    await site.screenshot({ path: join(out, '3-website-from-history.png') })
    check(path === '/dashboard/applications', `History's "Dashboard" lands on the applications page (${path})`)
    check(await websiteEmail(ctx) === pro.email, 'the website is signed in as the Pro account')
  })

  const attacker = await account()
  const victim = await account()
  const res = await fetch(`${API}/functions/v1/web-sign-in`, { method: 'POST', headers: { apikey: PUBLISHABLE, Authorization: `Bearer ${attacker.session.access_token}` } })
  const { token_hash } = await res.json() as { token_hash: string }
  check(res.ok && !!token_hash, 'an attacker can get a token for their own account')
  await withBrowser(async (ctx, popupUrl) => {
    await popup(ctx, popupUrl, victim)
    for (const link of [`${WEB}/auth/extension?next=/dashboard#token_hash=${token_hash}`, `${WEB}/auth/extension?next=/dashboard&token_hash=${token_hash}`]) {
      const site = await ctx.newPage()
      await site.setViewportSize({ width: 1280, height: 800 })
      await site.goto(link)
      const path = await settled(site)
      if (link.includes('#')) await site.screenshot({ path: join(out, '4-crafted-link.png') })
      check(path === '/auth' && await websiteEmail(ctx) === null, `a crafted link with the attacker's token signs nobody in (${path})`)
    }
  })
} finally {
  for (const a of accounts) await fetch(`${API}/auth/v1/admin/users/${a.id}`, { method: 'DELETE', headers: admin })
}

console.log(failed ? `${failed} check(s) failed. Screenshots in ${out}` : `All checks passed. Screenshots in ${out}`)
process.exit(failed ? 1 : 0)
