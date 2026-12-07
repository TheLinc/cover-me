// The Download / Edit bar pinned under a tailored result holds still while the
// page scrolls to its end (#485), in a visible Chrome with the built extension.
// Usage, from extension/ after `vite build --mode localdb`:
//   pnpm e2e:result-bar [--out <dir>]
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { launchExtension, seedOwnKey, showTailoredResult } from './e2e'

const args = process.argv.slice(2)
const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : join(tmpdir(), 'cover-me-e2e-result-bar')
mkdirSync(out, { recursive: true })
let failed = 0

function check(ok: boolean, what: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`)
  if (!ok) failed++
}

const x = await launchExtension({ headless: false })
try {
  const popup = await x.ctx.newPage()
  await popup.setViewportSize({ width: 380, height: 560 })
  await popup.goto(x.popupUrl)
  await seedOwnKey(popup, { provider: 'claude', apiKey: 'sk-ant-e2e', resumeText: 'Dana Reyes, Office Manager' })
  await showTailoredResult(popup, {
    name: 'Dana Reyes', phone: '', email: 'dana@example.com', website: '',
    experience: [{ title: 'Office Manager', company: 'Northwind', location: '', dates: '2019 - now', bullets: ['Ran the front office.'] }],
    education: [],
    atsScore: 78,
    atsScoreBefore: 68,
    atsGaps: ['QuickBooks', 'Payroll', 'Vendor contracts', 'Scheduling', 'Budgeting', 'Onboarding', 'Facilities', 'Travel booking', 'Expense reports'],
  })

  console.log('-- A result taller than the popup, scrolled from the middle to the end')
  const page = popup.locator('.page-content')
  // Results reach a fractional height through 19.5px lines and the like (#485).
  await popup.locator('.tailor-result-job').evaluate((el) => {
    const height = document.querySelector('.page-content')!.firstElementChild!.getBoundingClientRect().height
    el.style.paddingBottom = `${(1.5 - (height % 1)) % 1}px`
  })
  check(await page.evaluate((el) => el.firstElementChild!.getBoundingClientRect().height % 1) === 0.5, 'the result is a fractional number of pixels tall')
  const bar = popup.locator('.letter-container > .letter-actions')
  const at = async (scrollTop: number) => {
    await page.evaluate((el, top) => { el.scrollTop = top }, scrollTop)
    const top = await bar.evaluate((el) => el.getBoundingClientRect().top)
    // Clipped short of the scrollbar, which moves as the page scrolls (#485).
    const shot = await popup.screenshot({ clip: { x: 0, y: Math.ceil(top) + 1, width: 370, height: 40 } })
    return { top, shot }
  }
  const max = await page.evaluate((el) => el.scrollHeight - el.clientHeight)
  check(max > 20, `the result scrolls (${max}px)`)
  const mid = await at(Math.floor(max / 2))
  const end = await at(max)
  check(end.top === mid.top, `the bar stays at the same height (${mid.top} in the middle, ${end.top} at the end)`)
  check(end.shot.equals(mid.shot), 'the Edit pencil and every other pixel of the bar look the same at the end of the scroll')
  writeFileSync(join(out, 'bar-middle.png'), mid.shot)
  writeFileSync(join(out, 'bar-end.png'), end.shot)

  console.log('-- Download on the pinned bar')
  await bar.getByRole('button', { name: 'Download' }).click()
  check(await popup.locator('.download-menu-list').evaluate((el) => el.classList.contains('up')), 'the Download menu opens upward, above the bar')
} finally {
  await x.ctx.close()
  rmSync(x.profile, { recursive: true, force: true, maxRetries: 5 })
}

console.log(failed ? `${failed} check(s) failed. Screenshots in ${out}` : `All checks passed. Screenshots in ${out}`)
process.exit(failed ? 1 : 0)
