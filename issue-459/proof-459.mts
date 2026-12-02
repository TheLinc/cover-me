// Usage: PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS=1 tsx proof-459.mts <before|after> <extension dist> <out dir>
import assert from 'node:assert/strict'
import { launchExtension, seedOwnKey } from 'file:///F:/worktrees/cover-me/t3-d8aa4b3e-35f87c19f86f9b2c/extension/scripts/e2e.ts'

const [label, dist, out] = process.argv.slice(2)
const JOB_URL = 'https://jobs.lever.co/northwind-proof/7f3c1a'
const description = 'Northwind Outfitters is hiring a Product Designer to own the checkout and account flows. '.repeat(12)
const jobHtml = `<!doctype html><html><head><title>Product Designer - Northwind Outfitters</title>
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'JobPosting', title: 'Product Designer', hiringOrganization: { '@type': 'Organization', name: 'Northwind Outfitters' }, description })}</script>
</head><body><div class="posting-headline"><h2>Product Designer</h2></div><div class="section page-centered"><p>${description}</p></div></body></html>`

const { ctx, popupUrl } = await launchExtension({ dist })
const scrapeCalls: string[] = []
await ctx.route('**/functions/v1/scrape', (route) => { scrapeCalls.push(route.request().url()); return route.fulfill({ status: 503, body: '' }) })
await ctx.route('https://api.anthropic.com/**', (route) => route.abort())
await ctx.route(JOB_URL, (route) => route.fulfill({ contentType: 'text/html', body: jobHtml }))

const popup = await ctx.newPage()
await popup.setViewportSize({ width: 380, height: 560 })
await popup.goto(popupUrl)
await seedOwnKey(popup, { provider: 'claude', apiKey: 'sk-ant-proof-not-a-key', resumeText: 'Sam Rivera, product designer. 6 years designing checkout flows at Fabrikam.' })
for (const p of ctx.pages()) if (p !== popup) await p.close().catch(() => {})

const job = await ctx.newPage()
await job.goto(JOB_URL)
await popup.evaluate(async (url) => {
  const [tab] = await chrome.tabs.query({ url })
  await chrome.windows.create({ tabId: tab.id, focused: true })
}, JOB_URL)
await popup.reload()

const generate = popup.getByRole('button', { name: /Generate Cover Letter/ })
const ask = popup.locator('.page-read-bar, .page-read-ask, .page-read-notice:has(#page-read-notice-title)')
await generate.waitFor()
await ask.waitFor()
await popup.getByText('Product Designer').first().waitFor({ timeout: 8000 }).catch(async () => { await popup.screenshot({ path: `${out}/debug.png` }); console.log(await popup.evaluate(() => document.body.innerText)); process.exit(1) })
await popup.waitForTimeout(500)
await popup.screenshot({ path: `${out}/${label}-1-first-popup.png` })

const box = async (l: ReturnType<typeof popup.locator>) => (await l.boundingBox())!
const gen = await box(generate)
const q = await box(ask.first())
const tailor = await box(popup.getByRole('button', { name: /Tailor Resume/ }))
console.log(label, { generateBottom: gen.y + gen.height, questionTop: q.y, tailorBottom: tailor.y + tailor.height })
if (label === 'after') {
  const nav = await box(popup.locator('.nav'))
  assert.ok(gen.y + gen.height <= q.y, 'Generate is visible above the bar without scrolling')
  assert.ok(q.y + q.height <= nav.y, 'the bar sits above the tabs')
  assert.equal(await popup.locator('#page-read-ask-title').textContent(), 'Read job pages on our server for more accurate details?')
  const news = await box(popup.locator('.answers-news'))
  console.log(label, { answersNewsHeight: news.height })
} else {
  console.log(label, { answersNewsHeight: (await box(popup.locator('.answers-news'))).height })
  assert.ok(gen.y + gen.height > 560, 'before: Generate is below the fold')
  assert.ok(q.y < gen.y, 'before: the question sits above Generate')
}

await popup.locator('.page-content').evaluate((el) => { el.scrollTop = el.scrollHeight })
await popup.waitForTimeout(300)
await popup.screenshot({ path: `${out}/${label}-2-question.png` })
await ask.first().getByRole('button', { name: 'Details' }).click()
await ask.first().scrollIntoViewIfNeeded()
await popup.waitForTimeout(300)
await popup.screenshot({ path: `${out}/${label}-3-details.png` })
await ask.first().getByRole('button', { name: 'Less' }).click()

await generate.click()
await popup.waitForFunction(() => /failed|error|try again/i.test(document.body.innerText), undefined, { timeout: 30000 })
await popup.waitForTimeout(1000)
console.log(label, 'scrape requests before agreeing:', scrapeCalls.length)
assert.equal(scrapeCalls.length, 0, 'no page goes to the server before agreeing')

await popup.evaluate(() => chrome.storage.local.remove(['generatePage', 'coverJob']))
await popup.reload()
await generate.waitFor()
await popup.getByRole('button', { name: /^(Allow|Agree)$/ }).click()
await popup.waitForTimeout(300)
await generate.click()
await popup.waitForFunction(() => /failed|error|try again/i.test(document.body.innerText), undefined, { timeout: 30000 })
await popup.waitForTimeout(1000)
console.log(label, 'scrape requests after agreeing:', scrapeCalls.length, scrapeCalls[0])
assert.equal(scrapeCalls.length, 1, 'the page goes to the server once agreed')

await ctx.close()
console.log(label, 'PASS')
