// The extension's Dashboard links sign the website in (#463), end to end against the local stack.
// Usage, from extension/, with the local stack, `supabase functions serve` from this checkout,
// the website on :3100 (`pnpm dev` in web/ after `pnpm env:local` in backend/), and an
// extension built with `vite build --mode localdb`:
//   pnpm e2e:web-sign-in [--out <dir>]
import { mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { BrowserContext, Page } from 'playwright'
import { launchExtension, seedHostedSession } from './e2e'
import { API, PUBLISHABLE, WEB, account, deleteAccounts, openSiteFrom, settled, websiteEmail, type Account } from './e2e-accounts'

const args = process.argv.slice(2)
const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : join(tmpdir(), 'cover-me-e2e-web-sign-in')
mkdirSync(out, { recursive: true })

const RESUME = 'Alex Example\nOffice manager, 8 years.'

let failed = 0
function check(ok: boolean, what: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`)
  if (!ok) failed++
}

function urlsVisited(ctx: BrowserContext): string[] {
  const urls: string[] = []
  ctx.on('page', (page) => page.on('framenavigated', (f) => { if (f === page.mainFrame()) urls.push(f.url()) }))
  return urls
}

async function popup(ctx: BrowserContext, popupUrl: string, a: Account | null, tier?: string): Promise<Page> {
  const page = await ctx.newPage()
  await page.goto(popupUrl)
  if (a) await seedHostedSession(page, a.session, RESUME)
  if (tier) await page.evaluate(async (t) => { await chrome.storage.local.set({ cachedTier: t }); }, tier)
  if (tier) await page.reload()
  return page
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
    const site = await openSiteFrom(ctx, p, /Open your dashboard/)
    const path = await settled(site)
    await site.screenshot({ path: join(out, '2-website-from-settings.png') })
    check(path === '/dashboard', `Settings' "Open your dashboard" lands on the dashboard (${path})`)
    check(await websiteEmail(ctx) === free.email, 'the website is signed in as the extension account')
    check(urls.some((u) => u.includes('/auth/extension')) && !urls.some((u) => u.includes('token')), 'no URL the tab visited carried a token')

    const p2 = await popup(ctx, popupUrl, other)
    await p2.getByRole('button', { name: 'Settings' }).click()
    const again = await openSiteFrom(ctx, p2, /Open your dashboard/)
    await settled(again)
    check(await websiteEmail(ctx) === free.email, 'a website already signed in keeps its account when another extension account clicks')
  })

  const pro = await account('hosted_pro')
  await withBrowser(async (ctx, popupUrl) => {
    const p = await popup(ctx, popupUrl, pro, 'hosted_pro')
    await p.getByRole('button', { name: 'History' }).click()
    const site = await openSiteFrom(ctx, p, /^Dashboard/)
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
  await deleteAccounts()
}

console.log(failed ? `${failed} check(s) failed. Screenshots in ${out}` : `All checks passed. Screenshots in ${out}`)
process.exit(failed ? 1 : 0)
