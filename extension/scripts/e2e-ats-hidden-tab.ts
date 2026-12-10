// Switching tabs while the ATS checker works raises no unhandled error (COVERME-WEB-W).
// Usage, from extension/, with the website running (`pnpm dev` in web/) and Turnstile off
// (NEXT_PUBLIC_TURNSTILE_SITE_KEY empty), since its challenge never clears in headless Chrome:
//   pnpm e2e:ats-hidden-tab [--web http://localhost:3100]
// Raw CDP, not Playwright: a page Playwright attaches to never becomes hidden, and the bug needs a hidden tab.
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'

const args = process.argv.slice(2)
const WEB = args.includes('--web') ? args[args.indexOf('--web') + 1] : 'http://localhost:3100'
const PORT = 9400 + Math.floor(Math.random() * 500)
const DEVTOOLS = `http://127.0.0.1:${PORT}`

type Target = { id: string; type: string; webSocketDebuggerUrl: string }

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
    const r = await send<{ result: { value: T }; exceptionDetails?: { text: string } }>('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
    if (r.exceptionDetails) throw new Error(`${expression.slice(0, 60)}: ${JSON.stringify(r.exceptionDetails)}`)
    return r.result.value
  }
  return { send, evaluate, paused, close: () => ws.close() }
}

async function until<T>(what: string, read: () => Promise<T>, ms = 30_000): Promise<T> {
  const end = Date.now() + ms
  for (;;) {
    const value = await read().catch(() => undefined)
    if (value) return value
    if (Date.now() > end) throw new Error(`Timed out waiting for ${what}`)
    await new Promise((r) => setTimeout(r, 100))
  }
}

let failed = 0
function step(ok: boolean, what: string, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`)
  if (!ok) failed++
}

const profile = mkdtempSync(join(tmpdir(), 'cover-me-e2e-ats-'))
const chrome = spawn(chromium.executablePath(), [`--user-data-dir=${profile}`, `--remote-debugging-port=${PORT}`, '--headless=new', '--no-first-run', '--window-size=1280,900', 'about:blank'])
try {
  const pages = () => fetch(`${DEVTOOLS}/json`).then((r) => r.json() as Promise<Target[]>)
  const first = await until('Chrome', async () => (await pages()).find((t) => t.type === 'page'))
  const page = cdp(first.webSocketDebuggerUrl)
  await page.send('Page.enable')
  await page.send('Page.addScriptToEvaluateOnNewDocument', {
    source: `window.__rejections = []; addEventListener('unhandledrejection', (e) => __rejections.push(String(e.reason)))`,
  })
  await page.send('Page.navigate', { url: `${WEB}/ats-checker` })
  await until('the ATS checker to hydrate', () => page.evaluate<boolean>(`Object.keys(document.getElementById('posting') ?? {}).some((k) => k.startsWith('__reactFiber'))`))
  step(await page.evaluate<boolean>(`(() => {
    const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set
    for (const [id, text] of [['posting', 'Office manager. Requirements: scheduling, budgeting, vendor management, QuickBooks.'], ['resume', 'Alex Example\\nOffice manager, 8 years. Scheduling and budgeting for a 40-person team.']]) {
      const box = document.getElementById(id)
      set.call(box, text)
      box.dispatchEvent(new Event('input', { bubbles: true }))
    }
    return [...document.querySelectorAll('button')].some((b) => b.textContent.trim() === 'Check my resume' && !b.disabled)
  })()`), 'Pasting a posting and a resume enables "Check my resume"')

  await page.send('Fetch.enable', { patterns: [{ urlPattern: '*/functions/v1/ats-check*' }] })
  await page.evaluate(`[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Check my resume').click(), true`)
  const request = await until('the AI check request', async () => page.paused[0])
  await fetch(`${DEVTOOLS}/json/new?about:blank`, { method: 'PUT' })
  step(await until('the tab to hide', () => page.evaluate<boolean>(`document.visibilityState === 'hidden'`)), 'Opening another tab hides the ATS checker')
  await page.send('Fetch.failRequest', { requestId: request, errorReason: 'ConnectionRefused' })

  await until('the check to finish', () => page.evaluate<boolean>(`[...document.querySelectorAll('button')].some((b) => b.textContent.trim() === 'Check another posting')`), 60_000)
  await page.send('Page.bringToFront')
  await until('the tab to show again', () => page.evaluate<boolean>(`document.visibilityState === 'visible'`))
  await new Promise((r) => setTimeout(r, 500))
  const rejections = await page.evaluate<string[]>('window.__rejections')
  step(rejections.length === 0, 'The check finishes in a background tab with no unhandled error', rejections.join(' | '))
  page.close()
} finally {
  chrome.kill()
  await new Promise((r) => setTimeout(r, 500))
  rmSync(profile, { recursive: true, force: true, maxRetries: 5 })
}

process.exit(failed ? 1 : 0)
