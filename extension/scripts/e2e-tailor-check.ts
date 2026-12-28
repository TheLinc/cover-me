// #557. Usage, from extension/ after `vite build --mode localdb`:
//   pnpm e2e:tailor-check [--out <dir>] [--record]
import { mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Page } from 'playwright'
import type { ParsedResume } from '../src/types'
import { generateFromPastedJob, launchExtension, seedOwnKey } from './e2e'

const args = process.argv.slice(2)
const record = args.includes('--record')
const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : join(tmpdir(), 'cover-me-e2e-tailor-check')
mkdirSync(out, { recursive: true })
let failed = 0

function check(ok: boolean, what: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`)
  if (!ok) failed++
}

const ORIGINAL = 'Answered calls and emails from customers about orders and returns'
const KEPT = 'Trained new hires on the phone system'
const parsed = {
  name: 'Dana Reyes', email: 'dana@example.com', phone: '', website: '', education: [], otherSections: [],
  sectionOrder: ['experience', 'skills'], linksKept: true, parseVersion: 1,
  experience: [{ title: 'Customer Service Representative', company: 'Lakeside Home Goods', location: '', dates: '2019 - now', bullets: [ORIGINAL, KEPT] }],
  skills: 'Customer service, Scheduling, Microsoft Excel',
} as ParsedResume
const job = { title: 'Office Coordinator', company: 'Harbor & Pine', description: 'Harbor & Pine is hiring an office coordinator to answer customer calls, keep the schedule and update Microsoft Excel sheets. '.repeat(4) }

interface Run { draft: string; checkReplies: string[]; fixed: string }
const UNREADABLE = 'I could not finish the check.'
const addedDuty: Run = {
  draft: 'Managed the front desk and answered customer calls and emails about orders and returns',
  checkReplies: [UNREADABLE, JSON.stringify({ flags: [{ id: 'e0b0', reason: 'adds managing the front desk' }], summary: null })],
  fixed: 'Answered customer calls and emails about orders and returns',
}
const addedFigure: Run = {
  draft: 'Answered 250 customer calls and emails a week about orders and returns',
  checkReplies: [UNREADABLE, UNREADABLE],
  fixed: 'Answered customer calls and emails about orders and returns',
}

let run = addedDuty
let checks = 0
let efforts: { call: 'write' | 'check'; effort?: string }[] = []

function answer(prompt: string): string {
  if (prompt.startsWith('RESUME ACCURACY CHECK')) return run.checkReplies[checks++] ?? UNREADABLE
  if (prompt.startsWith('RESUME LINE REWRITE')) return JSON.stringify({ rewrites: [{ id: 'e0b0', text: run.fixed }] })
  if (prompt.startsWith('TOOL TIES')) return JSON.stringify({ ties: [] })
  if (!prompt.includes('keywordMatch')) return JSON.stringify({ flags: [], summary: null })
  return JSON.stringify({
    summary: '', experience: [{ bullets: [run.draft, KEPT] }],
    skills: [{ skill: 'Customer service' }, { skill: 'Scheduling' }, { skill: 'Microsoft Excel' }],
    keywordMatch: { tier1Covered: ['Microsoft Excel'], tier1Missing: [], tier2Covered: [], tier2Missing: [], gatingGaps: [] },
  })
}

const x = await launchExtension({ headless: false, ...(record && { videoDir: out }) })
const popup: Page = await x.ctx.newPage()

async function step(name: string) {
  console.log(`-- ${name}`)
  if (!record) return
  await popup.evaluate((text) => {
    const bar = document.getElementById('e2e-step') ?? document.body.appendChild(Object.assign(document.createElement('div'), { id: 'e2e-step' }))
    bar.textContent = text
    bar.style.cssText = 'position:fixed;inset:0 0 auto 0;z-index:9999;padding:10px 14px;background:#fff;color:#111;font:600 14px/1.35 system-ui'
  }, name)
  await popup.waitForTimeout(4000)
}

async function tailor(next: Run, shot: string) {
  run = next
  checks = 0
  efforts = []
  await popup.evaluate(async ({ parsed, text }) => {
    const all = await chrome.storage.local.get(null)
    await chrome.storage.local.remove(Object.keys(all).filter((k) => k.startsWith('generatePage:') || k.startsWith('tailor')))
    await chrome.storage.local.set({ activePage: 'generate', pageReadAgreed: true, resume: { text, filename: 'resume.pdf', updatedAt: new Date().toISOString(), parsed } })
  }, { parsed, text: [parsed.name, 'Customer Service Representative, Lakeside Home Goods', ORIGINAL, KEPT, parsed.skills].join('\n') })
  await popup.reload()
  await generateFromPastedJob(popup, job, 'Tailor Resume to Job')
  await popup.locator('.ats-result').waitFor()
  await popup.locator('.changes-card > summary').click()
  await popup.waitForTimeout(1500)
  await popup.locator('.changes-card').screenshot({ path: join(out, `${shot}.png`) })
}

const changes = () => popup.locator('.changes-card').innerText()

try {
  await popup.setViewportSize({ width: 420, height: 800 })
  await x.ctx.route('https://api.anthropic.com/**', async (route) => {
    const body = route.request().postDataJSON() as { output_config?: { effort?: string }; messages: { content: string | { text?: string }[] }[] }
    const content = body.messages[0].content
    const prompt = typeof content === 'string' ? content : content.map((c) => c.text ?? '').join('\n')
    if (prompt.startsWith('RESUME ACCURACY CHECK')) efforts.push({ call: 'check', effort: body.output_config?.effort })
    else if (prompt.includes('keywordMatch')) efforts.push({ call: 'write', effort: body.output_config?.effort })
    const delta = { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: answer(prompt) } }
    await route.fulfill({ status: 200, contentType: 'text/event-stream', body: `data: ${JSON.stringify(delta)}\n\ndata: {"type":"message_stop"}\n\n` })
  })
  await popup.goto(x.popupUrl)
  // Pinned to its tab as the side panel is, so it reads this tab's own run (#522).
  await popup.goto(`${x.popupUrl}?tab=${await popup.evaluate(async () => (await chrome.tabs.getCurrent())!.id)}`)
  await seedOwnKey(popup, { provider: 'claude', apiKey: 'sk-ant-e2e', resumeText: 'Dana Reyes' })

  await tailor(addedDuty, '1-duty')
  await step('The draft added "managed the front desk". The first accuracy check came back unreadable')
  check(efforts.find((e) => e.call === 'write')?.effort === 'medium', 'the resume is written at medium effort')
  check(efforts.filter((e) => e.call === 'check').every((e) => e.effort === 'high'), 'the accuracy check stays at high effort')
  check(checks === 2, `an unreadable accuracy check runs again (ran ${checks})`)
  await step('It ran the check again, so the front desk is off the resume')
  check(!(await changes()).includes('front desk'), 'a duty the resume never had is off the result')
  check((await changes()).includes(addedDuty.fixed), 'the line shows with only what the resume says')

  await tailor(addedFigure, '2-figure')
  await step('The draft added "250 a week", and both accuracy checks failed')
  check(checks === 2, `the check stops after two tries (ran ${checks})`)
  await step('The check in code still took the made-up number off')
  check(!(await changes()).includes('250'), 'a number the resume never had is off the result')
  check((await changes()).includes(addedFigure.fixed), 'the line shows without the number')
} catch (err) {
  failed++
  console.log(`FAIL ${err instanceof Error ? err.message : String(err)}`)
  await popup.screenshot({ path: join(out, 'failed.png') })
} finally {
  await x.ctx.close()
  rmSync(x.profile, { recursive: true, force: true, maxRetries: 5 })
}

console.log(failed ? `${failed} check(s) failed. Screenshots in ${out}` : `All checks passed. Screenshots in ${out}`)
process.exit(failed ? 1 : 0)
