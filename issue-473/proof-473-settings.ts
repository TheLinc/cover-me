import { join } from 'node:path'
import { launchExtension, seedOwnKey } from './e2e'

const [dist, outDir] = process.argv.slice(2)
const RESUME = 'Alex Example\nToronto, ON · alex@example.test · linkedin.com/in/alex-example · alexexample.design\n\nOffice manager, 8 years running front offices for clinics.'
const { ctx, popupUrl } = await launchExtension({ dist, headless: true })
try {
  const popup = await ctx.newPage()
  await popup.goto(popupUrl)
  await seedOwnKey(popup, { provider: 'claude', apiKey: 'sk-ant-proof-not-real', resumeText: RESUME })
  await popup.getByRole('button', { name: 'Settings' }).click()
  const section = popup.locator('section[aria-labelledby="profile-links-title"]')
  await section.scrollIntoViewIfNeeded()
  await popup.waitForTimeout(300)
  await popup.screenshot({ path: join(outDir, 'after-1-settings.png') })
  await popup.getByLabel('LinkedIn').fill('linkedin.com/in/alex-example-2')
  await popup.getByRole('button', { name: '+ Add URL' }).click()
  await popup.getByLabel('URL #2').fill('github.com/alex-example')
  await section.scrollIntoViewIfNeeded()
  await popup.waitForTimeout(300)
  await popup.screenshot({ path: join(outDir, 'after-1b-settings-edited.png') })
} finally {
  await ctx.close()
}
