// Same flow on both versions: homepage hero at 1920 px, then the section(s) after the real recordings, at 1440 px and 390 px.
const { chromium } = require('F:/personal-projects/cover-me/extension/node_modules/playwright')
const assert = require('assert')
const [,, which, base] = process.argv
const out = (n) => `shots/${which}-${n}.png`
;(async () => {
  const b = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
  async function open(width, height = 1000) {
    const p = await b.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
    await p.goto(base + '/', { waitUntil: 'networkidle', timeout: 180000 })
    await p.addStyleTag({ content: '.reveal{animation:none!important}' })
    return p
  }
  async function playThrough(p, loc) {
    const top = await loc.evaluate((e) => e.getBoundingClientRect().top + scrollY)
    const h = await loc.evaluate((e) => e.offsetHeight)
    for (let y = top - 300; y < top + h; y += 400) { await p.evaluate((y) => scrollTo(0, y), y); await p.waitForTimeout(500) }
    await p.waitForTimeout(1500)
    await p.evaluate(() => {
      document.querySelectorAll('body *').forEach((e) => { if (['fixed', 'sticky'].includes(getComputedStyle(e).position)) e.style.visibility = 'hidden' })
      document.querySelectorAll('nextjs-portal').forEach((e) => e.remove())
    })
  }

  let p = await open(1920)
  const container = await p.evaluate(() => document.querySelector('main .container').getBoundingClientRect().width)
  console.log(which, 'container width at 1920:', container)
  await p.screenshot({ path: out('1-hero-1920') })
  const nav = await p.locator('header nav, nav').first().innerText()
  await p.close()

  p = await open(1440)
  if (which === 'before') {
    assert.equal(container, 1280)
    assert.match(nav, /Application questions/)
    const answers = p.locator('section#answers')
    await playThrough(p, answers)
    await answers.screenshot({ path: out('2-answers-1440') })
    const old = p.locator('section', { has: p.getByRole('heading', { name: 'Everything you need to apply, in one popup' }) })
    await playThrough(p, old)
    await old.screenshot({ path: out('3-old-features-1440') })
  } else {
    assert.equal(container, 1440)
    assert.match(nav, /Features/)
    const f = p.locator('section#features')
    assert.equal(await f.locator('#answers').count(), 1)
    await playThrough(p, f)
    assert.equal(await f.getByText('Answer added').count(), 1)
    assert.equal(await f.getByText('Option', { exact: true }).count(), 2)
    await f.screenshot({ path: out('2-features-1440') })
  }
  await p.close()

  p = await open(390, 844)
  const sec = p.locator(which === 'before' ? 'section#answers' : 'section#features')
  await playThrough(p, sec)
  await sec.screenshot({ path: out('4-phone-390') })
  await b.close()
})().catch((e) => { console.error(e); process.exit(1) })
