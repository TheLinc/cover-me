import { createServer } from 'node:http'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { launchExtension, seedOwnKey } from './e2e'

const [dist, label, outDir] = process.argv.slice(2)
const RESUME = 'Alex Example\nToronto, ON · alex@example.test · linkedin.com/in/alex-example · alexexample.design · alex.github.io/?tab=work&view=all\n\nOffice manager, 8 years running front offices for clinics.'
const FORM = `<!doctype html><title>Apply: Office Manager</title><body style="font:16px system-ui;padding:24px;max-width:520px">
<h2>Office Manager at Example Dental</h2>
<label>LinkedIn profile<br><input id="li" type="url" style="width:100%;font:inherit;padding:6px"></label>`

const server = createServer((_, res) => res.writeHead(200, { 'Content-Type': 'text/html' }).end(FORM)).listen(0)
const port = (server.address() as { port: number }).port

const { ctx, popupUrl } = await launchExtension({ dist, headless: false })
try {
  const popup = await ctx.newPage()
  await popup.goto(popupUrl)
  await seedOwnKey(popup, { provider: 'claude', apiKey: 'sk-ant-proof-not-real', resumeText: RESUME })
  await popup.getByRole('button', { name: 'Settings' }).click()
  await popup.getByRole('heading', { name: 'Settings' }).waitFor()
  await popup.waitForTimeout(500)
  await popup.screenshot({ path: join(outDir, `${label}-1-settings.png`), fullPage: true })
  const hasLinks = await popup.getByRole('heading', { name: 'Your links' }).count()
  console.log(`${label}: Settings has "Your links": ${hasLinks > 0}`)
  if ((label === 'after') !== (hasLinks > 0)) throw new Error('unexpected Settings section')
  await popup.close()

  const job = await ctx.newPage()
  await job.setViewportSize({ width: 600, height: 420 })
  await job.goto(`http://localhost:${port}/`)
  await job.bringToFront()
  const box = job.locator('#li')
  await box.click()
  const at = await box.boundingBox()
  const geo = await job.evaluate(() => ({ x: screenX, y: screenY, chrome: outerHeight - innerHeight, dpr: devicePixelRatio }))
  writeFileSync(join(outDir, `${label}-geo.json`), JSON.stringify({ ...geo, box: at }))
  await box.click({ button: 'right' })
  console.log(`${label}: menu open; waiting for the box to fill`)
  const filled = await job.waitForFunction(() => (document.querySelector('#li') as HTMLInputElement).value, null, { timeout: label === "before" ? 15_000 : 180_000 }).then(() => true, () => false)
  const value = await box.inputValue()
  console.log(`${label}: box value: ${JSON.stringify(value)}`)
  await job.screenshot({ path: join(outDir, `${label}-3-filled.png`) })
  if (label === 'after' && value !== 'https://linkedin.com/in/alex-example') throw new Error(`expected the LinkedIn link, got ${value}`)
  if (label === 'before' && filled) throw new Error('before should have nothing to fill')
} finally {
  await ctx.close()
  server.close()
}
