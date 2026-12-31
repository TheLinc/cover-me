// #653, #557. Usage, from extension/ after `vite build --mode localdb`:
//   pnpm e2e:resume-writer [--out <dir>] [--record]
import { mkdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import JSZip from 'jszip'
import type { Page } from 'playwright'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import type { ParsedResume } from '../src/types'
import { generateFromPastedJob, launchExtension, seedOwnKey } from './e2e'

const args = process.argv.slice(2)
const record = args.includes('--record')
const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : join(tmpdir(), 'cover-me-e2e-resume-writer')
mkdirSync(out, { recursive: true })
let failed = 0

function check(ok: boolean, what: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`)
  if (!ok) failed++
}

const clinic = [
  'Ran the front desk for a clinic with four doctors',
  'Booked about 90 visits a week in Epic',
  'Confirmed insurance with 12 carriers before each visit',
  'Sent prior authorization requests and followed up on denials',
  'Trained five new receptionists on scheduling and privacy rules',
  'Wrote the desk manual the clinic still uses',
  'Ordered supplies for both floors within a $2,000 monthly budget',
  'Cut no-shows from 14% to 9% with reminder calls',
]
const parsed = {
  name: 'Dana Whitfield', email: 'dana@example.com', phone: '555-0142', website: '',
  experience: [
    { title: 'Medical Receptionist', company: 'Cedar Street Clinic', location: 'Portland, OR', dates: 'Jan 2020 – Dec 2025', bullets: clinic },
    { title: 'Pharmacy Cashier', company: 'Alder Pharmacy', location: 'Portland, OR', dates: 'Sep 2018 – Dec 2019', bullets: ['Checked insurance cards at pickup for about 80 customers a day'] },
    { title: 'Camp Counselor', company: 'Fernwood Day Camp', location: 'Portland, OR', dates: 'Jun 2017 – Aug 2017', bullets: ['Led swimming games for groups of 10 children'] },
  ],
  education: [], skills: 'Epic, Insurance verification, Scheduling', otherSections: [], sectionOrder: ['summary', 'experience', 'skills'], linksKept: true, parseVersion: 1,
} as unknown as ParsedResume
const job = { title: 'Patient Services Coordinator', company: 'Harbor & Pine', description: 'Harbor & Pine is hiring a patient services coordinator to book visits in Epic, verify insurance and train new desk staff. '.repeat(3) }
const INVENTED = ' and won an award for it'
const HEADINGS = ['Visits and scheduling', 'Training new staff', 'Billing and supplies']

function answer(prompt: string): object {
  if (prompt.startsWith('RESUME CHECK.')) {
    const line = new RegExp(`^(e\\d+b\\d+): [^\\n]*${INVENTED}`, 'm').exec(prompt)?.[1]
    return { fixes: line ? [{ line, was: INVENTED, now: '' }] : [], dropSkills: [] }
  }
  if (prompt.startsWith('RESUME MATCH.')) return { tier1Covered: ['Epic', 'Insurance verification'], tier1Missing: [], tier2Covered: [], tier2Missing: [], gatingGaps: [] }
  if (prompt.startsWith('TOOL TIES')) return { ties: [] }
  const bullet = (from: number, heading = '', text = clinic[from]) => ({ job: 0, heading, text, from: [from] })
  return {
    proof: [{ asks: 'verify insurance', job: 0, bullets: [2] }],
    summary: 'Medical receptionist with [years] at a clinic with four doctors.', yearsFrom: [0],
    experience: [
      bullet(1, HEADINGS[0]), bullet(7), bullet(0),
      bullet(4, HEADINGS[1], clinic[4] + INVENTED), bullet(5),
      bullet(3, HEADINGS[2]), bullet(6),
      { job: 1, text: parsed.experience[1].bullets[0], from: [0] },
    ],
    skills: [{ skill: 'Insurance verification' }, { skill: 'Epic' }, { skill: 'Scheduling' }],
    studentJobs: [2],
  }
}

function gate() {
  let release = () => {}
  return { held: new Promise<void>((r) => { release = r }), release: () => release() }
}
const [writing, checking] = [gate(), gate()]
let writeCall: { effort?: string; plansFirst: boolean } | undefined

const x = await launchExtension({ headless: false, ...(record && { videoDir: out }) })
const popup: Page = await x.ctx.newPage()
x.ctx.setDefaultTimeout(15_000)

async function step(page: Page, name: string) {
  console.log(`-- ${name}`)
  if (!record) return
  await page.evaluate((text) => {
    const bar = document.getElementById('e2e-step') ?? document.body.appendChild(Object.assign(document.createElement('div'), { id: 'e2e-step' }))
    bar.textContent = text
    bar.style.cssText = 'position:fixed;inset:auto 0 0 0;z-index:9999;padding:12px 16px;background:#111;color:#fff;font:600 16px/1.35 system-ui'
  }, name)
  await page.waitForTimeout(4000)
}

async function download(page: Page, kind: 'PDF' | 'Word'): Promise<string> {
  await page.getByRole('button', { name: 'Download' }).click()
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('menuitem', { name: new RegExp(`^${kind}`) }).click()])
  const bytes = readFileSync((await file.path())!)
  await file.saveAs(join(out, `resume-${kind.toLowerCase()}-${file.suggestedFilename()}`))
  if (kind === 'Word') {
    const xml = await (await JSZip.loadAsync(bytes)).file('word/document.xml')!.async('string')
    return [...xml.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((m) => m[1]).join(' ')
  }
  const pdf = await getDocument({ data: new Uint8Array(bytes), verbosity: 0 }).promise
  const items = (await (await pdf.getPage(1)).getTextContent()).items
  return items.map((i) => ('str' in i ? i.str : '')).join(' ').replace(/\s+/g, ' ')
}

try {
  await popup.setViewportSize({ width: 420, height: 800 })
  await x.ctx.route('https://api.anthropic.com/**', async (route) => {
    const body = route.request().postDataJSON() as { output_config?: { effort?: string }; messages: { content: string | { text?: string }[] }[] }
    const content = body.messages[0].content
    const prompt = typeof content === 'string' ? content : content.map((c) => c.text ?? '').join('\n')
    if (prompt.startsWith('Tailor this resume')) {
      writeCall = { effort: body.output_config?.effort, plansFirst: prompt.includes('Think only to decide') }
      await writing.held
    }
    if (prompt.startsWith('RESUME CHECK.')) await checking.held
    const delta = { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: JSON.stringify(answer(prompt)) } }
    await route.fulfill({ status: 200, contentType: 'text/event-stream', body: `data: ${JSON.stringify(delta)}\n\ndata: {"type":"message_stop"}\n\n` })
  })
  await popup.goto(x.popupUrl)
  await popup.goto(`${x.popupUrl}?tab=${await popup.evaluate(async () => (await chrome.tabs.getCurrent())!.id)}`)
  await seedOwnKey(popup, { provider: 'claude', apiKey: 'sk-ant-e2e', resumeText: 'Dana Whitfield' })
  await popup.evaluate(async ({ parsed, text }) => {
    await chrome.storage.local.set({ activePage: 'generate', pageReadAgreed: true, resume: { text, filename: 'resume.pdf', updatedAt: new Date().toISOString(), parsed } })
  }, { parsed, text: [parsed.name, ...parsed.experience.flatMap((e) => [`${e.title}, ${e.company}, ${e.dates}`, ...e.bullets]), parsed.skills].join('\n') })
  await popup.reload()

  await step(popup, 'Tailor a resume to a job')
  await popup.evaluate(() => {
    const seen: string[] = ((window as unknown as { seen: string[] }).seen = [])
    new MutationObserver(() => {
      const now = document.querySelector('.step[aria-current="step"]')?.textContent?.replace(/, in progress$/, '')
      if (now && now !== seen[seen.length - 1]) seen.push(now)
    }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true })
  })
  await generateFromPastedJob(popup, job, 'Tailor Resume to Job')
  await popup.getByText('Comparing your resume with the posting').waitFor()
  await popup.screenshot({ path: join(out, '0-planning.png') })
  writing.release()
  await popup.locator('.step[aria-current="step"]', { hasText: 'Check and score' }).waitFor()
  check(writeCall?.effort === 'low' && writeCall.plansFirst, `Claude is asked to plan and then write once, at low effort (${JSON.stringify(writeCall)})`)
  await popup.screenshot({ path: join(out, '0-checking.png') })
  checking.release()
  await popup.locator('.ats-result').waitFor()
  const seen = await popup.evaluate(() => (window as unknown as { seen: string[] }).seen)
  const at = seen.map((s) => ['Read the posting', 'Plan the changes', 'Rewrite your resume', 'Check and score'].findIndex((label) => s.startsWith(label)))
  check(at.includes(1) && at[at.length - 1] === 3 && at.every((n, i) => i === 0 || n >= at[i - 1]), `the progress steps only move forward (${seen.join(' > ')})`)

  const editor = await x.ctx.newPage()
  await editor.setViewportSize({ width: 1280, height: 800 })
  const id = await popup.evaluate(async () => ((await chrome.storage.local.get('tailoredHistory')) as { tailoredHistory: { id: string }[] }).tailoredHistory[0].id)
  await editor.goto(x.popupUrl.replace('popup/index.html', `editor/index.html?id=${encodeURIComponent(id)}`))
  await editor.getByRole('textbox', { name: 'Bullet 1' }).first().waitFor()

  await step(editor, "The job asks for insurance checks. The AI's draft left that bullet out and put headings in the job")
  const shown = await editor.getByRole('textbox', { name: /^bullet \d+$/i }).evaluateAll((all) => all.map((i) => (i as HTMLTextAreaElement).value))
  check(shown.filter((b) => b === clinic[2]).length === 1, `the editor shows the insurance bullet once (${shown.length} bullets)`)
  check((await editor.getByLabel('Heading', { exact: true }).count()) === 0, 'the editor shows no headings inside a job')
  await editor.getByRole('textbox', { name: 'Bullet 1' }).first().scrollIntoViewIfNeeded()
  if (record) await editor.waitForTimeout(3000)
  await editor.screenshot({ path: join(out, '1-editor.png') })

  await step(editor, 'The PDF and the Word file match the editor')
  const pdf = await download(editor, 'PDF')
  const word = await download(editor, 'Word')
  for (const [kind, text] of [['PDF', pdf], ['Word', word]]) {
    check(text.includes(clinic[2]), `the ${kind} has the insurance bullet`)
    check(!HEADINGS.some((h) => text.includes(h)), `the ${kind} has no headings inside a job`)
    check(text.includes('with 6 years at a clinic'), `the ${kind} counts six years from the job's own dates`)
    check(!text.includes('award'), `the ${kind} leaves out the award the model made up`)
    check(!text.includes('Camp Counselor'), `the ${kind} leaves off the summer camp job`)
  }

  await step(editor, 'A summer job from school with nothing for this job is left off, and Put back returns it')
  const back = editor.getByRole('button', { name: 'Put back: Camp Counselor, Fernwood Day Camp' })
  await back.scrollIntoViewIfNeeded()
  if (record) await editor.waitForTimeout(2500)
  await editor.screenshot({ path: join(out, '2-left-off.png') })
  await back.click()
  await back.waitFor({ state: 'detached' })
  check((await download(editor, 'PDF')).includes('Camp Counselor'), 'the PDF prints the job again after Put back')
  if (record) await editor.waitForTimeout(3000)
  await editor.screenshot({ path: join(out, '3-put-back.png') })
} catch (err) {
  failed++
  console.log(`FAIL ${err instanceof Error ? err.message : String(err)}`)
  await popup.screenshot({ path: join(out, 'failed.png') })
  console.log(await popup.evaluate(() => (window as unknown as { seen?: string[] }).seen))
} finally {
  await x.ctx.close()
  rmSync(x.profile, { recursive: true, force: true, maxRetries: 5 })
}

console.log(failed ? `${failed} check(s) failed. Files in ${out}` : `All checks passed. Files in ${out}`)
process.exit(failed ? 1 : 0)
