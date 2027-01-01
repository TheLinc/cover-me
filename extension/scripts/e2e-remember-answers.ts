// #686. Usage, from extension/ after `vite build --mode localdb`:
//   pnpm e2e:remember-answers [--out <dir>] [--record]
import { mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Page } from 'playwright'
import type { ParsedResume } from '../src/types'
import { generateFromPastedJob, launchExtension, seedOwnKey } from './e2e'

const args = process.argv.slice(2)
const record = args.includes('--record')
const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : join(tmpdir(), 'cover-me-e2e-remember-answers')
mkdirSync(out, { recursive: true })
let failed = 0

function check(ok: boolean, what: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`)
  if (!ok) failed++
}

const parsed = {
  name: 'Dana Reyes', email: 'dana@example.com', phone: '', website: '', education: [], otherSections: [], sectionOrder: ['experience', 'skills'], linksKept: true, parseVersion: 1,
  experience: [
    { title: 'Office Manager', company: 'Harbor & Pine', location: '', dates: '2019 - 2026', bullets: ['Ran the front office for 14 staff', 'Ordered supplies and booked travel'] },
    { title: 'Receptionist', company: 'Lakeside Dental', location: '', dates: '2016 - 2019', bullets: ['Checked in 60 patients a day'] },
  ],
  skills: 'Excel, Scheduling',
} as unknown as ParsedResume

interface Job { title: string; company: string; description: string; missing: string[] }
const office: Job = { title: 'Office Administrator', company: 'Brightline Legal', missing: ['SAP', 'QuickBooks', 'Tableau or Power BI', 'Vendor contracts'], description: 'Brightline Legal needs an office administrator who knows Excel, SAP, QuickBooks, vendor contracts, and Tableau or Power BI. '.repeat(3) }
const clinic: Job = { title: 'Clinic Coordinator', company: 'Oakview Clinic', missing: ['QuickBooks', 'SAP', 'Gusto', 'Workday'], description: 'Oakview Clinic needs a coordinator who knows Excel, QuickBooks, SAP, Gusto and Workday. '.repeat(3) }
const plain: Job = { title: 'Front Desk Lead', company: 'Mapleton Hotel', missing: ['Opera'], description: 'Mapleton Hotel needs a front desk lead who is calm with guests, spreads the word about events and knows Opera. '.repeat(3) }

let current = office
let current_resume = parsed
const prompts: string[] = []
const FACT = 'At Harbor & Pine, as Office Manager, my work included QuickBooks: Billed 40 clients a week.'

function answer(prompt: string): object | string {
  if (prompt.startsWith('TOOL TIES')) return { ties: [] }
  if (prompt.startsWith('RESUME MATCH')) return { tier1Covered: ['Excel'], tier1Missing: current.missing, tier2Covered: [], tier2Missing: [], gatingGaps: [] }
  if (prompt.startsWith('RESUME CHECK')) return { fixes: [] }
  if (!prompt.includes('"experience"')) return 'Dear Oakview Clinic,\n\nI ran the front office for 14 staff at Harbor & Pine.\n\nDana Reyes'
  const told = prompt.includes(FACT)
  return {
    summary: '', experience: current_resume.experience.flatMap((e, job) => e.bullets.map((text, i) => ({ job, text: told && job === 0 && i === 1 ? 'Billed 40 clients a week in QuickBooks' : text }))),
    skills: ['Excel', 'Scheduling'].map((skill) => ({ skill })),
  }
}

const x = await launchExtension({ headless: !record, ...(record && { videoDir: out }) })
const popup: Page = await x.ctx.newPage()
const outside: string[] = []
x.ctx.on('request', (r) => { if (/^https?:/.test(r.url()) && !r.url().startsWith('https://api.anthropic.com/')) outside.push(`${r.method()} ${r.url()}`) })

async function step(name: string) {
  console.log(`-- ${name}`)
  if (!record) return
  await popup.evaluate((text) => {
    const bar = document.getElementById('e2e-step') ?? document.body.appendChild(Object.assign(document.createElement('div'), { id: 'e2e-step' }))
    bar.textContent = text
    bar.style.cssText = 'position:fixed;inset:0 0 auto 0;z-index:9999;padding:10px 14px;background:#fff;color:#111;font:600 14px/1.35 system-ui'
  }, name)
  await popup.waitForTimeout(3000)
}

const text = (p: ParsedResume) => [p.name, ...p.experience.flatMap((e) => [`${e.title}, ${e.company}`, ...e.bullets]), p.skills].join('\n')

async function make(job: Job, button = 'Tailor Resume to Job', resume = parsed) {
  current = job
  current_resume = resume
  prompts.length = 0
  await popup.evaluate(async ({ parsed, text }) => {
    const all = await chrome.storage.local.get(null)
    await chrome.storage.local.remove(Object.keys(all).filter((k) => /^(generatePage|tailorJob|coverJob)/.test(k)))
    await chrome.storage.local.set({ activePage: 'generate', pageReadAgreed: true, resume: { text, filename: 'resume.pdf', updatedAt: new Date().toISOString(), parsed } })
  }, { parsed: resume, text: text(resume) })
  await popup.reload()
  await generateFromPastedJob(popup, job, button)
}
const tailor = async (job: Job, resume = parsed) => {
  await make(job, undefined, resume)
  await popup.locator('.ats-result').waitFor()
  await popup.locator('#missing-skills').waitFor()
}

const card = popup.locator('#missing-skills')
const chip = (name: string) => card.locator('.chip-pick', { hasText: new RegExp(`^[+✓] ${name}$`) })
const chips = () => card.locator('.chip-pick').allInnerTexts()
const button = (name: string | RegExp) => card.getByRole('button', { name })
const sent = () => prompts.join('\n====\n')
const latest = () => popup.evaluate(async () => {
  const { tailoredHistory } = await chrome.storage.local.get('tailoredHistory') as { tailoredHistory: { resume: { skills?: string; atsGaps?: string[]; fromAnswers?: string[]; experience: { bullets: string[] }[] } }[] }
  return tailoredHistory[0].resume
})
const answers = () => popup.evaluate(async () => {
  const { savedAnswers } = await chrome.storage.local.get('savedAnswers') as { savedAnswers?: Record<string, { list: { answers: { skill: string; have: boolean; jobs: { company: string; did: string }[] }[] } }> }
  return Object.fromEntries((savedAnswers?.['own-key']?.list.answers ?? []).map((a) => [a.skill, a.have ? a.jobs.map((j) => `${j.company}: ${j.did}`).join('; ') || 'yes' : 'no']))
})
async function until(ok: () => Promise<boolean>, what: string) {
  const end = Date.now() + 5000
  while (!await ok()) {
    if (Date.now() > end) return check(false, what)
    await popup.waitForTimeout(50)
  }
  check(true, what)
}
const focused = () => popup.evaluate(() => `${document.activeElement?.tagName} ${document.activeElement?.textContent}`)
// A hidden browser paints about once a second, so this reads the animation the card starts, not its frames (#686).
async function smooth(act: () => Promise<unknown>, what: string) {
  const height = () => card.evaluate((el) => Math.round(el.getBoundingClientRect().height))
  await popup.waitForTimeout(1500)
  await card.evaluate((el) => {
    const moves: string[] = []
    Object.assign(window, { moves })
    const { animate } = Element.prototype
    el.animate = (frames, options) => {
      moves.push((frames as Keyframe[]).map((f) => parseInt(String(f.height))).join())
      return animate.call(el, frames, options)
    }
  })
  const from = await height()
  await act()
  await popup.waitForTimeout(1500)
  await card.evaluate((el) => el.getAnimations().forEach((a) => a.finish()))
  const to = await height()
  const moves = await popup.evaluate(() => (window as unknown as { moves: string[] }).moves)
  check(from !== to && moves[0]?.startsWith(`${from},`) && moves[moves.length - 1].endsWith(`,${to}`), `${what} (${from} to ${to}, animated ${moves.join(' then ')})`)
}
let shots = 0
async function shot() {
  await popup.waitForTimeout(400)
  await popup.screenshot({ path: join(out, `${++shots}.png`) })
}

try {
  await popup.setViewportSize({ width: 420, height: 800 })
  await x.ctx.route('https://api.anthropic.com/**', async (route) => {
    const body = route.request().postDataJSON() as { messages: { content: string | { text?: string }[] }[] }
    const content = body.messages[0].content
    const prompt = typeof content === 'string' ? content : content.map((c) => c.text ?? '').join('\n')
    prompts.push(prompt)
    const reply = answer(prompt)
    const delta = { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: typeof reply === 'string' ? reply : JSON.stringify(reply) } }
    await route.fulfill({ status: 200, contentType: 'text/event-stream', body: `data: ${JSON.stringify(delta)}\n\ndata: {"type":"message_stop"}\n\n` })
  })
  await popup.goto(x.popupUrl)
  await popup.goto(`${x.popupUrl}?tab=${await popup.evaluate(async () => (await chrome.tabs.getCurrent())!.id)}`)
  await seedOwnKey(popup, { provider: 'claude', apiKey: 'sk-ant-e2e', resumeText: text(parsed) })
  popup.setDefaultTimeout(8000)
  outside.length = 0

  await tailor(office)
  await step('This job asks for skills the resume does not show. A choice of two is two chips')
  check((await chips()).join() === '+ SAP,+ QuickBooks,+ Tableau,+ Power BI,+ Vendor contracts', `the card offers each skill once (${(await chips()).join()})`)
  await card.scrollIntoViewIfNeeded()
  await shot()

  await step('One tap adds QuickBooks to this resume. Then it asks which job')
  await smooth(() => chip('QuickBooks').click(), 'the card grows smoothly to the question')
  await card.getByRole('heading', { name: /Which job was this at/ }).waitFor()
  await until(async () => (await latest()).skills === 'Excel, Scheduling, QuickBooks', 'QuickBooks is in Skills right away')
  check(await focused() === 'H4 Which job was this at? (optional) QuickBooks', `keyboard focus moves to the question (${await focused()})`)
  await shot()
  await button('Harbor & Pine').click()
  await card.getByLabel(/What did you do there/).waitFor()
  await until(async () => (await answers()).QuickBooks === 'Harbor & Pine: ', 'the job is saved with the tap')
  await card.getByLabel(/What did you do there/).fill('Billed 40 clients a week')
  await shot()
  await smooth(() => button('Save').click(), 'and to what was saved')
  await until(async () => (await answers()).QuickBooks === 'Harbor & Pine: Billed 40 clients a week', 'what they did is saved')
  await until(async () => await focused() === 'H3 Have you used any of these?', 'and focus goes back to the card')

  await step('Tapping Tableau covers "Tableau or Power BI"')
  await chip('Tableau').click()
  await button('Somewhere else').click()
  await until(async () => !(await latest()).atsGaps!.includes('Tableau or Power BI'), 'the whole requirement is cleared')
  check(await chip('Power BI').count() === 0, 'Power BI is not asked about any more')
  await shot()

  await step('One link says no to the rest, by name')
  await button("I haven't used SAP or Vendor contracts").click()
  await card.getByText("Won't ask again: SAP and Vendor contracts.").waitFor()
  await until(async () => (await answers()).SAP === 'no', 'the No is saved')
  await shot()
  await button('Undo').click()
  await chip('SAP').waitFor()
  check((await answers()).SAP === undefined, 'Undo takes the No back')
  await button("I haven't used SAP or Vendor contracts").click()
  await card.getByRole('heading', { name: 'Got it. Cover Me will remember.' }).waitFor()

  await step('"Add what you did to this resume" writes what they did under that job')
  prompts.length = 0
  await button('Add what you did to this resume').click()
  await popup.locator('.remembered').waitFor()
  check(sent().includes(FACT), 'the writer gets the fact under its job')
  check(sent().includes('For the skills list only, not the summary: Tableau.'), 'a skill with no job goes in as a skill only')
  check((await latest()).experience[0].bullets[1] === 'Billed 40 clients a week in QuickBooks', 'the line is in the job history')
  await shot()

  await step('A week later, another job asks for QuickBooks, SAP and two new skills')
  await tailor(clinic)
  await popup.getByRole('heading', { name: 'Cover Me remembered 1 thing you told us' }).waitFor()
  check(sent().includes(FACT), 'the next resume gets the fact without asking')
  check(!/not the summary: Tableau|included Tableau/.test(sent()), 'a skill this job does not ask for stays out')
  check(!/(included|summary:) SAP/.test(sent()), 'a No never goes to the writer')
  check((await chips()).join() === '+ Gusto,+ Workday', `it asks only about the new skills (${(await chips()).join()})`)
  await popup.locator('.remembered').scrollIntoViewIfNeeded()
  await shot()

  await step('Back on a resume made before the answer, one tap adds it and taking it off forgets nothing')
  await tailor({ ...clinic, company: 'Hillside Clinic' })
  await popup.evaluate(async (skill) => {
    const { savedAnswers } = await chrome.storage.local.get('savedAnswers')
    savedAnswers['own-key'].list.answers.push({ skill, have: true, jobs: [{ company: 'Lakeside Dental', title: 'Receptionist', did: 'Ran payroll' }] })
    await chrome.storage.local.set({ savedAnswers })
  }, 'Gusto')
  await button("I haven't used Workday").waitFor()
  check(await chip('Gusto').getAttribute('aria-pressed') === 'false', 'Gusto is offered, not shown as on the resume')
  await chip('Gusto').click()
  await until(async () => (await latest()).skills!.includes('Gusto'), 'one tap puts it in Skills')
  await chip('Gusto').click()
  await until(async () => !(await latest()).skills!.includes('Gusto'), 'another takes it off')
  check((await answers()).Gusto === 'Lakeside Dental: Ran payroll', 'and the saved answer stays')
  await popup.evaluate(async () => {
    const { savedAnswers } = await chrome.storage.local.get('savedAnswers')
    savedAnswers['own-key'].list.answers.pop()
    await chrome.storage.local.set({ savedAnswers })
  })

  await step('Saying no to all of them')
  await tailor({ ...clinic, company: 'Fairview Clinic', missing: ['Asana', 'Jira'] })
  await button("I haven't used Asana or Jira").click()
  await card.getByText("You can change this under What you've told us on the Resume tab.").waitFor()
  await shot()
  await button('Undo').click()
  await chip('Asana').waitFor()

  await step('Tapping every skill without answering leaves the last question open')
  await card.evaluate((el) => {
    const titles = new Set<string>()
    Object.assign(window, { titles })
    new MutationObserver(() => titles.add(el.querySelector('h3')!.textContent!)).observe(el, { childList: true, subtree: true, characterData: true })
  })
  await chip('Asana').click()
  await card.getByRole('heading', { name: /Which job was this at.*Asana/ }).waitFor()
  const score = async () => (await popup.locator('.ats-result').innerText()).match(/(\d+) out of 100/)![1]
  const before = await score()
  await chip('Jira').click()
  await card.getByRole('heading', { name: /Which job was this at.*Jira/ }).waitFor()
  await shot()
  const status = () => card.locator('.answer-status').innerText()
  check(await status() === `Jira is now in this resume's Skills section. Your match went from ${before} to ${await score()}.`, `the last skill says what it did to the match (${await status()})`)
  check((await chips()).join() === '✓ Asana,✓ Jira', `both skills stay on the card (${(await chips()).join()})`)
  const titles = await popup.evaluate(() => [...(window as unknown as { titles: Set<string> }).titles].join())
  check(titles === 'Have you used any of these?', `and it never says it is done while it asks (${titles})`)
  await button('Somewhere else').click()
  const done = card.getByRole('heading', { name: 'Got it. Cover Me will remember.' })
  await done.waitFor()
  await button(/^Add the job ?: Asana$/).click()
  await card.getByRole('heading', { name: /Which job was this at.*Asana/ }).waitFor()
  check(await done.isVisible(), 'adding a job later keeps the finished card')
  check(await status() === "Asana is now in this resume's Skills section.", `and an earlier skill claims no change to the match (${await status()})`)
  await shot()

  await step('Tapping a skill on and off that Skills already had leaves it there')
  await tailor({ ...clinic, company: 'Maple Clinic', missing: ['Excel'] })
  const had = (await latest()).skills!
  await chip('Excel').click()
  await card.getByRole('heading', { name: /Which job was this at.*Excel/ }).waitFor()
  await chip('Excel').click()
  await until(async () => (await latest()).atsGaps!.includes('Excel'), 'taking it off makes it a missing skill again')
  check(had.startsWith('Excel') && (await latest()).skills === had, `and Skills still has it (${(await latest()).skills})`)

  await step('A cover letter and a posting that asks for none of it')
  await make(clinic, 'Generate Cover Letter')
  await popup.locator('.letter-gap-notice').waitFor({ timeout: 15000 }).catch(() => {})
  await until(async () => sent().includes(FACT), 'the letter gets the fact')
  check(await popup.locator('.letter-gap-notice', { hasText: 'SAP' }).count() === 0, 'the letter does not ask about SAP either')
  await tailor(plain)
  check(!/my work included |I have experience with|For the skills list only/.test(sent()), 'a job that names none of the skills gets no facts')
  check(await popup.locator('.remembered').count() === 0, 'and nothing says it was remembered')

  await step('A resume with no Skills section needs a job and a line for each skill')
  const bare = { ...parsed, skills: undefined, sectionOrder: ['experience'] } as unknown as ParsedResume
  await tailor({ ...clinic, company: 'Hillside Clinic' }, bare)
  check(await chip('QuickBooks').count() === 0, 'a skill saved on another job is not a chip that a tap would forget')
  await chip('Gusto').click()
  await card.getByText('This resume has no Skills section, so say which job and what you did to add it here.').waitFor()
  await shot()
  await button('Lakeside Dental').click()
  await button('Skip').click()
  await card.getByText('Gusto at Lakeside Dental').waitFor()
  check(await button('Add what you did to this resume').count() === 0, 'a job with no line has nothing to add under it')
  await button(/^Add what you did ?: Gusto$/).click()
  await card.getByLabel(/What did you do there/).fill('Ran payroll for 12 staff')
  await button('Save').click()
  await button('Add what you did to this resume').waitFor()
  await chip('Gusto').click()
  check(await card.getByLabel(/What did you do there/).inputValue() === 'Ran payroll for 12 staff', 'a second tap opens the line to edit')
  check((await answers()).Gusto === 'Lakeside Dental: Ran payroll for 12 staff', 'and forgets nothing')

  await step('The Resume tab lists everything, to change or remove')
  await popup.getByRole('button', { name: 'See all' }).click()
  const told = popup.locator('.told-us')
  await told.getByRole('heading', { name: 'Harbor & Pine' }).waitFor()
  await popup.waitForTimeout(600)
  await shot()
  await told.getByRole('button', { name: /^Edit ?: QuickBooks$/ }).click()
  await shot()
  await told.getByRole('button', { name: 'Change job' }).click()
  await told.getByRole('button', { name: 'Lakeside Dental' }).click()
  await told.getByRole('button', { name: 'Save' }).click()
  await until(async () => (await answers()).QuickBooks === 'Lakeside Dental: Billed 40 clients a week', 'the job changes and the line moves with it')
  await told.getByRole('button', { name: 'Remove Gusto' }).click()
  await until(async () => !('Gusto' in await answers()), 'Remove forgets it')
  await told.getByRole('button', { name: 'Undo' }).click()
  await until(async () => (await answers()).Gusto === 'Lakeside Dental: Ran payroll for 12 staff', 'Undo brings it back')
  await told.getByRole('button', { name: 'Ask again about SAP' }).click()
  await until(async () => !('SAP' in await answers()), 'Ask again clears the No')
  await shot()

  const ours = outside.filter((r) => !r.includes('fonts'))
  check(ours.length === 0, `with an own key, nothing goes anywhere but the AI company (${ours.join(', ') || 'no other requests'})`)
} catch (err) {
  await popup.screenshot({ path: join(out, 'failed.png') }).catch(() => {})
  check(false, String(err))
} finally {
  await x.ctx.close()
  rmSync(x.profile, { recursive: true, force: true, maxRetries: 5 })
  if (!args.includes('--out') && !failed) rmSync(out, { recursive: true, force: true })
}
console.log(failed ? `${failed} check(s) failed` : 'All checks passed')
process.exit(failed ? 1 : 0)
