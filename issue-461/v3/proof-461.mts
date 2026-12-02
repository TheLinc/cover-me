// Proof for #461: tailor a made-up resume in the popup, hosted and with an own
// key, against the local Supabase stack and the repo's mock Anthropic server
// (backend/tests/mock-anthropic.ts), with the same resume and posting.
// Run from extension/ of the branch, so tsx and playwright resolve:
//   PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS=1 node_modules/.bin/tsx proof-461.mts <version root> <before|after> <out dir> <hosted|own>
// <version root> holds the extension build (extension/dist, `vite build --mode localdb`) and the functions to serve.
import { spawn } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { Page } from 'playwright'

const [root, label, outArg, part] = process.argv.slice(2)
const after = label === 'after'
const outDir = resolve(outArg)
mkdirSync(outDir, { recursive: true })
const dist = join(resolve(root), 'extension', 'dist')
const branch = resolve('..')
const imp = (p: string) => import(pathToFileURL(join(branch, p)).href)
const EXPECTED = '3 bullets reworded\nSkills: 1 added\nSummary added for this job'

const freePort = () => new Promise<number>((ok) => { const s = createServer(); s.listen(0, () => { const { port } = s.address() as { port: number }; s.close(() => ok(port)) }) })
const MOCK_PORT = await freePort()
process.env.MOCK_ANTHROPIC_PORT = String(MOCK_PORT)
const lib = await imp('backend/scripts/lib.mjs')
const status = lib.localStatus()
Object.assign(process.env, { SUPABASE_API_URL: status.API_URL, SUPABASE_PUBLISHABLE_KEY: lib.publishableKey(status), SUPABASE_SERVICE_KEY: lib.serviceKey(status) })
const { startMockAnthropic } = await imp('backend/tests/mock-anthropic.ts')
const { createUser, uploadResume, JOB, RESUME_TEXT } = await imp('backend/tests/integration/helpers.ts')
const { launchExtension, seedHostedSession, seedOwnKey } = await imp('extension/scripts/e2e.ts')

let failed = 0
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed++ }

const tailor = async (page: Page) => {
  await page.getByRole('button', { name: /^(Wrong job\? Paste it|Paste a job description instead)$/ }).click()
  await page.getByPlaceholder('e.g. Senior Software Engineer').fill(JOB.title)
  await page.getByPlaceholder('e.g. Acme Corp (optional)').fill(JOB.company)
  await page.getByPlaceholder('Paste the full job description here…').fill(JOB.description)
  await page.getByRole('button', { name: 'Tailor Resume to Job' }).click()
  await page.getByRole('button', { name: 'Tailor another' }).waitFor({ timeout: 90_000 })
    .catch(async (e) => { await page.screenshot({ path: `${outDir}/${label}-${part}-fail.png`, fullPage: true }); throw e })
  await page.waitForTimeout(2500)
}
const openCard = async (page: Page) => {
  const head = page.locator('.what-changed:not([open]) > .wc-head').first()
  if (await head.count()) { await head.click(); await page.waitForTimeout(300) }
}
const listText = async (page: Page) => (await openCard(page), await page.locator('.what-changed').count()) ? (await page.locator('.what-changed').first().locator('.wc-label').allInnerTexts()).map((t) => t.trim()).join('\n') : null
const show = async (page: Page, sel: string) => {
  const target = (await page.locator(sel).count()) ? page.locator(sel).last() : page.locator('.ats-result, .artifact-meta').last()
  await target.evaluate((el) => el.scrollIntoView({ block: 'center' }), undefined, { timeout: 5_000 }).catch(() => {})
  await page.waitForTimeout(300)
}

const mock = await startMockAnthropic(MOCK_PORT)
const cleanup: Array<() => void> = [() => mock.close()]
try {
  if (part === 'hosted') {
    const backend = join(resolve(root), 'backend')
    const envFile = join(backend, 'supabase', 'functions', '.env.proof')
    // The env scripts/test-functions.mjs serves with, all third parties pointed at the mock.
    writeFileSync(envFile, [
      `SERVICE_KEY=${lib.serviceKey(status)}`, `ENCRYPTION_KEY=${'ab'.repeat(32)}`, `EMAIL_TOKEN_SECRET=${'cd'.repeat(32)}`,
      'ANTHROPIC_API_KEY=mock-key', 'ANTHROPIC_CHECKER_API_KEY=mock-checker-key', `ANTHROPIC_BASE_URL=http://host.docker.internal:${MOCK_PORT}`,
      'TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA', `TURNSTILE_VERIFY_URL=http://host.docker.internal:${MOCK_PORT}/turnstile/v0/siteverify`, 'TURNSTILE_HOSTNAMES=localhost',
      'DEBUG_MODE=false', 'STRIPE_SECRET_KEY=sk_test_mock', 'STRIPE_PRO_PRICE_ID=price_mock_pro', 'STRIPE_PRO_QUARTERLY_PRICE_ID=price_mock_pro_quarterly',
      'STRIPE_FIRST_MONTH_COUPON_ID=coupon_mock_first_month', `STRIPE_API_BASE=http://host.docker.internal:${MOCK_PORT}`, 'SITE_URL=http://localhost:3000',
      `NUDGE_SECRET=${'ef'.repeat(32)}`, 'NUDGE_ENABLED=true', 'RESEND_API_KEY=re_mock', `RESEND_API_BASE=http://host.docker.internal:${MOCK_PORT}`,
      'POSTHOG_KEY=phc_mock', `POSTHOG_HOST=http://host.docker.internal:${MOCK_PORT}`, 'POSTHOG_SITE_SURVEY_ID=survey_mock',
    ].join('\n') + '\n')
    const serve = spawn(process.execPath, [join(branch, 'backend/node_modules/supabase/dist/supabase.js'), 'functions', 'serve', '--env-file', envFile], { cwd: backend, stdio: 'ignore' })
    cleanup.push(() => lib.killTree(serve), () => rmSync(envFile, { force: true }))
    for (const name of ['resume', 'tailor', 'applications']) {
      for (let i = 0; ; i++) {
        const res = await fetch(`${status.API_URL}/functions/v1/${name}`, { method: 'POST', headers: { Authorization: 'Bearer x', apikey: lib.publishableKey(status) } }).catch(() => null)
        if (res?.status === 401 && (await res.text()).includes('Invalid token')) break
        if (i > 120) throw new Error(`${name} did not start`)
        await new Promise((r) => setTimeout(r, 1000))
      }
    }

    // A Pro account, so History reads the copy the server saved.
    const user = await createUser('hosted_pro')
    await uploadResume(user)
    const signIn = await fetch(`${status.API_URL}/auth/v1/token?grant_type=password`, {
      method: 'POST', headers: { apikey: lib.publishableKey(status), 'content-type': 'application/json' },
      body: JSON.stringify({ email: user.email, password: 'password123' }),
    }).then((r) => r.json())
    const session = { access_token: signIn.access_token, refresh_token: signIn.refresh_token, expires_at: signIn.expires_at, user: { id: user.id, email: user.email } }

    const { ctx, popupUrl } = await launchExtension({ dist, headless: true })
    cleanup.push(() => void ctx.close())
    const page = await ctx.newPage()
    await page.goto(popupUrl)
    await page.bringToFront()
    await seedHostedSession(page, session, RESUME_TEXT)
    await tailor(page)
    await show(page, '.what-changed')
    await page.screenshot({ path: `${outDir}/${label}-1-hosted-result.png` })
    if (after) check((await page.locator('.what-changed:not([open]) .wc-pill').innerText()) === '5 changes', 'closed, the card is one line: "What changed", "5 changes"')
    const hostedList = await listText(page)
    console.log('hosted list:', JSON.stringify(hostedList))
    check(after ? hostedList === EXPECTED : hostedList === null, after ? 'opened, it lists each kind of change' : 'no change list on master')
    if (after) {
      await page.locator('.wc-summary', { hasText: 'bullets reworded' }).click()
      await page.waitForTimeout(400)
      check((await page.locator('.wc-bullets li').count()) === 3, 'three reworded bullets, each with its original')
      check((await page.locator('.wc-was').first().innerText()) === 'Was: Built billing export pipeline', 'first bullet shows its original wording')
      await show(page, '.wc-bullets li')
      await page.screenshot({ path: `${outDir}/${label}-2-expanded.png` })
    }

    // Only the account's saved copy, so this shows the server stored the list.
    await page.evaluate(() => chrome.storage.local.set({ tailoredHistory: [] }))
    await page.getByRole('button', { name: 'History' }).click()
    await page.getByText('1 job', { exact: true }).waitFor({ timeout: 20_000 })
    await page.waitForTimeout(3000)
    await page.getByRole('button', { name: 'View' }).first().click()
    await page.locator('.artifact .artifact-meta', { hasText: 'Job match' }).first().waitFor({ timeout: 20_000 })
    let historyList = await listText(page)
    for (let i = 0; i < 40 && after && historyList !== EXPECTED; i++) {
      await page.waitForTimeout(500)
      historyList = await listText(page)
    }
    if (!after) await page.waitForTimeout(3000)
    await page.screenshot({ path: `${outDir}/${label}-3-history-raw.png`, fullPage: true })
    console.log('history list:', JSON.stringify(historyList))
    check(after ? historyList === EXPECTED : historyList === null, after ? 'History entry shows the same list' : 'no change list in History on master')
    await show(page, '.what-changed')
    await page.screenshot({ path: `${outDir}/${label}-3-history.png` })
  }

  if (part === 'own') {
    // The worker's Anthropic calls go to the same mock. It answers checks as
    // plain JSON and every other streamed call with the tailor delta, and the
    // own-key parse streams where the hosted one doesn't, so a streamed parse
    // goes to it unstreamed, and plain JSON comes back as SSE.
    const { ctx, popupUrl } = await launchExtension({ dist, headless: true })
    cleanup.push(() => void ctx.close())
    await ctx.route('https://api.anthropic.com/**', async (route) => {
      const sent = JSON.parse(route.request().postData() ?? '{}')
      const body = JSON.stringify(String(sent.model).includes('haiku') ? { ...sent, stream: false } : sent)
      const res = await fetch(`http://127.0.0.1:${MOCK_PORT}/v1/messages`, { method: 'POST', headers: { 'content-type': 'application/json' }, body })
      const text = await res.text()
      if (!sent.stream || !(res.headers.get('content-type') ?? '').includes('json')) {
        return route.fulfill({ status: res.status, contentType: res.headers.get('content-type') ?? 'application/json', body: text })
      }
      const msg = JSON.parse(text) as { content: Array<{ text: string }> }
      const events = [
        { type: 'message_start', message: { id: 'msg_mock', type: 'message', role: 'assistant', content: [] } },
        { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } },
        { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: msg.content[0].text } },
        { type: 'content_block_stop', index: 0 },
        { type: 'message_stop' },
      ]
      return route.fulfill({ status: 200, contentType: 'text/event-stream', body: events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join('') })
    })
    const page = await ctx.newPage()
    await page.goto(popupUrl)
    await page.bringToFront()
    await seedOwnKey(page, { provider: 'claude', apiKey: 'sk-ant-proof-not-a-real-key', resumeText: RESUME_TEXT })
    await tailor(page)
    const ownList = await listText(page)
    console.log('own-key list:', JSON.stringify(ownList))
    check(after ? ownList === EXPECTED : ownList === null, after ? 'own-key tailor lists the same as hosted' : 'no change list with an own key on master')
    await show(page, '.what-changed')
    await page.screenshot({ path: `${outDir}/${label}-4-own-key-result.png` })
  }
} finally {
  cleanup.reverse().forEach((f) => f())
}
console.log(failed ? `${failed} check(s) failed` : 'all checks passed')
process.exit(failed ? 1 : 0)
