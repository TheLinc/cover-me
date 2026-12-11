// A job's and a degree's link (#236), end to end: the built extension in a visible
// Chrome, signed in to the local stack, with the functions served against the mock
// Anthropic server. The mock's parse puts the job's link on the contact line too, as
// the model can, and its tailor drops a bullet's URL.
// Usage, from extension/, with the local stack running and an extension built
// with `vite build --mode localdb` (stops any running `functions serve`):
//   pnpm e2e:entry-links [--out <dir>] [--video <dir>]
import { randomBytes } from 'node:crypto'
import { mkdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import mammoth from 'mammoth'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import type { Page } from 'playwright'
import { MOCK_TAILOR_DELTA, startMockAnthropic } from '../../backend/tests/mock-anthropic'
import { freePort, serveTestFunctions } from '../../backend/scripts/serve-test-functions.mjs'
import { launchExtension, seedHostedSession } from './e2e'

const args = process.argv.slice(2)
const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : join(tmpdir(), 'cover-me-e2e-entry-links')
mkdirSync(out, { recursive: true })
const videoDir = args.includes('--video') ? args[args.indexOf('--video') + 1] : undefined

const JOB_LINK = 'northwindsupply.com/about'
const DEGREE_LINK = 'stateu.edu/capstone/jordan'
const BULLET_LINK = 'northwindsupply.com/vendors'
const RESUME = `Jordan Example
jordan@example.com | 555-0100 | jordan.dev | linkedin.com/in/jordan-example

EXPERIENCE
Office Manager, Northwind Supply, Austin, TX, 2021 – Present
${JOB_LINK}
- Ran the front office for 40 staff
- Wrote the supplier portal guide at ${BULLET_LINK}

EDUCATION
BA Business Administration, State University, 2015 – 2019
${DEGREE_LINK}
- Capstone on vendor onboarding`

const PARSE_WITH_JOB_LINK_IN_CONTACTS = {
  name: 'Jordan Example',
  email: 'jordan@example.com',
  phone: '555-0100',
  location: '',
  website: 'jordan.dev',
  links: ['jordan.dev', 'linkedin.com/in/jordan-example', JOB_LINK],
  experience: [{
    title: 'Office Manager', company: 'Northwind Supply', location: 'Austin, TX', dates: '2021 – Present', link: JOB_LINK,
    bullets: ['Ran the front office for 40 staff', `Wrote the supplier portal guide at ${BULLET_LINK}`],
  }],
  education: [{ institution: 'State University', degree: 'BA Business Administration', location: '', dates: '2015 – 2019', link: DEGREE_LINK, bullets: ['Capstone on vendor onboarding'] }],
  otherSections: [],
  sectionOrder: ['experience', 'education'],
}

const DELTA_DROPPING_A_URL = {
  ...MOCK_TAILOR_DELTA,
  summary: 'Office manager who keeps a busy front office and its suppliers running.',
  experience: [{ bullets: ['Ran front office operations for a 40-person team', 'Wrote the supplier portal guide for new vendors'] }],
  skills: [],
  keywordMatch: { tier1Covered: ['office'], tier1Missing: [], tier2Covered: [], tier2Missing: [], gatingGaps: [] },
}
const JOB = { title: 'Office Manager', company: 'Contoso', description: 'Contoso is hiring an office manager to run the front office and work with suppliers. '.repeat(6) }

let failed = 0
function check(ok: boolean, what: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`)
  if (!ok) failed++
}

async function pdfLinesTopToBottom(path: string): Promise<string[]> {
  const pdf = await getDocument({ data: new Uint8Array(readFileSync(path)), verbosity: 0 }).promise
  const rows = new Map<string, { page: number; y: number; x: number; text: string }[]>()
  for (let page = 1; page <= pdf.numPages; page++) {
    for (const item of (await (await pdf.getPage(page)).getTextContent()).items) {
      if (!('str' in item) || !item.str.trim()) continue
      const [, , , , x, y] = item.transform as number[]
      const key = `${page}:${y.toFixed(1)}`
      rows.set(key, [...(rows.get(key) ?? []), { page, y, x, text: item.str }])
    }
  }
  return [...rows.values()]
    .sort((a, b) => a[0].page - b[0].page || b[0].y - a[0].y)
    .map((row) => row.sort((a, b) => a.x - b.x).map((i) => i.text).join(' '))
}

async function docxLines(path: string): Promise<string[]> {
  return (await mammoth.extractRawText({ path })).value.split('\n').map((l) => l.trim()).filter(Boolean)
}

// Checks one downloaded file's lines against the steps a reader would see (#236).
function checkFile(kind: string, lines: string[]) {
  const at = (s: string) => lines.findIndex((l) => l.includes(s))
  const header = lines.slice(0, at('SUMMARY') === -1 ? at('EXPERIENCE') : at('SUMMARY')).join(' | ')
  check(header.includes('jordan.dev') && header.includes('linkedin.com/in/jordan-example'), `${kind}: the contact line shows the resume's own links (${header})`)
  check(!header.includes(JOB_LINK) && !header.includes(DEGREE_LINK), `${kind}: the contact line leaves out the job's and the degree's links`)
  const company = at('Northwind Supply')
  check(company !== -1 && at(JOB_LINK) === company + 1 && at('Ran front office operations') > at(JOB_LINK), `${kind}: the job's link prints on its own line under the company`)
  const degree = at('BA Business Administration')
  check(degree !== -1 && at(DEGREE_LINK) === degree + 1 && at('Capstone on vendor onboarding') > at(DEGREE_LINK), `${kind}: the degree's link prints on its own line under the degree`)
  check(at('Ran front office operations for a 40-person team') !== -1, `${kind}: a rewritten bullet without a link keeps its rewrite`)
  check(lines.join(' ').includes(`Wrote the supplier portal guide at ${BULLET_LINK}`), `${kind}: the bullet whose rewrite lost its link keeps the link`)
}

async function download(popup: Page, format: 'PDF' | 'Word', file: string): Promise<string> {
  await popup.locator('.letter-actions').getByRole('button', { name: 'Download' }).click()
  const [saved] = await Promise.all([popup.waitForEvent('download'), popup.getByRole('menuitem', { name: format }).click()])
  const path = join(out, file)
  await saved.saveAs(path)
  return path
}

const mockPort = await freePort()
const mock = await startMockAnthropic(Number(mockPort))
const { status, serviceKey: SERVICE, publishableKey: PUBLISHABLE, stop, log } = await serveTestFunctions(mockPort)
const MOCK = `http://127.0.0.1:${mockPort}`
const API = status.API_URL
const admin = { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, 'Content-Type': 'application/json' }
const mockPost = (path: string, body: unknown) => fetch(`${MOCK}/__mock/${path}`, { method: 'POST', body: JSON.stringify(body) })

const email = `e2e-entry-links-${Date.now()}-${randomBytes(2).toString('hex')}@example.test`
const password = `pw-${randomBytes(9).toString('base64url')}`
const user = await (await fetch(`${API}/auth/v1/admin/users`, { method: 'POST', headers: admin, body: JSON.stringify({ email, password, email_confirm: true }) })).json() as { id: string }
const session = await (await fetch(`${API}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: PUBLISHABLE, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) })).json()

const x = await launchExtension({ videoDir })
try {
  await fetch(`${MOCK}/__mock/reset`, { method: 'POST' })
  await mockPost('parse', PARSE_WITH_JOB_LINK_IN_CONTACTS)
  const uploaded = await fetch(`${API}/functions/v1/resume`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: RESUME, filename: 'resume.pdf', parse: true }),
  })
  if (!uploaded.ok) throw new Error(`resume upload failed: ${uploaded.status} ${await uploaded.text()}`)
  await uploaded.text()

  const popup: Page = await x.ctx.newPage()
  await popup.goto(x.popupUrl)
  await popup.bringToFront()
  await seedHostedSession(popup, session, RESUME)
  await popup.getByRole('button', { name: /^(Wrong job\? Paste it|Paste a job description instead)$/ }).click()
  await popup.getByPlaceholder('e.g. Senior Software Engineer').fill(JOB.title)
  await popup.getByPlaceholder('e.g. Acme Corp (optional)').fill(JOB.company)
  await popup.getByPlaceholder('Paste the full job description here…').fill(JOB.description)
  await mockPost('tailor-delta', DELTA_DROPPING_A_URL)
  await popup.getByRole('button', { name: 'Tailor Resume to Job' }).click()
  await popup.locator('.letter-actions').getByRole('button', { name: 'Download' }).waitFor({ timeout: 60_000 })
  await popup.screenshot({ path: join(out, '1-tailored.png') })

  console.log('-- The PDF')
  checkFile('PDF', await pdfLinesTopToBottom(await download(popup, 'PDF', 'resume.pdf')))
  console.log('-- The Word file')
  checkFile('Word', await docxLines(await download(popup, 'Word', 'resume.docx')))
} catch (err) {
  const popup = x.ctx.pages().find((p) => p.url().startsWith(x.popupUrl))
  await popup?.screenshot({ path: join(out, 'failed.png') })
  console.log('functions log:', log().slice(-4000))
  throw err
} finally {
  await x.ctx.close()
  await fetch(`${API}/auth/v1/admin/users/${user.id}`, { method: 'DELETE', headers: admin })
  stop()
  mock.close()
}

console.log(failed ? `${failed} check(s) failed. Files in ${out}` : `All checks passed. Files in ${out}`)
process.exit(failed ? 1 : 0)
