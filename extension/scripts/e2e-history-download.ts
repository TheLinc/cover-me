// History's Download menu opens upward when it won't fit above the bottom nav (#495).
// Usage, from extension/ after `vite build --mode localdb`:
//   pnpm e2e:history-download [--out <dir>] [--video <dir>]
import { copyFileSync, mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { TailoredHistoryEntry } from '../src/types'
import { launchExtension, seedOwnKey } from './e2e'

const args = process.argv.slice(2)
const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : join(tmpdir(), 'cover-me-e2e-history-download')
const video = args.includes('--video') ? args[args.indexOf('--video') + 1] : undefined
const pause = video ? 1500 : 300
mkdirSync(out, { recursive: true })
let failed = 0

function check(ok: boolean, what: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`)
  if (!ok) failed++
}

const entry: TailoredHistoryEntry = {
  id: 'e2e-tailored',
  job: { title: 'Office Manager', company: 'Northwind', description: 'Runs the office.', url: 'https://example.com/job' },
  resume: {
    name: 'Dana Reyes', phone: '', email: 'dana@example.com', website: '',
    experience: [{ title: 'Office Manager', company: 'Northwind', location: '', dates: '2019 - now', bullets: ['Ran the front office.'] }],
    education: [],
    atsScore: 85,
  },
  createdAt: new Date().toISOString(),
}

const x = await launchExtension({ headless: false, videoDir: video })
try {
  const popup = await x.ctx.newPage()
  await popup.setViewportSize({ width: 380, height: 560 })
  await popup.goto(x.popupUrl)
  await seedOwnKey(popup, { provider: 'claude', apiKey: 'sk-ant-e2e', resumeText: 'Dana Reyes, Office Manager' })
  await popup.evaluate(async (entry) => {
    const others = [-2, -1, 1, 2, 3].map((n) => ({ ...entry, id: `other-${n}`, job: { ...entry.job, company: `Company ${n}`, url: `https://example.com/job-${n}` }, createdAt: new Date(Date.now() + n * 60_000).toISOString() }))
    await chrome.storage.local.set({ activePage: 'history', tailoredHistory: [...others, entry] })
  }, entry)
  await popup.reload()
  await popup.locator('.job-card', { hasText: 'Northwind' }).getByRole('button', { name: 'View' }).click()

  const page = popup.locator('.page-content')
  const download = popup.locator('.artifact').getByRole('button', { name: 'Download' })
  await download.waitFor()
  await popup.waitForTimeout(pause)

  async function openWithRoomBelow(px: number, name: string) {
    await page.evaluate((el, px) => {
      const button = el.querySelector('.artifact .download-menu > .btn')!
      el.scrollTop += button.getBoundingClientRect().bottom - el.getBoundingClientRect().bottom + px
    }, px)
    await popup.waitForTimeout(pause)
    const scrollTop = await page.evaluate((el) => el.scrollTop)
    await download.click()
    await popup.locator('.download-menu-list').waitFor()
    await popup.waitForTimeout(pause)
    const result = await page.evaluate((el) => {
      const box = el.getBoundingClientRect()
      const items = [...el.querySelectorAll('.download-menu-item')].map((i) => i.getBoundingClientRect())
      return {
        shown: items.every((i) => i.top >= box.top && i.bottom <= box.bottom),
        up: el.querySelector('.download-menu-list')!.classList.contains('up'),
        scrollTop: el.scrollTop,
      }
    })
    await popup.screenshot({ path: join(out, name) })
    console.log(`screenshot: ${join(out, name)}`)
    await popup.keyboard.press('Escape')
    return { ...result, moved: result.scrollTop !== scrollTop }
  }

  console.log('-- Download button 45px above the bottom nav')
  const low = await openWithRoomBelow(45, 'history-download-low.png')
  check(low.shown, 'every format in the Download menu is inside the visible page')
  check(low.up, 'the menu opens upward')
  check(!low.moved, 'the page does not scroll')

  console.log('-- Download button with room below')
  const high = await openWithRoomBelow(250, 'history-download-high.png')
  check(high.shown, 'every format in the Download menu is inside the visible page')
  check(!high.up, 'the menu opens downward')
  if (video) {
    await popup.close()
    copyFileSync(await popup.video()!.path(), join(video, 'history-download.webm'))
  }
} finally {
  await x.ctx.close()
  rmSync(x.profile, { recursive: true, force: true })
}
process.exit(failed ? 1 : 0)
