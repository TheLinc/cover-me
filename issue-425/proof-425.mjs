// Proof for #425: node proof-425.mjs <before|after> <baseUrl> <outDir>
// Asserts the ticket's "Done when" items a visitor can see on /guides/best-ai-for-resume-tailoring.
import { createRequire } from 'module'
import assert from 'node:assert/strict'
const require = createRequire(process.env.PLAYWRIGHT_FROM ?? 'F:/scratch/ai-visibility/package.json')
const { chromium } = require('playwright')

const [mode, base, out] = process.argv.slice(2)
const PATH = '/guides/best-ai-for-resume-tailoring'
const TOOLS = ['Cover Me', 'Claude', 'ChatGPT', 'Rezi', 'Jobscan', 'Teal']
const browser = await chromium.launch()
const results = []
const check = async (name, fn) => { await fn(); results.push(`ok  ${name}`) }

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  await page.goto(base + PATH, { waitUntil: 'networkidle' })
  const title = await page.title()
  results.push(`title: ${title}`)
  const heading = page.getByRole('heading', { name: 'Which resume tailoring tools are free, and what do they cost?' })
  const table = page.locator('table', { has: page.getByRole('columnheader', { name: 'Free tailoring' }) })

  if (mode === 'after') {
    await check('title names "resume tailoring tools" and the test date', () => {
      assert.match(title, /resume tailoring tools/i)
      assert.match(title, /November 2026/)
    })
    await heading.scrollIntoViewIfNeeded()
    await check('limits section is on the page', async () => assert.equal(await heading.count(), 1))
    const rows = await table.locator('tbody tr').evaluateAll((trs) =>
      trs.map((tr) => {
        const td = [...tr.querySelectorAll('td')]
        return { tool: td[0].querySelector('div').textContent, source: td[0].querySelector('a')?.getAttribute('href'), cells: td.slice(1).map((c) => c.textContent.trim()) }
      }),
    )
    await check('one row per tool tested, each with a source link and added/free/paid filled in', () => {
      assert.deepEqual(rows.map((r) => r.tool), TOOLS)
      for (const r of rows) {
        assert.ok(r.source, `${r.tool} has a source link`)
        assert.equal(r.cells.length, 3)
        for (const c of r.cells) assert.ok(c.length > 1, `${r.tool} cell filled`)
      }
    })
    await check('caption dates the prices', async () => assert.match(await table.locator('xpath=ancestor::figure').innerText(), /November 28, 2026/))
    for (const r of rows) results.push(`    ${r.tool} | ${r.source} | ${r.cells.join(' | ')}`)
    await page.screenshot({ path: `${out}/${mode}-1-limits-desktop.png`, fullPage: true, clip: await sectionClip(page, heading, table) })
    await check('table fits the text column at 1280px, no sideways scroll', async () => {
      const [sw, cw] = await table.locator('xpath=..').evaluate((d) => [d.scrollWidth, d.clientWidth])
      assert.ok(sw <= cw, `scrollWidth ${sw} > clientWidth ${cw}`)
    })
  } else {
    await check('old title lacks "resume tailoring tools"', () => assert.doesNotMatch(title, /resume tailoring tools/i))
    await check('no limits section or table', async () => {
      assert.equal(await heading.count(), 0)
      assert.equal(await table.count(), 0)
    })
    const after = page.getByRole('heading', { name: 'Claude vs ChatGPT for resume writing' })
    await after.scrollIntoViewIfNeeded()
    const box = await after.boundingBox()
    await page.screenshot({ path: `${out}/${mode}-1-limits-desktop.png`, clip: { x: 0, y: Math.max(0, box.y - 500), width: 1280, height: 700 } })
  }

  const sitemap = await (await page.request.get(base + '/sitemap.xml')).text()
  const llms = await (await page.request.get(base + '/llms.txt')).text()
  await check('page is in the sitemap and llms.txt', () => {
    assert.ok(sitemap.includes(PATH))
    assert.ok(llms.includes(`https://www.cover-me.dev${PATH})`))
  })
  if (mode === 'after') check('llms.txt line mentions prices', () => assert.match(llms.split('\n').find((l) => l.includes(PATH)), /free limits and prices/))

  const phone = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await phone.goto(base + PATH, { waitUntil: 'networkidle' })
  await check('no horizontal page scroll at 390px', async () => {
    const w = await phone.evaluate(() => document.documentElement.scrollWidth)
    assert.ok(w <= 390, `scrollWidth ${w}`)
  })
  if (mode === 'after') {
    const t = phone.locator('table', { has: phone.getByRole('columnheader', { name: 'Free tailoring' }) })
    await t.evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 90))
    await phone.screenshot({ path: `${out}/${mode}-2-limits-phone.png` })
  }
} finally {
  await browser.close()
}
console.log(`${mode}: ${base}\n` + results.join('\n'))

async function sectionClip(page, heading, table) {
  const y = await page.evaluate(() => window.scrollY)
  const a = await heading.boundingBox()
  const b = await table.locator('xpath=ancestor::figure').boundingBox()
  return { x: 0, y: a.y + y - 24, width: 1280, height: b.y + b.height - a.y + 48 }
}
