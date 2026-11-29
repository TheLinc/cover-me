// Hosted (Pro) upgrade test on a private local Supabase stack (project cover-me-347, port 55921),
// with the backend tests' mock Anthropic server behind the Edge Functions. 1.10.0 signs up,
// uploads a Word resume, writes a letter and tailors a resume through the real functions; then
// this branch's build replaces it in the same folder and profile as 1.11.0.
// usage: node hosted.mjs <old dist> <new dist> <out dir>
process.env.PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS = '1'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
const require = createRequire('F:/worktrees/cover-me/t3-a606f34c-827d99b7c42a5b84/extension/package.json')
const { chromium } = require('playwright')

const [OLD, NEW, out] = process.argv.slice(2)
const DOCX = 'F:/worktrees/cover-me/t3-a606f34c-827d99b7c42a5b84/web/public/guides/tailor-resume-in-word/Alex_Rivera_Resume.docx'
const EMAIL = `upgrade347-${Date.now()}@example.com`
const PASSWORD = 'upgrade-test-password'
const dir = resolve(out, 'hosted')
const EXT = join(dir, 'ext'), profile = join(dir, 'profile')
rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true })
cpSync(OLD, EXT, { recursive: true })

const sql = (q) => execFileSync('docker', ['exec', 'supabase_db_cover-me-347', 'psql', '-U', 'postgres', '-At', '-c', q], { encoding: 'utf8' }).trim()
const uid = () => sql(`select id from auth.users where email = '${EMAIL}'`)
const counts = () => {
  const u = uid()
  const [apps, letters, tailored] = sql(`select (select count(*) from job_applications where user_id = '${u}'), (select count(*) from cover_letters where user_id = '${u}'), (select count(*) from tailored_resumes where user_id = '${u}')`).split('|').map(Number)
  const resume = sql(`select coalesce(filename, '') || '|' || coalesce(reader_version::text, '') || '|' || coalesce(design_hash, '') from resumes where user_id = '${u}'`)
  return { apps, letters, tailored, resume }
}

const fails = [], errors = []
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} [hosted] ${name}${detail ? ' — ' + detail : ''}`); if (!ok) fails.push(name) }

async function launch(phase) {
  const ctx = await chromium.launchPersistentContext(profile, {
    channel: 'chromium', headless: true,
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
    viewport: { width: 380, height: 560 },
  })
  // Only the local stack is allowed; anything else (a real AI API, analytics) is refused.
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, (route) => route.abort())
  let [sw] = ctx.serviceWorkers()
  if (!sw) sw = await ctx.waitForEvent('serviceworker')
  const id = new URL(sw.url()).host
  await new Promise((r) => setTimeout(r, 1500))
  const p = await ctx.newPage()
  p.on('pageerror', (e) => errors.push(`${phase}: ${e.message}`))
  await p.goto(`chrome-extension://${id}/src/popup/index.html`)
  for (const o of ctx.pages()) if (o !== p) await o.close().catch(() => {})
  await p.waitForTimeout(1500)
  return { ctx, p, id }
}
const store = (p, keys) => p.evaluate((k) => chrome.storage.local.get(k), keys)
async function waitStore(p, key, test, ms = 60000) {
  const end = Date.now() + ms
  for (;;) {
    const v = (await store(p, key))[key]
    if (test(v)) return v
    if (Date.now() > end) throw new Error('timed out waiting for ' + key)
    await new Promise((r) => setTimeout(r, 500))
  }
}
const tab = (p, name) => p.locator('nav button, .nav button, .nav-item').filter({ hasText: name }).first().click()
const shot = (p, name) => p.screenshot({ path: join(out, `hosted-${name}.png`) })
async function waitDb(test, ms = 90000) {
  const end = Date.now() + ms
  for (;;) {
    const c = counts()
    if (test(c)) return c
    if (Date.now() > end) throw new Error('timed out waiting for the account: ' + JSON.stringify(c))
    await new Promise((r) => setTimeout(r, 1000))
  }
}
// Back to the form from a result, and the same job pasted again, so both land on one application.
async function tailorSameJob(p, title, company) {
  await p.getByRole('button', { name: 'New' }).first().click(); await p.waitForTimeout(800)
  const field = p.getByPlaceholder('e.g. Senior Software Engineer')
  if (!(await field.isVisible().catch(() => false))) await p.getByText(/Paste it manually|Paste a job description instead/).first().click()
  await field.fill(title)
  await p.getByPlaceholder('e.g. Acme Corp (optional)').fill(company)
  await p.getByPlaceholder('Paste the full job description here…').fill(jd)
  await p.getByRole('button', { name: /Tailor Resume/ }).first().click()
}
const jd = 'Initech is hiring a backend engineer to build data pipelines in TypeScript and Postgres. '.repeat(8)

// ── 1.10.0 ────────────────────────────────────────────────────────────────
{
  const { ctx, p } = await launch('1.10.0')
  await tab(p, 'Settings'); await p.waitForTimeout(500)
  await p.getByRole('button', { name: 'Create one free →' }).click()
  await p.getByPlaceholder('you@example.com').fill(EMAIL)
  await p.getByPlaceholder('At least 6 characters').fill(PASSWORD)
  await p.getByRole('button', { name: 'Create Free Account' }).click()
  await p.waitForTimeout(2500)
  check('1.10.0 sign-up created the account', !!uid())
  sql(`update auth.users set email_confirmed_at = now() where email = '${EMAIL}'`)
  sql(`update public.users set tier = 'hosted_pro' where id = '${uid()}'`)
  await p.reload(); await p.waitForTimeout(1500)
  await tab(p, 'Settings'); await p.waitForTimeout(500)
  if (await p.getByRole('button', { name: 'Sign In' }).count()) {
    await p.getByPlaceholder('you@example.com').fill(EMAIL)
    await p.getByPlaceholder('••••••••').fill(PASSWORD)
    await p.getByRole('button', { name: 'Sign In' }).click()
  }
  await waitStore(p, 'session', (v) => !!v?.access_token, 15000)
  check('1.10.0 signed in', true)

  await tab(p, 'Resume'); await p.waitForTimeout(500)
  await p.locator('input[type=file]').setInputFiles(DOCX)
  await waitStore(p, 'resume', (v) => !!v?.text, 30000)
  await p.waitForTimeout(6000)

  await tab(p, 'Generate'); await p.waitForTimeout(800)
  await p.getByText("Can't detect the posting? Paste it manually →").click()
  await p.getByPlaceholder('e.g. Senior Software Engineer').fill('Backend Engineer')
  await p.getByPlaceholder('e.g. Acme Corp (optional)').fill('Initech')
  await p.getByPlaceholder('Paste the full job description here…').fill(jd)
  await p.getByRole('button', { name: /Generate Cover Letter/ }).click()
  await p.getByText('Dear Acme Team').first().waitFor({ timeout: 60000 })
  await tailorSameJob(p, 'Backend Engineer', 'Initech')
  await waitDb((c) => c.tailored >= 1)
  await p.locator('.score-ring').first().waitFor({ timeout: 60000 })
  await p.waitForTimeout(4000)
  await shot(p, '1-old-result')
  const c = counts()
  check('1.10.0 saved the letter, the tailored resume and the resume to the account', c.apps === 1 && c.letters === 1 && c.tailored === 1 && c.resume.startsWith('Alex_Rivera_Resume.docx'), JSON.stringify(c))
  writeFileSync(join(out, 'hosted-db-1.10.0.json'), JSON.stringify(c))
  await tab(p, 'History'); await p.waitForTimeout(2500); await shot(p, '2-old-history')
  await p.evaluate(() => chrome.storage.local.set({ activePage: 'history' }))
  await ctx.close()
}

// ── Swap in the new build as 1.11.0 ────────────────────────────────────────
rmSync(EXT, { recursive: true, force: true })
cpSync(NEW, EXT, { recursive: true })
const manifest = JSON.parse(readFileSync(join(EXT, 'manifest.json'), 'utf8'))
manifest.version = '1.11.0'
writeFileSync(join(EXT, 'manifest.json'), JSON.stringify(manifest, null, 2))
rmSync(join(profile, 'Default', 'Service Worker'), { recursive: true, force: true })

// ── New build ─────────────────────────────────────────────────────────────
{
  const { ctx, p, id } = await launch('new')
  check('new build runs as 1.11.0', (await p.evaluate(() => chrome.runtime.getManifest().version)) === '1.11.0')
  await p.waitForTimeout(4000)
  const s = await store(p, ['session', 'resume', 'cachedTier'])
  check('still signed in', s.session?.user?.email === EMAIL)
  check('resume read again with the new reader', s.resume?.readerVersion === 2 && s.resume?.file?.type === 'docx', JSON.stringify({ readerVersion: s.resume?.readerVersion, file: s.resume?.file?.type }))
  const after = counts()
  check('the account records the new reader version, same file', after.resume.split('|')[1] === '2' && after.resume.startsWith('Alex_Rivera_Resume.docx'), after.resume)

  await shot(p, '3-new-history')
  check('Pro view: Dashboard button', (await p.getByText('Dashboard ↗').count()) === 1)
  check('History shows the account application', (await p.locator('.job-card').filter({ hasText: 'Backend Engineer' }).count()) === 1)
  check('no Sync button (nothing only in this browser)', (await p.getByRole('button', { name: /^Sync/ }).count()) === 0)
  await p.locator('.job-card').filter({ hasText: 'Backend Engineer' }).getByRole('button', { name: 'View' }).click()
  await p.waitForTimeout(800)
  check('View shows the letter from the account', (await p.getByText('Dear Acme Team').count()) > 0)

  // A new letter and tailored resume with the new build, through the same functions.
  await tab(p, 'Generate'); await p.waitForTimeout(1200)
  if (await p.getByRole('button', { name: 'New' }).count()) { await p.getByRole('button', { name: 'New' }).first().click(); await p.waitForTimeout(800) }
  await shot(p, '3b-new-generate')
  if (!(await p.getByPlaceholder('e.g. Senior Software Engineer').isVisible().catch(() => false))) await p.getByRole('button', { name: /Paste a job description instead|Wrong job\? Paste it/ }).first().click()
  await p.getByPlaceholder('e.g. Senior Software Engineer').fill('Data Engineer')
  await p.getByPlaceholder('e.g. Acme Corp (optional)').fill('Globex')
  await p.getByPlaceholder('Paste the full job description here…').fill(jd)
  await p.getByRole('button', { name: /Generate Cover Letter/ }).click()
  await p.getByText('Dear Acme Team').first().waitFor({ timeout: 60000 })
  await p.waitForTimeout(3000)
  await shot(p, '4-new-letter')
  await tailorSameJob(p, 'Data Engineer', 'Globex')
  await waitDb((c) => c.tailored >= 2)
  await p.locator('.score-ring').first().waitFor({ timeout: 60000 })
  await p.waitForTimeout(4000)
  await shot(p, '5-new-tailored')
  const c2 = counts()
  check('new build saves its letter and tailored resume to the account', c2.apps === 2 && c2.letters === 2 && c2.tailored === 2, JSON.stringify(c2))

  // Delete the 1.10.0 application from the account, with the undo window.
  await tab(p, 'History'); await p.waitForTimeout(2500)
  const old = p.locator('.job-card').filter({ hasText: 'Backend Engineer' })
  await old.getByRole('button', { name: 'Delete' }).click()
  await p.waitForTimeout(6500)
  const c3 = counts()
  check('Delete removes the 1.10.0 application from the account', c3.apps === 1 && c3.letters === 1 && c3.tailored === 1, JSON.stringify(c3))
  await shot(p, '6-new-history-after-delete')

  const tailoredId = sql(`select id from tailored_resumes where user_id = '${uid()}' limit 1`)
  const ed = await ctx.newPage()
  ed.on('pageerror', (e) => errors.push(`editor: ${e.message}`))
  await ed.goto(`chrome-extension://${id}/src/editor/index.html?id=${tailoredId}`)
  await ed.waitForTimeout(3000)
  check('editor opens a tailored resume', (await ed.locator('input').count()) > 3)
  await ed.close()

  check('no page errors', errors.length === 0, errors.join(' | '))
  await ctx.close()
}
console.log(fails.length ? `[hosted] ${fails.length} FAILED: ${fails.join('; ')}` : '[hosted] all checks passed')
process.exit(fails.length ? 1 : 0)
