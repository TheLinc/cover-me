import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { chromium } from 'playwright'

process.env.PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS = '1'
const [distArg, walk, out] = process.argv.slice(2)
const dist = resolve(distArg)
const read = (f: string) => readFileSync(join(walk, f), 'utf8')
const RESUME = read('pm-resume.txt')
const JOB_HTML = read('pm-job.html')
const SESSION = JSON.parse(read('pm-session.json'))
const LETTER_A = read('pm-letter-a.txt').trim()
const LETTER_B = read('pm-letter.txt').trim()
const JOB_URL = 'https://jobs.lever.co/cobalt/8d2e4b17-walk-397'
const SIZE = { width: 380, height: 560 }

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

const pdfPath = join(out, 'elena-petrova-resume.pdf')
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
let reply = LETTER_A
await ctx.route('https://api.anthropic.com/**', async (route) => {
  if (delayMs) await new Promise((r) => setTimeout(r, delayMs))
  await route.fulfill({ status: 200, contentType: 'text/event-stream', body: sse(reply) }).catch(() => {})
})
await ctx.route(`${JOB_URL}*`, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: JOB_HTML }))

const popup = await ctx.newPage()
await popup.goto(popupUrl)
await popup.waitForTimeout(1500)
for (const p of ctx.pages()) if (p !== popup) await p.close()

const pause = (ms = 1400) => popup.waitForTimeout(ms)
async function caption(text: string, ms = 2400) {
  await popup.evaluate((text) => {
    let c = document.getElementById('walk-caption')
    if (!c) {
      c = document.createElement('div')
      c.id = 'walk-caption'
      Object.assign(c.style, { position: 'fixed', left: '8px', right: '8px', top: '8px', padding: '6px 10px', borderRadius: '6px', background: 'rgba(20,20,30,.9)', color: '#fff', font: '600 12px/1.4 system-ui,sans-serif', zIndex: '2147483646', pointerEvents: 'none' })
      document.documentElement.appendChild(c)
    }
    c.textContent = text
  }, text)
  await pause(ms)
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
const chip = (item: string) => popup.getByRole('button', { name: `Add "${item}: I have this." to the note below` })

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
await caption('Elena, an IT project coordinator, wants a project manager job. Made-up person, own key mode.', 3200)
await tab('Resume').click()
await pause()
await caption('She uploads her one-page resume as a PDF. It has a CAPM, not a PMP.')
await popup.locator('input[type=file]').setInputFiles(pdfPath)
await popup.getByText(/Updated/).waitFor({ timeout: 30_000 })
await pause(2000)

await caption('She opens a made-up posting that requires a PMP.')
await openJobWindow()
await tab('Generate').click()
await dismissNews()
await popup.getByText('Project Manager').first().waitFor({ timeout: 20_000 })
await pause(1800)
await popup.getByRole('button', { name: 'Generate Cover Letter' }).click()
await popup.locator('.letter-text').waitFor({ timeout: 60_000 })
await caption('Letters in this video are real ones Claude wrote from this resume, replayed by a stub.', 3200)
await notice.scrollIntoViewIfNeeded()
assert.match(await notice.innerText(), /doesn't mention PMP, Smartsheet or Agile/)
await caption('The notice names what the posting asks for and her resume lacks.', 3000)

await caption('She has her PMP now, so she taps "+ PMP" and adds when she passed.')
await chip('PMP').click()
await pause(1500)
await popup.keyboard.type('Passed the exam in March 2025.', { delay: 40 })
await pause(900)
await caption('She also uses Smartsheet. One tap.')
await chip('Smartsheet').click()
await pause(1500)
assert.equal(await note.inputValue(), 'PMP: I have this. Passed the exam in March 2025.\nSmartsheet: I have this. ')

await caption('Regenerate, then Cancel: nothing she typed is lost.')
delayMs = 6000
await popup.getByRole('button', { name: 'Regenerate' }).click()
await pause(2200)
await popup.getByRole('button', { name: 'Cancel' }).click()
await note.waitFor()
await note.scrollIntoViewIfNeeded()
assert.match(await note.inputValue(), /^PMP: I have this\. Passed the exam in March 2025\.\nSmartsheet: I have this\./)
await pause(2200)

await caption('Close and reopen the popup: the note is still there.')
await popup.reload()
await note.waitFor()
await note.scrollIntoViewIfNeeded()
await pause(2200)

await caption('Regenerate for real.')
delayMs = 2500
reply = LETTER_B
await popup.getByRole('button', { name: 'Regenerate' }).click()
await popup.getByText('I hold the PMP').waitFor({ timeout: 60_000 })
await popup.getByText('I hold the PMP').scrollIntoViewIfNeeded()
await caption('The new letter says "I hold the PMP". Before, it could only name her CAPM.', 3600)
await notice.scrollIntoViewIfNeeded()
assert.match(await notice.innerText(), /doesn't mention Agile/)
await caption('Only Agile is left on the list.', 2600)

await popup.evaluate(async ({ session, resume }) => {
  await chrome.storage.local.clear()
  await chrome.storage.local.set({ session, pageReadAgreed: false, resume: { text: resume, filename: 'elena-petrova-resume.pdf', updatedAt: new Date().toISOString() } })
}, { session: SESSION, resume: RESUME })
await popup.reload()
await caption('The same job on a Cover Me account, signed in to a local server.', 2800)
await openJobWindow()
await tab('Generate').click()
await dismissNews()
await popup.getByText('Project Manager').first().waitFor({ timeout: 20_000 })
await pause(1500)
await popup.getByRole('button', { name: 'Generate Cover Letter' }).click()
await popup.locator('.letter-text').waitFor({ timeout: 90_000 })
await pause(1000)
await notice.scrollIntoViewIfNeeded()
assert.match(await notice.innerText(), /doesn't mention PMP, Smartsheet or Agile/)
await caption('The server sends the same list.', 2400)
await chip('PMP').click()
await pause(2500)

const video = popup.video()
await ctx.close()
console.log('video', await video?.path())
