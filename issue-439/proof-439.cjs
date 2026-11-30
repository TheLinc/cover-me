// node proof-439.cjs <before|after> <baseUrl> <outDir>
const { chromium } = require('F:/personal-projects/cover-me/extension/node_modules/playwright')
const assert = require('node:assert/strict')

const [, , label, base, out] = process.argv
const after = label === 'after'
const SITES = ['LinkedIn', 'Indeed', 'Greenhouse', 'Lever', 'Workday', 'Ashby', 'BambooHR', 'Workable']
const LINKED = ['linkedin', 'indeed', 'greenhouse', 'lever', 'workday', 'ashby']

;(async () => {
  const browser = await chromium.launch()
  for (const [width, height, tag] of [[1280, 900, 'desktop'], [390, 844, 'mobile']]) {
    const page = await browser.newPage({ viewport: { width, height } })
    await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => {
      const style = document.createElement('style')
      style.textContent = 'nextjs-portal { display: none !important }'
      document.head.append(style)
    }))

    await page.goto(base + '/', { waitUntil: 'networkidle' })
    const strip = page.locator('section[aria-label="Supported job sites"]')
    await strip.scrollIntoViewIfNeeded()
    await page.waitForTimeout(500)
    await strip.screenshot({ path: `${out}/${label}-1-homepage-strip-${tag}.png` })
    const seeAll = strip.getByRole('link', { name: 'See all supported job sites' })
    assert.equal(await seeAll.count(), after ? 1 : 0)

    let res
    if (after) {
      await Promise.all([page.waitForURL(base + '/for'), seeAll.click()])
      res = await page.reload({ waitUntil: 'networkidle' })
    } else {
      res = await page.goto(base + '/for', { waitUntil: 'networkidle' })
    }
    await page.waitForTimeout(500)
    await page.screenshot({ path: `${out}/${label}-2-for-page-${tag}.png`, fullPage: true })
    assert.equal(res.status(), after ? 200 : 404)
    if (after) {
      for (const name of SITES) assert.equal(await page.getByRole('heading', { level: 2, name, exact: true }).count(), 1, name)
      const hrefs = await page.locator('main a[href^="/for/"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')))
      assert.deepEqual(hrefs.sort(), LINKED.map((s) => `/for/${s}`).sort())
      assert.match(await page.locator('main').innerText(), /embed from those\s+systems\. On any other site, paste the job description/)
    }
    await page.close()
  }

  const sitemap = await (await fetch(base + '/sitemap.xml')).text()
  const hasFor = sitemap.includes('<loc>https://www.cover-me.dev/for</loc>')
  console.log(`${label}: sitemap lists /for: ${hasFor}`)
  assert.equal(hasFor, after)

  await browser.close()
  console.log(`${label}: all assertions passed`)
})().catch((e) => { console.error(e); process.exit(1) })
