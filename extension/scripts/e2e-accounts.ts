import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import type { BrowserContext, Page } from 'playwright'
import type { AuthSession } from '../src/types'

const env = (file: string, key: string) => readFileSync(file, 'utf8').match(new RegExp(`^${key}=(.*)$`, 'm'))![1].trim()
export const API = env('.env.localdb', 'VITE_SUPABASE_URL')
export const WEB = env('.env.localdb', 'VITE_WEB_URL')
export const PUBLISHABLE = env('.env.localdb', 'VITE_SUPABASE_PUBLISHABLE_KEY')
export const RESUME = 'Alex Example\nOffice manager, 8 years.'
const SERVICE = env('../web/.env.localdb', 'SUPABASE_SERVICE_KEY')
const admin = { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, 'Content-Type': 'application/json' }

export type Account = { id: string; email: string; password: string; session: AuthSession }
const made: Account[] = []

export async function account(tier: 'hosted_free' | 'hosted_pro' = 'hosted_free'): Promise<Account> {
  const email = `e2e-${Date.now()}-${randomBytes(2).toString('hex')}@example.test`
  const password = `pw-${randomBytes(9).toString('base64url')}`
  const user = await (await fetch(`${API}/auth/v1/admin/users`, { method: 'POST', headers: admin, body: JSON.stringify({ email, password, email_confirm: true }) })).json()
  if (tier !== 'hosted_free') await fetch(`${API}/rest/v1/users?id=eq.${user.id}`, { method: 'PATCH', headers: admin, body: JSON.stringify({ tier }) })
  const a = { id: user.id, email, password, session: await signIn({ email, password }) }
  made.push(a)
  return a
}

// A new session on every call, as signing in on another computer gets (#420).
export async function signIn(a: { email: string; password: string }): Promise<AuthSession> {
  return (await fetch(`${API}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: PUBLISHABLE, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: a.email, password: a.password }) })).json()
}

export async function deleteAccounts() {
  for (const a of made.splice(0)) await fetch(`${API}/auth/v1/admin/users/${a.id}`, { method: 'DELETE', headers: admin })
}

export async function settled(page: Page): Promise<string> {
  await page.waitForURL((u) => ['/', '/dashboard', '/dashboard/applications', '/auth'].includes(u.pathname), { timeout: 30_000 })
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(1000)
  return new URL(page.url()).pathname
}

// The cookie format belongs to @supabase/ssr and may change with it (#463).
export async function websiteEmail(ctx: BrowserContext): Promise<string | null> {
  const parts = (await ctx.cookies(WEB)).filter((c) => /^sb-.*-auth-token(\.\d+)?$/.test(c.name)).sort((a, b) => a.name.localeCompare(b.name))
  if (!parts.length) return null
  const raw = parts.map((c) => c.value).join('')
  const json = raw.startsWith('base64-') ? Buffer.from(raw.slice(7), 'base64url').toString('utf8') : decodeURIComponent(raw)
  return (JSON.parse(json) as { user?: { email?: string } }).user?.email ?? null
}

export async function openSiteFrom(ctx: BrowserContext, page: Page, link: RegExp): Promise<Page> {
  const [site] = await Promise.all([ctx.waitForEvent('page'), page.getByRole('link', { name: link }).first().click()])
  await site.setViewportSize({ width: 1280, height: 800 })
  return site
}

// Sealed like _shared/encrypt.ts, so a test can give the server a parse with lines the mock parse lacks (#608).
export async function cacheParse(userId: string, parsed: unknown, encryptionKey: string) {
  const key = await crypto.subtle.importKey('raw', Buffer.from(encryptionKey, 'hex'), 'AES-GCM', false, ['encrypt'])
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(parsed))))
  const res = await fetch(`${API}/rest/v1/resumes?user_id=eq.${userId}`, { method: 'PATCH', headers: admin, body: JSON.stringify({ structured_encrypted: Buffer.concat([iv, sealed]).toString('base64') }) })
  if (!res.ok) throw new Error(`parse cache failed: ${res.status} ${await res.text()}`)
}

export async function generationCount(userId: string): Promise<number> {
  const days: { count: number }[] = await (await fetch(`${API}/rest/v1/rate_limits?user_id=eq.${userId}&select=count`, { headers: admin })).json()
  return days.reduce((sum, d) => sum + d.count, 0)
}

export async function savedResumes(userId: string): Promise<string> {
  return (await fetch(`${API}/rest/v1/resumes?user_id=eq.${userId}&select=id,text_encrypted&order=id`, { headers: admin })).text()
}

type SavedJob = Record<string, unknown> & { id: string; title: string | null }
export async function savedJobs(userId: string): Promise<SavedJob[]> {
  return (await fetch(`${API}/rest/v1/job_applications?user_id=eq.${userId}&select=*&order=created_at`, { headers: admin })).json()
}

export async function addSavedJob(userId: string, job: { title: string; company: string; url: string }) {
  const res = await fetch(`${API}/rest/v1/job_applications`, { method: 'POST', headers: admin, body: JSON.stringify({ user_id: userId, ...job }) })
  if (!res.ok) throw new Error(`job not saved: ${res.status} ${await res.text()}`)
}

export async function uploadResume(a: Account, text: string) {
  const res = await fetch(`${API}/functions/v1/resume`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${a.session.access_token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, filename: 'resume.pdf', parse: true }),
  })
  if (!res.ok) throw new Error(`resume upload failed: ${res.status} ${await res.text()}`)
}
