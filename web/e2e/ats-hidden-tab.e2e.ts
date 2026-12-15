import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium, expect, test } from '@playwright/test'

// Raw CDP instead of the page fixture: a page Playwright drives never becomes hidden, and this
// error only happens in a hidden tab (https://coverme.sentry.io/issues/COVERME-WEB-W).
function cdp(url: string) {
  const ws = new WebSocket(url)
  let id = 0
  const waiting = new Map<number, (reply: { result?: unknown; error?: { message: string } }) => void>()
  const paused: string[] = []
  ws.onmessage = (m) => {
    const reply = JSON.parse(String(m.data))
    if (reply.method === 'Fetch.requestPaused') paused.push(reply.params.requestId)
    waiting.get(reply.id)?.(reply)
  }
  const open = new Promise((resolve) => (ws.onopen = resolve))
  async function send<T>(method: string, params = {}): Promise<T> {
    await open
    const reply = await new Promise<{ result?: unknown; error?: { message: string } }>((resolve) => {
      waiting.set(++id, resolve)
      ws.send(JSON.stringify({ id, method, params }))
    })
    if (reply.error) throw new Error(`${method}: ${reply.error.message}`)
    return reply.result as T
  }
  async function evaluate<T>(expression: string): Promise<T> {
    const r = await send<{ result: { value: T }; exceptionDetails?: unknown }>('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
    if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails))
    return r.result.value
  }
  return { send, evaluate, paused, close: () => ws.close() }
}

const button = (name: string) => `[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === ${JSON.stringify(name)})`

test('a check that finishes in a background tab reports no error', async ({ baseURL }) => {
  const port = 9400 + Math.floor(Math.random() * 500)
  const devtools = `http://127.0.0.1:${port}`
  const profile = mkdtempSync(join(tmpdir(), 'cover-me-e2e-ats-'))
  // Playwright passes --no-sandbox to the Chrome it launches. Without it, Chrome won't start on a Linux CI runner (#533).
  const chrome = spawn(chromium.executablePath(), [`--user-data-dir=${profile}`, `--remote-debugging-port=${port}`, '--headless=new', '--no-first-run', '--no-sandbox', 'about:blank'])
  try {
    let pageWs = ''
    await expect.poll(async () => {
      const targets = (await fetch(`${devtools}/json`).then((r) => r.json()).catch(() => [])) as { type: string; webSocketDebuggerUrl: string }[]
      pageWs = targets.find((t) => t.type === 'page')?.webSocketDebuggerUrl ?? ''
      return pageWs
    }).toBeTruthy()
    const page = cdp(pageWs)

    await test.step('Paste a posting and a resume into the ATS checker', async () => {
      await page.send('Page.enable')
      await page.send('Page.addScriptToEvaluateOnNewDocument', {
        source: `window.__rejections = []; addEventListener('unhandledrejection', (e) => __rejections.push(String(e.reason)))`,
      })
      await page.send('Page.navigate', { url: `${baseURL}/ats-checker` })
      await expect.poll(() => page.evaluate(`Object.keys(document.getElementById('posting') ?? {}).some((k) => k.startsWith('__reactFiber'))`).catch(() => false)).toBe(true)
      await page.evaluate(`(() => {
        const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set
        for (const [id, text] of [['posting', 'Office manager. Requirements: scheduling, budgeting, vendor management, QuickBooks.'], ['resume', 'Alex Example\\nOffice manager, 8 years. Scheduling and budgeting for a 40-person team.']]) {
          const box = document.getElementById(id)
          set.call(box, text)
          box.dispatchEvent(new Event('input', { bubbles: true }))
        }
      })()`)
      expect(await page.evaluate(`!${button('Check my resume')}.disabled`)).toBe(true)
    })

    await test.step('Click "Check my resume" and switch to another tab while it runs', async () => {
      await page.send('Fetch.enable', { patterns: [{ urlPattern: '*/functions/v1/ats-check*' }] })
      await page.evaluate(`${button('Check my resume')}.click()`)
      await expect.poll(() => page.paused.length).toBeGreaterThan(0)
      await fetch(`${devtools}/json/new?about:blank`, { method: 'PUT' })
      await expect.poll(() => page.evaluate('document.visibilityState')).toBe('hidden')
      await page.send('Fetch.failRequest', { requestId: page.paused[0], errorReason: 'ConnectionRefused' })
      await expect.poll(() => page.evaluate(`!!${button('Check another posting')}`)).toBe(true)
    })

    await test.step('Back on the tab, the result shows and no error was reported', async () => {
      await page.send('Page.bringToFront')
      await expect.poll(() => page.evaluate('document.visibilityState')).toBe('visible')
      expect(await page.evaluate(`document.body.innerText.includes("The AI check couldn't run.")`)).toBe(true)
      expect(await page.evaluate('window.__rejections')).toEqual([])
    })
    page.close()
  } finally {
    chrome.kill()
    await new Promise((r) => setTimeout(r, 500))
    rmSync(profile, { recursive: true, force: true, maxRetries: 5 })
  }
})
