import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { chromium, type Page } from 'playwright'

process.env.PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS = '1'
const [distArg, walk, out] = process.argv.slice(2)
const dist = resolve(distArg)
const RESUME = readFileSync(join(walk, 'resume.txt'), 'utf8')
const JOB_HTML = readFileSync(join(walk, 'job.html'), 'utf8')
const SESSION = JSON.parse(readFileSync(join(walk, 'session.json'), 'utf8'))
const JOB_URL = 'https://jobs.lever.co/acme/5f1c2a90-walk-397'
const SIZE = { width: 380, height: 560 }

const LETTER = `Dear Acme Team,

At Initech I rebuilt the billing export pipeline in TypeScript and cut the nightly run from four hours to forty minutes.

I moved the customer dashboard's heaviest queries onto Postgres materialized views, and at Globex I moved nightly reports from cron scripts to a job queue with retries. I also wrote the on-call runbooks that let new engineers take a shift in their second week.

I'd welcome the chance to talk about the reporting move at Acme.

Kind regards,

Jordan Example`

function sse(text: string): string {
  const events = [
    { type: 'message_start', message: { id: 'msg_walk', type: 'message', role: 'assistant', content: [] } },
    { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } },
    { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } },
    { type: 'content_block_stop', index: 0 },
    { type: 'message_stop' },
  ]
  return events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join('')
}

const pdfPath = join(out, 'jordan-example-resume.pdf')
{
  const b = await chromium.launch()
  const p = await b.newPage()
  await p.setContent(`<pre style="font:12px/1.5 Helvetica,sans-serif;white-space:pre-wrap;margin:40px">${RESUME.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</pre>`)
  await p.pdf({ path: pdfPath, format: 'Letter' })
  await b.close()
}

const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'cover-me-walk-')), {
  channel: 'chromium',
  headless: false,
  viewport: SIZE,
  recordVideo: { dir: out, size: SIZE },
  args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`, '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'],
})
await ctx.addInitScript(() => {
  addEventListener('pointerdown', (e) => {
    const d = document.createElement('div')
    Object.assign(d.style, { position: 'fixed', left: `${e.clientX - 14}px`, top: `${e.clientY - 14}px`, width: '28px', height: '28px', borderRadius: '50%', background: 'rgba(255,90,90,.5)', zIndex: '2147483647', pointerEvents: 'none', transition: 'opacity .5s' })
    document.documentElement.appendChild(d)
    setTimeout(() => { d.style.opacity = '0' }, 350)
    setTimeout(() => d.remove(), 1000)
  }, true)
})
const sw = ctx.serviceWorkers()[0] ?? await ctx.waitForEvent('serviceworker')
const popupUrl = `chrome-extension://${new URL(sw.url()).host}/src/popup/index.html`

let delayMs = 0
await ctx.route('https://api.anthropic.com/**', async (route) => {
  if (delayMs) await new Promise((r) => setTimeout(r, delayMs))
  await route.fulfill({ status: 200, contentType: 'text/event-stream', body: sse(LETTER) }).catch(() => {})
})
await ctx.route(`${JOB_URL}*`, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: JOB_HTML }))

const popup = await ctx.newPage()
await popup.goto(popupUrl)
await popup.waitForTimeout(1500)
for (const p of ctx.pages()) if (p !== popup) await p.close()

const pause = (ms = 1400) => popup.waitForTimeout(ms)
async function caption(text: string) {
  await popup.evaluate((text) => {
    let c = document.getElementById('walk-caption')
    if (!c) {
      c = document.createElement('div')
      c.id = 'walk-caption'
      Object.assign(c.style, { position: 'fixed', left: '8px', right: '8px', top: '8px', padding: '6px 10px', borderRadius: '6px', background: 'rgba(20,20,30,.88)', color: '#fff', font: '600 12px/1.4 system-ui,sans-serif', zIndex: '2147483646', pointerEvents: 'none' })
      document.documentElement.appendChild(c)
    }
    c.textContent = text
  }, text)
  await pause(2200)
}
async function openJobWindow() {
  const job = await ctx.newPage()
  await job.goto(JOB_URL)
  await popup.evaluate(async (url) => {
    const [t] = await chrome.tabs.query({ url })
    await chrome.windows.create({ tabId: t.id, focused: true })
  }, JOB_URL)
  await pause(2000)
}
async function dismissNews() {
  const news = popup.getByRole('button', { name: 'Dismiss' })
  await news.waitFor({ timeout: 3000 }).then(() => news.click(), () => {})
}
const tab = (name: string) => popup.getByRole('button', { name, exact: true })
const notice = popup.locator('.letter-gap-notice')
const note = popup.getByLabel('Anything to add')

await popup.evaluate(async () => {
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt'])
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode('sk-ant-walk-not-a-real-key')))
  const raw = new Uint8Array(await crypto.subtle.exportKey('raw', key))
  await chrome.storage.local.set({
    encKey: btoa(String.fromCharCode(...raw)),
    settings: { provider: 'claude', apiKey: btoa(String.fromCharCode(...iv, ...sealed)), mode: 'byok' },
    pageReadAgreed: false,
  })
})
await popup.reload()
await caption('Own key mode. The model is stubbed: every letter is the same fixed text.')
await tab('Resume').click()
await pause()
await caption('Upload a made-up 152-word resume as a PDF.')
await popup.locator('input[type=file]').setInputFiles(pdfPath)
await popup.getByText(/Updated/).waitFor({ timeout: 30_000 })
await pause(2000)

await caption('Open a made-up Acme posting that asks for Kafka and an AWS certification.')
await openJobWindow()
await tab('Generate').click()
await dismissNews()
await popup.getByText('Senior Backend Engineer').first().waitFor({ timeout: 20_000 })
await pause(1800)
await popup.getByRole('button', { name: 'Generate Cover Letter' }).click()
await popup.locator('.letter-text').waitFor({ timeout: 60_000 })
await pause(1200)
await notice.scrollIntoViewIfNeeded()
assert.match(await notice.innerText(), /doesn't mention AWS or Kafka/)
await caption('The letter names what the resume lacks, with a chip for each.')
await pause(1500)

await caption('"+ AWS" adds a line to the note, opens it and scrolls to it.')
await popup.getByRole('button', { name: 'Add "I have AWS." to the note below' }).click()
await pause(1500)
await popup.keyboard.type('Deployed every service to AWS at Initech.', { delay: 35 })
await pause(900)
await popup.getByRole('button', { name: 'Add "I have Kafka." to the note below' }).click()
await pause(900)
await popup.keyboard.type('Ran our order events on it.', { delay: 35 })
assert.equal(await notice.locator('.chip').count(), 0)
await pause(1500)

await caption('Regenerate, then Cancel: the note stays open with its text.')
delayMs = 6000
await popup.getByRole('button', { name: 'Regenerate' }).click()
await pause(2000)
await popup.getByRole('button', { name: 'Cancel' }).click()
await note.waitFor()
assert.match(await note.inputValue(), /I have AWS\. Deployed every service to AWS at Initech\.\nI have Kafka\. Ran our order events on it\./)
await note.scrollIntoViewIfNeeded()
await pause(2500)

await caption('Close and reopen the popup: the note is still there.')
await popup.reload()
await note.waitFor()
await note.scrollIntoViewIfNeeded()
await pause(2500)

await caption('Regenerate for real. The note now covers AWS and Kafka.')
delayMs = 2500
await popup.getByRole('button', { name: 'Regenerate' }).click()
await notice.filter({ hasText: 'Your resume is short' }).waitFor({ timeout: 60_000 })
await notice.scrollIntoViewIfNeeded()
await caption('Nothing is missing now, so the notice says the resume is short.')
await pause(1500)
await popup.getByRole('button', { name: 'Replace your resume' }).click()
await popup.getByRole('heading', { name: 'Resume' }).waitFor()
await pause(2000)

await popup.evaluate(async ({ session, resume }) => {
  await chrome.storage.local.clear()
  await chrome.storage.local.set({ session, pageReadAgreed: false, resume: { text: resume, filename: 'resume.pdf', updatedAt: new Date().toISOString() } })
}, { session: SESSION, resume: RESUME })
await popup.reload()
await caption('Hosted, signed in to a local server. Its model is the test mock.')
await openJobWindow()
await tab('Generate').click()
await dismissNews()
await popup.getByText('Senior Backend Engineer').first().waitFor({ timeout: 20_000 })
await pause(1500)
await popup.getByRole('button', { name: 'Generate Cover Letter' }).click()
await popup.locator('.letter-text').waitFor({ timeout: 90_000 })
await pause(1000)
await notice.scrollIntoViewIfNeeded()
assert.match(await notice.innerText(), /doesn't mention AWS or Kafka/)
await caption('Hosted shows the same notice, from the server.')
await popup.getByRole('button', { name: 'Add "I have Kafka." to the note below' }).click()
await pause(2500)

const video = popup.video()
await ctx.close()
console.log('video', await video?.path())
