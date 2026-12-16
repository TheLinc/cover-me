// "What changed" lists a new title under the name only when the Word design
// gets it (#606), end to end: the built extension in a visible Chrome, with an
// own API key whose model calls the mock Anthropic server answers. No backend.
// Usage, from extension/ after `vite build --mode localdb`:
//   pnpm e2e:design-title [--out <dir>] [--video <dir>]
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import JSZip from 'jszip'
import type { Page } from 'playwright'
import { MOCK_PARSED_RESUME, MOCK_TAILOR_DELTA, startMockAnthropic } from '../../backend/tests/mock-anthropic'
import { launchExtension, seedOwnKey } from './e2e'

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

const OLD_TITLE = 'Web developer'
const NEW_TITLE = 'Software Engineer'
const JOB = { title: 'Software Engineer', company: 'Harbor & Pine', description: 'Harbor & Pine is hiring a software engineer to build TypeScript and Postgres services for its billing team. '.repeat(5) }
const parsed = { ...MOCK_PARSED_RESUME, headline: OLD_TITLE, linksKept: true, parseVersion: 1 }

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
async function wordFile(top: string[]): Promise<Buffer> {
  const lines = [
    ...top,
    'test@example.com | 555-0100',
    'Experience',
    'Software Engineer, Initech, Austin, TX, Jan 2022 – Present',
    ...MOCK_PARSED_RESUME.experience[0].bullets,
    'Junior Developer, Globex, Remote, Jun 2020 – Dec 2021',
    ...MOCK_PARSED_RESUME.experience[1].bullets,
    'Skills',
    MOCK_PARSED_RESUME.skills,
  ]
  const body = lines.map((t) => `<w:p><w:r><w:t xml:space="preserve">${t.replace(/&/g, '&amp;')}</w:t></w:r></w:p>`).join('')
  const zip = new JSZip()
  zip.file('[Content_Types].xml', '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>')
  zip.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${W}><w:body>${body}<w:sectPr/></w:body></w:document>`)
  return zip.generateAsync({ type: 'nodebuffer' })
}

async function wordText(path: string): Promise<string[]> {
  const xml = await (await JSZip.loadAsync(readFileSync(path))).file('word/document.xml')!.async('string')
  return [...xml.matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)].map((m) => [...m[0].matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((t) => t[1]).join(''))
}

async function useDesign(page: Page, file: Buffer) {
  const hash = createHash('sha256').update(file).digest('hex')
  await page.evaluate(async ({ hash, data, size, parsed, readerVersion }) => {
    const { resume } = await chrome.storage.local.get('resume')
    await chrome.storage.local.set({
      resume: { ...resume, filename: 'resume.docx', readerVersion, file: { id: hash, size, type: 'docx' }, parsed, design: { hash, size, status: 'done', check: { matched: 3, total: 3, unmatched: [], textBoxBullets: 0, summary: false, skills: 'reordered' } } },
      [`designFile:${hash}`]: { data, parsed },
      designFiles: [hash],
    })
  }, { hash, data: file.toString('base64'), size: file.length, parsed, readerVersion: 2 })
}

const port = await new Promise<number>((resolve) => {
  const s = createServer().listen(0, () => { const p = (s.address() as { port: number }).port; s.close(() => resolve(p)) })
})
const mock = await startMockAnthropic(port)
const MOCK = `http://127.0.0.1:${port}`

async function tailor(page: Page) {
  await fetch(`${MOCK}/__mock/tailor-delta`, { method: 'POST', body: JSON.stringify({ ...MOCK_TAILOR_DELTA, headline: NEW_TITLE }) })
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
  await page.locator('.what-changed').waitFor({ timeout: 60_000 })
  await page.locator('.what-changed').evaluate((el: HTMLDetailsElement) => { el.open = true })
  await page.locator('.what-changed .wc-head').scrollIntoViewIfNeeded()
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

const titleRow = (page: Page) => page.locator('.what-changed .wc-row', { hasText: 'Title under your name' })
const changeCount = async (page: Page) => Number((await page.locator('.what-changed .wc-pill').textContent())?.match(/\d+/)?.[0] ?? 0)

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
  await useDesign(popup, await wordFile(['Test Person', OLD_TITLE]))
  await tailor(popup)
  check(await titleRow(popup).isVisible(), '"What changed" lists the new title under your name')
  check((await titleRow(popup).textContent())?.includes(`"${NEW_TITLE}"`) ?? false, `the row reads "${NEW_TITLE}"`)
  const withRow = await changeCount(popup)
  await popup.screenshot({ path: join(out, '1-title-listed.png') })
  const own = await downloadWord(popup, 'title-line.docx')
  check(own[1] === NEW_TITLE, `the Word file has the new title under the name (got ${JSON.stringify(own[1])})`)
  check(!own.includes(OLD_TITLE), 'the old title is gone from the Word file')

  console.log("-- A Word design with the title on the name's line")
  await useDesign(popup, await wordFile([`Test Person | ${OLD_TITLE}`]))
  await tailor(popup)
  check(!(await titleRow(popup).isVisible()), '"What changed" has no "Title under your name" row')
  const withoutRow = await changeCount(popup)
  check(withoutRow === withRow - 1, `the change count leaves the title out (${withoutRow}, was ${withRow} with it)`)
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
