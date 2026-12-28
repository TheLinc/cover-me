// "What changed" lists a new title under the name only when the Word design
// gets it (#606), end to end: the built extension in a visible Chrome, with an
// own API key whose model calls the mock Anthropic server answers. No backend.
// Usage, from extension/ after `vite build --mode localdb`:
//   pnpm e2e:design-title [--out <dir>] [--video <dir>]
import { copyFileSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import JSZip from 'jszip'
import type { Page } from 'playwright'
import { startMockAnthropic } from '../../backend/tests/mock-anthropic'
import { DATA_DELTA, DATA_TITLE as NEW_TITLE, DESIGN_TITLE as OLD_TITLE, designWordFile, launchExtension, seedOwnKey, useDesign } from './e2e'

const args = process.argv.slice(2)
const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : join(tmpdir(), 'cover-me-e2e-design-title')
const video = args.includes('--video') ? args[args.indexOf('--video') + 1] : undefined
const pause = video ? 1500 : 300
mkdirSync(out, { recursive: true })
let failed = 0

function check(ok: boolean, what: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`)
  if (!ok) failed++
}

const JOB = { title: 'Software Engineer', company: 'Harbor & Pine', description: 'Harbor & Pine is hiring a software engineer to build TypeScript and Postgres services for its billing team. '.repeat(5) }

async function wordText(path: string): Promise<string[]> {
  const xml = await (await JSZip.loadAsync(readFileSync(path))).file('word/document.xml')!.async('string')
  return [...xml.matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)].map((m) => [...m[0].matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((t) => t[1]).join(''))
}

const port = await new Promise<number>((resolve) => {
  const s = createServer().listen(0, () => { const p = (s.address() as { port: number }).port; s.close(() => resolve(p)) })
})
const mock = await startMockAnthropic(port)
const MOCK = `http://127.0.0.1:${port}`

async function tailor(page: Page) {
  await fetch(`${MOCK}/__mock/tailor-delta`, { method: 'POST', body: JSON.stringify(DATA_DELTA) })
  await page.evaluate(async () => {
    const keys = Object.keys(await chrome.storage.local.get(null)).filter((k) => /^(generatePage|tailorJob)/.test(k))
    await chrome.storage.local.remove(keys)
  })
  await page.goto(page.url())
  await page.getByRole('button', { name: /^(Wrong job\? Paste it|Paste a job description instead)$/ }).click()
  await page.getByPlaceholder('e.g. Senior Software Engineer').fill(JOB.title)
  await page.getByPlaceholder('e.g. Acme Corp (optional)').fill(JOB.company)
  await page.getByPlaceholder('Paste the full job description here…').fill(JOB.description)
  await page.waitForTimeout(pause)
  await page.getByRole('button', { name: 'Tailor Resume to Job' }).click()
  await page.locator('.changes-card').waitFor({ timeout: 60_000 })
  await page.locator('.changes-card > summary').click()
  await page.locator('.changes-card > summary').scrollIntoViewIfNeeded()
  await page.waitForTimeout(pause)
}

async function downloadWord(page: Page, name: string): Promise<string[]> {
  await page.locator('.letter-actions').getByRole('button', { name: 'Download' }).click()
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('menuitem', { name: /^Word/ }).click()])
  const path = join(out, name)
  await file.saveAs(path)
  console.log(`word file: ${path}`)
  return wordText(path)
}

const titleRow = (page: Page) => page.locator('.changes-card .cc-row', { hasText: 'line under your name' })
const changeCount = async (page: Page) => Number((await page.locator('.changes-card .cc-pill').textContent())?.match(/\d+/)?.[0] ?? 0)

const x = await launchExtension({ headless: false, videoDir: video })
try {
  await x.ctx.route('https://api.anthropic.com/**', async (route) => {
    const response = await route.fetch({ url: MOCK + new URL(route.request().url()).pathname })
    await route.fulfill({ response })
  })
  const popup = await x.ctx.newPage()
  await popup.setViewportSize({ width: 380, height: 640 })
  await popup.goto(x.popupUrl)
  await seedOwnKey(popup, { provider: 'claude', apiKey: 'sk-ant-e2e-design-title', resumeText: 'Test Person\nWeb developer\nSoftware Engineer, Initech' })

  console.log('-- A Word design with the title on its own line under the name')
  await useDesign(popup, await designWordFile(['Test Person', OLD_TITLE]))
  await tailor(popup)
  check(await titleRow(popup).isVisible(), '"What changed" shows the new line under your name')
  check((await titleRow(popup).textContent())?.includes(NEW_TITLE) ?? false, `the row shows "${NEW_TITLE}"`)
  const withRow = await changeCount(popup)
  check(await popup.locator('.ats-up').isVisible(), 'the job match rises with the "Data" only the new title has')
  await popup.screenshot({ path: join(out, '1-title-listed.png') })
  const own = await downloadWord(popup, 'title-line.docx')
  check(own[1] === NEW_TITLE, `the Word file has the new title under the name (got ${JSON.stringify(own[1])})`)
  check(!own.includes(OLD_TITLE), 'the old title is gone from the Word file')

  console.log("-- A Word design with the title on the name's line")
  await useDesign(popup, await designWordFile([`Test Person | ${OLD_TITLE}`]))
  await tailor(popup)
  check(!(await titleRow(popup).isVisible()), '"What changed" has no row for the line under your name')
  const withoutRow = await changeCount(popup)
  check(withoutRow === withRow - 1, `the change count leaves the title out (${withoutRow}, was ${withRow} with it)`)
  const rise = popup.locator('.ats-up')
  check(!(await rise.isVisible()), `the job match shows no rise from the dropped title${await rise.isVisible() ? ` (shows ${JSON.stringify(await rise.textContent())})` : ''}`)
  await popup.screenshot({ path: join(out, '2-title-not-listed.png') })
  const merged = await downloadWord(popup, 'name-line.docx')
  check(merged[0] === `Test Person | ${OLD_TITLE}`, 'the Word file keeps its name line as written')
  if (video) {
    await popup.close()
    copyFileSync(await popup.video()!.path(), join(video, 'design-title.webm'))
  }
} finally {
  await x.ctx.close()
  rmSync(x.profile, { recursive: true, force: true })
  mock.close()
}
console.log(failed ? `${failed} check(s) failed. Files in ${out}` : `All checks passed. Files in ${out}`)
process.exit(failed ? 1 : 0)
