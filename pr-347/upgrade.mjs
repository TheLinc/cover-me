// End-to-end upgrade test: the released 1.10.0 build makes the data through its own
// screens, then this branch's build replaces it in the same folder and profile as
// version 1.11.0, the way a Chrome Web Store update lands.
// usage: node upgrade.mjs <old dist> <new dist> <out dir> <pdf|word>
// AI requests from the service worker are answered here with a 401 (no real API call),
// which also shows which key the extension sent.
process.env.PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS = '1'
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
const require = createRequire('F:/worktrees/cover-me/t3-a606f34c-827d99b7c42a5b84/extension/package.json')
const { chromium } = require('playwright')

const [OLD, NEW, out, kind] = process.argv.slice(2)
const FIXTURE = kind === 'word'
  ? 'F:/worktrees/cover-me/t3-a606f34c-827d99b7c42a5b84/web/public/guides/tailor-resume-in-word/Alex_Rivera_Resume.docx'
  : 'F:/worktrees/cover-me/t3-a606f34c-827d99b7c42a5b84/web/public/guides/ats-friendly-resume-format/files/single-column.pdf'
const KEY = 'sk-ant-api03-UPGRADE-TEST-NOT-A-REAL-KEY'
const dir = resolve(out, kind)
const EXT = join(dir, 'ext')
const profile = join(dir, 'profile')
rmSync(dir, { recursive: true, force: true })
mkdirSync(dir, { recursive: true })
cpSync(OLD, EXT, { recursive: true })

const fails = []
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} [${kind}] ${name}${detail ? ' — ' + detail : ''}`); if (!ok) fails.push(name) }
const errors = []
const sentKeys = []

async function launch(phase) {
  const ctx = await chromium.launchPersistentContext(profile, {
    channel: 'chromium', headless: true,
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
    viewport: { width: 380, height: 560 },
  })
  for (const host of ['https://api.anthropic.com/**', 'https://api.openai.com/**']) {
    await ctx.route(host, (route) => {
      sentKeys.push(route.request().headers()['x-api-key'] ?? route.request().headers().authorization)
      return route.fulfill({ status: 401, json: { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } } })
    })
  }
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
const shot = (p, name) => p.screenshot({ path: join(out, `${kind}-${name}.png`) })

// ── 1.10.0: make the data the way a user would ────────────────────────────
{
  const { ctx, p } = await launch('1.10.0')
  check('old build is 1.10.0', (await p.evaluate(() => chrome.runtime.getManifest().version)) === '1.10.0')
  await tab(p, 'Settings'); await p.waitForTimeout(500)
  await p.getByRole('button', { name: 'I have an API key →' }).click(); await p.waitForTimeout(400)
  await p.getByPlaceholder('sk-ant-api03-…').fill(KEY)
  await p.getByRole('button', { name: 'Save Settings' }).click()
  await p.getByText('Saved').waitFor({ timeout: 5000 })
  const readBox = p.getByRole('checkbox', { name: /Send the job page/ })
  if (await readBox.count()) await readBox.check()
  await tab(p, 'Resume'); await p.waitForTimeout(500)
  await p.locator('input[type=file]').setInputFiles(FIXTURE)
  await waitStore(p, 'resume', (v) => !!v?.text, 30000)
  await p.waitForTimeout(1500)
  await tab(p, 'Generate'); await p.waitForTimeout(500)
  await p.getByText('Candidate context').click()
  await p.locator('textarea').first().fill('Referred by Jane Chen. Open to relocating to Toronto.')
  const compact = p.getByRole('checkbox', { name: 'Compact to one page' })
  if (await compact.count()) await compact.check()
  await p.waitForTimeout(800)

  // Letters and tailored resumes need a real AI run, so these are written in 1.10.0's shape.
  const now = Date.now(), iso = (ms) => new Date(ms).toISOString()
  const { resume } = await store(p, 'resume')
  const job = (t, c, i) => ({ title: t, company: c, description: 'Build services in Go and TypeScript. '.repeat(10), url: `https://jobs.${c.toLowerCase().replace(/ /g, '')}.example/${i}` })
  const tailored = (score) => ({ name: 'Alex Rivera', phone: '', email: 'alex@example.com', website: '', summary: 'Engineer with six years of Go.', experience: [{ title: 'Backend Developer', company: 'Acme', dates: '2020 to now', bullets: ['Built payment services'] }], education: [], atsScore: score, atsScoreBefore: score - 12, atsGaps: ['Kubernetes', 'GraphQL'], ...(resume.design ? { sourceHash: resume.design.hash } : {}) })
  const history = [
    { id: 'l1', job: job('Software Engineer', 'Northwind Labs', 1), letter: 'Dear Northwind team,\n\nI build payment services.', createdAt: iso(now - 86400_000) },
    { id: 'l2', job: job('Platform Engineer', 'Contoso', 2), letter: 'Dear Contoso team,\n\nHello.', createdAt: iso(now - 3 * 86400_000) },
    { id: 'l3', job: job('Data Engineer', 'Fabrikam', 3), letter: 'Dear Fabrikam team,\n\nHello.', createdAt: iso(now - 5 * 86400_000) },
  ]
  const tailoredHistory = [
    { id: 't1', job: job('Software Engineer', 'Northwind Labs', 1), resume: tailored(74), createdAt: iso(now - 86400_000) },
    { id: 't2', job: job('Frontend Developer', 'Tailspin Toys', 4), resume: tailored(68), createdAt: iso(now - 6 * 86400_000) },
  ]
  const { generatePage } = await store(p, 'generatePage')
  await p.evaluate((s) => chrome.storage.local.set(s), {
    history, tailoredHistory, generationCount: { count: 5, firstAt: iso(now - 10 * 86400_000) },
    generatePage: { ...generatePage, tailorState: 'done', tailoredResume: tailoredHistory[0].resume, tailoredJob: tailoredHistory[0].job, tailoredEntryId: 't1', activeResultTab: 'resume' },
  })
  await tab(p, 'Resume'); await p.waitForTimeout(800); await shot(p, '1-old-resume')
  await tab(p, 'History'); await p.waitForTimeout(800); await shot(p, '2-old-history')
  await p.evaluate(() => chrome.storage.local.set({ activePage: 'generate' }))
  const before = await store(p, null)
  writeFileSync(join(out, `${kind}-storage-1.10.0.json`), JSON.stringify(before, (k, v) => (k === 'data' ? `<${v.length} chars>` : v), 2))
  await ctx.close()
}

// ── Swap in the new build as 1.11.0 ────────────────────────────────────────
rmSync(EXT, { recursive: true, force: true })
cpSync(NEW, EXT, { recursive: true })
const manifest = JSON.parse(readFileSync(join(EXT, 'manifest.json'), 'utf8'))
manifest.version = '1.11.0'
writeFileSync(join(EXT, 'manifest.json'), JSON.stringify(manifest, null, 2))
// Chrome keeps an unpacked extension's old worker script at the same path.
rmSync(join(profile, 'Default', 'Service Worker'), { recursive: true, force: true })

// ── New build: everything from 1.10.0 still works ─────────────────────────
{
  const { ctx, p, id } = await launch('new')
  check('new build runs as 1.11.0', (await p.evaluate(() => chrome.runtime.getManifest().version)) === '1.11.0')
  await p.waitForTimeout(2500)
  const s = await store(p, null)
  writeFileSync(join(out, `${kind}-storage-1.11.0.json`), JSON.stringify(s, (k, v) => (k === 'data' ? `<${v.length} chars>` : v), 2))

  check('own key kept (encrypted, not plain text)', !!s.settings?.apiKey && s.settings.mode === 'byok' && !String(s.settings.apiKey).includes(KEY))
  check('page reading choice kept', s.pageReadAgreed === true)
  check('About you text kept', s.candidateContext === 'Referred by Jane Chen. Open to relocating to Toronto.')
  check('history kept', s.history?.length === 3 && s.tailoredHistory?.length === 2)

  // The tailored result 1.10.0 left open restores.
  await shot(p, '3-new-result')
  check('old tailored result restores with its score', (await p.locator('.score-ring').count()) > 0 && (await p.getByText('Up from 62 before tailoring.').count()) === 1)

  if (kind === 'word') {
    const r = s.resume
    check('Word resume read again with the new reader', r.readerVersion === 2 && r.file?.type === 'docx', JSON.stringify({ readerVersion: r.readerVersion, file: r.file }))
    check('its file is stored under the new id', !!s[`designFile:${r.file?.id}`])
    const oldHash = JSON.parse(readFileSync(join(out, `${kind}-storage-1.10.0.json`), 'utf8')).resume.design.hash
    check('the old file stays while a tailored resume points at it', !!s[`designFile:${oldHash}`])
    check('no re-upload notice or dot for a stored file', (await p.locator('.nav-dot').count()) === 0)
  } else {
    check('PDF resume from 1.10.0 kept as is', s.resume?.filename === 'single-column.pdf' && !s.resume.file && !s.resume.readerVersion)
    check('Resume tab dot shows for the re-upload notice', (await p.locator('.nav-dot').count()) === 1)
  }

  await tab(p, 'Resume'); await p.waitForTimeout(1000)
  await shot(p, '4-new-resume')
  check('Resume tab shows the resume', (await p.getByText(kind === 'word' ? 'Alex_Rivera_Resume.docx' : 'single-column.pdf').count()) > 0)
  check('no old Word design notice', (await p.getByText('tailor inside your own Word design').count()) === 0)
  if (kind === 'pdf') {
    check('re-upload notice shows', (await p.getByText('Re-upload your resume').count()) === 1)
    check('dot gone once the tab is opened', (await p.locator('.nav-dot').count()) === 0)
    await p.locator('input[type=file]').setInputFiles(FIXTURE)
    await waitStore(p, 'resume', (v) => !!v?.file, 30000)
    await p.waitForTimeout(1500)
    const r = (await store(p, 'resume')).resume
    check('uploading again stores the file and the reader version', r.file?.type === 'pdf' && r.readerVersion === 2 && !!(await store(p, `designFile:${r.file.id}`))[`designFile:${r.file.id}`])
    check('re-upload notice gone after uploading', (await p.getByText('Re-upload your resume').count()) === 0)
    await shot(p, '5-new-resume-uploaded')
  }

  await tab(p, 'History'); await p.waitForTimeout(1000)
  await shot(p, '6-new-history')
  check('History lists all five', (await p.locator('.job-card').count()) === 4, `${await p.locator('.job-card').count()} cards (Northwind's letter and resume share one)`)
  await p.locator('.job-card').filter({ hasText: 'Contoso' }).getByRole('button', { name: 'View' }).click()
  await p.waitForTimeout(500)
  check('View shows the old letter', (await p.getByText('Dear Contoso team,').count()) > 0)
  const fab = p.locator('.job-card').filter({ hasText: 'Fabrikam' })
  await fab.getByRole('button', { name: 'Delete' }).click()
  await p.getByRole('button', { name: 'Undo' }).click(); await p.waitForTimeout(400)
  check('Undo keeps the old letter', (await store(p, 'history')).history.length === 3)
  await p.locator('.job-card').filter({ hasText: 'Fabrikam' }).getByRole('button', { name: 'Delete' }).click()
  await p.waitForTimeout(6000)
  check('Delete removes the old letter after the undo window', (await store(p, 'history')).history.length === 2)

  await tab(p, 'Settings'); await p.waitForTimeout(800)
  await shot(p, '7-new-settings')
  check('Settings shows the saved key', (await p.locator('input[type=password], input[type=text]').first().inputValue()).length > 0)

  // The editor tab opens a tailored resume saved by 1.10.0.
  const ed = await ctx.newPage()
  ed.on('pageerror', (e) => errors.push(`editor: ${e.message}`))
  await ed.goto(`chrome-extension://${id}/src/editor/index.html?id=t2`)
  await ed.waitForTimeout(2500)
  check('editor opens a 1.10.0 tailored resume', await ed.locator('input').evaluateAll((els) => els.some((e) => e.value === 'Alex Rivera')))
  await ed.screenshot({ path: join(out, `${kind}-9-new-editor.png`) })
  await ed.close()

  // A new run decrypts the key saved by 1.10.0 and reaches the AI call.
  await tab(p, 'Generate'); await p.waitForTimeout(800)
  await p.getByRole('button', { name: 'New' }).click(); await p.waitForTimeout(800)
  const paste = p.getByRole('button', { name: /Paste a job description instead|Wrong job\? Paste it/ })
  await paste.first().click(); await p.waitForTimeout(400)
  await p.getByPlaceholder('e.g. Senior Software Engineer').fill('Backend Engineer')
  await p.getByPlaceholder('Paste the full job description here…').fill('Build services in Go and TypeScript. '.repeat(20))
  await p.getByRole('button', { name: /Tailor Resume/ }).first().click()
  await p.waitForTimeout(6000)
  await shot(p, '8-new-run')
  check('the run sends the key 1.10.0 saved', sentKeys.includes(KEY), `${sentKeys.length} AI request(s)`)
  check('a rejected key shows an error, not a crash', (await p.locator('.error-box, [role=alert]').count()) > 0)

  check('no page errors', errors.length === 0, errors.join(' | '))
  await ctx.close()
}
console.log(fails.length ? `[${kind}] ${fails.length} FAILED: ${fails.join('; ')}` : `[${kind}] all checks passed`)
process.exit(fails.length ? 1 : 0)
