// Proof for #192 on the website: the same steps against master (before) and this branch (after).
//   npx tsx proof-web.ts <base url> <before|after> <out dir>
import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const [base, side, out] = process.argv.slice(2)
const after = side === 'after'
const b = await chromium.launch()
try {
  for (const [w, h, tag] of [[1280, 900, 'desktop'], [390, 844, 'phone']] as const) {
    const p = await b.newPage({ viewport: { width: w, height: h } })

    await p.goto(`${base}/`, { waitUntil: 'networkidle' })
    const strip = p.locator('section[aria-label="Supported job sites"]')
    await strip.scrollIntoViewIfNeeded(); await p.waitForTimeout(400)
    assert.equal(await strip.getByText('Loxo', { exact: true }).count() > 0, after, 'homepage strip names Loxo')
    const [sw, cw] = await strip.locator('.grid').evaluate((e) => [e.scrollWidth, e.clientWidth])
    assert.ok(sw <= cw, `strip overflows at ${w}px`)
    await strip.screenshot({ path: `${out}/${side}-2-homepage-strip-${tag}.png` })

    const res = await p.goto(`${base}/for/loxo`, { waitUntil: 'networkidle' })
    assert.equal(res!.status(), after ? 200 : 404, '/for/loxo status')
    if (after) {
      assert.match(await p.locator('h1').innerText(), /Loxo/)
      assert.ok(await p.getByText('names the agency as the employer').first().isVisible(), 'agency caveat shown')
    }
    await p.screenshot({ path: `${out}/${side}-3-for-loxo-${tag}.png`, fullPage: after })

    if (tag === 'desktop') {
      await p.goto(`${base}/for`, { waitUntil: 'networkidle' })
      assert.equal(await p.locator('h2', { hasText: /^Loxo$/ }).count(), after ? 1 : 0, '/for lists Loxo')
      await p.screenshot({ path: `${out}/${side}-4-for-desktop.png`, fullPage: true })
    }
    await p.close()
  }
  console.log(`${side}: all assertions passed`)
} finally {
  await b.close()
}
