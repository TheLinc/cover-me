// Usage: node proof.mjs <before|after> <baseUrl> <outDir>
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
const require = createRequire('F:/scratch/ai-visibility/package.json')
const { chromium } = require('playwright')

const [label, base, out] = process.argv.slice(2)
const after = label === 'after'
const GUIDE = '/guides/greenhouse-application-status'
const SOURCE = 'a[href^="https://support.greenhouse.io/hc/en-us/articles/"]'
const shot = (page, n, step, opts = {}) => page.screenshot({ path: `${out}/${label}-${n}-${step}.png`, ...opts })

const browser = await chromium.launch()
const desktop = await browser.newPage({ viewport: { width: 1280, height: 900 } })

// 1. /for/greenhouse links to the guide
await desktop.goto(`${base}/for/greenhouse`, { waitUntil: 'networkidle' })
assert.equal(await desktop.locator(`main a[href="${GUIDE}"]`).count(), after ? 1 : 0, '/for/greenhouse link to the guide')
await desktop.locator('main p').nth(3).scrollIntoViewIfNeeded()
await desktop.evaluate(() => window.scrollBy(0, 250))
await shot(desktop, 1, 'for-greenhouse')

// 2. the guide itself
const res = await desktop.goto(`${base}${GUIDE}`, { waitUntil: 'networkidle' })
assert.equal(res.status(), after ? 200 : 404, 'guide status code')
await shot(desktop, 2, 'guide-top')
if (after) {
  const h1s = await desktop.locator('h1').allTextContents()
  assert.equal(h1s.length, 1)
  assert.match(h1s[0], /Greenhouse application status/i)
  const title = await desktop.title()
  assert.ok(title.length < 60, `title "${title}" is ${title.length} chars`)
  const [statusFig, stageFig] = await desktop.locator('figure', { has: desktop.locator('table') }).all()
  const rows = await statusFig.locator('tbody tr').all()
  assert.deepEqual(await Promise.all(rows.map((r) => r.locator('td').first().textContent())), ['Active', 'Inactive', 'Not sharing updates'])
  for (const row of rows) assert.ok((await row.locator(SOURCE).count()) >= 1, 'status row has a Greenhouse source link')
  assert.ok((await stageFig.locator('figcaption').locator(SOURCE).count()) >= 1, 'stage table cites Greenhouse')
  assert.ok((await stageFig.locator('tbody tr').count()) >= 15, 'stage table lists every stage')
  assert.ok((await desktop.locator('a[href="/for/greenhouse"]').count()) >= 1, 'guide links to /for/greenhouse')
  await desktop.addStyleTag({ content: 'header { visibility: hidden !important }' })
  await statusFig.scrollIntoViewIfNeeded()
  await statusFig.screenshot({ path: `${out}/${label}-3-status-table.png` })
  await stageFig.scrollIntoViewIfNeeded()
  await stageFig.screenshot({ path: `${out}/${label}-4-stage-table.png` })
  await desktop.addStyleTag({ content: 'header { visibility: visible !important }' })
  console.log('title:', title, `(${title.length})`)
}

// 3. the Workday status guide links to it
await desktop.goto(`${base}/guides/workday-application-status`, { waitUntil: 'networkidle' })
const fromWorkday = desktop.locator(`article a[href="${GUIDE}"], main a[href="${GUIDE}"]`)
assert.equal((await fromWorkday.count()) > 0, after, 'Workday guide links to the Greenhouse guide')
const anchor = after ? fromWorkday.first() : desktop.locator('a[href="/guides/ats-resume-template"]').first()
await anchor.scrollIntoViewIfNeeded()
await desktop.evaluate(() => window.scrollBy(0, 200))
await shot(desktop, 5, 'workday-guide-link')

// 4. /guides lists it
await desktop.goto(`${base}/guides`, { waitUntil: 'networkidle' })
const card = desktop.locator(`a[href="${GUIDE}"]`)
assert.equal((await card.count()) > 0, after, '/guides lists the guide')
await shot(desktop, 6, 'guides-index')

// 5. sitemap and llms.txt
const sitemap = await (await desktop.request.get(`${base}/sitemap.xml`)).text()
const llms = await (await desktop.request.get(`${base}/llms.txt`)).text()
const url = `https://www.cover-me.dev${GUIDE}`
assert.equal(sitemap.includes(`<loc>${url}</loc>`), after, 'sitemap entry')
assert.equal(llms.includes(`${url})`), after, 'llms.txt entry')
console.log('sitemap has guide:', sitemap.includes(url), '| llms.txt has guide:', llms.includes(url))

// 6. phone width
const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
await mobile.goto(`${base}${GUIDE}`, { waitUntil: 'networkidle' })
await shot(mobile, 7, 'guide-mobile')
if (after) {
  await mobile.locator('table').first().scrollIntoViewIfNeeded()
  await shot(mobile, 8, 'table-mobile')
  const overflow = await mobile.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  assert.ok(overflow <= 0, `page scrolls sideways by ${overflow}px`)
}

await browser.close()
console.log(label, 'ok')
