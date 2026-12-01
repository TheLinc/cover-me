import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { generateFromPastedJob, launchExtension, seedOwnKey } from './e2e'

process.env.PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS = '1'
const [dist, label, out, walk] = process.argv.slice(2)
const after = label === 'after'
const RESUME = readFileSync(join(walk, 'pm-resume.txt'), 'utf8')
const job = JSON.parse(readFileSync(join(walk, 'pm-job.json'), 'utf8'))
const LETTER = readFileSync(join(walk, 'pm-letter-a.txt'), 'utf8').trim()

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

const { ctx, popupUrl } = await launchExtension({ dist })
await ctx.route('https://api.anthropic.com/**', (route) => route.fulfill({ status: 200, contentType: 'text/event-stream', body: sse(LETTER) }))
const popup = await ctx.newPage()
await popup.setViewportSize({ width: 380, height: 560 })
await popup.emulateMedia({ reducedMotion: 'reduce' })
await popup.goto(popupUrl)
await seedOwnKey(popup, { provider: 'claude', apiKey: 'sk-ant-proof-not-a-real-key', resumeText: RESUME })
await popup.getByRole('button', { name: 'Generate', exact: true }).click()
await generateFromPastedJob(popup, job)
await popup.locator('.letter-text').waitFor({ timeout: 60_000 })
await popup.getByRole('button', { name: 'Add "PMP: I have this." to the note below' }).click()
await popup.waitForTimeout(400)
await popup.keyboard.type('Passed the exam in March 2025.')
await popup.getByRole('button', { name: 'Regenerate' }).click()
await popup.locator('.letter-text').waitFor({ state: 'detached' })
await popup.locator('.letter-text').waitFor({ timeout: 60_000 })
const toggle = popup.locator('.regen-toggle')
await toggle.scrollIntoViewIfNeeded()
await popup.waitForTimeout(600)
assert.equal(await toggle.getAttribute('aria-expanded'), 'false')
const text = await toggle.innerText()
if (after) assert.match(text, /Anything to add\?\s*“PMP: I have this\. Passed the exam in March 2025\.”\s*Edit/)
else assert.equal(text.trim(), 'Anything to add?')
await popup.screenshot({ path: join(out, `${label}-closed-note-after-regenerate.png`) })
await toggle.click()
await popup.waitForTimeout(400)
assert.equal(await popup.getByLabel('Anything to add').inputValue(), 'PMP: I have this. Passed the exam in March 2025.')
await ctx.close()
console.log(`${label}: all assertions passed`)
