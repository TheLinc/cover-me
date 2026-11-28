// Usage: node proof-424.cjs <before|after> <baseUrl> <outDir>
const { chromium } = require('F:/worktrees/cover-me/t3-a29512fd-77e300847fae0384/extension/node_modules/playwright')
const assert = require('assert')
const [side, base, out] = process.argv.slice(2)
const after = side === 'after'
const slug = '/guides/best-ai-cover-letter-generators'
const shot = (page, n, name, opts = {}) => page.screenshot({ path: `${out}/${side}-${n}-${name}.png`, ...opts })

;(async () => {
  const b = await chromium.launch()
  const page = await b.newPage({ viewport: { width: 1280, height: 900 } })

  // 1. The guide on desktop
  const res = await page.goto(base + slug, { waitUntil: 'networkidle' })
  console.log('1 guide status', res.status())
  await shot(page, 1, 'guide-top')
  if (!after) assert.strictEqual(res.status(), 404)
  else {
    assert.strictEqual(res.status(), 200)
    const title = await page.title()
    console.log('  title:', title)
    assert.match(title, /AI Cover Letter Generators/)
    assert.match(title, /November 2026/)
    console.log('  h1:', await page.locator('h1').innerText())
    const rows = page.locator('table tbody tr')
    assert.strictEqual(await rows.count(), 11)
    for (let i = 0; i < 11; i++) {
      const cells = rows.nth(i).locator('td')
      assert.strictEqual(await cells.count(), 4)
      assert.ok(await rows.nth(i).locator('a[href^="https://"]').count(), `row ${i} has a source link`)
    }
    assert.match(await page.locator('figcaption').first().innerText(), /November 28, 2026/)
    assert.strictEqual(await page.locator('blockquote').count(), 8)
    console.log('  11 table rows with a source each, 8 quoted openings')
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'no sideways page scroll')
    await page.locator('table').evaluate((t) => window.scrollTo(0, t.getBoundingClientRect().top + window.scrollY - 90))
    await page.waitForTimeout(300)
    assert.ok(await page.locator('table').evaluate((t) => t.parentElement.scrollWidth <= t.parentElement.clientWidth), 'table fits without sideways scroll on desktop')
    await shot(page, 2, 'limits-table')
    await page.getByRole('heading', { name: 'Grammarly', level: 3 }).scrollIntoViewIfNeeded()
    await page.evaluate(() => window.scrollBy(0, -80))
    await shot(page, 3, 'tool-sections')
    await page.locator('summary', { hasText: 'The job posting' }).click()
    await page.locator('summary', { hasText: 'The job posting' }).scrollIntoViewIfNeeded()
    await page.evaluate(() => window.scrollBy(0, -200))
    await shot(page, 4, 'method')
  }

  // 5. The ChatGPT cover letter prompts guide links to it
  await page.goto(base + '/guides/chatgpt-cover-letter-prompts', { waitUntil: 'networkidle' })
  const link = page.locator(`a[href="${slug}"]`)
  const n = await link.count()
  console.log('5 links from the prompts guide:', n)
  assert.strictEqual(n, after ? 1 : 0)
  const para = page.locator('p', { hasText: 'can write a good letter, as the answers above show' })
  await para.scrollIntoViewIfNeeded()
  await para.screenshot({ path: `${out}/${side}-5-prompts-guide-link.png` })
  await page.goto(base + '/guides/cover-me-vs-chatgpt', { waitUntil: 'networkidle' })
  assert.strictEqual(await page.locator(`a[href="${slug}"]`).count(), after ? 1 : 0)

  // 6. Mobile
  if (after) {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(base + slug, { waitUntil: 'networkidle' })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'no sideways page scroll on mobile')
    await page.locator('table').scrollIntoViewIfNeeded()
    await shot(page, 6, 'guide-mobile')
    console.log('6 mobile: no sideways scroll')
  }

  // 7. llms.txt and sitemap
  const llms = await (await page.request.get(base + '/llms.txt')).text()
  const sitemap = await (await page.request.get(base + '/sitemap.xml')).text()
  const inLlms = llms.includes('https://www.cover-me.dev' + slug)
  const inSitemap = sitemap.includes(slug)
  console.log('7 llms.txt', inLlms, 'sitemap', inSitemap)
  assert.strictEqual(inLlms, after)
  assert.strictEqual(inSitemap, after)
  await b.close()
  console.log(side, 'OK')
})().catch((e) => { console.error(e.message); process.exit(1) })
