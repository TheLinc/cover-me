// Run from extension/: npx tsx <this file> <dist> <outDir> <filesDir>
// Full #460 walkthrough against the local stack: real sign-up, Mailpit confirm,
// sign-in, Word and PDF uploads, a real letter and a real tailor, then own-key setup.
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { BrowserContext, Page } from 'playwright'

const [dist, out, files] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const e2e = await import(pathToFileURL(resolve('scripts/e2e.ts')).href)
const MAILPIT = 'http://127.0.0.1:54324'
const email = `walkthrough-460-${Date.now()}@example.test`
const password = 'walkthrough-460-pass'
const job = {
  title: 'Office Administrator',
  company: 'Northfield Family Clinic',
  description: `Northfield Family Clinic is hiring a full-time Office Administrator for our busy family practice.

What you'll do:
- Manage scheduling for 5 physicians and a nurse practitioner
- Handle patient check-in, phones and email
- Process OHIP and private insurance billing and follow up on rejected claims
- Order and track medical and office supplies
- Train and support front desk staff

What we're looking for:
- 3+ years of office administration in a healthcare setting
- Experience with an electronic medical records system (Accuro or similar)
- Medical billing experience, including OHIP
- Strong organization and communication skills`,
}

const failures: string[] = []
const check = (ok: boolean, what: string) => { if (!ok) failures.push(what); console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`) }
const log = (m: string) => console.log(`--  ${m}`)
let n = 0
const shot = (p: Page, name: string, full = true) => p.screenshot({ path: `${out}/${String(++n).padStart(2, '0')}-${name}.png`, fullPage: full })

async function welcomeTab(ctx: BrowserContext, popupUrl: string): Promise<Page> {
  const url = popupUrl.replace('popup/index.html', 'welcome/index.html')
  const deadline = Date.now() + 10000
  while (Date.now() < deadline) {
    const p = ctx.pages().find((pg) => pg.url().startsWith(url))
    if (p) return p
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error('install did not open the welcome tab')
}

async function confirmEmail(ctx: BrowserContext) {
  for (let i = 0; i < 40; i++) {
    const res = await (await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`)).json() as { messages: { ID: string }[] }
    if (res.messages?.length) {
      const msg = await (await fetch(`${MAILPIT}/api/v1/message/${res.messages[0].ID}`)).json() as { HTML: string; Text: string }
      const link = (msg.HTML || msg.Text).match(/https?:\/\/[^"'\s<>]*verify[^"'\s<>]*/)?.[0]?.replace(/&amp;/g, '&')
      if (!link) throw new Error('no verify link in the confirmation email')
      const r = await ctx.request.get(link, { maxRedirects: 0 })
      log(`confirm link answered ${r.status()} -> ${r.headers().location?.split('#')[0] ?? ''}`)
      return
    }
    await new Promise((r) => setTimeout(r, 500))
  }
  throw new Error('no confirmation email in Mailpit')
}

if (!process.env.ONLY_OWN_KEY) {
// ---------- Account profile ----------
const a = await e2e.launchExtension({ dist, headless: true })
const w = await welcomeTab(a.ctx, a.popupUrl)
await w.setViewportSize({ width: 1280, height: 900 })
await w.getByRole('heading', { level: 2 }).first().waitFor()

// 1. Fresh install
const step1 = (await w.getByRole('heading', { level: 2 }).first().innerText()).split('\n')[0]
check(step1 === 'Create a free account', `step 1 title: "${step1}"`)
const intro = await w.locator('.hint-intro').innerText()
check(intro === 'Free: 10 letters or resumes to start, then 5 a week.', `plan line: "${intro}"`)
check((await w.locator('.welcome-glyph').count()) === 2, 'pinning sentence has the puzzle and pin icons')
await shot(w, 'welcome-fresh-install')

// 2. Sign up by email, confirm through Mailpit, sign in
await w.getByPlaceholder('you@example.com').fill(email)
await w.getByPlaceholder('At least 6 characters').fill(password)
await w.getByRole('button', { name: 'Create Free Account' }).click()
await w.getByText(/check your email/i).first().waitFor({ timeout: 20000 })
log(`signed up as ${email}`)
await shot(w, 'welcome-after-sign-up')
await confirmEmail(a.ctx)
await w.getByRole('button', { name: 'Sign in →' }).click()
await w.getByPlaceholder('you@example.com').fill(email)
await w.getByPlaceholder('••••••••').fill(password)
await w.getByRole('button', { name: 'Sign In', exact: true }).click()
await w.locator('.welcome-reveal[data-open="true"] .upload-area').waitFor({ timeout: 30000 })
await w.waitForTimeout(500)
const accountLine = await w.locator('.upload-privacy').innerText()
check(accountLine === 'Stored encrypted in your account and used to write your letters and resumes. Privacy policy', `resume line after a real sign-in: "${accountLine}"`)
check((await w.locator('.upload-privacy a').getAttribute('href')) === 'http://localhost:3100/privacy', 'privacy link points at the site\'s /privacy')
await shot(w, 'welcome-signed-in-upload')

// 3. Word resume before any tailored resume
await w.locator('input[type=file]').setInputFiles(`${files}/jordan-reyes-resume.docx`)
await w.getByText('jordan-reyes-resume.docx').first().waitFor({ timeout: 60000 })
await w.getByText('Checking your design…').waitFor({ state: 'detached', timeout: 120000 }).catch(() => {})
await w.waitForTimeout(1000)
const wordText = await w.locator('body').innerText()
check(wordText.includes('Tailored resumes use'), 'Word resume: layout section shows before the first tailored resume')
check(await w.locator('.template-bar').count() === 0, 'Word resume: no template picker before the first tailored resume')
log(`Word design status: ${(wordText.match(/\d+ of \d+ bullets? can be tailored|Checking your design…|Couldn't check your design[^\n]*|Checking your design didn't finish/) ?? ['(none shown)'])[0]}`)
await shot(w, 'welcome-word-resume')

// 4. Replace with a PDF: nothing to choose yet
await w.locator('input[type=file]').setInputFiles(`${files}/jordan-reyes-resume.pdf`)
await w.getByText('jordan-reyes-resume.pdf').first().waitFor({ timeout: 60000 })
await w.waitForTimeout(1500)
check(!(await w.locator('body').innerText()).includes('Tailored resumes use'), 'PDF resume: no layout section before the first tailored resume')
await shot(w, 'welcome-pdf-resume')

// 5. A real cover letter from the popup
const p = await a.ctx.newPage()
await p.setViewportSize({ width: 380, height: 600 })
await p.goto(a.popupUrl)
await p.getByRole('button', { name: /^(Wrong job\? Paste it|Paste a job description instead)$/ }).click()
await p.getByPlaceholder('e.g. Senior Software Engineer').fill(job.title)
await p.getByPlaceholder('e.g. Acme Corp (optional)').fill(job.company)
await p.getByPlaceholder('Paste the full job description here…').fill(job.description)
await shot(p, 'popup-pasted-job', false)
let t = Date.now()
await p.getByRole('button', { name: 'Generate Cover Letter' }).click()
await p.getByRole('button', { name: 'Copy', exact: true }).waitFor({ timeout: 180000 })
log(`letter took ${Math.round((Date.now() - t) / 1000)}s`)
check(await p.getByRole('button', { name: 'Write another', exact: true }).isVisible(), 'letter result: "Write another"')
check(!(await p.locator('body').innerText()).match(/\bNew\b\s*$/m), 'letter result: no "New" button')
await shot(p, 'popup-letter-result', false)
const letterText = await p.locator('.letter-text').innerText()
await p.getByRole('button', { name: 'Write another', exact: true }).click()
await p.getByRole('button', { name: 'Generate Cover Letter' }).waitFor()
await p.getByRole('button', { name: 'History' }).click()
await p.getByText(job.company).first().waitFor({ timeout: 10000 })
check(true, 'History lists the letter after "Write another"')
await shot(p, 'popup-history-after-write-another', false)
const stored = await p.evaluate(async () => ((await chrome.storage.local.get('history')).history as { letter: string }[]).map((h) => h.letter))
check(stored.length === 1 && stored[0] === letterText, 'History holds the same letter text')

// 6. A real tailored resume
await p.getByRole('button', { name: 'Generate' }).click()
await p.getByRole('button', { name: /^(Wrong job\? Paste it|Paste a job description instead)$/ }).click()
await p.getByPlaceholder('e.g. Senior Software Engineer').fill(job.title)
await p.getByPlaceholder('e.g. Acme Corp (optional)').fill(job.company)
await p.getByPlaceholder('Paste the full job description here…').fill(job.description)
t = Date.now()
await p.getByRole('button', { name: /Tailor Resume to Job/ }).click()
await p.getByText('Job match').waitFor({ timeout: 240000 })
log(`tailor took ${Math.round((Date.now() - t) / 1000)}s`)
await p.waitForTimeout(1500)
check(await p.getByRole('button', { name: 'Tailor another', exact: true }).isVisible(), 'tailored result: "Tailor another"')
check(await p.locator('.template-bar').isVisible(), 'tailored result: Template row, set to Classic')
log(`template on the result: ${await p.locator('.template-current-name').innerText()}`)
await shot(p, 'popup-tailored-result', false)
await p.getByRole('button', { name: 'Tailor another', exact: true }).click()
await p.getByRole('button', { name: /Tailor Resume to Job/ }).waitFor()
const tailoredCount = await p.evaluate(async () => ((await chrome.storage.local.get('tailoredHistory')).tailoredHistory as unknown[] | undefined)?.length ?? 0)
check(tailoredCount === 1, 'History holds the tailored resume after "Tailor another"')

// 7. Resume tab now offers the choice
await p.getByRole('button', { name: 'Resume' }).first().click()
await p.getByText('Tailored resumes use').waitFor({ timeout: 10000 })
check(await p.locator('.template-bar').isVisible(), 'Resume tab: layout section with template picker after the first tailored resume')
await shot(p, 'popup-resume-tab-after-tailor')
await a.ctx.close()

}

// ---------- Own-key profile ----------
const b = await e2e.launchExtension({ dist, headless: true })
const k = await welcomeTab(b.ctx, b.popupUrl)
await k.setViewportSize({ width: 1280, height: 900 })
await k.getByRole('button', { name: /I have an API key/ }).click()
await k.getByPlaceholder('sk-ant-api03-…').fill('sk-ant-api03-walkthrough-not-a-real-key')
await k.getByRole('button', { name: 'Save Settings' }).click()
await k.locator('.welcome-reveal[data-open="true"] .upload-area').waitFor({ timeout: 15000 })
await k.waitForTimeout(500)
const keyTitle = (await k.getByRole('heading', { level: 2 }).first().innerText()).split(String.fromCharCode(10))[0]
check(keyTitle === 'Add your own API key', `own key: step 1 title once done: "${keyTitle}"`)
const byokLine = await k.locator('.upload-privacy').innerText()
check(byokLine === 'Stays on this device and goes only to the AI company whose key you use. Privacy policy', `own-key resume line: "${byokLine}"`)
await shot(k, 'welcome-own-key-upload')
await k.locator('input[type=file]').setInputFiles(`${files}/jordan-reyes-resume.pdf`)
await k.getByText('jordan-reyes-resume.pdf').first().waitFor({ timeout: 60000 })
await k.waitForTimeout(1500)
check(!(await k.locator('body').innerText()).includes('Tailored resumes use'), 'own key, PDF resume: no layout section before the first tailored resume')
await shot(k, 'welcome-own-key-pdf-resume')
await b.ctx.close()

console.log(`\naccount: ${email}`)
if (failures.length) { console.error(`${failures.length} check(s) failed`); process.exit(1) }
console.log('all walkthrough checks passed')
