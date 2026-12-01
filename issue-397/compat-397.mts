import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { generateFromPastedJob, launchExtension, seedHostedSession } from './e2e'

const [scenario, walk, out, usersFile, distBranch, distStore] = process.argv.slice(2)
const failing = scenario === 'gaps-throws'
const RESUME = readFileSync(join(walk, 'pm-resume.txt'), 'utf8')
const job = JSON.parse(readFileSync(join(walk, 'pm-job.json'), 'utf8'))
const { api, key, sessions } = JSON.parse(readFileSync(usersFile, 'utf8'))
const offset = failing ? 3 : 0

const res = await fetch(`${api}/functions/v1/generate`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${sessions[offset].access_token}`, apikey: key, 'Content-Type': 'application/json' },
  body: JSON.stringify({ job }),
})
const body = JSON.parse((await res.text()).trim())
console.log(`[${scenario}] direct call: HTTP ${res.status}, fields ${JSON.stringify(Object.keys(body))}${body.gaps ? `, gaps ${JSON.stringify(body.gaps)}` : ''}`)
assert.equal(res.status, 200)
assert.ok(typeof body.letter === 'string' && body.letter.length > 100)
if (failing) assert.deepEqual(Object.keys(body), ['letter'])
else assert.deepEqual(body.gaps, ['PMP', 'Smartsheet', 'Agile'])

for (const [i, [name, dist]] of [['store-1.11.0', distStore], ['branch', distBranch]].entries()) {
  const { ctx, popupUrl } = await launchExtension({ dist })
  const popup = await ctx.newPage()
  await popup.setViewportSize({ width: 380, height: 560 })
  await popup.emulateMedia({ reducedMotion: 'reduce' })
  await popup.goto(popupUrl)
  await seedHostedSession(popup, sessions[offset + 1 + i], RESUME)
  await popup.getByRole('button', { name: 'Generate', exact: true }).click()
  await generateFromPastedJob(popup, job)
  await popup.locator('.letter-text').waitFor({ timeout: 90_000 })
  const letter = await popup.locator('.letter-text').innerText()
  const notice = popup.locator('.letter-gap-notice')
  const shown = await notice.count() > 0
  await notice.or(popup.locator('.letter-actions')).first().scrollIntoViewIfNeeded()
  await popup.waitForTimeout(500)
  await popup.screenshot({ path: join(out, `${scenario}-${name}.png`) })
  console.log(`[${scenario}] ${name}: letter shown (${letter.length} chars), gap notice ${shown ? 'shown: ' + JSON.stringify((await notice.innerText()).split('\n')[0]) : 'not shown'}`)
  assert.ok(letter.length > 100)
  assert.equal(await popup.getByText(/went wrong|failed/i).count(), 0)
  if (name === 'branch' && !failing) assert.ok(shown)
  else assert.ok(!shown)
  await ctx.close()
}
console.log(`[${scenario}] all assertions passed`)
