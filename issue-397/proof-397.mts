// Before/after proof for #397. Not committed; uploaded with the PR.
// tsx scripts/proof-397.mts <dist> <before|after> <out dir> [hosted session json]
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Page } from 'playwright'
import { generateFromPastedJob, launchExtension, seedHostedSession, seedOwnKey } from './e2e'

process.env.PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS = '1'
const [dist, label, out, sessionFile] = process.argv.slice(2)
const after = label === 'after'

export const JOB = {
  title: 'Senior Backend Engineer',
  company: 'Acme',
  description: 'Acme is hiring a backend engineer to move our reporting stack from cron scripts to an event queue. You will work in TypeScript and Postgres on a team of six engineers. Experience with Kafka is a plus, and an AWS certification is required.',
}

export const THIN = `Jordan Example
jordan@example.com | 555-0100

EXPERIENCE
Software Engineer, Initech, Jan 2022 – Present
- Rebuilt the billing export pipeline in TypeScript, cutting the nightly run from four hours to forty minutes
- Moved the customer dashboard's heaviest queries onto Postgres materialized views
- Wrote the on-call runbooks that let new engineers take a shift in their second week
- Paired with support so the slow pages customers reported got fixed first

Junior Developer, Globex, Jun 2020 – Dec 2021
- Fixed bugs in the web app and added load tests before each release
- Moved nightly reports from cron scripts to a job queue with retries

EDUCATION
BS Computer Science, State University, 2020

SKILLS
TypeScript, Postgres, Node.js, React, Docker, load testing, on-call

VOLUNTEER
Mentor, Code Club, 2019 – 2021
- Taught weekly evening classes on web basics to high school students and helped them ship small projects to a shared demo page`

const FULL = `${THIN}
- Ran the event streaming work on Kafka for order and billing events, with consumers in TypeScript
- Holds an AWS certification and deployed every service to AWS with Terraform
${'- Led the quarterly reliability review with product and support, tracked each incident to a fix, and kept the error budget for the billing services inside its target for six quarters in a row\n'.repeat(6)}`

const LETTER = `Dear Acme Team,

At Initech I rebuilt the billing export pipeline in TypeScript and cut nightly run time from four hours to forty minutes. Acme's posting describes a reporting stack that has outgrown its batch jobs, and that is work I have done before.

Over three years I owned the data services behind Initech's customer dashboard. I moved the heaviest queries onto Postgres materialized views, added load tests before each release, and paired with support so the slow pages they reported got fixed first. When the on-call rotation shrank to two people, I wrote the runbooks that let new engineers take a shift in their second week.

The posting mentions a move from cron scripts to an event queue. I ran a similar migration at Initech, including the month both systems ran side by side. Acme's team of six engineers matches the group I work in now.

I'd like to talk about how the Initech migration went and what I would change next time.

Kind regards,

Jordan Example`

function sse(text: string): string {
  const events = [
    { type: 'message_start', message: { id: 'msg_proof', type: 'message', role: 'assistant', content: [] } },
    { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } },
    { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } },
    { type: 'content_block_stop', index: 0 },
    { type: 'message_stop' },
  ]
  return events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join('')
}

const notice = (popup: Page) => popup.locator('.letter-gap-notice')

async function letterDone(popup: Page) {
  await popup.locator('.letter-text').waitFor({ timeout: 60_000 })
}

async function shot(popup: Page, name: string) {
  await popup.waitForTimeout(500)
  await popup.evaluate(() => {
    for (const el of document.querySelectorAll<HTMLElement>('*')) {
      if (!el.closest('.letter-box') && el.scrollHeight > el.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(el).overflowY)) el.scrollTop = el.scrollHeight
    }
  })
  await popup.waitForTimeout(400)
  await popup.screenshot({ path: join(out, `${label}-${name}.png`) })
}

async function composerInView(popup: Page) {
  await popup.waitForTimeout(500)
  const r = await popup.evaluate(() => {
    const box = document.querySelector('.composer')!.getBoundingClientRect()
    const bar = document.querySelector('.letter-actions')!.getBoundingClientRect()
    return { top: box.top, bottom: box.bottom, height: innerHeight, barTop: bar.top, focused: document.activeElement?.classList.contains('composer-input') }
  })
  assert.ok(r.top >= 0 && r.bottom <= Math.min(r.barTop + 1, r.height) && r.focused, JSON.stringify(r))
}

async function fresh(popup: Page) {
  await popup.evaluate(() => chrome.storage.local.remove(['coverJob', 'generatePage']))
  await popup.reload()
}

const { ctx, popupUrl } = await launchExtension({ dist })
await ctx.route('https://api.anthropic.com/**', (route) => route.fulfill({ status: 200, contentType: 'text/event-stream', body: sse(LETTER) }))
const popup = await ctx.newPage()
await popup.setViewportSize({ width: 380, height: 560 })
await popup.emulateMedia({ reducedMotion: 'reduce' })
await popup.goto(popupUrl)

if (sessionFile) {
  await seedHostedSession(popup, JSON.parse(readFileSync(sessionFile, 'utf8')), THIN)
  await generateFromPastedJob(popup, JOB)
  await letterDone(popup)
  await shot(popup, 'hosted-thin-resume')
  if (after) assert.match(await notice(popup).innerText(), /doesn't mention AWS or Kafka, which this posting asks for/)
  else assert.equal(await notice(popup).count(), 0)
} else {
  await seedOwnKey(popup, { provider: 'claude', apiKey: 'sk-ant-proof-not-a-real-key', resumeText: THIN })
  await generateFromPastedJob(popup, JOB)
  await letterDone(popup)
  await shot(popup, '1-own-key-thin-resume')
  if (!after) {
    assert.equal(await notice(popup).count(), 0)
  } else {
    assert.match(await notice(popup).innerText(), /doesn't mention AWS or Kafka, which this posting asks for/)

    await popup.getByRole('button', { name: 'Anything to add?' }).waitFor()
    await popup.getByRole('button', { name: 'Add "AWS: I have this." to the note below' }).click()
    await composerInView(popup)
    await popup.screenshot({ path: join(out, `${label}-2a-chip-scrolls-to-note.png`) })
    await popup.evaluate(() => { for (const el of document.querySelectorAll<HTMLElement>('*')) el.scrollTop = 0 })
    await popup.getByRole('button', { name: 'Add "Kafka: I have this." to the note below' }).click()
    await composerInView(popup)
    await popup.keyboard.type('Ran event streams at Initech.')
    assert.equal(await popup.getByLabel('Anything to add').inputValue(), 'AWS: I have this.\nKafka: I have this. Ran event streams at Initech.')
    assert.equal(await notice(popup).locator('.chip').count(), 0)
    await shot(popup, '2-added-to-note')
    await popup.reload()
    await popup.getByLabel('Anything to add').waitFor()
    assert.equal(await popup.getByLabel('Anything to add').inputValue(), 'AWS: I have this.\nKafka: I have this. Ran event streams at Initech.')
    await shot(popup, '2b-reopened-note-stays-open')

    await popup.getByRole('button', { name: 'Regenerate' }).click()
    await notice(popup).filter({ hasText: 'Your resume is short' }).waitFor({ timeout: 60_000 })
    await shot(popup, '3-regenerated')
    await popup.getByRole('button', { name: 'Replace your resume' }).click()
    await popup.getByRole('heading', { name: 'Resume' }).waitFor()
  }

  await popup.evaluate((text) => chrome.storage.local.set({ resume: { text, filename: 'resume.pdf', updatedAt: new Date().toISOString() } }), FULL)
  await fresh(popup)
  await popup.getByRole('button', { name: 'Generate', exact: true }).click()
  await generateFromPastedJob(popup, JOB)
  await letterDone(popup)
  await shot(popup, '4-full-resume')
  assert.equal(await notice(popup).count(), 0)
}

console.log(`${label}: all assertions passed`)
await ctx.close()
