// A tailor keeps the Word design it started with when a different resume is
// uploaded while it reads the old one (#262), end to end: the built extension
// in a visible Chrome, with an own API key whose model calls the mock
// Anthropic server answers. No backend.
// Usage, from extension/ after `vite build --mode localdb`:
//   pnpm e2e:design-replaced [--out <dir>] [--video <dir>]
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import JSZip from 'jszip'
import type { Page } from 'playwright'
import { MOCK_PARSED_RESUME, startMockAnthropic } from '../../backend/tests/mock-anthropic'
import { launchExtension, seedOwnKey } from './e2e'

const args = process.argv.slice(2)
const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : join(tmpdir(), 'cover-me-e2e-design-replaced')
const video = args.includes('--video') ? args[args.indexOf('--video') + 1] : undefined
const pause = video ? 1500 : 300
mkdirSync(out, { recursive: true })
let failed = 0

function check(ok: boolean, what: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`)
  if (!ok) failed++
}

const JOB = { title: 'Software Engineer', company: 'Harbor & Pine', description: 'Harbor & Pine is hiring a software engineer to build TypeScript and Postgres services for its billing team. '.repeat(5) }
const TOP = 'Test Person | Austin, TX'
// Read before the link fix (#238), so the tailor reads the resume again first.
const oldParse = { ...MOCK_PARSED_RESUME, links: [] }

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
async function wordFile(lines: string[]): Promise<Buffer> {
  const body = lines.map((t) => `<w:p><w:r><w:t xml:space="preserve">${t.replace(/&/g, '&amp;')}</w:t></w:r></w:p>`).join('')
  const zip = new JSZip()
  zip.file('[Content_Types].xml', '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>')
  zip.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${W}><w:body>${body}<w:sectPr/></w:body></w:document>`)
  return zip.generateAsync({ type: 'nodebuffer' })
}

const ownFile = await wordFile([
  TOP,
  'test@example.com | 555-0100',
  'Experience',
  'Software Engineer, Initech, Austin, TX, Jan 2022 – Present',
  ...MOCK_PARSED_RESUME.experience[0].bullets,
  'Junior Developer, Globex, Remote, Jun 2020 – Dec 2021',
  ...MOCK_PARSED_RESUME.experience[1].bullets,
  'Skills',
  MOCK_PARSED_RESUME.skills,
])
const otherFile = await wordFile([
  'Riley Example',
  'riley@example.com',
  'Experience',
  'Office Manager, Contoso, Denver, CO, 2019 – Present',
  'Ran scheduling for a 40-person office',
  'Skills',
  'Scheduling, Excel',
])
const otherPath = join(out, 'riley-resume.docx')
writeFileSync(otherPath, otherFile)

async function wordText(path: string): Promise<string[]> {
  const xml = await (await JSZip.loadAsync(readFileSync(path))).file('word/document.xml')!.async('string')
  return [...xml.matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)].map((m) => [...m[0].matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((t) => t[1]).join(''))
}

async function useDesign(page: Page, file: Buffer) {
  const hash = createHash('sha256').update(file).digest('hex')
  await page.evaluate(async ({ hash, data, size, parsed }) => {
    const { resume } = await chrome.storage.local.get('resume')
    await chrome.storage.local.set({
      resume: { ...resume, filename: 'test-person.docx', readerVersion: 2, file: { id: hash, size, type: 'docx' }, parsed, design: { hash, size, status: 'done', check: { matched: 3, total: 3, unmatched: [], textBoxBullets: 0, summary: false, skills: 'reordered' } } },
      [`designFile:${hash}`]: { data, parsed },
      designFiles: [hash],
    })
  }, { hash, data: file.toString('base64'), size: file.length, parsed: oldParse })
}

const storedResume = (page: Page) => page.evaluate(async () => (await chrome.storage.local.get('resume')).resume as { filename: string; design?: { status: string } })

const port = await new Promise<number>((resolve) => {
  const s = createServer().listen(0, () => { const p = (s.address() as { port: number }).port; s.close(() => resolve(p)) })
})
const mock = await startMockAnthropic(port)
const MOCK = `http://127.0.0.1:${port}`

const x = await launchExtension({ headless: false, videoDir: video })
try {
  const popup = await x.ctx.newPage()
  await popup.setViewportSize({ width: 380, height: 640 })

  let held = false
  await x.ctx.route('https://api.anthropic.com/**', async (route) => {
    const body = route.request().postData() ?? ''
    if (!held && body.includes('You are a resume parser') && body.includes('Initech')) {
      held = true
      console.log('-- While the tailor reads the old resume, the user uploads a different Word resume')
      await popup.locator('.nav').getByRole('button', { name: 'Resume' }).click()
      await popup.waitForTimeout(pause)
      await popup.locator('input[type=file]').setInputFiles(otherPath)
      await popup.getByText('riley-resume.docx').first().waitFor()
      await popup.waitForFunction(async () => {
        const { resume } = await chrome.storage.local.get('resume')
        return resume?.filename === 'riley-resume.docx' && resume.design?.status !== 'checking'
      })
      await popup.waitForTimeout(pause)
      await popup.screenshot({ path: join(out, '1-other-resume-uploaded.png') })
      await popup.locator('.nav').getByRole('button', { name: 'Generate' }).click()
    }
    const response = await route.fetch({ url: MOCK + new URL(route.request().url()).pathname })
    await route.fulfill({ response })
  })

  await popup.goto(x.popupUrl)
  await seedOwnKey(popup, { provider: 'claude', apiKey: 'sk-ant-e2e-design-replaced', resumeText: 'Test Person\nSoftware Engineer, Initech\nBuilt billing export pipeline' })
  await useDesign(popup, ownFile)

  console.log('-- The user tailors their Word resume, with "Your design" on')
  await popup.getByRole('button', { name: /^(Wrong job\? Paste it|Paste a job description instead)$/ }).click()
  await popup.getByPlaceholder('e.g. Senior Software Engineer').fill(JOB.title)
  await popup.getByPlaceholder('e.g. Acme Corp (optional)').fill(JOB.company)
  await popup.getByPlaceholder('Paste the full job description here…').fill(JOB.description)
  await popup.waitForTimeout(pause)
  await popup.getByRole('button', { name: 'Tailor Resume to Job' }).click()
  await popup.locator('.what-changed').waitFor({ timeout: 60_000 })
  check(held, 'the tailor read the old resume while the other one was uploaded')
  check((await storedResume(popup)).filename === 'riley-resume.docx', 'the other resume is the one stored now')

  console.log('-- The tailored resume keeps the design the run started with')
  await popup.locator('.letter-actions').scrollIntoViewIfNeeded()
  await popup.waitForTimeout(pause)
  check(!(await popup.getByText("Your file's layout couldn't be edited safely").isVisible()), 'no "layout couldn\'t be edited" note')
  await popup.locator('.letter-actions').getByRole('button', { name: 'Download' }).click()
  const word = popup.getByRole('menuitem', { name: /^Word/ })
  await popup.waitForTimeout(pause)
  check(/Your design/.test(await word.textContent() ?? ''), `the Download menu offers Word in "Your design" (got ${JSON.stringify(await word.textContent())})`)
  await popup.screenshot({ path: join(out, '2-tailored-result.png') })
  const [file] = await Promise.all([popup.waitForEvent('download'), word.click()])
  const path = join(out, 'tailored.docx')
  await file.saveAs(path)
  const lines = await wordText(path)
  check(lines[0] === TOP, `the Word file is in the design the run started with (first line ${JSON.stringify(lines[0])})`)
  await popup.waitForTimeout(pause)
  if (video) {
    await popup.close()
    copyFileSync(await popup.video()!.path(), join(video, 'design-replaced.webm'))
  }
} finally {
  await x.ctx.close()
  rmSync(x.profile, { recursive: true, force: true })
  mock.close()
}
console.log(failed ? `${failed} check(s) failed. Files in ${out}` : `All checks passed. Files in ${out}`)
process.exit(failed ? 1 : 0)
