// The rating card's counts (#685), end to end: the built extension against the local stack.
// Usage, from extension/ after `pnpm build:local`, with the stack's functions served:
//   pnpm e2e:rating-card [--video <dir>]
import { rmSync } from 'node:fs'
import type { Page, Request } from 'playwright'
import { launchExtension, seedHostedSession, seedOwnKey } from './e2e'
import { RESUME, account, deleteAccounts } from './e2e-accounts'

const args = process.argv.slice(2)
const video = args.includes('--video') ? args[args.indexOf('--video') + 1] : undefined

class Failed extends Error {}
function check(ok: boolean, what: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`)
  if (!ok) throw new Failed(what)
}

const DAY = 24 * 60 * 60 * 1000
const job = { title: 'Office Manager', company: 'Harbor & Pine', description: 'Runs the front office.', url: 'https://example.com/jobs/office-manager' }

const x = await launchExtension({ videoDir: video })
const sent: { body: unknown; status: Promise<number | undefined> }[] = []
x.ctx.on('request', (req: Request) => {
  if (!req.url().includes('/functions/v1/applications?use=1')) return
  const body = req.postDataJSON()
  if (body?.kind === 'rating') sent.push({ body, status: req.response().then((r) => r?.status()) })
})

async function ratingCounts(n: number): Promise<{ body: unknown; status: number | undefined }[]> {
  for (let i = 0; i < 50 && sent.length < n; i++) await new Promise((r) => setTimeout(r, 100))
  return Promise.all(sent.splice(0).map(async (s) => ({ body: s.body, status: await s.status })))
}

async function showCard(popup: Page) {
  const firstAt = new Date(Date.now() - 2 * DAY).toISOString()
  await popup.evaluate(async ({ job, firstAt }) => {
    const letters = [0, 1, 2].map((n) => ({ id: `e2e-letter-${n}`, job, letter: `Dear Harbor & Pine team, letter ${n}.`, createdAt: firstAt }))
    await chrome.storage.local.set({ activePage: 'history', history: letters, generationCount: { count: 3, firstAt } })
    await chrome.storage.local.remove('reviewAsk')
  }, { job, firstAt })
  await popup.reload()
  await popup.locator('.job-card', { hasText: 'Harbor & Pine' }).getByRole('button', { name: 'View' }).click()
  await popup.getByRole('button', { name: 'Copy' }).first().click()
  await popup.getByText('Is Cover Me saving you time?').waitFor()
}

const card = (popup: Page) => popup.locator('.review-ask')

try {
  const a = await account()
  const popup = await x.ctx.newPage()
  await popup.setViewportSize({ width: 400, height: 640 })
  await popup.goto(x.popupUrl)
  await seedHostedSession(popup, a.session, RESUME)

  console.log('Step: A free account sees the rating card after copying a letter')
  await showCard(popup)
  check(await ratingCounts(1).then((c) => JSON.stringify(c) === JSON.stringify([{ body: { kind: 'rating', action: 'shown' }, status: 200 }])),
    'two seconds on screen sends one "shown" count, and the server takes it')

  console.log('Step: "Not now" sends a dismiss count')
  await card(popup).getByRole('button', { name: 'Not now' }).click()
  check(await ratingCounts(1).then((c) => JSON.stringify(c) === JSON.stringify([{ body: { kind: 'rating', action: 'dismiss' }, status: 200 }])),
    '"Not now" sends one "dismiss" count')

  console.log('Step: "Send feedback" sends a feedback count')
  await showCard(popup)
  await ratingCounts(1)
  const [support] = await Promise.all([x.ctx.waitForEvent('page'), card(popup).getByRole('link', { name: 'Send feedback' }).click()])
  await support.close()
  check(await ratingCounts(1).then((c) => JSON.stringify(c) === JSON.stringify([{ body: { kind: 'rating', action: 'feedback' }, status: 200 }])),
    '"Send feedback" sends one "feedback" count')

  console.log('Step: "Rate Cover Me" sends a rate count')
  await showCard(popup)
  await ratingCounts(1)
  const [store] = await Promise.all([x.ctx.waitForEvent('page'), card(popup).getByRole('link', { name: 'Rate Cover Me' }).click()])
  const opened = await store.waitForURL(/^https:\/\/chromewebstore\.google\.com\/detail\/([^/]+\/)?bpbnopjgjbimdjjdolhkgimllbgamgpi\/reviews/, { waitUntil: 'commit' }).then(() => true, () => false)
  check(opened, 'the store\'s review page opens')
  await store.close()
  check(await ratingCounts(1).then((c) => JSON.stringify(c) === JSON.stringify([{ body: { kind: 'rating', action: 'rate' }, status: 200 }])),
    '"Rate Cover Me" sends one "rate" count')

  console.log('Step: In own-key mode the card sends nothing')
  await popup.evaluate(() => chrome.storage.local.clear())
  await seedOwnKey(popup, { provider: 'claude', apiKey: 'sk-ant-e2e', resumeText: RESUME })
  await showCard(popup)
  await popup.waitForTimeout(2500)
  await card(popup).getByRole('button', { name: 'Not now' }).click()
  check(await ratingCounts(1).then((c) => c.length === 0), 'own-key mode sends no rating count')
  console.log('All checks passed')
} catch (err) {
  if (!(err instanceof Failed)) throw err
  process.exitCode = 1
} finally {
  await x.ctx.close()
  await deleteAccounts()
  rmSync(x.profile, { recursive: true, force: true })
}
