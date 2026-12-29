// Several saved resumes (#650), end to end: the built extension on two computers and in
// own-key mode, the functions served against the mock Anthropic server, made-up Lever postings.
// Usage, from extension/, with the local stack running and an extension built with
// `vite build --mode localdb` (stops any running `functions serve`):
//   pnpm e2e:multiple-resumes [--out <dir>] [--video <dir>]
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import JSZip from 'jszip'
import type { BrowserContext, Page } from 'playwright'
import type { ResumeData } from '../src/types'
import { freePort, serveTestFunctions } from '../../backend/scripts/serve-test-functions.mjs'
import { startMockAnthropic } from '../../backend/tests/mock-anthropic'
import { launchExtension, readTab, seedOwnKey } from './e2e'
import { API, account, deleteAccounts, generationCount, savedResumes } from './e2e-accounts'
import { frontDesk, officeManager, resumeLines, textResume, type Version } from './e2e-resumes'

const args = process.argv.slice(2)
const arg = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined)
const out = arg('--out') ?? join(tmpdir(), 'cover-me-e2e-multiple-resumes')
const video = arg('--video')
mkdirSync(out, { recursive: true })

class Failed extends Error {}
function check(ok: boolean, what: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`)
  if (!ok) throw new Failed(what)
}

let stepName = ''
async function step(page: Page, name: string) {
  stepName = name
  console.log(`Step: ${name}`)
  await look(page)
}
async function look(page: Page) {
  if (!video) return
  await page.evaluate((text) => {
    const bar = document.getElementById('e2e-step') ?? document.body.appendChild(Object.assign(document.createElement('div'), { id: 'e2e-step' }))
    bar.textContent = text
    bar.style.cssText = 'position:fixed;left:60px;top:80px;width:300px;font:600 22px/1.35 system-ui;color:#111;background:#fff;padding:20px;border-radius:12px;z-index:99999'
  }, stepName)
  await page.waitForTimeout(1800)
}

const posting = (n: number, title: string, description: string) => ({ url: `https://jobs.lever.co/harborpine/7d1c2a9e-0000-4000-8000-00000000650${n}`, title, description: description.repeat(3) })
const FRONT_DESK_JOB = posting(1, 'Patient Services Coordinator', 'Harbor & Pine is hiring a patient services coordinator to greet patients, book visits and check insurance at our Portland clinic. ')
const OFFICE_JOB = posting(2, 'Office Manager', 'Harbor & Pine is hiring an office manager to run our Portland studio: vendors, supplies, payroll and a small admin team. ')
type Job = typeof OFFICE_JOB

const page = (job: Job) => `<!doctype html><html><head><title>Harbor & Pine - ${job.title}</title>
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'JobPosting', title: job.title, description: job.description, hiringOrganization: { '@type': 'Organization', name: 'Harbor & Pine' } })}</script></head>
<body><div class="posting-headline"><h2>${job.title}</h2></div><div class="section page-centered"><p>${job.description}</p></div></body></html>`

async function wordFile(lines: string[]): Promise<Buffer> {
  const body = lines.map((t) => `<w:p><w:r><w:t xml:space="preserve">${t.replace(/&/g, '&amp;')}</w:t></w:r></w:p>`).join('')
  const zip = new JSZip()
  zip.file('[Content_Types].xml', '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>')
  zip.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr/></w:body></w:document>`)
  return zip.generateAsync({ type: 'nodebuffer' })
}
async function wordText(path: string): Promise<string> {
  const xml = await (await JSZip.loadAsync(readFileSync(path))).file('word/document.xml')!.async('string')
  return [...xml.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((m) => m[1]).join('\n')
}
const files = join(out, 'files')
mkdirSync(files, { recursive: true })
async function save(name: string, content: string | Buffer) {
  writeFileSync(join(files, name), content)
  return join(files, name)
}
const frontDeskFile = await save('front-desk.docx', await wordFile(resumeLines(frontDesk)))
const officeFile = await save('office-manager.docx', await wordFile(resumeLines(officeManager)))
const officeAgain = await save('office-manager-final.docx', readFileSync(officeFile))
const text = (name: string, work: string) => save(name, textResume(work))
const billing = await text('billing.txt', 'Billing Clerk, Larkspur Family Practice')
const school = await text('school-office.txt', 'School Secretary, Maple Hill School')
const events = await text('events.txt', 'Event Assistant, Fernwood Hall')
const volunteer = await text('volunteer.txt', 'Volunteer Lead, Riverside Food Bank')
const library = await text('library.txt', 'Library Assistant, Oakdale Library')
const travel = await text('travel.txt', 'Travel Booker, Bluebird Travel')

const tab = (popup: Page, name: 'Generate' | 'Resume' | 'History' | 'Settings') => popup.locator('.nav').getByRole('button', { name }).click()
const cards = (popup: Page) => popup.locator('.resume-card')
const names = (popup: Page) => cards(popup).locator('.resume-name').allTextContents()
const card = (popup: Page, name: string) => popup.getByRole('region', { name, exact: true })
const selected = async (popup: Page) => (await popup.locator('section.resume-card.selected .resume-name').textContent())?.trim()
const sees = (popup: Page, words: string | RegExp, timeout = 15_000) => popup.getByText(words).first().waitFor({ timeout }).then(() => true, () => false)

const template = (popup: Page, name: string) => card(popup, name).locator('.layout-bar strong')
const ticked = (popup: Page, name: string) => card(popup, name).locator('.layout-details input[type=radio]:checked').evaluateAll((all) => all.map((i) => (i as HTMLInputElement).value).join())
async function use(popup: Page, name: string) {
  await card(popup, name).locator('.resume-name').click()
  await popup.locator('section.resume-card.selected', { hasText: name }).waitFor()
}
async function pickTemplate(popup: Page, resume: string, name: string) {
  if (!await card(popup, resume).locator('.layout-details').getAttribute('open').then((o) => o !== null)) await card(popup, resume).locator('.layout-bar').click()
  await card(popup, resume).locator('.template-option', { hasText: name }).click()
  await template(popup, resume).getByText(name).waitFor()
}

async function upload(popup: Page, file: string, button: RegExp = /^(Choose a file|Add another resume)$/) {
  const add = popup.getByRole('button', { name: button })
  await popup.locator('input[type=file]').waitFor({ state: 'attached' })
  if (!await add.isVisible()) return popup.locator('input[type=file]').setInputFiles(file)
  const [chooser] = await Promise.all([popup.waitForEvent('filechooser'), add.click()])
  await chooser.setFiles(file)
}
// page.waitForFunction takes an async check's promise as true, so it can't wait on storage (#650).
async function stored(popup: Page, ready: (all: ResumeData[]) => boolean) {
  for (const end = Date.now() + 30_000; Date.now() < end; await popup.waitForTimeout(100)) {
    const all = await popup.evaluate(async () => {
      const { resume, otherResumes } = await chrome.storage.local.get(['resume', 'otherResumes'])
      return [...(resume ? [resume] : []), ...(otherResumes ?? [])]
    })
    if (ready(all)) return
  }
  throw new Error('The saved resumes never got there')
}
async function add(popup: Page, file: string) {
  const name = file.split(/[\\/]/).pop()!
  await upload(popup, file)
  await cards(popup).filter({ hasText: name }).first().waitFor()
  await stored(popup, ([r]) => r?.filename === name && r.design?.status !== 'checking')
  await popup.getByText('Reading your resume…').waitFor({ state: 'detached' })
}
async function switchTo(popup: Page, name: string) {
  await popup.getByRole('button', { name: /Switch resume$/ }).click()
  await look(popup)
  await popup.getByRole('menuitemradio', { name: new RegExp(`^${name}`) }).click()
  await using(popup, name)
}
const using = (popup: Page, name: string) => popup.locator('.using-line', { hasText: name }).waitFor().then(() => true, () => false)

const showsJob = (popup: Page, posting: Job) => popup.locator('.posting-card .posting-title', { hasText: posting.title }).waitFor()
async function openJob(popup: Page, job: Page, posting: Job) {
  await job.goto(posting.url)
  await showsJob(popup, posting)
}
async function startOver(popup: Page) {
  await popup.getByRole('button', { name: /^(Write another|Tailor another|Next job)$/ }).click()
}
async function letterFrom(popup: Page, version: Version, button = 'Generate Cover Letter') {
  await popup.getByRole('button', { name: button, exact: true }).click()
  await popup.locator('.progress-steps, [role=status]').first().waitFor({ timeout: 10_000 }).catch(() => {})
  await popup.getByRole('button', { name: /^(Write another|Next job)$/ }).waitFor({ timeout: 60_000 })
  return (await popup.locator('.letter-text').first().textContent() ?? '').includes(version.employer)
}

const mockPort = await freePort()
const mock = await startMockAnthropic(Number(mockPort))
const MOCK = `http://127.0.0.1:${mockPort}`
await fetch(`${MOCK}/__mock/personas`, { method: 'POST', body: JSON.stringify([frontDesk, officeManager]) })
const modelCalls = async () => ((await (await fetch(`${MOCK}/__mock/requests`)).json()) as unknown[]).length
const { stop, log } = await serveTestFunctions(mockPort)

const open: { ctx: BrowserContext; name: string; popup: Page }[] = []
async function computer(name: string) {
  const x = await launchExtension({ hosts: ['https://jobs.lever.co/*'], videoDir: video && join(video, name) })
  for (const job of [FRONT_DESK_JOB, OFFICE_JOB]) await x.ctx.route(job.url, (route) => route.fulfill({ contentType: 'text/html', body: page(job) }))
  x.ctx.setDefaultTimeout(15_000)
  const popup = await x.ctx.newPage()
  await popup.setViewportSize(video ? { width: 1280, height: 800 } : { width: 380, height: 640 })
  await popup.goto(x.popupUrl)
  open.push({ ctx: x.ctx, name, popup })
  return { ctx: x.ctx, popup }
}
async function signInOn(popup: Page, a: { email: string; password: string }) {
  await tab(popup, 'Settings')
  await popup.getByPlaceholder('you@example.com').fill(a.email)
  await popup.locator('input[type=password]').fill(a.password)
  await popup.locator('input[type=password]').press('Enter')
  await popup.getByText(a.email).first().waitFor({ timeout: 30_000 })
}
async function signOut(popup: Page) {
  await tab(popup, 'Settings')
  await popup.getByRole('button', { name: 'Sign out', exact: true }).click()
  await popup.getByPlaceholder('you@example.com').waitFor()
}
const shot = async (popup: Page, name: string) => {
  await popup.waitForTimeout(500)
  await popup.screenshot({ path: join(out, `${name}.png`) })
}

let failed: unknown
try {
  const pro = await account('hosted_pro')
  const { ctx, popup } = await computer('1-first-computer')
  await signInOn(popup, pro)

  await tab(popup, 'Resume')
  await step(popup, 'Save two resumes: both stay, and the new one is selected')
  await add(popup, frontDeskFile)
  await shot(popup, '01-one-resume')
  await look(popup)
  await add(popup, officeFile)
  await shot(popup, '02-two-resumes')
  check((await names(popup)).join() === 'office-manager.docx,front-desk.docx', `both resumes are on the Resume tab (${await names(popup)})`)
  check(await selected(popup) === 'office-manager.docx', 'the one just uploaded is selected')
  await look(popup)

  const job = await ctx.newPage()
  if (video) await job.setViewportSize({ width: 1280, height: 800 })
  await job.goto(FRONT_DESK_JOB.url)
  await popup.bringToFront()
  await tab(popup, 'Generate')
  await readTab(popup, job, { pageReadAgreed: true })
  await showsJob(popup, FRONT_DESK_JOB)

  await step(popup, 'Switch resumes on Generate: no upload, no AI call, nothing counted')
  const [callsBefore, countBefore] = [await modelCalls(), await generationCount(pro.id)]
  await shot(popup, '03-using-line')
  await switchTo(popup, 'front-desk.docx')
  check(await using(popup, 'front-desk.docx'), 'Generate says it will use front-desk.docx')
  await popup.waitForTimeout(1500)
  check(await modelCalls() === callsBefore, 'switching made no AI call')
  check(await generationCount(pro.id) === countBefore, 'switching did not count as a generation')
  await look(popup)

  await step(popup, 'The letter and the tailored resume come from the selected resume')
  check(await letterFrom(popup, frontDesk), `the letter is about ${frontDesk.employer}, from front-desk.docx`)
  await shot(popup, '04-letter-from-front-desk')
  await look(popup)
  await startOver(popup)
  await popup.getByRole('button', { name: 'Tailor Resume to Job' }).click()
  await popup.locator('.changes-card').waitFor({ timeout: 60_000 })
  await look(popup)
  await startOver(popup)

  await openJob(popup, job, OFFICE_JOB)
  check(await using(popup, 'front-desk.docx'), 'front-desk.docx stays selected on the next job')
  await switchTo(popup, 'office-manager.docx')
  check(await letterFrom(popup, officeManager), `the next letter is about ${officeManager.employer}, from office-manager.docx`)
  await startOver(popup)

  await step(popup, 'Redo the first job: it uses the resume that job was made from')
  await openJob(popup, job, FRONT_DESK_JOB)
  check(await using(popup, 'front-desk.docx'), 'Generate shows front-desk.docx for this job, before the tap')
  await shot(popup, '05-earlier-job')
  await look(popup)
  check(await letterFrom(popup, frontDesk), `the redo is about ${frontDesk.employer} again`)
  await startOver(popup)
  await tab(popup, 'Resume')
  check(await selected(popup) === 'office-manager.docx', 'office-manager.docx is still the selected resume')

  await step(popup, 'Each resume keeps its own template')
  await pickTemplate(popup, 'office-manager.docx', 'Modern')
  await look(popup)
  await use(popup, 'front-desk.docx')
  check(await template(popup, 'front-desk.docx').textContent() === 'Your design', 'front-desk.docx still uses its own design')
  await look(popup)
  await pickTemplate(popup, 'front-desk.docx', 'Compact')
  check(await ticked(popup, 'front-desk.docx') === 'compact', 'picking Compact unticks Your design')
  await card(popup, 'front-desk.docx').locator('.design-option').click()
  await template(popup, 'front-desk.docx').getByText('Your design').waitFor()
  check(await ticked(popup, 'front-desk.docx') === 'yours', 'picking Your design unticks Compact')
  await card(popup, 'front-desk.docx').getByRole('radio', { name: /^Your design/ }).press('ArrowUp')
  await template(popup, 'front-desk.docx').getByText('Minimal').waitFor()
  check(await ticked(popup, 'front-desk.docx') === 'minimal', 'the arrow keys move the tick between them')
  await pickTemplate(popup, 'front-desk.docx', 'Compact')
  await use(popup, 'office-manager.docx')
  check(await template(popup, 'office-manager.docx').textContent() === 'Modern', 'back on office-manager.docx, Modern is still picked')
  await shot(popup, '05b-own-template')
  await look(popup)
  await tab(popup, 'Generate')
  await openJob(popup, job, OFFICE_JOB)
  await popup.getByRole('button', { name: 'Tailor Resume to Job' }).click()
  await popup.locator('.changes-card').waitFor({ timeout: 60_000 })
  const onResult = popup.locator('.template-picker')
  check(await onResult.locator('.template-current-name').textContent() === 'Modern', 'a resume tailored from office-manager.docx comes out in Modern')
  await onResult.locator('summary').click()
  await onResult.locator('.template-option', { hasText: 'Minimal' }).click()
  await look(popup)
  await startOver(popup)
  await tab(popup, 'Resume')
  await template(popup, 'office-manager.docx').getByText('Minimal').waitFor()
  check(true, 'Minimal picked on the finished resume is kept for office-manager.docx')
  await use(popup, 'front-desk.docx')
  check(await template(popup, 'front-desk.docx').textContent() === 'Compact', 'front-desk.docx still has Compact')
  await look(popup)
  await tab(popup, 'Generate')
  await using(popup, 'office-manager.docx')
  await popup.locator('.tailor-section .tailor-summary').click()
  await popup.locator('.layout-line').getByRole('button', { name: 'Change' }).click()
  await card(popup, 'office-manager.docx').locator('.layout-details[open]').waitFor()
  check(await selected(popup) === 'office-manager.docx', "Change on Generate opens the template of that job's own resume")
  await look(popup)
  await use(popup, 'front-desk.docx')

  await step(popup, 'Upload a saved file under a new name: nothing is added')
  await upload(popup, officeAgain)
  check(await sees(popup, "You already have this one. It's selected now."), 'Cover Me says they already have this one')
  check((await names(popup)).length === 2, 'there are still two resumes')
  check(/^office-manager/.test(await selected(popup) ?? ''), 'the matching resume is selected')
  await shot(popup, '06-already-have-it')
  await look(popup)

  await step(popup, 'Give a resume a name')
  await popup.getByRole('button', { name: 'More for front-desk.docx' }).click()
  await popup.getByRole('menuitem', { name: 'Rename' }).click()
  await popup.getByLabel('Name for front-desk.docx').fill('Clinic jobs')
  await shot(popup, '07-rename')
  await popup.getByRole('button', { name: 'Save name' }).click()
  await card(popup, 'Clinic jobs').waitFor()
  await look(popup)

  await step(popup, 'Add a sixth: Cover Me asks which one to replace')
  for (const file of [billing, school, events]) await add(popup, file)
  await shot(popup, '08-five-resumes')
  await upload(popup, volunteer)
  const chooser = popup.getByRole('group', { name: 'Which resume should volunteer.txt replace?' })
  await chooser.waitFor()
  await shot(popup, '09-which-to-replace')
  await look(popup)
  await chooser.getByRole('button', { name: 'Cancel' }).click()
  check((await names(popup)).length === 5 && !(await names(popup)).includes('volunteer.txt'), 'Cancel leaves the five as they were')
  await upload(popup, volunteer)
  await chooser.getByRole('radio', { name: /^events\.txt/ }).check()
  await chooser.getByRole('button', { name: 'Replace it' }).click()
  await card(popup, 'volunteer.txt').waitFor()
  check((await names(popup)).length === 5 && !(await names(popup)).includes('events.txt'), 'volunteer.txt took the place of events.txt')
  check(await selected(popup) === 'volunteer.txt', 'the sixth resume is selected')
  await look(popup)
  await stored(popup, (all) => all.every((r) => !r.unsent && !r.unsentPick && r.unsentName === undefined))

  const second = await computer('2-second-computer')
  await signInOn(second.popup, pro)
  await tab(second.popup, 'Resume')
  await cards(second.popup).nth(4).waitFor({ timeout: 30_000 })
  await step(second.popup, 'Sign in on a second computer: every resume, the pick and the Word design are there')
  check([...await names(second.popup)].sort().join() === [...await names(popup)].sort().join(), `the same five resumes (${await names(second.popup)})`)
  check(await selected(second.popup) === 'volunteer.txt', 'the same one is selected')
  await shot(second.popup, '10-second-computer')
  await use(second.popup, 'Clinic jobs')
  await template(second.popup, 'Clinic jobs').getByText('Your design').waitFor({ timeout: 30_000 })
  check(true, "the Word file's design can be used on the second computer")
  await look(second.popup)
  await stored(second.popup, ([r]) => !r!.unsentPick)

  await popup.reload()
  await tab(popup, 'Resume')
  await step(popup, 'Remove a resume: what was made from it stays, and still downloads as Word')
  await popup.locator('section.resume-card.selected', { hasText: 'Clinic jobs' }).waitFor({ timeout: 30_000 })
  check(true, 'the pick made on the second computer arrived')
  await popup.getByRole('button', { name: 'More for Clinic jobs' }).click()
  await popup.getByRole('menuitem', { name: 'Remove' }).click()
  await shot(popup, '11-remove')
  await look(popup)
  await popup.getByRole('group', { name: 'Remove Clinic jobs?' }).getByRole('button', { name: 'Remove' }).click()
  await card(popup, 'Clinic jobs').waitFor({ state: 'detached' })
  check(await selected(popup) === 'volunteer.txt', 'the most recently used of the rest is selected')
  await Promise.all([popup.waitForResponse(/\/functions\/v1\/applications/), tab(popup, 'History')])
  await popup.waitForTimeout(500)
  const made = popup.locator('.job-card', { hasText: FRONT_DESK_JOB.title })
  await made.getByRole('button', { name: 'View' }).click()
  await made.getByText('Tailored Resume', { exact: true }).waitFor()
  check(await made.getByText(/^Cover Letter/).count() >= 1, 'the letters made from it are still in History')
  await made.getByRole('button', { name: 'Download', exact: true }).click()
  await shot(popup, '12-history-after-remove')
  await look(popup)
  const [word] = await Promise.all([popup.waitForEvent('download'), popup.getByRole('menuitem', { name: /^Word/ }).click()])
  await word.saveAs(join(out, 'tailored.docx'))
  const tailored = await wordText(join(out, 'tailored.docx'))
  check(tailored.includes(frontDesk.employer) && tailored.includes(resumeLines(frontDesk)[0]), 'the tailored resume still downloads as Word in its own design')

  await step(popup, 'The earlier job now says it will use the selected resume')
  await tab(popup, 'Generate')
  // Opened as a page, the popup follows the focused window, and the reload above can leave it on itself (#650).
  await readTab(popup, job, { pageReadAgreed: true })
  await openJob(popup, job, FRONT_DESK_JOB)
  check(await using(popup, 'volunteer.txt'), 'Generate shows volunteer.txt before the tap')
  await shot(popup, '13-earlier-job-after-remove')
  await look(popup)

  const third = await computer('3-another-computer')
  await tab(third.popup, 'Resume')
  await third.popup.locator('input[type=file]').waitFor({ state: 'attached' })
  await add(third.popup, library)
  await add(third.popup, travel)
  await signInOn(third.popup, pro)
  await tab(third.popup, 'Resume')
  await step(third.popup, 'Sign in with more than 5 in total: Cover Me asks which to keep')
  const keep = third.popup.getByRole('group', { name: 'Which resumes do you want to keep?' })
  await keep.waitFor({ timeout: 30_000 })
  check(await keep.getByRole('checkbox').count() === 6, `all six are listed (${await keep.getByRole('checkbox').count()})`)
  check(await keep.getByRole('checkbox', { checked: true }).count() === 5, 'five are ticked to start with')
  await shot(third.popup, '14-which-to-keep')
  await look(third.popup)
  await tab(third.popup, 'Generate')
  await third.popup.getByText('You have 6 resumes').waitFor()
  await shot(third.popup, '15-notice-on-generate')
  await third.popup.getByRole('button', { name: 'Choose which to keep' }).click()
  await keep.getByRole('button', { name: /^Keep these 5/ }).click()
  await cards(third.popup).nth(4).waitFor({ timeout: 30_000 })
  check((await names(third.popup)).length === 5, 'five are left after choosing')
  await look(third.popup)

  const friend = await account()
  await signOut(third.popup)
  await tab(third.popup, 'Resume')
  await step(third.popup, 'A resume uploaded while signed out on a shared computer goes to no account')
  await upload(third.popup, events)
  await third.popup.getByRole('group', { name: 'Which resume should events.txt replace?' }).getByRole('radio', { name: /^travel\.txt/ }).check()
  await look(third.popup)
  await third.popup.getByRole('button', { name: 'Replace it' }).click()
  await card(third.popup, 'events.txt').waitFor()
  check((await names(third.popup)).length === 5 && !(await names(third.popup)).includes('travel.txt'), 'signed out, events.txt took the place of travel.txt on this computer')
  await look(third.popup)
  const before = await savedResumes(pro.id)
  await signInOn(third.popup, friend)
  await tab(third.popup, 'Resume')
  check(await sees(third.popup, 'Upload your resume'), 'a second person signing in sees no resume from before')
  check(await savedResumes(friend.id) === '[]', 'the second account has no resume on the server')
  await signOut(third.popup)
  await signInOn(third.popup, pro)
  await tab(third.popup, 'Resume')
  await card(third.popup, 'travel.txt').waitFor({ timeout: 30_000 })
  check(!(await names(third.popup)).includes('events.txt'), 'the first person has travel.txt back, and no events.txt')
  check(await savedResumes(pro.id) === before, 'nothing on the first account changed')
  await shot(third.popup, '16-signed-out-upload')
  await look(third.popup)

  const own = await computer('4-own-key')
  const sent: string[] = []
  own.ctx.on('request', (r) => { if (r.url().startsWith(API)) sent.push(r.url()) })
  await own.ctx.route('https://api.anthropic.com/**', async (route) => {
    await route.fulfill({ response: await route.fetch({ url: MOCK + new URL(route.request().url()).pathname }) })
  })
  await seedOwnKey(own.popup, { provider: 'claude', apiKey: 'sk-ant-e2e-multiple-resumes', resumeText: textResume('Billing Clerk, Larkspur Family Practice') })
  await tab(own.popup, 'Resume')
  await step(own.popup, 'With your own key: the same, and nothing goes to the server')
  await add(own.popup, frontDeskFile)
  await add(own.popup, officeFile)
  check((await names(own.popup)).length === 3, `the resume from before and both uploads are kept (${await names(own.popup)})`)
  await upload(own.popup, officeAgain)
  check(await sees(own.popup, "You already have this one. It's selected now."), 'a resume uploaded twice is not added')
  const ownJob = await own.ctx.newPage()
  if (video) await ownJob.setViewportSize({ width: 1280, height: 800 })
  await ownJob.goto(FRONT_DESK_JOB.url)
  await own.popup.bringToFront()
  await tab(own.popup, 'Generate')
  await readTab(own.popup, ownJob, { pageReadAgreed: true })
  await showsJob(own.popup, FRONT_DESK_JOB)
  await switchTo(own.popup, 'front-desk.docx')
  check(await letterFrom(own.popup, frontDesk), `the letter is about ${frontDesk.employer}, from front-desk.docx`)
  await shot(own.popup, '17-own-key-letter')
  await look(own.popup)
  await tab(own.popup, 'Resume')
  await own.popup.getByRole('button', { name: 'More for front-desk.docx' }).click()
  await own.popup.getByRole('menuitem', { name: 'Remove' }).click()
  await own.popup.getByRole('button', { name: 'Remove', exact: true }).click()
  await card(own.popup, 'front-desk.docx').waitFor({ state: 'detached' })
  const toResume = sent.filter((u) => /\/functions\/v1\/(resume|generate|tailor|answer)/.test(u))
  check(toResume.length === 0, `no resume, letter or tailoring request reached the server (${toResume})`)
} catch (err) {
  failed = err
  console.log(`Failed at: ${stepName}`)
  for (const { popup, name } of open) await popup.screenshot({ path: join(out, `failed-${name}.png`) }).catch(() => {})
  if (!(err instanceof Failed)) console.log(err, '\nfunctions log:', log().slice(-3000))
} finally {
  for (const { ctx, name, popup } of open) {
    await ctx.close()
    if (video) copyFileSync(await popup.video()!.path(), join(video, `${name}.webm`))
  }
  await deleteAccounts()
  stop()
  mock.close()
}

console.log(failed ? `Failed. Screenshots in ${out}` : `All checks passed. Screenshots in ${out}`)
process.exit(failed ? 1 : 0)
