import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { chromium } from 'playwright'

const [distArg, walk, out, envFile] = process.argv.slice(2)
const dist = resolve(distArg)
const read = (f: string) => readFileSync(join(walk, f), 'utf8')
const RESUME = read('pm-resume.txt')
const JOB_HTML = read('pm-job.html')
const KEY = readFileSync(envFile, 'utf8').match(/^ANTHROPIC_API_KEY=(.+)$/m)![1].trim()
const JOB_URL = 'https://jobs.lever.co/cobalt/8d2e4b17-walk-397'
const SIZE = { width: 380, height: 560 }

const profile = mkdtempSync(join(tmpdir(), 'cover-me-real-'))
const ctx = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: false,
  viewport: SIZE,
  recordVideo: { dir: out, size: SIZE },
  args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`, '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'],
})
try {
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
  const letterText = () => popup.locator('.letter-text').innerText()
  const notice = popup.locator('.letter-gap-notice')
  const chip = (item: string) => popup.getByRole('button', { name: `Add "${item}: I have this." to the note below` })

  await popup.evaluate(async ({ apiKey, resume }) => {
    const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt'])
    const iv = crypto.getRandomValues(new Uint8Array(12))
    const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(apiKey)))
    const raw = new Uint8Array(await crypto.subtle.exportKey('raw', key))
    await chrome.storage.local.set({
      encKey: btoa(String.fromCharCode(...raw)),
      settings: { provider: 'claude', apiKey: btoa(String.fromCharCode(...iv, ...sealed)), mode: 'byok' },
      pageReadAgreed: false,
      resume: { text: resume, filename: 'elena-petrova-resume.pdf', updatedAt: new Date().toISOString() },
    })
  }, { apiKey: KEY, resume: RESUME })
  await popup.reload()
  await caption('Live run: real Claude calls on an own API key, nothing stubbed. Elena (made up) has a CAPM, not a PMP.', 3400)

  const job = await ctx.newPage()
  await job.goto(JOB_URL)
  await popup.evaluate(async (url) => {
    const [t] = await chrome.tabs.query({ url })
    await chrome.windows.create({ tabId: t.id, focused: true })
  }, JOB_URL)
  await pause(1500)
  await popup.reload()
  await pause(1500)
  const news = popup.getByRole('button', { name: 'Dismiss' })
  await news.waitFor({ timeout: 3000 }).then(() => news.click(), () => {})
  await popup.getByText('Project Manager').first().waitFor({ timeout: 20_000 })
  await caption('A made-up posting that requires a PMP. Generate.')
  await popup.getByRole('button', { name: 'Generate Cover Letter' }).click()
  await popup.locator('.letter-text').waitFor({ timeout: 240_000 })
  const before = await letterText()
  writeFileSync(join(out, 'letter-before.txt'), before)
  await popup.locator('.letter-text').scrollIntoViewIfNeeded()
  await caption('The first letter, written live from her resume alone.', 3000)
  await notice.scrollIntoViewIfNeeded()
  assert.match(await notice.innerText(), /doesn't mention PMP, Smartsheet or Agile/)
  await caption('The notice names PMP, Smartsheet and Agile.', 2600)

  await chip('PMP').click()
  await pause(1500)
  await popup.keyboard.type('Passed the exam in March 2025.', { delay: 40 })
  await pause(800)
  await chip('Smartsheet').click()
  await pause(1500)
  await caption('She taps "+ PMP" and adds when she passed, then "+ Smartsheet". Regenerate.', 2800)
  await popup.getByRole('button', { name: 'Regenerate' }).click()
  await popup.locator('.letter-text').waitFor({ state: 'detached', timeout: 30_000 })
  await popup.locator('.letter-text').waitFor({ timeout: 240_000 })
  const after = await letterText()
  writeFileSync(join(out, 'letter-after.txt'), after)
  const pmp = after.match(/[^.\n]*\bPMP\b[^.\n]*\./)?.[0]
  if (pmp) {
    await popup.getByText(pmp.trim().slice(0, 40)).first().scrollIntoViewIfNeeded()
    await caption(`The regenerated letter: "${pmp.trim()}"`, 4200)
  } else {
    await popup.locator('.letter-text').scrollIntoViewIfNeeded()
    await caption('The regenerated letter does not mention the PMP.', 3600)
  }
  await notice.scrollIntoViewIfNeeded()
  await caption(`Notice now: ${(await notice.innerText()).split('\n')[0]}`, 3400)

  const video = popup.video()
  await ctx.close()
  console.log('video', await video?.path())
  console.log('before mentions PMP:', /\bPMP\b/.test(before), '| after mentions PMP:', /\bPMP\b/.test(after), '| March 2025:', /March 2025/.test(after), '| Smartsheet:', /Smartsheet/.test(after))
} finally {
  await ctx.close().catch(() => {})
  rmSync(profile, { recursive: true, force: true })
}
