// The website's page about the extension (#500), end to end against the running website.
// Usage, from extension/, with the website on :3100 (`pnpm dev` in web/) or WEB_URL set:
//   pnpm e2e:chrome-extension-page [--out <dir>] [--record]
import { mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium, type Page } from 'playwright'

const args = process.argv.slice(2)
const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : join(tmpdir(), 'cover-me-e2e-chrome-extension-page')
const record = args.includes('--record')
const WEB = process.env.WEB_URL ?? 'http://localhost:3100'
const STORE = 'https://chromewebstore.google.com/detail/'
mkdirSync(out, { recursive: true })

let failed = 0
async function step(name: string, page: Page, run: () => Promise<boolean>) {
  let ok = false
  try {
    ok = await run()
  } catch (e) {
    console.log(`  ${(e as Error).message.split('\n')[0]}`)
  }
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`)
  if (!ok) failed++
  await page.screenshot({ path: join(out, `${name.slice(0, 40).replace(/\W+/g, '-')}.png`) }).catch(() => {})
}

const browser = await chromium.launch({ channel: 'chromium', slowMo: record ? 400 : 0 })
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, ...(record && { recordVideo: { dir: out, size: { width: 1280, height: 900 } } }) })
const page = await ctx.newPage()
page.setDefaultTimeout(10_000)
const main = page.locator('main')

try {
  await step('A visitor opens /chrome-extension and gets a page about the extension, with its own title', page, async () => {
    const res = await page.goto(`${WEB}/chrome-extension`)
    const home = await (await ctx.request.get(WEB)).text()
    const homeTitle = home.match(/<title>(.*?)<\/title>/)?.[1]
    const title = await page.title()
    console.log(`  status ${res?.status()}, title "${title}"`)
    return res?.status() === 200 && /resume tailor chrome extension/i.test(title) && title !== homeTitle && (await page.getByRole('heading', { level: 1 }).isVisible())
  })

  await step('It shows what happens on a job posting: Tailor, then the resume, ATS score, cover letter and answers', page, async () => {
    const steps = main.getByRole('list', { name: 'On a job posting' })
    await steps.scrollIntoViewIfNeeded()
    const text = await steps.innerText()
    return ['Tailor Resume to Job', 'ATS', 'cover letter', 'answer'].every((w) => text.includes(w))
  })

  await step('It says who it is for, when the page was updated and which version is current', page, async () => {
    const header = main.locator('header')
    const text = await header.innerText()
    return /built for experienced job seekers/.test(text) && /Updated \w+ \d+, \d{4}/.test(text) && /Extension version \d+\.\d+\.\d+/.test(text)
  })

  await step('It shows real recordings of the extension on a posting', page, async () => {
    const heading = main.getByRole('heading', { name: 'See it on a real job posting' })
    await heading.scrollIntoViewIfNeeded()
    return (await heading.isVisible()) && (await main.locator('#recordings button').count()) >= 3
  })

  await step('It explains what it does that pasting into ChatGPT does not, and links the comparison', page, async () => {
    const section = main.getByRole('region', { name: 'Why not just paste it into ChatGPT?' })
    await section.scrollIntoViewIfNeeded()
    return (await section.getByRole('link', { name: 'Cover Me vs ChatGPT' }).getAttribute('href')) === '/guides/cover-me-vs-chatgpt'
  })

  await step('It gives the dated test result on made-up skills, with its source', page, async () => {
    const section = main.getByRole('region', { name: "Does it add skills you don't have?" })
    await section.scrollIntoViewIfNeeded()
    const text = await section.innerText()
    return text.includes('On November 26, 2026') && text.includes('no false or misleading claim') && (await section.getByRole('link', { name: 'full test' }).getAttribute('href')) === '/guides/best-ai-for-resume-tailoring'
  })

  await step('It links each job site that has a page, and the full list at /for', page, async () => {
    const sites = main.getByRole('region', { name: 'Which job sites does it work on?' })
    await sites.scrollIntoViewIfNeeded()
    const hrefs = await sites.getByRole('link').evaluateAll((as) => as.map((a) => a.getAttribute('href')))
    console.log(`  ${hrefs.join(' ')}`)
    return ['/for', '/for/linkedin', '/for/indeed', '/for/greenhouse', '/for/lever', '/for/workday', '/for/ashby', '/for/loxo'].every((h) => hrefs.includes(h))
  })

  await step('It names the free plan and has an Install button to the Chrome Web Store', page, async () => {
    const install = main.getByRole('link', { name: /Install free|Add to Chrome/ })
    await install.last().scrollIntoViewIfNeeded()
    const hrefs = await install.evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''))
    return hrefs.length > 0 && hrefs.every((h) => h.startsWith(STORE)) && /10 hosted generations to start/.test(await main.innerText())
  })

  await step('It says in plain words what the extension can read and what Chrome asks at install', page, async () => {
    const perms = main.getByRole('region', { name: 'What can the extension read?' })
    await perms.scrollIntoViewIfNeeded()
    const text = await perms.innerText()
    return text.includes('Read and change your data on a number of websites') && /only the page you('|’)re on/i.test(text) && (await perms.getByRole('link', { name: /privacy policy/i }).getAttribute('href')) === '/privacy#permissions'
  })

  await step('It answers common questions about the extension', page, async () => {
    const faq = main.getByRole('region', { name: 'Questions about the extension' })
    await faq.scrollIntoViewIfNeeded()
    return (await faq.getByRole('heading', { level: 3 }).count()) >= 4
  })

  await step('The site footer links to the page, and sitemap.xml and llms.txt list it', page, async () => {
    await page.goto(WEB)
    const link = page.locator('footer').getByRole('link', { name: 'Chrome extension' })
    await link.scrollIntoViewIfNeeded()
    await link.click()
    await page.waitForURL(/\/chrome-extension$/)
    const sitemap = await (await ctx.request.get(`${WEB}/sitemap.xml`)).text()
    const llms = await (await ctx.request.get(`${WEB}/llms.txt`)).text()
    return sitemap.includes('<loc>https://www.cover-me.dev/chrome-extension</loc>') && llms.includes('(https://www.cover-me.dev/chrome-extension)')
  })

  await step('The guides and job site pages link to it as the resume tailor Chrome extension', page, async () => {
    const from = ['/guides/best-chrome-extensions-for-job-applications', '/guides/best-ai-for-resume-tailoring', '/for', '/for/linkedin']
    for (const path of from) {
      await page.goto(`${WEB}${path}`)
      const link = page.locator('main').getByRole('link', { name: 'resume tailor Chrome extension' }).first()
      await link.scrollIntoViewIfNeeded()
      if ((await link.getAttribute('href')) !== '/chrome-extension') return false
    }
    return true
  })
} finally {
  await ctx.close()
  await browser.close()
}

console.log(failed ? `${failed} step(s) failed` : 'all steps passed')
process.exit(failed ? 1 : 0)
