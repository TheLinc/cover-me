// Proof for #462: which usage counts reach the mock PostHog when a letter is written, copied and downloaded.
// Usage, from extension/: tsx scripts/proof-462.ts --dist <built dist> --label before|after --out <dir> --mock http://127.0.0.1:<port>
// Needs the local stack and `supabase functions serve` with POSTHOG_HOST and ANTHROPIC_BASE_URL pointing at the mock.
import { randomBytes } from 'node:crypto'
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Page } from 'playwright'
import { generateFromPastedJob, launchExtension, seedHostedSession, seedOwnKey } from './e2e'

const arg = (k: string) => process.argv[process.argv.indexOf(`--${k}`) + 1]
const dist = arg('dist'), label = arg('label'), out = arg('out'), MOCK = arg('mock')
mkdirSync(out, { recursive: true })

const env = (file: string, key: string) => readFileSync(file, 'utf8').match(new RegExp(`^${key}=(.*)$`, 'm'))![1].trim()
const API = env('.env.localdb', 'VITE_SUPABASE_URL')
const PUBLISHABLE = env('.env.localdb', 'VITE_SUPABASE_PUBLISHABLE_KEY')
const SERVICE = env('../web/.env.localdb', 'SUPABASE_SERVICE_KEY')
const admin = { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, 'Content-Type': 'application/json' }
const RESUME = 'Alex Example\nalex@example.test\n\nEXPERIENCE\nOffice Manager, Northwind Dental, Jan 2018 - Present\n- Ran scheduling for 6 dentists\n- Cut supply costs 12%'
const JOB = { title: 'Office Manager', company: 'Contoso Clinic', description: 'Contoso Clinic is hiring an office manager to run scheduling, billing follow-up and supplies for a busy family practice with 4 doctors. You will own the front desk team of 3 and report to the practice owner.' }

type Event = { event: string; distinct_id: string; properties: Record<string, unknown> }
const events = async (): Promise<Event[]> => (await fetch(`${MOCK}/__mock/posthog`)).json()
const results: string[] = []
const check = (ok: boolean, what: string) => { results.push(`${ok ? 'PASS' : 'FAIL'} ${what}`); console.log(results[results.length - 1]) }

async function account(optedOut = false) {
  const email = `proof-${Date.now()}-${randomBytes(2).toString('hex')}@example.test`
  const password = `pw-${randomBytes(9).toString('base64url')}`
  const user = await (await fetch(`${API}/auth/v1/admin/users`, { method: 'POST', headers: admin, body: JSON.stringify({ email, password, email_confirm: true }) })).json()
  if (optedOut) await fetch(`${API}/rest/v1/users?id=eq.${user.id}`, { method: 'PATCH', headers: admin, body: JSON.stringify({ usage_counts_opted_out_at: new Date().toISOString() }) })
  const session = await (await fetch(`${API}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: PUBLISHABLE, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) })).json()
  await fetch(`${API}/functions/v1/resume`, { method: 'POST', headers: { apikey: PUBLISHABLE, Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ text: RESUME, filename: 'resume.pdf' }) })
  return { id: user.id as string, session }
}

const useCalls = (page: Page) => {
  const calls: string[] = []
  page.context().on('request', (r) => { if (r.url().includes('/functions/v1/applications?use=1')) calls.push(r.postData() ?? '') })
  return calls
}

async function copyAndDownload(popup: Page, shot: string) {
  await popup.getByRole('button', { name: 'Copy' }).click()
  await Promise.all([popup.waitForEvent('download'), popup.getByRole('button', { name: 'PDF' }).first().click()])
  await popup.waitForTimeout(3000)
  await popup.screenshot({ path: join(out, `${label}-${shot}.png`) })
}

async function hostedRun(optedOut: boolean) {
  const who = optedOut ? 'opted-out' : 'hosted'
  const acct = await account(optedOut)
  const { ctx, popupUrl } = await launchExtension({ dist, headless: true })
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'])
  const popup = await ctx.newPage()
  const calls = useCalls(popup)
  await popup.goto(popupUrl)
  await seedHostedSession(popup, acct.session, RESUME)
  await generateFromPastedJob(popup, JOB)
  await popup.getByRole('button', { name: 'Copy' }).waitFor({ timeout: 90_000 })
  await copyAndDownload(popup, `${who}-letter`)
  await ctx.close()
  const mine = (await events()).filter((e) => e.distinct_id === acct.id && ['letter_generated', 'output_used'].includes(e.event))
  const summary = mine.map((e) => `${e.event} ${JSON.stringify(Object.fromEntries(Object.entries(e.properties).filter(([k]) => !k.startsWith('$'))))}`)
  console.log(`${who} account PostHog events:\n  ${summary.join('\n  ') || '(none)'}\n${who} requests to applications?use=1: ${calls.length ? calls.join(', ') : '(none)'}`)
  return { mine, calls }
}

async function ownKeyRun() {
  const { ctx, popupUrl } = await launchExtension({ dist, headless: true })
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'])
  const popup = await ctx.newPage()
  const calls = useCalls(popup)
  await popup.goto(popupUrl)
  await seedOwnKey(popup, { provider: 'claude', apiKey: 'sk-ant-proof-not-a-real-key', resumeText: RESUME })
  await popup.evaluate((job) => chrome.storage.local.set({ history: [{ id: crypto.randomUUID(), job: { ...job, url: '' }, letter: 'Dear Contoso Clinic Team,\n\nA letter written with my own key.', createdAt: new Date().toISOString() }] }), JOB)
  await popup.reload()
  await popup.getByRole('button', { name: 'History' }).click()
  await popup.getByRole('button', { name: 'View' }).click()
  await copyAndDownload(popup, 'own-key-history')
  await ctx.close()
  console.log(`own-key requests to applications?use=1: ${calls.length ? calls.join(', ') : '(none)'}`)
  return calls
}

const hosted = await hostedRun(false)
const named = (n: string) => hosted.mine.filter((e) => e.event === n)
if (label === 'after') {
  check(named('letter_generated').length === 1 && named('letter_generated')[0].properties.hasContext === false, 'hosted letter sends one letter_generated with hasContext: false')
  const uses = named('output_used').map((e) => `${e.properties.kind}/${e.properties.action}`).sort()
  check(JSON.stringify(uses) === '["letter/copy","letter/pdf"]', `copy and PDF send output_used letter/copy and letter/pdf (got ${uses.join(', ')})`)
} else {
  check(hosted.mine.length === 0 && hosted.calls.length === 0, 'base sends no letter or output-use count')
}
const opted = await hostedRun(true)
check(opted.mine.length === 0, 'opted-out account: nothing reaches PostHog')
const ownKey = await ownKeyRun()
check(ownKey.length === 0, 'own key: the extension sends no use request')
process.exit(results.some((r) => r.startsWith('FAIL')) ? 1 : 0)
