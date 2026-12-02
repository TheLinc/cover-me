import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { launchExtension, seedHostedSession } from './e2e'

const [dist, label, outDir] = process.argv.slice(2)
const env = (file: string, key: string) => readFileSync(file, 'utf8').match(new RegExp(`^${key}=(.*)$`, 'm'))![1].trim()
const API = env('.env.localdb', 'VITE_SUPABASE_URL')
const PUBLISHABLE = env('.env.localdb', 'VITE_SUPABASE_PUBLISHABLE_KEY')
const SERVICE = env('../web/.env.localdb', 'SUPABASE_SERVICE_KEY')

const email = `proof-${Date.now()}@example.test`
const password = 'proof-password-123'
const admin = { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, 'Content-Type': 'application/json' }
const created = await (await fetch(`${API}/auth/v1/admin/users`, { method: 'POST', headers: admin, body: JSON.stringify({ email, password, email_confirm: true }) })).json()
const session = await (await fetch(`${API}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: PUBLISHABLE, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) })).json()

const { ctx, popupUrl } = await launchExtension({ dist, headless: true })
try {
  const popup = await ctx.newPage()
  await popup.goto(popupUrl)
  await seedHostedSession(popup, session, 'Alex Example\nOffice manager, 8 years.')
  await popup.getByRole('button', { name: 'Settings' }).click()
  const link = popup.getByRole('link', { name: /Open your dashboard/ })
  await link.waitFor()
  await popup.screenshot({ path: join(outDir, `${label}-1-extension.png`) })

  const [site] = await Promise.all([ctx.waitForEvent('page'), link.click()])
  await site.setViewportSize({ width: 1280, height: 800 })
  await site.waitForURL((u) => ['/dashboard', '/auth'].includes(u.pathname), { timeout: 30_000 })
  await site.waitForLoadState('networkidle')
  await site.waitForTimeout(1500)
  await site.screenshot({ path: join(outDir, `${label}-2-website.png`) })

  const path = new URL(site.url()).pathname
  const expected = label === 'after' ? '/dashboard' : '/auth'
  console.log(`${label}: website opened at ${path}${new URL(site.url()).hash ? ' (hash left in URL!)' : ''}`)
  if (path !== expected) throw new Error(`${label}: expected ${expected}, got ${path}`)
  if (label === 'after' && site.url().includes('token_hash')) throw new Error('token left in the address bar')
} finally {
  await ctx.close()
  await fetch(`${API}/auth/v1/admin/users/${created.id}`, { method: 'DELETE', headers: admin })
}
