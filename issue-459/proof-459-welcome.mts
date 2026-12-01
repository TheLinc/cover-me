// Usage: tsx proof-459-welcome.mts <before|after> <extension dist> <out dir>
import assert from 'node:assert/strict'
import { launchExtension, seedOwnKey } from 'file:///F:/worktrees/cover-me/t3-d8aa4b3e-35f87c19f86f9b2c/extension/scripts/e2e.ts'

const [label, dist, out] = process.argv.slice(2)
const { ctx, popupUrl } = await launchExtension({ dist })
const page = await ctx.newPage()
await page.goto(popupUrl)
await seedOwnKey(page, { provider: 'claude', apiKey: 'sk-ant-proof-not-a-key', resumeText: 'Sam Rivera, product designer. 6 years designing checkout flows at Fabrikam.' })
await page.setViewportSize({ width: 1100, height: 900 })
await page.goto(popupUrl.replace('src/popup/index.html', 'src/welcome/index.html'))

const step3 = page.locator('.welcome-step').last()
await step3.getByRole('link', { name: /Find jobs on LinkedIn/ }).waitFor()
await page.waitForTimeout(1200)
await step3.scrollIntoViewIfNeeded()
await step3.screenshot({ path: `${out}/welcome-${label}-1-step3.png` })

const card = step3.locator('.page-read-ask')
if (label === 'before') {
  assert.equal(await card.count(), 0, 'before: welcome step 3 has no page-reading question')
} else {
  assert.equal(await card.locator('.page-read-ask-title').textContent(), 'Allow Cover Me to read job pages on its server for more accurate job details?')
  assert.equal(await card.locator('.page-read-ask-sub').textContent(), 'Pages are deleted right after reading and never linked to your account.')
  const cardBox = (await card.boundingBox())!
  const linksBox = (await step3.locator('.welcome-links').boundingBox())!
  assert.ok(cardBox.y < linksBox.y, 'the card comes before the job-site buttons')
  assert.equal(await page.evaluate(async () => (await chrome.storage.local.get('pageReadAgreed')).pageReadAgreed), undefined)
  await card.getByRole('button', { name: 'Allow' }).click()
  const status = step3.getByRole('status')
  await status.waitFor()
  assert.equal(await status.textContent(), 'Allowed. You can turn this off in Settings.')
  assert.equal(await page.evaluate(async () => (await chrome.storage.local.get('pageReadAgreed')).pageReadAgreed), true)
  await page.waitForTimeout(300)
  await step3.screenshot({ path: `${out}/welcome-${label}-2-allowed.png` })
}
await ctx.close()
console.log(label, 'PASS')
