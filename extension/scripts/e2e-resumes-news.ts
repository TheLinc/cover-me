// The "keep up to 5 resumes" card (#650), end to end: the built extension in own-key mode,
// then updated in place, so Chrome itself reports the update. No server is needed.
// Usage, from extension/ after `pnpm build`:
//   pnpm e2e:resumes-news [--dist <dir>] [--out <dir>] [--video <dir>]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Page } from 'playwright'
import { launchExtension, seedOwnKey } from './e2e'
import { frontDesk, officeManager, textResume } from './e2e-resumes'

const args = process.argv.slice(2)
const arg = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined)
const out = arg('--out')
const video = arg('--video')
if (out) mkdirSync(out, { recursive: true })

class Failed extends Error {}
function check(ok: boolean, what: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`)
  if (!ok) throw new Failed(what)
}

const x = await launchExtension({ dist: arg('--dist'), hosts: [], videoDir: video })
const manifestPath = join(x.profile, 'extension', 'manifest.json')

let shots = 0
async function step(page: Page, name: string) {
  console.log(`Step: ${name}`)
  if (!video) return
  await page.evaluate((text) => {
    const bar = document.getElementById('e2e-step') ?? document.body.appendChild(Object.assign(document.createElement('div'), { id: 'e2e-step' }))
    bar.textContent = text
    bar.style.cssText = 'position:fixed;left:60px;top:80px;width:300px;font:600 22px/1.35 system-ui;color:#111;background:#fff;padding:20px;border-radius:12px;z-index:99999'
  }, name)
  await page.waitForTimeout(1200)
}
async function shot(page: Page, name: string) {
  if (!out && !video) return
  await page.locator('.page').evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
  if (video) await page.waitForTimeout(1800)
  if (out) await page.screenshot({ path: join(out, `${++shots}-${name}.png`) })
}

async function openPopup(): Promise<Page> {
  const page = await x.ctx.newPage()
  await page.setViewportSize(video ? { width: 1280, height: 800 } : { width: 400, height: 640 })
  await page.goto(x.popupUrl)
  return page
}
async function update(popup: Page): Promise<Page> {
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  const [major, minor] = manifest.version.split('.')
  const version = `${major}.${Number(minor) + 1}.0`
  writeFileSync(manifestPath, JSON.stringify({ ...manifest, version }))
  await Promise.all([popup.waitForEvent('close'), popup.evaluate(() => { setTimeout(() => chrome.runtime.reload(), 0) })])
  for (let i = 0; ; i++) {
    const page = await openPopup().catch(() => null)
    // The worker writes whatsNew after the cards' keys, so the page reads those once they're all in (#650).
    if (page && await page.evaluate(async () => (await chrome.storage.local.get('whatsNew')).whatsNew).catch(() => '') === version) {
      await page.reload()
      return page
    }
    await page?.close()
    if (i === 20) throw new Error(`The extension didn't come back as ${version}`)
    await new Promise((r) => setTimeout(r, 250))
  }
}

const tab = (popup: Page, name: 'Generate' | 'Resume') => popup.locator('.nav').getByRole('button', { name }).click()
const title = (popup: Page) => popup.locator('.news-card-title')
const shows = (popup: Page, words: string) => title(popup).filter({ hasText: words }).waitFor({ timeout: 5_000 }).then(() => true, () => false)
const RESUMES = 'New: keep up to 5 resumes'
const SIDE_PANEL = 'New: Cover Me opens beside the page'
const ANSWERS = 'New: answers to application questions'
const office = { name: 'office-manager.txt', mimeType: 'text/plain', buffer: Buffer.from(textResume(`${officeManager.title}, ${officeManager.employer}`)) }

try {
  // With developer mode off, Chrome disables an unpacked extension when it reloads (#650).
  const extensions = await x.ctx.newPage()
  await extensions.goto('chrome://extensions')
  await extensions.evaluate(() => (chrome as unknown as { developerPrivate: { updateProfileConfiguration: (c: object) => Promise<void> } }).developerPrivate.updateProfileConfiguration({ inDeveloperMode: true }))
  await extensions.close()

  let popup = await openPopup()
  await seedOwnKey(popup, { provider: 'claude', apiKey: 'sk-ant-e2e', resumeText: textResume(`${frontDesk.title}, ${frontDesk.employer}`) })
  await step(popup, 'Someone who just installed Cover Me')
  check(await shows(popup, ANSWERS) && await title(popup).count() === 1, 'a new install is not told several resumes are new')

  // Builds up to 1.17.0 never wrote resumesNews (#650).
  await popup.evaluate(async () => {
    await chrome.storage.local.remove('resumesNews')
    await chrome.storage.local.set({ sidePanelNews: 'pending' })
  })
  await popup.close()
  popup = await update(await openPopup())
  await step(popup, 'Someone with one resume, after the update')
  check(await shows(popup, SIDE_PANEL), 'an unread side panel card still comes first')
  await shot(popup, 'side-panel-first')
  await popup.getByRole('button', { name: 'Dismiss' }).click()
  check(await shows(popup, RESUMES), 'the update announces keeping up to 5 resumes')
  check(await title(popup).count() === 1 && await popup.getByText('1 more notice after this one').count() === 1, 'the answers card waits behind it')
  await shot(popup, 'card')

  await step(popup, '"Add a resume" opens the Resume tab')
  await popup.getByRole('button', { name: 'Add a resume' }).click()
  const add = popup.getByRole('button', { name: 'Add another resume' })
  check(await add.waitFor({ timeout: 5_000 }).then(() => true, () => false), 'the Resume tab opens with "Add another resume"')
  await shot(popup, 'resume-tab')
  await tab(popup, 'Generate')
  check(await shows(popup, ANSWERS) && await title(popup).count() === 1, "having clicked it, the card is done, even with one resume")
  await shot(popup, 'after-add')
  await tab(popup, 'Resume')
  const [chooser] = await Promise.all([popup.waitForEvent('filechooser'), add.click()])
  await chooser.setFiles(office)
  await popup.locator('.resume-card').nth(1).waitFor()
  await shot(popup, 'second-resume')

  await step(popup, 'Back on Generate with two resumes')
  await tab(popup, 'Generate')
  check(await shows(popup, ANSWERS) && await title(popup).count() === 1, 'the answers card is still the only one')
  check(await popup.getByRole('button', { name: /office-manager/ }).isVisible(), 'the page has the menu that switches resumes')
  await shot(popup, 'two-resumes')

  await popup.evaluate(() => chrome.storage.local.set({ resumesNews: 'pending' }))
  await popup.reload()
  await step(popup, 'Someone who saved a second resume without the card')
  check(await shows(popup, ANSWERS) && await title(popup).count() === 1, 'the card stays away with two resumes saved')

  await popup.evaluate(() => chrome.storage.local.remove('otherResumes'))
  await popup.reload()
  await step(popup, 'Closing the card with one resume')
  check(await shows(popup, RESUMES), 'the card shows for one resume')
  await shot(popup, 'one-resume')
  await popup.getByRole('button', { name: 'Dismiss' }).click()
  check(await shows(popup, ANSWERS), 'closing it brings up the answers card')
  await shot(popup, 'closed')
  check(await popup.evaluate(() => document.activeElement?.className) === 'news-dismiss', 'keyboard focus moves to the next card')

  popup = await update(popup)
  await step(popup, 'After another update')
  check(await shows(popup, ANSWERS) && await title(popup).count() === 1, "a closed card doesn't come back")
  await shot(popup, 'next-update')
  console.log('All checks passed')
} catch (err) {
  if (!(err instanceof Failed)) throw err
  process.exitCode = 1
} finally {
  await x.ctx.close()
}
