// Usage: node proof.mjs <before|after> <baseUrl> <outDir>
import assert from 'node:assert/strict'
import { chromium } from 'file:///F:/worktrees/cover-me/t3-77a286bc-cb08f8a9b7390798/extension/node_modules/playwright/index.mjs'

const [label, base, out] = process.argv.slice(2)
const after = label === 'after'
const DEF = 'A master resume is one private file with every job, bullet, project, certification and skill you have, written out with the numbers.'
const CV = 'Is a master resume the same as a CV?'

const open = async (page) => {
  const res = await page.goto(`${base}/guides/master-resume`, { waitUntil: 'networkidle', timeout: 180_000 })
  assert.equal(res.status(), 200)
  await page.addStyleTag({ content: 'nextjs-portal{display:none!important} header{position:static!important}' })
}
const firstPara = async (page, id) => (await page.locator(`h2#${id} ~ p`).first().innerText()).trim()

const browser = await chromium.launch()
const desktop = await browser.newPage({ viewport: { width: 1280, height: 900 } })
await open(desktop)

const lede = (await desktop.locator('article header p').first().innerText()).trim()
assert.equal(lede.startsWith(DEF), after, 'lede uses the shared definition')
console.log('lede:', lede.slice(0, 90))

const whatIs = await firstPara(desktop, 'what-is-a-master-resume')
const howLong = await firstPara(desktop, 'how-long-can-a-master-resume-be')
assert.equal(whatIs.startsWith(DEF), after, 'first section opens with the definition')
assert.equal(howLong.startsWith('A master resume can be as long as'), after, 'length section names its subject')
console.log('what is:', whatIs.slice(0, 70), '| how long:', howLong.slice(0, 50))

const table = desktop.locator('table', { hasText: 'Targeted resume' })
assert.equal(await table.count(), after ? 1 : 0, 'comparison table')

await desktop.locator('h2#what-is-a-master-resume').scrollIntoViewIfNeeded()
await desktop.evaluate(() => window.scrollBy(0, -40))
await desktop.screenshot({ path: `${out}/${label}-1-what-is.png` })
if (after) {
  await table.locator('xpath=ancestor::figure').screenshot({ path: `${out}/${label}-2-table.png` })
}

await desktop.locator('h2#how-long-can-a-master-resume-be').evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 40))
await desktop.screenshot({ path: `${out}/${label}-3-how-long.png`, clip: { x: 0, y: 0, width: 1280, height: 420 } })

const ld = await desktop.locator('script[type="application/ld+json"]').allTextContents()
const faq = ld.map((s) => JSON.parse(s)).find((j) => j['@type'] === 'FAQPage')
assert.equal(faq.mainEntity.some((q) => q.name === CV), after, 'CV question in FAQ markup')
assert.equal(faq.mainEntity[0].acceptedAnswer.text.startsWith(DEF), after, 'FAQ markup uses the shared definition')
await desktop.locator('h3', { hasText: 'Should I send my master resume to employers?' }).evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().bottom + window.scrollY - 700))
assert.equal(await desktop.getByText(CV, { exact: true }).count() > 0, after, 'CV question shown')
await desktop.screenshot({ path: `${out}/${label}-4-faq.png`, fullPage: false })

const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
await open(mobile)
const overflow = await mobile.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
assert.ok(overflow <= 0, `page scrolls sideways by ${overflow}px`)
await mobile.locator('h2#what-is-a-master-resume').scrollIntoViewIfNeeded()
await mobile.screenshot({ path: `${out}/${label}-5-what-is-mobile.png` })
if (after) {
  const mtable = mobile.locator('table', { hasText: 'Targeted resume' }).locator('xpath=ancestor::figure')
  await mtable.scrollIntoViewIfNeeded()
  assert.equal(await mtable.evaluate((f) => { const d = f.querySelector('.overflow-x-auto'); return d.scrollWidth - d.clientWidth }), 0, 'table fits on a phone')
  await mtable.screenshot({ path: `${out}/${label}-6-table-mobile.png` })
}

await browser.close()
console.log(label, 'ok')
