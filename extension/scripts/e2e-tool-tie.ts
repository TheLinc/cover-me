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
  if (prompt.startsWith('RESUME MATCH')) return { tier1Covered: current.covered, tier1Missing: current.missing, tier2Covered: [], tier2Missing: [], gatingGaps: [] }
  if (prompt.startsWith('RESUME CHECK')) return { fixes: [] }
  return {
    summary: '', experience: current.parsed.experience.flatMap((e, job) => e.bullets.map((text) => ({ job, text }))),
    skills: current.skills.map((skill) => ({ skill })),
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

const changesOpen = () => popup.locator('.changes-card').evaluate((d: HTMLDetailsElement) => d.open)

const notice = popup.getByRole('region', { name: 'Skills added from your tools' })
const gap = (name: string) => popup.locator('.chip-pick', { hasText: new RegExp(`^[+✓] ${name}$`) })
const score = async () => Number(/Job match (\d+)/.exec((await popup.locator('.score-ring').getAttribute('aria-label')) ?? '')?.[1])
const stored = () => popup.evaluate(async () => {
  const r = await chrome.storage.local.get(['tailoredHistory', 'candidateContext'])
  const newest = (r.tailoredHistory as { resume: { skills?: string; experience: { bullets: string[] }[]; atsGaps?: string[] } }[])[0].resume
  return { skills: newest.skills, bullet: newest.experience[0].bullets[0], gaps: newest.atsGaps, aboutYou: (r.candidateContext as string | undefined) ?? '' }
})
const shot = async (name: string) => {
  await popup.waitForTimeout(1500)
  await popup.locator('.changes-card').screenshot({ path: join(out, `${name}.png`) })
}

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
  await step('The resume shows Supabase and the posting asks for PostgreSQL, so it adds PostgreSQL beside Supabase')
  await notice.getByText(/^Your Supabase work counts as PostgreSQL\./).waitFor({ timeout: 5000 })
  check(await changesOpen(), '"What changed" opens by itself to show the added skill')
  check((await notice.locator('mark').textContent())?.endsWith('PostgreSQL (via Supabase)') === true, 'the skills line on the resume shows it highlighted')
  check(await gap('PostgreSQL').count() === 0, 'PostgreSQL is not a gap')
  check(await gap('AWS').isVisible(), 'AWS is still a gap')
  const added = await stored()
  check(added.skills === 'TypeScript, Supabase, PostgreSQL (via Supabase), Vercel', `the saved resume lists it beside Supabase (${added.skills})`)
  check(added.gaps?.join() === 'AWS', 'the saved resume has only AWS as a gap')
  check(added.aboutYou === '', '"About you" is unchanged')
  const raised = await score()
  await shot('1-added')

  await step('Tapping a missing skill puts it in the skills list and raises the match, and Take AWS off takes it back out')
  await gap('AWS').click()
  await popup.getByRole('button', { name: 'Take AWS off' }).waitFor()
  const tapped = await stored()
  check(tapped.skills === `${added.skills}, AWS`, `the saved resume lists AWS (${tapped.skills})`)
  check(!tapped.gaps?.includes('AWS'), 'AWS is no longer a gap')
  check(await score() > raised, `the score went from ${raised} to ${await score()}`)
  await shot('1b-tapped')
  await popup.getByRole('button', { name: 'Take AWS off' }).click()
  await popup.locator('.chip-pick[aria-pressed="false"]', { hasText: 'AWS' }).waitFor()
  check((await stored()).skills === added.skills && await score() === raised, `taking it off puts the list and score back (${await score()})`)

  const editor = await x.ctx.newPage()
  const entryId = await popup.evaluate(async () => {
    const { tailoredHistory } = await chrome.storage.local.get('tailoredHistory') as { tailoredHistory: { id: string }[] }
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
  await step('Take off takes it back out, returns the gap and lowers the match')
  await notice.getByRole('button', { name: 'Take off PostgreSQL (via Supabase)' }).click()
  await notice.getByText(/^Left off: PostgreSQL \(via Supabase\)\./).waitFor()
  check(await gap('PostgreSQL').isVisible(), 'PostgreSQL is a gap again')
  check(await score() < raised, `the score went from ${raised} back to ${await score()}`)
  const removed = await stored()
  check(removed.skills === 'TypeScript, Supabase, Vercel', `the saved resume no longer lists it (${removed.skills})`)
  check(removed.gaps?.includes('PostgreSQL') === true, 'the saved resume counts PostgreSQL as a gap again')
  check(removed.bullet === 'Built OpenShelf on Supabase, edited once', `Take off keeps an edit made in the editor tab (${removed.bullet})`)
  await bullet.fill('Built OpenShelf on Supabase, edited twice')
  await savedBullet('edited twice')
  const edited = await stored()
  check(edited.skills === removed.skills && edited.gaps?.includes('PostgreSQL') === true, `editing again in the open editor tab keeps it removed (${edited.skills})`)
  await editor.close()
  await popup.waitForTimeout(record ? 3000 : 1000)
  await shot('2-removed')

  await step('Add back puts it on again and raises the match')
  await notice.getByRole('button', { name: 'Add back PostgreSQL (via Supabase)' }).click()
  await notice.locator('mark').waitFor()
  check(await gap('PostgreSQL').count() === 0 && await score() === raised, `the score is back to ${await score()}`)
  check((await stored()).skills === added.skills, 'the saved resume lists it again')
  await popup.waitForTimeout(record ? 2000 : 0)
  await notice.getByRole('button', { name: 'Take off PostgreSQL (via Supabase)' }).click()
  await notice.getByText(/^Left off: PostgreSQL \(via Supabase\)\./).waitFor()

  await tailor(developer)
  await step('The next tailored resume leaves it off, with Add back')
  check(!(await changesOpen()), 'with no skill added, "What changed" starts closed')
  await popup.locator('.changes-card > summary').click()
  check(await notice.getByText(/^Left off: PostgreSQL \(via Supabase\)\./).isVisible(), 'a removed skill is left off the next resume')
  check((await stored()).skills === 'TypeScript, Supabase, Vercel', 'the next resume leaves it out')
  check(await gap('PostgreSQL').isVisible(), 'PostgreSQL stays a gap')
  await shot('3-not-again')
  await notice.getByRole('button', { name: 'Add back PostgreSQL (via Supabase)' }).click()
  await notice.locator('mark').waitFor()
  check(await popup.evaluate(async () => ((await chrome.storage.local.get('declinedTies')).declinedTies as unknown[]).length) === 0, 'Add back forgets the earlier Take off')

  prompts.length = 0
  await tailor(nurse)
  await step('Epic is not Cerner, and BLS is not ACLS, so it adds nothing')
  check(prompts.some((p) => p.startsWith('TOOL TIES')), 'the model was asked about the nurse resume')
  check(await notice.count() === 0, 'nothing added for Cerner or ACLS')
  check(await gap('Cerner').isVisible() && await gap('ACLS').isVisible(), 'Cerner and ACLS stay gaps')
  await shot('4-nurse')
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
