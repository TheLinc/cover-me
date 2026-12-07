// Usage: node shot.mjs <before|after> <baseUrl> <outDir>
import { createRequire } from 'node:module'
const require = createRequire('F:/scratch/ai-visibility/package.json')
const { chromium } = require('playwright')

const [label, base, out] = process.argv.slice(2)
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
await page.goto(`${base}/guides/greenhouse-application-status`, { waitUntil: 'networkidle' })
await page.addStyleTag({ content: 'header.sticky, body > header, nav { visibility: hidden !important }' })
await page.locator('article header').screenshot({ path: `${out}/${label}-1-lede.png` })
await page.locator('#tldr').locator('xpath=..').screenshot({ path: `${out}/${label}-2-tldr.png` })
const description = await page.locator('meta[name="description"]').getAttribute('content')
const ld = await page.locator('script[type="application/ld+json"]').allTextContents()
const article = ld.map((s) => JSON.parse(s)).find((j) => j['@type'] === 'Article')
await page.goto(`${base}/for/greenhouse`, { waitUntil: 'networkidle' })
const boardUpdated = await page.locator('main time').first().textContent()
console.log(JSON.stringify({ label, description, descriptionLength: description.length, datePublished: article.datePublished, boardUpdated }, null, 1))
await browser.close()
