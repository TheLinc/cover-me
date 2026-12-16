// #455. Usage, from extension/ after `vite build --mode localdb`:
//   pnpm e2e:tool-tie [--out <dir>] [--record]
import { mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Page } from 'playwright'
import type { ParsedResume } from '../src/types'
import { generateFromPastedJob, launchExtension, seedOwnKey } from './e2e'

const args = process.argv.slice(2)
const record = args.includes('--record')
const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : join(tmpdir(), 'cover-me-e2e-tool-tie')
mkdirSync(out, { recursive: true })
let failed = 0

function check(ok: boolean, what: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`)
  if (!ok) failed++
}

interface Case { parsed: ParsedResume; job: { title: string; company: string; description: string }; skills: string[]; covered: string[]; missing: string[]; ties: object[] }

const person = { phone: '', website: '', education: [], otherSections: [], sectionOrder: ['experience', 'skills'], linksKept: true, parseVersion: 1 }
const developer: Case = {
  parsed: {
    ...person, name: 'Maya Chen', email: 'maya@example.com',
    experience: [{ title: 'Developer', company: 'OpenShelf', location: '', dates: '2022 - now', bullets: ['Built OpenShelf, a book lending app for 1,200 readers, on Supabase'] }],
    skills: 'TypeScript, Supabase, Vercel',
  } as ParsedResume,
  job: { title: 'Full-Stack Developer', company: 'Brightline', description: 'Brightline is hiring a developer who works in TypeScript and PostgreSQL, and deploys to AWS. '.repeat(4) },
  skills: ['TypeScript', 'Supabase', 'Vercel'],
  covered: ['TypeScript'], missing: ['PostgreSQL', 'AWS'],
  ties: [{ skill: 'PostgreSQL', via: 'Supabase' }],
}
const nurse: Case = {
  parsed: {
    ...person, name: 'Dana Reyes', email: 'dana@example.com',
    experience: [{ title: 'Registered Nurse', company: 'Northwind Health', location: '', dates: '2019 - now', bullets: ['Charted assessments and medications in Epic for 6 patients a shift'] }],
    skills: 'Epic, BLS, Patient education',
  } as ParsedResume,
  job: { title: 'Registered Nurse', company: 'Lakeside', description: 'Lakeside is hiring a nurse with Cerner charting, ACLS certification and patient education. '.repeat(4) },
  skills: ['Epic', 'BLS', 'Patient education'],
  covered: ['Patient education'], missing: ['Cerner', 'ACLS'],
  ties: [],
}

let current = developer
const prompts: string[] = []

function answer(prompt: string): object {
  if (prompt.startsWith('TOOL TIES')) {
    const items = [...prompt.matchAll(/^(\d+)\. (.+)$/gm)]
    return { ties: current.ties.flatMap((t) => items.filter((m) => m[2] === (t as { skill: string }).skill).map((m) => ({ i: Number(m[1]), ...t }))) }
  }
  if (!prompt.includes('keywordMatch')) return { flags: [], summary: null }
  const confirmed = prompt.includes('Has: PostgreSQL (via Supabase)')
  return {
    summary: '', experience: current.parsed.experience.map((e) => ({ bullets: e.bullets })),
    skills: [...current.skills, ...(confirmed ? ['PostgreSQL'] : [])].map((skill) => ({ skill })),
    keywordMatch: { tier1Covered: current.covered, tier1Missing: current.missing, tier2Covered: [], tier2Missing: [], gatingGaps: [] },
  }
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
  await popup.waitForTimeout(3000)
}

async function tailor(c: Case) {
  current = c
  await popup.evaluate(async ({ parsed, text }) => {
    const all = await chrome.storage.local.get(null)
    await chrome.storage.local.remove(Object.keys(all).filter((k) => k.startsWith('generatePage:') || k.startsWith('tailor')))
    await chrome.storage.local.set({ activePage: 'generate', pageReadAgreed: true, resume: { text, filename: 'resume.pdf', updatedAt: new Date().toISOString(), parsed } })
  }, { parsed: c.parsed, text: [c.parsed.name, ...c.parsed.experience.flatMap((e) => [`${e.title}, ${e.company}`, ...e.bullets]), c.parsed.skills].join('\n') })
  await popup.reload()
  await generateFromPastedJob(popup, c.job, 'Tailor Resume to Job')
  await popup.locator('.ats-result').waitFor()
}

const question = popup.getByText('Count your Supabase work as PostgreSQL?')
const anyQuestion = popup.getByRole('region', { name: 'Confirm a skill' })
const gap = (name: string) => popup.locator('.chip-gap', { hasText: new RegExp(`^${name}$`) })
const score = async () => Number(/Job match (\d+)/.exec((await popup.locator('.score-ring').getAttribute('aria-label')) ?? '')?.[1])
const stored = () => popup.evaluate(async () => {
  const r = await chrome.storage.local.get(['tailoredHistory', 'candidateContext'])
  const newest = (r.tailoredHistory as { resume: { skills?: string; experience: { bullets: string[] }[]; atsGaps?: string[] } }[])[0].resume
  return { skills: newest.skills, bullet: newest.experience[0].bullets[0], gaps: newest.atsGaps, aboutYou: (r.candidateContext as string | undefined) ?? '' }
})
const shot = (name: string) => popup.locator('.ats-result').screenshot({ path: join(out, `${name}.png`) })

try {
  await popup.setViewportSize({ width: 420, height: 800 })
  await x.ctx.route('https://api.anthropic.com/**', async (route) => {
    const body = route.request().postDataJSON() as { messages: { content: string | { text?: string }[] }[] }
    const content = body.messages[0].content
    const prompt = typeof content === 'string' ? content : content.map((c) => c.text ?? '').join('\n')
    prompts.push(prompt)
    const delta = { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: JSON.stringify(answer(prompt)) } }
    await route.fulfill({ status: 200, contentType: 'text/event-stream', body: `data: ${JSON.stringify(delta)}\n\ndata: {"type":"message_stop"}\n\n` })
  })
  await popup.goto(x.popupUrl)
  // Pinned to its tab as the side panel is, so it stays put while the editor tab is open (#522).
  await popup.goto(`${x.popupUrl}?tab=${await popup.evaluate(async () => (await chrome.tabs.getCurrent())!.id)}`)
  await seedOwnKey(popup, { provider: 'claude', apiKey: 'sk-ant-e2e', resumeText: 'Maya Chen' })

  await tailor(developer)
  await step('The resume shows Supabase and the posting asks for PostgreSQL, so it asks')
  await question.waitFor({ timeout: 5000 })
  check(await gap('PostgreSQL').isVisible(), 'PostgreSQL is still a gap before an answer')
  check((await stored()).skills === 'TypeScript, Supabase, Vercel', 'the skills list is unchanged before an answer')
  const before = await score()
  await shot('1-question')

  await step('Answering No changes nothing')
  await popup.getByRole('button', { name: 'No', exact: true }).click()
  await anyQuestion.waitFor({ state: 'detached' })
  const declined = await stored()
  check(declined.skills === 'TypeScript, Supabase, Vercel' && declined.gaps?.includes('PostgreSQL') === true, 'the skills list and gaps are unchanged after No')
  check(await score() === before, 'the score is unchanged after No')
  check(declined.aboutYou === '', '"About you" is unchanged after No')
  await shot('2-after-no')

  await tailor(developer)
  await step('It does not ask again about something answered No')
  check(await anyQuestion.count() === 0, 'the next tailor does not ask again')

  await popup.evaluate(() => chrome.storage.local.remove('declinedTies'))
  await tailor(developer)
  const editor = await x.ctx.newPage()
  const entryId = await popup.evaluate(async () => {
    const { tailoredHistory } = await chrome.storage.local.get('tailoredHistory') as { tailoredHistory: { id: string }[] }
    await chrome.storage.local.set({ candidateContext: 'I led the chess club.' })
    return tailoredHistory[0].id
  })
  await editor.goto(x.popupUrl.replace('popup/index.html', `editor/index.html?id=${encodeURIComponent(entryId)}`))
  const bullet = editor.getByRole('textbox', { name: 'Bullet 1' })
  const savedBullet = async (text: string) => {
    const deadline = Date.now() + 5000
    while (!(await stored()).bullet.includes(text)) {
      if (Date.now() > deadline) throw new Error(`the editor tab never saved "${text}"`)
      await popup.waitForTimeout(100)
    }
  }
  await bullet.fill('Built OpenShelf on Supabase, edited once')
  await savedBullet('edited once')
  await popup.bringToFront()
  await step('Yes adds PostgreSQL with its source, removes the gap and raises the match')
  await popup.getByRole('button', { name: 'Yes', exact: true }).click()
  await popup.getByText('Added "PostgreSQL (via Supabase)" to your skills.').waitFor()
  check(await gap('PostgreSQL').count() === 0, 'PostgreSQL is no longer a gap')
  check(await gap('AWS').isVisible(), 'AWS is still a gap')
  check(await score() > before, `the score rose from ${before} to ${await score()}`)
  const confirmed = await stored()
  check(confirmed.skills === 'TypeScript, Supabase, PostgreSQL (via Supabase), Vercel', `the saved resume lists it beside Supabase (${confirmed.skills})`)
  check(confirmed.gaps?.join() === 'AWS', 'the saved resume has only AWS as a gap')
  check(confirmed.aboutYou === 'I led the chess club.\nHas: PostgreSQL (via Supabase)', '"About you" holds the answer after what was there')
  check(confirmed.bullet === 'Built OpenShelf on Supabase, edited once', `Yes keeps an edit made in the editor tab (${confirmed.bullet})`)
  await bullet.fill('Built OpenShelf on Supabase, edited twice')
  await savedBullet('edited twice')
  const edited = await stored()
  check(edited.skills === confirmed.skills && edited.gaps?.join() === 'AWS', `editing again in the open editor tab keeps the Yes (${edited.skills})`)
  await editor.close()
  await popup.waitForTimeout(record ? 3000 : 1000)
  await shot('3-after-yes')

  await tailor(developer)
  await step('The next tailored resume already has it, and does not ask')
  check(await anyQuestion.count() === 0, 'a confirmed skill is not asked about again')
  const next = await stored()
  check(next.skills === 'TypeScript, Supabase, Vercel, PostgreSQL (via Supabase)', `the next resume writes it with its source (${next.skills})`)
  check(next.gaps?.join() === 'AWS', 'the next resume does not count it as a gap')
  await popup.waitForTimeout(1000)
  await shot('4-next-resume')

  prompts.length = 0
  await tailor(nurse)
  await step('Epic is not Cerner, and BLS is not ACLS, so it asks nothing')
  check(prompts.some((p) => p.startsWith('TOOL TIES')), 'the model was asked about the nurse resume')
  check(await anyQuestion.count() === 0, 'no question for Cerner or ACLS')
  check(await gap('Cerner').isVisible() && await gap('ACLS').isVisible(), 'Cerner and ACLS stay gaps')
  check(!(await stored()).skills?.includes('PostgreSQL'), 'the saved PostgreSQL answer stays out of a resume that never names Supabase')
  await shot('5-nurse')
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
