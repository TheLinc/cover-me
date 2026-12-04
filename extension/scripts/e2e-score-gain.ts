// The job match gain on the tailored resume result (#483), in a visible Chrome
// with the built extension. The result is seeded into storage, so no backend runs.
// Usage, from extension/ after `vite build --mode localdb`:
//   pnpm e2e:score-gain [--out <dir>]
import { mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Page } from 'playwright'
import type { TailoredResume } from '../src/lib/pdf/types'
import { launchExtension, seedOwnKey } from './e2e'

const args = process.argv.slice(2)
const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : join(tmpdir(), 'cover-me-e2e-score-gain')
mkdirSync(out, { recursive: true })
let failed = 0

function check(ok: boolean, what: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`)
  if (!ok) failed++
}

const resume = (atsScore: number, atsScoreBefore?: number): TailoredResume => ({
  name: 'Dana Reyes', phone: '', email: 'dana@example.com', website: '',
  experience: [{ title: 'Office Manager', company: 'Northwind', location: '', dates: '2019 - now', bullets: ['Ran the front office.'] }],
  education: [],
  atsScore,
  atsScoreBefore,
  atsGaps: ['QuickBooks', 'Payroll', 'Vendor contracts', 'Scheduling', 'Budgeting'],
})

async function showResult(popup: Page, tailored: TailoredResume, opts: { firstView?: boolean } = {}) {
  await popup.evaluate(async ({ tailoredResume, firstView }) => {
    await chrome.storage.local.set({
      activePage: 'generate',
      ringFilledFor: firstView ? 'an-older-result' : 'e2e-483',
      generatePage: {
        tailorState: 'done',
        tailoredResume,
        tailoredJob: { title: 'Office Manager', company: 'Acme', description: 'Runs the office.', url: 'https://example.com/job' },
        tailoredEntryId: 'e2e-483',
        activeResultTab: 'resume',
      },
    })
  }, { tailoredResume: tailored, firstView: !!opts.firstView })
  await popup.reload()
  await popup.locator('.ats-result').waitFor()
}

const pillMotion = async (popup: Page) => (await popup.locator('.score-gain').count()) === 0 ? null : popup.locator('.score-gain').evaluate(async (el) => {
  const running = el.getAnimations().length
  const opacityAtStart = Number(getComputedStyle(el).opacity)
  await Promise.all(el.getAnimations().map((a) => a.finished))
  return { running, opacityAtStart, opacityAtEnd: Number(getComputedStyle(el).opacity) }
})

const box = async (page: Page, selector: string) => (await page.locator(selector).first().boundingBox())!
const overlaps = (a: { x: number; y: number; width: number; height: number }, b: typeof a) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

const x = await launchExtension({ headless: false })
try {
  const popup = await x.ctx.newPage()
  await popup.setViewportSize({ width: 380, height: 560 })
  await popup.goto(x.popupUrl)
  await seedOwnKey(popup, { provider: 'claude', apiKey: 'sk-ant-e2e', resumeText: 'Dana Reyes, Office Manager' })

  console.log('-- A resume that rose from 68 to 78')
  await showResult(popup, resume(78, 68))
  const pill = popup.locator('.score-gain')
  check(await pill.isVisible(), 'a gain pill shows on the ring')
  const gain = (await pill.count()) ? (await pill.textContent())?.trim() : null
  check(gain === '+10', `the pill reads "+10" (got ${JSON.stringify(gain)})`)
  check(!(await popup.getByText('Up from 68 before tailoring.').isVisible()), 'the card has no "Up from 68 before tailoring." line')
  if (await pill.isVisible()) {
    const ring = await box(popup, '.score-ring')
    const p = await box(popup, '.score-gain')
    check(p.x + p.width / 2 > ring.x + ring.width / 2 && p.y + p.height / 2 < ring.y + ring.height / 2, 'the pill sits at the ring\'s top-right')
    check(await pill.getAttribute('title') === 'Up from 68 before tailoring', 'hovering the pill says "Up from 68 before tailoring"')
    await pill.hover()
    const pb = await box(popup, '.score-gain')
    check(!overlaps(pb, await box(popup, '.ats-detail')), 'the pill clears the text column')
    check(!overlaps(pb, await box(popup, '.ats-result > .gap-chips')), 'the pill clears the gap chips')
  }
  await popup.locator('.ats-result').screenshot({ path: join(out, 'gain.png') })
  check(await popup.locator('.score-ring').getAttribute('aria-label') === 'Job match 78 out of 100, up from 68', 'the ring\'s screen reader label still says "up from 68"')

  check((await pillMotion(popup))?.running === 0, 'reopening a result already seen shows the pill without animating it')

  console.log('-- The first view of a resume that rose from 68 to 78')
  await showResult(popup, resume(78, 68), { firstView: true })
  const first = await pillMotion(popup)
  check(!!first && first.running > 0 && first.opacityAtStart < 1, `the pill animates in (${JSON.stringify(first)})`)
  check(first?.opacityAtEnd === 1, 'the pill ends fully shown')

  console.log('-- The first view with reduced motion on')
  await popup.emulateMedia({ reducedMotion: 'reduce' })
  await showResult(popup, resume(78, 68), { firstView: true })
  const still = await pillMotion(popup)
  check(still?.running === 0 && still.opacityAtStart === 1, 'with reduced motion the pill shows at once, without animating')
  await popup.emulateMedia({ reducedMotion: null })

  console.log('-- A resume that rose by 4')
  await showResult(popup, resume(72, 68))
  check(await pill.count() === 0, 'a rise of 4 shows no pill')
  await popup.locator('.ats-result').screenshot({ path: join(out, 'rise-of-4.png') })

  console.log('-- A resume with no before score')
  await showResult(popup, resume(78))
  check(await pill.count() === 0, 'no before score shows no pill')
} finally {
  await x.ctx.close()
  rmSync(x.profile, { recursive: true, force: true, maxRetries: 5 })
}

console.log(failed ? `${failed} check(s) failed. Screenshots in ${out}` : `All checks passed. Screenshots in ${out}`)
process.exit(failed ? 1 : 0)
