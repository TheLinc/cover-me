// Usage: node proof.mjs <before|after> <baseUrl> <outDir>
import assert from 'node:assert/strict'
import { chromium } from 'file:///F:/worktrees/cover-me/t3-77a286bc-cb08f8a9b7390798/extension/node_modules/playwright/index.mjs'

const [label, base, out] = process.argv.slice(2)
const after = label === 'after'
const GUIDE = '/guides/master-resume'
const shot = (page, n, step, opts = {}) => page.screenshot({ path: `${out}/${label}-${n}-${step}.png`, ...opts })
const go = async (page, path) => {
  const res = await page.goto(`${base}${path}`, { waitUntil: 'networkidle', timeout: 180_000 })
  await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' })
  return res
}
const unstick = (page) => page.addStyleTag({ content: 'header{position:static!important}' })

const browser = await chromium.launch()
const desktop = await browser.newPage({ viewport: { width: 1280, height: 900 } })

await go(desktop, '/')
const card = desktop.locator('#features article').first()
assert.match(await card.locator('h3').textContent(), /Upload everything you/)
assert.equal(await card.locator(`a[href="${GUIDE}"]`).count(), after ? 1 : 0, 'features card links to the guide')
await card.scrollIntoViewIfNeeded()
await card.screenshot({ path: `${out}/${label}-1-features-card.png` })

const faq = desktop.locator('details', { hasText: 'Should I give Cover Me a long master resume?' })
await faq.locator('summary').click()
assert.equal(await faq.locator(`a[href="${GUIDE}"]`).count(), after ? 1 : 0, 'FAQ answer links to the guide')
await faq.screenshot({ path: `${out}/${label}-2-faq-answer.png` })

const res = await go(desktop, GUIDE)
assert.equal(res.status(), after ? 200 : 404, 'guide status code')
await shot(desktop, 3, 'guide-top')
if (after) {
  const h1s = await desktop.locator('h1').allTextContents()
  assert.equal(h1s.length, 1)
  assert.match(h1s[0], /master resume/i)
  const title = await desktop.title()
  assert.ok(title.length < 60, `title "${title}" is ${title.length} chars`)
  console.log('title:', title, `(${title.length})`, '| h1:', h1s[0])
  const text = await desktop.locator('article').innerText()
  for (const fact of ['20,000 characters', 'about 4,000 words', 'off by default', '6 bullets for your latest role, 4 for each of the next two and 3 for older roles', '3 bullets per role and the 10 most relevant skills']) assert.ok(text.includes(fact), fact)
  const example = desktop.locator('figure', { hasText: 'Six of the 14 bullets were kept' })
  assert.equal(await example.locator('li', { hasText: /^Kept/ }).count(), 6)
  assert.equal(await example.locator('li', { hasText: /^Cut/ }).count(), 8)
  await example.scrollIntoViewIfNeeded()
  await example.screenshot({ path: `${out}/${label}-4-example-cut.png` })
  await desktop.locator('figure', { hasText: 'The tailored Brightline bullets' }).screenshot({ path: `${out}/${label}-5-example-tailored.png` })
  await desktop.locator('#how-do-you-turn-a-master-resume-into-a-tailored-one').scrollIntoViewIfNeeded()
  await desktop.evaluate(() => window.scrollBy(0, -90))
  await shot(desktop, 6, 'cut-option-section')
  for (const f of ['sample-master-resume.txt', 'sample-posting.txt']) assert.equal((await desktop.request.get(`${base}${GUIDE}/${f}`)).status(), 200, f)
}

await go(desktop, '/guides')
const indexCard = desktop.locator(`a[href="${GUIDE}"]`)
assert.equal((await indexCard.count()) > 0, after, '/guides lists the guide')
if (after) {
  await indexCard.first().scrollIntoViewIfNeeded()
  await desktop.evaluate(() => window.scrollBy(0, -200))
}
await shot(desktop, 7, 'guides-index')

await go(desktop, '/guides/tailor-resume-to-job-description')
const back = desktop.locator(`article a[href="${GUIDE}"]`)
assert.equal(await back.count(), after ? 1 : 0, 'tailoring guide links to the guide')
const para = desktop.locator('article p', { hasText: 'A practical test' })
await para.scrollIntoViewIfNeeded()
await desktop.evaluate(() => window.scrollBy(0, -60))
await shot(desktop, 8, 'tailoring-guide')

const sitemap = await (await desktop.request.get(`${base}/sitemap.xml`)).text()
const llms = await (await desktop.request.get(`${base}/llms.txt`)).text()
const url = `https://www.cover-me.dev${GUIDE}`
assert.equal(sitemap.includes(`<loc>${url}</loc>`), after, 'sitemap entry')
assert.equal(llms.includes(`${url})`), after, 'llms.txt entry')
console.log('sitemap has guide:', sitemap.includes(url), '| llms.txt has guide:', llms.includes(url))

const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
await go(mobile, after ? GUIDE : '/')
if (after) {
  const overflow = await mobile.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  assert.ok(overflow <= 0, `page scrolls sideways by ${overflow}px`)
  await shot(mobile, 9, 'guide-mobile')
  await unstick(mobile)
  const example = mobile.locator('figure', { hasText: 'Six of the 14 bullets were kept' })
  await example.scrollIntoViewIfNeeded()
  await example.screenshot({ path: `${out}/${label}-10-example-mobile.png` })
  await go(mobile, '/')
}
await unstick(mobile)
const mcard = mobile.locator('#features article').first()
await mcard.scrollIntoViewIfNeeded()
await mcard.screenshot({ path: `${out}/${label}-11-features-card-mobile.png` })

await browser.close()
console.log(label, 'ok')
